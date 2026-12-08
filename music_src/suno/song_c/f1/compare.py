"""把 A、B、C 三首原曲用同一套量法量一遍，列成表：速度、每秒起音数、打击声 / 低频的能量占比、
亮度、整体响度和动态范围、估计的调。

量的是「游戏里用到的那一段」（A、B 按 edit_plan.json 的 segments；C 按分析员甲建议的起止），
比起音和频谱之前先把三首都调到同一个响度（-16 LUFS），免得音量大小影响结果。

用法：python music_src/suno/song_c/f1/compare.py
先跑 tempo.py biz_a / biz_b / biz_c 和 grid.py。结果写到 music_src/out/suno/song_c/f1_compare.json
"""
import json
import sys

import numpy as np
from scipy import ndimage, signal

from common import (C_END_FULL, C_START, FPS, NOTE_NAMES, ROOT, SR, chroma, estimate_tuning, integrated_lufs, load_json,
                    load_src, loudness_range, momentary, onset_flux, pick_peaks, save_json, short_term, stft_mag,
                    true_peak_db)

# C 用到的那一段（分析员甲的建议，见报告第 2、4 节）
C_SEG = (C_START, C_END_FULL)
# 克鲁姆汉斯尔的调性轮廓（大调、小调）
KS_MAJ = np.array([6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88])
KS_MIN = np.array([6.33, 2.68, 3.52, 5.38, 2.60, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17])
PENTA = np.array([1, 0, 1, 0, 1, 0, 0, 1, 0, 1, 0, 0], float)      # 宫调式五声音阶（1 2 3 5 6）


def hpss_share(mono: np.ndarray) -> float:
    """打击声的能量占比：把频谱图分成「横着连成线的」（有音高的长音）和「竖着连成线的」（敲击声）两部分
    （中值滤波，Fitzgerald 的做法），算竖着的那部分占总能量的多少。"""
    y = signal.resample_poly(mono, 1, 2)
    S, _, _ = stft_mag(y, 24000, 1024, 240)
    P = S.astype(np.float64) ** 2
    H = ndimage.median_filter(P, size=(17, 1))      # 时间方向 170 ms
    Pc = ndimage.median_filter(P, size=(1, 17))     # 频率方向 400 Hz
    mask = Pc ** 2 / (H ** 2 + Pc ** 2 + 1e-20)
    return float((P * mask).sum() / P.sum())


def spectrum_stats(mono: np.ndarray) -> dict:
    """亮度和低频占比"""
    y = signal.resample_poly(mono, 1, 2)
    S, _, f = stft_mag(y, 24000, 2048, 512)
    P = S.astype(np.float64) ** 2
    avg = P.mean(axis=0)
    tot = avg.sum()
    cen_frames = (P * f).sum(axis=1) / (P.sum(axis=1) + 1e-20)
    loud = P.sum(axis=1) > 0.01 * np.median(P.sum(axis=1))
    cum = np.cumsum(avg) / tot
    return {"centroid_hz": round(float((avg * f).sum() / tot)),
            "centroid_median_hz": round(float(np.median(cen_frames[loud]))),
            "rolloff85_hz": round(float(f[np.searchsorted(cum, 0.85)])),
            "share_below_120": round(float(avg[f < 120].sum() / tot), 4),
            "share_below_200": round(float(avg[f < 200].sum() / tot), 4),
            "share_1k_4k": round(float(avg[(f >= 1000) & (f < 4000)].sum() / tot), 4),
            "share_above_4k": round(float(avg[f >= 4000].sum() / tot), 5)}


