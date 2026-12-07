"""把「两头都在乐句开头」的循环点对全部列出来比较（标题曲按 4 小节乐句，商店曲按 8 小节乐句）。

每一对给出：
  after / before : 之后、之前 4 s 的相似度（自己的特征：0.5 chroma + 0.25 频谱形状 + 0.25 频谱图样）
  pct            : 综合分在全部「小节线点对（55–95 s）」里的百分位
  seam mel / ch  : end 前 2 s → start 后 2 s 的频谱差（dB）和 chroma 距离，括号里是它在原曲小节线自然变化里的百分位
  lv seam        : start 后 1 s 的响度 - end 前 1 s 的响度
  lv after       : end 后 4 s - start 后 4 s（原曲接下去比循环回去的地方响多少）
  hi step        : 6–16 kHz 频段，start 后 8 小节 - end 前 8 小节（亮度落差）
  lo step        : 40–160 Hz 同上

用法：python music_src/suno/reconcile/phrase_loops.py
"""
import json

import numpy as np

import common as C
from check_loops import LOOP_MAX, LOOP_MIN, Track, pair_score, scan

PHRASE = {"title": 4, "rest": 8, "biz_a": 0, "biz_b": 0}
FIRST = {"title": 0.92, "rest": 1.82}
LAST_OK = {"title": 146.0, "rest": 173.0}


def band_level(F: dict, k: int, t0: float, t1: float) -> float:
    a, b = int(t0 * 1000), int(t1 * 1000)
    return float(10 * np.log10(max(F["bands_power"][k, a:b].astype(np.float64).mean(), 1e-15)))


def main() -> None:
    ra, rb = C.load_reports()
    out = {}
    for key in ("title", "rest"):
        tr = Track(key, ra[key], rb[key])
        allp = scan(tr)
        sc = np.array([p["score"] for p in allp])
        nat_mel, nat_ch = [], []
        for t in tr.bars:
            if 2.2 < t < float(tr.F["dur"]) - 2.2:
                a, b = tr.step_dist(t, t)
                nat_mel.append(a)
                nat_ch.append(b)
        nat_mel, nat_ch = np.array(nat_mel), np.array(nat_ch)
        bars = tr.bars_all
        i0 = int(np.argmin(np.abs(bars - FIRST[key])))
        idx = [i for i in range(i0, len(bars), PHRASE[key]) if bars[i] <= LAST_OK[key]]
        rows = []
        print(f"== {key}: phrase starts at " + ", ".join(f"{bars[i]:.2f}" for i in idx))
        for a in idx:
            for b in idx:
                L = bars[b] - bars[a]
                if b <= a or L < LOOP_MIN or L > LOOP_MAX:
                    continue
                s, e = float(bars[a]), float(bars[b])
                has_pre = s > 4.2
                r = pair_score(tr, s, e)
                sm, sch = tr.step_dist(e, s)
                w8 = 8 * tr.bar_len
                row = {"s": s, "e": e, "bars": b - a, "len": L,
                       "after": r["after"], "before": r["before"] if has_pre else None,
                       "pct": float((sc < r["score"]).mean() * 100) if has_pre else None,
                       "seam_mel": sm, "seam_mel_pct": float((nat_mel < sm).mean() * 100),
                       "seam_ch": sch, "seam_ch_pct": float((nat_ch < sch).mean() * 100),
                       "lv_seam": C.rms_db(tr.pw, s, s + 1) - C.rms_db(tr.pw, e - 1, e),
                       "lv_after": r["lv_after"],
                       "hi_step": band_level(tr.F, 5, s, s + w8) - band_level(tr.F, 5, e - w8, e),
                       "lo_step": band_level(tr.F, 0, s, s + w8) - band_level(tr.F, 0, e - w8, e)}
                rows.append(row)
                bf = "  n/a" if row["before"] is None else f"{row['before']:5.2f}"
                pc = " n/a" if row["pct"] is None else f"{row['pct']:4.0f}"
                print(f"  {s:7.2f} -> {e:7.2f} {b - a:2d} bars {L:6.2f} s | after {row['after']:.2f} before {bf} pct {pc} | "
                      f"seam mel {sm:5.2f} dB ({row['seam_mel_pct']:3.0f}) ch {sch:.2f} ({row['seam_ch_pct']:3.0f}) | "
                      f"lv seam {row['lv_seam']:+5.1f} lv after {row['lv_after']:+5.1f} | hi step {row['hi_step']:+5.1f} lo step {row['lo_step']:+5.1f}")
        out[key] = rows
    (C.CACHE / "phrase_loops.json").write_text(json.dumps(out, indent=1), encoding="utf-8")


if __name__ == "__main__":
    main()
