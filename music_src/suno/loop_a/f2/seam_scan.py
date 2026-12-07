"""系统地试「乐句结尾 → 乐句开头」的所有组合。

对每一对（结尾小节线 B1，开头小节线 B0，B1 > B0）：
1. 量这一对在音乐上接不接得上（和具体怎么切无关）：循环多长、前后音量和亮度差多少、收在什么和弦再从什么和弦起、
   接回去的那一小节和原曲本来要去的那一小节像不像、拍子差几毫秒。
2. 试各种切法：循环点整体挪 s 秒（t0 = B0 + s，t1 = B1 + s，循环长度不变，还是整数个小节）、过渡长 xf 秒。
   过渡的位置是 [s-0.25-xf, s-0.25)（相对小节线）。每种切法都照 render_loop 真的做出来，量 J（见 seamlib.py）。
   分三类各留最好的一个：
     D「重拍前一刀」  过渡在小节线前 50 ms 以内结束：收尾整小节都留着，接进来的弱起不要，直接从重拍起
     L「留最后半拍」  过渡在小节线前 50–400 ms 结束
     P「带弱起」      过渡在小节线前 400 ms 以上结束：把 t0 前面的弱起（竹笛的 G–A 之类）也带进来
   另外固定算 s = 0 的几种（循环点正好在小节线上），方便和以前的做法比。

用法：python music_src/suno/loop_a/f2/seam_scan.py   → seam_scan.json
（要先跑 bar_table.py、structure.py、phrases.py）
"""
import sys
import time
from pathlib import Path

import numpy as np
from scipy import ndimage

sys.path.insert(0, str(Path(__file__).resolve().parent))
import common as C  # noqa: E402
import seamlib as S  # noqa: E402

MIN_BARS = 20                                   # 短于 48 秒的循环不看
XF_SHORT = [0.02, 0.03, 0.05, 0.08, 0.12, 0.2]
XF_LONG = [0.3, 0.5, 0.8]
EXTRA_STARTS = [5, 13, 21, 30, 38, 46, 55, 63]  # 乐句中间的 4 小节分句开头，也试一下


def fine_flux(mono: np.ndarray) -> tuple:
    """1 ms 一帧的起音包络（256 点窗）。量拍子用。"""
    cache = C.ensure_out() / "fine_flux.npy"
    hop, nfft = 48, 256
    if cache.exists():
        fl = np.load(cache)
    else:
        win = np.hanning(nfft)
        nfr = len(mono) // hop
        fl = np.zeros(nfr, dtype=np.float32)
        prev = None
        for a in range(0, nfr, 20000):
            fr = np.arange(a, min(a + 20000, nfr))
            idx = fr[:, None] * hop - nfft // 2 + np.arange(nfft)[None, :]
            ok = (idx >= 0) & (idx < len(mono))
            seg = np.where(ok, mono[np.clip(idx, 0, len(mono) - 1)], 0.0) * win[None, :]
            L = np.log1p(1e3 * np.abs(np.fft.rfft(seg, axis=1)) / (win.sum() / 2))
            if prev is not None:
                L = np.concatenate([prev[None, :], L])
                d = np.diff(L, axis=0)
            else:
                d = np.diff(L, axis=0, prepend=L[:1])
            fl[fr] = np.maximum(d, 0.0).sum(axis=1)
            prev = L[-1]
        np.save(cache, fl)
    return np.arange(len(fl)) * hop / C.SR, ndimage.gaussian_filter1d(fl, 3.0)


def comb_phase(t: np.ndarray, flux: np.ndarray, anchor: float, side: str) -> tuple:
    """anchor 这条小节线一侧 2 小节里的八分音符梳子，实际比名义位置晚多少毫秒。返回（毫秒，清楚程度）。"""
    js = np.arange(1, 17) if side == "before" else np.arange(0, 16)
    sign = -1.0 if side == "before" else 1.0
    w = np.where(js % 2 == 0, 1.0, 0.5)
    phis = np.arange(-0.040, 0.0401, 0.001)
    sc = np.array([np.sum(w * np.interp(anchor + phi + sign * js * 0.3, t, flux)) for phi in phis])
    k = int(np.argmax(sc))
    return float(phis[k] * 1000.0), float(sc[k] / max(sc.mean(), 1e-9))


def pair_music(bars: list, struct: dict, b0: int, b1: int, ft: np.ndarray, ff: np.ndarray) -> dict:
    """这一对在音乐上的读数（和怎么切无关）。"""
    prev, nxt, orig_next, before_t0 = bars[b1 - 1], bars[b0], bars[b1], bars[b0 - 1]
    sc, stb = np.array(struct["sim_chroma"]), np.array(struct["sim_timbre"])
    nb = struct["n_bars"]

    def sim(m, i, j):
        return None if max(i, j) >= nb else round(float(m[i, j]), 3)
    ph_out, q_out = comb_phase(ft, ff, C.bar_time(b1), "before")
    ph_in, q_in = comb_phase(ft, ff, C.bar_time(b0), "after")
    return {
        "bars": b1 - b0, "seconds": round((b1 - b0) * C.BAR, 1),
        "level_before": prev["rms"], "level_after": nxt["rms"], "level_jump": round(nxt["rms"] - prev["rms"], 1),
        "orig_jump_at_end": round(orig_next["rms"] - prev["rms"], 1),
        "orig_jump_at_start": round(nxt["rms"] - before_t0["rms"], 1),
        "centroid_before": prev["centroid"], "centroid_after": nxt["centroid"],
        "end_chord": prev["chroma_top"][:2], "end_last_beat": prev["last_beat_top"][:2],
        "end_last100": prev["last100"],
        "start_chord": nxt["chroma_top"][:2], "start_bass": nxt["bass_root"],
        "orig_next_chord": orig_next["chroma_top"][:2],
        "sim_after_chroma": sim(sc, b1, b0), "sim_after_timbre": sim(stb, b1, b0),
        "sim_before_chroma": sim(sc, b1 - 1, b0 - 1), "sim_before_timbre": sim(stb, b1 - 1, b0 - 1),
        "timing_ms": round(ph_in - ph_out, 1), "timing_clarity": [round(q_out, 2), round(q_in, 2)],
    }


