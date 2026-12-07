"""第一步：把全曲按小节量一遍（音量、频段、低音、和声、起音），核对小节线，量开头和结尾。

用法：python music_src/suno/loop_a/f1/survey.py
输出：music_src/out/suno/loop_a/f1/survey.json，屏幕上打印小节表
"""
import numpy as np
from scipy.signal import butter, sosfiltfilt

from common import BAR, OUT, SR, bar_time, db, load_src, n, rms_db, save_json

NOTE = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"]
BANDS = [("sub", 20, 120), ("low", 120, 400), ("mid", 400, 1500), ("pres", 1500, 5000), ("air", 5000, 16000)]


def band_split(src: np.ndarray) -> dict:
    """把原曲分成 5 个频段（零相位滤波，不挪动时间）"""
    out = {}
    for name, lo, hi in BANDS:
        sos = butter(4, [lo, hi], btype="bandpass", fs=SR, output="sos")
        out[name] = sosfiltfilt(sos, src, axis=0)
    return out


def load_feats():
    return np.load(OUT / "feats.npz")


def onset_peaks(onset: np.ndarray, hop_s: float, thresh: float) -> np.ndarray:
    """起音强度曲线上的峰（比左右都高，而且过了门槛），返回时间（秒）和强度"""
    o = onset
    idx = np.where((o[1:-1] > o[:-2]) & (o[1:-1] >= o[2:]) & (o[1:-1] > thresh))[0] + 1
    # 30 毫秒内只留最强的一个
    keep = []
    for i in idx:
        if keep and (i - keep[-1]) * hop_s < 0.03:
            if o[i] > o[keep[-1]]:
                keep[-1] = i
        else:
            keep.append(i)
    keep = np.array(keep, dtype=int)
    return keep * hop_s, o[keep]


def main() -> int:
    src = load_src()
    f = load_feats()
    hop_env = int(f["hop_env"]) / SR
    hop_pitch = int(f["hop_pitch"]) / SR
    onset = f["onset"].astype(np.float64)
    pitch = f["pitch"].astype(np.float64)
    bass = f["bass"].astype(np.float64)
    midi_lo, bass_lo = int(f["midi_lo"]), int(f["bass_lo"])
    bands = band_split(src)
    dur = len(src) / SR
    n_bars = int(np.floor((dur - bar_time(0)) / BAR)) + 1

    thresh = np.percentile(onset, 90)
    pk_t, pk_v = onset_peaks(onset, hop_env, thresh)
    strong = np.percentile(pk_v, 60)

    rows = []
    for b in range(n_bars):
        t0, t1 = bar_time(b), min(bar_time(b + 1), dur)
        seg = src[n(max(t0, 0)):n(t1)]
        if len(seg) < n(0.3):
            break
        # 小节线附近最强的起音离小节线多远
        m = (pk_t > t0 - 0.06) & (pk_t < t0 + 0.06)
        if m.any():
            j = np.argmax(pk_v[m])
            on_off, on_str = float(pk_t[m][j] - t0) * 1000.0, float(pk_v[m][j])
        else:
            on_off, on_str = None, 0.0
        # 这一小节里有多少个强起音
        cnt = int(np.sum((pk_t >= t0) & (pk_t < t1) & (pk_v > strong)))
        # 和声：这一小节里最响的 3 个音名（C3 以上）；低音：最响的低音音名
        a, e = int(round(t0 / hop_pitch)), int(round(t1 / hop_pitch))
        pg = pitch[a:e].mean(axis=0)
        chroma = np.zeros(12)
        for i, v in enumerate(pg):
            if midi_lo + i >= 48:
                chroma[(midi_lo + i) % 12] += v
        top = np.argsort(chroma)[::-1][:3]
        bg = bass[a:e].mean(axis=0)
        bi = int(np.argmax(bg))
        bchroma = np.zeros(12)
        for i, v in enumerate(bg):
            bchroma[(bass_lo + i) % 12] += v
        row = {
            "bar": b, "t": round(t0, 3),
            "rms": round(rms_db(seg), 1),
            "rms_first": round(rms_db(src[n(t0):n(t0 + 0.3)]), 1),
            "rms_last": round(rms_db(src[n(t1 - 0.3):n(t1)]), 1),
            "rms_min100": round(min(rms_db(seg[i:i + 4800]) for i in range(0, len(seg) - 4800 + 1, 2400)), 1),
            "bands": {k: round(rms_db(v[n(t0):n(t1)]), 1) for k, v in bands.items()},
            "onset_off_ms": None if on_off is None else round(on_off, 1),
            "onset_str": round(on_str, 2),
            "onsets": cnt,
            "top_notes": [NOTE[i] for i in top],
            "chroma": [round(float(x), 4) for x in chroma / max(chroma.sum(), 1e-12)],
            "bass_note": NOTE[(bass_lo + bi) % 12] + str((bass_lo + bi) // 12 - 1),
            "bass_db": round(float(db(bg[bi])), 1),
            "bass_chroma": [round(float(x), 4) for x in bchroma / max(bchroma.sum(), 1e-12)],
        }
        rows.append(row)

    print(f"原曲 {dur:.3f} 秒，{len(rows)} 个小节（第 0 小节从 {bar_time(0):.2f} 秒起）")
    print("小节  时间    整节   头0.3  尾0.3  最轻   sub   low   mid   pres  air   线上起音(ms/强度)  起音数  低音   最响的音")
    for r in rows:
        bd = r["bands"]
        off = "  --  " if r["onset_off_ms"] is None else f"{r['onset_off_ms']:+6.1f}"
        print(f"{r['bar']:3d} {r['t']:7.2f} {r['rms']:6.1f} {r['rms_first']:6.1f} {r['rms_last']:6.1f} {r['rms_min100']:6.1f} "
              f"{bd['sub']:5.1f} {bd['low']:5.1f} {bd['mid']:5.1f} {bd['pres']:5.1f} {bd['air']:5.1f}   "
              f"{off} {r['onset_str']:6.2f}   {r['onsets']:3d}   {r['bass_note']:4s} {r['bass_db']:6.1f}  {' '.join(r['top_notes'])}")

    offs = np.array([r["onset_off_ms"] for r in rows if r["onset_off_ms"] is not None and r["onset_str"] > strong])
    grid = {"bars_with_strong_onset": int(len(offs)), "median_ms": round(float(np.median(offs)), 1),
            "p5_ms": round(float(np.percentile(offs, 5)), 1), "p95_ms": round(float(np.percentile(offs, 95)), 1)}
    print("小节线核对（小节线 ±60 毫秒内有强起音的小节）：", grid)

    # 开头和结尾的音量曲线（50 毫秒一格）
    def envelope(a: float, e: float, w: float = 0.05):
        ts = np.arange(a, e, w)
        return [[round(float(t), 2), round(rms_db(src[n(t):n(min(t + w, dur))]), 1)] for t in ts]

    head = envelope(0.0, 3.0)
    tail = envelope(170.0, dur, 0.1)
    print("开头（每 50 毫秒）：", " ".join(f"{t:.2f}:{v:.0f}" for t, v in head))
    print("结尾（每 100 毫秒）：", " ".join(f"{t:.1f}:{v:.0f}" for t, v in tail))

    save_json("survey.json", {"duration": dur, "bars": rows, "grid_check": grid, "head_env": head, "tail_env": tail,
                              "onset_thresh": float(thresh), "onset_strong": float(strong)})
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
