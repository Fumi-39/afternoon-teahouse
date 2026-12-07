"""核对循环点（T4）。

1) 自己穷举：所有「在小节线上、隔整数小节、长度 55–95 s」的点对，用自己的特征打分，
   看两位分析员推荐的那几对排在第几（百分位）。
2) 对指定的点对做细查：
   - (end - start) 是不是整数小节（和恒速小节长比、和跟踪到的小节线比）
   - 用起音包络互相关做细对齐（±80 ms），看两处的节奏型是否对得上
   - 之后 / 之前的相似度（4 s、8 s，按帧对齐）
   - 逐小节相似度（之后 8 小节、之前 4 小节）：重复能保持多久
   - 接缝本身：end 前 2 s 和 start 后 2 s 的频谱差，放到「原曲每条小节线前后 2 s 的频谱差」的分布里算百分位
   - 接缝两侧的响度（总的、低/中/高频段）
   - start 前、end 前 0.75 s 里的起音（交叉过渡时两边的弱起会不会打架）

用法：python music_src/suno/reconcile/check_loops.py [key ...]
"""
import json
import sys

import numpy as np

import common as C

# 小节线可信的范围（两位分析员给的范围取交集）
TRUST = {"biz_a": (0.0, 183.0), "biz_b": (0.4, 125.5), "title": (0.8, 146.0), "rest": (1.7, 171.5)}
LOOP_MIN, LOOP_MAX = 55.0, 95.0

# 要细查的点对：(start, end, 谁提的)
PAIRS = {
    "biz_a": [(84.05, 144.03, "A1 B1"), (81.65, 141.64, "B2 (A: variant)"), (91.24, 151.24, "A2"),
              (76.84, 136.83, "A3"), (79.24, 139.23, "B3"), (88.84, 148.83, "B4")],
    "biz_b": [(40.89, 100.29, "A1"), (21.88, 100.29, "A2"), (33.77, 100.29, "A3"),
              (24.25, 105.04, "B1"), (45.64, 105.04, "B2"), (36.14, 97.91, "B3"), (19.50, 100.29, "B4")],
    "title": [(51.86, 128.73, "A1 B1"), (55.05, 131.93, "A2"), (39.05, 115.87, "A3 B2"), (77.44, 138.35, "A4"),
              (58.25, 135.14, "B3"), (51.86, 115.87, "B4"), (77.44, 128.73, "B5 (51 s, under 55)"),
              (26.29, 103.07, "mine: 24 bars earlier"), (26.29, 128.73, "mine: 32 bars, 102 s"),
              (0.92, 77.44, "mine: from first bar")],
    "rest": [(65.77, 151.10, "A2 B1"), (63.10, 148.43, "A1"), (87.10, 151.10, "A3 B2"), (60.43, 145.76, "A4"),
             (31.10, 116.43, "A5"), (89.76, 153.76, "B3"), (71.10, 156.43, "B4"), (23.10, 87.10, "B5"),
             (23.10, 108.43, "mine: 32 bars early"), (44.44, 129.77, "mine: 32 bars"), (1.82, 87.10, "mine: from first bar"),
             (44.44, 108.43, "mine: 24 bars"), (65.77, 129.77, "mine: 24 bars")],
}


