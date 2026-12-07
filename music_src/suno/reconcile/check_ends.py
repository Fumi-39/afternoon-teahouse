"""核对结束点（T5）：每个候选时间前后 4 s 的响度曲线、起音、和弦，以及「淡出放在线前还是线后」各自盖住的是什么。

用法：python music_src/suno/reconcile/check_ends.py [key ...]
"""
import json
import sys

import numpy as np

import common as C
from bar_table import table
from check_loops import Track

# 要查的时间（两位分析员提到的 + 窗口外值得一提的）
ENDS = {
    "biz_a": [(100.84, "A1 B1"), (81.65, "A2 B4"), (84.05, "A alt"), (91.24, "A3"), (105.64, "A4 B2"),
              (110.44, "B3"), (76.84, "B5"), (98.44, "tonic bar starts"), (124.84, "A: outside window")],
    "biz_b": [(81.29, "A1 B5"), (100.29, "A2"), (102.67, "A alt"), (90.79, "A3 B1"), (109.79, "A4 B2"),
              (86.04, "B3"), (114.54, "B4"), (78.90, "held dominant starts"), (119.29, "outside: held tonic starts"),
              (121.67, "A: outside window")],
    "title": [(103.07, "A1 B1"), (77.44, "A2 B4"), (90.25, "A3"), (115.87, "B2"), (96.65, "B3"), (99.85, "tonic bar starts")],
    "rest": [(81.77, "A1 B1"), (87.10, "A2 B4"), (108.43, "A3 B3"), (119.10, "B2"), (103.10, "tonic arrival")],
}


def contour(tr: Track, t0: float, t1: float, step: float = 0.25) -> list:
    out = []
    t = t0
    while t < t1 - 1e-9:
        out.append(round(C.rms_db(tr.pw, t, t + step), 1))
        t += step
    return out


def run(key: str, ra: dict, rb: dict) -> dict:
    tr = Track(key, ra, rb)
    rows = table(key, ra, rb)
    by_t = {round(r["t"], 2): r for r in rows}
    bar_rms = np.array([r["rms"] for r in rows if 10 < r["t"] < 0.8 * float(tr.F["dur"])])
    body = float(np.median(bar_rms))
    res = {"key": key, "body_median_bar_rms": body, "ends": []}
    bars = tr.bars_all
    for t0, who in ENDS[key]:
        i = int(np.argmin(np.abs(bars - t0)))
        T = float(bars[i])
        bl = float(bars[i + 1] - bars[i])
        on, st = tr.nearest_onset(T)
        d = {"who": who, "T": T, "bar_index": i,
             "onset_at_T": None if on is None else [round((on - T) * 1000), round(st, 2)],
             "contour_before": contour(tr, T - 4, T), "contour_after": contour(tr, T, T + 4),
             "bars_before": [(rows[j]["chord"], rows[j]["bass"], round(rows[j]["rms"], 1), rows[j]["onsets"]) for j in (i - 2, i - 1)],
             "bars_after": [(rows[j]["chord"], rows[j]["bass"], round(rows[j]["rms"], 1), rows[j]["onsets"]) for j in (i, i + 1) if j < len(rows)],
             "last_beat": C.rms_db(tr.pw, T - bl / 4, T), "first_beat": C.rms_db(tr.pw, T, T + bl / 4),
             "lv_2bars_before": C.rms_db(tr.pw, bars[i - 2], T), "lv_2bars_after": C.rms_db(tr.pw, T, bars[min(i + 2, len(bars) - 1)]),
             "lv_fade_before_2p5": C.rms_db(tr.pw, T - 2.5, T), "lv_fade_after_2p5": C.rms_db(tr.pw, T, T + 2.5),
             "min_250ms_last_1s": min(contour(tr, T - 1, T)),
             "onsets_before_2p5": [(round((a - T) * 1000), b) for a, b in tr.onsets_in(T - 2.5, T - 0.03)],
             "onsets_after_2p5": [(round((a - T) * 1000), b) for a, b in tr.onsets_in(T - 0.03, T + 2.5)],
             "low_before_after": [round(tr.band_db(T - bl, T)["low"], 1), round(tr.band_db(T, T + bl)["low"], 1)],
             "a_score": ra["bar_boundary_score"][i] if i < len(ra["bar_boundary_score"]) else None,
             "a_parts": ra["bar_boundary_parts"][i] if i < len(ra["bar_boundary_parts"]) else None}
        m, c = tr.step_dist(T, T)
        d["step_mel_db"], d["step_chroma"] = m, c
        res["ends"].append(d)
    return res


def main() -> None:
    ra, rb = C.load_reports()
    keys = sys.argv[1:] or C.KEYS
    for k in keys:
        r = run(k, ra[k], rb[k])
        (C.CACHE / f"ends_{k}.json").write_text(json.dumps(r, indent=1, default=float), encoding="utf-8")
        print(f"== {k}: body median bar level {r['body_median_bar_rms']:.1f} dBFS")
        for d in r["ends"]:
            print(f"  [{d['who']}] T={d['T']:.2f} (bar {d['bar_index']}), onset at T {d['onset_at_T']}, A boundary score {d['a_score']}")
            print(f"      bars before {d['bars_before']} | after {d['bars_after']}")
            print(f"      0.25 s levels  before: {' '.join(f'{v:.0f}' for v in d['contour_before'])}  ||  after: {' '.join(f'{v:.0f}' for v in d['contour_after'])}")
            print(f"      2 bars before {d['lv_2bars_before']:.1f}, last beat {d['last_beat']:.1f}, min 0.25 s in last 1 s {d['min_250ms_last_1s']:.1f} | first beat {d['first_beat']:.1f}, 2 bars after {d['lv_2bars_after']:.1f}"
                  f" | fade window before(2.5 s) {d['lv_fade_before_2p5']:.1f}, after(2.5 s) {d['lv_fade_after_2p5']:.1f} | low band bar before/after {d['low_before_after']}"
                  f" | step mel {d['step_mel_db']:.1f} dB chroma {d['step_chroma']:.2f}")
            print(f"      onsets before: {d['onsets_before_2p5']}")
            print(f"      onsets after : {d['onsets_after_2p5']}")


if __name__ == "__main__":
    main()
