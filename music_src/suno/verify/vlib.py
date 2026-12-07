"""run_verify.py 用到的小工具：读文件、解码 MP3、量响度、找起音、找咔哒声。

只用 numpy 和 scipy。路径都从这个文件的位置往上推，不写死任何本机路径。
"""
from __future__ import annotations

import os
import shutil
import struct
import subprocess
import sys
import warnings
from pathlib import Path

import numpy as np
from scipy import signal
from scipy.io import wavfile

ROOT = Path(__file__).resolve().parents[3]          # 仓库根目录
SUNO_OUT = ROOT / "music_src" / "out" / "suno"      # 原曲和剪好的无损版
PLAN_PATH = ROOT / "music_src" / "suno" / "edit_plan.json"
PUBLIC = ROOT / "public" / "samples"
META_PATH = PUBLIC / "music_suno_meta.json"

SR = 48000
EPS = 1e-12


# ---------------------------------------------------------------- 基本换算

def n(t: float) -> int:
    """秒 → 采样点（和 build_suno.py 的取整方式一样）"""
    return int(round(t * SR))


def db(v: float) -> float:
    """幅度 → dB"""
    return 20.0 * np.log10(max(float(v), EPS))


def pdb(v: float) -> float:
    """功率 → dB"""
    return 10.0 * np.log10(max(float(v), EPS * EPS))


def rms(x: np.ndarray) -> float:
    return float(np.sqrt(np.mean(np.square(x, dtype=np.float64)))) if x.size else 0.0


def rel(path: Path) -> str:
    """相对仓库根目录的写法（报告里不出现本机的绝对路径）"""
    try:
        return Path(path).resolve().relative_to(ROOT).as_posix()
    except ValueError:
        return Path(path).name


def source_key(key: str, plan: dict) -> str:
    """这首曲子用的是哪一首原曲。一般就是它自己；计划里写了 "source" 的，
    是同一首原曲的另一种剪法（例如 biz_a_loop 用 biz_a 的原曲），原曲文件和小节格子都跟着那一首走。"""
    return plan.get("source", key)


def src_wav(key: str, plan: dict) -> Path:
    """原曲文件的位置（和 build_suno.py 的读法一致）"""
    return SUNO_OUT / f"{source_key(key, plan)}_src.wav"


# ---------------------------------------------------------------- ffmpeg

def find_ffmpeg() -> str:
    """先用 music_src/demo_business.py 里现成的办法；不行再自己找"""
    try:
        sys.path.insert(0, str(ROOT / "music_src"))
        from demo_business import find_ffmpeg as _find  # type: ignore
        return str(_find())
    except Exception:  # noqa: BLE001  找不到就换个办法
        found = shutil.which("ffmpeg")
        if found:
            return found
        base = Path(os.environ.get("LOCALAPPDATA", "")) / "Microsoft" / "WinGet"
        for p in [base / "Links" / "ffmpeg.exe", *base.glob("Packages/Gyan.FFmpeg*/ffmpeg-*/bin/ffmpeg.exe")]:
            if p.exists():
                return str(p)
        raise FileNotFoundError("找不到 ffmpeg")


def find_ffprobe(ffmpeg: str) -> str:
    """ffprobe 和 ffmpeg 放在同一个文件夹里"""
    for name in ("ffprobe.exe", "ffprobe"):
        p = Path(ffmpeg).with_name(name)
        if p.exists():
            return str(p)
    found = shutil.which("ffprobe")
    if found:
        return found
    raise FileNotFoundError("找不到 ffprobe")


def run(cmd: list) -> tuple:
    """跑一个命令，返回（退出码，stdout，stderr）"""
    p = subprocess.run(cmd, capture_output=True)
    return p.returncode, p.stdout.decode("utf-8", "replace"), p.stderr.decode("utf-8", "replace")


