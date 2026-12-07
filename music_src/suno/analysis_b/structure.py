# -*- coding: utf-8 -*-
"""小节级的结构分析：每小节的特征、调性、乐句/段落边界的打分、分段。"""
from __future__ import annotations

import numpy as np

import feat
import grid

NOTE = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"]
DEGREE_MAJOR = {0: "I", 2: "ii", 4: "iii", 5: "IV", 7: "V", 9: "vi", 11: "vii"}


def build_bars(B: dict, M: dict) -> dict:
    """根据细拍网格和小节相位，建小节表，并算每小节的特征。"""
    tat = B["tat"]
    times = tat["times"]                # 长度 n+1
    n = tat["n"]
    tpb = M["tatums_per_bar"]
    ph = M["bar_phase_tatum"]
    idx = np.arange(ph, n + 1, tpb)      # 小节线对应的细拍下标
    bar_t = times[idx]
    nb = len(idx) - 1                    # 完整小节数
    st, sr = B["stereo"], B["sr"]
    rms = np.zeros(nb)
    low = np.zeros(nb)
    high = np.zeros(nb)
    cent = np.zeros(nb)
    ons = np.zeros(nb)
    ch_all = np.zeros((nb, 12))
    ch_bass = np.zeros((nb, 12))
    mel = np.zeros((nb, feat.N_MEL))
    seq = np.zeros((nb, tpb * 12))       # 小节内每个细拍的音级向量拼起来（保留小节内的走向）
    chn = tat["ch_all"] / (np.linalg.norm(tat["ch_all"], axis=1, keepdims=True) + 1e-12)
    on_thr = np.percentile(tat["on_all"], 60)
    for k in range(nb):
        i0, i1 = idx[k], idx[k + 1]
        t0, t1 = bar_t[k], bar_t[k + 1]
        rms[k] = feat.rms_db_between(st, sr, t0, t1)
        fa, fb = int(t0 * feat.ENV_FS), int(t1 * feat.ENV_FS)
        be = B["band_energy"][:, fa:fb].mean(axis=1)
        low[k] = 10 * np.log10(be[:2].sum() + 1e-12)
        high[k] = 10 * np.log10(be[6:].sum() + 1e-12)
        ca, cb = int(t0 * feat.MEL_FS), int(t1 * feat.MEL_FS)
        w = B["tot_pow"][ca:cb] + 1e-12
        cent[k] = float(np.average(B["cent"][ca:cb], weights=w))
        ons[k] = float((tat["on_all"][i0:i1] > on_thr).sum())
        ch_all[k] = tat["ch_all"][i0:i1].mean(axis=0)
        ch_bass[k] = tat["ch_bass"][i0:i1].mean(axis=0)
        mel[k] = tat["lm"][i0:i1].mean(axis=0)
        seq[k] = chn[i0:i1].reshape(-1)
    return {"n": nb, "tatum_idx": idx, "times": bar_t, "rms_db": rms, "low_db": low, "high_db": high,
            "centroid_hz": cent, "onset_count": ons, "ch_all": ch_all, "ch_bass": ch_bass, "mel": mel,
            "chroma_seq": seq, "tatums_per_bar": tpb}


def estimate_key(B: dict, bars: dict, body: tuple[int, int]) -> dict:
    """调性：
    - 全曲音级分布里，哪个“宫音”的五声音阶（宫 商 角 徵 羽 = 0 2 4 7 9）占的能量最多；
    - 主音读成“宫”（大调色彩）还是“羽”（小调色彩）：看小节低音落在宫上还是羽上更多。
    """
    a, b = body
    prof = bars["ch_all"][a:b].sum(axis=0)
    prof = prof / (prof.sum() + 1e-12)
    fits = []
    for r in range(12):
        fits.append(float(sum(prof[(r + d) % 12] for d in (0, 2, 4, 7, 9))))
    order = np.argsort(fits)[::-1]
    gong = int(order[0])
    second = int(order[1])
    bass_root = np.argmax(bars["ch_bass"][a:b], axis=1)
    hist = np.bincount(bass_root, minlength=12) / max(1, len(bass_root))
    yu = (gong + 9) % 12
    final_bass = int(np.argmax(bars["ch_bass"][max(0, bars["n"] - 3): bars["n"]].sum(axis=0)))
    tonic_is_gong = bool(hist[gong] + (0.15 if final_bass == gong else 0.0) >= hist[yu] + (0.15 if final_bass == yu else 0.0))
    tonic = gong if tonic_is_gong else yu
    penta = [NOTE[(gong + d) % 12] for d in (0, 2, 4, 7, 9)]
    return {
        "gong_pc": gong, "gong": NOTE[gong], "pentatonic": penta, "pentatonic_fit": fits[gong],
        "second_gong": NOTE[second], "second_fit": fits[second],
        "tonic_pc": tonic, "tonic": NOTE[tonic], "mode": "gong (major-like)" if tonic_is_gong else "yu (minor-like)",
        "pc_profile": {NOTE[i]: float(prof[i]) for i in range(12)},
        "bar_bass_hist": {NOTE[i]: float(hist[i]) for i in range(12) if hist[i] > 0.02},
        "final_bass": NOTE[final_bass],
    }


