"""核对小节相位和每小节拍数（T3）。

两位分析员的小节线几乎一样，所以这里不比他们俩，而是用自己的特征去问：
「如果第 1 拍其实是他们说的第 2 / 3 / 4 拍，证据会不会更好？」

线索（都按拍聚合，拍点用分析员 A 的 beat_times_s，两人的拍点相差不到 10 ms）：
  chg2    : 这条拍线前 2 拍和后 2 拍的 chroma 之间的余弦距离（和声在哪一拍换）
  chg4    : 前 4 拍和后 4 拍（整小节）的 chroma 距离
  bass2   : 同上，只看 40–260 Hz 的低音 chroma
  homog   : 以这一拍为小节头时，小节内 4 拍 chroma 的平均相似度（越高说明一小节一个和弦）
  bassSame: 小节前半和后半的低音音级相同的比例
  low_on  : 拍点 ±40 ms 内低频起音强度
  all_on  : 拍点 ±40 ms 内全频段起音强度

用法：python music_src/suno/reconcile/check_meter.py [key ...]
"""
import json
import sys

import numpy as np

import common as C
from check_tempo import STABLE


def beat_sync(t: np.ndarray, m: np.ndarray, beats: np.ndarray) -> np.ndarray:
    """按拍取平均：第 i 行 = [beats[i], beats[i+1]) 内的平均。"""
    out = np.zeros((len(beats) - 1, m.shape[1]))
    idx = np.searchsorted(t, beats)
    for i in range(len(beats) - 1):
        a, b = idx[i], max(idx[i + 1], idx[i] + 1)
        out[i] = m[a:b].mean(axis=0)
    return out


def peak_near(env: np.ndarray, times: np.ndarray, half_ms: int = 40) -> np.ndarray:
    out = np.zeros(len(times))
    for i, tt in enumerate(times):
        c = int(round(tt * C.ENV_SR))
        a, b = max(0, c - half_ms), min(len(env), c + half_ms + 1)
        out[i] = env[a:b].max() if b > a else 0.0
    return out


def cosdist_rows(u: np.ndarray, v: np.ndarray) -> np.ndarray:
    nu = np.linalg.norm(u, axis=1)
    nv = np.linalg.norm(v, axis=1)
    return 1.0 - np.sum(u * v, axis=1) / np.maximum(nu * nv, 1e-12)


