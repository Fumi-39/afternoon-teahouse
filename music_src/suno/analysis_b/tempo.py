# -*- coding: utf-8 -*-
"""速度估计。

1) 梳状滤波器共振器组：对 8 个频带的起音包络各算一遍，求共振能量随周期的曲线；
2) 在倍频/三分频关系的候选里，用“脉冲清晰度 + 速度偏好”选出拍子这一层；
3) 精确周期：先用自相关在越来越大的滞后上逐级细化，再用“前三分之一 × 后三分之一”
   的互相关把周期定到很细（滞后必须是整数个拍子），同时暴露速度漂移。
"""
from __future__ import annotations

import numpy as np

from feat import ENV_FS

BPM_LO = 40.0
BPM_HI = 240.0


def comb_bank(envs: np.ndarray, fs: float = ENV_FS, bpm_grid: np.ndarray | None = None, t_half: float = 4.0):
    """梳状滤波器共振器组。

    每个共振器：y[n] = (1-a) x[n] + a y[n-L]，L = 周期（可以是小数个帧），
    a = 0.5 ** (周期 / t_half)（所有周期的衰减半衰期相同）。
    输出能量直接在频域算：E = sum |X(w)|^2 |H(w)|^2，H = (1-a)/(1 - a e^{-jwL})。
    再除以白噪声输入时的期望能量 (1-a)/(1+a)，得到“共振增益”。
    返回 (bpm_grid, gain[频带, 候选])。
    """
    if bpm_grid is None:
        bpm_grid = np.arange(BPM_LO, BPM_HI + 1e-9, 0.1)
    n_b, n = envs.shape
    x = envs - envs.mean(axis=1, keepdims=True)
    nfft = int(2 ** np.ceil(np.log2(n)))
    X2 = np.abs(np.fft.rfft(x, nfft, axis=1)) ** 2          # (频带, 频点)
    w = 2 * np.pi * np.arange(X2.shape[1]) / nfft            # 弧度/帧
    tot = X2.sum(axis=1) + 1e-20
    gain = np.zeros((n_b, len(bpm_grid)), np.float64)
    for i, bpm in enumerate(bpm_grid):
        L = 60.0 / bpm * fs
        a = 0.5 ** ((60.0 / bpm) / t_half)
        H2 = (1 - a) ** 2 / (1 + a * a - 2 * a * np.cos(w * L))
        e = X2 @ H2
        gain[:, i] = e / tot / ((1 - a) / (1 + a))
    return bpm_grid, gain


def fold_profile(env: np.ndarray, period_frames: float, n_bins: int = 48) -> np.ndarray:
    """把包络按周期折叠，得到一个周期内的平均能量分布（长度 n_bins）。"""
    n = len(env)
    ph = (np.arange(n) / period_frames) % 1.0
    idx = np.minimum((ph * n_bins).astype(int), n_bins - 1)
    s = np.bincount(idx, weights=env, minlength=n_bins)
    c = np.bincount(idx, minlength=n_bins)
    return s / np.maximum(c, 1)


def pulse_clarity(env: np.ndarray, period_frames: float) -> dict:
    """脉冲清晰度：包络按周期折叠后，能量有多集中在一个相位上。

    peak_ratio = 最强相位（±1 格）的平均值 / 全周期平均值；
    resultant = 基频分量的归一化幅度（0..1）。
    """
    prof = fold_profile(env, period_frames)
    k = int(np.argmax(prof))
    nb = len(prof)
    peak = (prof[(k - 1) % nb] + prof[k] + prof[(k + 1) % nb]) / 3.0
    mean = prof.mean() + 1e-12
    ang = 2 * np.pi * np.arange(nb) / nb
    res = np.abs(np.sum(prof * np.exp(1j * ang))) / (prof.sum() + 1e-12)
    return {"peak_ratio": float(peak / mean), "resultant": float(res), "phase": float(k / nb)}


def tempo_prior(bpm: float, center: float = 100.0, octaves: float = 0.55) -> float:
    """速度偏好：以 100 BPM 为中心的对数高斯（标准差 0.55 个八度）。"""
    return float(np.exp(-0.5 * (np.log2(bpm / center) / octaves) ** 2))


def pick_peaks(y: np.ndarray, min_dist: int, n_max: int = 12):
    """简单的峰值挑选：局部最大，按高度排序，互相之间至少隔 min_dist 个点。"""
    cand = np.where((y[1:-1] > y[:-2]) & (y[1:-1] >= y[2:]))[0] + 1
    cand = cand[np.argsort(-y[cand])]
    out = []
    for c in cand:
        if all(abs(c - o) >= min_dist for o in out):
            out.append(int(c))
        if len(out) >= n_max:
            break
    return out