class Track:
    def __init__(self, key: str, ra: dict, rb: dict):
        self.key = key
        self.F = C.features(key)
        self.bars_all = np.array(ra["bar_lines_s"])
        self.bars_b = np.array(rb["bar_times_s"])
        lo, hi = TRUST[key]
        self.bars = self.bars_all[(self.bars_all >= lo) & (self.bars_all <= hi)]
        self.bar_len = float(ra["bar_length_s"])
        ch = np.sqrt(self.F["chroma"].astype(np.float64))
        self.ch = ch / np.maximum(np.linalg.norm(ch, axis=1, keepdims=True), 1e-9)
        self.ch_t = self.F["ch_t"]
        mel = self.F["mel_db"].astype(np.float64)
        self.mel = mel
        self.mel_shape = mel - mel.mean(axis=1, keepdims=True)      # 去掉整体响度，只留频谱形状
        self.mel_t = self.F["mel_t"]
        self.env = self.F["env_all"].astype(np.float64)
        self.pw = self.F["pow_1ms"].astype(np.float64)
        self.on_t, self.on_s = C.pick_onsets(self.env)
        self.on_ref = float(np.percentile(self.on_s, 75))
        edges = np.geomspace(50.0, 11000.0, 25)
        self.band_sel = {"low": edges[:-1] < 180, "mid": (edges[:-1] >= 180) & (edges[:-1] < 3600),
                         "high": edges[:-1] >= 3600}

    # ---- 取帧 ----
    def frames(self, t: np.ndarray, m: np.ndarray, t0: float, w: float, fps: float) -> np.ndarray:
        n = int(round(w * fps))
        i0 = int(round(t0 * fps))
        idx = np.clip(np.arange(i0, i0 + n), 0, len(m) - 1)
        return m[idx]

    def sim(self, t_a: float, t_b: float, w: float) -> tuple:
        """[t_a, t_a+w) 和 [t_b, t_b+w) 按帧对齐的相似度：(chroma 余弦, 频谱形状相关)。w<0 表示往前看。"""
        if w < 0:
            t_a, t_b, w = t_a + w, t_b + w, -w
        fa = self.frames(self.ch_t, self.ch, t_a, w, 12000 / 512)
        fb = self.frames(self.ch_t, self.ch, t_b, w, 12000 / 512)
        c = float(np.mean(np.sum(fa * fb, axis=1)))
        ma = self.frames(self.mel_t, self.mel_shape, t_a, w, 50.0)
        mb = self.frames(self.mel_t, self.mel_shape, t_b, w, 50.0)
        num = np.sum(ma * mb, axis=1)
        den = np.linalg.norm(ma, axis=1) * np.linalg.norm(mb, axis=1)
        m = float(np.mean(num / np.maximum(den, 1e-9)))
        # 频谱形状的「时间图样」相关：去掉各频段在这段里的平均（比的是变化，不是静态音色）
        pa, pb = ma - ma.mean(axis=0), mb - mb.mean(axis=0)
        pat = float(np.sum(pa * pb) / max(np.linalg.norm(pa) * np.linalg.norm(pb), 1e-9))
        return c, m, pat

    def band_db(self, t0: float, t1: float) -> dict:
        sel = (self.mel_t >= t0) & (self.mel_t < t1)
        p = 10 ** (self.mel[sel] / 10.0)
        return {k: float(C.db(p[:, v].sum(axis=1).mean())) for k, v in self.band_sel.items()}

    def mean_feat(self, t0: float, t1: float) -> tuple:
        sel = (self.mel_t >= t0) & (self.mel_t < t1)
        mel = C.db((10 ** (self.mel[sel] / 10.0)).mean(axis=0))
        selc = (self.ch_t >= t0) & (self.ch_t < t1)
        ch = self.ch[selc].mean(axis=0)
        return mel, ch

    def step_dist(self, t_before: float, t_after: float, w: float = 2.0) -> tuple:
        """t_before 之前 w 秒 和 t_after 之后 w 秒 的平均频谱差（dB RMS）和 chroma 余弦距离。"""
        m0, c0 = self.mean_feat(t_before - w, t_before)
        m1, c1 = self.mean_feat(t_after, t_after + w)
        return float(np.sqrt(np.mean((m0 - m1) ** 2))), 1.0 - C.cosine(c0, c1)

    def env_align(self, s: float, e: float, half: float = 0.08) -> tuple:
        """起音包络在 [s-0.5, s+3] 和 [e-0.5, e+3] 的互相关：最佳偏移（ms，正数 = end 应该再晚一点）和相关系数。"""
        a0 = int(round((s - 0.5) * C.ENV_SR))
        n = int(3.5 * C.ENV_SR)
        w = np.hanning(15)
        ref = np.convolve(self.env[a0:a0 + n], w, mode="same")
        best = (0, -1.0)
        for lag in range(-int(half * 1000), int(half * 1000) + 1):
            b0 = int(round((e - 0.5) * C.ENV_SR)) + lag
            if b0 < 0 or b0 + n > len(self.env):
                continue
            seg = np.convolve(self.env[b0:b0 + n], w, mode="same")
            r = float(np.corrcoef(ref, seg)[0, 1])
            if r > best[1]:
                best = (lag, r)
        return best

    def nearest_onset(self, t: float, half: float = 0.06) -> tuple:
        m = np.abs(self.on_t - t) <= half
        if not m.any():
            return None, 0.0
        j = np.where(m)[0][np.argmax(self.on_s[m])]
        return float(self.on_t[j]), float(self.on_s[j] / self.on_ref)

    def onsets_in(self, t0: float, t1: float) -> list:
        m = (self.on_t >= t0) & (self.on_t < t1)
        return [(round(float(a), 3), round(float(b / self.on_ref), 2)) for a, b in zip(self.on_t[m], self.on_s[m])]


