"""找结束点并模拟换歌：列出 80～115 秒之间每条小节线之前的音量（找「乐句收完、音量落下来」的地方），
给每个候选量前后 2 秒的音量曲线；再按候选把 C 剪出来（只在内存里，不写文件），
模拟「C 放完接 A」和「A 放完接 C」：A 的文件开始放的那一刻 C 还剩多少音量、叠在一起的峰值有多高。

用法：python music_src/suno/song_c/f1/endings.py
先跑 grid.py、structure.py。结果写到 music_src/out/suno/song_c/f1_endings.json
"""
import json
import sys

import numpy as np

from common import (C_END_FULL, C_FADE_IN, C_START, NOTE_NAMES, ROOT, SR, SRC_DIR, cached_flux, chroma, estimate_tuning,
                    integrated_lufs, level_curve, load_json, load_src, load_wav, rms_db, sample_peak_db, save_json,
                    true_peak_db)
from grid import band_peaks

sys.path.insert(0, str(ROOT / "music_src" / "suno"))
from build_suno import fade_edges  # noqa: E402  只用它的淡入淡出函数（不写任何文件）

TARGET_LUFS = -16.0     # 模拟时 C 的目标响度（和 A 一样；最后由负责人定）
A_LEAD_IN = 1.58        # A 的文件开始到 A 的第一个重拍
A_END_SRC = 100.80      # A 的成品在 A 原曲时间轴上的结束时间
A_CLOSE_LINE = 100.83   # A 收尾的小节线
A_HANDOFF = 102.03      # A 的 handoff_at


def top_notes(mono: np.ndarray, tun: float, a: float, b: float, k: int = 4) -> str:
    """[a, b) 这一段里最强的几个音级"""
    seg = mono[max(0, int((a - 0.2) * SR)):int((b + 0.2) * SR)]
    t, C = chroma(seg, tun, 130, 2000)
    t = t + max(0.0, a - 0.2)
    c = C[(t >= a) & (t < b)].mean(axis=0)
    order = np.argsort(c)[::-1][:k]
    return " ".join(f"{NOTE_NAMES[i]}({c[i] / c.max():.2f})" for i in order)


def quiet_point(x: np.ndarray, a: float, b: float, win: float = 0.02) -> tuple:
    """[a, b] 里 20 ms 音量最低的时刻（窗的起点）和那里的音量"""
    best_t, best_v = a, 0.0
    for t in np.arange(a, b - win + 1e-9, 0.005):
        v = rms_db(x, t, t + win)
        if v < best_v:
            best_t, best_v = float(t), v
    return round(best_t, 3), round(best_v, 1)


def make_c(x: np.ndarray, end_at: float, fade_out: float) -> tuple:
    """按候选把 C 剪出来并调到目标响度（只在内存里）。返回 (成品, 增益 dB, 剪好以后的 LUFS)"""
    cut = fade_edges(x[int(round(C_START * SR)):int(round(end_at * SR))], C_FADE_IN, fade_out)
    lufs = integrated_lufs(cut)
    gain = TARGET_LUFS - lufs
    return cut * 10 ** (gain / 20), gain, lufs


