# -*- coding: utf-8 -*-
"""结束点候选（乐句刚收住的小节线）和循环点候选（隔整数小节、前后都像的一对小节线）。"""
import numpy as np

from features import CHROMA_FPS, window_rms_db
from meter import unit_rows
from structure import PITCH_NAMES

WIN_S = 4.0   # 比较“之后 4 秒 / 之前 4 秒”用的窗长


# ---------- 帧级相似度 ----------

def frame_features(f):
    """50 帧/秒的两组单位向量：色度（和声/旋律）和音色（按频带标准化后的对数梅尔）。"""
    chroma = unit_rows(np.sqrt(np.maximum(f["chroma"], 0.0)))
    lm = f["logmel"].astype(np.float64)
    z = (lm - lm.mean(axis=0, keepdims=True)) / (lm.std(axis=0, keepdims=True) + 1e-9)
    timbre = unit_rows(z)
    return chroma, timbre


def window_similarity(feat, t_a, t_b, length_s, duration):
    """feat 在 [t_a, t_a+length) 和 [t_b, t_b+length) 两段上逐帧对齐的平均余弦相似度。

    超出文件范围的帧不算；返回 (相似度, 实际用上的秒数)。length_s 为负表示往前取。
    """
    n = int(round(abs(length_s) * CHROMA_FPS))
    if length_s < 0:
        ia = int(round(t_a * CHROMA_FPS)) - n
        ib = int(round(t_b * CHROMA_FPS)) - n
    else:
        ia = int(round(t_a * CHROMA_FPS))
        ib = int(round(t_b * CHROMA_FPS))
    k = np.arange(n)
    last = min(len(feat), int(duration * CHROMA_FPS))
    ok = (ia + k >= 0) & (ib + k >= 0) & (ia + k < last) & (ib + k < last)
    if ok.sum() < 10:
        return float("nan"), 0.0
    a = feat[ia + k[ok]]
    b = feat[ib + k[ok]]
    return float((a * b).sum(axis=1).mean()), float(ok.sum() / CHROMA_FPS)


def combined_similarity(chroma, timbre, t_a, t_b, length_s, duration):
    """色度相似度、音色相似度、加权合成（0.6 / 0.4）、实际比较的秒数。"""
    c, used = window_similarity(chroma, t_a, t_b, length_s, duration)
    t, _ = window_similarity(timbre, t_a, t_b, length_s, duration)
    if np.isnan(c):
        return float("nan"), float("nan"), float("nan"), 0.0
    return c, t, 0.6 * c + 0.4 * t, used


def similarity_baseline(chroma, timbre, bars, duration, rng_seed=3, n_pairs=600):
    """随机取很多对小节线，算“之后 4 秒”的合成相似度，给出分位数，作为“像不像”的参照。"""
    rng = np.random.default_rng(rng_seed)
    usable = [i for i, t in enumerate(bars) if t >= 0 and t + WIN_S < duration]
    vals = []
    for _ in range(n_pairs):
        i, j = rng.choice(usable, 2, replace=False)
        if abs(i - j) < 4:
            continue
        v = combined_similarity(chroma, timbre, bars[i], bars[j], WIN_S, duration)[2]
        if not np.isnan(v):
            vals.append(v)
    vals = np.array(vals)
    return {"median": round(float(np.median(vals)), 3), "p90": round(float(np.percentile(vals, 90)), 3),
            "p99": round(float(np.percentile(vals, 99)), 3)}


# ---------- 结束点 ----------

