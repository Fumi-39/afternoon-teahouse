"""定小节线并自查：在每条候选小节线附近找最近的起音，回归出第 0 条小节线和小节长度；
列出「每条小节线前后各 2 个脉冲的起音强度」表，确认重音真的落在线上；
再随机抽 5 条小节线，用时域包络（另一种办法）核对。

用法：python music_src/suno/song_c/f1/grid.py [biz_c]
先跑 tempo.py、meter.py。结果写到 music_src/out/suno/song_c/f1_grid_<key>.json
"""
import sys

import numpy as np

from calibrate import rise_time
from common import FPS, SR, cached_flux, load_json, load_src, pick_peaks, refine_peak, save_json, time_env
from meter import FLUX_BIAS


def nearest_peak(peaks: np.ndarray, strength: np.ndarray, t: float, tol: float) -> tuple:
    """离 t 最近、而且在 ±tol 以内的峰。返回 (时间, 强度) 或 (nan, 0)"""
    if len(peaks) == 0:
        return float("nan"), 0.0
    j = int(np.argmin(np.abs(peaks - t)))
    return (float(peaks[j]), float(strength[j])) if abs(peaks[j] - t) <= tol else (float("nan"), 0.0)


def band_peaks(env: np.ndarray) -> tuple:
    """起音曲线的峰（时间已扣掉 5.5 ms 的偏差）和强度"""
    idx = pick_peaks(env, FPS, min_gap=0.07, k=1.3, floor=0.1 * np.percentile(env, 99))
    t = np.array([refine_peak(env, i) for i in idx]) / FPS + FLUX_BIAS
    return t, env[idx]


def win_max(env: np.ndarray, t: float, half: float = 0.045) -> float:
    """t（真实时间）±half 内起音曲线的最大值"""
    a = max(0, int(round((t - FLUX_BIAS - half) * FPS)))
    b = min(len(env), int(round((t - FLUX_BIAS + half) * FPS)) + 1)
    return float(env[a:b].max()) if b > a else 0.0


