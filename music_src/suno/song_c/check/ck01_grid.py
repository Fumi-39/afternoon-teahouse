"""核对一：小节格子（一小节多长、第 0 条小节线在哪、到曲尾漂不漂、重拍会不会差半小节 / 差一拍）。

用法：python music_src/suno/song_c/check/ck01_grid.py
只读 music_src/out/suno/biz_{a,b,c}_src.wav；结果打印出来，并写到 music_src/out/suno/song_c/ck_grid.json。

量法（和两位分析员都不一样）：
  ① 校表：人造一串已知起点的音，看「台阶曲线」的峰偏多少。
  ② 一小节多长（两种量法）：
     a. 周期折叠：把台阶曲线按试探的小节长度折起来，折得最「尖」的那个长度就是小节长度。
     b. 长距离自相关：台阶曲线和「往后挪 8 / 16 / 24 / 32 / 40 小节的自己」对，最对得上的距离 ÷ 小节数。
     同样的办法先量 A、B（格子已知），看办法准不准。
  ③ 每条小节线：线前后 60 毫秒里最陡的台阶在哪（离线多少毫秒）、有多高；用这些时刻再回归一次格子，看到曲尾有没有漂。
  ④ 重拍的几种假设并排比：格子整体挪 0、半拍、1 拍……3 拍半，各自线上的低频台阶、高频台阶；
     整拍的四种再比：低音在线上换不换音（自相关量基频）、和声在线上变多少（半音投影）、配器的大变化落在哪一拍。
"""
import json

import numpy as np

import ck_common as c

HOP = 0.001


def curves(x: np.ndarray) -> dict:
    """四条台阶曲线：全频、低频（40–200）、中频（200–2000）、高频（4000 以上）"""
    out = {"full": c.step_curve(x)}
    out["low"] = c.step_curve(c.band(x, 40, 200), before=0.040, after=0.025)
    out["mid"] = c.step_curve(c.band(x, 200, 2000))
    out["high"] = c.step_curve(c.band(x, 4000, None), before=0.020, after=0.008)
    out["sum"] = np.minimum(out["low"], 20) + np.minimum(out["mid"], 20) + np.minimum(out["high"], 20)
    return out


# ---------------------------------------------------------------- ① 校表

def calibrate() -> dict:
    rng = np.random.default_rng(20261208)
    sr, dur = c.SR, 24.0
    t = np.arange(int(sr * dur)) / sr
    bg = 0.03 * (np.sin(2 * np.pi * 196 * t) + np.sin(2 * np.pi * 247 * t) + np.sin(2 * np.pi * 294 * t))
    res = {}
    for name, attack, f0, lo_band in (("拨弦（起音 1 毫秒）", 0.001, 587.0, False), ("笛子（起音 20 毫秒）", 0.020, 784.0, False),
                                    ("低音（起音 10 毫秒，98 Hz）", 0.010, 98.0, True)):
        x = bg.copy()
        onsets = 1.0 + 0.5 * np.arange(40) + rng.uniform(-0.05, 0.05, 40)
        for t0 in onsets:
            i0 = int(round(t0 * sr))
            m = int(0.45 * sr)
            tt = np.arange(m) / sr
            env = np.minimum(tt / attack, 1.0) * np.exp(-tt / 0.15)
            tone = sum(np.sin(2 * np.pi * f0 * h * tt) / h for h in (1, 2, 3))
            x[i0:i0 + m] += 0.25 * env * tone
        xs = np.stack([x, x], axis=1)
        cur = c.step_curve(c.band(xs, 40, 200), before=0.040, after=0.025) if lo_band else c.step_curve(xs)
        d = np.array([c.strongest_near(cur, HOP, t0, 0.06)[0] - t0 for t0 in onsets]) * 1000
        res[name] = (float(d.mean()), float(d.std()))
        print(f"  {name}：台阶曲线的峰比真正的起点晚 {d.mean():+.1f} ± {d.std():.1f} 毫秒")
    return res


# ---------------------------------------------------------------- ② 小节长度

def fold_profile(s: np.ndarray, period: float, nb: int) -> np.ndarray:
    t = np.arange(len(s)) * HOP
    b = np.minimum(((t % period) / period * nb).astype(np.int64), nb - 1)
    return np.bincount(b, weights=s, minlength=nb) / np.maximum(np.bincount(b, minlength=nb), 1)