def decode_mp3(ffmpeg: str, mp3: Path, out_wav: Path, trim: bool = True) -> None:
    """把 MP3 解成 32 位浮点 WAV（浮点：超过 0 dBFS 的峰值不会被削掉）。

    trim=True  ：ffmpeg 的默认做法，按文件头里的信息去掉编码器在开头多出来的那一小段。
    trim=False ：不去掉（-flags2 skip_manual），用来模拟「不看文件头的解码器」，开头会多出几十毫秒。
    """
    cmd = [ffmpeg, "-hide_banner", "-loglevel", "error", "-y"]
    if not trim:
        cmd += ["-flags2", "+skip_manual"]
    cmd += ["-c:a", "mp3float", "-i", str(mp3), "-c:a", "pcm_f32le", "-f", "wav", str(out_wav)]
    code, _, err = run(cmd)
    if code != 0:
        raise RuntimeError(f"ffmpeg 解码失败：{err.strip()[:300]}")


def ebur128(ffmpeg: str, path: Path, start: float | None = None, end: float | None = None) -> dict:
    """ffmpeg 的 ebur128：整体响度 I、响度范围 LRA、真峰值（dBTP）。可以只量其中一段。"""
    af = "ebur128=peak=true"
    if start is not None or end is not None:
        parts = []
        if start is not None:
            parts.append(f"start={start:.6f}")
        if end is not None:
            parts.append(f"end={end:.6f}")
        af = f"atrim={':'.join(parts)},asetpts=PTS-STARTPTS," + af
    code, _, err = run([ffmpeg, "-hide_banner", "-nostats", "-i", str(path), "-af", af, "-f", "null", "-"])
    if code != 0 or "Summary:" not in err:
        raise RuntimeError(f"ffmpeg ebur128 失败：{err.strip()[-300:]}")
    s = err[err.rfind("Summary:"):]

    def grab(tag: str, unit: str) -> float:
        try:
            return float(s.split(tag)[1].split(unit)[0])
        except (IndexError, ValueError):
            return float("nan")

    return {"I": grab("I:", "LUFS"), "LRA": grab("LRA:", "LU"), "TP": grab("Peak:", "dBFS")}


def ffprobe_info(ffprobe: str, path: Path) -> dict:
    """ffprobe 报的采样率、声道数、开始时间等"""
    code, out, err = run([ffprobe, "-v", "error", "-show_entries",
                          "format=duration,start_time,size,bit_rate,format_name:"
                          "stream=codec_name,sample_rate,channels,start_time,start_pts,duration,bit_rate",
                          "-of", "default=nw=1", str(path)])
    if code != 0:
        raise RuntimeError(f"ffprobe 失败：{err.strip()[:300]}")
    info = {}
    section = "stream"
    for line in out.splitlines():
        if "=" not in line:
            continue
        k, v = line.strip().split("=", 1)
        if k == "format_name":
            section = "format"
        key = f"{section}.{k}" if f"{section}.{k}" not in info else f"format.{k}"
        info[key] = v
    return info


# ---------------------------------------------------------------- 读 WAV

def read_wav(path: Path) -> np.ndarray:
    """读 WAV，返回 float64 双声道（16 位的除以 32768；浮点的原样）"""
    with warnings.catch_warnings():
        warnings.simplefilter("ignore")           # 原曲文件头里有 scipy 不认识的块，无害
        sr, data = wavfile.read(path)
    if sr != SR:
        raise ValueError(f"{rel(path)}: 采样率 {sr}，应该是 {SR}")
    if data.ndim != 2 or data.shape[1] != 2:
        raise ValueError(f"{rel(path)}: 不是双声道")
    if data.dtype == np.int16:
        return data.astype(np.float64) / 32768.0
    return data.astype(np.float64)


def read_wav_int16(path: Path) -> np.ndarray:
    """读 16 位 WAV，保留整数（做「逐个采样点对比」时用）"""
    with warnings.catch_warnings():
        warnings.simplefilter("ignore")
        sr, data = wavfile.read(path)
    if sr != SR or data.dtype != np.int16 or data.ndim != 2 or data.shape[1] != 2:
        raise ValueError(f"{rel(path)}: 不是 48 kHz、16 位、双声道（{sr}, {data.dtype}, {data.shape}）")
    return data


