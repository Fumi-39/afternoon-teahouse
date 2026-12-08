"""第 1 步：用和声变化的周期量小节有多长，再用起音的周期核对拍子有多长。

做法：
- 和声变化曲线：每 20 毫秒看一次「前面 W 秒的色度」和「后面 W 秒的色度」差多少（1 − 余弦相似度）。和弦一换，这条曲线就起一个峰。
- 这条曲线自己和自己错开 τ 秒再比（自相关）：和弦按小节换，τ 等于一小节（或它的整数倍）时最像。
- 色度本身错开 τ 秒再比：和弦进行几小节转一圈，τ 等于那一圈时最像。
- 起音包络（低频、中频、高频分开，另加全频）也做自相关，看拍子的周期。
- 最后用「梳子」细调：假设一拍长 T，把起音包络按 T 折起来，看折出来的形状尖不尖；T 取最尖的那个。

用法：python music_src/suno/song_c/f2/s01_period.py [biz_c]   → f2_period_<key>.json
"""
import sys
from pathlib import Path

import numpy as np
from scipy import signal

sys.path.insert(0, str(Path(__file__).resolve().parent))
import common as C  # noqa: E402


def harmonic_novelty(t: np.ndarray, chroma: np.ndarray, w: float) -> np.ndarray:
    """每一帧：前 w 秒和后 w 秒的平均色度（开方、归一以后）差多少。"""
    dt = float(t[1] - t[0])
    m = max(1, int(round(w / dt)))
    c = np.sqrt(chroma / np.maximum(chroma.sum(axis=1, keepdims=True), 1e-18))
    cs = np.concatenate([np.zeros((1, 12)), np.cumsum(c, axis=0)])
    n = len(c)
    nov = np.zeros(n)
    idx = np.arange(m, n - m)
    before = (cs[idx] - cs[idx - m]) / m
    after = (cs[idx + m] - cs[idx]) / m
    num = np.sum(before * after, axis=1)
    den = np.linalg.norm(before, axis=1) * np.linalg.norm(after, axis=1)
    nov[idx] = 1.0 - num / np.maximum(den, 1e-12)
    return nov


def autocorr(v: np.ndarray, max_lag: int) -> np.ndarray:
    """去掉平均值以后的自相关（按重叠的长度归一），lag 0 = 1。"""
    v = v - v.mean()
    n = len(v)
    f = np.fft.rfft(v, 2 * n)
    ac = np.fft.irfft(f * np.conj(f))[:max_lag + 1]
    ac = ac / (n - np.arange(max_lag + 1))
    return ac / ac[0]


def chroma_lag_sim(chroma: np.ndarray, max_lag: int) -> np.ndarray:
    """色度错开 lag 帧以后，平均有多像（余弦）。"""
    c = np.sqrt(chroma / np.maximum(chroma.sum(axis=1, keepdims=True), 1e-18))
    c = c - c.mean(axis=0)                     # 去掉全曲平均（不然哪里都像）
    c = c / np.maximum(np.linalg.norm(c, axis=1, keepdims=True), 1e-12)
    out = np.zeros(max_lag + 1)
    for lag in range(max_lag + 1):
        out[lag] = np.mean(np.sum(c[:len(c) - lag] * c[lag:], axis=1))
    return out


def top_peaks(v: np.ndarray, dt: float, lo: float, hi: float, k: int = 8) -> list:
    """lo～hi 秒之间最高的几个峰：[(秒, 值)]，峰的位置用抛物线插值。"""
    a, b = int(round(lo / dt)), min(len(v) - 2, int(round(hi / dt)))
    pk = signal.argrelmax(v[a:b + 1], order=2)[0] + a
    pk = pk[(pk > 0) & (pk < len(v) - 1)]
    rows = []
    for i in pk:
        y0, y1, y2 = v[i - 1], v[i], v[i + 1]
        off = 0.5 * (y0 - y2) / (y0 - 2 * y1 + y2) if (y0 - 2 * y1 + y2) != 0 else 0.0
        rows.append(((i + off) * dt, float(y1)))
    rows.sort(key=lambda r: -r[1])
    return rows[:k]


def comb_sharpness(env: np.ndarray, dt: float, period: float, t0: float, t1: float, bins: int = 48) -> float:
    """把 [t0, t1) 里的起音包络按 period 折起来，分成 bins 格，看能量集中不集中（最大的一格占多少 + 各格的方差）。"""
    a, b = int(round(t0 / dt)), int(round(t1 / dt))
    tt = np.arange(a, b) * dt
    ph = np.mod(tt, period) / period
    z = np.sum(env[a:b] * np.exp(2j * np.pi * ph))
    return float(np.abs(z) / np.sum(env[a:b]))


def refine_period(env: np.ndarray, dt: float, guess: float, t0: float, t1: float, span: float = 0.03, n: int = 1201) -> tuple:
    """在 guess×(1±span) 里细找：折起来最尖的周期。返回 (周期, 尖的程度)。"""
    ps = np.linspace(guess * (1 - span), guess * (1 + span), n)
    sc = np.array([comb_sharpness(env, dt, p, t0, t1) for p in ps])
    i = int(np.argmax(sc))
    return float(ps[i]), float(sc[i])