def boundary_table(bf, nov2, nov4, rep_start, rep_end, tonic_pc, audible, reliable=None):
    """每条小节线的“乐句刚结束”线索，都压到 0~1。返回 dict of arrays（长度 = 小节数）。

    N 新颖度：棋盘核新颖度（4 小节核占 0.6，2 小节核占 0.4），除以各自的 95 分位
    C 终止感：看小节线前后几小节的低音
        前一小节是主音、后一小节换了音            1.0   （主音小节到此结束）
          但如果是“属 → 主 → 别处”只有一小节主音  0.5 ~ 1.0（那小节越像歇脚的小节越高）
        前一小节是属音、后一小节落到主音          0.5 ~ 1.0（主音小节越不像歇脚、越像新开头越高）
          如果主音接着保持两小节以上              0.6   （乐句在保持的主音之后才结束）
        前后都是主音                              0.5
        前一小节是属音、后一小节去了别处          0.4
        后一小节到达主音（前面不是主/属）         0.3
    Q 安静：前一小节比周围安静、小节内在衰减、后半小节起音少，三项平均
    R 重复边界：重复段的开头或结尾
    H 规律性：是否落在“每 4 小节一条强边界”的格子上（可正可负）
    总分 = 0.30 N + 0.35 C + 0.20 Q + 0.15 R + H
    """
    n = len(bf["start"])
    bass_pc = np.argmax(bf["bass_mean"], axis=1)
    dominant = (tonic_pc + 7) % 12
    q4 = np.percentile(nov4[2:-2], 95) + 1e-9
    q2 = np.percentile(nov2[2:-2], 95) + 1e-9
    med_act = np.median(bf["onset_beat"][audible]) + 1e-9
    half = bf["onset_beat"].shape[1] // 2
    N = np.zeros(n)
    C = np.zeros(n)
    Q = np.zeros(n)
    R = np.zeros(n)
    detail = []
    act = bf["onset_beat"].sum(axis=1)

    def resting(t):
        """第 t 小节像不像“歇脚的小节”：比前后两小节都安静 1 dB 以上算 0.5，起音比两边都稀得多再算 0.5。"""
        if t < 1 or t + 1 >= n:
            return 0.0
        quiet = bf["rms_db"][t] <= min(bf["rms_db"][t - 1], bf["rms_db"][t + 1]) - 1.0
        sparse = act[t] < 0.6 * min(act[t - 1], act[t + 1])
        return 0.5 * float(quiet) + 0.5 * float(sparse)

    for b in range(n):
        if b < 1:
            detail.append({})
            continue
        N[b] = np.clip(0.6 * nov4[b] / q4 + 0.4 * nov2[b] / q2, 0.0, 1.0)
        prev, cur = int(bass_pc[b - 1]), int(bass_pc[b])
        prev2 = int(bass_pc[b - 2]) if b >= 2 else -1
        nxt = int(bass_pc[b + 1]) if b + 1 < n else -1
        if prev == tonic_pc and cur != tonic_pc and prev2 == dominant:
            # 属 → 主 → 别处：这一小节主音可能是上一句的落点，也可能是下一句的开头。
            # 如果它比两边都安静 / 都稀疏，更像“落点”，乐句在它后面结束。
            r = resting(b - 1)
            C[b] = 0.5 + 0.5 * r
            why = ("single tonic bar after a dominant ends here; that bar %s (rest index %.1f): %s"
                   % ("is quieter and/or has far fewer onsets than both neighbours" if r >= 0.5
                      else "is no calmer than its neighbours", r,
                      "it may be a held arrival chord that closes the phrase at this line, "
                      "or the long first note of a phrase that began one bar earlier" if r >= 0.5
                      else "it is more likely the first bar of a phrase that began one bar earlier"))
        elif prev == tonic_pc and cur != tonic_pc:
            C[b], why = 1.0, "tonic bar ends, bass moves on"
        elif prev == dominant and cur == tonic_pc and nxt == tonic_pc:
            C[b], why = 0.6, "dominant resolves to a tonic that is then held for 2+ bars; the phrase ends after the held tonic"
        elif prev == dominant and cur == tonic_pc:
            r = resting(b)
            C[b] = 1.0 - 0.5 * r
            why = ("dominant bar, then the bass lands on the tonic at this line; the tonic bar %s (rest index %.1f)"
                   % ("is quieter and/or has far fewer onsets than both neighbours: either a held arrival chord "
                      "(the phrase then closes one bar later) or the long first note of the next phrase" if r >= 0.5
                      else "is as busy as its neighbours, so it reads as the first bar of a new phrase", r))
        elif prev == tonic_pc and cur == tonic_pc:
            C[b], why = 0.5, "tonic continues across the bar line"
        elif prev == dominant and cur != dominant:
            C[b], why = 0.4, "dominant, then elsewhere"
        elif cur == tonic_pc and prev != tonic_pc:
            C[b], why = 0.3, "tonic arrives at this bar line"
        else:
            why = "no cadence in the bass"
        lo, hi = max(0, b - 8), min(n, b + 8)
        level = bf["rms_db"][b - 1] - np.median(bf["rms_db"][lo:hi])
        decay = bf["beat_rms_db"][b - 1, -1] - bf["beat_rms_db"][b - 1, 0]
        busy = bf["onset_beat"][b - 1, half:].sum() / (half * med_act)
        Q[b] = np.mean([np.clip(-level / 4.0, 0, 1), np.clip(-decay / 8.0, 0, 1),
                        np.clip(1.0 - busy, 0, 1)])
        R[b] = np.clip(max(rep_start[b], rep_end[b]) / 0.5, 0.0, 1.0)
        detail.append({"bass_before": PITCH_NAMES[prev], "bass_after": PITCH_NAMES[cur],
                       "cadence_note": why, "level_vs_local_db": round(float(level), 1),
                       "decay_in_last_bar_db": round(float(decay), 1),
                       "activity_last_half_bar": round(float(busy), 2)})
    base = 0.30 * N + 0.35 * C + 0.20 * Q + 0.15 * R
    # 规律性 H：这条线前后每隔 4 小节的那些线（最远 16 小节）平均有多强，减去附近所有线的平均。
    # 乐句大多是 4 或 8 小节一句，落在“每 4 小节一条强边界”的格子上就加分，落在格子外就减分。
    # 只用位置可信的小节线来算；乐句长度不规则的地方 H 接近 0，不起作用。
    H = np.zeros(n)
    usable = np.ones(n, dtype=bool) if reliable is None else np.asarray(reliable, dtype=bool)
    for b in range(1, n):
        comb = [base[k] for k in (b + 4 * m for m in (-4, -3, -2, -1, 1, 2, 3, 4))
                if 1 <= k < n and usable[k]]
        near = [base[k] for k in range(max(1, b - 16), min(n, b + 17)) if usable[k] and k != b]
        if len(comb) >= 2 and len(near) >= 4:
            H[b] = float(np.mean(comb) - np.mean(near))
    score = np.clip(base + H, 0.0, None)
    hc = np.array([harmony_change(bf, b) for b in range(2, n - 1)])
    tc = np.array([texture_change(bf, b) for b in range(2, n - 1)])
    return {"N": N, "C": C, "Q": Q, "R": R, "H": H, "base": base, "score": score,
            "detail": detail, "bass_pc": bass_pc, "tonic_pc": int(tonic_pc),
            "hc_median": float(np.median(hc)), "tc_median": float(np.median(tc))}


