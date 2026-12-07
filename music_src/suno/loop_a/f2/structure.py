"""小节和小节之间像不像（自相似），用来找「重复」的段落，也给划乐句做参考。

每个小节取两套特征：
- 旋律 / 和弦：把一小节切成 8 份（每份半拍），每份一个 12 维 chroma，连起来 96 维；
- 音色 / 配器：把一小节切成 8 份，每份 24 个对数频段的音量（dB），减掉全曲平均，连起来 192 维。
两个小节的相似度 = 这两套特征各自的余弦相似度（chroma）和相关系数（音色）。

用法：python music_src/suno/loop_a/f2/structure.py   → structure.json（相似度矩阵和按间隔列出的重复段）
"""
import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
import common as C  # noqa: E402

SLICES = 8


def bar_features(F: dict, n_bars: int, offset: float = 0.0) -> tuple:
    """返回 (chroma 特征[n_bars, 96], 音色特征[n_bars, 192])。offset：整体往后挪多少秒（做基线用）。"""
    t20, t10 = F["t20"], F["t10"]
    tim_mean = F["timbre"].mean(axis=0)
    ch_rows, tb_rows = [], []
    for k in range(n_bars):
        a = C.bar_time(k) + offset
        ch, tb = [], []
        for j in range(SLICES):
            s0, s1 = a + j * C.BAR / SLICES, a + (j + 1) * C.BAR / SLICES
            c = C.mean_in(t20, F["chroma"], s0, s1)
            ch.append(np.sqrt(c / max(c.sum(), 1e-14)))        # 开方：压一压最强的音级
            tb.append(C.mean_in(t10, F["timbre"], s0, s1) - tim_mean)
        ch_rows.append(np.concatenate(ch))
        tb_rows.append(np.concatenate(tb))
    return np.array(ch_rows), np.array(tb_rows)


def sim_matrices(ch: np.ndarray, tb: np.ndarray) -> tuple:
    chn = ch / np.maximum(np.linalg.norm(ch, axis=1, keepdims=True), 1e-9)
    s_ch = chn @ chn.T
    tbc = tb - tb.mean(axis=1, keepdims=True)
    tbn = tbc / np.maximum(np.linalg.norm(tbc, axis=1, keepdims=True), 1e-9)
    s_tb = tbn @ tbn.T
    return s_ch, s_tb


def main() -> int:
    F = C.compute_features()
    dur = float(F["t10"][-1])
    n_bars = int(np.floor((dur - C.GRID0) / C.BAR))            # 只算完整的小节
    ch, tb = bar_features(F, n_bars)
    s_ch, s_tb = sim_matrices(ch, tb)

    # 基线：不相干的小节之间有多像（所有间隔 ≥ 2 的小节对）
    iu = np.triu_indices(n_bars, 2)
    base = {"chroma_p50": float(np.percentile(s_ch[iu], 50)), "chroma_p95": float(np.percentile(s_ch[iu], 95)),
            "chroma_p99": float(np.percentile(s_ch[iu], 99)),
            "timbre_p50": float(np.percentile(s_tb[iu], 50)), "timbre_p95": float(np.percentile(s_tb[iu], 95)),
            "timbre_p99": float(np.percentile(s_tb[iu], 99))}
    print("基线（任意两小节）:", {k: round(v, 3) for k, v in base.items()})

    # 按间隔找「连着好几小节都像」的段
    thr = base["chroma_p95"]
    runs = []
    for lag in range(1, n_bars - 1):
        d = np.array([s_ch[i, i + lag] for i in range(n_bars - lag)])
        dt = np.array([s_tb[i, i + lag] for i in range(n_bars - lag)])
        i = 0
        while i < len(d):
            if d[i] >= thr:
                j = i
                while j + 1 < len(d) and d[j + 1] >= thr:
                    j += 1
                if j - i + 1 >= 2:
                    runs.append({"lag_bars": lag, "from_bar": i, "to_bar": j, "len": j - i + 1,
                                 "chroma_mean": round(float(d[i:j + 1].mean()), 3),
                                 "chroma_min": round(float(d[i:j + 1].min()), 3),
                                 "timbre_mean": round(float(dt[i:j + 1].mean()), 3)})
                i = j + 1
            else:
                i += 1
    runs.sort(key=lambda r: (-r["len"], -r["chroma_mean"]))
    print(f"\n连着 ≥2 小节相似（chroma ≥ p95 = {thr:.3f}）的段，按长度排：")
    for r in runs[:60]:
        a, b = r["from_bar"], r["to_bar"]
        print(f"  间隔 {r['lag_bars']:>2} 小节: 小节 {a:>2}–{b:>2} ↔ {a + r['lag_bars']:>2}–{b + r['lag_bars']:>2} "
              f"（{r['len']} 小节，{C.bar_time(a):.2f}–{C.bar_time(b + 1):.2f} ↔ "
              f"{C.bar_time(a + r['lag_bars']):.2f}–{C.bar_time(b + 1 + r['lag_bars']):.2f}） "
              f"chroma 平均 {r['chroma_mean']:.3f} 最低 {r['chroma_min']:.3f} 音色 {r['timbre_mean']:.3f}")

    # 每条小节线的「换段」程度：前 2 小节和后 2 小节的音色差多少（dB 的均方根差）
    t10 = F["t10"]
    nov = []
    for k in range(n_bars + 1):
        a = C.bar_time(k)
        if a - 2 * C.BAR < 0 or a + 2 * C.BAR > dur:
            nov.append(None)
            continue
        before = C.mean_in(t10, F["timbre"], a - 2 * C.BAR, a)
        after = C.mean_in(t10, F["timbre"], a, a + 2 * C.BAR)
        nov.append(round(float(np.sqrt(np.mean((after - before) ** 2))), 2))
    print("\n每条小节线的换段程度（前后各 2 小节的 24 段频谱差，dB）：")
    print("  " + " ".join(f"{k}:{v}" for k, v in enumerate(nov) if v is not None))

    C.write_json("structure.json", {
        "n_bars": n_bars, "baseline": {k: round(v, 4) for k, v in base.items()},
        "runs": runs, "novelty_db": nov,
        "sim_chroma": np.round(s_ch, 3).tolist(), "sim_timbre": np.round(s_tb, 3).tolist()})
    return 0


if __name__ == "__main__":
    sys.exit(main())
