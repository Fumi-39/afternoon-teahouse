# -*- coding: utf-8 -*-
"""自检：报告出去的拍点 / 小节线，到底和真实起音对不对得上。

三种互相独立的检查：
  1. 节拍器检查：在报告的拍点上合成咔哒声，走同一套起音检测，再和原曲的起音包络做互相关。
     峰值滞后应当接近 0；并分前、中、后三段分别看。
  2. 起音吻合率：每个拍点附近有没有检测到的起音、差多少毫秒；和“错开半拍 / 四分之一拍”的栅格对比。
  3. 时域核对：不经过 STFT，直接在 48 kHz 波形的短时能量上找最陡的上升点，看它离拍点多远。
"""
import numpy as np

from features import ONSET_FPS, SR, onset_envelopes
from rhythm import normalize_envelope


def render_clicks(times, duration, sr=SR):
    """在给定时间点合成咔哒声（3 ms 的 2 kHz 短促正弦，指数衰减）。"""
    x = np.zeros(int(duration * sr) + sr, dtype=np.float32)
    n = int(0.03 * sr)
    t = np.arange(n) / sr
    click = (np.sin(2 * np.pi * 2000.0 * t) * np.exp(-t / 0.004)).astype(np.float32)
    for tt in times:
        a = int(round(tt * sr))
        if a < 0 or a + n >= len(x):
            continue
        x[a:a + n] += click
    return x


def click_xcorr(env_track, beat_times, duration, t_lo, t_hi, max_lag_s=0.15):
    """咔哒声包络和原曲包络在 [t_lo, t_hi] 上的互相关。

    返回 (峰值滞后秒, 峰值处归一化相关)。
    滞后为正 = 原曲的起音比咔哒声晚。两条包络走的是同一套检测，所以这里不用再扣偏差。
    """
    clicks = render_clicks(beat_times, duration)
    env_c = normalize_envelope(onset_envelopes(clicks)["full"], ONSET_FPS)
    n = min(len(env_c), len(env_track))
    a = int(t_lo * ONSET_FPS)
    b = int(min(t_hi * ONSET_FPS, n))
    ec = env_c[a:b] - env_c[a:b].mean()
    et = env_track[a:b] - env_track[a:b].mean()
    max_lag = int(max_lag_s * ONSET_FPS)
    lags = np.arange(-max_lag, max_lag + 1)
    den = np.sqrt((ec ** 2).sum() * (et ** 2).sum()) + 1e-12
    vals = []
    for lag in lags:
        if lag >= 0:
            v = (ec[:len(ec) - lag] * et[lag:]).sum()
        else:
            v = (ec[-lag:] * et[:len(et) + lag]).sum()
        vals.append(v / den)
    vals = np.array(vals)
    j = int(np.argmax(vals))
    # 抛物线插值
    frac = 0.0
    if 0 < j < len(vals) - 1:
        y0, y1, y2 = vals[j - 1], vals[j], vals[j + 1]
        d = y0 - 2 * y1 + y2
        if abs(d) > 1e-12:
            frac = 0.5 * (y0 - y2) / d
    return float((lags[j] + frac) / ONSET_FPS), float(vals[j])


def onset_coincidence(beat_times, onset_times, onset_strength, t_lo, t_hi, tol_s=0.030,
                      min_strength=1.5):
    """[t_lo, t_hi] 内每个拍点到最近起音的距离统计。"""
    sel_b = beat_times[(beat_times >= t_lo) & (beat_times < t_hi)]
    on = onset_times[onset_strength >= min_strength]
    if len(sel_b) == 0 or len(on) == 0:
        return None
    idx = np.searchsorted(on, sel_b)
    idx = np.clip(idx, 1, len(on) - 1)
    left = on[idx - 1]
    right = on[idx]
    near = np.where(np.abs(sel_b - left) < np.abs(sel_b - right), left, right)
    d = near - sel_b
    hit = np.abs(d) <= tol_s
    return {"n_beats": int(len(sel_b)), "hit_rate": round(float(hit.mean()), 3),
            "median_abs_ms": round(float(np.median(np.abs(d[hit])) * 1000), 1) if hit.any() else None,
            "mean_signed_ms": round(float(d[hit].mean() * 1000), 1) if hit.any() else None}


