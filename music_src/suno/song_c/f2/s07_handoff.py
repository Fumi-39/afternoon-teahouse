"""第 7 步：两首歌怎么接。按建议的剪法把 C「在内存里」剪出来（不写任何文件），和 A 的成品叠在一起量。

- C 放完接 A：A 的文件在「handoff_at − 1.58」那一刻开始放。量那一刻 C 还剩多响、两者叠在一起的峰值。
- A 放完接 C：C 的第一个重拍落在 A 收尾小节线之后 1.20 秒（A 时间轴上的 102.03 秒）。量 C 的文件什么时候开始、和 A 有没有重叠、两边的音隔多久。

剪法和 build_suno.py 完全一样：直接调用它的 render_song（只在内存里算，不写文件；不调用 make / main）。
响度用自己写的 BS.1770 算法量（common.py），先拿已有的成品 biz_a.wav（-16.0）、biz_b.wav（-16.5）对一下表。
A 的成品用的是 music_src/out/suno/biz_a.wav（剪好、调好响度的无损版，和 public/samples 里的 MP3 是同一份声音）。

用法：python music_src/suno/song_c/f2/s07_handoff.py   → f2_handoff.json
"""
import json
import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
sys.path.insert(0, str(Path(__file__).resolve().parents[2]))       # music_src/suno，为了 import build_suno
import common as C  # noqa: E402
import build_suno as B  # noqa: E402  （只用 render_song、n；不调用会写文件的函数）

SR = C.SR
A_LEAD_IN = 1.58            # A 的文件开始到 A 第一个重拍
A_CLOSE_LINE = 100.83       # A 收尾的小节线（A 原曲时间）
A_END = 100.80              # A 的成品用到原曲的这里
A_START = 0.85
A_HANDOFF = 102.03          # A 的 handoff_at
MAX_TRUE_PEAK = -1.5        # 和 build_suno.py 一样

# 建议的 C 的剪法（时间都是 C 原曲里的秒数）。改这里就能重算。
C_START, C_FADE_IN = 0.37, 0.03
ENDINGS = [
    # 名字, 结束在哪, 淡出多长, 收尾的小节线, 这条线之后几拍让 A 的重拍落下（候选）
    ("全曲用完", 121.00, 1.00, "last", (2, 3, 4)),
    ("第 48 条小节线前", 111.08, 0.25, 48, (2, 3, 4)),
    ("第 40 条小节线前", 92.81, 0.15, 40, (2, 3, 4)),
]


def peak_db(x: np.ndarray) -> float:
    return float(C.db_amp(np.max(np.abs(x)))) if len(x) else float("-inf")


def win_db(x: np.ndarray, i: int, sec: float) -> float:
    """从第 i 个采样起 sec 秒的 RMS（dBFS）。超出部分当成没有声音。"""
    seg = x[max(i, 0):max(i, 0) + int(round(sec * SR))]
    return float(C.db_pow(np.mean(seg ** 2))) if len(seg) else float("-inf")


