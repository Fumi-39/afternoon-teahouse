# -*- coding: utf-8 -*-
"""把节奏和小节两步串起来：速度 → 拍点 → 每小节几拍 → 下拍相位。"""
import numpy as np
from scipy.ndimage import gaussian_filter1d

from features import CHROMA_FPS, ONSET_FPS, SR, onset_envelopes
from meter import (beat_sync, boundary_novelty, chroma_norm, lag_similarity,
                   phase_scores, sliding_phase)
from rhythm import (acf_peaks, autocorr, calibrate_onset_bias, dp_beat_track,
                    grid_sample, normalize_envelope, pick_onsets, pulse_salience,
                    refine_grid_comb, stable_run, tempogram_track, track_phase_viterbi)

_BIAS = None


def onset_bias():
    """起音包络峰值相对真实起音的固定偏差（秒，负数 = 包络偏早）。只标定一次。"""
    global _BIAS
    if _BIAS is None:
        _BIAS = calibrate_onset_bias(onset_envelopes, SR, ONSET_FPS)
    return _BIAS


def tempo_prior(bpm, center=100.0, width_oct=0.7):
    """速度先验：以 100 BPM 为中心的对数正态，只用来在倍速/半速之间做初选。"""
    return float(np.exp(-0.5 * (np.log2(bpm / center) / width_oct) ** 2))


def fit_constant_grid(beats, contrast, tol_s=0.020):
    """找一段“用一条恒速直线就能对上”的最长区间，并在上面做最小二乘。

    先用局部拍间隔找稳定区间，再反复：拟合直线 → 取残差都小于 tol_s 的最长连续段 → 重新拟合。
    返回 (周期, 截距, 起始下标, 结束下标(含), 残差标准差, 残差最大值)。
    """
    s, t, _ = stable_run(beats, contrast)
    kk = np.arange(len(beats))
    for _ in range(4):
        slope, icpt = np.polyfit(kk[s:t + 1], beats[s:t + 1], 1)
        res = beats - (slope * kk + icpt)
        ok = (np.abs(res) < tol_s) & (contrast >= 2.0)
        best = (s, s)
        start = None
        for i, v in enumerate(np.concatenate([ok, [False]])):
            if v and start is None:
                start = i
            elif not v and start is not None:
                if i - 1 - start > best[1] - best[0]:
                    best = (start, i - 1)
                start = None
        if best == (s, t):
            break
        s, t = best
    slope, icpt = np.polyfit(kk[s:t + 1], beats[s:t + 1], 1)
    res = beats[s:t + 1] - (slope * kk[s:t + 1] + icpt)
    return float(slope), float(icpt), int(s), int(t), float(res.std()), float(np.abs(res).max())


def local_tempo(beats, contrast, win_s=20.0, hop_s=10.0):
    """每 win_s 秒一个窗，窗内拍点做最小二乘得到局部 BPM。返回 [(窗中心, bpm, 平均清晰度)]。"""
    out = []
    t = beats[0]
    kk = np.arange(len(beats))
    while t + win_s <= beats[-1] + 1e-6:
        sel = (beats >= t) & (beats < t + win_s)
        if sel.sum() >= 8:
            slope = np.polyfit(kk[sel], beats[sel], 1)[0]
            out.append((float(t + win_s / 2), float(60.0 / slope), float(contrast[sel].mean())))
        t += hop_s
    return out


