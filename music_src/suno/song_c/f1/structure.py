"""分段落：按小节算特征（音量、近似 LUFS、亮度、低频占比、起音数、和弦），
做「小节对小节」的相似矩阵（每小节 8 个脉冲 × 12 个音级的色度），找出哪几小节像哪几小节、段落交界在哪。

用法：python music_src/suno/song_c/f1/structure.py [biz_c]
先跑 grid.py。结果写到 music_src/out/suno/song_c/f1_structure_<key>.json
"""
import sys

import numpy as np
from scipy import signal

from common import (NOTE_NAMES, SR, cached_flux, chroma, db_pow, estimate_tuning, k_weight, load_json, load_src,
                    rms_db, save_json, stft_mag)
from grid import band_peaks

MAJ = np.array([1, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0], float)
MIN = np.array([1, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0], float)


def chord_name(c: np.ndarray, bass: np.ndarray) -> str:
    """用色度猜和弦（大三 / 小三和弦模板，低音色度加一点权重帮着定根音）"""
    c = c / (np.linalg.norm(c) + 1e-12)
    b = bass / (bass.sum() + 1e-12)
    best, name = -1.0, "?"
    for r in range(12):
        for tpl, suf in ((MAJ, ""), (MIN, "m")):
            t = np.roll(tpl, r)
            s = float(c @ t / np.linalg.norm(t)) + 0.3 * b[r]
            if s > best:
                best, name = s, NOTE_NAMES[r] + suf
    return name


