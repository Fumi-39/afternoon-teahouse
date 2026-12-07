"""检查「检查工具」自己：故意弄坏一些东西，看 run_verify.py 抓不抓得到。

一个永远报 PASS 的检查工具没有用。这里分六段：
  A. 循环曲（rest）：在内存里把剪好的声音弄坏（加咔哒声、挖一段静音、把接缝改坏、去掉交叉过渡……），
     直接调用 run_verify.py 里的检查函数，看对应的那一条有没有变成 FAIL。
  A2. 淡入淡出的形状（淡出最长的那首营业曲）：淡出中途突然轻一截、换成直线，2.2 要报 FAIL。
  B. 没有固定小节格子的循环曲（title）：循环终点晚 30、60、220、430 毫秒，间接脉搏量法（9.6）要报 FAIL；
     挪开差不多一个八分音符（晚 380、早 390 毫秒）时 9.6 看不出来，要由 9.1（按名义小节粗查）报 FAIL。
  C. 换歌，现在的接法（留气口）：气口太长、正拍不在 meta 说的地方、上一首结尾有杂音 / 断档 / 被硬砍、
     下一首硬切进来……看 6.1、6.4、6.5、6.6 报不报。最后几条（「复查后补的」）各看住修理里的一处细节：
     把那一处退回去或者把门槛放松，那一条的结果就会变。
  D. 换歌，重叠的接法：现在的计划不重叠，这一支代码平时走不到。这里在内存里把 handoff 挪回上一首收尾的
     小节线（第一轮的接法），先看没弄坏时 6.1、6.2、6.3 都过，再弄坏看它们报不报。
  E. 把 meta 抄一份到系统临时文件夹并改错（循环点偏 0.5 秒、lead_in 偏几十毫秒、响度写错、真峰值写错……），
     用 --meta 让 run_verify.py 整套重跑一遍读这份假的，看对应的那几条有没有变成 FAIL。
     顺便核对几条「不该是 FAIL、也不该是空的 PASS」的结果（9.6 title 是 WARN，不重叠时 6.3 是 INFO）。
仓库里的文件一个都不改。临时的声音文件放系统临时文件夹，跑完就删。

用法：
    python music_src/suno/verify/selftest.py          # 六段都跑（约 3 分钟，其中 E 要整套重跑一遍，约 80 秒）
    python music_src/suno/verify/selftest.py --quick  # 不跑 E
每一行开头的 PASS / FAIL 说的是「检查工具的表现符不符合预期」，不是曲子好不好。
退出码：有任何一处不符合预期（该抓到却没抓到，或者不该报错却报了；某一段自己出错没跑完也算一处）就不是 0。
"""
from __future__ import annotations

import copy
import json
import os
import re
import subprocess
import sys
import tempfile
import traceback
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent))
import run_verify as rv  # noqa: E402
import vlib as v  # noqa: E402

SR = v.SR
results = []
RANK = ("FAIL", "WARN", "PASS", "INFO")      # 同一个编号有好几行时，取最重的那个


def record(ok: bool, text: str) -> None:
    results.append(bool(ok))
    print(f"{'PASS' if ok else 'FAIL'} {text}", flush=True)


def statuses(rep: rv.Report) -> dict:
    """每个编号的结果（同一个编号有好几行时取最重的：FAIL > WARN > PASS > INFO）"""
    out = {}
    for r in rep.rows:
        if r["id"] not in out or RANK.index(r["status"]) < RANK.index(out[r["id"]]):
            out[r["id"]] = r["status"]
    return out


def expect(name: str, rep: rv.Report, ids: list) -> None:
    """ids 里的每个编号都应该出现 FAIL"""
    failed = {r["id"] for r in rep.rows if r["status"] == "FAIL"}
    missing = [i for i in ids if i not in failed]
    record(not missing, f"弄坏：{name} → 应该报错的 {ids}，实际报错的 {sorted(failed)}"
           + ("" if not missing else f"，没抓到 {missing}"))


def expect_status(name: str, rep: rv.Report, want: dict, no_fail: bool = False) -> None:
    """want 里每个编号的结果应该正好是写的那个；no_fail=True 时另外要求整份结果里一条 FAIL 都没有"""
    st = statuses(rep)
    got = {i: st.get(i) for i in want}
    failed = sorted(i for i, s in st.items() if s == "FAIL")
    ok = got == want and not (no_fail and failed)
    record(ok, f"{name} → 应该是 {want}" + ("、一条都不报错" if no_fail else "") + f"，实际 {got}"
           + (f"，报错的 {failed}" if failed else ""))


def to_int16(x: np.ndarray) -> np.ndarray:
    return np.clip(np.round(x), -32768, 32767).astype(np.int16)


# ================================================================ A. 循环曲

