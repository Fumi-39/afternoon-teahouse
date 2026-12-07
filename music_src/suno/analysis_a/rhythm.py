# -*- coding: utf-8 -*-
"""节奏：速度（自相关 / 速度图）、拍点（动态规划 + 梳状相位搜索）、整曲最小二乘细化。"""
import numpy as np
from scipy import signal
from scipy.ndimage import gaussian_filter1d, uniform_filter1d


# ---------- 起音包络预处理 ----------

def normalize_envelope(env, fps, mean_win_s=1.0):
    """减掉局部均值、半波整流、除以标准差。"""
    e = env.astype(np.float64)
    local = uniform_filter1d(e, size=max(3, int(mean_win_s * fps)), mode="nearest")
    e = np.maximum(e - local, 0.0)
    s = e.std()
    return e / (s + 1e-12)


def calibrate_onset_bias(onset_fn, sr, fps):
    """用合成拨弦（瞬时起音、指数衰减）标定“包络峰值时间 - 真实起音时间”的偏差（秒）。

    起音包络来自加窗的 STFT 再做差分，峰值位置和真实起音之间有一个固定的小偏差，
    这里量出来，后面统一扣掉，保证报告的时间对得上真正的起音。
    """
    rng = np.random.default_rng(7)
    dur = 12.0
    x = np.zeros(int(dur * sr), dtype=np.float32)
    true_times = np.arange(1.0, dur - 1.0, 0.5) + rng.uniform(-0.002, 0.002, 20)[: len(np.arange(1.0, dur - 1.0, 0.5))]
    t = np.arange(int(0.4 * sr)) / sr
    for k, tt in enumerate(true_times):
        f0 = 220.0 * 2 ** (rng.integers(0, 12) / 12.0)
        pluck = sum(np.sin(2 * np.pi * f0 * h * t) / h for h in range(1, 6)) * np.exp(-t / 0.12)
        a = int(round(tt * sr))
        x[a:a + len(pluck)] += (0.2 * pluck).astype(np.float32)
    x += (1e-4 * rng.standard_normal(len(x))).astype(np.float32)
    env = onset_fn(x)["full"]
    env_n = normalize_envelope(env, fps)
    offsets = []
    for tt in true_times:
        a = int((tt - 0.06) * fps)
        b = int((tt + 0.06) * fps)
        seg = env_n[a:b]
        peak = a + parabolic_peak(seg)
        offsets.append(peak / fps - tt)
    return float(np.median(offsets)), float(np.std(offsets))


def parabolic_peak(seg):
    """一小段里的最大值位置，抛物线插值到亚帧精度。"""
    i = int(np.argmax(seg))
    if 0 < i < len(seg) - 1:
        y0, y1, y2 = seg[i - 1], seg[i], seg[i + 1]
        den = y0 - 2 * y1 + y2
        if abs(den) > 1e-12:
            return i + 0.5 * (y0 - y2) / den
    return float(i)


# ---------- 速度 ----------

def autocorr(e):
    """无偏自相关（FFT 实现），lag 0 归一化为 1。"""
    n = len(e)
    nfft = 1 << int(np.ceil(np.log2(2 * n)))
    f = np.fft.rfft(e - e.mean(), nfft)
    ac = np.fft.irfft(f * np.conj(f), nfft)[:n]
    ac = ac / np.maximum(n - np.arange(n), 1)
    return ac / (ac[0] + 1e-12)


def acf_peaks(ac, fps, bpm_min=30.0, bpm_max=320.0, top=12):
    """自相关在 [bpm_min, bpm_max] 对应的滞后范围里的峰（按高度排序）。"""
    lo = int(np.floor(60.0 / bpm_max * fps))
    hi = int(np.ceil(60.0 / bpm_min * fps))
    seg = ac[lo:hi + 1]
    idx, _ = signal.find_peaks(seg)
    out = []
    for i in idx:
        lag = lo + i
        # 抛物线插值
        y0, y1, y2 = ac[lag - 1], ac[lag], ac[lag + 1]
        den = y0 - 2 * y1 + y2
        frac = 0.5 * (y0 - y2) / den if abs(den) > 1e-12 else 0.0
        out.append({"lag_s": (lag + frac) / fps, "bpm": 60.0 * fps / (lag + frac),
                    "acf": float(y1)})
    out.sort(key=lambda d: -d["acf"])
    return out[:top]


