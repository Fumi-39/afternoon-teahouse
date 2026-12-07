# -*- coding: utf-8 -*-
"""公共特征提取：读 WAV、短时傅里叶变换、多频带起音包络、对数梅尔、半音频带（类 constant-Q）。

只依赖 numpy / scipy。所有时间都以源文件开头为 0 秒。
"""
from __future__ import annotations

import numpy as np
from scipy.io import wavfile
from scipy.signal import resample_poly

SR = 48000
ENV_HOP = 240            # 起音包络的帧移：5 ms，帧率 200 Hz
ENV_WIN = 1024           # 起音包络的窗长：21 ms（短窗，起音定位更准）
ENV_FS = SR / ENV_HOP    # 200 Hz
BAND_EDGES = [40, 100, 200, 400, 800, 1600, 3200, 6400, 16000]  # 8 个对数间隔的频带

MEL_HOP = 480            # 梅尔特征的帧移：10 ms
MEL_WIN = 2048
MEL_FS = SR / MEL_HOP    # 100 Hz
N_MEL = 40

CQ_SR = 12000            # 半音特征先降采样到 12 kHz
CQ_HOP = 240             # 20 ms
CQ_WIN = 4096            # 341 ms，低频分辨率 2.9 Hz
CQ_FS = CQ_SR / CQ_HOP   # 50 Hz
CQ_MIDI_LO = 36          # C2
CQ_MIDI_HI = 96          # C7


def load_wav(path: str):
    """读 16 位立体声 WAV，返回 (采样率, 立体声 float32, 单声道 float32)。"""
    sr, x = wavfile.read(path)
    if x.dtype == np.int16:
        x = x.astype(np.float32) / 32768.0
    elif x.dtype == np.int32:
        x = x.astype(np.float32) / 2147483648.0
    else:
        x = x.astype(np.float32)
    if x.ndim == 1:
        x = np.stack([x, x], axis=1)
    mono = x.mean(axis=1).astype(np.float32)
    return sr, x, mono


