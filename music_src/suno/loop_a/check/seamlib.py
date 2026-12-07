"""量一条接缝的函数（核对员自己的量法）。

记号（都是原曲秒数）：
- t0 / t1：循环起点 / 终点；xf：过渡长度；pad：成品里的 SEAM_PAD（0.25 秒，也可以更长）。
- 接点 c0 = t0 - pad：从这里开始，听到的完全是「接进来那一路」（原曲 c0 以后）。
  c1 = t1 - pad：「放出去那一路」到这里为止（原曲 c1 以前）。过渡在接点之前 xf 秒里做完。
- 下面的 tau 是相对接点的时间：tau < -xf 是放出去那一路，tau >= 0 是接进来那一路。
- B0：接点后面（或正好在接点上）的第一条小节线；B1 = B0 + 循环长度。

量什么：
1. 核对：render_loop 做出来的声音，接点以前 / 以后是不是分别和原曲逐点相同。
2. 小节线：B0、B1 附近实测的重拍离名义位置多远；两边这一带的拍子差多少毫秒。
3. 音量：接点前后 0.6 秒、小节线前后 2.4 秒的台阶，和全曲 75 条小节线的自然变化比排第几（百分位）。
4. 频谱：1/3 倍频程形状变了多少、5 个频段各变多少、亮度、左右宽度，也和自然变化比。
5. 接缝本身：多出来的起音 / 多出来的消失（两路各自本来都没有的突变）、接进来的起音被削弱多少（没有头的音）、
   两路起音错开 15～100 毫秒的双音、过渡段里差半音的音、过渡段的音量比「两路不相干」该有的凹 / 鼓多少。
6. 余音：接点前 100 毫秒放出去那一路各频段的音量，接点后 100 毫秒接进来那一路盖不盖得住；
   放出去那一路本来接下去还响不响（响就是被切断了）。
7. 低音：40～120 Hz 在接点前后 0.6 秒 / 0.15 秒的变化。
8. 回放差：接回去以后的 2.4 秒，和原曲本来要接的 2.4 秒比（音量、5 个频段）。
"""
import numpy as np
from scipy import signal

import common as c

BANDS5 = [("sub", 40, 120), ("low", 120, 400), ("mid", 400, 1500), ("hi", 1500, 5000), ("air", 5000, 16000)]
OCT = [(45, 90), (90, 180), (180, 355), (355, 710), (710, 1400), (1400, 2800), (2800, 5600), (5600, 11200)]
OCT_NAMES = ["63", "125", "250", "500", "1k", "2k", "4k", "8k"]

_cache = {}


def natural() -> dict:
    """全曲小节线两边的自然变化（bars.py 量的），取绝对值排好序"""
    if "nat" not in _cache:
        steps = c.load_json("bars.json")["natural_steps"]
        _cache["nat"] = {k: np.sort(np.abs([s[k] for s in steps]))
                         for k in ("step24", "step06", "shape", "sub", "width", "centroid_oct")}
    return _cache["nat"]


def pct(key: str, v: float) -> int:
    """|v| 在自然变化里排在百分之几（100 = 比全曲任何一条小节线都大）"""
    arr = natural()[key]
    return int(round(100.0 * np.searchsorted(arr, abs(v), side="right") / len(arr)))


def grid_info() -> dict:
    if "grid" not in _cache:
        _cache["grid"] = c.load_json("grid.json")
    return _cache["grid"]


def oct_levels(x: np.ndarray) -> np.ndarray:
    """8 个倍频程的音量（dBFS）。x 要比想量的那一段长一些，这里只取中间：调用的人自己切。"""
    out = []
    for lo, hi in OCT:
        sos = signal.butter(4, [lo, hi], btype="band", fs=c.SR, output="sos")
        y = signal.sosfiltfilt(sos, x, axis=0)
        out.append(y)
    return out


def oct_db(src: np.ndarray, a: float, b: float) -> np.ndarray:
    """原曲 a～b 秒里 8 个倍频程的音量。滤波时两头各多取 0.3 秒，免得滤波器的边缘效应"""
    a2 = max(0.0, a - 0.3)
    x = c.seg(src, a2, b + 0.3)
    i0, i1 = c.n(a - a2), c.n(a - a2) + c.n(b - a)
    return np.array([c.rms_db(y[i0:i1]) for y in oct_levels(x)])


