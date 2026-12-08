"""核对五：C 和 A、旧 B 比（热闹程度、速度、调性、响度）。两位分析员对不上的数在这里重量。

用法：python -W ignore music_src/suno/song_c/check/ck05_compare.py
只读：biz_a.wav、biz_b.wav（已经剪好的成品）和 biz_c_src.wav（C 在内存里按 0.37～121.00、淡出 1.00 剪）。
结果打印出来，并写到 music_src/out/suno/song_c/ck_compare.json。

量法（故意和两位不一样）：
  - 起音密度：时间上的台阶曲线（不是频谱通量、不是色度），分全频 / 低 / 中 / 高四路，几个门槛都数一遍。
  - 十六分音符：每个起音按这首曲子自己的格子归位，看落在八分音符上还是两个八分音符正中间。
  - 「敲击的成分」：不做谐波 / 打击分离，直接量「每个 10 毫秒比它前后 200 毫秒的中位数高出多少」。
    另外也做一遍中值滤波分离（参数和两位都不同）当对照，说明这个百分比跟着参数走，只能比大小。
  - 调性：半音频率投影 + 低音自相关。
  - 手机喇叭：高通以后再量响度（200 / 300 / 400 / 500 Hz 四个截止频率都量）。
"""
import json

import numpy as np
from scipy import ndimage, signal

import ck_common as c

# 三首各自的格子（原曲时间）和成品在原曲里的起点
SONGS = {
    "A": {"wav": "biz_a", "start": 0.85, "anchor": 0.03, "bar": 2.4000},
    "B": {"wav": "biz_b", "start": 0.10, "anchor": 0.50, "bar": 2.3759},
    "C": {"wav": None, "start": 0.37, "anchor": 0.563, "bar": 2.30699},
}
BANDS = [("全频", None, None), ("低 <200", None, 200.0), ("中 200–2500", 200.0, 2500.0), ("高 >2500", 2500.0, None)]
SPEC_BANDS = [(0, 120), (120, 250), (250, 500), (500, 1000), (1000, 2000), (2000, 4000), (4000, 8000), (8000, 24000)]


def get(name: str) -> np.ndarray:
    s = SONGS[name]
    if s["wav"]:
        return c.load(s["wav"])
    return c.render(c.load("biz_c_src"), 0.370, 121.000, 0.030, 1.000)


def spectrum(x: np.ndarray) -> dict:
    f, p = signal.welch(x.mean(axis=1), fs=c.SR, nperseg=8192, noverlap=4096)
    tot = p.sum()
    shares = {f"{lo}-{hi}": float(p[(f >= lo) & (f < hi)].sum() / tot) for lo, hi in SPEC_BANDS}
    centroid = float((f * p).sum() / tot)
    cum = np.cumsum(p) / tot
    return {"shares": shares, "centroid": centroid, "roll85": float(f[np.searchsorted(cum, 0.85)]),
            "roll95": float(f[np.searchsorted(cum, 0.95)])}


def onset_stats(x: np.ndarray, s: dict) -> dict:
    """各频段的起音密度（每秒几个），加上按格子归位"""
    out = {}
    dur = len(x) / c.SR
    for name, lo, hi in BANDS:
        y = x if (lo is None and hi is None) else c.band(x, lo, hi)
        cur = c.step_curve(y)
        row = {}
        for thr in (3.0, 4.0, 6.0, 9.0, 12.0):
            t, h = c.peaks_of(cur, 0.001, thr, 0.05)
            row[f"{thr:.0f}"] = len(t) / dur
        out[name] = row
    # 按格子归位：用全频、门槛 4 dB 的起音
    cur = c.step_curve(x)
    t, h = c.peaks_of(cur, 0.001, 4.0, 0.05)
    six = s["bar"] / 16
    pos = (t + s["start"] - s["anchor"]) / six
    k = np.round(pos)
    dev = (pos - k) * six
    on = np.abs(dev) <= 0.035
    idx = (k.astype(int) % 16)
    kinds = {"拍点（四分音符）": on & (idx % 4 == 0), "八分音符的后半": on & (idx % 4 == 2), "十六分音符": on & (idx % 2 == 1),
             "不在格子上": ~on}
    out["grid"] = {name: {"count_share": float(m.mean()), "weight_share": float(h[m].sum() / h.sum()), "per_s": float(m.sum() / dur)}
                   for name, m in kinds.items()}
    out["grid"]["dev_ms_std"] = float(dev[on].std() * 1000)
    out["total_onsets"] = int(len(t))
    # 每小节的起音数（看前后段有没有越来越密）
    bar_i = np.floor((t + s["start"] - s["anchor"]) / s["bar"]).astype(int)
    per_bar = np.bincount(bar_i[bar_i >= 0])
    out["per_bar"] = per_bar.tolist()
    return out


