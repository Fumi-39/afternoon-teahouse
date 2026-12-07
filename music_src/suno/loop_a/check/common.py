"""核对员的公共工具：路径、读原曲、量音量 / 频段 / 起音的函数、照成品做法拼接缝。

所有时间都是原曲（biz_a_src.wav）里的秒数。只用 numpy + scipy。
这里的量法是核对员自己写的，没有调用两位分析员的函数（接缝本身用成品脚本 build_suno.render_loop 做）。
"""
import json
import sys
from pathlib import Path

import numpy as np
from scipy import signal
from scipy.io import wavfile

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[3]
SUNO_DIR = ROOT / "music_src" / "suno"
SRC_WAV = ROOT / "music_src" / "out" / "suno" / "biz_a_src.wav"
OUT = ROOT / "music_src" / "out" / "suno" / "loop_a" / "check"

SR = 48000
BAR = 2.4          # 一小节（100 BPM，4/4）
BEAT = 0.6
BAR0 = 0.03        # 第 0 条小节线
PAD = 0.25         # 成品里的 SEAM_PAD
NOTE_NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"]


def bs_module():
    """成品脚本本身（接缝要和成品分毫不差）"""
    if str(SUNO_DIR) not in sys.path:
        sys.path.insert(0, str(SUNO_DIR))
    import build_suno as bs
    assert bs.SEAM_PAD == PAD and bs.SR == SR
    return bs


def load_src() -> np.ndarray:
    sr, data = wavfile.read(SRC_WAV)
    assert sr == SR and data.dtype == np.int16 and data.ndim == 2 and data.shape[1] == 2
    return data.astype(np.float64) / 32768.0


def n(t: float) -> int:
    return int(round(t * SR))


def bar_time(k: float) -> float:
    return BAR0 + BAR * k


def bar_of(t: float) -> float:
    return (t - BAR0) / BAR


def db(p) -> np.ndarray:
    """功率 → dB（带一个很低的地板，免得 log(0)）"""
    return 10.0 * np.log10(np.maximum(p, 1e-12))


def rms_db(x: np.ndarray) -> float:
    """一段声音的音量（dBFS）：两个声道功率的平均"""
    if len(x) == 0:
        return -120.0
    return float(db(np.mean(x * x)))


def seg(src: np.ndarray, a: float, b: float) -> np.ndarray:
    return src[max(0, n(a)):max(0, n(b))]


def level_curve(x: np.ndarray, win: float = 0.05) -> np.ndarray:
    """每 win 秒一格的音量（dBFS）"""
    m = n(win)
    k = len(x) // m
    p = (x[:k * m] ** 2).reshape(k, m, -1).mean(axis=(1, 2))
    return db(p)


# ---------- 频段 ----------

THIRD_CENTERS = 1000.0 * 2.0 ** (np.arange(-15, 13) / 3.0)   # 31.5 Hz ～ 16 kHz，28 段


def third_octave(x: np.ndarray) -> np.ndarray:
    """一段声音的 1/3 倍频程各段音量（dBFS，两声道功率平均）"""
    nper = 16384
    while nper * 2 > len(x) and nper > 1024:
        nper //= 2
    out = 0.0
    for ch in range(x.shape[1]):
        f, pxx = signal.welch(x[:, ch], SR, window="hann", nperseg=nper, noverlap=nper // 2,
                              scaling="spectrum")
        # scaling="spectrum" 时每个 bin 是功率；Hann 窗相邻 bin 有重叠，要除以等效噪声带宽（1.5 个 bin）
        pxx = pxx / 1.5
        lo = THIRD_CENTERS[:, None] * 2 ** (-1 / 6)
        hi = THIRD_CENTERS[:, None] * 2 ** (1 / 6)
        sel = (f[None, :] >= lo) & (f[None, :] < hi)
        out = out + (sel * pxx[None, :]).sum(axis=1)
    return db(out / x.shape[1])


def band_db(x: np.ndarray, lo: float, hi: float) -> float:
    """lo～hi Hz 这一段的音量（dBFS）"""
    if len(x) < 256:
        return -120.0
    nper = 8192
    while nper > len(x):
        nper //= 2
    out = 0.0
    for ch in range(x.shape[1]):
        f, pxx = signal.welch(x[:, ch], SR, window="hann", nperseg=nper, noverlap=nper // 2,
                              scaling="spectrum")
        out = out + (pxx[(f >= lo) & (f < hi)] / 1.5).sum()
    return float(db(out / x.shape[1]))


