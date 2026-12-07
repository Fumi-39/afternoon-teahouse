# -*- coding: utf-8 -*-
"""自检：
1) 合成一段已知速度、已知强拍位置的测试音频，看整条流程量出来的偏差（校准起音包络的系统偏差）；
2) 在量出来的拍点上渲染“咔哒声”轨，走同一条起音流程，和原曲的起音包络分窗做互相关（开头、中间、结尾都看）；
3) 直接在时域里找拍点附近的起音时刻（不经过短时傅里叶变换，没有窗带来的偏差）；
4) 分窗量速度，看漂移。
"""
from __future__ import annotations

import numpy as np

import feat
import tempo

SR = feat.SR


def synth_test_track(bpm: float = 93.7, first_downbeat: float = 0.731, dur: float = 70.0, seed: int = 7):
    """合成测试曲：五声音阶拨弦旋律（八分音符），低音在第 1 拍、第 2 拍后半、第 3 拍、第 4 拍后半，
    每小节换一次和弦。返回 (单声道, 拍点时间, 小节线时间)。"""
    rng = np.random.default_rng(seed)
    n = int(dur * SR)
    y = np.zeros(n, np.float32)
    beat = 60.0 / bpm
    tat = beat / 2
    penta = np.array([62, 64, 66, 69, 71, 74, 76, 78, 81])      # D 宫五声
    roots = [38, 45, 42, 47, 40, 45, 38, 38]                    # D A F# B E A D D
    t = np.arange(int(1.2 * SR)) / SR

    def pluck(midi, amp, decay):
        f = 440.0 * 2 ** ((midi - 69) / 12.0)
        s = np.zeros_like(t)
        for h, a in ((1, 1.0), (2, 0.5), (3, 0.3), (4, 0.15)):
            s += a * np.sin(2 * np.pi * f * h * t)
        env = np.exp(-t / decay)
        att = np.minimum(1.0, t / 0.002)                       # 2 ms 起音
        return (amp * s * env * att).astype(np.float32)

    def add(sig, t0):
        a = int(round(t0 * SR))
        if a < 0 or a >= n:
            return
        b = min(n, a + len(sig))
        y[a:b] += sig[: b - a]

    k = 0
    while True:
        t0 = first_downbeat + k * tat
        if t0 > dur - 1.5:
            break
        pos = k % 8
        bar = k // 8
        # 旋律：正拍一定有音，反拍 60% 的概率有音
        if pos % 2 == 0 or rng.random() < 0.6:
            add(pluck(int(rng.choice(penta)), 0.20 if pos % 2 == 0 else 0.14, 0.25), t0)
        # 低音
        if pos in (0, 3, 4, 7):
            add(pluck(roots[bar % 8], 0.45 if pos == 0 else 0.3, 0.5), t0)
        # 和弦（每小节第 1 拍）
        if pos == 0:
            r = roots[bar % 8] + 12
            for iv in (0, 7, 12, 16):
                add(pluck(r + iv, 0.10, 0.9), t0)
        k += 1
    y += (0.002 * rng.standard_normal(n)).astype(np.float32)
    n_beats = int((dur - 1.5 - first_downbeat) / beat)
    beats = first_downbeat + np.arange(n_beats) * beat
    bars = beats[::4]
    return y, beats, bars


def render_clicks(times: np.ndarray, n: int, sr: int = SR) -> np.ndarray:
    """在给定时刻渲染短促的咔哒声（2 kHz 正弦，5 ms 指数衰减，起音瞬时）。"""
    y = np.zeros(n, np.float32)
    L = int(0.03 * sr)
    t = np.arange(L) / sr
    c = (np.sin(2 * np.pi * 2000 * t) * np.exp(-t / 0.005)).astype(np.float32)
    for tt in times:
        a = int(round(tt * sr))
        if a < 0 or a + L >= n:
            continue
        y[a: a + L] += c
    return y


def click_env(times: np.ndarray, n: int, sr: int = SR) -> np.ndarray:
    """咔哒声轨走同一条起音包络流程（这样窗函数带来的系统偏差两边一样，互相抵消）。"""
    y = render_clicks(times, n, sr)
    y += (1e-4 * np.random.default_rng(1).standard_normal(n)).astype(np.float32)
    envs, _ = feat.band_onset_envelopes(y, sr)
    return envs.sum(axis=0)


