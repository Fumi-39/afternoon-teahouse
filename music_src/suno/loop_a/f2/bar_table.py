"""逐小节量：音量（整体、低 / 中 / 高）、亮度、起音密度、低音在不在、和弦，以及小节线附近的细节。

另外抽查一遍小节线（0.03 + n × 2.4 秒）：在每条小节线附近，用起音包络对一把「八分音符的梳子」，
看这一带的拍子比名义位置早了还是晚了多少毫秒。

用法：python music_src/suno/loop_a/f2/bar_table.py   → bars.json、bars.csv、grid_check.json
"""
import sys
from pathlib import Path

import numpy as np
from scipy import ndimage

sys.path.insert(0, str(Path(__file__).resolve().parent))
import common as C  # noqa: E402


def local_grid_dev(t5: np.ndarray, flux: np.ndarray, center: float, span_beats: int = 8) -> tuple:
    """在 center 附近（前后各 span_beats 拍）对八分音符的梳子，返回（偏差毫秒，梳子对上的强度比）。

    偏差为正：这一带实际的拍点比名义位置晚。
    强度比 = 最佳相位的得分 / 所有相位的平均得分，越大说明这一带拍点越清楚。
    """
    hop = float(t5[1] - t5[0])
    phis = np.arange(-0.060, 0.0601, 0.001)
    ks = np.arange(-2 * span_beats, 2 * span_beats + 1)        # 八分音符
    w = np.where(ks % 2 == 0, 1.0, 0.5)                        # 正拍的权重大一些
    scores = []
    for phi in phis:
        tt = center + phi + ks * (C.BEAT / 2)
        ok = (tt >= 0) & (tt <= t5[-1])
        scores.append(float(np.sum(w[ok] * np.interp(tt[ok], t5, flux))))
    scores = np.array(scores)
    best = int(np.argmax(scores))
    return float(phis[best] * 1000.0), float(scores[best] / max(scores.mean(), 1e-9))


