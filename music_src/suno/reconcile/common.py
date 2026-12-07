"""核对员的公用函数：读 WAV、自己的一套特征（故意和两位分析员的做法不同）。

- 起音包络：时域滤波器组（6 个频段的带通 → 平方 → 平滑 → 对数 → 正向差分），1 ms 一个点。
  两位分析员都用 STFT 频谱通量；这里换成时域做法，时间精度不受窗长影响。
- chroma：12 kHz、4096 点窗（分辨率 2.9 Hz），按音分映射到 12 个音级；低音 chroma 只取 40–260 Hz。
- 音色：24 个对数频段的能量（dB）。
- 响度：分频段的 RMS 曲线。

缓存和中间结果放在临时目录（环境变量 RECON_CACHE；没设就用系统临时目录），不放进仓库。
"""
import json
import os
import tempfile
from pathlib import Path

import numpy as np
from scipy import signal
from scipy.io import wavfile

ROOT = Path(__file__).resolve().parents[3]
OUT = ROOT / "music_src" / "out" / "suno"
KEYS = ["biz_a", "biz_b", "title", "rest"]
SR = 48000
ENV_SR = 1000          # 起音包络的采样率（1 ms）
CACHE = Path(os.environ.get("RECON_CACHE") or (Path(tempfile.gettempdir()) / "teahouse_reconcile_cache"))
CACHE.mkdir(parents=True, exist_ok=True)

BANDS = [(40, 160), (160, 400), (400, 1000), (1000, 2500), (2500, 6000), (6000, 16000)]


def load(key: str) -> np.ndarray:
    """读原曲 → float32 双声道（-1～1）。只读，不写。"""
    sr, data = wavfile.read(OUT / f"{key}_src.wav")
    assert sr == SR and data.dtype == np.int16 and data.ndim == 2
    return data.astype(np.float32) / 32768.0


def load_reports() -> tuple:
    a = json.loads((OUT / "analysis_a.json").read_text(encoding="utf-8"))["tracks"]
    b = json.loads((OUT / "analysis_b.json").read_text(encoding="utf-8"))["tracks"]
    return a, b


def db(v) -> np.ndarray:
    return 10.0 * np.log10(np.maximum(v, 1e-12))


def band_power_env(mono: np.ndarray, lo: float, hi: float, smooth_ms: float = 8.0) -> np.ndarray:
    """某个频段的功率包络，降到 ENV_SR。零相位滤波，不引入延迟。"""
    sos = signal.butter(4, [lo, hi], btype="bandpass", fs=SR, output="sos")
    y = signal.sosfiltfilt(sos, mono.astype(np.float64))
    p = y * y
    # 平滑窗（Hann），再整数抽取
    m = max(3, int(round(smooth_ms * 1e-3 * SR)) | 1)
    w = np.hanning(m + 2)[1:-1]
    w /= w.sum()
    p = signal.fftconvolve(p, w, mode="same")
    step = SR // ENV_SR
    return np.maximum(p[::step], 0.0)


def onset_envelopes(mono: np.ndarray) -> dict:
    """返回 {'all': 全频段起音包络, 'low': 低频段起音包络, 'bands': 各频段功率包络(dB)}，都是 1 ms 一个点。"""
    flux = []
    pw = []
    for lo, hi in BANDS:
        p = band_power_env(mono, lo, hi)
        pw.append(p)
        lg = np.log1p(p * 1e5)                     # 对数压缩，轻的音也算数
        d = np.diff(lg, prepend=lg[0])
        flux.append(np.maximum(d, 0.0))
    flux = np.array(flux)
    # 每个频段按自己的中位强度归一，免得某一段压倒其他
    scale = np.array([np.percentile(f[f > 0], 95) if np.any(f > 0) else 1.0 for f in flux])
    fl = flux / scale[:, None]
    return {"all": fl.sum(axis=0), "low": fl[0], "mid": fl[1:4].sum(axis=0), "bands_power": np.array(pw)}


def stft_mag(x: np.ndarray, sr: int, n_fft: int, hop: int) -> tuple:
    """幅度谱。返回 (S[frames, bins], 每帧中心时间, 各 bin 频率)。"""
    f, t, z = signal.stft(x, fs=sr, window="hann", nperseg=n_fft, noverlap=n_fft - hop,
                          boundary="zeros", padded=True)
    return np.abs(z).T.astype(np.float32), t, f


