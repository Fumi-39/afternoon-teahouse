"""第 9 步：交付前的自查。重音是不是真的落在我定的小节线上？

1. 校表：造一段人造的声音（已知时间的拨弦一样的短音），用同一套起音检测去量，看量出来的时间比真正的起音早还是晚多少。
2. 每条小节线前后的起音强度：线上（±30 毫秒）最强的起音有多强、离线多少毫秒；和线前后半拍处的强度比；
   低频（<200 Hz）的起音是不是这一小节里最强的；线上换没换低音。
3. 随机抽 5 条小节线（固定的随机种子，可以重复），换一种办法再核对：不用频谱，直接看波形的包络
   （时域滤波出来的 40–160 Hz 低频包络和全频包络，1 毫秒一个点），找线附近音量升得最快的那一毫秒，看离线多远。
4. 把格子整体挪半拍、一拍、两拍，看落在线上的低频起音强度会不会比现在更强（应该都更弱）。

用法：python music_src/suno/song_c/f2/s09_selfcheck.py   → f2_selfcheck.json
"""
import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
import common as C  # noqa: E402

KEY = "biz_c"
SEED = 20261208


def synth(attack_ms: float, times: np.ndarray, dur: float) -> np.ndarray:
    """人造的短音：每个音是几个泛音叠起来的，attack_ms 毫秒升到最响，然后按 0.25 秒的时间常数衰减。"""
    n = int(dur * C.SR)
    y = np.zeros(n)
    rng = np.random.default_rng(1)
    for i, t0 in enumerate(times):
        f0 = 196.0 * 2 ** (rng.integers(0, 12) / 12)
        m = int(1.2 * C.SR)
        tt = np.arange(m) / C.SR
        env = np.minimum(tt / (attack_ms / 1000.0), 1.0) * np.exp(-tt / 0.25)
        tone = sum(np.sin(2 * np.pi * f0 * h * tt) / h for h in (1, 2, 3, 4))
        a = int(round(t0 * C.SR))
        seg = (0.2 * env * tone)[:max(0, n - a)]
        y[a:a + len(seg)] += seg
    return y + 1e-4 * rng.standard_normal(n)


def steepest_rise(env: np.ndarray, center: float, half: float = 0.06) -> tuple:
    """1 毫秒一个点的功率包络：center±half 秒里，音量（dB）在 5 毫秒内升得最多的地方。返回 (时间, 升了多少 dB)。"""
    a, b = int(round((center - half) * 1000)), int(round((center + half) * 1000))
    d = C.db_pow(env[a + 5:b + 5] + 1e-12) - C.db_pow(env[a:b] + 1e-12)
    i = int(np.argmax(d))
    return (a + i + 2.5) / 1000.0, float(d[i])


