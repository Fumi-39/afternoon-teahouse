"""按 build_suno.py 里 render_loop 的做法，把循环接缝真的拼出来（只在内存里，不写文件），
再量接缝附近的响度和起音，和原曲在 loop_start、loop_end 处的样子对比。

接缝的构造（和 build_suno.py 一致）：
  [end-0.75, end-0.25]  原曲结尾渐弱，同时 loop_start 之前的那一段渐强（0.5 s 交叉过渡）
  [end-0.25, end]       完全是 loop_start 之前 0.25 s 的声音
  然后跳到 loop_start

用法：python music_src/suno/reconcile/simulate_seam.py key start end [xfade]
"""
import sys

import numpy as np

import common as C

PAD = 0.25


def n(t: float) -> int:
    return int(round(t * C.SR))


def crossfade(out_part: np.ndarray, in_part: np.ndarray) -> tuple:
    """和 build_suno.crossfade 相同的算法（按两段的相关性修正音量曲线）。返回 (结果, 相关系数)。"""
    m = len(out_part)
    s = 0.5 - 0.5 * np.cos(np.pi * (np.arange(m) + 0.5) / m)
    a, b = out_part.mean(axis=1), in_part.mean(axis=1)
    denom = np.sqrt(np.sum(a * a) * np.sum(b * b))
    r = float(np.clip(np.sum(a * b) / denom, 0.0, 1.0)) if denom > 0 else 0.0
    norm = np.sqrt(s * s + (1 - s) * (1 - s) + 2 * r * s * (1 - s))
    return out_part * ((1 - s) / norm)[:, None] + in_part * (s / norm)[:, None], r


def seam_audio(src: np.ndarray, t0: float, t1: float, xf: float, span: float = 4.0) -> np.ndarray:
    """返回接缝前 span 秒 + 接缝后 span 秒的声音（接缝在正中间）。"""
    m, p = n(xf), n(PAD)
    pre = src[n(t1) - n(span):n(t1)].astype(np.float64).copy()
    lead = src[n(t0) - p - m:n(t0)].astype(np.float64)
    mixed, r = crossfade(pre[-(p + m):-p], lead[:m])
    pre[-(p + m):-p] = mixed
    pre[-p:] = lead[m:]
    post = src[n(t0):n(t0) + n(span)].astype(np.float64)
    return np.concatenate([pre, post]), r


def levels(x: np.ndarray, step: float = 0.125) -> list:
    mono = x.mean(axis=1)
    k = n(step)
    return [round(float(10 * np.log10(max(np.mean(mono[i:i + k] ** 2), 1e-12))), 1) for i in range(0, len(mono) - k + 1, k)]


def onsets(x: np.ndarray) -> list:
    env = C.onset_envelopes(x.mean(axis=1).astype(np.float32))["all"]
    t, s = C.pick_onsets(env)
    return list(zip(np.round(t, 3).tolist(), s.tolist()))


def main() -> None:
    key, t0, t1 = sys.argv[1], float(sys.argv[2]), float(sys.argv[3])
    xf = float(sys.argv[4]) if len(sys.argv) > 4 else 0.5
    src = C.load(key)
    span = 4.0
    seam, r = seam_audio(src, t0, t1, xf, span)
    orig_end = src[n(t1) - n(span):n(t1) + n(span)].astype(np.float64)      # 原曲在 end 处
    orig_start = src[n(t0) - n(span):n(t0) + n(span)].astype(np.float64)    # 原曲在 start 处
    print(f"{key}: loop {t0:.3f} -> {t1:.3f} ({t1 - t0:.3f} s), xfade {xf} s, waveform correlation in crossfade r={r:.2f}")
    ref = np.percentile([s for _, s in onsets(src[n(30):n(90)].astype(np.float64))], 75)
    for name, x in (("seam (loop)", seam), ("orig at end", orig_end), ("orig at start", orig_start)):
        lv = levels(x)
        half = len(lv) // 2
        print(f"  {name:14s} 125 ms levels, last 2 s before: {' '.join(f'{v:.0f}' for v in lv[half - 16:half])} || first 2 s after: {' '.join(f'{v:.0f}' for v in lv[half:half + 16])}")
        on = [(round((t - span) * 1000), round(s / ref, 2)) for t, s in onsets(x) if span - 1.3 <= t <= span + 0.9]
        print(f"  {name:14s} onsets (ms rel. to seam, strength): {on}")
    # 交叉过渡区的响度：混合后 vs 两个来源
    m, p = n(xf), n(PAD)
    a = src[n(t1) - p - m:n(t1) - p].astype(np.float64).mean(axis=1)
    b = src[n(t0) - p - m:n(t0) - p].astype(np.float64).mean(axis=1)
    mix = seam[n(span) - p - m:n(span) - p].mean(axis=1)
    f = lambda v: 10 * np.log10(max(np.mean(v ** 2), 1e-12))
    print(f"  crossfade region level: outgoing {f(a):.1f}, incoming {f(b):.1f}, mixed {f(mix):.1f} dBFS")
    # 接点处是否连续：接缝前最后一个采样和 loop_start 的第一个采样，本来在原曲里就是相邻的
    print(f"  sample continuity at the jump: by construction (last {PAD} s before the jump is the audio right before loop_start)")


if __name__ == "__main__":
    main()
