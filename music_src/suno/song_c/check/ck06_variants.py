"""核对六：交接点的细分。ck04 只叠了几种剪法，这里把「收尾线之后第几拍换歌」一拍半拍地排开，
连同现在计划里已经填的 123.08、几个中途结束的候选（淡出加长到检查工具能过的长度）一起量。

用法：python -W ignore music_src/suno/song_c/check/ck06_variants.py
只读原曲和已有的成品（biz_a.wav）；不写任何成品。结果打印出来，并写到 music_src/out/suno/song_c/ck_variants.json。

和 ck04 的区别：
  - C 的响度按 -16.5 LUFS 算（计划里现在填的数；-16.4 和它只差 0.1 dB，下面的结论不受影响）。
  - 6.5（突变）补上检查工具第五轮加的那条「原曲本来的起伏」：只有一首在响、这两个 100 毫秒落在它既没淡入也没淡出的地方，
    就不算剪辑造成的突变。检查工具还会拿原曲逐格对音量；这里的成品就是原曲乘一个固定的增益，天然对得上，所以只判位置。
"""
import json

import numpy as np

import ck_common as c
import ck04_handoff as h

TARGET = -16.5
ANCHOR, BAR = 0.563, 2.30699
BEAT = BAR / 4
A_BEAT = 0.6
A_LINE = 100.83                      # A 的收尾小节线（原曲时间）
A_LAST_ONSET = 100.539


def line(k: int) -> float:
    return ANCHOR + k * BAR


def own_jumps(j: dict, prev_len: int, nxt_len: int, prev_fade_in: float, prev_fade: float, nxt_fade_in: float, nxt_fade: float,
              off: int, hand: float) -> list:
    """把 join 里判成「其他突变」的再过一遍第五轮的规则 (c)：落在某一首原样照抄的地方、另一首没声音的，不算。
    返回剩下的（真的算突变的）。"""
    left = []
    for text in j["odd"]:
        if "dB（" not in text:
            left.append(text)
            continue
        when = float(text.split("（")[1].split(" 秒")[0])
        edge_t = hand + when                     # 两格的分界（上一首的文件时间）
        f0, f1 = edge_t - 0.1, edge_t + 0.1      # 这两格的范围
        by_prev = "上一首" in text
        if by_prev:
            ok = f0 >= prev_fade_in and f1 <= prev_len / c.SR - prev_fade and (f0 * c.SR < off)
            other_silent = f1 * c.SR <= off      # 下一首还没开始
        else:
            n0, n1 = f0 - off / c.SR, f1 - off / c.SR
            ok = n0 >= nxt_fade_in and n1 <= nxt_len / c.SR - nxt_fade
            other_silent = f0 * c.SR >= prev_len  # 上一首已经放完
        if not (ok and other_silent):
            left.append(text)
    return left


def verdict(j: dict, odd: list, grid_err_ms: float | None) -> str:
    bad = []
    if j["breath"]:
        if -j["overlap_s"] > 1.2:
            bad.append(f"6.1 气口 {-j['overlap_s']:.2f} 秒 > 1.2")
    elif grid_err_ms is not None and abs(grid_err_ms) > 20.0:
        bad.append(f"6.1 重叠 {j['overlap_s']:.3f} 秒，下一首的正拍离上一首的小节线 {grid_err_ms:+.0f} 毫秒")
    if "overlap_tp" in j and max(j["overlap_peak"], j["overlap_tp"]) > -1.0:
        bad.append("6.3 峰值")
    if j["silence_s"] > 1.2 + 1e-9:
        bad.append(f"6.4 静音 {j['silence_s']:.1f} 秒 > 1.2")
    if odd:
        bad.append("6.5 " + "；".join(odd))
    return "能过" if not bad else "过不了（" + "；".join(bad) + "）"


