"""核对二：开头和结尾的音量曲线（5 毫秒一格），核对两位分析员报的时间。

用法：python music_src/suno/song_c/check/ck02_edges.py
只读 music_src/out/suno/biz_c_src.wav、biz_a.wav、biz_b.wav；结果打印出来，并写到 music_src/out/suno/song_c/ck_edges.json。

看的东西：
  开头：第 0 个采样、头 5 毫秒的咔哒、0～0.41 秒的沙沙声（分频段）、弱起从哪一毫秒开始、弱起那几个音的音高（自相关，
        两位分析员一个说 G–A–B、一个说 A–G–B）、第一个重拍的音从哪一毫秒开始；两种建议的起点各自的头 5 毫秒。
  结尾：最后一个起音、衰减速度、什么时候开始一直低于 -40 / -45 / -50 / -60、最后 100 毫秒的回升、最后一个采样。
  另外：营业曲 A 成品的开头（第一个音什么时候听得见）和结尾（什么时候静下来），交接时要用。
"""
import json

import numpy as np

import ck_common as c

BANDS = (("全频", None, None), ("<200", None, 200), ("200–2500", 200, 2500), ("2500–8000", 2500, 8000), (">8000", 8000, None))


def band_tables(x: np.ndarray, t0: float, t1: float, step: float = 0.005, pad: float = 0.5) -> dict:
    """[t0, t1) 里每 step 秒一格、各频段的音量。先切一段带余量的再滤波，免得边上的滤波尾巴混进来"""
    a, b = max(0, c.n(t0 - pad)), min(len(x), c.n(t1 + pad))
    seg = x[a:b]
    out = {}
    for name, lo, hi in BANDS:
        y = seg if lo is None and hi is None else c.band(seg, lo, hi)
        tt, lv = c.blocks(y, t0 - a / c.SR, min(t1, len(x) / c.SR) - a / c.SR, step)
        out[name] = lv
    out["t"] = t0 + np.arange(len(out["全频"])) * step
    return out


def show(tab: dict, names: tuple, t0: float, t1: float, per_line: int = 10) -> None:
    """把 5 毫秒一格的表按每行 per_line 格打印"""
    t = tab["t"]
    sel = np.flatnonzero((t >= t0 - 1e-9) & (t < t1 - 1e-9))
    for name in names:
        print(f"    [{name}]")
        for i in range(0, len(sel), per_line):
            idx = sel[i:i + per_line]
            print(f"      {t[idx[0]]:8.3f}  " + " ".join(f"{tab[name][j]:6.1f}" for j in idx))


def first_above(lv: np.ndarray, t: np.ndarray, thr: float, hold: int = 2) -> float:
    """第一次连续 hold 格都高于 thr 的时刻"""
    ok = lv > thr
    for i in range(len(ok) - hold + 1):
        if ok[i:i + hold].all():
            return float(t[i])
    return float("nan")


def stays_below_from(lv: np.ndarray, t: np.ndarray, thr: float) -> float:
    """从哪一格起一直到最后都低于 thr（没有就返回 nan）"""
    above = np.flatnonzero(lv >= thr)
    if not len(above):
        return float(t[0])
    i = above[-1] + 1
    return float(t[i]) if i < len(t) else float("nan")


def pitch_track(x: np.ndarray, t0: float, t1: float, win: float = 0.045, hop: float = 0.010) -> list:
    """弱起那几个音的音高：200–1500 Hz 这一段，每 hop 秒量一次自相关基频（窗长 win，窗的中心在所报的时间）"""
    y = c.band(x[: c.n(t1 + 1.0)], 200, 1500).mean(axis=1)
    rows = []
    for tc in np.arange(t0, t1 + 1e-9, hop):
        seg = y[c.n(tc - win / 2):c.n(tc + win / 2)]
        f, r = c.acf_pitch(seg, c.SR, 180.0, 1100.0)
        name, cents, _ = c.hz_to_note(f)
        rows.append({"t": float(tc), "hz": f, "note": name, "cents": cents, "r": r, "level": c.level(seg)})
    return rows


def onsets(x: np.ndarray, t0: float, t1: float, min_h: float = 3.0) -> list:
    a = max(0, c.n(t0 - 0.2))
    cur = c.step_curve(x[a:c.n(t1) if t1 * c.SR < len(x) else len(x)])
    t, h = c.peaks_of(cur, 0.001, min_h, 0.04)
    return [(float(tt + a / c.SR), float(hh)) for tt, hh in zip(t, h) if t0 <= tt + a / c.SR <= t1]


