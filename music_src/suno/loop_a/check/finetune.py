"""重复类的候选：循环终点前后挪几毫秒，看两路在过渡段里对得齐不齐。

两处「重复」是重新演的一遍，实际间隔和整数小节差十来毫秒。这里把 t1 从名义值 -20 毫秒扫到 +10 毫秒，
每一档量：过渡段里两路波形的相关、过渡段音量比「两路不相干」该有的凹 / 鼓多少（每 20 毫秒一格）、
过渡段前后 0.6 秒里两路起音曲线的相关（每 1 毫秒一帧，不挪动）。

用法：python music_src/suno/loop_a/check/finetune.py
"""
import numpy as np

import common as c
import seamlib as sl

CASES = [
    # （名字, t0, 名义 t1（整数小节）, 过渡）
    ("R25_b34（甲给 141.621）", 81.63, 141.63, 0.25),
    ("R25_b35h（甲给 145.214）", 85.23, 145.23, 0.25),
    ("R30_b39（甲给 165.623）", 93.63, 165.63, 0.10),
    ("repeat_60 的位置（乙：整数小节，过渡 0.02，接点在小节线前 5 毫秒）", 81.875, 141.875, 0.02),
    ("K_R33_b29", 69.63, 148.83, 0.25),
    ("K_R33_b28h", 68.43, 147.63, 0.25),
]


def onset_env(x: np.ndarray) -> np.ndarray:
    p = c.bandspec(x, win=512, hop=48, fmin=150.0, nb=24)
    on, _ = c.flux(p, lag=6)
    return on - on.mean()


def main() -> None:
    src = c.load_src()
    result = {}
    for name, t0, t1n, xf in CASES:
        rows = []
        c0 = t0 - c.PAD
        e_in = onset_env(sl.segz(src, c0 - xf - 0.6, c0 + 0.6))
        for dt_ms in range(-20, 11):
            t1 = t1n + dt_ms / 1000.0
            c1 = t1 - c.PAD
            o, i = sl.segz(src, c1 - xf, c1), sl.segz(src, c0 - xf, c0)
            w_out, w_in = sl.xf_weights(o, i)
            mixed = o * w_out[:, None] + i * w_in[:, None]
            devs = []
            step = c.n(0.02)
            for a in range(0, len(o) - step + 1, step):
                po = np.mean((o[a:a + step] * w_out[a:a + step, None]) ** 2)
                pi = np.mean((i[a:a + step] * w_in[a:a + step, None]) ** 2)
                devs.append(c.rms_db(mixed[a:a + step]) - float(c.db(po + pi)))
            am, bm = o.mean(axis=1), i.mean(axis=1)
            corr = float(np.dot(am, bm) / (np.linalg.norm(am) * np.linalg.norm(bm) + 1e-12))
            e_out = onset_env(sl.segz(src, c1 - xf - 0.6, c1 + 0.6))
            k = min(len(e_in), len(e_out))
            r_on = float(np.dot(e_in[:k], e_out[:k]) / (np.linalg.norm(e_in[:k]) * np.linalg.norm(e_out[:k]) + 1e-12))
            rows.append({"dt_ms": dt_ms, "t1": round(t1, 3), "dip": round(float(min(devs)), 2),
                         "bump": round(float(max(devs)), 2), "wave_corr": round(corr, 3), "onset_corr": round(r_on, 3)})
        result[name] = rows
        best_on = max(rows, key=lambda r: r["onset_corr"])
        print(f"\n{name}：t0={t0}，名义 t1={t1n}，过渡 {xf}")
        print(f"  起音对得最齐的是 t1={best_on['t1']}（比名义 {best_on['dt_ms']:+d} ms，起音相关 {best_on['onset_corr']:.2f}）")
        print("   挪ms    t1      凹     鼓   波形相关  起音相关")
        for r in rows:
            if r["dt_ms"] % 2 == 0 or r is best_on:
                print(f"   {r['dt_ms']:+4d}  {r['t1']:8.3f}  {r['dip']:+5.2f}  {r['bump']:+5.2f}   {r['wave_corr']:+.3f}    {r['onset_corr']:.3f}")
    c.save_json("finetune.json", result)


if __name__ == "__main__":
    main()
