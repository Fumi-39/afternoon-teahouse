"""接缝的做法和量法。

做法照 build_suno.py 的 render_loop（这里自己重写了一遍，verify_candidates.py 会拿真正的 render_loop 对答案）：
    听到的声音 = 原曲到 t1-0.25-xf → 交叉过渡（原曲结尾渐弱，原曲 [t0-0.25-xf, t0-0.25) 渐强）
                → 原曲 [t0-0.25, t0) → 原曲 [t0, …)

量「听不听得出来」用的是频谱通量（每 5 ms 一帧，对数幅度谱相邻两帧的差）：
- 正的通量 = 有声音冒出来（起音）；负的通量 = 有声音消失。
- 先把通量按 40 ms 的窗口加起来（耳朵分不清 40 ms 以内的先后），再拿接缝处「听到的」和两段原曲在同一位置
  本来就有的比：
    art_on    凭空多出来的起音（两段原曲在这 40 ms 里都没有这么多起音）
    art_off   凭空多出来的消失（两段原曲在这 40 ms 里都没有掉得这么快）——也就是「余音被切断」
    art_soft  接进来的那一段本来有的起音，被淡入削弱了多少（起音被削掉一半会发虚）
  art_on / art_off 再分两种：
    *_free    前后 40 ms 之内没有真正的起音盖着它 —— 这种才是会被听出来的
    *_merged  紧挨着一个接进来的真起音（比如正好切在重拍前面）—— 和那个起音并成一下，听起来只是「这一下更齐」
  所有数都用「全曲一个普通音符的起音有多强」做单位（1.0 = 相当于凭空多了 / 少了一个普通音符的起音）。
  J = art_on_free + art_off_free + art_soft，越小越好。
"""
import sys
from pathlib import Path

import numpy as np
from scipy import ndimage, signal

sys.path.insert(0, str(Path(__file__).resolve().parent))
import common as C  # noqa: E402

N_FFT = 1024
HOP = 240                      # 5 ms；一小节 = 480 帧，小节线正好落在帧上
BAR_FRAMES = int(round(C.BAR * C.SR / HOP))
WIN = signal.get_window("hann", N_FFT, fftbins=True)
LOG_GAIN = 1e3                 # 对数压缩：约 -60 dBFS 以下的成分基本不算


def crossfade(out_part: np.ndarray, in_part: np.ndarray) -> np.ndarray:
    """和 build_suno.py 的 crossfade 一样的公式（等功率，按两段的相关性修正）。"""
    assert out_part.shape == in_part.shape
    m = len(out_part)
    s = 0.5 - 0.5 * np.cos(np.pi * (np.arange(m) + 0.5) / m)
    a, b = out_part.mean(axis=1), in_part.mean(axis=1)
    denom = np.sqrt(np.sum(a * a) * np.sum(b * b))
    r = float(np.clip(np.sum(a * b) / denom, 0.0, 1.0)) if denom > 0 else 0.0
    norm = np.sqrt(s * s + (1 - s) * (1 - s) + 2 * r * s * (1 - s))
    w_in, w_out = s / norm, (1 - s) / norm
    return out_part * w_out[:, None] + in_part * w_in[:, None]


def render_heard(src: np.ndarray, t0: float, t1: float, xf: float, pre: float, post: float) -> np.ndarray:
    """循环播放时接缝前后实际听到的声音：从 t1-pre 起，过了接缝再放 post 秒（接缝 = t1 那一刻跳回 t0）。"""
    m, p = C.n(xf), C.n(C.SEAM_PAD)
    out = src[C.n(t1) - C.n(pre):C.n(t1)].copy()
    lead = src[C.n(t0) - p - m:C.n(t0)]
    out[-(p + m):-p] = crossfade(out[-(p + m):-p], lead[:m])
    out[-p:] = lead[m:]
    return np.concatenate([out, src[C.n(t0):C.n(t0) + C.n(post)]])


def log_frames(mono: np.ndarray, first_frame: int, n_frames: int, offset: int = 0) -> np.ndarray:
    """mono[offset 起] 里第 first_frame … 帧的对数幅度谱（帧中心 = 帧号 × HOP，按绝对采样点算）。"""
    idx = (np.arange(n_frames) + first_frame)[:, None] * HOP - N_FFT // 2 - offset + np.arange(N_FFT)[None, :]
    ok = (idx >= 0) & (idx < len(mono))
    seg = np.where(ok, mono[np.clip(idx, 0, len(mono) - 1)], 0.0) * WIN[None, :]
    mag = np.abs(np.fft.rfft(seg, axis=1)) / (WIN.sum() / 2.0)
    return np.log1p(LOG_GAIN * mag).astype(np.float32)


