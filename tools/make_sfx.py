"""
游戏音效（这里合成 12 个）：全部用代码合成，不用任何外部素材。
2026-12-11 起 open、close、button、tap、canister、serve 改用 Kenney 的 CC0 素材（tools/sfx_kenney.py，新加的 place 也在那里做），
这个脚本不再合成它们（SOUNDS 里还留着配方，只是跳过，见 FROM_KENNEY）。

用法：
  python tools/make_sfx.py                  # 生成这里的 12 个音效，再全部检查一遍、画一览图
  python tools/make_sfx.py --only pour,coin # 只重做这几个（检查和一览图还是全部 12 个）

写：
  src/assets/sfx/<id>.mp3          游戏里用的音效：单声道、48000Hz、LAME VBR -q:a 4
  <草稿目录>/wav/<id>.wav           编码前的 48000Hz 波形（32 位浮点）
  <草稿目录>/overview.png          一览图：每个音效一行（波形、频谱、开头和结尾 5 毫秒放大）
  <草稿目录>/stats.json            每个音效的检查数字（从 MP3 解码回来量的）
  草稿目录默认 F:/teahouse-tools/scratch/sfx，可以用 --scratch 或环境变量 TEAHOUSE_SFX_SCRATCH 改。

调：D 宫五声音阶（D E F# A B）。古筝的标准定弦就是 D 调，三段 jingle、拨弦、铃声都在这个调里。
做法：拨弦用 Karplus-Strong（一阶全通补音准、损耗滤波调亮暗、拨弦位置梳状滤波、再过一个琴身共鸣），
      铃和铜钱用几个不成整数倍的泛音加指数衰减，木头用几个衰减的正弦（模态合成），水和纸用滤波噪声。
      最后统一过一个很短的「木头小屋」混响（早期反射 + 0.5 秒左右的尾巴）。
同一份代码每次生成的结果都一样（随机数固定种子，每个音效自己一个种子，改一个不影响别的）。
"""
from __future__ import annotations

import argparse
import json
import os
import shutil
import subprocess
import sys
import zlib
from pathlib import Path

import numpy as np
from scipy import signal
from scipy.io import wavfile
from scipy.ndimage import maximum_filter1d, minimum_filter1d, uniform_filter1d

SR = 48000
ROOT = Path(__file__).resolve().parent.parent
OUT_DIR = ROOT / "src" / "assets" / "sfx"
# 2026-12-11 起这几个改用 Kenney 的 CC0 素材（tools/sfx_kenney.py），这个脚本不再碰它们
FROM_KENNEY = {"open", "close", "button", "tap", "canister", "serve"}
DEFAULT_SCRATCH = Path(os.environ.get("TEAHOUSE_SFX_SCRATCH", "F:/teahouse-tools/scratch/sfx"))
BASE_SEED = 20261211

LIMIT_DB = -4.0        # WAV 里的峰值上限；MP3 编码会让峰值多出零点几 dB，留出余量
MP3_PEAK_MAX_DB = -3.0  # 解码回来的 MP3 峰值不能超过这个
MP3_QUALITY = "4"       # LAME VBR 质量（-q:a）

NOTE_INDEX = {"C": 0, "C#": 1, "D": 2, "D#": 3, "E": 4, "F": 5, "F#": 6,
              "G": 7, "G#": 8, "A": 9, "A#": 10, "B": 11}


# ---------------------------------------------------------------- 小工具

def hz(name: str) -> float:
    """音名 → 频率，例如 "F#5" → 739.99"""
    pitch, octave = name[:-1], int(name[-1])
    midi = 12 * (octave + 1) + NOTE_INDEX[pitch]
    return 440.0 * 2 ** ((midi - 69) / 12)


def n_samples(sec: float) -> int:
    return int(round(sec * SR))


def time_axis(sec: float) -> np.ndarray:
    return np.arange(n_samples(sec)) / SR


def decay(t, t60):
    """指数衰减：t60 秒后小 60 dB"""
    return np.exp(-6.907755 * t / t60)


def rng_for(tag: str) -> np.random.Generator:
    """每个音效自己的随机数（固定种子）"""
    return np.random.default_rng([BASE_SEED, zlib.crc32(tag.encode("utf-8"))])


def sos_filter(x, kind, freq, order=2):
    sos = signal.butter(order, freq, btype=kind, fs=SR, output="sos")
    return signal.sosfilt(sos, x)


def phase_of(freq) -> np.ndarray:
    """每个采样的频率 → 相位（从 0 开始，所以第一个采样正好是 0）"""
    freq = np.asarray(freq, float)
    return 2 * np.pi * np.concatenate([[0.0], np.cumsum(freq[:-1])]) / SR


def smooth_noise(rng, n, cutoff):
    """慢慢起伏的随机曲线（标准差 1）"""
    warm = n_samples(0.05)
    v = sos_filter(rng.standard_normal(n + warm), "lowpass", cutoff, 2)[warm:]
    return v / (v.std() + 1e-12)


class Track:
    """一条音轨：把一段段声音按时间放进来"""

    def __init__(self):
        self.buf = np.zeros(0)

    def add(self, sig, at=0.0, gain=1.0):
        sig = np.asarray(sig, float)
        start = n_samples(at)
        end = start + len(sig)
        if end > len(self.buf):
            self.buf = np.pad(self.buf, (0, end - len(self.buf)))
        self.buf[start:end] += gain * sig
        return self


def mix(*parts):
    """把几段声音叠在一起：每段是数组，或者 (数组, 开始秒, 音量)"""
    tr = Track()
    for p in parts:
        if isinstance(p, tuple):
            tr.add(*p)
        else:
            tr.add(p)
    return tr.buf


def norm_rms(x):
    return x / (np.sqrt(np.mean(x ** 2)) + 1e-12)


# ---------------------------------------------------------------- 发声的零件

def modal(dur, modes, glide=None):
    """几个衰减的正弦叠在一起（木头、金属被敲的声音）。
    modes: [(频率, 音量, T60 秒), ...]
    glide: (起始倍数, 多少秒回到 1 倍)：敲下去那一瞬间音略高，马上落回来，木头会更「空」更圆"""
    t = time_axis(dur)
    ratio = np.ones_like(t)
    if glide:
        start, settle = glide
        ratio = 1 + (start - 1) * np.exp(-t / (settle / 3))
    out = np.zeros_like(t)
    for f, amp, t60 in modes:
        out += amp * decay(t, t60) * np.sin(phase_of(f * ratio))
    return out


def click(rng, length, band, total=0.02, order=2):
    """很短的一下撞击/摩擦噪声（峰值归一到 1）。band=(低, 高)；低为 0 时只做低通"""
    x = np.zeros(n_samples(total))
    n = max(2, n_samples(length))
    x[:n] = rng.standard_normal(n) * decay(np.arange(n) / SR, length)
    if band[0] <= 0:
        y = sos_filter(x, "lowpass", band[1], order)
    else:
        y = sos_filter(x, "bandpass", band, order)
    return y / (np.abs(y).max() + 1e-12)


