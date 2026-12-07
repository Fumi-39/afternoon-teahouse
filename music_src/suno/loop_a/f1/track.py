"""一首原曲 + 它的特征，以及量接缝要用到的各种小工具。

Track("biz_a") 读 music_src/out/suno/biz_a_src.wav 和 feats.npz。
别的曲子（title、rest）只用来校准量法：第一次用时现算特征，存成 feats_<key>.npz。
"""
import numpy as np
from scipy.ndimage import gaussian_filter1d
from scipy.signal import butter, sosfiltfilt

import feats as feats_mod
from common import OUT, ROOT, SR, n, rms_db
from survey import BANDS, onset_peaks

NOTE = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"]
STEP = 0.15
SIM_WEIGHTS = {"chroma": 0.35, "bass": 0.15, "mel": 0.25, "onset": 0.25}


def _load_any(key: str) -> np.ndarray:
    from scipy.io import wavfile
    sr, data = wavfile.read(ROOT / "music_src" / "out" / "suno" / f"{key}_src.wav")
    assert sr == SR and data.dtype == np.int16 and data.ndim == 2
    return data.astype(np.float64) / 32768.0


def _ensure_feats(key: str, src: np.ndarray):
    path = OUT / ("feats.npz" if key == "biz_a" else f"feats_{key}.npz")
    if not path.exists():
        # 和 feats.py 的 main() 做同样的事，只是换一首曲子
        mono = src.mean(axis=1)
        tuning, conc = feats_mod.estimate_tuning(mono)
        fb_mel, mel_centers = feats_mod.mel_filterbank(feats_mod.WIN_ENV, feats_mod.N_MEL, 40.0, 16000.0)
        mel = feats_mod.stft_power(mono, feats_mod.WIN_ENV, feats_mod.HOP_ENV, lambda p: p @ fb_mel.T)
        logmel = np.log1p(mel * 1e5)
        diff = np.maximum(logmel[2:] - logmel[:-2], 0.0)
        onset = np.concatenate([np.zeros(2), diff.sum(axis=1)])
        lo_b, hi_b = mel_centers < 200.0, mel_centers > 2000.0
        mid_b = ~lo_b & ~hi_b
        onset_bands = np.stack([np.concatenate([np.zeros(2), diff[:, m].sum(axis=1)]) for m in (lo_b, mid_b, hi_b)], axis=1)
        fb_p = feats_mod.semitone_filterbank(feats_mod.WIN_PITCH, feats_mod.MIDI_LO, feats_mod.MIDI_HI, tuning)
        pitch = feats_mod.stft_power(mono, feats_mod.WIN_PITCH, feats_mod.HOP_PITCH, lambda p: p @ fb_p.T)
        fb_b = feats_mod.semitone_filterbank(feats_mod.WIN_BASS, feats_mod.BASS_LO, feats_mod.BASS_HI, tuning)
        bass = feats_mod.stft_power(mono, feats_mod.WIN_BASS, feats_mod.HOP_PITCH, lambda p: p @ fb_b.T)
        np.savez_compressed(path, mel=mel.astype(np.float32), mel_centers=mel_centers, onset=onset.astype(np.float32),
                            onset_bands=onset_bands.astype(np.float32), pitch=pitch.astype(np.float32),
                            bass=bass.astype(np.float32), tuning=np.array([tuning, conc]),
                            hop_env=np.array(feats_mod.HOP_ENV), hop_pitch=np.array(feats_mod.HOP_PITCH),
                            midi_lo=np.array(feats_mod.MIDI_LO), bass_lo=np.array(feats_mod.BASS_LO))
    return np.load(path)


