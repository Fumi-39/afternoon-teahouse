"""第 6 步：在哪里结束。把 70 秒以后的每条小节线都量一遍，挑出「乐句收完、音量落下来」的地方，再把候选一条一条摊开。

每条小节线量这些：
- 这条线前面那一小节后半的和弦、低音（落在主音 G 上才算「收住」）；
- 线附近最安静的地方（线前 0.45 秒到线后 0.05 秒，30 毫秒平滑以后的最低点）在哪、多轻；
- 比前面那一小节的平均音量低多少（落差）；
- 最安静的地方之前最后一个起音在哪、之后第一个起音在哪（两者隔多久 = 这口气有多长）。
候选：乐句的边（线号是 4 的倍数）+ 前一小节落在 G 上 + 落差够大。全曲用完（自然结尾）另算。

用法：python music_src/suno/song_c/f2/s06_endings.py   → f2_endings.json
"""
import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
import common as C  # noqa: E402

KEY = "biz_c"
TONIC = "G"


def smooth_db(rms_db: np.ndarray, k: int) -> np.ndarray:
    return C.db_pow(np.convolve(10 ** (rms_db / 10), np.ones(k) / k, mode="same"))


def attack_start(t: np.ndarray, rms: np.ndarray, i_from: int, floor_db: float, rise: float = 5.0) -> float:
    """从第 i_from 格往后，第一个「比 floor_db 高出 rise dB 以上，而且后面两格都不比它低 3 dB 以上」的 10 毫秒格的起点。"""
    for i in range(i_from, len(rms) - 2):
        if rms[i] > floor_db + rise and rms[i + 1] > rms[i] - 3 and rms[i + 2] > rms[i] - 3:
            return float(t[i])
    return float(t[-1])