def bar_chords(bars: dict, key: dict) -> list[dict]:
    """每小节的近似和弦：24 个大小三和弦模板，低音根音加权。只是粗略标签，用来描述“换没换和声”。"""
    out = []
    g = key["gong_pc"]
    for k in range(bars["n"]):
        ca = bars["ch_all"][k]
        cb = bars["ch_bass"][k]
        ca = ca / (ca.sum() + 1e-12)
        cb = cb / (cb.sum() + 1e-12)
        best = None
        for r in range(12):
            for minor in (False, True):
                third = (r + (3 if minor else 4)) % 12
                fifth = (r + 7) % 12
                s = ca[r] + 0.8 * ca[third] + 0.8 * ca[fifth] + 1.2 * cb[r] + 0.3 * cb[fifth]
                if best is None or s > best[0]:
                    best = (s, r, minor)
        _, r, minor = best
        deg = DEGREE_MAJOR.get((r - g) % 12, "?")
        if minor:
            deg = deg.lower()
        else:
            deg = deg.upper()
        out.append({"root_pc": int(r), "name": NOTE[r] + ("m" if minor else ""), "degree": deg,
                    "bass": NOTE[int(np.argmax(cb))]})
    return out


def phrase_grid_consistency(bars: dict, chords: list[dict], n_valid: int) -> dict:
    """乐句是不是规整地每 8 小节一句（从第一条小节线数起）。
    - lag8：小节 b 和小节 b-8 的音级序列相似度的中位数；
    - agreement：把每小节的和弦根音按“除以 8 的余数”分成 8 组，每组里最常见的根音占多少，再平均。
      完全规整的 8 小节循环进行 = 1.0；每句长短不一的曲子大约 0.3~0.45。
    regular = agreement >= 0.65。
    """
    nb = min(bars["n"], n_valid)
    seq = bars["chroma_seq"] / np.sqrt(bars["tatums_per_bar"])
    rep8 = [float(seq[k] @ seq[k - 8]) for k in range(8, nb)]
    roots = [c["root_pc"] for c in chords[:nb]]
    agree = []
    for ph8 in range(8):
        col = roots[ph8::8]
        if len(col) >= 3:
            agree.append(max(np.bincount(col, minlength=12)) / len(col))
    a = float(np.mean(agree)) if agree else 0.0
    return {"lag8_chroma_seq_sim_median": float(np.median(rep8)) if rep8 else None,
            "chord_root_agreement_mod8": a, "regular": bool(a >= 0.65)}


def _zs(v: np.ndarray) -> np.ndarray:
    return (v - np.mean(v)) / (np.std(v) + 1e-9)


def foote_novelty(F: np.ndarray, L: int) -> np.ndarray:
    """Foote 新颖度：在小节自相似矩阵的对角线上滑一个 2L x 2L 的棋盘核（高斯加权）。
    返回每条小节线 b（第 b-1 和第 b 小节之间）的新颖度。"""
    n = F.shape[0]
    Fn = F / (np.linalg.norm(F, axis=1, keepdims=True) + 1e-12)
    S = Fn @ Fn.T
    off = np.arange(-L, L) + 0.5
    g = np.exp(-0.5 * (off / (0.6 * L)) ** 2)
    sign = np.sign(off)
    K = np.outer(g * sign, g * sign)
    nov = np.zeros(n + 1)
    for b in range(1, n):
        acc = 0.0
        wsum = 0.0
        for i in range(-L, L):
            for j in range(-L, L):
                bi, bj = b + i, b + j
                if 0 <= bi < n and 0 <= bj < n:
                    acc += K[i + L, j + L] * S[bi, bj]
                    wsum += abs(K[i + L, j + L])
        nov[b] = acc / (wsum + 1e-12)
    return nov


