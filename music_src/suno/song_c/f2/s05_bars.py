"""第 5 步：按小节列一张表（低音、和弦、响度、亮度、起音数），再用色度的自相似矩阵分段落。

每小节一行：
  小节号 | 小节线的时间 | 第 1 拍和第 3 拍的低音（低音色度里最强的音级，取拍后 0.3 秒）| 前半小节、后半小节最像哪个三和弦
  | RMS（dBFS）| K 加权响度（和 LUFS 同一个单位，不做门限）| 频谱重心（Hz）| 低频（<200 Hz）占比 | 高频（>2.5 kHz）占比 | 起音数

自相似：每小节切成 8 份（每份半拍），每份一个 12 维色度（中高音区和低音区各一套），连起来比余弦相似度；
另外用 24 个对数频段的音量比「音色 / 配器」像不像。
- 「重复」：隔 N 小节以后连着好几小节都像（色度相似度高过全曲 95% 分位）。
- 「换段」：一条小节线前 4 小节和后 4 小节互相不像，各自内部却像（棋盘格核）。

用法：python music_src/suno/song_c/f2/s05_bars.py [biz_c]   → f2_bars_<key>.json
"""
import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
import common as C  # noqa: E402

SLICES = 8

# biz_c 的段落（名字, 第一小节, 最后一小节）。这是看了相似度表和和弦表以后定的，不是程序自动分的。
SECTIONS = [
    ("主题一·上句", 0, 3), ("主题一·下句", 4, 7),
    ("主题二·上句", 8, 11), ("主题二·下句", 12, 15),
    ("对比段·上句", 16, 19), ("对比段·下句", 20, 23),
    ("主题三·上句", 24, 27), ("主题三·下句", 28, 31),
    ("主题四·上句", 32, 35), ("主题四·下句", 36, 39),
    ("主题五·上句", 40, 43), ("主题五·下句", 44, 47),
    ("尾声", 48, 51),
]


def bar_table(key: str) -> tuple:
    F = C.features(key)
    bar0, bar = C.grid_of(key)
    beat = bar / 4
    x, mono, ch, on, dur = F["x"], F["mono"], F["ch"], F["on"], F["dur"]
    sp = C.spectral_frames(mono)
    xk = C.k_weight(x)
    ot, ow = C.onset_times(on, "all")
    n_bars = int(np.ceil((dur - bar0) / bar))                  # 最后一小节可能不完整
    rows = []
    for k in range(n_bars):
        a, b = bar0 + k * bar, min(bar0 + (k + 1) * bar, dur)
        b1 = C.mean_in(ch["t"], ch["bass"], a, a + 0.3)
        b3 = C.mean_in(ch["t"], ch["bass"], a + 2 * beat, a + 2 * beat + 0.3)
        c1 = C.mean_in(ch["t"], ch["full"], a, a + 2 * beat)
        c2 = C.mean_in(ch["t"], ch["full"], a + 2 * beat, a + 4 * beat)
        g1 = C.chord_guess(c1, C.mean_in(ch["t"], ch["bass"], a, a + 2 * beat))
        g2 = C.chord_guess(c2, C.mean_in(ch["t"], ch["bass"], a + 2 * beat, a + 4 * beat))
        cm = C.mean_in(ch["t"], ch["chroma"], a, b)
        top = np.argsort(cm)[::-1][:3]
        rows.append({
            "bar": k, "t": round(a, 3), "complete": bool(bar0 + (k + 1) * bar <= dur),
            "bass1": C.NOTE[int(np.argmax(b1))], "bass1_share": float(b1.max() / max(b1.sum(), 1e-18)),
            "bass3": C.NOTE[int(np.argmax(b3))], "bass3_share": float(b3.max() / max(b3.sum(), 1e-18)),
            "chord1": g1[0], "chord1_score": g1[1], "chord2": g2[0], "chord2_score": g2[1],
            "top_pcs": [C.NOTE[i] for i in top],
            "rms_db": C.rms_db(x, a, b), "kw_lufs": C.kw_loudness(xk, a, b),
            "centroid": C.centroid_in(sp, a, b), "low_share": C.share_in(sp, "low", a, b),
            "high_share": C.share_in(sp, "high", a, b),
            "low_db": float(C.db_pow(np.mean(sp["low"][(sp["t"] >= a) & (sp["t"] < b)]))),
            "n_onsets": int(((ot >= a) & (ot < b)).sum()),
        })
    return rows, F, sp


