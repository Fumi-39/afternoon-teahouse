"""量速度：起音强度曲线 → 自相关 + 梳状滤波找出脉冲和小节的大概长度 → 用频谱的谐波峰把小节长度量细
→ 用起音时间做直线回归再量一次 → 分开头、中间、结尾各量一次，看速度漂不漂。

用法：python music_src/suno/song_c/f1/tempo.py [biz_c|biz_a|biz_b]
结果写到 music_src/out/suno/song_c/f1_tempo_<key>.json
"""
import sys

import numpy as np
from scipy import signal

from common import FPS, cached_flux, pick_peaks, refine_peak, save_json


def acf(o: np.ndarray, max_lag_s: float) -> tuple:
    """起音曲线的自相关（按重叠长度校正过）。返回 (延迟秒, 相关值)"""
    o = o - o.mean()
    n = len(o)
    m = int(max_lag_s * FPS)
    full = signal.fftconvolve(o, o[::-1], mode="full")[n - 1:n + m]
    full = full / (n - np.arange(m + 1))          # 重叠越短，除数越小（无偏估计）
    return np.arange(m + 1) / FPS, full / full[0]


def comb_score(ac: np.ndarray, lag: float, n_teeth: int = 8) -> float:
    """梳状滤波：延迟 lag 的 1～n_teeth 倍处的自相关平均值（都高，说明这个周期一直重复）"""
    vals = []
    for k in range(1, n_teeth + 1):
        p = k * lag * FPS
        i = int(np.floor(p))
        if i + 1 >= len(ac):
            break
        vals.append(ac[i] * (1 - (p - i)) + ac[i + 1] * (p - i))
    return float(np.mean(vals))


def spectrum(o: np.ndarray, nfft: int = 1 << 22) -> tuple:
    """起音曲线的幅度谱（补零到很长，频率分辨率 4.8e-5 Hz）"""
    w = np.hanning(len(o))
    X = np.abs(np.fft.rfft((o - o.mean()) * w, nfft))
    return np.fft.rfftfreq(nfft, 1.0 / FPS), X


def harmonic_fit(o: np.ndarray, t_lo: float, t_hi: float, harmonics, step: float = 2e-5) -> tuple:
    """在 [t_lo, t_hi] 里找一个周期 T，使起音谱在 k/T（k 取 harmonics）处的峰加起来最高。
    返回 (最好的 T, 各候选 T, 分数)"""
    f, X = spectrum(o)
    df = f[1]
    Ts = np.arange(t_lo, t_hi, step)
    score = np.zeros(len(Ts))
    for k in harmonics:
        idx = np.clip(np.round(k / Ts / df).astype(int), 0, len(X) - 1)
        score += X[idx] / X.max()
    return float(Ts[int(np.argmax(score))]), Ts, score


def onset_times(o: np.ndarray) -> np.ndarray:
    """起音曲线上的峰（细化到帧以内），秒"""
    idx = pick_peaks(o, FPS, min_gap=0.07, k=1.3, floor=0.15 * np.percentile(o, 99))
    return np.array([refine_peak(o, i) for i in idx]) / FPS


def regress_grid(times: np.ndarray, period: float, t0: float, tol: float = 0.2, rounds: int = 6) -> dict:
    """把起音时间对到「t0 + n*period」的格子上做直线回归（反复剔掉离得远的点）。
    tol：离格子多远以内才算数（周期的几分之几）。返回新的周期、起点、残差。"""
    p, z = period, t0
    for _ in range(rounds):
        n = np.round((times - z) / p)
        r = times - (z + n * p)
        keep = np.abs(r) < tol * p
        A = np.vstack([n[keep], np.ones(keep.sum())]).T
        (p, z), *_ = np.linalg.lstsq(A, times[keep], rcond=None)
        tol = max(tol * 0.7, 0.06)
    n = np.round((times - z) / p)
    r = times - (z + n * p)
    keep = np.abs(r) < tol * p
    return {"period": float(p), "t0": float(z), "n_used": int(keep.sum()), "n_all": int(len(times)),
            "resid_ms_std": float(np.std(r[keep]) * 1000), "n": n[keep], "r": r[keep], "t": times[keep]}