def part_loop(plan_all: dict, meta_all: dict, tmp: Path, ffmpeg: str) -> None:
    print("\n---- A. 循环曲：在内存里弄坏，直接调用检查函数", flush=True)
    key = next(k for k in plan_all if not k.startswith("_") and plan_all[k]["mode"] == "loop" and k == "rest") \
        if "rest" in plan_all else next(k for k in plan_all if not k.startswith("_") and plan_all[k]["mode"] == "loop")
    plan, meta = plan_all[key], meta_all[key]
    src = v.read_wav_int16(v.SUNO_OUT / f"{key}_src.wav")
    out = v.read_wav_int16(v.SUNO_OUT / f"{key}.wav")
    lay = rv.layout(plan, meta)
    clean = rv.Report(quiet=True)
    g = rv.check_fidelity(clean, key, src, out, lay, meta)
    rv.check_edges(clean, key, src, out, lay, g)
    rv.check_dropouts(clean, key, out)
    rv.check_loop_lossless(clean, key, src, out, plan, meta, g)
    rv.check_edit_kinks(clean, key, out, lay, plan, meta)
    base_fail = sorted({r["id"] for r in clean.rows if r["status"] == "FAIL"})
    record(not base_fail, f"没弄坏的时候（{key}）这些检查都不报错：实际报错的 {base_fail}")

    ls, le = rv.loop_points(meta)
    xf = [e for e in lay["edits"] if e["name"] == "loop_xfade"][0]

    def run(mutated: np.ndarray, with_g: float | None = None) -> rv.Report:
        rep = rv.Report(quiet=True)
        g2 = rv.check_fidelity(rep, key, src, mutated, lay, meta)
        rv.check_edges(rep, key, src, mutated, lay, with_g or g2)
        rv.check_dropouts(rep, key, mutated)
        rv.check_loop_lossless(rep, key, src, mutated, plan, meta, with_g or g2)
        rv.check_edit_kinks(rep, key, mutated, lay, plan, meta)
        return rep

    m = out.copy()
    m[v.n(60.0), 0] += 3000
    expect("曲子中间加一个采样点的咔哒声", run(m), ["1.3"])

    m = out.copy()
    m[v.n(60.0):v.n(60.01)] = 0
    expect("曲子中间挖掉 10 毫秒（全 0）", run(m), ["1.3", "10.5"])

    m = out.copy()
    k = v.n(0.1)
    m[le - k:le] = to_int16(src[v.n(plan["loop_end"]) - k:v.n(plan["loop_end"])].astype(np.float64) * g)
    expect("循环终点前 0.1 秒换回原曲的结尾（接缝不再对得上）", run(m, g), ["3.1", "3.2"])

    m = out.copy()
    mm = xf["o1"] - xf["o0"]
    m[xf["o0"]:xf["o1"]] = to_int16(src[xf["out_src"]:xf["out_src"] + mm].astype(np.float64) * g)
    expect("去掉交叉过渡（旧的结尾直接硬切到新的）", run(m, g), ["2.3"])

    m = out.copy()
    m[v.n(30.0):] = to_int16(m[v.n(30.0):].astype(np.float64) * 1.06)
    expect("30 秒以后音量悄悄加 0.5 dB（像用了会变化的压缩）", run(m), ["1.3"])

    expect("左右声道对调", run(out[:, ::-1].copy()), ["10.1"])
    expect("反相", run(to_int16(-out.astype(np.float64))), ["1.2"])

    m = out.copy()
    fi = v.n(plan.get("fade_in", 0.0))
    if fi:
        m[:fi] = to_int16(src[v.n(plan["start"]):v.n(plan["start"]) + fi].astype(np.float64) * g)
        expect("去掉开头的淡入（文件从非 0 的采样点开始）", run(m, g), ["2.1"])

    # 增益正好是 0.0 dB（第二轮 M4）：照抄的部分照 build_suno.py 写文件的做法重算一遍（÷32768、×32767、四舍五入），
    # 不加任何增益。以前 1.3 会平白报 FAIL（最小二乘量出来的倍数被四舍五入带偏）；现在应该 PASS。
    zero = out.copy()
    for o0, o1, s0 in lay["copies"]:
        zero[o0:o1] = to_int16(src[s0:s0 + (o1 - o0)].astype(np.float64) / 32768.0 * 32767.0)
    meta0 = dict(meta, gain_db=0.0)
    rep = rv.Report(quiet=True)
    rv.check_fidelity(rep, key, src, zero, lay, meta0)
    expect_status("增益正好是 0.0 dB（没弄坏）", rep, {"1.2": "PASS", "1.3": "PASS"})
    zero[v.n(60.0), 0] += 3000
    rep = rv.Report(quiet=True)
    rv.check_fidelity(rep, key, src, zero, lay, meta0)
    expect("增益正好是 0.0 dB，再在曲子中间加一个采样点的咔哒声", rep, ["1.3"])
    del zero

    # 循环点写错 0.4 秒时，MP3 解码后的接缝检查
    dec_path = tmp / f"{key}_selftest.wav"
    v.decode_mp3(ffmpeg, v.PUBLIC / meta["file"], dec_path)
    dec = v.read_wav(dec_path).astype(np.float32)
    rep = rv.Report(quiet=True)
    wrong = dict(meta, loop_end=meta["loop_end"] - 0.4, loop_start=meta["loop_start"])
    rv.check_loop_mp3(rep, key, out, dec, wrong, "自测", "4a")
    expect("MP3：循环终点早了 0.4 秒", rep, ["4a.4"])

    # 剪辑方案里的循环终点晚 30 毫秒：接回去的那一下会比原来的演奏晚
    rep = rv.Report(quiet=True)
    rv.check_loop_music(rep, key, src, dict(plan, loop_end=plan["loop_end"] + 0.03))
    want = ["9.8"] + (["9.1", "9.2"] if rv.GRID.get(key, {}).get("anchor") is not None else [])
    expect("剪辑方案：循环终点晚 30 毫秒（不在小节线上了）", rep, want)


