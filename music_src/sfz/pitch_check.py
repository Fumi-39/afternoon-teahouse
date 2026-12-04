"""
测录音的实际音高，和文件名上的音名比，算出偏了多少音分（100 音分 = 1 个半音）。
build_sfz.py 用这个结果给每条录音加 tune= 校正。

用法：python music_src/sfz/pitch_check.py   → music_src/sfz/pitch_table.json
"""
from __future__ import annotations

import json
import re
from pathlib import Path

import numpy as np
from scipy.io import wavfile
from scipy.signal import resample_poly

SAMPLES = Path(r"F:\teahouse-tools\samples")
OUT = Path(__file__).resolve().parent / "pitch_table.json"

NOTE = {"C": 0, "C#": 1, "D": 2, "D#": 3, "E": 4, "F": 5, "F#": 6, "G": 7, "G#": 8, "A": 9, "A#": 10, "B": 11}

# 要测的乐器：文件夹、从文件名里取音名的正则
SETS = {
    "dantranh_normal": ("VCSL/Chordophones/Zithers/Dan Tranh/Normal", r"^([A-Ga-g]#?)(\d)_"),
    "dantranh_trem": ("VCSL/Chordophones/Zithers/Dan Tranh/Tremolo", r"^([A-Ga-g]#?)(\d)_"),
    "dantranh_vib": ("VCSL/Chordophones/Zithers/Dan Tranh/Vibrato", r"^([A-Ga-g]#?)(\d)_"),
    "dizi": ("MDM_Dizi/MDM Dizi v1.1/samples", r"^\[Pitch ([A-G]#?)(\d)\]"),
}


def midi_of(name: str, octave: str) -> int:
    return 12 * (int(octave) + 1) + NOTE[name[0].upper() + name[1:]]


def load_mono(path: Path) -> tuple[int, np.ndarray]:
    sr, x = wavfile.read(path)
    x = x.astype(np.float64)
    if x.ndim > 1:
        x = x.mean(axis=1)
    peak = np.max(np.abs(x)) or 1.0
    return sr, x / peak


def f0_of(sr: int, x: np.ndarray, expect_hz: float) -> float | None:
    """在起音之后的稳定段用自相关估计基频，只在预期音高 ±40% 范围内找。"""
    start = int(np.argmax(np.abs(x) > 0.3)) + int(0.15 * sr)
    seg = x[start:start + int(0.5 * sr)]
    if len(seg) < sr * 0.2:
        return None
    # 降到 22050Hz 以内，算得快一些
    if sr > 24000:
        seg = resample_poly(seg, 1, 2)
        sr = sr // 2
    seg = seg - seg.mean()
    seg *= np.hanning(len(seg))
    n = len(seg)
    spec = np.fft.rfft(seg, 2 * n)
    ac = np.fft.irfft(spec * np.conj(spec))[:n]
    lo, hi = int(sr / (expect_hz * 1.4)), int(sr / (expect_hz * 0.6))
    if hi >= n:
        return None
    lag = lo + int(np.argmax(ac[lo:hi]))
    # 抛物线插值
    if 1 <= lag < n - 1:
        a, b, c = ac[lag - 1], ac[lag], ac[lag + 1]
        denom = a - 2 * b + c
        lag = lag + (0.5 * (a - c) / denom if denom else 0)
    return sr / lag


def main() -> None:
    table: dict[str, dict[str, dict]] = {}
    for key, (folder, pat) in SETS.items():
        rows = {}
        for wav in sorted((SAMPLES / folder).glob("*.wav")):
            m = re.match(pat, wav.name)
            if not m:
                continue
            note = midi_of(m.group(1), m.group(2))
            expect = 440.0 * 2 ** ((note - 69) / 12)
            sr, x = load_mono(wav)
            f0 = f0_of(sr, x, expect)
            cents = None if f0 is None else 1200 * np.log2(f0 / expect)
            # 自相关偶尔会抓到八度（±1200）或五度；超过 ±80 音分的不信，当作 0
            if cents is not None and abs(cents) > 80:
                cents = None
            rows[wav.name] = {"note": note, "cents": None if cents is None else round(float(cents), 1)}
        table[key] = rows
        vals = [r["cents"] for r in rows.values() if r["cents"] is not None]
        print(f"{key}: {len(rows)} 条，测到 {len(vals)} 条；偏差中位数 {np.median(vals):+.1f} 音分，"
              f"范围 {min(vals):+.1f} ~ {max(vals):+.1f}")
    OUT.write_text(json.dumps(table, ensure_ascii=False, indent=1), encoding="utf-8")
    print("写好了", OUT)


if __name__ == "__main__":
    main()
