# -*- coding: utf-8 -*-
"""分析员 A 的入口脚本：把四首曲子从头到尾重新算一遍，写出 JSON 报告。

用法（在仓库根目录）：
    python music_src/suno/analysis_a/run_analysis.py
可选参数：
    --cache-dir DIR   把 STFT 特征缓存到 DIR（调试时省时间；不给就每次重算）
    --out PATH        报告路径，默认 music_src/out/suno/analysis_a.json
    --tracks a b ...  只算其中几首（biz_a biz_b title rest）

方法（分析员 A）：
  1. 速度：STFT 谱通量（对数压缩）→ 起音包络 → 自相关 / 分窗速度图；
     倍速/半速靠“低音是不是每小节第 1 拍都有”来定。
  2. 拍点：固定周期梳状栅格做相位搜索，再用 Viterbi 沿全曲跟踪相位（能跟住慢漂移），
     在能用一条直线对上的最长区间里做最小二乘得到周期；另用动态规划拍点跟踪交叉核对。
  3. 小节：色度变化、低音区色度变化、低频起音按“拍号 mod N”分组，看哪个相位最突出。
  4. 段落：小节级的色度 + 音色自相似矩阵，棋盘核新颖度，加上低音终止式和重复边界。
  5. 循环点：两两比较小节线，隔整数小节，比“之后 4 秒”和“之前 4 秒”像不像。
所有时间都是从源文件开头算起的秒数。
"""
import argparse
import json
import os
import sys
import time
import warnings

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)

from analyze import analyze_grid                                    # noqa: E402
from candidates import (boundary_table, end_candidates, frame_features,  # noqa: E402
                        loop_candidates, similarity_baseline)
from features import ONSET_FPS, window_rms_db                       # noqa: E402
from pipeline import TRACKS, compute_features, repo_root            # noqa: E402
from structure import (PITCH_NAMES, bar_features, bar_reliability,  # noqa: E402
                       build_bar_lines, build_sections, checkerboard_novelty,
                       estimate_key, repetition_boundaries, similarity_matrix)
from verify import attack_offset, verify_grid                       # noqa: E402

END_RANGE = (75.0, 115.0)     # 结束点要落在这个范围
LOOP_RANGE = (55.0, 95.0)     # 循环长度范围


def r2(x):
    return round(float(x), 2) + 0.0     # 加 0.0 是为了把 -0.0 变成 0.0


def r3(x):
    return round(float(x), 3) + 0.0


def to_jsonable(obj):
    """把 numpy 类型换成 JSON 能写的类型。"""
    if isinstance(obj, dict):
        return {str(k): to_jsonable(v) for k, v in obj.items()}
    if isinstance(obj, (list, tuple)):
        return [to_jsonable(v) for v in obj]
    if isinstance(obj, np.ndarray):
        return [to_jsonable(v) for v in obj.tolist()]
    if isinstance(obj, (np.floating,)):
        return float(obj)
    if isinstance(obj, (np.integer,)):
        return int(obj)
    if isinstance(obj, (np.bool_,)):
        return bool(obj)
    if isinstance(obj, float) and (np.isnan(obj) or np.isinf(obj)):
        return None
    return obj


def near_onset(rh, t):
    """离 t 最近的检测起音：返回 (差多少毫秒, 强度)。"""
    j = int(np.argmin(np.abs(rh["onset_times"] - t)))
    return round(float((rh["onset_times"][j] - t) * 1000), 1), round(float(rh["onset_strength"][j]), 1)