def analyze_rhythm(f, force_period=None):
    """速度和拍点。返回 dict（时间都已扣掉起音偏差，对得上真实起音）。

    force_period 不为空时跳过候选选择，直接用这个周期（做倍速/半速复核时用）。
    """
    fps = ONSET_FPS
    bias, bias_sd = onset_bias()
    e = normalize_envelope(f["onset_full"], fps)
    el = normalize_envelope(f["onset_low"], fps)
    ac = autocorr(e)
    peaks = acf_peaks(ac, fps)
    top = max(p["acf"] for p in peaks)
    cands = []
    for p in peaks:
        if p["acf"] < 0.5 * top:
            continue
        sal, _ = pulse_salience(e, fps, p["lag_s"])
        cands.append({"bpm": round(float(p["bpm"]), 2), "period_s": round(float(p["lag_s"]), 4),
                      "acf": round(float(p["acf"]), 3), "fold_salience": round(float(sal), 2),
                      "prior": round(tempo_prior(p["bpm"]), 3),
                      "score": round(float(p["acf"]) * tempo_prior(p["bpm"]), 3)})
    cands.sort(key=lambda d: -d["score"])
    coarse = force_period if force_period else cands[0]["period_s"]

    # 低频起音包络的自相关：低音多久出现一次（用来确认小节长度，也就确认了拍子是哪一层）
    acl = autocorr(el)
    bass_cycle = {}
    for mult in [1, 2, 4, 8]:
        lag = int(round(mult * coarse * fps))
        bass_cycle["%d_beats" % mult] = round(float(acl[max(lag - 3, 1):lag + 4].max()), 3)

    # 整曲恒速梳状细搜 → 自适应相位跟踪 → 在能用一条直线对上的最长区间里做最小二乘
    p1, ph1, _ = refine_grid_comb(e, fps, coarse, f["audio_start"], f["audio_end"],
                                  span=0.006, steps=601)
    tr = track_phase_viterbi(e, fps, p1, ph1, f["audio_start"], f["audio_end"])
    beats_raw = tr["beats"]
    slope, icpt, s, t, res_sd, res_max = fit_constant_grid(beats_raw, tr["contrast"])
    kk = np.arange(len(beats_raw))
    beats = beats_raw - bias          # 校正到真实起音时间
    const_grid = slope * kk + icpt - bias
    drift = beats - const_grid        # 实际拍点 - 恒速栅格

    # 用另一种方法（动态规划拍点跟踪）交叉核对
    dp = dp_beat_track(e, fps, slope) - bias
    dp_diff = np.array([b - beats[np.argmin(np.abs(beats - b))] for b in dp])

    # 挑出来的起音（时间已校正），后面数“每拍有几个音”和做栅格核对都用它
    on_t, on_s = pick_onsets(e, fps, k=1.5)
    on_t = on_t - bias

    # 速度图：不依赖拍点栅格，每 12 秒一个窗直接从自相关读出局部速度（只在拍周期 ±5% 里找峰）
    centers, rows, lags = tempogram_track(e, fps, win_s=12.0, hop_s=6.0)
    tempogram = []
    near = np.where(np.abs(lags / slope - 1.0) <= 0.05)[0]
    for c, row in zip(centers, rows):
        j = near[int(np.argmax(row[near]))]
        frac = 0.0
        if 0 < j < len(row) - 1:
            y0, y1, y2 = row[j - 1], row[j], row[j + 1]
            den = y0 - 2 * y1 + y2
            if abs(den) > 1e-12:
                frac = float(np.clip(0.5 * (y0 - y2) / den, -1.0, 1.0))
        lag = lags[j] + frac / fps
        tempogram.append((float(c), float(60.0 / lag), float(row[j])))

    return {
        "onset_times": on_t, "onset_strength": on_s,
        "bias_s": bias, "bias_sd_s": bias_sd,
        "env": e, "env_low": el,
        "candidates": cands, "bass_cycle_acf": bass_cycle,
        "period_s": float(slope), "bpm": float(60.0 / slope),
        "beats": beats, "contrast": tr["contrast"],
        "const_grid": const_grid, "drift": drift,
        "stable_from_idx": int(s), "stable_to_idx": int(t),
        "stable_from_s": float(beats[s]), "stable_to_s": float(beats[t]),
        "stable_resid_sd_s": res_sd, "stable_resid_max_s": res_max,
        "dp_beats": dp, "dp_diff": dp_diff,
        "local_tempo": local_tempo(beats, tr["contrast"]),
        "tempogram": tempogram,
    }


