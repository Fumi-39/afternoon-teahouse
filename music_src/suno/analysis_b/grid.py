# -*- coding: utf-8 -*-
"""节拍网格：先按恒定周期定一个参考网格，再用局部相位把它“贴”到实际的拍点上。

这里的“细拍”（tatum）指梳状滤波器里最强的那一层（八分音符层），拍子是它的两倍。
"""
from __future__ import annotations

import numpy as np

from feat import ENV_FS
import tempo


def tracked_grid(env: np.ndarray, period_frames: float, fs: float = ENV_FS,
                 win_s: float = 8.0, hop_s: float = 2.0, min_strength: float = 0.04) -> dict:
    """跟踪网格。

    1) 每 2 秒取一个 8 秒窗，量包络在细拍频率上的相位 -> 这一段拍点相对恒速网格的偏移；
    2) 相位太弱（脉冲不清楚）的窗不采用，用相邻的可靠窗插值；
    3) 第 k 个细拍的时间 = k*P + 偏移(k*P)。
    返回细拍时间数组（秒）、偏移曲线，以及偏移曲线的统计。
    """
    tr = tempo.local_phase_track(env, period_frames, fs, win_s=win_s, hop_s=hop_s)
    t = tr["t"]
    off = tr["offset_beats"] * period_frames / fs       # 秒
    st = tr["strength"]
    good = st >= min_strength
    if good.sum() < 3:
        good = np.ones_like(good)
    # 用可靠窗做线性插值，再做一次 3 点中值 + 3 点平均的平滑
    off_i = np.interp(t, t[good], off[good])
    med = off_i.copy()
    for i in range(1, len(off_i) - 1):
        med[i] = np.median(off_i[i - 1: i + 2])
    sm = np.convolve(np.pad(med, 1, mode="edge"), [0.25, 0.5, 0.25], mode="valid")
    P = period_frames / fs
    n_t = int(np.floor(len(env) / period_frames)) + 2
    k = np.arange(-1, n_t)
    base = k * P
    o = np.interp(base, t, sm)                           # 两头用端点值外推
    times = base + o
    return {"tatum_times": times, "track_t": t, "track_off": sm, "track_off_raw": off,
            "track_strength": st, "period_s": P}


def fine_offset(env: np.ndarray, times: np.ndarray, fs: float = ENV_FS, half_ms: float = 60.0,
                t_lo: float = 0.0, t_hi: float | None = None) -> dict:
    """在网格点两侧 ±60 ms 里求包络的平均形状，找峰的位置（毫秒）。

    这是“让网格上的包络能量最大”的那一步：返回应该给整条网格加上的偏移。
    """
    half = int(round(half_ms / 1000.0 * fs))
    n = len(env)
    sel = times[(times > 0.5) & (times < n / fs - 0.5)]
    if t_hi is not None:
        sel = sel[(sel >= t_lo) & (sel <= t_hi)]
    idx = np.arange(n)
    prof = np.zeros(2 * half + 1)
    for j, d in enumerate(range(-half, half + 1)):
        prof[j] = np.interp(sel * fs + d, idx, env).mean()
    kpk = int(np.argmax(prof))
    pos, val = tempo.parabolic(prof, kpk)
    return {"offset_s": (pos - half) / fs, "profile": prof, "peak": val, "mean": float(env.mean())}


def sample_on_grid(env: np.ndarray, times: np.ndarray, fs: float = ENV_FS, half_ms: float = 35.0) -> np.ndarray:
    """每个网格点附近 ±35 ms 内包络的最大值。"""
    half = int(round(half_ms / 1000.0 * fs))
    n = len(env)
    out = np.zeros(len(times))
    for i, t in enumerate(times):
        c = int(round(t * fs))
        a, b = max(0, c - half), min(n, c + half + 1)
        if b > a:
            out[i] = env[a:b].max()
    return out


def sync_mean(feat_frames: np.ndarray, frame_fs: float, times: np.ndarray) -> np.ndarray:
    """把逐帧特征按网格区间 [t_i, t_{i+1}) 取平均。返回 (len(times)-1, 维度)。"""
    n = feat_frames.shape[0]
    out = np.zeros((len(times) - 1,) + feat_frames.shape[1:], np.float64)
    for i in range(len(times) - 1):
        a = int(np.floor(times[i] * frame_fs))
        b = int(np.floor(times[i + 1] * frame_fs))
        a = min(max(a, 0), n - 1)
        b = min(max(b, a + 1), n)
        out[i] = feat_frames[a:b].mean(axis=0)
    return out


def chroma_from_semi(semi: np.ndarray, midis: np.ndarray, lo: int | None = None, hi: int | None = None) -> np.ndarray:
    """把半音频带折叠成 12 个音级。可限定 MIDI 范围（比如只看低音区）。"""
    sel = np.ones(len(midis), bool)
    if lo is not None:
        sel &= midis >= lo
    if hi is not None:
        sel &= midis <= hi
    ch = np.zeros(semi.shape[:-1] + (12,), np.float64)
    for j, m in enumerate(midis):
        if sel[j]:
            ch[..., m % 12] += semi[..., j]
    return ch


def cos_sim(a: np.ndarray, b: np.ndarray) -> np.ndarray:
    """按最后一维算余弦相似度。"""
    num = (a * b).sum(axis=-1)
    den = np.sqrt((a * a).sum(axis=-1) * (b * b).sum(axis=-1)) + 1e-20
    return num / den
