"""把几张大表（小节线自查表、小节表）从 f1_*.json 里排成 Markdown，贴进报告用。

用法：python music_src/suno/song_c/f1/report_tables.py
先跑 run_all.py。结果写到 music_src/out/suno/song_c/f1_tables.md
"""
import sys

from common import OUT, load_json


def main() -> int:
    g = load_json("f1_grid_biz_c.json")
    st = load_json("f1_structure_biz_c.json")
    lines = ["### 表 A：每条小节线前后的起音强度（grid.py）", "",
             "每格 = 那个时刻 ±45 ms 内起音强度曲线的最大值。p = 一个脉冲（八分音符，0.288 秒）。「离线」= 最近的起音离小节线多少毫秒（正 = 比线晚）。", "",
             "| 条 | 时间 s | 全频 −2p | −1p | **线** | +1p | +2p | 低频 −2p | −1p | **线** | +1p | +2p | 离线 ms（全频/低频） | 判断 |",
             "|---|---|---|---|---|---|---|---|---|---|---|---|---|---|"]
    for r in g["table"]:
        a, lo = r["all"], r["low"]
        da = "—" if r["all_dev_ms"] is None else f"{r['all_dev_ms']:+.1f}"
        dl = "—" if r["low_dev_ms"] is None else f"{r['low_dev_ms']:+.1f}"
        lines.append(f"| {r['bar']} | {r['t']:.3f} | {a[0]:.1f} | {a[1]:.1f} | **{a[2]:.1f}** | {a[3]:.1f} | {a[4]:.1f} | "
                     f"{lo[0]:.1f} | {lo[1]:.1f} | **{lo[2]:.1f}** | {lo[3]:.1f} | {lo[4]:.1f} | {da} / {dl} | {r['verdict']} |")
    lines += ["", "### 表 B：小节表（structure.py）", "",
              "| 小节 | 起点 s | 音量 dBFS | 近似 LUFS | 亮度 Hz | 200 Hz 以下 | 起音数 | 最轻的 0.25 秒 dBFS | 和弦（前半 / 后半） | 最像的小节（相似度） |",
              "|---|---|---|---|---|---|---|---|---|---|"]
    for r in st["bars"]:
        sim = "、".join(f"{j}（{s:.2f}）" for j, s in r["most_similar"])
        lines.append(f"| {r['bar']} | {r['t']:.3f} | {r['rms_db']:.1f} | {r['lufs_approx']:.1f} | {r['centroid_hz']} | "
                     f"{r['low_share'] * 100:.0f}% | {r['onsets']} | {r['min_250ms_db']:.1f} | {r['chords'][0]} / {r['chords'][1]} | {sim} |")
    (OUT / "f1_tables.md").write_text("\n".join(lines) + "\n", encoding="utf-8", newline="\n")
    print("写好了 music_src/out/suno/song_c/f1_tables.md")
    return 0


if __name__ == "__main__":
    sys.exit(main())
