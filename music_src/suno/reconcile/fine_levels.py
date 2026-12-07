"""细看某个时间点附近的响度（10 或 20 ms 一格）和起音，用来确认「线到底在哪」以及开头有没有杂音。

用法：python music_src/suno/reconcile/fine_levels.py key t0 t1 [step_ms]
"""
import sys

import numpy as np

import common as C
from check_loops import Track


def main() -> None:
    key, t0, t1 = sys.argv[1], float(sys.argv[2]), float(sys.argv[3])
    step = float(sys.argv[4]) / 1000.0 if len(sys.argv) > 4 else 0.02
    ra, rb = C.load_reports()
    tr = Track(key, ra[key], rb[key])
    x = C.load(key)
    mono = x.mean(axis=1)
    print(f"{key} {t0:.2f}-{t1:.2f} step {step * 1000:.0f} ms; A bar lines here: "
          + ", ".join(f"{b:.3f}" for b in tr.bars_all if t0 <= b <= t1)
          + " | B: " + ", ".join(f"{b:.3f}" for b in tr.bars_b if t0 <= b <= t1))
    t = t0
    row = []
    while t < t1 - 1e-9:
        a, b = int(t * C.SR), int((t + step) * C.SR)
        seg = mono[a:b]
        r = 10 * np.log10(max(float(np.mean(seg.astype(np.float64) ** 2)), 1e-12))
        pk = 20 * np.log10(max(float(np.max(np.abs(seg))), 1e-6))
        row.append(f"{t:8.3f} rms {r:6.1f} peak {pk:6.1f}")
        t += step
    for i in range(0, len(row), 4):
        print("   " + " | ".join(row[i:i + 4]))
    print("  onsets:", [(a, b) for a, b in tr.onsets_in(t0, t1)])


if __name__ == "__main__":
    main()
