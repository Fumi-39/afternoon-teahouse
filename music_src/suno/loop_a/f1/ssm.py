"""第二步：全曲自相似。把全曲切成十六分音符的小格（0.15 秒），算四种特征，
对每一个「相隔整数个小节」的点对，量它前面和后面的音乐像不像。

用法：python music_src/suno/loop_a/f1/ssm.py
输出：music_src/out/suno/loop_a/f1/ssm.json（点对排行、每个间隔的重复区、基线）
      music_src/out/suno/loop_a/f1/ssm_bar.npy（小节对小节的相似度矩阵，综合分）

相似度的算法（四种特征各算一次，再加权平均）：
  一个窗口里的所有小格特征连成一条长向量，两条长向量的夹角余弦。
  - chroma：C3 以上的 12 个音名的强度（和声 / 旋律）
  - bass  ：E1～B3 的 12 个音名的强度（低音走向）
  - mel   ：40 段频谱包络，每段先减掉全曲平均（配器 / 音色 / 响度的形状）
  - onset ：起音强度曲线，5 毫秒一格（节奏型）
"""
import numpy as np
from scipy.ndimage import gaussian_filter1d

from common import BAR, GRID0, OUT, SR, STEP, STEPS_PER_BAR, bar_time, save_json

WEIGHTS = {"chroma": 0.35, "bass": 0.15, "mel": 0.25, "onset": 0.25}
FEATS = list(WEIGHTS)
WINDOWS = {"h": 8, "1": 16, "2": 32, "4": 64}      # 半小节、1、2、4 小节（单位：小格）
MIN_LAG_BARS = 4


