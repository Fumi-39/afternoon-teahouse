"""分析员甲的公用函数：读原曲、短时频谱、分频段起音强度（频谱通量）、响度（按 BS.1770 自己实现）、色度、小工具。

所有脚本都只读原曲，不改任何已有文件。中间数据写到 music_src/out/suno/song_c/（文件名都以 f1_ 开头）。
"""
import json
from pathlib import Path

import numpy as np
from scipy import ndimage, signal
from scipy.io import wavfile

ROOT = Path(__file__).resolve().parents[4]
SRC_DIR = ROOT / "music_src" / "out" / "suno"
OUT = SRC_DIR / "song_c"
CACHE = OUT / "f1_cache"
SR = 48000

# 分析员甲建议的 C 的起点和「整首用完」时的终点（原曲秒数；理由见报告第 2、4 节）
C_START = 0.38
C_FADE_IN = 0.02
C_END_FULL = 121.00

# 起音分析用的参数：先降到 24 kHz，1024 点窗（42.7 ms），每 5 ms 一帧
ANA_SR = 24000
N_FFT = 1024
HOP = 120
FPS = ANA_SR / HOP            # 200 帧/秒
FLUX_LAG = 2                  # 和 2 帧（10 ms）之前比
# 频段（Hz）：低频（低音、鼓）/ 中低 / 中 / 高
BANDS = {"low": (30, 200), "lowmid": (200, 800), "mid": (800, 3000), "high": (3000, 11000)}


def rel(p: Path) -> str:
    """相对项目根目录的路径（报告里不写绝对路径）"""
    return str(Path(p).resolve().relative_to(ROOT)).replace("\\", "/")


def load_wav(path: Path) -> np.ndarray:
    """读 16 位双声道 WAV → float64（-1～1）。只读。"""
    sr, data = wavfile.read(path)
    assert sr == SR, f"{path.name}: 采样率 {sr}，应该是 {SR}"
    assert data.dtype == np.int16 and data.ndim == 2 and data.shape[1] == 2, f"{path.name}: 不是 16 位双声道"
    return data.astype(np.float64) / 32768.0


def load_src(key: str) -> np.ndarray:
    """读原曲 music_src/out/suno/<key>_src.wav"""
    return load_wav(SRC_DIR / f"{key}_src.wav")


def db_pow(p):
    """功率 → dB"""
    return 10.0 * np.log10(np.maximum(p, 1e-14))


def db_amp(a):
    """幅度 → dB"""
    return 20.0 * np.log10(np.maximum(np.abs(a), 1e-7))


def rms_db(x: np.ndarray, t0: float, t1: float) -> float:
    """[t0, t1) 这一段的 RMS（dBFS，两个声道一起算）。超出文件的部分不算。"""
    a, b = max(0, int(round(t0 * SR))), min(len(x), int(round(t1 * SR)))
    if b <= a:
        return float("nan")
    seg = x[a:b]
    return float(db_pow(np.mean(seg * seg)))


def level_curve(x: np.ndarray, t0: float, t1: float, step: float) -> list:
    """从 t0 到 t1 每 step 秒一个 RMS（dBFS）。返回 [(起点秒, dB), ...]"""
    out = []
    k = 0
    while t0 + k * step < t1 - 1e-9:
        a = t0 + k * step
        out.append((round(a, 4), rms_db(x, a, min(a + step, t1))))
        k += 1
    return out


# ───────────────────────── 短时频谱和起音强度 ─────────────────────────

def stft_mag(y: np.ndarray, sr: int, n_fft: int, hop: int) -> tuple:
    """幅度谱。第 i 帧的窗中心在 i*hop/sr 秒。返回 (S[帧, 频点], 帧时间, 频率)"""
    f, t, z = signal.stft(y, fs=sr, window="hann", nperseg=n_fft, noverlap=n_fft - hop,
                          boundary="zeros", padded=True)
    return np.abs(z).T.astype(np.float32), t, f


