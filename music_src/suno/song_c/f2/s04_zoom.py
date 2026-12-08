"""放大镜：把某一段时间摊开来看（音量、分频段音量、起音、最强的几个音级），用来核对开头、结尾和各个候选点。

每一行是一小格（默认 50 毫秒）：
  时间 | 在小节格子里的位置（第几小节第几拍，+多少毫秒）| 全频 RMS | 低(<200) 中(200–2500) 高(>2500 Hz) 三段的 RMS | 这一格里最强的起音 | 最强的 3 个音级（中高音区）| 低音区最强的音级

用法：python music_src/suno/song_c/f2/s04_zoom.py biz_c 0:1.5 117:121.08 [--step 0.05] [--grid 第0条小节线 一小节秒数]
      不写 --grid 时，biz_c 用 f2_final_grid.json（没有就用 s02 的结果）。
"""
import sys
from pathlib import Path

import numpy as np
from scipy import signal

sys.path.insert(0, str(Path(__file__).resolve().parent))
import common as C  # noqa: E402

grid_for = C.grid_of


def pos_label(t: float, bar0: float, bar: float) -> str:
    """t 在格子里的位置：小节号.拍号（都从 0 / 1 数：小节从 0 数，拍从 1 数）和离最近的半拍格点多少毫秒"""
    half = bar / 8
    k = round((t - bar0) / half)
    d = (t - (bar0 + k * half)) * 1000
    b, r = divmod(k, 8)
    return f"{b:>3}.{1 + r / 2:<3g}{d:+5.0f}ms"


def band_split(x: np.ndarray) -> dict:
    """低 / 中 / 高三个频段的双声道信号（零相位滤波）。"""
    out = {}
    for name, lo, hi in (("low", None, 200.0), ("mid", 200.0, 2500.0), ("high", 2500.0, None)):
        if lo is None:
            sos = signal.butter(4, hi, btype="lowpass", fs=C.SR, output="sos")
        elif hi is None:
            sos = signal.butter(4, lo, btype="highpass", fs=C.SR, output="sos")
        else:
            sos = signal.butter(4, [lo, hi], btype="bandpass", fs=C.SR, output="sos")
        out[name] = signal.sosfiltfilt(sos, x, axis=0)
    return out


def main() -> int:
    args = sys.argv[1:]
    if not args:
        print(__doc__)
        return 1
    key = args[0]
    step = float(args[args.index("--step") + 1]) if "--step" in args else 0.05
    if "--grid" in args:
        i = args.index("--grid")
        bar0, bar = float(args[i + 1]), float(args[i + 2])
    else:
        bar0, bar = grid_for(key)
    F = C.features(key)
    x, on, ch = F["x"], F["on"], F["ch"]
    bands = band_split(x)
    print(f"{key}：格子 = 第 0 条小节线 {bar0:.4f} 秒，一小节 {bar:.4f} 秒")
    for a in args[1:]:
        if ":" not in a or a.startswith("--"):
            continue
        t0, t1 = (float(v) for v in a.split(":"))
        t1 = min(t1, F["dur"])
        print(f"\n[{t0:g}–{t1:g} 秒]  时间   小节.拍  偏差 |  全频 |   低     中     高  | 起音 | 中高音区最强的音级      | 低音")
        t = t0
        while t < t1 - 1e-9:
            e = min(t + step, t1)
            sel_o = (on["t"] >= t) & (on["t"] < e)
            o = float(on["all"][sel_o].max()) if sel_o.any() else 0.0
            # 色度图 20 毫秒才有一帧：格子比这还细时，取离格子中点最近的那一帧
            if ((ch["t"] >= t) & (ch["t"] < e)).any():
                c = C.mean_in(ch["t"], ch["chroma"], t, e)
                b = C.mean_in(ch["t"], ch["bass"], t, e)
            else:
                j = int(np.argmin(np.abs(ch["t"] - (t + e) / 2)))
                c, b = ch["chroma"][j], ch["bass"][j]
            top = np.argsort(c)[::-1][:3]
            cs = " ".join(f"{C.NOTE[i]:<2}{c[i] / max(c.sum(), 1e-18) * 100:3.0f}%" for i in top)
            bi = int(np.argmax(b))
            print(f"  {t:7.2f} {pos_label(t, bar0, bar)} | {C.rms_db(x, t, e):5.1f} | "
                  f"{C.rms_db(bands['low'], t, e):5.1f}  {C.rms_db(bands['mid'], t, e):5.1f}  {C.rms_db(bands['high'], t, e):5.1f} | "
                  f"{o:4.0f} | {cs} | {C.NOTE[bi]:<2}{b[bi] / max(b.sum(), 1e-18) * 100:3.0f}%")
            t += step
    return 0


if __name__ == "__main__":
    sys.exit(main())
