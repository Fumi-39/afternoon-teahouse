"""逐小节的表：响度、低/中/高频段、每拍起音数、低音音级、和弦（自己估的），旁边列出两位分析员的标注。

用法：python music_src/suno/reconcile/bar_table.py key [t0 t1]
"""
import sys

import numpy as np

import common as C
from check_loops import Track

NOTE = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"]


def chord_label(ch: np.ndarray) -> tuple:
    """用大三/小三和弦模板匹配，返回 (名称, 匹配度)。"""
    v = ch / max(np.linalg.norm(ch), 1e-9)
    best = ("?", -1.0)
    for r in range(12):
        for name, iv in (("", (0, 4, 7)), ("m", (0, 3, 7))):
            tpl = np.zeros(12)
            tpl[[(r + i) % 12 for i in iv]] = 1.0
            tpl /= np.linalg.norm(tpl)
            s = float(v @ tpl)
            if s > best[1]:
                best = (NOTE[r] + name, s)
    return best


def table(key: str, ra: dict, rb: dict, t0: float = 0.0, t1: float = 1e9) -> list:
    tr = Track(key, ra, rb)
    bars = tr.bars_all
    beats = np.array(ra["beat_times_s"])
    rows = []
    b_chords = {round(b["start_s"], 2) if "start_s" in b else None: b for b in rb.get("bars", [])} if isinstance(rb.get("bars"), list) else {}
    for i in range(len(bars) - 1):
        a, b = bars[i], bars[i + 1]
        if b < t0 or a > t1:
            continue
        bd = tr.band_db(a, b)
        selc = (tr.ch_t >= a) & (tr.ch_t < b)
        ch = (tr.F["chroma"][selc].astype(np.float64)).mean(axis=0)
        bs = (tr.F["bass"][selc].astype(np.float64)).mean(axis=0)
        # 低音看前半小节（根音通常在第 1 拍）
        selh = (tr.ch_t >= a) & (tr.ch_t < a + (b - a) / 2)
        bs1 = (tr.F["bass"][selh].astype(np.float64)).mean(axis=0)
        lab, fit = chord_label(np.sqrt(ch))
        # 每拍起音数
        bt = beats[(beats >= a - 0.05) & (beats < b - 0.05)]
        cnt = ""
        for k in range(len(bt)):
            e = bt[k + 1] if k + 1 < len(bt) else b
            m = (tr.on_t >= bt[k] - 0.03) & (tr.on_t < e - 0.03)
            cnt += str(min(int(m.sum()), 9))
        rows.append({
            "i": i, "t": float(a), "rms": C.rms_db(tr.pw, a, b), "low": bd["low"], "mid": bd["mid"], "high": bd["high"],
            "last_beat": C.rms_db(tr.pw, b - (b - a) / 4, b), "first_beat": C.rms_db(tr.pw, a, a + (b - a) / 4),
            "onsets": cnt, "bass": NOTE[int(np.argmax(bs1))], "bass_full": NOTE[int(np.argmax(bs))],
            "chord": lab, "fit": fit,
            "a_bass": ra["bar_bass_note"][i] if i < len(ra["bar_bass_note"]) else "",
            "a_score": ra["bar_boundary_score"][i] if i < len(ra["bar_boundary_score"]) else float("nan"),
        })
    return rows


def main() -> None:
    ra, rb = C.load_reports()
    key = sys.argv[1]
    t0 = float(sys.argv[2]) if len(sys.argv) > 2 else 0.0
    t1 = float(sys.argv[3]) if len(sys.argv) > 3 else 1e9
    rows = table(key, ra[key], rb[key], t0, t1)
    bb = rb[key].get("bars")
    print(f"== {key}  (bar idx, start, rms, low/mid/high dB, first-beat / last-beat level, onsets per beat, bass(1st half)/bass(full), chord(fit) | A bass, A boundary score | B chord)")
    for r in rows:
        bch = ""
        if isinstance(bb, list) and r["i"] < len(bb) and isinstance(bb[r["i"]], dict):
            bch = str(bb[r["i"]].get("chord", bb[r["i"]].get("chord_label", "")))
        print(f"  {r['i']:2d} {r['t']:7.2f}  {r['rms']:6.1f}  {r['low']:6.1f} {r['mid']:6.1f} {r['high']:6.1f}  "
              f"fb {r['first_beat']:6.1f} lb {r['last_beat']:6.1f}  {r['onsets']:5s} {r['bass']:2s}/{r['bass_full']:2s} {r['chord']:4s}({r['fit']:.2f}) | "
              f"{str(r['a_bass']):3s} {r['a_score']:.2f} | {bch}")


if __name__ == "__main__":
    main()
