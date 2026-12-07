"""看一首歌的高频（亮度）随时间怎么变，以及循环接缝两侧的频谱差在哪些频段。

用法：python music_src/suno/reconcile/brightness.py key [start end]
"""
import sys

import numpy as np
from scipy import signal

import common as C


def third_octave_db(mono: np.ndarray, t0: float, t1: float) -> tuple:
    seg = mono[int(t0 * C.SR):int(t1 * C.SR)].astype(np.float64)
    f, p = signal.welch(seg, fs=C.SR, nperseg=8192, noverlap=4096)
    centers = 1000.0 * 2 ** (np.arange(-13, 13) / 3.0)          # 50 Hz ～ 16 kHz
    out = []
    for c in centers:
        m = (f >= c / 2 ** (1 / 6)) & (f < c * 2 ** (1 / 6))
        out.append(10 * np.log10(max(p[m].sum() * (f[1] - f[0]), 1e-15)))
    return centers, np.array(out)


def main() -> None:
    key = sys.argv[1]
    ra, rb = C.load_reports()
    F = C.features(key)
    bars = np.array(ra[key]["bar_lines_s"])
    bp = F["bands_power"].astype(np.float64)                   # 6 个频段，1 ms 一个点
    names = ["40-160", "160-400", "400-1k", "1k-2.5k", "2.5k-6k", "6k-16k"]
    print(f"== {key}: band level (dBFS) per 4 bars; last two columns = high bands; 'crest' = p95/median of the 6k-16k band within the block (high = percussive)")
    for i in range(0, len(bars) - 4, 4):
        a, b = int(bars[i] * 1000), int(bars[i + 4] * 1000)
        lv = [10 * np.log10(max(bp[k, a:b].mean(), 1e-15)) for k in range(6)]
        hi = bp[5, a:b]
        crest = 10 * np.log10(np.percentile(hi, 95) / max(np.median(hi), 1e-15))
        floor = 10 * np.log10(max(np.percentile(hi, 10), 1e-15))
        print(f"  bars {i:2d}-{i + 3:2d} {bars[i]:7.2f}: " + " ".join(f"{v:6.1f}" for v in lv) + f" | crest {crest:4.1f} dB, 6k-16k floor(p10) {floor:6.1f}")
    if len(sys.argv) > 3:
        s, e = float(sys.argv[2]), float(sys.argv[3])
        mono = C.load(key).mean(axis=1)
        c, pre_e = third_octave_db(mono, e - 8, e)
        _, post_s = third_octave_db(mono, s, s + 8)
        _, post_e = third_octave_db(mono, e, e + 8)
        _, pre_s = third_octave_db(mono, s - 8, s)
        print(f"  third-octave spectrum difference at the seam: (8 s after start) - (8 s before end)   [natural: (8 s after end) - (8 s before end)]   [natural at start]")
        for k in range(len(c)):
            print(f"    {c[k]:8.0f} Hz: seam {post_s[k] - pre_e[k]:+5.1f} dB   natural@end {post_e[k] - pre_e[k]:+5.1f}   natural@start {post_s[k] - pre_s[k]:+5.1f}   level before end {pre_e[k]:6.1f} dBFS")


if __name__ == "__main__":
    main()