def crackle(dur, rate, rng, band, amp_env=None, spread=0.6):
    """很多很短的小噼啪（纸张、茶叶）。rate: 每秒多少粒（可以是随时间变的函数）；
    spread：每粒音量差多少（对数正态的 σ），越小越不会冒出特别响的一粒"""
    out = np.zeros(n_samples(dur) + n_samples(0.01))
    t = 0.0
    while t < dur:
        n = max(3, n_samples(rng.uniform(0.0006, 0.002)))
        grain = rng.standard_normal(n) * np.hanning(n + 2)[1:-1]
        amp = rng.lognormal(0.0, spread) * (amp_env(t) if amp_env else 1.0)
        i = n_samples(t)
        out[i:i + n] += amp * grain
        r = rate(t) if callable(rate) else rate
        t += rng.exponential(1.0 / r)
    return sos_filter(out, "bandpass", band, 2)[: n_samples(dur)]


def bubble(f, dur, t60, rise):
    """一个水泡：衰减的正弦，音往上滑（水泡往上浮、越来越小）"""
    t = time_axis(dur)
    freq = f * (1 + rise * (t / dur) ** 0.7)
    return decay(t, t60) * np.sin(phase_of(freq))


def svf(x, fc, q, mode="bp"):
    """状态变量滤波器（Zavalishin TPT 结构，截止频率可以随时间变，变的时候不爆音）。
    mode: bp 带通（中心增益 1）、lp 低通、hp 高通"""
    x = np.asarray(x, float)
    n = len(x)
    fc = np.broadcast_to(np.asarray(fc, float), (n,))
    q = np.broadcast_to(np.asarray(q, float), (n,))
    g = np.tan(np.pi * np.clip(fc, 10, 0.45 * SR) / SR)
    k = 1.0 / q
    a1 = 1.0 / (1.0 + g * (g + k))
    a2 = g * a1
    a3 = g * a2
    xs, a1s, a2s, a3s, ks = (np.asarray(v, float).tolist() for v in (x, a1, a2, a3, k))
    ic1 = ic2 = 0.0
    out = [0.0] * n
    for i in range(n):
        v3 = xs[i] - ic2
        v1 = a1s[i] * ic1 + a2s[i] * v3
        v2 = ic2 + a2s[i] * ic1 + a3s[i] * v3
        ic1 = 2.0 * v1 - ic1
        ic2 = 2.0 * v2 - ic2
        if mode == "bp":
            out[i] = ks[i] * v1
        elif mode == "lp":
            out[i] = v2
        else:
            out[i] = xs[i] - ks[i] * v1 - v2
    return np.array(out)


# 铃的泛音：(相对基音的频率, 音量, 衰减时间的倍数)。2.76、5.40 是不成整数倍的金属泛音
BELL_PARTIALS = [
    (0.5, 0.08, 1.0),   # 低一个八度的「嗡」，让铃声暖一点
    (1.0, 1.00, 1.0),
    (2.0, 0.14, 0.5),
    (2.76, 0.18, 0.25),
    (5.40, 0.045, 0.09),
]


def bell(f0, dur, t60=1.1, rng=None, bright=1.0, shimmer=1.3, max_hz=9500.0):
    """小铃「叮」：几个泛音 + 指数衰减；再加一个差 shimmer Hz 的基音，慢慢起伏，听起来是活的"""
    t = time_axis(dur)
    out = np.zeros_like(t)
    for ratio, amp, k in BELL_PARTIALS:
        f = f0 * ratio
        if f > max_hz:
            continue
        a = amp * (bright if ratio > 1.5 else 1.0)
        out += a * decay(t, t60 * k) * np.sin(2 * np.pi * f * t)
    if shimmer:
        out += 0.22 * decay(t, t60 * 0.8) * np.sin(2 * np.pi * (f0 + shimmer) * t)
    if rng is not None:
        # 小槌碰到铃的那一下（很轻）
        lo, hi = min(f0 * 2.0, 7000.0), min(f0 * 4.0, 11000.0)
        out = mix(out, (click(rng, 0.0015, (lo, hi)), 0.0, 0.05 * bright))
    return out


def pluck(f0, dur, vel=0.8, t60=1.4, tone=0.22, pos=0.14, rng=None):
    """古筝的一根弦（Karplus-Strong），返回的波形开头 50 毫秒的峰值归一到 1。
    vel：力度 0～1，越大激励越亮；t60：基音衰减 60 dB 的秒数；
    tone：损耗滤波 (1-s) + s·z⁻¹ 的 s，越大高音掉得越快、越暗（0.5 最暗）；
    pos：拨弦位置（弦长的几分之几），去掉在这个位置上为零的泛音，古筝靠近岳山弹，所以偏小。"""
    p = SR / f0
    s = tone
    n_int = int(np.floor(p - s - 0.1))
    frac = p - s - n_int                  # 剩下零点几个采样的延迟交给一阶全通，音才准
    eta = (1 - frac) / (1 + frac)
    g = 10 ** (-3 / (f0 * t60))           # 每绕一圈衰减多少
    # 整根弦是一个 IIR 滤波器：Y = X·(1+ηz⁻¹) / [(1+ηz⁻¹) − g·L(z)·(η+z⁻¹)·z⁻ᴺ]
    b = np.array([1.0, eta])
    a = np.zeros(n_int + 3)
    a[0] = 1.0
    a[1] += eta
    a[n_int:n_int + 3] -= g * np.convolve([1 - s, s], [eta, 1.0])
    # 激励：一个周期长的噪声，力度小就暗一点
    m = max(4, int(round(p)))
    exc = rng.uniform(-1, 1, m)
    cutoff = min(1200 + 6500 * vel ** 1.5, 0.45 * SR)
    exc = sos_filter(exc, "lowpass", cutoff, 1)
    d = max(1, int(round(pos * p)))
    exc = exc - np.concatenate([np.zeros(d), exc[:-d]])
    exc -= exc.mean()
    x = np.zeros(n_samples(dur))
    x[:m] = exc[: len(x)]
    y = signal.lfilter(b, a, x)
    head = np.abs(y[: n_samples(0.05)]).max()
    return y / (head + 1e-12)


def bend(y, cents):
    """按每个采样的音分曲线改音高（滑音、揉弦）"""
    ratio = 2 ** (np.asarray(cents, float) / 1200)
    pos = np.concatenate([[0.0], np.cumsum(ratio[:-1])])
    return np.interp(pos, np.arange(len(y)), y, right=0.0)


# 古筝琴身（共鸣箱）的几个共鸣：(频率, 衰减时间常数秒, 音量)
BODY_MODES = [(150, 0.08, 1.0), (240, 0.07, 0.8), (370, 0.05, 0.7), (520, 0.04, 0.5),
              (780, 0.03, 0.4), (1150, 0.02, 0.3), (1700, 0.012, 0.2)]