def chroma_features(mono: np.ndarray, tuning_cents: float = 2.5) -> dict:
    """12 kHz、4096 点窗的 chroma 和低音 chroma，约 23 帧/秒。"""
    sr = 12000
    y = signal.resample_poly(mono.astype(np.float64), 1, 4)
    n_fft, hop = 4096, 512
    S, t, f = stft_mag(y, sr, n_fft, hop)
    P = S.astype(np.float64) ** 2
    a4 = 440.0 * 2 ** (tuning_cents / 1200.0)

    def fold(fmin: float, fmax: float) -> np.ndarray:
        sel = (f >= fmin) & (f <= fmax)
        midi = 69 + 12 * np.log2(f[sel] / a4)
        pc = np.mod(np.round(midi).astype(int), 12)
        dev = np.abs(midi - np.round(midi))
        wgt = np.cos(np.pi * dev) ** 2               # 离音高中心越远权重越小
        out = np.zeros((P.shape[0], 12))
        for c in range(12):
            m = pc == c
            if m.any():
                out[:, c] = (P[:, sel][:, m] * wgt[m]).sum(axis=1)
        return out

    return {"t": t, "chroma": fold(110.0, 2000.0), "bass": fold(40.0, 260.0)}


def mel_like(mono: np.ndarray) -> dict:
    """24 个对数间隔频段的能量（dB），20 ms 一帧，用来比音色和亮度。"""
    sr = 24000
    y = signal.resample_poly(mono.astype(np.float64), 1, 2)
    n_fft, hop = 1024, 480
    S, t, f = stft_mag(y, sr, n_fft, hop)
    P = S.astype(np.float64) ** 2
    edges = np.geomspace(50.0, 11000.0, 25)
    out = np.zeros((P.shape[0], 24))
    for i in range(24):
        m = (f >= edges[i]) & (f < edges[i + 1])
        if m.any():
            out[:, i] = P[:, m].sum(axis=1)
    return {"t": t, "mel_db": db(out + 1e-10), "edges": edges}


def features(key: str) -> dict:
    """算好（或从缓存读）一首歌的全部特征。"""
    cf = CACHE / f"{key}_feat.npz"
    if cf.exists():
        z = np.load(cf)
        return {k: z[k] for k in z.files}
    x = load(key)
    mono = x.mean(axis=1)
    env = onset_envelopes(mono)
    ch = chroma_features(mono)
    ml = mel_like(mono)
    # 分频段 RMS（功率），10 ms 一个点
    out = {
        "env_all": env["all"].astype(np.float32), "env_low": env["low"].astype(np.float32),
        "env_mid": env["mid"].astype(np.float32),
        "bands_power": env["bands_power"].astype(np.float32),
        "ch_t": ch["t"], "chroma": ch["chroma"].astype(np.float32), "bass": ch["bass"].astype(np.float32),
        "mel_t": ml["t"], "mel_db": ml["mel_db"].astype(np.float32),
        "dur": np.array(len(mono) / SR),
    }
    # 全频段功率，1 ms 一个点（用来量响度曲线）
    p = mono.astype(np.float64) ** 2
    k = SR // ENV_SR
    nfr = len(p) // k
    out["pow_1ms"] = p[:nfr * k].reshape(nfr, k).mean(axis=1).astype(np.float32)
    np.savez(cf, **out)
    return out


def rms_db(pow_1ms: np.ndarray, t0: float, t1: float) -> float:
    """[t0, t1) 的平均响度（dBFS）。"""
    a, b = max(0, int(round(t0 * ENV_SR))), min(len(pow_1ms), int(round(t1 * ENV_SR)))
    if b <= a:
        return float("nan")
    return float(db(np.mean(pow_1ms[a:b])))


def seg_mean(t: np.ndarray, m: np.ndarray, t0: float, t1: float) -> np.ndarray:
    """帧特征 m 在 [t0, t1) 内的平均。"""
    sel = (t >= t0) & (t < t1)
    if not sel.any():
        return np.full(m.shape[1], np.nan)
    return m[sel].mean(axis=0)


def cosine(u: np.ndarray, v: np.ndarray) -> float:
    nu, nv = np.linalg.norm(u), np.linalg.norm(v)
    return float(u @ v / (nu * nv)) if nu > 0 and nv > 0 else 0.0


def pick_onsets(env: np.ndarray, min_gap_ms: int = 50, rel: float = 1.0) -> tuple:
    """在起音包络上挑峰：比前后 ±min_gap 都高，而且高过局部（±0.75 s）中位数的若干倍。
    返回 (时间秒, 强度)。"""
    n = len(env)
    w = np.hanning(9)
    e = np.convolve(env, w / w.sum(), mode="same")
    mx = signal.argrelmax(e, order=min_gap_ms)[0]
    # 局部门限
    half = 750
    c = np.concatenate([[0.0], np.cumsum(e)])
    lo = np.clip(mx - half, 0, n)
    hi = np.clip(mx + half, 0, n)
    local = (c[hi] - c[lo]) / np.maximum(hi - lo, 1)
    keep = e[mx] > rel * 3.0 * local
    return mx[keep] / ENV_SR, e[mx[keep]]
