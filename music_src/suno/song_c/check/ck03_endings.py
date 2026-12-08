"""核对三：两位分析员报的每一个候选结尾，自己量「结束点前后各 2 秒」，看那里是不是真的收住了。

用法：python music_src/suno/song_c/check/ck03_endings.py
只读 music_src/out/suno/biz_c_src.wav；结果打印出来，并写到 music_src/out/suno/song_c/ck_endings.json。

每个候选看：
  - 结束点在第几小节第几拍；前后 2 秒每 0.1 秒的音量；结束点前 0.4 秒到后 0.2 秒每 5 毫秒的音量
  - 结束点前 2.5 秒到后 1 秒里的每一个起音（台阶曲线的峰）：时间、多陡、在第几小节第几拍、起音之后 120 毫秒里最强的音级
  - 结束点之前最后一个起音离结束点多远、之后第一个起音离多远（= 留给剪刀的余地）
  - 这一小节的低音（自相关）和音级分布：是不是落在主和弦 G 上
  - 照剪辑脚本的算法剪出来以后：淡出开始处多响、收尾收得急不急（检查工具 6.5 的量法：最后 fade_out+0.2 秒里
    相邻两个 100 毫秒最多降多少 dB，上限 30）
另外自己扫一遍第 28～52 条小节线，看有没有两位都漏掉的地方。
"""
import json

import numpy as np

import ck_common as c

ANCHOR, BAR = 0.563, 2.30699          # 核对员自己量的格子（见 ck01_grid.py）
BEAT = BAR / 4
HOP = 0.001

CANDIDATES = [
    # 名字，结束点，淡出，谁提的
    ("整首用完", 121.00, 1.00, "甲、乙"),
    ("第 48 条线之前（不带第 4 拍那个音）", 110.69, 0.25, "甲"),
    ("第 48 条线之前（带第 4 拍那个音）", 111.08, 0.25, "乙"),
    ("第 44 条线之前", 102.04, 0.30, "甲"),
    ("第 40 条线之前", 92.81, 0.15, "乙"),
    ("第 39 小节重拍之后", 91.10, 0.30, "甲"),
]


def pos(t: float) -> str:
    """原曲时间 → 第几小节第几拍（拍从 1 数起，带小数）"""
    k = int(np.floor((t - ANCHOR) / BAR + 1e-9))
    b = (t - ANCHOR - k * BAR) / BEAT + 1
    return f"{k}小节{b:.2f}拍"


def tail_fall(xo: np.ndarray, span: float) -> tuple:
    """检查工具 6.5 的量法，独立再写一遍：成品最后 span 秒里，任意相邻两个 100 毫秒之间最多降多少 dB
    （文件放完算静音 -99；前一个 100 毫秒已经低于 -45 的不算）。返回（最多降多少，前，后）"""
    w = c.n(0.1)
    m = min(len(xo), c.n(span) + w)
    seg = np.concatenate([xo[len(xo) - m:], np.zeros((w, xo.shape[1]))])
    cs = np.concatenate([[0.0], np.cumsum(np.mean(np.square(seg), axis=1))])
    lv = np.maximum(c.pdb((cs[w:] - cs[:-w]) / w), -99.0)
    up, lo = lv[:m - w + 1], lv[w:m + 1]
    drop = np.where(up >= -45.0, up - lo, 0.0)
    k = int(np.argmax(drop))
    return float(drop[k]), float(up[k]), float(lo[k])