# ================================================================ A2. 淡入淡出的形状

def part_fade(plan_all: dict, meta_all: dict) -> None:
    print("\n---- A2. 淡入淡出的形状（2.2）：只查「单调、两头到位」不够，还要和剪辑脚本用的半余弦曲线逐个 1 毫秒窗比", flush=True)
    songs = [k for k in plan_all if not k.startswith("_") and plan_all[k]["mode"] == "song" and plan_all[k].get("fade_out", 0.0) > 0]
    if not songs:
        record(False, "计划里没有带淡出的 song 了，这一段测不了（请更新自测）")
        return
    key = max(songs, key=lambda k: plan_all[k]["fade_out"])           # 淡出最长的那一首（现在是 biz_b，2.38 秒）
    plan, meta = plan_all[key], meta_all[key]
    src = v.read_wav_int16(v.SUNO_OUT / f"{key}_src.wav")
    out = v.read_wav_int16(v.SUNO_OUT / f"{key}.wav")
    lay = rv.layout(plan, meta)
    g = rv.check_fidelity(rv.Report(quiet=True), key, src, out, lay, meta)

    def run(mutated: np.ndarray) -> rv.Report:
        rep = rv.Report(quiet=True)
        rv.check_fidelity(rep, key, src, mutated, lay, meta)       # 一起跑 1.x：下面这些弄坏方式，照抄的部分看不出来
        rv.check_edges(rep, key, src, mutated, lay, g)
        return rep

    def shape_row(rep: rv.Report, name: str) -> str | None:
        """2.2 里这一段淡入淡出那一行的结果（量不出形状时是 INFO）"""
        return next((r["status"] for r in rep.rows if r["id"] == "2.2" and r["what"].startswith(name)), None)

    clean = run(out)
    base_fail = sorted({r["id"] for r in clean.rows if r["status"] == "FAIL"})
    state = shape_row(clean, "fade_out")
    record(not base_fail and state == "PASS",
           f"没弄坏的时候（{key}）不报错，而且淡出的形状量得出来：实际报错的 {base_fail}，fade_out 那一行是 {state}")
    if state != "PASS":
        if state != "FAIL":                                        # 没弄坏就 FAIL 的话上面一行已经说了，这里只管「量不出来」
            record(False, f"{key} 的淡出量不出形状（原曲太轻），下面的用例测不了（请更新自测）")
        return
    fo = next(e for e in lay["edits"] if e["name"] == "fade_out")
    m = fo["o1"] - fo["o0"]
    ramp = (np.arange(m) + 1) / m                                  # 0→1，最后一个采样点正好是 1

    # 淡出中途突然轻一截，之后照旧淡出。曲线还是只降不升、两头也到位；上一首收尾每 100 毫秒降不超过 30 dB 时 6.5 也当正常
    for frac, down in ((0.16, 14.0), (0.37, 14.0), (0.5, 1.0)):
        x = out.copy()
        i0 = fo["o0"] + int(frac * m)
        x[i0:] = to_int16(x[i0:].astype(np.float64) * 10 ** (-down / 20))
        expect(f"{key} 的淡出走到 {frac:.0%} 处（结尾前 {(fo['o1'] - i0) / SR:.2f} 秒）突然轻 {down:g} dB，之后照旧淡出", run(x), ["2.2"])

    x = out.copy()
    x[fo["o0"]:fo["o1"]] = to_int16(src[fo["src"]:fo["src"] + m].astype(np.float64) * g * (1.0 - ramp)[:, None])
    expect(f"{key} 的淡出换成直线（不是半余弦）", run(x), ["2.2"])

    fi = next((e for e in lay["edits"] if e["name"] == "fade_in"), None)
    if fi is not None and shape_row(clean, "fade_in") == "PASS":
        mi = fi["o1"] - fi["o0"]
        x = out.copy()
        x[fi["o0"]:fi["o1"]] = to_int16(src[fi["src"]:fi["src"] + mi].astype(np.float64) * g * (np.arange(mi) / mi)[:, None])
        expect(f"{key} 的淡入换成直线（不是半余弦）", run(x), ["2.2"])


# ================================================================ B. 没有固定格子的循环曲