class Song:
    """整首歌的对数谱和通量，只算一次。

    channel = "mid"：用左右声道的和 (L+R)/2 算频谱（默认，所有扫描都用这个）；
    channel = "side"：用左右声道的差 (L-R)/2 算。这首歌的拨弦独奏左右分得很开（有些地方差比和还响），
    只看和会漏掉一部分，所以最后的候选两路都量一遍。音量（dBFS）不分这两路，一律是双声道的 RMS。
    """

    def __init__(self, channel: str = "mid"):
        assert channel in ("mid", "side")
        self.channel = channel
        self.st = C.load_stereo()
        self.mono = self.downmix(self.st)
        self.n_frames = len(self.mono) // HOP
        cache = C.ensure_out() / ("logspec.npy" if channel == "mid" else "logspec_side.npy")
        if cache.exists():
            self.L = np.load(cache)
        else:
            self.L = np.concatenate([log_frames(self.mono, a, min(4000, self.n_frames - a))
                                     for a in range(0, self.n_frames, 4000)])
            np.save(cache, self.L)
        d = np.diff(self.L, axis=0, prepend=self.L[:1])
        self.pos = np.maximum(d, 0.0).sum(axis=1)
        self.neg = np.maximum(-d, 0.0).sum(axis=1)
        self.times = np.arange(self.n_frames) * HOP / C.SR
        # 单位：全曲普通音符的起音有多强（起音峰值附近 40 ms 的通量总和的中位数）
        self.win = 8                                            # 40 ms
        pos_sm = ndimage.gaussian_filter1d(self.pos, 1.0)
        peaks = C.pick_onsets(self.times, pos_sm)
        self.onset_frames = peaks
        sums = np.array([self.pos[max(0, k - 4):k + 4].sum() for k in peaks])
        self.unit = float(np.median(sums))
        # 每个起音有多强（同样的单位）
        self.onset_strength = sums / self.unit
        # 10 ms 的音量曲线（dBFS），量「切的时候有多响」用
        p = np.square(self.st).mean(axis=1)
        k = C.SR // 100
        self.lev_t = (np.arange(len(p) // k) + 0.5) * k / C.SR
        self.lev = C.db10(p[:len(p) // k * k].reshape(-1, k).mean(axis=1))

    def downmix(self, x: np.ndarray) -> np.ndarray:
        """双声道 → 算频谱用的那一路"""
        return x.mean(axis=1) if self.channel == "mid" else (x[:, 0] - x[:, 1]) / 2.0

    def level(self, a: float, b: float) -> float:
        """[a, b) 的音量（dBFS）"""
        return C.rms_db(self.st[C.n(a):C.n(b)])

    def onsets_between(self, a: float, b: float) -> list:
        """[a, b) 里的起音：[(时间, 强度)]"""
        t = self.times[self.onset_frames]
        sel = (t >= a) & (t < b)
        return [(float(x), float(s)) for x, s in zip(t[sel], self.onset_strength[sel])]


def seam_artifacts(song: Song, t0: float, t1: float, xf: float) -> dict:
    """量一个接缝。t0、t1 要求是 5 ms 的整数倍，t1 - t0 是整数个小节（这样帧能对齐）。"""
    n0, n1 = C.n(t0), C.n(t1)
    lag = n1 - n0
    assert lag % HOP == 0 and n1 % HOP == 0, "t0、t1 要落在 5 ms 的格子上"
    m, p = C.n(xf), C.n(C.SEAM_PAD)
    fa, fb = n1 - p - m, n1 - p                    # 交叉过渡在「放出去的时间轴」上的起止采样点
    # 受影响的帧：窗口碰到 [fa, fb) 的那些
    f_first = (fa - N_FFT // 2) // HOP
    f_last = (fb + N_FFT // 2) // HOP + 1
    # 这一小段听到的声音（单声道）：先取放出去的原曲，再把过渡段和之后换掉
    a = f_first * HOP - N_FFT // 2
    b = f_last * HOP + N_FFT // 2
    heard = song.st[a:b].copy()
    heard[fa - a:fb - a] = crossfade(song.st[fa:fb], song.st[fa - lag:fb - lag])
    heard[fb - a:] = song.st[fb - lag:b - lag]
    hm = song.downmix(heard)
    L_mid = log_frames(hm, f_first, f_last - f_first + 1, offset=a)
    # 拼起来：过渡之前是放出去的原曲，之后是接进来的原曲（帧号减去 lag/HOP）
    margin = 24
    lf = lag // HOP
    L = np.concatenate([song.L[f_first - margin:f_first], L_mid,
                        song.L[f_last + 1 - lf:f_last + 1 - lf + margin]])
    d = np.diff(L, axis=0)
    frames = np.arange(f_first - margin + 1, f_last + 1 + margin)        # d[i] 对应的帧号（放出去的时间轴）
    k = np.ones(song.win)

    def win_sum(v):
        return np.convolve(v, k, mode="same")
    on_h, off_h = win_sum(np.maximum(d, 0.0).sum(axis=1)), win_sum(np.maximum(-d, 0.0).sum(axis=1))
    on_o, off_o = win_sum(song.pos[frames]), win_sum(song.neg[frames])
    on_i, off_i = win_sum(song.pos[frames - lf]), win_sum(song.neg[frames - lf])
    e_on = np.maximum(on_h - np.maximum(on_o, on_i), 0.0)
    e_off = np.maximum(off_h - np.maximum(off_o, off_i), 0.0)
    # 接进来的起音被削弱：只看过渡开始以后
    after_fa = frames * HOP >= fa
    e_soft = np.where(after_fa, np.maximum(on_i - on_h, 0.0), 0.0)
    # 哪些帧紧挨着一个「接进来的真起音」（强度 ≥ 0.5，而且是在过渡快结束或结束以后才起的，听得到完整的起音）
    real = song.onset_frames[song.onset_strength >= 0.5] + lf            # 换到放出去的时间轴
    real = real[(real * HOP >= fb - C.n(0.010)) & (real <= frames[-1])]
    merged = np.zeros(len(frames), dtype=bool)
    for r in real:
        merged |= np.abs(frames - r) <= song.win
    edge = 4                                                             # 两头各丢 4 帧（卷积的边缘）
    sl = slice(edge, len(frames) - edge)

    def mx(v, mask):
        w = v[sl][mask[sl]]
        return float(w.max() / song.unit) if len(w) else 0.0
    out = {"art_on_free": mx(e_on, ~merged), "art_on_merged": mx(e_on, merged),
           "art_off_free": mx(e_off, ~merged), "art_off_merged": mx(e_off, merged),
           "art_soft": mx(e_soft, np.ones(len(frames), dtype=bool))}
    out["J"] = out["art_on_free"] + out["art_off_free"] + out["art_soft"]
    return out


def seam_context(song: Song, t0: float, t1: float, xf: float) -> dict:
    """接缝前后的一些直接读数（dBFS、毫秒）。"""
    pad = C.SEAM_PAD
    fa1, fb1 = t1 - pad - xf, t1 - pad            # 过渡的起止（放出去的时间轴）
    fa0, fb0 = t0 - pad - xf, t0 - pad            # 同一段过渡在接进来那一侧的原曲时间
    # 切的那一刻，放出去的声音有多响；接进来的声音有多响
    cut_out = song.level(fa1 - 0.03, fa1)
    out_in_fade = song.level(fa1, fb1)
    in_in_fade = song.level(fa0, fb0)
    in_join = song.level(fb0 - 0.03, fb0)
    in_pad = song.level(fb0, t0)
    out_pad = song.level(fb1, t1)                 # 被整段换掉的那 0.25 秒原来有多响
    # 放出去那一侧：过渡开始前最后一个起音是多久以前
    prev_out = song.onsets_between(fa1 - 2.4, fa1)
    age = (fa1 - prev_out[-1][0]) * 1000.0 if prev_out else None
    # 放出去那一侧：过渡开始以后本来还有哪些起音（被换掉了）
    lost = song.onsets_between(fa1, t1)
    # 接进来那一侧：过渡里面的起音（会被淡入削弱）、过渡结束后到 t0 的起音（原样保留的弱起）
    in_fade_on = song.onsets_between(fa0 - 0.005, fb0)
    kept_pick = song.onsets_between(fb0, t0 - 0.01)
    nxt = song.onsets_between(fb0, fb0 + 1.2)
    next_ms = (nxt[0][0] - fb0) * 1000.0 if nxt else None
    return {"cut_out_db": round(cut_out, 1), "in_join_db": round(in_join, 1),
            "out_in_fade_db": round(out_in_fade, 1), "in_in_fade_db": round(in_in_fade, 1),
            "in_pad_db": round(in_pad, 1), "out_pad_db": round(out_pad, 1),
            "out_note_age_ms": None if age is None else round(age),
            "out_lost_onsets": [[round(t - t1, 3), round(s, 2)] for t, s in lost],
            "in_faded_onsets": [[round(t - t0, 3), round(s, 2)] for t, s in in_fade_on],
            "in_kept_pickup": [[round(t - t0, 3), round(s, 2)] for t, s in kept_pick],
            "next_onset_after_fade_ms": None if next_ms is None else round(next_ms)}