def wav_header(path: Path) -> dict:
    """自己读一遍 WAV 文件头（不依赖 scipy），拿到格式、采样率、声道数、位深、数据长度"""
    raw = Path(path).read_bytes()[:4096]
    if raw[:4] != b"RIFF" or raw[8:12] != b"WAVE":
        return {}
    pos, out = 12, {}
    while pos + 8 <= len(raw):
        cid, size = raw[pos:pos + 4], struct.unpack("<I", raw[pos + 4:pos + 8])[0]
        if cid == b"fmt ":
            fmt, ch, sr, _, _, bits = struct.unpack("<HHIIHH", raw[pos + 8:pos + 24])
            out.update(format=fmt, channels=ch, sample_rate=sr, bits=bits)
        if cid == b"data":
            out["data_bytes"] = size
            break
        pos += 8 + size + (size & 1)
    return out


# ---------------------------------------------------------------- MP3 文件头

def mp3_lame_info(path: Path) -> dict:
    """读 MP3 第一帧里的 Xing/Info 和 LAME 信息（编码器在开头、结尾各垫了多少采样点）"""
    raw = Path(path).read_bytes()
    pos = 0
    if raw[:3] == b"ID3":                      # 跳过 ID3v2 标签
        size = ((raw[6] & 0x7F) << 21) | ((raw[7] & 0x7F) << 14) | ((raw[8] & 0x7F) << 7) | (raw[9] & 0x7F)
        pos = 10 + size
    out = {"id3_bytes": pos, "tag": None}
    while pos + 4 < len(raw) and not (raw[pos] == 0xFF and (raw[pos + 1] & 0xE0) == 0xE0):
        pos += 1
    out["first_frame_at"] = pos
    head = raw[pos:pos + 4]
    version = (head[1] >> 3) & 3                # 3 = MPEG1
    layer = (head[1] >> 1) & 3                  # 1 = Layer III
    mode = (head[3] >> 6) & 3                   # 3 = 单声道
    sr_idx = (head[2] >> 2) & 3
    out["mpeg1_layer3"] = (version == 3 and layer == 1)
    out["sample_rate"] = {0: 44100, 1: 48000, 2: 32000}.get(sr_idx, 0) if version == 3 else 0
    out["channel_mode"] = ("stereo", "joint stereo", "dual channel", "mono")[mode]
    side = (17 if mode == 3 else 32) if version == 3 else (9 if mode == 3 else 17)
    tag_at = pos + 4 + side
    tag = raw[tag_at:tag_at + 4]
    if tag not in (b"Xing", b"Info"):
        return out
    out["tag"] = tag.decode("ascii")
    flags = struct.unpack(">I", raw[tag_at + 4:tag_at + 8])[0]
    p = tag_at + 8
    if flags & 1:
        out["frames"] = struct.unpack(">I", raw[p:p + 4])[0]
        p += 4
    if flags & 2:
        out["bytes"] = struct.unpack(">I", raw[p:p + 4])[0]
        p += 4
    if flags & 4:
        p += 100
    if flags & 8:
        p += 4
    out["encoder"] = raw[p:p + 9].decode("ascii", "replace").strip("\x00 ")
    d = raw[p + 21:p + 24]
    if len(d) == 3:
        out["enc_delay"] = (d[0] << 4) | (d[1] >> 4)
        out["enc_padding"] = ((d[1] & 0x0F) << 8) | d[2]
    return out


# ---------------------------------------------------------------- 对齐

