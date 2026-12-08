"""核对四：把几种剪法在内存里剪出来，照播放器的算法和 A 接上，看两个交接处的时间关系和音量。

用法：python music_src/suno/song_c/check/ck04_handoff.py
只读原曲和已有的成品（biz_a.wav、biz_b.wav）；不写任何成品。结果打印出来，并写到 music_src/out/suno/song_c/ck_handoff.json。

做的事：
  ① 先拿现有的 A→B、B→A 练手：我照检查工具 6.x 的算法独立写的「换歌前后 12 秒按 100 毫秒一格量」，
     量出来的静音长度要和检查工具自己记的一样（A→B 1.0 秒、B→A 0.4 秒），才能拿来量 C。
  ② 中途结束的几个候选：淡出要多长，收尾才不算「太急」（检查工具 6.5：最后 fade_out+0.2 秒里相邻两个 100 毫秒最多降 30 dB）。
  ③ 每种剪法：用 build_suno.render_song 在内存里剪（它不写文件），和我自己的剪法逐点对一遍；
     量响度、真峰值、头尾 5 毫秒；C→A、A→C 两个方向各叠一遍。
"""
import json
import sys

import numpy as np

import ck_common as c

sys.path.insert(0, str(c.ROOT / "music_src" / "suno"))
import build_suno  # noqa: E402  只用 render_song（纯计算，不写文件）

ANCHOR, BAR = 0.563, 2.30699
BEAT = BAR / 4
LINE52 = ANCHOR + 52 * BAR
A_LEAD, A_HANDOFF_AT, A_START, A_END, A_FADE = 1.58, 102.03, 0.85, 100.80, 0.30
B_LEAD, B_HANDOFF_AT, B_START, B_FADE = 0.40, 123.25, 0.10, 2.38
TARGET = -16.4
SIL = -45.0


def beats_after(line: float, k: float) -> float:
    return round(line + k * BEAT, 3)


def line(k: int) -> float:
    return ANCHOR + k * BAR


OPTIONS = [
    {"id": "1", "name": "整首用完，A 紧接着进（收尾线后 3 拍，两个文件正好首尾相接）",
     "segments": [[0.370, 120.677]], "fade_in": 0.030, "fade_out": 0.677, "downbeat": 0.563, "handoff_at": beats_after(LINE52, 3)},
    {"id": "2", "name": "整首用完，多留一拍（收尾线后 4 拍）",
     "segments": [[0.370, 121.000]], "fade_in": 0.030, "fade_out": 1.000, "downbeat": 0.563, "handoff_at": beats_after(LINE52, 4)},
    {"id": "3", "name": "停在第 48 条线之前的主音上（不要尾声）",
     "segments": [[0.370, 110.690]], "fade_in": 0.030, "fade_out": 0.500, "downbeat": 0.563, "handoff_at": beats_after(line(48), 3)},
    {"id": "4", "name": "停在第 40 条线之前（最短）",
     "segments": [[0.370, 92.810]], "fade_in": 0.030, "fade_out": 0.300, "downbeat": 0.563, "handoff_at": beats_after(line(40), 3)},
    # ---- 下面几个不是推荐的剪法，是拿来对照的
    {"id": "对照甲乙", "name": "两位分析员推荐的原样（到 121.00、淡出 1.00、收尾线后 3 拍 122.26，和 A 重叠 0.32 秒）",
     "segments": [[0.380, 121.000]], "fade_in": 0.020, "fade_out": 1.000, "downbeat": 0.567, "handoff_at": 122.260},
    {"id": "对照2拍", "name": "整首用完，收尾线后 2 拍（两位都列为备选）",
     "segments": [[0.370, 121.000]], "fade_in": 0.030, "fade_out": 1.000, "downbeat": 0.563, "handoff_at": beats_after(LINE52, 2)},
    {"id": "备选3b", "name": "停在第 48 条线之前，带上第 4 拍那个和弦（分析员乙的候选）",
     "segments": [[0.370, 111.080]], "fade_in": 0.030, "fade_out": 0.330, "downbeat": 0.563, "handoff_at": beats_after(line(48), 3)},
    {"id": "备选4b", "name": "停在第 39 小节重拍的和弦上（分析员甲的候选，淡出加长）",
     "segments": [[0.370, 91.100]], "fade_in": 0.030, "fade_out": 0.500, "downbeat": 0.563, "handoff_at": beats_after(line(39), 5)},
]


