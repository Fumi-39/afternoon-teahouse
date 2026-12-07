"""波形级的对齐：t0 附近和 t1 附近的波形，错开多少个采样点时最「同相」。

过渡段是把两路声音直接加在一起，如果两路是同一句音乐，错开半个周期就会互相抵消（凹下去），
对齐了就不会。所以对「重复」那一类接缝，t1 要按波形对到采样点，而不只是对到拍子。

用法：python music_src/suno/loop_a/f1/xcorr.py 84.03 144.03 [窗口起点 窗口终点]
      窗口是相对 t0 / t1 的秒数，默认 -0.75 ~ -0.25（过渡段的位置，xf=0.5 时）
"""
import sys

import numpy as np

from common import SR, load_src, n


def xcorr_peaks(src: np.ndarray, t0: float, t1: float, w0: float, w1: float, max_ms: float = 30.0) -> dict:
    """返回 {best: (错开的毫秒, 相关系数), at_zero: 相关系数, peaks: 前 5 个峰}。
    错开 d 的意思：拿 t1+d 去对 t0（d 为负 = t1 要提前）"""
    mono = src.mean(axis=1)
    a = mono[n(t0 + w0):n(t0 + w1)]
    md = int(round(max_ms / 1000.0 * SR))
    lo = n(t1 + w0) - md
    b_long = mono[lo:lo + len(a) + 2 * md]
    if lo < 0 or len(b_long) < len(a) + 2 * md:
        return None
    a0 = a - a.mean()
    ea = np.sum(a0 * a0)
    # 滑动相关
    num = np.correlate(b_long, a0, mode="valid")              # 长度 2*md+1
    c = np.concatenate([[0.0], np.cumsum(b_long * b_long)])
    s = np.concatenate([[0.0], np.cumsum(b_long)])
    k = np.arange(2 * md + 1)
    eb = (c[k + len(a)] - c[k]) - (s[k + len(a)] - s[k]) ** 2 / len(a)
    r = num / np.sqrt(np.maximum(ea * eb, 1e-18))
    lags_ms = (k - md) / SR * 1000.0
    # 包络：相关曲线会随主音的周期上下摆，取局部最大值看整体形状
    pk = np.where((r[1:-1] > r[:-2]) & (r[1:-1] >= r[2:]))[0] + 1
    order = pk[np.argsort(r[pk])[::-1]][:5]
    best = int(np.argmax(r))
    return {"best_ms": round(float(lags_ms[best]), 3), "best_r": round(float(r[best]), 3),
            "at_zero": round(float(r[md]), 3),
            "peaks": [(round(float(lags_ms[i]), 3), round(float(r[i]), 3)) for i in order]}


def main() -> int:
    t0, t1 = float(sys.argv[1]), float(sys.argv[2])
    w0 = float(sys.argv[3]) if len(sys.argv) > 3 else -0.75
    w1 = float(sys.argv[4]) if len(sys.argv) > 4 else -0.25
    src = load_src()
    for a, b in [(w0, w1), (-2.4, 0.0), (0.0, 2.4), (-0.3, 0.3)]:
        res = xcorr_peaks(src, t0, t1, a, b)
        print(f"窗口 [{a:+.2f}, {b:+.2f}]：最好 {res['best_ms']:+.3f} 毫秒 r={res['best_r']:.3f}；不错开 r={res['at_zero']:.3f}；前几个峰 {res['peaks']}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