def _make_body_ir():
    t = time_axis(0.15)
    ir = sum(a * np.exp(-t / tau) * np.sin(2 * np.pi * f * t) for f, tau, a in BODY_MODES)
    return ir / np.abs(np.fft.rfft(ir, 16384)).max()   # 最大的共鸣增益归一到 1


BODY_IR = _make_body_ir()


def zither_body(x, amount=0.6):
    """弦的声音再过一遍琴身：低中频暖一点、厚一点"""
    return x + amount * signal.fftconvolve(x, BODY_IR)[: len(x)]


def zither(notes, total, rng, t60=1.5, tone=0.22, body=0.6):
    """弹一串古筝：notes = [(开始秒, 音名, 力度[, 选项])]
    选项：t60、tone；slide_from=(起始音分, 秒) 从别的音滑进来；
          sigh=(音分, 开始秒, 持续秒) 尾巴往下沉（叹气）；vib=(音分, 开始秒) 揉弦"""
    tr = Track()
    for note in notes:
        at, name, vel = note[:3]
        opt = note[3] if len(note) > 3 else {}
        f = hz(name)
        length = max(0.05, total - at)
        nt60 = opt.get("t60", t60 * (f / 440.0) ** -0.35)   # 高音弦衰减得快、低音弦慢
        y = pluck(f, length + 0.06, vel=vel, t60=nt60, tone=opt.get("tone", tone), rng=rng)
        tt = np.arange(len(y)) / SR
        cents = np.zeros_like(tt)
        if "slide_from" in opt:
            c0, ts = opt["slide_from"]
            cents += c0 * np.clip(1 - tt / ts, 0, 1) ** 2
        if "sigh" in opt:
            depth, ts, tl = opt["sigh"]
            u = np.clip((tt - ts) / tl, 0, 1)
            cents += depth * u * u * (3 - 2 * u)
        if "vib" in opt:
            depth, ts = opt["vib"]
            cents += depth * np.sin(2 * np.pi * 5.2 * tt) * np.clip((tt - ts) / 0.3, 0, 1)
        if np.any(cents):
            y = bend(y, cents)
        tr.add(y[: n_samples(length)], at, vel)
    return zither_body(tr.buf, body)


def _make_room_ir():
    """一间小木屋的混响：几次早期反射 + 0.55 秒左右、越往后越暗的尾巴（能量归一到 1）"""
    rng = rng_for("room")
    rt60, length = 0.55, 0.7
    t = time_axis(length)
    tail = sos_filter(rng.standard_normal(len(t)), "lowpass", 5000, 2)
    tail *= decay(t, rt60) * np.clip(t / 0.02, 0, 1)
    tail *= 0.6 + 0.4 * decay(t, 0.15)          # 前面亮一点
    for ms, gain in [(5.3, 0.55), (8.9, -0.42), (13.1, 0.35), (19.7, -0.27), (27.3, 0.2), (36.1, -0.15)]:
        tail[n_samples(ms / 1000)] += gain * 10
    tail = sos_filter(tail, "lowpass", 7000, 1)
    return tail / np.sqrt(np.sum(tail ** 2))


ROOM_IR = _make_room_ir()


# ---------------------------------------------------------------- 音效配方（18 个，其中 6 个现在跳过，见 FROM_KENNEY）

SOUNDS: dict[str, dict] = {}


def sfx(sid, *, rms, dur, fade, room, zh):
    """登记一个音效。rms：最响 100 毫秒的目标 RMS（dBFS）；dur：最长多少秒；
    fade：结尾淡出多少秒；room：混响多少；zh：中文名"""
    def deco(fn):
        SOUNDS[sid] = dict(fn=fn, rms=rms, dur=dur, fade=fade, room=room, zh=zh)
        return fn
    return deco


@sfx("tap", rms=-22, dur=0.085, fade=0.03, room=0.05, zh="点到东西")
def make_tap(rng):
    # 小木块：主音 1.24k，带几个不成倍数的木头泛音，下面一点 560Hz 的共鸣
    wood = modal(0.1, [(1240, 1.0, 0.05), (2930, 0.4, 0.02), (4150, 0.14, 0.011), (560, 0.35, 0.06)])
    return mix(wood, (click(rng, 0.0012, (1500, 6000)), 0.0, 0.2))


@sfx("button", rms=-22, dur=0.14, fade=0.05, room=0.07, zh="按按钮")
def make_button(rng):
    # 木鱼：比 tap 低、圆，敲下去那一瞬间音略高再落回来，空心的感觉
    tok = modal(0.16, [(790, 1.0, 0.10), (1730, 0.26, 0.04), (2680, 0.09, 0.016), (395, 0.22, 0.07)],
                glide=(1.05, 0.012))
    return mix(tok, (click(rng, 0.001, (1800, 4500)), 0.0, 0.2))


@sfx("canister", rms=-20, dur=0.36, fade=0.11, room=0.08, zh="放茶叶")
def make_canister(rng):
    dur = 0.38
    t = time_axis(dur)
    # 底子：一层轻轻的沙沙，音量随机地起伏（茶叶一小撮一小撮地落）
    bed = norm_rms(sos_filter(rng.standard_normal(len(t)), "bandpass", (1400, 5000), 2))
    rustle = np.clip(1 + 0.45 * smooth_noise(rng, len(t), 45), 0.2, None)
    bed *= rustle * (0.35 + 0.65 * np.exp(-t / 0.12)) * np.clip(1 - t / dur, 0, 1) ** 0.7
    # 几粒小颗粒：干茶叶碰到杯壁，开头密、后面稀，单粒不会特别响
    grains = crackle(dur, lambda tt: 90 * np.exp(-tt / 0.1) + 15, rng, (1500, 6000),
                     amp_env=lambda tt: 0.4 + 0.6 * np.exp(-tt / 0.13), spread=0.3)
    grains /= np.abs(grains).max() + 1e-12      # 颗粒很稀，按峰值归一（按 RMS 会把单粒放得太响）
    tr = Track().add(bed, 0, 1.0).add(grains, 0, 3.0)
    # 两粒碰到瓷杯：非常轻的「叮」
    for at, f in [(0.03, 3650), (0.12, 4150)]:
        tr.add(modal(0.12, [(f, 1.0, 0.06), (f * 1.58, 0.3, 0.03)]), at, 0.1)
    return sos_filter(tr.buf, "lowpass", 7000, 2)


