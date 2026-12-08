"""第 3 步：开头和结尾，用 10 毫秒一格的音量曲线仔细量。

开头：第一个听得见的声音在哪；它之前有没有咔哒声、直流偏移、底噪。
结尾：最后一个音从哪里开始、怎么衰减（每 0.25 秒列一次）、什么时候低于 -50 / -60 dBFS；文件末尾有没有被截断。

「听得见」的门限：10 毫秒 RMS 第一次高于 -60 dBFS，而且之后 50 毫秒都不掉回去（-50 dBFS 的时间也一起列出）。

用法：python music_src/suno/song_c/f2/s03_head_tail.py [biz_c]   → f2_head_tail_<key>.json
"""
import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
import common as C  # noqa: E402


def first_above(rms: np.ndarray, thr: float, hold: int = 5, start: int = 0) -> int:
    """第一个「高于 thr 并且连着 hold 格都高于 thr」的格子。找不到返回 -1。"""
    ok = rms > thr
    for i in range(start, len(rms) - hold + 1):
        if ok[i:i + hold].all():
            return i
    return -1


def last_above(rms: np.ndarray, thr: float) -> int:
    """最后一个高于 thr 的格子。找不到返回 -1。"""
    idx = np.where(rms > thr)[0]
    return int(idx[-1]) if len(idx) else -1


def fmt_row(vals) -> str:
    return " ".join(f"{v:6.1f}" for v in vals)