def centroid_hz(x: np.ndarray) -> float:
    """亮度：频谱重心（Hz）"""
    t = third_octave(x)
    p = 10 ** (t / 10)
    return float(np.exp((np.log(THIRD_CENTERS) * p).sum() / p.sum()))


def width_db(x: np.ndarray) -> float:
    """左右宽度：左右之差比左右之和轻多少 dB（越接近 0 越宽）"""
    mid = (x[:, 0] + x[:, 1]) / 2
    side = (x[:, 0] - x[:, 1]) / 2
    return float(db(np.mean(side ** 2)) - db(np.mean(mid ** 2)))


# ---------- 起音 ----------

def _band_matrix(win: int, fmin: float, fmax: float, nb: int) -> np.ndarray:
    freqs = np.fft.rfftfreq(win, 1 / SR)
    edges = np.geomspace(fmin, fmax, nb + 1)
    mat = np.zeros((len(freqs), nb), np.float32)
    for b in range(nb):
        sel = (freqs >= edges[b]) & (freqs < edges[b + 1])
        if not sel.any():
            sel[np.argmin(np.abs(freqs - np.sqrt(edges[b] * edges[b + 1])))] = True
        mat[sel, b] = 1.0
    return mat


def bandspec(x: np.ndarray, win: int = 1024, hop: int = 96, fmin: float = 80.0,
             fmax: float = 16000.0, nb: int = 32) -> np.ndarray:
    """分频段的短时功率。返回（帧数, nb），第 i 帧的中心在第 i*hop 个采样点。两声道功率平均。"""
    if x.ndim == 1:
        x = x[:, None]
    mat = _band_matrix(win, fmin, fmax, nb)
    w = signal.get_window("hann", win)
    norm = 2.0 / (win * np.sum(w * w))
    total = None
    for ch in range(x.shape[1]):
        xp = np.pad(x[:, ch], (win // 2, win // 2))
        nfr = 1 + (len(xp) - win) // hop
        p = np.empty((nfr, nb), np.float32)
        for a in range(0, nfr, 4000):
            b = min(nfr, a + 4000)
            idx = (np.arange(a, b) * hop)[:, None] + np.arange(win)[None, :]
            f = np.fft.rfft(xp[idx] * w, axis=1)
            p[a:b] = (np.abs(f) ** 2).astype(np.float32) @ mat
        total = p if total is None else total + p
    return total * (norm / x.shape[1])


FLUX_FLOOR = 1e-6      # 每个频段 -60 dBFS 以下的变化基本不算


def flux(p: np.ndarray, lag: int = 5) -> tuple:
    """起音强度 / 消失强度：每个频段的 dB 值比 lag 帧以前涨了多少 / 跌了多少，各段相加。
    返回（涨, 跌），长度和 p 一样（前 lag 帧是 0）。"""
    s = 10.0 * np.log10(1.0 + p / FLUX_FLOOR)
    d = np.zeros_like(s)
    d[lag:] = s[lag:] - s[:-lag]
    return np.maximum(d, 0).sum(axis=1), np.maximum(-d, 0).sum(axis=1)


def pick_peaks(env: np.ndarray, hop_s: float, min_gap: float = 0.05, thresh: float = 0.0) -> tuple:
    """在起音强度曲线上挑峰。返回（时间, 高度）"""
    idx, props = signal.find_peaks(env, distance=max(1, int(round(min_gap / hop_s))), height=thresh)
    return idx * hop_s, props["peak_heights"]


def fine_onset(src: np.ndarray, t: float, search: float = 0.03) -> tuple:
    """在 t 附近 ±search 秒里，用很短的窗（5.3 毫秒）找起音最陡的时刻。
    返回（时间, 强度）。时间已经减掉了量法本身的偏差（见 grid.py 里的自检）。"""
    a = max(0.0, t - search - 0.03)
    x = seg(src, a, t + search + 0.03)
    p = bandspec(x, win=256, hop=24, fmin=200.0, fmax=16000.0, nb=20)
    on, _ = flux(p, lag=8)                       # 8 帧 = 4 毫秒
    tt = a + np.arange(len(on)) * 24 / SR
    sel = (tt >= t - search) & (tt <= t + search)
    if not sel.any():
        return t, 0.0
    i = np.argmax(np.where(sel, on, -1))
    return float(tt[i]) - FINE_BIAS, float(on[i])


FINE_BIAS = 0.0023     # fine_onset 的系统偏差（秒），grid.py 用合成的声音量出来的（2.2～2.4 毫秒）


# ---------- 音名 ----------

def note_spectrum(x: np.ndarray, lo_midi: int = 28, hi_midi: int = 96) -> np.ndarray:
    """一段声音里每个半音（MIDI 音号 lo～hi）的功率。用整段做一次 FFT（左右相加）"""
    m = x.mean(axis=1) if x.ndim == 2 else x
    nfft = 1 << int(np.ceil(np.log2(max(len(m), 8192)))) + 1
    w = signal.get_window("hann", len(m))
    # 这样归一以后，所有 bin 加起来约等于这段声音的均方值
    spec = np.abs(np.fft.rfft(m * w, nfft)) ** 2 * 2 / (np.sum(w * w) * nfft)
    freqs = np.fft.rfftfreq(nfft, 1 / SR)
    out = np.zeros(hi_midi - lo_midi + 1)
    for i, midi in enumerate(range(lo_midi, hi_midi + 1)):
        f0 = 440.0 * 2 ** ((midi - 69) / 12)
        sel = (freqs >= f0 * 2 ** (-0.4 / 12)) & (freqs < f0 * 2 ** (0.4 / 12))
        out[i] = spec[sel].sum()
    return out


def chroma(x: np.ndarray, lo_midi: int = 48, hi_midi: int = 96) -> np.ndarray:
    """12 个音名的功率（C3 以上）"""
    ns = note_spectrum(x, lo_midi, hi_midi)
    c = np.zeros(12)
    for i, midi in enumerate(range(lo_midi, hi_midi + 1)):
        c[midi % 12] += ns[i]
    return c


def bass_note(x: np.ndarray) -> tuple:
    """最强的低音（E1～B2）：返回（音名带八度, 这个音的 dBFS, 整个低音区的 dBFS）"""
    ns = note_spectrum(x, 28, 47)
    i = int(np.argmax(ns))
    midi = 28 + i
    return f"{NOTE_NAMES[midi % 12]}{midi // 12 - 1}", float(db(ns[i])), float(db(ns.sum()))


def top_notes(x: np.ndarray, k: int = 4, lo_midi: int = 36, hi_midi: int = 96) -> list:
    """最强的 k 个音（带八度），和它们各自的 dBFS"""
    ns = note_spectrum(x, lo_midi, hi_midi)
    order = np.argsort(ns)[::-1][:k]
    return [(f"{NOTE_NAMES[(lo_midi + i) % 12]}{(lo_midi + i) // 12 - 1}", round(float(db(ns[i])), 1))
            for i in order]


def cos(a: np.ndarray, b: np.ndarray) -> float:
    d = np.linalg.norm(a) * np.linalg.norm(b)
    return float(np.dot(a.ravel(), b.ravel()) / d) if d > 0 else 0.0


# ---------- 照成品的做法拼接缝 ----------

def render(src: np.ndarray, start: float, t0: float, t1: float, xf: float, pad: float = PAD) -> np.ndarray:
    """直接调用成品脚本的 render_loop，返回整个文件（没有调响度）"""
    bs = bs_module()
    plan = {"start": start, "loop_start": t0, "loop_end": t1, "xfade": xf, "fade_in": 0.03}
    if pad != PAD:
        plan["seam_pad"] = pad
    x, meta = bs.render_loop(src, plan)
    assert abs(meta["loop_start"] - (t0 - start)) < 1e-3 and abs(meta["loop_end"] - (t1 - start)) < 1e-3
    return x


def heard(src: np.ndarray, start: float, t0: float, t1: float, xf: float,
          before: float = 8.0, after: float = 8.0, pad: float = PAD) -> np.ndarray:
    """播放器绕一圈时真正听到的声音：循环终点前 before 秒 + 跳回循环起点后 after 秒。
    第 before 秒就是循环点。"""
    x = render(src, start, t0, t1, xf, pad)
    i1, i0 = n(t1 - start), n(t0 - start)
    a = x[i1 - n(before):i1]
    b = x[i0:i0 + n(after)]
    assert len(a) == n(before) and len(b) == n(after), "循环点前后不够长"
    return np.concatenate([a, b])


def save_json(name: str, obj) -> Path:
    OUT.mkdir(parents=True, exist_ok=True)
    path = OUT / name
    path.write_text(json.dumps(obj, ensure_ascii=False, indent=1) + "\n", encoding="utf-8", newline="\n")
    return path


def load_json(name: str):
    return json.loads((OUT / name).read_text(encoding="utf-8"))