def click_alignment(env: np.ndarray, beat_times: np.ndarray, n_samples: int, n_windows: int = 9,
                    t_lo: float = 0.0, t_hi: float | None = None, max_lag_s: float = 0.1) -> list[dict]:
    """把全曲分成 n_windows 段，每段里：
    - 咔哒声包络与原曲包络的互相关在 ±100 ms 内的峰位置（毫秒）和归一化峰值；
    - 命中率：拍点 ±35 ms 内有没有一个明显的起音峰（包络超过全曲 70 分位的局部峰）。
    """
    fs = feat.ENV_FS
    cenv = click_env(beat_times, n_samples)
    m = min(len(env), len(cenv))
    env = env[:m]
    cenv = cenv[:m]
    if t_hi is None:
        t_hi = m / fs
    edges = np.linspace(t_lo, t_hi, n_windows + 1)
    max_lag = int(round(max_lag_s * fs))
    thr = np.percentile(env, 70)
    pk = np.where((env[1:-1] > env[:-2]) & (env[1:-1] >= env[2:]) & (env[1:-1] > thr))[0] + 1
    pk_t = pk / fs
    out = []
    for i in range(n_windows):
        a = int(edges[i] * fs)
        b = int(edges[i + 1] * fs)
        e = env[a:b] - env[a:b].mean()
        c = cenv[a:b] - cenv[a:b].mean()
        den = np.sqrt((e ** 2).sum() * (c ** 2).sum()) + 1e-20
        cc = []
        for lag in range(-max_lag, max_lag + 1):
            if lag >= 0:
                cc.append(float(e[lag:] @ c[: len(c) - lag]) / den)
            else:
                cc.append(float(e[: len(e) + lag] @ c[-lag:]) / den)
        cc = np.array(cc)
        k = int(np.argmax(cc))
        pos, val = tempo.parabolic(cc, k)
        lag_ms = (pos - max_lag) / fs * 1000.0       # 正数 = 原曲起音比咔哒声晚
        bt = beat_times[(beat_times >= edges[i]) & (beat_times < edges[i + 1])]
        hits = 0
        devs = []
        for t in bt:
            j = np.searchsorted(pk_t, t)
            best = None
            for jj in (j - 1, j):
                if 0 <= jj < len(pk_t):
                    d = pk_t[jj] - t
                    if best is None or abs(d) < abs(best):
                        best = d
            if best is not None and abs(best) <= 0.035:
                hits += 1
                devs.append(best)
        out.append({"t0": float(edges[i]), "t1": float(edges[i + 1]), "xcorr_lag_ms": float(lag_ms),
                    "xcorr_peak": float(val), "n_beats": int(len(bt)),
                    "hit_rate": float(hits / max(1, len(bt))),
                    "median_dev_ms": float(np.median(devs) * 1000.0) if devs else None})
    return out


def chance_hit_rate(env: np.ndarray, beat_times: np.ndarray, shift_s: float) -> float:
    """对照组：把拍点整体挪 shift_s 秒后的命中率（用来说明命中率不是碰巧）。"""
    fs = feat.ENV_FS
    thr = np.percentile(env, 70)
    pk = np.where((env[1:-1] > env[:-2]) & (env[1:-1] >= env[2:]) & (env[1:-1] > thr))[0] + 1
    pk_t = pk / fs
    bt = beat_times + shift_s
    hits = 0
    for t in bt:
        j = np.searchsorted(pk_t, t)
        for jj in (j - 1, j):
            if 0 <= jj < len(pk_t) and abs(pk_t[jj] - t) <= 0.035:
                hits += 1
                break
    return float(hits / max(1, len(bt)))