def main() -> int:
    key = sys.argv[1] if len(sys.argv) > 1 else "biz_c"
    mt = load_json(f"f1_meter_{key}.json")
    T, bar0 = mt["bar_seconds"], mt["bar0_s"]
    p = T / 8
    x = load_src(key)
    mono = x.mean(axis=1)
    dur = len(mono) / SR
    fl = cached_flux(key)
    pk_all, st_all = band_peaks(fl["all"])
    pk_low, st_low = band_peaks(fl["low"])
    n_bars = int(np.floor((dur - bar0) / T)) + 1
    out = {"key": key}

    # ① 每条小节线附近（±70 ms）最近的起音
    rows = []
    for n in range(n_bars):
        t = bar0 + n * T
        ta, sa = nearest_peak(pk_all, st_all, t, 0.07)
        tl, sl = nearest_peak(pk_low, st_low, t, 0.07)
        rows.append({"bar": n, "line": t, "all_t": ta, "all_s": sa, "low_t": tl, "low_s": sl})
    na = np.array([r["bar"] for r in rows if not np.isnan(r["all_t"])])
    ta = np.array([r["all_t"] for r in rows if not np.isnan(r["all_t"])])
    nl = np.array([r["bar"] for r in rows if not np.isnan(r["low_t"])])
    tl = np.array([r["low_t"] for r in rows if not np.isnan(r["low_t"])])

    def fit(n, t):
        A = np.vstack([n, np.ones(len(n))]).T
        (slope, icpt), *_ = np.linalg.lstsq(A, t, rcond=None)
        res = t - (icpt + slope * n)
        return float(slope), float(icpt), float(res.std() * 1000), float(np.abs(res).max() * 1000)

    Ta, b0a, sda, mxa = fit(na, ta)
    Tl, b0l, sdl, mxl = fit(nl, tl)
    print(f"== {key}：小节线上的起音回归 ==")
    print(f"全频段：{len(na)}/{n_bars} 条线上有起音；小节 {Ta:.5f} s，第 0 条线 {b0a:.4f} s，残差标准差 {sda:.1f} ms，最大 {mxa:.1f} ms")
    print(f"低频段：{len(nl)}/{n_bars} 条线上有起音；小节 {Tl:.5f} s，第 0 条线 {b0l:.4f} s，残差标准差 {sdl:.1f} ms，最大 {mxl:.1f} ms")
    print(f"tempo.py 用全部起音量的：小节 {T:.5f} s，第 0 条线 {bar0:.4f} s")
    out["fit_all_band"] = {"bar": round(Ta, 5), "bar0": round(b0a, 4), "n": int(len(na)), "resid_std_ms": round(sda, 2), "resid_max_ms": round(mxa, 1)}
    out["fit_low_band"] = {"bar": round(Tl, 5), "bar0": round(b0l, 4), "n": int(len(nl)), "resid_std_ms": round(sdl, 2), "resid_max_ms": round(mxl, 1)}
    out["from_all_onsets"] = {"bar": T, "bar0": bar0}
    # 定稿：小节长度用 tempo.py 的（用了全曲 400 个起音，最稳）；第 0 条线用三种量法的中间值
    cands = sorted([bar0, b0a + (Ta - T) * (n_bars - 1) / 2, b0l + (Tl - T) * (n_bars - 1) / 2])
    bar0_final = round(cands[1], 3)
    out["bar_seconds"] = T
    out["bar0"] = bar0_final
    out["bar0_range"] = [round(cands[0], 4), round(cands[2], 4)]
    out["n_barlines"] = n_bars
    out["last_barline"] = round(bar0_final + (n_bars - 1) * T, 3)
    print(f"→ 定稿：第 0 条小节线 {bar0_final:.3f} s（三种量法在 {cands[0]:.4f}～{cands[2]:.4f} 之间），小节 {T:.5f} s，"
          f"共 {n_bars} 条小节线（第 0～{n_bars - 1} 条），最后一条 {out['last_barline']:.3f} s，文件长 {dur:.3f} s")

    # ② 自查表：每条小节线前后各 2 个脉冲的起音强度（全频段 / 低频段），线上是不是最强
    print("\n小节线自查表（每格 = 该时刻 ±45 ms 内起音曲线的最大值；位置：-2p -1p 【线】 +1p +2p）")
    print(" 条   时间      全频段 -2p   -1p   线   +1p   +2p | 低频段 -2p  -1p   线   +1p  +2p | 最近起音离线(ms) 全/低 | 判断")
    table = []
    ok_all = ok_low = 0
    for n in range(n_bars):
        t = bar0_final + n * T
        fa = [win_max(fl["all"], t + j * p) for j in (-2, -1, 0, 1, 2)]
        fo = [win_max(fl["low"], t + j * p) for j in (-2, -1, 0, 1, 2)]
        ta_, _ = nearest_peak(pk_all, st_all, t, 0.07)
        tl_, _ = nearest_peak(pk_low, st_low, t, 0.07)
        da = (ta_ - t) * 1000
        dl = (tl_ - t) * 1000
        a_ok = fa[2] >= max(fa) - 1e-9
        l_ok = fo[2] >= max(fo) - 1e-9
        ok_all += a_ok
        ok_low += l_ok
        if t + 0.045 > dur:
            verdict = "线在文件末尾之外（尾音里）"
        elif l_ok and a_ok:
            verdict = "线上最强"
        elif l_ok:
            verdict = "低频线上最强"
        elif a_ok:
            verdict = "全频线上最强"
        elif fo[1] > fo[2] and fo[1] > 1.5:
            verdict = "低音抢在线前半拍进（弱起）"
        elif max(fa[2], fo[2]) < 0.8:
            verdict = "线上没有起音"
        else:
            verdict = "线上有起音但不是最强"
        table.append({"bar": n, "t": round(t, 3), "all": [round(v, 2) for v in fa], "low": [round(v, 2) for v in fo],
                      "all_dev_ms": None if np.isnan(da) else round(da, 1),
                      "low_dev_ms": None if np.isnan(dl) else round(dl, 1), "verdict": verdict})
        print(f" {n:2d}  {t:8.3f}   " + " ".join(f"{v:5.1f}" for v in fa) + "  |   " + " ".join(f"{v:4.1f}" for v in fo)
              + f"  |  {da:+6.1f} / {dl:+6.1f}  | {verdict}")
    out["table"] = table
    out["lines_strongest_all"] = int(ok_all)
    out["lines_strongest_low"] = int(ok_low)
    either = sum(1 for r in table if "线上最强" in r["verdict"])
    print(f"全频段线上最强：{ok_all}/{n_bars}；低频段线上最强：{ok_low}/{n_bars}；两者至少一个：{either}/{n_bars}")
    out["lines_strongest_either"] = either
    devs_a = np.array([r["all_dev_ms"] for r in table if r["all_dev_ms"] is not None])
    devs_l = np.array([r["low_dev_ms"] for r in table if r["low_dev_ms"] is not None])
    print(f"最近起音离线：全频段 平均 {devs_a.mean():+.1f} ms、标准差 {devs_a.std():.1f} ms（{len(devs_a)} 条）；"
          f"低频段 平均 {devs_l.mean():+.1f} ms、标准差 {devs_l.std():.1f} ms（{len(devs_l)} 条）")
    out["dev_all_ms"] = {"mean": round(float(devs_a.mean()), 2), "std": round(float(devs_a.std()), 2), "n": int(len(devs_a))}
    out["dev_low_ms"] = {"mean": round(float(devs_l.mean()), 2), "std": round(float(devs_l.std()), 2), "n": int(len(devs_l))}

    # ③ 随机抽 5 条，用时域包络核对（固定随机种子，重跑结果一样）
    rng = np.random.default_rng(20261208)
    pick = sorted(rng.choice(np.arange(1, n_bars - 2), size=5, replace=False).tolist())
    env_hi = time_env(mono, lo=1500)             # 1.5 kHz 以上：拨弦、打击乐的起音
    env_lo = time_env(mono, 30, 200)             # 30～200 Hz：低音
    env_full = time_env(mono, smooth_ms=10)
    print("\n随机抽 5 条小节线，用时域包络核对（包络涨得最快的时刻离线多少 ms；以及线前 60 ms 和线后 60 ms 的音量）")
    spot = []
    for n in pick:
        t = bar0_final + n * T
        r_hi = (rise_time(env_hi, t, 0.06) - t) * 1000
        r_lo = (rise_time(env_lo, t, 0.06) - t) * 1000 - 8.4      # 低频包络法在合成声音上晚 8.4 ms（calibrate.py）

        def lvl(a, b):
            seg = mono[int(round(a * SR)):int(round(b * SR))]
            return 20 * np.log10(max(np.sqrt(np.mean(seg * seg)), 1e-7))

        before, after = lvl(t - 0.06, t), lvl(t, t + 0.06)
        # 高频包络：线后 30 ms 的峰值 比 线前 30 ms 的平均 高多少 dB
        i = int(round(t * 1000))
        jump_hi = 20 * np.log10((env_hi[i:i + 30].max() + 1e-7) / (env_hi[i - 30:i].mean() + 1e-7))
        jump_lo = 20 * np.log10((env_lo[i:i + 60].max() + 1e-7) / (env_lo[i - 60:i].mean() + 1e-7))
        spot.append({"bar": int(n), "t": round(t, 3), "rise_hi_ms": round(r_hi, 1), "rise_lo_ms": round(r_lo, 1),
                     "level_before_db": round(before, 1), "level_after_db": round(after, 1),
                     "jump_hi_db": round(float(jump_hi), 1), "jump_lo_db": round(float(jump_lo), 1)})
        print(f"  第 {n:2d} 条 {t:8.3f} s：高频包络最陡处 {r_hi:+6.1f} ms，低频包络最陡处 {r_lo:+6.1f} ms；"
              f"线前 60 ms {before:6.1f} dB → 线后 60 ms {after:6.1f} dB；高频包络跳 {jump_hi:+5.1f} dB，低频包络跳 {jump_lo:+5.1f} dB")
    out["spot_check"] = spot
    save_json(f"f1_grid_{key}.json", out)
    return 0


if __name__ == "__main__":
    sys.exit(main())
