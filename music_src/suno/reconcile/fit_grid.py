"""用自己的起音检测在每条小节线附近找起音，再拟合恒速栅格，看从头到尾漂了多少。

- 小节线的位置先用两位分析员的（他们相差不到 10 ms），在 ±30 ms 内找自己检测到的最强起音；
- 对这些「小节线上的起音」做最小二乘：t = anchor + n × bar_len；
- 报告：拟合出的小节长 / 速度、锚点、残差（前、中、后三段的中位数和最大值）。
- 标题曲速度不恒定，另外给出每 8 小节的平均小节长。

用法：python music_src/suno/reconcile/fit_grid.py
"""
import json

import numpy as np

import common as C
from check_loops import Track
from check_tempo import STABLE

BIAS = 0.001          # 自己的检测比真实起音早约 1 ms（calibrate.py 的结果）


def main() -> None:
    ra, rb = C.load_reports()
    out = {}
    for key in C.KEYS:
        tr = Track(key, ra[key], rb[key])
        lo, hi = STABLE[key]
        bars = tr.bars_all
        idx, tt = [], []
        for i, b in enumerate(bars):
            if b < lo or b > hi:
                continue
            m = np.abs(tr.on_t - b) <= 0.03
            if not m.any():
                continue
            j = np.where(m)[0][np.argmax(tr.on_s[m])]
            idx.append(i)
            tt.append(tr.on_t[j] + BIAS)
        idx, tt = np.array(idx), np.array(tt)
        L, a = np.polyfit(idx, tt, 1)
        resid = (tt - (a + L * idx)) * 1000
        e = np.linspace(lo, hi, 4)
        parts = []
        for s in range(3):
            m = (tt >= e[s]) & (tt < e[s + 1])
            parts.append([round(float(np.median(resid[m])), 1), round(float(np.abs(resid[m]).max()), 1), int(m.sum())])
        n_all = int(((bars >= lo) & (bars <= hi)).sum())
        # 我的起音 相对 A、B 的小节线
        da = (tt - bars[idx]) * 1000
        jb = [int(np.argmin(np.abs(tr.bars_b - t))) for t in tt]
        dbb = (tt - tr.bars_b[jb]) * 1000
        r = {"bar_len_fit": float(L), "bpm_fit": float(240.0 / L), "anchor_bar0": float(a),
             "n_lines_with_onset": int(len(idx)), "n_lines": n_all,
             "resid_ms_median_max_n_by_third": parts, "resid_ms_max": float(np.abs(resid).max()),
             "resid_ms_rms": float(np.sqrt(np.mean(resid ** 2))),
             "my_onset_minus_A_ms_median": float(np.median(da)), "my_onset_minus_B_ms_median": float(np.median(dbb)),
             "my_onset_minus_A_ms_iqr": float(np.subtract(*np.percentile(da, [75, 25]))),
             "my_onset_minus_B_ms_iqr": float(np.subtract(*np.percentile(dbb, [75, 25])))}
        # 第一条小节线：A 的 bars[0] 可能是外推的；给出恒速公式落在第一条「有音乐」的小节线上的时间
        r["first_bar_index_fit_time"] = float(a + L * 0)
        out[key] = r
        print(f"== {key}: fit bar {L:.5f} s ({240.0 / L:.4f} BPM), anchor(bar index 0 of A's list) {a:.3f} s; "
              f"{len(idx)}/{n_all} bar lines have an onset within 30 ms")
        print(f"   residual to constant grid, by third (median, max, n): {parts}; overall max {r['resid_ms_max']:.1f} ms rms {r['resid_ms_rms']:.1f} ms")
        print(f"   my onset - A line: median {r['my_onset_minus_A_ms_median']:+.1f} ms (iqr {r['my_onset_minus_A_ms_iqr']:.1f}); "
              f"my onset - B line: median {r['my_onset_minus_B_ms_median']:+.1f} ms (iqr {r['my_onset_minus_B_ms_iqr']:.1f})")
        if key == "title":
            # 每 8 小节的跨度
            spans = []
            for i in range(0, len(bars) - 8, 8):
                if bars[i + 8] > 150:
                    break
                spans.append([round(float(bars[i]), 2), round(float(bars[i + 8] - bars[i]), 3), round(float(8 * 240.0 / (bars[i + 8] - bars[i])), 2)])
            r["title_8bar_spans"] = spans
            print("   title 8-bar spans (start, length s, BPM): " + "; ".join(f"{s[0]}: {s[1]} s = {s[2]} BPM" for s in spans))
            # 恒速公式在 30–119 s 里的拟合
            m = (tt >= 30) & (tt <= 119)
            L2, a2 = np.polyfit(idx[m], tt[m], 1)
            res2 = (tt[m] - (a2 + L2 * idx[m])) * 1000
            r["title_mid_fit"] = {"bar_len": float(L2), "bpm": float(240.0 / L2), "resid_max_ms": float(np.abs(res2).max())}
            print(f"   title 30-119 s only: bar {L2:.5f} s ({240.0 / L2:.3f} BPM), max residual {np.abs(res2).max():.1f} ms")
    (C.CACHE / "fit_grid.json").write_text(json.dumps(out, indent=1), encoding="utf-8")


if __name__ == "__main__":
    main()