def part_pulse(plan_all: dict, meta_all: dict) -> None:
    print("\n---- B. 没有固定小节格子的循环曲：间接脉搏量法（9.6）放宽成 WARN 以后有没有上限；9.6 看不出来的错位由 9.1 把关", flush=True)
    keys = [k for k in plan_all if not k.startswith("_") and plan_all[k]["mode"] == "loop"
            and rv.GRID.get(k, {}).get("bar") and rv.GRID.get(k, {}).get("anchor") is None]
    if not keys:
        record(False, "计划里没有「没登记小节格子的循环曲」了，这一段测不了（请更新自测）")
        return
    key = keys[0]
    plan, meta = plan_all[key], meta_all[key]
    src = v.read_wav_int16(v.SUNO_OUT / f"{key}_src.wav")

    def shifted(ms: float, music: bool, pulse: bool) -> rv.Report:
        """循环终点挪 ms 毫秒以后，9.1～9.4、9.8（music）和 9.6、9.7（pulse）报什么"""
        rep = rv.Report(quiet=True)
        moved = dict(plan, loop_end=round(plan["loop_end"] + ms / 1000.0, 4))
        if music:
            rv.check_loop_music(rep, key, src, moved)
        if pulse:
            rv.check_loop_pulse(rep, key, src, moved, meta)
        return rep

    # 9.6 量一次要二十几秒，这几种一起算（都只读同一份原曲，互不相干）
    jobs = {0: (True, True), 30: (False, True), 60: (False, True), 220: (False, True), 430: (False, True),
            380: (True, False), -390: (True, False)}
    with ThreadPoolExecutor(max_workers=len(jobs)) as pool:
        futures = {ms: pool.submit(shifted, ms, *which) for ms, which in jobs.items()}
        reps = {ms: f.result() for ms, f in futures.items()}

    expect_status(f"没弄坏的时候（{key}）：9.1 按名义小节粗查能过，9.6 读数只超门槛一点", reps[0],
                  {"9.1": "PASS", "9.6": "WARN"}, no_fail=True)
    expect(f"剪辑方案：{key} 的循环终点晚 60 毫秒", reps[60], ["9.6"])
    # 复查后补的（第三轮复查 M2）。下面三条括号里的读数都是实测的（r3_pulse_readings.py）：
    expect(f"剪辑方案：{key} 的循环终点晚 30 毫秒（读数 52.5 毫秒：WARN 的上限是 40 毫秒，放松到 80 这一条就不报了）", reps[30], ["9.6"])
    expect(f"剪辑方案：{key} 的循环终点晚 220 毫秒（几种量法互相差 20.3 毫秒，读数全在 158 毫秒以上：不能算「下不了结论」）",
           reps[220], ["9.6"])
    expect(f"剪辑方案：{key} 的循环终点晚 430 毫秒（几种量法互相差 20.2 毫秒，读数 33.4 / 31.3 / 51.5：没有格子的曲子按最大的读数判）",
           reps[430], ["9.6"])
    # 复查后补的（第三轮复查 M1）：挪开差不多一个八分音符，脉搏对得上，9.6 看不出来；循环一圈不再是整数个名义小节，9.1 要报
    #   晚 380 毫秒：离整数个名义小节 460 毫秒；早 390 毫秒：离 310 毫秒（9.6 看不出来的范围里离门槛 200 毫秒最近的一头）
    expect(f"剪辑方案：{key} 的循环终点晚 380 毫秒（差不多一个八分音符，9.6 的脉搏量法看不出来）", reps[380], ["9.1"])
    expect(f"剪辑方案：{key} 的循环终点早 390 毫秒（同上，往前挪）", reps[-390], ["9.1"])


# ================================================================ C、D. 换歌

def overlapped_variant(plan_all: dict, meta_all: dict, songs: list) -> tuple | None:
    """只在内存里改：把每首歌的 handoff 挪回它收尾的那条小节线（第一轮的接法），下一首的正拍踩在这条线上，两首重叠。

    造不出来（歌没有登记小节格子）时返回 None。
    """
    plan, meta = copy.deepcopy(plan_all), copy.deepcopy(meta_all)
    for k in songs:
        grid = rv.GRID.get(k, {})
        if grid.get("anchor") is None or not grid.get("bar"):
            return None
        segs = plan_all[k]["segments"]
        line = grid["anchor"] + round((segs[-1][1] - grid["anchor"]) / grid["bar"]) * grid["bar"]
        plan[k]["handoff_at"] = round(line, 4)
        meta[k]["handoff"] = round(rv.song_out_time(line, segs), 3)
    return plan, meta


def overlap_samples(meta_all: dict, prev: str, nxt: str) -> int:
    """按 meta 算两首重叠多少个采样点（负数 = 中间有空档）"""
    return v.n(meta_all[prev]["duration"]) - int(round((meta_all[prev]["handoff"] - meta_all[nxt]["lead_in"]) * SR))


