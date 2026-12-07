"""量一个接缝。照成品脚本 build_suno.render_loop 的做法在内存里真的做出循环，再量：

  1. 音量台阶        接缝前 / 后的音量差（0.6 秒和 2.4 秒两种窗），和全曲小节线上的自然台阶比
  2. 频段台阶        5 个频段各自的台阶；以及「循环回去的那一段」比「原曲本来要接的那一段」差多少
  3. 过渡段鼓包/凹陷  过渡段里实际音量比「两路互不相干时该有的音量」高或低多少（相位抵消会凹，同相会鼓）
  4. 双音            过渡段里两路的起音错开 15～100 毫秒
  5. 半音打架        过渡段里一路的强音和另一路的强音正好差一个半音
  6. 前后文相似度    接缝前（t1 前 ↔ t0 前）、接缝后（t0 后 ↔ t1 后）各 1 小节、4 小节
  7. 换景程度        接缝前 0.6 秒和后 0.6 秒的频谱差多少，和全曲小节线上的自然变化比
  8. 叠进来的是什么  t0 前面 (xf+0.25) 秒有多响、里面有没有起音、是不是「没有头的长音」；被切掉的尾音有多响

可以单独运行，看任意一个接缝：
    python music_src/suno/loop_a/f1/seam.py 84.03 144.03 0.5
"""
import sys

import numpy as np

from common import BAR, GRID0, SEAM_PAD, SR, build_suno, n, rms_db
from track import NOTE, Track

BAND_NAMES = ["sub", "low", "mid", "pres", "air"]


def render(track: Track, t0: float, t1: float, xf: float, start: float):
    """和成品一模一样的做法。返回（文件内容，循环起点采样，循环终点采样）"""
    bs = build_suno()
    x, meta = bs.render_loop(track.src, {"start": start, "loop_start": t0, "loop_end": t1, "xfade": xf, "fade_in": 0.0})
    return x, n(meta["loop_start"]), n(meta["loop_end"])


def fade_curves(out_part: np.ndarray, in_part: np.ndarray):
    """和 build_suno.crossfade 里一样的两条音量曲线（顺便返回相关系数 r）"""
    m = len(out_part)
    s = 0.5 - 0.5 * np.cos(np.pi * (np.arange(m) + 0.5) / m)
    a, b = out_part.mean(axis=1), in_part.mean(axis=1)
    denom = np.sqrt(np.sum(a * a) * np.sum(b * b))
    r = float(np.clip(np.sum(a * b) / denom, 0.0, 1.0)) if denom > 0 else 0.0
    r_raw = float(np.sum(a * b) / denom) if denom > 0 else 0.0
    norm = np.sqrt(s * s + (1 - s) * (1 - s) + 2 * r * s * (1 - s))
    return s / norm, (1 - s) / norm, r_raw


def st_power(x: np.ndarray, win: int, hop: int) -> np.ndarray:
    """短时功率（两个声道一起）"""
    p = np.mean(x * x, axis=1)
    c = np.concatenate([[0.0], np.cumsum(p)])
    idx = np.arange(0, max(len(p) - win, 0) + 1, hop)
    return (c[idx + min(win, len(p))] - c[idx]) / min(win, len(p))


class Natural:
    """全曲「自然」的变化有多大，用来给接缝的数字当尺子。
    grid 是一串时间点（营业曲 A 用小节线；别的曲子用每 2 秒一个点）。
    接缝的「前面」和「后面」之间隔着一段过渡（xf + 0.25 秒），所以尺子也按同样的间隔来量：
    比的是「t 之前隔开 gap 秒的那一段」和「t 之后的那一段」。"""

    def __init__(self, track: Track, grid: list):
        self.track = track
        self.grid = [t for t in grid if t - 6.0 >= 0 and t + 2.4 <= track.dur]
        self._cache = {}

    def for_gap(self, gap: float) -> dict:
        key = round(gap, 3)
        if key not in self._cache:
            tr, g = self.track, self.grid
            d = {
                "step06": np.array([tr.level(t, t + 0.6) - tr.level(t - gap - 0.6, t - gap) for t in g]),
                "step24": np.array([tr.level(t, t + 2.4) - tr.level(t - gap - 2.4, t - gap) for t in g]),
                "nov": np.array([novelty(tr, t - gap - 0.6, t - gap, t, t + 0.6)[0] for t in g]),
                "nov_shape": np.array([novelty(tr, t - gap - 0.6, t - gap, t, t + 0.6)[1] for t in g]),
            }
            bl = np.array([[tr.band_levels(t, t + 2.4)[b] - tr.band_levels(t - gap - 2.4, t - gap)[b]
                            for b in BAND_NAMES] for t in g])
            d["band_step"] = np.abs(bl).max(axis=1)
            # 左右声道铺开的程度（side/mid）的台阶
            d["width_step"] = np.array([tr.width(t, t + 2.4) - tr.width(t - gap - 2.4, t - gap) for t in g])
            self._cache[key] = d
        return self._cache[key]

    @staticmethod
    def pct(arr: np.ndarray, v: float) -> int:
        """v 的绝对值比全曲百分之多少的自然变化大"""
        return int(round(100.0 * np.mean(np.abs(arr) < abs(v))))