@sfx("pour", rms=-18, dur=0.92, fade=0.2, room=0.12, zh="冲热水")
def make_pour(rng):
    dur = 0.95
    t = time_axis(dur)
    u = t / dur
    # 杯里的空气柱越来越短，共鸣的音越来越高（越接近装满升得越快）
    fc = 520 / (1 - 0.62 * u)              # 520Hz → 约 1370Hz
    noise = rng.standard_normal(len(t))
    flutter = 1 + 0.3 * smooth_noise(rng, len(t), 16)   # 水流的颤动
    res = norm_rms(svf(noise, fc, 5.0, "bp")) * flutter
    res2 = norm_rms(svf(noise, fc * 2.02, 4.0, "bp")) * flutter
    # 水花：开头水冲到杯底最响，后面被水面接住，小一点
    splash = norm_rms(sos_filter(rng.standard_normal(len(t)), "bandpass", (1600, 6500), 2))
    splash *= (0.45 + 0.55 * np.exp(-t / 0.08)) * (1 + 0.4 * smooth_noise(rng, len(t), 30))
    # 气泡：很多小气泡，音跟着杯子的共鸣走
    bub = Track()
    tt = 0.0
    while tt < dur - 0.05:
        f = fc[n_samples(tt)] * rng.uniform(0.8, 2.4)
        bub.add(bubble(f, 0.035, rng.uniform(0.012, 0.03), rng.uniform(0.15, 0.4)), tt,
                rng.lognormal(0, 0.4))
        tt += rng.exponential(1 / 55)
    bub_sig = norm_rms(bub.buf[: len(t)]) if len(bub.buf) >= len(t) else norm_rms(np.pad(bub.buf, (0, len(t) - len(bub.buf))))
    # 两声低一点的「咕嘟」
    glug = mix((bubble(330, 0.07, 0.055, 0.8), 0.2, 1.0), (bubble(410, 0.06, 0.05, 0.7), 0.56, 0.8))
    glug = np.pad(glug, (0, max(0, len(t) - len(glug))))[: len(t)]
    body = 1.0 * res + 0.3 * res2 + 0.45 * splash + 0.4 * bub_sig + 1.6 * glug
    env = 0.8 + 0.2 * np.clip(t / 0.05, 0, 1)
    return sos_filter(body * env, "lowpass", 8000, 2)


@sfx("ready", rms=-18, dur=0.85, fade=0.35, room=0.18, zh="茶泡好了")
def make_ready(rng):
    # 一个清亮的小铃：A6（D 宫的「徵」，五声音阶里的高音）
    return bell(hz("A6"), 0.95, t60=1.3, rng=rng)


@sfx("serve", rms=-19.5, dur=0.3, fade=0.12, room=0.1, zh="端给客人")
def make_serve(rng):
    dur = 0.32
    t = time_axis(dur)
    u = t / dur
    # 「嗖」：带通的中心先往上扫（东西从身边过去），最后稍微往下落
    fc = np.where(u < 0.45, 650 * 4.0 ** (u / 0.45), 2600 * (1700 / 2600) ** ((u - 0.45) / 0.55))
    n = rng.standard_normal(len(t))
    w = norm_rms(svf(n, fc, 1.6, "bp")) + 0.35 * norm_rms(svf(n, fc * 2.1, 2.0, "bp"))
    env = np.where(t < 0.1, 0.35 + 0.65 * (t / 0.1) ** 1.5, np.clip(1 - (t - 0.1) / 0.22, 0, 1) ** 2)
    return sos_filter(w * env, "lowpass", 7000, 2)


@sfx("coin", rms=-18, dur=0.5, fade=0.18, room=0.12, zh="收钱")
def make_coin(rng):
    tr = Track()
    ratios = [1.0, 1.52, 2.17, 2.79, 3.61]     # 铜钱的泛音不成整数倍，听起来是金属
    amps = [1.0, 0.6, 0.38, 0.2, 0.08]
    t60s = [0.22, 0.14, 0.09, 0.06, 0.04]
    for at, f0, a in [(0.0, 1760, 1.0), (0.072, 2050, 0.75), (0.158, 1890, 0.62)]:
        modes = [(f0 * r * rng.uniform(0.985, 1.015), am, tt * rng.uniform(0.85, 1.15))
                 for r, am, tt in zip(ratios, amps, t60s)]
        tr.add(modal(0.4, modes), at, a)
        tr.add(click(rng, 0.0008, (2500, 8000)), at, a * 0.15)
    # 铜钱落在木头柜台上：一点木头的闷声，让它暖一点、不那么尖
    tr.add(modal(0.1, [(430, 1.0, 0.05), (980, 0.4, 0.03)]), 0.0, 0.25)
    return sos_filter(tr.buf, "lowpass", 7500, 2)


@sfx("happy", rms=-18, dur=0.62, fade=0.25, room=0.15, zh="客人开心")
def make_happy(rng):
    # 古筝往上两个音：A4 → D5（徵 → 宫），第二个音带一点古筝的上滑音
    notes = [(0.0, "A4", 0.8), (0.11, "D5", 0.95, {"slide_from": (-60, 0.045)})]
    return zither(notes, 0.7, rng, t60=1.2, tone=0.2)


@sfx("angry", rms=-19, dur=0.68, fade=0.3, room=0.15, zh="客人生气走了")
def make_angry(rng):
    # 往下两个音：E4 → B3（商 → 羽），暗一点、慢一点，第二个音的尾巴往下沉一点（叹气），不是失败音
    notes = [(0.0, "E4", 0.75, {"tone": 0.32}),
             (0.2, "B3", 0.8, {"tone": 0.34, "sigh": (-40, 0.12, 0.3)})]
    return zither(notes, 0.75, rng, t60=1.0)


@sfx("combo", rms=-17, dur=0.5, fade=0.22, room=0.15, zh="连击")
def make_combo(rng):
    # 「叮铃」：B5 → F#6 两声小铃（游戏里会升高到 1.12、1.25…倍，所以基音放低一点、高泛音收着）
    b1 = bell(hz("B5"), 0.55, t60=0.9, rng=rng, bright=0.8)
    b2 = bell(hz("F#6"), 0.5, t60=0.8, rng=rng, bright=0.7, max_hz=7000)
    return mix(b1, (b2, 0.065, 0.78))


@sfx("bucket", rms=-18, dur=0.42, fade=0.15, room=0.12, zh="倒进小木桶")
def make_bucket(rng):
    dur = 0.45
    t = time_axis(dur)
    tr = Track()
    # 水泼进桶：一团低一点的水花
    splash = norm_rms(sos_filter(rng.standard_normal(len(t)), "bandpass", (350, 2600), 2))
    splash *= decay(t, 0.22) * (0.6 + 0.4 * np.abs(smooth_noise(rng, len(t), 40)))
    tr.add(splash, 0.0, 0.45)
    # 「噗」：几个往上滑的低水泡（比 pour 的低，但留在手机小喇叭放得出来的范围）
    tr.add(bubble(300, 0.09, 0.08, 1.3), 0.0, 1.0)
    tr.add(bubble(400, 0.07, 0.06, 1.0), 0.045, 0.65)
    tr.add(bubble(520, 0.05, 0.04, 0.8), 0.1, 0.4)
    for _ in range(6):     # 后面几个小水泡
        tr.add(bubble(rng.uniform(650, 1400), 0.03, 0.02, 0.3), rng.uniform(0.12, 0.32), rng.uniform(0.08, 0.18))
    # 木桶本身轻轻「咚」一下
    tr.add(modal(0.2, [(230, 1.0, 0.12), (520, 0.6, 0.07), (950, 0.3, 0.035)]), 0.0, 0.4)
    return sos_filter(tr.buf, "lowpass", 5000, 2)