def fold_period(s: np.ndarray, p0: float, span: float = 0.012) -> tuple:
    """周期折叠：返回（最好的周期，那里的「尖」的程度）。先粗扫，再细扫，最后用抛物线取峰"""
    nb = int(round(p0 / 0.004))

    def scan(center: float, half: float, step: float) -> tuple:
        ps = np.arange(center - half, center + half + step / 2, step)
        st = np.array([fold_profile(s, p, nb).var() for p in ps])
        return ps, st

    ps, st = scan(p0, span, 0.00004)
    ps, st = scan(float(ps[np.argmax(st)]), 0.0003, 0.000004)
    i = int(np.argmax(st))
    off = 0.0
    if 0 < i < len(st) - 1:
        d = st[i - 1] - 2 * st[i] + st[i + 1]
        off = 0.5 * (st[i - 1] - st[i + 1]) / d if d < 0 else 0.0
    return float(ps[i] + off * 0.000004), float(st[i])


def lag_period(s: np.ndarray, p0: float, bars: int) -> tuple:
    """长距离自相关：台阶曲线和往后挪 bars 小节的自己对。返回（折算的一小节，相关系数）"""
    z = s - s.mean()
    base = int(round(bars * p0 / HOP))
    ds = np.arange(-60, 61)
    r = []
    for d in ds:
        k = base + d
        a, b = z[:-k], z[k:]
        r.append(float(np.dot(a, b) / np.sqrt(np.dot(a, a) * np.dot(b, b))))
    r = np.array(r)
    i = int(np.argmax(r))
    off = 0.0
    if 0 < i < len(r) - 1:
        d2 = r[i - 1] - 2 * r[i] + r[i + 1]
        off = 0.5 * (r[i - 1] - r[i + 1]) / d2 if d2 < 0 else 0.0
    return (base + ds[i] + off) * HOP / bars, float(r[i])


def measure_period(key: str, cur: dict, p0: float) -> dict:
    out = {"fold": {}, "lag": {}}
    for name in ("sum", "full", "low", "mid", "high"):
        p, sharp = fold_period(cur[name], p0)
        out["fold"][name] = p
        print(f"  [{key}] 周期折叠（{name:>4}）：一小节 {p:.5f} 秒")
    for bars in (8, 16, 24, 32, 40):
        if bars * p0 > len(cur["sum"]) * HOP * 0.7:
            continue
        p, r = lag_period(cur["sum"], p0, bars)
        out["lag"][bars] = (p, r)
        print(f"  [{key}] 长距离自相关（隔 {bars:>2} 小节，相关 {r:.3f}）：一小节 {p:.5f} 秒")
    return out


def eighth_phase(s: np.ndarray, bar: float) -> float:
    """八分音符格子的相位：把台阶曲线按八分音符折起来，取能量的圆周平均（返回 0～一个八分音符 之间的秒数）"""
    p8 = bar / 8
    t = np.arange(len(s)) * HOP
    ang = 2 * np.pi * (t % p8) / p8
    z = np.sum(s ** 2 * np.exp(1j * ang))
    return float((np.angle(z) % (2 * np.pi)) / (2 * np.pi) * p8)


# ---------------------------------------------------------------- ③ 每条小节线

def barline_table(cur: dict, anchor: float, bar: float, count: int, x: np.ndarray) -> list:
    rows = []
    for k in range(count):
        t = anchor + k * bar
        tf, hf = c.strongest_near(cur["full"], HOP, t, 0.06)
        tl, hl = c.strongest_near(cur["low"], HOP, t, 0.06)
        th, hh = c.strongest_near(cur["high"], HOP, t, 0.06)
        ts, hs = c.strongest_near(cur["sum"], HOP, t, 0.06)
        before = c.level(x[c.n(t - 0.06):c.n(t)])
        after = c.level(x[c.n(t):c.n(t + 0.06)])
        # 这条线在它自己这一小节的 8 个八分音符位置里排第几（全频台阶）
        ranks = [c.strongest_near(cur["full"], HOP, t + j * bar / 8, 0.04)[1] for j in range(8)]
        rank = 1 + sum(1 for v in ranks[1:] if v > ranks[0])
        rows.append({"k": k, "t": t, "full_dev": (tf - t) * 1000, "full_h": hf, "low_dev": (tl - t) * 1000, "low_h": hl,
                     "high_dev": (th - t) * 1000, "high_h": hh, "sum_dev": (ts - t) * 1000, "sum_h": hs,
                     "before": before, "after": after, "rank": rank})
    return rows


