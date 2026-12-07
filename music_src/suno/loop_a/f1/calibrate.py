"""校准：把同一套量法放到「已经盲听过」的接缝上，看听得出和听不出的接缝，数字上差在哪里。

标题曲、商店曲的这几个接缝，Gemini 在卡 G3 里盲听打过分（0 = 听不出，5 = 一听就听出）。
答案抄自 docs/agent_reports/G3_gemini_blind_test.md。
「乱剪」的两个对照当时是硬切（没有过渡），这里用 0.03 秒的过渡来近似。

用法：python music_src/suno/loop_a/f1/calibrate.py
输出：music_src/out/suno/loop_a/f1/calibrate.json
"""
import numpy as np

from common import save_json
from seam import Natural, brief, measure
from track import Track

CASES = [
    # 曲子，t0，t1，xf，start，盲听分，说明
    ("title", 77.44, 128.72, 0.8, 0.09, 0, "标题曲现在用的循环：听不出"),
    ("title", 51.85, 128.72, 0.8, 0.0, 5, "标题曲原来的方案：两头都是主题进来，但一听就听出"),
    ("title", 60.0, 100.0, 0.03, 0.0, 4, "对照：故意乱剪"),
    ("rest", 65.765, 151.098, 0.5, 0.10, 0, "商店曲现在用的循环：听不出"),
    ("rest", 44.432, 108.432, 0.5, 0.10, 0, "商店曲另一个候选：听不出"),
    ("rest", 87.098, 151.098, 0.5, 0.10, 2, "商店曲另一个候选：仔细听才察觉（声场突然变厚）"),
    ("rest", 30.5, 120.0, 0.03, 0.10, 5, "对照：故意乱剪"),
]


def main() -> int:
    tracks, nats, out = {}, {}, []
    for key, t0, t1, xf, start, score, note in CASES:
        if key not in tracks:
            tracks[key] = Track(key)
            nats[key] = Natural(tracks[key], list(np.arange(10.0, tracks[key].dur - 10.0, 2.0)))
        r = measure(tracks[key], nats[key], t0, t1, xf, start)
        r["key"], r["blind_score"], r["note"] = key, score, note
        out.append(r)
        print(f"[{key} 盲听 {score} 分] {note}")
        print("   " + brief(r))
        print(f"   循环回去比原曲本来要接的：音量 {r['post_diff24']}，频段 {r.get('band_post_diff')}，频谱形状差 {r.get('replay_spec_diff')}")
        print(f"   过渡段两路的音：出 {r['notes_out']}  入 {r['notes_in']}")
        print(f"   前1 {r['pre1']}  后1 {r['post1']}")
    save_json("calibrate.json", out)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