def time_domain_onset_dev(mono: np.ndarray, beat_times: np.ndarray, sr: int = SR, half_ms: float = 60.0) -> dict:
    """时域自检：把信号的绝对值做 3 ms 平滑得到幅度包络，在每个拍点 ±60 ms 内找
    “后 8 ms 平均 / 前 8 ms 平均”上升最猛的位置，算它相对拍点的偏差。
    只统计上升足够明显（比值 > 2）的拍点。返回中位偏差、四分位距和采用的拍点比例。"""
    k = int(0.003 * sr)
    amp = np.convolve(np.abs(mono), np.ones(k, np.float32) / k, mode="same")
    w = int(0.008 * sr)
    cs = np.concatenate([[0.0], np.cumsum(amp, dtype=np.float64)])
    half = int(half_ms / 1000.0 * sr)
    devs = []
    n = len(mono)
    for t in beat_times:
        c = int(round(t * sr))
        a = c - half
        b = c + half
        if a - w < 0 or b + w >= n:
            continue
        idx = np.arange(a, b)
        after = (cs[idx + w] - cs[idx]) / w
        before = (cs[idx] - cs[idx - w]) / w
        ratio = after / (before + 1e-6)
        j = int(np.argmax(ratio))
        if ratio[j] > 2.0:
            devs.append((idx[j] - c) / sr)
    devs = np.array(devs)
    if len(devs) == 0:
        return {"n_used": 0, "frac_used": 0.0, "median_ms": None, "iqr_ms": None}
    q1, q2, q3 = np.percentile(devs, [25, 50, 75])
    return {"n_used": int(len(devs)), "frac_used": float(len(devs) / max(1, len(beat_times))),
            "median_ms": float(q2 * 1000), "iqr_ms": float((q3 - q1) * 1000)}


def windowed_tempo(envs: np.ndarray, center_bpm: float, win_s: float = 30.0, hop_s: float = 15.0,
                   t_lo: float = 0.0, t_hi: float | None = None) -> list[dict]:
    """分窗梳状滤波器：每个 30 秒窗里在中心速度 ±4% 内细扫，返回各窗的 BPM。"""
    fs = feat.ENV_FS
    grid_bpm = np.arange(center_bpm * 0.96, center_bpm * 1.04, 0.02)
    n = envs.shape[1]
    if t_hi is None:
        t_hi = n / fs
    win = int(win_s * fs)
    hop = int(hop_s * fs)
    out = []
    s = int(t_lo * fs)
    while s + win <= int(t_hi * fs):
        seg = envs[:, s: s + win]
        _, g = tempo.comb_bank(seg, fs, bpm_grid=grid_bpm, t_half=6.0)
        tot = g.sum(axis=0)
        k = int(np.argmax(tot))
        pos, val = tempo.parabolic(tot, k)
        bpm = float(np.interp(pos, np.arange(len(grid_bpm)), grid_bpm))
        out.append({"t0": s / fs, "t1": (s + win) / fs, "bpm": bpm, "gain": float(val)})
        s += hop
    return out


def strong_onsets_on_grid(env: np.ndarray, grid_times: np.ndarray, t_lo: float, t_hi: float,
                          top_frac: float = 0.10, tol_s: float = 0.03) -> dict:
    """反过来查：全曲最强的 10% 起音峰里，有多少落在网格点 ±30 ms 内。
    同时给出“碰巧”的比例（2*tol / 网格间隔），两者差得越多越说明网格对。"""
    fs = feat.ENV_FS
    pk = np.where((env[1:-1] > env[:-2]) & (env[1:-1] >= env[2:]))[0] + 1
    pk = pk[(pk / fs >= t_lo) & (pk / fs <= t_hi)]
    if len(pk) == 0:
        return {"n": 0, "on_grid": 0.0, "chance": 0.0}
    h = env[pk]
    thr = np.quantile(h, 1.0 - top_frac)
    sel = pk[h >= thr] / fs
    g = np.sort(grid_times)
    hits = 0
    devs = []
    for t in sel:
        j = np.searchsorted(g, t)
        d = min(abs(g[jj] - t) for jj in (j - 1, j) if 0 <= jj < len(g))
        if d <= tol_s:
            hits += 1
        devs.append(d)
    spacing = float(np.median(np.diff(g)))
    return {"n": int(len(sel)), "on_grid": float(hits / len(sel)), "chance": float(min(1.0, 2 * tol_s / spacing)),
            "median_abs_dev_ms": float(np.median(devs) * 1000.0)}