def parabolic(y: np.ndarray, k: int):
    """三点抛物线插值，返回 (小数位置, 峰值)。"""
    if k <= 0 or k >= len(y) - 1:
        return float(k), float(y[k])
    a, b, c = y[k - 1], y[k], y[k + 1]
    den = a - 2 * b + c
    if abs(den) < 1e-20:
        return float(k), float(b)
    off = 0.5 * (a - c) / den
    return float(k + off), float(b - 0.25 * (a - c) * off)


def choose_tempo(envs: np.ndarray, fs: float = ENV_FS) -> dict:
    """从梳状滤波器组的结果里选拍子周期。返回候选表和选中的 BPM（粗值）。"""
    bpm_grid, gain = comb_bank(envs, fs)
    # 各频带等权相加（每个频带的增益已经是相对白噪声的归一化值）
    total = gain.sum(axis=0)
    env_sum = envs.sum(axis=0)
    # 1) 梳状滤波器里最强的峰 = 参考脉冲（通常是最细的那层规则脉冲，八分音符）
    k_top = int(np.argmax(total))
    pos, gmax = parabolic(total, k_top)
    ref_bpm = float(np.interp(pos, np.arange(len(bpm_grid)), bpm_grid))

    # 2) 傅里叶速度谱：包络在每个速度频率上的归一化幅度（= “这个周期内有没有轻重之分”）
    n = len(env_sum)
    t = np.arange(n) / fs
    ft = np.zeros(len(bpm_grid))
    step = 5                                   # 每 0.5 BPM 算一个点就够用来估计噪声底
    for i in range(0, len(bpm_grid), step):
        ft[i] = np.abs(np.sum(env_sum * np.exp(-2j * np.pi * bpm_grid[i] / 60.0 * t))) / (env_sum.sum() + 1e-12)
    floor = float(np.median(ft[::step]))

    def accent(bpm):
        # 在 ±1% 里细找一下最大值（速度有极小误差时幅度会掉）
        best = 0.0
        for b in np.linspace(bpm * 0.99, bpm * 1.01, 21):
            v = np.abs(np.sum(env_sum * np.exp(-2j * np.pi * b / 60.0 * t))) / (env_sum.sum() + 1e-12)
            best = max(best, float(v))
        return best

    # 3) 只在和参考脉冲成整数倍关系的“嵌套层”里选拍子：
    #    这一层必须有效（梳状增益够高，且周期内有清楚的轻重 = 脉冲清晰度超过噪声底的 4 倍），
    #    在有效层里取最接近人习惯数拍子的速度（以 100 BPM 为中心的对数高斯偏好）。
    levels = []
    for name, mul in (("x2", 2.0), ("x1", 1.0), ("/2", 0.5), ("/3", 1 / 3.0), ("/4", 0.25), ("/6", 1 / 6.0)):
        b = ref_bpm * mul
        if not (BPM_LO <= b <= BPM_HI):
            continue
        lo = np.searchsorted(bpm_grid, b * 0.985)
        hi = np.searchsorted(bpm_grid, b * 1.015) + 1
        cg = float(total[lo:hi].max())
        acc = accent(b)
        P = 60.0 / b * fs
        pc = pulse_clarity(env_sum, P)
        valid = bool(cg > 0.25 * gmax and acc > 4.0 * floor)
        levels.append({"level": name, "bpm": b, "comb_gain": cg, "comb_rel": cg / gmax,
                       "pulse_clarity": acc, "clarity_over_floor": acc / (floor + 1e-12),
                       "fold_peak_ratio": pc["peak_ratio"], "prior": tempo_prior(b), "valid": valid})
    valid_levels = [lv for lv in levels if lv["valid"]] or levels
    tactus = max(valid_levels, key=lambda lv: lv["prior"])

    # 另外把梳状曲线上的前几个峰也留下来（给报告用）
    peaks = pick_peaks(total, min_dist=15, n_max=8)
    comb_peaks = []
    for k in peaks:
        pos, val = parabolic(total, k)
        comb_peaks.append({"bpm": float(np.interp(pos, np.arange(len(bpm_grid)), bpm_grid)), "comb_gain": float(val)})
    return {"bpm_grid": bpm_grid, "comb_total": total, "comb_bands": gain, "ref_bpm": ref_bpm,
            "levels": levels, "tactus_bpm": tactus["bpm"], "tactus_level": tactus["level"],
            "clarity_floor": floor, "comb_peaks": comb_peaks,
            "per_band_top_bpm": [float(bpm_grid[int(np.argmax(gain[b]))]) for b in range(gain.shape[0])]}


def _acf(x: np.ndarray, max_lag: int) -> np.ndarray:
    """归一化自相关（无偏：每个滞后除以重叠长度）。"""
    x = x - x.mean()
    n = len(x)
    nfft = int(2 ** np.ceil(np.log2(2 * n)))
    X = np.fft.rfft(x, nfft)
    r = np.fft.irfft(np.abs(X) ** 2, nfft)[: max_lag + 1]
    r = r / (n - np.arange(max_lag + 1))
    return r / (r[0] + 1e-20)