def key_estimate(mono: np.ndarray) -> dict:
    """用色度估调：和 24 个大小调轮廓比相关；再和 12 个五声音阶比；再看低音最常停在哪个音"""
    tun = estimate_tuning(mono)
    _, C = chroma(mono, tun, 130, 2000)
    _, B = chroma(mono, tun, 40, 260)
    c = C.sum(axis=0)
    c = c / c.sum()
    rows = []
    for r in range(12):
        rows.append((float(np.corrcoef(c, np.roll(KS_MAJ, r))[0, 1]), NOTE_NAMES[r] + " 大调"))
        rows.append((float(np.corrcoef(c, np.roll(KS_MIN, r))[0, 1]), NOTE_NAMES[r] + " 小调"))
    rows.sort(reverse=True)
    pent = sorted(((float(c @ np.roll(PENTA, r)), NOTE_NAMES[r]) for r in range(12)), reverse=True)
    bass_frames = B.argmax(axis=1)
    bh = np.bincount(bass_frames[B.sum(axis=1) > 0.05 * np.median(B.sum(axis=1))], minlength=12)
    order = np.argsort(c)[::-1]
    return {"tuning_cents": round(tun, 1),
            "chroma": {NOTE_NAMES[i]: round(float(c[i]), 3) for i in range(12)},
            "top_notes": [NOTE_NAMES[i] for i in order[:7]],
            "ks_top3": [[n, round(s, 3)] for s, n in rows[:3]],
            "pentatonic_top3": [[n + " 宫五声", round(s, 3)] for s, n in pent[:3]],
            "bass_top3": [[NOTE_NAMES[i], round(float(bh[i] / bh.sum()), 3)] for i in np.argsort(bh)[::-1][:3]]}


