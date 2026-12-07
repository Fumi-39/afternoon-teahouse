"""对比两位分析员的小节线（只读他们的 JSON，不改任何东西）。

用法：python music_src/suno/reconcile/compare_grids.py
"""
import json
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parents[3]
OUT = ROOT / "music_src" / "out" / "suno"
KEYS = ["biz_a", "biz_b", "title", "rest"]


def main() -> None:
    a = json.loads((OUT / "analysis_a.json").read_text(encoding="utf-8"))["tracks"]
    b = json.loads((OUT / "analysis_b.json").read_text(encoding="utf-8"))["tracks"]
    for k in KEYS:
        ba = np.array(a[k]["bar_lines_s"])
        bb = np.array(b[k]["bar_times_s"])
        print(f"== {k}: A {len(ba)} bars ({ba[0]:.3f}..{ba[-1]:.3f}), B {len(bb)} bars ({bb[0]:.3f}..{bb[-1]:.3f})")
        print(f"   A tempo {a[k]['tempo_bpm']}, bar {a[k]['bar_length_s']}, fd {a[k]['first_downbeat_s']} tracked {a[k]['first_downbeat_tracked_s']}, "
              f"trusted {a[k]['grid_trusted_from_s']}..{a[k]['grid_trusted_to_s']}")
        print(f"   B tempo {b[k]['tempo_bpm']}, bar {b[k]['bar_len_s']}, fd {b[k]['first_downbeat_s']} tracked {b[k]['first_downbeat_tracked_s']}, "
              f"valid until {b[k]['grid_valid_until_s']}, breaks {b[k]['grid_breaks_s']}")
        # 每条 A 的小节线，找最近的 B 小节线
        diffs = []
        for t in ba:
            j = int(np.argmin(np.abs(bb - t)))
            diffs.append((t, bb[j] - t))
        diffs = np.array(diffs)
        bar = a[k]["bar_length_s"]
        # 分段汇报
        for lo, hi in [(0, 30), (30, 60), (60, 90), (90, 120), (120, 150), (150, 200)]:
            m = (diffs[:, 0] >= lo) & (diffs[:, 0] < hi)
            if m.sum() == 0:
                continue
            d = diffs[m, 1] * 1000
            print(f"   {lo:3d}-{hi:3d}s: n={m.sum():2d} B-A ms median {np.median(d):+7.1f} min {d.min():+7.1f} max {d.max():+7.1f}")
        big = diffs[np.abs(diffs[:, 1]) > 0.03]
        if len(big):
            print("   |B-A| > 30 ms at:", ", ".join(f"{t:.2f}({d * 1000:+.0f})" for t, d in big[:40]))
        print(f"   half-bar = {bar / 2:.3f}s")


if __name__ == "__main__":
    main()