def bar_features(F: dict, sp: dict, bar0: float, bar: float, n_bars: int) -> tuple:
    """每小节的 (中高音色度[96], 低音色度[96], 音色[192])。"""
    ch = F["ch"]
    band_db = C.db_pow(sp["bands"] + 1e-14)
    mean_db = band_db.mean(axis=0)
    cm, cb, tb = [], [], []
    for k in range(n_bars):
        a = bar0 + k * bar
        r1, r2, r3 = [], [], []
        for j in range(SLICES):
            s0, s1 = a + j * bar / SLICES, a + (j + 1) * bar / SLICES
            c = C.mean_in(ch["t"], ch["chroma"], s0, s1)
            r1.append(np.sqrt(c / max(c.sum(), 1e-18)))
            c = C.mean_in(ch["t"], ch["bass"], s0, s1)
            r2.append(np.sqrt(c / max(c.sum(), 1e-18)))
            r3.append(C.mean_in(sp["t"], band_db, s0, s1) - mean_db)
        cm.append(np.concatenate(r1))
        cb.append(np.concatenate(r2))
        tb.append(np.concatenate(r3))
    return np.array(cm), np.array(cb), np.array(tb)


def cos_matrix(m: np.ndarray, center: bool = False) -> np.ndarray:
    if center:
        m = m - m.mean(axis=1, keepdims=True)
    mn = m / np.maximum(np.linalg.norm(m, axis=1, keepdims=True), 1e-9)
    return mn @ mn.T


def checkerboard_novelty(S: np.ndarray, half: int) -> np.ndarray:
    """每条小节线（k = 小节 k 的开头）的换段程度：线前 half 小节、线后 half 小节，
    「各自内部的相似度」减去「互相之间的相似度」。越大越像换段。"""
    n = len(S)
    nov = np.full(n + 1, np.nan)
    for k in range(half, n - half + 1):
        A = S[k - half:k, k - half:k]
        B = S[k:k + half, k:k + half]
        X = S[k - half:k, k:k + half]
        iu = np.triu_indices(half, 1)
        nov[k] = (A[iu].mean() + B[iu].mean()) / 2 - X.mean()
    return nov


