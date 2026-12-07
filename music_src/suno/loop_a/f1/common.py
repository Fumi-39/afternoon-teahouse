"""分析员甲的公共部分：路径、读原曲、小节线、和成品一模一样的循环做法。

所有时间都是原曲（biz_a_src.wav）里的秒数。
"""
import json
import sys
from pathlib import Path

import numpy as np
from scipy.io import wavfile

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[3]
SUNO_DIR = ROOT / "music_src" / "suno"
SRC_WAV = ROOT / "music_src" / "out" / "suno" / "biz_a_src.wav"
OUT = ROOT / "music_src" / "out" / "suno" / "loop_a" / "f1"

SR = 48000
BAR = 2.4            # 一小节的秒数（100 BPM，4/4）
BEAT = 0.6
GRID0 = 0.03         # 第 0 条小节线的位置
STEP = 0.15          # 十六分音符，一小节 16 格
STEPS_PER_BAR = 16
START = 0.85         # 成品从这里开始放
SEAM_PAD = 0.25      # 和 build_suno.py 里的 SEAM_PAD 一样（下面会核对）


def build_suno():
    """直接用成品脚本里的函数，保证接缝的做法分毫不差"""
    if str(SUNO_DIR) not in sys.path:
        sys.path.insert(0, str(SUNO_DIR))
    import build_suno as bs
    assert bs.SEAM_PAD == SEAM_PAD and bs.SR == SR
    return bs


def load_src() -> np.ndarray:
    """读原曲，-1～1 的浮点双声道"""
    sr, data = wavfile.read(SRC_WAV)
    assert sr == SR and data.dtype == np.int16 and data.ndim == 2 and data.shape[1] == 2
    return data.astype(np.float64) / 32768.0


def n(t: float) -> int:
    """秒 → 采样点"""
    return int(round(t * SR))


def bar_time(b: float) -> float:
    """第 b 条小节线在原曲里的秒数（b 可以带小数）"""
    return GRID0 + b * BAR


def bar_of(t: float) -> float:
    return (t - GRID0) / BAR


def db(x) -> np.ndarray:
    """功率 → 分贝（带下限，免得 log(0)）"""
    return 10.0 * np.log10(np.maximum(x, 1e-12))


def rms_db(x: np.ndarray) -> float:
    """一段声音的平均音量（dBFS，两个声道一起算）"""
    if len(x) == 0:
        return -120.0
    return float(db(np.mean(x * x)))


def save_json(name: str, obj) -> Path:
    OUT.mkdir(parents=True, exist_ok=True)
    p = OUT / name
    p.write_text(json.dumps(obj, ensure_ascii=False, indent=1) + "\n", encoding="utf-8", newline="\n")
    return p


def load_json(name: str):
    return json.loads((OUT / name).read_text(encoding="utf-8"))


def rel(p: Path) -> str:
    """报告里只写相对仓库的路径"""
    return p.resolve().relative_to(ROOT).as_posix()