def pair_score(tr: Track, s: float, e: float) -> dict:
    ca, ma, pa = tr.sim(s, e, 4.0)
    cb, mb, pb = tr.sim(s, e, -4.0)
    after = 0.5 * ca + 0.25 * ma + 0.25 * pa
    before = 0.5 * cb + 0.25 * mb + 0.25 * pb
    lv_after = C.rms_db(tr.pw, e, e + 4) - C.rms_db(tr.pw, s, s + 4)
    lv_before = C.rms_db(tr.pw, e - 4, e) - C.rms_db(tr.pw, s - 4, s)
    score = 0.6 * after + 0.4 * before - 0.02 * (abs(lv_after) + abs(lv_before))
    return {"after": after, "before": before, "score": score, "ch_after": ca, "mel_after": ma, "pat_after": pa,
            "ch_before": cb, "mel_before": mb, "pat_before": pb, "lv_after": lv_after, "lv_before": lv_before}


def scan(tr: Track) -> list:
    out = []
    bars = tr.bars
    for i in range(len(bars)):
        if bars[i] < 4.2:
            continue                       # 起点前面要有 4 s 的音乐可比
        for j in range(i + 1, len(bars)):
            L = bars[j] - bars[i]
            if L < LOOP_MIN or L > LOOP_MAX:
                continue
            if bars[j] + 4.2 > float(tr.F["dur"]):
                continue
            r = pair_score(tr, bars[i], bars[j])
            r.update({"s": float(bars[i]), "e": float(bars[j]), "bars": j - i})
            out.append(r)
    return out


def snap(tr: Track, t: float) -> float:
    return float(tr.bars_all[np.argmin(np.abs(tr.bars_all - t))])


