"""分析员乙（和声 / 音高这条路）的公用函数：读原曲、色度图、低音色度、起音包络、10 毫秒音量曲线、近似 LUFS。

只读原曲，不写任何成品。中间数据写到 music_src/out/suno/song_c/，文件名都以 f2_ 开头。
三首原曲（biz_a、biz_b、biz_c）用的是同一套量法，这样第 8 题的表才可以横着比。

色度图的做法（把 FFT 的频点归到 12 个音级）：
- 先降到 12 kHz，再用三种窗长各做一次 STFT，每 20 毫秒一帧：
  低音区 62–250 Hz 用 4096 点窗（341 毫秒，分得清半音），
  中音区 250–1000 Hz 用 2048 点窗，高音区 1000–4000 Hz 用 1024 点窗（时间更准）。
- 每个频点按它离最近的半音有多远加权（cos²），再加到对应的音级上。
- 调音偏差（比 A=440 高或低多少音分）先量出来再用，免得能量漏到隔壁的音级。
"""
import json
import warnings
from pathlib import Path

import numpy as np
from scipy import signal
from scipy.io import wavfile

ROOT = Path(__file__).resolve().parents[4]
SRC_DIR = ROOT / "music_src" / "out" / "suno"
OUT = SRC_DIR / "song_c"
SR = 48000
NOTE = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"]

CH_SR = 12000          # 色度图用的采样率
CH_HOP = 240           # 20 毫秒一帧
ON_HOP = 240           # 起音包络：48 kHz 下 5 毫秒一帧
ON_FFT = 1024


def rel(p: Path) -> str:
    """只显示相对项目根目录的路径"""
    return str(Path(p).resolve().relative_to(ROOT)).replace("\\", "/")


def _read_wav(path: Path) -> tuple:
    """读 WAV。Suno 的文件里带一段说明信息（不是声音），scipy 会为它出一句提醒，这里不显示。"""
    with warnings.catch_warnings():
        warnings.simplefilter("ignore", wavfile.WavFileWarning)
        return wavfile.read(path)


def load(key: str) -> np.ndarray:
    """读原曲（<key>_src.wav）或已有的无损成品（<key>.wav），转成 -1～1 的浮点双声道。只读。"""
    path = SRC_DIR / (key if key.endswith(".wav") else f"{key}_src.wav")
    sr, data = _read_wav(path)
    assert sr == SR and data.dtype == np.int16 and data.ndim == 2 and data.shape[1] == 2, f"{path.name}: 格式不对"
    return data.astype(np.float64) / 32768.0


def load_int16(key: str) -> np.ndarray:
    """原样的 16 位整数（用来看最后一个采样、直流偏移）"""
    sr, data = _read_wav(SRC_DIR / f"{key}_src.wav")
    return data


def write_json(name: str, obj) -> Path:
    OUT.mkdir(parents=True, exist_ok=True)
    p = OUT / name
    p.write_text(json.dumps(obj, ensure_ascii=False, indent=1) + "\n", encoding="utf-8", newline="\n")
    return p


def read_json(name: str):
    return json.loads((OUT / name).read_text(encoding="utf-8"))


def db_pow(p) -> np.ndarray:
    return 10.0 * np.log10(np.maximum(p, 1e-12))


def db_amp(a) -> np.ndarray:
    return 20.0 * np.log10(np.maximum(a, 1e-6))


# ---------- 音量曲线 ----------

def level_curve(x: np.ndarray, step: float = 0.01) -> tuple:
    """每 step 秒一格的 RMS（dBFS，两个声道一起算）和峰值（dBFS）。返回 (每格起点的时间, rms_db, peak_db)。"""
    k = int(round(step * SR))
    nfr = len(x) // k
    seg = x[:nfr * k].reshape(nfr, k, -1)
    rms = db_pow(np.mean(seg ** 2, axis=(1, 2)))
    peak = db_amp(np.max(np.abs(seg), axis=(1, 2)))
    return np.arange(nfr) * step, rms, peak


def rms_db(x: np.ndarray, t0: float, t1: float) -> float:
    """[t0, t1) 这一段的 RMS（dBFS）。超出文件的部分不算。"""
    a, b = max(0, int(round(t0 * SR))), min(len(x), int(round(t1 * SR)))
    if b <= a:
        return float("-inf")
    return float(db_pow(np.mean(x[a:b] ** 2)))


