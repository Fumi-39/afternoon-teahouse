"""把分析员乙的全部脚本按顺序跑一遍，屏幕上的输出同时存进 music_src/out/suno/song_c/f2_log.txt。

只读原曲和已有的成品，不改任何已有的文件；写出来的东西都在 music_src/out/suno/song_c/ 里，名字以 f2_ 开头。
报告 f2_report.md 是人写的，这个脚本不会动它；报告里的数都能在 f2_log.txt 里找到。

用法（项目根目录下）：python music_src/suno/song_c/f2/run_all.py
"""
import subprocess
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
OUT = HERE.parents[2] / "out" / "suno" / "song_c"

STEPS = [
    ("s01_period.py", ["biz_c"]),                 # 小节、拍子有多长
    ("s02_grid.py", ["biz_c"]),                   # 小节格子、重拍、速度稳不稳 → f2_final_grid.json
    ("s03_head_tail.py", ["biz_c"]),              # 开头和结尾
    ("s05_bars.py", ["biz_c"]),                   # 每小节的表、自相似、段落表
    ("s06_endings.py", []),                       # 在哪里结束
    ("s04_zoom.py", ["biz_c", "0.30:0.62", "92.40:92.90", "110.60:111.36", "119.30:119.46", "120.90:121.08", "--step", "0.01"]),
    ("s04_zoom.py", ["biz_c", "0:3.5", "89.9:94.0", "108.6:112.4", "115.5:121.08"]),
    ("s04_zoom.py", ["biz_a", "98.4:100.9", "0.85:2.6"]),
    ("s07_handoff.py", []),                       # 两首歌怎么接
    ("s08_compare.py", []),                       # A、B、C 对比
    ("s09_selfcheck.py", []),                     # 自查
]


def main() -> int:
    OUT.mkdir(parents=True, exist_ok=True)
    log = []
    for name, args in STEPS:
        head = f"\n\n######## {name} {' '.join(args)} ########\n"
        print(head, end="")
        p = subprocess.run([sys.executable, str(HERE / name), *args], capture_output=True, text=True, encoding="utf-8")
        print(p.stdout, end="")
        if p.returncode != 0:
            print(p.stderr)
            print(f"{name} 出错了（返回 {p.returncode}），后面的不跑了")
            return 1
        log.append(head + p.stdout)
    (OUT / "f2_log.txt").write_text("".join(log), encoding="utf-8", newline="\n")
    print("\n全部跑完，输出存在 music_src/out/suno/song_c/f2_log.txt")
    return 0


if __name__ == "__main__":
    sys.exit(main())
