"""分析员乙的公用函数：读原曲、小节线、逐帧特征。

量法以「乐句结构」为主，所以这里的特征都能按小节 / 按拍汇总：
- 音量：整体和低（40–200 Hz）/ 中（200–2000 Hz）/ 高（2000–16000 Hz）三个频段的功率，10 ms 一帧。
- 亮度：频谱重心（Hz），10 ms 一帧。
- 起音：对数幅度谱的正向差分（频谱通量），全频段和低频段各一条，5 ms 一帧。
- 和弦：chroma（12 个音级），全频段（55–2000 Hz）和低音（40–260 Hz）各一套，20 ms 一帧。

原曲只读，不写。所有输出都放在 music_src/out/suno/loop_a/f2/（不进仓库）。
"""
import json
from pathlib import Path

import numpy as np
from scipy import signal
from scipy.io import wavfile

ROOT = Path(__file__).resolve().parents[4]
SRC = ROOT / "music_src" / "out" / "suno" / "biz_a_src.wav"
OUT = ROOT / "music_src" / "out" / "suno" / "loop_a" / "f2"

SR = 48000
BAR = 2.4            # 一小节的秒数（100 BPM，4/4）
BEAT = 0.6
GRID0 = 0.03         # 第 0 条小节线
SEAM_PAD = 0.25      # 和 build_suno.py 一致
START = 0.85         # 成品从原曲的这里开始放
NOTE_NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"]
FEATURES_VERSION = 2  # features.npz 的算法版本；改了 compute_features 就加 1，旧缓存会自动重算


def ensure_out() -> Path:
    OUT.mkdir(parents=True, exist_ok=True)
    return OUT


def load_stereo() -> np.ndarray:
    """读原曲 → float64 双声道（-1～1）。和 build_suno.py 的 load 一样的换算。"""
    sr, data = wavfile.read(SRC)
    assert sr == SR and data.dtype == np.int16 and data.ndim == 2 and data.shape[1] == 2
    return data.astype(np.float64) / 32768.0


def n(t: float) -> int:
    """秒 → 采样点（和 build_suno.py 一样的取整）"""
    return int(round(t * SR))


def bar_time(k: int) -> float:
    """第 k 条小节线的名义时间"""
    return GRID0 + k * BAR


def db10(p) -> np.ndarray:
    """功率 → dB"""
    return 10.0 * np.log10(np.maximum(p, 1e-14))


def rms_db(x: np.ndarray) -> float:
    """一段声音的 RMS（dBFS）。双声道按两个声道的平均功率算。"""
    if len(x) == 0:
        return -140.0
    return float(db10(np.mean(np.square(x))))


