"""看某个时间点前后的细节：音量曲线（每 50 毫秒）、起音（时间、强度、频段）、最响的几个音。

用法：python music_src/suno/loop_a/f1/closeup.py 100.83 21.63 ...
      不带参数时，看一遍所有段落边界。
"""
import sys

import numpy as np

from common import BAR, GRID0, OUT, SR, bar_of, load_src, n, rms_db
from survey import onset_peaks

NOTE = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"]
DEFAULT = [2.43, 21.63, 40.83, 62.43, 100.83, 105.63, 122.43, 158.43, 160.83, 163.23, 170.43, 172.83, 175.23, 184.83]


class Detail:
    def __init__(self):
        self.src = load_src()
        f = np.load(OUT / "feats.npz")
        self.hop_env = int(f["hop_env"]) / SR
        self.hop_pitch = int(f["hop_pitch"]) / SR
        self.onset = f["onset"].astype(np.float64)
        self.onset_bands = f["onset_bands"].astype(np.float64)
        self.pitch = f["pitch"].astype(np.float64)
        self.bass = f["bass"].astype(np.float64)
        self.midi_lo, self.bass_lo = int(f["midi_lo"]), int(f["bass_lo"])
        self.thresh = float(np.percentile(self.onset, 90))
        self.pk_t, self.pk_v = onset_peaks(self.onset, self.hop_env, self.thresh)
        self.strong = float(np.percentile(self.pk_v, 60))
        self.dur = len(self.src) / SR

    def level(self, a: float, e: float) -> float:
        a, e = max(a, 0.0), min(e, self.dur)
        return rms_db(self.src[n(a):n(e)])

    def onsets(self, a: float, e: float, min_strength: float = 0.0) -> list:
        """[a, e) 里的起音：（时间，强度，哪个频段最强）"""
        out = []
        for t, v in zip(self.pk_t, self.pk_v):
            if a <= t < e and v >= min_strength:
                i = int(round(t / self.hop_env))
                b = self.onset_bands[max(i - 2, 0):i + 3].max(axis=0)
                out.append((float(t), float(v), "低中高"[int(np.argmax(b))]))
        return out

    def notes(self, a: float, e: float, top: int = 4) -> list:
        """[a, e) 里最响的几个音（音名+八度，相对最响的那个音的分贝）"""
        ia, ie = int(round(a / self.hop_pitch)), max(int(round(e / self.hop_pitch)), int(round(a / self.hop_pitch)) + 1)
        pg = self.pitch[ia:ie].mean(axis=0)
        bg = self.bass[ia:ie].mean(axis=0)
        cand = {}
        for i, v in enumerate(pg):
            m = self.midi_lo + i
            if m >= 60:
                cand[m] = v
        for i, v in enumerate(bg):
            m = self.bass_lo + i
            if m < 60:
                cand[m] = v
        # 只留「比左右邻居都响」的音，免得一个音占好几格
        peaks = [(m, v) for m, v in cand.items() if v >= cand.get(m - 1, 0) and v >= cand.get(m + 1, 0)]
        peaks.sort(key=lambda x: -x[1])
        return [(NOTE[m % 12] + str(m // 12 - 1), round(10 * np.log10(max(v, 1e-12)), 1)) for m, v in peaks[:top]]

    def chroma(self, a: float, e: float, weights: np.ndarray = None) -> np.ndarray:
        """[a, e) 的 12 音名强度（C1 以上全算；weights 可以给每一帧不同的权重）"""
        ia = int(round(a / self.hop_pitch))
        ie = max(int(round(e / self.hop_pitch)), ia + 1)
        pg, bg = self.pitch[ia:ie], self.bass[ia:ie]
        if weights is not None:
            w = np.interp(np.linspace(0, 1, ie - ia), np.linspace(0, 1, len(weights)), weights)[:, None]
            pg, bg = pg * w, bg * w
        pg, bg = pg.mean(axis=0), bg.mean(axis=0)
        ch = np.zeros(12)
        for i, v in enumerate(pg):
            if self.midi_lo + i >= 60:
                ch[(self.midi_lo + i) % 12] += v
        for i, v in enumerate(bg):
            if self.bass_lo + i < 60:
                ch[(self.bass_lo + i) % 12] += v
        return ch


def show(d: Detail, t: float) -> None:
    print(f"\n===== {t:.3f} 秒（第 {bar_of(t):.2f} 小节线）=====")
    print("音量（每 50 毫秒，dBFS；| 是这个时间点）：")
    line = []
    for k in range(-48, 24):
        a = t + k * 0.05
        if k == 0:
            line.append("|")
        line.append(f"{d.level(a, a + 0.05):.0f}")
        if (k + 1) % 12 == 0:
            line.append(" ")
    print("  " + " ".join(line))
    print("起音（相对这个时间点的毫秒 / 强度 / 频段）：")
    ons = d.onsets(t - 2.4, t + 1.2, d.thresh)
    print("  " + "  ".join(f"{(o[0] - t) * 1000:+.0f}/{o[1]:.0f}{o[2]}" for o in ons))
    for a, e in [(-2.4, -1.2), (-1.2, -0.6), (-0.6, -0.3), (-0.3, 0.0), (0.0, 0.3), (0.3, 0.6), (0.6, 1.2), (1.2, 2.4)]:
        print(f"  [{a:+.1f}, {e:+.1f}) 音量 {d.level(t + a, t + e):6.1f}  最响的音：{d.notes(t + a, t + e, 5)}")


def main() -> int:
    d = Detail()
    times = [float(x) for x in sys.argv[1:]] or DEFAULT
    print(f"起音门槛 {d.thresh:.1f}，「强起音」门槛 {d.strong:.1f}")
    for t in times:
        show(d, t)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