def xcorr_lag(a: np.ndarray, b: np.ndarray, max_lag: int) -> tuple:
    """b 相对 a 晚了多少个采样点（正数 = b 里同样的声音出现得更晚）。

    a、b 是一样长的单声道片段。返回（lag，相关系数峰值）。
    """
    m = len(a)
    size = 1 << int(np.ceil(np.log2(2 * m)))
    fa = np.fft.rfft(a - a.mean(), size)
    fb = np.fft.rfft(b - b.mean(), size)
    cc = np.fft.irfft(fb * np.conj(fa), size)
    lags = np.concatenate([np.arange(0, max_lag + 1), np.arange(-max_lag, 0)])
    vals = np.concatenate([cc[:max_lag + 1], cc[-max_lag:]])
    k = int(np.argmax(vals))
    norm = np.sqrt(np.sum((a - a.mean()) ** 2) * np.sum((b - b.mean()) ** 2))
    return int(lags[k]), float(vals[k] / norm) if norm > 0 else 0.0


# ---------------------------------------------------------------- 响度（自己实现一遍 BS.1770，和 ffmpeg 互相核对）

_K1 = ([1.53512485958697, -2.69169618940638, 1.19839281085285], [1.0, -1.69065929318241, 0.73248077421585])
_K2 = ([1.0, -2.0, 1.0], [1.0, -1.99004745483398, 0.99007225036621])


def k_weight(x: np.ndarray) -> np.ndarray:
    """K 计权（48 kHz 的系数）"""
    y = signal.lfilter(_K1[0], _K1[1], x, axis=0)
    return signal.lfilter(_K2[0], _K2[1], y, axis=0)


def block_loudness(xk: np.ndarray, block: float, hop: float) -> np.ndarray:
    """K 计权后的信号 → 每一块的响度（LUFS）"""
    b, h = n(block), n(hop)
    if len(xk) < b:
        return np.array([])
    p = np.sum(xk * xk, axis=1)
    c = np.concatenate([[0.0], np.cumsum(p)])
    starts = np.arange(0, len(xk) - b + 1, h)
    ms = (c[starts + b] - c[starts]) / b
    return -0.691 + 10.0 * np.log10(np.maximum(ms, 1e-20))


def integrated_lufs(x: np.ndarray) -> float:
    """整体响度（-70 绝对门限 + -10 相对门限）"""
    lk = block_loudness(k_weight(x), 0.4, 0.1)
    if not len(lk):
        return float("nan")
    p = 10 ** ((lk + 0.691) / 10)
    keep = lk > -70.0
    if not keep.any():
        return -70.0
    thr = -0.691 + 10 * np.log10(p[keep].mean()) - 10.0
    keep2 = keep & (lk > thr)
    return float(-0.691 + 10 * np.log10(p[keep2].mean()))


def short_term(x: np.ndarray) -> np.ndarray:
    """短时响度（3 秒一块，每 0.1 秒一个）"""
    return block_loudness(k_weight(x), 3.0, 0.1)


def true_peak_db(x: np.ndarray) -> float:
    """4 倍过采样以后的峰值（dBTP）"""
    if not len(x):
        return -200.0
    y = signal.resample_poly(x, 4, 1, axis=0)
    return db(np.max(np.abs(y)))


# ---------------------------------------------------------------- 音量曲线

def level_frames(x: np.ndarray, frame: float) -> np.ndarray:
    """每 frame 秒一个 RMS（dBFS），两个声道合在一起算"""
    m = n(frame)
    k = len(x) // m
    if k == 0:
        return np.array([])
    p = np.mean(np.square(x[:k * m]).reshape(k, m, -1), axis=(1, 2))
    return 10.0 * np.log10(np.maximum(p, 1e-20))


# ---------------------------------------------------------------- 起音（onset）

_BANDS = ((60, 250), (250, 1000), (1000, 4000), (4000, 12000))
_SOS = [signal.butter(4, band, btype="bandpass", fs=SR, output="sos") for band in _BANDS]