def harmony_change(bf, b, span=2):
    """小节线前后各 span 小节的和声（平均色度）差多少：1 - 余弦相似度。"""
    n = len(bf["start"])
    a = np.sqrt(np.maximum(bf["chroma_mean"][max(0, b - span):b], 0)).mean(axis=0)
    c = np.sqrt(np.maximum(bf["chroma_mean"][b:min(n, b + span)], 0)).mean(axis=0)
    return float(1.0 - a @ c / (np.linalg.norm(a) * np.linalg.norm(c) + 1e-12))


def texture_change(bf, b, span=2):
    """小节线前后各 span 小节的音色（对数梅尔平均）差多少 dB（各频带差的均方根）。"""
    n = len(bf["start"])
    a = bf["timbre"][max(0, b - span):b].mean(axis=0)
    c = bf["timbre"][b:min(n, b + span)].mean(axis=0)
    return float(np.sqrt(np.mean((a - c) ** 2)))


def end_candidates(f, bf, table, bars, t_lo, t_hi, reliable, max_n=5, radius=1):
    """在 [t_lo, t_hi] 里按分数挑结束点；紧挨着更好候选的小节线不再单列（写进那个候选的说明里）。"""
    n = len(bars)
    order = [b for b in np.argsort(-table["score"])
             if 2 <= b < n - 1 and t_lo <= bars[b] <= t_hi and reliable[b]]
    chosen = []
    for b in order:
        if any(abs(b - c) <= radius for c in chosen):
            continue
        chosen.append(int(b))
        if len(chosen) >= max_n:
            break
    out = []
    for b in chosen:
        d = table["detail"][b]
        rms = [round(float(bf["rms_db"][k]), 1) for k in (b - 2, b - 1, b, b + 1)]
        hc = harmony_change(bf, b)
        tc = texture_change(bf, b)
        # 附近更早的“主音到达”小节线：如果想让淡出盖在解决后的主和弦上，可以从那里开始淡
        note = ""
        tonic = table["tonic_pc"]
        k = b - 1
        while k >= 1 and table["bass_pc"][k - 1] == table["bass_pc"][b - 1]:
            k -= 1
        if int(table["bass_pc"][b - 1]) == tonic:
            note = (" Tonic %s arrives at %.2f s and holds %d bar(s) up to this line."
                    % (PITCH_NAMES[tonic], bars[k], b - k))
        elif int(table["bass_pc"][b]) == tonic:
            k3 = b
            while k3 + 1 < n and table["bass_pc"][k3 + 1] == tonic:
                k3 += 1
            note = (" Tonic %s starts at this line and holds %d bar(s), until %.2f s."
                    % (PITCH_NAMES[tonic], k3 - b + 1, bf["end"][k3]))
        # 前后相邻的小节线各自的分数和角色，方便负责人自己挑淡出放在哪一条线上
        nb = []
        for k2 in (b - 1, b + 1):
            if 1 <= k2 < n:
                nb.append("%.2f s (score %.2f: bass %s -> %s, %s)"
                          % (bars[k2], table["score"][k2], table["detail"][k2]["bass_before"],
                             table["detail"][k2]["bass_after"], table["detail"][k2]["cadence_note"]))
        note += " Neighbouring bar lines: " + "; ".join(nb) + "."
        # 每拍的起音个数：能看出这一小节是在“动”还是只有一个长音挂着
        counts_before = "".join(str(int(min(c, 9))) for c in bf["onset_count"][b - 1])
        counts_after = "".join(str(int(min(c, 9))) for c in bf["onset_count"][b])
        note += (" Detected onsets per beat: bar before the line %s, bar after the line %s."
                 % (counts_before, counts_after))
        # 淡出放在哪：看主音小节在线的前面还是后面
        prev_pc, cur_pc = int(table["bass_pc"][b - 1]), int(table["bass_pc"][b])
        if prev_pc == tonic and cur_pc != tonic:
            fade = ("Fade hint: the resolved tonic bar(s) lie BEFORE this line (%.2f-%.2f s) and different "
                    "material starts right after it, so let the fade END at this line (fade inside %.2f-%.2f s), "
                    "or cut at the line with a very short fade." % (bars[k], bars[b], bars[k], bars[b]))
        elif cur_pc == tonic and prev_pc != tonic:
            fade = ("Fade hint: the tonic arrives AT this line and lasts until %.2f s, so START the fade at this "
                    "line and finish it by %.2f s; a fade that ends before this line stops on the unresolved %s bar."
                    % (bf["end"][k3], bf["end"][k3], PITCH_NAMES[prev_pc]))
        elif cur_pc == tonic and prev_pc == tonic:
            fade = "Fade hint: this line sits inside a held tonic, a fade anywhere around it stays on the tonic."
        else:
            fade = ("Fade hint: no tonic bar on either side of this line (bass %s -> %s), so an ending here "
                    "sounds open; if used, fade across the line rather than cutting."
                    % (PITCH_NAMES[prev_pc], PITCH_NAMES[cur_pc]))
        note += " " + fade
        ev = ("bar line %d. Bass %s -> %s (%s). 2 bars before: %.1f, %.1f dBFS; 2 bars after: %.1f, %.1f dBFS "
              "(step across the line %+.1f dB). Last bar before: %+.1f dB vs local median, "
              "decays %+.1f dB from beat 1 to beat 4, onset activity in its 2nd half %.2fx typical. "
              "Harmony change across the line (2 bars each side) %.2f (0 = same, track median %.2f); "
              "texture change %.1f dB (track median %.1f). Novelty %.2f, cadence %.2f, quiet %.2f, "
              "repeat-boundary %.2f, 4-bar-grid bonus %+.2f.%s"
              % (b, d["bass_before"], d["bass_after"], d["cadence_note"], rms[0], rms[1], rms[2], rms[3],
                 rms[2] - rms[1], d["level_vs_local_db"], d["decay_in_last_bar_db"],
                 d["activity_last_half_bar"], hc, table["hc_median"], tc, table["tc_median"],
                 table["N"][b], table["C"][b], table["Q"][b], table["R"][b], table["H"][b], note))
        out.append({"time_s": round(float(bars[b]), 2), "bar_index": int(b),
                    "score": round(float(table["score"][b]), 3), "evidence": ev,
                    "rms_db_2_bars_before": rms[:2], "rms_db_2_bars_after": rms[2:],
                    "harmony_change": round(hc, 3), "texture_change_db": round(tc, 2),
                    "components": {k2: round(float(table[k2][b]), 3) for k2 in ["N", "C", "Q", "R", "H"]},
                    "bass_before": d["bass_before"], "bass_after": d["bass_after"],
                    "onsets_per_beat_bar_before": counts_before, "onsets_per_beat_bar_after": counts_after,
                    "fade_hint": fade})
    return out