def transient_share(x: np.ndarray) -> dict:
    """「敲击的成分」的另一种量法：每 10 毫秒的功率，超过前后 200 毫秒中位数的部分，占总能量的多少。
    分全频和 2500 Hz 以上两路。"""
    out = {}
    for name, y in (("全频", x), ("高 >2500", c.band(x, 2500.0, None))):
        m = c.n(0.010)
        k = len(y) // m
        p = np.mean(np.square(y[:k * m]).reshape(k, m, -1), axis=(1, 2))
        med = ndimage.median_filter(p, size=21, mode="nearest")
        out[name] = float(np.maximum(p - med, 0.0).sum() / p.sum())
    return out


def hpss_share(x: np.ndarray) -> dict:
    """对照用：中值滤波的谐波 / 打击分离（单声道降到 24 kHz，窗 1024、步 256，中值核 时间 21 帧 / 频率 21 格）。
    两位分析员用的核不一样，所以绝对的百分比彼此都不一样；这里只看三首的大小顺序。"""
    y = c.decimate_mono(x, 2)
    f, t, z = signal.stft(y, fs=c.SR / 2, nperseg=1024, noverlap=768, window="hann")
    mag = np.abs(z)
    out = {}
    for label, kt, kf in (("核 21×21", 21, 21), ("核 31×15", 31, 15), ("核 11×31", 11, 31)):
        hm = ndimage.median_filter(mag, size=(1, kt), mode="nearest")
        pm = ndimage.median_filter(mag, size=(kf, 1), mode="nearest")
        mask = pm ** 2 / (hm ** 2 + pm ** 2 + 1e-20)
        out[label] = float((mask * mag ** 2).sum() / (mag ** 2).sum())
    return out


def key_profile(x: np.ndarray, s: dict) -> dict:
    """调性：每 0.5 秒取 0.6 秒的一段，投影到各个半音上；低音用自相关量基频"""
    y = c.decimate_mono(x, 8)                    # 6 kHz
    sr = c.SR / 8
    win, hop = int(0.6 * sr), int(0.5 * sr)
    pcs = np.zeros(12)
    best_cents, best_e = 0.0, -1.0
    segs = [y[i:i + win] for i in range(0, len(y) - win, hop)]
    for seg in segs:
        e = c.semitone_energy(seg, sr, 48, 95)
        for i, m in enumerate(range(48, 96)):
            pcs[m % 12] += e[i]
    # 调音偏差：把整套半音频率一起挪几个音分，看挪多少时落在半音上的能量最多
    cents_curve = {}
    for cents in range(-40, 41, 10):
        tot = sum(float(c.semitone_energy(seg, sr, 55, 90, cents).sum()) for seg in segs[::4])
        cents_curve[cents] = tot
        if tot > best_e:
            best_cents, best_e = float(cents), tot
    pcs /= pcs.sum()
    # 低音：每小节第 1 拍之后 0.35 秒，60–260 Hz
    lowy = c.decimate_mono(c.band(x, 55.0, 280.0), 16)
    lsr = c.SR / 16
    notes = {}
    k = 0
    while True:
        t0 = s["anchor"] + k * s["bar"] - s["start"] + 0.04
        if t0 + 0.4 > len(x) / c.SR:
            break
        if t0 >= 0:
            seg = lowy[int(t0 * lsr):int((t0 + 0.35) * lsr)]
            if c.level(seg) > -45.0:
                f0, r = c.acf_pitch(seg, lsr, 60.0, 260.0)
                if r >= 0.8:
                    nm = c.hz_to_note(f0)[0][:-1]
                    notes[nm] = notes.get(nm, 0) + 1
        k += 1
    # 最后一个长音：收尾前 2.5～1.0 秒
    end = len(x) / c.SR
    tail = y[int((end - 2.5) * sr):int((end - 1.0) * sr)]
    return {"pcs": pcs.tolist(), "tuning_cents": best_cents, "cents_curve": cents_curve, "bass_bar_notes": notes,
            "ending_pcs": c.pitch_classes(tail, sr, 43, 95).tolist()}


