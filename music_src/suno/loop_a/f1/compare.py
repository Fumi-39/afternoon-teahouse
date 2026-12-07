"""把 finalists.json 排成一张紧凑的对比表（每个接缝、每种过渡长度一行）。

用法：python music_src/suno/loop_a/f1/compare.py [名字开头 ...]
"""
import sys

from common import load_json


def sim(r, key):
    v = r.get(key)
    return " -- " if v is None else f"{v['all']:.2f}"


def main() -> int:
    rows = load_json("finalists.json")
    wanted = sys.argv[1:]
    print("名字        t0       t1      秒     xf   前1  后1  前4  后4 | 台阶0.6 台阶2.4(%) 回放差 频段回放差最大 | r     凹    鼓   双音 半音 | 淡出  淡入  垫片 原垫片 | 换景% 续音 细调")
    last = None
    for r in rows:
        if wanted and not any(r["id"].startswith(w) for w in wanted):
            continue
        if last and last != r["id"]:
            print()
        last = r["id"]
        bpd = r.get("band_post_diff")
        if bpd:
            k = max(bpd, key=lambda x: abs(bpd[x]))
            bp = f"{k}{bpd[k]:+.0f}"
        else:
            bp = "--"
        pd = r.get("post_diff24")
        print(f"{r['id']:10s} {r['t0']:7.2f} {r['t1']:8.3f} {r['len_s']:6.1f} {r['xf']:.2f}  {sim(r, 'pre1')} {sim(r, 'post1')} {sim(r, 'pre4')} {sim(r, 'post4')} | "
              f"{r['step06']:+5.1f}  {r['step24']:+5.1f}({r['step24_pct']:3d})  {'  --' if pd is None else f'{pd:+4.1f}'}   {bp:8s}      | "
              f"{r['xfade_r']:+.2f} {r['xfade_dev_min']:+5.1f} {r['xfade_dev_max']:+5.1f} {r['flam_max']:.2f}  {len(r['clash']['pairs'])}   | "
              f"{r['out_level']:5.1f} {r['in_level']:5.1f} {r['pad_level']:5.1f} {r['out_pad_level']:5.1f} | {r['novelty_pct']:3d}  {r['tone_carry']:.2f} {r['fine_lag_ms']:+.0f}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