def c_to_a(src: np.ndarray, a: np.ndarray, start: float, end: float, fi: float, fo: float, hand_at: float, last_on: float) -> dict:
    x = c.render(src, start, end, fi, fo)
    g = TARGET - c.lufs(x)
    xg = x * 10 ** (g / 20)
    hand = hand_at - start                               # C 的 handoff（文件时间）
    j = h.join(xg, a, hand, h.A_LEAD, fo)
    off = int(round((hand - h.A_LEAD) * c.SR))
    odd = own_jumps(j, len(xg), len(a), fi, fo, 0.03, h.A_FADE, off, hand)
    t_a0 = hand_at - h.A_LEAD
    q = h.quiet_from(xg) + start
    a45, a30, a20 = h.first_sound(a, -45.0), h.first_sound(a, -30.0), h.first_sound(a, -20.0)
    k_line = round((hand_at - 0.563) / 2.3070)
    grid_err = (hand_at - (0.563 + k_line * 2.3070)) * 1000
    i0 = c.n(t_a0 - start)
    if i0 + c.n(0.05) <= len(xg):
        left = c.level(xg[i0:i0 + c.n(0.05)])
        left10 = c.level(xg[max(0, i0 - c.n(0.01)):i0 + c.n(0.01)])
    else:
        left, left10 = None, None
    src_lv = c.level(src[c.n(t_a0 - 0.025):c.n(t_a0 + 0.025)]) if t_a0 + 0.025 <= len(src) / c.SR else None
    beat_k = (hand_at - ANCHOR) / BEAT
    return {"hand_at": hand_at, "a_start": t_a0, "gap": t_a0 - end, "gain": g, "tp": c.true_peak(xg), "c_quiet_from": q,
            "quiet_to_a45": t_a0 + a45 - q, "quiet_to_a30": t_a0 + a30 - q, "last_to_a30": t_a0 + a30 - last_on,
            "last_to_a20": t_a0 + a20 - last_on, "last_to_down": hand_at - last_on, "silence": j["silence_s"],
            "silence_from": j["silence_from"], "tail_drop": j["tail_drop"], "left50": left, "left10": left10, "src_level": src_lv,
            "overlap_peak": j.get("overlap_peak"), "overlap_tp": j.get("overlap_tp"), "odd": odd,
            "beat_err_ms": (beat_k - round(beat_k * 2) / 2) * BEAT * 1000, "verdict": verdict(j, odd, grid_err),
            "head5": c.level(xg[:c.n(0.005)]), "head1pk": c.peak_db(xg[:c.n(0.001)]), "tail5": c.level(xg[-c.n(0.005):]),
            "lufs_raw": c.lufs(x)}


def show(tag: str, r: dict) -> None:
    left = (f"C 还剩 {r['left50']:.1f} dBFS（成品，之后 50 毫秒；原曲没淡出时 {r['src_level']:.1f}）" if r["left50"] is not None
            else "C 的文件已经放完，残留 0")
    ov = f"；重叠处峰值 {r['overlap_peak']:.1f} dBFS / {r['overlap_tp']:.1f} dBTP" if r["gap"] < 0 and r["overlap_tp"] is not None else ""
    print(f"  {tag}  handoff_at {r['hand_at']:.3f} → A 的文件在 {r['a_start']:.3f} 开始，"
          + (f"空 {r['gap']:.3f} 秒" if r["gap"] >= 0 else f"重叠 {-r['gap']:.3f} 秒") + f"；{left}{ov}")
    print(f"        C 从 {r['c_quiet_from']:.3f} 起低于 -45 → A 第一点声音 {r['quiet_to_a45']:+.2f} 秒、第一个音 {r['quiet_to_a30']:+.2f} 秒；"
          f"C 最后一个起音 → A 第一个音 {r['last_to_a30']:.2f} 秒 / 第一个响的音 {r['last_to_a20']:.2f} 秒 / A 的重拍 {r['last_to_down']:.2f} 秒；"
          f"检查工具量法的静音 {r['silence']:.1f} 秒；收尾最多降 {r['tail_drop']:.1f} dB；{r['verdict']}")