def main() -> None:
    x = c.load("biz_c_src")
    dur = len(x) / c.SR
    res = {}

    print("==== 开头 ====")
    print(f"  第 0 个采样：左 {x[0, 0] * 32768:.0f}、右 {x[0, 1] * 32768:.0f} 台阶")
    first5 = np.abs(x[:c.n(0.005)])
    i_pk = int(np.argmax(first5.max(axis=1)))
    print(f"  头 5 毫秒：峰值 {c.peak_db(x[:c.n(0.005)]):.1f} dBFS（在 {i_pk / c.SR * 1000:.2f} 毫秒处），音量 {c.level(x[:c.n(0.005)]):.1f} dBFS；"
          f"0.03～0.40 秒的峰值 {c.peak_db(x[c.n(0.03):c.n(0.40)]):.1f}、音量 {c.level(x[c.n(0.03):c.n(0.40)]):.1f} dBFS")
    head = band_tables(x, 0.0, 0.80)
    print("  每 5 毫秒的音量（dBFS，每行 10 格 = 50 毫秒，行首是这一行的起点）：")
    show(head, ("全频", "200–2500", ">8000"), 0.0, 0.70)
    hiss = {name: c.level((x if lo is None and hi is None else c.band(x[:c.n(1.5)], lo, hi))[c.n(0.03):c.n(0.40)]) for name, lo, hi in BANDS}
    print("  0.03～0.40 秒（沙沙声）各频段：" + "，".join(f"{k} {v:.1f}" for k, v in hiss.items()) + " dBFS")
    mid, t = head["200–2500"], head["t"]
    t_m40, t_m30 = first_above(mid, t, -40.0), first_above(mid, t, -30.0)
    print(f"  200–2500 Hz 第一次连续两格高于 -40 dBFS：{t_m40:.3f} 秒；高于 -30：{t_m30:.3f} 秒")
    # 1 毫秒一格再看一遍弱起和重拍的起点
    y_mid = c.band(x[:c.n(1.5)], 200, 2500)
    tt1, lv1 = c.blocks(y_mid, 0.38, 0.60, 0.001)
    i40 = int(np.flatnonzero(lv1 > -40.0)[0])
    print(f"  200–2500 Hz，1 毫秒一格：0.38 秒之后第一次高于 -40 dBFS 在 {tt1[i40]:.3f} 秒（那一格 {lv1[i40]:.1f}，前一格 {lv1[i40 - 1]:.1f}）")
    ons = onsets(x, 0.02, 0.80, 3.0)
    print("  0.02～0.80 秒里的台阶（时间 / 高度 dB）：" + "，".join(f"{a:.4f}/{h:.1f}" for a, h in ons))
    y_low = c.band(x[:c.n(2.0)], 40, 200)
    tl, ll = c.blocks(y_low, 0.50, 0.62, 0.001)
    i35 = int(np.flatnonzero(ll > -35.0)[0])
    print(f"  40–200 Hz，1 毫秒一格：第一次高于 -35 dBFS 在 {tl[i35]:.3f} 秒")
    hi8 = head[">8000"]
    print("  8 kHz 以上（沙沙声）每 50 毫秒：" + " ".join(f"{t[i]:.2f}:{c.pdb(np.mean(10 ** (hi8[i:i + 10] / 10))):.1f}" for i in range(0, 160, 10)))
    print("  弱起的音高（200–1500 Hz，45 毫秒的窗，自相关；r = 自相关峰值，越接近 1 越像一个单音）：")
    track = pitch_track(x, 0.42, 0.70)
    for r in track:
        print(f"      {r['t']:.3f} 秒  {r['hz']:7.1f} Hz  {r['note']:>4} {r['cents']:+5.0f} 音分  r={r['r']:.2f}  音量 {r['level']:.1f}")
    # 半音投影再看一遍（窗长 60 毫秒，只能分清 600 Hz 以上的半音，所以只看 midi 72 以上的泛音）
    xm = c.decimate_mono(x[:c.n(1.5)], 4)
    sr = c.SR / 4
    print("  弱起三小段各自最强的音级（半音投影，C3～B6，窗 = 这一小段本身）：")
    for a, b in ((0.412, 0.472), (0.472, 0.530), (0.530, 0.560), (0.562, 0.700)):
        pc = c.pitch_classes(xm[int(a * sr):int(b * sr)], sr, 48, 95)
        print(f"      {a:.3f}～{b:.3f}：{c.top_classes(pc, 4)}")
    for name, st, fi in (("分析员甲", 0.38, 0.02), ("分析员乙", 0.37, 0.03), ("核对员", 0.375, 0.025)):
        y = c.render(x, st, st + 1.0, fi, 0.0)
        m5, m1 = c.n(0.005), c.n(0.001)
        covered = x[c.n(st):c.n(st + fi)]
        print(f"  起点 {st}、淡入 {fi}（{name}）：成品头 5 毫秒 音量 {c.level(y[:m5]):.1f}、峰值 {c.peak_db(y[:m5]):.1f} dBFS，最靠边 1 毫秒峰值 {c.peak_db(y[:m1]):.1f}；"
              f"淡入盖住的原曲 {c.level(covered):.1f} dBFS；淡入结束在 {st + fi:.3f} 秒，离弱起（{tt1[i40]:.3f}）{(tt1[i40] - st - fi) * 1000:.0f} 毫秒")
    res["head"] = {"t": head["t"].tolist(), **{k: head[k].tolist() for k in head if k != "t"}, "pickup_start": float(tt1[i40]),
                   "onsets": ons, "pitch_track": track, "low_start": float(tl[i35]), "hiss": hiss}

    print("\n==== 结尾 ====")
    tail = band_tables(x, 118.0, dur)
    print(f"  文件长 {dur:.4f} 秒；最后一个采样：左 {x[-1, 0] * 32768:.0f}、右 {x[-1, 1] * 32768:.0f} 台阶（{c.peak_db(x[-1:]):.1f} dBFS）")
    ons_t = onsets(x, 117.0, dur, 3.0)
    print("  117 秒以后的台阶（时间 / 高度 dB）：" + "，".join(f"{a:.3f}/{h:.1f}" for a, h in ons_t))
    print("  每 5 毫秒的音量（dBFS，每行 10 格 = 50 毫秒）：")
    show(tail, ("全频",), 119.30, dur)
    tt, lv = tail["t"], tail["全频"]
    # 50 毫秒滑动的音量（每 5 毫秒一个点）
    pw = 10 ** (lv / 10)
    sl = c.pdb(np.convolve(pw, np.ones(10) / 10, mode="valid"))
    ts = tt[:len(sl)]
    for thr in (-40.0, -45.0, -50.0, -60.0):
        a5 = stays_below_from(lv, tt, thr)
        a50 = stays_below_from(sl, ts, thr)
        print(f"  从什么时候起一直低于 {thr:.0f} dBFS：5 毫秒一格 {a5:.3f} 秒；50 毫秒滑动窗（窗的起点）{a50:.3f} 秒" if np.isfinite(a5) or np.isfinite(a50)
              else f"  到文件结尾都没有一直低于 {thr:.0f} dBFS")
    sel = (tt >= 119.70) & (tt < 120.95)
    k, b0 = np.polyfit(tt[sel], lv[sel], 1)
    print(f"  119.70～120.95 秒直线拟合：每秒降 {-k:.1f} dB；按这个速度到 -60 dBFS 要到 {(-60 - b0) / k:.2f} 秒")
    print("  每 0.25 秒：" + " ".join(f"{a:.2f}:{c.level(x[c.n(a):c.n(a + 0.25)]):.1f}" for a in np.arange(118.25, 121.0, 0.25)))
    print("  最后 150 毫秒各频段（每 10 毫秒）：")
    last = band_tables(x, dur - 0.15, dur, 0.010)
    for name in ("全频", "<200", "200–2500", "2500–8000", ">8000"):
        print(f"      {name:>10}: " + " ".join(f"{v:6.1f}" for v in last[name]))
    lowest = int(np.argmin(sl))
    print(f"  结尾 0.6 秒里 50 毫秒滑动音量最低的地方：{ts[lowest]:.3f} 秒起的 50 毫秒，{sl[lowest]:.1f} dBFS；文件最后 50 毫秒 {c.level(x[-c.n(0.05):]):.1f}")
    for end, fo in ((121.00, 1.00), (121.00, 0.60), (120.68, 0.68)):
        y = c.render(x, end - 3.0, end, 0.0, fo)
        covered = x[c.n(end - fo):c.n(end)]
        print(f"  结束 {end}、淡出 {fo}：淡出开始处（前后 25 毫秒）原曲 {c.level(x[c.n(end - fo - 0.025):c.n(end - fo + 0.025)]):.1f} dBFS；"
              f"淡出盖住的原曲 {c.level(covered):.1f}；成品最后 100 毫秒 {c.level(y[-c.n(0.1):]):.1f}、最后 5 毫秒峰值 {c.peak_db(y[-c.n(0.005):]):.1f} dBFS")
    res["tail"] = {"t": tail["t"].tolist(), "full": tail["全频"].tolist(), "onsets": ons_t, "decay_db_per_s": float(-k)}

    print("\n==== 营业曲 A 成品（biz_a.wav）的开头和结尾 ====")
    a = c.load("biz_a")
    da = len(a) / c.SR
    ta, la = c.blocks(a, 0.0, 2.0, 0.005)
    print(f"  长 {da:.3f} 秒，整体 {c.lufs(a):.2f} LUFS")
    print("  开头每 5 毫秒（每行 50 毫秒）：")
    for i in range(0, 80, 10):
        print(f"      {ta[i]:6.3f}  " + " ".join(f"{v:6.1f}" for v in la[i:i + 10]))
    for thr in (-45.0, -40.0, -30.0, -20.0):
        print(f"  A 开头第一次连续两格高于 {thr:.0f} dBFS：文件 {first_above(la, ta, thr):.3f} 秒")
    ons_a = onsets(a, 0.0, 2.2, 3.0)
    print("  A 开头 2.2 秒里的台阶（文件时间 / 高度）：" + "，".join(f"{p:.3f}/{h:.1f}" for p, h in ons_a))
    print(f"  A 头 1.58 秒（弱起）峰值 {c.peak_db(a[:c.n(1.58)]):.1f} dBFS、音量 {c.level(a[:c.n(1.58)]):.1f}；头 0.32 秒峰值 {c.peak_db(a[:c.n(0.32)]):.1f}")
    tb, lb = c.blocks(a, da - 2.0, da, 0.005)
    ons_e = onsets(a, da - 3.0, da, 3.0)
    print("  A 结尾 3 秒里的台阶（原曲时间 = 文件时间 + 0.85）：" + "，".join(f"{p + 0.85:.3f}/{h:.1f}" for p, h in ons_e))
    for thr in (-40.0, -45.0):
        s = stays_below_from(lb, tb, thr)
        print(f"  A 从什么时候起一直低于 {thr:.0f} dBFS：文件 {s:.3f} 秒 = 原曲 {s + 0.85:.3f} 秒")
    res["a"] = {"head_t": ta.tolist(), "head": la.tolist(), "head_onsets": ons_a, "tail_onsets_src": [(p + 0.85, h) for p, h in ons_e],
                "quiet45_src": stays_below_from(lb, tb, -45.0) + 0.85, "first_m40": first_above(la, ta, -40.0),
                "first_m30": first_above(la, ta, -30.0), "first_m20": first_above(la, ta, -20.0)}

    print("\n==== 旧 B 成品（biz_b.wav）的开头和结尾（只是拿来当对照）====")
    b = c.load("biz_b")
    db_ = len(b) / c.SR
    tb0, lb0 = c.blocks(b, 0.0, 1.0, 0.005)
    for thr in (-45.0, -40.0, -30.0, -20.0):
        print(f"  B 开头第一次连续两格高于 {thr:.0f} dBFS：文件 {first_above(lb0, tb0, thr):.3f} 秒")
    ons_b = onsets(b, 0.0, 1.0, 3.0)
    print("  B 开头 1 秒里的台阶（文件时间 / 高度）：" + "，".join(f"{p:.3f}/{h:.1f}" for p, h in ons_b))
    tb1, lb1 = c.blocks(b, db_ - 4.0, db_, 0.005)
    ons_be = onsets(b, db_ - 6.0, db_, 3.0)
    print("  B 结尾 6 秒里的台阶（文件时间）：" + "，".join(f"{p:.3f}/{h:.1f}" for p, h in ons_be))
    for thr in (-40.0, -45.0):
        print(f"  B 从什么时候起一直低于 {thr:.0f} dBFS：文件 {stays_below_from(lb1, tb1, thr):.3f} 秒（文件长 {db_:.3f}）")
    res["b"] = {"first_m40": first_above(lb0, tb0, -40.0), "quiet45": stays_below_from(lb1, tb1, -45.0), "duration": db_,
                "head_onsets": ons_b, "tail_onsets": ons_be}

    path = c.OUT / "ck_edges.json"
    path.write_text(json.dumps(res, ensure_ascii=False, indent=1, default=float), encoding="utf-8")
    print(f"\n写了 music_src/out/suno/song_c/{path.name}")


if __name__ == "__main__":
    main()
