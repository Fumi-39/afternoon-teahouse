"""定拍号和重拍：把整首曲子按脉冲（八分音符）切开，再按候选的小节长度「折叠」起来，
看低频重音、高频重音、和声变化、低音换音、段落起点分别落在一小节的第几格。

用法：python music_src/suno/song_c/f1/meter.py [biz_c]
先跑 tempo.py。结果写到 music_src/out/suno/song_c/f1_meter_<key>.json
"""
import sys

import numpy as np
from scipy import signal

from common import (FPS, NOTE_NAMES, SR, cached_flux, chroma, estimate_tuning, load_json, load_src,
                    save_json, stft_mag)

FLUX_BIAS = 0.0055      # 起音曲线的峰比真实起点早 5.5 ms（calibrate.py 量的）


def pulse_accents(env: np.ndarray, t0: float, p: float, n: int, half: float = 0.06) -> np.ndarray:
    """每个脉冲点 ±half 秒内起音曲线的最大值"""
    out = np.zeros(n)
    for k in range(n):
        a = max(0, int(round((t0 + k * p - half) * FPS)))
        b = min(len(env), int(round((t0 + k * p + half) * FPS)) + 1)
        out[k] = env[a:b].max() if b > a else 0.0
    return out


def seq_acf(v: np.ndarray, lags) -> dict:
    """脉冲序列在几个延迟上的自相关"""
    v = v - v.mean()
    return {int(L): round(float(np.sum(v[:-L] * v[L:]) / np.sum(v * v)), 3) for L in lags}


def fold(v: np.ndarray, n: int) -> np.ndarray:
    """按 n 个脉冲折叠，返回每一格的平均值"""
    return np.array([v[s::n].mean() for s in range(n)])


def per_pulse_mean(t: np.ndarray, M: np.ndarray, t0: float, p: float, n: int) -> np.ndarray:
    """帧特征按脉冲取平均：第 k 行是 [τk, τk+p) 里的平均"""
    out = np.zeros((n, M.shape[1]))
    idx = np.floor((t - t0) / p).astype(int)
    for k in range(n):
        sel = idx == k
        if sel.any():
            out[k] = M[sel].mean(axis=0)
    return out


def change_curve(F: np.ndarray, w: int) -> np.ndarray:
    """第 k 个脉冲点前后各 w 个脉冲的平均特征差多少（1 − 余弦相似度）"""
    n = len(F)
    out = np.zeros(n)
    for k in range(w, n - w + 1):
        a, b = F[k - w:k].mean(axis=0), F[k:k + w].mean(axis=0)
        na, nb = np.linalg.norm(a), np.linalg.norm(b)
        out[k] = 1.0 - float(a @ b / (na * nb)) if na > 0 and nb > 0 else 0.0
    return out