def attack_offset(stereo, sr, t, search_s=0.04):
    """时域核对：在 t ± search_s 里找短时能量上升最陡的时刻，返回 (它 - t 的秒数, 上升了多少 dB)。

    做法：2 ms 窗的 RMS，每 0.5 ms 一个点，取对数后看 6 ms 跨度的差分。
    """
    hop = int(0.0005 * sr)
    win = int(0.002 * sr)
    a = int((t - search_s - 0.02) * sr)
    b = int((t + search_s + 0.02) * sr)
    if a < 0 or b + win >= len(stereo):
        return None
    seg = (stereo[a:b + win].astype(np.float64) ** 2).mean(axis=1)
    c = np.concatenate([[0.0], np.cumsum(seg)])
    starts = np.arange(0, b - a, hop)
    rms = np.sqrt((c[starts + win] - c[starts]) / win)
    lev = 20 * np.log10(np.maximum(rms, 1e-6))
    span = 12   # 12 * 0.5 ms = 6 ms
    rise = lev[span:] - lev[:-span]
    times = (a + starts[:-span] + win / 2 + span * hop / 2) / sr
    m = (times >= t - search_s) & (times <= t + search_s)
    if not m.any():
        return None
    j = int(np.argmax(rise[m]))
    return float(times[m][j] - t), float(rise[m][j])


def verify_grid(f, rh, mt, bars):
    """对一首曲子跑全部自检，返回可以直接写进 JSON 的 dict。"""
    beats = rh["beats"]
    period = rh["period_s"]
    dur = f["duration"]
    a0, a1 = f["audio_start"], f["audio_end"]
    span = a1 - a0
    thirds = [("first_third", a0, a0 + span / 3), ("middle_third", a0 + span / 3, a0 + 2 * span / 3),
              ("last_third", a0 + 2 * span / 3, a1)]
    out = {"click_track": {}, "onset_coincidence": {}, "null_grids": {}}
    const = rh["const_grid"]
    for name, lo, hi in thirds + [("whole", a0, a1)]:
        # 咔哒声放在“报告出去的时间”上；它和原曲走同一套检测，偏差相同，所以滞后应当是 0
        lag, peak = click_xcorr(rh["env"], beats, dur, lo, hi)
        lag_c, peak_c = click_xcorr(rh["env"], const, dur, lo, hi)
        out["click_track"][name] = {
            "tracked_grid_lag_ms": round(lag * 1000, 1), "tracked_grid_corr": round(peak, 3),
            "constant_grid_lag_ms": round(lag_c * 1000, 1), "constant_grid_corr": round(peak_c, 3)}
        out["onset_coincidence"][name] = {
            "tracked_grid": onset_coincidence(beats, rh["onset_times"], rh["onset_strength"], lo, hi),
            "constant_grid": onset_coincidence(const, rh["onset_times"], rh["onset_strength"], lo, hi)}
    # 对照：把栅格错开 1/4 拍、1/2 拍，以及把周期改 1% —— 吻合率应当明显掉下来
    for name, grid in [("shift_quarter_beat", beats + period / 4),
                       ("shift_half_beat", beats + period / 2),
                       ("period_plus_1pct", beats[0] + (beats - beats[0]) * 1.01)]:
        out["null_grids"][name] = onset_coincidence(grid, rh["onset_times"], rh["onset_strength"], a0, a1)
    # 时域核对：只看起音明显的拍点
    offs, rises = [], []
    for t in beats:
        if t < a0 + 0.1 or t > a1 - 0.1:
            continue
        r = attack_offset(f["stereo"], f["sr"], t)
        if r is not None and r[1] >= 6.0:
            offs.append(r[0])
            rises.append(r[1])
    offs = np.array(offs)
    out["time_domain_attack"] = {
        "n_beats_with_clear_attack": int(len(offs)),
        "median_offset_ms": round(float(np.median(offs) * 1000), 1) if len(offs) else None,
        "iqr_ms": [round(float(np.percentile(offs, 25) * 1000), 1),
                   round(float(np.percentile(offs, 75) * 1000), 1)] if len(offs) else None}
    # 小节线上的时域核对
    boffs = []
    for t in bars:
        r = attack_offset(f["stereo"], f["sr"], t)
        if r is not None and r[1] >= 6.0:
            boffs.append(r[0])
    boffs = np.array(boffs)
    out["time_domain_attack"]["bar_lines_with_clear_attack"] = int(len(boffs))
    out["time_domain_attack"]["bar_line_median_offset_ms"] = (
        round(float(np.median(boffs) * 1000), 1) if len(boffs) else None)
    return out