# ---------------------------------------------------------------- ④ 几种假设并排比

def beat_features(x: np.ndarray, anchor: float, bar: float, n_beats: int) -> dict:
    """每一拍：低音的基频（自相关）、音级分布（半音投影）、各频段音量"""
    beat = bar / 4
    xb = c.decimate_mono(c.band(x, 55, 300), 8)          # 6 kHz，只留低音
    xm = c.decimate_mono(c.band(x, None, 2600), 8)       # 6 kHz，旋律加和声
    sr = c.SR / 8
    low = c.band(x, 40, 150)
    high = c.band(x, 6000, None)
    feats = {"bass_pc": [], "bass_hz": [], "bass_r": [], "pc": [], "lv_low": [], "lv_high": [], "lv_full": []}
    for k in range(-2, n_beats):
        t = anchor + k * beat
        a, b = t + 0.04, t + 0.44
        if a < 0 or c.n(b) > len(x):
            for key in feats:
                feats[key].append(None)
            continue
        seg = xb[int(a * sr):int(b * sr)]
        lv = c.level(low[c.n(t):c.n(t + beat)])
        f, r = c.acf_pitch(seg, sr)
        ok = f > 0 and r >= 0.5 and c.level(c.band(x, 55, 300)[c.n(a):c.n(b)]) > -42.0
        feats["bass_hz"].append(f if ok else 0.0)
        feats["bass_r"].append(r)
        feats["bass_pc"].append(c.hz_to_note(f)[2] if ok else -1)
        feats["pc"].append(c.pitch_classes(xm[int(t * sr):int((t + beat) * sr)], sr))
        feats["lv_low"].append(lv)
        feats["lv_high"].append(c.level(high[c.n(t):c.n(t + beat)]))
        feats["lv_full"].append(c.level(x[c.n(t):c.n(t + beat)]))
    feats["offset"] = 2      # 列表的第 0 项是第 -2 拍
    return feats


def hypotheses(cur: dict, feats: dict, anchor: float, bar: float, n_bars: int) -> list:
    beat = bar / 4
    off = feats["offset"]
    rows = []
    for half in range(8):
        shift = half * 0.5
        lines = [anchor + shift * beat + k * bar for k in range(n_bars)]
        lines = [t for t in lines if t + 0.1 < len(cur["low"]) * HOP]
        e_low = float(np.mean([c.strongest_near(cur["low"], HOP, t, 0.04)[1] for t in lines]))
        e_high = float(np.mean([c.strongest_near(cur["high"], HOP, t, 0.04)[1] for t in lines]))
        e_full = float(np.mean([c.strongest_near(cur["full"], HOP, t, 0.04)[1] for t in lines]))
        row = {"shift_beats": shift, "low": e_low, "high": e_high, "full": e_full}
        if half % 2 == 0:
            s = half // 2
            changed, valid, harm = 0, 0, []
            for k in range(n_bars):
                i = off + k * 4 + s                     # 这条假设的小节线是第几拍
                if i + 2 > len(feats["bass_pc"]) or i - 2 < 0:
                    continue
                # 低音：线前两拍那个音 → 线上这个音，换了没有（两个都量得出来才算）
                p0, p1 = feats["bass_pc"][i - 2], feats["bass_pc"][i]
                if p0 is not None and p1 is not None and p0 >= 0 and p1 >= 0:
                    valid += 1
                    changed += int(p0 != p1)
                # 和声：线前两拍的音级分布 和 线后两拍的 差多少（1 - 余弦相似度）
                pcs = feats["pc"]
                if i + 1 < len(pcs) and all(pcs[j] is not None and pcs[j].sum() > 0 for j in (i - 2, i - 1, i, i + 1)):
                    a = pcs[i - 2] + pcs[i - 1]
                    b = pcs[i] + pcs[i + 1]
                    harm.append(1.0 - float(np.dot(a, b) / (np.linalg.norm(a) * np.linalg.norm(b) + 1e-20)))
            row.update(bass_changed=changed, bass_valid=valid, harm=float(np.mean(harm)) if harm else 0.0)
        rows.append(row)
    return rows


