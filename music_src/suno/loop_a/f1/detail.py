"""从 finalists.json 里把某几个接缝的细节打印出来。

用法：python music_src/suno/loop_a/f1/detail.py R25_b34 R30_b39 [xf=0.25]
"""
import sys

from common import load_json


def fmt(notes: list) -> str:
    return " ".join(f"{nm}{float(v):+.0f}" for nm, v in notes)


def main() -> int:
    rows = load_json("finalists.json")
    ids = [a for a in sys.argv[1:] if not a.startswith("xf=")]
    xfs = [float(a[3:]) for a in sys.argv[1:] if a.startswith("xf=")]
    for r in rows:
        if r["id"] not in ids or (xfs and r["xf"] not in xfs):
            continue
        print(f"===== {r['id']}  {r['t0']} → {r['t1']}  xf {r['xf']}  （{r['len_s']} 秒）")
        print(f"  听到的音量（每 50 毫秒）：{' '.join(str(int(v)) for v in r['heard_env'])}")
        print(f"  音：过渡前 {fmt(r['notes_before'])} | 淡出 {fmt(r['notes_out'])} | 淡入 {fmt(r['notes_in'])} | 垫片 {fmt(r['notes_pad'])} | 接缝后 {fmt(r['notes_after'])} | 原曲 t1 后 {fmt(r['notes_t1_after'])}")
        print(f"  起音：淡出 {r['out_onsets']} 淡入 {r['in_onsets']} 垫片 {r['pad_onsets']} 被删 {r['dropped_onsets']} 双音 {r['flams']} 半音 {r['clash']}")
        print(f"  台阶 0.6s {r['step06']}({r['step06_pct']}%) 2.4s {r['step24']}({r['step24_pct']}%)；原曲在 t0 / t1 的自然台阶 0.6s {r['nat_t0_06']}/{r['nat_t1_06']} 2.4s {r['nat_t0_24']}/{r['nat_t1_24']}")
        print(f"  回放差：音量 {r['post_diff24']}（0.6s {r['post_diff06']}） 频段 {r.get('band_post_diff')} 频谱形状 {r.get('replay_spec_diff')}；接缝前比 t0 原来的前面响 {r['pre_diff24']}")
        print(f"  频段台阶 {r['band_step']}（最大的在全曲排 {r['band_step_pct']}%） 宽度 {r['width_step']}")
        print(f"  换景 {r['novelty']}（{r['novelty_pct']}%），原曲 t0 / t1 同样量法 {r['novelty_nat_t0']}/{r['novelty_nat_t1']}")
        print(f"  过渡：r={r['xfade_r']} 凹 {r['xfade_dev_min']} 鼓 {r['xfade_dev_max']}；淡出那路 {r['out_level']}，淡入那路 {r['in_level']}，垫片 {r['pad_level']}（原来 {r['out_pad_level']}），开始淡出时 {r['out_cut_level']}，淡入的一开始 {r['in_start_level']}（上次起音 {r['in_onset_age_ms']} 毫秒前），续音 {r['tone_carry']}")
        for k in ("pre1", "post1", "pre4", "post4"):
            print(f"  {k}: {r.get(k)}")
        print(f"  细调 {r['fine_lag_ms']} 毫秒（相关 {r['fine_lag_r']}）")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
