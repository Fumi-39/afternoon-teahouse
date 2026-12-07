"""核对速度和拍点栅格（T0 头尾电平、T1 折叠法测周期、T2 拍点与起音的重合度）。

用法：python music_src/suno/reconcile/check_tempo.py [key ...]
结果写到 RECON_CACHE/tempo_<key>.json，并打印摘要。
"""
import json
import sys

import numpy as np

import common as C

# 各曲「速度稳定」的区间（两位分析员给的区间取交集，再留一点边）
STABLE = {"biz_a": (3.0, 182.0), "biz_b": (3.0, 124.0), "title": (3.0, 145.0), "rest": (8.0, 170.0)}


def comb_score(env: np.ndarray, t: np.ndarray, period: float, harmonics=(1, 2, 4)) -> float:
    """把包络按 period 折叠后的脉冲清晰度：各次谐波的向量强度之和。"""
    s = 0.0
    tot = env.sum()
    for k in harmonics:
        s += abs(np.sum(env * np.exp(-2j * np.pi * k * t / period))) / tot
    return float(s)


def scan_period(env: np.ndarray, t: np.ndarray, p0: float, span: float = 0.012, n: int = 961) -> tuple:
    """在 p0 的 ±span 范围内细扫周期，返回 (最佳周期, 最佳分数, p0 处的分数)。"""
    ps = p0 * (1 + np.linspace(-span, span, n))
    sc = np.array([comb_score(env, t, p) for p in ps])
    i = int(np.argmax(sc))
    # 抛物线内插
    if 0 < i < n - 1:
        y0, y1, y2 = sc[i - 1], sc[i], sc[i + 1]
        d = 0.5 * (y0 - y2) / (y0 - 2 * y1 + y2)
        best = ps[i] + d * (ps[1] - ps[0])
    else:
        best = ps[i]
    return float(best), float(sc[i]), comb_score(env, t, p0)


def fold_profile(env: np.ndarray, t: np.ndarray, period: float, nbin: int = 96) -> np.ndarray:
    ph = np.mod(t / period, 1.0)
    idx = np.minimum((ph * nbin).astype(int), nbin - 1)
    return np.bincount(idx, weights=env, minlength=nbin) / np.maximum(np.bincount(idx, minlength=nbin), 1)


