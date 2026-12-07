"""从头到尾把分析员乙的所有步骤重跑一遍（大约 5 分钟）。

每一步的打印都存到输出文件夹里的 <步骤名>_log.txt，这里只打印每一步用了多久、成不成功。
原曲只读；所有输出都在 music_src/out/suno/loop_a/f2/（不进仓库）。

用法：python music_src/suno/loop_a/f2/run_all.py            全部重跑
     python music_src/suno/loop_a/f2/run_all.py --from pick_candidates   从某一步开始
"""
import os
import subprocess
import sys
import time
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import common as C  # noqa: E402

STEPS = ["bar_table", "structure", "phrases", "seam_scan", "repeats", "whole_song",
         "pick_candidates", "verify_candidates", "make_report"]


def main() -> int:
    args = sys.argv[1:]
    first = args[1] if len(args) >= 2 and args[0] == "--from" else STEPS[0]
    assert first in STEPS, f"没有这一步：{first}"
    env = dict(os.environ, PYTHONIOENCODING="utf-8")
    out = C.ensure_out()
    for step in STEPS[STEPS.index(first):]:
        t = time.time()
        p = subprocess.run([sys.executable, "-W", "ignore", str(HERE / f"{step}.py")],
                           capture_output=True, env=env)
        log = p.stdout.decode("utf-8", "replace")
        if p.returncode != 0:
            log += "\n--- 出错 ---\n" + p.stderr.decode("utf-8", "replace")
        (out / f"{step}_log.txt").write_text(log, encoding="utf-8", newline="\n")
        print(f"{step}: {'好' if p.returncode == 0 else '出错'}（{time.time() - t:.0f} 秒）", flush=True)
        if p.returncode != 0:
            print(p.stderr.decode("utf-8", "replace")[-1500:])
            return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