def main() -> int:
    key = sys.argv[1] if len(sys.argv) > 1 else "biz_c"
    x = C.load(key)
    raw = C.load_int16(key)
    dur = len(x) / C.SR
    t, rms, peak = C.level_curve(x, 0.01)
    out = {"key": key, "dur": dur, "n_samples": int(len(x))}
    print(f"{key}: {len(x)} 个采样 = {dur:.4f} 秒；全曲峰值 {C.db_amp(np.max(np.abs(x))):.2f} dBFS，全曲 RMS {C.rms_db(x, 0, dur):.2f} dBFS")
    out["peak_dbfs"] = float(C.db_amp(np.max(np.abs(x))))

    # ---------- 开头 ----------
    print("\n== 开头 ==")
    i60, i50, i40 = first_above(rms, -60.0), first_above(rms, -50.0), first_above(rms, -40.0)
    print(f"10 毫秒 RMS 第一次站上 -60 dBFS：{t[i60]:.2f} 秒；-50：{t[i50]:.2f} 秒；-40：{t[i40]:.2f} 秒")
    out["first_above_m60"], out["first_above_m50"], out["first_above_m40"] = float(t[i60]), float(t[i50]), float(t[i40])
    # 更细：1 毫秒一格
    t1, r1, p1 = C.level_curve(x, 0.001)
    j60 = first_above(r1, -60.0, hold=20)
    j50 = first_above(r1, -50.0, hold=20)
    print(f"1 毫秒一格再量：站上 -60 的地方 {t1[j60]:.3f} 秒，站上 -50 的地方 {t1[j50]:.3f} 秒")
    out["first_above_m60_1ms"], out["first_above_m50_1ms"] = float(t1[j60]), float(t1[j50])

    # 分频段再量（1 毫秒一个点，时域滤波）：乐音在 200–2500 Hz，低音在 200 Hz 以下，沙沙声在 2500 Hz 以上
    mono = x.mean(axis=1)
    e_mid = C.db_pow(C.band_env(mono, 200.0, 2500.0, 3.0))
    e_low = C.db_pow(C.band_env(mono, 0.0, 200.0, 10.0))
    e_high = C.db_pow(C.band_env(mono, 2500.0, 16000.0, 3.0))
    j_note40, j_note30 = first_above(e_mid, -40.0, hold=20), first_above(e_mid, -30.0, hold=20)
    j_low = first_above(e_low, -35.0, hold=20)
    print(f"分频段：200–2500 Hz（乐音）第一次站上 -40 dBFS 在 {j_note40 / 1000:.3f} 秒、-30 dBFS 在 {j_note30 / 1000:.3f} 秒；"
          f"低频 <200 Hz 第一次站上 -35 dBFS 在 {j_low / 1000:.3f} 秒")
    t_note = j_note40 / 1000.0
    out["first_note_mid_m40"], out["first_note_mid_m30"], out["first_low_m35"] = t_note, j_note30 / 1000.0, j_low / 1000.0

    # 第一个乐音之前的那一段：有没有声音、是什么声音
    n_pre = int(round(t_note * C.SR))
    lead = raw[:n_pre].astype(np.float64)
    m0, m1 = 50, int(t_note * 1000)                      # 跳过文件最开头的 50 毫秒（单独看）
    print(f"第一个乐音之前（0～{t_note:.3f} 秒，{n_pre} 个采样）：")
    print(f"  全频 RMS {C.db_pow(np.mean((lead / 32768) ** 2)):.1f} dBFS，峰值 {C.db_amp(np.max(np.abs(lead)) / 32768):.1f} dBFS"
          f"（峰值比 RMS 高 {C.db_amp(np.max(np.abs(lead)) / 32768) - C.db_pow(np.mean((lead / 32768) ** 2)):.1f} dB；平稳的噪声一般高 10～13 dB，有咔哒声会高得多）")
    print(f"  分频段（50 毫秒以后）：<200 Hz {e_low[m0:m1].mean():.1f}，200–2500 Hz {e_mid[m0:m1].mean():.1f}，>2500 Hz {e_high[m0:m1].mean():.1f} dBFS"
          f" → 只有高频，是一段沙沙声（噪声），不是乐音")
    print("  >2500 Hz 每 50 毫秒的音量：" + " ".join(f"{C.db_pow(np.mean(10 ** (e_high[i:i + 50] / 10))):.1f}" for i in range(0, m1 - 49, 50)))
    print(f"  直流：L {lead[:, 0].mean():+.2f}，R {lead[:, 1].mean():+.2f} 个最小刻度（满刻度 32768）")
    d = np.abs(np.diff(lead, axis=0)).max(axis=1)
    i_pk = int(np.argmax(np.abs(lead).max(axis=1)))
    print(f"  最大的一个采样在 {i_pk / C.SR * 1000:.1f} 毫秒处（{lead[i_pk].astype(int).tolist()}）；5 毫秒以后的峰值 {C.db_amp(np.max(np.abs(lead[240:])) / 32768):.1f} dBFS")
    print(f"  相邻采样的跳变：最大 {d.max():.0f} 个刻度（在 {np.argmax(d) / C.SR * 1000:.1f} 毫秒处），中位数 {np.median(d):.0f}，99.9% 分位 {np.percentile(d, 99.9):.0f}；"
          f"5 毫秒以后最大 {d[240:].max():.0f}")
    out_click = {"peak_at_ms": i_pk / C.SR * 1000, "peak_after_5ms_db": float(C.db_amp(np.max(np.abs(lead[240:])) / 32768)),
                 "max_jump_at_ms": float(np.argmax(d) / C.SR * 1000), "max_jump_after_5ms": float(d[240:].max())}
    print(f"  文件最开头：第 0 个采样 = {raw[0].tolist()}（不是 0，等于一上来就有 {C.db_amp(np.abs(raw[0]).max() / 32768):.1f} dBFS 的台阶）；前 12 个采样的左声道 {raw[:12, 0].tolist()}")
    print("  最开头 20 毫秒，每 1 毫秒的 RMS：" + " ".join(f"{v:.0f}" for v in r1[:20]))
    print(f"  最开头 10 毫秒 {C.rms_db(x, 0, 0.01):.1f} dBFS，其中 <200 Hz {e_low[:10].mean():.1f}、200–2500 Hz {e_mid[:10].mean():.1f}；"
          f"对比 50～{m1} 毫秒：全频 {C.rms_db(x, 0.05, t_note):.1f}，<200 Hz {e_low[m0:m1].mean():.1f}，200–2500 Hz {e_mid[m0:m1].mean():.1f}")
    out["head"] = {"before_first_note_s": t_note, "rms_dbfs": float(C.db_pow(np.mean((lead / 32768) ** 2))),
                   "peak_dbfs": float(C.db_amp(np.max(np.abs(lead)) / 32768)),
                   "low_db": float(e_low[m0:m1].mean()), "mid_db": float(e_mid[m0:m1].mean()), "high_db": float(e_high[m0:m1].mean()),
                   "dc_L": float(lead[:, 0].mean()), "dc_R": float(lead[:, 1].mean()),
                   "max_jump": float(d.max()), "jump_median": float(np.median(d)), "jump_p999": float(np.percentile(d, 99.9)),
                   "first_sample": [int(v) for v in raw[0]], "first_10ms_db": C.rms_db(x, 0, 0.01),
                   "first_10ms_low_db": float(e_low[:10].mean()), "first_10ms_mid_db": float(e_mid[:10].mean()), **out_click}
    # 这种沙沙声在曲子别的地方有没有：全曲 >2500 Hz 的 50 毫秒音量分布
    h50 = np.array([C.db_pow(np.mean(10 ** (e_high[i:i + 50] / 10))) for i in range(0, len(e_high) - 49, 50)])
    m50 = np.array([C.db_pow(np.mean(10 ** (e_mid[i:i + 50] / 10))) for i in range(0, len(e_mid) - 49, 50)])
    noise_like = (h50 > -45.0) & (m50 < -50.0)           # 高频响、中频几乎没有 = 只有沙沙声
    idx = np.where(noise_like)[0]
    print(f"  全曲里「高频 > -45 dBFS 而 200–2500 Hz < -50 dBFS」（只有沙沙声）的 50 毫秒格：{len(idx)} 个，"
          f"在 {', '.join(f'{i * 0.05:.2f}' for i in idx[:12])}{' …' if len(idx) > 12 else ''} 秒；全曲 >2500 Hz 音量的中位数 {np.median(h50):.1f} dBFS，10% 分位 {np.percentile(h50, 10):.1f}")
    out["head"]["noise_only_cells"] = [round(float(i * 0.05), 2) for i in idx]
    print("前 3 秒，每 10 毫秒的 RMS（dBFS），一行 0.25 秒：")
    for a in np.arange(0.0, 3.0, 0.25):
        i = int(round(a / 0.01))
        print(f"  {a:5.2f}: " + fmt_row(rms[i:i + 25]))
    print("前 1.2 秒里 1 毫秒 RMS 最先超过各门限的时间：" + "  ".join(
        f"{thr}dB→{t1[first_above(r1, thr, hold=5)]:.3f}s" for thr in (-70, -60, -50, -40, -30, -20)))
    # 全曲直流
    dc_all = raw.astype(np.float64).mean(axis=0)
    print(f"全曲的直流偏移：L {dc_all[0]:+.2f}，R {dc_all[1]:+.2f} 个最小刻度（{C.db_amp(abs(dc_all).max() / 32768):.1f} dBFS）")
    out["dc_all"] = [float(v) for v in dc_all]

    # ---------- 结尾 ----------
    print("\n== 结尾 ==")
    out["stays_below"] = {}
    for thr in (-40.0, -50.0, -60.0):
        la = last_above(rms, thr)
        end_t = float(t[la] + 0.01)
        if end_t >= dur - 0.021:
            print(f"到文件最后一格（{t[la]:.2f}–{t[la] + 0.01:.2f} 秒）都还高于 {thr:.0f} dBFS：没有「从此一直低于 {thr:.0f}」的时刻")
            out["stays_below"][str(int(thr))] = None
        else:
            print(f"{end_t:.2f} 秒以后一直低于 {thr:.0f} dBFS")
            out["stays_below"][str(int(thr))] = end_t
    # 最后 3 秒里第一次碰到 -50 / -60 的 10 毫秒格
    i3 = int(round((dur - 3.0) / 0.01))
    for thr in (-50.0, -60.0):
        hit = np.where(rms[i3:] < thr)[0]
        print(f"最后 3 秒里 10 毫秒 RMS 第一次低于 {thr:.0f} dBFS：" + (f"{t[i3 + hit[0]]:.2f} 秒（低于这个数的一共 {len(hit)} 格）" if len(hit) else "没有"))
        out[f"first_touch_{int(thr)}"] = float(t[i3 + hit[0]]) if len(hit) else None
    print(f"最后 16 秒，每 0.25 秒的 RMS（dBFS），一行 2 秒：")
    a0 = np.floor((dur - 16.0) * 4) / 4
    rows = []
    for a in np.arange(a0, dur, 0.25):
        rows.append((float(a), C.rms_db(x, a, min(a + 0.25, dur))))
    for i in range(0, len(rows), 8):
        print(f"  {rows[i][0]:6.2f}: " + fmt_row([v for _, v in rows[i:i + 8]]))
    out["tail_quarter_sec"] = rows
    print("最后 1 秒，每 10 毫秒的 RMS：")
    for a in np.arange(np.floor((dur - 1.0) * 4) / 4, dur, 0.25):
        i = int(round(a / 0.01))
        print(f"  {a:6.2f}: " + fmt_row(rms[i:i + 25]))
    last = raw[-10:]
    print(f"最后 10 个采样（L, R）：{last.tolist()}")
    tail_ms = raw[-480:].astype(np.float64)
    print(f"最后 10 毫秒：RMS {C.db_pow(np.mean((tail_ms / 32768) ** 2)):.1f} dBFS，峰值 {C.db_amp(np.abs(tail_ms).max() / 32768):.1f} dBFS；"
          f"最后 100 毫秒 RMS {C.rms_db(x, dur - 0.1, dur):.1f} dBFS；最后 1 秒 RMS {C.rms_db(x, dur - 1.0, dur):.1f} dBFS")
    out["tail"] = {"last_samples": last.tolist(), "last_10ms_rms": float(C.db_pow(np.mean((tail_ms / 32768) ** 2))),
                   "last_10ms_peak": float(C.db_amp(np.abs(tail_ms).max() / 32768)),
                   "last_100ms_rms": C.rms_db(x, dur - 0.1, dur), "last_1s_rms": C.rms_db(x, dur - 1.0, dur)}
    # 末尾是不是全 0（数字静音）
    nzr = np.where(np.any(raw != 0, axis=1))[0]
    print(f"最后一个不是 0 的采样在 {nzr[-1] / C.SR:.4f} 秒（离文件结尾 {(len(raw) - 1 - nzr[-1]) / C.SR * 1000:.1f} 毫秒）")
    out["tail"]["last_nonzero_s"] = float(nzr[-1] / C.SR)
    d = np.abs(np.diff(raw[-4800:].astype(np.float64), axis=0)).max(axis=1)
    print(f"最后 100 毫秒里相邻采样最大的跳变：{d.max():.0f} 个刻度")
    out["tail"]["max_jump_last_100ms"] = float(d.max())

    C.write_json(f"f2_head_tail_{key}.json", out)
    return 0


if __name__ == "__main__":
    sys.exit(main())