class Track:
    def __init__(self, key: str = "biz_a"):
        self.key = key
        self.src = _load_any(key)
        self.dur = len(self.src) / SR
        f = _ensure_feats(key, self.src)
        self.hop_env = int(f["hop_env"]) / SR
        self.hop_pitch = int(f["hop_pitch"]) / SR
        self.mel = f["mel"].astype(np.float64)
        self.onset = f["onset"].astype(np.float64)
        self.onset_s = gaussian_filter1d(self.onset, 2.0)
        self.onset_bands = f["onset_bands"].astype(np.float64)
        self.pitch = f["pitch"].astype(np.float64)
        self.bass = f["bass"].astype(np.float64)
        self.midi_lo, self.bass_lo = int(f["midi_lo"]), int(f["bass_lo"])
        self.thresh = float(np.percentile(self.onset, 90))
        self.pk_t, self.pk_v = onset_peaks(self.onset, self.hop_env, self.thresh)
        self.strong = float(np.percentile(self.pk_v, 60))
        self._bands = None
        # 全曲平均的频谱包络（按 0.15 秒一格算），做「减掉平均」用
        k = int(round(STEP / self.hop_env))
        m = self.mel[: len(self.mel) // k * k].reshape(-1, k, self.mel.shape[1]).mean(axis=1)
        self.mel_mean = np.log1p(m * 1e5).mean(axis=0)
        # 12 音名（C3 以上）和低音 12 音名，逐帧
        self.ch_p = self._fold(self.pitch, self.midi_lo, 48)
        self.ch_b = self._fold(self.bass, self.bass_lo, 0)

    @staticmethod
    def _fold(spec, lo, min_midi):
        ch = np.zeros((spec.shape[0], 12))
        for i in range(spec.shape[1]):
            if lo + i >= min_midi:
                ch[:, (lo + i) % 12] += spec[:, i]
        return ch

    # ---------- 音量 ----------
    def seg(self, a: float, e: float) -> np.ndarray:
        return self.src[max(n(a), 0):min(n(e), len(self.src))]

    def level(self, a: float, e: float) -> float:
        return rms_db(self.seg(a, e))

    @property
    def bands(self) -> dict:
        if self._bands is None:
            self._bands = {}
            for name, lo, hi in BANDS:
                sos = butter(4, [lo, hi], btype="bandpass", fs=SR, output="sos")
                self._bands[name] = sosfiltfilt(sos, self.src, axis=0)
        return self._bands

    def band_levels(self, a: float, e: float) -> dict:
        return {k: rms_db(v[max(n(a), 0):min(n(e), len(v))]) for k, v in self.bands.items()}

    def width(self, a: float, e: float) -> float:
        """立体声宽度：两个声道的差 / 两个声道的和（dB）"""
        s = self.seg(a, e)
        mid, side = (s[:, 0] + s[:, 1]) * 0.5, (s[:, 0] - s[:, 1]) * 0.5
        return float(10 * np.log10(max(np.mean(side ** 2), 1e-12) / max(np.mean(mid ** 2), 1e-12)))

    # ---------- 起音 ----------
    def onsets(self, a: float, e: float, min_strength: float = None) -> list:
        ms = self.thresh if min_strength is None else min_strength
        return [(float(t), float(v)) for t, v in zip(self.pk_t, self.pk_v) if a <= t < e and v >= ms]

    def onset_curve(self, a: float, e: float) -> np.ndarray:
        ia = int(round(a / self.hop_env))
        cnt = int(round((e - a) / self.hop_env))
        return self.onset_s[ia:ia + cnt]

    # ---------- 音高 ----------
    def spectrum(self, a: float, e: float, weights: np.ndarray = None) -> dict:
        """[a, e) 里每个半音的强度：{midi: 功率}。C4 以下用长窗的低音谱，以上用普通的"""
        ia = int(round(a / self.hop_pitch))
        ie = max(int(round(e / self.hop_pitch)), ia + 1)
        pg, bg = self.pitch[ia:ie], self.bass[ia:ie]
        if weights is not None and len(pg) > 0:
            w = np.interp(np.linspace(0, 1, len(pg)), np.linspace(0, 1, len(weights)), weights)[:, None]
            pg, bg = pg * w, bg * w
        pg, bg = pg.mean(axis=0), bg.mean(axis=0)
        out = {}
        for i, v in enumerate(bg):
            if self.bass_lo + i < 60:
                out[self.bass_lo + i] = float(v)
        for i, v in enumerate(pg):
            if self.midi_lo + i >= 60:
                out[self.midi_lo + i] = float(v)
        return out

    def top_notes(self, a: float, e: float, top: int = 4, weights: np.ndarray = None) -> list:
        sp = self.spectrum(a, e, weights)
        peaks = [(m, v) for m, v in sp.items() if v >= sp.get(m - 1, 0) and v >= sp.get(m + 1, 0)]
        peaks.sort(key=lambda x: -x[1])
        return [(NOTE[m % 12] + str(m // 12 - 1), round(10 * np.log10(max(v, 1e-12)), 1)) for m, v in peaks[:top]]

    def chroma12(self, a: float, e: float) -> np.ndarray:
        sp = self.spectrum(a, e)
        ch = np.zeros(12)
        for m, v in sp.items():
            ch[m % 12] += v
        return ch

    # ---------- 相似度（和 ssm.py 同一种算法，但起点可以是任意时间）----------
    def steps(self, a: float, count: int) -> dict:
        """从 a 秒开始、连着 count 个 0.15 秒小格的四种特征"""
        pe, pp = int(round(STEP / self.hop_env)), int(round(STEP / self.hop_pitch))
        out = {k: [] for k in SIM_WEIGHTS}
        for k in range(count):
            t = a + k * STEP
            ie, ip = int(round(t / self.hop_env)), int(round(t / self.hop_pitch))
            if ie < 0 or ie + pe > len(self.mel) or ip + pp > len(self.pitch):
                return None
            out["chroma"].append(np.sqrt(self.ch_p[ip:ip + pp].mean(axis=0)))
            out["bass"].append(np.sqrt(self.ch_b[ip:ip + pp].mean(axis=0)))
            out["mel"].append(np.log1p(self.mel[ie:ie + pe].mean(axis=0) * 1e5) - self.mel_mean)
            out["onset"].append(self.onset_s[ie:ie + pe])
        return {k: np.concatenate(v) for k, v in out.items()}

    def window_sim(self, a: float, b: float, seconds: float) -> dict:
        """[a, a+seconds) 和 [b, b+seconds) 像不像：四种特征各一个分，加一个综合分"""
        cnt = int(round(seconds / STEP))
        fa, fb = self.steps(a, cnt), self.steps(b, cnt)
        if fa is None or fb is None:
            return None
        out = {}
        for k in SIM_WEIGHTS:
            d = np.sqrt(np.sum(fa[k] ** 2) * np.sum(fb[k] ** 2))
            out[k] = float(np.sum(fa[k] * fb[k]) / d) if d > 0 else 0.0
        out["all"] = sum(SIM_WEIGHTS[k] * out[k] for k in SIM_WEIGHTS)
        return out

    def mel_db(self, a: float, e: float) -> np.ndarray:
        ia, ie = int(round(a / self.hop_env)), int(round(e / self.hop_env))
        return 10 * np.log10(np.maximum(self.mel[max(ia, 0):ie].mean(axis=0), 1e-12))

    def fine_lag(self, t0: float, t1: float, half: float = 2.4, max_ms: float = 60.0) -> tuple:
        """t1 附近的节奏比 t0 附近「晚」多少毫秒（用起音曲线做互相关）。返回（毫秒，相关系数）"""
        a = self.onset_curve(t0 - half, t0 + half)
        best = (0.0, -1.0)
        m = int(round(max_ms / 1000.0 / self.hop_env))
        for d in range(-m, m + 1):
            b = self.onset_curve(t1 - half + d * self.hop_env, t1 + half + d * self.hop_env)
            if len(b) != len(a):
                continue
            aa, bb = a - a.mean(), b - b.mean()
            den = np.sqrt(np.sum(aa * aa) * np.sum(bb * bb))
            r = float(np.sum(aa * bb) / den) if den > 0 else 0.0
            if r > best[1]:
                best = (d * self.hop_env * 1000.0, r)
        return best