def detail(tr: Track, s0: float, e0: float, who: str, allp: list, nat: dict) -> dict:
    s, e = snap(tr, s0), snap(tr, e0)
    i, j = int(np.argmin(np.abs(tr.bars_all - s))), int(np.argmin(np.abs(tr.bars_all - e)))
    nb = j - i
    r = pair_score(tr, s, e)
    d = {"who": who, "s": s, "e": e, "bars": nb, "len": e - s,
         "len_minus_const_ms": (e - s - nb * tr.bar_len) * 1000}
    d.update(r)
    # 在全部点对里的百分位
    sc = np.array([p["score"] for p in allp])
    af = np.array([p["after"] for p in allp])
    bf = np.array([p["before"] for p in allp])
    d["pct_score"] = float((sc < r["score"]).mean() * 100)
    d["pct_after"] = float((af < r["after"]).mean() * 100)
    d["pct_before"] = float((bf < r["before"]).mean() * 100)
    c8, m8, p8 = tr.sim(s, e, 8.0)
    d["after8"] = 0.5 * c8 + 0.25 * m8 + 0.25 * p8
    # 逐小节
    per = []
    for k in range(-4, 8):
        if i + k < 0 or j + k + 1 >= len(tr.bars_all):
            per.append(None)
            continue
        ta, tb = tr.bars_all[i + k], tr.bars_all[j + k]
        w = min(tr.bars_all[i + k + 1] - ta, tr.bars_all[j + k + 1] - tb)
        c, m, p = tr.sim(ta, tb, w)
        per.append(round(0.5 * c + 0.25 * m + 0.25 * p, 2))
    d["per_bar_sim_m4_to_p7"] = per
    lag, rr = tr.env_align(s, e)
    d["env_lag_ms"], d["env_corr"] = lag, rr
    os_, ss = tr.nearest_onset(s)
    oe, se = tr.nearest_onset(e)
    d["onset_at_s"] = None if os_ is None else [round((os_ - s) * 1000), round(ss, 2)]
    d["onset_at_e"] = None if oe is None else [round((oe - e) * 1000), round(se, 2)]
    # 接缝：end 之前 → start 之后
    sm, sc_ = tr.step_dist(e, s)
    d["seam_mel_db"], d["seam_chroma"] = sm, sc_
    d["seam_mel_pct"] = float((nat["mel"] < sm).mean() * 100)
    d["seam_chroma_pct"] = float((nat["ch"] < sc_).mean() * 100)
    # 原曲在 start、end 处本来的过渡（参考）
    d["natural_at_s"] = [round(v, 3) for v in tr.step_dist(s, s)]
    d["natural_at_e"] = [round(v, 3) for v in tr.step_dist(e, e)]
    # 响度（1 s、4 s）和分频段
    d["lv_pre_e_1s"] = C.rms_db(tr.pw, e - 1, e)
    d["lv_post_s_1s"] = C.rms_db(tr.pw, s, s + 1)
    d["lv_pre_s_1s"] = C.rms_db(tr.pw, s - 1, s)
    d["lv_post_e_1s"] = C.rms_db(tr.pw, e, e + 1)
    d["lv_pre_e_4s"] = C.rms_db(tr.pw, e - 4, e)
    d["lv_post_s_4s"] = C.rms_db(tr.pw, s, s + 4)
    be, bs = tr.band_db(e - 4, e), tr.band_db(s, s + 4)
    d["band_step_4s"] = {k: bs[k] - be[k] for k in be}                 # 接缝：start 后 - end 前
    bpe, bps = tr.band_db(e, e + 4), tr.band_db(s - 4, s)
    d["band_natural_e_4s"] = {k: bpe[k] - be[k] for k in be}           # 原曲在 end 处：end 后 - end 前
    d["band_natural_s_4s"] = {k: bs[k] - bps[k] for k in be}
    # 更长的窗（整个循环体两端各 8 小节的亮度差）
    w8 = 8 * tr.bar_len
    b_end8, b_start8 = tr.band_db(e - w8, e), tr.band_db(s, s + w8)
    d["band_step_8bars"] = {k: b_start8[k] - b_end8[k] for k in b_end8}
    # 交叉过渡区（线前 0.75 s）的起音和相似度
    d["onsets_pre_s_750"] = [(round((a - s) * 1000), b) for a, b in tr.onsets_in(s - 0.75, s - 0.02)]
    d["onsets_pre_e_750"] = [(round((a - e) * 1000), b) for a, b in tr.onsets_in(e - 0.75, e - 0.02)]
    c1, m1, p1 = tr.sim(s, e, -1.0)
    d["pre1s_chroma"], d["pre1s_mel"] = c1, m1
    return d


def run(key: str, ra: dict, rb: dict) -> dict:
    tr = Track(key, ra, rb)
    allp = scan(tr)
    # 原曲每条小节线前后 2 s 的频谱差（自然分布）
    nat_mel, nat_ch = [], []
    for t in tr.bars:
        if t < 2.2 or t > float(tr.F["dur"]) - 2.2:
            continue
        a, b = tr.step_dist(t, t)
        nat_mel.append(a)
        nat_ch.append(b)
    nat = {"mel": np.array(nat_mel), "ch": np.array(nat_ch)}
    res = {"key": key, "n_pairs": len(allp)}
    for name in ("score", "after", "before"):
        v = np.array([p[name] for p in allp])
        res[f"base_{name}"] = [float(np.percentile(v, q)) for q in (50, 90, 99)]
    res["natural_step_mel_db_p50_p90"] = [float(np.percentile(nat["mel"], 50)), float(np.percentile(nat["mel"], 90))]
    res["natural_step_chroma_p50_p90"] = [float(np.percentile(nat["ch"], 50)), float(np.percentile(nat["ch"], 90))]
    top = sorted(allp, key=lambda p: -p["score"])[:15]
    res["my_top15"] = [{k: (round(v, 3) if isinstance(v, float) else v) for k, v in p.items()
                        if k in ("s", "e", "bars", "score", "after", "before", "lv_after", "lv_before")} for p in top]
    res["details"] = [detail(tr, s, e, who, allp, nat) for s, e, who in PAIRS[key]]
    return res


