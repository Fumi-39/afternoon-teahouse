"""第 3 步：自己做一遍自相似，看全曲哪里和哪里是「重复」。

每个十六分音符（0.15 秒）一格，每格量：音名（C3 以上，12 维）、低音音名（E1～B2，12 维）、
频谱形状（32 段 dB，去掉平均）、起音强度。
两条相隔整数小节的线（也看半小节的位置），比它们「前 1 小节 / 前 4 小节 / 后 1 小节 / 后 4 小节」像不像。
相似度 = 0.5 音名 + 0.15 低音 + 0.2 频谱形状 + 0.15 起音节奏（每格先各自算余弦，再对格子取平均）。

用法：python music_src/suno/loop_a/check/selfsim.py
"""
import numpy as np

import common as c

SLOT = 0.15
SPB = 16     # 一小节 16 格


def slot_features(src: np.ndarray) -> dict:
    dur = len(src) / c.SR
    ns = int(np.floor((dur - c.BAR0 - 0.3) / SLOT))
    chroma = np.zeros((ns, 12))
    bass = np.zeros((ns, 12))
    for s in range(ns):
        t = c.BAR0 + SLOT * s
        chroma[s] = np.sqrt(c.chroma(c.seg(src, t - 0.075, t + 0.225)))
        nsb = c.note_spectrum(c.seg(src, max(0, t - 0.225), t + 0.375), 28, 47)
        for i, midi in enumerate(range(28, 48)):
            bass[s, midi % 12] += nsb[i]
        bass[s] = np.sqrt(bass[s])
    hop = 96
    p = c.bandspec(src, win=1024, hop=hop)
    on, _ = c.flux(p, lag=5)
    fps = c.SR / hop
    shape = np.zeros((ns, p.shape[1]))
    rhythm = np.zeros(ns)
    for s in range(ns):
        a = int(round((c.BAR0 + SLOT * s) * fps))
        b = int(round((c.BAR0 + SLOT * (s + 1)) * fps))
        d = c.db(p[a:b].mean(axis=0) + 1e-9)
        shape[s] = d - d.mean()
        rhythm[s] = on[a:b].sum()
    return {"chroma": chroma, "bass": bass, "shape": shape, "rhythm": rhythm}


def rowcos(a: np.ndarray, b: np.ndarray) -> np.ndarray:
    num = (a * b).sum(axis=1)
    den = np.linalg.norm(a, axis=1) * np.linalg.norm(b, axis=1)
    return np.where(den > 0, num / np.maximum(den, 1e-12), 0.0)


def window_sim(f: dict, i: int, j: int, w: int) -> dict:
    """第 i 格起的 w 格 和 第 j 格起的 w 格 像不像"""
    ch = float(rowcos(f["chroma"][i:i + w], f["chroma"][j:j + w]).mean())
    ba = float(rowcos(f["bass"][i:i + w], f["bass"][j:j + w]).mean())
    sh = float(rowcos(f["shape"][i:i + w], f["shape"][j:j + w]).mean())
    rh = c.cos(f["rhythm"][i:i + w], f["rhythm"][j:j + w])
    return {"all": 0.5 * ch + 0.15 * ba + 0.2 * sh + 0.15 * rh, "chroma": ch, "bass": ba, "shape": sh, "rhythm": rh}