def main() -> int:
    g = load_json("f1_grid_biz_c.json")
    st = load_json("f1_structure_biz_c.json")
    T, bar0 = g["bar_seconds"], g["bar0"]
    beat = T / 4
    x = load_src("biz_c")
    mono = x.mean(axis=1)
    dur = len(x) / SR
    tun = estimate_tuning(mono)
    fl = cached_flux("biz_c")
    pk, sk = band_peaks(fl["all"])
    a_prod = load_wav(SRC_DIR / "biz_a.wav")
    a_src = load_src("biz_a")
    out = {"c_start": C_START, "c_fade_in": C_FADE_IN, "c_lead_in": round(bar0 - C_START, 3), "target_lufs": TARGET_LUFS,
           "beat_s": round(beat, 5)}

    # ① 扫一遍：每条小节线之前的音量
    print("① 每条小节线之前有多静（第 30 条起）：线前 0.6 秒的平均音量、线前这一小节里最轻的 0.25 秒、这一小节的和弦")
    scan = []
    for n in range(30, g["n_barlines"]):
        t = bar0 + n * T
        if t > dur:
            break
        b = st["bars"][n - 1]
        row = {"line": n, "t": round(t, 3), "before_0.6s_db": round(rms_db(x, t - 0.6, t - 0.02), 1),
               "prev_bar_rms_db": b["rms_db"], "prev_bar_min_250ms_db": b["min_250ms_db"],
               "prev_bar_chords": b["chords"], "bars_from_start": n}
        scan.append(row)
        print(f"  第 {n:2d} 条 {t:8.3f} s：线前 0.6 秒 {row['before_0.6s_db']:6.1f} dBFS；上一小节平均 {b['rms_db']:6.1f}、"
              f"最轻的 0.25 秒 {b['min_250ms_db']:6.1f}；上一小节和弦 {b['chords'][0]}→{b['chords'][1]}"
              + ("   ← 4 小节乐句的交界" if n % 4 == 0 else ""))
    out["scan"] = scan

    # ② 候选（人工从上表和段落表里挑的；理由写在报告第 5 节）
    cands = [
        {"name": "整首用完（自然结尾）", "ref_line": 52, "end_at": C_END_FULL, "fade_out": 1.00, "last_note_from": 119.2,
         "handoff_beats": [2, 3, 4]},
        {"name": "第 48 条小节线前（第 47 小节收在主和弦后的气口）", "ref_line": 48, "end_at": 110.69, "fade_out": 0.25,
         "last_note_from": 110.14, "handoff_beats": [2, 3, 4]},
        {"name": "第 44 条小节线前（第 43 小节停在属和弦上，越来越轻）", "ref_line": 44, "end_at": 102.04, "fade_out": 0.30,
         "last_note_from": 101.77, "handoff_beats": [2, 3, 4]},
        {"name": "第 39 小节的重拍和弦之后（8 小节乐段收在主和弦上，干收）", "ref_line": 39, "end_at": 91.10, "fade_out": 0.30,
         "last_note_from": 90.54, "handoff_beats": [3, 4, 5]},
    ]
    a_dur = len(a_prod) / SR
    print(f"\nA 的成品：{a_dur:.2f} 秒，{integrated_lufs(a_prod):.2f} LUFS，真峰值 {true_peak_db(a_prod):.2f} dBTP；"
          f"开头 {A_LEAD_IN} 秒（弱起）的峰值 {sample_peak_db(a_prod[:int(A_LEAD_IN * SR)]):.1f} dBFS")
    a_head = level_curve(a_prod, 0, 1.6, 0.1)
    print("A 成品开头每 0.1 秒的音量：" + " ".join(f"{v:.1f}" for _, v in a_head))
    out["a_head_levels_100ms"] = [[t, round(v, 1)] for t, v in a_head]
    # A 的弱起里第一个响的音在文件的第几秒（50 ms 音量第一次超过 -20 dBFS）
    a_first_loud = next(t for t in np.arange(0, 1.6, 0.005) if rms_db(a_prod, t, t + 0.05) > -20.0)
    print(f"A 的弱起里第一个响的音（50 ms 音量超过 -20 dBFS）在文件 {a_first_loud:.3f} 秒处")
    out["a_first_loud_note_file_s"] = round(float(a_first_loud), 3)

    print("\n② 候选结束点")
    out["candidates"] = []
    for c in cands:
        line_t = bar0 + c["ref_line"] * T
        res = {"name": c["name"], "ref_line": c["ref_line"], "ref_line_t": round(line_t, 3), "end_at": c["end_at"],
               "fade_out": c["fade_out"], "length_s": round(c["end_at"] - C_START, 2),
               "full_bars": round((c["end_at"] - bar0) / T, 2)}
        print(f"\n—— {c['name']}：参考小节线 第 {c['ref_line']} 条 = {line_t:.3f} s；end_at {c['end_at']}，淡出 {c['fade_out']} 秒；"
              f"成品长 {res['length_s']} 秒 ——")
        a, b = line_t - 2.0, min(line_t + 2.0, dur)
        lv = level_curve(x, a, b, 0.1)
        res["levels_100ms"] = [[t, round(v, 1)] for t, v in lv]
        print(f"  小节线前后 2 秒的音量（每 0.1 秒，dBFS；从 {a:.2f} s 起）：")
        for i in range(0, len(lv), 10):
            mark = "  ← 小节线在这一行的开头" if abs(lv[i][0] - line_t) < 0.05 else ""
            print(f"    {lv[i][0]:7.2f}  " + " ".join(f"{v:6.1f}" for _, v in lv[i:i + 10]) + mark)
        ons = [(round(float(t), 3), round(float(s), 1)) for t, s in zip(pk, sk) if c["end_at"] - 2.5 <= t <= min(c["end_at"] + 0.5, dur)]
        res["onsets_near_end"] = ons
        print(f"  结束点前 2.5 秒到后 0.5 秒的起音（时间, 强度）：{ons}")
        fo_a = c["end_at"] - c["fade_out"]
        res["level_at_fade_start_db"] = round(rms_db(x, fo_a, fo_a + 0.05), 1)
        res["level_before_end_db"] = round(rms_db(x, c["end_at"] - 0.05, c["end_at"]), 1)
        res["last_notes"] = top_notes(mono, tun, c["last_note_from"], c["end_at"])
        qt, qv = quiet_point(x, c["end_at"] - 0.3, min(c["end_at"] + 0.05, dur))
        res["quietest_20ms_near_end"] = [qt, qv]
        print(f"  淡出从 {fo_a:.2f} s 开始，那里的音量 {res['level_at_fade_start_db']} dBFS；结束点前 50 ms（没淡出时）{res['level_before_end_db']} dBFS；"
              f"结束点附近最轻的 20 ms 在 {qt} s（{qv} dBFS）；最后在响的音级：{res['last_notes']}")
        prod, gain, lufs_cut = make_c(x, c["end_at"], c["fade_out"])
        res["cut_lufs"] = round(lufs_cut, 2)
        res["gain_db"] = round(gain, 2)
        res["product_true_peak"] = round(true_peak_db(prod), 2)
        print(f"  剪出来 {lufs_cut:.2f} LUFS → 调到 {TARGET_LUFS} 要 {gain:+.2f} dB，调完真峰值 {res['product_true_peak']} dBTP")
        d = len(prod) / SR
        # 结束点之前最后一个「明显的」起音（强度 > 3；更弱的多半是余音里的小波动）
        last_on = max((t for t, s in zip(pk, sk) if t < c["end_at"] - 0.02 and s > 3.0), default=float("nan"))
        res["last_onset"] = round(float(last_on), 3)

        # ③ C 放完接 A：A 的重拍放在「参考小节线之后 N 拍」
        res["handoffs"] = []
        for nb in c["handoff_beats"]:
            h = line_t + nb * beat
            a_start = h - A_LEAD_IN                          # C 原曲时间轴上，A 的文件开始放的时刻
            ta = a_start - C_START                           # C 成品时间轴
            row = {"beats_after_line": nb, "handoff_at": round(h, 3), "a_file_starts_at": round(a_start, 3),
                   "a_first_loud_note_at": round(a_start + a_first_loud, 3),
                   "c_last_onset_to_a_first_loud_s": round(a_start + a_first_loud - last_on, 2),
                   "c_last_onset_to_a_downbeat_s": round(h - last_on, 2)}
            if ta >= d - 1e-9:
                row.update({"overlap_s": 0.0, "gap_s": round(ta - d, 3), "c_level_at_a_start_db": None,
                            "mix_true_peak": None})
                txt = f"C 已经放完，中间空 {ta - d:.3f} 秒；没有重叠"
            else:
                i0 = int(round(ta * SR))
                c_tail = prod[i0:]
                m = len(c_tail)
                mix = c_tail + a_prod[:m]
                row.update({"overlap_s": round(m / SR, 3), "gap_s": 0.0,
                            "c_level_at_a_start_db": round(rms_db(prod, ta, min(ta + 0.1, d)), 1),
                            "c_src_level_at_a_start_db": round(rms_db(x, a_start, a_start + 0.1), 1),
                            "c_level_at_a_first_loud_db": round(rms_db(prod, ta + a_first_loud, min(ta + a_first_loud + 0.1, d)), 1)
                            if ta + a_first_loud < d - 0.01 else None,
                            "c_overlap_rms_db": round(rms_db(prod, ta, d), 1),
                            "a_overlap_rms_db": round(rms_db(a_prod, 0, m / SR), 1),
                            "c_alone_peak": round(sample_peak_db(c_tail), 2), "a_alone_peak": round(sample_peak_db(a_prod[:m]), 2),
                            "mix_sample_peak": round(sample_peak_db(mix), 2), "mix_true_peak": round(true_peak_db(mix), 2)})
                left = row["c_level_at_a_first_loud_db"]
                txt = (f"重叠 {m / SR:.3f} 秒；A 开始那一刻 C 还剩 {row['c_level_at_a_start_db']} dBFS（成品，之后 0.1 秒的平均；"
                       f"原曲这里是 {row['c_src_level_at_a_start_db']}）；A 第一个响的弱起音进来时 C "
                       + ("已经放完" if left is None else f"剩 {left}") + "；"
                       f"重叠段峰值：C 单独 {row['c_alone_peak']}、A 单独 {row['a_alone_peak']}、叠起来 {row['mix_sample_peak']} dBFS（真峰值 {row['mix_true_peak']} dBTP）"
                       + ("，没超 -1" if row["mix_true_peak"] < -1.0 else "，超过 -1 了！"))
            res["handoffs"].append(row)
            print(f"  A 的重拍放在线后 {nb:+d} 拍 → handoff_at {h:.3f}；A 的文件从 {a_start:.3f} s 开始放。{txt}。"
                  f"C 最后一个起音（{last_on:.3f}）到 A 第一个响的弱起音 {row['c_last_onset_to_a_first_loud_s']} 秒，到 A 的重拍 {row['c_last_onset_to_a_downbeat_s']} 秒")
        out["candidates"].append(res)

    # ④ A 放完接 C
    print("\n④ A 放完接 C（C 的第一个重拍落在 A 的 102.03 秒）")
    lead_in = bar0 - C_START
    c_file_at = A_HANDOFF - lead_in
    fa = cached_flux("biz_a")
    pa, sa = band_peaks(fa["all"])
    a_last = [(round(float(t), 3), round(float(s), 1)) for t, s in zip(pa, sa) if A_END_SRC - 2.0 <= t < A_END_SRC]
    a_tail = level_curve(a_prod, a_dur - 1.5, a_dur, 0.1)
    c_first = next(t for t in np.arange(C_START, 1.0, 0.001) if rms_db(x, t, t + 0.005) > -30.0)
    a_last_onset = a_last[-1][0] if a_last else float("nan")
    # A 最后一个「没被淡出压掉」的起音：淡出从 100.50 开始
    a_last_full = max((t for t, s in a_last if t < A_END_SRC - 0.30), default=float("nan"))
    a_below = next((t for t in np.arange(a_dur - 1.5, a_dur, 0.005) if all(
        rms_db(a_prod, u, u + 0.05) < -40.0 for u in np.arange(t, a_dur - 0.05, 0.05))), a_dur)
    res = {"c_lead_in": round(lead_in, 3), "c_file_starts_at_a_time": round(c_file_at, 3), "a_end": A_END_SRC,
           "gap_between_files_s": round(c_file_at - A_END_SRC, 3), "overlap": c_file_at < A_END_SRC,
           "c_first_sound_src": round(float(c_first), 3),
           "c_first_sound_at_a_time": round(float(c_file_at + (c_first - C_START)), 3),
           "a_last_onsets_src": a_last, "a_last_onset": a_last_onset, "a_last_onset_before_fade": a_last_full,
           "a_below_minus40_from_src": round(float(a_below + 0.85), 3),
           "a_tail_levels_100ms": [[round(t + 0.85, 2), round(v, 1)] for t, v in a_tail]}
    res["a_last_onset_to_c_first_sound_s"] = round(res["c_first_sound_at_a_time"] - a_last_onset, 2)
    res["a_last_full_onset_to_c_first_sound_s"] = round(res["c_first_sound_at_a_time"] - a_last_full, 2)
    res["a_quiet_to_c_first_sound_s"] = round(res["c_first_sound_at_a_time"] - res["a_below_minus40_from_src"], 2)
    print(f"  C 的 lead_in = {bar0:.3f} − {C_START} = {lead_in:.3f} 秒 → C 的文件在 A 时间轴的 {c_file_at:.3f} 秒开始放；"
          f"A 的成品到 {A_END_SRC} 结束 → 两个文件之间空 {c_file_at - A_END_SRC:.3f} 秒，没有重叠")
    print(f"  C 的第一个音（5 ms 音量超过 -30 dBFS）在 C 原曲 {c_first:.3f} 秒 = A 时间轴 {res['c_first_sound_at_a_time']} 秒；"
          f"C 的重拍在 A 时间轴 {A_HANDOFF}（= A 收尾小节线 {A_CLOSE_LINE} + 1.20）")
    print(f"  A 最后 2 秒的起音（A 原曲时间, 强度）：{a_last}")
    print("  A 成品最后 1.5 秒每 0.1 秒的音量（A 原曲时间）：" + " ".join(f"{t + 0.85:.2f}:{v:.1f}" for t, v in a_tail))
    print(f"  A 最后一个起音 {a_last_onset}（已经在淡出里）；淡出之前最后一个起音 {a_last_full}；A 的音量从 {res['a_below_minus40_from_src']} 起一直低于 -40 dBFS")
    print(f"  → C 的第一个音离 A 最后一个起音 {res['a_last_onset_to_c_first_sound_s']} 秒；离 A 淡出前最后一个起音 "
          f"{res['a_last_full_onset_to_c_first_sound_s']} 秒；离 A 静下来（-40 dBFS）{res['a_quiet_to_c_first_sound_s']} 秒")
    out["a_to_c"] = res

    # 参考：现有的两个接头（A→B、B→A），「上一首最后一个明显起音 → 下一首第一个响的音」各隔多久
    plan = json.loads((ROOT / "music_src" / "suno" / "edit_plan.json").read_text(encoding="utf-8"))
    pb_ = plan["biz_b"]
    b_seg, b_down, b_hand = pb_["segments"][0], pb_["downbeat"], pb_["handoff_at"]
    b_src = load_src("biz_b")
    fb = cached_flux("biz_b")
    pkb, skb = band_peaks(fb["all"])
    b_first = next(t for t in np.arange(b_seg[0], 2.0, 0.001) if rms_db(b_src, t, t + 0.005) > -30.0)
    b_first_at = A_HANDOFF - (b_down - b_seg[0]) + (b_first - b_seg[0])       # A 时间轴
    b_last = max(t for t, s in zip(pkb, skb) if t < b_seg[1] - 0.02 and s > 3.0)
    a_first_at_b = b_hand - A_LEAD_IN + a_first_loud                           # B 时间轴
    ref = {"a_to_b_from_last_onset_s": round(float(b_first_at - a_last_onset), 2),
           "a_to_b_from_last_full_onset_s": round(float(b_first_at - a_last_full), 2),
           "b_first_sound_src": round(float(b_first), 3), "b_last_strong_onset_src": round(float(b_last), 3),
           "b_to_a_s": round(float(a_first_at_b - b_last), 2)}
    out["existing_joins"] = ref
    print(f"\n  参考，现有接头：A→B：B 的第一个音（B 原曲 {b_first:.3f} 秒）离 A 最后一个起音 {ref['a_to_b_from_last_onset_s']} 秒、"
          f"离 A 淡出前最后一个起音 {ref['a_to_b_from_last_full_onset_s']} 秒；"
          f"B→A：B 最后一个明显的起音（B 原曲 {b_last:.3f} 秒）到 A 第一个响的音 {ref['b_to_a_s']} 秒")

    # ⑤ 两首接头处的和声
    tun_a = estimate_tuning(a_src.mean(axis=1))
    am = a_src.mean(axis=1)
    notes = {"a_end_98.4_100.8": top_notes(am, tun_a, 98.4, 100.8), "a_first_bar_2.43_4.83": top_notes(am, tun_a, 2.43, 4.83),
             "a_pickup_0.85_2.43": top_notes(am, tun_a, 0.85, 2.43),
             "c_pickup_0.41_0.56": top_notes(mono, tun, 0.41, 0.56), "c_first_bar": top_notes(mono, tun, bar0, bar0 + T),
             "c_last_bar_118.22_120.5": top_notes(mono, tun, 118.223, 120.5)}
    # 几个候选结束点上最后那几个音各是什么音
    notes.update({"c_bar47_beat3_110.15_110.45": top_notes(mono, tun, 110.15, 110.45),
                  "c_bar47_beat4_110.72_111.05": top_notes(mono, tun, 110.72, 111.05),
                  "c_bar43_last_101.50_102.03": top_notes(mono, tun, 101.50, 102.03),
                  "c_bar39_chord_90.55_91.10": top_notes(mono, tun, 90.55, 91.10),
                  "c_last_note_119.38_120.0": top_notes(mono, tun, 119.38, 120.0)})
    out["harmony_at_joins"] = notes
    print("\n⑤ 接头处最强的音级（括号里是相对强度）")
    for k, v in notes.items():
        print(f"  {k}: {v}")
    save_json("f1_endings.json", out)
    return 0


if __name__ == "__main__":
    sys.exit(main())