@sfx("wrong", rms=-20, dur=0.25, fade=0.08, room=0.1, zh="不要这个/茶盘满了")
def make_wrong(rng):
    # 低一点的木头「咚」，敲下去音略高再落回来；上面几个泛音让手机小喇叭也听得见
    dong = modal(0.28, [(310, 1.0, 0.16), (720, 0.75, 0.10), (1240, 0.4, 0.05), (1800, 0.12, 0.025)],
                 glide=(1.12, 0.03))
    return mix(dong, (click(rng, 0.002, (0, 1800)), 0.0, 0.15))


def paper(rng, dur, fc, env, crack_rate):
    """纸张「唰」：随时间变的带通噪声 + 纸的小噼啪"""
    t = time_axis(dur)
    swish = norm_rms(svf(rng.standard_normal(len(t)), fc, 0.9, "bp"))
    crack = norm_rms(crackle(dur, crack_rate, rng, (1800, 6500), spread=0.35))
    return (swish + 0.4 * crack) * env


@sfx("open", rms=-20, dur=0.3, fade=0.12, room=0.1, zh="弹窗打开")
def make_open(rng):
    dur = 0.32
    t = time_axis(dur)
    u = t / dur
    # 纸展开：越展越亮（带通往上扫）；再加一声很轻的高音拨弦 A5
    env = (0.45 + 0.55 * np.clip(t / 0.03, 0, 1)) * (1 - u) ** 1.4
    p = paper(rng, dur, 1400 * (4800 / 1400) ** u, env, 160)
    s = zither([(0.0, "A5", 1.0)], 0.3, rng, t60=0.8, tone=0.28)
    return mix(sos_filter(p, "lowpass", 9000, 2), (s, 0.025, 0.45))


@sfx("close", rms=-20.5, dur=0.25, fade=0.1, room=0.1, zh="弹窗关上")
def make_close(rng):
    dur = 0.26
    t = time_axis(dur)
    u = t / dur
    # 和 open 反过来：带通往下扫，拨弦低一点（D5），最后纸合上轻轻「嗒」一下
    env = (0.6 + 0.4 * np.clip(t / 0.012, 0, 1)) * (1 - u) ** 1.8
    p = paper(rng, dur, 3800 * (1200 / 3800) ** u, env, 140)
    s = zither([(0.0, "D5", 1.0)], 0.25, rng, t60=0.7, tone=0.3)
    pat = click(rng, 0.012, (400, 1500), total=0.05)
    return mix(sos_filter(p, "lowpass", 6500, 2), (s, 0.02, 0.45), (pat, 0.13, 0.3))


@sfx("star", rms=-17.5, dur=0.68, fade=0.3, room=0.2, zh="亮一颗星")
def make_star(rng):
    # 三个铃的快琶音 D6 F#6 A6（宫、角、徵），再撒两粒更高更轻的小亮点
    tr = Track()
    tr.add(bell(hz("D6"), 0.7, t60=0.9, rng=rng), 0.0, 0.75)
    tr.add(bell(hz("F#6"), 0.66, t60=0.85, rng=rng), 0.05, 0.8)
    tr.add(bell(hz("A6"), 0.62, t60=0.9, rng=rng), 0.10, 1.0)
    tr.add(bell(hz("D7"), 0.45, t60=0.4, rng=rng, bright=0.6), 0.16, 0.22)
    tr.add(bell(hz("F#7"), 0.4, t60=0.3, rng=rng, bright=0.5, max_hz=7000), 0.23, 0.12)
    return tr.buf


GLISS_UP = ["D4", "E4", "F#4", "A4", "B4", "D5", "E5", "F#5"]


def gliss(names, start, step, v0, v1, rng):
    """古筝的刮奏：一串很快的上行音，越来越响"""
    out = []
    for i, nm in enumerate(names):
        jitter = 0.0 if i == 0 else rng.uniform(-0.003, 0.003)
        v = v0 + (v1 - v0) * i / max(1, len(names) - 1)
        out.append((start + i * step + jitter, nm, v, {"tone": 0.24}))
    return out


@sfx("jingleOpen", rms=-16.5, dur=2.0, fade=0.55, room=0.16, zh="开门营业")
def make_jingle_open(rng):
    # 刮奏 D4→F#5，落到 A5，「A5 — B5 A5 — D6」，最后的 D6 带八度和低音，揉弦慢慢收
    notes = gliss(GLISS_UP, 0.0, 0.03, 0.4, 0.7, rng) + [
        (0.0, "D3", 0.5),
        (0.27, "A5", 0.9),
        (0.50, "B5", 0.72),
        (0.62, "A5", 0.66),
        (0.80, "D6", 1.0, {"vib": (9, 0.35), "t60": 2.2}),
        (0.80, "D5", 0.6, {"t60": 2.4}),
        (0.80, "A4", 0.45, {"t60": 2.4}),
        (0.80, "D3", 0.65, {"t60": 3.0}),
    ]
    return zither(notes, 2.1, rng)


@sfx("jingleClear", rms=-16.5, dur=3.0, fade=0.8, room=0.18, zh="打烊过关")
def make_jingle_clear(rng):
    # 温暖、满足：「角 徵 羽 宫' — 商' 宫' 羽 徵 — 宫'」，慢一点、暗一点，最后加两声轻铃
    notes = [
        (0.00, "D3", 0.55), (0.00, "F#4", 0.75),
        (0.18, "A4", 0.7), (0.36, "B4", 0.75), (0.54, "D5", 0.9), (0.54, "A3", 0.45),
        (0.90, "E5", 0.78), (1.08, "D5", 0.72), (1.26, "B4", 0.72), (1.48, "A4", 0.8), (1.48, "A3", 0.45),
        (1.86, "D5", 0.95, {"vib": (10, 0.4), "t60": 2.6}), (1.86, "F#4", 0.42, {"t60": 2.6}),
        (1.86, "A3", 0.5, {"t60": 3.0}), (1.86, "D3", 0.65, {"t60": 3.2}),
    ]
    z = zither(notes, 3.1, rng, tone=0.26)
    tr = Track().add(z)
    tr.add(bell(hz("D6"), 1.2, t60=1.2, rng=rng, bright=0.6), 0.54, 0.16)
    tr.add(bell(hz("D6"), 1.25, t60=1.5, rng=rng, bright=0.7), 1.86, 0.32)
    tr.add(bell(hz("A6"), 1.2, t60=1.3, rng=rng, bright=0.6), 1.93, 0.2)
    return tr.buf


