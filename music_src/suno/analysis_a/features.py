# -*- coding: utf-8 -*-
"""底层特征：读 WAV、STFT、起音包络（谱通量）、色度、梅尔音色、响度。

只依赖 numpy 和 scipy。所有时间轴都以“帧中心”为准：第 i 帧对应 i * hop / sr 秒。
"""
from math import gcd

import numpy as np
from scipy import signal
from scipy.io import wavfile

SR = 24000          # 分析用采样率（原始 48 kHz 降一半）
ONSET_NFFT = 1024   # 起音包络用的窗长（约 43 ms）
ONSET_HOP = 120     # 5 ms 一帧 → 200 帧/秒
ONSET_FPS = SR / ONSET_HOP
ONSET_LAG = 3       # 差分跨 3 帧（15 ms）
CHROMA_NFFT = 8192  # 色度用的窗长（约 341 ms，频率分辨率 2.9 Hz）
CHROMA_HOP = 480    # 20 ms 一帧 → 50 帧/秒
CHROMA_FPS = SR / CHROMA_HOP


def load_audio(path):
    """读 WAV，返回 (原始采样率, 立体声 float32, 单声道 float32)。"""
    sr, raw = wavfile.read(path)
    if raw.dtype == np.int16:
        x = raw.astype(np.float32) / 32768.0
    elif raw.dtype == np.int32:
        x = raw.astype(np.float32) / 2147483648.0
    else:
        x = raw.astype(np.float32)
    if x.ndim == 1:
        x = x[:, None]
    mono = x.mean(axis=1)
    return sr, x, mono