def part_handoff(plan_all: dict, meta_all: dict, tmp: Path, ffmpeg: str) -> None:
    songs = [k for k in plan_all if not k.startswith("_") and plan_all[k]["mode"] == "song"]
    if len(songs) < 2:
        record(False, "计划里不到两首 song，换歌这两段测不了（请更新自测）")
        return
    a, b = songs[0], songs[1]
    decs = {}
    for k2 in (a, b):
        p = tmp / f"{k2}_selftest.wav"
        v.decode_mp3(ffmpeg, v.PUBLIC / meta_all[k2]["file"], p)
        decs[k2] = v.read_wav(p).astype(np.float32)
    da, db_ = decs[a], decs[b]
    rng = np.random.default_rng(20261207)                  # 固定种子：每次跑结果一样
    noise = (0.5 * rng.standard_normal((v.n(0.1), 2))).astype(np.float32)     # 100 毫秒很响的杂音（约 -6 dBFS）

    def handoff(prev: str, nxt: str, p_dec: np.ndarray, n_dec: np.ndarray, meta: dict | None = None,
                plan: dict | None = None, cid: str = "6a") -> rv.Report:
        rep = rv.Report(quiet=True)
        rv.check_handoff(rep, cid, prev, nxt, plan or plan_all, meta or meta_all, p_dec, n_dec)
        return rep

    def what_of(rep: rv.Report, cid: str) -> str:
        """这个编号那一行「检查什么」的文字（有好几行时取第一行）"""
        return next((r["what"] for r in rep.rows if r["id"] == cid), "")

    # ---------------- C. 现在的接法：留气口
    print(f"\n---- C. 换歌，现在的接法（留气口；{a}→{b} 气口 {-overlap_samples(meta_all, a, b) / SR:.3f} 秒，"
          f"{b}→{a} 气口 {-overlap_samples(meta_all, b, a) / SR:.3f} 秒）", flush=True)
    if overlap_samples(meta_all, a, b) > 0 or overlap_samples(meta_all, b, a) > 0:
        record(False, "现在的 meta 推出来两首是重叠的，这一段的用例是按「留气口」写的（请更新自测）")
        return
    for prev, nxt, cid in ((a, b, "6a"), (b, a, "6b")):
        rep = handoff(prev, nxt, decs[prev], decs[nxt], cid=cid)
        # 不重叠时 6.3（叠起来的峰值）不适用，应该是 INFO，不能是一条空的 PASS
        expect_status(f"没弄坏的时候换歌（{prev}→{nxt}）", rep,
                      {f"{cid}.1": "PASS", f"{cid}.3": "INFO", f"{cid}.4": "PASS", f"{cid}.5": "PASS", f"{cid}.6": "PASS"}, no_fail=True)
        record(what_of(rep, f"{cid}.1").startswith("两首之间的气口"),
               f"{prev}→{nxt} 走的是「留气口」那一支（6.1 查的是：{what_of(rep, f'{cid}.1')[:20]}……）")

    late = np.concatenate([np.zeros((v.n(0.05), 2), dtype=np.float32), db_])
    expect("下一首的声音晚 50 毫秒进来（正拍不在 meta 说的地方）", handoff(a, b, da, late), ["6a.1"])

    m = copy.deepcopy(meta_all)
    m[b]["lead_in"] = round(meta_all[b]["lead_in"] - 0.08, 3)
    expect("meta 里下一首的 lead_in 写早 80 毫秒（正拍离 meta 说的地方 80 毫秒）", handoff(a, b, da, db_, m), ["6a.1"])

    m = copy.deepcopy(meta_all)
    m[a]["handoff"] = meta_all[a]["handoff"] + 3.0
    expect("下一首晚 3 秒才开始（中间有空档）", handoff(a, b, da, db_, m), ["6a.1", "6a.4"])

    for gap in (5.0, 1.9):
        m = copy.deepcopy(meta_all)
        m[a]["handoff"] = round(meta_all[a]["duration"] + gap + meta_all[b]["lead_in"], 3)
        expect(f"气口拉长到 {gap} 秒（上限 {rv.SILENCE_MAX_S} 秒，6.1 和 6.4 用同一个数）", handoff(a, b, da, db_, m), ["6a.1", "6a.4"])

    cut = da[:len(da) - v.n(0.5)]                          # 把上一首的结尾砍掉 0.5 秒：最后不是静音
    expect("上一首的结尾被硬砍掉 0.5 秒（没有淡出）", handoff(a, b, cut, db_), ["6a.5", "6a.6"])

    # 6.5：留气口时只有「上一首的收尾」和「下一首从静音里进来」不算突变，其余都要报
    x = da.copy()
    i0 = len(x) - v.n(0.9)
    x[i0:i0 + len(noise)] += noise
    expect("上一首结尾前 0.9 秒冒出 100 毫秒的响杂音", handoff(a, b, x, db_), ["6a.5"])

    x = db_.copy()
    x[len(x) - v.n(4.0):len(x) - v.n(3.7)] = 0.0
    expect("上一首结尾前 4 秒有 0.3 秒的断档", handoff(b, a, x, da), ["6a.5"])

    x = da.copy()
    x[len(x) - v.n(3.0):] = 0.0
    expect("上一首最后 3 秒被硬砍成静音", handoff(a, b, x, db_), ["6a.4", "6a.5"])

    x = da.copy()
    x[len(x) - v.n(0.3):] = 0.0
    expect("上一首最后 0.3 秒（收尾的范围里面）被硬砍成静音", handoff(a, b, x, db_), ["6a.5"])

    x = da.copy()
    i0 = len(x) - v.n(0.3)
    x[i0:i0 + len(noise)] += noise
    expect("上一首结尾前 0.3 秒（收尾的范围里面）冒出响杂音", handoff(a, b, x, db_), ["6a.5"])

    expect("下一首砍掉开头 2 秒，从很响的地方硬切进来", handoff(b, a, db_, da[v.n(2.0):].copy()), ["6a.5"])

    # 留气口还是重叠，按采样点数分：真的重叠 1 毫秒就按「重叠」查（多半在 6.1 报错）；多留 1 毫秒的空档照样是留气口
    touch = meta_all[b]["handoff"] + overlap_samples(meta_all, b, a) / SR      # handoff 写成这个数时，两首正好首尾相接
    m = copy.deepcopy(meta_all)
    m[b]["handoff"] = round(touch - 0.001, 3)              # 再早 1 毫秒：真的重叠 1 毫秒
    rep = handoff(b, a, db_, da, m)
    expect("meta 推出来两首真的重叠 1 毫秒（按「重叠」的接法查，正拍不在小节线上）", rep, ["6a.1"])
    record(what_of(rep, "6a.1").startswith("下一首的第一个正拍落在上一首的小节线上"),
           f"重叠 1 毫秒时走的是「重叠」那一支（6.1 查的是：{what_of(rep, '6a.1')[:20]}……）")
    m = copy.deepcopy(meta_all)
    m[b]["handoff"] = round(touch + 0.001, 3)              # 再晚 1 毫秒：1 毫秒的空档
    expect_status("meta 推出来两首之间有 1 毫秒的空档（仍然是留气口）", handoff(b, a, db_, da, m), {"6a.1": "PASS", "6a.3": "INFO"}, no_fail=True)

    # ---------------- 复查后补的用例（第三轮复查 M2）
    # 下面每一条看住修理里的一处细节：把那一处退回去、或者把门槛放松，这一条的结果就会变
    # （用 verify_scripts_tmp 里 r3b_mutants.py、r3_mutants_after_fix.py 的改法试过）。
    # 从这里起，换歌方向是 b→a 的用例编号用 6b，和整套检查打印出来的一致。
    def measured_of(rep: rv.Report, cid: str) -> str:
        """这个编号判了结果的那一行「量到的」文字"""
        return next((r["measured"] for r in rep.rows if r["id"] == cid and r["status"] in ("PASS", "FAIL", "WARN")), "")

    # (1) 留气口还是重叠，要按整数的采样点分。handoff 写成「上一首的长度 + 下一首的 lead_in」时两首正好首尾相接（0 个采样点的气口）；
    #     用浮点数的秒来减，有的组合会得到一个极小的正数（1e-14 秒），被当成「重叠」，6.1、6.2、6.5 全报错。找一个这样的组合来测。
    found = None
    for prev, nxt, cid in ((a, b, "6a"), (b, a, "6b")):
        h = round(meta_all[prev]["duration"] + meta_all[nxt]["lead_in"], 3)
        m = copy.deepcopy(meta_all)
        m[prev]["handoff"] = h
        if overlap_samples(m, prev, nxt) == 0 and meta_all[prev]["duration"] - (h - meta_all[nxt]["lead_in"]) > 0:
            found = (prev, nxt, cid, m, h)
            break
    if found is None:
        record(False, "两个方向按浮点数算出来都不是「极小的正数」了，「正好首尾相接」这一条测不出整数和浮点的差别（请更新自测）")
    else:
        prev, nxt, cid, m, h = found
        rep = handoff(prev, nxt, decs[prev], decs[nxt], m, cid=cid)
        expect_status(f"{prev}→{nxt} 的 handoff 写成正好首尾相接（{h} 秒；按浮点数的秒算是 "
                      f"{meta_all[prev]['duration'] - (h - meta_all[nxt]['lead_in']):.1e} 秒的「重叠」）", rep, {f"{cid}.1": "PASS"}, no_fail=True)
        record(what_of(rep, f"{cid}.1").startswith("两首之间的气口"),
               f"正好首尾相接时走的是「留气口」那一支（6.1 查的是：{what_of(rep, f'{cid}.1')[:20]}……）")

    # (2) 6.4 的静音长度是 0.1 秒一格数出来的：正好 12 格时，浮点数里 12 × 0.1 比 1.2 大一点点，不能算超（比较时加了 1e-9）。
    #     找一个量出来正好是 1.2 秒的气口（现在是 1.0 秒：气口加上一首淡完的尾巴和下一首还很轻的开头）。
    hit = None
    for gap in (1.0, 0.9, 1.1, 0.8, 1.2):
        m = copy.deepcopy(meta_all)
        m[a]["handoff"] = round(meta_all[a]["duration"] + gap + meta_all[b]["lead_in"], 3)
        rep = handoff(a, b, da, db_, m)
        if measured_of(rep, "6a.4").startswith(f"最长 {rv.SILENCE_MAX_S:.1f} 秒"):
            hit = (gap, rep)
            break
    if hit is None:
        record(False, f"气口从 0.8 到 1.2 秒，6.4 量出来的静音都不是正好 {rv.SILENCE_MAX_S} 秒，「刚好压线」这一条测不了（请更新自测）")
    else:
        expect_status(f"气口 {hit[0]} 秒：换歌前后的静音量出来正好 {rv.SILENCE_MAX_S} 秒（刚好压线，不算超）", hit[1],
                      {"6a.1": "PASS", "6a.4": "PASS"}, no_fail=True)

    # (3) 6.5「下一首从静音里进来」只认它开头 ENTRY_WINDOW_S（0.5）秒：开头 2 秒抹成静音、2 秒处硬切进来的不算
    x = db_.copy()
    x[:v.n(2.0)] = 0.0
    expect("下一首开头 2 秒抹成静音，到 2 秒处才硬切进来（变响不在它开头 0.5 秒里）", handoff(a, b, da, x), ["6a.5"])

    # (4) 6.5「下一首从静音里进来」还要求变响之前那一格是静的（低于 -45 dBFS）：开头压低十几 dB 再突然回来的不算
    for down in (15.0, 18.0):
        x = da.copy()
        x[:v.n(0.3)] *= 10 ** (-down / 20)
        expect(f"下一首开头 0.3 秒压低 {down:.0f} dB，然后突然回到原来的音量（变响之前那一格不是静的）",
               handoff(b, a, db_, x, cid="6b"), ["6b.5"])

    # (5) 6.5「上一首收尾」要收得不急：相邻两个 100 毫秒之间最多降 FADE_STEP_MAX_DB（30 dB）。
    #     在收尾的范围里面（最后 fade_out + 0.2 秒）突然轻 35 dB：上限放松到 60 dB 这一条就不报了。
    #     （轻得少一些、不到 30 dB 的台阶，6.5 当作正常收尾；那种由 2.2 的形状检查管，见 A2 段。）
    tail_s = plan_all[b].get("fade_out", 0.0) + rv.TAIL_EXTRA_S
    if tail_s < 2.1:
        record(False, f"{b} 的收尾范围只有 {tail_s:.2f} 秒，不到 2.1 秒，「收尾里突然轻 35 dB」这一条测不了（请更新自测）")
    else:
        x = db_.copy()
        x[len(x) - v.n(2.0):] *= 10 ** (-35.0 / 20)
        expect(f"上一首结尾前 2.0 秒起突然轻 35 dB（在收尾的范围里面，但比每 100 毫秒 {rv.FADE_STEP_MAX_DB:.0f} dB 的上限急）",
               handoff(b, a, x, da, cid="6b"), ["6b.5"])

    # ---------------- D. 重叠的接法（现在的计划走不到这一支，在内存里造一份）
    print("\n---- D. 换歌，重叠的接法（在内存里把 handoff 挪回上一首收尾的小节线）", flush=True)
    variant = overlapped_variant(plan_all, meta_all, [a, b])
    if variant is None or overlap_samples(variant[1], a, b) <= 0 or overlap_samples(variant[1], b, a) <= 0:
        record(False, "造不出重叠的接法（歌没有登记小节格子，或者挪回小节线以后还是不重叠），这一段测不了（请更新自测）")
        return
    p1, m1 = variant
    print(f"     {a}→{b} 重叠 {overlap_samples(m1, a, b) / SR:.3f} 秒，{b}→{a} 重叠 {overlap_samples(m1, b, a) / SR:.3f} 秒", flush=True)
    for prev, nxt in ((a, b), (b, a)):
        expect_status(f"重叠的接法没弄坏的时候（{prev}→{nxt}）：小节线、脉搏、叠加峰值", handoff(prev, nxt, decs[prev], decs[nxt], m1, p1),
                      {"6a.1": "PASS", "6a.2": "PASS", "6a.3": "PASS"})
    expect("重叠的接法：下一首的声音晚 50 毫秒进来", handoff(a, b, da, late, m1, p1), ["6a.1", "6a.2"])
    expect("重叠的接法：两首都响一倍（叠起来会超）", handoff(b, a, db_ * 2.0, da * 2.0, m1, p1), ["6a.3"])
    x = db_.copy()
    i0 = len(x) - v.n(3.0)
    x[i0:i0 + len(noise)] += noise
    expect("重叠的接法：上一首结尾前 3 秒冒出响杂音", handoff(b, a, x, da, m1, p1), ["6a.5"])