# ---------- 响度（照 BS.1770 的做法自己算，不用 ffmpeg）----------

_K_B1, _K_A1 = [1.53512485958697, -2.69169618940638, 1.19839281085285], [1.0, -1.69065929318241, 0.73248077421585]
_K_B2, _K_A2 = [1.0, -2.0, 1.0], [1.0, -1.99004745483398, 0.99007225036621]


def k_weight(x: np.ndarray) -> np.ndarray:
    """K 加权（48 kHz 的标准系数）：高频稍微抬一点，低频切掉。"""
    y = signal.lfilter(_K_B1, _K_A1, x, axis=0)
    return signal.lfilter(_K_B2, _K_A2, y, axis=0)


def _block_loudness(xk: np.ndarray, win: float, hop: float) -> tuple:
    """K 加权以后，每 win 秒一块（每 hop 秒挪一次）的响度。返回 (每块中心时间, LUFS)。"""
    w, h = int(round(win * SR)), int(round(hop * SR))
    p = np.sum(xk ** 2, axis=1)                    # 两个声道的功率相加
    c = np.concatenate([[0.0], np.cumsum(p)])
    starts = np.arange(0, len(p) - w + 1, h)
    ms = (c[starts + w] - c[starts]) / w
    return (starts + w / 2) / SR, -0.691 + db_pow(ms)


def lufs_integrated(x: np.ndarray) -> float:
    """整体响度（近似 LUFS）：400 毫秒一块、重叠 75%，先去掉 -70 以下的，再去掉比平均低 10 以上的。"""
    _, l = _block_loudness(k_weight(x), 0.4, 0.1)
    p = 10 ** ((l + 0.691) / 10)
    keep = l > -70.0
    if not keep.any():
        return float("-inf")
    thr = -0.691 + db_pow(np.mean(p[keep])) - 10.0
    keep &= l > thr
    return float(-0.691 + db_pow(np.mean(p[keep])))


def short_term(x: np.ndarray, win: float = 3.0, hop: float = 0.1) -> tuple:
    """短时响度（3 秒一块）。返回 (中心时间, LUFS)。"""
    return _block_loudness(k_weight(x), win, hop)


def loudness_range(x: np.ndarray) -> dict:
    """动态范围：短时响度（3 秒）去掉 -70 以下、再去掉比平均低 20 以上的，取 10% 和 95% 分位的差（EBU 3342 的做法）。"""
    _, l = short_term(x)
    p = 10 ** ((l + 0.691) / 10)
    keep = l > -70.0
    thr = -0.691 + db_pow(np.mean(p[keep])) - 20.0
    keep &= l > thr
    lo, hi = np.percentile(l[keep], [10, 95])
    return {"p10": float(lo), "p95": float(hi), "lra": float(hi - lo), "max_short": float(l.max())}


def true_peak_db(x: np.ndarray) -> float:
    """4 倍过采样以后的峰值（近似真峰值，dBTP）。"""
    y = signal.resample_poly(x, 4, 1, axis=0)
    return float(db_amp(np.max(np.abs(y))))


# ---------- 频谱 ----------

def stft_mag(y: np.ndarray, sr: int, n_fft: int, hop: int) -> tuple:
    """幅度谱。返回 (S[帧, 频点], 每帧中心时间, 各频点的频率)。"""
    f, t, z = signal.stft(y, fs=sr, window="hann", nperseg=n_fft, noverlap=n_fft - hop,
                          boundary="zeros", padded=True)
    return np.abs(z).T, t, f


def estimate_tuning(mono: np.ndarray) -> dict:
    """调音偏差：在 200–2000 Hz 找频谱的尖峰，用抛物线插值求出准确的频率，看它们离最近的半音平均偏多少音分。"""
    y = signal.resample_poly(mono, 1, 4)
    S, t, f = stft_mag(y, CH_SR, 4096, 1024)
    sel = np.where((f >= 200) & (f <= 2000))[0]
    devs, wts = [], []
    for row in S:
        seg = row[sel[0] - 1:sel[-1] + 2]
        pk = signal.argrelmax(seg)[0]
        pk = pk[(pk > 0) & (pk < len(seg) - 1)]
        if len(pk) == 0:
            continue
        thr = seg.max() * 0.1
        pk = pk[seg[pk] > thr]
        a, b, c = np.log(seg[pk - 1] + 1e-12), np.log(seg[pk] + 1e-12), np.log(seg[pk + 1] + 1e-12)
        off = 0.5 * (a - c) / (a - 2 * b + c)
        freq = (sel[0] - 1 + pk + off) * (CH_SR / 4096)
        midi = 69 + 12 * np.log2(freq / 440.0)
        devs.append(midi - np.round(midi))
        wts.append(seg[pk] ** 2)
    devs, wts = np.concatenate(devs), np.concatenate(wts)
    # 偏差是绕圈的量（-0.5 和 +0.5 是同一个地方），用圆上的平均
    z = np.sum(wts * np.exp(2j * np.pi * devs))
    return {"cents": float(np.angle(z) / (2 * np.pi) * 100), "sharpness": float(np.abs(z) / np.sum(wts)),
            "n_peaks": int(len(devs))}