def analyze_track(key, cache_dir=None):
    f = compute_features(key, cache_dir)
    rh, mt, octave_note = analyze_grid(f)
    bpb = mt["beats_per_bar"]
    bar_len = rh["period_s"] * bpb
    bars, bidx = build_bar_lines(rh["beats"], mt["phase"], bpb, f["duration"])
    bf = bar_features(f, rh["beats"], bidx, bpb, rh["onset_times"], rh["onset_strength"])
    ssm, parts = similarity_matrix(bf)
    nov2 = checkerboard_novelty(ssm, 2)
    nov4 = checkerboard_novelty(ssm, 4)
    nov8 = checkerboard_novelty(ssm, 8)
    rep_s, rep_e = repetition_boundaries(ssm)
    audible = bf["rms_db"] > -45.0
    key_info = estimate_key(bf, audible)
    reliable, rel_from, rel_to = bar_reliability(bf, rh["contrast"], bidx, bpb, bar_len)
    table = boundary_table(bf, nov2, nov4, rep_s, rep_e, key_info["tonic_pc"], audible, reliable)
    sections = build_sections(f, bf, ssm, table["score"], bars, table["bass_pc"], key_info["tonic_pc"])
    chroma_f, timbre_f = frame_features(f)
    baseline = similarity_baseline(chroma_f, timbre_f, bars, f["duration"])
    ends = end_candidates(f, bf, table, bars, END_RANGE[0], END_RANGE[1], reliable)
    loops, loop_pairs = loop_candidates(f, bf, ssm, table, bars, chroma_f, timbre_f, baseline, reliable,
                                        LOOP_RANGE[0], LOOP_RANGE[1], env=rh["env"], env_fps=ONSET_FPS,
                                        env_bias=rh["bias_s"])
    ver = verify_grid(f, rh, mt, bars)

    # 恒速栅格（公式）上的小节线：第 n 条 = first_downbeat + n * bar_len
    const_bars = rh["const_grid"][bidx]
    first_downbeat_formula = float(const_bars[0])
    while first_downbeat_formula < -0.05:
        first_downbeat_formula += bar_len
    formula_err = bars - const_bars            # 实际跟踪到的小节线 - 公式
    in_end = (bars >= END_RANGE[0]) & (bars <= END_RANGE[1])
    err_end_range = float(np.abs(formula_err[in_end]).max()) if in_end.any() else float("nan")
    ok_formula = np.abs(formula_err) <= 0.03
    # 公式在哪一段时间内误差不超过 30 ms（取包含稳定区间的那一段连续区间）
    mid = int(np.argmin(np.abs(bars - 0.5 * (rh["stable_from_s"] + rh["stable_to_s"]))))
    a = mid
    while a > 0 and ok_formula[a - 1]:
        a -= 1
    b = mid
    while b < len(bars) - 1 and ok_formula[b + 1]:
        b += 1
    formula_from, formula_to = float(bars[a]), float(bars[b])

    # 给每个候选补上“这条小节线上有没有真的起音”
    for c in ends:
        off, strength = near_onset(rh, c["time_s"])
        c["nearest_onset_offset_ms"] = off
        c["nearest_onset_strength"] = strength
        c["formula_minus_tracked_ms"] = round(float(-formula_err[c["bar_index"]] * 1000), 1)
        att = attack_offset(f["stereo"], f["sr"], c["time_s"])
        c["time_domain_attack_offset_ms"] = round(att[0] * 1000, 1) if att else None
        c["time_domain_attack_rise_db"] = round(att[1], 1) if att else None
        c["evidence"] += (" Nearest detected onset %+.0f ms from this time (strength %.1f; track median of picked onsets %.1f)."
                          % (off, strength, float(np.median(rh["onset_strength"]))))
        # 这条线前后一小节里实际敲了哪些音、每半秒的响度：方便负责人决定淡出从哪里开始
        t0 = c["time_s"]
        sel = (rh["onset_times"] >= t0 - bar_len - 0.05) & (rh["onset_times"] <= t0 + bar_len + 0.05)
        c["onsets_within_1_bar"] = [{"offset_s": round(float(t - t0), 2), "strength": round(float(s), 1)}
                                    for t, s in zip(rh["onset_times"][sel], rh["onset_strength"][sel])]
        c["level_db_per_half_second"] = [
            {"from_offset_s": round(k * 0.5, 1),
             "rms_db": round(float(window_rms_db(f["stereo"], f["sr"], t0 + k * 0.5, t0 + (k + 1) * 0.5)), 1)}
            for k in range(-6, 6)]
        before = [o for o in c["onsets_within_1_bar"] if o["offset_s"] < -0.04]
        after = [o for o in c["onsets_within_1_bar"] if o["offset_s"] >= -0.04]
        c["evidence"] += (" Last onset before the line at %s, first onset at/after the line at %s. "
                          "Level per 0.5 s from -2 s to +2 s: %s | %s dBFS."
                          % ("%+.2f s" % before[-1]["offset_s"] if before else "more than 1 bar earlier",
                             "%+.2f s" % after[0]["offset_s"] if after else "more than 1 bar later",
                             " ".join("%.1f" % v["rms_db"] for v in c["level_db_per_half_second"][2:6]),
                             " ".join("%.1f" % v["rms_db"] for v in c["level_db_per_half_second"][6:10])))
    for c in loops:
        for name, t, bi in [("start", c["start_s"], c["start_bar_index"]), ("end", c["end_s"], c["end_bar_index"])]:
            off, strength = near_onset(rh, t)
            c["%s_nearest_onset_offset_ms" % name] = off
            c["%s_nearest_onset_strength" % name] = strength
            c["%s_formula_minus_tracked_ms" % name] = round(float(-formula_err[bi] * 1000), 1)
        c["evidence"] += (" Nearest onsets: %+.0f ms at start (strength %.1f), %+.0f ms at end (strength %.1f)."
                          % (c["start_nearest_onset_offset_ms"], c["start_nearest_onset_strength"],
                             c["end_nearest_onset_offset_ms"], c["end_nearest_onset_strength"]))

    # ---------- 可信度 ----------
    audio_span = f["audio_end"] - f["audio_start"]
    stable_frac = (rh["stable_to_s"] - rh["stable_from_s"]) / audio_span
    oc = ver["onset_coincidence"]
    hits = [oc[k]["tracked_grid"]["hit_rate"] for k in ("first_third", "middle_third", "last_third")]
    lags = [ver["click_track"][k]["tracked_grid_lag_ms"] for k in ("first_third", "middle_third", "last_third")]
    dp_med = float(np.median(np.abs(rh["dp_diff"])) * 1000)
    lt = [b for (t, b, c) in rh["local_tempo"] if c >= 2.0]
    tempo_reason = ("constant grid fits %.0f-%.0f s (%.0f%% of the audio) within +/-%.0f ms (sd %.1f ms); "
                    "onsets within 30 ms of %.0f%% / %.0f%% / %.0f%% of tracked beats in first/middle/last third; "
                    "click-track lag %+.1f / %+.1f / %+.1f ms; DP beat tracker agrees to median %.1f ms; "
                    "20 s window tempo ranges %.2f-%.2f BPM"
                    % (max(rh["stable_from_s"], f["audio_start"]), min(rh["stable_to_s"], f["audio_end"]),
                       100 * min(stable_frac, 1.0),
                       1000 * rh["stable_resid_max_s"], 1000 * rh["stable_resid_sd_s"],
                       100 * hits[0], 100 * hits[1], 100 * hits[2], lags[0], lags[1], lags[2], dp_med,
                       min(lt), max(lt)))
    if stable_frac >= 0.85 and min(hits) >= 0.6:
        tempo_conf = "high: " + tempo_reason
    elif stable_frac >= 0.35 and min(hits[:2]) >= 0.5:
        tempo_conf = "medium: " + tempo_reason
    else:
        tempo_conf = "low: " + tempo_reason

    low_half = mt["half_bar_ratio"]["low_onset"]
    chroma_half = mt["half_bar_ratio"]["chroma_change_1beat"]
    slide = mt["sliding_phase"]
    slide_agree = float(np.mean([np.mean(np.array(v) == mt["phase"]) for v in slide.values()]))
    db_reason = ("%d of 6 cues (z>=3) pick this beat as beat 1, %d disagree%s; vote margin %.2f; "
                 "half-bar alternative (2 beats later) has %.0f%% of the low-onset strength, %.0f%% of the "
                 "chroma change and %.0f%% of the bass-chroma change; sliding 32-beat windows agree %.0f%% of the time"
                 % (len(mt["agree_cues"]), len(mt["disagree_cues"]),
                    (" (" + ", ".join(mt["disagree_cues"]) + ")") if mt["disagree_cues"] else "",
                    mt["margin"], 100 * low_half, 100 * chroma_half,
                    100 * mt["half_bar_ratio"]["bass_chroma_change_1beat"], 100 * slide_agree))
    bass_half = mt["half_bar_ratio"]["bass_chroma_change_1beat"]
    # 低音如果第 1、3 拍都有，就得靠“和声在哪一拍换”来分清小节线和半小节
    clear_half = low_half < 0.5 or (chroma_half < 0.6 and bass_half < 0.5)
    if len(mt["agree_cues"]) >= 5 and not mt["disagree_cues"] and clear_half and slide_agree >= 0.8:
        downbeat_conf = "high: " + db_reason
    elif len(mt["agree_cues"]) >= 4 and (low_half < 0.9 and chroma_half < 0.8) and slide_agree >= 0.6:
        downbeat_conf = "medium: " + db_reason
    else:
        downbeat_conf = "low: " + db_reason

    # ---------- 漂移说明 ----------
    drift_ms = rh["drift"] * 1000
    in_audio = (rh["beats"] >= f["audio_start"]) & (rh["beats"] <= f["audio_end"])
    drift_note = ("Constant-tempo formula (first_downbeat_s + n * %.4f s) stays within 30 ms of the tracked "
                  "bar lines from %.2f s to %.2f s; inside the 75-115 s window the largest gap is %.0f ms. "
                  "Tracked bar positions can be trusted from %.2f s to %.2f s (bars with normal length and a clear pulse). "
                  "Local tempo per 20 s window: %s."
                  % (bar_len, formula_from, formula_to, 1000 * err_end_range, max(rel_from, 0.0), rel_to,
                     ", ".join("%.0fs %.2f" % (t, bp) for (t, bp, c) in rh["local_tempo"])))
    if formula_from > f["audio_start"] + bar_len + 0.5:
        drift_note += (" Before %.2f s the real bar lines sit up to %+.0f ms away from the formula "
                       "(first tracked bar line is at %.2f s, the formula says %.2f s)."
                       % (formula_from, float(formula_err[:a].max() * 1000 if formula_err[:a].max() > -formula_err[:a].min()
                                               else formula_err[:a].min() * 1000) if a > 0 else 0.0,
                          float(bars[0]), first_downbeat_formula))
    if formula_to < f["audio_end"] - 2 * bar_len:
        drift_note += (" After %.2f s the grid drifts (by %+.0f ms at %.0f s); do not extrapolate the formula there, "
                       "use bar_lines_s from the JSON." % (formula_to, float(formula_err[min(b + 4, len(bars) - 1)] * 1000),
                                                           float(bars[min(b + 4, len(bars) - 1)])))

    # ---------- 段落里的 intro / outro ----------
    # 没有单独的前奏时，intro_end 取第一条小节线（前面只有弱起的几个音）
    intro_end = (sections[0]["end_s"] if sections and sections[0]["label"] == "intro"
                 else max(float(bars[0]), f["audio_start"]))
    outro_start = sections[-1]["start_s"] if sections and sections[-1]["label"] == "outro" else f["audio_end"]
    if rel_to < outro_start:
        # 速度开始不稳的地方更早的话，以它为准
        outro_note = ("last section starts at %.2f s, but the pulse already becomes unreliable at %.2f s"
                      % (outro_start, rel_to))
    else:
        outro_note = ""

    scale_note = ("Pentatonic set %s (covers %.0f%% of chroma energy; next best set on %s covers %.0f%%). "
                  "Tonic %s, %s. Bass-note share by bar: %s. Last two audible bars: bass %s, strongest pitches %s. "
                  "Relative minor %s is the bass in %.0f%% of bars vs %.0f%% for %s. Tuning %+.1f cents from A440."
                  % (" ".join(key_info["pentatonic_notes"]), 100 * key_info["pentatonic_coverage"],
                     key_info["second_best_root"], 100 * key_info["second_best_coverage"],
                     key_info["tonic"], key_info["mode"],
                     ", ".join("%s %.0f%%" % (k, 100 * v) for k, v in key_info["bass_share"].items()),
                     "/".join(key_info["final_bass"]), "/".join(key_info["final_top_chroma"]),
                     key_info["relative_minor"], 100 * key_info["relative_minor_bass_share"],
                     100 * key_info["tonic_bass_share"], key_info["pentatonic_root"], f["tuning_cents"]))

    # ---------- 说不准的地方 ----------
    caveats = []
    if not downbeat_conf.startswith("high"):
        caveats.append("Bar phase: the alternative is a grid shifted by half a bar (%.2f s); see downbeat_confidence."
                       % (bar_len / 2))
    if rel_to < f["audio_end"] - 2 * bar_len:
        caveats.append("From %.2f s to the end the tempo is free or slowing; bar lines there are interpolated and "
                       "were not used for any candidate." % rel_to)
    if rel_from > f["audio_start"] + 2 * bar_len:
        caveats.append("Before %.2f s the pulse is unclear; bar lines there were not used for any candidate." % rel_from)
    if formula_from > f["audio_start"] + bar_len + 0.5 or formula_to < min(rel_to, f["audio_end"]) - 2 * bar_len:
        caveats.append("Tempo is not perfectly constant: the single-tempo formula only holds for %.2f-%.2f s. "
                       "Candidate times come from the tracked grid, not from the formula." % (formula_from, formula_to))
    # 窗口外 10 秒以内、分数不低的乐句边界：万一窗口里没有理想的结束点，负责人可以考虑放宽一点
    near_out = []
    for b2 in range(2, len(bars) - 1):
        t = float(bars[b2])
        outside = (END_RANGE[0] - 10.0 <= t < END_RANGE[0]) or (END_RANGE[1] < t <= END_RANGE[1] + 10.0)
        if outside and reliable[b2] and table["score"][b2] >= 0.6:
            near_out.append({"time_s": r2(t), "bar_index": int(b2), "score": r3(table["score"][b2]),
                             "bass_before": table["detail"][b2]["bass_before"],
                             "bass_after": table["detail"][b2]["bass_after"],
                             "cadence_note": table["detail"][b2]["cadence_note"],
                             "onsets_per_beat_bar_before": "".join(str(int(min(c, 9))) for c in bf["onset_count"][b2 - 1]),
                             "rms_db_bar_before": round(float(bf["rms_db"][b2 - 1]), 1),
                             "rms_db_bar_after": round(float(bf["rms_db"][b2]), 1)})
    if near_out:
        caveats.append("Strong phrase boundaries just outside the %.0f-%.0f s end window: %s."
                       % (END_RANGE[0], END_RANGE[1],
                          "; ".join("%.2f s (score %.2f, bass %s -> %s, bar before it: onsets per beat %s, %.1f dBFS)"
                                    % (x["time_s"], x["score"], x["bass_before"], x["bass_after"],
                                       x["onsets_per_beat_bar_before"], x["rms_db_bar_before"]) for x in near_out)))
    caveats.append("Octave: %s." % octave_note)
    caveats.append("Section labels and phrase ends are inferred from bass notes, level and repetition, not from listening; "
                   "phrase lengths in these tracks are not always 8 bars.")
    if len(ends) and ends[0]["score"] < 0.5:
        caveats.append("No end candidate scores above 0.5; treat them as weak.")
    if len(loops) and loops[0]["similarity_after_4s"] < baseline["p90"]:
        caveats.append("Best loop candidate is no more similar than the top 10% of random bar pairs; a seamless loop is doubtful.")

    result = {
        "key": key,
        "duration_s": r2(f["duration"]),
        "audio_start_s": r2(f["audio_start"]),
        "audio_end_s": r2(f["audio_end"]),
        "tempo_bpm": r3(rh["bpm"]),
        "beat_period_s": round(rh["period_s"], 6),
        "tempo_confidence": tempo_conf,
        "tempo_candidates": rh["candidates"][:6],
        "octave_note": octave_note,
        "tempo_drift_note": drift_note,
        "local_tempo": [{"t_s": r2(t), "bpm": r2(bp), "pulse_clarity": r2(c)} for (t, bp, c) in rh["local_tempo"]],
        "tempogram_12s_windows": [{"t_s": r2(t), "bpm": r2(bp), "acf": r2(a)} for (t, bp, a) in rh["tempogram"]],
        "beats_per_bar": bpb,
        "bar_length_s": round(bar_len, 5),
        "first_downbeat_s": r2(first_downbeat_formula),
        "first_downbeat_tracked_s": r2(bars[0]),
        "formula_valid_from_s": r2(formula_from),
        "formula_valid_to_s": r2(formula_to),
        "grid_trusted_from_s": r2(rel_from),
        "grid_trusted_to_s": r2(rel_to),
        "downbeat_confidence": downbeat_conf,
        "downbeat_evidence": {"per_cue": mt["per_cue"], "votes": mt["votes"], "margin": mt["margin"],
                              "meter_z_totals": mt["meter_total"], "half_bar_ratio": mt["half_bar_ratio"],
                              "sliding_phase": mt["sliding_phase"], "chosen_phase": mt["phase"],
                              "alt_bar_low_onset_ratio": mt["alt_bar_low_onset_ratio"]},
        "tonic": key_info["tonic"],
        "scale_note": scale_note,
        "key_evidence": key_info,
        "intro_end_s": r2(intro_end),
        "outro_start_s": r2(outro_start),
        "outro_note": outro_note,
        "sections": sections,
        "end_candidates": ends,
        "strong_boundaries_within_10s_outside_end_window": near_out,
        "loop_candidates": loops,
        "loop_pairs_top40_unmerged": loop_pairs,
        "loop_similarity_reference": baseline,
        "caveats": " ".join(caveats),
        "verification": ver,
        "onset_bias_calibration_ms": {"envelope_peak_minus_true_onset": round(rh["bias_s"] * 1000, 2),
                                      "sd": round(rh["bias_sd_s"] * 1000, 2)},
        # ---- 附加数组 ----
        "beat_times_s": [r3(t) for t in rh["beats"][in_audio]],
        "beat_pulse_clarity": [r2(c) for c in rh["contrast"][in_audio]],
        "beat_drift_vs_formula_ms": [round(float(d), 1) for d in drift_ms[in_audio]],
        "bar_lines_s": [r3(t) for t in bars],
        "bar_reliable": [bool(v) for v in reliable],
        "bar_rms_db": [round(float(v), 1) for v in bf["rms_db"]],
        "bar_bass_note": [PITCH_NAMES[int(p)] for p in table["bass_pc"]],
        "bar_onset_counts": ["".join(str(int(min(c, 9))) for c in row) for row in bf["onset_count"]],
        "bar_novelty_2": [r3(v) for v in nov2],
        "bar_novelty_4": [r3(v) for v in nov4],
        "bar_novelty_8": [r3(v) for v in nov8],
        "bar_boundary_score": [r3(v) for v in table["score"]],
        "bar_boundary_parts": {k: [r3(v) for v in table[k]] for k in ["N", "C", "Q", "R", "H"]},
        "novelty_peaks": [{"bar": int(i), "time_s": r2(bars[i]), "novelty_4": r3(nov4[i])}
                          for i in np.argsort(-nov4)[:12] if 0 < i < len(bars) - 1
                          and nov4[i] >= nov4[i - 1] and nov4[i] >= nov4[i + 1]],
    }
    return result


