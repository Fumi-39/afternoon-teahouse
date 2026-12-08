"""段落表：按分析员甲划的段落（小节范围写在下面，根据 structure.py 的相似矩阵和小节表划的），
量每段的平均音量（dBFS）、近似 LUFS、亮度、低频 / 高频占比、起音密度，以及段和段之间有多像。

用法：python music_src/suno/song_c/f1/sections.py
先跑 structure.py。结果写到 music_src/out/suno/song_c/f1_sections.json
"""
import sys

import numpy as np
from scipy import signal

from common import SR, db_pow, k_weight, load_json, load_src, rms_db, save_json, stft_mag

# （名字, 第一小节, 最后一小节）。小节从 0 数起，第 n 小节 = 第 n 条小节线到第 n+1 条小节线
SECTIONS = [
    ("前奏（主题第一次，只有主奏乐器加很轻的低音）", 0, 3),
    ("主题 A（低音进来）", 4, 7),
    ("主题 A 展开（打击乐进来，两个 4 小节乐句）", 8, 15),
    ("变化段 B（从 Em 起，全曲最响）", 16, 23),
    ("主题再现 A′", 24, 31),
    ("间奏 / 变奏 C（开头和结尾各有一小节变轻）", 32, 39),
    ("主题再现 A′（前 4 小节是「一拍重音 + 留白」的稀疏写法）", 40, 47),
    ("尾声（低音退出，最后一小节是结束和弦）", 48, 51),
]


def main() -> int:
    g = load_json("f1_grid_biz_c.json")
    st = load_json("f1_structure_biz_c.json")
    T, bar0 = g["bar_seconds"], g["bar0"]
    x = load_src("biz_c")
    xk = k_weight(x)
    mono = x.mean(axis=1)
    y = signal.resample_poly(mono, 1, 2)
    S, ts, f = stft_mag(y, 24000, 1024, 480)
    P = S.astype(np.float64) ** 2
    sim = np.array(st["sim"])
    bars = st["bars"]
    whole_cen = float((P.mean(axis=0) * f).sum() / P.mean(axis=0).sum())
    rows = []
    print("段落 / 小节 / 起止秒 / 平均音量 dBFS / 近似 LUFS（K 加权，不过门限）/ 最轻和最响的小节（近似 LUFS）/ 亮度（频谱重心 Hz，和全曲比）/ 200 Hz 以下占比 / 4 kHz 以上占比 / 每小节起音数 / 和弦")
    for name, b0, b1 in SECTIONS:
        a, b = bar0 + b0 * T, bar0 + (b1 + 1) * T
        ia, ib = int(round(a * SR)), int(round(b * SR))
        lufs = -0.691 + float(db_pow(np.mean((xk[ia:ib] ** 2).sum(axis=1))))
        sel = (ts >= a) & (ts < b)
        ps = P[sel].mean(axis=0)
        cen = float((f * ps).sum() / ps.sum())
        bl = [bars[n]["lufs_approx"] for n in range(b0, b1 + 1)]
        chords = " | ".join(bars[n]["chords"][0] if bars[n]["chords"][0] == bars[n]["chords"][1]
                            else f"{bars[n]['chords'][0]} {bars[n]['chords'][1]}" for n in range(b0, b1 + 1))
        row = {"name": name, "bars": [b0, b1], "from": round(a, 2), "to": round(b, 2), "rms_db": round(rms_db(x, a, b), 1),
               "lufs_approx": round(lufs, 1), "bar_lufs_min": min(bl), "bar_lufs_max": max(bl),
               "centroid_hz": round(cen), "centroid_vs_whole": round(cen / whole_cen, 2),
               "low_share": round(float(ps[f < 200].sum() / ps.sum()), 3),
               "hi_share": round(float(ps[f >= 4000].sum() / ps.sum()), 4),
               "onsets_per_bar": round(float(np.mean([bars[n]["onsets"] for n in range(b0, b1 + 1)])), 1),
               "low_onsets_per_bar": round(float(np.mean([bars[n]["low_onsets"] for n in range(b0, b1 + 1)])), 1),
               "chords": chords}
        rows.append(row)
        print(f"  {name}\n     第 {b0}～{b1} 小节  {a:7.2f}～{b:7.2f} s  {row['rms_db']:6.1f} dBFS  {row['lufs_approx']:6.1f} LUFS  "
              f"({row['bar_lufs_min']}～{row['bar_lufs_max']})  {row['centroid_hz']} Hz（×{row['centroid_vs_whole']}）  "
              f"{row['low_share'] * 100:.1f}%  {row['hi_share'] * 100:.2f}%  {row['onsets_per_bar']}  {chords}")
    print(f"  全曲频谱重心 {whole_cen:.0f} Hz")

    # 4 小节乐句之间有多像（对应小节的相似度平均）
    n4 = len(bars) // 4
    ph = np.zeros((n4, n4))
    for i in range(n4):
        for j in range(n4):
            ph[i, j] = np.mean([sim[4 * i + k, 4 * j + k] for k in range(4)])
    print("\n4 小节乐句之间的相似度（对应小节的平均；行列是乐句的第一小节）")
    print("      " + " ".join(f"{4 * j:4d}" for j in range(n4)))
    for i in range(n4):
        print(f"  {4 * i:3d} " + " ".join(f"{ph[i, j]:4.2f}" for j in range(n4)))
    best = []
    for i in range(n4):
        order = [j for j in np.argsort(ph[i])[::-1] if j != i][:2]
        best.append({"phrase_from_bar": 4 * i, "most_similar": [[int(4 * j), round(float(ph[i, j]), 2)] for j in order]})
        print(f"  第 {4 * i:2d}～{4 * i + 3:2d} 小节最像：" + "，".join(f"第 {4 * j}～{4 * j + 3} 小节（{ph[i, j]:.2f}）" for j in order))
    save_json("f1_sections.json", {"sections": rows, "whole_centroid_hz": round(whole_cen),
                                   "phrase_similarity": [[round(float(v), 2) for v in r] for r in ph], "phrase_best": best})
    return 0


if __name__ == "__main__":
    sys.exit(main())
