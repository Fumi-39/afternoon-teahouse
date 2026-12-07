"""核对 edit_plan.json 里已经写进去的 biz_a_loop（循环点 + seam_pad 的写法）：

1. 它听到的声音，和分析员乙的 a1_pickup_153（21.275 → 174.875，过渡 0.02）是不是同一个。
2. 说明里写的「主题 A1 第一个重拍实际比小节线晚 21.6 毫秒」对不对：把 21.63 前后的起音逐个列出来。
3. 文件里循环终点前后、循环起点前后各 seam_pad 秒是不是一模一样（播放器偏几十毫秒也不怕）。

用法：python music_src/suno/loop_a/check/adopted.py
"""
import json

import numpy as np

import common as c
import seamlib as sl


def main() -> None:
    src = c.load_src()
    bs = c.bs_module()
    plan = json.loads((c.SUNO_DIR / "edit_plan.json").read_text(encoding="utf-8")).get("biz_a_loop")
    out = {}
    if plan is None:
        print("edit_plan.json 里没有 biz_a_loop")
        return
    print("edit_plan.json 里的 biz_a_loop：", {k: v for k, v in plan.items()})
    x, meta = bs.render_loop(src, plan)
    start, t0, t1, pad, xf = plan["start"], plan["loop_start"], plan["loop_end"], plan.get("seam_pad", c.PAD), plan["xfade"]
    i0, i1 = c.n(t0 - start), c.n(t1 - start)
    # 听到的声音：循环终点前 8 秒 + 跳回起点后 8 秒；接点在循环点之前 pad 秒
    h_a = np.concatenate([x[i1 - c.n(8.0):i1], x[i0:i0 + c.n(8.0)]])
    cut_a = 8.0 - pad
    # 分析员乙的写法
    h_b = c.heard(src, 0.85, 21.275, 174.875, 0.02, 8.0, 8.0)
    cut_b = 8.0 - c.PAD
    # 两段都按「接点」对齐，比接点前 7 秒到接点后 7 秒
    a = h_a[c.n(cut_a - 7.0):c.n(cut_a + 7.0)]
    b = h_b[c.n(cut_b - 7.0):c.n(cut_b + 7.0)]
    k = min(len(a), len(b))
    diff = float(np.abs(a[:k] - b[:k]).max())
    out["same_as_a1_pickup_153_max_diff"] = diff
    print(f"1. 和乙的 a1_pickup_153 对齐接点后逐点相减，最大差 {diff:.2e}（0 = 完全一样）")
    print(f"   接点（过渡做完的地方）在原曲 {t0 - pad:.3f} ↔ {t1 - pad:.3f} 秒；循环长度 {(t1 - t0):.3f} 秒 = {(t1 - t0) / c.BAR:.4f} 小节")
    out["cut"] = [round(t0 - pad, 3), round(t1 - pad, 3)]
    out["bars"] = round((t1 - t0) / c.BAR, 4)

    # 3. 文件里循环终点前后 和 循环起点前后
    p = c.n(pad)
    z1 = x[i1 - p:i1 + p]
    z0 = x[i0 - p:i0 + p]
    zdiff = float(np.abs(z1 - z0).max())
    out["identical_zone_s"] = pad
    out["identical_zone_max_diff"] = zdiff
    print(f"3. 文件里循环终点前后各 {pad} 秒 和 循环起点前后各 {pad} 秒，最大差 {zdiff:.2e}")

    # 2. 21.63 前后的起音（两种量法：全频段、只看 150 Hz 以下的低音）
    print("2. 原曲 21.50～21.75 秒的起音（时间, 强度，单位 = 全曲普通起音）：")
    unit = sl.grid_info()["unit"]
    seg_a, seg_b = 21.40, 21.85
    xs = c.seg(src, seg_a, seg_b)
    pf = c.bandspec(xs, win=256, hop=24, fmin=200.0, fmax=16000.0, nb=20)
    on, _ = c.flux(pf, lag=8)
    tt = seg_a + np.arange(len(on)) * 24 / c.SR - c.FINE_BIAS
    times, heights = c.pick_peaks(on, 24 / c.SR, 0.01, 0.0)
    # 强度换算：短窗的量法和全曲的单位不一样，这里只按这一小段里最强的那个归一
    top = heights.max()
    rows = [(float(t) + seg_a - c.FINE_BIAS, float(h) / top) for t, h in zip(times, heights) if h >= 0.15 * top]
    for t, h in rows:
        if 21.5 <= t <= 21.75:
            print(f"   {t:.4f} 秒（离 21.63 {1000 * (t - 21.63):+.1f} ms），相对强度 {h:.2f}")
    out["onsets_near_21_63"] = [[round(t, 4), round(h, 2)] for t, h in rows if 21.5 <= t <= 21.75]
    # 每 5 毫秒的音量：全频段 / 150 Hz 以下 / 2 kHz 以上
    from scipy import signal
    lo = signal.sosfiltfilt(signal.butter(4, 150, btype="low", fs=c.SR, output="sos"), c.seg(src, 21.2, 22.0), axis=0)
    hi = signal.sosfiltfilt(signal.butter(4, 2000, btype="high", fs=c.SR, output="sos"), c.seg(src, 21.2, 22.0), axis=0)
    full = c.seg(src, 21.2, 22.0)
    print("   每 5 毫秒的音量（dBFS）： 时间   全频段  <150Hz  >2kHz")
    lv = []
    for t in np.arange(21.58, 21.70, 0.005):
        a_i, b_i = c.n(t - 21.2), c.n(t - 21.2 + 0.005)
        row = (round(float(t), 3), round(c.rms_db(full[a_i:b_i]), 1), round(c.rms_db(lo[a_i:b_i]), 1), round(c.rms_db(hi[a_i:b_i]), 1))
        lv.append(row)
        print(f"     {row[0]:.3f}  {row[1]:6.1f}  {row[2]:6.1f}  {row[3]:6.1f}")
    out["level_5ms_near_21_63"] = lv
    _ = unit
    c.save_json("adopted.json", out)


if __name__ == "__main__":
    main()
