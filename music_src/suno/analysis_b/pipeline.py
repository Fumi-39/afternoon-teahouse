# -*- coding: utf-8 -*-
"""单曲分析的主干：特征 -> 速度 -> 网格 -> 拍/小节。

analyze_base(key) 返回一个大字典，后面的段落、结尾点、循环点、自检都用它。
"""
from __future__ import annotations

import os

import numpy as np

import feat
import grid
import meter
import tempo

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", ".."))
SRC_DIR = os.path.join(ROOT, "music_src", "out", "suno")
TRACKS = ["biz_a", "biz_b", "title", "rest"]
SILENCE_DB = -55.0        # 低于这个电平算静音（50 ms 分块 RMS）


def src_path(key: str) -> str:
    return os.path.join(SRC_DIR, key + "_src.wav")


def audio_bounds(st: np.ndarray, sr: int) -> tuple[float, float]:
    """第一个和最后一个“不静音”的时刻（10 ms 分块，阈值 -55 dBFS）。"""
    db, tt = feat.frame_rms_db(st, sr, 0.01)
    idx = np.where(db > SILENCE_DB)[0]
    if len(idx) == 0:
        return 0.0, len(st) / sr
    return float(tt[idx[0]]), float(tt[idx[-1]] + 0.01)


def edge_levels(st: np.ndarray, sr: int, loud_db: float = -30.0) -> dict:
    """开头和结尾的电平细节：-55 dBFS 的“不静音”边界容易被很轻的杂音骗到，
    这里另外给出“真正听得见的音乐”从哪里开始、到哪里结束（10 ms 一帧超过 -30 dBFS，
    并且之后 200 ms 的平均电平超过 -35 dBFS，孤立的小杂音不算）。"""
    db, tt = feat.frame_rms_db(st, sr, 0.01)
    pw = 10.0 ** (db / 10.0)
    n = len(db)
    music_start = None
    for i in np.where(db > loud_db)[0]:
        seg = pw[i: min(n, i + 20)]
        if 10.0 * np.log10(seg.mean() + 1e-12) > loud_db - 5.0:
            music_start = float(tt[i])
            break
    idx = np.where(db > loud_db)[0]
    music_end = float(tt[idx[-1]] + 0.01) if len(idx) else float(n * 0.01)
    if music_start is None:
        music_start = 0.0

    def block_db(a: int, b: int) -> float:
        a = max(0, a)
        b = min(n, b)
        return float(10.0 * np.log10(pw[a:b].mean() + 1e-12)) if b > a else -120.0

    head = [round(block_db(k * 10, (k + 1) * 10), 1) for k in range(30)]          # 开头 3 秒，每 0.1 秒
    tail = [round(block_db(n - (20 - k) * 20, n - (19 - k) * 20), 1) for k in range(20)]   # 结尾 4 秒，每 0.2 秒
    return {"music_start_s": music_start, "music_end_s": music_end,
            "head_levels_db_per_100ms": head, "tail_levels_db_per_200ms": tail,
            "level_before_music_start_db": round(block_db(0, int(round(music_start * 100))), 1) if music_start > 0.02 else None,
            "level_last_200ms_db": tail[-1]}


def find_grid_breaks(g: dict, span_s: float = 6.0, jump_s: float = 0.07) -> list[float]:
    """找网格“断开”的地方：6 秒内拍点偏移变化超过 70 ms，说明节奏中断或重新起拍。"""
    t = g["track_t"]
    off = g["track_off"]
    hop = t[1] - t[0]
    k = max(1, int(round(span_s / hop)))
    breaks = []
    for i in range(len(t) - k):
        if abs(off[i + k] - off[i]) > jump_s:
            tc = 0.5 * (t[i] + t[i + k])
            if not breaks or tc - breaks[-1] > span_s:
                breaks.append(float(tc))
    return breaks


def analyze_base(key: str, verbose: bool = True, audio=None) -> dict:
    """audio 不给就读源文件；给 (sr, 立体声, 单声道) 就直接用（合成测试曲用）。"""
    if audio is None:
        sr, st, mono = feat.load_wav(src_path(key))
    else:
        sr, st, mono = audio
    dur = len(mono) / sr
    a_start, a_end = audio_bounds(st, sr)
    envs, band_energy = feat.band_onset_envelopes(mono, sr)
    env = envs.sum(axis=0)
    fs = feat.ENV_FS

    # --- 速度 ---
    tsel = tempo.choose_tempo(envs)
    ref_bpm = tsel["ref_bpm"]                    # 梳状滤波器最强的那一层（细拍）
    P0 = 60.0 / ref_bpm * fs
    acf_ref = tempo.refine_period_acf(env, P0)
    # 前三分之一 × 后三分之一：只在有声的范围里做
    thirds = tempo.refine_period_thirds(env, acf_ref["period_frames"], fs, t_start=a_start, t_end=a_end)
    # 采用哪个周期：互相关够强（>0.15）且最佳峰离整数拍很近，就用它；否则用自相关的结果
    use_thirds = bool(thirds["best"] and thirds["best"]["corr"] > 0.15 and abs(thirds["best"]["frac_beat_err"]) < 0.1)
    P_tat = thirds["best"]["period_frames"] if use_thirds else acf_ref["period_frames"]
    tatum_per_beat = int(round(ref_bpm / tsel["tactus_bpm"]))
    tatum_bpm = 60.0 * fs / P_tat

    # --- 跟踪网格 ---
    g = grid.tracked_grid(env, P_tat)
    fo = grid.fine_offset(env, g["tatum_times"], t_lo=a_start + 2.0, t_hi=a_end - 5.0)
    times = g["tatum_times"] + fo["offset_s"]
    breaks = [b for b in find_grid_breaks(g) if b > a_start + 8.0]
    if verbose:
        print("  [%s] dur %.2f audio %.2f..%.2f  ref pulse %.4f bpm -> tatum %.4f bpm, fine offset %.1f ms, breaks %s" % (
            key, dur, a_start, a_end, ref_bpm, tatum_bpm, fo["offset_s"] * 1000, np.round(breaks, 1)))

    # --- 其他逐帧特征 ---
    tune = feat.estimate_tuning_cents(mono, sr)
    semi, midis = feat.semitone_spectrogram(mono, sr, tune)
    lm, tot_pow, cent = feat.logmel(mono, sr)

    # 细拍网格只保留落在文件范围内的
    times = times[(times >= -1e-6) & (times <= dur)]
    tat = meter.tatum_features(mono, sr, envs, times, semi, midis, lm)

    return {
        "key": key, "sr": sr, "stereo": st, "mono": mono, "dur": dur,
        "audio_start": a_start, "audio_end": a_end,
        "envs": envs, "env": env, "band_energy": band_energy,
        "tempo_sel": tsel, "acf_refine": acf_ref, "thirds": thirds, "use_thirds": use_thirds,
        "P_tat_frames": P_tat, "tatum_bpm": tatum_bpm, "tatum_per_beat": tatum_per_beat,
        "grid": g, "fine_offset_s": fo["offset_s"], "tatum_times": times, "grid_breaks": breaks,
        "tuning_cents": tune, "semi": semi, "midis": midis, "lm": lm, "tot_pow": tot_pow, "cent": cent,
        "tat": tat,
    }
