"""第 2 步：定小节格子（一拍多长、第 0 条小节线在哪）和重拍的位置，并量速度稳不稳。

做法：
1. 拍长：把起音包络上的峰（起音）对到「十六分音符的格子」上，用最小二乘法反复修正拍长和相位，直到不再变。
2. 重拍是哪一拍：一小节有 4 拍，把四种可能都摆出来比——
   - 和声在哪一拍换（低音色度、中高音色度的变化曲线，按小节折起来，看峰在第几拍）；
   - 低音落在哪一拍（40–160 Hz 的起音，按小节折起来）；
   - 色度每 4 小节转一圈：这一圈从哪一拍开始最「整齐」（把曲子按小节切开，同一和弦圈里位置相同的小节像不像）。
3. 速度稳不稳：把曲子分成开头、中间、结尾三段，每段单独拟合一次拍长和相位，看和全曲的格子差多少毫秒。

用法：python music_src/suno/song_c/f2/s02_grid.py [biz_c] [拍长的初值，秒]   → f2_grid_<key>.json
"""
import sys
from pathlib import Path

import numpy as np
from scipy import signal

sys.path.insert(0, str(Path(__file__).resolve().parent))
import common as C  # noqa: E402
from s01_period import harmonic_novelty  # noqa: E402


onset_peaks = C.onset_times      # 起音的时间和强度（挑法见 common.py）


def fit_beat(times: np.ndarray, wts: np.ndarray, period: float, phase: float, sub: int = 4,
             tol: float = 0.035, iters: int = 30) -> dict:
    """把起音对到「一拍分成 sub 份」的格子上，加权最小二乘，反复修正 (period, phase)。
    只用离格子不超过 tol 秒的起音。返回拟合结果和残差。"""
    for _ in range(iters):
        step = period / sub
        idx = np.round((times - phase) / step)
        res = times - (phase + idx * step)
        use = np.abs(res) <= tol
        # times ≈ phase + idx * step：对 idx 做直线拟合
        A = np.vstack([np.ones(use.sum()), idx[use]]).T
        w = np.sqrt(wts[use])
        coef, *_ = np.linalg.lstsq(A * w[:, None], times[use] * w, rcond=None)
        new_phase, new_step = float(coef[0]), float(coef[1])
        done = abs(new_step * sub - period) < 1e-8 and abs(new_phase - phase) < 1e-7
        period, phase = new_step * sub, new_phase
        if done:
            break
    step = period / sub
    idx = np.round((times - phase) / step)
    res = times - (phase + idx * step)
    use = np.abs(res) <= tol
    return {"period": period, "phase": float(np.mod(phase, period)), "n_used": int(use.sum()), "n_all": int(len(times)),
            "res_std_ms": float(np.sqrt(np.average(res[use] ** 2, weights=wts[use])) * 1000),
            "res_mean_ms": float(np.average(res[use], weights=wts[use]) * 1000),
            "idx": idx, "res": res, "use": use}


def fold_by_position(t: np.ndarray, v: np.ndarray, phase: float, beat: float, n_pos: int, half_win: float,
                     t0: float, t1: float, stat: str = "max") -> np.ndarray:
    """把曲线 v 按 n_pos 个位置（每个位置隔一拍）折起来：每个格点取它前后 half_win 秒里的最大值（或平均），
    再把同一位置的格点平均。返回 n_pos 个数。位置 0 = phase 所在的那一拍。"""
    acc = np.zeros(n_pos)
    cnt = np.zeros(n_pos)
    k0 = int(np.ceil((t0 - phase) / beat))
    k = k0
    while phase + k * beat < t1:
        g = phase + k * beat
        sel = (t >= g - half_win) & (t <= g + half_win)
        if sel.any():
            acc[k % n_pos] += v[sel].max() if stat == "max" else v[sel].mean()
            cnt[k % n_pos] += 1
        k += 1
    return acc / np.maximum(cnt, 1)