def main() -> int:
    plan = json.loads((ROOT / "music_src" / "suno" / "edit_plan.json").read_text(encoding="utf-8"))
    segs = {"biz_a": tuple(plan["biz_a"]["segments"][0]), "biz_b": tuple(plan["biz_b"]["segments"][0]), "biz_c": C_SEG}
    out = {}
    fluxes = {}
    for key, (a, b) in segs.items():
        x = load_src(key)[int(round(a * SR)):int(round(b * SR))]
        lufs = integrated_lufs(x)
        lra = loudness_range(x)
        tp = true_peak_db(x)
        _, st = short_term(x)
        _, mo = momentary(x)
        xn = x * 10 ** ((-16.0 - lufs) / 20)             # 调到 -16 LUFS 再比
        mono = xn.mean(axis=1)
        fluxes[key] = onset_flux(mono)
        # 手机外放的近似：手机的小喇叭放不出低音，把 300 Hz（或 500 Hz）以下滤掉以后再量响度。
        # 三首都先调到了 -16，所以这个数越高，说明「同样的 LUFS 下，在手机上听起来越响」
        phone = {}
        for fc in (300, 500):
            sos = signal.butter(2, fc, btype="highpass", fs=SR, output="sos")
            phone[fc] = round(integrated_lufs(signal.sosfilt(sos, xn, axis=0)), 2)
        tempo = load_json(f"f1_tempo_{key}.json")
        row = {"segment": [a, b], "seconds": round(b - a, 2),
               "bar_seconds": tempo["bar_seconds"], "bpm": tempo["bpm_if_4_4"],
               "lufs": round(lufs, 2), "true_peak": round(tp, 2), "plr": round(tp - lufs, 2),
               "lra": round(lra["lra"], 2), "st_p10": round(lra["p10"], 2), "st_p95": round(lra["p95"], 2),
               "st_max_minus_integrated": round(float(st.max() - lufs), 2),
               "momentary_max_minus_integrated": round(float(mo.max() - lufs), 2),
               "percussive_share": round(hpss_share(mono), 4),
               "phone_lufs_hp300": phone[300], "phone_lufs_hp500": phone[500]}
        row.update(spectrum_stats(mono))
        row["key"] = key_estimate(mono)
        out[key] = row

    # 起音数：三首用同一个绝对门限（三首合在一起的 99% 分位的 10%），调到同样响度以后的「没归一」的通量
    for band in ("low", "lowmid", "mid", "high"):
        pooled = np.concatenate([fluxes[k]["raw_" + band] for k in segs])
        floor = 0.10 * np.percentile(pooled, 99)
        strong = 0.40 * np.percentile(pooled, 99)
        for key in segs:
            e = fluxes[key]["raw_" + band]
            idx = pick_peaks(e, FPS, min_gap=0.07, k=1.3, floor=floor)
            secs = out[key]["seconds"]
            out[key][f"onsets_per_s_{band}"] = round(len(idx) / secs, 2)
            out[key][f"strong_onsets_per_s_{band}"] = round(int((e[idx] > strong).sum()) / secs, 2)
            out[key][f"flux_mean_{band}"] = round(float(e.mean()), 3)
    # 全频段：四段各自除以「三首合起来」的 95% 分位再相加（三首用同一把尺子）
    scale = {b: np.percentile(np.concatenate([fluxes[k]["raw_" + b] for k in segs]), 95) for b in ("low", "lowmid", "mid", "high")}
    allf = {k: sum(fluxes[k]["raw_" + b] / scale[b] for b in scale) for k in segs}
    pooled = np.concatenate(list(allf.values()))
    floor, strong = 0.10 * np.percentile(pooled, 99), 0.40 * np.percentile(pooled, 99)
    for key in segs:
        idx = pick_peaks(allf[key], FPS, min_gap=0.07, k=1.3, floor=floor)
        secs = out[key]["seconds"]
        out[key]["onsets_per_s_all"] = round(len(idx) / secs, 2)
        out[key]["strong_onsets_per_s_all"] = round(int((allf[key][idx] > strong).sum()) / secs, 2)
        out[key]["flux_mean_all"] = round(float(allf[key].mean()), 3)
        out[key]["onsets_per_bar_all"] = round(len(idx) / secs * out[key]["bar_seconds"], 1)

    names = [("bpm", "速度 BPM"), ("bar_seconds", "一小节（秒）"), ("seconds", "用到的长度（秒）"),
             ("onsets_per_s_all", "每秒起音数（全频）"), ("strong_onsets_per_s_all", "每秒强起音数（全频）"),
             ("onsets_per_bar_all", "每小节起音数（全频）"),
             ("onsets_per_s_low", "每秒起音数（低频 30–200）"), ("onsets_per_s_mid", "每秒起音数（中频 0.8–3k）"),
             ("onsets_per_s_high", "每秒起音数（高频 3–11k）"), ("strong_onsets_per_s_high", "每秒强起音数（高频）"),
             ("flux_mean_all", "平均起音强度（全频）"), ("flux_mean_high", "平均起音强度（高频）"),
             ("percussive_share", "打击声能量占比"), ("share_below_120", "120 Hz 以下能量占比"),
             ("share_below_200", "200 Hz 以下能量占比"), ("share_1k_4k", "1–4 kHz 能量占比"),
             ("share_above_4k", "4 kHz 以上能量占比"),
             ("centroid_hz", "亮度：频谱重心 Hz"), ("centroid_median_hz", "亮度：逐帧重心的中位数 Hz"),
             ("rolloff85_hz", "85% 能量以下的频率 Hz"),
             ("lufs", "整体响度 LUFS（原曲这一段）"), ("true_peak", "真峰值 dBTP"), ("plr", "峰值 − 响度（dB）"),
             ("lra", "动态范围 LRA（10%～95%）"), ("st_p10", "短时响度 10% 分位"), ("st_p95", "短时响度 95% 分位"),
             ("st_max_minus_integrated", "最响的 3 秒比整体高（LU）"),
             ("momentary_max_minus_integrated", "最响的 0.4 秒比整体高（LU）"),
             ("phone_lufs_hp300", "都调到 -16 后滤掉 300 Hz 以下的响度"),
             ("phone_lufs_hp500", "都调到 -16 后滤掉 500 Hz 以下的响度")]
    print(f"{'':30s} {'A':>10s} {'B':>10s} {'C':>10s}")
    for k, label in names:
        print(f"{label:30s} " + " ".join(f"{out[key][k]:>10}" for key in segs))
    for key in segs:
        kk = out[key]["key"]
        print(f"\n{key} 的调：调音 {kk['tuning_cents']:+.1f} 音分；最强的音级 {' '.join(kk['top_notes'])}")
        print("  大小调轮廓：" + "，".join(f"{n} {s:.2f}" for n, s in kk["ks_top3"]))
        print("  五声音阶：" + "，".join(f"{n} {s:.2f}" for n, s in kk["pentatonic_top3"]))
        print("  低音最常在：" + "，".join(f"{n} {s * 100:.0f}%" for n, s in kk["bass_top3"]))
        print("  色度分布：" + " ".join(f"{n}:{v:.2f}" for n, v in kk["chroma"].items()))
    save_json("f1_compare.json", out)
    return 0


if __name__ == "__main__":
    sys.exit(main())