# ---------- 循环点 ----------

def fine_alignment(env, fps, t_a, t_b, half_s=4.0, max_lag_s=0.06):
    """两处小节线附近（前后各 half_s 秒）的起音包络做互相关，看要不要再挪几毫秒才对得最齐。

    返回 (滞后秒, 峰值相关)。滞后为正 = t_b 附近的起音整体比 t_a 附近的晚这么多，
    也就是把 t_b 往后挪这么多秒，两段的起音就对齐了。
    """
    step = 1.0 / fps
    rel = np.arange(-half_s, half_s, step)
    idx = np.arange(len(env))
    a = np.interp((t_a + rel) * fps, idx, env, left=0.0, right=0.0)
    a = a - a.mean()
    best = (-2.0, 0.0)
    vals = []
    lags = np.arange(-max_lag_s, max_lag_s + 1e-9, 0.0025)
    for lag in lags:
        b = np.interp((t_b + lag + rel) * fps, idx, env, left=0.0, right=0.0)
        b = b - b.mean()
        v = float((a * b).sum() / (np.sqrt((a * a).sum() * (b * b).sum()) + 1e-12))
        vals.append(v)
        if v > best[0]:
            best = (v, float(lag))
    return best[1], best[0]


def loop_candidates(f, bf, ssm, table, bars, chroma, timbre, baseline, reliable,
                    len_lo=55.0, len_hi=95.0, max_n=5, radius=2, env=None, env_fps=200.0,
                    env_bias=0.0):
    """找循环点：一对小节线 (start, end)，隔整数小节，长度在 [len_lo, len_hi] 秒。

    评分（越高越好）：
      0.45 * 之后 4 秒的相似度   （end 后面本来接的音乐，像不像 start 后面的音乐）
      0.30 * 之前 4 秒的相似度   （end 前面的音乐，像不像 start 前面的音乐 → 接到 start 顺不顺）
      0.15 * 之后 4 小节的小节级相似度（看得更远一点，避免只是 4 秒碰巧像）
      0.10 * start 处的乐句边界分数（从乐句开头循环更自然）
      扣分：两处响度差超过 1.5 dB 的部分，每 dB 扣 0.03
    """
    n = len(bars)
    dur = f["duration"]
    sr = f["sr"]
    rows = []
    for i in range(n):
        if not reliable[i] or bars[i] < f["audio_start"] - 0.05:
            continue
        for j in range(i + 1, n):
            length = bars[j] - bars[i]
            if length < len_lo:
                continue
            if length > len_hi:
                break
            if not reliable[j] or bars[j] + WIN_S > f["audio_end"]:
                continue
            ca, ta, sa, used_a = combined_similarity(chroma, timbre, bars[i], bars[j], WIN_S, dur)
            cb, tb, sb, used_b = combined_similarity(chroma, timbre, bars[i], bars[j], -WIN_S, dur)
            if np.isnan(sa):
                continue
            partial_before = used_b < WIN_S - 0.1 or bars[i] - WIN_S < f["audio_start"]
            if np.isnan(sb):
                sb, cb, tb = 0.0, float("nan"), float("nan")
            ctx = float(np.mean([ssm[i + k, j + k] for k in range(4) if j + k < n]))
            la = (window_rms_db(f["stereo"], sr, bars[j], bars[j] + WIN_S)
                  - window_rms_db(f["stereo"], sr, bars[i], bars[i] + WIN_S))
            lb = (window_rms_db(f["stereo"], sr, bars[j] - WIN_S, bars[j])
                  - window_rms_db(f["stereo"], sr, max(bars[i] - WIN_S, 0.0), bars[i]))
            seam = (window_rms_db(f["stereo"], sr, bars[i], bars[i] + 1.0)
                    - window_rms_db(f["stereo"], sr, bars[j] - 1.0, bars[j]))
            pen = 0.03 * (max(abs(la) - 1.5, 0.0) + (0.0 if partial_before else max(abs(lb) - 1.5, 0.0)))
            score = (0.45 * sa + 0.30 * sb + 0.15 * ctx + 0.10 * table["score"][i] - pen)
            rows.append({"i": i, "j": j, "score": score, "sa": sa, "sb": sb, "ca": ca, "ta": ta,
                         "cb": cb, "tb": tb, "ctx": ctx, "la": la, "lb": lb, "seam": seam,
                         "partial_before": partial_before, "length": length})
    rows.sort(key=lambda r: -r["score"])
    by_pair = {(r["i"], r["j"]): r for r in rows}
    chosen = []
    for r in rows:
        if any(abs(r["i"] - c["i"]) <= radius and abs(r["j"] - c["j"]) <= radius for c in chosen):
            continue
        chosen.append(r)
        if len(chosen) >= max_n:
            break
    # 不做合并的前 40 对（紧凑表），负责人想自己挑别的组合时可以查
    top_pairs = [{"start_s": round(float(bars[r["i"]]), 2), "end_s": round(float(bars[r["j"]]), 2),
                  "bars": int(r["j"] - r["i"]), "score": round(float(r["score"]), 3),
                  "similarity_after_4s": round(float(r["sa"]), 3),
                  "similarity_before_4s": round(float(r["sb"]), 3),
                  "level_diff_after_db": round(float(r["la"]), 2),
                  "level_diff_before_db": round(float(r["lb"]), 2),
                  "seam_level_step_db": round(float(r["seam"]), 2),
                  "phrase_boundary_score_at_start": round(float(table["score"][r["i"]]), 3)}
                 for r in rows[:40]]
    out = []
    for r in chosen:
        i, j = r["i"], r["j"]
        d_s, d_e = table["detail"][i], table["detail"][j]
        before_txt = ("%.2f (chroma %.2f, timbre %.2f)" % (r["sb"], r["cb"], r["tb"])
                      if not np.isnan(r["cb"]) else "n/a")
        if r["partial_before"]:
            before_txt += " [start is within 4 s of the beginning of the audio, so this compares against the intro/silence]"
        ev = ("%d bars (%.2f s), bar lines %d -> %d. After-similarity (4 s after start vs 4 s after end) %.2f "
              "(chroma %.2f, timbre %.2f); before-similarity (4 s before start vs 4 s before end) %s. "
              "Reference for random bar-line pairs in this track: median %.2f, p90 %.2f, p99 %.2f. "
              "Next 4 bars compared bar by bar: %.2f. Level: after end is %+.1f dB vs after start; "
              "before end is %+.1f dB vs before start; at the seam the first 1 s after start is %+.1f dB "
              "vs the last 1 s before end. Bass at start: %s -> %s; at end: %s -> %s. "
              "Phrase-boundary score at start %.2f, at end %.2f."
              % (j - i, r["length"], i, j, r["sa"], r["ca"], r["ta"], before_txt,
                 baseline["median"], baseline["p90"], baseline["p99"], r["ctx"], r["la"], r["lb"], r["seam"],
                 d_s.get("bass_before", "-"), d_s.get("bass_after", "-"),
                 d_e.get("bass_before", "-"), d_e.get("bass_after", "-"),
                 table["score"][i], table["score"][j]))
        # 同一个循环整体前后挪 1、2 小节会怎样（方便挑一个落在乐句开头的版本）
        variants = []
        for d in (-2, -1, 1, 2):
            a, b = i + d, j + d
            if a < 0 or b >= n or bars[b] + WIN_S > f["audio_end"]:
                continue
            va = combined_similarity(chroma, timbre, bars[a], bars[b], WIN_S, dur)[2]
            vb = combined_similarity(chroma, timbre, bars[a], bars[b], -WIN_S, dur)[2]
            rv = by_pair.get((a, b))
            variants.append({"shift_bars": d, "start_s": round(float(bars[a]), 2),
                             "end_s": round(float(bars[b]), 2),
                             "similarity_after_4s": None if np.isnan(va) else round(float(va), 3),
                             "similarity_before_4s": None if np.isnan(vb) else round(float(vb), 3),
                             "level_diff_after_db": None if rv is None else round(float(rv["la"]), 2),
                             "level_diff_before_db": None if rv is None else round(float(rv["lb"]), 2),
                             "seam_level_step_db": None if rv is None else round(float(rv["seam"]), 2),
                             "score": None if rv is None else round(float(rv["score"]), 3),
                             "phrase_boundary_score_at_start": round(float(table["score"][a]), 3),
                             "reliable": bool(reliable[a] and reliable[b])})
        ev += (" Same loop moved by whole bars (after / before similarity): "
               + "; ".join("%+d bar: %.2f -> %.2f s, %s / %s" % (
                   v["shift_bars"], v["start_s"], v["end_s"],
                   "n/a" if v["similarity_after_4s"] is None else "%.2f" % v["similarity_after_4s"],
                   "n/a" if v["similarity_before_4s"] is None else "%.2f" % v["similarity_before_4s"])
                   for v in variants) + ".")
        fine = None
        if env is not None:
            lag, corr = fine_alignment(env, env_fps, bars[i] + env_bias, bars[j] + env_bias)
            fine = {"end_shift_for_best_onset_alignment_ms": round(lag * 1000, 1),
                    "onset_pattern_correlation": round(corr, 3)}
            ev += (" Onset patterns within +/-4 s of the two points line up best with the end moved by %+.1f ms "
                   "(pattern correlation %.2f)." % (lag * 1000, corr))
        out.append({"start_s": round(float(bars[i]), 2), "end_s": round(float(bars[j]), 2),
                    "bars": int(j - i), "length_s": round(float(r["length"]), 2),
                    "score": round(float(r["score"]), 3), "evidence": ev,
                    "shifted_variants": variants, "fine_alignment": fine,
                    "start_bar_index": int(i), "end_bar_index": int(j),
                    "similarity_after_4s": round(float(r["sa"]), 3),
                    "similarity_after_chroma": round(float(r["ca"]), 3),
                    "similarity_after_timbre": round(float(r["ta"]), 3),
                    "similarity_before_4s": (round(float(r["sb"]), 3) if not np.isnan(r["cb"]) else None),
                    "similarity_before_chroma": (round(float(r["cb"]), 3) if not np.isnan(r["cb"]) else None),
                    "similarity_before_timbre": (round(float(r["tb"]), 3) if not np.isnan(r["tb"]) else None),
                    "before_window_partial": bool(r["partial_before"]),
                    "bar_similarity_next_4_bars": round(float(r["ctx"]), 3),
                    "level_diff_after_db": round(float(r["la"]), 2),
                    "level_diff_before_db": round(float(r["lb"]), 2),
                    "seam_level_step_db": round(float(r["seam"]), 2)})
    return out, top_pairs
