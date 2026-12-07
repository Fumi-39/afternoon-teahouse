"""第 2 步：逐小节量一遍（核对员自己的小节表）。

每小节：音量、5 个频段、小节线前最后 100 / 250 毫秒的音量、最轻的 100 毫秒、
最强的低音、最强的 3 个音名（上半小节 / 下半小节各一次）、亮度、左右宽度、起音个数。
再加一张「小节线两边差多少」的表，给后面判断「接缝的台阶算不算大」当尺子。

用法：python music_src/suno/loop_a/check/bars.py
"""
import numpy as np

import common as c

BANDS = [("sub", 40, 120), ("low", 120, 400), ("mid", 400, 1500), ("hi", 1500, 5000), ("air", 5000, 16000)]


def chord_text(x: np.ndarray) -> str:
    ch = c.chroma(x)
    order = np.argsort(ch)[::-1][:3]
    tot = ch.sum()
    return " ".join(f"{c.NOTE_NAMES[i]}{int(round(100 * ch[i] / tot))}" for i in order)


def main() -> None:
    src = c.load_src()
    dur = len(src) / c.SR
    grid = c.load_json("grid.json")
    peaks = np.array(grid["peaks"])
    nbar = int(np.floor((dur - c.BAR0) / c.BAR))
    rows = []
    for k in range(nbar + 1):
        a, b = c.bar_time(k), min(dur, c.bar_time(k + 1))
        x = c.seg(src, a, b)
        lv = c.level_curve(x, 0.1)
        bn, bn_db, bass_db = c.bass_note(x)
        row = {"bar": k, "t": round(a, 2), "rms": round(c.rms_db(x), 1),
               "last100": round(c.rms_db(c.seg(src, b - 0.1, b)), 1),
               "last250": round(c.rms_db(c.seg(src, b - 0.25, b)), 1),
               "min100": round(float(lv.min()), 1),
               "bass": bn, "bass_db": round(bass_db, 1),
               "chord_a": chord_text(c.seg(src, a, a + 1.2)), "chord_b": chord_text(c.seg(src, a + 1.2, b)),
               "centroid": round(c.centroid_hz(x)), "width": round(c.width_db(x), 1),
               "onsets": int(((peaks[:, 0] >= a) & (peaks[:, 0] < b) & (peaks[:, 1] >= 0.5)).sum())}
        for name, lo, hi in BANDS:
            row[name] = round(c.band_db(x, lo, hi), 1)
        rows.append(row)

    # 小节线两边的自然变化：给接缝当尺子
    steps = []
    for k in range(2, nbar):       # 第 2～76 条小节线
        t = c.bar_time(k)
        pre, post = c.seg(src, t - c.BAR, t), c.seg(src, t, t + c.BAR)
        pre6, post6 = c.seg(src, t - 0.6, t), c.seg(src, t, t + 0.6)
        a3, b3 = c.third_octave(pre), c.third_octave(post)
        keep = (np.maximum(a3, b3) > max(a3.max(), b3.max()) - 40)
        d = (b3 - a3)[keep]
        steps.append({"bar": k, "t": round(t, 2),
                      "step24": round(c.rms_db(post) - c.rms_db(pre), 2),
                      "step06": round(c.rms_db(post6) - c.rms_db(pre6), 2),
                      "shape": round(float(np.sqrt(np.mean((d - d.mean()) ** 2))), 2),
                      "sub": round(c.band_db(post, 40, 120) - c.band_db(pre, 40, 120), 2),
                      "width": round(c.width_db(post) - c.width_db(pre), 2),
                      "centroid_oct": round(float(np.log2(c.centroid_hz(post) / c.centroid_hz(pre))), 3)})
    c.save_json("bars.json", {"bars": rows, "natural_steps": steps})

    print("小节    秒     音量  末100  末250  最轻   <120  120-400 400-1.5k 1.5-5k  >5k  低音(dB)     上半小节      下半小节     亮度  宽度 起音")
    for r in rows:
        print(f"{r['bar']:3d} {r['t']:7.2f} {r['rms']:6.1f} {r['last100']:6.1f} {r['last250']:6.1f} {r['min100']:6.1f} "
              f"{r['sub']:6.1f} {r['low']:6.1f} {r['mid']:6.1f} {r['hi']:6.1f} {r['air']:6.1f}  "
              f"{r['bass']:>3s}({r['bass_db']:5.1f})  {r['chord_a']:<13s} {r['chord_b']:<13s} {r['centroid']:5d} {r['width']:5.1f} {r['onsets']:3d}")
    for key in ("step24", "step06", "shape", "sub", "width", "centroid_oct"):
        v = np.abs([s[key] for s in steps])
        print(f"自然变化 |{key}|：p50 {np.percentile(v, 50):.2f}  p75 {np.percentile(v, 75):.2f}  "
              f"p90 {np.percentile(v, 90):.2f}  p95 {np.percentile(v, 95):.2f}  最大 {v.max():.2f}")


if __name__ == "__main__":
    main()