def stft_power(mono: np.ndarray, n_fft: int, hop: int) -> tuple:
    """功率谱。第 k 帧的中心在 k*hop 个采样点处。返回 (P[帧, 频点], 帧时间, 频率)。"""
    win = signal.get_window("hann", n_fft, fftbins=True)
    pad = n_fft // 2
    xp = np.concatenate([np.zeros(pad), mono, np.zeros(pad)])
    n_frames = 1 + (len(xp) - n_fft) // hop
    idx = np.arange(n_fft)[None, :] + (np.arange(n_frames) * hop)[:, None]
    # 分块做，省内存
    out = np.empty((n_frames, n_fft // 2 + 1), dtype=np.float32)
    step = 2000
    for a in range(0, n_frames, step):
        seg = xp[idx[a:a + step]] * win[None, :]
        out[a:a + step] = (np.abs(np.fft.rfft(seg, axis=1)) ** 2).astype(np.float32)
    # 归一：让满幅正弦波的峰值功率约为 1（方便换成 dBFS）
    out /= (win.sum() / 2.0) ** 2
    times = np.arange(n_frames) * hop / SR
    freqs = np.fft.rfftfreq(n_fft, 1.0 / SR)
    return out, times, freqs


def estimate_tuning(P: np.ndarray, freqs: np.ndarray) -> float:
    """估计整首歌比 A=440 偏了多少音分（用 100–1500 Hz 里最强的谱峰）。"""
    sel = (freqs >= 100) & (freqs <= 1500)
    f = freqs[sel]
    devs, wts = [], []
    for row in P[::5, sel]:
        k = int(np.argmax(row))
        if 1 <= k < len(row) - 1 and row[k] > 1e-7:
            # 抛物线插值，求更准的峰值频率
            a, b, c = np.log(row[k - 1] + 1e-20), np.log(row[k] + 1e-20), np.log(row[k + 1] + 1e-20)
            d = 0.5 * (a - c) / (a - 2 * b + c) if (a - 2 * b + c) != 0 else 0.0
            fp = f[k] + d * (f[1] - f[0])
            midi = 69 + 12 * np.log2(fp / 440.0)
            devs.append((midi - np.round(midi)) * 100.0)
            wts.append(row[k])
    devs, wts = np.array(devs), np.array(wts)
    # 音分偏差是绕圈的量，用圆平均
    ang = devs / 100.0 * 2 * np.pi
    mean = np.angle(np.sum(np.sqrt(wts) * np.exp(1j * ang)))
    return float(mean / (2 * np.pi) * 100.0)


def chroma_from_power(P: np.ndarray, freqs: np.ndarray, lo: float, hi: float, tuning_cents: float) -> np.ndarray:
    """把功率谱按音分映射到 12 个音级。每个频点按离最近半音的远近加权（离得远的权重小）。"""
    sel = (freqs >= lo) & (freqs <= hi)
    f = freqs[sel]
    midi = 69 + 12 * np.log2(f / 440.0) - tuning_cents / 100.0
    pc = np.mod(np.round(midi).astype(int), 12)
    w = np.cos(np.pi * (midi - np.round(midi))) ** 2          # 正中是 1，两个半音正中间是 0
    M = np.zeros((12, len(f)), dtype=np.float32)
    M[pc, np.arange(len(f))] = w
    return P[:, sel] @ M.T


def compute_features(force: bool = False) -> dict:
    """算出全部逐帧特征，并缓存到输出文件夹（features.npz）。"""
    cache = ensure_out() / "features.npz"
    if cache.exists() and not force:
        z = np.load(cache)
        # 缓存是旧算法算的就重算（比如频段音量的归一方式改过）
        if "version" in z.files and int(z["version"]) == FEATURES_VERSION:
            return {k: z[k] for k in z.files}
    st = load_stereo()
    mono = st.mean(axis=1)

    # 1) 音量和亮度：2048 点窗（43 ms），10 ms 一帧
    #    stft_power 的归一方式下，把一段频率的功率加起来会比真正的均方值大 3 倍（Hann 窗），
    #    所以乘 1/3，换成 dB 以后就是平常说的 RMS dBFS，和直接在波形上量的数对得上。
    P, t10, f = stft_power(mono, 2048, 480)
    k = 1.0 / 3.0
    tot = k * P[:, (f >= 30) & (f <= 16000)].sum(axis=1)
    low = k * P[:, (f >= 40) & (f < 200)].sum(axis=1)
    mid = k * P[:, (f >= 200) & (f < 2000)].sum(axis=1)
    high = k * P[:, (f >= 2000) & (f <= 16000)].sum(axis=1)
    sub = k * P[:, (f >= 40) & (f < 110)].sum(axis=1)         # 最低的一段：低音乐器和大鼓
    air = k * P[:, (f >= 6000) & (f <= 16000)].sum(axis=1)    # 最高的一段：镲、沙锤一类
    cen_sel = (f >= 60) & (f <= 12000)
    centroid = (P[:, cen_sel] @ f[cen_sel]) / np.maximum(P[:, cen_sel].sum(axis=1), 1e-14)
    # 24 个对数频段（dB），当作「音色」特征
    edges = np.geomspace(50, 14000, 25)
    timbre = np.stack([db10(P[:, (f >= a) & (f < b)].sum(axis=1)) for a, b in zip(edges[:-1], edges[1:])], axis=1)
    del P

    # 2) 起音：1024 点窗（21 ms），5 ms 一帧，对数幅度的正向差分
    P2, t5, f2 = stft_power(mono, 1024, 240)
    L = np.log1p(1e4 * np.sqrt(P2))
    d = np.maximum(np.diff(L, axis=0, prepend=L[:1]), 0.0)
    flux_all = d[:, (f2 >= 60) & (f2 <= 12000)].sum(axis=1)
    flux_low = d[:, (f2 >= 40) & (f2 < 200)].sum(axis=1)
    flux_high = d[:, (f2 >= 4000) & (f2 <= 14000)].sum(axis=1)
    del P2, L, d

    # 3) chroma：16384 点窗（0.34 秒，分辨率 2.9 Hz），20 ms 一帧；只留 2100 Hz 以下
    P3, t20, f3 = stft_power(mono, 16384, 960)
    keep = f3 <= 2100
    P3, f3 = P3[:, keep], f3[keep]
    tuning = estimate_tuning(P3, f3)
    chroma = chroma_from_power(P3, f3, 55, 2000, tuning)
    chroma_bass = chroma_from_power(P3, f3, 40, 260, tuning)
    del P3

    feats = {"t10": t10, "tot": tot, "low": low, "mid": mid, "high": high, "sub": sub, "air": air,
             "centroid": centroid, "timbre": timbre,
             "t5": t5, "flux_all": flux_all, "flux_low": flux_low, "flux_high": flux_high,
             "t20": t20, "chroma": chroma, "chroma_bass": chroma_bass, "tuning": np.array(tuning),
             "version": np.array(FEATURES_VERSION)}
    np.savez_compressed(cache, **feats)
    return feats


def mean_in(times: np.ndarray, values: np.ndarray, a: float, b: float):
    """[a, b) 这一段时间里的平均值（按帧中心算）"""
    i0, i1 = np.searchsorted(times, [a, b])
    if i1 <= i0:
        i1 = min(i0 + 1, len(times))
    return values[i0:i1].mean(axis=0)


def pick_onsets(times: np.ndarray, flux: np.ndarray, min_gap: float = 0.07, k: float = 1.6) -> np.ndarray:
    """挑起音：比前后 0.5 秒的中位数高出 k 倍标准差、又是局部最高的帧。返回起音的帧下标。"""
    hop = float(times[1] - times[0])
    w = int(round(0.5 / hop))
    med = signal.medfilt(flux, 2 * w + 1)
    # 局部的起伏大小（用绝对偏差的滑动平均代替标准差，稳一些）
    dev = signal.fftconvolve(np.abs(flux - med), np.ones(2 * w + 1) / (2 * w + 1), mode="same")
    thr = med + k * dev + 0.02 * np.percentile(flux, 99)
    gap = max(1, int(round(min_gap / hop)))
    peaks, _ = signal.find_peaks(flux, distance=gap)
    return peaks[flux[peaks] > thr[peaks]]


def write_json(name: str, obj) -> Path:
    path = ensure_out() / name
    path.write_text(json.dumps(obj, ensure_ascii=False, indent=2) + "\n", encoding="utf-8", newline="\n")
    return path


def read_json(name: str):
    return json.loads((OUT / name).read_text(encoding="utf-8"))
