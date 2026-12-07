"""把核对员的全部检查按顺序跑一遍（只读四个 *_src.wav 和两位分析员的 JSON，不改它们）。

用法（在仓库根目录）：
    set PYTHONIOENCODING=utf-8
    python -W ignore music_src/suno/reconcile/run_all.py > 某个临时文件.txt

中间结果（特征缓存、各项检查的 JSON）写到临时目录：环境变量 RECON_CACHE 指定的目录，
没设就是 系统临时目录/teahouse_reconcile_cache。不往仓库里写任何东西。
全部跑完约 4 分钟（第一次要算特征）。

各脚本做什么：
    compare_grids.py   两位分析员的小节线逐条对比
    calibrate.py       自己的起音检测的时间偏差（合成拨弦音）
    check_tempo.py     头尾电平；折叠法测周期；局部速度；拍点与起音的重合（含对照栅格）
    fit_grid.py        用自己检测到的小节线起音拟合恒速栅格，看漂移
    check_meter.py     小节相位（第 1 拍在哪）和每小节拍数
    check_loops.py     穷举循环点对 + 细查两位分析员提的点对
    phrase_loops.py    标题曲、商店曲所有「两头都在乐句开头」的循环点对
    check_ends.py      结束点前后 4 s 的响度、起音、和弦
    simulate_seam.py   按 build_suno.py 的拼法把接缝拼出来再量
    brightness.py      高频（亮度）随时间的变化、接缝两侧的频谱差
    bar_table.py       逐小节的表
    fine_levels.py     某个时间点附近 10–50 ms 一格的电平
    verify_mine.py     最后核对：6 个时间窗的拍点重合、点击音轨互相关、推荐时间点上的起音
"""
import subprocess
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent

STEPS = [
    ["compare_grids.py"],
    ["calibrate.py"],
    ["check_tempo.py"],
    ["fit_grid.py"],
    ["check_meter.py"],
    ["check_loops.py"],
    ["phrase_loops.py"],
    ["check_ends.py"],
    ["bar_table.py", "biz_a"],
    ["bar_table.py", "biz_b"],
    ["bar_table.py", "title"],
    ["bar_table.py", "rest"],
    ["brightness.py", "rest", "65.765", "151.10"],
    ["brightness.py", "title", "51.85", "128.72"],
    ["simulate_seam.py", "title", "51.85", "128.72"],
    ["simulate_seam.py", "title", "39.04", "115.87"],
    ["simulate_seam.py", "title", "77.44", "128.72"],
    ["simulate_seam.py", "rest", "65.765", "151.10"],
    ["simulate_seam.py", "rest", "87.10", "151.10"],
    ["simulate_seam.py", "rest", "44.435", "108.43"],
    ["simulate_seam.py", "biz_a", "84.04", "144.025"],
    ["fine_levels.py", "biz_a", "0", "1.4", "50"],
    ["fine_levels.py", "biz_a", "98.4", "100.9", "50"],
    ["fine_levels.py", "biz_a", "81.4", "81.9", "20"],
    ["fine_levels.py", "biz_b", "0", "0.8", "50"],
    ["fine_levels.py", "biz_b", "81.0", "81.6", "20"],
    ["fine_levels.py", "biz_b", "100.0", "100.5", "20"],
    ["fine_levels.py", "title", "0", "1.2", "50"],
    ["fine_levels.py", "rest", "0", "2.0", "50"],
    ["verify_mine.py"],
]


def main() -> int:
    for step in STEPS:
        print("\n" + "#" * 8 + " " + " ".join(step), flush=True)
        r = subprocess.run([sys.executable, "-W", "ignore", str(HERE / step[0]), *step[1:]], cwd=str(HERE))
        if r.returncode != 0:
            print(f"FAILED: {step} (exit {r.returncode})", flush=True)
            return r.returncode
    print("\nall steps finished", flush=True)
    return 0


if __name__ == "__main__":
    sys.exit(main())
