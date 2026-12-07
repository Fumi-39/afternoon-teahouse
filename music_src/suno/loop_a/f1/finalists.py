"""第四步：把值得细看的点对，每个试几种过渡长度，用成品的做法（exact）完整量一遍。

用法：python music_src/suno/loop_a/f1/finalists.py            # 全部
      python music_src/suno/loop_a/f1/finalists.py R C         # 只跑名字以 R、C 开头的
输出：music_src/out/suno/loop_a/f1/finalists.json，屏幕上每个接缝一小段

名字的第一个字母：
  R = 重复（前后都像）        P = 段落开头对段落开头（接缝贴身的一小节像）
  C = 收尾再起 / 间奏接回     W = 整首放完从头来
"""
import sys

import numpy as np

from common import START, SEAM_PAD, save_json
from seam import Natural, biz_a_grid, brief, measure
from track import Track

XF_REPEAT = [0.1, 0.25, 0.5, 0.8]
XF_PHRASE = [0.06, 0.25, 0.5, 0.8]
XF_CADENCE = [0.03, 0.06, 0.1, 0.2, 0.35, 0.6, 1.0]

# 名字，t0，t1（名义值），要试的过渡长度，要不要在 ±12 毫秒里微调 t1，start
SPECS = [
    # ---- 间隔 25 小节（60 秒）：B 段后半 ↔ 再现段后半 ----
    ("R25_b33", 79.23, 139.23, XF_REPEAT, True, START),
    ("R25_b34", 81.63, 141.63, XF_REPEAT, True, START),
    ("R25_b35", 84.03, 144.03, XF_REPEAT, True, START),
    ("R25_b35h", 85.23, 145.23, XF_REPEAT, True, START),
    ("R25_b36", 86.43, 146.43, XF_REPEAT, True, START),
    ("R25_b36h", 87.63, 147.63, XF_REPEAT, True, START),
    ("R25_b38", 91.23, 151.23, XF_REPEAT, True, START),
    ("R25_b38h", 92.43, 152.43, XF_REPEAT, True, START),
    # ---- 间隔 30 小节（72 秒）：B 段结尾 ↔ 尾奏里重复的那一句 ----
    ("R30_b38", 91.23, 163.23, XF_PHRASE, True, START),
    ("R30_b38h", 92.43, 164.43, XF_REPEAT, True, START),
    ("R30_b39", 93.63, 165.63, XF_REPEAT, True, START),
    ("R30_b39h", 94.83, 166.83, XF_REPEAT, True, START),
    # ---- 间隔 33 小节（79.2 秒）：B 段前半 ↔ 再现段后半 ----
    ("P33_b26", 62.43, 141.63, XF_PHRASE, True, START),
    ("P33_b27", 64.83, 144.03, XF_PHRASE, True, START),
    ("P33_b28", 67.23, 146.43, XF_PHRASE, True, START),
    ("P33_b29", 69.63, 148.83, XF_PHRASE, True, START),
    # ---- 间隔 34 小节（81.6 秒）----
    ("P34_b17", 40.83, 122.43, XF_PHRASE, True, START),
    ("P34_b23h", 56.43, 138.03, XF_PHRASE, True, START),
    # ---- 间隔 40 小节（96 秒）----
    ("P40_b17h", 42.03, 138.03, XF_PHRASE, True, START),
    # ---- 间隔 50 小节（120 秒）：主题 A1 ↔ 再现段后半（和声一样）----
    ("P50_b9", 21.63, 141.63, XF_PHRASE, True, START),
    ("P50_b10", 24.03, 144.03, XF_PHRASE, True, START),
    ("P50_b11h", 27.63, 147.63, XF_PHRASE, True, START),
    ("P50_b13", 31.23, 151.23, XF_PHRASE, True, START),
    # ---- 收尾再起：100.83（16 小节乐句收住，全曲最轻的小节线）----
    ("C42_b1", 2.43, 100.83, XF_CADENCE, False, START),
    ("C42_b9", 21.63, 100.83, XF_CADENCE, False, START),
    ("C42_b17", 40.83, 100.83, XF_CADENCE, False, START),
    ("C42_b26", 62.43, 100.83, XF_CADENCE, False, START),
    # ---- 再现段收住（158.43）以后 ----
    ("C66_b1", 2.43, 158.43, XF_CADENCE, False, START),
    ("C66_b7", 16.83, 158.43, XF_CADENCE, False, START),
    ("C66_b9", 21.63, 158.43, XF_CADENCE, False, START),
    ("C66_b15", 36.03, 158.43, XF_CADENCE, False, START),
    ("C67_b8", 19.23, 160.83, XF_CADENCE, False, START),
    ("C67_b16", 38.43, 160.83, XF_CADENCE, False, START),
    # ---- 琵琶独奏的两小节过后，乐队再进来的地方（163.23）----
    ("C68_b9", 21.63, 163.23, XF_CADENCE, False, START),
    ("C68_b17", 40.83, 163.23, XF_CADENCE, False, START),
    ("C68_b26", 62.43, 163.23, XF_CADENCE, False, START),
    ("C68_b42", 100.83, 163.23, XF_CADENCE, False, START),
    # ---- 尾奏第二次琵琶独奏过后（175.23）----
    ("C73_b9", 21.63, 175.23, XF_CADENCE, False, START),
    ("C73_b17", 40.83, 175.23, XF_CADENCE, False, START),
    ("C72_b8", 19.23, 172.83, XF_CADENCE, False, START),
    # ---- 整首放完从头来（start 要提前到 0.85 秒之前的静音里）----
    ("W_full_a", 0.88, 185.68, [0.1, 0.3, 0.5], False, 0.10),
    ("W_full_b", 0.70, 185.50, [0.1, 0.3], False, 0.10),
    ("W_full_c", 0.88, 185.68, [0.03], False, 0.55),
]


