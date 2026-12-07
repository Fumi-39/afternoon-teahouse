"""从 scan.json 里查某几个（起点小节，循环小节数）的结果。

用法：python music_src/suno/loop_a/f1/scan_query.py 26:33 9:50 17:34
      python music_src/suno/loop_a/f1/scan_query.py lag=50        # 某个长度里扣分最少的 12 个
"""
import sys

from common import load_json


def line(r: dict) -> str:
    p = r["penalty"]
    bpd = r.get("band_post_diff") or {}
    return (f"{r['lag_bars']:3d}节 小节{r['bar0']:5.1f} {r['t0']:7.2f}→{r['t1']:8.3f} xf{r['xf']:.2f} 扣分{p['total']:.2f} "
            f"[像{p['sim']:.2f} 量{p['level']:.2f} 频{p['band']:.2f} 渡{p['xfade']:.2f} 双{p['flam']:.2f} 半{p['clash']:.1f} 无头{p['headless']:.2f} 切{p['hardcut']:.0f}] "
            f"前1 {r['pre1_all']} 后1 {r['post1_all']} 前4 {r['pre4_all']} 后4 {r['post4_all']} | 台阶 {r['step06']:+.1f}/{r['step24']:+.1f}({r['step24_pct']}%) "
            f"回放差 {r.get('post_diff24')} 频段回放差 {' '.join(f'{k}{v:+.0f}' for k, v in bpd.items())} | "
            f"换景 {r['novelty']}({r['novelty_pct']}%) 叠入 {r['in_zone_level']} 原 {r['out_zone_level']} 细调 {r['fine_lag_ms']:+.0f}ms(r={r['fine_lag_r']:.2f})")


def main() -> int:
    rows = load_json("scan.json")["best_per_pair"]
    for arg in sys.argv[1:]:
        if arg.startswith("lag="):
            lag = int(arg[4:])
            sub = sorted([r for r in rows if r["lag_bars"] == lag], key=lambda r: r["penalty"]["total"])[:12]
        else:
            b, lag = arg.split(":")
            sub = [r for r in rows if abs(r["bar0"] - float(b)) < 0.01 and r["lag_bars"] == int(lag)]
        if not sub:
            print(f"{arg}: 没有（可能扣分太多，没存进前 1500 个）")
        for r in sub:
            print(line(r))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