def summarize(res):
    """打印一份只含 ASCII 的摘要。"""
    print("=" * 78)
    print("%s  duration %.2f  audio %.2f..%.2f" % (res["key"], res["duration_s"], res["audio_start_s"], res["audio_end_s"]))
    print("  tempo %.3f BPM  beats/bar %d  bar %.4f s  first downbeat (formula) %.2f  (tracked %.2f)"
          % (res["tempo_bpm"], res["beats_per_bar"], res["bar_length_s"], res["first_downbeat_s"],
             res["first_downbeat_tracked_s"]))
    print("  tempo conf: " + res["tempo_confidence"])
    print("  downbeat conf: " + res["downbeat_confidence"])
    print("  drift: " + res["tempo_drift_note"])
    print("  tonic %s | %s" % (res["tonic"], res["scale_note"]))
    print("  intro end %.2f  outro start %.2f %s" % (res["intro_end_s"], res["outro_start_s"], res["outro_note"]))
    print("  sections:")
    for s in res["sections"]:
        print("    %7.2f - %7.2f  %-6s %5.1f dB  (%d bars, boundary score %s)  bass: %s  [last bar: %s]"
              % (s["start_s"], s["end_s"], s["label"], s["rms_db"], s["bars"], s["boundary_score"],
                 s["bass_per_bar"], s["last_bar_bass_is"]))
    tg = [x["bpm"] for x in res["tempogram_12s_windows"]]
    print("  tempogram (12 s windows, grid-free): %s" % " ".join("%.1f" % v for v in tg))
    print("  end candidates:")
    for c in res["end_candidates"]:
        print("    %7.2f  bar %d  score %.3f" % (c["time_s"], c["bar_index"], c["score"]))
        print("        " + c["evidence"])
    print("  loop candidates (reference %s):" % res["loop_similarity_reference"])
    for c in res["loop_candidates"]:
        print("    %7.2f -> %7.2f  %d bars  score %.3f" % (c["start_s"], c["end_s"], c["bars"], c["score"]))
        print("        " + c["evidence"])
    print("  caveats: " + res["caveats"])
    v = res["verification"]
    print("  verification click track: %s" % json.dumps(v["click_track"]))
    print("  verification onset coincidence: %s" % json.dumps(v["onset_coincidence"]))
    print("  verification null grids: %s" % json.dumps(v["null_grids"]))
    print("  verification time-domain: %s" % json.dumps(v["time_domain_attack"]))