def fold_profile(e, fps, period_s, n_bins=None, t_lo=None, t_hi=None):
    """把包络按周期折叠（脉冲星搜周期的做法）：返回一个周期内各相位的平均起音强度。"""
    n = len(e)
    t = np.arange(n) / fps
    if t_lo is not None:
        m = (t >= t_lo) & (t < t_hi)
        t, v = t[m], e[m]
    else:
        v = e
    if n_bins is None:
        n_bins = max(8, int(round(period_s * fps)))
    ph = (t / period_s) % 1.0
    b = np.minimum((ph * n_bins).astype(int), n_bins - 1)
    sums = np.bincount(b, weights=v, minlength=n_bins)
    cnt = np.bincount(b, minlength=n_bins)
    return sums / np.maximum(cnt, 1)


def pulse_salience(e, fps, period_s):
    """某个周期“解释起音”的能力：折叠后最强相位（±10 ms 平滑）的平均强度 / 全曲平均强度。"""
    prof = fold_profile(e, fps, period_s)
    k = max(1, int(round(0.010 * fps)))
    sm = uniform_filter1d(prof, size=2 * k + 1, mode="wrap")
    return float(sm.max() / (e.mean() + 1e-12)), float(np.argmax(sm) / len(sm) * period_s)


def refine_period_fold(e, fps, period_s, span=0.01, steps=801):
    """在 period*(1±span) 里细扫周期，找让折叠峰最高的那个（整曲恒速假设下最准）。"""
    best = (-1.0, period_s, 0.0)
    curve = []
    for p in np.linspace(period_s * (1 - span), period_s * (1 + span), steps):
        s, ph = pulse_salience(e, fps, p)
        curve.append(s)
        if s > best[0]:
            best = (s, p, ph)
    return best[1], best[2], best[0], np.array(curve)


def tempogram_track(e, fps, win_s=12.0, hop_s=4.0, bpm_lo=40.0, bpm_hi=260.0):
    """分窗自相关，看速度随时间稳不稳。返回 (窗中心时间, 各窗 ACF 矩阵, 滞后秒)。"""
    w = int(win_s * fps)
    h = int(hop_s * fps)
    lo = int(60.0 / bpm_hi * fps)
    hi = int(60.0 / bpm_lo * fps)
    centers, rows = [], []
    for s in range(0, len(e) - w + 1, h):
        seg = e[s:s + w]
        if seg.std() < 1e-9:
            continue
        ac = autocorr(seg)
        rows.append(ac[lo:hi + 1])
        centers.append((s + w / 2) / fps)
    return np.array(centers), np.array(rows), np.arange(lo, hi + 1) / fps


# ---------- 拍点 ----------

def dp_beat_track(e, fps, period_s, tightness=100.0):
    """Ellis (2007) 的动态规划拍点跟踪。返回拍点时间（秒，未做偏差校正）。"""
    n = len(e)
    period = period_s * fps
    es = gaussian_filter1d(e, sigma=max(1.0, 0.012 * fps))
    lo = int(round(period * 0.5))
    hi = int(round(period * 2.0))
    offsets = np.arange(-hi, -lo + 1)
    penalty = -tightness * (np.log(-offsets / period)) ** 2
    score = es.copy()
    back = np.full(n, -1, dtype=np.int64)
    for t in range(hi, n):
        cand = score[t + offsets] + penalty
        j = int(np.argmax(cand))
        if cand[j] > 0:
            score[t] = es[t] + cand[j]
            back[t] = t + offsets[j]
    # 从最后一个周期里分数最高的点往回走
    tail = score[n - int(period) - 1:]
    t = n - int(period) - 1 + int(np.argmax(tail))
    beats = [t]
    while back[t] >= 0:
        t = int(back[t])
        beats.append(t)
    beats = np.array(beats[::-1], dtype=np.float64)
    return beats / fps


