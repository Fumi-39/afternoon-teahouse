"""校准自己的起音检测：合成已知起音时间的拨弦音，看检测到的峰比真实起音早还是晚多少毫秒。

用法：python music_src/suno/reconcile/calibrate.py
"""
import numpy as np

import common as C


def main() -> None:
    rng = np.random.default_rng(7)
    sr = C.SR
    dur = 40.0
    x = np.zeros(int(dur * sr))
    t_true = []
    scale = [196.0, 220.0, 246.9, 293.7, 329.6, 392.0, 440.0, 493.9, 587.3, 659.3, 784.0, 880.0]
    t = 1.0
    while t < dur - 2.0:
        f0 = scale[rng.integers(len(scale))]
        n = int(1.5 * sr)
        tt = np.arange(n) / sr
        note = np.zeros(n)
        for h in range(1, 7):
            note += (1.0 / h) * np.sin(2 * np.pi * f0 * h * tt + rng.uniform(0, 6.28)) * np.exp(-tt * (2.5 + 1.2 * h))
        att = int(0.002 * sr)                    # 2 ms 的起音斜坡
        note[:att] *= np.linspace(0, 1, att)
        a = int(round(t * sr))
        x[a:a + n] += 0.25 * rng.uniform(0.5, 1.0) * note
        t_true.append(a / sr)
        t += 0.3 * rng.integers(1, 4)
    x += 0.003 * rng.standard_normal(len(x))     # 底噪
    env = C.onset_envelopes(x.astype(np.float32))["all"]
    on_t, on_s = C.pick_onsets(env)
    t_true = np.array(t_true)
    d = []
    for tt in t_true:
        j = int(np.argmin(np.abs(on_t - tt)))
        if abs(on_t[j] - tt) < 0.05:
            d.append(on_t[j] - tt)
    d = np.array(d) * 1000
    print(f"notes {len(t_true)}, detected {len(d)}; detected - true: median {np.median(d):+.1f} ms, "
          f"p10 {np.percentile(d, 10):+.1f}, p90 {np.percentile(d, 90):+.1f}")


if __name__ == "__main__":
    main()
