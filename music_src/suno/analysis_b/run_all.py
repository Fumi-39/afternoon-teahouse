# -*- coding: utf-8 -*-
"""入口脚本：把四首曲子从头到尾重新算一遍，写出 music_src/out/suno/analysis_b.json。

用法（在仓库根目录）：
    python music_src/suno/analysis_b/run_all.py            # 四首全算
    python music_src/suno/analysis_b/run_all.py biz_a      # 只算一首（不写 JSON，只打印）

方法（分析员 B）：
  速度  多频带起音包络 -> 梳状滤波器共振器组 -> 在嵌套的节拍层里按脉冲清晰度和速度偏好选拍子
        -> 自相关逐级细化 -> “前三分之一 × 后三分之一”互相关把周期定细
  拍点  局部相位跟踪（贴着实际拍点走）+ 让网格上的包络能量最大
  小节  滞后自相似决定小节长度；低频起音、和声变化按小节折叠后决定强拍相位
  段落  小节级的织体/和声新颖度 + 重复结构 + 终止式
  循环  直接比对两点前后各 4 秒的对数梅尔和音级特征
只读源文件，不改任何音频。
"""
from __future__ import annotations

import json
import os
import sys
import time

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import candidates
import feat
import meter
import pipeline
import structure
import verify

OUT_JSON = os.path.join(pipeline.SRC_DIR, "analysis_b.json")
# 两首营业曲要找 75~115 秒之间的结尾点；标题曲和结算曲的结尾点是次要的，范围放宽一点
END_RANGE = {"biz_a": (75.0, 115.0), "biz_b": (75.0, 115.0), "title": (60.0, 120.0), "rest": (60.0, 120.0)}
LOOP_LEN = (55.0, 95.0)


def to_jsonable(o):
    """把 numpy 类型转成 JSON 能写的类型。"""
    if isinstance(o, dict):
        return {str(k): to_jsonable(v) for k, v in o.items()}
    if isinstance(o, (list, tuple)):
        return [to_jsonable(v) for v in o]
    if isinstance(o, np.ndarray):
        return [to_jsonable(v) for v in o.tolist()]
    if isinstance(o, (np.floating,)):
        v = float(o)
        return None if (np.isnan(v) or np.isinf(v)) else v
    if isinstance(o, (np.integer,)):
        return int(o)
    if isinstance(o, (np.bool_,)):
        return bool(o)
    if isinstance(o, float):
        return None if (np.isnan(o) or np.isinf(o)) else o
    return o


def r2(x):
    return None if x is None else round(float(x), 2)


def r3(x):
    return None if x is None else round(float(x), 3)


def fit_const_grid(bar_times: np.ndarray, t_lo: float, t_hi: float) -> dict:
    """在稳定区间里，用最小二乘把小节线拟合成“起点 + n × 小节长”，并给出偏差。"""
    k = np.arange(len(bar_times))
    m = (bar_times >= t_lo) & (bar_times <= t_hi)
    if m.sum() < 4:
        m = np.ones(len(bar_times), bool)
    A = np.stack([np.ones(m.sum()), k[m]], axis=1)
    coef, *_ = np.linalg.lstsq(A, bar_times[m], rcond=None)
    pred = coef[0] + coef[1] * k
    dev = bar_times - pred
    return {"first_downbeat_fit_s": float(coef[0]), "bar_len_s": float(coef[1]),
            "fit_range_s": [float(t_lo), float(t_hi)],
            "max_abs_dev_ms_in_range": float(np.abs(dev[m]).max() * 1000.0),
            "rms_dev_ms_in_range": float(np.sqrt(np.mean(dev[m] ** 2)) * 1000.0),
            "dev_ms_per_bar": (dev * 1000.0).round(1)}