def step_features() -> dict:
    """每个小格（0.15 秒）一行的四种特征"""
    f = np.load(OUT / "feats.npz")
    hop_env, hop_pitch = int(f["hop_env"]) / SR, int(f["hop_pitch"]) / SR
    mel, onset = f["mel"].astype(np.float64), f["onset"].astype(np.float64)
    pitch, bass = f["pitch"].astype(np.float64), f["bass"].astype(np.float64)
    midi_lo, bass_lo = int(f["midi_lo"]), int(f["bass_lo"])
    dur = len(onset) * hop_env
    n_steps = int((dur - GRID0) // STEP)

    def fold(spec, lo, min_midi):
        ch = np.zeros((spec.shape[0], 12))
        for i in range(spec.shape[1]):
            if lo + i >= min_midi:
                ch[:, (lo + i) % 12] += spec[:, i]
        return ch

    ch_p, ch_b = fold(pitch, midi_lo, 48), fold(bass, bass_lo, 0)
    onset_s = gaussian_filter1d(onset, 2.0)       # 标准差 10 毫秒，容忍一点点时间抖动
    per_env, per_pitch = int(round(STEP / hop_env)), int(round(STEP / hop_pitch))
    out = {k: [] for k in FEATS}
    for k in range(n_steps):
        t = GRID0 + k * STEP
        a_e, a_p = int(round(t / hop_env)), int(round(t / hop_pitch))
        out["chroma"].append(np.sqrt(ch_p[a_p:a_p + per_pitch].mean(axis=0)))
        out["bass"].append(np.sqrt(ch_b[a_p:a_p + per_pitch].mean(axis=0)))
        out["mel"].append(np.log1p(mel[a_e:a_e + per_env].mean(axis=0) * 1e5))
        out["onset"].append(onset_s[a_e:a_e + per_env])
    out = {k: np.array(v) for k, v in out.items()}
    out["mel"] = out["mel"] - out["mel"].mean(axis=0, keepdims=True)
    return out


class Sim:
    """窗口相似度：用「沿对角线累加」的办法，一次算出所有点对"""

    def __init__(self, feats: dict):
        self.n = len(feats["chroma"])
        self.dot = {k: v @ v.T for k, v in feats.items()}
        self.en = {k: np.einsum("ij,ij->i", v, v) for k, v in feats.items()}
        self.cum_en = {k: np.concatenate([[0.0], np.cumsum(v)]) for k, v in self.en.items()}

    def diag(self, feat: str, lag: int, w: int) -> np.ndarray:
        """返回数组 s，s[k] = 窗口 [k, k+w) 和 [k+lag, k+lag+w) 的相似度；k 越界的地方是 nan"""
        d = np.diagonal(self.dot[feat], offset=lag)            # d[k] = F[k]·F[k+lag]
        m = len(d)
        out = np.full(self.n, np.nan)
        if m < w:
            return out
        c = np.concatenate([[0.0], np.cumsum(d)])
        num = c[w:] - c[:-w]                                   # k = 0..m-w
        ce = self.cum_en[feat]
        ks = np.arange(m - w + 1)
        ea = ce[ks + w] - ce[ks]
        eb = ce[ks + lag + w] - ce[ks + lag]
        out[:m - w + 1] = num / np.sqrt(np.maximum(ea * eb, 1e-18))
        return out

    def combined(self, lag: int, w: int) -> np.ndarray:
        return sum(WEIGHTS[k] * self.diag(k, lag, w) for k in FEATS)


def pre_of(post: np.ndarray, w: int) -> np.ndarray:
    """post[k] 是 [k, k+w) 的相似度；pre[k] = [k-w, k) 的相似度 = post[k-w]"""
    pre = np.full_like(post, np.nan)
    pre[w:] = post[:-w]
    return pre


def main() -> int:
    feats = step_features()
    sim = Sim(feats)
    n_steps = sim.n
    n_bars = n_steps // STEPS_PER_BAR
    print(f"{n_steps} 个小格，{n_bars} 个整小节")

    # ---- 基线：随便两个不相干的地方有多像（间隔 ≥ 4 小节，窗口 4 小节 / 1 小节，起点在小节线上）----
    base = {w: {k: [] for k in FEATS + ["all"]} for w in ("1", "4")}
    for lag_b in range(MIN_LAG_BARS, n_bars):
        lag = lag_b * STEPS_PER_BAR
        for wn in ("1", "4"):
            w = WINDOWS[wn]
            acc = np.zeros(n_steps)
            for k in FEATS:
                d = sim.diag(k, lag, w)[::STEPS_PER_BAR]
                base[wn][k].append(d[~np.isnan(d)])
                acc = acc + WEIGHTS[k] * sim.diag(k, lag, w)
            a = acc[::STEPS_PER_BAR]
            base[wn]["all"].append(a[~np.isnan(a)])
    baseline = {}
    for wn in base:
        baseline[wn] = {}
        for k, v in base[wn].items():
            v = np.concatenate(v)
            baseline[wn][k] = {"n": int(len(v)), "p50": round(float(np.percentile(v, 50)), 3),
                               "p90": round(float(np.percentile(v, 90)), 3), "p99": round(float(np.percentile(v, 99)), 3),
                               "p999": round(float(np.percentile(v, 99.9)), 3), "max": round(float(v.max()), 3)}
    print("基线（窗口 4 小节）：", {k: (v["p50"], v["p99"], v["max"]) for k, v in baseline["4"].items()})
    print("基线（窗口 1 小节）：", {k: (v["p50"], v["p99"], v["max"]) for k, v in baseline["1"].items()})

    # ---- 小节对小节的矩阵（综合分，窗口 1 小节）----
    bar_ssm = np.full((n_bars, n_bars), np.nan)
    for lag_b in range(0, n_bars):
        c = sim.combined(lag_b * STEPS_PER_BAR, 16)[::STEPS_PER_BAR][:n_bars - lag_b]
        for b, v in enumerate(c):
            bar_ssm[b, b + lag_b] = bar_ssm[b + lag_b, b] = v
    np.save(OUT / "ssm_bar.npy", bar_ssm)

    # ---- 每个间隔：哪些小节连着像（重复区）----
    thr1 = baseline["1"]["all"]["p99"]
    regions = []
    for lag_b in range(MIN_LAG_BARS, n_bars - 1):
        row = np.array([bar_ssm[b, b + lag_b] for b in range(n_bars - lag_b)])
        good = row > thr1
        b = 0
        while b < len(row):
            if good[b]:
                e = b
                while e + 1 < len(row) and good[e + 1]:
                    e += 1
                if e - b + 1 >= 2:
                    regions.append({"lag_bars": lag_b, "from_bar": b, "to_bar": e, "len_bars": e - b + 1,
                                    "mean_sim": round(float(row[b:e + 1].mean()), 3),
                                    "min_sim": round(float(row[b:e + 1].min()), 3)})
                b = e + 1
            else:
                b += 1
    regions.sort(key=lambda r: (-r["len_bars"], -r["mean_sim"]))
    print(f"\n重复区（连着 ≥2 小节都超过 1 小节基线的 p99={thr1}）：")
    for r in regions[:40]:
        print(f"  间隔 {r['lag_bars']:2d} 小节（{r['lag_bars'] * BAR:6.1f} 秒）：第 {r['from_bar']:2d}～{r['to_bar']:2d} 小节 ↔ "
              f"第 {r['from_bar'] + r['lag_bars']:2d}～{r['to_bar'] + r['lag_bars']:2d} 小节，"
              f"{r['len_bars']} 小节，平均 {r['mean_sim']:.3f}，最低 {r['min_sim']:.3f}")

    # ---- 所有点对：起点落在每一拍上（4 个小格），间隔整数个小节 ----
    pairs = []
    for lag_b in range(MIN_LAG_BARS, n_bars - 1):
        lag = lag_b * STEPS_PER_BAR
        per = {}
        for wn, w in WINDOWS.items():
            post = {k: sim.diag(k, lag, w) for k in FEATS}
            post["all"] = sum(WEIGHTS[k] * post[k] for k in FEATS)
            per[wn] = {"post": post, "pre": {k: pre_of(v, w) for k, v in post.items()}}
        for k0 in range(0, n_steps - lag, 4):
            vals = {}
            ok = True
            for wn in WINDOWS:
                for side in ("pre", "post"):
                    v = per[wn][side]["all"][k0]
                    if np.isnan(v):
                        ok = False
                    vals[f"{side}{wn}"] = v
            if not ok:
                continue
            both4 = 0.5 * (vals["pre4"] + vals["post4"])
            near = min(vals["pre1"], vals["post1"])
            rec = {"lag_bars": lag_b, "step": k0, "bar": round(k0 / STEPS_PER_BAR, 2),
                   "t0": round(GRID0 + k0 * STEP, 3), "t1": round(GRID0 + (k0 + lag) * STEP, 3),
                   "both4": round(float(both4), 4), "near1": round(float(near), 4),
                   **{k: round(float(v), 4) for k, v in vals.items()}}
            for feat in FEATS:
                rec[f"pre4_{feat}"] = round(float(per["4"]["pre"][feat][k0]), 3)
                rec[f"post4_{feat}"] = round(float(per["4"]["post"][feat][k0]), 3)
                rec[f"pre1_{feat}"] = round(float(per["1"]["pre"][feat][k0]), 3)
                rec[f"post1_{feat}"] = round(float(per["1"]["post"][feat][k0]), 3)
            pairs.append(rec)
    pairs.sort(key=lambda r: -r["both4"])
    print(f"\n一共 {len(pairs)} 个点对。前后各 4 小节平均相似度最高的 40 个：")
    print("  间隔  小节    t0       t1      前后4  前4    后4    前1    后1    前半   后半")
    for r in pairs[:40]:
        print(f"  {r['lag_bars']:3d}  {r['bar']:6.2f} {r['t0']:8.3f} {r['t1']:8.3f}  {r['both4']:.3f}  {r['pre4']:.3f}  {r['post4']:.3f}  "
              f"{r['pre1']:.3f}  {r['post1']:.3f}  {r['preh']:.3f}  {r['posth']:.3f}")

    # 每个间隔里最好的一个（看全貌）
    best_by_lag = {}
    for r in pairs:
        if r["lag_bars"] not in best_by_lag:
            best_by_lag[r["lag_bars"]] = r
    print("\n每个间隔里最好的点对：")
    for lag_b in sorted(best_by_lag):
        r = best_by_lag[lag_b]
        print(f"  间隔 {lag_b:2d} 小节（{lag_b * BAR:6.1f} 秒）：小节 {r['bar']:6.2f}（{r['t0']:.2f}→{r['t1']:.2f}）前后4 {r['both4']:.3f}  前4 {r['pre4']:.3f} 后4 {r['post4']:.3f}")

    # ---- 长循环（≥ 20 小节 = 48 秒）里，只看接缝附近 1 小节像不像（不要求前后 4 小节都像）----
    # 「收尾再起」「换段落」这类接法，前后 4 小节不会像，但接缝贴身的那一小节可以像
    long_pairs = [r for r in pairs if r["lag_bars"] >= 20]
    for r in long_pairs:
        r["local1"] = round(0.5 * (r["pre1"] + r["post1"]), 4)
        r["harm_pre1"] = round((0.35 * r["pre1_chroma"] + 0.15 * r["pre1_bass"]) / 0.5, 3)
        r["harm_post1"] = round((0.35 * r["post1_chroma"] + 0.15 * r["post1_bass"]) / 0.5, 3)
    by_local = sorted(long_pairs, key=lambda r: -r["local1"])
    by_post = sorted([r for r in long_pairs if r["step"] % STEPS_PER_BAR == 0], key=lambda r: -r["post1"])
    by_pre = sorted([r for r in long_pairs if r["step"] % STEPS_PER_BAR == 0], key=lambda r: -r["pre1"])

    def show(title, rows, count):
        print(f"\n{title}")
        print("  间隔  小节    t0       t1      前1    后1    前1和声 后1和声 前4    后4")
        seen = set()
        shown = 0
        for r in rows:
            key = (r["lag_bars"], int(r["bar"]))       # 同一个间隔、同一小节里只列一个
            if key in seen:
                continue
            seen.add(key)
            print(f"  {r['lag_bars']:3d}  {r['bar']:6.2f} {r['t0']:8.3f} {r['t1']:8.3f}  {r['pre1']:.3f}  {r['post1']:.3f}  "
                  f"{r['harm_pre1']:.3f}   {r['harm_post1']:.3f}   {r['pre4']:.3f}  {r['post4']:.3f}")
            shown += 1
            if shown >= count:
                break

    show("长循环：接缝前后各 1 小节平均最像的（去掉间隔 25 小节的那一族）", [r for r in by_local if r["lag_bars"] != 25], 40)
    show("长循环：起点在小节线上，接缝「之后」1 小节最像的（去掉间隔 25）", [r for r in by_post if r["lag_bars"] != 25], 30)
    show("长循环：起点在小节线上，接缝「之前」1 小节最像的（去掉间隔 25）", [r for r in by_pre if r["lag_bars"] != 25], 30)

    save_json("ssm.json", {"weights": WEIGHTS, "baseline": baseline, "regions": regions,
                           "pairs_top": pairs[:400], "best_by_lag": [best_by_lag[k] for k in sorted(best_by_lag)],
                           "long_by_local": by_local[:300], "long_by_post": by_post[:150], "long_by_pre": by_pre[:150]})
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