def run(key: str, ra: dict, rb: dict) -> dict:
    F = C.features(key)
    lo, hi = STABLE[key]
    beats = np.array(ra["beat_times_s"])
    bars_a = np.array(ra["bar_lines_s"])
    # A 的小节线在拍序列里的下标 → 每拍的小节内位置（0 = A 说的第 1 拍）
    first_bar_idx = int(np.argmin(np.abs(beats - bars_a[np.argmax(bars_a >= lo)])))
    pos = np.mod(np.arange(len(beats)) - first_bar_idx, 4)
    ok = (beats >= lo) & (beats < hi)

    # 压缩后再归一的 chroma（开方压缩，免得最响的一个音压倒其他）
    ch = np.sqrt(beat_sync(F["ch_t"], F["chroma"].astype(np.float64), beats))
    bs = np.sqrt(beat_sync(F["ch_t"], F["bass"].astype(np.float64), beats))
    nb = len(beats) - 1

    def span(m: np.ndarray, i: int, n: int) -> np.ndarray:
        return m[i:i + n].mean(axis=0)

    chg2 = np.full(nb, np.nan)
    chg4 = np.full(nb, np.nan)
    bass2 = np.full(nb, np.nan)
    homog = np.full(nb, np.nan)
    bass_same = np.full(nb, np.nan)
    for i in range(4, nb - 4):
        chg2[i] = cosdist_rows(span(ch, i - 2, 2)[None], span(ch, i, 2)[None])[0]
        chg4[i] = cosdist_rows(span(ch, i - 4, 4)[None], span(ch, i, 4)[None])[0]
        bass2[i] = cosdist_rows(span(bs, i - 2, 2)[None], span(bs, i, 2)[None])[0]
        blk = ch[i:i + 4]
        blk = blk / np.maximum(np.linalg.norm(blk, axis=1, keepdims=True), 1e-12)
        g = blk @ blk.T
        homog[i] = (g.sum() - 4) / 12.0
        bass_same[i] = float(np.argmax(span(bs, i, 2)) == np.argmax(span(bs, i + 2, 2)))
    low_on = peak_near(F["env_low"].astype(np.float64), beats[:nb])
    all_on = peak_near(F["env_all"].astype(np.float64), beats[:nb])

    cues = {"chg2": chg2, "chg4": chg4, "bass2": bass2, "homog": homog, "bassSame": bass_same,
            "low_on": low_on, "all_on": all_on}
    res = {"key": key, "n_beats_used": int(ok[:nb].sum())}
    okb = ok[:nb]
    table = {}
    for name, v in cues.items():
        row = []
        for p in range(4):
            m = okb & (pos[:nb] == p) & np.isfinite(v)
            row.append(float(np.mean(v[m])))
        # 第 1 拍对第 3 拍（半小节备选）的成对检验：同一小节里 pos0 的值减 pos2 的值
        i0 = np.where(okb & (pos[:nb] == 0) & np.isfinite(v))[0]
        i0 = i0[(i0 + 2 < nb)]
        i0 = i0[okb[i0 + 2] & np.isfinite(v[i0 + 2])]
        d = v[i0] - v[i0 + 2]
        tstat = float(np.mean(d) / (np.std(d, ddof=1) / np.sqrt(len(d)))) if len(d) > 3 else float("nan")
        frac = float(np.mean(d > 0))
        table[name] = {"by_pos": row, "t_pos0_vs_pos2": tstat, "frac_bars_pos0_gt_pos2": frac, "n_bars": int(len(d))}
    res["cues"] = table

    # 三段分别看（相位在全曲是否一致）
    e = np.linspace(lo, hi, 4)
    seg = {}
    for name in ("chg2", "chg4", "bass2", "homog", "bassSame", "low_on"):
        v = cues[name]
        rows = []
        for s in range(3):
            m0 = (beats[:nb] >= e[s]) & (beats[:nb] < e[s + 1]) & np.isfinite(v)
            rows.append([float(np.mean(v[m0 & (pos[:nb] == p)])) for p in range(4)])
        seg[name] = rows
    res["cues_by_third"] = seg

    # 16 拍滑窗里，chg2 最大的位置是不是 pos0（看局部有没有翻转）
    win_votes = []
    v = chg2
    idx = np.where(okb & np.isfinite(v))[0]
    for a in range(idx[0], idx[-1] - 32, 16):
        blk = np.arange(a, a + 32)
        sc = [np.nanmean(v[blk[pos[blk] == p]]) for p in range(4)]
        win_votes.append([round(float(beats[a]), 1), int(np.argmax(sc))])
    res["chg2_window_votes"] = win_votes
    res["chg2_window_agree"] = float(np.mean([w[1] == 0 for w in win_votes]))

    # 每小节拍数：按拍的和声变化序列、低频起音序列的自相关
    def acf(v: np.ndarray, lags) -> dict:
        x = v[okb & np.isfinite(v)]
        x = x - x.mean()
        return {int(L): float(np.sum(x[:-L] * x[L:]) / np.sum(x * x)) for L in lags}

    chg1 = np.full(nb, np.nan)
    chg1[1:] = cosdist_rows(ch[:-1], ch[1:])
    res["acf_chg1"] = acf(chg1, (1, 2, 3, 4, 5, 6, 8, 12, 16))
    res["acf_low_on"] = acf(low_on, (1, 2, 3, 4, 5, 6, 8, 12, 16))
    res["acf_bass1"] = acf(np.concatenate([[np.nan], cosdist_rows(bs[:-1], bs[1:])]), (1, 2, 3, 4, 5, 6, 8, 12, 16))
    return res


def main() -> None:
    ra, rb = C.load_reports()
    keys = sys.argv[1:] or C.KEYS
    for k in keys:
        r = run(k, ra[k], rb[k])
        (C.CACHE / f"meter_{k}.json").write_text(json.dumps(r, indent=1), encoding="utf-8")
        print(f"== {k} (beats used {r['n_beats_used']}); pos0 = downbeat claimed by both analysts")
        for name, row in r["cues"].items():
            print(f"  {name:9s} by pos " + " ".join(f"{v:7.3f}" for v in row["by_pos"])
                  + f" | pos0-pos2 paired t {row['t_pos0_vs_pos2']:+6.1f}, bars with pos0>pos2 {row['frac_bars_pos0_gt_pos2'] * 100:3.0f}% (n={row['n_bars']})")
        for name, rows in r["cues_by_third"].items():
            print(f"  thirds {name:9s} " + " || ".join(" ".join(f"{v:6.3f}" for v in rr) for rr in rows))
        print(f"  chg2 32-beat windows voting pos0: {r['chg2_window_agree'] * 100:.0f}% ; votes: "
              + " ".join(f"{t:.0f}:{p}" for t, p in r["chg2_window_votes"]))
        print("  acf chord-change per beat:", {L: round(v, 2) for L, v in r["acf_chg1"].items()})
        print("  acf low onsets per beat  :", {L: round(v, 2) for L, v in r["acf_low_on"].items()})
        print("  acf bass change per beat :", {L: round(v, 2) for L, v in r["acf_bass1"].items()})


if __name__ == "__main__":
    main()
