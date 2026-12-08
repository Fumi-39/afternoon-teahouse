"""核对员的公用函数（营业曲 C）。

只读原曲和已有的成品，不写任何成品文件；所有剪法都在内存里做。
量法故意和两位分析员不一样：
  - 起音：不用频谱通量，直接在时间上比「这一刻之后的能量 ÷ 这一刻之前的能量」（下面叫「台阶曲线」）。
  - 小节长度：把台阶曲线按试探的周期折叠（epoch folding），再加「隔很多小节自己和自己对」的长距离相关。
  - 音高：用一组固定在各个半音频率上的正弦去投影（不是 FFT 色度），低音另用自相关量基频。
"""
from pathlib import Path

import numpy as np
from scipy import signal
from scipy.io import wavfile

ROOT = Path(__file__).resolve().parents[4]
SUNO = ROOT / "music_src" / "out" / "suno"
OUT = SUNO / "song_c"
SR = 48000
NOTE = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"]

# 已知的格子（任务书给的）
GRID_A = (0.03, 2.4000)
GRID_B = (0.50, 2.3759)


def load(name: str) -> np.ndarray:
    """读 music_src/out/suno/<name>.wav，转成 -1～1 的浮点双声道"""
    sr, d = wavfile.read(SUNO / f"{name}.wav")
    assert sr == SR and d.dtype == np.int16 and d.ndim == 2 and d.shape[1] == 2, name
    return d.astype(np.float64) / 32768.0


def n(t: float) -> int:
    return int(round(t * SR))


def pdb(p) -> np.ndarray:
    """功率 → dB"""
    return 10.0 * np.log10(np.maximum(p, 1e-20))


def level(x: np.ndarray) -> float:
    """一段声音的音量（两个声道所有采样点的均方），dBFS"""
    return float(pdb(np.mean(np.square(x)))) if len(x) else -200.0


def peak_db(x: np.ndarray) -> float:
    return float(pdb(np.max(np.square(x)))) if len(x) else -200.0