def scale_fit(pcs: np.ndarray) -> list:
    """五声音阶（宫 商 角 徵 羽 = 1 2 3 5 6）套在 12 个音上，各占多少能量；从高到低列前 3 个"""
    rows = []
    for tonic in range(12):
        members = [(tonic + d) % 12 for d in (0, 2, 4, 7, 9)]
        rows.append((float(sum(pcs[m] for m in members)), c.NOTE[tonic]))
    rows.sort(reverse=True)
    return rows[:3]


def loud(x: np.ndarray) -> dict:
    st = c.short_term(x)
    st = st[st > -70]
    out = {"lufs": c.lufs(x), "tp": c.true_peak(x), "st10": float(np.percentile(st, 10)), "st50": float(np.percentile(st, 50)),
           "st95": float(np.percentile(st, 95)), "st_max": float(st.max()),
           "head10": c.lufs(x[:c.n(10.0)]), "tail10": c.lufs(x[-c.n(10.0):]),
           "head_st_3s": float(c.short_term(x[:c.n(3.5)])[0]), "peak_rms_db": c.peak_db(x) - c.level(x)}
    for fc in (200.0, 300.0, 400.0, 500.0, 700.0):
        out[f"hp{fc:.0f}"] = c.lufs(c.band(x, fc, None))
    for name, lo, hi in (("bp300_5k", 300.0, 5000.0), ("bp500_8k", 500.0, 8000.0), ("bp2k_6k", 2000.0, 6000.0)):
        out[name] = c.lufs(c.band(x, lo, hi))
    return out