def main() -> int:
    key = sys.argv[1] if len(sys.argv) > 1 else "biz_c"
    F = C.features(key)
    ch, on = F["ch"], F["on"]
    dur = F["dur"]
    print(f"{key}: {dur:.3f} 秒；调音偏差 {F['tuning']['cents']:+.1f} 音分（集中度 {F['tuning']['sharpness']:.2f}，{F['tuning']['n_peaks']} 个峰）")
    out = {"key": key, "dur": dur, "tuning": F["tuning"]}

    dt_c = float(ch["t"][1] - ch["t"][0])
    print("\n== 和声变化曲线的自相关（峰 = 和弦隔多久换一次）==")
    for w in (0.3, 0.5, 0.8):
        for name in ("chroma", "bass", "full"):
            nov = harmonic_novelty(ch["t"], ch[name], w)
            ac = autocorr(nov, int(round(12.0 / dt_c)))
            pk = top_peaks(ac, dt_c, 0.8, 12.0, 8)
            print(f"  W={w:.1f}s {name:<6}: " + "  ".join(f"{p:.3f}s({v:.2f})" for p, v in pk))
            out[f"nov_ac_{name}_{w}"] = pk

    print("\n== 色度错开 τ 秒以后有多像（峰 = 和弦进行多久转一圈）==")
    for name in ("chroma", "bass", "full"):
        sim = chroma_lag_sim(ch[name], int(round(45.0 / dt_c)))
        pk = top_peaks(sim, dt_c, 1.0, 45.0, 12)
        print(f"  {name:<6}: " + "  ".join(f"{p:.2f}s({v:.2f})" for p, v in pk))
        out[f"chroma_lag_{name}"] = pk

    # 只靠和声定小节长度：先从「低音和声变化」的自相关里取 1.5–3.5 秒之间最高的峰当一小节的初值，
    # 再到「低音色度错开 τ」的曲线上，找 τ = 4、8、12…小节附近的峰，一路把小节长度修准（τ 越长，量得越准）
    nov_b = harmonic_novelty(ch["t"], ch["bass"], 0.5)
    bar = top_peaks(autocorr(nov_b, int(round(12.0 / dt_c))), dt_c, 1.5, 3.5, 1)[0][0]
    print(f"\n== 只靠和声定小节长度 ==\n  初值（低音和声变化的自相关，1.5–3.5 秒里最高的峰）：{bar:.3f} 秒")
    sim = chroma_lag_sim(ch["bass"], int(round(min(80.0, dur * 0.66) / dt_c)))
    rows = []
    for n in range(4, 33, 4):
        if n * bar + 0.3 > (len(sim) - 2) * dt_c:
            break
        pk = top_peaks(sim, dt_c, n * bar - 0.25, n * bar + 0.25, 1)
        if not pk:
            continue
        lag, val = pk[0]
        rows.append((n, lag, val))
        nn = np.array([r[0] for r in rows], dtype=float)
        ll = np.array([r[1] for r in rows])
        ww = np.array([max(r[2], 0.0) for r in rows])
        bar = float(np.sum(ww * nn * ll) / np.sum(ww * nn * nn))     # 过原点的加权直线：lag = n × bar
        print(f"  错开 {n:>2} 小节：峰在 {lag:.3f} 秒（相似度 {val:.2f}）→ 一小节 {lag / n:.4f} 秒；合起来 {bar:.4f} 秒")
    out["bar_from_harmony"] = bar
    out["bar_from_harmony_rows"] = rows
    print(f"  只靠和声：一小节 {bar:.4f} 秒")

    dt_o = float(on["t"][1] - on["t"][0])
    print("\n== 起音包络的自相关（峰 = 拍子 / 小节的周期）==")
    for name in ("all", "low", "mid", "high"):
        ac = autocorr(on[name], int(round(12.0 / dt_o)))
        pk = top_peaks(ac, dt_o, 0.2, 12.0, 12)
        print(f"  {name:<4}: " + "  ".join(f"{p:.3f}s({v:.2f})" for p, v in sorted(pk)))
        out[f"onset_ac_{name}"] = pk

    # 一小节几拍：拍长取全频起音自相关里 0.3–1.0 秒之间最高的峰；看一小节是它的几倍，
    # 再比较起音自相关在「错开 2 拍、3 拍、4 拍、6 拍」的高度（3 拍子的曲子，3 和 6 会比 2 和 4 高）
    ac = autocorr(on["all"], int(round(12.0 / dt_o)))
    beat = top_peaks(ac, dt_o, 0.3, 1.0, 1)[0][0]
    ac_low = autocorr(on["low"], int(round(12.0 / dt_o)))
    print(f"\n== 一小节几拍 ==\n  拍长（全频起音自相关 0.3–1.0 秒里最高的峰）：{beat:.4f} 秒 = {60 / beat:.2f} BPM；一小节 / 一拍 = {bar / beat:.3f}")
    meter = {}
    for nb in (2, 3, 4, 6, 8):
        i = int(round(nb * beat / dt_o))
        meter[nb] = (float(ac[i - 2:i + 3].max()), float(ac_low[i - 2:i + 3].max()))
        print(f"  错开 {nb} 拍：全频起音 {meter[nb][0]:.2f}，低频起音 {meter[nb][1]:.2f}")
    out["beat_from_onsets"] = beat
    out["bar_over_beat"] = bar / beat
    out["meter_ac"] = {str(k): v for k, v in meter.items()}

    C.write_json(f"f2_period_{key}.json", out)
    return 0


if __name__ == "__main__":
    sys.exit(main())