def robust_linear_fit(beat_times):
    """拍号 → 时间 的稳健直线拟合：先按中位间隔编号，再迭代剔除离群点做最小二乘。"""
    ibi = np.diff(beat_times)
    p0 = np.median(ibi)
    idx = np.concatenate([[0], np.cumsum(np.round(ibi / p0))])
    keep = np.ones(len(beat_times), bool)
    for _ in range(6):
        a, b = np.polyfit(idx[keep], beat_times[keep], 1)
        res = beat_times - (a * idx + b)
        mad = np.median(np.abs(res[keep] - np.median(res[keep]))) + 1e-6
        keep = np.abs(res) < max(4.0 * 1.4826 * mad, 0.03)
    return float(a), float(b), idx, res, keep


def grid_sample(es, fps, times):
    """在给定时间点上对（已平滑的）包络做线性插值取值。"""
    pos = np.asarray(times) * fps
    return np.interp(pos, np.arange(len(es)), es, left=0.0, right=0.0)


def refine_grid_comb(e, fps, period_s, t_lo, t_hi, span=0.004, steps=401, sigma_s=0.012):
    """固定周期梳状栅格的 (周期, 相位) 联合细搜：让栅格点上的起音强度之和最大。

    只用 [t_lo, t_hi] 这段有节拍的部分。返回 (周期, 相位偏移 t0, 得分)。
    """
    es = gaussian_filter1d(e, sigma=sigma_s * fps)
    best = (-1.0, period_s, 0.0)
    for p in np.linspace(period_s * (1 - span), period_s * (1 + span), steps):
        phases = np.arange(0.0, p, 1.0 / fps / 2)
        k = np.arange(int(np.ceil(t_lo / p)), int(np.floor(t_hi / p)))
        # 每个相位的得分：把包络在 k*p + phase 处取值求平均
        base = k[:, None] * p + phases[None, :]
        val = grid_sample(es, fps, base.ravel()).reshape(base.shape).mean(axis=0)
        j = int(np.argmax(val))
        if val[j] > best[0]:
            best = (float(val[j]), float(p), float(phases[j]))
    return best[1], best[2], best[0]


def local_phase_offsets(e, fps, period_s, t0, t_lo, t_hi, win_beats=16, hop_beats=4,
                        max_shift_s=None, sigma_s=0.010):
    """沿着整曲看：每一小段（win_beats 拍）里，起音相对恒速栅格偏了多少秒。

    返回 (段中心时间, 偏移秒, 对比度)。对比度 = 最佳相位处的平均起音 / 该段平均起音，
    太低说明这一段没有清楚的拍子，偏移不可信。
    """
    es = gaussian_filter1d(e, sigma=sigma_s * fps)
    if max_shift_s is None:
        max_shift_s = period_s / 2
    shifts = np.arange(-max_shift_s, max_shift_s, 1.0 / fps / 2)
    k_lo = int(np.ceil((t_lo - t0) / period_s))
    k_hi = int(np.floor((t_hi - t0) / period_s))
    centers, offs, contrast = [], [], []
    for ks in range(k_lo, k_hi - win_beats + 1, hop_beats):
        k = np.arange(ks, ks + win_beats)
        base = (t0 + k * period_s)[:, None] + shifts[None, :]
        val = grid_sample(es, fps, base.ravel()).reshape(base.shape).mean(axis=0)
        j = int(np.argmax(val))
        a = int(max((t0 + ks * period_s) * fps, 0))
        b = int(min((t0 + (ks + win_beats) * period_s) * fps, len(es)))
        seg_mean = es[a:b].mean() + 1e-12
        centers.append(t0 + (ks + win_beats / 2) * period_s)
        offs.append(shifts[j])
        contrast.append(val[j] / seg_mean)
    return np.array(centers), np.array(offs), np.array(contrast)


def pick_onsets(e, fps, min_sep_s=0.06, k=1.0):
    """从归一化包络里挑起音峰：局部最大、且高于局部中位数 + k。返回 (时间, 强度)。"""
    es = gaussian_filter1d(e, sigma=max(1.0, 0.005 * fps))
    idx, props = signal.find_peaks(es, distance=max(1, int(min_sep_s * fps)), height=k)
    times = []
    for i in idx:
        y0, y1, y2 = es[i - 1], es[i], es[i + 1]
        den = y0 - 2 * y1 + y2
        frac = 0.5 * (y0 - y2) / den if abs(den) > 1e-12 else 0.0
        times.append((i + frac) / fps)
    return np.array(times), es[idx]


# ---------- 自适应栅格：梳状相位的 Viterbi 跟踪 ----------