def tail_fall(xo: np.ndarray, span: float) -> tuple:
    """检查工具 6.5 的量法（独立再写一遍）：最后 span 秒里相邻两个 100 毫秒最多降多少 dB"""
    w = c.n(0.1)
    m = min(len(xo), c.n(span) + w)
    seg = np.concatenate([xo[len(xo) - m:], np.zeros((w, xo.shape[1]))])
    cs = np.concatenate([[0.0], np.cumsum(np.mean(np.square(seg), axis=1))])
    lv = np.maximum(c.pdb((cs[w:] - cs[:-w]) / w), -99.0)
    up, lo = lv[:m - w + 1], lv[w:m + 1]
    drop = np.where(up >= SIL, up - lo, 0.0)
    k = int(np.argmax(drop))
    return float(drop[k]), float(up[k]), float(lo[k])


def frames(x: np.ndarray) -> np.ndarray:
    m = c.n(0.1)
    k = len(x) // m
    return np.maximum(c.pdb(np.mean(np.square(x[:k * m]).reshape(k, m, -1), axis=(1, 2))), -99.0)


def join(prev: np.ndarray, nxt: np.ndarray, h: float, lead: float, prev_fade: float) -> dict:
    """照检查工具 check_handoff 的算法叠一遍（用的是无损的剪法，不是 MP3 解码后的，所以读数会差一点点）。
    prev、nxt：两首的成品；h：上一首的 handoff（按它自己的文件时间）；lead：下一首的 lead_in。"""
    start = h - lead
    off = int(round(start * c.SR))
    overlap_n = len(prev) - off
    breath = overlap_n <= 0
    a, b = c.n(h - 6.0), c.n(h + 6.0)
    solo_p, solo_n = np.zeros((b - a, 2)), np.zeros((b - a, 2))
    pa, pe = max(a, 0), min(b, len(prev))
    if pe > pa:
        solo_p[pa - a:pe - a] = prev[pa:pe]
    ns, ne = max(a, off), min(b, off + len(nxt))
    if ne > ns:
        solo_n[ns - a:ne - a] = nxt[ns - off:ne - off]
    mix = solo_p + solo_n
    lm, lp, ln = frames(mix), frames(solo_p), frames(solo_n)
    quiet = lm < SIL
    ch = np.diff(np.concatenate([[0], quiet.astype(np.int8), [0]]))
    qs, qe = np.flatnonzero(ch == 1), np.flatnonzero(ch == -1)
    longest = float((qe - qs).max() * 0.1) if len(qs) else 0.0
    q_at = float(qs[int(np.argmax(qe - qs))] * 0.1 - 6.0) if len(qs) else 0.0
    out = {"start": start, "overlap_s": overlap_n / c.SR, "breath": breath, "silence_s": longest, "silence_from": q_at,
           "lm": lm.tolist()}
    # 重叠部分的峰值
    o0, o1 = max(off, a) - a, max(min(len(prev), b) - a, 0)
    if o1 > o0:
        ov = mix[max(0, o0 - c.n(0.05)):o1 + c.n(0.05)]
        out["overlap_peak"] = c.peak_db(ov)
        out["overlap_tp"] = c.true_peak(ov)
        out["overlap_prev_level"] = c.level(solo_p[o0:o1])
        out["overlap_next_level"] = c.level(solo_n[o0:o1])
    # 6.5：突变
    centre = len(lm) // 2
    step = c.n(0.1)
    pw_p, pw_n = 10.0 ** (lp / 10.0), 10.0 ** (ln / 10.0)
    drop, up, lo = tail_fall(prev, prev_fade + 0.2)
    tail_ok = drop <= 30.0
    tail_from = len(prev) - c.n(prev_fade + 0.2)
    entry_peak = c.peak_db(nxt[:c.n(0.005)])
    odd, normal, expected = [], [], []
    for k in range(len(lm) - 1):
        delta = lm[k + 1] - lm[k]
        if abs(delta) <= 12.0 or max(lm[k], lm[k + 1]) < SIL:
            continue
        when = (k + 1 - centre) * 0.1
        if delta > 0 and centre - 1 <= k + 1 <= centre + 1:
            expected.append(f"{delta:+.1f} dB（{when:+.1f} 秒）")
            continue
        sign = 1.0 if delta > 0 else -1.0
        by_prev = sign * (pw_p[k + 1] - pw_p[k]) >= sign * (pw_n[k + 1] - pw_n[k])
        edge = a + (k + 1) * step
        if breath and by_prev and delta < 0 and edge - step >= tail_from and tail_ok:
            normal.append(f"{delta:+.1f} dB（{when:+.1f} 秒，上一首收尾）")
        elif breath and (not by_prev) and delta > 0 and edge - off < c.n(0.5) and ln[k] < SIL and entry_peak <= SIL:
            normal.append(f"{delta:+.1f} dB（{when:+.1f} 秒，下一首从静音里进来）")
        else:
            odd.append(f"{delta:+.1f} dB（{when:+.1f} 秒，{'上一首' if by_prev else '下一首'}的变化）")
    if breath and not tail_ok:
        odd.append(f"上一首收尾太急（100 毫秒里 {up:.1f} → {lo:.1f} dBFS，降 {drop:.1f} dB）")
    out.update(tail_drop=drop, tail_up=up, tail_lo=lo, odd=odd, normal=normal, expected=expected, entry_peak=entry_peak)
    return out