def main() -> int:
    g = C.final_grid()
    bar0, bar, beat = g["bar0"], g["bar"], g["beat"]
    downbeat = round(bar0, 2)
    src_c = C.load("biz_c")
    out = {"c_start": C_START, "c_fade_in": C_FADE_IN, "downbeat": downbeat, "lead_in_c": round(downbeat - C_START, 3), "endings": []}

    # ---- 对表：我的响度算法 vs 成品上已知的数 ----
    plan_all = json.loads(B.PLAN.read_text(encoding="utf-8"))
    print("== 对表：用自己的算法量已有的成品（应该是 A -16.0、B -16.5，那两个数是 ffmpeg 在 MP3 上量的）==")
    a_prod = C.load("biz_a.wav")
    b_prod = C.load("biz_b.wav")
    la, lb = C.lufs_integrated(a_prod), C.lufs_integrated(b_prod)
    print(f"  biz_a.wav：{la:.2f} LUFS，真峰值 {C.true_peak_db(a_prod):.2f} dBTP，长 {len(a_prod) / SR:.3f} 秒")
    print(f"  biz_b.wav：{lb:.2f} LUFS，真峰值 {C.true_peak_db(b_prod):.2f} dBTP，长 {len(b_prod) / SR:.3f} 秒")
    out["calib"] = {"biz_a_lufs": la, "biz_b_lufs": lb}
    assert abs(len(a_prod) / SR - (A_END - A_START)) < 0.002, "biz_a.wav 的长度和 edit_plan.json 对不上"
    pa = plan_all["biz_a"]
    assert pa["segments"] == [[A_START, A_END]] and pa["downbeat"] == 2.43 and pa["handoff_at"] == A_HANDOFF, "edit_plan.json 里 A 的数变了，这个脚本顶上的常数要跟着改"

    # A 的成品开头：一开始就有声音吗
    ta, ra, _ = C.level_curve(a_prod, 0.01)
    first_a = float(ta[np.where(ra > -40.0)[0][0]])
    print(f"  A 的成品开头：前 0.1 秒 {win_db(a_prod, 0, 0.1):.1f} dBFS，前 0.5 秒 {win_db(a_prod, 0, 0.5):.1f} dBFS，第一次高于 -40 dBFS 在 {first_a:.2f} 秒；"
          f"前 1.58 秒（弱起）的峰值 {peak_db(a_prod[:B.n(A_LEAD_IN)]):.1f} dBFS，RMS {win_db(a_prod, 0, A_LEAD_IN):.1f} dBFS")
    out["a_first_above_m40"] = first_a

    # ---- 各种结束法 ----
    dur_c = len(src_c) / SR
    last_line = bar0 + int(np.floor((dur_c - bar0) / bar)) * bar
    endings_json = C.read_json("f2_endings.json")["candidates"]
    for name, end_at, fade_out, line_k, n_beats in ENDINGS:
        line = last_line if line_k == "last" else bar0 + line_k * bar
        plan = {"mode": "song", "segments": [[C_START, end_at]], "fade_in": C_FADE_IN, "fade_out": fade_out,
                "downbeat": downbeat, "handoff_at": line + 2 * beat}
        x, meta = B.render_song(src_c, plan)
        lufs = C.lufs_integrated(x)
        tp = C.true_peak_db(x)
        lr = C.loudness_range(x)
        print(f"\n== {name}：用 {C_START}～{end_at} 秒，淡入 {C_FADE_IN}，淡出 {fade_out}；长 {meta['duration']:.2f} 秒，lead_in {meta['lead_in']:.3f} ==")
        print(f"  剪好以后（还没调音量）：{lufs:.2f} LUFS，真峰值 {tp:.2f} dBTP，短时响度 10%～95%：{lr['p10']:.1f}～{lr['p95']:.1f}（差 {lr['lra']:.1f}），短时最大 {lr['max_short']:.1f}")
        # 检查工具（verify/run_verify.py 的 6.5）要求：留气口的接法里，下一首文件最开头 5 毫秒的峰值要低于 -45 dBFS
        head5 = peak_db(x[:B.n(0.005)])
        tail5 = peak_db(x[-B.n(0.005):])
        print(f"  文件最开头 5 毫秒的峰值 {head5:.1f} dBFS，最后 5 毫秒的峰值 {tail5:.1f} dBFS（调音量之前；检查工具要求开头低于 -45）")
        row = {"name": name, "end_at": end_at, "fade_out": fade_out, "close_line": round(line, 3), "duration": meta["duration"],
               "lufs_raw": lufs, "true_peak_raw": tp, "lra": lr["lra"], "head_5ms_peak": head5, "tail_5ms_peak": tail5, "targets": {}}
        # 最后一个音：用 s06 量的。全曲用完时是最后一个起音；中间的候选用「最后一个音量的山峰」（起音轻的音频谱通量抓不到）
        cand = next(c for c in endings_json if abs(c["line"] - line) < 0.02)
        last_on = float(cand.get("last_level_peak", cand["last_onset"]))
        # 成品（调音量之前）最后一次高于 -45 dBFS 是什么时候（检查工具把 -45 以下当作「静了」）
        tp10, rp10, _ = C.level_curve(x, 0.01)
        t_quiet = float(tp10[np.where(rp10 > -45.0)[0][-1]] + 0.01) + C_START
        print(f"  最后一个音在 {last_on:.2f} 秒；成品从 {t_quiet:.2f} 秒（原曲时间）起一直低于 -45 dBFS")
        row["quiet_from"] = round(t_quiet, 3)
        for target in (-16.0, -16.5):
            gain = min(target - lufs, MAX_TRUE_PEAK - tp)
            xg = x * 10 ** (gain / 20)
            print(f"  目标 {target} LUFS：增益 {gain:+.2f} dB，调完真峰值 {tp + gain:.2f} dBTP，短时最大 {lr['max_short'] + gain:.1f} LUFS")
            hand = []
            for nb in n_beats:
                h = line + nb * beat                         # A 的重拍落在 C 原曲时间轴的这里
                t_a = h - A_LEAD_IN                          # A 的文件从这里开始放（C 原曲时间）
                i_a = B.n(t_a - C_START)                     # 在 C 成品里的采样位置
                overlap = max(0.0, end_at - t_a)
                raw50 = C.rms_db(src_c, t_a, t_a + 0.05)
                raw250 = C.rms_db(src_c, t_a, t_a + 0.25)
                prod50 = win_db(xg, i_a, 0.05) if i_a < len(xg) else float("-inf")
                prod250 = win_db(xg, i_a, 0.25) if i_a < len(xg) else float("-inf")
                # 叠在一起：C 成品的尾巴 + A 成品的开头
                n_ov = max(0, len(xg) - i_a)
                mix = a_prod[:n_ov + B.n(3.0)].copy()
                if n_ov > 0:
                    mix[:n_ov] += xg[i_a:]
                pk_mix = peak_db(mix[:max(n_ov, 1)])
                tp_mix = C.true_peak_db(mix[:max(n_ov, 4800)]) if n_ov > 0 else float("-inf")
                pk_a = peak_db(a_prod[:max(n_ov, 1)])
                r = {"beats": nb, "handoff_at": round(h, 2), "a_file_start": round(t_a, 3), "overlap": round(overlap, 3),
                     "c_raw_db_50ms": raw50, "c_raw_db_250ms": raw250, "c_prod_db_50ms": prod50, "c_prod_db_250ms": prod250,
                     "mix_peak_db": pk_mix, "mix_true_peak_db": tp_mix, "a_alone_peak_db": pk_a,
                     "last_note_to_a_first_sound": round(t_a + first_a - last_on, 3), "last_note_to_a_downbeat": round(h - last_on, 3),
                     "gap_after_c_end": round(t_a - end_at, 3), "quiet_to_a_first_sound": round(t_a + first_a - t_quiet, 3)}
                hand.append(r)
                if target == -16.0:
                    tail_txt = (f"C 最后一个音（{last_on:.2f}）到 A 的第一个音 {r['last_note_to_a_first_sound']:.2f} 秒，到 A 的重拍 {r['last_note_to_a_downbeat']:.2f} 秒；"
                                f"C 静下来（低于 -45）到 A 的第一个音 {r['quiet_to_a_first_sound']:+.2f} 秒（负数 = A 进来时 C 还没静）")
                    if overlap > 0:
                        print(f"    线后 {nb} 拍：handoff_at {h:.2f}；A 的文件从 {t_a:.2f} 秒开始放，那一刻 C 原曲 {raw50:.1f} dBFS（50 毫秒）/ {raw250:.1f}（250 毫秒），"
                              f"C 成品（调过音量、淡出中）{prod50:.1f} / {prod250:.1f} dBFS；重叠 {overlap:.2f} 秒，叠在一起的峰值 {pk_mix:.1f} dBFS（真峰值 {tp_mix:.1f}），"
                              f"同一段只有 A 时 {pk_a:.1f}；{tail_txt}")
                    else:
                        print(f"    线后 {nb} 拍：handoff_at {h:.2f}；A 的文件从 {t_a:.2f} 秒开始放，C 已经放完（中间空 {t_a - end_at:.2f} 秒），不重叠；{tail_txt}")
            # 另一种算法：C 完全放完的那一刻 A 正好开始（旧 B 用的办法）
            h = end_at + A_LEAD_IN
            hand.append({"beats": round((h - line) / beat, 2), "handoff_at": round(h, 2), "a_file_start": round(end_at, 3), "overlap": 0.0,
                         "last_note_to_a_first_sound": round(end_at + first_a - last_on, 3), "last_note_to_a_downbeat": round(h - last_on, 3),
                         "gap_after_c_end": 0.0, "rule": "C 放完的那一刻 A 开始（旧 B 的办法）"})
            if target == -16.0:
                print(f"    旧 B 的办法（C 放完的那一刻 A 开始）：handoff_at {h:.2f} = 线后 {(h - line) / beat:.2f} 拍（不在 C 的拍子上）；"
                      f"C 最后一个音到 A 的第一个音 {end_at + first_a - last_on:.2f} 秒，到 A 的重拍 {h - last_on:.2f} 秒；"
                      f"C 静下来到 A 的第一个音 {end_at + first_a - t_quiet:+.2f} 秒")
            row["targets"][str(target)] = {"gain_db": gain, "true_peak": tp + gain, "handoffs": hand}
        row["last_onset"] = round(last_on, 3)
        out["endings"].append(row)

    # ---- A 放完接 C ----
    print("\n== A 放完接 C ==")
    src_a = C.load("biz_a")
    FAa = C.features("biz_a")
    ota, _ = C.onset_times(FAa["on"], "all")
    a_last_on = float(ota[ota < A_END - 0.05][-1])
    t10, r10, _ = C.level_curve(src_a, 0.01)
    # A 最后一个「听得出来的音」：结束前 2 秒里，10 毫秒音量最后一次比前 80 毫秒高出 6 dB 以上的地方
    i0, i1 = int(round((A_END - 3.0) / 0.01)), int(round(A_END / 0.01))
    rises = [i for i in range(i0, i1) if r10[i] - r10[i - 8:i].min() > 6.0 and r10[i] > -35.0]
    a_last_rise = float(t10[rises[-1]]) if rises else float("nan")
    print(f"  A 原曲：结束前最后一个起音（频谱通量）在 {a_last_on:.2f} 秒；最后一次音量明显抬起在 {a_last_rise:.2f} 秒；A 的成品到 {A_END} 秒结束（最后 0.30 秒淡出）")
    print("  A 原曲最后 2 秒每 0.25 秒的音量：" + " ".join(f"{C.rms_db(src_a, a, a + 0.25):.1f}" for a in np.arange(A_END - 2.0, A_END - 1e-9, 0.25)))
    i_a = int(round((A_END - 0.7) / 0.01))
    print(f"  A 原曲 {A_END - 0.7:.2f}～{A_END} 秒每 10 毫秒的音量：" + " ".join(f"{v:.0f}" for v in r10[i_a:i_a + 70]))
    ta_p, ra_p, _ = C.level_curve(a_prod, 0.01)
    a_quiet = float(ta_p[np.where(ra_p > -45.0)[0][-1]] + 0.01) + A_START
    print(f"  A 的成品（淡出以后）从 {a_quiet:.2f} 秒（A 原曲时间）起一直低于 -45 dBFS")
    out["a_quiet_from"] = a_quiet
    pickup = 0.41                                                   # C 弱起的第一个音（s03 / s04 量的）
    for label, start in (("建议的起点", C_START), ("如果从文件第 0 秒放起（保留开头的沙沙声）", 0.0)):
        lead = downbeat - start
        t_file = A_HANDOFF - lead                                   # C 的文件开始放（A 原曲时间）
        t_first = A_HANDOFF - (downbeat - max(pickup, start))        # C 第一个音（弱起）
        print(f"  {label}（C 从 {start} 秒起，lead_in {lead:.2f}）：C 的文件在 A 时间轴的 {t_file:.2f} 秒开始放，比 A 结束（{A_END}）晚 {t_file - A_END:.2f} 秒"
              f"{'，不重叠' if t_file >= A_END else '，重叠 %.2f 秒' % (A_END - t_file)}；"
              f"C 的弱起在 {t_first:.2f} 秒，重拍在 {A_HANDOFF} 秒；A 最后一个起音到 C 的弱起 {t_first - a_last_on:.2f} 秒，到 C 的重拍 {A_HANDOFF - a_last_on:.2f} 秒；"
              f"A 静下来（低于 -45）到 C 的弱起 {t_first - a_quiet:.2f} 秒")
        out[f"a_to_c_start_{start}"] = {"c_file_start_on_a": round(t_file, 3), "gap_after_a_end": round(t_file - A_END, 3),
                                         "c_pickup_on_a": round(t_first, 3), "a_last_onset": round(a_last_on, 3),
                                         "a_last_onset_to_c_pickup": round(t_first - a_last_on, 3),
                                         "a_last_onset_to_c_downbeat": round(A_HANDOFF - a_last_on, 3),
                                         "a_quiet_to_c_pickup": round(t_first - a_quiet, 3)}
    out["a_last_onset"], out["a_last_rise"] = a_last_on, a_last_rise
    # 对照：A 接旧 B（盲听 G4 说「正好」的那一种）时，这几个数是多少
    b_first = A_HANDOFF - 0.40
    print(f"  对照：A 接旧 B（lead_in 0.40，盲听说「正好」）：B 的文件在 {b_first:.2f} 秒开始，比 A 结束晚 {b_first - A_END:.2f} 秒；"
          f"A 最后一个起音到 B 的文件开头 {b_first - a_last_on:.2f} 秒，A 静下来到 B 的文件开头 {b_first - a_quiet:.2f} 秒。"
          f"盲听里「偏长」的 3 拍、4 拍，这两个数各再加 0.60、1.20 秒")
    out["a_to_b_ref"] = {"b_file_start_on_a": b_first, "a_last_onset_to_b": round(b_first - a_last_on, 3), "a_quiet_to_b": round(b_first - a_quiet, 3)}
    # 对照：旧 B 接 A（盲听 G3 满分的那一种：B 淡完的那一刻 A 开始）
    pb = plan_all["biz_b"]
    b_start, b_end = pb["segments"][0]
    assert abs(pb["handoff_at"] - A_LEAD_IN - b_end) < 1e-6, "edit_plan.json 里旧 B 的接法变了"
    tb_p, rb_p, _ = C.level_curve(b_prod, 0.01)
    b_quiet = float(tb_p[np.where(rb_p > -45.0)[0][-1]] + 0.01) + b_start
    b_long = 119.29          # 旧 B 最后那个长音从这里开始（edit_plan.json 的说明里写的，不是我量的）
    print(f"  对照：旧 B 接 A（盲听满分）：B 的成品从 {b_quiet:.2f} 秒（B 原曲时间）起低于 -45 dBFS，A 的文件在 {b_end} 秒开始；"
          f"B 静下来到 A 的第一个音 {b_end + first_a - b_quiet:+.2f} 秒；B 最后的长音（{b_long} 秒起，计划里写的）到 A 的第一个音 {b_end + first_a - b_long:.2f} 秒")
    out["b_to_a_ref"] = {"b_quiet_from": b_quiet, "quiet_to_a_first_sound": round(b_end + first_a - b_quiet, 3),
                         "long_note_to_a_first_sound": round(b_end + first_a - b_long, 3)}

    C.write_json("f2_handoff.json", out)
    return 0


if __name__ == "__main__":
    sys.exit(main())
