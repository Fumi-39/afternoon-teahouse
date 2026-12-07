# -*- coding: utf-8 -*-
"""结尾点候选（在小节线上、乐句或段落刚结束的地方）和循环点候选（隔整数个小节、前后都像的一对点）。"""
from __future__ import annotations

import numpy as np

import feat
import tempo


# ---------------------------------------------------------------- 结尾点

def end_candidates(B: dict, bars: dict, btab: dict, chords: list[dict], t_lo: float, t_hi: float,
                   n_max: int = 5, beats_per_bar: int = 4) -> list[dict]:
    """在 [t_lo, t_hi] 里挑结尾点。

    基础是小节线的“边界分”（织体/和声的新颖度、线前的收束、线上的重音、重复结构、终止式）。
    再加上只和“在这里收尾好不好”有关的几项：
      + 线后的音乐更轻（淡出时本来就在变轻）；
      + 线后低音退出；
      - 线前 3 小节内刚有另一个边界（说明新段落才开始两三小节，不是一句的结尾；那个边界更强就多扣）；
      - 线后是一个明显更响的进入（淡出会压在一个强进入上）。
    只保留边界分是局部最大的小节线。
    """
    rows = [r for r in btab["rows"] if "boundary_score" in r]
    by_bar = {r["bar"]: r for r in rows}
    st, sr = B["stereo"], B["sr"]
    bt = bars["times"]
    out = []
    for r in rows:
        b = r["bar"]
        if not (t_lo <= r["time_s"] <= t_hi):
            continue
        if not r["is_local_max"]:
            continue
        d_level = r["level_after_db"] - r["level_before_db"]
        low_before = float(np.mean(bars["low_db"][b - 2: b]))
        low_after = float(np.mean(bars["low_db"][b: b + 2]))
        d_low = low_after - low_before
        notes = []
        score = r["boundary_score"]
        if d_level < -0.5:
            bonus = min(1.5, 0.5 * (-d_level))
            score += bonus
            notes.append("music gets quieter after (%+.1f dB)" % d_level)
        if d_low <= -6.0:
            score += 1.0
            notes.append("bass drops out after (low band %+.1f dB)" % d_low)
        frag = None
        for k in range(1, 4):
            p = by_bar.get(b - k)
            if p and p["is_local_max"] and p["boundary_score"] >= 1.2:
                frag = p
                break
        if frag is not None:
            if frag["boundary_score"] > r["boundary_score"]:
                score -= 2.0
                notes.append("only %d bars after a stronger boundary at %.2f s" % (b - frag["bar"], frag["time_s"]))
            else:
                score -= 1.0
                notes.append("only %d bars after another boundary at %.2f s" % (b - frag["bar"], frag["time_s"]))
        if d_level >= 1.5:
            score -= 0.5
            notes.append("louder entry after (%+.1f dB)" % d_level)
        # 前后各两小节的逐小节电平
        lv_b = [float(bars["rms_db"][b - 2]), float(bars["rms_db"][b - 1])]
        lv_a = [float(bars["rms_db"][b]), float(bars["rms_db"][b + 1])]
        beat = (bt[b] - bt[b - 1]) / float(beats_per_bar)
        last_beat_db = feat.rms_db_between(st, sr, bt[b] - beat, bt[b])
        ev = ("bar line %d. 2 bars before: %.1f / %.1f dBFS, chords %s %s; last beat before the line %.1f dBFS (%+.1f dB vs the 2 bars). "
              "2 bars after: %.1f / %.1f dBFS, chords %s %s. Harmony change (cosine distance of 2-bar chroma) %.2f; "
              "texture change (spectral-shape RMS diff) %.1f dB; low band %+.1f dB; boundary score %.2f%s%s%s" % (
                  b, lv_b[0], lv_b[1], chords[b - 2]["name"], chords[b - 1]["name"], last_beat_db, r["tail_drop_db"],
                  lv_a[0], lv_a[1], chords[b]["name"], chords[b + 1]["name"], r["harm_change"], r["texture_change_db"], d_low,
                  r["boundary_score"],
                  ("; cadence " + r["cadence"]) if r["cadence"] else "",
                  ("; " + r["hyper_note"]) if r["hyper_note"] else "",
                  ("; " + "; ".join(notes)) if notes else ""))
        out.append({
            "time_s": round(r["time_s"], 2), "bar_index": b, "score": round(float(score), 2),
            "boundary_score": round(float(r["boundary_score"]), 2),
            "level_before_db": round(r["level_before_db"], 1), "level_after_db": round(r["level_after_db"], 1),
            "bars_before_db": [round(x, 1) for x in lv_b], "bars_after_db": [round(x, 1) for x in lv_a],
            "last_beat_db": round(last_beat_db, 1), "tail_drop_db": round(r["tail_drop_db"], 1),
            "harm_change": round(r["harm_change"], 3), "texture_change_db": round(r["texture_change_db"], 1),
            "low_band_change_db": round(d_low, 1),
            "chords_before": [chords[b - 2]["name"], chords[b - 1]["name"]],
            "chords_after": [chords[b]["name"], chords[b + 1]["name"]],
            "cadence": r["cadence"], "notes": notes, "evidence": ev,
        })
    out.sort(key=lambda d: -d["score"])
    return out[:n_max]