def blocks(x: np.ndarray, t0: float, t1: float, step: float) -> tuple:
    """[t0, t1) 里每 step 秒一格、互不重叠的音量。返回（每格起点的时间，dBFS）"""
    m = n(step)
    a = n(t0)
    count = max(0, (min(n(t1), len(x)) - a) // m)
    seg = x[a:a + count * m]
    p = np.mean(np.square(seg).reshape(count, m, -1), axis=(1, 2)) if count else np.zeros(0)
    return t0 + np.arange(count) * step, pdb(p)


def sos_filter(x: np.ndarray, kind: str, freq, order: int = 4) -> np.ndarray:
    """零相位滤波（前后各滤一遍，不会把时间挪动）"""
    sos = signal.butter(order, freq, kind, fs=SR, output="sos")
    return signal.sosfiltfilt(sos, x, axis=0)


def band(x: np.ndarray, lo: float | None, hi: float | None, order: int = 4) -> np.ndarray:
    if lo and hi:
        return sos_filter(x, "bandpass", [lo, hi], order)
    if lo:
        return sos_filter(x, "highpass", lo, order)
    return sos_filter(x, "lowpass", hi, order)


def step_curve(x: np.ndarray, before: float = 0.030, after: float = 0.015, hop: float = 0.001,
               floor_db: float = -66.0) -> np.ndarray:
    """台阶曲线：每 hop 秒一个点，值 = 这一刻之后 after 秒的平均功率 ÷ 之前 before 秒的平均功率（dB），只留变响的。

    一个突然冒出来的音，这条曲线的峰正好在它开始的那一刻（再往后，「之前」的窗里就混进了响的部分，比值变小）。
    floor_db：两边都加上这么一点底噪，免得静音里的小变化被放大。
    返回的第 k 个点对应时间 k × hop。
    """
    p = np.mean(np.square(x), axis=1) if x.ndim == 2 else np.square(x)
    c = np.concatenate([[0.0], np.cumsum(p)])
    h, wb, wa = n(hop), n(before), n(after)
    idx = np.arange(0, len(p), h)
    lo = np.clip(idx - wb, 0, len(p))
    hi = np.clip(idx + wa, 0, len(p))
    pb = (c[idx] - c[lo]) / wb
    pa = (c[hi] - c[idx]) / wa
    fl = 10 ** (floor_db / 10)
    return np.maximum(10.0 * np.log10((pa + fl) / (pb + fl)), 0.0)


def peaks_of(curve: np.ndarray, hop: float, min_height: float, min_gap: float) -> tuple:
    """曲线上的峰（时间，高度）。用抛物线把峰的位置细化到比 hop 更细"""
    idx, props = signal.find_peaks(curve, height=min_height, distance=max(1, int(round(min_gap / hop))))
    t = []
    for i in idx:
        if 0 < i < len(curve) - 1:
            y0, y1, y2 = curve[i - 1], curve[i], curve[i + 1]
            d = y0 - 2 * y1 + y2
            t.append((i + (0.5 * (y0 - y2) / d if d < 0 else 0.0)) * hop)
        else:
            t.append(i * hop)
    return np.array(t), props["peak_heights"]


def strongest_near(curve: np.ndarray, hop: float, t: float, tol: float) -> tuple:
    """t 前后 tol 秒里曲线最高的地方（时间，高度），位置用抛物线细化"""
    a, b = max(0, int(round((t - tol) / hop))), min(len(curve), int(round((t + tol) / hop)) + 1)
    if b <= a:
        return t, 0.0
    i = a + int(np.argmax(curve[a:b]))
    off = 0.0
    if 0 < i < len(curve) - 1:
        y0, y1, y2 = curve[i - 1], curve[i], curve[i + 1]
        d = y0 - 2 * y1 + y2
        if d < 0:
            off = float(np.clip(0.5 * (y0 - y2) / d, -0.5, 0.5))
    return (i + off) * hop, float(curve[i])


# ---------------------------------------------------------------- 音高

def decimate_mono(x: np.ndarray, factor: int) -> np.ndarray:
    """合成单声道再降采样（resample_poly 自带抗混叠滤波）"""
    m = x.mean(axis=1) if x.ndim == 2 else x
    return signal.resample_poly(m, 1, factor)


def semitone_energy(seg: np.ndarray, sr: float, midi_lo: int = 36, midi_hi: int = 95, cents: float = 0.0) -> np.ndarray:
    """一段声音在各个半音频率上的能量：加汉宁窗以后，直接和那个频率的复正弦相乘求和（不是 FFT 的格子）。
    返回长度 midi_hi - midi_lo + 1 的数组。cents：整体把音高标准挪多少音分（量调音偏差时用）。"""
    m = np.arange(midi_lo, midi_hi + 1)
    f = 440.0 * 2 ** ((m - 69 + cents / 100.0) / 12.0)
    w = np.hanning(len(seg))
    t = np.arange(len(seg)) / sr
    e = np.exp(-2j * np.pi * np.outer(f, t))
    return np.abs(e @ (seg * w)) ** 2 / (np.sum(w) ** 2)


def pitch_classes(seg: np.ndarray, sr: float, midi_lo: int = 36, midi_hi: int = 95) -> np.ndarray:
    """12 个音级的能量占比（C=0 … B=11）"""
    pc = np.zeros(12)
    if len(seg) < 64:                 # 太短（比如已经到文件结尾了），量不了
        return pc
    e = semitone_energy(seg, sr, midi_lo, midi_hi)
    for i, m in enumerate(range(midi_lo, midi_hi + 1)):
        pc[m % 12] += e[i]
    s = pc.sum()
    return pc / s if s > 0 else pc


def top_classes(pc: np.ndarray, k: int = 3) -> str:
    order = np.argsort(pc)[::-1][:k]
    return " ".join(f"{NOTE[i]}{pc[i] * 100:.0f}%" for i in order)


def acf_pitch(seg: np.ndarray, sr: float, f_lo: float = 60.0, f_hi: float = 260.0) -> tuple:
    """自相关量基频。返回（频率 Hz，自相关的峰值 0～1）。量不出来返回 (0, 0)"""
    seg = seg - seg.mean()
    e = float(np.dot(seg, seg))
    if e <= 0 or len(seg) < int(sr / f_lo) * 3:
        return 0.0, 0.0
    lo, hi = int(sr / f_hi), int(np.ceil(sr / f_lo))
    r = np.array([np.dot(seg[:-k], seg[k:]) / np.sqrt(np.dot(seg[:-k], seg[:-k]) * np.dot(seg[k:], seg[k:]) + 1e-30)
                  for k in range(lo, hi + 1)])
    best = float(r.max())
    # 取「够高的峰」里滞后最短的一个，免得量低八度
    cand = [i for i in range(1, len(r) - 1) if r[i] >= r[i - 1] and r[i] >= r[i + 1] and r[i] >= 0.9 * best]
    if not cand:
        return 0.0, 0.0
    i = cand[0]
    d = r[i - 1] - 2 * r[i] + r[i + 1]
    off = 0.5 * (r[i - 1] - r[i + 1]) / d if d < 0 else 0.0
    return sr / (lo + i + off), float(r[i])


def hz_to_note(f: float) -> tuple:
    """频率 → （音名带八度，偏多少音分，音级 0～11）"""
    if f <= 0:
        return "–", 0.0, -1
    m = 69 + 12 * np.log2(f / 440.0)
    k = int(round(m))
    return f"{NOTE[k % 12]}{k // 12 - 1}", (m - k) * 100, k % 12


# ---------------------------------------------------------------- 响度（BS.1770，自己再写一遍）

_K_SHELF = ([1.53512485958697, -2.69169618940638, 1.19839281085285], [1.0, -1.69065929318241, 0.73248077421585])
_K_HP = ([1.0, -2.0, 1.0], [1.0, -1.99004745483398, 0.99007225036621])


def k_weight(x: np.ndarray) -> np.ndarray:
    y = signal.lfilter(*_K_SHELF, x, axis=0)
    return signal.lfilter(*_K_HP, y, axis=0)


def _block_power(y: np.ndarray, win: float, hop: float) -> np.ndarray:
    p = np.sum(np.square(y), axis=1)            # 左右声道相加（BS.1770 的做法）
    c = np.concatenate([[0.0], np.cumsum(p)])
    w, h = n(win), n(hop)
    starts = np.arange(0, len(p) - w + 1, h)
    return (c[starts + w] - c[starts]) / w


def lufs(x: np.ndarray) -> float:
    """整体响度（400 毫秒一块、重叠 75%，绝对门限 -70，相对门限 -10）"""
    z = _block_power(k_weight(x), 0.4, 0.1)
    l = -0.691 + pdb(z)
    z = z[l > -70.0]
    if not len(z):
        return -200.0
    rel = -0.691 + float(pdb(z.mean())) - 10.0
    z = z[(-0.691 + pdb(z)) > rel]
    return -0.691 + float(pdb(z.mean()))


def short_term(x: np.ndarray) -> np.ndarray:
    """3 秒短时响度，每 0.1 秒一个"""
    return -0.691 + pdb(_block_power(k_weight(x), 3.0, 0.1))


def true_peak(x: np.ndarray) -> float:
    """真峰值 dBTP（4 倍过采样）"""
    if not len(x):
        return -200.0
    y = signal.resample_poly(x, 4, 1, axis=0)
    return float(20 * np.log10(max(np.abs(y).max(), 1e-10)))


# ---------------------------------------------------------------- 在内存里照剪辑脚本的算法剪（不写文件）

def render(src: np.ndarray, start: float, end: float, fade_in: float, fade_out: float) -> np.ndarray:
    """和 build_suno.py 的 fade_edges 同一个公式，这里独立再写一遍（ck04 会拿 build_suno.render_song 对一次）"""
    x = src[n(start):n(end)].copy()
    mi, mo = n(fade_in), n(fade_out)
    if mi:
        x[:mi] *= (0.5 - 0.5 * np.cos(np.pi * np.arange(mi) / mi))[:, None]
    if mo:
        x[-mo:] *= (0.5 + 0.5 * np.cos(np.pi * (np.arange(mo) + 1) / mo))[:, None]
    return x


def fmt(v: float, nd: int = 1) -> str:
    return f"{v:.{nd}f}"