def chroma_features(mono: np.ndarray, tuning_cents: float = 0.0) -> dict:
    """色度图（12 个音级的能量随时间变化），20 毫秒一帧。
    返回 {'t', 'chroma'（250–4000 Hz 的中高音区）, 'bass'（62–250 Hz）, 'full'（两者相加）}。"""
    y = signal.resample_poly(mono, 1, 4)
    a4 = 440.0 * 2 ** (tuning_cents / 1200.0)
    parts = {}
    for name, n_fft, fmin, fmax in (("low", 4096, 62.0, 250.0), ("mid", 2048, 250.0, 1000.0), ("high", 1024, 1000.0, 4000.0)):
        S, t, f = stft_mag(y, CH_SR, n_fft, CH_HOP)
        P = S ** 2
        sel = (f >= fmin) & (f < fmax)
        midi = 69 + 12 * np.log2(f[sel] / a4)
        pc = np.mod(np.round(midi).astype(int), 12)
        w = np.cos(np.pi * (midi - np.round(midi))) ** 2
        out = np.zeros((P.shape[0], 12))
        Ps = P[:, sel]
        for c in range(12):
            m = pc == c
            if m.any():
                out[:, c] = (Ps[:, m] * w[m]).sum(axis=1)
        parts[name] = (t, out)
    nfr = min(len(v[0]) for v in parts.values())
    t = parts["low"][0][:nfr]
    # scipy 的 stft 已经按窗的大小归一过（同样响的正弦波，三种窗长量出来一样高），三段可以直接相加
    bass = parts["low"][1][:nfr]
    mid = parts["mid"][1][:nfr]
    high = parts["high"][1][:nfr]
    return {"t": t, "chroma": mid + high, "bass": bass, "full": mid + high + bass}


def onset_envelopes(mono: np.ndarray) -> dict:
    """起音包络（对数频谱通量），5 毫秒一帧。返回 {'t', 'all', 'low'（<200 Hz）, 'mid'（200–2500）, 'high'（>2500）}。
    包络的峰和真正的起音差几毫秒（窗有 21 毫秒长），差多少在 s09_selfcheck.py 里用已知时间的人造音校过。"""
    S, t, f = stft_mag(mono, SR, ON_FFT, ON_HOP)
    L = np.log1p(100.0 * S)
    d = np.maximum(np.diff(L, axis=0, prepend=L[:1]), 0.0)
    out = {"t": t, "all": d.sum(axis=1)}
    for name, lo, hi in (("low", 0, 200), ("mid", 200, 2500), ("high", 2500, 20000)):
        m = (f >= lo) & (f < hi)
        out[name] = d[:, m].sum(axis=1)
    return out


def spectral_frames(mono: np.ndarray) -> dict:
    """每 10 毫秒一帧的频谱统计（48 kHz、2048 点窗）：
    'pow' 总功率，'fpow' 频率×功率的和（两者相除就是频谱重心），'low' <200 Hz 的功率，'lowmid' 200–2500，'high' >2500 Hz 的功率，
    'bands' 24 个对数频段（50 Hz–16 kHz）的功率。"""
    S, t, f = stft_mag(mono, SR, 2048, 480)
    P = S ** 2
    edges = np.geomspace(50.0, 16000.0, 25)
    bands = np.zeros((P.shape[0], 24))
    for i in range(24):
        m = (f >= edges[i]) & (f < edges[i + 1])
        bands[:, i] = P[:, m].sum(axis=1)
    return {"t": t, "pow": P.sum(axis=1), "fpow": (P * f[None, :]).sum(axis=1),
            "low": P[:, f < 200].sum(axis=1), "lowmid": P[:, (f >= 200) & (f < 2500)].sum(axis=1),
            "high": P[:, f >= 2500].sum(axis=1), "bands": bands, "edges": edges}