def sub_db(x: np.ndarray, a: int, b: int) -> float:
    sos = signal.butter(4, [40, 120], btype="band", fs=c.SR, output="sos")
    y = signal.sosfiltfilt(sos, x, axis=0)
    return c.rms_db(y[a:b])


def segz(src: np.ndarray, a: float, b: float) -> np.ndarray:
    """原曲 a～b 秒；超出文件两头的部分补 0（长度一定是 n(b)-n(a)）"""
    ia, ib = c.n(a), c.n(b)
    out = np.zeros((ib - ia, src.shape[1]))
    ja, jb = max(ia, 0), min(ib, len(src))
    if jb > ja:
        out[ja - ia:jb - ia] = src[ja:jb]
    return out


def xf_weights(out_part: np.ndarray, in_part: np.ndarray) -> tuple:
    """和 build_suno.crossfade 一模一样的两条音量曲线（放出去的, 接进来的）"""
    m = len(out_part)
    s = 0.5 - 0.5 * np.cos(np.pi * (np.arange(m) + 0.5) / m)
    a, b = out_part.mean(axis=1), in_part.mean(axis=1)
    den = np.sqrt(np.sum(a * a) * np.sum(b * b))
    r = float(np.clip(np.sum(a * b) / den, 0.0, 1.0)) if den > 0 else 0.0
    norm = np.sqrt(s * s + (1 - s) * (1 - s) + 2 * r * s * (1 - s))
    return (1 - s) / norm, s / norm


def align_lag(src: np.ndarray, t0: float, t1: float, span: float = 2.4, max_lag: float = 0.03) -> dict:
    """t0 一带和 t1 一带的起音曲线（每 1 毫秒一帧）互相关：t1 那边的拍子比 t0 那边晚多少毫秒时最像。
    正数 = 两处真正的间隔比 t1 - t0 长。"""
    def env(t: float) -> np.ndarray:
        x = segz(src, t - span - 0.1, t + span + 0.1)
        p = c.bandspec(x, win=512, hop=48, fmin=150.0, nb=24)
        on, _ = c.flux(p, lag=6)
        return on - on.mean()
    e0, e1 = env(t0), env(t1)
    k = int(round(max_lag * 1000))
    best, best_r, r0 = 0, -2.0, 0.0
    for lag in range(-k, k + 1):
        a = e0[k:len(e0) - k]
        b = e1[k + lag:len(e1) - k + lag]
        r = float(np.dot(a, b) / (np.linalg.norm(a) * np.linalg.norm(b) + 1e-12))
        if lag == 0:
            r0 = r
        if r > best_r:
            best, best_r = lag, r
    return {"best_lag_ms": best, "r_best": round(best_r, 3), "r_at_0": round(r0, 3)}