# ================================================================ E. meta 写错，整套重跑

def part_meta(plan_all: dict, meta_all: dict, tmp: Path) -> None:
    print("\n---- E. meta 写错：抄一份改错的 meta 到系统临时文件夹，整套检查重跑一遍（约 80 秒）", flush=True)
    bad = json.loads(json.dumps(meta_all))
    groups = []                                            # [(说明, [(曲子, 编号), ...])]：这些都应该 FAIL
    loops = [k for k in plan_all if not k.startswith("_") and plan_all[k]["mode"] == "loop"]
    songs = [k for k in plan_all if not k.startswith("_") and plan_all[k]["mode"] == "song"]
    if loops:
        k = loops[0]                                   # 第一首循环曲：两个循环点都早 0.5 秒
        bad[k]["loop_start"] = round(meta_all[k]["loop_start"] - 0.5, 3)
        bad[k]["loop_end"] = round(meta_all[k]["loop_end"] - 0.5, 3)
        groups.append((f"{k} 的两个循环点都早 0.5 秒", [(k, i) for i in ("3.1", "3.2", "4a.4", "4b.4", "8.9")]))
    if len(loops) > 1:
        k = loops[1]                                   # 第二首循环曲：循环终点早一个采样点
        bad[k]["loop_end"] = meta_all[k]["loop_end"] - 1.0 / SR
        groups.append((f"{k} 的循环终点早一个采样点", [(k, i) for i in ("3.1", "3.2", "8.9")]))
    if len(songs) >= 2:
        a, b = songs[0], songs[1]
        bad[a]["lead_in"] = round(meta_all[a]["lead_in"] + 0.04, 3)
        bad[b]["lead_in"] = round(meta_all[b]["lead_in"] + 0.05, 3)
        groups.append((f"{a} 的 lead_in 晚 40 毫秒、{b} 的晚 50 毫秒",
                       [(a, "8.8"), (b, "8.8"), (f"{a}→{b}", "6a.1"), (f"{b}→{a}", "6b.1")]))
        # meta 里的响度应该是量 MP3 得到的（小克 2026-12-07 改的 7.5）：写低 0.3 就该报错
        bad[b]["lufs"] = round(meta_all[b]["lufs"] - 0.3, 1)
        groups.append((f"{b} 的 lufs 写成 {bad[b]['lufs']}（MP3 实际 {meta_all[b]['lufs']}）", [(b, "7.5")]))
        # 复查后补的（第三轮复查 M2）：7.5 比的是两个数，另一首只把真峰值写错，响度不动
        bad[a]["true_peak"] = round(meta_all[a]["true_peak"] + 0.3, 1)
        groups.append((f"{a} 的 true_peak 写成 {bad[a]['true_peak']}（MP3 实际 {meta_all[a]['true_peak']}）", [(a, "7.5")]))
    path = tmp / "bad_meta.json"
    path.write_text(json.dumps(bad, ensure_ascii=False, indent=2), encoding="utf-8")
    # 让子进程按 UTF-8 输出：这台电脑的终端默认是 GBK，不指定的话读回来是乱码，自测会误报
    p = subprocess.run([sys.executable, str(Path(__file__).with_name("run_verify.py")), "--meta", str(path)],
                       capture_output=True, env=dict(os.environ, PYTHONIOENCODING="utf-8"))
    text = p.stdout.decode("utf-8", "replace")
    seen = {}                                              # (曲子, 编号) → [(结果, 整行文字)]
    for line in text.splitlines():
        parts = line.split()
        if len(parts) >= 3 and parts[0] in RANK:
            seen.setdefault((parts[2], parts[1]), []).append((parts[0], line))

    def status(track: str, cid: str) -> str | None:
        got = [s for s, _ in seen.get((track, cid), [])]
        return min(got, key=RANK.index) if got else None

    record(p.returncode == 1, f"meta 写错时整套检查的退出码是 1：实际 {p.returncode}")
    for name, want in groups:
        missing = [w for w in want if status(*w) != "FAIL"]
        record(not missing, f"meta 写错：{name} → 应该报错 {[f'{t} {i}' for t, i in want]}"
               + ("，都抓到了" if not missing else f"，没抓到 {[f'{t} {i}' for t, i in missing]}"))

    # 下面几条和 meta 改没改无关（按计划和声音算的），顺便核对它们的结果
    for k in loops:
        grid = rv.GRID.get(k, {})
        if grid.get("bar") and grid.get("anchor") is None:
            # 现在的读数只超门槛一点：应该是 WARN（不是 FAIL，也不是 PASS）
            record(status(k, "9.6") == "WARN", f"{k} 现在的循环点：9.6 应该是 WARN（读数只超门槛一点，在放宽的上限以内），实际 {status(k, '9.6')}")
        elif grid.get("bar"):
            lines = [ln for s, ln in seen.get((k, "9.6"), [])]
            found = [re.search(r"几种量法之间相差 ([\d.]+) 毫秒", ln) for ln in lines]
            spreads = [float(f.group(1)) for f in found if f]
            told = any("报不出 FAIL" in ln for ln in lines)
            if not spreads:
                record(False, f"{k} 的 9.6：没找到「几种量法之间相差多少」这个读数，核对不了（请更新自测）")
            else:
                big = spreads[0] > rv.HANDOFF_MS
                record(told == big, f"{k} 的 9.6：几种量法自己相差 {spreads[0]} 毫秒（门槛 {rv.HANDOFF_MS:.0f}）；"
                       + ("超过门槛，读数一超门槛这一项就报不出 FAIL，说明文字里要写明" if big else "没超过门槛，不用写")
                       + f"：实际{'写了' if told else '没写'}")
    if len(songs) >= 2:
        a, b = songs[0], songs[1]
        # a→b 改完 lead_in 以后仍然不重叠：6a.3 应该是 INFO（不适用），不能是空的 PASS
        record(status(f"{a}→{b}", "6a.3") == "INFO", f"{a}→{b} 不重叠：6a.3（叠起来的峰值）应该是 INFO「不适用」，实际 {status(f'{a}→{b}', '6a.3')}")


