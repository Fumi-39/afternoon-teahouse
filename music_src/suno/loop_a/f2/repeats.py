"""「重复」那一类接法：t0 和 t1 前后的音乐本来就差不多。

对所有的小节线对（k → k+L，L ≥ 20 小节）量：
- 前面像不像：t1 前面 W 小节和 t0 前面 W 小节（循环里听到的是「t1 前面」接「t0 后面」，
  如果 t1 前面 ≈ t0 前面，那就等于原曲 t0 这里本来的走法）
- 后面像不像：t1 后面 W 小节和 t0 后面 W 小节（如果像，那就等于原曲 t1 这里本来的走法）
只要有一边很像，在小节线前切一刀就接得上；两边都像，才适合用长的交叉过渡。
相似度是 chroma（96 维）的余弦相似度；另外附上音色（配器）的相关系数。

然后对最像的那些，照 render_loop 试各种切法（和 seam_scan.py 同一套），并且用 1 ms 的起音包络互相关，
量两处实际差多少秒（看是不是正好整数个小节）。

用法：python music_src/suno/loop_a/f2/repeats.py   → repeats.json
（要先跑 bar_table.py、structure.py）
"""
import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
import common as C  # noqa: E402
import seamlib as S  # noqa: E402
import seam_scan as SS  # noqa: E402

MIN_BARS = 20


def ctx_sim(m: np.ndarray, k: int, lag: int, w: int, side: str) -> float:
    idx = range(k - w, k) if side == "before" else range(k, k + w)
    vals = [m[i, i + lag] for i in idx if 0 <= i and i + lag < m.shape[0]]
    return float(np.mean(vals)) if len(vals) == w else float("nan")


def exact_lag(ft: np.ndarray, ff: np.ndarray, ta: float, tb: float, span: float = 4.8) -> tuple:
    """ta 和 tb 附近（前后各 span 秒）的起音包络互相关，返回（tb 比 ta + 名义间隔 晚多少毫秒，相关系数）。"""
    ia, ib = int(round(ta * 1000)), int(round(tb * 1000))
    h = int(span * 1000)
    a = ff[ia - h:ia + h]
    best = (0, -1.0)
    for d in range(-40, 41):
        b = ff[ib - h + d:ib + h + d]
        if len(b) != len(a):
            continue
        r = float(np.corrcoef(a, b)[0, 1])
        if r > best[1]:
            best = (d, r)
    return best


def main() -> int:
    struct = C.read_json("structure.json")
    bars = C.read_json("bars.json")
    sc, stb = np.array(struct["sim_chroma"]), np.array(struct["sim_timbre"])
    nb = struct["n_bars"]
    song = S.Song()
    ft, ff = SS.fine_flux(song.mono)

    rows = []
    for lag in range(MIN_BARS, nb - 2):
        for k in range(2, nb - lag - 1):
            r = {"b0": k, "b1": k + lag, "lag_bars": lag, "seconds": round(lag * C.BAR, 1),
                 "t0": round(C.bar_time(k), 3), "t1": round(C.bar_time(k + lag), 3)}
            for w in (1, 2, 4):
                r[f"before{w}"] = round(ctx_sim(sc, k, lag, w, "before"), 3)
                r[f"after{w}"] = round(ctx_sim(sc, k, lag, w, "after"), 3)
            r["before2_timbre"] = round(ctx_sim(stb, k, lag, 2, "before"), 3)
            r["after2_timbre"] = round(ctx_sim(stb, k, lag, 2, "after"), 3)
            rows.append(r)
    # 基线：所有小节线对的分布
    b2 = np.array([r["before2"] for r in rows if not np.isnan(r["before2"])])
    a2 = np.array([r["after2"] for r in rows if not np.isnan(r["after2"])])
    base = {"before2_p95": round(float(np.percentile(b2, 95)), 3), "before2_p99": round(float(np.percentile(b2, 99)), 3),
            "after2_p95": round(float(np.percentile(a2, 95)), 3), "after2_p99": round(float(np.percentile(a2, 99)), 3)}
    print("基线（所有 ≥20 小节的小节线对，前 / 后 2 小节的 chroma 相似度）:", base)

    def ok(v):
        return v is not None and not np.isnan(v)
    both = sorted([r for r in rows if ok(r["before2"]) and ok(r["after2"])],
                  key=lambda r: -min(r["before2"], r["after2"]))[:14]
    after_only = sorted([r for r in rows if ok(r["after2"])], key=lambda r: -r["after2"])[:14]
    before_only = sorted([r for r in rows if ok(r["before2"])], key=lambda r: -r["before2"])[:14]

    picked = {}
    for group, lst in (("both", both), ("after", after_only), ("before", before_only)):
        for r in lst:
            key = (r["b0"], r["b1"])
            if key not in picked:
                picked[key] = {**r, "groups": [group]}
            else:
                picked[key]["groups"].append(group)

    out_rows = []
    for (b0, b1), r in sorted(picked.items(), key=lambda kv: (-kv[1]["lag_bars"], kv[0])):
        d, corr = exact_lag(ft, ff, C.bar_time(b0), C.bar_time(b1))
        scan = SS.scan_pair(song, b0, b1)
        music = SS.pair_music(bars, struct, b0, b1, ft, ff)
        out_rows.append({**r, "xcorr_offset_ms": d, "xcorr_r": round(corr, 3), **music, **scan})

    C.write_json("repeats.json", {"baseline": base, "pairs": out_rows})

    print(f"\n{'b0':>3}→{'b1':>3} {'t0':>7} {'t1':>7} {'秒':>5} {'前1':>5} {'前2':>5} {'前4':>5} {'后1':>5} {'后2':>5} {'后4':>5} "
          f"{'前音色':>6} {'后音色':>6} {'差ms':>5} {'r':>5} {'跳dB':>5}  D: s/xf/J        L: s/xf/J        P: s/xf/J")
    for r in out_rows:
        def fmt(c):
            v = r["best"].get(c)
            return f"{v['shift']:+.2f}/{v['xfade']:.2f}/{v['J']:.2f}" if v else "-"
        print(f"{r['b0']:>3}→{r['b1']:>3} {r['t0']:>7.2f} {r['t1']:>7.2f} {r['seconds']:>5.1f} {r['before1']:>5} {r['before2']:>5} "
              f"{r['before4']:>5} {r['after1']:>5} {r['after2']:>5} {r['after4']:>5} {r['before2_timbre']:>6} "
              f"{r['after2_timbre']:>6} {r['xcorr_offset_ms']:>5} {r['xcorr_r']:>5} {r['level_jump']:>5}  "
              f"{fmt('D'):<16} {fmt('L'):<16} {fmt('P'):<16} {','.join(r['groups'])}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
