"""特征提取：音高谱（半音一格）、低音音高谱、频谱包络（mel 40 段）、起音强度。

用法：python music_src/suno/loop_a/f1/feats.py
输出：music_src/out/suno/loop_a/f1/feats.npz

时间轴：
- 起音强度和频谱包络：每 5 毫秒一帧（窗 1024 点 ≈ 21 毫秒）
- 音高谱：每 10 毫秒一帧（窗 8192 点 ≈ 171 毫秒；低音用 16384 点 ≈ 341 毫秒）
帧的时间 = 窗中心的时间。
"""
import numpy as np

from common import OUT, SR, load_src

HOP_ENV = 240        # 5 毫秒
WIN_ENV = 1024
HOP_PITCH = 480      # 10 毫秒
WIN_PITCH = 8192
WIN_BASS = 16384
N_MEL = 40
MIDI_LO, MIDI_HI = 24, 107      # C1～B7，一共 84 个半音
BASS_LO, BASS_HI = 28, 59       # E1～B3（低音用长窗单独算）


def frames(x: np.ndarray, win: int, hop: int, start: int, count: int) -> np.ndarray:
    """取第 start～start+count 帧（窗中心对齐，边上补零）"""
    idx = (np.arange(start, start + count) * hop)[:, None] + np.arange(win)[None, :] - win // 2
    ok = (idx >= 0) & (idx < len(x))
    out = np.where(ok, x[np.clip(idx, 0, len(x) - 1)], 0.0)
    return out


def stft_power(x: np.ndarray, win: int, hop: int, reducer, chunk: int = 512) -> np.ndarray:
    """分块做短时傅里叶变换，每块立刻用 reducer 压成小的特征，省内存"""
    total = len(x) // hop + 1
    w = np.hanning(win)
    scale = 1.0 / np.sum(w * w)
    outs = []
    for s in range(0, total, chunk):
        c = min(chunk, total - s)
        f = frames(x, win, hop, s, c) * w[None, :]
        p = (np.abs(np.fft.rfft(f, axis=1)) ** 2) * scale
        outs.append(reducer(p))
    return np.concatenate(outs, axis=0)


def mel_filterbank(win: int, n_mel: int, f_lo: float, f_hi: float) -> np.ndarray:
    def hz2mel(f):
        return 2595.0 * np.log10(1.0 + f / 700.0)

    def mel2hz(m):
        return 700.0 * (10.0 ** (m / 2595.0) - 1.0)

    freqs = np.fft.rfftfreq(win, 1.0 / SR)
    edges = mel2hz(np.linspace(hz2mel(f_lo), hz2mel(f_hi), n_mel + 2))
    fb = np.zeros((n_mel, len(freqs)))
    for i in range(n_mel):
        lo, mid, hi = edges[i], edges[i + 1], edges[i + 2]
        up = (freqs - lo) / (mid - lo)
        down = (hi - freqs) / (hi - mid)
        fb[i] = np.clip(np.minimum(up, down), 0.0, None)
    return fb, edges[1:-1]


def semitone_filterbank(win: int, midi_lo: int, midi_hi: int, tuning_cents: float) -> np.ndarray:
    """每个半音一个滤波器（对数频率上的高斯，宽度 ±0.5 个半音左右）"""
    freqs = np.fft.rfftfreq(win, 1.0 / SR)
    with np.errstate(divide="ignore"):
        midi = 69.0 + 12.0 * np.log2(np.maximum(freqs, 1e-6) / 440.0) - tuning_cents / 100.0
    fb = np.zeros((midi_hi - midi_lo + 1, len(freqs)))
    for i, m in enumerate(range(midi_lo, midi_hi + 1)):
        fb[i] = np.exp(-0.5 * ((midi - m) / 0.3) ** 2)
    fb[:, freqs < 20.0] = 0.0
    return fb