def onset_flux(mono: np.ndarray) -> dict:
    """分频段的起音强度曲线（频谱通量），200 帧/秒。

    做法：幅度谱 → 对数压缩 → 和 10 ms 之前那一帧（先在频率方向取 3 点最大值，抹掉颤音）比，
    只留变大的部分 → 在各频段里求和。每个频段再除以自己的 95% 分位，免得某一段压倒其他。
    返回 {"t": 帧时间, "low"/"lowmid"/"mid"/"high": 各段, "all": 四段相加, "raw_*": 没归一的}
    """
    y = signal.resample_poly(mono, 1, SR // ANA_SR)
    S, t, f = stft_mag(y, ANA_SR, N_FFT, HOP)
    L = np.log1p(1000.0 * S)
    ref = ndimage.maximum_filter1d(L, size=3, axis=1)
    d = np.zeros_like(L)
    d[FLUX_LAG:] = L[FLUX_LAG:] - ref[:-FLUX_LAG]
    d = np.maximum(d, 0.0)
    out = {"t": t}
    total = np.zeros(len(t))
    for name, (lo, hi) in BANDS.items():
        sel = (f >= lo) & (f < hi)
        e = d[:, sel].sum(axis=1).astype(np.float64)
        out["raw_" + name] = e
        pos = e[e > 0]
        scale = np.percentile(pos, 95) if len(pos) else 1.0
        out[name] = e / scale
        total += out[name]
    out["all"] = total
    return out


def pick_peaks(env: np.ndarray, fps: float, min_gap: float = 0.06, k: float = 1.5, floor: float = 0.0) -> np.ndarray:
    """在起音曲线上挑峰：是 ±min_gap 内的最大值，而且比附近 ±0.5 秒的平均高 k 倍、比 floor 高。
    返回峰所在的帧号。"""
    w = max(1, int(round(min_gap * fps)))
    mx = ndimage.maximum_filter1d(env, size=2 * w + 1, mode="nearest")
    half = int(round(0.5 * fps))
    avg = ndimage.uniform_filter1d(env, size=2 * half + 1, mode="nearest")
    idx = np.nonzero((env >= mx) & (env > k * avg) & (env > floor))[0]
    # 平顶的峰只留第一个
    keep = np.ones(len(idx), bool)
    keep[1:] = np.diff(idx) > w
    return idx[keep]


def refine_peak(env: np.ndarray, i: int) -> float:
    """用抛物线插值把峰的位置细化到帧以内。返回带小数的帧号"""
    if i <= 0 or i >= len(env) - 1:
        return float(i)
    a, b, c = env[i - 1], env[i], env[i + 1]
    den = a - 2 * b + c
    return float(i) if den >= 0 else float(i + 0.5 * (a - c) / den)


def time_env(mono: np.ndarray, lo: float = 0.0, hi: float = 0.0, smooth_ms: float = 5.0) -> np.ndarray:
    """时域的音量包络（另一种办法，用来核对）：可选带通 → 取绝对值 → 短平滑。1 ms 一个点（幅度）。"""
    y = mono
    if lo > 0 and hi > 0:
        sos = signal.butter(4, [lo, hi], btype="bandpass", fs=SR, output="sos")
        y = signal.sosfiltfilt(sos, mono)
    elif hi > 0:
        sos = signal.butter(4, hi, btype="lowpass", fs=SR, output="sos")
        y = signal.sosfiltfilt(sos, mono)
    elif lo > 0:
        sos = signal.butter(4, lo, btype="highpass", fs=SR, output="sos")
        y = signal.sosfiltfilt(sos, mono)
    m = max(3, int(round(smooth_ms * 1e-3 * SR)) | 1)
    w = np.hanning(m + 2)[1:-1]
    w /= w.sum()
    p = np.sqrt(np.maximum(signal.fftconvolve(y * y, w, mode="same"), 0.0))
    return p[::SR // 1000]


# ───────────────────────── 响度（BS.1770 / EBU R128） ─────────────────────────

# 48 kHz 的 K 加权滤波器系数（ITU-R BS.1770 里给的）
_K_SHELF = ([1.53512485958697, -2.69169618940638, 1.19839281085285], [1.0, -1.69065929318241, 0.73248077421585])
_K_HP = ([1.0, -2.0, 1.0], [1.0, -1.99004745483398, 0.99007225036621])


def k_weight(x: np.ndarray) -> np.ndarray:
    """K 加权（按声道）"""
    y = signal.lfilter(*_K_SHELF, x, axis=0)
    return signal.lfilter(*_K_HP, y, axis=0)


def _block_loudness(xk: np.ndarray, win: float, hop: float) -> np.ndarray:
    """K 加权以后的声音，按 win 秒一块、hop 秒一跳算每块的响度（LUFS）"""
    p = (xk * xk).sum(axis=1)                       # 两个声道的功率相加
    c = np.concatenate([[0.0], np.cumsum(p)])
    w, h = int(round(win * SR)), int(round(hop * SR))
    starts = np.arange(0, len(p) - w + 1, h)
    ms = (c[starts + w] - c[starts]) / w
    return -0.691 + db_pow(ms)


def integrated_lufs(x: np.ndarray) -> float:
    """整体响度（LUFS）：400 ms 一块、重叠 75%，绝对门限 -70，相对门限 -10"""
    bl = _block_loudness(k_weight(x), 0.4, 0.1)
    bl = bl[bl > -70.0]
    if len(bl) == 0:
        return float("-inf")
    pw = 10 ** ((bl + 0.691) / 10)
    gate = -0.691 + db_pow(pw.mean()) - 10.0
    pw = pw[bl > gate]
    return float(-0.691 + db_pow(pw.mean()))


def short_term(x: np.ndarray, hop: float = 0.1) -> tuple:
    """短时响度（3 秒窗）。返回 (每块的中心时间, LUFS)"""
    st = _block_loudness(k_weight(x), 3.0, hop)
    t = np.arange(len(st)) * hop + 1.5
    return t, st


def momentary(x: np.ndarray, hop: float = 0.1) -> tuple:
    """瞬时响度（400 ms 窗）。返回 (每块的中心时间, LUFS)"""
    m = _block_loudness(k_weight(x), 0.4, hop)
    return np.arange(len(m)) * hop + 0.2, m


def loudness_range(x: np.ndarray) -> dict:
    """动态范围（EBU Tech 3342 的 LRA）：短时响度过门限（绝对 -70、相对 -20）以后，10% 到 95% 分位的差"""
    _, st = short_term(x, hop=0.1)
    st = st[st > -70.0]
    pw = 10 ** ((st + 0.691) / 10)
    gate = -0.691 + db_pow(pw.mean()) - 20.0
    st = st[st > gate]
    lo, hi = np.percentile(st, 10), np.percentile(st, 95)
    return {"lra": float(hi - lo), "p10": float(lo), "p95": float(hi)}


def true_peak_db(x: np.ndarray) -> float:
    """真峰值（4 倍过采样），dBTP"""
    if len(x) == 0:
        return float("-inf")
    y = signal.resample_poly(x, 4, 1, axis=0)
    return float(db_amp(np.max(np.abs(y))))


def sample_peak_db(x: np.ndarray) -> float:
    return float(db_amp(np.max(np.abs(x)))) if len(x) else float("-inf")


# ───────────────────────── 色度（估调用） ─────────────────────────

NOTE_NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"]


def estimate_tuning(mono: np.ndarray) -> float:
    """估这首曲子比 A=440 高/低多少音分：把明显的谱峰离最近半音的偏差做加权圆周平均"""
    sr = 12000
    y = signal.resample_poly(mono, 1, 4)
    S, t, f = stft_mag(y, sr, 8192, 2048)
    devs, wts = [], []
    for fr in S[::2]:
        if fr.max() <= 0:
            continue
        pk = signal.find_peaks(fr, height=fr.max() * 0.1)[0]
        pk = pk[(f[pk] > 150) & (f[pk] < 2000)]
        for i in pk:
            # 抛物线插值
            a, b, c = np.log(fr[i - 1] + 1e-9), np.log(fr[i] + 1e-9), np.log(fr[i + 1] + 1e-9)
            den = a - 2 * b + c
            off = 0.5 * (a - c) / den if den < 0 else 0.0
            fq = (i + off) * sr / 8192
            midi = 69 + 12 * np.log2(fq / 440.0)
            devs.append(midi - np.round(midi))
            wts.append(fr[i])
    devs, wts = np.array(devs), np.array(wts)
    ang = np.angle(np.sum(wts * np.exp(2j * np.pi * devs)))
    return float(ang / (2 * np.pi) * 100.0)


def chroma(mono: np.ndarray, tuning_cents: float = 0.0, fmin: float = 100.0, fmax: float = 2000.0) -> tuple:
    """色度图：12 kHz、4096 点窗（341 ms）、每 20 ms 一帧。返回 (帧时间, C[帧, 12]，功率)"""
    sr = 12000
    y = signal.resample_poly(mono, 1, 4)
    S, t, f = stft_mag(y, sr, 4096, 240)
    P = S.astype(np.float64) ** 2
    a4 = 440.0 * 2 ** (tuning_cents / 1200.0)
    sel = np.nonzero((f >= fmin) & (f <= fmax))[0]
    midi = 69 + 12 * np.log2(f[sel] / a4)
    pc = np.mod(np.round(midi).astype(int), 12)
    wgt = np.cos(np.pi * (midi - np.round(midi))) ** 2
    out = np.zeros((P.shape[0], 12))
    for c in range(12):
        m = pc == c
        if m.any():
            out[:, c] = (P[:, sel[m]] * wgt[m]).sum(axis=1)
    return t, out


def save_json(name: str, obj) -> Path:
    """把中间结果写到 music_src/out/suno/song_c/<name>"""
    OUT.mkdir(parents=True, exist_ok=True)
    path = OUT / name
    path.write_text(json.dumps(obj, ensure_ascii=False, indent=1) + "\n", encoding="utf-8", newline="\n")
    return path


def load_json(name: str):
    return json.loads((OUT / name).read_text(encoding="utf-8"))


def cached_flux(key: str) -> dict:
    """算好（或从缓存读）一首原曲的起音强度曲线"""
    CACHE.mkdir(parents=True, exist_ok=True)
    cf = CACHE / f"{key}_flux.npz"
    if cf.exists():
        z = np.load(cf)
        return {k: z[k] for k in z.files}
    fl = onset_flux(load_src(key).mean(axis=1))
    np.savez(cf, **fl)
    return fl