def run_part(name: str, fn, *args) -> None:
    """跑一段。这一段自己出错（比如 run_verify.py 里少了它要用的东西）也记成一项「没达到预期」，后面的段照样跑，最后照样有合计"""
    try:
        fn(*args)
    except Exception as exc:  # noqa: BLE001
        traceback.print_exc()
        record(False, f"{name} 段没跑完（自测本身出错）：{type(exc).__name__}: {exc}")


def main() -> int:
    plan_all = json.loads(v.PLAN_PATH.read_text(encoding="utf-8"))
    meta_all = json.loads(v.META_PATH.read_text(encoding="utf-8"))
    ffmpeg = v.find_ffmpeg()
    with tempfile.TemporaryDirectory(prefix="suno_selftest_") as tmp:
        run_part("A", part_loop, plan_all, meta_all, Path(tmp), ffmpeg)
        run_part("A2", part_fade, plan_all, meta_all)
        run_part("B", part_pulse, plan_all, meta_all)
        run_part("C、D", part_handoff, plan_all, meta_all, Path(tmp), ffmpeg)
        if "--quick" not in sys.argv:
            run_part("E", part_meta, plan_all, meta_all, Path(tmp))
        else:
            print("\n---- E. 跳过（--quick）", flush=True)
    bad = results.count(False)
    print(f"\n自测：{len(results)} 项，{bad} 项没达到预期", flush=True)
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main())