def estimate_tuning(mono: np.ndarray) -> float:
    """量整首歌的音高比 A=440 偏了多少音分：找强的频谱峰，看它们离最近的半音差多少"""
    win, hop = 16384, 4800
    w = np.hanning(win)
    freqs = np.fft.rfftfreq(win, 1.0 / SR)
    devs, weights = [], []
    for s in range(0, len(mono) // hop):
        f = frames(mono, win, hop, s, 1)[0] * w
        mag = np.abs(np.fft.rfft(f))
        lo, hi = np.searchsorted(freqs, 150.0), np.searchsorted(freqs, 2000.0)
        seg = mag[lo:hi]
        if seg.max() <= 0:
            continue
        peaks = np.where((seg[1:-1] > seg[:-2]) & (seg[1:-1] >= seg[2:]) & (seg[1:-1] > 0.1 * seg.max()))[0] + 1
        for pk in peaks:
            a, b, c = np.log(seg[pk - 1] + 1e-12), np.log(seg[pk] + 1e-12), np.log(seg[pk + 1] + 1e-12)
            off = 0.5 * (a - c) / (a - 2 * b + c)
            fr = (lo + pk + off) * SR / win
            midi = 69.0 + 12.0 * np.log2(fr / 440.0)
            devs.append((midi - np.round(midi)) * 100.0)
            weights.append(seg[pk])
    devs, weights = np.array(devs), np.array(weights)
    # 音分是「绕圈」的量（-50 和 +50 是同一个），用圆周平均
    ang = devs / 100.0 * 2 * np.pi
    mean = np.angle(np.sum(weights * np.exp(1j * ang))) / (2 * np.pi) * 100.0
    conc = np.abs(np.sum(weights * np.exp(1j * ang))) / np.sum(weights)
    return float(mean), float(conc)


def main() -> int:
    src = load_src()
    mono = src.mean(axis=1)
    side = (src[:, 0] - src[:, 1]) * 0.5

    tuning, conc = estimate_tuning(mono)
    print(f"音高偏差：{tuning:+.1f} 音分（集中度 {conc:.2f}，1 表示所有峰都偏得一样）")

    # 1) 频谱包络（mel 40 段）和起音强度，5 毫秒一帧
    fb_mel, mel_centers = mel_filterbank(WIN_ENV, N_MEL, 40.0, 16000.0)
    mel = stft_power(mono, WIN_ENV, HOP_ENV, lambda p: p @ fb_mel.T)
    mel_side = stft_power(side, WIN_ENV, HOP_ENV, lambda p: p @ fb_mel.T)
    logmel = np.log1p(mel * 1e5)          # 压缩，接近听感
    lag = 2                               # 和 10 毫秒之前比
    diff = np.maximum(logmel[lag:] - logmel[:-lag], 0.0)
    onset = np.concatenate([np.zeros(lag), diff.sum(axis=1)])
    # 分频段的起音：低（<200 Hz）、中（200～2000）、高（>2000）
    lo_b, hi_b = mel_centers < 200.0, mel_centers > 2000.0
    mid_b = ~lo_b & ~hi_b
    onset_bands = np.stack([np.concatenate([np.zeros(lag), diff[:, m].sum(axis=1)]) for m in (lo_b, mid_b, hi_b)], axis=1)

    # 2) 音高谱，10 毫秒一帧
    fb_p = semitone_filterbank(WIN_PITCH, MIDI_LO, MIDI_HI, tuning)
    pitch = stft_power(mono, WIN_PITCH, HOP_PITCH, lambda p: p @ fb_p.T)
    fb_b = semitone_filterbank(WIN_BASS, BASS_LO, BASS_HI, tuning)
    bass = stft_power(mono, WIN_BASS, HOP_PITCH, lambda p: p @ fb_b.T)

    OUT.mkdir(parents=True, exist_ok=True)
    np.savez_compressed(
        OUT / "feats.npz",
        mel=mel.astype(np.float32), mel_side=mel_side.astype(np.float32),
        mel_centers=mel_centers, onset=onset.astype(np.float32),
        onset_bands=onset_bands.astype(np.float32),
        pitch=pitch.astype(np.float32), bass=bass.astype(np.float32),
        tuning=np.array([tuning, conc]),
        hop_env=np.array(HOP_ENV), hop_pitch=np.array(HOP_PITCH),
        midi_lo=np.array(MIDI_LO), bass_lo=np.array(BASS_LO),
    )
    print(f"mel {mel.shape}，音高谱 {pitch.shape}，低音 {bass.shape}，已写到 feats.npz")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