def refine_period_acf(env: np.ndarray, period_frames: float, fs: float = ENV_FS) -> dict:
    """用自相关逐级细化周期：依次看 4、8、16……个拍子处的峰，每一级都把周期修得更准。"""
    n = len(env)
    max_lag = int(min(n * 0.6, n - 10))
    r = _acf(env, max_lag)
    P = float(period_frames)
    steps = []
    m = 4
    while m * P < max_lag - 5:
        center = m * P
        half = max(2, int(round(0.2 * P)))       # 搜索范围：±0.2 拍
        lo = int(round(center)) - half
        hi = int(round(center)) + half + 1
        k = lo + int(np.argmax(r[lo:hi]))
        pos, val = parabolic(r, k)
        P_new = pos / m
        steps.append({"beats": m, "lag_frames": pos, "acf": val, "period_s": P_new / fs})
        P = P_new
        m *= 2
    return {"period_frames": P, "steps": steps}


def refine_period_thirds(env: np.ndarray, period_frames: float, fs: float = ENV_FS,
                         t_start: float = 0.0, t_end: float | None = None) -> dict:
    """前三分之一 × 后三分之一互相关。

    把 [t_start, t_end] 分成三段，取第一段 A 和第三段 C。若全曲周期恒定为 P，
    则 C 相对 A 的位移 D + 滞后 必须是 P 的整数倍。找互相关最大的滞后，
    得到 P = (D + lag) / k，k 取最接近的整数。k 有两百左右，所以 P 的精度被放大两百倍。
    同时把次强峰也列出来，用来判断 k 有没有可能差 1。
    """
    n = len(env)
    a0 = int(round(t_start * fs))
    a1 = n if t_end is None else int(round(t_end * fs))
    seg = (a1 - a0) // 3
    A = env[a0: a0 + seg].astype(np.float64)
    C = env[a0 + 2 * seg: a0 + 3 * seg].astype(np.float64)
    A = A - A.mean()
    C = C - C.mean()
    D = 2 * seg                                   # C 起点相对 A 起点的位移（帧）
    max_lag = int(round(8 * period_frames))       # 搜 ±8 拍
    lags = np.arange(-max_lag, max_lag + 1)
    cc = np.zeros(len(lags))
    na = np.sqrt((A ** 2).sum()) + 1e-20
    nc = np.sqrt((C ** 2).sum()) + 1e-20
    for i, lag in enumerate(lags):
        if lag >= 0:
            u = A[: seg - lag]
            v = C[lag:]
        else:
            u = A[-lag:]
            v = C[: seg + lag]
        cc[i] = float(u @ v) / (na * nc)
    # 找所有峰，每个峰对应一个 k
    pk = pick_peaks(cc, min_dist=max(2, int(0.3 * period_frames)), n_max=9)
    res = []
    for k in pk:
        pos, val = parabolic(cc, k)
        lag = pos - max_lag
        tot = D + lag
        kk = int(round(tot / period_frames))
        res.append({"lag_frames": lag, "corr": val, "k_beats": kk, "period_frames": tot / kk,
                    "frac_beat_err": tot / period_frames - kk})
    res.sort(key=lambda d: -d["corr"])
    best = res[0] if res else None
    return {"peaks": res, "best": best, "segment_s": seg / fs}


def local_phase_track(env: np.ndarray, period_frames: float, fs: float = ENV_FS,
                      win_s: float = 12.0, hop_s: float = 2.0) -> dict:
    """局部拍相位跟踪：每个 12 秒窗里，算包络在“拍频”上的复数傅里叶系数，
    它的辐角就是这一段里拍点相对于恒速网格的偏移。把偏移随时间展开，
    就能看到速度是不是漂了（直线 = 周期有小误差；弯曲 = 速度在变）。
    """
    n = len(env)
    win = int(round(win_s * fs))
    hop = int(round(hop_s * fs))
    w = np.hanning(win)
    t = np.arange(n)
    carrier = np.exp(-2j * np.pi * t / period_frames)
    centers, offs, mags = [], [], []
    for s in range(0, n - win + 1, hop):
        seg = env[s: s + win] * w
        c = np.sum(seg * carrier[s: s + win])
        centers.append((s + win / 2) / fs)
        # 辐角 -> 拍点偏移（单位：拍）。包络峰在 t0 + kP 时，c 的辐角 = -2*pi*t0/P
        offs.append(-np.angle(c) / (2 * np.pi))
        mags.append(np.abs(c) / (seg.sum() + 1e-12))
    offs = np.unwrap(np.array(offs) * 2 * np.pi) / (2 * np.pi)
    return {"t": np.array(centers), "offset_beats": offs, "strength": np.array(mags)}
