"""放大看某几条小节线前后：每 50 ms 的音量（整体 / 低 / 中 / 高）、亮度、起音、最强的音级。

用法：python music_src/suno/loop_a/f2/zoom.py 100.83 21.63 ...   （不写时间就看默认的那几条）
     python music_src/suno/loop_a/f2/zoom.py --span 2.4 1.2 100.83   （前 2.4 秒、后 1.2 秒）
     python music_src/suno/loop_a/f2/zoom.py --step 0.1 100.83       （每 100 ms 一行）
"""
import sys
from pathlib import Path

import numpy as np
from scipy import ndimage

sys.path.insert(0, str(Path(__file__).resolve().parent))
import common as C  # noqa: E402

DEFAULT = [21.63, 40.83, 62.43, 100.83, 122.43, 163.23, 175.23]


def zoom(F: dict, t: float, before: float, after: float, step: float = 0.05) -> list:
    t10, t5, t20 = F["t10"], F["t5"], F["t20"]
    flux = ndimage.gaussian_filter1d(F["flux_all"], 1.0)
    on = t5[C.pick_onsets(t5, flux)]
    rows = []
    k0, k1 = int(round(-before / step)), int(round(after / step))
    for k in range(k0, k1):
        a, b = t + k * step, t + (k + 1) * step
        ch = C.mean_in(t20, F["chroma"], a, b)
        chn = ch / max(ch.sum(), 1e-14)
        top = np.argsort(chn)[::-1][:2]
        ons = on[(on >= a) & (on < b)]
        j0, j1 = np.searchsorted(t5, [a, b])
        rows.append({
            "rel": round(k * step, 2), "t": round(a, 2),
            "tot": round(float(C.db10(C.mean_in(t10, F["tot"], a, b))), 1),
            "low": round(float(C.db10(C.mean_in(t10, F["low"], a, b))), 1),
            "mid": round(float(C.db10(C.mean_in(t10, F["mid"], a, b))), 1),
            "high": round(float(C.db10(C.mean_in(t10, F["high"], a, b))), 1),
            "cen": int(C.mean_in(t10, F["centroid"], a, b)),
            "flux": round(float(flux[j0:j1].max()), 1) if j1 > j0 else 0.0,
            "onset": [round(float(o - t), 3) for o in ons],
            "top": " ".join(f"{C.NOTE_NAMES[i]}:{chn[i]:.2f}" for i in top)})
    return rows


def main() -> int:
    args = sys.argv[1:]
    before, after, step = 1.4, 0.8, 0.05
    while args and args[0] in ("--span", "--step"):
        if args[0] == "--span":
            before, after = float(args[1]), float(args[2])
            args = args[3:]
        else:
            step = float(args[1])
            args = args[2:]
    times = [float(a) for a in args] or DEFAULT
    F = C.compute_features()
    for t in times:
        print(f"\n=== {t:.3f} 秒（小节线 {round((t - C.GRID0) / C.BAR, 3)}）===")
        print(f"{'rel':>6} {'tot':>6} {'low':>6} {'mid':>6} {'high':>6} {'cen':>5} {'flux':>6}  onset / top")
        for r in zoom(F, t, before, after, step):
            mark = "*" if r["onset"] else " "
            bar = "|" if abs(r["rel"]) < 1e-9 else " "
            print(f"{r['rel']:>6.2f}{bar}{r['tot']:>6.1f} {r['low']:>6.1f} {r['mid']:>6.1f} {r['high']:>6.1f} "
                  f"{r['cen']:>5} {r['flux']:>6.1f} {mark} {r['onset'] if r['onset'] else ''} {r['top']}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