def boundary_table(B: dict, bars: dict, M: dict, chords: list[dict], key: dict, regular8: bool = False) -> dict:
    """给每条小节线打“这里是不是乐句/段落的交界”的分，并把各项证据的原始数字留下来。"""
    nb = bars["n"]
    tat = B["tat"]
    times = tat["times"]
    idx = bars["tatum_idx"]
    tpb = bars["tatums_per_bar"]
    st, sr = B["stereo"], B["sr"]
    bt = bars["times"]

    chn = bars["ch_all"] / (np.linalg.norm(bars["ch_all"], axis=1, keepdims=True) + 1e-12)
    melz = (bars["mel"] - bars["mel"].mean(axis=0)) / (bars["mel"].std(axis=0) + 1e-9)
    lev = np.stack([_zs(bars["rms_db"]), _zs(bars["low_db"]), _zs(bars["high_db"])], axis=1)
    # 织体特征（音色 + 电平）和和声特征分开算新颖度
    F_tex = np.concatenate([melz / np.sqrt(melz.shape[1]) * 2.0, lev * 0.7], axis=1)
    F_tex = F_tex - F_tex.mean(axis=0)
    nov_tex4 = foote_novelty(F_tex, 4)
    nov_tex2 = foote_novelty(F_tex, 2)
    nov_har2 = foote_novelty(chn - chn.mean(axis=0), 2)

    on_bar = tat["on_all"][idx[:nb + 1].clip(max=tat["n"] - 1)]
    onlow_bar = tat["on_low"][idx[:nb + 1].clip(max=tat["n"] - 1)]
    on_mean = on_bar.mean() + 1e-9
    onlow_mean = onlow_bar.mean() + 1e-9
    tat_on_mean = tat["on_all"].mean() + 1e-9
    beat_tat = tpb // (M["beats_per_bar"])

    rows = []
    for b in range(nb + 1):
        t = float(bt[b])
        r = {"bar": b, "time_s": t}
        if 2 <= b <= nb - 2:
            pre = slice(b - 2, b)
            post = slice(b, b + 2)
            r["level_before_db"] = feat.rms_db_between(st, sr, bt[b - 2], bt[b])
            r["level_after_db"] = feat.rms_db_between(st, sr, bt[b], bt[b + 2])
            a = bars["ch_all"][pre].mean(axis=0)
            c = bars["ch_all"][post].mean(axis=0)
            r["harm_change"] = float(1.0 - grid.cos_sim(a, c))
            dm = bars["mel"][pre].mean(axis=0) - bars["mel"][post].mean(axis=0)
            r["texture_change_db"] = float(np.sqrt(np.mean((dm - dm.mean()) ** 2)))   # 去掉整体电平差之后的频谱形状差
            # 小节线前最后一拍的电平，相对于前两小节的平均（负数 = 收住了/有停顿）
            t_tail = times[idx[b] - beat_tat]
            r["tail_drop_db"] = feat.rms_db_between(st, sr, t_tail, bt[b]) - r["level_before_db"]
            # 小节线前最后两拍的起音量，相对于全曲平均（<1 = 长音/稀疏）
            r["tail_onset_ratio"] = float(tat["on_all"][idx[b] - 2 * beat_tat: idx[b]].mean() / tat_on_mean)
            # 小节线上的重音，相对于所有小节线的平均
            r["entry_accent"] = float(on_bar[b] / on_mean)
            r["entry_low_accent"] = float(onlow_bar[b] / onlow_mean)
            r["nov_tex4"] = float(nov_tex4[b])
            r["nov_tex2"] = float(nov_tex2[b])
            r["nov_har2"] = float(nov_har2[b])
        rows.append(r)

    valid = [r for r in rows if "nov_tex4" in r]

    def zcol(name, sign=1.0):
        v = np.array([r[name] for r in valid])
        zv = sign * _zs(v)
        for r, x in zip(valid, zv):
            r["z_" + name] = float(x)

    for name, sign in (("nov_tex4", 1), ("nov_tex2", 1), ("nov_har2", 1), ("harm_change", 1), ("texture_change_db", 1),
                       ("tail_drop_db", -1), ("tail_onset_ratio", -1), ("entry_accent", 1), ("entry_low_accent", 1)):
        zcol(name, sign)
    # --- 重复结构：第 b 小节和它前面第 L 小节有多像（L = 8、16、24）---
    seq = bars["chroma_seq"] / np.sqrt(tpb)

    def rep_curve(L):
        R = np.full(nb, np.nan)
        for k in range(L, nb):
            R[k] = float(seq[k] @ seq[k - L])
        return R

    rep = {L: rep_curve(L) for L in (8, 16, 24)}

    def mean_ok(v):
        v = v[~np.isnan(v)]
        return float(v.mean()) if len(v) else np.nan

    rep_on = np.zeros(nb + 1)      # 从 b 开始，后面 4 小节突然和 L 小节前很像（= 一段重复从这里开始）
    rep_off = np.zeros(nb + 1)     # 到 b 为止的 4 小节很像，之后不像了（= 重复到这里结束，换新材料）
    rep_on_L = np.zeros(nb + 1, int)
    for bb in range(4, nb - 3):
        for L, R in rep.items():
            aft = mean_ok(R[bb: bb + 4])
            bef = mean_ok(R[bb - 4: bb])
            if np.isnan(aft) or np.isnan(bef):
                continue
            if aft - bef > rep_on[bb]:
                rep_on[bb] = aft - bef
                rep_on_L[bb] = L
            if bef - aft > rep_off[bb]:
                rep_off[bb] = bef - aft
    rep_ref = np.zeros(nb + 1)     # 被别的段落“引用”为起点：b+L 处有重复开始，说明 b 也是一段的起点
    for bb in range(nb + 1):
        if rep_on[bb] > 0 and bb - rep_on_L[bb] >= 0:
            j = bb - rep_on_L[bb]
            rep_ref[j] = max(rep_ref[j], rep_on[bb])

    g = key["gong_pc"]
    for r in valid:
        bb = r["bar"]
        r["rep_onset"] = float(rep_on[bb])
        r["rep_offset"] = float(rep_off[bb])
        r["rep_ref"] = float(rep_ref[bb])
        r["rep_support"] = float(max(rep_on[bb], rep_off[bb], rep_ref[bb]))
        # 终止式：线前一小节的和弦根音是主音（宫）= 这一句落在主和弦上收住了；
        #         线前是属（V）、线后是主（I）= 半终止后回到主和弦，新的一句从这里开始
        before = (chords[bb - 1]["root_pc"] - g) % 12
        after = (chords[bb]["root_pc"] - g) % 12
        cad = ""
        cad_bonus = 0.0
        if before == 0 and after != 0:
            cad, cad_bonus = "I|x (ended on tonic chord)", 0.8
        elif before == 7 and after == 0:
            cad, cad_bonus = "V|I (turnaround into tonic)", 0.6
        elif before == 0 and after == 0:
            cad, cad_bonus = "I|I", 0.3
        r["cadence"] = cad
        r["cadence_bonus"] = cad_bonus
        r["chord_before"] = chords[bb - 1]["name"]
        r["chord_after"] = chords[bb]["name"]
        r["base_score"] = (0.5 * r["z_nov_tex4"] + 0.8 * r["z_nov_tex2"] + 0.5 * r["z_texture_change_db"]
                           + 0.4 * r["z_harm_change"] + 0.6 * r["z_tail_drop_db"] + 0.3 * r["z_tail_onset_ratio"]
                           + 0.3 * r["z_entry_accent"] + 0.3 * r["z_entry_low_accent"]
                           + 6.0 * r["rep_support"] + cad_bonus)
    # 锚点：基础分明显高的小节线（局部最大），作为“比较确定的段落交界”
    base = np.full(nb + 1, -9.0)
    for r in valid:
        base[r["bar"]] = r["base_score"]
    anchors = []
    for bb in range(2, nb - 1):
        if base[bb] > 2.0 and base[bb] >= base[bb - 1] and base[bb] >= base[bb + 1]:
            anchors.append(bb)
    # 乐句长度的规律：
    #   规整的曲子（每 8 小节一句，从第一条小节线数起）：8 的倍数小节线 +1.2，4 的倍数 +0.4；
    #   不规整的曲子：离锚点正好 8 小节（或 4 小节）的小节线小幅加分。
    for r in valid:
        bb = r["bar"]
        bonus = 0.0
        hyper = ""
        if regular8:
            if bb % 8 == 0:
                bonus, hyper = 1.2, "on the regular 8-bar phrase grid (phrase start)"
            elif bb % 4 == 0:
                bonus, hyper = 0.4, "middle of an 8-bar phrase"
        else:
            for a in anchors:
                d = abs(bb - a)
                if d == 0 or d > 16:
                    continue
                if d % 8 == 0 and bonus < 0.6:
                    bonus = 0.6
                    hyper = "%d bars from anchor bar %d" % (d, a)
                elif d % 4 == 0 and bonus < 0.3:
                    bonus = 0.3
                    hyper = "%d bars from anchor bar %d" % (d, a)
        r["hyper_bonus"] = bonus
        r["hyper_note"] = hyper
        r["is_anchor"] = bb in anchors
        r["boundary_score"] = r["base_score"] + bonus
    sc = np.full(nb + 1, -9.0)
    for r in valid:
        sc[r["bar"]] = r["boundary_score"]
    for r in valid:
        bb = r["bar"]
        r["is_local_max"] = bool(sc[bb] >= sc[bb - 1] and sc[bb] >= sc[bb + 1])
    return {"rows": rows, "anchors": anchors}