def main() -> None:
    src = c.load("biz_c_src")
    a = c.load("biz_a")
    res = {"whole": [], "mid": [], "a_to_c": []}
    last52 = line(52)
    print(f"C 的格子：第 52 条线 {last52:.4f}，一拍 {BEAT * 1000:.2f} 毫秒；A 成品第一点声音（> -45）在文件 {h.first_sound(a, -45.0):.3f} 秒，"
          f"第一个音（> -30）{h.first_sound(a, -30.0):.3f}，第一个响的音（> -20）{h.first_sound(a, -20.0):.3f}，重拍 1.58")

    print("\n==== ① 整首用完（0.370～121.000，淡出 1.000）：收尾线（120.527）之后第几拍换歌 ====")
    for k in (3, 3.5, 4, 4.5, 5, 5.5, 6):
        r = c_to_a(src, a, 0.370, 121.000, 0.030, 1.000, round(last52 + k * BEAT, 3), 119.372)
        r["beats"] = k
        res["whole"].append(r)
        show(f"+{k:<3} 拍", r)
    r = c_to_a(src, a, 0.370, 121.000, 0.030, 1.000, 123.080, 119.372)
    r["beats"] = (123.080 - last52) / BEAT
    res["current_plan"] = r
    show(f"现在计划里的（= +{r['beats']:.2f} 拍，离最近的半拍 {r['beat_err_ms']:+.0f} 毫秒）", r)
    r0 = res["whole"][0]
    print(f"  成品本身：增益 {r0['gain']:+.2f} dB（原 {r0['lufs_raw']:.2f} LUFS → {TARGET}），真峰值 {r0['tp']:.2f} dBTP；"
          f"头 5 毫秒 {r0['head5']:.1f} dBFS、最靠边 1 毫秒峰值 {r0['head1pk']:.1f}；尾 5 毫秒 {r0['tail5']:.1f}")

    print("\n==== ② 整首用完但把尾巴收在 120.677（淡出 0.677），A 紧接着（+3 拍，两个文件首尾相接）====")
    r = c_to_a(src, a, 0.370, 120.677, 0.030, 0.677, round(last52 + 3 * BEAT, 3), 119.372)
    r["beats"] = 3
    res["tight"] = r
    show("+3   拍", r)

    print("\n==== ③ 中途结束的候选（淡出加长到「收尾不算太急」能过）====")
    mids = [
        ("停在第 48 条线前、第 4 拍那个和弦之前", 110.690, 0.40, 48, (2, 2.5, 3, 3.5), 110.479),
        ("同上，淡出 0.50", 110.690, 0.50, 48, (3,), 110.479),
        ("停在第 48 条线前、带上第 4 拍的和弦", 111.080, 0.40, 48, (3, 3.5, 4), 110.716),
        ("停在第 40 条线前（一串往上的过门之后）", 92.810, 0.40, 40, (3, 3.5, 4), 92.565),
        ("停在第 39 小节重拍的和弦上", 91.100, 0.60, 39, (5, 5.5, 6), 90.543),
    ]
    for name, end, fo, ln, beats, last_on in mids:
        print(f"  -- {name}：0.370～{end:.3f}，淡出 {fo:.2f}；第 {ln} 条线 {line(ln):.4f}")
        for k in beats:
            r = c_to_a(src, a, 0.370, end, 0.030, fo, round(line(ln) + k * BEAT, 3), last_on)
            r.update(beats=k, name=name, end=end, fade_out=fo, line=ln)
            res["mid"].append(r)
            show(f"+{k:<3} 拍", r)

    print("\n==== ④ A→C：C 的重拍落在 A 收尾小节线（100.83）之后第几拍（A 的一拍 0.6 秒；现在 A 的计划是 2 拍 = 102.03）====")
    x = c.render(src, 0.370, 121.000, 0.030, 1.000)
    xg = x * 10 ** ((TARGET - c.lufs(x)) / 20)
    lead = 0.563 - 0.370
    c45, c30, c20 = h.first_sound(xg, -45.0), h.first_sound(xg, -30.0), h.first_sound(xg, -20.0)
    a_quiet = h.quiet_from(a) + h.A_START
    print(f"  C 成品：第一点声音（> -45）在文件 {c45:.3f} 秒，第一个音（> -30）{c30:.3f}，第一个响的音（> -20）{c20:.3f}，重拍 {lead:.3f}；"
          f"A 从原曲 {a_quiet:.3f} 起低于 -45，A 的文件到 100.800 结束，最后一个起音 {A_LAST_ONSET}")
    for k in (1, 1.5, 2, 2.5, 3, 4):
        hand_at = A_LINE + k * A_BEAT
        hand = hand_at - h.A_START
        j = h.join(a, xg, hand, lead, h.A_FADE)
        off = int(round((hand - lead) * c.SR))
        odd = own_jumps(j, len(a), len(xg), 0.03, h.A_FADE, 0.030, 1.000, off, hand)
        t_c0 = hand_at - lead
        r = {"beats": k, "hand_at": hand_at, "c_start": t_c0, "gap": t_c0 - 100.80, "silence": j["silence_s"],
             "quiet_to_c": t_c0 + c30 - a_quiet, "last_to_c": t_c0 + c30 - A_LAST_ONSET, "last_to_down": hand_at - A_LAST_ONSET,
             "odd": odd, "raw_odd": j["odd"], "verdict": verdict(j, odd, None)}
        res["a_to_c"].append(r)
        print(f"  +{k:<3} 拍：C 的重拍在 A 原曲 {hand_at:.3f}，C 的文件在 {t_c0:.3f} 开始，空 {r['gap']:.3f} 秒；A 静下来 → C 第一个音 {r['quiet_to_c']:.2f} 秒；"
              f"A 最后一个起音 → C 第一个音 {r['last_to_c']:.2f} / C 的重拍 {r['last_to_down']:.2f} 秒；检查工具量法的静音 {r['silence']:.1f} 秒；{r['verdict']}"
              + (f"（没套「原曲本来的起伏」之前会报：{'；'.join(j['odd'])}）" if j["odd"] and not odd else ""))
    # 那个 +2.0 秒的跳变到底是什么：把 C 成品开头 3 秒按 100 毫秒一格列出来（格子对齐到 A→C 叠起来的时间轴）
    hand = 102.03 - h.A_START
    j = h.join(a, xg, hand, lead, h.A_FADE)
    lm = np.array(j["lm"])
    centre = len(lm) // 2
    print("  A→C（2 拍）换歌点前后的音量，每 100 毫秒一格（相对换歌点的秒数：dBFS）：")
    print("    " + "  ".join(f"{(i - centre) * 0.1:+.1f}:{lm[i]:.0f}" for i in range(centre - 16, centre + 30)))
    t0 = (hand - lead)                                  # C 的文件在 A 文件时间的起点
    k = centre + 19
    c_src_t = (hand + (k - centre) * 0.1) - t0 + 0.370
    print(f"    +1.9 → +2.0 那一格对应 C 原曲 {c_src_t:.2f}～{c_src_t + 0.2:.2f} 秒（第 0 小节第 {((c_src_t + 0.1 - ANCHOR) / BEAT) % 4 + 1:.1f} 拍附近），"
          f"在 C 既没淡入也没淡出的地方：是曲子自己前奏里的强弱，不是剪出来的。")

    path = c.OUT / "ck_variants.json"
    path.write_text(json.dumps(res, ensure_ascii=False, indent=1, default=float), encoding="utf-8")
    print(f"\n写了 music_src/out/suno/song_c/{path.name}")


if __name__ == "__main__":
    main()