def analyze_meter(f, rh):
    """每小节几拍、下拍相位。返回 dict。"""
    fps = ONSET_FPS
    beats = rh["beats"]
    period = rh["period_s"]
    bounds = np.concatenate([beats, [beats[-1] + period]])
    chroma = chroma_norm(beat_sync(f["chroma"], CHROMA_FPS, bounds))
    bass = chroma_norm(beat_sync(f["bass_chroma"], CHROMA_FPS, bounds))
    mel = beat_sync(f["logmel"], CHROMA_FPS, bounds)
    valid = (rh["contrast"] >= 2.0) & (beats > f["audio_start"]) & (beats < f["audio_end"] - period)
    raw_t = beats + rh["bias_s"]      # 回到包络自己的时间轴上取值
    els = gaussian_filter1d(rh["env_low"], sigma=0.015 * fps)
    cues = {
        "chroma_change_1beat": boundary_novelty(chroma, 1),
        "chroma_change_2beat": boundary_novelty(chroma, 2),
        "bass_chroma_change_1beat": boundary_novelty(bass, 1),
        "bass_chroma_change_2beat": boundary_novelty(bass, 2),
        "low_onset": grid_sample(els, fps, raw_t),
        "low_energy_jump": np.concatenate([[0.0], np.diff(mel[:, :6].mean(axis=1))]),
    }
    # 每小节几拍：比较 2、3、4、6 拍分组时“最突出相位”的 z 分数
    meter_z = {}
    for m in [2, 3, 4, 6]:
        meter_z[m] = {name: round(phase_scores(v, valid, m)[1], 2) for name, v in cues.items()}
    total = {m: round(float(np.sum(list(meter_z[m].values()))), 2) for m in meter_z}
    # 4 拍和 2 拍都能解释时取 4（2 拍只是 4 拍的一半），3 拍或 6 拍明显更强才改
    beats_per_bar = 4
    if max(total[3], total[6]) > 1.5 * max(total[4], total[2]):
        beats_per_bar = 3 if total[3] >= total[6] else 6

    m = beats_per_bar
    per_cue = {}
    votes = np.zeros(m)
    for name, v in cues.items():
        means, z, best = phase_scores(v, valid, m)
        per_cue[name] = {"best_phase": int(best), "z": round(z, 2),
                         "means": [round(float(x), 4) for x in means]}
        # 每条线索按 z 分数加权投票
        sd = means.std() + 1e-12
        votes += max(z, 0.0) * (means - means.mean()) / sd
    phase = int(np.argmax(votes))
    order = np.argsort(-votes)
    margin = float((votes[order[0]] - votes[order[1]]) / (np.abs(votes).sum() + 1e-12))
    agree = [name for name, d in per_cue.items() if d["best_phase"] == phase and d["z"] >= 3.0]
    disagree = [name for name, d in per_cue.items() if d["best_phase"] != phase and d["z"] >= 3.0]
    # 分段看相位稳不稳（如果中途多出或少了拍子，这里会跳）
    slide = {name: [int(ph) for _, ph, _ in sliding_phase(cues[name], valid, m, win=32, hop=16)]
             for name in ["low_onset", "chroma_change_2beat", "bass_chroma_change_2beat"]}
    # 隔一小节才有一次低音吗？是的话，说明真正的小节是现在的两倍长（拍子该取慢一倍的那层）
    m2 = phase_scores(cues["low_onset"], valid, 2 * m)[0]
    pair = sorted([float(m2[phase]), float(m2[phase + m])])
    alt_bar_ratio = pair[0] / (pair[1] + 1e-12)
    # 半小节处（相位 + 2 拍）和小节线处的证据对比：越小说明小节线越不容易和半小节搞混
    half = (phase + m // 2) % m
    half_ratio = {name: round(float(d["means"][half] / (d["means"][phase] + 1e-12)), 3)
                  for name, d in per_cue.items()}
    return {
        "beats_per_bar": m, "phase": phase,
        "meter_z": meter_z, "meter_total": total,
        "per_cue": per_cue, "votes": [round(float(x), 2) for x in votes],
        "second_phase": int(order[1]), "margin": round(margin, 3),
        "agree_cues": agree, "disagree_cues": disagree,
        "sliding_phase": slide,
        "alt_bar_low_onset_ratio": round(float(alt_bar_ratio), 3),
        "half_bar_ratio": half_ratio,
        "lag_sim_bass": [round(float(x), 3) for x in lag_similarity(bass, valid, max_lag=32)],
        "lag_sim_chroma": [round(float(x), 3) for x in lag_similarity(chroma, valid, max_lag=32)],
        "valid": valid,
    }


def analyze_grid(f):
    """速度 + 小节的完整流程，包含倍速/半速复核。返回 (rh, mt, octave_note)。

    复核规则：如果按 4 拍一小节分组后，低音只落在“每隔一个小节”的第 1 拍上
    （另一半小节的低频起音不到它的 40%），说明真正的小节有两倍长，
    于是把拍子换成慢一倍的那一层重新算（前提是换完不低于 50 BPM）。
    """
    rh = analyze_rhythm(f)
    mt = analyze_meter(f, rh)
    note = ("picked %.2f BPM (ACF x prior best); bass falls on beat 1 of every bar "
            "(alternate-bar low-onset ratio %.2f), so no octave change"
            % (rh["bpm"], mt["alt_bar_low_onset_ratio"]))
    if mt["alt_bar_low_onset_ratio"] < 0.4 and rh["bpm"] / 2.0 >= 50.0:
        first_bpm = rh["bpm"]
        first_ratio = mt["alt_bar_low_onset_ratio"]
        rh = analyze_rhythm(f, force_period=2.0 * rh["period_s"])
        mt = analyze_meter(f, rh)
        note = ("ACF x prior first picked %.2f BPM, but with 4 beats per bar the bass then "
                "landed on beat 1 of only every other bar (alternate-bar low-onset ratio %.2f < 0.40), "
                "so the beat was moved one level down to %.2f BPM (ratio now %.2f)"
                % (first_bpm, first_ratio, rh["bpm"], mt["alt_bar_low_onset_ratio"]))
    return rh, mt, note