def main() -> int:
    key = sys.argv[1] if len(sys.argv) > 1 else "biz_c"
    rows, F, sp = bar_table(key)
    bar0, bar = C.grid_of(key)
    print(f"{key}：第 0 条小节线 {bar0:.3f} 秒，一小节 {bar:.4f} 秒，共 {len(rows)} 小节（最后一小节{'完整' if rows[-1]['complete'] else '不完整'}）")
    print("小节    时间  | 低音 第1拍 第3拍 | 和弦 前半  后半  | 最强音级   |  RMS  响度  | 重心Hz  低频%  高频% | 起音")
    for r in rows:
        print(f" {r['bar']:>3} {r['t']:7.2f} | {r['bass1']:<2}{r['bass1_share'] * 100:3.0f}%  {r['bass3']:<2}{r['bass3_share'] * 100:3.0f}% | "
              f"{r['chord1']:<4}{r['chord1_score']:.2f} {r['chord2']:<4}{r['chord2_score']:.2f} | {' '.join(f'{p:<2}' for p in r['top_pcs'])} | "
              f"{r['rms_db']:5.1f} {r['kw_lufs']:5.1f} | {r['centroid']:6.0f} {r['low_share'] * 100:5.1f} {r['high_share'] * 100:5.1f} | {r['n_onsets']:>3}"
              + ("" if r["complete"] else "  ←不完整"))

    n_full = sum(1 for r in rows if r["complete"])
    cm, cb, tb = bar_features(F, sp, bar0, bar, n_full)
    s_cm, s_cb, s_tb = cos_matrix(cm), cos_matrix(cb), cos_matrix(tb, center=True)
    s_h = (s_cm + s_cb) / 2                               # 和声（旋律 + 低音）
    iu = np.triu_indices(n_full, 2)
    base = {f"{n}_p{p}": float(np.percentile(m[iu], p)) for n, m in (("harm", s_h), ("timbre", s_tb)) for p in (50, 95)}
    print("\n基线（任意两小节之间）：" + "  ".join(f"{k} {v:.3f}" for k, v in base.items()))

    print("\n== 重复：隔 N 小节以后，连着 ≥3 小节和声都像（≥ 95% 分位）==")
    thr = base["harm_p95"]
    runs = []
    for lag in range(1, n_full - 2):
        d = np.array([s_h[i, i + lag] for i in range(n_full - lag)])
        dt = np.array([s_tb[i, i + lag] for i in range(n_full - lag)])
        i = 0
        while i < len(d):
            if d[i] >= thr:
                j = i
                while j + 1 < len(d) and d[j + 1] >= thr:
                    j += 1
                if j - i + 1 >= 3:
                    runs.append({"lag": lag, "from": i, "to": j, "len": j - i + 1,
                                 "harm": float(d[i:j + 1].mean()), "harm_min": float(d[i:j + 1].min()),
                                 "timbre": float(dt[i:j + 1].mean())})
                i = j + 1
            else:
                i += 1
    runs.sort(key=lambda r: (-r["len"], -r["harm"]))
    for r in runs[:40]:
        print(f"  隔 {r['lag']:>2} 小节：小节 {r['from']:>2}–{r['to']:>2} ↔ {r['from'] + r['lag']:>2}–{r['to'] + r['lag']:>2}（{r['len']} 小节）"
              f" 和声 {r['harm']:.3f}（最低 {r['harm_min']:.3f}） 音色 {r['timbre']:.3f}")

    print("\n== 每隔 N 小节的平均相似度（看和弦进行几小节转一圈）==")
    for lag in (1, 2, 3, 4, 6, 8, 12, 16, 20, 24, 28, 32):
        if lag < n_full:
            print(f"  隔 {lag:>2} 小节：和声 {np.mean([s_h[i, i + lag] for i in range(n_full - lag)]):.3f}  "
                  f"低音 {np.mean([s_cb[i, i + lag] for i in range(n_full - lag)]):.3f}  "
                  f"音色 {np.mean([s_tb[i, i + lag] for i in range(n_full - lag)]):.3f}")

    print("\n== 每条小节线的换段程度（线前 4 小节 / 线后 4 小节；和声、音色分开）==")
    nov_h, nov_t = checkerboard_novelty(s_h, 4), checkerboard_novelty(s_tb, 4)
    print("  线(小节)  时间    和声   音色   响度变化(后4−前4, dB)  亮度变化(后4/前4)")
    lines = []
    for k in range(n_full + 1):
        if np.isnan(nov_h[k]):
            continue
        a = bar0 + k * bar
        dl = C.rms_db(F["x"], a, a + 4 * bar) - C.rms_db(F["x"], a - 4 * bar, a)
        dc = C.centroid_in(sp, a, a + 4 * bar) / C.centroid_in(sp, a - 4 * bar, a)
        lines.append({"line": k, "t": round(a, 3), "nov_harm": float(nov_h[k]), "nov_timbre": float(nov_t[k]),
                      "d_level": float(dl), "centroid_ratio": float(dc)})
        mark = ("  ◀4" if k % 4 == 0 else "") + ("  ◀8" if k % 8 == 0 else "")
        print(f"  {k:>4}  {a:7.2f}  {nov_h[k]:+.3f} {nov_t[k]:+.3f}   {dl:+5.1f}   {dc:5.2f}{mark}")

    # 4 小节一组，组和组之间像不像（对应位置的小节两两相比，取平均）
    n_blk = n_full // 4

    def block_sim(S: np.ndarray) -> np.ndarray:
        M = np.zeros((n_blk, n_blk))
        for i in range(n_blk):
            for j in range(n_blk):
                M[i, j] = np.mean([S[4 * i + d, 4 * j + d] for d in range(4)])
        return M

    blocks = {}
    for label, S in (("旋律 / 和弦（中高音色度）", s_cm), ("低音（低音色度）", s_cb), ("音色 / 配器（24 段频谱）", s_tb)):
        M = block_sim(S)
        blocks[label] = np.round(M, 2).tolist()
        print(f"\n== 4 小节一组，组和组之间的相似度：{label} ==")
        print("  组(小节)   " + " ".join(f"{4 * j:>5}" for j in range(n_blk)))
        for i in range(n_blk):
            print(f"  {4 * i:>2}–{4 * i + 3:<2}     " + " ".join(("  ·  " if i == j else f"{M[i, j]:5.2f}") for j in range(n_blk)))

    sections = []
    if key == "biz_c":
        print("\n== 段落表（分法见 SECTIONS，依据是上面的三张相似度表和每小节的和弦）==")
        print("  六个频段的列：这一段在 50–103 / 103–211 / 211–553 / 553–1136 / 1136–2337 / 2337–16000 Hz 的音量，比全曲平均高（+）或低（−）多少 dB")
        print("  段落             小节     时间           |  RMS  响度(K加权) | 重心Hz 低频% >1kHz% | 六个频段比全曲平均（dB）            | 起音/秒 | 和弦（每小节前半–后半）")
        xk = C.k_weight(F["x"])
        ot, _ = C.onset_times(F["on"], "all")
        groups = [(0, 3), (3, 6), (6, 10), (10, 13), (13, 16), (16, 24)]
        whole = (sp["t"] >= bar0) & (sp["t"] < bar0 + n_full * bar)
        ref = np.array([sp["bands"][whole][:, i:j].sum(axis=1).mean() for i, j in groups])
        spans = [(name, bar0 + b0 * bar, bar0 + (b1 + 1) * bar, f"{b0:>2}–{b1:<2}", rows[b0:b1 + 1]) for name, b0, b1 in SECTIONS]
        spans = ([("开头的沙沙声", 0.0, 0.41, "  –  ", []), ("弱起", 0.41, bar0, "  –  ", [])] + spans
                 + [("余音（到文件结尾）", bar0 + n_full * bar, F["dur"], "  –  ", [])])
        for name, a, b, bars_txt, rr in spans:
            sel = (sp["t"] >= a) & (sp["t"] < b)
            hi1k = float(sp["bands"][sel][:, sp["edges"][:-1] >= 1000].sum() / sp["pow"][sel].sum())
            dev = C.db_pow(np.array([sp["bands"][sel][:, i:j].sum(axis=1).mean() for i, j in groups]) / ref)
            chords = " | ".join(r["chord1"] if r["chord1"] == r["chord2"] else f"{r['chord1']}–{r['chord2']}" for r in rr)
            s = {"name": name, "bars": bars_txt.strip(), "from": round(a, 2), "to": round(b, 2), "rms_db": C.rms_db(F["x"], a, b),
                 "kw_lufs": C.kw_loudness(xk, a, b), "centroid": C.centroid_in(sp, a, b), "low_share": C.share_in(sp, "low", a, b),
                 "share_1k": hi1k, "high_share": C.share_in(sp, "high", a, b), "band_dev_db": [float(v) for v in dev],
                 "onsets_per_s": float(((ot >= a) & (ot < b)).sum() / (b - a)), "chords": chords}
            sections.append(s)
            print(f"  {name:<12} {bars_txt}  {a:6.2f}–{b:6.2f} | {s['rms_db']:5.1f}  {s['kw_lufs']:5.1f}    | {s['centroid']:5.0f} {s['low_share'] * 100:5.1f} {hi1k * 100:5.1f}  | "
                  + " ".join(f"{v:+5.1f}" for v in dev) + f" |  {s['onsets_per_s']:4.2f}  | {chords}")

    C.write_json(f"f2_bars_{key}.json", {
        "key": key, "bar0": bar0, "bar": bar, "bars": rows, "baseline": base, "runs": runs, "lines": lines,
        "blocks": blocks, "sections": sections,
        "sim_harm": np.round(s_h, 3).tolist(), "sim_timbre": np.round(s_tb, 3).tolist()})
    return 0


if __name__ == "__main__":
    sys.exit(main())
