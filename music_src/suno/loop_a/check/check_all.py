"""第 4 步：把每个候选照成品的做法拼出来，逐个量一遍（建议的过渡 + 另外几种过渡长度）。

用法：python music_src/suno/loop_a/check/check_all.py          # 全部
      python music_src/suno/loop_a/check/check_all.py R25_b34   # 只量名字里带这几个字的
结果写到 music_src/out/suno/loop_a/check/seams.json
"""
import sys

import numpy as np

import candidates as cand
import common as c
import seamlib as sl

XF_TRY = [0.02, 0.06, 0.12, 0.25, 0.5]


def short_row(tag: str, r: dict) -> str:
    da = len(r["double_attacks"])
    return (f"{tag:<24s} {r['bars']:7.3f} {r['length']:7.2f} {r['xf']:5.2f} | "
            f"{r['out_tail_50ms_db']:6.1f} {r['in_head_50ms_db']:6.1f} | "
            f"{r['step_cut_06']:+5.1f}({r['step_cut_06_pct']:3d}) {r['step_bar_24']:+5.1f}({r['step_bar_24_pct']:3d}) | "
            f"{r['shape_rms_db']:5.1f}({r['shape_pct']:3d}) {r['band_step']['sub']:+6.1f}({r['sub_step_pct']:3d}) "
            f"{r['centroid_step_oct']:+5.2f}({r['centroid_pct']:3d}) {r['width_step_db']:+5.1f}({r['width_pct']:3d}) | "
            f"{r['extra_onset']:5.2f} {r['extra_offset']:5.2f} {r['weakened_in_onset']:5.2f} {r['lost_out_onset']:5.2f} | "
            f"{da:2d} {len(r['semitone_pairs']):2d} | "
            f"{str(r['xf_dip_db']):>6s} {str(r['xf_bump_db']):>6s} | "
            f"{str(r['tail_unmasked_db']):>6s}@{str(r['tail_unmasked_band']):<4s} {r['tail_would_continue_db']:+6.1f} | "
            f"{str(r['beat_jump_ms']):>6s} | {str(r['return_diff_db']):>6s}")


HEADER = ("候选                        小节    秒数  过渡 | 出尾巴 进开头 | 接点台阶0.6(%) 小节台阶2.4(%) | "
          "频谱形状(%) 低音(%) 亮度oct(%) 宽度(%) | 多起音 多消失 进削弱 出删掉 | 双音 半音 | 凹 鼓 | 余音没盖住@频段 本来接着 | 拍子跳ms | 回放差")


def main() -> None:
    src = c.load_src()
    want = sys.argv[1:]
    todo = cand.ANALYST + cand.PREVIOUS + cand.MINE
    if want:
        todo = [t for t in todo if any(w in t[0] for w in want)]
    try:
        result = c.load_json("seams.json") if want else {}
    except FileNotFoundError:
        result = {}
    print(HEADER)
    for cid, who, kind, start, t0, t1, xf in todo:
        entry = {"id": cid, "from": who, "kind": kind, "variants": {}}
        tries = [xf] + [v for v in XF_TRY if abs(v - xf) > 1e-9]
        for v in tries:
            if not (start <= t0 - v - c.PAD and start + 0.03 <= t0 - c.PAD):
                continue                       # 起点前面不够长，成品脚本会拒绝
            r = sl.analyze(src, start, t0, t1, v)
            assert r["identity_max_diff"] < 1e-9, (cid, v, r["identity_max_diff"])
            entry["variants"][f"{v:g}"] = r
            print(short_row(cid if v == xf else "", r))
        entry["suggested_xf"] = xf
        entry["align"] = sl.align_lag(src, t0, t1)
        print(f"{'':24s} 起音互相关：t1 那边比 t0 那边晚 {entry['align']['best_lag_ms']:+d} ms 时最像 "
              f"(r={entry['align']['r_best']:.2f}；不挪时 r={entry['align']['r_at_0']:.2f})")
        result[cid] = entry
    c.save_json("seams.json", result)


if __name__ == "__main__":
    main()
