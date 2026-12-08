"""第 8 步：用同一套量法量 A、B、C 三首原曲，列成一张表（热闹不热闹、亮不亮、多响、什么调）。

每首量两遍：整首原曲，和「游戏里用到的那一段」（A、B 按 edit_plan.json，C 按建议的 0.37～121.00 秒）。
- 速度：把起音对到十六分音符的格子上拟合出来的拍长（和 s02 一样的办法）。
- 每秒起音数：频谱通量的峰，三种门限（松、中、严）各数一遍；另外按频段数（低 <200、中 200–2500、高 >2500 Hz）。
  起音轻的乐器（笛子、拉弦）会被漏数，所以再用「音量曲线上的小山峰」（10 毫秒音量比前 80 毫秒抬起 6 dB 以上）数一遍。
- 打击 / 低频：「竖着的」能量占比（中值滤波法，见 common.hpss_frames）、<200 Hz 的能量占比、>2.5 kHz 的能量占比。
- 亮度：频谱重心（按能量加权的平均，和各帧重心的中位数）。
- 响度：整体响度（近似 LUFS）、短时响度（3 秒）的 10%～95% 分位差、短时最大、真峰值。
- 手机喇叭上的响度：先切掉 300 Hz 以下（手机喇叭基本放不出来）再量响度，看比整体响度低多少。
- 调：色度图里最强的 5 个音级；12 个五声音阶（宫调式）哪个装下的能量最多；每小节第 1 拍的低音落在哪个音上最多；开头和结尾的低音。

用法：python music_src/suno/song_c/f2/s08_compare.py   → f2_compare.json
"""
import json
import sys
from pathlib import Path

import numpy as np
from scipy import signal

sys.path.insert(0, str(Path(__file__).resolve().parent))
import common as C  # noqa: E402
from s02_grid import fit_beat, fold_by_position  # noqa: E402

PLAN = C.ROOT / "music_src" / "suno" / "edit_plan.json"
C_USED = (0.37, 121.00)
PENTA = [0, 2, 4, 7, 9]            # 宫 商 角 徵 羽
KS_MAJOR = np.array([6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88])
KS_MINOR = np.array([6.33, 2.68, 3.52, 5.38, 2.60, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17])


def level_bumps(x: np.ndarray, t0: float, t1: float) -> int:
    """音量曲线上的小山峰：10 毫秒 RMS 比它前面 80 毫秒里的最低点高出 6 dB 以上、而且高于 -40 dBFS 的地方，
    相邻不到 80 毫秒的算一个。"""
    t, rms, _ = C.level_curve(x, 0.01)
    n = 0
    last = -1e9
    for i in range(8, len(rms)):
        if t[i] < t0 or t[i] >= t1:
            continue
        if rms[i] > -40.0 and rms[i] - rms[i - 8:i].min() > 6.0 and t[i] - last >= 0.08:
            n += 1
            last = t[i]
        elif rms[i] > -40.0 and rms[i] - rms[i - 8:i].min() > 6.0:
            last = t[i]
    return n