def microtune(tr: Track, nat: Natural, t0: float, t1: float, xf: float, start: float, center_ms: float) -> tuple:
    """t1 在（节奏对齐的位置 ±8 毫秒）里每 1 毫秒试一次，挑过渡段鼓包 / 凹陷最小的。
    返回（最好的 t1，那里的最大偏差 dB，不微调时的最大偏差 dB）"""
    best = None
    base = None
    for d in range(-8, 9):
        tt = round(t1 + (center_ms + d) / 1000.0, 3)
        r = measure(tr, nat, t0, tt, xf, start, exact=False, sims=False)
        worst = max(-r["xfade_dev_min"], r["xfade_dev_max"]) + 2.0 * r["flam_max"]
        if d == 0:
            base = worst
        if best is None or worst < best[1] - 1e-9:
            best = (tt, worst)
    return best[0], round(best[1], 2), round(base, 2)


def main() -> int:
    wanted = sys.argv[1:]
    tr = Track("biz_a")
    nat = Natural(tr, biz_a_grid())
    out = []
    for name, t0, t1, xfs, tune, start in SPECS:
        if wanted and not any(name.startswith(w) for w in wanted):
            continue
        lag_ms, lag_r = tr.fine_lag(t0, t1)
        center = lag_ms if (tune and lag_r > 0.6 and abs(lag_ms) <= 20) else 0.0
        print(f"\n===== {name}  {t0:.3f} → {t1:.3f}（节奏细调 {lag_ms:+.0f} 毫秒，相关 {lag_r:.2f}）=====")
        for xf in xfs:
            if t0 - xf - SEAM_PAD < start - 1e-9:
                continue
            tt = round(t1 + center / 1000.0, 3)
            note = ""
            if tune and lag_r > 0.6:
                tt, w_best, w_base = microtune(tr, nat, t0, t1, xf, start, center)
                note = f"  微调：t1={tt:.3f}，过渡段最大偏差 {w_base:.1f}→{w_best:.1f} dB"
            r = measure(tr, nat, t0, tt, xf, start, exact=True, sims=True)
            assert r["jump_exact"] and r["render_matches"], f"{name}: 成品做法核对不上"
            r["id"] = name
            out.append(r)
            print(brief(r) + note)
            print(f"      听到的音量（每 50 毫秒，过渡前 0.3 秒 → 接缝后 0.3 秒）：{' '.join(str(int(v)) for v in r['heard_env'])}")
            print(f"      音：过渡前 {fmt(r['notes_before'])} | 淡出 {fmt(r['notes_out'])} | 淡入 {fmt(r['notes_in'])} | 垫片 {fmt(r['notes_pad'])} | 接缝后 {fmt(r['notes_after'])} | 原曲 t1 后 {fmt(r['notes_t1_after'])}")
            print(f"      起音：淡出 {r['out_onsets']} 淡入 {r['in_onsets']} 垫片 {r['pad_onsets']} 被删 {r['dropped_onsets']} 双音 {r['flams']} 半音 {r['clash']['pairs']}")
            print(f"      回放差：音量 {r['post_diff24']} 频段 {r.get('band_post_diff')} 频谱形状 {r.get('replay_spec_diff')} | 接缝前后频段台阶 {r['band_step']} | 宽度 {r['width_step']}")
            print(f"      原曲在 t0 / t1 的自然台阶：0.6s {r['nat_t0_06']}/{r['nat_t1_06']}  换景 {r['novelty_nat_t0']}/{r['novelty_nat_t1']} | 被切掉的声音 {r['out_cut_level']}，垫片 {r['pad_level']}（原来 {r['out_pad_level']}）")
    save_json("finalists.json" if not wanted else f"finalists_{'_'.join(wanted)}.json", out)
    return 0


def fmt(notes: list) -> str:
    return " ".join(f"{nm}{float(v):+.0f}" for nm, v in notes)


if __name__ == "__main__":
    raise SystemExit(main())