def scan_pair(song: S.Song, b0: int, b1: int) -> dict:
    """试各种切法，三类各留最好的。"""
    B0, B1 = C.bar_time(b0), C.bar_time(b1)
    best = {}
    fixed = []
    shifts = np.round(np.arange(-1.25, 0.2451, 0.01), 3).tolist() + [0.245]
    for s in shifts:
        on_grid50 = abs(round(s / 0.05) * 0.05 - s) < 1e-9
        for xf in XF_SHORT + (XF_LONG if on_grid50 else []):
            t0, t1 = round(B0 + s, 3), round(B1 + s, 3)
            if t0 - xf - C.SEAM_PAD < C.START or C.n(t1) > len(song.st) or C.n(t0) + C.n(C.SEAM_PAD) + C.n(0.05) > len(song.st):
                continue
            fe = s - C.SEAM_PAD                          # 过渡结束的位置（相对小节线）
            cls = "D" if fe >= -0.05 - 1e-9 else ("L" if fe >= -0.40 - 1e-9 else "P")
            a = S.seam_artifacts(song, t0, t1, xf)
            j = a["J"]
            row = {"shift": s, "xfade": xf, "t0": t0, "t1": t1, **{k: round(v, 3) for k, v in a.items()}}
            if cls not in best or j < best[cls]["J"] - 1e-9:
                best[cls] = row
            if abs(s) < 1e-9 and xf in (0.03, 0.12, 0.5):
                fixed.append(row)
    for row in list(best.values()) + fixed:
        row.update(S.seam_context(song, row["t0"], row["t1"], row["xfade"]))
    return {"best": best, "on_barline": fixed}


def main() -> int:
    bars = C.read_json("bars.json")
    struct = C.read_json("structure.json")
    ph = C.read_json("phrases.json")
    song = S.Song()
    ft, ff = fine_flux(song.mono)

    quiet = [e["bar_line"] for e in ph["bar_line_evidence"] if e["settle"]]
    ends = sorted(set(ph["ends_full"] + ph["ends_thin"] + ph["ends_other"] + quiet))
    starts = sorted(set(ph["phrase_starts"] + EXTRA_STARTS))
    end_type = {r["to_bar"] + 1: r["end_type"] for r in ph["phrases"]}
    start_name = {r["from_bar"]: r["name"] for r in ph["phrases"]}
    print("结尾小节线:", ends)
    print("开头小节线:", starts)

    pairs = []
    t_start = time.time()
    for b1 in ends:
        if C.bar_time(b1) + 0.25 > len(song.st) / C.SR:
            continue
        for b0 in starts:
            if b1 - b0 < MIN_BARS or b0 < 1:
                continue
            row = {"b0": b0, "b1": b1, "t0_barline": round(C.bar_time(b0), 3), "t1_barline": round(C.bar_time(b1), 3),
                   "end_type": end_type.get(b1, "quiet_mid"), "start_name": start_name.get(b0, "分句开头"),
                   **pair_music(bars, struct, b0, b1, ft, ff), **scan_pair(song, b0, b1)}
            pairs.append(row)
    print(f"试了 {len(pairs)} 对，用时 {time.time() - t_start:.0f} 秒")
    C.write_json("seam_scan.json", {"unit_note": "art_* 的单位 = 全曲普通音符起音的强度（中位数）",
                                    "onset_unit": song.unit, "ends": ends, "starts": starts, "pairs": pairs})

    # 打印：按结尾分组
    for b1 in ends:
        rows = [p for p in pairs if p["b1"] == b1]
        if not rows:
            continue
        print(f"\n结尾 小节线 {b1}（{C.bar_time(b1):.2f}，{rows[0]['end_type']}）"
              f"收 {' '.join(rows[0]['end_chord'])}，最后 100 ms {rows[0]['end_last100']} dBFS")
        print(f"  {'b0':>3} {'t0':>7} {'小节':>4} {'秒':>6} {'跳dB':>5} {'拍ms':>5} {'后像':>5} {'前像':>5}  "
              f"{'D: s/xf/J':>18} {'L: s/xf/J':>18} {'P: s/xf/J':>18}  起 / 原曲接着是")
        for p in rows:
            def fmt(c):
                r = p["best"].get(c)
                return f"{r['shift']:+.2f}/{r['xfade']:.2f}/{r['J']:.2f}" if r else "-"
            print(f"  {p['b0']:>3} {p['t0_barline']:>7.2f} {p['bars']:>4} {p['seconds']:>6.1f} {p['level_jump']:>5.1f} "
                  f"{p['timing_ms']:>5.1f} {str(p['sim_after_chroma']):>5} {str(p['sim_before_chroma']):>5}  "
                  f"{fmt('D'):>18} {fmt('L'):>18} {fmt('P'):>18}  "
                  f"{' '.join(p['start_chord'])}（低音 {p['start_bass']}） / {' '.join(p['orig_next_chord'])}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
