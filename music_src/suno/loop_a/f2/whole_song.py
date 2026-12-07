"""「整首放完再从头来」这条退路：尾奏从哪里开始变轻、最后的余音到哪里、文件是怎么结束的、回到开头要不要留空。

用法：python music_src/suno/loop_a/f2/whole_song.py   → whole_song.json
（要先跑 bar_table.py）
"""
import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
import common as C  # noqa: E402
import seamlib as S  # noqa: E402


def main() -> int:
    bars = C.read_json("bars.json")
    song = S.Song()
    st = song.st
    dur = len(st) / C.SR

    # 1) 尾奏从哪里开始变轻：每小节的音量，和主题 B / 再现的平均比
    body = np.mean([b["rms"] for b in bars[26:42]])
    tail = [{"bar": b["bar"], "t": b["t"], "rms": b["rms"], "vs_body": round(b["rms"] - body, 1),
             "sub": b["sub"], "centroid": b["centroid"]} for b in bars[59:]]
    first_light = next((r for r in tail if r["vs_body"] <= -3.0 and r["bar"] >= 64), None)

    # 2) 最后一个音：起音在哪里，之后每 100 ms 的音量
    ons = song.onsets_between(180.0, dur)
    last_onsets = [[round(t, 3), round(s, 2)] for t, s in ons[-8:]]
    final_onset = ons[-1][0] if ons else None
    # 文件最后一帧的起音是文件被截断造成的假象，不算
    real = [t for t, s in ons if t < dur - 0.05]
    final_onset = real[-1] if real else None
    decay = []
    t = 184.8
    while t + 0.1 <= dur + 1e-9:
        decay.append([round(t, 2), round(song.level(t, t + 0.1), 1)])
        t += 0.1
    # 最后 60 ms：有没有淡出，最后几个采样点还有多大
    k = C.n(0.01)
    last_10ms = [round(C.rms_db(st[len(st) - (i + 1) * k:len(st) - i * k]), 1) for i in range(6)][::-1]
    last_sample_peak = float(np.max(np.abs(st[-48:])))

    # 余音掉到某个音量以下的时间
    def below(th: float):
        for tt, lv in decay:
            if tt > (final_onset or 185.0) and lv <= th:
                return tt
        return None

    # 3) 开头：咔哒声之后到音乐起来
    head = [[round(a, 2), round(song.level(a, a + 0.05), 1)] for a in np.arange(0.0, 1.2, 0.05)]
    head_onsets = [[round(t, 3), round(s, 2)] for t, s in song.onsets_between(0.5, 2.6)]

    # 4) 如果用 render_loop 的做法做「整首循环」：t0 最早只能到 start + 0.25 + xf（render_loop 的要求，不留余量）
    #    a. 把弱起（0.90 秒起）整个留住：t0 = 1.135、xf = 0.03，过渡在 [0.855, 0.885)，之后原样；结束音只响一小会儿
    #    b. 同上，过渡长一点
    #    c. 让结束音响到文件最后：t1 = 186.88，t0 = 2.08；弱起的几个音就没有了
    #    d. 不要结束音也不要弱起：结束句（第 76 小节）后面直接接前奏的第一个重拍（第 1 小节），76 小节
    #    e. 同 d，循环点正好在小节线上、过渡 0.5 秒（对照）
    #    f. 结束句也不要：尾声收住的地方（第 73 条小节线）直接接前奏的第一个重拍，72 小节（= 候选 dacapo_173）
    opts = []
    for tag, nb, t0, xf in [("a", 77, 1.135, 0.03), ("b", 77, 1.155, 0.05), ("c", 77, 2.08, 0.03),
                            ("d", 76, 2.65, 0.02), ("e", 76, 2.43, 0.5), ("f", 72, 2.65, 0.02)]:
        t1 = round(t0 + nb * C.BAR, 3)
        if C.n(t1) > len(st) or not (C.START <= t0 - xf - C.SEAM_PAD):
            opts.append({"tag": tag, "bars": nb, "t0": t0, "t1": t1, "xfade": xf, "ok": False,
                         "why": "超出原曲，或者 t0 前面不够放过渡"})
            continue
        t0r, t1r = round(t0 / 0.005) * 0.005, round(t1 / 0.005) * 0.005
        a = S.seam_artifacts(song, t0r, t1r, xf)
        c = S.seam_context(song, t0r, t1r, xf)
        heard = None if final_onset is None else round(max(0.0, t1 - C.SEAM_PAD - xf - final_onset), 3)
        opts.append({"tag": tag, "bars": nb, "seconds": round(nb * C.BAR, 1), "t0": t0, "t1": t1, "xfade": xf, "ok": True,
                     "final_chord_heard_s": heard,
                     **{k2: round(v, 3) for k2, v in a.items()}, **c})

    out = {"duration": round(dur, 3), "body_level_bars_26_41": round(float(body), 1),
           "tail_bars": tail, "first_light_bar": first_light,
           "last_onsets": last_onsets, "final_chord_onset": None if final_onset is None else round(final_onset, 3),
           "decay_100ms": decay, "decay_below_-30": below(-30.0), "decay_below_-35": below(-35.0),
           "decay_below_-40": below(-40.0), "last_60ms_in_10ms_steps_db": last_10ms,
           "last_ms_peak": round(last_sample_peak, 5),
           "head_50ms": head, "head_onsets": head_onsets, "render_loop_options": opts}
    C.write_json("whole_song.json", out)

    print(f"原曲 {dur:.3f} 秒；主题 B（第 26–41 小节）平均 {body:.1f} dBFS")
    print("尾奏每小节：")
    for r in tail:
        print(f"  小节 {r['bar']:>2} {r['t']:>7.2f}  {r['rms']:>6.1f} dBFS（比主题 B {r['vs_body']:+.1f}） 低音段 {r['sub']:>6.1f}  亮度 {r['centroid']}")
    print("开始变轻（比主题 B 轻 3 dB 以上）:", first_light)
    print("最后几个起音:", last_onsets, "→ 结束音起音", final_onset)
    print("结束音之后每 100 ms:", decay)
    print("掉到 -30 / -35 / -40 dBFS 以下的时间:", below(-30.0), below(-35.0), below(-40.0))
    print("文件最后 60 ms（每 10 ms）:", last_10ms, "最后 1 ms 的峰值:", round(last_sample_peak, 5))
    print("开头每 50 ms:", head)
    print("开头的起音:", head_onsets)
    for o in opts:
        print("render_loop 做整首循环:", o)
    return 0


if __name__ == "__main__":
    sys.exit(main())