def novelty(track: Track, a0: float, a1: float, b0: float, b1: float) -> tuple:
    """两段声音的频谱差（40 段，dB）：（连音量一起算的差，只看形状的差）"""
    d = track.mel_db(b0, b1) - track.mel_db(a0, a1)
    return float(np.sqrt(np.mean(d * d))), float(np.sqrt(np.mean((d - d.mean()) ** 2)))


def clash(track: Track, sp_out: dict, sp_in: dict) -> dict:
    """半音打架：一路的强音（离它自己最强的音 12 dB 以内）和另一路的强音正好差一个半音"""
    def strong(sp):
        mx = max(sp.values())
        return {m: 10 * np.log10(v / mx) for m, v in sp.items()
                if v > mx * 10 ** -1.2 and v >= sp.get(m - 1, 0) and v >= sp.get(m + 1, 0)}
    so, si = strong(sp_out), strong(sp_in)
    pairs = []
    for m, dbo in so.items():
        for d in (-1, 1):
            if m + d in si and m + d not in so and m not in si:
                pairs.append({"out": NOTE[m % 12] + str(m // 12 - 1), "out_db": round(dbo, 1),
                              "in": NOTE[(m + d) % 12] + str((m + d) // 12 - 1), "in_db": round(si[m + d], 1)})
    # 不看八度的版本：12 个音名里，一路的 X 和另一路的 X±1 同时强
    def pc(sp):
        ch = np.zeros(12)
        for m, v in sp.items():
            ch[m % 12] += v
        return ch / max(ch.sum(), 1e-12)
    co, ci = pc(sp_out), pc(sp_in)
    cross = float(sum(np.sqrt(co[i] * ci[(i + 1) % 12]) + np.sqrt(co[(i + 1) % 12] * ci[i]) for i in range(12)))
    self_o = float(sum(2 * np.sqrt(co[i] * co[(i + 1) % 12]) for i in range(12)))
    self_i = float(sum(2 * np.sqrt(ci[i] * ci[(i + 1) % 12]) for i in range(12)))
    cos = float(np.sum(co * ci) / np.sqrt(np.sum(co * co) * np.sum(ci * ci)))
    return {"pairs": pairs, "index": round(cross, 3), "self_out": round(self_o, 3), "self_in": round(self_i, 3),
            "chroma_cos": round(cos, 3)}


def measure(track: Track, nat: Natural, t0: float, t1: float, xf: float, start: float,
            exact: bool = True, sims: bool = True) -> dict:
    """exact=True：真的调用 build_suno.render_loop 做出整个文件，再从文件里取接缝（慢，最后定稿用）。
    exact=False：只用 build_suno.crossfade 做过渡段（快，大范围扫描用；两种做法的结果在 exact 模式下会互相核对）。
    sims=False：不算前后文相似度（扫描时从 ssm.json 里拿）。"""
    pad = SEAM_PAD
    p, m = n(pad), n(xf)
    A, B = t1 - pad - xf, t1 - pad            # 过渡段（终点这一侧的时间）
    a, b = t0 - pad - xf, t0 - pad            # 被叠进来的那一段（起点这一侧的时间）
    src = track.src
    ng = nat.for_gap(xf + pad)
    res = {"t0": round(t0, 3), "t1": round(t1, 3), "xf": xf, "start": start,
           "len_s": round(t1 - t0, 3), "bars": round((t1 - t0) / BAR, 3)}

    out_part = src[n(t1) - p - m:n(t1) - p]
    in_part = src[n(t0) - p - m:n(t0) - p]
    w_in, w_out, r = fade_curves(out_part, in_part)
    zone = build_suno().crossfade(out_part, in_part)
    heard = np.concatenate([src[n(t1) - p - m - n(0.3):n(t1) - p - m], zone, src[n(t0) - p:n(t0) + n(0.3)]])
    if exact:
        x, ls, le = render(track, t0, t1, xf, start)
        # 核对 1：播放器跳回去的地方，前后 0.25 秒和原曲 t0 前后一模一样
        y = np.concatenate([x[le - p:le], x[ls:ls + p]])
        res["jump_exact"] = bool(np.allclose(y, src[n(t0) - p:n(t0) + p], atol=1e-9))
        # 核对 2：成品文件里的接缝，和这里单独做出来的一样
        heard_x = np.concatenate([x[le - p - m - n(0.3):le], x[ls:ls + n(0.3)]])
        res["render_matches"] = bool(len(heard_x) == len(heard) and np.allclose(heard_x, heard, atol=1e-9))
    res["xfade_r"] = round(r, 3)

    # ---- 1. 音量台阶 ----
    lv = track.level
    for name, w in (("06", 0.6), ("24", 2.4)):
        before, after = lv(A - w, A), lv(t0, t0 + w)
        step = after - before
        res[f"step{name}"] = round(step, 1)
        res[f"step{name}_pct"] = Natural.pct(ng["step06"] if name == "06" else ng["step24"], step)
        res[f"nat_t1_{name}"] = round(lv(t1, t1 + w) - lv(t1 - w, t1), 1) if t1 + w <= track.dur else None
        res[f"nat_t0_{name}"] = round(lv(t0, t0 + w) - lv(t0 - w, t0), 1) if t0 - w >= 0 else None
    # 「循环回去的那一段」比「原曲本来要接的那一段」响多少；「接缝前」比「t0 原来的前面」响多少
    res["post_diff24"] = round(lv(t0, t0 + 2.4) - lv(t1, t1 + 2.4), 1) if t1 + 2.4 <= track.dur else None
    res["pre_diff24"] = round(lv(t1 - 2.4, t1) - lv(t0 - 2.4, t0), 1) if t0 - 2.4 >= 0 else None
    res["post_diff06"] = round(lv(t0, t0 + 0.6) - lv(t1, t1 + 0.6), 1) if t1 + 0.6 <= track.dur else None

    # ---- 2. 频段台阶 ----
    bb, ba = track.band_levels(A - 2.4, A), track.band_levels(t0, t0 + 2.4)
    res["band_step"] = {k: round(ba[k] - bb[k], 1) for k in BAND_NAMES}
    worst = max(BAND_NAMES, key=lambda k: abs(ba[k] - bb[k]))
    res["band_step_max"] = [worst, round(ba[worst] - bb[worst], 1)]
    res["band_step_pct"] = Natural.pct(ng["band_step"], ba[worst] - bb[worst])
    if t1 + 2.4 <= track.dur:
        bn = track.band_levels(t1, t1 + 2.4)
        res["band_post_diff"] = {k: round(ba[k] - bn[k], 1) for k in BAND_NAMES}
    res["width_step"] = round(track.width(t0, t0 + 2.4) - track.width(A - 2.4, A), 1)
    res["width_step_pct"] = Natural.pct(ng["width_step"], res["width_step"])

    # ---- 3. 过渡段的鼓包 / 凹陷 ----
    win, hop = n(0.03), n(0.005)
    if m >= win:
        p_y = st_power(zone, win, hop)
        p_e = st_power(out_part * w_out[:, None], win, hop) + st_power(in_part * w_in[:, None], win, hop)
        ok = p_e > 10 ** (-55 / 10)
        dev = 10 * np.log10(np.maximum(p_y, 1e-14) / np.maximum(p_e, 1e-14))
        res["xfade_dev_min"] = round(float(dev[ok].min()), 1) if ok.any() else 0.0
        res["xfade_dev_max"] = round(float(dev[ok].max()), 1) if ok.any() else 0.0
    else:
        p_e = np.mean((out_part * w_out[:, None]) ** 2) + np.mean((in_part * w_in[:, None]) ** 2)
        d = 10 * np.log10(max(np.mean(zone ** 2), 1e-14) / max(p_e, 1e-14))
        res["xfade_dev_min"] = res["xfade_dev_max"] = round(float(d), 1)
    res["zone_level"] = round(rms_db(zone), 1)
    res["out_level"] = round(rms_db(out_part), 1)        # 被淡出的那一路（原曲 t1 前）
    res["in_level"] = round(rms_db(in_part), 1)          # 被叠进来的那一路（原曲 t0 前）
    # 过渡前 0.3 秒 + 过渡 + 垫片 + 接缝后 0.3 秒：实际听到的音量曲线（每 50 毫秒）
    res["heard_env"] = [round(rms_db(heard[i:i + n(0.05)]), 0) for i in range(0, len(heard) - n(0.05) + 1, n(0.05))]

    # ---- 4. 双音 ----
    def weight(curve, tau):
        if tau < 0:
            return float(curve[0])
        if tau >= xf:
            return float(curve[-1])
        return float(curve[min(int(tau * SR), m - 1)])
    w_out_full = lambda tau: 1.0 if tau < 0 else (0.0 if tau >= xf else weight(w_out, tau))
    w_in_full = lambda tau: 0.0 if tau < 0 else (1.0 if tau >= xf else weight(w_in, tau))
    ons_out = [(t - A, v) for t, v in track.onsets(A - 0.05, B + 0.05)]
    ons_in = [(t - a, v) for t, v in track.onsets(a - 0.05, b + 0.05)]
    flams = []
    for to, vo in ons_out:
        for ti, vi in ons_in:
            d = abs(to - ti)
            if 0.015 <= d <= 0.10:
                score = min(w_out_full(to) * vo, w_in_full(ti) * vi) / track.strong
                if score > 0.1:
                    flams.append({"out_ms": round(to * 1000), "in_ms": round(ti * 1000), "score": round(score, 2)})
    flams.sort(key=lambda f: -f["score"])
    res["flam_max"] = flams[0]["score"] if flams else 0.0
    res["flams"] = flams[:4]
    # 过渡段里两路各有几个算得上「强」的起音（权重折算以后）
    res["out_onsets"] = [[round(t * 1000), round(w_out_full(t) * v / track.strong, 2)] for t, v in ons_out if w_out_full(t) * v > 0.3 * track.strong]
    res["in_onsets"] = [[round(t * 1000), round(w_in_full(t) * v / track.strong, 2)] for t, v in ons_in if w_in_full(t) * v > 0.3 * track.strong]
    # 垫片（最后 0.25 秒，纯粹是 t0 前面的声音）里的起音
    res["pad_onsets"] = [[round((t - t0) * 1000), round(v / track.strong, 2)] for t, v in track.onsets(b, t0 - 0.02)]
    # 被整个删掉的起音：原曲 t1 前 0.25 秒里的
    res["dropped_onsets"] = [[round((t - t1) * 1000), round(v / track.strong, 2)] for t, v in track.onsets(B, t1 - 0.02)]

    # ---- 5. 半音打架 ----
    sp_out = track.spectrum(A, B, w_out ** 2)
    sp_in = track.spectrum(a, b, w_in ** 2)
    res["clash"] = clash(track, sp_out, sp_in)
    res["notes_out"] = track.top_notes(A, B, 4, w_out ** 2)
    res["notes_in"] = track.top_notes(a, b, 4, w_in ** 2)
    res["notes_pad"] = track.top_notes(b, t0, 4)
    res["notes_after"] = track.top_notes(t0, t0 + 0.3, 4)
    res["notes_t1_after"] = track.top_notes(t1, min(t1 + 0.3, track.dur), 4)
    res["notes_before"] = track.top_notes(A - 0.3, A, 4)

    # ---- 6. 前后文相似度 ----
    for name, w in (("1", 2.4), ("4", 9.6)):
        s_pre = track.window_sim(t1 - w, t0 - w, w) if sims else None
        s_post = track.window_sim(t0, t1, w) if sims else None
        res[f"pre{name}"] = None if s_pre is None else {k: round(v, 3) for k, v in s_pre.items()}
        res[f"post{name}"] = None if s_post is None else {k: round(v, 3) for k, v in s_post.items()}
    lag_ms, lag_r = track.fine_lag(t0, t1)
    res["fine_lag_ms"], res["fine_lag_r"] = round(lag_ms, 1), round(lag_r, 3)

    # ---- 7. 换景程度 ----
    nv, nv_shape = novelty(track, A - 0.6, A, t0, t0 + 0.6)
    res["novelty"], res["novelty_pct"] = round(nv, 1), Natural.pct(ng["nov"], nv)
    res["novelty_shape"], res["novelty_shape_pct"] = round(nv_shape, 1), Natural.pct(ng["nov_shape"], nv_shape)
    # 同样的量法放在原曲上（没有剪）：t0 这里原来的变化、t1 这里原来的变化
    res["novelty_nat_t0"] = round(novelty(track, a - 0.6, a, t0, t0 + 0.6)[0], 1) if a - 0.6 >= 0 else None
    res["novelty_nat_t1"] = round(novelty(track, A - 0.6, A, t1, t1 + 0.6)[0], 1) if t1 + 0.6 <= track.dur else None
    # 循环回去以后的第一小节，和原曲本来要接的那一小节，频谱差多少
    if t1 + 2.4 <= track.dur:
        res["replay_spec_diff"] = round(novelty(track, t1, t1 + 2.4, t0, t0 + 2.4)[1], 1)

    # ---- 8. 叠进来的是什么 / 切掉的是什么 ----
    res["in_start_level"] = round(lv(a, a + 0.03), 1)            # 叠进来的那一路，开始淡入时有多响
    last = [t for t, v in track.onsets(a - 1.5, a + 0.01, track.thresh * 1.5)]
    res["in_onset_age_ms"] = round((a - last[-1]) * 1000) if last else None   # 它上一次起音是多久以前
    res["in_zone_level"] = round(lv(a, t0), 1)                   # 整个 (xf+0.25) 秒有多响
    res["out_zone_level"] = round(lv(A, t1), 1)                  # 原曲这一段本来有多响
    res["out_cut_level"] = round(lv(A - 0.05, A), 1)             # 开始淡出时，原来的声音有多响
    res["pad_level"] = round(lv(b, t0), 1)
    res["out_pad_level"] = round(lv(B, t1), 1)                   # 被垫片换掉的最后 0.25 秒本来有多响
    ca, cb = track.chroma12(A - 0.3, A), track.chroma12(b, t0 + 0.3)
    res["tone_carry"] = round(float(np.sum(ca * cb) / max(np.sqrt(np.sum(ca * ca) * np.sum(cb * cb)), 1e-12)), 3)
    return res


def brief(r: dict) -> str:
    """一行看完一个接缝"""
    def sim(key):
        v = r.get(key)
        return " -- " if v is None else f"{v['all']:.2f}"
    bs_ = r["band_step_max"]
    return (f"{r['t0']:8.3f}→{r['t1']:8.3f} {r['bars']:5.1f}节 xf{r['xf']:.2f} | "
            f"台阶0.6s {r['step06']:+5.1f}({r['step06_pct']:3d}%) 2.4s {r['step24']:+5.1f}({r['step24_pct']:3d}%) "
            f"频段 {bs_[0]}{bs_[1]:+5.1f}({r['band_step_pct']:3d}%) | "
            f"过渡 r={r['xfade_r']:+.2f} 凹{r['xfade_dev_min']:+5.1f} 鼓{r['xfade_dev_max']:+5.1f} 双音{r['flam_max']:.2f} "
            f"半音{len(r['clash']['pairs'])}个/{r['clash']['index']:.2f} | "
            f"前1 {sim('pre1')} 后1 {sim('post1')} 前4 {sim('pre4')} 后4 {sim('post4')} | "
            f"换景 {r['novelty']:4.1f}({r['novelty_pct']:3d}%) | 叠入 {r['in_zone_level']:5.1f} 原 {r['out_zone_level']:5.1f} "
            f"无头 {r['in_start_level']:5.1f}/{r['in_onset_age_ms']}ms 续音 {r['tone_carry']:.2f} 细调 {r['fine_lag_ms']:+.0f}ms")


def biz_a_grid() -> list:
    return [GRID0 + b * BAR for b in range(9, 73)]


def main() -> int:
    t0, t1 = float(sys.argv[1]), float(sys.argv[2])
    xf = float(sys.argv[3]) if len(sys.argv) > 3 else 0.5
    start = float(sys.argv[4]) if len(sys.argv) > 4 else 0.85
    tr = Track("biz_a")
    nat = Natural(tr, biz_a_grid())
    r = measure(tr, nat, t0, t1, xf, start)
    print(brief(r))
    for k, v in r.items():
        print(f"  {k}: {v}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
