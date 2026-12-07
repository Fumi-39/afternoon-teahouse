"""对一对小节线（B0 = 接回去的地方，B1 = 放出去的地方），把「接点放在小节线前多少秒、过渡多长」扫一遍。

接点 = B0 + d（d <= 0，在小节线之前），循环长度不变（B1 - B0，整数小节）。
每个组合量：多出来的起音 / 多出来的消失 / 接进来的起音被削弱 / 放出去的起音被删（单位 = 全曲普通起音的强度），
接点前放出去那一路的音量、接进来那一路在淡入前已经在响的音量、接点后的音量。

用法：python music_src/suno/loop_a/check/scan_seam.py 16.83 158.43 [16.83 100.83 ...]
结果追加到 music_src/out/suno/loop_a/check/scan_seam.json
"""
import sys

import numpy as np

import common as c
import seamlib as sl

XFS = [0.01, 0.02, 0.03, 0.06, 0.1, 0.2, 0.35]
HOP = 96


def quick(src: np.ndarray, bs, unit: float, c0: float, c1: float, xf: float) -> dict:
    span_a, span_b = -xf - 0.3, 0.3
    o = sl.segz(src, c1 + span_a, c1 + span_b)
    i = sl.segz(src, c0 + span_a, c0 + span_b)
    m, z = c.n(xf), c.n(-span_a)
    h = np.concatenate([o[:z - m], bs.crossfade(o[z - m:z], i[z - m:z]), i[z:]])
    fps = c.SR / HOP
    p_h, p_o, p_i = c.bandspec(h, hop=HOP), c.bandspec(o, hop=HOP), c.bandspec(i, hop=HOP)
    tau = span_a + np.arange(len(p_h)) / fps
    on_h, off_h = c.flux(p_h)
    on_o, off_o = c.flux(p_o)
    on_i, off_i = c.flux(p_i)

    def dilate(v: np.ndarray, w_s: float) -> np.ndarray:
        k = max(1, int(round(w_s * fps)))
        pv = np.pad(v, k)
        return np.max(np.stack([pv[j:j + len(v)] for j in range(2 * k + 1)]), axis=0)

    played_o, played_i = tau <= 0.005, tau >= -xf - 0.005
    exp_on = np.maximum(dilate(np.where(played_o, on_o, 0), 0.02), dilate(np.where(played_i, on_i, 0), 0.02))
    exp_off = np.maximum(dilate(np.where(played_o, off_o, 0), 0.02), dilate(np.where(played_i, off_i, 0), 0.02))
    zone = (tau >= -xf - 0.05) & (tau <= 0.06)
    zin = (tau >= -xf - 0.01) & (tau <= 0.06)
    zout = (tau >= -xf - 0.01) & (tau <= 0.0)
    res = {"ex_on": float(max(0.0, np.where(zone, on_h - exp_on, 0).max())) / unit,
           "ex_off": float(max(0.0, np.where(zone, off_h - exp_off, 0).max())) / unit,
           "weak_in": float(max(0.0, np.where(zin, on_i - dilate(on_h, 0.01), 0).max())) / unit,
           "lost_out": float(max(0.0, np.where(zout, on_o - dilate(on_h, 0.01), 0).max())) / unit,
           "out_tail": c.rms_db(o[z - m - c.n(0.05):z - m]),
           "in_ring": c.rms_db(i[z - m - c.n(0.05):z - m]),
           "in_head": c.rms_db(i[z:z + c.n(0.05)])}
    # 接点后接进来那一路第一个强起音在多少毫秒以后；过渡开始前放出去那一路最后一个强起音在多少毫秒以前
    nxt = np.where((tau >= 0) & (on_i >= 1.0 * unit))[0]
    prv = np.where((tau <= -xf) & (on_o >= 1.0 * unit))[0]
    res["next_in_ms"] = round(float(tau[nxt[0]]) * 1000) if len(nxt) else None
    res["last_out_ms"] = round(float(-xf - tau[prv[-1]]) * 1000) if len(prv) else None
    return res


def main() -> None:
    src = c.load_src()
    bs = c.bs_module()
    unit = sl.grid_info()["unit"]
    args = [float(a) for a in sys.argv[1:]]
    try:
        store = c.load_json("scan_seam.json")
    except FileNotFoundError:
        store = {}
    for b0, b1 in zip(args[0::2], args[1::2]):
        rows = []
        for d in np.arange(-0.75, 0.0001, 0.005):
            for xf in XFS:
                c0, c1 = b0 + d, b1 + d
                if c0 - xf - 0.3 < 0.86:
                    continue
                r = quick(src, bs, unit, c0, c1, xf)
                r.update({"d": round(float(d), 3), "xf": xf})
                r["score"] = r["ex_on"] + r["ex_off"] + 0.5 * r["weak_in"]
                rows.append(r)
        store[f"{b0:g}_{b1:g}"] = rows
        print(f"\n=== 接回 {b0}（第 {c.bar_of(b0):.1f} 小节线） ← 放出 {b1}（第 {c.bar_of(b1):.1f} 小节线），{(b1 - b0) / c.BAR:.2f} 小节 ===")
        print("每种过渡长度下最好的 4 个接点（d = 接点在小节线前多少秒）：")
        print("  过渡    d     多起音 多消失 进削弱 出删掉 | 出尾巴 进已响 进开头 | 下一个强起音ms 上一个强起音ms前")
        for xf in XFS:
            sub = sorted([r for r in rows if r["xf"] == xf], key=lambda r: r["score"])[:4]
            for r in sub:
                print(f"  {xf:4.2f}  {r['d']:+6.3f}  {r['ex_on']:5.2f}  {r['ex_off']:5.2f}  {r['weak_in']:5.2f}  {r['lost_out']:5.2f} | "
                      f"{r['out_tail']:6.1f} {r['in_ring']:6.1f} {r['in_head']:6.1f} | {str(r['next_in_ms']):>5s} {str(r['last_out_ms']):>5s}")
        print("全景（过渡 0.02 / 0.1 / 0.2，每 25 毫秒一行）：d | 分数(0.02) 分数(0.1) 分数(0.2) | 出尾巴 进已响 进开头（0.02 的）")
        for d in np.arange(-0.75, 0.0001, 0.025):
            line = []
            for xf in (0.02, 0.1, 0.2):
                hit = [r for r in rows if r["xf"] == xf and abs(r["d"] - d) < 1e-6]
                line.append(hit[0] if hit else None)
            if line[0] is None:
                continue
            sc = "  ".join(f"{(r['score'] if r else float('nan')):5.2f}" for r in line)
            print(f"  {d:+6.3f} | {sc} | {line[0]['out_tail']:6.1f} {line[0]['in_ring']:6.1f} {line[0]['in_head']:6.1f}")
    c.save_json("scan_seam.json", store)


if __name__ == "__main__":
    main()