def main() -> int:
    key = sys.argv[1] if len(sys.argv) > 1 else "biz_c"
    g = load_json(f"f1_grid_{key}.json")
    T, bar0 = g["bar_seconds"], g["bar0"]
    p = T / 8
    x = load_src(key)
    mono = x.mean(axis=1)
    dur = len(x) / SR
    n_bars = int(np.floor((dur - bar0) / T))          # 完整的小节数（最后不满一小节的尾巴另算）
    tail = dur - (bar0 + n_bars * T)
    xk = k_weight(x)
    fl = cached_flux(key)
    pk_all, st_all = band_peaks(fl["all"])
    pk_low, st_low = band_peaks(fl["low"])
    tun = estimate_tuning(mono)
    tc, C = chroma(mono, tun, 130, 2000)
    tb, B = chroma(mono, tun, 40, 260)
    # 亮度：24 kHz、1024 点窗的功率谱
    y = signal.resample_poly(mono, 1, 2)
    S, ts, f = stft_mag(y, 24000, 1024, 480)
    P = S.astype(np.float64) ** 2

    bars = []
    feat = np.zeros((n_bars, 8 * 12))
    hfeat = np.zeros((n_bars, 12))
    for n in range(n_bars):
        a, b = bar0 + n * T, bar0 + (n + 1) * T
        ia, ib = int(round(a * SR)), int(round(b * SR))
        lufs = -0.691 + float(db_pow(np.mean((xk[ia:ib] ** 2).sum(axis=1))))
        sel = (ts >= a) & (ts < b)
        ps = P[sel].mean(axis=0)
        cen = float((f * ps).sum() / ps.sum())
        low_share = float(ps[f < 200].sum() / ps.sum())
        hi_share = float(ps[f >= 4000].sum() / ps.sum())
        n_on = int(((pk_all >= a - 0.02) & (pk_all < b - 0.02)).sum())
        n_low = int(((pk_low >= a - 0.02) & (pk_low < b - 0.02)).sum())
        # 和弦：前半小节、后半小节各猜一次（各自跳过开头 0.05 秒，避开上一个音的余音）
        chords = []
        for h in range(2):
            ha, hb = a + h * T / 2, a + (h + 1) * T / 2
            cs = C[(tc >= ha + 0.05) & (tc < hb)].mean(axis=0)
            bs = B[(tb >= ha + 0.05) & (tb < hb)].mean(axis=0)
            chords.append(chord_name(cs, bs))
        # 每个脉冲的色度（对数压缩后归一）
        for k in range(8):
            ca = C[(tc >= a + k * p) & (tc < a + (k + 1) * p)].mean(axis=0)
            ca = np.log1p(ca / (ca.max() + 1e-12) * 20.0)
            feat[n, k * 12:(k + 1) * 12] = ca / (np.linalg.norm(ca) + 1e-12)
        cb = C[(tc >= a) & (tc < b)].mean(axis=0)
        hfeat[n] = cb / (np.linalg.norm(cb) + 1e-12)
        bars.append({"bar": n, "t": round(a, 3), "rms_db": round(rms_db(x, a, b), 1), "lufs_approx": round(lufs, 1),
                     "centroid_hz": round(cen), "low_share": round(low_share, 3), "hi_share": round(hi_share, 4),
                     "onsets": n_on, "low_onsets": n_low, "chords": chords,
                     "min_250ms_db": round(min(rms_db(x, a + j * 0.25, a + (j + 1) * 0.25) for j in range(9)), 1)})

    # 相似矩阵
    sim = feat @ feat.T / 8.0                # 每个脉冲的色度都归一过，所以除以 8 就是平均余弦
    hsim = hfeat @ hfeat.T
    print(f"== {key}：{n_bars} 个完整小节（第 0～{n_bars - 1} 小节），之后还有 {tail:.2f} 秒尾音 ==")
    print("\n小节表：小节 / 起点 / RMS dBFS / 近似 LUFS / 亮度(频谱重心 Hz) / 200Hz 以下占比 / 4kHz 以上占比 / 起音数 / 低频起音数 / 最轻的 0.25 秒 / 和弦（前半、后半）/ 最像的 3 个小节")
    for n, r in enumerate(bars):
        order = [j for j in np.argsort(sim[n])[::-1] if j != n][:3]
        r["most_similar"] = [[int(j), round(float(sim[n, j]), 2)] for j in order]
        print(f" {n:2d} {r['t']:8.3f} {r['rms_db']:6.1f} {r['lufs_approx']:6.1f} {r['centroid_hz']:5d} {r['low_share'] * 100:5.1f}% {r['hi_share'] * 100:5.2f}% "
              f"{r['onsets']:2d} {r['low_onsets']:2d} {r['min_250ms_db']:6.1f}  {r['chords'][0]:3s} {r['chords'][1]:3s}  "
              + " ".join(f"{j}({s:.2f})" for j, s in r["most_similar"]))

    print("\n相似矩阵（旋律 + 和声，每格一个数字：9 = 几乎一样，0 = 完全不像；行、列都是小节号）")
    lo, hi = np.percentile(sim, 5), 1.0
    print("    " + "".join(f"{j % 10}" for j in range(n_bars)))
    for n in range(n_bars):
        print(f" {n:2d} " + "".join(str(int(np.clip((sim[n, j] - lo) / (hi - lo) * 9.999, 0, 9))) for j in range(n_bars)))

    # 隔几个小节重复：对角线的平均相似度
    print("\n隔 L 个小节的平均相似度（旋律+和声 / 只看和声）：")
    lag_rows = []
    for L in range(1, 33):
        d1 = float(np.mean(np.diag(sim, L)))
        d2 = float(np.mean(np.diag(hsim, L)))
        lag_rows.append([L, round(d1, 3), round(d2, 3)])
    print("  " + "  ".join(f"{L}:{a:.2f}/{b:.2f}" for L, a, b in lag_rows))

    # 段落交界：音量 + 亮度 + 起音数 + 低频占比，前后各 2 小节的平均差多少（各项先标准化）
    M = np.array([[r["lufs_approx"], np.log(r["centroid_hz"]), r["onsets"], r["low_onsets"], np.log(r["hi_share"] + 1e-4)] for r in bars])
    Z = (M - M.mean(axis=0)) / (M.std(axis=0) + 1e-9)
    nov = np.zeros(n_bars)
    for n in range(2, n_bars - 1):
        nov[n] = np.linalg.norm(Z[n:n + 2].mean(axis=0) - Z[n - 2:n].mean(axis=0))
    print("\n音色/音量在各条小节线前后各 2 小节的差（越大越像段落交界）：")
    print("  " + " ".join(f"{n}:{v:.1f}" for n, v in enumerate(nov)))
    pk = signal.find_peaks(nov, distance=2, height=np.percentile(nov, 60))[0]
    print("  峰（候选交界，小节号）：" + " ".join(f"{n}({nov[n]:.1f})" for n in pk))

    save_json(f"f1_structure_{key}.json", {
        "key": key, "n_full_bars": n_bars, "tail_s": round(tail, 3), "tuning_cents": round(tun, 1), "bars": bars,
        "lag_similarity": lag_rows, "novelty": [round(float(v), 2) for v in nov], "novelty_peaks": [int(n) for n in pk],
        "sim": [[round(float(v), 2) for v in row] for row in sim]})
    return 0


if __name__ == "__main__":
    sys.exit(main())
