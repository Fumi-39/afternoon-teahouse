"""量开头和结尾：第一个声音在哪、之前有没有咔哒声 / 直流偏移 / 底噪；最后一个音从哪开始、怎么衰减、
什么时候低于 -50 / -60 dBFS、文件末尾有没有被截断。

用法：python music_src/suno/song_c/f1/edges.py [biz_c]
先跑 grid.py。结果写到 music_src/out/suno/song_c/f1_edges_<key>.json
"""
import sys

import numpy as np

from common import FPS, SR, cached_flux, db_amp, db_pow, level_curve, load_json, load_src, rms_db, save_json
from grid import band_peaks


def run_rms(x: np.ndarray, win: float) -> np.ndarray:
    """滑动 RMS（dBFS，两个声道一起算），每个采样点一个值；第 i 个值是 [i, i+win) 这一段"""
    p = (x * x).mean(axis=1)
    c = np.concatenate([[0.0], np.cumsum(p)])
    w = int(round(win * SR))
    return db_pow((c[w:] - c[:-w]) / w)


def first_above(r: np.ndarray, thr: float, hold: float = 0.05) -> float:
    """滑动 RMS 第一次超过 thr、而且之后 hold 秒都不掉回去的时间"""
    above = r > thr
    h = int(hold * SR)
    idx = np.nonzero(above)[0]
    for i in idx:
        if above[i:i + h].all():
            return i / SR
    return float("nan")


def last_above(r: np.ndarray, thr: float, win: float) -> float:
    """滑动 RMS 最后一次高于 thr 的那一段的结束时间（之后一直低于 thr）"""
    idx = np.nonzero(r > thr)[0]
    return (idx[-1] / SR + win) if len(idx) else float("nan")


