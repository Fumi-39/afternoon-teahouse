"""按顺序把分析员甲的全部脚本跑一遍（只读原曲，结果写到 music_src/out/suno/song_c/f1_*.json 和 f1_log.txt）。

用法（在项目根目录）：python music_src/suno/song_c/f1/run_all.py
"""
import subprocess
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
OUT = HERE.parents[3] / "music_src" / "out" / "suno" / "song_c"

STEPS = [
    ["calibrate.py"],
    ["tempo.py", "biz_c"], ["tempo.py", "biz_a"], ["tempo.py", "biz_b"],
    ["meter.py", "biz_c"],
    ["grid.py", "biz_c"],
    ["edges.py", "biz_c"],
    ["structure.py", "biz_c"],
    ["sections.py"],
    ["endings.py"],
    ["compare.py"],
    # 验证办法本身：用同一套脚本去定 A、B 的小节线，应该得到已知的格子（A：0.03 秒起、2.4 秒；B：0.50 秒起、2.3759 秒）
    ["meter.py", "biz_a"], ["grid.py", "biz_a"],
    ["meter.py", "biz_b"], ["grid.py", "biz_b"],
]


def main() -> int:
    OUT.mkdir(parents=True, exist_ok=True)
    log = []
    for step in STEPS:
        cmd = [sys.executable, "-W", "ignore", str(HERE / step[0]), *step[1:]]
        p = subprocess.run(cmd, capture_output=True, cwd=str(HERE), env={**__import__("os").environ, "PYTHONIOENCODING": "utf-8"})
        text = p.stdout.decode("utf-8", "replace")
        log.append(f"\n######## {' '.join(step)} ########\n{text}")
        print(f"{' '.join(step)}: {'完成' if p.returncode == 0 else '出错'}")
        if p.returncode != 0:
            print(p.stderr.decode("utf-8", "replace")[-2000:])
            return 1
    (OUT / "f1_log.txt").write_text("".join(log), encoding="utf-8", newline="\n")
    print("全部输出记在 music_src/out/suno/song_c/f1_log.txt")
    return 0


if __name__ == "__main__":
    sys.exit(main())