def main() -> None:
    x = c.load("biz_c_src")
    dur = len(x) / c.SR
    cur = c.step_curve(x)
    cur_low = c.step_curve(c.band(x, 40, 200), before=0.040, after=0.025)
    t_on, h_on = c.peaks_of(cur, HOP, 3.0, 0.04)
    xm = c.decimate_mono(c.band(x, None, 2600), 8)
    xb = c.decimate_mono(c.band(x, 55, 300), 8)
    srd = c.SR / 8
    mid = c.band(x, 200, 2500)
    gain = 10 ** ((-16.4 - c.lufs(x[c.n(0.37):c.n(121.0)])) / 20)       # 大约的成品增益（各候选差不到 0.2 dB）
    res = []

    def onset_info(t: float) -> str:
        pc = c.pitch_classes(xm[int((t + 0.005) * srd):int((t + 0.125) * srd)], srd, 48, 95)
        return c.top_classes(pc, 3)

    for name, end, fo, who in CANDIDATES:
        print(f"\n==== {name}：结束 {end}，淡出 {fo}（{who}提的）====")
        print(f"  结束点在 {pos(end)}；淡出从 {end - fo:.3f} 秒（{pos(end - fo)}）开始")
        # 前后 2 秒，每 0.1 秒
        tb, lb = c.blocks(x, end - 2.0, min(end + 2.0, dur), 0.1)
        print("  结束点前 2 秒每 0.1 秒（dBFS）：" + " ".join(f"{v:.1f}" for v in lb[:20]))
        print("  结束点后 2 秒每 0.1 秒（dBFS）：" + (" ".join(f"{v:.1f}" for v in lb[20:]) or "（文件结束）"))
        # 5 毫秒一格
        t5, l5 = c.blocks(x, end - 0.40, min(end + 0.20, dur), 0.005)
        print("  结束点前 0.4 秒～后 0.2 秒每 5 毫秒（每行 50 毫秒）：")
        for i in range(0, len(l5), 10):
            mark = "  ← 结束点在这一行开头" if abs(t5[i] - end) < 1e-6 else ""
            print(f"      {t5[i]:8.3f}  " + " ".join(f"{v:6.1f}" for v in l5[i:i + 10]) + mark)
        # 起音
        sel = [(float(t), float(h)) for t, h in zip(t_on, h_on) if end - 2.5 <= t <= min(end + 1.0, dur)]
        print("  结束点前 2.5 秒～后 1 秒的起音（时间 / 多陡 dB / 位置 / 低频台阶 dB / 起音后 120 毫秒最强的音级 / 起音后 60 毫秒的音量）：")
        for t, h in sel:
            lowh = c.strongest_near(cur_low, HOP, t, 0.03)[1]
            flag = " ← 结束点之后" if t > end else ""
            print(f"      {t:8.3f}  {h:5.1f}  {pos(t):>14}  低频 {lowh:5.1f}  {onset_info(t):<22}  {c.level(x[c.n(t):c.n(t + 0.06)]):6.1f}{flag}")
        before = [t for t, h in sel if t <= end and h >= 4.0]
        after = [t for t, h in sel if t > end and h >= 4.0]
        last_on = before[-1] if before else float("nan")
        next_on = after[0] if after else float("nan")
        print(f"  结束点之前最后一个明显的起音（≥ 4 dB）：{last_on:.3f} 秒（结束点前 {end - last_on:.3f} 秒）；之后第一个：" +
              (f"{next_on:.3f} 秒（结束点后 {(next_on - end) * 1000:.0f} 毫秒）" if after else "没有"))
        # 最后 0.4 秒里最轻的 20 毫秒
        t20, l20 = c.blocks(x, end - 0.40, min(end + 0.02, dur), 0.02)
        i = int(np.argmin(l20))
        print(f"  结束点前 0.4 秒里最轻的 20 毫秒：{t20[i]:.3f} 秒起，{l20[i]:.1f} dBFS；结束点前 25 毫秒 {c.level(x[c.n(end - 0.025):c.n(end)]):.1f}；"
              f"淡出开始处（前后 25 毫秒）{c.level(x[c.n(end - fo - 0.025):c.n(end - fo + 0.025)]):.1f}；淡出盖住的整段 {c.level(x[c.n(end - fo):c.n(end)]):.1f} dBFS")
        # 最后一小节的和声
        k = int(np.floor((min(end, 120.5) - ANCHOR) / BAR + 1e-9))
        if (end - ANCHOR - k * BAR) < 0.6 * BEAT and name != "第 39 小节重拍之后":
            k -= 1                                    # 结束点刚过小节线（或正好在线上）：看前一小节
        b0 = ANCHOR + k * BAR
        bass = []
        for s in range(4):
            a = b0 + s * BEAT
            f, r = c.acf_pitch(xb[int((a + 0.04) * srd):int((a + 0.44) * srd)], srd)
            lvb = c.level(c.band(x[c.n(a - 0.5):c.n(a + 1.0)], 55, 300)[c.n(0.54):c.n(0.94)])
            bass.append(f"{c.hz_to_note(f)[0] if (f and r >= 0.5 and lvb > -42) else '–'}")
        pc_bar = c.pitch_classes(xm[int(b0 * srd):int(min(b0 + BAR, end) * srd)], srd)
        pc_half = c.pitch_classes(xm[int(max(b0, end - 2 * BEAT) * srd):int(end * srd)], srd)
        prev = c.level(x[c.n(b0 - BAR):c.n(b0)])
        this = c.level(x[c.n(b0):c.n(min(b0 + BAR, end))])
        print(f"  最后用到的小节是第 {k} 小节（{b0:.3f} 秒起；一段 8 小节里的第 {k % 8 + 1} 小节）：四拍的低音 {' / '.join(bass)}；"
              f"这一小节的音级 {c.top_classes(pc_bar, 4)}；结束点前两拍的音级 {c.top_classes(pc_half, 4)}")
        print(f"  这一小节的音量 {this:.1f} dBFS（前一小节 {prev:.1f}）")
        # 剪出来以后
        y = c.render(x, max(0.37, end - 8.0), end, 0.0, fo) * gain
        drop, up, lo = tail_fall(y, fo + 0.2)
        print(f"  剪出来（按 -16.4 LUFS 的增益 {20 * np.log10(gain):+.2f} dB）：最后 {fo + 0.2:.2f} 秒里相邻两个 100 毫秒最多降 {drop:.1f} dB（{up:.1f} → {lo:.1f}；检查工具上限 30）；"
              f"成品最后 100 毫秒 {c.level(y[-c.n(0.1):]):.1f} dBFS")
        res.append({"name": name, "end": end, "fade_out": fo, "pos": pos(end), "last_onset": last_on, "next_onset": next_on,
                    "level_at_fade_start": c.level(x[c.n(end - fo - 0.025):c.n(end - fo + 0.025)]),
                    "level_before_end": c.level(x[c.n(end - 0.025):c.n(end)]), "tail_drop_db": drop, "bar": k, "bass": bass,
                    "pc_bar": pc_bar.tolist(), "before_100ms": lb[:20].tolist(), "after_100ms": lb[20:].tolist()})

    print("\n==== 自己扫一遍第 28～52 条小节线（线前有没有一口气）====")
    print("   线   时间     前一小节低音(1拍/3拍)  线前 0.7 秒里最轻的 50 毫秒（时间 / dBFS）  线前最后一个起音 → 线上或线后第一个起音（间隔）  前一小节音量  8小节段的边？")
    scan = []
    for k in range(28, 53):
        t = ANCHOR + k * BAR
        if t - 0.7 < 0:
            continue
        ts, ls = c.blocks(x, t - 0.70, min(t + 0.05, dur), 0.005)
        pw = 10 ** (ls / 10)
        sl = c.pdb(np.convolve(pw, np.ones(10) / 10, mode="valid"))
        i = int(np.argmin(sl))
        ons_b = [float(a) for a, h in zip(t_on, h_on) if t - 1.2 <= a < t - 0.03 and h >= 4.0]
        ons_a = [float(a) for a, h in zip(t_on, h_on) if a >= t - 0.03 and h >= 4.0]
        lo_, nx_ = (ons_b[-1] if ons_b else float("nan")), (ons_a[0] if ons_a else float("nan"))
        bb = []
        for s in (0, 2):
            a = t - BAR + s * BEAT
            f, r = c.acf_pitch(xb[int((a + 0.04) * srd):int((a + 0.44) * srd)], srd)
            bb.append(c.hz_to_note(f)[0] if (f and r >= 0.5) else "–")
        prev = c.level(x[c.n(t - BAR):c.n(t)])
        edge = "8" if k % 8 == 0 else ("4" if k % 4 == 0 else "")
        print(f"   {k:>2}  {t:8.3f}   {bb[0]:>4}/{bb[1]:<4}             {ts[i]:8.3f} / {sl[i]:6.1f}                    "
              f"{lo_:8.3f} → {nx_:8.3f}（{nx_ - lo_:.3f}）              {prev:6.1f}       {edge}")
        scan.append({"line": k, "t": t, "bass": bb, "quiet_t": float(ts[i]), "quiet_db": float(sl[i]), "last_on": lo_, "next_on": nx_, "prev_bar_db": prev})

    path = c.OUT / "ck_endings.json"
    path.write_text(json.dumps({"candidates": res, "scan": scan}, ensure_ascii=False, indent=1, default=float), encoding="utf-8")
    print(f"\n写了 music_src/out/suno/song_c/{path.name}")


if __name__ == "__main__":
    main()
