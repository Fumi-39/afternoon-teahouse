"""把 seams.json 里某个候选的细节打印出来看。

用法：python music_src/suno/loop_a/check/show.py a1_pickup_153 [过渡秒数，比如 0.02]
"""
import sys

import common as c


def main() -> None:
    data = c.load_json("seams.json")
    cid = sys.argv[1]
    e = data[cid]
    key = sys.argv[2] if len(sys.argv) > 2 else f"{e['suggested_xf']:g}"
    r = e["variants"][key]
    print(f"== {cid}（{e['from']}，{e['kind']}）过渡 {key} 秒 ==")
    print(f"start {r['start']}  t0 {r['t0']}  t1 {r['t1']}  {r['bars']} 小节  {r['length']} 秒；"
          f"循环前只放一次 {r['once_only']} 秒；第一次接缝在播放后 {r['first_seam_at_play']} 秒")
    print(f"接点：t0 这边 {r['cut_t0_side']}  t1 这边 {r['cut_t1_side']}；接点在小节线 B0={r['B0']}（第 {r['bar0']} 小节）前 {r['cut_before_barline']} 秒；"
          f"B1={r['B1']}（第 {r['bar1']} 小节，离名义小节线 {r['B1_is_barline_ms']} ms）")
    print(f"实测重拍离名义：B0 {r['onset_dev_B0_ms']} ms，B1 {r['onset_dev_B1_ms']} ms；这一带拍子：放出去 {r['phase_out_ms']} ms，接进来 {r['phase_in_ms']} ms，"
          f"拍子跳 {r['beat_jump_ms']} ms；起音互相关 {e['align']}")
    print(f"和 render_loop 的差：{r['identity_max_diff']}")
    print(f"音量：放出去最后 50 ms {r['out_tail_50ms_db']}；接进来头 50 ms {r['in_head_50ms_db']}；接进来那一路在淡入前已经在响 {r['in_ring_before_cut_db']}")
    print(f"  每 50 ms（接点前 12 格 | 后 12 格）：{' '.join(f'{v:.0f}' for v in r['level_50ms'][:12])} | {' '.join(f'{v:.0f}' for v in r['level_50ms'][12:])}")
    print(f"  接点前后 0.6 秒台阶 {r['step_cut_06']:+.1f} dB（{r['step_cut_06_pct']}%）；小节线前后 2.4 秒 {r['step_bar_24']:+.1f} dB（{r['step_bar_24_pct']}%）；"
          f"原曲自己在 B1 处 {r['orig_step_at_B1_24']:+.1f}、在 B0 处 {r['orig_step_at_B0_24']:+.1f}；前后一小节音量 {r['bar_level_before_after']}")
    print(f"频谱：形状 {r['shape_rms_db']} dB（{r['shape_pct']}%）；5 段 {r['band_step']}（低音 {r['sub_step_pct']}%）；"
          f"亮度 {r['centroid_pre_post_hz']} Hz = {r['centroid_step_oct']:+.2f} oct（{r['centroid_pct']}%）；宽度 {r['width_step_db']:+.1f} dB（{r['width_pct']}%）")
    print(f"接缝：多出的起音 {r['extra_onset']}（{r['extra_onset_at_ms']} ms）；多出的消失 {r['extra_offset']}（{r['extra_offset_at_ms']} ms）；"
          f"接进来的起音被削弱 {r['weakened_in_onset']}（{r['weakened_in_at_ms']} ms）；放出去的起音被删 {r['lost_out_onset']}（{r['lost_out_at_ms']} ms）；"
          f"接缝一带最强起音 {r['seam_onset_total']}")
    print(f"  放出去那一路的起音（相对接点 ms, 强度）：{r['out_onsets_near']}")
    print(f"  接进来那一路的起音：{r['in_onsets_near']}")
    print(f"  双音：{r['double_attacks']}")
    print(f"  过渡段：相关 {r['xf_corr']}，凹 {r['xf_dip_db']} / 鼓 {r['xf_bump_db']}；差半音：{r['semitone_pairs']}")
    print(f"  接点前 0.3 秒最强的音 {r['notes_before']}；后 0.3 秒 {r['notes_after']}")
    print(f"余音（8 个倍频程 63～8k）：放出去最后 100 ms {r['tail_oct_db']}；接进来头 100 ms {r['head_oct_db']}；放出去本来接着的 100 ms {r['tail_next_oct_db']}")
    print(f"  没盖住最多 {r['tail_unmasked_db']} dB @ {r['tail_unmasked_band']}；放出去那一路本来接下去 {r['tail_would_continue_db']:+.1f} dB")
    print(f"低音 40～120 Hz：接点前后 0.6 秒 {r['sub_06_before_after']}；前后 0.15 秒 {r['sub_015_before_after']}；原曲那里本来接着 {r['sub_orig_out_next_015']}")
    print(f"回放差 {r['return_diff_db']} dB；5 段 {r['return_band_diff']}")
    print(f"和声：接点所在小节线前一小节（上半 / 下半）{r['chord_before']}")
    print(f"      后一小节 {r['chord_after']}")


if __name__ == "__main__":
    main()