def measure(key: str, used: tuple) -> dict:
    F = C.features(key)
    x, mono, on, ch, dur = F["x"], F["mono"], F["on"], F["ch"], F["dur"]
    bar0, bar = C.grid_of(key)
    sp = C.spectral_frames(mono)
    hp = C.hpss_frames(mono)
    sos = signal.butter(4, 300.0, btype="highpass", fs=C.SR, output="sos")
    x_phone = signal.sosfilt(sos, x, axis=0)
    res = {"key": key, "dur": dur, "tuning_cents": F["tuning"]["cents"]}

    # 速度（整首）
    ot, ow = C.onset_times(on, "all")
    fit = fit_beat(ot, ow, bar / 4, bar0)
    res["beat"], res["bpm"], res["beat_res_ms"] = fit["period"], 60 / fit["period"], fit["res_std_ms"]
    res["bar"] = fit["period"] * 4
    # 起音落在一拍里的哪个位置（正拍 / 四分之一拍 / 半拍 / 四分之三拍），按强度加权。落在 1/4、3/4 上的多 = 十六分音符跑动多
    pos = np.mod(fit["idx"][fit["use"]].astype(int), 4)
    w = ow[fit["use"]]
    res["pos_share"] = [float(w[pos == i].sum() / w.sum()) for i in range(4)]
    res["pos_count_share"] = [float((pos == i).sum() / len(pos)) for i in range(4)]
    # 高频（>2.5 kHz，打击乐最显眼的地方）的起音，按一小节的 4 拍折起来：第 2、4 拍特别强 = 有一个规律的「后拍」打击
    f4 = fold_by_position(on["t"], on["high"], bar0, bar / 4, 4, 0.04, used[0], used[1], "max")
    res["high_fold4"] = [float(v) for v in f4]
    f4l = fold_by_position(on["t"], on["low"], bar0, bar / 4, 4, 0.04, used[0], used[1], "max")
    res["low_fold4"] = [float(v) for v in f4l]
    # 同时响着几个音级：每帧中高音区色度的「有效音级数」（熵的指数）。越大 = 同时响的音越多、织体越厚
    sel = (ch["t"] >= used[0]) & (ch["t"] < used[1])
    cc = ch["chroma"][sel]
    e = cc.sum(axis=1)
    keep = e > np.percentile(e, 20)
    p = cc[keep] / cc[keep].sum(axis=1, keepdims=True)
    res["eff_pcs"] = float(np.mean(np.exp(-np.sum(p * np.log(np.maximum(p, 1e-12)), axis=1))))
    # 留白：50 毫秒一格的音量，有多少格比全曲的中位数低 10 dB 以上（音和音之间空出来的地方）
    t50, r50, _ = C.level_curve(x, 0.05)
    s50 = (t50 >= used[0]) & (t50 < used[1])
    med = float(np.median(r50[s50]))
    res["gap_share"] = float(np.mean(r50[s50] < med - 10.0))
    res["level_p10_minus_median"] = float(np.percentile(r50[s50], 10) - med)
    res["level_p90_minus_median"] = float(np.percentile(r50[s50], 90) - med)
    # 平均的频谱通量（所有起音加起来的「动静」有多大），和高频段的
    so = (on["t"] >= used[0]) & (on["t"] < used[1])
    res["flux_mean"] = float(on["all"][so].mean())
    res["flux_high_mean"] = float(on["high"][so].mean())
    res["flux_low_mean"] = float(on["low"][so].mean())
    # 中高音区里，1000 Hz 以上占多少（旋律在高音区的多不多）
    res["share_1k_2k5"] = float(sp["bands"][:, sp["edges"][:-1] >= 1000][(sp["t"] >= used[0]) & (sp["t"] < used[1])][:, :].sum()
                                / sp["pow"][(sp["t"] >= used[0]) & (sp["t"] < used[1])].sum())

    for label, (a, b) in (("whole", (0.0, dur)), ("used", used)):
        d = b - a
        r = {"from": a, "to": b}
        for name, k in (("loose", 0.5), ("mid", 1.0), ("strict", 2.0)):
            tt, _ = C.onset_times(on, "all", k)
            r[f"onsets_{name}"] = float(((tt >= a) & (tt < b)).sum() / d)
        for band in ("low", "mid", "high"):
            tt, _ = C.onset_times(on, band, 1.0)
            r[f"onsets_band_{band}"] = float(((tt >= a) & (tt < b)).sum() / d)
        r["level_bumps"] = level_bumps(x, a, b) / d
        sel = (sp["t"] >= a) & (sp["t"] < b)
        r["centroid_mean"] = float(sp["fpow"][sel].sum() / sp["pow"][sel].sum())
        fc = sp["fpow"][sel] / np.maximum(sp["pow"][sel], 1e-18)
        loud = sp["pow"][sel] > np.percentile(sp["pow"][sel], 20)          # 太轻的帧不算（免得噪声把中位数带偏）
        r["centroid_median"] = float(np.median(fc[loud]))
        r["low_share"] = float(sp["low"][sel].sum() / sp["pow"][sel].sum())
        r["high_share"] = float(sp["high"][sel].sum() / sp["pow"][sel].sum())
        hs = (hp["t"] >= a) & (hp["t"] < b)
        r["perc_share"] = float(hp["perc"][hs].sum() / hp["total"][hs].sum())
        r["perc_low_share"] = float(hp["perc_low"][hs].sum() / hp["total"][hs].sum())
        r["perc_high_share"] = float(hp["perc_high"][hs].sum() / hp["total"][hs].sum())
        seg = x[int(round(a * C.SR)):int(round(b * C.SR))]
        r["lufs"] = C.lufs_integrated(seg)
        lr = C.loudness_range(seg)
        r.update({"st_p10": lr["p10"], "st_p95": lr["p95"], "lra": lr["lra"], "st_max": lr["max_short"]})
        _, mom = C._block_loudness(C.k_weight(seg), 0.4, 0.1)
        r["momentary_max"] = float(mom.max())
        r["true_peak"] = C.true_peak_db(seg)
        r["rms_db"] = C.rms_db(x, a, b)
        r["crest_db"] = float(C.db_amp(np.abs(seg).max())) - r["rms_db"]
        r["lufs_phone"] = C.lufs_integrated(x_phone[int(round(a * C.SR)):int(round(b * C.SR))])
        r["phone_loss"] = r["lufs"] - r["lufs_phone"]
        # 手机喇叭从哪里开始放不出来说不准，200、500 Hz 也各算一遍
        for fc in (200, 500):
            s2 = signal.butter(4, float(fc), btype="highpass", fs=C.SR, output="sos")
            r[f"phone_loss_{fc}"] = r["lufs"] - C.lufs_integrated(signal.sosfilt(s2, seg, axis=0))
        # 每小节的响度起伏（K 加权，小节和小节之间的标准差）
        xk = C.k_weight(x)
        bl = [C.kw_loudness(xk, s, s + bar) for s in np.arange(bar0 + np.ceil((a - bar0) / bar) * bar, b - bar, bar)]
        r["bar_loudness_std"] = float(np.std(bl))
        r["bar_loudness_min"], r["bar_loudness_max"] = float(np.min(bl)), float(np.max(bl))
        res[label] = r

    # 调（用到的那一段）
    a, b = used
    sel = (ch["t"] >= a) & (ch["t"] < b)
    cf = ch["full"][sel]
    e = cf.sum(axis=1)
    keep = e > np.percentile(e, 20)
    prof = (cf[keep] / cf[keep].sum(axis=1, keepdims=True)).mean(axis=0)      # 每帧先归一再平均：响的地方和轻的地方一样算数
    res["chroma_profile"] = [float(v) for v in prof]
    order = np.argsort(prof)[::-1]
    res["top5"] = [(C.NOTE[i], float(prof[i])) for i in order[:5]]
    res["rest7_share"] = float(prof[order[5:]].sum())
    penta = sorted(((float(prof[[(r + i) % 12 for i in PENTA]].sum()), C.NOTE[r]) for r in range(12)), reverse=True)
    res["penta_best"] = [(n, s) for s, n in penta[:3]]
    ks = []
    for r in range(12):
        ks.append((float(np.corrcoef(prof, np.roll(KS_MAJOR, r))[0, 1]), f"{C.NOTE[r]} 大调"))
        ks.append((float(np.corrcoef(prof, np.roll(KS_MINOR, r))[0, 1]), f"{C.NOTE[r]} 小调"))
    ks.sort(reverse=True)
    res["ks_best"] = [(n, s) for s, n in ks[:3]]
    # 每小节第 1 拍的低音
    hist = np.zeros(12)
    seq = []
    k = int(np.ceil((a - bar0) / bar))
    while bar0 + (k + 1) * bar <= b:
        bb = C.mean_in(ch["t"], ch["bass"], bar0 + k * bar, bar0 + k * bar + 0.3)
        if bb.sum() > 0:
            hist[int(np.argmax(bb))] += 1
            seq.append(C.NOTE[int(np.argmax(bb))])
        k += 1
    res["bass_hist"] = sorted(((int(hist[i]), C.NOTE[i]) for i in range(12) if hist[i] > 0), reverse=True)
    res["bass_first4"], res["bass_last4"] = seq[:4], seq[-4:]
    return res