def make_sections(B: dict, bars: dict, btab: dict, chords: list[dict], regular8: bool = False,
                  outro_bar: int | None = None) -> dict:
    """分段：取边界分高的小节线（局部最大，且间隔至少 3 小节）。段落标签：
    - 开头如果有弱起（第一条小节线之前的音），单独标成 pickup；
    - 按“和弦根音序列是否相同”给字母（A、B、C……），同字母 = 和声进行基本一样；
    - 附带电平，方便看出强弱。
    """
    nb = bars["n"]
    rows = btab["rows"]
    sc = np.full(nb + 1, -9.0)
    for r in rows:
        if "boundary_score" in r:
            sc[r["bar"]] = r["boundary_score"]
    cand = [b for b in range(2, nb - 1) if sc[b] > 1.2 and sc[b] >= sc[b - 1] and sc[b] >= sc[b + 1]]
    cand.sort(key=lambda b: -sc[b])
    chosen: list[int] = []
    for b in cand:
        if all(abs(b - c) >= 3 for c in chosen):
            chosen.append(b)
    chosen.sort()
    if regular8:
        # 规整的曲子：尾奏之前按 8 小节一句切；尾奏里用边界分切
        ob = nb if outro_bar is None else outro_bar
        grid8 = [b for b in range(8, ob, 8)]
        tail = [b for b in chosen if b > ob]
        chosen = sorted(set(grid8 + ([ob] if 0 < ob < nb else []) + tail))
    edges = [0] + chosen + [nb]
    secs = []
    roots = [c["root_pc"] for c in chords]
    letters: list[tuple[str, list[int]]] = []
    for a, b in zip(edges[:-1], edges[1:]):
        seq = roots[a:b]
        label = None
        for name, ref in letters:
            m = min(len(seq), len(ref))
            if m >= 3 and abs(len(seq) - len(ref)) <= 2:
                same = sum(1 for x, y in zip(seq[:m], ref[:m]) if x == y) / m
                if same >= 0.6:
                    label = name
                    break
        if label is None:
            label = chr(ord("A") + len(letters)) if len(letters) < 26 else "Z"
            letters.append((label, seq))
        secs.append({"bar_start": int(a), "bar_end": int(b), "start_s": float(bars["times"][a]),
                     "end_s": float(bars["times"][b]), "letter": label,
                     "rms_db": float(feat.rms_db_between(B["stereo"], B["sr"], bars["times"][a], bars["times"][b])),
                     "low_db": float(np.mean(bars["low_db"][a:b])), "high_db": float(np.mean(bars["high_db"][a:b])),
                     "chords": " ".join(c["name"] for c in chords[a:b]),
                     "boundary_score_at_start": float(sc[a]) if a > 0 else None})
    return {"sections": secs, "boundaries": chosen}