def track_phase_viterbi(e, fps, period_s, t0, t_lo, t_hi, half_span=4,
                        ratios=None, max_step=0.08, stiffness=200.0, sigma_s=0.010):
    """沿着整曲跟踪“实际拍点相对名义恒速栅格的偏移”。

    名义拍点 tau_k = t0 + k * period。对每个 k，在它前后各 half_span 拍的小窗口里，
    试不同的偏移 delta 和局部速度比例 r，算梳状得分；再用 Viterbi 找一条平滑的偏移路径。
    这样既能跟住慢慢的速度漂移，也不会被个别切分音带偏。

    返回 dict：
      k        名义拍号
      nominal  名义拍点时间
      delta    偏移（秒，已展开，可以累计超过半拍）
      beats    实际拍点时间 = nominal + delta
      contrast 每拍的清晰度（最佳相位得分 / 所有相位平均得分），低于约 2 说明拍子不清楚
    """
    if ratios is None:
        ratios = np.linspace(0.96, 1.04, 9)
    es = gaussian_filter1d(e, sigma=sigma_s * fps)
    step = 0.5 / fps
    n_states = int(round(period_s / step))
    shifts = (np.arange(n_states) - n_states // 2) * step
    k_lo = int(np.floor((t_lo - t0) / period_s)) - 1
    k_hi = int(np.ceil((t_hi - t0) / period_s)) + 1
    ks = np.arange(k_lo, k_hi + 1)
    js = np.arange(-half_span, half_span + 1)
    w = 1.0 - np.abs(js) / (half_span + 1.0)
    w = w / w.sum()
    score = np.empty((len(ks), n_states))
    for i, k in enumerate(ks):
        tau = t0 + k * period_s
        best = None
        for r in ratios:
            pos = tau + shifts[:, None] + (js * period_s * r)[None, :]
            val = grid_sample(es, fps, pos.ravel()).reshape(pos.shape) @ w
            best = val if best is None else np.maximum(best, val)
        score[i] = best
    scale = np.median(score.max(axis=1)) + 1e-9
    band = max(1, int(round(max_step * n_states)))
    ds = np.arange(-band, band + 1)
    pen = -stiffness * scale * (ds / n_states) ** 2
    acc = score[0].copy()
    back = np.zeros((len(ks), n_states), dtype=np.int32)
    for i in range(1, len(ks)):
        cand = np.stack([np.roll(acc, d) + p for d, p in zip(ds, pen)])
        j = np.argmax(cand, axis=0)
        back[i] = ds[j]
        acc = cand[j, np.arange(n_states)] + score[i]
    state = int(np.argmax(acc))
    path = np.empty(len(ks), dtype=np.int64)
    steps = np.zeros(len(ks), dtype=np.int64)
    for i in range(len(ks) - 1, -1, -1):
        path[i] = state
        steps[i] = back[i, state]
        state = (state - back[i, state]) % n_states
    # 展开：从第 0 个状态开始累加每一步的有符号位移
    unwrapped = path[0] + np.concatenate([[0], np.cumsum(steps[1:])])
    delta = (unwrapped - n_states // 2) * step
    contrast = score[np.arange(len(ks)), path] / (score.mean(axis=1) + 1e-12)
    nominal = t0 + ks * period_s
    return {"k": ks, "nominal": nominal, "delta": delta, "beats": nominal + delta,
            "contrast": contrast}


def stable_run(beats, contrast, tol=0.006, min_contrast=2.0, smooth=8):
    """找“速度稳定”的最长连续区间：局部拍间隔（smooth 拍平均）和中位数相差不超过 tol。

    返回 (起始下标, 结束下标(含), 中位拍间隔)。
    """
    ibi = np.diff(beats)
    local = uniform_filter1d(ibi, size=smooth, mode="nearest")
    med = np.median(local[contrast[1:] >= min_contrast]) if np.any(contrast[1:] >= min_contrast) else np.median(local)
    ok = (np.abs(local / med - 1.0) < tol) & (contrast[1:] >= min_contrast)
    best = (0, 0)
    start = None
    for i, v in enumerate(np.concatenate([ok, [False]])):
        if v and start is None:
            start = i
        elif not v and start is not None:
            if i - start > best[1] - best[0]:
                best = (start, i)
            start = None
    return best[0], best[1], float(med)