def structure_events(feats: dict, n_beats: int) -> list:
    """配器的大变化落在哪一拍：每个拍点，比它后面 2 小节和前面 2 小节的平均音量（低频 / 高频），取变化最大的几处"""
    off = feats["offset"]
    out = []
    for name, key in (("低频 40–150 Hz", "lv_low"), ("高频 6 kHz 以上", "lv_high")):
        lv = np.array([v if v is not None else np.nan for v in feats[key]][off:off + n_beats])
        con = np.full(n_beats, 0.0)
        for k in range(8, n_beats - 8):
            con[k] = np.nanmean(lv[k:k + 8]) - np.nanmean(lv[k - 8:k])
        mag = np.abs(con)
        picked = []
        for k in np.argsort(mag)[::-1]:
            if all(abs(k - q) >= 8 for q in picked):
                picked.append(int(k))
            if len(picked) == 6:
                break
        for k in sorted(picked):
            # 在这一处前后 3 拍里，哪一拍「一拍之内」变得最多
            js = [j for j in range(k - 3, k + 4) if 1 <= j < n_beats]
            j = max(js, key=lambda q: abs(lv[q] - lv[q - 1]) if np.isfinite(lv[q]) and np.isfinite(lv[q - 1]) else 0.0)
            out.append({"band": name, "beat": k, "bar": k // 4, "beat_in_bar": k % 4 + 1, "contrast_db": float(con[k]),
                        "sharpest_beat": j, "sharpest_bar": j // 4, "sharpest_in_bar": j % 4 + 1,
                        "step_db": float(lv[j] - lv[j - 1])})
    return out


