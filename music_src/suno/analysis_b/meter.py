# -*- coding: utf-8 -*-
"""拍相位、小节长度、小节相位。

输入是“细拍”（八分音符层）网格上的同步特征。做法：
- 滞后自相似：看隔多少个细拍重复得最强（低频起音、音级向量、对数梅尔）；
- 把“低频起音强度”和“和声变化量”按候选小节长度折叠，看哪个相位最突出；
- 强拍（小节线）= 低频起音最强 + 和声变化最强的那个相位。
所有判断都把数字留下来，方便负责人自己判断把握有多大。
"""
from __future__ import annotations

import numpy as np

import feat
import grid


def harmonic_change(ch: np.ndarray, w: int = 2) -> np.ndarray:
    """网格点 i 处的和声变化量：前 w 个细拍与后 w 个细拍的平均音级向量的余弦距离。"""
    n = ch.shape[0]
    out = np.zeros(n)
    for i in range(w, n - w):
        a = ch[i - w: i].mean(axis=0)
        b = ch[i: i + w].mean(axis=0)
        out[i] = 1.0 - grid.cos_sim(a, b)
    return out


def fold_mean(v: np.ndarray, mod: int, mask: np.ndarray | None = None) -> np.ndarray:
    """按下标 mod 折叠求平均，再除以总平均（1.0 = 平均水平）。"""
    n = len(v)
    idx = np.arange(n) % mod
    if mask is None:
        mask = np.ones(n, bool)
    r = np.array([v[mask & (idx == j)].mean() if (mask & (idx == j)).any() else 0.0 for j in range(mod)])
    return r / (r.mean() + 1e-12)


def lag_similarity(tat: dict, lags=None) -> dict:
    """细拍级的滞后自相似。返回每个滞后（细拍数）上的相似度。"""
    if lags is None:
        lags = list(range(1, 17)) + [20, 24, 28, 32, 40, 48, 56, 64, 80, 96, 112, 128]
    chn = tat["ch_all"] / (np.linalg.norm(tat["ch_all"], axis=1, keepdims=True) + 1e-12)
    lm = tat["lm"] - tat["lm"].mean(axis=0, keepdims=True)
    out = {"lags_tatum": lags, "chroma": [], "mel": [], "onset": [], "low_onset": []}
    n = chn.shape[0]
    for lag in lags:
        if lag >= n - 8:
            for k in ("chroma", "mel", "onset", "low_onset"):
                out[k].append(float("nan"))
            continue
        out["chroma"].append(float(np.mean(grid.cos_sim(chn[:-lag], chn[lag:]))))
        out["mel"].append(float(np.mean(grid.cos_sim(lm[:-lag], lm[lag:]))))
        out["onset"].append(float(np.corrcoef(tat["on_all"][:n - lag], tat["on_all"][lag:n])[0, 1]))
        out["low_onset"].append(float(np.corrcoef(tat["on_low"][:n - lag], tat["on_low"][lag:n])[0, 1]))
    return out


def tatum_features(mono, sr, envs, times, semi, midis, lm) -> dict:
    """细拍同步特征。times 是细拍时间（秒），特征按区间 [t_i, t_{i+1}) 取。"""
    env = envs.sum(axis=0)
    n = len(times) - 1
    on_all = grid.sample_on_grid(env, times)[:n]
    on_low = grid.sample_on_grid(envs[:2].sum(axis=0), times)[:n]
    on_mid = grid.sample_on_grid(envs[2:6].sum(axis=0), times)[:n]
    on_high = grid.sample_on_grid(envs[6:].sum(axis=0), times)[:n]
    semi_s = grid.sync_mean(semi, feat.CQ_FS, times)
    amp = np.sqrt(semi_s)
    ch_all = grid.chroma_from_semi(amp, midis)
    ch_bass = grid.chroma_from_semi(amp, midis, hi=59)
    lm_s = grid.sync_mean(lm, feat.MEL_FS, times)
    # 低音区（MIDI 36..59，约 65..250 Hz）在每个细拍区间里的平均能量（线性，不是差分）
    low_energy = semi_s[:, midis <= 59].sum(axis=1)
    return {
        "times": times, "n": n, "on_all": on_all, "on_low": on_low, "on_mid": on_mid, "on_high": on_high,
        "low_energy": low_energy,
        "semi": semi_s, "ch_all": ch_all, "ch_bass": ch_bass, "lm": lm_s,
        "hc_all": harmonic_change(ch_all, 2), "hc_bass": harmonic_change(ch_bass, 2),
    }