@sfx("jingleThree", rms=-16.5, dur=3.2, fade=0.8, room=0.2, zh="三颗星")
def make_jingle_three(rng):
    # 比过关更亮更欢：刮奏上去，「角 徵 羽 徵 角 徵 — 宫'」落在高八度的 D6，
    # 再接一串铃的琶音 D6 F#6 A6 B6 D7，和两声轻轻的回响
    notes = gliss(GLISS_UP[:7], 0.0, 0.026, 0.45, 0.72, rng) + [
        (0.0, "D3", 0.55),
        (0.22, "F#5", 0.85), (0.36, "A5", 0.8), (0.50, "B5", 0.85), (0.64, "A5", 0.75),
        (0.78, "F#5", 0.75), (0.92, "A5", 0.85),
        (1.10, "D6", 1.0, {"vib": (9, 0.4), "t60": 2.4}), (1.10, "A5", 0.45, {"t60": 2.4}),
        (1.10, "D5", 0.55, {"t60": 2.6}), (1.10, "A3", 0.45, {"t60": 3.0}), (1.10, "D3", 0.65, {"t60": 3.2}),
    ]
    z = zither(notes, 3.3, rng, tone=0.2)
    tr = Track().add(z)
    for at, nm, g in [(1.16, "D6", 0.55), (1.22, "F#6", 0.52), (1.28, "A6", 0.5), (1.34, "B6", 0.48),
                      (1.40, "D7", 0.45), (1.55, "A6", 0.22), (1.68, "D7", 0.18)]:
        tr.add(bell(hz(nm), 1.9, t60=1.4, rng=rng, bright=0.7, max_hz=8000), at, g)
    return tr.buf


# ---------------------------------------------------------------- 收尾、响度、检查

def max_rms_db(x, win=0.1):
    """最响的 100 毫秒窗口的 RMS（dBFS）。声音不到 100 毫秒时，按 100 毫秒算（后面补零）"""
    w = n_samples(win)
    sq = np.concatenate([[0.0], np.cumsum(np.pad(np.asarray(x, float), (0, w)) ** 2)])
    sums = sq[w:] - sq[:-w]
    return 10 * np.log10(max(sums.max() / w, 1e-20))


def limit(x, ceiling_db):
    """很快的峰值限幅（2 毫秒前瞻，不会超过上限）。返回 (限幅后的声音, 最多压了几 dB)"""
    c = 10 ** (ceiling_db / 20)
    need = np.minimum(1.0, c / np.maximum(np.abs(x), 1e-12))
    if need.min() >= 1.0:
        return x, 0.0
    look = n_samples(0.002)
    g = minimum_filter1d(need, size=2 * look + 1, mode="nearest")
    g = uniform_filter1d(g, size=look | 1, mode="nearest")
    return x * g, float(-20 * np.log10(g.min()))


def finish(x, spec):
    """混响 → 去低频和刺耳的高频 → 截掉尾巴、淡出 → 开头 1.5 毫秒淡入 → 调响度 → 限幅"""
    x = np.asarray(x, float)
    if spec["room"] > 0:
        wet = sos_filter(signal.fftconvolve(x, ROOM_IR), "highpass", 250, 2)
        x = np.pad(x, (0, len(wet) - len(x))) + spec["room"] * wet
    x = sos_filter(x, "highpass", 90, 2)      # 手机放不出来的低频、直流
    x = sos_filter(x, "lowpass", 12000, 2)    # 顶上收一点，不刺耳
    # 结尾：自然衰减到峰值以下 50 dB 的地方，或者到规定的最长时长；最后一段余弦淡出到 0
    peak = np.abs(x).max()
    env = maximum_filter1d(np.abs(x), n_samples(0.01))
    above = np.nonzero(env > peak * 10 ** (-50 / 20))[0]
    end = min(int(above[-1]) + 1, n_samples(spec["dur"]))
    x = x[:end].copy()
    nf = min(n_samples(spec["fade"]), int(end * 0.7))
    x[end - nf:] *= 0.5 * (1 + np.cos(np.pi * np.linspace(0, 1, nf)))
    # 开头：第一个采样就出声，只有 1.5 毫秒的淡入防爆音
    ni = n_samples(0.0015)
    x[:ni] *= 0.5 * (1 - np.cos(np.pi * np.arange(ni) / ni))
    gr = 0.0
    for _ in range(3):
        x *= 10 ** ((spec["rms"] - max_rms_db(x)) / 20)
        x, g = limit(x, LIMIT_DB)
        gr = max(gr, g)
    # 淡出的最后一段已经小到 -62 dBFS 以下（听不见），直接截掉，再补 8 毫秒淡出，结尾不拖静音
    loud = np.nonzero(maximum_filter1d(np.abs(x), n_samples(0.005)) > 10 ** (-62 / 20))[0]
    end = int(loud[-1]) + 1
    if end < len(x) - n_samples(0.008):
        x = x[:end].copy()
        nf = n_samples(0.008)
        x[-nf:] *= 0.5 * (1 + np.cos(np.pi * np.linspace(0, 1, nf)))
    return x, gr


K_SHELF = ([1.53512485958697, -2.69169618940638, 1.19839281085285], [1.0, -1.69065929318241, 0.73248077421585])
K_HIGHPASS = ([1.0, -2.0, 1.0], [1.0, -1.99004745483398, 0.99007225036621])


def k_weight(x):
    """ITU-R BS.1770 的 K 加权（48kHz 系数），用来估计人耳听着有多响"""
    y = signal.lfilter(*K_SHELF, x)
    return signal.lfilter(*K_HIGHPASS, y)


def measure(x):
    """量一个声音：时长、峰值、最响 100 毫秒 RMS、削波、开头结尾、低频占比、亮度"""
    x = np.asarray(x, float)

    def db(v):
        return float(20 * np.log10(max(float(v), 1e-12)))

    peak = float(np.abs(x).max())
    tp = float(np.abs(signal.resample_poly(x, 4, 1)).max())
    n5 = n_samples(0.005)
    head, tail = x[:n5], x[-n5:]
    onset = int(np.argmax(np.abs(x) > peak * 10 ** (-40 / 20)))
    quiet = np.abs(x) > 10 ** (-60 / 20)
    tail_silence = len(x) - (int(np.nonzero(quiet)[0][-1]) + 1) if quiet.any() else len(x)
    spec = np.abs(np.fft.rfft(x, max(len(x), 8192))) ** 2
    freqs = np.fft.rfftfreq(max(len(x), 8192), 1 / SR)
    total = spec.sum() + 1e-20
    diffs = np.abs(np.diff(x))
    phone = sos_filter(x, "highpass", 350, 2)   # 粗略模拟手机小喇叭（350Hz 以下基本出不来）
    return dict(
        duration_s=round(len(x) / SR, 4),
        peak_dbfs=round(db(peak), 2),
        true_peak_dbfs=round(db(tp), 2),
        rms100_dbfs=round(max_rms_db(x), 2),
        k100_db=round(max_rms_db(k_weight(x)) - 0.691, 2),
        phone_k100_db=round(max_rms_db(k_weight(phone)) - 0.691, 2),
        clipped_samples=int((np.abs(x) >= 0.999).sum()),
        first_sample=round(float(x[0]), 6),
        last_sample=round(float(x[-1]), 6),
        head5_rel_db=round(db(np.abs(head).max()) - db(peak), 1),
        tail5_rel_db=round(db(np.abs(tail).max()) - db(peak), 1),
        head_max_step_rel=round(float(diffs[:n5].max() / (diffs.max() + 1e-12)), 3),
        tail_max_step_rel=round(float(diffs[-n5:].max() / (diffs.max() + 1e-12)), 3),
        onset_ms=round(onset / SR * 1000, 2),
        tail_silence_ms=round(tail_silence / SR * 1000, 2),
        low300_pct=round(float(spec[freqs < 300].sum() / total * 100), 1),
        above5k_pct=round(float(spec[freqs > 5000].sum() / total * 100), 1),
        centroid_hz=round(float((spec * freqs).sum() / total)),
    )