def analyze_track(key: str) -> dict:
    t0 = time.time()
    B = pipeline.analyze_base(key)
    dur = B["dur"]
    breaks = B["grid_breaks"]
    late_breaks = [b for b in breaks if b > 0.5 * dur]
    grid_valid_until = (late_breaks[0] - 2.0) if late_breaks else (B["audio_end"] - 3.0)
    stable_lo = B["audio_start"] + 2.0
    stable_hi = grid_valid_until - 1.0

    # ---------- 拍、小节 ----------
    M = meter.decide_meter(B["tat"], stable_lo, stable_hi)
    tat_times = B["tatum_times"]
    ph = M["bar_phase_tatum"]
    tpb = M["tatums_per_bar"]
    tatum_per_beat = M["tatums_per_beat"]
    beat_times = tat_times[(ph % tatum_per_beat)::tatum_per_beat]
    bars = structure.build_bars(B, M)
    bar_times = bars["times"]
    nb = bars["n"]
    cg = fit_const_grid(bar_times, stable_lo, stable_hi)
    bpm_fit = 60.0 * M["beats_per_bar"] / cg["bar_len_s"]
    bpm_thirds = B["tatum_bpm"] / tatum_per_beat

    # ---------- 调性、和弦、边界、段落 ----------
    q = max(2, nb // 6)
    key_info = structure.estimate_key(B, bars, (q, nb - q))
    chords = structure.bar_chords(bars, key_info)
    jmax = int(np.searchsorted(bar_times, grid_valid_until)) - 1
    phrase8 = structure.phrase_grid_consistency(bars, chords, jmax)
    regular8 = phrase8["regular"]            # 乐句是不是规整地每 8 小节一句
    btab = structure.boundary_table(B, bars, M, chords, key_info, regular8=regular8)
    rows = {r["bar"]: r for r in btab["rows"]}

    # ---------- 前奏结束 / 尾奏开始 ----------
    body = slice(nb // 5, nb - nb // 5)
    body_rms = float(np.median(bars["rms_db"][body]))
    body_low = float(np.median(bars["low_db"][body]))
    body_high = float(np.median(bars["high_db"][body]))
    intro_end = float(bar_times[0])
    intro_note = "no distinct intro: texture is at body level from the first downbeat"
    best_step = 0.0
    intro_bar = 0
    for b in range(4, nb - 4):
        r = rows.get(b)
        if not r or "boundary_score" not in r or bar_times[b] > 0.35 * dur:
            continue
        if not (r["is_local_max"] and r["boundary_score"] >= 2.0):
            continue
        rms_step = float(np.mean(bars["rms_db"][b: b + 4]) - np.mean(bars["rms_db"][max(0, b - 4): b]))
        low_step = float(np.mean(bars["low_db"][b: b + 4]) - np.mean(bars["low_db"][max(0, b - 4): b]))
        if rms_step >= 1.5 or low_step >= 3.0:
            step = rms_step + 0.5 * low_step
            if step > best_step:
                best_step = step
                intro_end = float(bar_times[b])
                intro_note = "level steps up at this bar line: RMS %+.1f dB, low band %+.1f dB (4 bars after vs 4 bars before)" % (rms_step, low_step)
                intro_bar = b
    if regular8 and best_step > 0 and intro_bar % 8 != 0:
        # 规整的曲子：把前奏的结束吸附到最近的乐句开头
        gb = int(round(intro_bar / 8.0)) * 8
        intro_note = "level steps up near %.2f s (RMS/low-band step %.1f); snapped to the nearest 8-bar phrase start" % (
            bar_times[intro_bar], best_step)
        intro_end = float(bar_times[gb])
    outro_start = None
    outro_note = ""
    outro_from_break = False      # 尾奏的起点是不是由“网格断开”定的
    outro_is_thin = True          # 断开之后的音乐是不是真的比主体薄
    for b in range(2, nb - 1):
        r = rows.get(b)
        if not r or "boundary_score" not in r or bar_times[b] < 0.65 * dur:
            continue
        if regular8:
            if b % 8 != 0:
                continue
        elif not (r["is_local_max"] and r["boundary_score"] >= 2.0):
            continue
        rest_rms = feat.rms_db_between(B["stereo"], B["sr"], bar_times[b], B["audio_end"])
        rest_high = float(np.mean(bars["high_db"][b:]))
        near_rms = float(np.mean(bars["rms_db"][b: b + 4]))
        near_high = float(np.mean(bars["high_db"][b: b + 4]))
        # 线后 4 小节已经变薄，而且一直到结尾整体都比主体薄
        thin_near = (near_rms <= body_rms - 1.5) or (near_high <= body_high - 4.0)
        thin_rest = (rest_rms <= body_rms - 2.0) or (rest_high <= body_high - 5.0)
        if thin_near and thin_rest:
            outro_start = float(bar_times[b])
            outro_note = "from here to the end: RMS %.1f dBFS (body median %.1f), high band %+.1f dB vs body" % (
                rest_rms, body_rms, rest_high - body_high)
            break
    if outro_start is None:
        outro_start = float(bar_times[max(0, nb - 4)])
        outro_note = "no clear thinning found; set to 4 bars before the end"
    if late_breaks:
        # 网格断开的地方往往就是尾奏（停顿、渐慢、自由节奏）的开始；吸附到附近（±2 小节）边界分最高的小节线
        tb = late_breaks[0] - 1.5
        jb = int(np.argmin(np.abs(bar_times - tb)))
        cands = [bb for bb in range(max(2, jb - 2), min(nb - 1, jb + 2) + 1)
                 if bb in rows and "boundary_score" in rows[bb] and rows[bb]["is_local_max"]]
        if cands:
            jb = max(cands, key=lambda bb: rows[bb]["boundary_score"])
        if bar_times[jb] < outro_start:
            outro_start = float(bar_times[jb])
            after_rms = feat.rms_db_between(B["stereo"], B["sr"], outro_start, B["audio_end"])
            outro_from_break = True
            outro_is_thin = bool(after_rms <= body_rms - 1.5)
            outro_note = ("beat grid breaks near %.0f s (pause / free rhythm / re-entry off the old grid); snapped to the strongest "
                          "boundary nearby. From here to the end: RMS %.1f dBFS (body median %.1f)%s" % (
                              late_breaks[0], after_rms, body_rms,
                              "" if outro_is_thin else " - NOT quieter than the body: this is the end of the usable bar grid, "
                                                       "not a thinning-out ending"))

    # ---------- 段落标签 ----------
    outro_bar = int(np.argmin(np.abs(bar_times - outro_start)))
    secs = structure.make_sections(B, bars, btab, chords, regular8=regular8, outro_bar=outro_bar)
    sections = []
    for s in secs["sections"]:
        label = s["letter"]
        if s["end_s"] <= intro_end + 0.05:
            label = "intro"
        elif s["start_s"] >= outro_start - 0.05:
            if outro_from_break and not outro_is_thin:
                label = "after grid break (bar grid unreliable)"
            elif outro_from_break:
                label = "outro (bar grid unreliable)"
            else:
                label = "outro"
        tags = []
        if s["low_db"] < body_low - 6:
            tags.append("no/little bass")
        if s["rms_db"] < body_rms - 2:
            tags.append("quiet")
        if s["rms_db"] > body_rms + 1.2:
            tags.append("loud")
        sections.append({"start_s": r2(s["start_s"]), "end_s": r2(s["end_s"]),
                         "label": label + ((" (" + ", ".join(tags) + ")") if tags else ""),
                         "rms_db": round(s["rms_db"], 1), "bars": [s["bar_start"], s["bar_end"]],
                         "chords": s["chords"], "low_db": round(s["low_db"], 1), "high_db": round(s["high_db"], 1),
                         "boundary_score_at_start": r2(s["boundary_score_at_start"])})
    # 第一条小节线之前的弱起
    if bar_times[0] - B["audio_start"] > 0.15:
        sections.insert(0, {"start_s": r2(B["audio_start"]), "end_s": r2(bar_times[0]), "label": "pickup (before first downbeat)",
                            "rms_db": round(feat.rms_db_between(B["stereo"], B["sr"], B["audio_start"], bar_times[0]), 1),
                            "bars": [-1, 0], "chords": "", "low_db": None, "high_db": None, "boundary_score_at_start": None})
    # 最后一条小节线之后的尾巴
    if B["audio_end"] - bar_times[nb] > 0.3:
        sections.append({"start_s": r2(bar_times[nb]), "end_s": r2(B["audio_end"]), "label": "tail (after last full bar)",
                         "rms_db": round(feat.rms_db_between(B["stereo"], B["sr"], bar_times[nb], B["audio_end"]), 1),
                         "bars": [nb, nb + 1], "chords": "", "low_db": None, "high_db": None, "boundary_score_at_start": None})

    # ---------- 结尾点、循环点 ----------
    e_lo, e_hi = END_RANGE[key]
    ends = candidates.end_candidates(B, bars, btab, chords, e_lo, min(e_hi, grid_valid_until), n_max=6,
                                     beats_per_bar=M["beats_per_bar"])
    loop_t_max = min(grid_valid_until, B["audio_end"] - 1.0)
    loops = candidates.loop_candidates(B, bars, btab, LOOP_LEN[0], LOOP_LEN[1], t_min=float(bar_times[0]) - 0.01,
                                       t_max=loop_t_max, n_max=6, regular8=regular8)

    # 长度略短于 55 秒的循环（仅供参考：有时最像的一对正好短一点）
    loops_near = candidates.loop_candidates(B, bars, btab, 48.0, LOOP_LEN[0] - 0.01, t_min=float(bar_times[0]) - 0.01,
                                            t_max=loop_t_max, n_max=3, regular8=regular8)
    # 起点、终点都在“每 8 小节”位置上的组合（乐句规整时才有意义，见 phrase_grid_8bar_consistency）
    loops_8 = candidates.loops_on_bar_step(B, bars, 8, 48.0, 100.0, loop_t_max)

    # ---------- 自检 ----------
    n_samp = len(B["mono"])
    half_beat = 0.5 * float(np.median(np.diff(beat_times)))
    al = verify.click_alignment(B["env"], beat_times, n_samp, n_windows=9, t_lo=B["audio_start"], t_hi=B["audio_end"])
    al_on = verify.click_alignment(B["env"], beat_times, n_samp, 9, B["audio_start"], B["audio_end"], max_lag_s=0.03)
    al_half = verify.click_alignment(B["env"], beat_times + half_beat, n_samp, 9, B["audio_start"], B["audio_end"], max_lag_s=0.03)
    al_quarter = verify.click_alignment(B["env"], beat_times + half_beat / 2, n_samp, 9, B["audio_start"], B["audio_end"], max_lag_s=0.03)
    td_beats = verify.time_domain_onset_dev(B["mono"], beat_times[(beat_times > stable_lo) & (beat_times < stable_hi)])
    td_bars = verify.time_domain_onset_dev(B["mono"], bar_times[(bar_times > stable_lo) & (bar_times < stable_hi)])
    wt = verify.windowed_tempo(B["envs"], B["tatum_bpm"], t_lo=B["audio_start"], t_hi=B["audio_end"])
    for w in wt:
        w["beat_bpm"] = w["bpm"] / tatum_per_beat
    og_tat = verify.strong_onsets_on_grid(B["env"], tat_times, stable_lo, stable_hi)
    og_beat = verify.strong_onsets_on_grid(B["env"], beat_times, stable_lo, stable_hi)
    fold2 = M["folds"]["2"]["onset_all"]
    beat_par = ph % 2
    accent_ratio = float(fold2[beat_par] / (fold2[1 - beat_par] + 1e-9))
    foldM = M["folds"][str(tpb)]
    verification = {
        "click_xcorr_windows": al,
        "click_xcorr_peak_mean_on_grid": float(np.mean([w["xcorr_peak"] for w in al_on])),
        "click_xcorr_peak_mean_shift_half_beat": float(np.mean([w["xcorr_peak"] for w in al_half])),
        "click_xcorr_peak_mean_shift_quarter_beat": float(np.mean([w["xcorr_peak"] for w in al_quarter])),
        "time_domain_onset_dev_beats": td_beats, "time_domain_onset_dev_bars": td_bars,
        "windowed_tempo": wt,
        "strong_onsets_on_tatum_grid": og_tat, "strong_onsets_on_beat_grid": og_beat,
        "beat_vs_offbeat_onset_strength_ratio": accent_ratio,
        "const_grid": {k: v for k, v in cg.items()},
    }

    # ---------- 速度/强拍把握的文字说明 ----------
    wb = [w["beat_bpm"] for w in wt if w["t1"] <= grid_valid_until + 1.0] or [w["beat_bpm"] for w in wt]
    spread = (max(wb) - min(wb)) / np.mean(wb) * 100.0
    xc_mid = [w["xcorr_peak"] for w in al if w["t1"] <= grid_valid_until + 1.0]
    lag_mid = [w["xcorr_lag_ms"] for w in al if w["t1"] <= grid_valid_until + 1.0]
    th = B["thirds"]["best"]
    if spread < 0.25 and B["use_thirds"]:
        tconf = "high"
    elif spread < 0.6:
        tconf = "medium-high"
    else:
        tconf = "medium"
    tempo_conf = ("%s: comb-filter peak at %.2f BPM pulse (tatum) in %d of 8 bands, beat level %.2f BPM; "
                  "first-third x last-third envelope correlation %.2f at %d tatums (fractional error %.3f); "
                  "30 s windows span %.2f..%.2f BPM (spread %.2f%%); click-track envelope correlation %.2f..%.2f, "
                  "click offset %.0f..%.0f ms across windows inside the valid grid" % (
                      tconf, B["tempo_sel"]["ref_bpm"],
                      sum(1 for v in B["tempo_sel"]["per_band_top_bpm"] if abs(v - B["tempo_sel"]["ref_bpm"]) < 1.0),
                      bpm_fit, th["corr"] if th else float("nan"), th["k_beats"] if th else 0,
                      th["frac_beat_err"] if th else float("nan"), min(wb), max(wb), spread,
                      min(xc_mid), max(xc_mid), min(lag_mid), max(lag_mid)))
    if spread < 0.25:
        drift = ("steady: 30 s windows %.2f..%.2f BPM; tracked bar lines deviate from a constant grid by at most %.0f ms (RMS %.0f ms) between %.0f and %.0f s"
                 % (min(wb), max(wb), cg["max_abs_dev_ms_in_range"], cg["rms_dev_ms_in_range"], stable_lo, stable_hi))
    else:
        drift = ("DRIFTS: 30 s windows go %s BPM; a constant grid is off by up to %.0f ms (RMS %.0f ms) between %.0f and %.0f s - use the bar_times list in the JSON, not first_downbeat + n*bar"
                 % (" -> ".join("%.2f" % v for v in wb), cg["max_abs_dev_ms_in_range"], cg["rms_dev_ms_in_range"], stable_lo, stable_hi))
    if late_breaks:
        drift += "; beat grid breaks near %s s (after that the grid is not reliable)" % ", ".join("%.0f" % b for b in late_breaks)
    v = M["votes"]
    down_conf = ("%s: bar = %d beats (low-band onset self-similarity at 8 tatums %.2f vs 6 tatums %.2f). Downbeat phase chosen by 4 cues folded over the bar; "
                 "%d of 4 agree (onset %d, low onset %d, harmony change %d, bass change %d); best phase beats the runner-up (tatum %d) by %.1f z-units; "
                 "low-band onset on downbeat is %.2fx the bar average and %.2fx the half-bar position; harmony change on downbeat %.2fx average" % (
                     M["downbeat_confidence"], M["beats_per_bar"], M["triple_vs_duple"]["low_onset_lag8"], M["triple_vs_duple"]["low_onset_lag6"],
                     M["n_votes_agree"], v["onset_all"], v["onset_low"], v["harm_all"], v["harm_bass_pair"],
                     M["second_phase_tatum"], M["phase_margin"], foldM["onset_low"][ph], M["half_bar_ratio_low_onset"], foldM["harm_all"][ph]))

    lag = M["lag_similarity"]
    lag_beats = [x / tatum_per_beat for x in lag["lags_tatum"]]
    edges = pipeline.edge_levels(B["stereo"], B["sr"])       # 开头、结尾的电平细节

    # ---------- 调式说明 ----------
    pcp = key_info.get("pc_profile", {})
    outside = sorted(((val, name) for name, val in pcp.items() if name not in key_info["pentatonic"]), reverse=True)
    pc_total = sum(pcp.values()) or 1.0
    scale_note = ("%s gong-mode (major-like) pentatonic: %s. Pentatonic template fit %.3f; runner-up %s gong %.3f "
                  "(the two scales share 4 of 5 notes, so the choice of tonic is only moderately certain: fit margin %.3f). "
                  "Strongest pitch class outside the scale: %s (%.0f%% of chroma energy). Tuning %+.1f cents vs A=440. "
                  "Bass of the last bars: %s." % (
                      key_info["gong"], " ".join(key_info["pentatonic"]), key_info["pentatonic_fit"],
                      key_info["second_gong"], key_info["second_fit"], key_info["pentatonic_fit"] - key_info["second_fit"],
                      outside[0][1] if outside else "-", 100.0 * outside[0][0] / pc_total if outside else 0.0,
                      B["tuning_cents"], key_info.get("final_bass", "?")))

    # ---------- 没把握的地方（按量出来的数字自动生成）----------
    cav = []
    if edges["music_start_s"] - B["audio_start"] > 0.3:
        cav.append("Head: the file is not digitally silent from %.2f s, but clearly audible music only starts at %.2f s "
                   "(before that the level is %s dBFS). Trim to about %.2f s if this track must start promptly." % (
                       B["audio_start"], edges["music_start_s"], edges["level_before_music_start_db"],
                       max(0.0, edges["music_start_s"] - 0.05)))
    if edges["level_last_200ms_db"] > -50.0:
        cav.append("Tail: the last 200 ms of the file are still at %.0f dBFS (the fade-out is cut off, not silent)." % edges["level_last_200ms_db"])
    if cg["max_abs_dev_ms_in_range"] >= 40.0:
        cav.append("Tempo is NOT constant: a constant grid (first_downbeat_s + n * bar) is off by up to %.0f ms. "
                   "Use bar_times_s / beat_times_s from the JSON; every candidate time in this report comes from the tracked grid." % cg["max_abs_dev_ms_in_range"])
    if late_breaks:
        cav.append("The beat grid breaks near %s s (pause, free rhythm or re-entry off the old grid). Bar lines after %.0f s are "
                   "extrapolated and unreliable; no end/loop candidate is offered there." % (
                       ", ".join("%.0f" % b for b in late_breaks), grid_valid_until))
    if M["half_bar_ratio_low_onset"] < 1.3:
        cav.append("Downbeat: low-band onsets are almost as strong on beat 3 as on beat 1 (ratio %.2f). The bar line was decided by "
                   "harmony change and the combined score (best %.2f vs runner-up %.2f); if it is wrong, the likely error is a shift "
                   "of exactly 2 beats (%.2f s)." % (M["half_bar_ratio_low_onset"], max(M["phase_scores"]),
                                                     sorted(M["phase_scores"])[-2], 0.5 * cg["bar_len_s"]))
    lv = {l["level"]: l for l in B["tempo_sel"]["levels"]}
    if "x1" in lv and "/2" in lv:
        cav.append("Tempo octave: the strongest periodicity is the eighth-note pulse (%.1f BPM); the beat was taken as half of it "
                   "(%.2f BPM) by a tempo prior. Reading the piece at %.0f BPM with half-length bars is arithmetically just as valid; "
                   "every bar line reported here is still a bar line in that reading." % (lv["x1"]["bpm"], bpm_fit, 2.0 * bpm_fit))
    if not regular8:
        cav.append("Phrase lengths are irregular (chord roots agree with an 8-bar cycle in only %.0f%% of bars), so sections are "
                   "texture/level based and coarse, and end candidates rely on level dips, texture change and cadence cues rather "
                   "than on a regular phrase grid." % (100.0 * phrase8["chord_root_agreement_mod8"]))
    else:
        cav.append("Phrases are regular 8-bar units (chord roots agree with an 8-bar cycle in %.0f%% of bars); sections are the 8-bar "
                   "phrases, labelled A/B by chord similarity only." % (100.0 * phrase8["chord_root_agreement_mod8"]))
    lc = loops["candidates"]
    bl = loops["baseline"]
    if lc:
        best = lc[0]
        if best["score"] < bl["score_p90"] + 0.12:
            cav.append("Loops: no pair inside %.0f-%.0f s stands far above an average bar-aligned pair (best score %.3f, 90th "
                       "percentile of all pairs %.3f). Treat the loop candidates as weak; a crossfade will be needed." % (
                           LOOP_LEN[0], LOOP_LEN[1], best["score"], bl["score_p90"]))
        ln = loops_near["candidates"]
        if ln and ln[0]["score"] > best["score"] + 0.05:
            cav.append("Loops: a pair just below the %.0f s minimum matches better than any pair inside the range: %.2f -> %.2f "
                       "(%d bars, %.2f s, score %.3f vs %.3f). See loop_candidates_shorter_than_55s." % (
                           LOOP_LEN[0], ln[0]["start_s"], ln[0]["end_s"], ln[0]["bars"], ln[0]["end_s"] - ln[0]["start_s"],
                           ln[0]["score"], best["score"]))
        odd = [c for c in lc[:3] if c["bars"] % 4 != 0]
        if odd:
            cav.append("Loops: the best-matching lengths are not multiples of 4 bars (%s bars). The music really repeats at that "
                       "distance (extra or dropped bars between repeats), so the loop is seamless at the seam but contains an "
                       "odd-length phrase somewhere inside." % ", ".join(str(c["bars"]) for c in odd))
    cav.append("Chord names are rough (24 major/minor triad templates on per-bar chroma), keys are pentatonic template fits, and "
               "similarity numbers are feature correlations, not a listening test. Level figures are RMS in dBFS of the stereo mix.")
    caveats = " ".join(cav)

    result = {
        "key": key,
        "source": os.path.relpath(pipeline.src_path(key), pipeline.ROOT).replace("\\", "/"),
        "duration_s": r2(dur), "audio_start_s": r2(B["audio_start"]), "audio_end_s": r2(B["audio_end"]),
        "audio_bounds_note": "audio_start_s / audio_end_s use a -55 dBFS threshold (10 ms frames); music_start_s / music_end_s "
                             "are where the music is clearly audible (-30 dBFS, isolated blips ignored)",
        "music_start_s": r2(edges["music_start_s"]), "music_end_s": r2(edges["music_end_s"]),
        "edge_levels": edges,
        "tempo_bpm": r3(bpm_fit), "tempo_bpm_from_thirds_xcorr": r3(bpm_thirds),
        "tempo_confidence": tempo_conf, "tempo_drift_note": drift,
        "tempo_levels": [{k: (round(x, 4) if isinstance(x, float) else x) for k, x in lv.items()} for lv in B["tempo_sel"]["levels"]],
        "comb_peaks": B["tempo_sel"]["comb_peaks"], "per_band_top_bpm": B["tempo_sel"]["per_band_top_bpm"],
        "thirds_xcorr": B["thirds"], "acf_refine_steps": B["acf_refine"]["steps"],
        "beats_per_bar": M["beats_per_bar"], "tatums_per_beat": tatum_per_beat,
        "first_downbeat_s": r2(cg["first_downbeat_fit_s"]) if cg["max_abs_dev_ms_in_range"] < 40.0 else r2(bar_times[0]),
        "first_downbeat_fit_s": r2(cg["first_downbeat_fit_s"]), "first_downbeat_tracked_s": r2(bar_times[0]),
        "const_grid_usable": bool(cg["max_abs_dev_ms_in_range"] < 40.0),
        "bar_len_s": round(cg["bar_len_s"], 4),
        "downbeat_confidence": down_conf, "meter": M,
        "grid_valid_until_s": r2(grid_valid_until), "grid_breaks_s": [r2(b) for b in breaks],
        "tonic": key_info["tonic"], "scale_note": scale_note, "caveats": caveats,
        "key_info": key_info, "tuning_cents": round(B["tuning_cents"], 1),
        "intro_end_s": r2(intro_end), "intro_note": intro_note,
        "outro_start_s": r2(outro_start), "outro_note": outro_note,
        "sections": sections,
        "end_candidates": ends, "loop_candidates": loops["candidates"], "loop_baseline": loops["baseline"],
        "loop_candidates_shorter_than_55s": loops_near["candidates"],
        "loop_pairs_on_8bar_grid": loops_8, "phrase_grid_8bar_consistency": phrase8,
        "beat_times_s": [round(float(t), 3) for t in beat_times],
        "bar_times_s": [round(float(t), 3) for t in bar_times],
        "bars": [{"bar": k, "start_s": round(float(bar_times[k]), 3), "rms_db": round(float(bars["rms_db"][k]), 1),
                  "low_db": round(float(bars["low_db"][k]), 1), "high_db": round(float(bars["high_db"][k]), 1),
                  "centroid_hz": round(float(bars["centroid_hz"][k])), "chord": chords[k]["name"], "degree": chords[k]["degree"],
                  "bass": chords[k]["bass"]} for k in range(nb)],
        "boundary_table": [{k: (round(x, 3) if isinstance(x, float) else x) for k, x in r.items()} for r in btab["rows"]],
        "novelty_peaks": [{"bar": r["bar"], "time_s": round(r["time_s"], 2), "boundary_score": round(r["boundary_score"], 2),
                           "is_anchor": r["is_anchor"]}
                          for r in btab["rows"] if "boundary_score" in r and r["is_local_max"] and r["boundary_score"] >= 1.2],
        "lag_self_similarity": {"lags_beats": lag_beats, "chroma": lag["chroma"], "mel": lag["mel"],
                                "onset": lag["onset"], "low_onset": lag["low_onset"]},
        "phase_track": {"t": B["grid"]["track_t"], "offset_ms": B["grid"]["track_off"] * 1000.0,
                        "strength": B["grid"]["track_strength"]},
        "verification": verification,
        "elapsed_s": round(time.time() - t0, 1),
    }
    return result


def synth_selftest() -> list[dict]:
    """合成测试：已知速度和强拍位置的曲子，走完整流程，看量出来差多少。"""
    out = []
    for bpm, fd in ((93.7, 0.731), (76.3, 1.212), (101.0, 0.4)):
        y, tb, tbar = verify.synth_test_track(bpm, fd)
        st = np.stack([y, y], axis=1)
        B = pipeline.analyze_base("synth", verbose=False, audio=(feat.SR, st, y))
        M = meter.decide_meter(B["tat"], 2.0, B["audio_end"] - 6.0)
        tt = B["tatum_times"]
        ph = M["bar_phase_tatum"]
        bars_est = tt[ph::M["tatums_per_bar"]]
        beats_est = tt[(ph % 2)::2]
        db = [float(t - tbar[np.argmin(np.abs(tbar - t))]) for t in bars_est if tbar[0] - 0.1 <= t <= tbar[-1] + 0.1]
        dbt = [float(t - tb[np.argmin(np.abs(tb - t))]) for t in beats_est if tb[0] - 0.1 <= t <= tb[-1] + 0.1]
        out.append({"true_bpm": bpm, "est_bpm": round(B["tatum_bpm"] / 2, 4), "true_first_downbeat_s": fd,
                    "bar_dev_median_ms": round(float(np.median(db)) * 1000, 2),
                    "bar_dev_max_abs_ms": round(float(np.max(np.abs(db))) * 1000, 2),
                    "beat_dev_median_ms": round(float(np.median(dbt)) * 1000, 2),
                    "beats_per_bar": M["beats_per_bar"], "downbeat_confidence": M["downbeat_confidence"]})
    return out


def print_summary(res: dict) -> None:
    print("== %s  dur %.2f  audio %.2f..%.2f  tempo %.3f BPM (thirds %.3f)  bar %.4f s  first downbeat %.2f (tracked %.2f)  tonic %s" % (
        res["key"], res["duration_s"], res["audio_start_s"], res["audio_end_s"], res["tempo_bpm"],
        res["tempo_bpm_from_thirds_xcorr"], res["bar_len_s"], res["first_downbeat_s"], res["first_downbeat_tracked_s"], res["tonic"]))
    print("   tempo conf:", res["tempo_confidence"])
    print("   drift:", res["tempo_drift_note"])
    print("   downbeat:", res["downbeat_confidence"])
    print("   intro_end %.2f (%s) | outro_start %.2f (%s) | grid valid until %.2f" % (
        res["intro_end_s"], res["intro_note"], res["outro_start_s"], res["outro_note"], res["grid_valid_until_s"]))
    for s in res["sections"]:
        print("   SEC %7.2f-%7.2f  %-28s rms %6.1f  %s" % (s["start_s"], s["end_s"], s["label"], s["rms_db"], s["chords"]))
    for c in res["end_candidates"]:
        print("   END %.2f  score %.2f | %s" % (c["time_s"], c["score"], c["evidence"]))
    for c in res["loop_candidates"]:
        print("   LOOP %.2f -> %.2f  score %.3f | %s" % (c["start_s"], c["end_s"], c["score"], c["evidence"]))
    for c in res["loop_candidates_shorter_than_55s"]:
        print("   LOOP<55 %.2f -> %.2f  score %.3f | %s" % (c["start_s"], c["end_s"], c["score"], c["evidence"]))
    print("   music audible %.2f..%.2f | head dB/100ms %s" % (res["music_start_s"], res["music_end_s"],
                                                        " ".join("%.0f" % x for x in res["edge_levels"]["head_levels_db_per_100ms"][:15])))
    print("   SCALE:", res["scale_note"])
    print("   CAVEATS:", res["caveats"])
    print("   8-bar grid consistency:", res["phrase_grid_8bar_consistency"])
    for c in res["loop_pairs_on_8bar_grid"][:6]:
        print("   LOOP8 bars %d->%d  %.2f -> %.2f (%.2f s)  after %.2f before %.2f  dLvl %+.1f/%+.1f  score %.3f" % (
            c["start_bar"], c["end_bar"], c["start_s"], c["end_s"], c["length_s"], c["sim_after"], c["sim_before"],
            c["level_diff_after_db"], c["level_diff_before_db"], c["score"]))
    v = res["verification"]
    print("   VERIFY click xcorr on-grid %.3f | half-beat shift %.3f | quarter-beat shift %.3f ; beat/offbeat onset ratio %.2f" % (
        v["click_xcorr_peak_mean_on_grid"], v["click_xcorr_peak_mean_shift_half_beat"],
        v["click_xcorr_peak_mean_shift_quarter_beat"], v["beat_vs_offbeat_onset_strength_ratio"]))
    print("   VERIFY strong onsets on tatum grid %.2f (chance %.2f), on beat grid %.2f (chance %.2f); time-domain dev beats %s bars %s" % (
        v["strong_onsets_on_tatum_grid"]["on_grid"], v["strong_onsets_on_tatum_grid"]["chance"],
        v["strong_onsets_on_beat_grid"]["on_grid"], v["strong_onsets_on_beat_grid"]["chance"],
        v["time_domain_onset_dev_beats"], v["time_domain_onset_dev_bars"]))
    for w in v["click_xcorr_windows"]:
        print("      win %6.1f-%6.1f  click lag %+6.1f ms  xcorr %.3f" % (w["t0"], w["t1"], w["xcorr_lag_ms"], w["xcorr_peak"]))
    print("   elapsed %.1f s" % res["elapsed_s"])


def main(argv: list[str]) -> int:
    keys = [k for k in argv if k in pipeline.TRACKS] or pipeline.TRACKS
    write = (keys == pipeline.TRACKS)
    report = {"analyst": "B", "method": "comb-filter tempo + phase-tracked grid + fold-based meter + bar-level novelty + feature-matched loops",
              "generated_at": time.strftime("%Y-%m-%d %H:%M:%S"), "tracks": {}}
    for key in keys:
        res = analyze_track(key)
        print_summary(res)
        report["tracks"][key] = res
    if write:
        report["synthetic_selftest"] = synth_selftest()
        print("SYNTH", report["synthetic_selftest"])
        with open(OUT_JSON, "w", encoding="utf-8") as f:
            json.dump(to_jsonable(report), f, ensure_ascii=False, indent=1)
        print("wrote", OUT_JSON)
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