def quiet_from(x: np.ndarray, thr: float = SIL) -> float:
    """成品从文件的第几秒起一直低于 thr（5 毫秒一格）"""
    t, lv = c.blocks(x, max(0.0, len(x) / c.SR - 6.0), len(x) / c.SR, 0.005)
    above = np.flatnonzero(lv >= thr)
    return float(t[above[-1]] + 0.005) if len(above) else float(t[0])


def first_sound(x: np.ndarray, thr: float) -> float:
    t, lv = c.blocks(x, 0.0, 3.0, 0.005)
    ok = lv > thr
    for i in range(len(ok) - 1):
        if ok[i] and ok[i + 1]:
            return float(t[i])
    return float("nan")


def verdict(j: dict, cgrid_err_ms: float | None = None) -> str:
    """照检查工具的门槛说一句过不过（6.1 气口 / 小节线、6.3 峰值、6.4 静音、6.5 突变）"""
    bad = []
    if j["breath"]:
        if -j["overlap_s"] > 1.2:
            bad.append(f"6.1 气口 {-j['overlap_s']:.2f} 秒 > 1.2")
    elif cgrid_err_ms is not None and abs(cgrid_err_ms) > 20.0:
        bad.append(f"6.1 两首重叠 {j['overlap_s']:.3f} 秒，按「重叠」查：下一首的正拍离上一首最近的小节线 {cgrid_err_ms:+.0f} 毫秒（门槛 20）")
    if "overlap_tp" in j and max(j["overlap_peak"], j["overlap_tp"]) > -1.0:
        bad.append("6.3 重叠峰值超过 -1 dBFS")
    if j["silence_s"] > 1.2 + 1e-9:
        bad.append(f"6.4 静音 {j['silence_s']:.1f} 秒 > 1.2")
    if j["odd"]:
        bad.append("6.5 " + "；".join(j["odd"]))
    return "按现在的检查工具估计能过" if not bad else "按现在的检查工具估计过不了：" + "；".join(bad)