# ---------------------------------------------------------------- ffmpeg

def find_ffmpeg() -> str:
    p = shutil.which("ffmpeg")
    if p:
        return p
    base = Path(os.environ.get("LOCALAPPDATA", "")) / "Microsoft" / "WinGet" / "Packages"
    for c in sorted(base.glob("Gyan.FFmpeg*/**/bin/ffmpeg.exe")):
        return str(c)
    sys.exit("找不到 ffmpeg：请确认 winget 装的 Gyan.FFmpeg.Essentials 还在")


def encode_mp3(ffmpeg, wav_path, mp3_path):
    cmd = [ffmpeg, "-hide_banner", "-loglevel", "error", "-y", "-i", str(wav_path),
           "-map_metadata", "-1", "-ac", "1", "-ar", str(SR),
           "-c:a", "libmp3lame", "-q:a", MP3_QUALITY, "-id3v2_version", "0", "-write_id3v1", "0",
           str(mp3_path)]
    subprocess.run(cmd, check=True)


def decode(ffmpeg, path) -> np.ndarray:
    cmd = [ffmpeg, "-v", "error", "-i", str(path), "-f", "f32le", "-ac", "1", "-ar", str(SR), "-"]
    raw = subprocess.run(cmd, check=True, capture_output=True).stdout
    return np.frombuffer(raw, dtype="<f4").astype(float)


# ---------------------------------------------------------------- 一览图

def load_font(size):
    from PIL import ImageFont
    for f in ("C:/Windows/Fonts/msyh.ttc", "C:/Windows/Fonts/simhei.ttf"):
        if Path(f).exists():
            return ImageFont.truetype(f, size)
    return ImageFont.load_default()


SPEC_COLORS = [(0.0, (16, 14, 28)), (0.35, (72, 34, 110)), (0.6, (186, 62, 84)),
               (0.82, (244, 150, 52)), (1.0, (252, 248, 196))]


def colormap(v):
    v = np.clip(v, 0, 1)
    stops = np.array([s for s, _ in SPEC_COLORS])
    cols = np.array([c for _, c in SPEC_COLORS], float)
    return np.stack([np.interp(v, stops, cols[:, i]) for i in range(3)], axis=-1).astype(np.uint8)