def main() -> int:
    F = C.compute_features()
    t10, t5, t20 = F["t10"], F["t5"], F["t20"]
    dur = float(t10[-1])
    n_bars = int(np.floor((dur - C.GRID0) / C.BAR)) + 1       # 最后一个可能不满一小节
    flux_s = ndimage.gaussian_filter1d(F["flux_all"], 1.0)    # 5 ms 的帧，稍微平滑
    flux_low_s = ndimage.gaussian_filter1d(F["flux_low"], 1.0)
    on_all = C.pick_onsets(t5, flux_s)
    on_low = C.pick_onsets(t5, flux_low_s, min_gap=0.12, k=2.0)
    on_t, on_low_t = t5[on_all], t5[on_low]

    # 起音包络自己有一点延迟（窗长 21 ms），先量一个全曲统一的偏置，后面只看相对值
    devs = []
    for k in range(2, n_bars - 2):
        d, q = local_grid_dev(t5, flux_s, C.bar_time(k))
        devs.append((k, d, q))
    med = float(np.median([d for _, d, q in devs if q > 1.5]))

    # 整体音量一律直接在双声道波形上量（RMS dBFS，和 seamlib / verify_candidates 里的量法是同一个）；
    # 低 / 中 / 高各频段的音量来自单声道的频谱（features.npz），只用来看「哪个频段多了少了」。
    st = C.load_stereo()
    blk = C.SR // 100                                         # 10 ms 一块的功率，找「最轻的 100 ms」用
    pw = np.square(st).mean(axis=1)
    pw10 = pw[:len(pw) // blk * blk].reshape(-1, blk).mean(axis=1)

    def lev(x0: float, x1: float) -> float:
        return C.rms_db(st[C.n(x0):C.n(x1)])

    bars = []
    for k in range(n_bars):
        a, b = C.bar_time(k), min(C.bar_time(k + 1), dur)
        full = (b - a) > C.BAR - 1e-6
        tot = lev(a, b)
        low = float(C.db10(C.mean_in(t10, F["low"], a, b)))
        mid = float(C.db10(C.mean_in(t10, F["mid"], a, b)))
        high = float(C.db10(C.mean_in(t10, F["high"], a, b)))
        sub = float(C.db10(C.mean_in(t10, F["sub"], a, b)))
        air = float(C.db10(C.mean_in(t10, F["air"], a, b)))
        i0, i1 = np.searchsorted(t10, [a, b])
        p = F["tot"][i0:i1]
        cen = float(np.sum(F["centroid"][i0:i1] * p) / max(p.sum(), 1e-14))
        beats = [lev(a + j * C.BEAT, min(a + (j + 1) * C.BEAT, dur)) for j in range(4)]
        # 小节线前后的细节
        last300 = lev(b - 0.30, b)
        last100 = lev(b - 0.10, b)
        first100 = lev(a, a + 0.10)
        # 小节里最轻的 100 ms（10 ms 一块，连着 10 块的平均功率最小的地方）
        q0, q1 = C.n(a) // blk, C.n(b) // blk
        seg = pw10[q0:q1]
        sm = np.convolve(seg, np.ones(10) / 10.0, mode="valid") if len(seg) >= 10 else seg
        quietest = float(C.db10(sm.min())) if len(sm) else -140.0
        # 起音
        n_on = int(np.sum((on_t >= a) & (on_t < b)))
        n_on_2nd = int(np.sum((on_t >= a + C.BAR / 2) & (on_t < b)))
        n_on_last = int(np.sum((on_t >= b - C.BEAT) & (on_t < b)))
        n_low = int(np.sum((on_low_t >= a) & (on_low_t < b)))
        j0, j1 = np.searchsorted(t5, [a - 0.04, a + 0.06])
        down = float(flux_s[j0:j1].max()) if j1 > j0 else 0.0
        down_low = float(flux_low_s[j0:j1].max()) if j1 > j0 else 0.0
        # 和弦：整小节的 chroma，以及只看低音的 chroma
        ch = C.mean_in(t20, F["chroma"], a, b)
        cb = C.mean_in(t20, F["chroma_bass"], a, b)
        ch_n = ch / max(ch.sum(), 1e-14)
        cb_n = cb / max(cb.sum(), 1e-14)
        top = np.argsort(ch_n)[::-1][:4]
        # 最后一拍的 chroma（收在什么音上）
        ch_last = C.mean_in(t20, F["chroma"], b - C.BEAT, b)
        ch_last_n = ch_last / max(ch_last.sum(), 1e-14)
        cb_last = C.mean_in(t20, F["chroma_bass"], b - C.BEAT, b)
        gd = next((d for kk, d, q in devs if kk == k), None)
        gq = next((q for kk, d, q in devs if kk == k), None)
        bars.append({
            "bar": k, "t": round(a, 3), "full": bool(full),
            "rms": round(tot, 1), "low": round(low, 1), "mid": round(mid, 1), "high": round(high, 1),
            "sub": round(sub, 1), "air": round(air, 1), "centroid": round(cen),
            "beats": [round(v, 1) for v in beats],
            "last300": round(last300, 1), "last100": round(last100, 1), "first100": round(first100, 1),
            "quietest100": round(quietest, 1),
            "onsets": n_on, "onsets_2nd_half": n_on_2nd, "onsets_last_beat": n_on_last, "low_onsets": n_low,
            "downbeat_flux": round(down, 2), "downbeat_flux_low": round(down_low, 2),
            "bass_root": C.NOTE_NAMES[int(np.argmax(cb_n))], "bass_root_share": round(float(cb_n.max()), 2),
            "chroma_top": [f"{C.NOTE_NAMES[i]}:{ch_n[i]:.2f}" for i in top],
            "last_beat_top": [f"{C.NOTE_NAMES[i]}:{ch_last_n[i]:.2f}" for i in np.argsort(ch_last_n)[::-1][:3]],
            "last_beat_bass": C.NOTE_NAMES[int(np.argmax(cb_last))],
            "chroma": [round(float(v), 4) for v in ch_n], "chroma_bass": [round(float(v), 4) for v in cb_n],
            "grid_dev_ms": None if gd is None else round(gd - med, 1),
            "grid_clarity": None if gq is None else round(gq, 2),
        })

    C.write_json("bars.json", bars)
    cols = ["bar", "t", "rms", "low", "mid", "high", "sub", "air", "centroid", "last300", "last100", "first100",
            "quietest100", "onsets", "onsets_2nd_half", "onsets_last_beat", "low_onsets", "downbeat_flux",
            "downbeat_flux_low", "bass_root", "bass_root_share", "last_beat_bass", "grid_dev_ms", "grid_clarity"]
    lines = [",".join(cols)]
    for r in bars:
        lines.append(",".join(str(r[c]) for c in cols))
    (C.OUT / "bars.csv").write_text("\n".join(lines) + "\n", encoding="utf-8", newline="\n")

    clear = [r for r in bars if r["grid_dev_ms"] is not None and r["grid_clarity"] > 1.5]
    dv = np.array([r["grid_dev_ms"] for r in clear])
    grid = {"tuning_cents": round(float(F["tuning"]), 1), "flux_bias_ms": round(med, 1),
            "bars_checked": len(clear), "dev_ms_abs_max": round(float(np.abs(dv).max()), 1),
            "dev_ms_p90": round(float(np.percentile(np.abs(dv), 90)), 1),
            "dev_ms_mean_first_half": round(float(dv[: len(dv) // 2].mean()), 1),
            "dev_ms_mean_second_half": round(float(dv[len(dv) // 2:].mean()), 1)}
    C.write_json("grid_check.json", grid)

    print("小节线抽查:", grid)
    print(f"{'bar':>3} {'t':>7} {'rms':>6} {'low':>6} {'mid':>6} {'high':>6} {'sub':>6} {'cen':>5} "
          f"{'b1':>6} {'b2':>6} {'b3':>6} {'b4':>6} {'l100':>6} {'on':>3} {'on2':>3} {'onL':>3} {'lo':>3} "
          f"{'dnb':>5} {'dnbL':>5} {'bass':>4} {'shr':>4} {'dev':>5} {'q':>4}  chroma")
    for r in bars:
        print(f"{r['bar']:>3} {r['t']:>7.2f} {r['rms']:>6.1f} {r['low']:>6.1f} {r['mid']:>6.1f} {r['high']:>6.1f} "
              f"{r['sub']:>6.1f} {r['centroid']:>5} "
              + " ".join(f"{v:>6.1f}" for v in r["beats"])
              + f" {r['last100']:>6.1f} {r['onsets']:>3} {r['onsets_2nd_half']:>3} {r['onsets_last_beat']:>3} "
              f"{r['low_onsets']:>3} {r['downbeat_flux']:>5.1f} {r['downbeat_flux_low']:>5.1f} "
              f"{r['bass_root']:>4} {r['bass_root_share']:>4.2f} "
              f"{'' if r['grid_dev_ms'] is None else r['grid_dev_ms']:>5} "
              f"{'' if r['grid_clarity'] is None else r['grid_clarity']:>4}  "
              + " ".join(r["chroma_top"]) + "  | " + " ".join(r["last_beat_top"]))
    return 0


if __name__ == "__main__":
    sys.exit(main())