def main():
    warnings.filterwarnings("ignore")
    ap = argparse.ArgumentParser()
    ap.add_argument("--cache-dir", default=None)
    ap.add_argument("--out", default=os.path.join(repo_root(), "music_src", "out", "suno", "analysis_a.json"))
    ap.add_argument("--tracks", nargs="*", default=TRACKS)
    args = ap.parse_args()
    t0 = time.time()
    report = {"analyst": "A", "method": "onset-envelope autocorrelation tempo, comb-phase Viterbi beat grid with "
              "least-squares period, chroma/bass downbeat phase, bar-level self-similarity novelty, "
              "bar-pair loop search", "generated_by": "music_src/suno/analysis_a/run_analysis.py",
              "time_reference": "seconds from the start of each *_src.wav",
              "end_candidate_window_s": list(END_RANGE), "loop_length_window_s": list(LOOP_RANGE),
              "tracks": {}}
    for key in args.tracks:
        res = analyze_track(key, args.cache_dir)
        report["tracks"][key] = res
        summarize(res)
        print("  [%.1f s elapsed]" % (time.time() - t0))
    if set(args.tracks) == set(TRACKS):
        with open(args.out, "w", encoding="utf-8") as fh:
            json.dump(to_jsonable(report), fh, ensure_ascii=False, indent=1)
        print("wrote " + args.out)
    else:
        print("partial run: report not written")


if __name__ == "__main__":
    main()
