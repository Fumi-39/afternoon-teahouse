"""第 1 步：自己找起音，核对小节线。

- 先用合成的声音量一下 fine_onset 的系统偏差（自检）。
- 全曲算一条起音强度曲线（每 2 毫秒一帧），存起来给后面的脚本用。
- 每条名义小节线（0.03 + 2.4k）附近 ±80 毫秒里找最强的起音，量它离名义位置差多少毫秒。
- 每小节前后各一小节里的起音，按十六分音符（0.15 秒）折叠，量这一带的拍子比名义格子早还是晚。
- 用有强起音的小节线拟合一条直线，核对「一小节 2.4000 秒、没有漂移」。

用法：python music_src/suno/loop_a/check/grid.py
"""
import numpy as np

import common as c


def self_test() -> dict:
    """合成两种声音（拨弦一样的衰减正弦、敲击一样的噪声），放在已知的时刻，看 fine_onset 量到哪里"""
    rng = np.random.default_rng(1)
    out = {}
    for name in ("pluck", "hit"):
        errs = []
        for trial in range(20):
            t_true = 0.5 + rng.uniform(0, 0.01)
            x = rng.normal(0, 10 ** (-50 / 20), int(1.0 * c.SR))          # 底噪 -50 dBFS
            # 前面垫一个还在响的长音（-30 dBFS），模拟曲子里前一个音的余音
            tt = np.arange(len(x)) / c.SR
            x += 10 ** (-30 / 20) * np.sqrt(2) * np.sin(2 * np.pi * 440 * tt)
            k = int(round(t_true * c.SR))
            m = len(x) - k
            env = np.exp(-np.arange(m) / (0.15 * c.SR)) * np.minimum(1, np.arange(m) / (0.002 * c.SR))
            if name == "pluck":
                body = sum(np.sin(2 * np.pi * 587 * h * np.arange(m) / c.SR) / h for h in (1, 2, 3, 4, 5))
                x[k:] += 0.15 * env * body
            else:
                x[k:] += 0.15 * env * rng.normal(0, 1, m)
            t_est, _ = c.fine_onset(np.stack([x, x], axis=1), t_true + rng.uniform(-0.01, 0.01), 0.03)
            errs.append((t_est + c.FINE_BIAS - k / c.SR) * 1000)       # 没减偏差之前的原始误差
        out[name] = {"raw_bias_ms": round(float(np.mean(errs)), 2), "spread_ms": round(float(np.std(errs)), 2)}
    return out


def main() -> None:
    src = c.load_src()
    dur = len(src) / c.SR
    test = self_test()
    print("fine_onset 自检（原始偏差，毫秒）：", test, " 已在 common.FINE_BIAS 里减掉", c.FINE_BIAS * 1000)

    hop = 96
    p = c.bandspec(src, win=1024, hop=hop)
    on, off = c.flux(p, lag=5)
    c.OUT.mkdir(parents=True, exist_ok=True)
    np.savez_compressed(c.OUT / "onset_env.npz", on=on.astype(np.float32), off=off.astype(np.float32), hop=hop)
    hop_s = hop / c.SR
    times, heights = c.pick_peaks(on, hop_s, min_gap=0.05, thresh=0.0)
    unit = float(np.percentile(heights[heights > np.percentile(heights, 50)], 50))   # 「普通起音」的强度
    strong = heights >= 0.5 * unit
    print(f"全曲 {dur:.3f} 秒；挑出的峰 {len(times)} 个，其中够强的 {int(strong.sum())} 个；普通起音的强度单位 = {unit:.1f}")

    bars = []
    nbar = int(np.floor((dur - c.BAR0) / c.BAR))
    for k in range(nbar + 1):
        t = c.bar_time(k)
        near = np.where((np.abs(times - t) <= 0.08))[0]
        row = {"bar": k, "t": round(t, 3)}
        if len(near):
            j = near[np.argmax(heights[near])]
            tf, sf = c.fine_onset(src, float(times[j]), 0.02)
            row.update({"onset": round(tf, 4), "dev_ms": round((tf - t) * 1000, 1),
                        "strength": round(float(heights[j]) / unit, 2)})
        else:
            row.update({"onset": None, "dev_ms": None, "strength": 0.0})
        # 这一带的拍子：小节线前后各一小节里的强起音，对 0.15 秒的格子折叠
        sel = (times >= t - c.BAR) & (times <= t + c.BAR) & strong
        if sel.sum() >= 4:
            ph = ((times[sel] - c.BAR0 + 0.075) % 0.15) - 0.075
            wgt = heights[sel]
            ang = 2 * np.pi * ph / 0.15
            mean = np.angle(np.sum(wgt * np.exp(1j * ang)))
            row["local_phase_ms"] = round(float(mean / (2 * np.pi) * 0.15 * 1000), 1)
            row["n_onsets"] = int(sel.sum())
        else:
            row["local_phase_ms"] = None
            row["n_onsets"] = int(sel.sum())
        bars.append(row)

    good = [b for b in bars if b["onset"] is not None and b["strength"] >= 0.8 and 3 <= b["bar"] <= 76]
    ks = np.array([b["bar"] for b in good], float)
    ts = np.array([b["onset"] for b in good])
    slope, icpt = np.polyfit(ks, ts, 1)
    resid = (ts - (slope * ks + icpt)) * 1000
    devs = np.array([b["dev_ms"] for b in good])
    fit = {"n_bars_used": len(good), "bar_seconds": round(float(slope), 5), "bar0": round(float(icpt), 4),
           "resid_ms_p5_p50_p95": [round(float(v), 1) for v in np.percentile(resid, [5, 50, 95])],
           "dev_ms_min_p5_p50_p95_max": [round(float(v), 1) for v in
                                         (devs.min(), *np.percentile(devs, [5, 50, 95]), devs.max())]}
    print("直线拟合：", fit)
    print("\n小节  名义秒   实测起音  偏差ms  强度   这一带拍子ms")
    for b in bars:
        on_s = f"{b['onset']:.3f}" if b["onset"] is not None else "   -   "
        dv = f"{b['dev_ms']:+6.1f}" if b["dev_ms"] is not None else "   -  "
        ph = f"{b['local_phase_ms']:+5.1f}" if b["local_phase_ms"] is not None else "  -  "
        print(f"{b['bar']:3d}  {b['t']:8.3f}  {on_s}  {dv}  {b['strength']:5.2f}  {ph}")
    c.save_json("grid.json", {"self_test": test, "unit": unit, "fit": fit, "bars": bars,
                              "peaks": [[round(float(a), 4), round(float(h) / unit, 3)]
                                        for a, h in zip(times, heights) if h >= 0.25 * unit]})


if __name__ == "__main__":
    main()
