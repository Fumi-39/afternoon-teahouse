"""查两处（原曲秒数）前后像不像：前 1 / 2 / 4 小节、后 1 / 2 / 4 小节（用 selfsim.py 存下来的每格特征）。

用法：python music_src/suno/loop_a/check/sim_at.py 16.83 158.43 [更多的成对时间 ...]
"""
import sys

import numpy as np

import common as c
import selfsim as ss


def main() -> None:
    f = dict(np.load(c.OUT / "slots.npz"))
    q = c.load_json("selfsim.json")
    print(f"基线 1 小节窗 p50/p95/p99 = {q['baseline_1bar']}；4 小节窗 = {q['baseline_4bar']}")
    args = [float(a) for a in sys.argv[1:]]
    print("   t0       t1    小节数 |  前4   前2   前1 |  后1   后2   后4 | 后1:音名 低音 频谱 节奏")
    for t0, t1 in zip(args[0::2], args[1::2]):
        s0 = int(round((t0 - c.BAR0) / ss.SLOT))
        s1 = int(round((t1 - c.BAR0) / ss.SLOT))
        row = []
        for w in (4, 2, 1):
            n_slots = w * ss.SPB
            if s0 - n_slots < 0:
                row.append(float("nan"))
            else:
                row.append(ss.window_sim(f, s0 - n_slots, s1 - n_slots, n_slots)["all"])
        post = []
        for w in (1, 2, 4):
            n_slots = w * ss.SPB
            if s1 + n_slots > len(f["rhythm"]):
                post.append(float("nan"))
            else:
                post.append(ss.window_sim(f, s0, s1, n_slots)["all"])
        p1 = ss.window_sim(f, s0, s1, ss.SPB) if s1 + ss.SPB <= len(f["rhythm"]) else None
        extra = (f"{p1['chroma']:.2f} {p1['bass']:.2f} {p1['shape']:.2f} {p1['rhythm']:.2f}" if p1 else "")
        print(f"{t0:7.2f}  {t1:7.2f}  {(t1 - t0) / c.BAR:6.2f} | {row[0]:.2f}  {row[1]:.2f}  {row[2]:.2f} | "
              f"{post[0]:.2f}  {post[1]:.2f}  {post[2]:.2f} | {extra}")


if __name__ == "__main__":
    main()