def to_analysis_rate(mono, sr):
    """重采样到分析采样率（多相滤波，线性相位，不引入时间偏移）。"""
    if sr == SR:
        return mono.astype(np.float32)
    g = gcd(int(sr), SR)
    return signal.resample_poly(mono, SR // g, int(sr) // g).astype(np.float32)


def stft_mag(x, n_fft, hop):
    """幅度谱。两端补零，第 i 帧的中心落在第 i*hop 个采样上。"""
    pad = n_fft // 2
    xp = np.concatenate([np.zeros(pad, np.float32), x.astype(np.float32),
                         np.zeros(pad, np.float32)])
    n_frames = 1 + (len(xp) - n_fft) // hop
    win = signal.get_window("hann", n_fft, fftbins=True).astype(np.float32)
    out = np.empty((n_frames, n_fft // 2 + 1), dtype=np.float32)
    chunk = 1024
    base = np.arange(n_fft)[None, :]
    for s in range(0, n_frames, chunk):
        e = min(n_frames, s + chunk)
        idx = (np.arange(s, e) * hop)[:, None] + base
        out[s:e] = np.abs(np.fft.rfft(xp[idx] * win, axis=1)).astype(np.float32)
    return out


def mel_filterbank(sr, n_fft, n_mels, fmin, fmax):
    """三角梅尔滤波器组，形状 (n_mels, n_bins)。"""
    def hz2mel(f):
        return 2595.0 * np.log10(1.0 + np.asarray(f, float) / 700.0)

    def mel2hz(m):
        return 700.0 * (10.0 ** (np.asarray(m, float) / 2595.0) - 1.0)

    pts = mel2hz(np.linspace(hz2mel(fmin), hz2mel(fmax), n_mels + 2))
    freqs = np.arange(n_fft // 2 + 1) * sr / n_fft
    fb = np.zeros((n_mels, len(freqs)), dtype=np.float32)
    for m in range(n_mels):
        lo, ce, hi = pts[m], pts[m + 1], pts[m + 2]
        up = (freqs - lo) / max(ce - lo, 1e-9)
        down = (hi - freqs) / max(hi - ce, 1e-9)
        fb[m] = np.clip(np.minimum(up, down), 0.0, None)
    return fb


def onset_envelopes(x, sr=SR):
    """起音强度包络（SuperFlux 式的对数谱通量）。

    返回 dict：
      full  全频段通量
      low   低频（< 200 Hz）通量，用来找落在第 1 拍的低音
      fps   帧率
    对数压缩后，对上一帧沿频率做最大值滤波，可以压掉笛子颤音造成的假起音。
    """
    mag = stft_mag(x, ONSET_NFFT, ONSET_HOP)
    fb = mel_filterbank(sr, ONSET_NFFT, 64, 30.0, 11000.0)
    mel = mag @ fb.T
    ref = np.percentile(mel, 99.5) + 1e-9
    logmel = np.log1p(1000.0 * mel / ref)
    # 沿频率的最大值滤波（宽 3 个频带）
    prev = np.maximum(logmel, np.roll(logmel, 1, axis=1))
    prev = np.maximum(prev, np.roll(logmel, -1, axis=1))
    prev[:, 0] = np.maximum(logmel[:, 0], logmel[:, 1])
    prev[:, -1] = np.maximum(logmel[:, -1], logmel[:, -2])
    diff = np.zeros_like(logmel)
    diff[ONSET_LAG:] = logmel[ONSET_LAG:] - prev[:-ONSET_LAG]
    np.maximum(diff, 0.0, out=diff)
    centers = (fb * (np.arange(fb.shape[1]) * sr / ONSET_NFFT)[None, :]).sum(1) / (fb.sum(1) + 1e-9)
    low_mask = centers < 200.0
    full = diff.sum(axis=1)
    low = diff[:, low_mask].sum(axis=1)
    return {"full": full.astype(np.float32), "low": low.astype(np.float32),
            "fps": ONSET_FPS}


def estimate_tuning(avg_power, freqs, fmin=130.0, fmax=2100.0):
    """估计整体调音偏差（单位：音分，相对 A4 = 440 Hz）。

    试 -50 ~ +45 音分，看哪个偏移让能量最集中在半音中心上。
    """
    sel = (freqs >= fmin) & (freqs <= fmax)
    midi = 69.0 + 12.0 * np.log2(freqs[sel] / 440.0)
    p = avg_power[sel]
    best, best_score = 0.0, -1.0
    for cents in np.arange(-50.0, 50.0, 2.5):
        dev = midi - cents / 100.0
        dev = dev - np.round(dev)
        score = float((p * np.exp(-0.5 * (dev / 0.12) ** 2)).sum())
        if score > best_score:
            best, best_score = float(cents), score
    return best


def chroma_and_mel(x, sr=SR):
    """色度（12 维）和对数梅尔音色（40 维），都是 50 帧/秒。

    返回 dict：chroma (T,12)，bass_chroma (T,12)，logmel (T,40)，tuning_cents，fps
    """
    mag = stft_mag(x, CHROMA_NFFT, CHROMA_HOP)
    power = mag * mag
    freqs = np.arange(CHROMA_NFFT // 2 + 1) * sr / CHROMA_NFFT
    tuning = estimate_tuning(power.mean(axis=0), freqs)

    def chroma_matrix(fmin, fmax):
        w = np.zeros((12, len(freqs)), dtype=np.float32)
        sel = np.where((freqs >= fmin) & (freqs <= fmax))[0]
        midi = 69.0 + 12.0 * np.log2(freqs[sel] / 440.0) - tuning / 100.0
        nearest = np.round(midi)
        dev = midi - nearest
        weight = np.exp(-0.5 * (dev / 0.2) ** 2)
        pc = (nearest.astype(int)) % 12   # 0 = C
        w[pc, sel] = weight
        return w

    w_mid = chroma_matrix(130.0, 2100.0)
    w_bass = chroma_matrix(60.0, 262.0)
    chroma = power @ w_mid.T
    bass = power @ w_bass.T
    fb = mel_filterbank(sr, CHROMA_NFFT, 40, 60.0, 10000.0)
    mel = power @ fb.T
    ref = np.percentile(mel, 99.0) + 1e-12
    logmel = 10.0 * np.log10(mel / ref + 1e-7)
    return {"chroma": chroma.astype(np.float32), "bass_chroma": bass.astype(np.float32),
            "logmel": logmel.astype(np.float32), "tuning_cents": tuning,
            "fps": CHROMA_FPS}


def rms_envelope(stereo, sr, hop_s=0.01, win_s=0.05):
    """原始立体声的短时 RMS（线性值，两个声道合并），每 hop_s 秒一个点。

    第 i 个点对应时间 i * hop_s，窗口以该时间为中心。
    """
    power = (stereo.astype(np.float64) ** 2).mean(axis=1)
    csum = np.concatenate([[0.0], np.cumsum(power)])
    hop = int(round(hop_s * sr))
    half = int(round(win_s * sr / 2))
    n = len(power) // hop + 1
    centers = np.arange(n) * hop
    lo = np.clip(centers - half, 0, len(power))
    hi = np.clip(centers + half, 0, len(power))
    mean_pow = (csum[hi] - csum[lo]) / np.maximum(hi - lo, 1)
    return np.sqrt(mean_pow).astype(np.float32), 1.0 / hop_s


def db(v):
    """线性幅度 → dBFS。"""
    return 20.0 * np.log10(np.maximum(np.asarray(v, dtype=float), 1e-10))


def window_rms_db(stereo, sr, t0, t1):
    """[t0, t1) 这一段的 RMS，单位 dBFS。超出文件范围的部分按静音算。"""
    a = int(round(max(t0, 0.0) * sr))
    b = int(round(min(t1, len(stereo) / sr) * sr))
    if b <= a:
        return -100.0
    seg = stereo[a:b].astype(np.float64)
    total = int(round((t1 - t0) * sr))
    mean_pow = (seg ** 2).sum() / (max(total, 1) * stereo.shape[1])
    return float(10.0 * np.log10(max(mean_pow, 1e-10)))


def find_audio_bounds(stereo, sr, thresh_db=-50.0):
    """第一个和最后一个不是静音的时刻。

    判定：10 ms 窗的 RMS 高于 thresh_db（dBFS）。
    """
    rms, fps = rms_envelope(stereo, sr, hop_s=0.005, win_s=0.01)
    level = db(rms)
    idx = np.where(level > thresh_db)[0]
    if len(idx) == 0:
        return 0.0, len(stereo) / sr
    return float(idx[0] / fps), float(min(idx[-1] / fps, len(stereo) / sr))