def analyze(src: np.ndarray, start: float, t0: float, t1: float, xf: float, pad: float = c.PAD) -> dict:
    grid = grid_info()
    unit = grid["unit"]
    length = t1 - t0
    bars = length / c.BAR
    c0, c1 = t0 - pad, t1 - pad
    # 接点后面第一条「半小节线」（每 1.2 秒一条）：接点在小节中间的候选，就拿那条半小节线当分界
    k0 = np.ceil((c0 - 0.02 - c.BAR0) / (c.BAR / 2)) / 2
    k0 = int(k0) if float(k0).is_integer() else float(k0)
    b0 = c.bar_time(k0)
    b1 = b0 + length
    out = {"start": start, "t0": t0, "t1": t1, "xf": xf, "pad": pad, "bars": round(bars, 4),
           "length": round(length, 3), "cut_t0_side": round(c0, 3), "cut_t1_side": round(c1, 3),
           "bar0": k0, "B0": round(b0, 3), "B1": round(b1, 3), "cut_before_barline": round(b0 - c0, 3),
           "first_seam_at_play": round(t1 - start, 1), "once_only": round(t0 - start, 1)}

    # 1. 核对 render_loop
    before, after = 8.0, 8.0
    h = c.heard(src, start, t0, t1, xf, before, after, pad)
    icut = c.n(before - pad)
    m = c.n(xf)
    ref_out = src[c.n(t1 - before):c.n(t1 - before) + icut - m]
    ref_in = src[c.n(c0):c.n(c0) + len(h) - icut]
    out["identity_max_diff"] = float(max(np.abs(h[:icut - m] - ref_out)[c.n(0.05):].max(),
                                         np.abs(h[icut:] - ref_in).max()))

    def hs(a: float, b: float) -> np.ndarray:
        """听到的声音里，相对接点 a～b 秒的一段"""
        return h[icut + c.n(a):icut + c.n(b)]

    def so(a: float, b: float) -> np.ndarray:      # 放出去那一路（原曲在 t1 这边），相对接点
        return segz(src, c1 + a, c1 + b)

    def si(a: float, b: float) -> np.ndarray:      # 接进来那一路（原曲在 t0 这边），相对接点
        return segz(src, c0 + a, c0 + b)

    # 2. 小节线和拍子
    gb = {b["bar"]: b for b in grid["bars"]}
    k1 = round((b1 - c.BAR0) / (c.BAR / 2)) / 2
    k1 = int(k1) if float(k1).is_integer() else float(k1)
    out["bar1"] = k1
    out["B1_is_barline_ms"] = round((b1 - c.bar_time(k1)) * 1000, 1)     # 循环长度不是整数小节时不为 0
    out["onset_dev_B0_ms"] = gb[k0]["dev_ms"] if k0 in gb else None
    out["onset_dev_B1_ms"] = gb[k1]["dev_ms"] if k1 in gb else None
    peaks = np.array(grid["peaks"])

    def local_phase(a: float, b: float):
        sel = (peaks[:, 0] >= a) & (peaks[:, 0] <= b) & (peaks[:, 1] >= 0.5)
        if sel.sum() < 4:
            return None
        ph = ((peaks[sel, 0] - c.BAR0 + 0.075) % 0.15) - 0.075
        ang = 2 * np.pi * ph / 0.15
        return float(np.angle(np.sum(peaks[sel, 1] * np.exp(1j * ang))) / (2 * np.pi) * 0.15 * 1000)

    ph_out = local_phase(c1 - 2 * c.BAR, c1 - xf)
    ph_in = local_phase(c0, c0 + 2 * c.BAR)
    out["phase_out_ms"] = None if ph_out is None else round(ph_out, 1)
    out["phase_in_ms"] = None if ph_in is None else round(ph_in, 1)
    # 听的人感到的拍子跳动：接进来那一路的拍子比放出去那一路晚多少（循环长度偏离整数小节的部分也算进去）
    if ph_out is not None and ph_in is not None:
        # 放出去那一路的格子在 BAR0 + k*0.15 + ph_out；接进来的声音晚了 length 秒才听到，
        # 所以落在 ph_in + length 上，length 里不是整数小节的零头要加进来
        out["beat_jump_ms"] = round(ph_in - ph_out + (length - round(bars) * c.BAR) * 1000, 1)
    else:
        out["beat_jump_ms"] = None

    # 3. 音量
    lv_out_tail = c.rms_db(so(-xf - 0.05, -xf))
    lv_in_head = c.rms_db(si(0.0, 0.05))
    out["out_tail_50ms_db"] = round(lv_out_tail, 1)
    out["in_head_50ms_db"] = round(lv_in_head, 1)
    out["in_ring_before_cut_db"] = round(c.rms_db(si(-xf - 0.05, -xf)), 1)   # 接进来那一路在开始淡入时已经在响的声音
    step_cut = c.rms_db(hs(0, 0.6)) - c.rms_db(hs(-xf - 0.6, -xf))
    out["step_cut_06"] = round(step_cut, 2)
    out["step_cut_06_pct"] = pct("step06", step_cut)
    tb = b0 - c0                                            # 小节线相对接点
    step_bar = c.rms_db(hs(tb, tb + c.BAR)) - c.rms_db(hs(tb - c.BAR, tb))
    out["step_bar_24"] = round(step_bar, 2)
    out["step_bar_24_pct"] = pct("step24", step_bar)
    out["orig_step_at_B1_24"] = round(c.rms_db(c.seg(src, b1, b1 + c.BAR)) - c.rms_db(c.seg(src, b1 - c.BAR, b1)), 2)
    out["orig_step_at_B0_24"] = round(c.rms_db(c.seg(src, b0, b0 + c.BAR)) - c.rms_db(c.seg(src, b0 - c.BAR, b0)), 2)
    lc = c.level_curve(hs(-0.6, 0.6), 0.05)
    out["level_50ms"] = [round(float(v), 1) for v in lc]     # 接点前 12 格 + 后 12 格

    # 4. 频谱（小节线前后 2.4 秒）
    pre, post = hs(tb - c.BAR, tb), hs(tb, tb + c.BAR)
    a3, b3 = c.third_octave(pre), c.third_octave(post)
    keep = np.maximum(a3, b3) > max(a3.max(), b3.max()) - 40
    d = (b3 - a3)[keep]
    shape = float(np.sqrt(np.mean((d - d.mean()) ** 2)))
    out["shape_rms_db"] = round(shape, 2)
    out["shape_pct"] = pct("shape", shape)
    out["band_step"] = {name: round(c.band_db(post, lo, hi) - c.band_db(pre, lo, hi), 1) for name, lo, hi in BANDS5}
    out["sub_step_pct"] = pct("sub", out["band_step"]["sub"])
    cen = float(np.log2(c.centroid_hz(post) / c.centroid_hz(pre)))
    out["centroid_step_oct"] = round(cen, 2)
    out["centroid_pct"] = pct("centroid_oct", cen)
    out["centroid_pre_post_hz"] = [round(c.centroid_hz(pre)), round(c.centroid_hz(post))]
    wd = c.width_db(post) - c.width_db(pre)
    out["width_step_db"] = round(wd, 2)
    out["width_pct"] = pct("width", wd)

    # 5. 接缝本身
    span_a, span_b = -xf - 0.5, 0.5
    hop = 96
    fps = c.SR / hop
    p_h = c.bandspec(hs(span_a, span_b), hop=hop)
    p_o = c.bandspec(so(span_a, span_b), hop=hop)
    p_i = c.bandspec(si(span_a, span_b), hop=hop)
    nf = min(len(p_h), len(p_o), len(p_i))
    tau = span_a + np.arange(nf) / fps
    on_h, off_h = c.flux(p_h[:nf])
    on_o, off_o = c.flux(p_o[:nf])
    on_i, off_i = c.flux(p_i[:nf])
    played_o = tau <= 0.005
    played_i = tau >= -xf - 0.005

    def dilate(v: np.ndarray, w_s: float) -> np.ndarray:
        k = max(1, int(round(w_s * fps)))
        pad_v = np.pad(v, k, mode="constant")
        return np.max(np.stack([pad_v[j:j + len(v)] for j in range(2 * k + 1)]), axis=0)

    exp_on = np.maximum(dilate(np.where(played_o, on_o, 0), 0.02), dilate(np.where(played_i, on_i, 0), 0.02))
    exp_off = np.maximum(dilate(np.where(played_o, off_o, 0), 0.02), dilate(np.where(played_i, off_i, 0), 0.02))
    zone = (tau >= -xf - 0.05) & (tau <= 0.06)
    ex_on = np.where(zone, on_h - exp_on, 0)
    ex_off = np.where(zone, off_h - exp_off, 0)
    out["extra_onset"] = round(float(max(0.0, ex_on.max())) / unit, 3)
    out["extra_onset_at_ms"] = round(float(tau[np.argmax(ex_on)]) * 1000)
    out["extra_offset"] = round(float(max(0.0, ex_off.max())) / unit, 3)
    out["extra_offset_at_ms"] = round(float(tau[np.argmax(ex_off)]) * 1000)
    out["seam_onset_total"] = round(float(on_h[zone].max()) / unit, 3)     # 接缝一带听到的最强起音（含本来就有的）
    # 接进来的起音被削弱（没有头的音）：看淡入开始到接点后 60 毫秒
    zin = (tau >= -xf - 0.01) & (tau <= 0.06)
    weak = np.where(zin, on_i - dilate(on_h, 0.01), 0)
    out["weakened_in_onset"] = round(float(max(0.0, weak.max())) / unit, 3)
    out["weakened_in_at_ms"] = round(float(tau[np.argmax(weak)]) * 1000)
    zout = (tau >= -xf - 0.01) & (tau <= 0.0)
    lost = np.where(zout, on_o - dilate(on_h, 0.01), 0)
    out["lost_out_onset"] = round(float(max(0.0, lost.max())) / unit, 3)
    out["lost_out_at_ms"] = round(float(tau[np.argmax(lost)]) * 1000)

    # 双音：两路各自的起音（按当时的淡入淡出音量折算），错开 15～100 毫秒
    w_out, w_in = xf_weights(so(-xf, 0), si(-xf, 0))
    tw = -xf + (np.arange(len(w_out)) + 0.5) / c.SR
    g_in = np.where(tau >= 0, 1.0, np.where(tau < -xf, 0.0, np.interp(tau, tw, w_in)))
    g_out = np.where(tau >= 0, 0.0, np.where(tau < -xf, 1.0, np.interp(tau, tw, w_out)))
    to, ho = c.pick_peaks(on_o, 1 / fps, 0.03, 0.3 * unit)
    ti, hi_ = c.pick_peaks(on_i, 1 / fps, 0.03, 0.3 * unit)
    to, ti = to + span_a, ti + span_a
    doubles = []
    for a, ha in zip(to, ho):
        if not (-xf - 0.1 <= a <= 0.005):
            continue
        wa = ha / unit * float(np.interp(a, tau, g_out)) if a < 0 else 0.0
        if a < -xf:
            wa = ha / unit
        for b, hb in zip(ti, hi_):
            if not (-xf - 0.005 <= b <= 0.1):
                continue
            wb = hb / unit * (float(np.interp(b, tau, g_in)) if b < 0 else 1.0)
            gap = abs(b - a)
            if 0.015 <= gap <= 0.1 and wa >= 0.3 and wb >= 0.3:
                doubles.append({"out_ms": round(a * 1000), "in_ms": round(b * 1000), "gap_ms": round(gap * 1000),
                                "out_strength": round(wa, 2), "in_strength": round(wb, 2)})
    out["double_attacks"] = doubles
    out["out_onsets_near"] = [[round(a * 1000), round(ha / unit, 2)] for a, ha in zip(to, ho) if -xf - 0.35 <= a <= 0.3]
    out["in_onsets_near"] = [[round(b * 1000), round(hb / unit, 2)] for b, hb in zip(ti, hi_) if -xf - 0.35 <= b <= 0.3]

    # 过渡段里差半音的音（过渡 >= 0.06 秒才有意义）；另外列出接点前后各 0.3 秒最强的音
    out["notes_before"] = c.top_notes(so(-xf - 0.3, -xf), 4)
    out["notes_after"] = c.top_notes(si(0.0, 0.3), 4)
    # 两路各自单独分析（各取过渡段前后多 0.2 秒，窗够长才分得清相邻的半音），只认「比左右两个半音都强」的峰
    semis = []
    if xf >= 0.06:
        lo_midi = 31                                      # G1 以上（窗长 xf+0.4 秒，分辨率够）
        no = c.note_spectrum(so(-xf - 0.2, 0.2), lo_midi, 96)
        ni = c.note_spectrum(si(-xf - 0.2, 0.2), lo_midi, 96)
        do, di = c.db(no), c.db(ni)

        def peaks_of(d: np.ndarray) -> list:
            return [k for k in range(1, len(d) - 1)
                    if d[k] > d[k - 1] and d[k] > d[k + 1] and d[k] > d.max() - 18 and d[k] > -50]

        for a in peaks_of(do):
            for b in peaks_of(di):
                if abs(a - b) == 1:
                    semis.append({"out": f"{c.NOTE_NAMES[(lo_midi + a) % 12]}{(lo_midi + a) // 12 - 1}",
                                  "out_db": round(float(do[a]), 1),
                                  "in": f"{c.NOTE_NAMES[(lo_midi + b) % 12]}{(lo_midi + b) // 12 - 1}",
                                  "in_db": round(float(di[b]), 1)})
    out["semitone_pairs"] = semis

    # 过渡段音量的凹 / 鼓：每 20 毫秒（过渡很短时整段算一次），比「两路按各自音量不相干地加起来」差多少
    if xf >= 0.04:
        step = 0.02
        devs = []
        for a in np.arange(-xf, -1e-9, step):
            b = min(0.0, a + step)
            go = float(np.interp((a + b) / 2, tau, g_out))
            gi = float(np.interp((a + b) / 2, tau, g_in))
            po = np.mean(so(a, b) ** 2) * go * go
            pi = np.mean(si(a, b) ** 2) * gi * gi
            devs.append(c.rms_db(hs(a, b)) - float(c.db(po + pi)))
        out["xf_dip_db"] = round(float(min(devs)), 2)
        out["xf_bump_db"] = round(float(max(devs)), 2)
    else:
        out["xf_dip_db"] = out["xf_bump_db"] = None
    a_m, b_m = so(-xf, 0).mean(axis=1), si(-xf, 0).mean(axis=1)
    den = np.sqrt(np.sum(a_m ** 2) * np.sum(b_m ** 2))
    out["xf_corr"] = round(float(np.sum(a_m * b_m) / den), 3) if den > 0 else 0.0

    # 6. 余音：接点前 100 毫秒（过渡开始前）放出去那一路 vs 接点后 100 毫秒接进来那一路
    o_tail = oct_db(src, c1 - xf - 0.1, c1 - xf)
    i_head = oct_db(src, c0, c0 + 0.1)
    o_next = oct_db(src, c1, c1 + 0.1)            # 放出去那一路本来接下去的 100 毫秒
    un = o_tail - i_head
    audible = o_tail > -55
    j = int(np.argmax(np.where(audible, un, -99)))
    out["tail_oct_db"] = [round(float(v), 1) for v in o_tail]
    out["head_oct_db"] = [round(float(v), 1) for v in i_head]
    out["tail_unmasked_db"] = round(float(un[j]), 1) if audible.any() else None      # > 0：这个频段的余音没被盖住
    out["tail_unmasked_band"] = OCT_NAMES[j] if audible.any() else None
    out["tail_would_continue_db"] = round(c.rms_db(so(0.0, 0.1)) - c.rms_db(so(-xf - 0.1, -xf)), 1)
    out["tail_next_oct_db"] = [round(float(v), 1) for v in o_next]

    # 7. 低音
    big = hs(-xf - 1.0, 1.0)
    z = c.n(xf + 1.0)
    out["sub_06_before_after"] = [round(sub_db(big, z - c.n(xf) - c.n(0.6), z - c.n(xf)), 1),
                                  round(sub_db(big, z, z + c.n(0.6)), 1)]
    out["sub_015_before_after"] = [round(sub_db(big, z - c.n(xf) - c.n(0.15), z - c.n(xf)), 1),
                                   round(sub_db(big, z, z + c.n(0.15)), 1)]
    ob = c.seg(src, c1 - 1.0, c1 + 1.0)
    out["sub_orig_out_next_015"] = round(sub_db(ob, c.n(1.0), c.n(1.15)), 1)        # 原曲那里低音本来接着是多少

    # 8. 回放差：接回去以后的 2.4 秒 vs 原曲本来要接的 2.4 秒（都从小节线算）
    ret, orig_next = c.seg(src, b0, b0 + c.BAR), c.seg(src, b1, min(b1 + c.BAR, len(src) / c.SR))
    if len(orig_next) > c.n(1.0):
        out["return_diff_db"] = round(c.rms_db(ret) - c.rms_db(orig_next), 2)
        out["return_band_diff"] = {name: round(c.band_db(ret, lo, hi) - c.band_db(orig_next, lo, hi), 1)
                                   for name, lo, hi in BANDS5}
    else:
        out["return_diff_db"] = None
        out["return_band_diff"] = {}

    # 9. 和声：接点前一小节 / 后一小节的低音和最强的 3 个音名（各取半小节）
    def chord(x: np.ndarray) -> str:
        ch = c.chroma(x)
        order = np.argsort(ch)[::-1][:3]
        bn, _, bd = c.bass_note(x)
        return f"低音 {bn}({bd:.0f}) | " + " ".join(f"{c.NOTE_NAMES[i]}{int(round(100 * ch[i] / ch.sum()))}" for i in order)

    out["chord_before"] = [chord(hs(tb - c.BAR, tb - 1.2)), chord(hs(tb - 1.2, tb))]
    out["chord_after"] = [chord(hs(tb, tb + 1.2)), chord(hs(tb + 1.2, tb + c.BAR))]
    out["bar_level_before_after"] = [round(c.rms_db(hs(tb - c.BAR, tb)), 1), round(c.rms_db(hs(tb, tb + c.BAR)), 1)]
    return out
