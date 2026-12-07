"""看某个时间点前后每 2 ms 的音量（dBFS），用来确定重拍的起音到底从哪一毫秒开始。

用法：python music_src/suno/loop_a/f2/attack_zoom.py 175.23 40.83 ...
输出：从 -80 ms 到 +40 ms，每 2 ms 一个数（整体 / 200 Hz 以下 / 200 Hz 以上）。
"""
import sys
from pathlib import Path

import numpy as np
from scipy import signal

sys.path.insert(0, str(Path(__file__).resolve().parent))
import common as C  # noqa: E402


def main() -> int:
    st = C.load_stereo()
    mono = st.mean(axis=1)
    sos_lo = signal.butter(4, 200, btype="lowpass", fs=C.SR, output="sos")
    lo = signal.sosfiltfilt(sos_lo, mono)
    hi = mono - lo
    k = C.n(0.002)
    for arg in sys.argv[1:]:
        t = float(arg)
        print(f"\n=== {t:.3f} 秒：每 2 ms 的音量（整体 / 低 / 高）===")
        rows = []
        for j in range(-40, 20):
            a = C.n(t) + j * k
            rows.append((j * 2, C.rms_db(mono[a:a + k]), C.rms_db(lo[a:a + k]), C.rms_db(hi[a:a + k])))
        for i in range(0, len(rows), 10):
            chunk = rows[i:i + 10]
            print(f"  {chunk[0][0]:>4} ms 起:  整体 " + " ".join(f"{r[1]:>6.1f}" for r in chunk))
            print(f"              低   " + " ".join(f"{r[2]:>6.1f}" for r in chunk))
            print(f"              高   " + " ".join(f"{r[3]:>6.1f}" for r in chunk))
    return 0


if __name__ == "__main__":
    sys.exit(main())