def sharpness(prof: np.ndarray) -> float:
    """折叠后轮廓的尖锐程度：最高的 1/12 相位占总量的比例（均匀时 = 1/12）。"""
    n = len(prof)
    k = max(1, n // 12)
    c = np.convolve(np.concatenate([prof, prof[:k]]), np.ones(k), mode="valid")[:n]
    return float(c.max() / prof.sum())


def local_phase_track(env: np.ndarray, period: float, harm: int, win: float = 20.0, hop: float = 5.0) -> tuple:
    """滑窗里量脉冲相对固定周期栅格的时间偏移（秒），用来看漂移。"""
    f = harm / period
    n = len(env)
    t = np.arange(n) / C.ENV_SR
    carrier = np.exp(-2j * np.pi * f * t)
    w = int(win * C.ENV_SR)
    h = int(hop * C.ENV_SR)
    hann = np.hanning(w)
    centers, offs, mags = [], [], []
    for a in range(0, n - w + 1, h):
        seg = env[a:a + w] * hann
        c = np.sum(seg * carrier[a:a + w])
        centers.append((a + w / 2) / C.ENV_SR)
        offs.append(-np.angle(c) / (2 * np.pi * f))      # 脉冲相对 t=0 栅格的偏移
        mags.append(abs(c) / max(seg.sum(), 1e-9))
    offs = np.array(offs)
    # 展开（偏移是以 1/f 为周期的）
    per = 1.0 / f
    un = np.unwrap(offs * 2 * np.pi / per) * per / (2 * np.pi)
    return np.array(centers), un, np.array(mags)


def coincidence(beats: np.ndarray, on_t: np.ndarray, on_s: np.ndarray, tol: float = 0.03) -> dict:
    """每个拍点 ±60 ms 内最近的起音；统计 ±tol 内命中率和偏移。"""
    if len(beats) == 0:
        return {"n": 0}
    j = np.searchsorted(on_t, beats)
    j0 = np.clip(j - 1, 0, len(on_t) - 1)
    j1 = np.clip(j, 0, len(on_t) - 1)
    d0, d1 = on_t[j0] - beats, on_t[j1] - beats
    d = np.where(np.abs(d0) < np.abs(d1), d0, d1)
    hit = np.abs(d) <= tol
    return {"n": int(len(beats)), "hit": float(hit.mean()),
            "median_ms": float(np.median(d[hit]) * 1000) if hit.any() else None,
            "iqr_ms": float(np.subtract(*np.percentile(d[hit], [75, 25])) * 1000) if hit.any() else None}


def thirds(beats: np.ndarray, lo: float, hi: float) -> list:
    e = np.linspace(lo, hi, 4)
    return [beats[(beats >= e[i]) & (beats < e[i + 1])] for i in range(3)]


def run(key: str, ra: dict, rb: dict) -> dict:
    F = C.features(key)
    env = F["env_all"].astype(np.float64)
    n = len(env)
    t = np.arange(n) / C.ENV_SR
    lo, hi = STABLE[key]
    sel = (t >= lo) & (t < hi)
    res = {"key": key, "stable_region": [lo, hi]}

    # ---- T0 头尾电平（50 ms 一格）----
    pw = F["pow_1ms"].astype(np.float64)
    dur = float(F["dur"])
    head = [round(C.rms_db(pw, i * 0.05, (i + 1) * 0.05), 1) for i in range(60)]
    tail = [round(C.rms_db(pw, dur - 3.0 + i * 0.05, dur - 3.0 + (i + 1) * 0.05), 1) for i in range(60)]
    res["head_50ms_db"] = head
    res["tail_50ms_db"] = tail
    # 第一处高过 -50 / -35 dBFS 的时间；最后一处
    p10 = np.array([C.rms_db(pw, i * 0.01, (i + 1) * 0.01) for i in range(int(dur * 100))])
    for thr in (-55, -45, -35, -28):
        idx = np.where(p10 > thr)[0]
        res[f"first_above_{-thr}"] = round(float(idx[0] * 0.01), 2)
        res[f"last_above_{-thr}"] = round(float((idx[-1] + 1) * 0.01), 2)

    # ---- T1 周期 ----
    pa, pb = ra["beat_period_s"], 60.0 / rb["tempo_bpm"]
    best, sc_best, sc_a = scan_period(env[sel], t[sel], pa)
    sc_b = comb_score(env[sel], t[sel], pb)
    res["period_claim_a"] = pa
    res["period_claim_b"] = pb
    res["period_mine_comb"] = best
    res["bpm_mine_comb"] = 60.0 / best
    res["comb_score_at_a_b_best"] = [sc_a, sc_b, sc_best]
    # 八度：在 P/2、P、2P、4P（小节）、3P（假如三拍子）上的折叠清晰度
    res["sharpness"] = {name: sharpness(fold_profile(env[sel], t[sel], best * m))
                        for name, m in [("P/2", 0.5), ("P", 1.0), ("2P", 2.0), ("3P", 3.0), ("4P", 4.0), ("8P", 8.0)]}
    # 只用基频（k=1）的向量强度：哪个周期上「每个周期只有一个主峰」
    res["vs_k1"] = {name: comb_score(env[sel], t[sel], best * m, harmonics=(1,))
                    for name, m in [("P/2", 0.5), ("P", 1.0), ("2P", 2.0), ("3P", 3.0), ("4P", 4.0)]}
    low = F["env_low"].astype(np.float64)
    res["vs_k1_low"] = {name: comb_score(low[sel], t[sel], best * m, harmonics=(1,))
                        for name, m in [("P/2", 0.5), ("P", 1.0), ("2P", 2.0), ("3P", 3.0), ("4P", 4.0)]}

    # ---- 漂移：相位斜率 ----
    ctr, off, mag = local_phase_track(env, pa, harm=2, win=20.0, hop=5.0)
    ok = (ctr >= lo + 5) & (ctr <= hi - 5)
    slope, icpt = np.polyfit(ctr[ok], off[ok], 1)
    res["phase_slope_s_per_s"] = float(slope)
    res["period_mine_phase"] = pa * (1 + slope)
    res["bpm_mine_phase"] = 60.0 / (pa * (1 + slope))
    resid = off[ok] - (slope * ctr[ok] + icpt)
    res["phase_resid_ms_max"] = float(np.abs(resid).max() * 1000)
    res["phase_resid_ms_rms"] = float(np.sqrt(np.mean(resid ** 2)) * 1000)
    # 局部速度（相邻窗的偏移差分 → 30 秒跨度）
    loc = []
    for i in range(len(ctr)):
        j = i + 6                                   # 6 个 hop = 30 s
        if j < len(ctr):
            s = (off[j] - off[i]) / (ctr[j] - ctr[i])
            loc.append([round(float((ctr[i] + ctr[j]) / 2), 1), round(60.0 / (pa * (1 + s)), 3),
                        round(float(min(mag[i:j + 1])), 3)])
    res["local_bpm_30s"] = loc
    res["offset_track_ms"] = [[round(float(c), 1), round(float(o * 1000), 1), round(float(m), 3)]
                              for c, o, m in zip(ctr, off - off[ok][0], mag)]

    # ---- T2 拍点与起音的重合 ----
    on_t, on_s = C.pick_onsets(env)
    res["n_onsets"] = int(len(on_t))
    grids = {
        "A_beats": np.array(ra["beat_times_s"]),
        "B_beats": np.array(rb["beat_times_s"]),
        "A_bars": np.array(ra["bar_lines_s"]),
        "B_bars": np.array(rb["bar_times_s"]),
    }
    co = {}
    for name, g in grids.items():
        g = g[(g >= lo) & (g < hi)]
        row = {"all": coincidence(g, on_t, on_s)}
        for i, part in enumerate(thirds(g, lo, hi)):
            row[f"third{i + 1}"] = coincidence(part, on_t, on_s)
        if name.endswith("beats"):
            per = np.median(np.diff(g))
            row["ctrl_quarter_shift"] = coincidence(g + per / 4, on_t, on_s)
            row["ctrl_half_shift"] = coincidence(g + per / 2, on_t, on_s)
            # 周期 +1% 的对照
            g2 = g[0] + (g - g[0]) * 1.01
            row["ctrl_period_plus1pct"] = coincidence(g2, on_t, on_s)
        co[name] = row
    res["coincidence"] = co
    return res


def main() -> None:
    ra, rb = C.load_reports()
    keys = sys.argv[1:] or C.KEYS
    for k in keys:
        r = run(k, ra[k], rb[k])
        (C.CACHE / f"tempo_{k}.json").write_text(json.dumps(r, indent=1), encoding="utf-8")
        print(f"== {k}")
        print(f"  first above -55/-45/-35/-28 dBFS: {r['first_above_55']} {r['first_above_45']} {r['first_above_35']} {r['first_above_28']}"
              f" | last above: {r['last_above_55']} {r['last_above_45']} {r['last_above_35']} {r['last_above_28']}")
        print("  head 0-3s (50ms):", " ".join(f"{v:.0f}" for v in r["head_50ms_db"]))
        print("  tail last 3s    :", " ".join(f"{v:.0f}" for v in r["tail_50ms_db"]))
        print(f"  period A {r['period_claim_a']:.6f}  B {r['period_claim_b']:.6f}  mine(comb) {r['period_mine_comb']:.6f}"
              f"  mine(phase) {r['period_mine_phase']:.6f}")
        print(f"  bpm mine comb {r['bpm_mine_comb']:.4f} phase {r['bpm_mine_phase']:.4f}; comb score at A/B/best {r['comb_score_at_a_b_best']}")
        print(f"  phase resid vs straight line: max {r['phase_resid_ms_max']:.1f} ms rms {r['phase_resid_ms_rms']:.1f} ms")
        print("  sharpness:", {k2: round(v, 3) for k2, v in r["sharpness"].items()})
        print("  vs_k1 all:", {k2: round(v, 3) for k2, v in r["vs_k1"].items()})
        print("  vs_k1 low:", {k2: round(v, 3) for k2, v in r["vs_k1_low"].items()})
        print("  local bpm (30 s spans): " + " ".join(f"{c:.0f}:{b:.2f}" for c, b, m in r["local_bpm_30s"][::2]))
        for name, row in r["coincidence"].items():
            s = f"  {name}: " + " | ".join(
                f"{kk} hit {vv['hit'] * 100:.0f}% med {vv['median_ms']:+.1f} iqr {vv['iqr_ms']:.1f}" if vv.get("n") and vv["median_ms"] is not None
                else f"{kk} n/a" for kk, vv in row.items())
            print(s)


if __name__ == "__main__":
    main()
