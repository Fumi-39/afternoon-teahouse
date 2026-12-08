"""校准起音检测器：用已知起点的合成声音（拨弦、低音、打击声，叠在一段持续的和弦上），
量「起音强度曲线的峰」比真正的起点早还是晚多少毫秒。之后定小节线时把这个偏差扣掉。

用法：python music_src/suno/song_c/f1/calibrate.py
结果写到 music_src/out/suno/song_c/f1_calibration.json
"""
import sys

import numpy as np

from common import FPS, SR, onset_flux, pick_peaks, refine_peak, save_json, time_env


def synth() -> tuple:
    """做一段 40 秒的测试声音。返回 (单声道, {类型: 起点秒数的数组})"""
    rng = np.random.default_rng(7)
    n = 40 * SR
    t = np.arange(n) / SR
    y = np.zeros(n)
    # 垫底的持续和弦（像弦乐/笛子的长音），轻一些
    for f in (196.0, 246.9, 293.7, 392.0):
        y += 0.02 * np.sin(2 * np.pi * f * t + rng.uniform(0, 6.28))
    grid = 0.288373
    onsets = {"pluck": [], "bass": [], "perc": []}
    k = 0
    for i in range(4, int(38 / grid)):
        t0 = i * grid + rng.uniform(-0.002, 0.002) + 0.0137
        kind = ("bass", "pluck", "perc", "pluck")[i % 4]
        s = int(round(t0 * SR))
        t0 = s / SR
        m = int(0.6 * SR)
        tt = np.arange(m) / SR
        if kind == "pluck":
            f0 = rng.choice([392.0, 440.0, 493.9, 587.3, 659.3, 784.0])
            note = sum(np.sin(2 * np.pi * f0 * h * tt) / h for h in range(1, 7)) * np.exp(-tt / 0.18)
            att = np.minimum(tt / 0.002, 1.0)
            note = 0.12 * note * att
        elif kind == "bass":
            f0 = rng.choice([98.0, 82.4, 65.4, 73.4])
            note = (np.sin(2 * np.pi * f0 * tt) + 0.4 * np.sin(2 * np.pi * 2 * f0 * tt)) * np.exp(-tt / 0.35)
            note = 0.25 * note * np.minimum(tt / 0.006, 1.0)
        else:
            note = rng.standard_normal(m) * np.exp(-tt / 0.03) * 0.08 * np.minimum(tt / 0.001, 1.0)
        y[s:s + m] += note[:n - s]
        onsets[kind].append(t0)
        k += 1
    return y, {a: np.array(b) for a, b in onsets.items()}


def bias(peaks: np.ndarray, truth: np.ndarray, tol: float = 0.06) -> tuple:
    """每个真实起点找最近的峰，返回 (平均偏差 ms, 标准差 ms, 找到几个)"""
    d = []
    for t in truth:
        j = np.argmin(np.abs(peaks - t))
        if abs(peaks[j] - t) < tol:
            d.append(peaks[j] - t)
    d = np.array(d) * 1000
    return (float(d.mean()), float(d.std()), len(d)) if len(d) else (float("nan"), float("nan"), 0)


def rise_time(env: np.ndarray, t: float, half: float = 0.06) -> float:
    """时域包络法：在 t±half 里找音量上升最快的那一毫秒（包络在前后各 3 ms 之间涨得最多的地方）。
    env 是 1 ms 一个点的幅度包络。"""
    a, b = max(3, int(round((t - half) * 1000))), min(len(env) - 4, int(round((t + half) * 1000)))
    if b <= a:
        return float("nan")
    d = env[a + 3:b + 4] - env[a - 3:b - 2]
    return (a + int(np.argmax(d))) / 1000.0


def main() -> int:
    y, truth = synth()
    fl = onset_flux(y)
    out = {}
    print("频谱通量的峰 − 真实起点（ms；负数 = 峰比真实起点早）")
    for band in ("all", "low", "lowmid", "mid", "high"):
        idx = pick_peaks(fl[band], FPS, min_gap=0.07, k=1.3, floor=0.1 * np.percentile(fl[band], 99))
        pk = np.array([refine_peak(fl[band], i) for i in idx]) / FPS
        row = {}
        for kind, tt in truth.items():
            m, s, c = bias(pk, tt)
            row[kind] = {"mean_ms": round(m, 2), "std_ms": round(s, 2), "found": c, "of": len(tt)}
        out[band] = row
        print(f"  {band:7s} " + "  ".join(f"{k}: {v['mean_ms']:+6.1f}±{v['std_ms']:.1f} ({v['found']}/{v['of']})" for k, v in row.items()))
    # 时域包络法（核对用）
    print("时域包络最大斜率 − 真实起点（ms）")
    # 和 grid.py 自查时用的一样：高频 = 1.5 kHz 以上，低频 = 30～200 Hz
    envs = {"full": time_env(y), "low": time_env(y, 30, 200), "high": time_env(y, lo=1500)}
    out["time_env"] = {}
    for name, e in envs.items():
        row = {}
        for kind, tt in truth.items():
            d = np.array([rise_time(e, t) - t for t in tt]) * 1000
            row[kind] = {"mean_ms": round(float(d.mean()), 2), "std_ms": round(float(d.std()), 2)}
        out["time_env"][name] = row
        print(f"  {name:5s} " + "  ".join(f"{k}: {v['mean_ms']:+6.1f}±{v['std_ms']:.1f}" for k, v in row.items()))
    save_json("f1_calibration.json", out)
    return 0


if __name__ == "__main__":
    sys.exit(main())