def main() -> None:
    print("==== ① 校表：台阶曲线的峰离真正的起点多远 ====")
    cal = calibrate()

    print("\n==== ② 一小节多长 ====")
    periods = {}
    for key, p0 in (("biz_a", 2.40), ("biz_b", 2.376), ("biz_c", 2.307)):
        x = c.load(f"{key}_src")
        cur = curves(x)
        periods[key] = measure_period(key, cur, p0)
        bar = periods[key]["fold"]["sum"]
        ph = eighth_phase(cur["sum"], bar)
        periods[key]["eighth_phase"] = ph
        known = {"biz_a": c.GRID_A, "biz_b": c.GRID_B}.get(key)
        if known:
            p8 = known[1] / 8
            d = ((ph - known[0] + p8 / 2) % p8 - p8 / 2) * 1000
            print(f"  [{key}] 已知格子：{known[0]} 秒起、一小节 {known[1]} 秒；我量到一小节 {bar:.5f} 秒（差 {(bar - known[1]) * 1000:+.3f} 毫秒），"
                  f"八分音符格子的相位离已知格子 {d:+.1f} 毫秒")
        if key == "biz_c":
            xc, cc = x, cur

    # ---- C 的格子
    fold = periods["biz_c"]["fold"]
    lags = periods["biz_c"]["lag"]
    bar_fold = fold["sum"]
    bar_lag = float(np.mean([p for p, _ in lags.values()]))
    print(f"\n  C：周期折叠 {bar_fold:.5f} 秒；长距离自相关平均 {bar_lag:.5f} 秒（各距离 {', '.join(f'{p:.5f}' for p, _ in lags.values())}）")
    p8 = bar_fold / 8
    ph = periods["biz_c"]["eighth_phase"]
    print(f"  C：八分音符 = {p8 * 1000:.3f} 毫秒；八分音符格子的相位（折叠后能量的圆周平均）= {ph * 1000:.1f} 毫秒")
    # 折叠后的一小节：8 个八分音符位置上各频段的平均台阶
    k0 = round((0.565 - ph) / p8)
    anchor0 = ph + k0 * p8
    print(f"  离 0.565 秒最近的八分音符格点：{anchor0:.4f} 秒（先拿它当第 0 条小节线的假设 H0）")

    print("\n==== ③ 每条小节线上最陡的台阶 ====")
    n_bars = int((len(xc) / c.SR - anchor0) / bar_fold) + 1          # 含落在尾音里的最后一条
    rows = barline_table(cc, anchor0, bar_fold, n_bars, xc)
    print("  条   时间      全频：离线ms / 高度dB   低频：离线ms / 高度   高频：离线ms / 高度   线前60ms → 线后60ms   线在本小节 8 个位置里排第几")
    for r in rows:
        print(f"  {r['k']:>2}  {r['t']:8.3f}   {r['full_dev']:+6.1f} / {r['full_h']:5.1f}      {r['low_dev']:+6.1f} / {r['low_h']:5.1f}"
              f"     {r['high_dev']:+6.1f} / {r['high_h']:5.1f}     {r['before']:6.1f} → {r['after']:6.1f}        {r['rank']}")
    # 用线上的台阶时刻回归格子（只用台阶够高的线，最后一条在尾音里不算）
    use = [r for r in rows if r["full_h"] >= 3.0 and r["t"] < 119.5]
    ks = np.array([r["k"] for r in use], dtype=float)
    ts = np.array([r["t"] + r["full_dev"] / 1000 for r in use])
    A = np.stack([np.ones_like(ks), ks], axis=1)
    coef, *_ = np.linalg.lstsq(A, ts, rcond=None)
    resid = (ts - A @ coef) * 1000
    # 去掉离群的（> 25 毫秒）再回归一次
    keep = np.abs(resid) <= 25
    coef2, *_ = np.linalg.lstsq(A[keep], ts[keep], rcond=None)
    resid2 = (ts[keep] - A[keep] @ coef2) * 1000
    print(f"\n  用 {len(use)} 条线上的全频台阶回归：第 0 条 {coef[0]:.4f} 秒，一小节 {coef[1]:.5f} 秒；残差标准差 {resid.std():.1f} 毫秒，最大 {np.abs(resid).max():.1f} 毫秒")
    print(f"  去掉离线 25 毫秒以上的 {int((~keep).sum())} 条再回归：第 0 条 {coef2[0]:.4f} 秒，一小节 {coef2[1]:.5f} 秒；残差标准差 {resid2.std():.1f} 毫秒")
    dev = np.array([r["full_dev"] for r in use])
    for a, b in ((0, 13), (13, 26), (26, 39), (39, 52)):
        sel = [r["full_dev"] for r in use if a <= r["k"] < b]
        print(f"    第 {a:>2}～{b - 1} 条线：全频台阶离 H0 格子平均 {np.mean(sel):+.1f} 毫秒（最远 {max(sel, key=abs):+.1f}）")
    far = [(r["k"], round(r["full_dev"], 1)) for r in use if abs(r["full_dev"]) > 30]
    print(f"  离线超过 30 毫秒的线：{far or '没有'}")
    # 只用「线上有一下很陡的起音」的线（全频台阶 ≥ 9 dB）再回归一次：起音软的线，台阶的峰会晚（校表里笛子晚 7 毫秒），不拿来定线
    sharp = [r for r in use if r["full_h"] >= 9.0]
    ks3 = np.array([r["k"] for r in sharp], dtype=float)
    ts3 = np.array([r["t"] + r["full_dev"] / 1000 for r in sharp])
    A3 = np.stack([np.ones_like(ks3), ks3], axis=1)
    coef3, *_ = np.linalg.lstsq(A3, ts3, rcond=None)
    resid3 = (ts3 - A3 @ coef3) * 1000
    print(f"  只用起音很陡的 {len(sharp)} 条线（第 {', '.join(str(int(k)) for k in ks3)} 条）回归：第 0 条 {coef3[0]:.4f} 秒，一小节 {coef3[1]:.5f} 秒；"
          f"残差标准差 {resid3.std():.1f} 毫秒，最大 {np.abs(resid3).max():.1f} 毫秒")
    first = [r for r in sharp if r["k"] <= 12]
    last = [r for r in sharp if r["k"] >= 39]
    print(f"    这些线里，头 13 条里的 {len(first)} 条离 H0 平均 {np.mean([r['full_dev'] for r in first]):+.1f} 毫秒；"
          f"最后 13 条里的 {len(last)} 条平均 {np.mean([r['full_dev'] for r in last]):+.1f} 毫秒 → 头尾相差 "
          f"{np.mean([r['full_dev'] for r in last]) - np.mean([r['full_dev'] for r in first]):+.1f} 毫秒")
    # 低频、高频各自看一遍头尾（低频只算真的有低音起音的线：台阶 ≥ 20 dB；高频 ≥ 9 dB）
    for name, dk, hk, th in (("低频", "low_dev", "low_h", 20.0), ("高频", "high_dev", "high_h", 9.0)):
        sel = [r for r in use if r[hk] >= th and abs(r[dk]) <= 30]
        a = [r[dk] for r in sel if r["k"] <= 17]
        m = [r[dk] for r in sel if 17 < r["k"] <= 34]
        b = [r[dk] for r in sel if r["k"] > 34]
        print(f"    {name}台阶（够陡的 {len(sel)} 条）：第 0～17 条平均 {np.mean(a):+.1f}，第 18～34 条 {np.mean(m):+.1f}，第 35～51 条 {np.mean(b):+.1f} 毫秒")
    # 把两位分析员的格子也放到同一把尺子上
    for name, a0, b0 in (("分析员甲", 0.567, 2.30698), ("分析员乙", 0.5634, 2.3070), ("检查工具里登记的", 0.563, 2.3070)):
        d = np.array([(r["t"] + r["full_dev"] / 1000) - (a0 + r["k"] * b0) for r in use]) * 1000
        tail = np.array([(r["t"] + r["full_dev"] / 1000) - (a0 + r["k"] * b0) for r in use if r["k"] >= 44]) * 1000
        print(f"  {name}的格子（{a0} + {b0} × n）：线上的台阶平均比它晚 {d.mean():+.1f} 毫秒（标准差 {d.std():.1f}，最远 {np.abs(d).max():.1f}）；"
              f"最后 8 条有音的线平均 {tail.mean():+.1f} 毫秒；它的第 52 条线在 {a0 + 52 * b0:.4f} 秒")

    print("\n==== ④ 重拍的几种假设 ====")
    n_beats = int((len(xc) / c.SR - anchor0) / (bar_fold / 4))
    feats = beat_features(xc, anchor0, bar_fold, n_beats)
    hyp = hypotheses(cc, feats, anchor0, bar_fold, 52)
    print("  格子整体挪     线上低频台阶  线上高频台阶  线上全频台阶   低音在线上换音（换了/量得出）   和声在线上的变化")
    for h in hyp:
        extra = (f"        {h['bass_changed']:>2}/{h['bass_valid']:<2}                      {h['harm']:.3f}"
                 if "harm" in h else "        （半拍位置，不比）")
        print(f"  {h['shift_beats']:>4.1f} 拍        {h['low']:6.2f}        {h['high']:6.2f}        {h['full']:6.2f}   {extra}")
    ev = structure_events(feats, n_beats)
    print("\n  配器的大变化（后 2 小节比前 2 小节）落在哪一拍（按 H0 数：第几小节第几拍）：")
    for e in ev:
        print(f"    {e['band']}：变化最大处在第 {e['bar']} 小节第 {e['beat_in_bar']} 拍前后（{e['contrast_db']:+.1f} dB）；"
              f"其中一拍之内变得最多的是第 {e['sharpest_bar']} 小节第 {e['sharpest_in_bar']} 拍（{e['step_db']:+.1f} dB）")
    # 每小节第 1、3 拍的低音
    off = feats["offset"]
    print("\n  每小节第 1 拍 / 第 3 拍的低音（自相关量的基频；– = 低音太轻量不出）：")
    line = []
    for k in range(52):
        names = []
        for s in (0, 2):
            f = feats["bass_hz"][off + k * 4 + s]
            names.append(c.hz_to_note(f)[0] if f else "–")
        line.append(f"{k}:{names[0]}/{names[1]}")
    for i in range(0, 52, 8):
        print("    " + "  ".join(line[i:i + 8]))

    out = {"calibration_ms": cal, "periods": {k: {"fold": v["fold"], "lag": {str(b): p for b, (p, _) in v["lag"].items()},
                                                  "eighth_phase": v["eighth_phase"]} for k, v in periods.items()},
           "c": {"bar_fold": bar_fold, "bar_lag": bar_lag, "anchor_h0": anchor0, "regress_anchor": float(coef2[0]),
                 "regress_bar": float(coef2[1]), "resid_std_ms": float(resid2.std()),
                 "sharp_anchor": float(coef3[0]), "sharp_bar": float(coef3[1]), "sharp_resid_std_ms": float(resid3.std()),
                 "barlines": rows,
                 "hypotheses": hyp, "structure": ev}}
    path = c.OUT / "ck_grid.json"
    path.write_text(json.dumps(out, ensure_ascii=False, indent=1, default=float), encoding="utf-8")
    print(f"\n写了 music_src/out/suno/song_c/{path.name}")


if __name__ == "__main__":
    main()