def decide_meter(tat: dict, t_lo: float, t_hi: float) -> dict:
    """决定：一拍几个细拍（固定 2）、一小节几拍、强拍在哪个细拍相位上。

    只用 [t_lo, t_hi] 这一段（去掉自由节奏的前奏和尾奏）来统计。
    """
    n = tat["n"]
    times = tat["times"][:n]
    mask = (times >= t_lo) & (times <= t_hi)
    lagsim = lag_similarity(tat)
    lags = lagsim["lags_tatum"]

    def at(name, lag):
        return lagsim[name][lags.index(lag)]

    # --- 小节长度：三拍子（6 个细拍）还是四拍子（8 个细拍）---
    low6, low8, low12, low16 = at("low_onset", 6), at("low_onset", 8), at("low_onset", 12), at("low_onset", 16)
    on6, on8 = at("onset", 6), at("onset", 8)
    mel6, mel8 = at("mel", 6), at("mel", 8)
    triple_score = low6 + on6 + mel6
    duple_score = low8 + on8 + mel8
    tat_per_bar = 6 if triple_score > duple_score + 0.15 else 8

    folds = {}
    for mod in (2, 4, tat_per_bar, 2 * tat_per_bar):
        folds[mod] = {
            "onset_all": fold_mean(tat["on_all"], mod, mask).tolist(),
            "onset_low": fold_mean(tat["on_low"], mod, mask).tolist(),
            "harm_all": fold_mean(tat["hc_all"], mod, mask).tolist(),
            "harm_bass": fold_mean(tat["hc_bass"], mod, mask).tolist(),
            "low_energy": fold_mean(tat["low_energy"], mod, mask).tolist(),
        }

    # --- 小节相位 ---
    # 四条证据，各自按相位折叠后做 z 分数再相加：
    #   onset_all  全频带起音强度（强拍上起音最多最重）
    #   onset_low  低频起音强度（低音/鼓落在强拍上；注意：前一个音还在响时，对数差分会低估它）
    #   harm_all   整体和声变化（和弦在小节线上换）
    #   harm_pair  低音区和声变化：实测它会在换和弦的前一个细拍就升起来（长窗把新音“抹”到前面，
    #              或者低音提前半拍抢进），所以把 hb[i-1] + hb[i] 记在 i 头上
    M = tat_per_bar
    f_on = np.array(folds[M]["onset_all"])
    f_low = np.array(folds[M]["onset_low"])
    f_ha = np.array(folds[M]["harm_all"])
    f_hb = np.array(folds[M]["harm_bass"])
    f_hp = f_hb + np.roll(f_hb, 1)

    def z(v):
        return (v - v.mean()) / (v.std() + 1e-9)
    score = z(f_on) + z(f_low) + z(f_ha) + 0.5 * z(f_hp)
    order = np.argsort(-score)
    best = int(order[0])
    second = int(order[1])
    # 各个单项证据各自投票给哪个相位
    votes = {"onset_all": int(np.argmax(f_on)), "onset_low": int(np.argmax(f_low)),
             "harm_all": int(np.argmax(f_ha)), "harm_bass_pair": int(np.argmax(f_hp)),
             "low_energy": int(np.argmax(folds[M]["low_energy"]))}
    half = (best + M // 2) % M
    conf_margin = float(score[best] - score[second])
    # 半小节歧义：最佳相位和它隔半小节的相位，谁更强
    half_ratio_low = float(f_low[best] / (f_low[half] + 1e-9))
    half_ratio_harm = float(f_ha[best] / (f_ha[half] + 1e-9))

    n_agree = sum(1 for k in ("onset_all", "onset_low", "harm_all", "harm_bass_pair") if votes[k] == best)
    if n_agree == 4 and conf_margin > 1.5:
        conf = "high"
    elif n_agree >= 3 and conf_margin > 0.8:
        conf = "medium"
    else:
        conf = "low"

    return {
        "tatums_per_beat": 2,
        "tatums_per_bar": M,
        "beats_per_bar": M // 2,
        "bar_phase_tatum": best,
        "second_phase_tatum": second,
        "phase_scores": score.tolist(),
        "phase_margin": conf_margin,
        "votes": votes,
        "n_votes_agree": n_agree,
        "half_bar_ratio_low_onset": half_ratio_low,
        "half_bar_ratio_harm_change": half_ratio_harm,
        "downbeat_confidence": conf,
        "folds": {str(k): v for k, v in folds.items()},
        "lag_similarity": lagsim,
        "triple_vs_duple": {"lag6_sum": float(triple_score), "lag8_sum": float(duple_score),
                            "low_onset_lag6": low6, "low_onset_lag8": low8, "low_onset_lag12": low12,
                            "low_onset_lag16": low16},
    }