def main() -> int:
    key = sys.argv[1] if len(sys.argv) > 1 else "biz_c"
    guess = float(sys.argv[2]) if len(sys.argv) > 2 else 0.5768
    F = C.features(key)
    on, ch, dur = F["on"], F["ch"], F["dur"]
    out = {"key": key}

    # ---- 1. 拍长 ----
    times, wts = onset_peaks(on, "all")
    print(f"{key}: 起音 {len(times)} 个（{len(times) / dur:.2f} 个/秒）")
    # 相位的初值：把起音包络按 guess 折起来，取最强的位置
    t = on["t"]
    z = np.sum(on["all"] * np.exp(-2j * np.pi * t / guess))
    phase0 = float(np.mod(-np.angle(z) / (2 * np.pi), 1.0) * guess)
    fit = fit_beat(times, wts, guess, phase0)
    beat, bphase = fit["period"], fit["phase"]
    print(f"全曲拟合：一拍 {beat * 1000:.3f} 毫秒（{60 / beat:.3f} BPM），拍子的相位 {bphase:.4f} 秒；"
          f"用上 {fit['n_used']}/{fit['n_all']} 个起音，残差均方根 {fit['res_std_ms']:.1f} 毫秒")
    out.update({"beat": beat, "bpm": 60 / beat, "beat_phase": bphase, "fit_n_used": fit["n_used"],
                "fit_res_std_ms": fit["res_std_ms"]})

    # 各种起音带分别拟合（互相核对）
    for name in ("low", "mid", "high"):
        tt, ww = onset_peaks(on, name)
        f2 = fit_beat(tt, ww, beat, bphase)
        d = (f2["phase"] - bphase + beat / 2) % beat - beat / 2
        print(f"  只用 {name:<4} 频段的起音：一拍 {f2['period'] * 1000:.3f} 毫秒，相位差 {d * 1000:+.1f} 毫秒，"
              f"用上 {f2['n_used']}/{f2['n_all']}，残差 {f2['res_std_ms']:.1f} 毫秒")
        out[f"fit_{name}"] = {"beat": f2["period"], "phase_diff_ms": d * 1000, "n_used": f2["n_used"]}

    # 落在整拍、半拍、四分之一拍上的起音各有多少（确认格子没有错开半拍）
    idx = fit["idx"][fit["use"]].astype(int)
    w_use = wts[fit["use"]]
    pos = np.mod(idx, 4)
    print("  起音落在一拍里的哪个位置（按强度加权）：" + "  ".join(
        f"{lab} {w_use[pos == i].sum() / w_use.sum() * 100:.0f}%（{(pos == i).sum()} 个）"
        for i, lab in enumerate(["正拍", "1/4", "半拍", "3/4"])))
    out["onset_pos_share"] = [float(w_use[pos == i].sum() / w_use.sum()) for i in range(4)]

    # ---- 3. 速度稳不稳（先做，后面定重拍要用到全曲的格子）----
    print("\n== 速度稳不稳：分三段各拟合一次 ==")
    segs = [("开头", 0.0, dur / 3), ("中间", dur / 3, 2 * dur / 3), ("结尾", 2 * dur / 3, dur)]
    out["tempo_segments"] = []
    for name, a, b in segs:
        sel = (times >= a) & (times < b)
        f3 = fit_beat(times[sel], wts[sel], beat, bphase)
        mid = (a + b) / 2
        # 这一段的格子在这一段中点比全曲格子早/晚多少
        k = round((mid - bphase) / beat)
        g_global = bphase + k * beat
        k3 = round((mid - f3["phase"]) / f3["period"])
        g_local = f3["phase"] + k3 * f3["period"]
        print(f"  {name}（{a:6.2f}–{b:6.2f}）：一拍 {f3['period'] * 1000:.3f} 毫秒（{60 / f3['period']:.3f} BPM），"
              f"段中点的格子比全曲格子 {1000 * (g_local - g_global):+.1f} 毫秒；用上 {f3['n_used']} 个，残差 {f3['res_std_ms']:.1f} 毫秒")
        out["tempo_segments"].append({"name": name, "from": a, "to": b, "beat": f3["period"], "bpm": 60 / f3["period"],
                                      "offset_ms_at_mid": 1000 * (g_local - g_global), "n_used": f3["n_used"]})
    # 每 8 拍（两小节）一组：起音比全曲格子平均早/晚多少毫秒
    print("  每 16 拍一组，起音离全曲格子的平均偏差（毫秒）：")
    res, use = fit["res"], fit["use"]
    row = []
    span = 16 * beat
    a = bphase
    while a < dur:
        sel = use & (times >= a) & (times < a + span)
        if sel.sum() >= 6:
            row.append((a, float(np.average(res[sel], weights=wts[sel]) * 1000), int(sel.sum())))
        a += span
    print("   " + " ".join(f"{a:.0f}s:{m:+.1f}" for a, m, _ in row))
    out["drift_16beats"] = row
    out["drift_max_abs_ms"] = float(max(abs(m) for _, m, _ in row))

    # ---- 2. 重拍是哪一拍 ----
    print("\n== 重拍是哪一拍（位置 0 = 拍子相位那一拍，往后数）==")
    t_c = ch["t"]
    # 用 8 个位置（两小节）看，能同时看出「两小节一换」的规律
    cand = {}
    for label, v, tt, hw, stat in (
            ("低音色度的变化（W=0.5s）", harmonic_novelty(t_c, ch["bass"], 0.5), t_c, 0.12, "max"),
            ("中高音色度的变化（W=0.3s）", harmonic_novelty(t_c, ch["chroma"], 0.3), t_c, 0.12, "max"),
            ("全频色度的变化（W=0.5s）", harmonic_novelty(t_c, ch["full"], 0.5), t_c, 0.12, "max"),
            ("低频起音（<200 Hz）", on["low"], on["t"], 0.04, "max"),
            ("全频起音", on["all"], on["t"], 0.04, "max"),
            ("高频起音（>2.5 kHz）", on["high"], on["t"], 0.04, "max")):
        f4 = fold_by_position(tt, v, bphase, beat, 4, hw, 0.0, dur, stat)
        f8 = fold_by_position(tt, v, bphase, beat, 8, hw, 0.0, dur, stat)
        f4n = f4 / f4.mean()
        print(f"  {label:<18} 按 4 拍折: " + " ".join(f"{x:5.2f}" for x in f4n) +
              f"   → 最强在位置 {int(np.argmax(f4n))}    按 8 拍折: " + " ".join(f"{x / f8.mean():5.2f}" for x in f8))
        cand[label] = {"fold4": [float(x) for x in f4n], "argmax": int(np.argmax(f4n))}
    out["downbeat_evidence"] = cand

    # 低频段的能量本身（不是起音）：每一拍开头 0.15 秒里 40–160 Hz 的平均功率
    low_env = C.band_env(F["mono"], 40.0, 160.0, 20.0)
    t_ms = np.arange(len(low_env)) / 1000.0
    f4 = fold_by_position(t_ms, low_env, bphase + 0.075, beat, 4, 0.075, 0.0, dur, "mean")
    print(f"  {'低频能量（拍后 150ms）':<18} 按 4 拍折: " + " ".join(f"{x / f4.mean():5.2f}" for x in f4) +
          f"   → 最强在位置 {int(np.argmax(f4))}")
    out["downbeat_evidence"]["low_energy"] = {"fold4": [float(x / f4.mean()) for x in f4], "argmax": int(np.argmax(f4))}

    # 「一小节里只有一个和弦」的检验：四种切法（小节线放在位置 0、1、2、3）各切一遍，
    # 看每小节的前半和后半像不像（像 = 同一个和弦），再看隔着小节线的两个半小节像不像（不像 = 小节线上换了和弦）
    print("  四种切法的「小节内像、跨小节线不像」（低音色度 / 中高音色度）：")
    purity = []
    for j in range(4):
        row = {}
        for name in ("bass", "chroma"):
            halves = []
            a = bphase + j * beat
            while a + 2 * beat <= dur:
                c = C.mean_in(t_c, ch[name], a, a + 2 * beat)
                halves.append(np.sqrt(c / max(c.sum(), 1e-18)))
                a += 2 * beat
            within = [C.cosine(halves[i], halves[i + 1]) for i in range(0, len(halves) - 1, 2)]
            across = [C.cosine(halves[i], halves[i + 1]) for i in range(1, len(halves) - 1, 2)]
            row[name] = (float(np.mean(within)), float(np.mean(across)))
        purity.append(row)
        print(f"    小节线在位置 {j}：低音 小节内 {row['bass'][0]:.3f} / 跨线 {row['bass'][1]:.3f}（差 {row['bass'][0] - row['bass'][1]:+.3f}）；"
              f"中高音 小节内 {row['chroma'][0]:.3f} / 跨线 {row['chroma'][1]:.3f}（差 {row['chroma'][0] - row['chroma'][1]:+.3f}）")
    print("    （低音只落在位置 0 和 2，位置 1、3 上几乎没有低频：所以对低音来说，切在位置 3 和切在位置 0 是一回事，"
          "都是把「位置 0 的低音」和「它后面位置 2 的低音」算作同一小节；切在位置 1、2 则是把「位置 2」和「下一个位置 0」算作同一小节。"
          "低音这一栏只能分辨这两种配对，四个位置里到底是哪一个，看中高音那一栏。）")
    out["purity"] = purity

    # 只靠和声定小节线的相位：把低音和声变化曲线按一小节折起来，看峰的中心在一小节里的什么地方
    bar = 4 * beat
    nov_b = harmonic_novelty(t_c, ch["bass"], 0.5)
    z = np.sum(nov_b * np.exp(-2j * np.pi * t_c / bar))
    ph_h = float(np.mod(-np.angle(z) / (2 * np.pi), 1.0) * bar)
    # 分得细一点：50 毫秒一格的直方图
    bins = np.floor(np.mod(t_c - bphase + bar / 2, bar) / 0.05).astype(int)       # 以拍子相位为中心
    hist = np.bincount(bins, weights=nov_b, minlength=int(np.ceil(bar / 0.05))) / np.maximum(np.bincount(bins, minlength=int(np.ceil(bar / 0.05))), 1)
    best = int(np.argmax(hist))
    print(f"\n只靠和声：低音和声变化按一小节折起来，重心在一小节里的 {ph_h:.3f} 秒处；"
          f"50 毫秒一格的直方图里最高的一格离位置 0 {best * 0.05 - bar / 2:+.3f}～{best * 0.05 + 0.05 - bar / 2:+.3f} 秒")
    d_h = (ph_h - bphase + bar / 2) % bar - bar / 2
    print(f"  和起音定的位置 0（{bphase:.3f} 秒）差 {d_h * 1000:+.0f} 毫秒（低音色度用的窗长 341 毫秒：新的低音一进窗，曲线就开始变，"
          f"所以峰会比真正换和弦的地方早几十毫秒；这条曲线本来只能准到几十毫秒，精确的位置由起音来定）")
    out["harmony_phase"] = ph_h
    out["harmony_phase_minus_onset_ms"] = d_h * 1000

    # 表决：低音和声变化、低频起音、低频能量、「小节内像跨线不像」（中高音）各投一票
    votes = [cand["低音色度的变化（W=0.5s）"]["argmax"], cand["低频起音（<200 Hz）"]["argmax"],
             out["downbeat_evidence"]["low_energy"]["argmax"],
             int(np.argmax([p["chroma"][0] - p["chroma"][1] for p in purity]))]
    pos = int(np.bincount(votes, minlength=4).argmax())
    bar0 = float(np.mod(bphase + pos * beat, bar))
    print(f"\n四项证据投的位置：{votes} → 重拍在位置 {pos}")
    print(f"结论：第 0 条小节线 {bar0:.4f} 秒，一小节 {bar:.5f} 秒（一拍 {beat:.5f} 秒，{60 / beat:.3f} BPM），4/4")
    out.update({"votes": votes, "downbeat_pos": pos, "bar0": bar0, "bar": bar})
    C.write_json(f"f2_grid_{key}.json", out)
    if key == "biz_c":
        n_lines = int(np.floor((dur - bar0) / bar)) + 1
        C.write_json("f2_final_grid.json", {
            "_说明": "biz_c 的小节格子（s02_grid.py 定的）。bar0 = 第 0 条小节线（起音包络的峰，比真正的起音晚不到 5 毫秒，见 s09_selfcheck.py）。",
            "bar0": bar0, "bar": bar, "beat": beat, "bpm": 60 / beat, "meter": "4/4", "dur": dur,
            "n_barlines_in_file": n_lines, "barlines": [round(bar0 + k * bar, 4) for k in range(n_lines)]})
    return 0


if __name__ == "__main__":
    sys.exit(main())