def main() -> int:
    key = sys.argv[1] if len(sys.argv) > 1 else "biz_c"
    fl = cached_flux(key)
    o = fl["all"]
    dur = len(o) / FPS
    out = {"key": key, "duration_s": round(dur, 3)}

    # ① 自相关：0.2～5 秒之间的峰
    lags, ac = acf(o, 20.0)
    pk = signal.find_peaks(ac[:int(5.0 * FPS)], prominence=0.05)[0]
    pk = pk[lags[pk] > 0.15]
    print(f"== {key}：自相关的峰（延迟秒 / 相关值 / 梳状分）==")
    rows = []
    for i in pk:
        lg = refine_peak(ac, i) / FPS
        rows.append((lg, float(ac[i]), comb_score(ac, lg)))
        print(f"  {lg:7.4f}  {ac[i]:6.3f}  {rows[-1][2]:6.3f}")
    out["acf_peaks"] = [[round(a, 4), round(b, 3), round(c, 3)] for a, b, c in rows]
    # 最短的强峰当作「脉冲」（最小的节奏单位）
    strong = [r for r in rows if r[1] > 0.5 * max(r[1] for r in rows)]
    pulse0 = strong[0][0]
    # 梳状分最高的延迟（0.8～5 秒）当作小节的初值
    bars = [r for r in rows if 0.8 <= r[0] <= 5.0]
    best = max(bars, key=lambda r: r[2])
    print(f"脉冲初值 {pulse0:.4f} s；梳状分最高的延迟 {best[0]:.4f} s（= {best[0] / pulse0:.2f} 个脉冲）")
    out["pulse_init"] = round(pulse0, 4)
    out["comb_best_lag"] = round(best[0], 4)

    # ② 用谐波峰量细：假设一小节 = 8 个脉冲（4/4，脉冲是八分音符），小节周期 T 在初值 ±1.5% 里找
    #    （拍号对不对由 meter.py 另外验证；这里只是把周期量细，换成别的倍数结果一样）
    t_init = 8 * pulse0
    T_all, Ts, sc = harmonic_fit(o, t_init * 0.985, t_init * 1.015, harmonics=(2, 4, 8, 16))
    T_p8, _, _ = harmonic_fit(o, t_init * 0.985, t_init * 1.015, harmonics=(8,))
    T_p16, _, _ = harmonic_fit(o, t_init * 0.985, t_init * 1.015, harmonics=(16,))
    T_low, _, _ = harmonic_fit(fl["low"], t_init * 0.985, t_init * 1.015, harmonics=(2, 4, 8))
    T_high, _, _ = harmonic_fit(fl["high"] + fl["mid"], t_init * 0.985, t_init * 1.015, harmonics=(4, 8, 16))
    print(f"小节周期（8 个脉冲）：四个谐波一起 {T_all:.5f} s；只用第 8 谐波 {T_p8:.5f}；只用第 16 谐波 {T_p16:.5f}；"
          f"只用低频段 {T_low:.5f}；只用中高频段 {T_high:.5f}")
    out["bar_harmonic_fit"] = {"all": round(T_all, 5), "h8": round(T_p8, 5), "h16": round(T_p16, 5),
                               "low_band": round(T_low, 5), "midhigh_band": round(T_high, 5)}

    # ③ 起音时间的直线回归（另一种量法）
    ot = onset_times(o)
    pulse = T_all / 8
    # 起点初值：把起音时间按脉冲周期折叠，取最集中的相位
    ph = np.angle(np.sum(np.exp(2j * np.pi * ot / pulse))) / (2 * np.pi) * pulse
    rg = regress_grid(ot, pulse, ph)
    T_reg = rg["period"] * 8
    print(f"起音回归：{rg['n_used']}/{rg['n_all']} 个起音落在脉冲格子上，脉冲 {rg['period'] * 1000:.3f} ms，"
          f"小节 {T_reg:.5f} s，残差标准差 {rg['resid_ms_std']:.1f} ms")
    out["bar_regression"] = {"bar": round(T_reg, 5), "pulse_ms": round(rg["period"] * 1000, 3),
                             "n_used": rg["n_used"], "n_all": rg["n_all"], "resid_ms_std": round(rg["resid_ms_std"], 2)}
    bar = 0.5 * (T_all + T_reg)
    print(f"两种量法相差 {abs(T_all - T_reg) * 1000:.2f} ms/小节；取平均 {bar:.5f} s → {240.0 / bar:.3f} BPM（按 4/4）")
    out["bar_seconds"] = round(bar, 5)
    out["bpm_if_4_4"] = round(240.0 / bar, 3)

    # ④ 速度稳不稳：分三段（开头、中间、结尾各约 1/3）各自回归；再把残差按时间分 8 段看漂移
    print("分段量（各段自己回归出的小节长度，和各段起音相对全曲格子的平均偏差）：")
    segs = []
    n_all, r_all, t_all = rg["n"], rg["r"], rg["t"]
    edges = np.linspace(0, dur, 4)
    for a, b in zip(edges[:-1], edges[1:]):
        sel = (ot >= a) & (ot < b)
        s = regress_grid(ot[sel], rg["period"], rg["t0"])
        m = (t_all >= a) & (t_all < b)
        segs.append({"from": round(float(a), 1), "to": round(float(b), 1), "bar": round(s["period"] * 8, 5),
                     "bpm": round(240.0 / (s["period"] * 8), 3), "n": s["n_used"],
                     "mean_offset_ms": round(float(np.mean(r_all[m]) * 1000), 2)})
        print(f"  {a:6.1f}～{b:6.1f} s：小节 {s['period'] * 8:.5f} s（{240.0 / (s['period'] * 8):.3f} BPM），"
              f"{s['n_used']} 个起音，相对全曲格子平均偏 {np.mean(r_all[m]) * 1000:+.2f} ms")
    out["thirds"] = segs
    drift = []
    edges = np.linspace(0, dur, 9)
    for a, b in zip(edges[:-1], edges[1:]):
        m = (t_all >= a) & (t_all < b)
        if m.sum() >= 5:
            drift.append({"from": round(float(a), 1), "to": round(float(b), 1), "n": int(m.sum()),
                          "mean_ms": round(float(np.mean(r_all[m]) * 1000), 2),
                          "median_ms": round(float(np.median(r_all[m]) * 1000), 2)})
    print("每 1/8 段起音相对全曲格子的偏差（ms，均值/中位数）：")
    print("  " + "  ".join(f"{d['from']:.0f}s:{d['mean_ms']:+.1f}/{d['median_ms']:+.1f}" for d in drift))
    out["drift_eighths"] = drift
    spread = max(d["mean_ms"] for d in drift) - min(d["mean_ms"] for d in drift)
    print(f"八段平均偏差的最大差：{spread:.1f} ms")
    out["drift_spread_ms"] = round(spread, 2)
    out["pulse_grid_t0"] = round(rg["t0"] % rg["period"], 5)
    save_json(f"f1_tempo_{key}.json", out)
    return 0


if __name__ == "__main__":
    sys.exit(main())