def main() -> None:
    src = c.load("biz_c_src")
    a = c.load("biz_a")
    b = c.load("biz_b")
    res = {"options": []}
    a_h = A_HANDOFF_AT - A_START                     # A 的 handoff（文件时间）101.18
    a_first45, a_first30, a_loud = first_sound(a, -45.0), first_sound(a, -30.0), first_sound(a, -20.0)
    a_quiet = quiet_from(a) + A_START                # 原曲时间
    print(f"A 成品：长 {len(a) / c.SR:.3f} 秒；开头第一次高于 -45 dBFS 在文件 {a_first45:.3f} 秒，高于 -30 在 {a_first30:.3f} 秒，高于 -20 在 {a_loud:.3f} 秒；"
          f"结尾从原曲 {a_quiet:.3f} 秒起一直低于 -45 dBFS")

    print("\n==== ① 练手：现有的 A→B、B→A（检查工具自己记的是：A→B 气口 0.83 秒、静音 1.0 秒；B→A 气口 0、静音 0.4 秒）====")
    j = join(a, b, a_h, B_LEAD, A_FADE)
    print(f"  A→B：B 的文件在 A 的第 {j['start']:.3f} 秒开始，气口 {-j['overlap_s']:.3f} 秒，静音 {j['silence_s']:.1f} 秒（从换歌点 {j['silence_from']:+.1f} 秒起）；"
          f"A 收尾最多降 {j['tail_drop']:.1f} dB；{verdict(j)}")
    res["a_to_b"] = j
    j = join(b, a, B_HANDOFF_AT - B_START, A_LEAD, B_FADE)
    print(f"  B→A：A 的文件在 B 的第 {j['start']:.3f} 秒开始，气口 {-j['overlap_s']:.3f} 秒，静音 {j['silence_s']:.1f} 秒（从换歌点 {j['silence_from']:+.1f} 秒起）；"
          f"B 收尾最多降 {j['tail_drop']:.1f} dB；{verdict(j)}")
    res["b_to_a"] = j
    b_quiet = quiet_from(b)
    print(f"  B 成品从文件 {b_quiet:.3f} 秒起一直低于 -45 dBFS（文件长 {len(b) / c.SR:.3f}）→ B 静下来到 A 第一次高于 -45：{len(b) / c.SR + a_first45 - b_quiet:.2f} 秒")

    print("\n==== ② 中途结束的候选：淡出多长，收尾才不算太急（上限 30 dB）====")
    g0 = 10 ** ((TARGET - c.lufs(src[c.n(0.37):c.n(121.0)])) / 20)
    for end, note in ((110.690, "第 3 拍的 G 在 110.146 起音"), (111.080, "第 4 拍的和弦在 110.716 起音"), (102.040, "最后一个音 101.781"),
                      (92.810, "最后一个音 92.565"), (91.100, "和弦在 90.543 起音"), (121.000, "最后一个音 119.372"), (120.677, "最后一个音 119.372")):
        cells = []
        for fo in (0.15, 0.20, 0.25, 0.30, 0.35, 0.40, 0.50, 0.60, 0.70, 1.00):
            y = c.render(src, end - 6.0, end, 0.0, fo) * g0
            d, up, lo = tail_fall(y, fo + 0.2)
            cells.append(f"{fo:.2f}:{d:4.1f}{'✓' if d <= 30 else '✗'}")
        print(f"  结束 {end:8.3f}（{note}）  淡出长度:最多降多少 dB   " + "  ".join(cells))

    print("\n==== ③ 每种剪法 ====")
    c_onsets_t, c_onsets_h = c.peaks_of(c.step_curve(src), 0.001, 4.0, 0.04)
    for opt in OPTIONS:
        plan = {"mode": "song", **{k: opt[k] for k in ("segments", "fade_in", "fade_out", "downbeat", "handoff_at")}}
        (st, en), fi, fo = plan["segments"][0], plan["fade_in"], plan["fade_out"]
        x, meta = build_suno.render_song(src, plan)                 # 剪辑脚本自己的算法（内存里）
        mine = c.render(src, st, en, fi, fo)
        same = float(np.abs(x - mine).max())
        l0, tp0 = c.lufs(x), c.true_peak(x)
        g = TARGET - l0
        xg = x * 10 ** (g / 20)
        print(f"\n---- 剪法 {opt['id']}：{opt['name']} ----")
        print(f"  segments {plan['segments']}，fade_in {fi}，fade_out {fo}，downbeat {plan['downbeat']}，handoff_at {plan['handoff_at']}")
        print(f"  剪辑脚本推出来：duration {meta['duration']}，lead_in {meta['lead_in']}，handoff {meta['handoff']}（脚本里的防呆检查都过了）；和我自己剪的逐点最大差 {same:.1e}")
        print(f"  响度 {l0:.2f} LUFS、真峰值 {tp0:.2f} dBTP → 调到 {TARGET} 要 {g:+.2f} dB，真峰值变成 {tp0 + g:.2f} dBTP")
        m5, m1 = c.n(0.005), c.n(0.001)
        print(f"  头 5 毫秒：音量 {c.level(xg[:m5]):.1f}、最靠边 1 毫秒峰值 {c.peak_db(xg[:m1]):.1f} dBFS（要 ≤ -40 / ≤ -45）；"
              f"尾 5 毫秒：音量 {c.level(xg[-m5:]):.1f}、最靠边 1 毫秒峰值 {c.peak_db(xg[-m1:]):.1f}；最后一个采样 {abs(xg[-1]).max() * 32768:.2f} 台阶")
        # 下一首（A）的正拍在 meta 说的地方吗：台阶曲线在 lead_in 前后 120 毫秒里最陡的地方
        cur = c.step_curve(xg[:c.n(meta["lead_in"] + 1.5)])
        t_on, h_on = c.strongest_near(cur, 0.001, meta["lead_in"], 0.12)
        print(f"  C 自己的第一个重拍：成品里最陡的台阶在 {t_on:.4f} 秒，meta 的 lead_in {meta['lead_in']}（差 {(t_on - meta['lead_in']) * 1000:+.1f} 毫秒，门槛 20）")

        # ---------- C → A
        t_a0 = plan["handoff_at"] - A_LEAD                           # A 的文件开始放的时刻（C 原曲时间）
        jc = join(xg, a, meta["handoff"], A_LEAD, fo)
        last_on = float(max(t for t in c_onsets_t if t <= en - 0.05))
        q = quiet_from(xg) + st                                      # C 成品从什么时候起一直低于 -45（原曲时间）
        src_lv = c.level(src[c.n(t_a0 - 0.025):c.n(t_a0 + 0.025)]) if t_a0 + 0.025 < len(src) / c.SR else float("nan")
        i0 = c.n(t_a0 - st)
        if i0 + c.n(0.01) <= len(xg):
            left = f"成品（已淡出、已调响度）前后 10 毫秒 {c.level(xg[i0 - c.n(0.01):i0 + c.n(0.01)]):.1f} dBFS，之后 50 毫秒 {c.level(xg[i0:i0 + c.n(0.05)]):.1f} dBFS"
        else:
            left = "C 的文件已经放完（0）"
        k_line = round((plan["handoff_at"] - 0.563) / 2.3070)       # 检查工具里登记的格子：0.563 + 2.3070 × n
        grid_err = (plan["handoff_at"] - (0.563 + k_line * 2.3070)) * 1000
        print(f"  [C→A] A 的文件在 C 原曲的 {t_a0:.3f} 秒开始放（= handoff_at − 1.58）；C 的文件到 {en:.3f} 秒结束 → "
              + (f"不重叠，中间空 {-jc['overlap_s']:.3f} 秒" if jc["breath"] else f"重叠 {jc['overlap_s']:.3f} 秒"))
        print(f"        那一刻 C 还剩：原曲（没淡出）前后 25 毫秒 {src_lv:.1f} dBFS；{left}")
        if "overlap_tp" in jc:
            print(f"        重叠那一段：C {jc['overlap_prev_level']:.1f} dBFS、A {jc['overlap_next_level']:.1f} dBFS；叠起来采样峰值 {jc['overlap_peak']:.2f} dBFS、真峰值 {jc['overlap_tp']:.2f} dBTP")
        print(f"        C 最后一个起音 {last_on:.3f} 秒；C 成品从 {q:.3f} 秒起一直低于 -45 dBFS；A 第一次高于 -45 在 {t_a0 + a_first45:.3f}、"
              f"高于 -30 在 {t_a0 + a_first30:.3f}、高于 -20 在 {t_a0 + a_loud:.3f}，A 的重拍在 {plan['handoff_at']:.3f}")
        print(f"        → C 最后一个起音到 A 的第一个音（高于 -30）{t_a0 + a_first30 - last_on:.2f} 秒，到 A 的重拍 {plan['handoff_at'] - last_on:.2f} 秒；"
              f"C 静下来到 A 第一次高于 -45：{t_a0 + a_first45 - q:+.2f} 秒")
        print(f"        照检查工具的量法：静音 {jc['silence_s']:.1f} 秒（从换歌点 {jc['silence_from']:+.1f} 秒起），C 收尾相邻 100 毫秒最多降 {jc['tail_drop']:.1f} dB"
              f"（{jc['tail_up']:.1f} → {jc['tail_lo']:.1f}）；A 的重拍离登记的 C 小节线 {grid_err:+.0f} 毫秒")
        print(f"        {verdict(jc, grid_err)}")

        # ---------- A → C
        ja = join(a, xg, a_h, meta["lead_in"], A_FADE)
        t_c0 = A_HANDOFF_AT - meta["lead_in"]                        # C 的文件开始放的时刻（A 原曲时间）
        c_first30 = first_sound(xg, -30.0)
        print(f"  [A→C] C 的文件在 A 原曲的 {t_c0:.3f} 秒开始放；A 的成品到 {A_END} 秒结束 → 不重叠，中间空 {t_c0 - A_END:.3f} 秒")
        print(f"        C 的第一个音（弱起，文件 {c_first30:.3f} 秒）在 A 原曲的 {t_c0 + c_first30:.3f} 秒，C 的重拍在 {A_HANDOFF_AT} 秒；A 最后一个起音 100.539 秒，A 从 {a_quiet:.3f} 秒起低于 -45")
        print(f"        → A 最后一个起音到 C 的第一个音 {t_c0 + c_first30 - 100.539:.2f} 秒，到 C 的重拍 {A_HANDOFF_AT - 100.539:.2f} 秒；A 静下来到 C 的第一个音 {t_c0 + c_first30 - a_quiet:.2f} 秒")
        print(f"        照检查工具的量法：静音 {ja['silence_s']:.1f} 秒（从换歌点 {ja['silence_from']:+.1f} 秒起）；C 文件最开头 5 毫秒峰值 {ja['entry_peak']:.1f} dBFS；{verdict(ja)}")
        res["options"].append({"id": opt["id"], "name": opt["name"], "plan": plan, "meta": meta, "lufs_raw": l0, "tp_raw": tp0, "gain": g,
                               "c_to_a": {"a_file_start_src": t_a0, "c_src_level": src_lv, "last_onset": last_on, "c_quiet_from": q,
                                          "a_first30": t_a0 + a_first30, "join": {k: v for k, v in jc.items() if k != "lm"}, "grid_err_ms": grid_err,
                                          "verdict": verdict(jc, grid_err)},
                               "a_to_c": {"c_file_start_a": t_c0, "gap": t_c0 - A_END, "c_first30_a": t_c0 + c_first30,
                                          "join": {k: v for k, v in ja.items() if k != "lm"}, "verdict": verdict(ja)}})

    path = c.OUT / "ck_handoff.json"
    path.write_text(json.dumps(res, ensure_ascii=False, indent=1, default=float), encoding="utf-8")
    print(f"\n写了 music_src/out/suno/song_c/{path.name}")


if __name__ == "__main__":
    main()