def draw_overview(rows, path):
    """rows: [(id, 中文名, 解码后的波形, 检查数字, 文件字节数)]"""
    from PIL import Image, ImageDraw
    W, ROW, TOP = 1660, 104, 58
    X_WAVE, W_WAVE = 268, 520
    X_SPEC, W_SPEC = 800, 560
    X_HEAD, X_TAIL, W_ZOOM = 1374, 1514, 130
    H = TOP + ROW * len(rows) + 16
    img = Image.new("RGB", (W, H), (250, 246, 238))
    d = ImageDraw.Draw(img)
    f_title, f_name, f_small = load_font(18), load_font(15), load_font(12)
    d.text((12, 10), "《午后茶馆》音效一览（从 MP3 解码回来画的）  波形：满格 = 0 dBFS，虚线 = -3 dBFS   频谱：对数频率 60Hz～16kHz，亮 = 响（每行自己归一，看 75 dB）",
           fill=(60, 40, 20), font=f_title)
    d.text((X_HEAD, 36), "开头 5 毫秒", fill=(90, 70, 50), font=f_small)
    d.text((X_TAIL, 36), "结尾 5 毫秒", fill=(90, 70, 50), font=f_small)
    d.text((X_WAVE, 36), "波形（每行按自己的时长铺满）", fill=(90, 70, 50), font=f_small)
    d.text((X_SPEC, 36), "频谱（横线：100、300、1k、3k、10k Hz）", fill=(90, 70, 50), font=f_small)
    f_lo, f_hi = 60.0, 16000.0
    for i, (sid, zh, x, st, size) in enumerate(rows):
        y0 = TOP + i * ROW
        h = ROW - 14
        mid = y0 + h // 2
        if i % 2 == 0:
            d.rectangle([0, y0 - 4, W, y0 + ROW - 10], fill=(244, 238, 226))
        d.text((10, y0), f"{sid}  {zh}", fill=(40, 28, 16), font=f_name)
        d.text((10, y0 + 22), f"{st['duration_s']:.3f}s  {size / 1024:.1f}KB", fill=(70, 55, 40), font=f_small)
        d.text((10, y0 + 38), f"峰值 {st['peak_dbfs']:.1f}  RMS100 {st['rms100_dbfs']:.1f} dBFS", fill=(70, 55, 40), font=f_small)
        d.text((10, y0 + 54), f"K加权 {st['k100_db']:.1f}  手机 {st['phone_k100_db']:.1f}", fill=(70, 55, 40), font=f_small)
        d.text((10, y0 + 70), f"头{st['head5_rel_db']:.0f}dB 尾{st['tail5_rel_db']:.0f}dB 起声{st['onset_ms']:.1f}ms", fill=(70, 55, 40), font=f_small)
        # 波形
        d.rectangle([X_WAVE, y0, X_WAVE + W_WAVE, y0 + h], fill=(255, 252, 245), outline=(200, 185, 160))
        for lv in (0.708, -0.708):
            yy = int(mid - lv * h / 2)
            for xx in range(X_WAVE, X_WAVE + W_WAVE, 6):
                d.line([xx, yy, xx + 3, yy], fill=(220, 120, 100))
        edges = np.linspace(0, len(x), W_WAVE + 1).astype(int)
        for px in range(W_WAVE):
            seg = x[edges[px]:max(edges[px + 1], edges[px] + 1)]
            hi_, lo_ = float(seg.max()), float(seg.min())
            d.line([X_WAVE + px, int(mid - hi_ * h / 2), X_WAVE + px, int(mid - lo_ * h / 2)], fill=(60, 110, 120))
        # 频谱
        nfft = 1024
        win = np.hanning(nfft)
        padded = np.pad(x, (nfft // 2, nfft // 2))
        centers = np.linspace(0, len(x), W_SPEC).astype(int)
        frames = np.stack([padded[c:c + nfft] * win for c in centers])
        mag = 20 * np.log10(np.abs(np.fft.rfft(frames, axis=1)) + 1e-9)
        mag -= mag.max()
        bins_hz = np.fft.rfftfreq(nfft, 1 / SR)
        rows_hz = f_lo * (f_hi / f_lo) ** (1 - (np.arange(h) + 0.5) / h)
        grid = np.stack([np.interp(rows_hz, bins_hz, mag[c]) for c in range(W_SPEC)], axis=1)
        im = Image.fromarray(colormap((grid + 75) / 75), "RGB")
        img.paste(im, (X_SPEC, y0))
        for fz in (100, 300, 1000, 3000, 10000):
            yy = y0 + int((1 - np.log(fz / f_lo) / np.log(f_hi / f_lo)) * h)
            d.line([X_SPEC, yy, X_SPEC + 6, yy], fill=(230, 230, 230))
        # 开头、结尾 5 毫秒（纵轴按这个声音自己的峰值）
        pk = np.abs(x).max() + 1e-12
        for xz, seg in ((X_HEAD, x[:n_samples(0.005)]), (X_TAIL, x[-n_samples(0.005):])):
            d.rectangle([xz, y0, xz + W_ZOOM, y0 + h], fill=(255, 252, 245), outline=(200, 185, 160))
            d.line([xz, mid, xz + W_ZOOM, mid], fill=(225, 215, 200))
            pts = [(xz + j * W_ZOOM / max(1, len(seg) - 1), mid - seg[j] / pk * h / 2) for j in range(len(seg))]
            d.line(pts, fill=(170, 70, 50), width=1)
    img.save(path)


# ---------------------------------------------------------------- 主程序

def main():
    ap = argparse.ArgumentParser(description="合成《午后茶馆》的 12 个音效（另外 6 个改用 Kenney 素材）")
    ap.add_argument("--only", default="", help="只重做这几个，用逗号分开，例如 pour,coin")
    ap.add_argument("--scratch", default=str(DEFAULT_SCRATCH), help="草稿目录（WAV、一览图、检查数字）")
    args = ap.parse_args()

    scratch = Path(args.scratch)
    wav_dir = scratch / "wav"
    wav_dir.mkdir(parents=True, exist_ok=True)
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    ffmpeg = find_ffmpeg()

    # 这几个现在用 Kenney 的 CC0 素材（tools/sfx_kenney.py --install 放进游戏），这里不再合成，免得盖掉
    todo = [s for s in args.only.split(",") if s] or [s for s in SOUNDS if s not in FROM_KENNEY]
    if set(todo) & FROM_KENNEY:
        sys.exit(f"这几个现在用 Kenney 的素材，不在这里合成：{sorted(set(todo) & FROM_KENNEY)}")
    unknown = [s for s in todo if s not in SOUNDS]
    if unknown:
        sys.exit(f"没有这些音效：{unknown}")

    limiter_db: dict[str, float] = {}
    stats_path = scratch / "stats.json"
    old = json.loads(stats_path.read_text("utf-8")) if stats_path.exists() else {}

    for sid in todo:
        spec = SOUNDS[sid]
        raw = spec["fn"](rng_for(sid))
        x, gr = finish(raw, spec)
        wav_path = wav_dir / f"{sid}.wav"
        mp3_path = OUT_DIR / f"{sid}.mp3"
        # 编码后峰值超过 -3 dBFS 就整体压一点再编一次
        for _ in range(4):
            wavfile.write(wav_path, SR, x.astype(np.float32))
            encode_mp3(ffmpeg, wav_path, mp3_path)
            dec_peak = 20 * np.log10(np.abs(decode(ffmpeg, mp3_path)).max() + 1e-12)
            if dec_peak <= MP3_PEAK_MAX_DB - 0.1:
                break
            x = x * 10 ** ((MP3_PEAK_MAX_DB - 0.3 - dec_peak) / 20)
        limiter_db[sid] = round(gr, 2)
        print(f"做好了 {sid:12s} {len(x) / SR:.3f}s  限幅最多压了 {gr:.1f} dB")

    # 这里的 12 个都从 MP3 解码回来检查一遍，画一览图
    results, rows = {}, []
    total_bytes = 0
    for sid, spec in SOUNDS.items():
        if sid in FROM_KENNEY:
            continue
        mp3_path = OUT_DIR / f"{sid}.mp3"
        wav_path = wav_dir / f"{sid}.wav"
        if not mp3_path.exists():
            print(f"缺 {sid}.mp3，跳过")
            continue
        dec = decode(ffmpeg, mp3_path)
        st = measure(dec)
        sr_w, w = wavfile.read(wav_path)
        st["wav"] = {k: v for k, v in measure(np.asarray(w, float)).items()
                     if k in ("duration_s", "peak_dbfs", "rms100_dbfs", "first_sample", "last_sample", "onset_ms")}
        st["bytes"] = mp3_path.stat().st_size
        st["target_rms_dbfs"] = spec["rms"]
        st["limiter_db"] = limiter_db.get(sid, old.get(sid, {}).get("limiter_db"))
        st["zh"] = spec["zh"]
        results[sid] = st
        total_bytes += st["bytes"]
        rows.append((sid, spec["zh"], dec, st, st["bytes"]))

    # 连击会被升高播放：看看升到 1.5、2 倍以后高频占多少
    if "combo" in results:
        dec = decode(ffmpeg, OUT_DIR / "combo.mp3")
        for rate in (1.25, 1.5, 2.0):
            pos = np.arange(0, len(dec) - 1, rate)
            y = np.interp(pos, np.arange(len(dec)), dec)
            m = measure(y)
            results["combo"][f"rate{rate}"] = {k: m[k] for k in ("centroid_hz", "above5k_pct", "k100_db")}

    stats_path.write_text(json.dumps(results, ensure_ascii=False, indent=1), "utf-8")
    draw_overview(rows, scratch / "overview.png")

    print()
    print(f"{'id':12s} {'时长s':>6s} {'KB':>5s} {'峰值':>6s} {'真峰':>6s} {'RMS100':>7s} {'K100':>6s} {'手机':>6s} "
          f"{'削波':>4s} {'头5ms':>6s} {'尾5ms':>6s} {'起声ms':>6s} {'<300%':>6s} {'>5k%':>5s} {'重心Hz':>6s} {'限幅dB':>6s}")
    for sid, st in results.items():
        print(f"{sid:12s} {st['duration_s']:6.3f} {st['bytes'] / 1024:5.1f} {st['peak_dbfs']:6.1f} "
              f"{st['true_peak_dbfs']:6.1f} {st['rms100_dbfs']:7.1f} {st['k100_db']:6.1f} {st['phone_k100_db']:6.1f} "
              f"{st['clipped_samples']:4d} {st['head5_rel_db']:6.1f} {st['tail5_rel_db']:6.1f} {st['onset_ms']:6.2f} "
              f"{st['low300_pct']:6.1f} {st['above5k_pct']:5.1f} {st['centroid_hz']:6d} {st['limiter_db'] or 0:6.1f}")
    print(f"\n一共 {len(results)} 个，{total_bytes / 1024:.1f} KB")
    if "combo" in results:
        print("combo 升高后：", {k: v for k, v in results["combo"].items() if k.startswith("rate")})


if __name__ == "__main__":
    main()