def main() -> int:
    out = {}
    # ---- 1. 校表 ----
    print("== 1. 校表：人造的短音，真正的起音时间是已知的 ==")
    true_t = 0.5 + np.arange(40) * 0.577 + np.random.default_rng(2).uniform(0, 0.005, 40)
    out["calib"] = {}
    for att in (1.0, 5.0, 20.0):
        y = synth(att, true_t, 25.0)
        on = C.onset_envelopes(y)
        tt, ww = C.onset_times(on, "all")
        errs = []
        for t0 in true_t:
            j = np.argmin(np.abs(tt - t0))
            if abs(tt[j] - t0) < 0.05:
                errs.append(tt[j] - t0)
        errs = np.array(errs) * 1000
        print(f"  起音用 {att:>4.0f} 毫秒升到最响：找到 {len(errs)}/{len(true_t)} 个；量出来的时间比真正的起音开始晚 {errs.mean():+.1f} 毫秒（最小 {errs.min():+.1f}，最大 {errs.max():+.1f}）")
        out["calib"][str(att)] = {"found": len(errs), "mean_ms": float(errs.mean()), "min_ms": float(errs.min()), "max_ms": float(errs.max())}
    print("  也就是说：我的小节线（起音包络的峰）比「声音刚冒头」的那一刻晚几毫秒，起音越慢晚得越多；报告里的时间只给到 0.01 秒。")

    # ---- 2. 每条小节线前后的起音强度 ----
    F = C.features(KEY)
    g = C.final_grid()
    bar0, bar, beat = g["bar0"], g["bar"], g["beat"]
    on, ch, dur = F["on"], F["ch"], F["dur"]
    t = on["t"]
    ot, ow = C.onset_times(on, "all")
    olt, olw = C.onset_times(on, "low")
    med_all = float(np.median(ow))

    def strength(name: str, center: float, half: float = 0.03) -> float:
        sel = (t >= center - half) & (t <= center + half)
        return float(on[name][sel].max()) if sel.any() else 0.0

    print("\n== 2. 每条小节线前后的起音强度 ==")
    print(f"  （全频起音强度：全曲所有起音的中位数是 {med_all:.1f}；「低频第几」= 这条线上的低频起音在它后面这一小节的 8 个半拍位置里排第几）")
    print("  线   时间   | 线上最近的起音 偏差ms | 全频强度: 线前半拍  线上  线后半拍 | 低频强度: 线前半拍  线上  线后半拍  低频第几 | 低音：线前那个→线上这个")
    rows = []
    n_lines = int(np.floor((dur - bar0) / bar)) + 1
    for k in range(n_lines):
        line = bar0 + k * bar
        j = int(np.argmin(np.abs(ot - line)))
        off = (ot[j] - line) * 1000
        s_all = [strength("all", line + d) for d in (-beat / 2, 0.0, beat / 2)]
        s_low = [strength("low", line + d) for d in (-beat / 2, 0.0, beat / 2)]
        in_bar = [strength("low", line + i * beat / 2) for i in range(8) if line + i * beat / 2 < dur - 0.05]
        rank = 1 + int(np.sum(np.array(in_bar) > s_low[1])) if in_bar else 0
        # 低音只在第 1 拍和第 3 拍上弹，而且很短，所以比的是「一个低音」和「下一个低音」：
        # 线前那个低音（上一小节第 3 拍后 0.3 秒）→ 线上这个低音（这一小节第 1 拍后 0.3 秒）
        b_before = C.mean_in(ch["t"], ch["bass"], line - 2 * beat, line - 2 * beat + 0.3)
        b_after = C.mean_in(ch["t"], ch["bass"], line, line + 0.3)
        nb, na = (C.NOTE[int(np.argmax(b_before))] if k > 0 else "–"), C.NOTE[int(np.argmax(b_after))]
        has = abs(off) <= 30
        # 对照：这一小节的正中间。第 1 拍的低音 → 第 3 拍的低音，换没换
        mid = line + 2 * beat
        m_after = C.mean_in(ch["t"], ch["bass"], mid, mid + 0.3)
        mid_change = bool(mid + 0.3 < dur and int(np.argmax(b_after)) != int(np.argmax(m_after)))
        rows.append({"line": k, "t": round(line, 3), "nearest_onset_ms": float(off), "has_onset": bool(has),
                     "all": s_all, "low": s_low, "low_rank_in_bar": rank, "bass_before": nb, "bass_after": na,
                     "mid_bar_bass_change": mid_change})
        print(f"  {k:>2} {line:7.2f} |   {ot[j]:7.2f}   {off:+6.1f}{'' if has else ' ✗'} |        {s_all[0]:6.1f} {s_all[1]:6.1f} {s_all[2]:6.1f}   |"
              f"        {s_low[0]:5.2f} {s_low[1]:5.2f} {s_low[2]:5.2f}      {rank}    |  {nb:<2}→ {na:<2}{'  换' if nb != na else ''}")
    R = [r for r in rows if r["t"] < dur - 1.0]              # 最后一条线在余音里，没有音，单独说
    offs = np.array([r["nearest_onset_ms"] for r in R if r["has_onset"]])
    n_has = sum(r["has_onset"] for r in R)
    n_low1 = sum(r["low_rank_in_bar"] == 1 for r in R)
    n_low2 = sum(r["low_rank_in_bar"] <= 2 for r in R)
    n_stronger = sum(r["all"][1] > max(r["all"][0], r["all"][2]) for r in R)
    n_low_stronger = sum(r["low"][1] > max(r["low"][0], r["low"][2]) for r in R)
    n_change = sum(r["bass_before"] != r["bass_after"] for r in R if r["line"] > 0)
    print(f"  小结（第 0～{R[-1]['line']} 条线，共 {len(R)} 条；第 {rows[-1]['line']} 条在余音里，线上没有音）：")
    print(f"    线上 ±30 毫秒里有起音的：{n_has}/{len(R)} 条；这些起音离线平均 {offs.mean():+.1f} 毫秒（标准差 {offs.std():.1f}，最远 {np.abs(offs).max():.1f}）")
    print(f"    线上的全频起音比线前、线后半拍处都强的：{n_stronger}/{len(R)} 条；线上的低频起音比前后半拍处都强的：{n_low_stronger}/{len(R)} 条")
    print(f"    线上的低频起音是这一小节里最强的：{n_low1}/{len(R)} 条；排前两名的：{n_low2}/{len(R)} 条")
    n_mid = sum(r["mid_bar_bass_change"] for r in R)
    print(f"    低音在小节线上换了的（上一小节第 3 拍的低音 → 这一小节第 1 拍的低音）：{n_change}/{len(R) - 1} 条；"
          f"对照：在小节正中间换了的（第 1 拍的低音 → 第 3 拍的低音）：{n_mid}/{len(R)} 小节"
          f"（如果小节线其实该在第 3 拍，这两个数应该反过来）")
    missing = [r["line"] for r in R if not r["has_onset"]]
    weak_low = [r["line"] for r in R if r["low_rank_in_bar"] > 2]
    print(f"    线上没有起音的线：{missing if missing else '没有'}；低频排不进前两名的线：{weak_low if weak_low else '没有'}")
    out["barline_table"] = rows
    out["summary"] = {"n_lines": len(R), "with_onset": n_has, "offset_mean_ms": float(offs.mean()), "offset_std_ms": float(offs.std()),
                      "offset_max_abs_ms": float(np.abs(offs).max()), "all_stronger_than_neighbors": n_stronger,
                      "low_stronger_than_neighbors": n_low_stronger, "low_rank1": n_low1, "low_rank_le2": n_low2,
                      "bass_changes": n_change, "mid_bar_bass_changes": n_mid, "missing": missing, "weak_low": weak_low}

    # ---- 4. 把格子挪一挪 ----
    print("\n== 4. 把格子整体挪一挪，看落在线上的低频起音强度（所有线的平均）==")
    shifts = {}
    for name, d in (("现在的格子", 0.0), ("晚半拍", beat / 2), ("晚一拍", beat), ("晚一拍半", 1.5 * beat), ("晚两拍（半小节）", 2 * beat),
                    ("晚两拍半", 2.5 * beat), ("晚三拍", 3 * beat), ("晚三拍半", 3.5 * beat)):
        v_low = np.mean([strength("low", bar0 + d + k * bar) for k in range(n_lines - 1)])
        v_all = np.mean([strength("all", bar0 + d + k * bar) for k in range(n_lines - 1)])
        shifts[name] = (float(v_low), float(v_all))
        print(f"  {name:<10}：低频 {v_low:5.2f}，全频 {v_all:5.1f}")
    out["shifts"] = shifts

    # ---- 3. 随机抽 5 条线，用波形包络核对 ----
    print("\n== 3. 随机抽 5 条小节线，换一种办法（时域的波形包络）核对 ==")
    rng = np.random.default_rng(SEED)
    picks = sorted(rng.choice(np.arange(1, n_lines - 1), size=5, replace=False).tolist())
    env_low = C.band_env(F["mono"], 40.0, 160.0, 4.0)
    env_all = C.band_env(F["mono"], 0.0, 16000.0, 2.0)
    env_mid = C.band_env(F["mono"], 200.0, 2500.0, 2.0)
    print(f"  随机种子 {SEED}，抽到第 {picks} 条线")
    spot = []
    for k in picks:
        line = bar0 + k * bar
        ta, da = steepest_rise(env_all, line)
        tl, dl = steepest_rise(env_low, line)
        tm, dm = steepest_rise(env_mid, line)
        # 线前 60～20 毫秒的平均音量，和线后 0～40 毫秒的平均音量
        a0, a1, a2 = int(round((line - 0.06) * 1000)), int(round((line - 0.02) * 1000)), int(round(line * 1000))
        pre = float(C.db_pow(env_all[a0:a1].mean()))
        post = float(C.db_pow(env_all[a2:a2 + 40].mean()))
        print(f"  第 {k:>2} 条线 {line:7.3f} 秒：全频包络升得最快在 {ta:7.3f}（离线 {1000 * (ta - line):+5.1f} 毫秒，5 毫秒里升 {da:.1f} dB）；"
              f"低频 40–160 Hz 在 {tl:7.3f}（{1000 * (tl - line):+5.1f} 毫秒，升 {dl:.1f} dB）；中频 200–2500 Hz 在 {tm:7.3f}（{1000 * (tm - line):+5.1f} 毫秒）；"
              f"线前 60–20 毫秒 {pre:.1f} dB → 线后 0–40 毫秒 {post:.1f} dB")
        print("      线前后 60 毫秒，每 10 毫秒的全频音量（dB）：" + " ".join(f"{C.db_pow(env_all[int(round((line + d) * 1000)):int(round((line + d) * 1000)) + 10].mean()):5.1f}" for d in np.arange(-0.06, 0.06, 0.01)))
        spot.append({"line": int(k), "t": round(line, 3), "all_ms": 1000 * (ta - line), "low_ms": 1000 * (tl - line), "mid_ms": 1000 * (tm - line),
                     "pre_db": pre, "post_db": post, "rise_all_db": da, "rise_low_db": dl})
    out["spot_checks"] = spot
    mx = max(abs(s["all_ms"]) for s in spot)
    print(f"  5 条线上，全频包络升得最快的地方离线最远 {mx:.1f} 毫秒；线后都比线前响（{min(s['post_db'] - s['pre_db'] for s in spot):+.1f}～{max(s['post_db'] - s['pre_db'] for s in spot):+.1f} dB）")

    C.write_json("f2_selfcheck.json", out)
    return 0


if __name__ == "__main__":
    sys.exit(main())