# ---------------------------------------------------------------- 循环点

class LoopMatcher:
    """直接比对波形特征：对数梅尔（100 Hz 帧率，40 个频带）和音级向量（50 Hz 帧率）。"""

    def __init__(self, B: dict):
        self.B = B
        lm = B["lm"].astype(np.float64)
        # 时间上轻微平滑（3 帧 = 30 ms），避免几毫秒的对不齐把相关性拉低
        k = np.array([0.25, 0.5, 0.25])
        lm = np.apply_along_axis(lambda v: np.convolve(v, k, mode="same"), 0, lm)
        self.lm = lm
        self.lm_mean = lm.mean(axis=0)
        self.lm_std = lm.std(axis=0) + 1e-9
        self.lmz = (lm - self.lm_mean) / self.lm_std
        semi = np.sqrt(B["semi"].astype(np.float64))
        ch = np.zeros((semi.shape[0], 12))
        for j, m in enumerate(B["midis"]):
            ch[:, m % 12] += semi[:, j]
        # 0.2 秒平滑
        kk = np.ones(10) / 10.0
        ch = np.apply_along_axis(lambda v: np.convolve(v, kk, mode="same"), 0, ch)
        self.ch = ch / (np.linalg.norm(ch, axis=1, keepdims=True) + 1e-9)
        self.dur = B["dur"]

    def _patch(self, arr: np.ndarray, fs: float, t0: float, dur: float) -> np.ndarray:
        a = int(round(t0 * fs))
        n = int(round(dur * fs))
        out = np.zeros((n, arr.shape[1]))
        lo = max(0, a)
        hi = min(arr.shape[0], a + n)
        if hi > lo:
            out[lo - a: hi - a] = arr[lo:hi]
        return out

    def sim(self, ta: float, tb: float, dur: float) -> dict:
        """比较从 ta 开始和从 tb 开始的两段（各 dur 秒）。
        pattern：对数梅尔时频块去掉各频带在本段内的均值后的相关系数（节奏、音符位置像不像）；
        timbre ：两段的平均频谱形状（去掉整体电平）的余弦相似度（配器、音色像不像）；
        chroma ：逐帧音级向量的余弦相似度的平均（和声、旋律像不像）；
        combined = 0.4*chroma + 0.4*pattern + 0.2*timbre。
        """
        A = self._patch(self.lmz, feat.MEL_FS, ta, dur)
        Bp = self._patch(self.lmz, feat.MEL_FS, tb, dur)
        a0 = A - A.mean(axis=0, keepdims=True)
        b0 = Bp - Bp.mean(axis=0, keepdims=True)
        pattern = float((a0 * b0).sum() / (np.sqrt((a0 ** 2).sum() * (b0 ** 2).sum()) + 1e-12))
        ma = self._patch(self.lm, feat.MEL_FS, ta, dur).mean(axis=0)
        mb = self._patch(self.lm, feat.MEL_FS, tb, dur).mean(axis=0)
        ma = ma - ma.mean() - (self.lm_mean - self.lm_mean.mean())
        mb = mb - mb.mean() - (self.lm_mean - self.lm_mean.mean())
        timbre = float((ma @ mb) / (np.linalg.norm(ma) * np.linalg.norm(mb) + 1e-12))
        CA = self._patch(self.ch, feat.CQ_FS, ta, dur)
        CB = self._patch(self.ch, feat.CQ_FS, tb, dur)
        chroma = float(np.mean((CA * CB).sum(axis=1)))
        return {"pattern": pattern, "timbre": timbre, "chroma": chroma,
                "combined": 0.4 * chroma + 0.4 * pattern + 0.2 * timbre}

    def level(self, t0: float, t1: float) -> float:
        return feat.rms_db_between(self.B["stereo"], self.B["sr"], max(0.0, t0), min(self.dur, t1))

    def refine_end(self, ts: float, te: float, half_s: float = 3.0, max_shift_s: float = 0.06) -> tuple[float, float]:
        """把循环终点在 ±60 ms 内微调：让 te 前后 3 秒的起音包络和 ts 前后 3 秒的起音包络对得最齐。
        返回 (微调量 秒, 对齐后的包络相关系数)。"""
        env = self.B["env"]
        fs = feat.ENV_FS
        n = int(round(2 * half_s * fs))
        a = int(round((ts - half_s) * fs))
        if a < 0:
            n += a
            off = -a
            a = 0
        else:
            off = 0
        A = env[a: a + n].astype(np.float64)
        A = A - A.mean()
        best = (-2.0, 0)
        ms = int(round(max_shift_s * fs))
        cc = []
        for sh in range(-ms, ms + 1):
            b = int(round((te - half_s) * fs)) + off + sh
            if b < 0 or b + n > len(env):
                cc.append(-2.0)
                continue
            Bv = env[b: b + n].astype(np.float64)
            Bv = Bv - Bv.mean()
            c = float(A @ Bv / (np.sqrt((A ** 2).sum() * (Bv ** 2).sum()) + 1e-12))
            cc.append(c)
            if c > best[0]:
                best = (c, sh)
        cc = np.array(cc)
        k = int(np.argmax(cc))
        pos, val = tempo.parabolic(cc, k)
        return float((pos - ms) / fs), float(val)


