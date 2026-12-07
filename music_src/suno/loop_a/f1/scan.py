"""第三步：大范围扫描。起点每半小节一个，循环长度从 20 小节（48 秒）到全曲，
每个点对试 3 种过渡长度，全部照成品的做法做出接缝再量。

用法：python music_src/suno/loop_a/f1/scan.py
输出：music_src/out/suno/loop_a/f1/scan.json（全部结果）、屏幕上打印筛出来的前几十个

「扣分」是我自己定的筛选办法，只用来从几千个里挑出值得细看的，不是听感的结论：
  相似度   1 - (前1 + 后1)/2            （接缝贴身的一小节像不像）
  音量     接缝前后 2.4 秒的台阶超过 2 dB 的部分 / 2；循环回去比原曲该接的那段差超过 1.5 dB 的部分 / 1.5
  频段     循环回去比原曲该接的那段，哪个频段差得最多，超过 4 dB 的部分 / 4
  过渡     凹陷超过 1.5 dB 的部分 / 1.5；鼓包超过 2 dB 的部分 / 2
  双音     最严重的一对的分数
  半音     每一对 0.5
  无头音   叠进来的声音一开始就比被换掉的响 6 dB 以上、而且它的起音在 120 毫秒以前：超过的部分 / 6
  硬切     过渡不到 0.15 秒、被切掉的声音比 -22 dBFS 响、接缝后又没有同样的音接着：1
"""
import numpy as np

from common import BAR, GRID0, START, SEAM_PAD, STEPS_PER_BAR, load_json, save_json
from seam import Natural, biz_a_grid, measure
from ssm import Sim, WINDOWS, step_features
from track import Track

XFS = [0.06, 0.25, 0.6]
MIN_BARS = 20


def local_offsets() -> dict:
    """每条小节线附近，真正的起音比名义上的小节线晚多少毫秒（取前后 2 小节的中位数）"""
    sv = load_json("survey.json")
    rows = {r["bar"]: r for r in sv["bars"]}
    strong = sv["onset_strong"]
    out = {}
    for b in rows:
        vals = [rows[c]["onset_off_ms"] for c in range(b - 2, b + 3)
                if c in rows and rows[c]["onset_off_ms"] is not None and rows[c]["onset_str"] > strong]
        out[b] = float(np.median(vals)) if vals else 0.0
    return out


def penalty(r: dict) -> dict:
    p = {}
    p["sim"] = 1.0 - 0.5 * (r["pre1_all"] + r["post1_all"])
    p["level"] = max(0.0, abs(r["step24"]) - 2.0) / 2.0
    if r.get("post_diff24") is not None:
        p["level"] += max(0.0, abs(r["post_diff24"]) - 1.5) / 1.5
    bpd = r.get("band_post_diff")
    p["band"] = max(0.0, max(abs(v) for v in bpd.values()) - 4.0) / 4.0 if bpd else 0.0
    p["xfade"] = max(0.0, -r["xfade_dev_min"] - 1.5) / 1.5 + max(0.0, r["xfade_dev_max"] - 2.0) / 2.0
    p["flam"] = r["flam_max"]
    p["clash"] = 0.5 * len(r["clash"]["pairs"])
    age = r["in_onset_age_ms"]
    over = r["in_start_level"] - r["out_cut_level"] - 6.0
    p["headless"] = over / 6.0 if (over > 0 and (age is None or age > 120)) else 0.0
    p["hardcut"] = 1.0 if (r["xf"] < 0.15 and r["out_cut_level"] > -22.0 and r["tone_carry"] < 0.5) else 0.0
    p["total"] = sum(p.values())
    return {k: round(v, 3) for k, v in p.items()}


def main() -> int:
    tr = Track("biz_a")
    nat = Natural(tr, biz_a_grid())
    sim = Sim(step_features())
    offs = local_offsets()
    n_half = int((tr.dur - GRID0) / (BAR / 2))
    results = []
    sim_cache = {}

    def sims(k0: int, lag: int) -> dict:
        if lag not in sim_cache:
            sim_cache[lag] = {wn: sim.combined(lag, w) for wn, w in WINDOWS.items() if wn in ("1", "4")}
        c = sim_cache[lag]
        out = {}
        for wn, w in (("1", 16), ("4", 64)):
            post = c[wn][k0] if k0 < len(c[wn]) else np.nan
            pre = c[wn][k0 - w] if k0 - w >= 0 else np.nan
            out[f"pre{wn}_all"] = None if np.isnan(pre) else round(float(pre), 3)
            out[f"post{wn}_all"] = None if np.isnan(post) else round(float(post), 3)
        return out

    for h0 in range(1, n_half):                       # 起点：每半小节
        t0 = GRID0 + h0 * BAR / 2
        b0 = h0 // 2
        for lag_b in range(MIN_BARS, 78):
            t1_nom = t0 + lag_b * BAR
            if t1_nom > tr.dur - 0.02:
                break
            b1 = b0 + lag_b
            delta = (offs.get(b1, 0.0) - offs.get(b0, 0.0)) / 1000.0
            t1 = round(t1_nom + delta, 3)
            k0 = h0 * STEPS_PER_BAR // 2
            s = sims(k0, lag_b * STEPS_PER_BAR)
            if s["pre1_all"] is None:
                continue
            if s["post1_all"] is None:
                s["post1_all"] = 0.0                    # 终点已经贴着曲子结尾，没有「原曲本来要接的那一段」
            for xf in XFS:
                if t0 - xf - SEAM_PAD < START:
                    continue
                r = measure(tr, nat, round(t0, 3), t1, xf, START, exact=False, sims=False)
                r.update(s)
                r["lag_bars"], r["bar0"], r["delta_ms"] = lag_b, h0 / 2, round(delta * 1000)
                r["penalty"] = penalty(r)
                for k in ("heard_env",):
                    r.pop(k, None)
                results.append(r)
    print(f"量了 {len(results)} 个接缝")

    # 每个（起点，长度）只留扣分最少的那个过渡长度
    best = {}
    for r in results:
        key = (r["bar0"], r["lag_bars"])
        if key not in best or r["penalty"]["total"] < best[key]["penalty"]["total"]:
            best[key] = r
    rows = sorted(best.values(), key=lambda r: r["penalty"]["total"])

    def line(r):
        p = r["penalty"]
        return (f"  {r['lag_bars']:3d}节 {r['len_s']:6.1f}s  小节{r['bar0']:5.1f}  {r['t0']:7.2f}→{r['t1']:8.3f} xf{r['xf']:.2f}  "
                f"扣分 {p['total']:.2f} [像{p['sim']:.2f} 量{p['level']:.2f} 频{p['band']:.2f} 渡{p['xfade']:.2f} 双{p['flam']:.2f} "
                f"半{p['clash']:.1f} 无头{p['headless']:.2f} 切{p['hardcut']:.0f}]  前1 {r['pre1_all']:.2f} 后1 {r['post1_all']:.2f}  "
                f"台阶 {r['step24']:+.1f}  回放差 {r.get('post_diff24')}")

    print("\n扣分最少的 40 个（不限长度）：")
    for r in rows[:40]:
        print(line(r))
    for lo, hi in ((28, 40), (40, 56), (56, 78)):
        print(f"\n循环 {lo}～{hi - 1} 小节（{lo * BAR:.0f}～{(hi - 1) * BAR:.0f} 秒）里扣分最少的 20 个：")
        sub = [r for r in rows if lo <= r["lag_bars"] < hi]
        for r in sub[:20]:
            print(line(r))

    save_json("scan.json", {"xfs": XFS, "count": len(results), "best_per_pair": rows[:1500]})
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