def novelty(x: np.ndarray) -> np.ndarray:
    """「这里有新的音冒出来」的强度曲线，和输入一样长（每个采样点一个值）。

    做法：分 4 个频段，各自算能量包络（6 毫秒平滑），取对数，和 4 毫秒之前比，只留变大的部分，再加起来。
    """
    mono = x.mean(axis=1) if x.ndim == 2 else x
    win = signal.windows.hann(n(0.006))
    win /= win.sum()
    lag = n(0.004)
    total = np.zeros(len(mono))
    for sos in _SOS:
        y = signal.sosfiltfilt(sos, mono)
        env = signal.fftconvolve(y * y, win, mode="same")
        floor = max(env.max(), 1e-12) * 1e-5             # 比这一段最响处低 50 dB 以下的不算
        lg = np.log10(np.maximum(env, 0.0) + floor)
        d = np.zeros(len(mono))
        d[lag:] = lg[lag:] - lg[:-lag]
        total += np.maximum(d, 0.0)
    return total


def strongest_onset(x: np.ndarray, t0: float, expect: float, half_window: float) -> tuple:
    """在 expect 前后 half_window 秒里找最强的起音。x 这一段从 t0 秒开始。

    返回（起音时间，强度，这一段里强度的中位数）。
    """
    nov = novelty(x)
    a = max(0, n(expect - half_window - t0))
    b = min(len(nov), n(expect + half_window - t0))
    if b <= a:
        return float("nan"), 0.0, 0.0
    k = a + int(np.argmax(nov[a:b]))
    return t0 + k / SR, float(nov[k]), float(np.median(nov))


def onset_list(x: np.ndarray, t0: float, min_strength: float, min_gap: float = 0.05) -> list:
    """一段声音里所有够强的起音：[(时间, 强度)]"""
    nov = novelty(x)
    peaks, props = signal.find_peaks(nov, height=min_strength, distance=n(min_gap))
    return [(t0 + int(p) / SR, float(h)) for p, h in zip(peaks, props["peak_heights"])]


def synthetic_pluck(attack_at: float, length: float, background: float = 0.0, seed: int = 1) -> np.ndarray:
    """合成一个拨弦音（用来给起音检测器校准）：attack_at 秒处起音，1 毫秒升到顶，之后慢慢衰减"""
    rng = np.random.default_rng(seed)
    t = np.arange(n(length)) / SR
    y = np.zeros_like(t)
    tt = t - attack_at
    on = tt >= 0
    env = np.zeros_like(t)
    env[on] = np.minimum(tt[on] / 0.001, 1.0) * np.exp(-tt[on] / 0.25)
    for h in range(1, 9):
        y += env * np.sin(2 * np.pi * 392.0 * h * tt + rng.uniform(0, 6.28)) / h
    y = 0.3 * y / max(np.max(np.abs(y)), 1e-9)
    if background > 0:
        y += background * np.sin(2 * np.pi * 196.0 * t) + background * 0.3 * rng.standard_normal(len(t))
    return np.stack([y, y], axis=1)


def onset_bias() -> tuple:
    """检测器的偏差：检测到的时间 - 真正的起音时间（毫秒）。返回（中位数，最小，最大）"""
    errs = []
    for i, (at, bg) in enumerate(((0.5, 0.0), (0.4137, 0.0), (0.5, 0.01), (0.6021, 0.02), (0.45, 0.03))):
        x = synthetic_pluck(at, 1.2, bg, seed=i + 1)
        t, _, _ = strongest_onset(x, 0.0, at, 0.15)
        errs.append((t - at) * 1000.0)
    return float(np.median(errs)), float(min(errs)), float(max(errs))


def pulse_phase(x: np.ndarray, t0: float, period: float) -> tuple:
    """这一段音乐的「脉搏」落在哪里：把起音强度曲线按 period 秒折叠，求相位。

    只用最强的 5% 的起音强度（弱的那些大多是噪声，会把结果冲淡）。
    返回（phase, strength）：脉搏在 phase + k * period 这些时间上；strength 0～1，越大越整齐。
    """
    return pulse_from_weights(onset_weights(x), t0, period)


def onset_weights(x: np.ndarray) -> np.ndarray:
    """起音强度曲线里最强的 5%（其余清零），给 pulse_from_weights 用"""
    nov = novelty(x)
    return np.maximum(nov - np.percentile(nov, 95), 0.0)