def loop_candidates(B: dict, bars: dict, btab: dict, len_lo: float, len_hi: float, t_min: float, t_max: float,
                    win_s: float = 4.0, n_max: int = 6, regular8: bool = False) -> dict:
    """在小节线上枚举所有 (起点, 终点) 对：间隔整数个小节、长度在 [len_lo, len_hi] 秒内、
    两个点都在 [t_min, t_max] 里（t_max 之后要留 win_s 秒给“终点之后”的比较）。
    """
    lm = LoopMatcher(B)
    bt = bars["times"]
    nb = bars["n"]
    sc = {r["bar"]: r.get("boundary_score", None) for r in btab["rows"]}
    pairs = []
    for i in range(nb + 1):
        if bt[i] < t_min:
            continue
        for j in range(i + 1, nb + 1):
            L = bt[j] - bt[i]
            if L < len_lo:
                continue
            if L > len_hi:
                break
            if bt[j] + win_s > t_max:
                break
            after = lm.sim(bt[i], bt[j], win_s)
            before = lm.sim(bt[i] - win_s, bt[j] - win_s, win_s)
            d_after = lm.level(bt[j], bt[j] + win_s) - lm.level(bt[i], bt[i] + win_s)
            d_before = lm.level(bt[j] - win_s, bt[j]) - lm.level(bt[i] - win_s, bt[i])
            score = 0.5 * (after["combined"] + before["combined"]) - 0.02 * (abs(d_after) + abs(d_before))
            on_grid = bool(regular8 and i % 8 == 0 and j % 8 == 0)
            if on_grid:
                score += 0.05          # 规整的曲子里，起点和终点都是乐句开头的循环更自然
            pairs.append({"i": i, "j": j, "start_s": float(bt[i]), "end_s": float(bt[j]), "bars": j - i, "on_grid": on_grid,
                          "after": after, "before": before, "d_after_db": float(d_after), "d_before_db": float(d_before),
                          "score": float(score)})
    if not pairs:
        return {"candidates": [], "baseline": None, "n_pairs": 0}
    # 基线：所有枚举到的小节对的相似度分布（用来说明“0.6 算高还是算低”）
    aft = np.array([p["after"]["combined"] for p in pairs])
    bef = np.array([p["before"]["combined"] for p in pairs])
    scs = np.array([p["score"] for p in pairs])
    baseline = {"n_pairs": len(pairs),
                "after_combined_median": float(np.median(aft)), "after_combined_p90": float(np.percentile(aft, 90)),
                "after_combined_max": float(aft.max()),
                "before_combined_median": float(np.median(bef)), "before_combined_p90": float(np.percentile(bef, 90)),
                "before_combined_max": float(bef.max()),
                "score_median": float(np.median(scs)), "score_p90": float(np.percentile(scs, 90))}
    pairs.sort(key=lambda p: -p["score"])
    # 去掉“几乎是同一个循环”的重复：起点和终点都只差 1 小节以内的，只留分最高的
    chosen = []
    for p in pairs:
        if any(abs(p["i"] - q["i"]) <= 1 and abs(p["j"] - q["j"]) <= 1 for q in chosen):
            continue
        chosen.append(p)
        if len(chosen) >= n_max:
            break
    by_ij = {(p["i"], p["j"]): p for p in pairs}
    out = []
    for p in chosen:
        # 同样的小节数、起点前后挪几小节，分数还在 85% 以上的那一串（说明整段都对得上，起点可以在这一串里挑）
        d = p["j"] - p["i"]
        run = [p]
        for step in (-1, 1):
            k = p["i"] + step
            while (k, k + d) in by_ij and by_ij[(k, k + d)]["score"] >= 0.85 * p["score"]:
                run.append(by_ij[(k, k + d)])
                k += step
        run.sort(key=lambda q: q["i"])
        run_info = [{"start_bar": q["i"], "start_s": round(q["start_s"], 2), "end_s": round(q["end_s"], 2),
                     "score": round(q["score"], 3)} for q in run]
        shift, env_corr = lm.refine_end(p["start_s"], p["end_s"])
        ext_after = lm.sim(p["start_s"], p["end_s"] + shift, 2 * win_s)
        pct = float((scs < p["score"]).mean() * 100.0)
        si = sc.get(p["i"])
        sj = sc.get(p["j"])
        ev = ("%d bars, %.2f s (grid end %.2f s, fine-aligned by %+.0f ms; onset-envelope correlation around the two points %.2f). "
              "After start vs after end (4 s): combined %.2f (chroma %.2f, mel pattern %.2f, timbre %.2f), level end-start %+.1f dB. "
              "Before start vs before end (4 s): combined %.2f (chroma %.2f, mel pattern %.2f, timbre %.2f), level end-start %+.1f dB. "
              "8 s after: combined %.2f. Pair score %.3f = better than %.0f%% of the %d bar-aligned pairs of this length range "
              "(median after-sim of all pairs %.2f, 90th pct %.2f). Phrase-boundary score at start %s, at end %s." % (
                  p["bars"], p["end_s"] + shift - p["start_s"], p["end_s"], shift * 1000, env_corr,
                  p["after"]["combined"], p["after"]["chroma"], p["after"]["pattern"], p["after"]["timbre"], p["d_after_db"],
                  p["before"]["combined"], p["before"]["chroma"], p["before"]["pattern"], p["before"]["timbre"], p["d_before_db"],
                  ext_after["combined"], p["score"], pct, len(pairs), baseline["after_combined_median"],
                  baseline["after_combined_p90"],
                  "n/a" if si is None else "%.2f" % si, "n/a" if sj is None else "%.2f" % sj))
        if p["on_grid"]:
            ev += " Start and end are both phrase starts on the regular 8-bar grid (+0.05 included in the score)."
        if len(run_info) > 1:
            ev += " Same length also matches from neighbouring start bars: " + ", ".join(
                "%.2f->%.2f (%.2f)" % (q["start_s"], q["end_s"], q["score"]) for q in run_info if q["start_bar"] != p["i"]) + "."
        out.append({
            "start_s": round(p["start_s"], 2), "end_s": round(p["end_s"] + shift, 2), "end_grid_s": round(p["end_s"], 2),
            "fine_shift_ms": round(shift * 1000, 1), "env_corr": round(env_corr, 3),
            "bars": p["bars"], "length_s": round(p["end_s"] + shift - p["start_s"], 2),
            "start_bar": p["i"], "end_bar": p["j"],
            "sim_after": round(p["after"]["combined"], 3), "sim_before": round(p["before"]["combined"], 3),
            "sim_after_parts": {k: round(v, 3) for k, v in p["after"].items()},
            "sim_before_parts": {k: round(v, 3) for k, v in p["before"].items()},
            "sim_after_8s": round(ext_after["combined"], 3),
            "level_diff_after_db": round(p["d_after_db"], 1), "level_diff_before_db": round(p["d_before_db"], 1),
            "score": round(p["score"], 3), "score_percentile": round(pct, 1),
            "boundary_score_start": None if si is None else round(si, 2),
            "boundary_score_end": None if sj is None else round(sj, 2),
            "same_length_run": run_info, "on_8bar_phrase_grid": p["on_grid"],
            "evidence": ev,
        })
    return {"candidates": out, "baseline": baseline, "n_pairs": len(pairs)}