def main() -> None:
    ra, rb = C.load_reports()
    keys = sys.argv[1:] or C.KEYS
    for k in keys:
        r = run(k, ra[k], rb[k])
        (C.CACHE / f"loops_{k}.json").write_text(json.dumps(r, indent=1, default=float), encoding="utf-8")
        print(f"== {k}: {r['n_pairs']} bar-aligned pairs 55-95 s; baseline p50/p90/p99 score {[round(v, 3) for v in r['base_score']]}"
              f" after {[round(v, 3) for v in r['base_after']]} before {[round(v, 3) for v in r['base_before']]}")
        print(f"  natural bar-line step: mel dB p50/p90 {[round(v, 2) for v in r['natural_step_mel_db_p50_p90']]}, "
              f"chroma dist p50/p90 {[round(v, 3) for v in r['natural_step_chroma_p50_p90']]}")
        print("  my top 15:")
        for p in r["my_top15"]:
            print(f"    {p['s']:7.2f} -> {p['e']:7.2f} ({p['bars']:2d} bars) score {p['score']:.3f} after {p['after']:.2f} before {p['before']:.2f}"
                  f" lv {p['lv_after']:+.1f}/{p['lv_before']:+.1f}")
        for d in r["details"]:
            print(f"  [{d['who']}] {d['s']:.2f} -> {d['e']:.2f}: {d['bars']} bars, {d['len']:.3f} s, vs const grid {d['len_minus_const_ms']:+.0f} ms; "
                  f"env lag {d['env_lag_ms']:+d} ms r={d['env_corr']:.2f}; onset@s {d['onset_at_s']} onset@e {d['onset_at_e']}")
            print(f"      after4 {d['after']:.2f} (ch {d['ch_after']:.2f} mel {d['mel_after']:.2f} pat {d['pat_after']:.2f}; pct {d['pct_after']:.0f}) "
                  f"after8 {d['after8']:.2f} | before4 {d['before']:.2f} (ch {d['ch_before']:.2f} mel {d['mel_before']:.2f} pat {d['pat_before']:.2f}; pct {d['pct_before']:.0f}) "
                  f"| score {d['score']:.3f} pct {d['pct_score']:.1f}")
            print(f"      per-bar sim -4..+7: {d['per_bar_sim_m4_to_p7']}")
            print(f"      seam (2 s before end -> 2 s after start): mel {d['seam_mel_db']:.2f} dB (pct {d['seam_mel_pct']:.0f} of natural bar lines), "
                  f"chroma {d['seam_chroma']:.3f} (pct {d['seam_chroma_pct']:.0f}); natural at s {d['natural_at_s']}, at e {d['natural_at_e']}")
            print(f"      level 1 s: pre-end {d['lv_pre_e_1s']:.1f} -> post-start {d['lv_post_s_1s']:.1f} (orig: pre-start {d['lv_pre_s_1s']:.1f}, post-end {d['lv_post_e_1s']:.1f}); "
                  f"4 s: {d['lv_pre_e_4s']:.1f} -> {d['lv_post_s_4s']:.1f}; after/after {d['lv_after']:+.1f}, before/before {d['lv_before']:+.1f}")
            print(f"      band step at seam 4 s (low/mid/high): {[round(d['band_step_4s'][k], 1) for k in ('low', 'mid', 'high')]}"
                  f" | natural at end {[round(d['band_natural_e_4s'][k], 1) for k in ('low', 'mid', 'high')]}"
                  f" | natural at start {[round(d['band_natural_s_4s'][k], 1) for k in ('low', 'mid', 'high')]}"
                  f" | 8-bar windows {[round(d['band_step_8bars'][k], 1) for k in ('low', 'mid', 'high')]}")
            print(f"      onsets in last 0.75 s before start {d['onsets_pre_s_750']} | before end {d['onsets_pre_e_750']}; pre-1s chroma {d['pre1s_chroma']:.2f} mel {d['pre1s_mel']:.2f}")


if __name__ == "__main__":
    main()