def main() -> int:
    plan = json.loads(PLAN.read_text(encoding="utf-8"))
    used = {"biz_a": tuple(plan["biz_a"]["segments"][0]), "biz_b": tuple(plan["biz_b"]["segments"][0]), "biz_c": C_USED}
    R = {k: measure(k, used[k]) for k in ("biz_a", "biz_b", "biz_c")}
    names = {"biz_a": "A", "biz_b": "旧 B", "biz_c": "C"}

    def row(label: str, fn, fmt: str = "{:.2f}") -> None:
        print(f"  {label:<34}" + "".join(f"{fmt.format(fn(R[k])):>14}" for k in R))

    print("（没写「整首」的行，量的都是游戏里用到的那一段：" + "；".join(f"{names[k]} {used[k][0]}～{used[k][1]} 秒" for k in R) + "）")
    print(f"  {'':<34}" + "".join(f"{names[k]:>14}" for k in R))
    print("— 速度 —")
    row("BPM（整首拟合）", lambda r: r["bpm"], "{:.2f}")
    row("一小节（秒）", lambda r: r["bar"], "{:.4f}")
    row("起音离格子的残差（毫秒）", lambda r: r["beat_res_ms"], "{:.1f}")
    print("— 密不密 —")
    row("每秒起音数（门限 中）", lambda r: r["used"]["onsets_mid"])
    row("每秒起音数（门限 松）", lambda r: r["used"]["onsets_loose"])
    row("每秒起音数（门限 严）", lambda r: r["used"]["onsets_strict"])
    row("每拍起音数（门限 中）", lambda r: r["used"]["onsets_mid"] * r["beat"])
    row("  低频段 <200 Hz 的起音/秒", lambda r: r["used"]["onsets_band_low"])
    row("  中频段 200–2500 的起音/秒", lambda r: r["used"]["onsets_band_mid"])
    row("  高频段 >2500 Hz 的起音/秒", lambda r: r["used"]["onsets_band_high"])
    row("音量小山峰/秒（另一种数法）", lambda r: r["used"]["level_bumps"])
    row("每秒起音数（整首，门限 中）", lambda r: r["whole"]["onsets_mid"])
    row("起音落在正拍上的 %（按强度）", lambda r: r["pos_share"][0] * 100, "{:.0f}")
    row("起音落在半拍上的 %", lambda r: r["pos_share"][2] * 100, "{:.0f}")
    row("起音落在 1/4、3/4 拍上的 %", lambda r: (r["pos_share"][1] + r["pos_share"][3]) * 100, "{:.0f}")
    row("  同上，按个数算 %", lambda r: (r["pos_count_share"][1] + r["pos_count_share"][3]) * 100, "{:.0f}")
    row("平均频谱通量（全频）", lambda r: r["flux_mean"], "{:.2f}")
    row("平均频谱通量（>2500 Hz）", lambda r: r["flux_high_mean"], "{:.2f}")
    row("平均频谱通量（<200 Hz）", lambda r: r["flux_low_mean"], "{:.3f}")
    row("同时响着的音级数（有效个数）", lambda r: r["eff_pcs"], "{:.2f}")
    row("留白：比中位音量低 10 dB 的时间 %", lambda r: r["gap_share"] * 100, "{:.1f}")
    row("50 毫秒音量的 10% 分位 − 中位（dB）", lambda r: r["level_p10_minus_median"], "{:.1f}")
    row("50 毫秒音量的 90% 分位 − 中位（dB）", lambda r: r["level_p90_minus_median"], "{:.1f}")
    row("高频起音按 4 拍折：第 1 拍", lambda r: r["high_fold4"][0] / np.mean(r["high_fold4"]), "{:.2f}")
    row("                    第 2 拍", lambda r: r["high_fold4"][1] / np.mean(r["high_fold4"]), "{:.2f}")
    row("                    第 3 拍", lambda r: r["high_fold4"][2] / np.mean(r["high_fold4"]), "{:.2f}")
    row("                    第 4 拍", lambda r: r["high_fold4"][3] / np.mean(r["high_fold4"]), "{:.2f}")
    row("高频起音在拍点上的平均强度", lambda r: float(np.mean(r["high_fold4"])), "{:.1f}")
    row("低频起音按 4 拍折：第 1 拍", lambda r: r["low_fold4"][0] / np.mean(r["low_fold4"]), "{:.2f}")
    row("                    第 2 拍", lambda r: r["low_fold4"][1] / np.mean(r["low_fold4"]), "{:.2f}")
    row("                    第 3 拍", lambda r: r["low_fold4"][2] / np.mean(r["low_fold4"]), "{:.2f}")
    row("                    第 4 拍", lambda r: r["low_fold4"][3] / np.mean(r["low_fold4"]), "{:.2f}")
    print("— 打击 / 低频 —")
    row("「竖着的」能量占比 %", lambda r: r["used"]["perc_share"] * 100, "{:.1f}")
    row("  其中 <200 Hz 的 %", lambda r: r["used"]["perc_low_share"] * 100, "{:.1f}")
    row("  其中 >2500 Hz 的 %", lambda r: r["used"]["perc_high_share"] * 100, "{:.2f}")
    row("<200 Hz 的能量占比 %", lambda r: r["used"]["low_share"] * 100, "{:.1f}")
    row(">2500 Hz 的能量占比 %", lambda r: r["used"]["high_share"] * 100, "{:.2f}")
    row(">1000 Hz 的能量占比 %", lambda r: r["share_1k_2k5"] * 100, "{:.1f}")
    print("— 亮度 —")
    row("频谱重心（按能量平均，Hz）", lambda r: r["used"]["centroid_mean"], "{:.0f}")
    row("频谱重心（各帧的中位数，Hz）", lambda r: r["used"]["centroid_median"], "{:.0f}")
    print("— 响度 —")
    row("整体响度（近似 LUFS）", lambda r: r["used"]["lufs"])
    row("整体响度（整首原曲）", lambda r: r["whole"]["lufs"])
    row("短时响度 10% 分位", lambda r: r["used"]["st_p10"], "{:.1f}")
    row("短时响度 95% 分位", lambda r: r["used"]["st_p95"], "{:.1f}")
    row("动态范围（95% − 10%）", lambda r: r["used"]["lra"], "{:.1f}")
    row("短时最大 − 整体", lambda r: r["used"]["st_max"] - r["used"]["lufs"], "{:.1f}")
    row("400 毫秒最大 − 整体", lambda r: r["used"]["momentary_max"] - r["used"]["lufs"], "{:.1f}")
    row("每小节响度的起伏（标准差）", lambda r: r["used"]["bar_loudness_std"])
    row("真峰值（dBTP）", lambda r: r["used"]["true_peak"])
    row("峰值 − RMS（dB）", lambda r: r["used"]["crest_db"], "{:.1f}")
    row("切掉 300 Hz 以下以后的响度", lambda r: r["used"]["lufs_phone"])
    row("  比整体响度低多少", lambda r: r["used"]["phone_loss"])
    row("  换成切 200 Hz：低多少", lambda r: r["used"]["phone_loss_200"])
    row("  换成切 500 Hz：低多少", lambda r: r["used"]["phone_loss_500"])
    # 「在手机喇叭上和 A 一样响」的话，目标响度该写多少：A 是 -16.0，A 切掉低频以后是 -16.0 − A 的损失；
    # 另一首的目标 = 那个数 + 它自己的损失。旧 B 现在写的是 -16.5（Gemini 听了以后定的），正好可以拿来对一对这个算法
    print("— 按「手机喇叭上和 A（-16.0）一样响」推算的目标响度 —")
    for label, kname in (("切 200 Hz", "phone_loss_200"), ("切 300 Hz", "phone_loss"), ("切 500 Hz", "phone_loss_500")):
        la = R["biz_a"]["used"][kname]
        print(f"  {label}：旧 B 该写 {-16.0 - la + R['biz_b']['used'][kname]:.2f}（现在是 -16.5）；C 该写 {-16.0 - la + R['biz_c']['used'][kname]:.2f}")
    print("— 调 —")
    row("调音偏差（音分）", lambda r: r["tuning_cents"], "{:+.1f}")
    for k in R:
        r = R[k]
        print(f"  {names[k]}：最强的 5 个音级 " + " ".join(f"{n}{s * 100:.0f}%" for n, s in r["top5"]) + f"（其余 7 个合计 {r['rest7_share'] * 100:.0f}%）；"
              f"最合的五声音阶 " + "、".join(f"{n} 宫 {s * 100:.0f}%" for n, s in r["penta_best"]) + "；"
              f"大小调模板 " + "、".join(f"{n} {s:.2f}" for n, s in r["ks_best"]))
        print(f"      每小节第 1 拍的低音 " + " ".join(f"{n}×{c}" for c, n in r["bass_hist"]) + f"；开头 4 小节 {r['bass_first4']}，结尾 4 小节 {r['bass_last4']}")

    C.write_json("f2_compare.json", {"used": {k: list(v) for k, v in used.items()}, "songs": R})
    return 0


if __name__ == "__main__":
    sys.exit(main())
