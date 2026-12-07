"""把 seam_scan.json / repeats.json 里某几对的细节打印出来看。

用法：python music_src/suno/loop_a/f2/show_pair.py 73-9 73-17 68-38      （结尾小节线-开头小节线）
     python music_src/suno/loop_a/f2/show_pair.py --try 21.255 174.855 0.03   （单独量一种切法：t0 t1 xf）
     python music_src/suno/loop_a/f2/show_pair.py --profile 73-9 0.03 0.2     （看 J 随循环点挪动怎么变）
"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import common as C  # noqa: E402


def show_row(tag: str, r: dict) -> None:
    print(f"  [{tag}] s={r['shift']:+.3f} xf={r['xfade']:.2f} t0={r['t0']:.3f} t1={r['t1']:.3f}  "
          f"J={r['J']:.3f}（多出的起音 {r['art_on_free']:.3f}，并进真起音的 {r['art_on_merged']:.3f}；"
          f"多出的消失 {r['art_off_free']:.3f}，并进真起音的 {r['art_off_merged']:.3f}；起音被削弱 {r['art_soft']:.3f}）")
    print(f"        切的那一刻 {r['cut_out_db']} dBFS（离上一个起音 {r['out_note_age_ms']} ms）→ 接进来 {r['in_join_db']} dBFS；"
          f"过渡段里 放出去 {r['out_in_fade_db']} / 接进来 {r['in_in_fade_db']}；最后 0.25 秒 原来 {r['out_pad_db']} → 换成 {r['in_pad_db']}")
    print(f"        被换掉的起音 {r['out_lost_onsets']}")
    print(f"        被淡入削弱的起音 {r['in_faded_onsets']}；原样留下的弱起 {r['in_kept_pickup']}；"
          f"过渡结束后 {r['next_onset_after_fade_ms']} ms 有下一个起音")


def try_one(t0: float, t1: float, xf: float) -> None:
    import seamlib as S
    song = S.Song()
    a = S.seam_artifacts(song, round(t0 / 0.005) * 0.005, round(t1 / 0.005) * 0.005, xf)
    c = S.seam_context(song, t0, t1, xf)
    r = {"shift": 0.0, "xfade": xf, "t0": t0, "t1": t1, **a, **c}
    print(f"单独量：t0={t0} t1={t1} xf={xf}（{(t1 - t0) / C.BAR:.3f} 小节）")
    show_row("试", r)


def profile(b1: int, b0: int, xfs: list) -> None:
    """循环点整体挪 s 秒时 J 怎么变（每 10 ms 一个点）。"""
    import seamlib as S
    song = S.Song()
    B0, B1 = C.bar_time(b0), C.bar_time(b1)
    print(f"结尾小节线 {b1} → 开头小节线 {b0}：J 随 s 的变化（过渡结束在小节线前 0.25 - s 秒）")
    print("    s   过渡结束  " + "  ".join(f"xf={x:<5}" for x in xfs))
    s = -1.25
    while s <= 0.2451:
        vals = []
        for xf in xfs:
            t0, t1 = round(B0 + s, 3), round(B1 + s, 3)
            if t0 - xf - C.SEAM_PAD < C.START or C.n(t1) > len(song.st):
                vals.append("   -   ")
            else:
                vals.append(f"{S.seam_artifacts(song, t0, t1, xf)['J']:>7.3f}")
        print(f"{s:+.2f}  {s - C.SEAM_PAD:+.2f}    " + "  ".join(vals))
        s = round(s + 0.01, 3)


def main() -> int:
    args = sys.argv[1:]
    if args and args[0] == "--try":
        try_one(float(args[1]), float(args[2]), float(args[3]))
        return 0
    if args and args[0] == "--profile":
        b1, b0 = (int(v) for v in args[1].split("-"))
        profile(b1, b0, [float(v) for v in args[2:]] or [0.03, 0.08, 0.2])
        return 0
    data = C.read_json("seam_scan.json")["pairs"]
    try:
        data = data + C.read_json("repeats.json")["pairs"]
    except FileNotFoundError:
        pass
    for a in args:
        b1, b0 = (int(v) for v in a.split("-"))
        p = next((x for x in data if x["b0"] == b0 and x["b1"] == b1), None)
        if p is None:
            print(f"{a}: 没有这一对")
            continue
        print(f"\n== 结尾小节线 {b1}（{p['t1_barline'] if 't1_barline' in p else p['t1']}）→ 开头小节线 {b0}"
              f"（{p['t0_barline'] if 't0_barline' in p else p['t0']}）：{p['bars']} 小节 {p['seconds']} 秒 ==")
        print(f"  音量 {p['level_before']} → {p['level_after']} dBFS（跳 {p['level_jump']:+.1f}；原曲在结尾处 {p['orig_jump_at_end']:+.1f}，"
              f"在开头处 {p['orig_jump_at_start']:+.1f}）；亮度 {p['centroid_before']} → {p['centroid_after']} Hz")
        print(f"  收 {p['end_chord']} 末拍 {p['end_last_beat']}（最后 100 ms {p['end_last100']}）→ 起 {p['start_chord']} 低音 {p['start_bass']}；"
              f"原曲接着是 {p['orig_next_chord']}")
        print(f"  接回去的小节 vs 原曲本来要去的小节：chroma {p['sim_after_chroma']} 音色 {p['sim_after_timbre']}；"
              f"收尾小节 vs t0 前一小节：chroma {p['sim_before_chroma']} 音色 {p['sim_before_timbre']}；"
              f"拍子 {p['timing_ms']:+.1f} ms（清楚程度 {p['timing_clarity']}）")
        for cls in ("D", "L", "P"):
            if cls in p["best"]:
                show_row(cls, p["best"][cls])
        for r in p["on_barline"]:
            show_row("线上", r)
    return 0


if __name__ == "__main__":
    sys.exit(main())