def main() -> int:
    key = sys.argv[1] if len(sys.argv) > 1 else "biz_c"
    tp = load_json(f"f1_tempo_{key}.json")
    T = tp["bar_seconds"]
    p = T / 8
    t0 = tp["pulse_grid_t0"]                 # 第 0 个脉冲点（起音曲线峰的时间，没扣偏差）
    x = load_src(key)
    mono = x.mean(axis=1)
    dur = len(mono) / SR
    fl = cached_flux(key)
    n = int((dur - t0) / p)
    out = {"key": key, "pulse_s": round(p, 5), "pulse0_s": round(t0 + FLUX_BIAS, 4), "n_pulses": n}
    print(f"== {key}：脉冲 {p * 1000:.2f} ms，第 0 个脉冲点 {t0 + FLUX_BIAS:.3f} s（已扣 5.5 ms 偏差），共 {n} 个脉冲 ==")

    acc = {b: pulse_accents(fl[b], t0, p, n) for b in ("low", "lowmid", "mid", "high", "all")}

    # ① 拍号：脉冲序列的自相关，看 6 个脉冲（3/4）还是 8 个脉冲（4/4）重复得更像
    print("\n① 重音序列隔几个脉冲最像自己（自相关）")
    out["accent_acf"] = {}
    for b in ("low", "high", "all"):
        r = seq_acf(acc[b], (2, 3, 4, 6, 8, 12, 16, 24, 32))
        out["accent_acf"][b] = r
        print(f"  {b:5s} " + "  ".join(f"{L}:{v:+.2f}" for L, v in r.items()))

    # ② 折叠成 8 格：每一格的平均重音
    print("\n② 按 8 个脉冲折叠，各格的平均起音强度（格号 = 脉冲序号 mod 8）")
    out["fold8"] = {}
    for b in ("low", "lowmid", "mid", "high"):
        f8 = fold(acc[b], 8)
        out["fold8"][b] = [round(float(v), 2) for v in f8]
        print(f"  {b:6s} " + " ".join(f"{v:5.2f}" for v in f8) + f"   最强的格：{int(np.argmax(f8))}")
    # 低频段：每 8 个脉冲的邻域里最强的那一下落在哪一格
    lowa = acc["low"]
    hist = np.zeros(8, int)
    for k in range(4, n - 4):
        if lowa[k] >= lowa[k - 4:k + 4].max() and lowa[k] > 2.0:
            hist[k % 8] += 1
    out["low_local_max_hist"] = hist.tolist()
    print(f"  低频段「前后 4 个脉冲里最强」的次数，按格：{hist.tolist()}")

    # ③ 和声变化：色度按脉冲取平均，看每个脉冲点前后各半小节（4 个脉冲）的和声差多少
    tun = estimate_tuning(mono)
    tc, C = chroma(mono, tun, 130, 2000)
    tb, B = chroma(mono, tun, 40, 260)
    Cp = per_pulse_mean(tc, C, t0 + FLUX_BIAS, p, n)
    Bp = per_pulse_mean(tb, B, t0 + FLUX_BIAS, p, n)
    out["tuning_cents"] = round(tun, 1)
    print(f"\n③ 和声变化（调音偏差 {tun:+.1f} 音分）。每格 = 「前 4 个脉冲和后 4 个脉冲的色度差」的平均")
    out["harm_change_fold8"] = {}
    for name, F in (("全频色度", Cp), ("低音色度", Bp)):
        f8 = fold(change_curve(F, 4)[8:n - 8], 8)
        f8 = np.roll(f8, 8 % 8)
        out["harm_change_fold8"][name] = [round(float(v), 3) for v in f8]
        print(f"  {name} " + " ".join(f"{v:5.3f}" for v in f8) + f"   变化最大的格：{int(np.argmax(f8))}")

    # ④ 低音换音：每个脉冲的低音音名（低音色度里最强的那个），换了而且至少保持 2 个脉冲，记一次
    bass = Bp.argmax(axis=1)
    hist = np.zeros(8, int)
    changes = []
    for k in range(1, n - 1):
        if bass[k] != bass[k - 1] and bass[k + 1] == bass[k]:
            hist[k % 8] += 1
            changes.append(k)
    out["bass_change_hist"] = hist.tolist()
    print(f"\n④ 低音换音（换了并保持 ≥2 个脉冲）落在各格的次数：{hist.tolist()}")

    # ⑤ 段落起点：音色（24 个对数频段的能量）前后各一小节差得最多的地方
    y = signal.resample_poly(mono, 1, 2)
    S, ts, f = stft_mag(y, 24000, 1024, 480)
    edges = np.geomspace(50.0, 11000.0, 25)
    P = S.astype(np.float64) ** 2
    mel = np.stack([P[:, (f >= edges[i]) & (f < edges[i + 1])].sum(axis=1) for i in range(24)], axis=1)
    Mp = per_pulse_mean(ts, mel, t0 + FLUX_BIAS, p, n)
    Mdb = 10 * np.log10(Mp + 1e-9)
    nov = np.zeros(n)
    for k in range(8, n - 8):
        nov[k] = np.sqrt(np.mean((Mdb[k:k + 8].mean(axis=0) - Mdb[k - 8:k].mean(axis=0)) ** 2))
    pk = signal.find_peaks(nov, distance=6)[0]
    pk = pk[np.argsort(nov[pk])[::-1][:16]]
    pk = np.sort(pk)
    print("\n⑤ 音色变化最大的 16 个地方（段落交界），各在第几个脉冲、第几格：")
    print("  " + "  ".join(f"{k}({k % 8})@{t0 + FLUX_BIAS + k * p:.1f}s" for k in pk))
    hist = np.bincount(pk % 8, minlength=8)
    out["section_boundaries"] = [{"pulse": int(k), "slot": int(k % 8), "t": round(t0 + FLUX_BIAS + k * p, 2),
                                  "novelty_db": round(float(nov[k]), 2)} for k in pk]
    out["section_boundary_hist"] = hist.tolist()
    print(f"  各格次数：{hist.tolist()}")

    # ⑥ 第一个音和最后一个音在第几格
    strong = np.nonzero(acc["all"] > 0.25 * np.percentile(acc["all"], 95))[0]
    first, last = int(strong[0]), int(strong[-1])
    print(f"\n⑥ 第一个明显的起音在第 {first} 个脉冲（第 {first % 8} 格，{t0 + FLUX_BIAS + first * p:.3f} s）；"
          f"最后一个在第 {last} 个脉冲（第 {last % 8} 格，{t0 + FLUX_BIAS + last * p:.3f} s）")
    out["first_onset_pulse"], out["last_onset_pulse"] = first, last

    # ⑦ 结论：重拍（第 1 拍）在哪一格
    votes = {
        "低频重音最强的格": int(np.argmax(out["fold8"]["low"])),
        "低频「邻域里最强」最多的格": int(np.argmax(out["low_local_max_hist"])),
        "全频色度变化最大的格": int(np.argmax(out["harm_change_fold8"]["全频色度"])),
        "低音色度变化最大的格": int(np.argmax(out["harm_change_fold8"]["低音色度"])),
        "低音换音最多的格": int(np.argmax(out["bass_change_hist"])),
        "段落交界最多的格": int(np.argmax(out["section_boundary_hist"])),
        "第一个起音的格": first % 8,
    }
    out["downbeat_votes"] = votes
    print("\n⑦ 各条证据指向的格：")
    for kname, v in votes.items():
        print(f"  {kname}：{v}")
    slot = int(np.bincount(list(votes.values()), minlength=8).argmax())
    out["downbeat_slot"] = slot
    bar0 = t0 + FLUX_BIAS + slot * p
    out["bar0_s"] = round(bar0, 4)
    out["bar_seconds"] = T
    print(f"→ 重拍在第 {slot} 格：第 0 条小节线 ≈ {bar0:.3f} s（grid.py 再用小节线上的起音细调）")
    # 高频段的重音落在重拍之后第几个脉冲（2 和 6 = 第 2、4 拍，也就是「反拍」）
    hi = np.roll(np.array(out["fold8"]["high"]), -slot)
    out["high_fold_from_downbeat"] = [round(float(v), 2) for v in hi]
    print("  从重拍数起，高频段各格的平均强度：" + " ".join(f"{v:.2f}" for v in hi))
    lo = np.roll(np.array(out["fold8"]["low"]), -slot)
    out["low_fold_from_downbeat"] = [round(float(v), 2) for v in lo]
    print("  从重拍数起，低频段各格的平均强度：" + " ".join(f"{v:.2f}" for v in lo))
    out["bass_notes_first_bars"] = [NOTE_NAMES[b] for b in bass[slot:slot + 64]]
    save_json(f"f1_meter_{key}.json", out)
    return 0


if __name__ == "__main__":
    sys.exit(main())