def main() -> int:
    key = sys.argv[1] if len(sys.argv) > 1 else "biz_c"
    g = load_json(f"f1_grid_{key}.json")
    T, bar0 = g["bar_seconds"], g["bar0"]
    x = load_src(key)
    mono = x.mean(axis=1)
    dur = len(x) / SR
    out = {"key": key, "duration_s": round(dur, 4), "samples": int(len(x))}

    # ───── 开头 ─────
    print(f"== {key} 开头 ==")
    dc_all = x.mean(axis=0)
    dc_head = x[:int(0.2 * SR)].mean(axis=0)
    print(f"直流偏移：全曲 左 {dc_all[0]:+.6f}（{db_amp(dc_all[0]):.1f} dBFS）右 {dc_all[1]:+.6f}（{db_amp(dc_all[1]):.1f} dBFS）；"
          f"开头 0.2 秒 左 {dc_head[0]:+.6f} 右 {dc_head[1]:+.6f}")
    out["dc"] = {"all": [float(dc_all[0]), float(dc_all[1])], "head_0.2s": [float(dc_head[0]), float(dc_head[1])]}
    print("前 20 个采样（左声道，按 16 位整数）：", np.round(x[:20, 0] * 32768).astype(int).tolist())
    r5 = run_rms(x, 0.005)
    r20 = run_rms(x, 0.02)
    firsts = {}
    for thr in (-70, -60, -50, -40, -30):
        firsts[str(thr)] = round(first_above(r5, thr), 4)
    print("5 ms 滑动 RMS 第一次超过（并保持 50 ms）：" + "  ".join(f"{k} dBFS → {v:.3f} s" for k, v in firsts.items()))
    out["first_above"] = firsts
    # 第一个声音之前：底噪和咔哒
    t_first = firsts["-60"]
    head = x[:max(1, int((t_first - 0.002) * SR))]
    if len(head) > 10:
        jump = np.abs(np.diff(head, axis=0)).max()
        print(f"第一个声音之前（0～{t_first - 0.002:.3f} s）：RMS {rms_db(x, 0, t_first - 0.002):.1f} dBFS，"
              f"峰值 {db_amp(np.abs(head).max()):.1f} dBFS，相邻采样最大跳变 {db_amp(jump):.1f} dBFS")
        out["before_first"] = {"until": round(t_first - 0.002, 4), "rms_db": round(rms_db(x, 0, t_first - 0.002), 1),
                               "peak_db": round(float(db_amp(np.abs(head).max())), 1), "max_jump_db": round(float(db_amp(jump)), 1)}
    # 文件一开头有没有咔哒声：前 30 ms 每毫秒的峰值
    pk_ms = [float(db_amp(np.abs(x[i * 48:(i + 1) * 48]).max())) for i in range(30)]
    i_max = int(np.argmax(np.abs(x[:int(0.03 * SR)]).max(axis=1)))
    print("前 30 ms 每毫秒的峰值（dBFS）：" + " ".join(f"{v:.0f}" for v in pk_ms))
    print(f"前 30 ms 里最大的一个采样在第 {i_max} 个采样（{i_max / SR * 1000:.2f} ms），{db_amp(np.abs(x[i_max]).max()):.1f} dBFS；"
          f"0.03～0.40 秒的峰值 {db_amp(np.abs(x[int(0.03 * SR):int(0.40 * SR)]).max()):.1f} dBFS")
    out["head_click"] = {"peak_db_per_ms_first_30ms": [round(v, 1) for v in pk_ms], "max_sample_index": i_max,
                         "max_sample_db": round(float(db_amp(np.abs(x[i_max]).max())), 1),
                         "peak_db_0.03_0.40": round(float(db_amp(np.abs(x[int(0.03 * SR):int(0.40 * SR)]).max())), 1)}
    # 开头那层底噪是什么：分三个频段量 0.03～0.40 秒的音量；再和第一个音之后比
    from scipy import signal as _sg

    def band_db(a: float, b: float, lo: float, hi: float) -> float:
        seg = mono[int(a * SR):int(b * SR)]
        if lo <= 0:
            sos = _sg.butter(6, hi, btype="lowpass", fs=SR, output="sos")
        elif hi >= SR / 2:
            sos = _sg.butter(6, lo, btype="highpass", fs=SR, output="sos")
        else:
            sos = _sg.butter(6, [lo, hi], btype="bandpass", fs=SR, output="sos")
        y = _sg.sosfiltfilt(sos, seg)
        return float(db_pow(np.mean(y * y)))

    noise = {}
    for name, (a, b) in (("0.03-0.40", (0.03, 0.40)), ("0.42-0.55", (0.42, 0.55)), ("0.57-0.80", (0.57, 0.80))):
        noise[name] = {"below_1k": round(band_db(a, b, 0, 1000), 1), "1k_8k": round(band_db(a, b, 1000, 8000), 1),
                       "above_8k": round(band_db(a, b, 8000, SR), 1)}
        print(f"  {name} 秒：1 kHz 以下 {noise[name]['below_1k']} dBFS，1～8 kHz {noise[name]['1k_8k']}，8 kHz 以上 {noise[name]['above_8k']}")
    out["head_bands"] = noise
    print("开头每 10 ms 的音量（dBFS），0～0.80 秒：")
    lv = level_curve(x, 0.0, 0.80, 0.01)
    for i in range(0, len(lv), 10):
        print(f"  {lv[i][0]:5.2f}  " + " ".join(f"{v:6.1f}" for _, v in lv[i:i + 10]))
    out["head_levels_10ms"] = [[t, round(v, 1)] for t, v in lv]
    # 第 0 条小节线之前有没有起音
    fl = cached_flux(key)
    pk, st = band_peaks(fl["all"])
    early = [(round(float(t), 3), round(float(s), 2)) for t, s in zip(pk, st) if t < bar0 - 0.03]
    near = [(round(float(t), 3), round(float(s), 2)) for t, s in zip(pk, st) if abs(t - bar0) <= 0.03]
    print(f"第 0 条小节线（{bar0:.3f} s）之前的起音：{early if early else '没有'}；线上的起音：{near}")
    out["onsets_before_bar0"] = early
    out["onset_at_bar0"] = near
    print(f"第 0 条小节线之前 0.1 秒的音量 {rms_db(x, bar0 - 0.1, bar0 - 0.01):.1f} dBFS；之后 0.1 秒 {rms_db(x, bar0, bar0 + 0.1):.1f} dBFS")

    # ───── 结尾 ─────
    print(f"\n== {key} 结尾（文件长 {dur:.4f} s）==")
    n_last = g["n_barlines"] - 1
    last_line = bar0 + n_last * T
    print(f"最后一条小节线：第 {n_last} 条，{last_line:.3f} s（它后面只剩 {dur - last_line:.3f} s，是尾音）；"
          f"倒数第二条：第 {n_last - 1} 条，{last_line - T:.3f} s")
    out["last_barline"] = round(last_line, 3)
    out["second_last_barline"] = round(last_line - T, 3)
    tail_on = [(round(float(t), 3), round(float(s), 2)) for t, s in zip(pk, st) if t > last_line - T - 0.05]
    print(f"最后一小节里的起音（时间, 强度）：{tail_on}")
    out["onsets_last_bar"] = tail_on
    last_onset = tail_on[-1][0] if tail_on else float("nan")
    out["last_onset"] = last_onset
    print(f"最后一个起音：{last_onset:.3f} s = 最后一条小节线之前 {(last_line - last_onset) / (T / 4):.2f} 拍")
    t_start = np.floor((last_onset - 1.0) * 4) / 4
    lv = level_curve(x, t_start, dur, 0.25)
    print("每 0.25 秒的音量（dBFS）：")
    for t, v in lv:
        print(f"  {t:7.2f}～{min(t + 0.25, dur):7.2f}  {v:6.1f}")
    out["tail_levels_250ms"] = [[t, round(v, 1)] for t, v in lv]
    r50 = run_rms(x, 0.05)
    below = {}
    for thr in (-40, -50, -60):
        t = last_above(r50, thr, 0.05)
        below[str(thr)] = None if (np.isnan(t) or t >= dur - 1e-6) else round(t, 3)
    print("50 ms 滑动 RMS 最后一次高于门限的时间（之后一直低于）：" +
          "  ".join(f"{k} dBFS → {('到文件结束都没低于' if v is None else f'{v:.3f} s')}" for k, v in below.items()))
    out["below_for_good"] = below
    print(f"文件最后 50 ms 的音量 {rms_db(x, dur - 0.05, dur):.1f} dBFS；最后 10 ms {rms_db(x, dur - 0.01, dur):.1f} dBFS；"
          f"最后 1 ms {rms_db(x, dur - 0.001, dur):.1f} dBFS")
    out["final_50ms_db"] = round(rms_db(x, dur - 0.05, dur), 1)
    out["final_10ms_db"] = round(rms_db(x, dur - 0.01, dur), 1)
    last_s = np.round(x[-12:] * 32768).astype(int)
    print("最后 12 个采样（左/右，16 位整数）：", [f"{a}/{b}" for a, b in last_s.tolist()])
    out["last_samples_int16"] = last_s.tolist()
    out["last_sample_db"] = round(float(db_amp(np.abs(x[-1]).max())), 1)
    print(f"最后一个采样 {db_amp(np.abs(x[-1]).max()):.1f} dBFS；最后 5 ms 的峰值 {db_amp(np.abs(x[-240:]).max()):.1f} dBFS")
    # 衰减速度：最后一个起音之后 0.3 秒到文件结束，对 50 ms 音量做直线拟合
    a, b = last_onset + 0.3, dur - 0.05
    ts = np.arange(a, b, 0.05)
    ys = np.array([rms_db(x, t, t + 0.05) for t in ts])
    slope, icpt = np.polyfit(ts, ys, 1)
    print(f"尾音衰减：{a:.2f}～{b:.2f} s 平均每秒掉 {-slope:.1f} dB（直线拟合）；按这个速度，"
          f"到 -60 dBFS 要到 {(-60 - icpt) / slope:.2f} s（文件只到 {dur:.2f} s）")
    out["decay_db_per_s"] = round(float(-slope), 1)
    out["extrapolated_minus60_at"] = round(float((-60 - icpt) / slope), 2)
    # 后半段衰减（更接近混响尾巴的速度）
    a2 = max(a, dur - 0.8)
    ts2 = np.arange(a2, b, 0.05)
    ys2 = np.array([rms_db(x, t, t + 0.05) for t in ts2])
    s2, i2 = np.polyfit(ts2, ys2, 1)
    print(f"最后 0.8 秒的衰减：每秒掉 {-s2:.1f} dB；按这个速度到 -60 dBFS 要到 {(-60 - i2) / s2:.2f} s")
    out["decay_last_0.8s_db_per_s"] = round(float(-s2), 1)
    out["extrapolated_minus60_at_late"] = round(float((-60 - i2) / s2), 2)
    print("最后 0.6 秒每 50 ms 的音量：" + " ".join(f"{rms_db(x, t, t + 0.05):.1f}" for t in np.arange(dur - 0.6, dur - 0.01, 0.05)))
    last10 = [round(rms_db(x, dur - (i + 1) * 0.01, dur - i * 0.01), 1) for i in range(19, -1, -1)]
    print("最后 200 ms 每 10 ms 的音量：" + " ".join(f"{v:.1f}" for v in last10))
    out["final_200ms_levels_10ms"] = last10
    # 最后 50 ms 回升的那一下是哪个频段：和它之前的 150 ms 比
    rise = {}
    for name, (lo, hi) in (("below_1k", (0, 1000)), ("1k_8k", (1000, 8000)), ("above_8k", (8000, SR))):
        rise[name] = [round(band_db(dur - 0.20, dur - 0.05, lo, hi), 1), round(band_db(dur - 0.05, dur, lo, hi), 1)]
    out["final_rise_bands"] = rise
    print("最后 50 ms 和它之前 150 ms 的分频段音量（之前 → 最后）：" +
          "；".join(f"{k} {a} → {b}" for k, (a, b) in rise.items()))
    save_json(f"f1_edges_{key}.json", out)
    return 0


if __name__ == "__main__":
    sys.exit(main())