def pulse_from_weights(w: np.ndarray, t0: float, period: float) -> tuple:
    t = t0 + np.arange(len(w)) / SR
    z = np.sum(w * np.exp(-2j * np.pi * t / period))
    strength = float(np.abs(z) / max(np.sum(w), 1e-12))
    # z = Σ w(t)·e^{-iωt}；如果峰值都在 t = φ + k·P，z 的辐角 = -ωφ，所以 φ = -辐角/ω
    phase = float((-np.angle(z) / (2 * np.pi)) * period) % period
    return phase, strength


def best_pulse(x: np.ndarray, t0: float, nominal: float, spread: float = 0.015) -> tuple:
    """在 nominal 上下 spread（比例）以内找最整齐的脉搏周期。返回（周期，相位，整齐度）"""
    w = onset_weights(x)
    best = (nominal, 0.0, -1.0)
    for scale in np.arange(-spread, spread + 1e-9, 0.0005):
        per = nominal * (1 + scale)
        phase, strength = pulse_from_weights(w, t0, per)
        if strength > best[2]:
            best = (per, phase, strength)
    return best


# ---------------------------------------------------------------- 音高（粗略）

NOTE_NAMES = ("C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B")


def chroma(x: np.ndarray, lo: float = 80.0, hi: float = 2000.0) -> np.ndarray:
    """这一段声音里 12 个音名各占多少能量（加起来是 1）。很粗：泛音也会算进去，只用来看有没有明显相冲的音。"""
    mono = x.mean(axis=1) if x.ndim == 2 else x
    size = 1 << 15
    if len(mono) < size:
        mono = np.concatenate([mono, np.zeros(size - len(mono))])
    win = signal.windows.hann(size)
    freqs = np.fft.rfftfreq(size, 1 / SR)
    sel = (freqs >= lo) & (freqs <= hi)
    pc = np.round(69 + 12 * np.log2(freqs[sel] / 440.0)).astype(int) % 12
    acc = np.zeros(12)
    for a in range(0, len(mono) - size + 1, size // 4):
        p = np.abs(np.fft.rfft(mono[a:a + size] * win)) ** 2
        acc += np.bincount(pc, weights=p[sel], minlength=12)
    return acc / max(acc.sum(), 1e-30)


# ---------------------------------------------------------------- 咔哒声

_HP6K = signal.butter(8, 6000, btype="highpass", fs=SR, output="sos")


def highpass_6k(x: np.ndarray) -> np.ndarray:
    return signal.sosfiltfilt(_HP6K, x, axis=0)


def kink_score(x: np.ndarray) -> np.ndarray:
    """波形「突然折一下」的程度，每个采样点一个值（和 x 一样长）。

    做法：算二阶差分（波形的拐弯程度），和它前后各 5 毫秒的平常水平比，得到一个倍数。
    注意：拨弦、打击乐的起音本身也会得到十几、二十几倍，所以这个数不能单独用来判断「有咔哒声」，
    只能拿「动过的地方」和「没动过的地方」互相比。
    """
    d2 = np.zeros(len(x))
    d2[1:-1] = np.abs(np.diff(x, n=2, axis=0)).max(axis=1)
    w = n(0.005)
    c = np.concatenate([[0.0], np.cumsum(d2)])
    idx = np.arange(len(d2))
    lo, hi = np.clip(idx - w, 0, len(d2)), np.clip(idx + w + 1, 0, len(d2))
    near_lo, near_hi = np.clip(idx - 4, 0, len(d2)), np.clip(idx + 5, 0, len(d2))
    total = (c[hi] - c[lo]) - (c[near_hi] - c[near_lo])          # 不含自己附近 ±4 个采样点
    count = np.maximum((hi - lo) - (near_hi - near_lo), 1)
    floor = 2.0 / 32768.0                                        # 太轻的地方不比（量化噪声）
    return d2 / np.maximum(total / count, floor)
