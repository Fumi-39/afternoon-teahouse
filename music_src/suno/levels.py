"""量一首歌某几段的音量曲线（每 step 秒一个 RMS，单位 dB），用来核对剪辑点。

用法：
    python music_src/suno/levels.py biz_a 96:104 0:3          # 时间段用 起:止（秒）
    python music_src/suno/levels.py rest --balance            # 左右声道差多少 dB
"""
import sys
from pathlib import Path

import numpy as np
from scipy.io import wavfile

SRC_DIR = Path(__file__).resolve().parents[2] / "music_src" / "out" / "suno"


def db(x: np.ndarray) -> float:
    return 20 * np.log10(max(float(np.sqrt(np.mean(x * x))), 1e-9))


def main() -> int:
    if len(sys.argv) < 2:
        print(__doc__)
        return 1
    key, args = sys.argv[1], sys.argv[2:]
    name = key if key.endswith(".wav") else f"{key}_src.wav"
    sr, data = wavfile.read(SRC_DIR / name)
    x = data.astype(np.float64) / 32768.0
    print(f"{name}: {len(x) / sr:.2f}s, whole rms {db(x):.1f} dB")
    if "--balance" in args:
        print(f"L {db(x[:, 0]):.2f} dB, R {db(x[:, 1]):.2f} dB, L-R {db(x[:, 0]) - db(x[:, 1]):+.2f} dB")
    step = 0.25
    for a in args:
        if ":" not in a:
            continue
        t0, t1 = (float(v) for v in a.split(":"))
        assert 0 <= t0 < t1, f"时间段要写成 起:止，而且 0 ≤ 起 < 止：{a}"
        row = []
        t = t0
        while t < t1 - 1e-9:
            # 最后一格不超过 t1
            seg = x[round(t * sr):round(min(t + step, t1) * sr)]
            row.append(f"{db(seg):6.1f}" if len(seg) else "   end")
            t += step
        print(f"[{t0:g}-{t1:g}] " + " ".join(row))
    return 0


if __name__ == "__main__":
    sys.exit(main())