def centroid_in(sp: dict, t0: float, t1: float) -> float:
    """[t0, t1) 的频谱重心（Hz，按能量加权：响的地方算得多）。"""
    sel = (sp["t"] >= t0) & (sp["t"] < t1)
    return float(sp["fpow"][sel].sum() / max(sp["pow"][sel].sum(), 1e-18))


def share_in(sp: dict, name: str, t0: float, t1: float) -> float:
    """[t0, t1) 里某个频段占总能量的比例。"""
    sel = (sp["t"] >= t0) & (sp["t"] < t1)
    return float(sp[name][sel].sum() / max(sp["pow"][sel].sum(), 1e-18))


def kw_loudness(xk: np.ndarray, t0: float, t1: float) -> float:
    """[t0, t1) 的 K 加权响度（不做门限，单位和 LUFS 一样）。xk 是 k_weight() 处理过的信号。"""
    a, b = max(0, int(round(t0 * SR))), min(len(xk), int(round(t1 * SR)))
    if b <= a:
        return float("-inf")
    return float(-0.691 + db_pow(np.sum(np.mean(xk[a:b] ** 2, axis=0))))


def hpss_frames(mono: np.ndarray) -> dict:
    """把频谱分成「横着的」（有音高、拖得长的声音：旋律、和弦）和「竖着的」（一下子就过去的声音：打击乐、拨弦的那一下）。
    做法是常见的中值滤波法：24 kHz、2048 点窗、每 21 毫秒一帧；沿时间方向取 31 帧（0.66 秒）的中值得到「横」，
    沿频率方向取 31 个频点（363 Hz）的中值得到「竖」，再按两者的比例分能量。
    返回每帧的 {'t', 'total', 'perc'（竖的能量）, 'perc_low'（<200 Hz 里竖的能量）, 'perc_high'（>2500 Hz 里竖的能量）}。"""
    from scipy.ndimage import median_filter
    y = signal.resample_poly(mono, 1, 2)
    S, t, f = stft_mag(y, SR // 2, 2048, 512)
    H = median_filter(S, size=(31, 1), mode="nearest")
    P = median_filter(S, size=(1, 31), mode="nearest")
    mask = P ** 2 / (H ** 2 + P ** 2 + 1e-20)
    E = S ** 2
    Ep = mask * E
    return {"t": t, "total": E.sum(axis=1), "perc": Ep.sum(axis=1),
            "perc_low": Ep[:, f < 200].sum(axis=1), "perc_high": Ep[:, f >= 2500].sum(axis=1)}


TRIADS = [(f"{NOTE[r]}{q}", [(r + i) % 12 for i in iv]) for q, iv in (("", (0, 4, 7)), ("m", (0, 3, 7))) for r in range(12)]


def chord_guess(c: np.ndarray, bass: np.ndarray = None) -> tuple:
    """最像哪个三和弦（24 个大、小三和弦里挑）。c 是这一段的平均色度；给了 bass 的话，根音和低音一样的和弦加一点分。
    返回 (和弦名, 分数, 第二名的和弦名, 第二名的分数)。只是粗略的猜测：五声音阶的旋律常常没有完整的三和弦。"""
    v = np.sqrt(c / max(c.sum(), 1e-18))
    b = None if bass is None else bass / max(bass.sum(), 1e-18)
    rows = []
    for i, (name, pcs) in enumerate(TRIADS):
        tpl = np.zeros(12)
        tpl[pcs] = 1.0 / np.sqrt(3)
        s = float(v @ tpl)
        if b is not None:
            s += 0.3 * float(b[pcs[0]])
        rows.append((s, name))
    rows.sort(reverse=True)
    return rows[0][1], rows[0][0], rows[1][1], rows[1][0]


def band_env(mono: np.ndarray, lo: float, hi: float, smooth_ms: float = 10.0, step: int = 48) -> np.ndarray:
    """某个频段的功率包络（时域带通 → 平方 → 平滑），每 step 个采样取一个点（默认 1 毫秒）。零相位，不带延迟。"""
    if lo <= 0:
        sos = signal.butter(4, hi, btype="lowpass", fs=SR, output="sos")
    else:
        sos = signal.butter(4, [lo, hi], btype="bandpass", fs=SR, output="sos")
    y = signal.sosfiltfilt(sos, mono)
    m = max(3, int(round(smooth_ms * 1e-3 * SR)) | 1)
    w = np.hanning(m + 2)[1:-1]
    p = signal.fftconvolve(y * y, w / w.sum(), mode="same")
    return np.maximum(p[::step], 0.0)


def pick_peaks(env: np.ndarray, t: np.ndarray, min_gap: float = 0.06, k: float = 1.5, win: float = 1.0) -> tuple:
    """在起音包络上挑峰：是前后 min_gap 秒里最高的，而且比附近 ±win 秒的中位数高出 k 倍「附近的平均」。
    返回 (时间, 强度)。三首曲子用同一个门限，所以每秒起音数可以互相比。"""
    dt = float(t[1] - t[0])
    order = max(1, int(round(min_gap / dt)))
    pk = signal.argrelmax(env, order=order)[0]
    half = int(round(win / dt))
    from scipy.ndimage import median_filter, uniform_filter1d
    med = median_filter(env, size=2 * half + 1, mode="nearest")
    mean = uniform_filter1d(env, size=2 * half + 1, mode="nearest")
    keep = env[pk] > med[pk] + k * mean[pk]
    return t[pk[keep]], env[pk[keep]]


def mean_in(t: np.ndarray, m: np.ndarray, t0: float, t1: float) -> np.ndarray:
    """帧特征 m 在 [t0, t1) 里的平均。"""
    sel = (t >= t0) & (t < t1)
    if not sel.any():
        return np.zeros(m.shape[1:]) if m.ndim > 1 else 0.0
    return m[sel].mean(axis=0)


def cosine(u: np.ndarray, v: np.ndarray) -> float:
    nu, nv = np.linalg.norm(u), np.linalg.norm(v)
    return float(u @ v / (nu * nv)) if nu > 0 and nv > 0 else 0.0


_FEAT_CACHE = {}


def features(key: str) -> dict:
    """一首曲子的全部特征（同一次运行里只算一遍）。"""
    if key in _FEAT_CACHE:
        return _FEAT_CACHE[key]
    x = load(key)
    mono = x.mean(axis=1)
    tun = estimate_tuning(mono)
    ch = chroma_features(mono, tun["cents"])
    on = onset_envelopes(mono)
    F = {"x": x, "mono": mono, "dur": len(x) / SR, "tuning": tun, "ch": ch, "on": on}
    _FEAT_CACHE[key] = F
    return F


def onset_times(on: dict, name: str = "all", k: float = 1.0) -> tuple:
    """起音的时间（用抛物线插值到比一帧更细）和强度。
    挑法：是前后 50 毫秒里最高的，而且比附近 ±1 秒的中位数高出 (1+k) 倍。三首曲子都用这一个门限。"""
    from scipy.ndimage import median_filter
    env, t = on[name], on["t"]
    dt = float(t[1] - t[0])
    pk = signal.argrelmax(env, order=max(1, int(round(0.05 / dt))))[0]
    pk = pk[(pk > 0) & (pk < len(env) - 1)]
    med = median_filter(env, size=int(round(2.0 / dt)) | 1, mode="nearest")
    pk = pk[env[pk] > med[pk] * (1 + k) + 1e-9]
    y0, y1, y2 = env[pk - 1], env[pk], env[pk + 1]
    den = y0 - 2 * y1 + y2
    off = np.where(den != 0, 0.5 * (y0 - y2) / np.where(den != 0, den, 1), 0.0)
    return (pk + off) * dt, env[pk]


def final_grid() -> dict:
    """biz_c 的小节格子（s02_grid.py 写的 f2_final_grid.json）。"""
    return read_json("f2_final_grid.json")


GRIDS_AB = {"biz_a": (0.03, 2.4), "biz_b": (0.50, 2.3759)}      # 任务卡里给的 A、B 的格子（第 0 条小节线, 一小节秒数）


def grid_of(key: str) -> tuple:
    """(第 0 条小节线, 一小节多少秒)。A、B 用任务卡里给的，C 用自己量的。"""
    if key in GRIDS_AB:
        return GRIDS_AB[key]
    g = final_grid()
    return g["bar0"], g["bar"]
