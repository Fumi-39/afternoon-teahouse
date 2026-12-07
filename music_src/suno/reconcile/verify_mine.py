"""核对员自己的最后一道检查：
1) 用自己拟合的恒速栅格（biz_a / biz_b / rest）或跟踪到的小节线（title）生成拍点，
   分 6 个时间窗看拍点 ±30 ms 内有没有起音、偏多少；再整体挪 1/4 拍做对照。
2) 把栅格渲染成点击音轨，过同一个起音检测器，和原曲的起音包络做互相关（每个窗一个滞后）。
3) 逐个核对最后推荐的时间点：离它最近的起音在哪里、和两位分析员的小节线差多少。

用法：python music_src/suno/reconcile/verify_mine.py
"""
import json

import numpy as np

import common as C
from check_loops import Track
from check_tempo import STABLE, coincidence

# 最后推荐的时间点（秒）
POINTS = {
    "biz_a": [100.84, 81.65, 84.05, 98.44, 144.03, 141.64],
    "biz_b": [81.29, 83.67, 100.29, 102.67, 90.79],
    "title": [51.86, 128.73, 39.05, 115.87, 77.44, 103.07, 99.85, 90.25, 87.05],
    "rest": [65.77, 151.10, 87.10, 44.44, 108.43, 129.77, 81.77],
}


def click_track(beats: np.ndarray, dur: float) -> np.ndarray:
    """每个拍点放一个 3 ms 起音、快速衰减的 2 kHz 短音。"""
    x = np.zeros(int(dur * C.SR), dtype=np.float32)
    n = int(0.03 * C.SR)
    t = np.arange(n) / C.SR
    tick = np.sin(2 * np.pi * 2000 * t) * np.exp(-t / 0.006)
    tick[:int(0.001 * C.SR)] *= np.linspace(0, 1, int(0.001 * C.SR))
    for b in beats:
        a = int(round(b * C.SR))
        if 0 <= a < len(x) - n:
            x[a:a + n] += 0.5 * tick.astype(np.float32)
    return x


def main() -> None:
    ra, rb = C.load_reports()
    fit = json.loads((C.CACHE / "fit_grid.json").read_text(encoding="utf-8"))
    out = {}
    for key in C.KEYS:
        tr = Track(key, ra[key], rb[key])
        lo, hi = STABLE[key]
        dur = float(tr.F["dur"])
        if key == "title":
            beats = np.array(ra[key]["beat_times_s"])
            src = "A's tracked beats (tempo is not constant)"
        else:
            L, a = fit[key]["bar_len_fit"], fit[key]["anchor_bar0"]
            beats = a + (L / 4) * np.arange(0, int((dur - a) / (L / 4)))
            src = f"my constant grid: {a:.3f} + n x {L / 4:.5f} s"
        beats = beats[(beats >= lo) & (beats < hi)]
        per = float(np.median(np.diff(beats)))
        edges = np.linspace(lo, hi, 7)
        rows = []
        # 点击音轨的包络
        ck = click_track(beats, dur)
        env_ck = C.onset_envelopes(ck)["all"]
        env = tr.env
        w = np.hanning(21)
        e1 = np.convolve(env, w, mode="same")
        e2 = np.convolve(env_ck, w, mode="same")
        for i in range(6):
            part = beats[(beats >= edges[i]) & (beats < edges[i + 1])]
            c = coincidence(part, tr.on_t, tr.on_s)
            cq = coincidence(part + per / 4, tr.on_t, tr.on_s)
            a0, b0 = int(edges[i] * 1000), int(edges[i + 1] * 1000)
            best = (0, -1.0)
            for lag in range(-60, 61):
                r = float(np.corrcoef(e1[a0 + lag:b0 + lag], e2[a0:b0])[0, 1])
                if r > best[1]:
                    best = (lag, r)
            rq = float(np.corrcoef(e1[a0 + int(per * 250):b0 + int(per * 250)], e2[a0:b0])[0, 1])
            rows.append({"t0": float(edges[i]), "t1": float(edges[i + 1]), "hit": c["hit"], "median_ms": c["median_ms"],
                         "hit_quarter_shift": cq["hit"], "click_lag_ms": best[0], "click_corr": best[1], "click_corr_quarter_shift": rq})
        pts = []
        for p in POINTS[key]:
            ia = int(np.argmin(np.abs(tr.bars_all - p)))
            ib = int(np.argmin(np.abs(tr.bars_b - p)))
            on, st = tr.nearest_onset(float(tr.bars_all[ia]), half=0.04)
            pts.append({"t": p, "A": float(tr.bars_all[ia]), "B": float(tr.bars_b[ib]),
                        "my_onset": None if on is None else float(on + 0.001), "strength": float(st)})
        out[key] = {"grid": src, "windows": rows, "points": pts}
        print(f"== {key}: {src}")
        for r in rows:
            print(f"   {r['t0']:6.1f}-{r['t1']:6.1f} s: beats with onset within 30 ms {r['hit'] * 100:3.0f}% (median {r['median_ms']:+.1f} ms); "
                  f"quarter-beat-shift control {r['hit_quarter_shift'] * 100:3.0f}% | click-track xcorr lag {r['click_lag_ms']:+d} ms r={r['click_corr']:.2f} (control r={r['click_corr_quarter_shift']:.2f})")
        for p in pts:
            mo = "none within 40 ms" if p["my_onset"] is None else f"{p['my_onset']:.3f} (strength {p['strength']:.2f})"
            print(f"   point {p['t']:7.2f}: A line {p['A']:.3f}, B line {p['B']:.3f}, my onset {mo}")
    (C.CACHE / "verify_mine.json").write_text(json.dumps(out, indent=1), encoding="utf-8")


if __name__ == "__main__":
    main()