def main() -> int:
    F = C.features(KEY)
    g = C.final_grid()
    bar0, bar, beat = g["bar0"], g["bar"], g["beat"]
    x, ch, on, dur = F["x"], F["ch"], F["on"], F["dur"]
    t, rms, _ = C.level_curve(x, 0.01)
    sm = smooth_db(rms, 3)
    ot, ow = C.onset_times(on, "all")
    bars = C.read_json(f"f2_bars_{KEY}.json")["bars"]
    out = {"lines": [], "candidates": []}

    print("== 70 秒以后的每条小节线 ==")
    print(" 线   时间   乐句 | 前一小节 后半和弦 第3拍低音 | 最安静处  音量  落差 | 之前最后的起音  之后第一个起音  这口气 | 前一小节RMS")
    for k in range(int(np.ceil((70.0 - bar0) / bar)), int(np.floor((dur - bar0) / bar)) + 1):
        line = bar0 + k * bar
        a, b = int(round((line - 0.45) / 0.01)), min(len(sm) - 1, int(round((line + 0.05) / 0.01)))
        i_min = a + int(np.argmin(sm[a:b + 1]))
        t_min, l_min = float(t[i_min]) + 0.005, float(sm[i_min])
        prev = bars[k - 1]
        before = ot[ot < t_min]
        after = ot[ot > t_min]
        t_last = float(before[-1]) if len(before) else float("nan")
        t_next = float(after[0]) if len(after) else float("nan")
        row = {"line": k, "t": round(line, 3), "phrase4": k % 4 == 0, "phrase8": k % 8 == 0,
               "prev_chord2": prev["chord2"], "prev_bass3": prev["bass3"], "prev_bass1": prev["bass1"],
               "t_min": round(t_min, 3), "level_min": round(l_min, 1), "drop": round(prev["rms_db"] - l_min, 1),
               "last_onset": round(t_last, 3), "next_onset": round(t_next, 3),
               "gap": round(t_next - t_last, 3) if len(after) else None, "prev_rms": round(prev["rms_db"], 1)}
        out["lines"].append(row)
        tag = "8" if k % 8 == 0 else ("4" if k % 4 == 0 else " ")
        nxt = f"{t_next:7.2f}" if len(after) else "   （没有）"
        gap = f"{t_next - t_last:5.2f}" if len(after) else "   –"
        print(f" {k:>2} {line:7.2f}   {tag}   |    {prev['chord2']:<4}  {prev['bass3']:<2}（第1拍 {prev['bass1']:<2}）  | {t_min:7.2f} {l_min:6.1f} {prev['rms_db'] - l_min:5.1f} |"
              f"   {t_last:7.2f}       {nxt}     {gap} | {prev['rms_db']:6.1f}")

    def detail(name: str, line: float, note: str) -> dict:
        """把一个候选摊开：线前后 2 秒每 0.1 秒的音量，线前 0.5 秒每 10 毫秒的音量。"""
        print(f"\n== 候选：{name}（小节线 {line:.2f} 秒）==\n{note}")
        ts = np.arange(line - 2.0, min(line + 2.0, dur) - 1e-9, 0.1)
        vals = [C.rms_db(x, a, min(a + 0.1, dur)) for a in ts]
        print("  线前 2 秒（每 0.1 秒）：" + " ".join(f"{v:5.1f}" for v in vals[:20]))
        print("  线后 2 秒（每 0.1 秒）：" + " ".join(f"{v:5.1f}" for v in vals[20:]))
        i0 = int(round((line - 0.5) / 0.01))
        i1 = min(len(rms), int(round((line + 0.1) / 0.01)))
        print(f"  线前 0.5 秒到线后 0.1 秒（每 10 毫秒，从 {t[i0]:.2f} 起）：")
        for i in range(i0, i1, 20):
            print(f"    {t[i]:7.2f}: " + " ".join(f"{v:5.1f}" for v in rms[i:min(i + 20, i1)]))
        return {"name": name, "line": round(line, 3), "curve_0p1s_from": round(float(ts[0]), 3), "curve_0p1s": [round(v, 1) for v in vals]}

    # ---- 候选一：全曲用完 ----
    last_line = bar0 + int(np.floor((dur - bar0) / bar)) * bar        # 文件里最后一条小节线
    final_bar_line = last_line - bar                                 # 最后一个和弦所在小节的小节线
    last_on = float(ot[-1])
    d = detail("全曲用完（自然结尾）", last_line,
               f"  最后一个和弦所在的小节从 {final_bar_line:.2f} 秒开始；最后一个起音在 {last_on:.2f} 秒；"
               f"收尾的小节线（文件里最后一条）在 {last_line:.2f} 秒；文件到 {dur:.2f} 秒为止。")
    i_on = int(round(last_on / 0.01))
    pk = float(rms[i_on:i_on + 8].max())
    print(f"  最后一个音：起音 {last_on:.2f} 秒，最响的 10 毫秒格 {pk:.1f} dBFS。之后每 0.25 秒的音量：")
    q = []
    a = np.floor(last_on * 4) / 4
    while a < dur - 1e-9:
        q.append((float(a), C.rms_db(x, a, min(a + 0.25, dur))))
        a += 0.25
    print("    " + "  ".join(f"{a:.2f}:{v:.1f}" for a, v in q))
    # 第一次掉到 -50 / -60 以下（30 毫秒平滑），以及之后还会不会回来
    after = np.where(t >= last_on)[0]
    below50 = [i for i in after if sm[i] < -50.0]
    below60 = [i for i in after if sm[i] < -60.0]
    stay50 = bool(len(below50)) and bool((sm[below50[0]:] < -50.0).all())
    print(f"  第一次低于 -50 dBFS：{'%.2f 秒' % t[below50[0]] if below50 else '到文件结尾都没有'}"
          f"{'（之后一直低于 -50）' if stay50 else '（之后又回到 -50 以上）' if below50 else ''}；"
          f"低于 -60 dBFS：{'%.2f 秒' % t[below60[0]] if below60 else '到文件结尾都没有'}")
    i_rise = int(round(120.9 / 0.01))
    print(f"  文件最后 0.2 秒（每 10 毫秒）：" + " ".join(f"{v:5.1f}" for v in rms[-20:]))
    hi = C.band_env(F["mono"], 2500.0, 16000.0, 10.0)
    md = C.band_env(F["mono"], 200.0, 2500.0, 10.0)
    print("  最后 0.2 秒里 >2.5 kHz 的音量（每 20 毫秒）：" + " ".join(f"{C.db_pow(hi[i:i + 20].mean()):5.1f}" for i in range(len(hi) - 200, len(hi) - 19, 20)))
    print("  最后 0.2 秒里 200–2500 Hz 的音量（每 20 毫秒）：" + " ".join(f"{C.db_pow(md[i:i + 20].mean()):5.1f}" for i in range(len(md) - 200, len(md) - 19, 20)))
    d.update({"final_bar_line": round(final_bar_line, 3), "last_onset": round(last_on, 3), "last_note_peak_db": round(pk, 1),
              "decay_quarter_sec": q, "first_below_m50": float(t[below50[0]]) if below50 else None, "stays_below_m50": stay50,
              "first_below_m60": float(t[below60[0]]) if below60 else None})
    out["candidates"].append(d)

    # ---- 中间的候选：80～115 秒之间，乐句的边 + 前一小节落在主音上 ----
    picks = [r for r in out["lines"] if 80.0 <= r["t"] <= 115.0 and r["phrase4"] and r["prev_bass3"] == TONIC and r["prev_chord2"] == TONIC]
    others = [r for r in out["lines"] if 80.0 <= r["t"] <= 115.0 and r["phrase4"] and r not in picks]
    print("\n80～115 秒之间、在乐句的边上（4 小节一句）而且前一小节落在主音 G 上的小节线：" + "、".join(f"{r['t']:.2f}（线 {r['line']}）" for r in picks))
    print("在乐句的边上、但前一小节没落在主音上的（收不住，不列为候选）：" + "、".join(f"{r['t']:.2f}（线 {r['line']}，{r['prev_chord2']}）" for r in others))
    for r in picks:
        line = r["t"]
        i_min = int(round((r["t_min"] - 0.005) / 0.01))
        t_att = attack_start(t, rms, i_min, r["level_min"])
        lo = float(ot[ot < r["t_min"]][-1])
        # 起音轻的音（笛子一类）频谱通量抓不到，所以再按音量找一次：最安静处之前最后一个「音量的小山峰」
        # （这一格是前后 40 毫秒里最高的，而且比最安静处高 10 dB 以上）
        i_pk = next((i for i in range(i_min, i_min - 100, -1)
                     if rms[i] >= rms[i - 4:i + 5].max() - 1e-9 and rms[i] > r["level_min"] + 10.0), None)
        t_pk, l_pk = (float(t[i_pk]), float(rms[i_pk])) if i_pk is not None else (float("nan"), float("nan"))
        d = detail(f"第 {r['line']} 条小节线", line,
                   f"  前一小节（第 {r['line'] - 1} 小节）RMS {r['prev_rms']} dBFS，后半落在 {r['prev_chord2']}；最安静的地方 {r['t_min']:.2f} 秒，{r['level_min']} dBFS（落差 {r['drop']} dB）；\n"
                   f"  之前最后一个起音（频谱通量）{lo:.2f} 秒；最后一个音量的山峰 {t_pk:.2f} 秒（{l_pk:.1f} dBFS）；下一个音的起音从 {t_att:.2f} 秒开始"
                   f"（最后一个音的山峰到下一个起音之间有 {t_att - t_pk:.2f} 秒）。")
        d.update({"prev_rms": r["prev_rms"], "t_min": r["t_min"], "level_min": r["level_min"], "drop": r["drop"],
                  "last_onset": round(lo, 3), "last_level_peak": round(t_pk, 3), "last_level_peak_db": round(l_pk, 1),
                  "next_attack_start": round(t_att, 3)})
        out["candidates"].append(d)

    C.write_json("f2_endings.json", out)
    return 0


if __name__ == "__main__":
    sys.exit(main())