def loops_on_bar_step(B: dict, bars: dict, step: int, len_lo: float, len_hi: float, t_max: float,
                      win_s: float = 4.0) -> list[dict]:
    """辅助表：起点、终点都取“从第一条小节线数起，每 step 小节”的位置（乐句规整的曲子里，这些就是乐句的开头）。"""
    lm = LoopMatcher(B)
    bt = bars["times"]
    out = []
    for i in range(0, bars["n"] + 1, step):
        for j in range(i + step, bars["n"] + 1, step):
            L = bt[j] - bt[i]
            if L < len_lo or L > len_hi or bt[j] + win_s > t_max:
                continue
            a = lm.sim(bt[i], bt[j], win_s)
            b = lm.sim(bt[i] - win_s, bt[j] - win_s, win_s)
            da = lm.level(bt[j], bt[j] + win_s) - lm.level(bt[i], bt[i] + win_s)
            db = lm.level(bt[j] - win_s, bt[j]) - lm.level(bt[i] - win_s, bt[i])
            out.append({"start_bar": i, "end_bar": j, "bars": j - i, "start_s": round(float(bt[i]), 2),
                        "end_s": round(float(bt[j]), 2), "length_s": round(float(L), 2),
                        "sim_after": round(a["combined"], 3), "sim_before": round(b["combined"], 3),
                        "sim_after_parts": {k: round(v, 3) for k, v in a.items()},
                        "sim_before_parts": {k: round(v, 3) for k, v in b.items()},
                        "level_diff_after_db": round(float(da), 1), "level_diff_before_db": round(float(db), 1),
                        "score": round(0.5 * (a["combined"] + b["combined"]) - 0.02 * (abs(da) + abs(db)), 3)})
    out.sort(key=lambda d: -d["score"])
    return out
