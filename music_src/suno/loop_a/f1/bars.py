"""从 survey.json 里把某几个小节的一行摘要打印出来（音量、低音、最强的几个音、起音偏差）。

用法：python music_src/suno/loop_a/f1/bars.py 5-9 15-17 38-42
"""
import sys

from common import load_json


def main() -> int:
    rows = {r["bar"]: r for r in load_json("survey.json")["bars"]}
    for arg in sys.argv[1:]:
        lo, _, hi = arg.partition("-")
        for b in range(int(lo), int(hi or lo) + 1):
            r = rows.get(b)
            if r is None:
                continue
            bd = r["bands"]
            print(f"小节 {b:2d}  {r['t']:7.2f}s  音量 {r['rms']:6.1f}（开头 {r['rms_first']:6.1f} 结尾 {r['rms_last']:6.1f} 最轻 {r['rms_min100']:6.1f}）"
                  f"  低音 {r['bass_note']:>3s}({r['bass_db']:+.0f})  最强的音 {'/'.join(r['top_notes'])}"
                  f"  sub {bd['sub']:6.1f} air {bd['air']:6.1f}  起音 {r['onsets']:2d} 个，小节线偏差 {r['onset_off_ms']} 毫秒")
        print()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