def stft_mag2(x: np.ndarray, win: int, hop: int, chunk: int = 4096) -> np.ndarray:
    """功率谱 |STFT|^2。帧 m 的中心在 m*hop 个采样（两头各补 win/2 个零）。

    返回形状 (帧数, win/2+1) 的 float32。分块算，省内存。
    """
    pad = win // 2
    xp = np.concatenate([np.zeros(pad, np.float32), x.astype(np.float32), np.zeros(pad + hop, np.float32)])
    n_frames = 1 + (len(x)) // hop
    w = np.hanning(win + 1)[:-1].astype(np.float32)
    out = np.empty((n_frames, win // 2 + 1), np.float32)
    idx0 = np.arange(win)[None, :]
    for s in range(0, n_frames, chunk):
        e = min(n_frames, s + chunk)
        starts = (np.arange(s, e) * hop)[:, None]
        frames = xp[starts + idx0] * w[None, :]
        spec = np.fft.rfft(frames, axis=1)
        out[s:e] = (spec.real ** 2 + spec.imag ** 2).astype(np.float32)
    return out


def band_onset_envelopes(mono: np.ndarray, sr: int = SR):
    """8 个频带的起音强度包络（帧率 200 Hz）。

    做法：每个频带的能量取对数压缩，再做一阶差分并半波整流（只留上升）。
    返回 (envs[频带, 帧], band_energy[频带, 帧])。
    """
    p = stft_mag2(mono, ENV_WIN, ENV_HOP)
    freqs = np.fft.rfftfreq(ENV_WIN, 1.0 / sr)
    n_b = len(BAND_EDGES) - 1
    energy = np.zeros((n_b, p.shape[0]), np.float32)
    for b in range(n_b):
        sel = (freqs >= BAND_EDGES[b]) & (freqs < BAND_EDGES[b + 1])
        if not sel.any():
            # 窗太短时最低频带可能没有频点，就取最近的一个
            sel = np.zeros_like(sel)
            sel[np.argmin(np.abs(freqs - 0.5 * (BAND_EDGES[b] + BAND_EDGES[b + 1])))] = True
        energy[b] = p[:, sel].sum(axis=1)
    # 对数压缩：相对于各频带自己的中位能量
    ref = np.median(energy, axis=1, keepdims=True) + 1e-12
    comp = np.log1p(100.0 * energy / ref)
    # 轻微平滑（3 帧 = 15 ms）后差分
    k = np.array([0.25, 0.5, 0.25], np.float32)
    comp_s = np.apply_along_axis(lambda v: np.convolve(v, k, mode="same"), 1, comp)
    d = np.diff(comp_s, axis=1, prepend=comp_s[:, :1])
    envs = np.maximum(d, 0.0).astype(np.float32)
    return envs, energy


def _mel(f):
    return 2595.0 * np.log10(1.0 + np.asarray(f, dtype=float) / 700.0)


def _imel(m):
    return 700.0 * (10.0 ** (np.asarray(m, dtype=float) / 2595.0) - 1.0)


def mel_filterbank(n_mel: int, win: int, sr: int, fmin: float = 40.0, fmax: float = 16000.0) -> np.ndarray:
    """三角梅尔滤波器组，形状 (n_mel, win/2+1)。"""
    freqs = np.fft.rfftfreq(win, 1.0 / sr)
    pts = _imel(np.linspace(_mel(fmin), _mel(fmax), n_mel + 2))
    fb = np.zeros((n_mel, len(freqs)), np.float32)
    for i in range(n_mel):
        lo, ce, hi = pts[i], pts[i + 1], pts[i + 2]
        up = (freqs - lo) / max(ce - lo, 1e-9)
        dn = (hi - freqs) / max(hi - ce, 1e-9)
        fb[i] = np.clip(np.minimum(up, dn), 0.0, None)
        s = fb[i].sum()
        if s > 0:
            fb[i] /= s
    return fb


def logmel(mono: np.ndarray, sr: int = SR):
    """对数梅尔能量（dB），帧率 100 Hz。返回 (logmel[帧, 40], 每帧总功率, 每帧谱重心 Hz)。"""
    p = stft_mag2(mono, MEL_WIN, MEL_HOP)
    fb = mel_filterbank(N_MEL, MEL_WIN, sr)
    m = p @ fb.T
    lm = 10.0 * np.log10(m + 1e-10)
    freqs = np.fft.rfftfreq(MEL_WIN, 1.0 / sr).astype(np.float32)
    tot = p.sum(axis=1)
    cent = (p @ freqs) / (tot + 1e-12)
    return lm.astype(np.float32), tot.astype(np.float32), cent.astype(np.float32)


def semitone_spectrogram(mono: np.ndarray, sr: int = SR, tuning_cents: float = 0.0):
    """类 constant-Q 的半音频带能量：MIDI 36..96，每个半音一个频带，帧率 50 Hz。

    tuning_cents：整体调音偏差（相对 A4=440 Hz），用来把频带中心对准实际音高。
    返回 (semi[帧, 61], midi 编号数组)。
    """
    y = resample_poly(mono.astype(np.float64), 1, sr // CQ_SR).astype(np.float32)
    p = stft_mag2(y, CQ_WIN, CQ_HOP)
    freqs = np.fft.rfftfreq(CQ_WIN, 1.0 / CQ_SR)
    midis = np.arange(CQ_MIDI_LO, CQ_MIDI_HI + 1)
    fb = np.zeros((len(midis), len(freqs)), np.float32)
    with np.errstate(divide="ignore"):
        bin_midi = 69.0 + 12.0 * np.log2(np.maximum(freqs, 1e-6) / 440.0) - tuning_cents / 100.0
    for i, m in enumerate(midis):
        # 以半音中心为峰的三角权重，半宽 1 个半音（相邻频带各占一半）
        wgt = np.clip(1.0 - np.abs(bin_midi - m), 0.0, None)
        if wgt.sum() <= 0:
            wgt[np.argmin(np.abs(bin_midi - m))] = 1.0
        fb[i] = wgt
    semi = p @ fb.T
    return semi.astype(np.float32), midis


def estimate_tuning_cents(mono: np.ndarray, sr: int = SR) -> float:
    """估计整体调音偏差（音分，-50..+50）。

    做法：在 12 kHz 的长窗谱上找显著谱峰，算每个峰离最近半音的音分偏差，
    按能量加权做圆周平均。
    """
    y = resample_poly(mono.astype(np.float64), 1, sr // CQ_SR).astype(np.float32)
    win = 8192
    p = stft_mag2(y, win, 2048)
    freqs = np.fft.rfftfreq(win, 1.0 / CQ_SR)
    lo = np.searchsorted(freqs, 100.0)
    hi = np.searchsorted(freqs, 2000.0)
    acc = 0.0 + 0.0j
    for fr in p[::2]:
        seg = fr[lo:hi]
        if seg.max() <= 0:
            continue
        # 局部峰值
        pk = np.where((seg[1:-1] > seg[:-2]) & (seg[1:-1] >= seg[2:]) & (seg[1:-1] > 0.05 * seg.max()))[0] + 1
        if len(pk) == 0:
            continue
        a, b, c = seg[pk - 1], seg[pk], seg[pk + 1]
        la, lb, lc = np.log(a + 1e-20), np.log(b + 1e-20), np.log(c + 1e-20)
        den = la - 2 * lb + lc
        off = np.where(np.abs(den) > 1e-12, 0.5 * (la - lc) / den, 0.0)
        f = (pk + lo + off) * (CQ_SR / win)
        midi = 69.0 + 12.0 * np.log2(f / 440.0)
        dev = midi - np.round(midi)          # -0.5..0.5 个半音
        acc += np.sum(np.sqrt(b) * np.exp(2j * np.pi * dev))
    return float(np.angle(acc) / (2 * np.pi) * 100.0)


def frame_rms_db(x_stereo: np.ndarray, sr: int, win_s: float = 0.05):
    """按 50 ms 分块的 RMS（dBFS），返回 (db 数组, 每块的起始时间)。"""
    n = int(round(win_s * sr))
    m = len(x_stereo) // n
    seg = x_stereo[: m * n].reshape(m, n, -1)
    rms = np.sqrt((seg.astype(np.float64) ** 2).mean(axis=(1, 2)))
    db = 20.0 * np.log10(rms + 1e-10)
    return db, np.arange(m) * win_s


def rms_db_between(x_stereo: np.ndarray, sr: int, t0: float, t1: float) -> float:
    """[t0, t1) 秒这一段的 RMS（dBFS）。"""
    a = max(0, int(round(t0 * sr)))
    b = min(len(x_stereo), int(round(t1 * sr)))
    if b <= a:
        return -120.0
    seg = x_stereo[a:b].astype(np.float64)
    return float(20.0 * np.log10(np.sqrt((seg ** 2).mean()) + 1e-10))