def main() -> None:
    res = {}
    data = {k: get(k) for k in SONGS}
    for name, x in data.items():
        s = SONGS[name]
        r = {"seconds": len(x) / c.SR, "bpm": 240.0 / s["bar"], "loud": loud(x), "spec": spectrum(x), "onsets": onset_stats(x, s),
             "transient": transient_share(x), "hpss": hpss_share(x), "key": key_profile(x, s)}
        res[name] = r

    print("==== 速度 ====")
    for k, r in res.items():
        print(f"  {k}：{r['bpm']:.2f} BPM（小节 {SONGS[k]['bar']:.4f} 秒），成品长 {r['seconds']:.2f} 秒")

    print("\n==== 响度（A、B 是现有成品的读数；C 是 0.37～121.00 淡出 1.00、还没调响度）====")
    for k, r in res.items():
        l = r["loud"]
        print(f"  {k}：整体 {l['lufs']:.2f} LUFS，真峰值 {l['tp']:.2f} dBTP；3 秒短时响度 10%/50%/95% = {l['st10']:.1f}/{l['st50']:.1f}/{l['st95']:.1f}"
              f"（范围 {l['st95'] - l['st10']:.1f} LU，最高 {l['st_max']:.1f}）；头 10 秒 {l['head10']:.1f}、尾 10 秒 {l['tail10']:.1f}；峰值比平均高 {l['peak_rms_db']:.1f} dB")
    print("  高通以后再量（模拟手机喇叭放不出低音）：减去整体响度的差")
    for k, r in res.items():
        l = r["loud"]
        print(f"  {k}： " + "  ".join(f">{fc} Hz {l[f'hp{fc}'] - l['lufs']:+.2f}" for fc in (200, 300, 400, 500, 700))
              + "   " + "  ".join(f"{nm} {l[nm] - l['lufs']:+.2f}" for nm in ("bp300_5k", "bp500_8k", "bp2k_6k")))
    # 手机上「一样响」：C 的目标 = 让高通后的响度等于 A（-16.0）和 B（-16.5）的中间 / 等于 A / 等于 B
    la, lb, lc = res["A"]["loud"], res["B"]["loud"], res["C"]["loud"]
    print("  C 的目标响度要设成多少，手机上（高通以后）才和 A、B 一样响：")
    sugg = {}
    for key in ("hp200", "hp300", "hp400", "hp500", "hp700", "bp300_5k", "bp500_8k"):
        d_c = lc[key] - lc["lufs"]
        to_a = la[key] - d_c
        to_b = lb[key] - d_c
        sugg[key] = {"match_a": to_a, "match_b": to_b, "mid": (to_a + to_b) / 2}
        print(f"    按 {key:9s}：对齐 A → {to_a:.2f}，对齐 B → {to_b:.2f}，两者中间 → {(to_a + to_b) / 2:.2f} LUFS")
    # 换歌那一刻：上一首最后 10 秒和下一首头 10 秒
    c_gain = -16.5 - lc["lufs"]
    print(f"  换歌前后（C 按 -16.5 算，增益 {c_gain:+.2f} dB）：A 尾 10 秒 {la['tail10']:.1f} → C 头 10 秒 {lc['head10'] + c_gain:.1f} LUFS（差 {lc['head10'] + c_gain - la['tail10']:+.1f}）；"
          f"C 尾 10 秒 {lc['tail10'] + c_gain:.1f} → A 头 10 秒 {la['head10']:.1f}（差 {la['head10'] - lc['tail10'] - c_gain:+.1f}）；"
          f"对照 A 尾 → B 头 {lb['head10']:.1f}（差 {lb['head10'] - la['tail10']:+.1f}），B 尾 {lb['tail10']:.1f} → A 头（差 {la['head10'] - lb['tail10']:+.1f}）")

    print("\n==== 频谱（各频段占总能量的百分比）====")
    print("  频段 Hz      " + "".join(f"{lo}-{hi}".rjust(11) for lo, hi in SPEC_BANDS) + "   重心 Hz  85% 以下  95% 以下")
    for k, r in res.items():
        sp = r["spec"]
        print(f"  {k}           " + "".join(f"{sp['shares'][f'{lo}-{hi}'] * 100:10.2f}%" for lo, hi in SPEC_BANDS)
              + f"   {sp['centroid']:7.0f}  {sp['roll85']:7.0f}  {sp['roll95']:7.0f}")

    print("\n==== 起音密度（每秒几个；台阶曲线，门槛 = 这一下比之前响多少 dB）====")
    for bn, _, _ in BANDS:
        print(f"  {bn}")
        for k, r in res.items():
            row = r["onsets"][bn]
            print(f"    {k}： " + "  ".join(f"≥{thr} dB {row[thr]:.2f}" for thr in ("3", "4", "6", "9", "12")))
    print("  按各自的格子归位（全频、≥4 dB 的起音）：个数占比 / 按强度加权的占比 / 每秒几个")
    for k, r in res.items():
        g = r["onsets"]["grid"]
        print(f"    {k}（共 {r['onsets']['total_onsets']} 个，在格子上的离格子的标准差 {g['dev_ms_std']:.1f} 毫秒）： "
              + "；".join(f"{nm} {g[nm]['count_share'] * 100:.0f}% / {g[nm]['weight_share'] * 100:.0f}% / {g[nm]['per_s']:.2f}"
                         for nm in ("拍点（四分音符）", "八分音符的后半", "十六分音符", "不在格子上")))
    for k, r in res.items():
        pb = np.array(r["onsets"]["per_bar"][:-1], dtype=float)
        third = len(pb) // 3
        print(f"    {k} 每小节的起音数：前 1/3 平均 {pb[:third].mean():.1f}，中 1/3 {pb[third:2 * third].mean():.1f}，后 1/3 {pb[2 * third:].mean():.1f}；"
              f"最少 {pb.min():.0f}，最多 {pb.max():.0f}")

    print("\n==== 敲击的成分 ====")
    for k, r in res.items():
        print(f"  {k}：10 毫秒突出量（全频 {r['transient']['全频'] * 100:.1f}%，2500 Hz 以上 {r['transient']['高 >2500'] * 100:.1f}%）；"
              "中值滤波分离 " + "，".join(f"{nm} {v * 100:.1f}%" for nm, v in r["hpss"].items()))

    print("\n==== 调性 ====")
    for k, r in res.items():
        ky = r["key"]
        pcs = np.array(ky["pcs"])
        fit = scale_fit(pcs)
        print(f"  {k}：音级能量 " + " ".join(f"{c.NOTE[i]}{pcs[i] * 100:.0f}" for i in np.argsort(pcs)[::-1][:7])
              + f"；五声音阶最合的 " + "，".join(f"{nm} 宫 {v * 100:.0f}%" for v, nm in fit)
              + f"；调音偏 {ky['tuning_cents']:+.0f} 音分；每小节第 1 拍的低音 {dict(sorted(ky['bass_bar_notes'].items(), key=lambda kv: -kv[1]))}；"
              f"收尾长音 {c.top_classes(np.array(ky['ending_pcs']), 4)}")

    res["lufs_suggest"] = sugg                      # 放到最后才加，前面的循环只走三首曲子
    path = c.OUT / "ck_compare.json"
    path.write_text(json.dumps(res, ensure_ascii=False, indent=1, default=float), encoding="utf-8")
    print(f"\n写了 music_src/out/suno/song_c/{path.name}")


if __name__ == "__main__":
    main()