def main() -> None:
    src = c.load_src()
    f = slot_features(src)
    ns = len(f["rhythm"])
    np.savez_compressed(c.OUT / "slots.npz", **f)

    # 基线：随便两处（相隔 4 小节以上、都在整小节上）的 1 小节窗 / 4 小节窗相似度
    base1, base4 = [], []
    nb = ns // SPB
    for a in range(1, nb - 4):
        for b in range(a + 4, nb - 4):
            base1.append(window_sim(f, a * SPB, b * SPB, SPB)["all"])
            if (a + b) % 3 == 0:
                base4.append(window_sim(f, a * SPB, b * SPB, 4 * SPB)["all"])
    q1 = [float(np.percentile(base1, q)) for q in (50, 95, 99)]
    q4 = [float(np.percentile(base4, q)) for q in (50, 95, 99)]
    print(f"基线（1 小节窗）p50/p95/p99 = {q1[0]:.3f}/{q1[1]:.3f}/{q1[2]:.3f}；（4 小节窗）= {q4[0]:.3f}/{q4[1]:.3f}/{q4[2]:.3f}")

    # 所有「相隔 lag 小节」的点对（位置每半小节一个）：前后各 1 / 4 小节
    rows = []
    for lag in range(8, nb):
        for s0 in range(4 * SPB, ns - lag * SPB - 4 * SPB, SPB // 2):
            s1 = s0 + lag * SPB
            if s1 + 4 * SPB > ns:
                break
            pre1 = window_sim(f, s0 - SPB, s1 - SPB, SPB)
            post1 = window_sim(f, s0, s1, SPB)
            pre4 = window_sim(f, s0 - 4 * SPB, s1 - 4 * SPB, 4 * SPB)
            post4 = window_sim(f, s0, s1, 4 * SPB)
            rows.append({"lag": lag, "bar0": s0 / SPB, "bar1": s1 / SPB,
                         "t0": round(c.BAR0 + s0 * SLOT, 2), "t1": round(c.BAR0 + s1 * SLOT, 2),
                         "pre1": round(pre1["all"], 3), "post1": round(post1["all"], 3),
                         "pre4": round(pre4["all"], 3), "post4": round(post4["all"], 3),
                         "pre1_chroma": round(pre1["chroma"], 3), "post1_chroma": round(post1["chroma"], 3),
                         "pre1_shape": round(pre1["shape"], 3), "post1_shape": round(post1["shape"], 3)})
    for r in rows:
        r["min1"] = min(r["pre1"], r["post1"])
        r["min4"] = min(r["pre4"], r["post4"])
    c.save_json("selfsim.json", {"baseline_1bar": q1, "baseline_4bar": q4, "pairs": rows})

    print("\n前后 1 小节都像（按两边较差的那一边排，前 25 名，循环 ≥ 8 小节）：")
    print(" 间隔  t0小节  t1小节    t0秒     t1秒   前1   后1   前4   后4")
    for r in sorted(rows, key=lambda r: -r["min1"])[:25]:
        print(f"{r['lag']:4d}  {r['bar0']:6.1f}  {r['bar1']:6.1f}  {r['t0']:7.2f}  {r['t1']:7.2f}  "
              f"{r['pre1']:.2f}  {r['post1']:.2f}  {r['pre4']:.2f}  {r['post4']:.2f}")
    print("\n前后 4 小节都像（前 15 名）：")
    for r in sorted(rows, key=lambda r: -r["min4"])[:15]:
        print(f"{r['lag']:4d}  {r['bar0']:6.1f}  {r['bar1']:6.1f}  {r['t0']:7.2f}  {r['t1']:7.2f}  "
              f"{r['pre1']:.2f}  {r['post1']:.2f}  {r['pre4']:.2f}  {r['post4']:.2f}")
    print("\n每个间隔里最好的一对（只列循环 ≥ 25 小节、两边 1 小节都过 p95 的）：")
    best = {}
    for r in rows:
        if r["lag"] >= 25 and r["min1"] >= q1[1] and (r["lag"] not in best or r["min1"] > best[r["lag"]]["min1"]):
            best[r["lag"]] = r
    for lag in sorted(best):
        r = best[lag]
        print(f"{r['lag']:4d}  {r['bar0']:6.1f}  {r['bar1']:6.1f}  {r['t0']:7.2f}  {r['t1']:7.2f}  "
              f"{r['pre1']:.2f}  {r['post1']:.2f}  {r['pre4']:.2f}  {r['post4']:.2f}")
    print("\n只看「后 1 小节 + 后 4 小节」像（接回去以后像原来要去的地方；前面不管），循环 ≥ 38 小节的前 15 名：")
    long_rows = [r for r in rows if r["lag"] >= 38]
    for r in sorted(long_rows, key=lambda r: -(r["post1"] + r["post4"]))[:15]:
        print(f"{r['lag']:4d}  {r['bar0']:6.1f}  {r['bar1']:6.1f}  {r['t0']:7.2f}  {r['t1']:7.2f}  "
              f"{r['pre1']:.2f}  {r['post1']:.2f}  {r['pre4']:.2f}  {r['post4']:.2f}")


if __name__ == "__main__":
    main()
