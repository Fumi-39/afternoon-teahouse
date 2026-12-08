"""检查「检查工具」自己：故意弄坏一些东西，看 run_verify.py 抓不抓得到。

一个永远报 PASS 的检查工具没有用。这里分九段：
  A. 循环曲（rest）：在内存里把剪好的声音弄坏（加咔哒声、挖一段静音、把接缝改坏、去掉交叉过渡……），
     直接调用 run_verify.py 里的检查函数，看对应的那一条有没有变成 FAIL。
  A2. 淡入淡出的形状（淡出最长的那首营业曲）：淡出中途突然轻一截、换成直线，2.2 要报 FAIL。
  B. 没有固定小节格子的循环曲（title）：循环终点晚 30、60、220、430 毫秒，间接脉搏量法（9.6）要报 FAIL；
     挪开差不多一个八分音符（晚 380、早 390 毫秒）时 9.6 看不出来，要由 9.1（按名义小节粗查）报 FAIL。
  C. 换歌，现在的接法（留气口）：气口太长、正拍不在 meta 说的地方、上一首结尾有杂音 / 断档 / 被硬砍、
     下一首硬切进来……看 6.1、6.4、6.5、6.6 报不报。最后几条（「复查后补的」）各看住修理里的一处细节：
     把那一处退回去或者把门槛放松，那一条的结果就会变。
     第五轮加（营业曲 C 进来以后）：6.5 的第三种正常变化「原曲本来的起伏」。原曲自己突然变响的地方不该报，
     成品被弄坏的地方照样要报：在内存里造一份假的原曲来测，再直接调用 original_jump 测它的几个条件；
     计划里写了别的轮流放的搭档（A↔C）时，没弄坏的那几对也各跑一遍。
     复查后改（卡 W10）：只放行变响，原曲自己带的「压低一截」是反例；补了复查员指出没有用例看着的地方
     （两格各自都要比、读不到原曲、另一首只在一格里有声音、上一首那一边、增益、几处范围保护）。
     第二轮复查后改（卡 W10 的 X1）：放行之前，这一首自己在附近不能有突然变轻的地方（挪着格子量）。原曲自带的压低一截，
     起点在格子里挪 10～90 毫秒各造一次，每一次都要报（上一版只在格子线上造了一例，漏掉的相位看不出来）；
     压得浅的、压得久的、上一首那一边的、变轻的那一下落在检查范围两头之外一点的，各有一条；12 dB 的门槛两边各夹一条；
     淡出不算在里面（营业曲 A 淡出之前的起伏照样放行）；另外直接调用 sudden_fall 测它的范围和边界。
  D. 换歌，重叠的接法：现在的计划不重叠，这一支代码平时走不到。这里在内存里把 handoff 挪回上一首收尾的
     小节线（第一轮的接法），先看没弄坏时 6.1、6.2、6.3 都过，再弄坏看它们报不报。
  E. 把 meta 抄一份到系统临时文件夹并改错（循环点偏 0.5 秒、lead_in 偏几十毫秒、响度写错、真峰值写错……），
     用 --meta 让 run_verify.py 整套重跑一遍读这份假的，看对应的那几条有没有变成 FAIL。
     顺便核对几条「不该是 FAIL、也不该是空的 PASS」的结果（9.6 title 是 WARN，不重叠时 6.3 是 INFO），
     以及整套流程里短过渡的循环曲走短过渡分支、其余循环曲走老分支，每首循环曲的 9.x 都真的查了
     （写了 source 的那一首也在内：它的小节格子是借原曲的，以前这里把它悄悄跳过了）。
  E2. 计划里的 source（第四轮收尾加）：抄一份只有三首曲子的计划到系统临时文件夹（两首 song、一首循环曲），一首 song 的
     source 写错名字，循环曲的 source 那一首不在计划里（原曲文件在），用 --plan 再整套跑一遍：前一首 0.3、0.4 报 FAIL、
     脚本不能停在半路，后一首 0.3 要过、9.x 照查。
  F. 短过渡的循环曲（biz_a_loop，循环前的过渡只有 20 毫秒，等于「一刀切」；第四轮加，排在 E 前面跑）：
     检查 5 这时不查 5.1～5.6，改查 5.7～5.10。在内存里用 build_suno.py 的 render_loop 按改过的计划重做
     （循环点挪到响处、挪到一个起音之后、新的一路没有起音、接到安静处、过渡改长改短……），直接调用 check_xfade，
     看 5.7～5.10 各自报不报；过渡 ≥ 0.1 秒的（改成 0.1 秒的、title、rest）要照旧走老分支。
     第四轮收尾加的（逐条看住复查发现 R4A-01、03、04、05、06、07 的修理）排在这一段的后半：
     短过渡由 2.3 逐个采样点核对（过渡写成 0、硬切冒充过渡、换成直线过渡都要报，照算法做的 5～99 毫秒不能误报）；
     新的一路接进更安静的地方 5.9 要报 FAIL；同一段声音换一种写法（循环点往后挪、seam_pad 加长），9.3、9.4、9.8、9.5 的读数要一样；
     没有小节格子的曲子 9.1、9.5、9.6 要写「查不了」；还有几条专门对着「把判断逻辑改坏」的用例。
  G. 哪几首会轮流放（计划里的 "_pairs"，小克 2026-12-08 加，营业曲 C 进来以后）：直接调用 handoff_pairs，
     看没写 _pairs 时是不是和原来一样两两都查、写了以后是不是只查写出来的那几对、写错的各种样子是不是都认得出来。
     复查后加（卡 W10）：不参加轮流放的 song 要写进 "_solo"，没写的算「没有搭档」；换歌方向的编号不重复。
     第二轮复查后加：0.5 那一段从 main() 里挪成了 check_pairs，这里拿假计划直接测它打印的每一行
     （只有写错、只有没着落、两样都有、都没有、_solo 写对、写了 _solo 没写 _pairs、正好两首、只有一首）。
     整套流程里的表现放在 E、E2 里顺便查：E 看换歌的那几行（6x、7.7）是不是正好是会轮流放的那几对、编号对不对；
     E2 的假计划里有两首 song、写了一对其中一个名字不存在，看 0.5 报不报 FAIL、那一对是不是不查、没有搭档的两首是不是各报一条 FAIL。
仓库里的文件一个都不改。临时的声音文件放系统临时文件夹，跑完就删。

用法：
    python music_src/suno/verify/selftest.py          # 都跑（其中 E、E2 要把整套检查各重跑一遍）
    python music_src/suno/verify/selftest.py --quick  # 不跑 E、E2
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
    src = v.read_wav_int16(v.src_wav(key, plan))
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
    want = ["9.8"] + (["9.1", "9.2"] if rv.grid_of(key, plan).get("anchor") is not None else [])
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
    src = v.read_wav_int16(v.src_wav(key, plan))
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
            and rv.grid_of(k, plan_all[k]).get("bar") and rv.grid_of(k, plan_all[k]).get("anchor") is None]
    if not keys:
        record(False, "计划里没有「没登记小节格子的循环曲」了，这一段测不了（请更新自测）")
        return
    key = keys[0]
    plan, meta = plan_all[key], meta_all[key]
    src = v.read_wav_int16(v.src_wav(key, plan))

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
        grid = rv.grid_of(k, plan_all[k])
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
                plan: dict | None = None, cid: str = "6a", sources: dict | None = None) -> rv.Report:
        rep = rv.Report(quiet=True)
        rv.check_handoff(rep, cid, prev, nxt, plan or plan_all, meta or meta_all, p_dec, n_dec, sources)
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

    # ---------------- 第五轮加（小克 2026-12-08，营业曲 C 进来以后）：6.5 的第三种正常变化「原曲本来的起伏」
    # 营业曲 C 的原曲开头自己有一处突然变响（+13.6 dB：弹一个音、散掉、再弹一个音），不是剪出来的，6.5 不该报；
    # 成品被弄坏的地方照样要报。这里在内存里造：让一首歌「1 秒里慢慢轻下去 20 dB，再突然回来」（只有一个变响的沿，
    # 和真的起音一个样子），成品（MP3 解码后）和一份假的原曲各造一次。造在同一处、造得一样，就等于「原曲本来就是这样」。
    # 复查后改（卡 W10）：第一版造的是「压低 0.3 秒」，那其实是断档的样子，不该放行（A1）。现在它是反例；
    # 另外补了复查员指出没有用例看着的地方（A2、B1～B5、B7），每一条后面写着它看住的是哪一处。
    own_none = "原曲本来的起伏（照抄的地方，和原曲对得上）：无"
    step = v.n(0.1)
    sag_n = v.n(1.0) + step

    def put(x: np.ndarray, i0: int, part: np.ndarray) -> np.ndarray:
        """抄一份 x，把从 i0 起的一段换成 part（原曲是 int16，换进去之前四舍五入）"""
        y = x.copy()
        y[i0:i0 + len(part)] = to_int16(part) if x.dtype == np.int16 else part.astype(x.dtype)
        return y

    def sag(x: np.ndarray, i1: int, down: float) -> np.ndarray:
        """第 i1 个采样点之前慢慢轻下去（1 秒里按 dB 匀速轻到 -down，再保持 0.1 秒），到 i1 突然回来"""
        shape = np.concatenate([np.linspace(0.0, -down, sag_n - step, endpoint=False), np.full(step, -down)])
        return put(x, i1 - sag_n, x[i1 - sag_n:i1].astype(np.float64) * (10 ** (shape / 20))[:, None])

    def swell(x: np.ndarray, i0: int, up: float) -> np.ndarray:
        """第 i0 个采样点突然响 up dB，保持 0.1 秒，再用 1 秒按 dB 匀速回到原来的音量（也只有一个变响的沿）"""
        shape = np.concatenate([np.full(step, up), np.linspace(up, 0.0, sag_n - step, endpoint=False)])
        return put(x, i0, x[i0:i0 + sag_n].astype(np.float64) * (10 ** (shape / 20))[:, None])

    def dip(x: np.ndarray, i0: int, i1: int, down: float) -> np.ndarray:
        """i0～i1 这一段整个压低 down dB（两头都是硬的：一个变轻的沿、一个变响的沿）"""
        return put(x, i0, x[i0:i1].astype(np.float64) * 10 ** (-down / 20))

    def spot(key: str, i1: int) -> int | None:
        """成品第 i1 个采样点的前 1.4 秒到后 0.3 秒都在同一段「原样照抄」的地方时，返回它在原曲里是第几个采样点"""
        lay = rv.layout(plan_all[key], meta_all[key])
        sp = next(((o0, o1, s0) for o0, o1, s0 in lay["copies"] if o0 <= i1 - v.n(1.4) and i1 + v.n(0.3) <= o1), None)
        return None if sp is None else sp[2] + (i1 - sp[0])

    h_b = meta_all[b]["handoff"]
    f1 = v.n(meta_all[a]["lead_in"] + 3.0) + v.n(0.3)      # 下一首（a）里「突然回来」的那一点：换歌点之后 3.3 秒，在 100 毫秒的格子线上
    e1 = v.n(h_b - 6.0) + 13 * step                        # 上一首（b）里「突然回来」的那一点：换歌点之前 4.7 秒，也在格子线上
    s1, sb = spot(a, f1), spot(b, e1)
    tail_from = len(db_) - v.n(plan_all[b].get("fade_out", 0.0) + rv.TAIL_EXTRA_S)
    ready = s1 is not None and sb is not None and e1 + step <= tail_from
    if not ready:
        record(False, f"{a} 正拍之后 3.3 秒、或者 {b} 换歌点之前 4.7 秒那里不在原样照抄的地方（或者已经进了收尾），"
                      "「原曲本来的起伏」这几条测不了（请更新自测）")
    else:
        src_a = v.read_wav_int16(v.src_wav(a, plan_all[a]))
        src_b = v.read_wav_int16(v.src_wav(b, plan_all[b]))
        bent = sag(da, f1, 20.0)                           # 成品：下一首正拍之后 3.3 秒突然变响 20 dB

        def m_of(rep: rv.Report) -> str:
            return measured_of(rep, "6b.5")

        rep = handoff(b, a, db_, bent, cid="6b", sources={a: sag(src_a, s1, 20.0)})
        expect_status("下一首正拍之后 3.3 秒突然变响 20 dB（之前 1 秒慢慢轻下去），原曲同一处也一样（原曲本来的起伏）",
                      rep, {"6b.5": "PASS"}, no_fail=True)
        record(own_none not in m_of(rep) and "秒，下一首；它自己附近最多突然变轻" in m_of(rep),
               f"这一处记在「原曲本来的起伏」里，写着是下一首的、它自己附近最多突然变轻多少（量到的：……{m_of(rep)[40:170]}……）")
        # 只有成品变了（原曲没有）：前一格比原曲轻 20 dB、后一格和原曲一样。看住「两格都要比」的前一半
        # （只比后一格、或者比的两格整体后移一格，这一条就不报了）
        rep = handoff(b, a, db_, bent, cid="6b")
        expect("同一处突然变响 20 dB，可是原曲那里没有（是成品被弄坏了）", rep, ["6b.5"])
        record("不算原曲本来的起伏：和原曲同一处最多差" in m_of(rep),
               f"没有放行的原因写在那一条后面（量到的：……{m_of(rep)[-130:]}）")
        # 1 dB 的门槛夹在这两条中间：差 1.5 dB 不算，差 0.5 dB 算（门槛放松到 1.5 以上、收紧到 0.5 以下，各有一条会变）
        expect(f"同一处成品轻下去 20 dB、原曲只轻下去 18.5 dB（差 1.5 dB，超过 {rv.OWN_MATCH_DB:g} dB：对不上）",
               handoff(b, a, db_, bent, cid="6b", sources={a: sag(src_a, s1, 18.5)}), ["6b.5"])
        expect_status(f"同一处成品轻下去 20 dB、原曲轻下去 19.5 dB（差 0.5 dB，在 {rv.OWN_MATCH_DB:g} dB 以内：对得上）",
                      handoff(b, a, db_, bent, cid="6b", sources={a: sag(src_a, s1, 19.5)}), {"6b.5": "PASS"})
        # 对照（不看住新代码，只是确认假的原曲本身不会惹出报错）：成品没动，只有假的原曲变了
        rep = handoff(b, a, db_, da, cid="6b", sources={a: sag(src_a, s1, 20.0)})
        expect_status("对照：成品没动，只有假的原曲那里变了（成品里没有突变，不该报）", rep, {"6b.5": "PASS"}, no_fail=True)
        record(own_none in m_of(rep), "对照：成品里没有突变时，「原曲本来的起伏」那一栏是「无」")

        # A1：只放行变响。原曲同一处也「压低 0.3 秒」（断档的样子）时，变轻的那个沿照样要报，后面不带「不算」的原因。
        # 第二轮复查后改（卡 W10 的 X1）：变响的那个沿虽然和原曲对得上，现在也不放行了（这一首自己在附近突然变轻过），原因写在后面。
        fell = "不算原曲本来的起伏：和原曲对得上，可是这一首自己在附近突然变轻过"
        n03 = v.n(0.3)
        rep = handoff(b, a, db_, dip(da, f1 - n03, f1, 20.0), cid="6b", sources={a: dip(src_a, s1 - n03, s1, 20.0)})
        expect("下一首正拍之后 3 秒有 0.3 秒压低 20 dB，原曲同一处也一样（原曲自己带的断档：两个沿都不放行）", rep, ["6b.5"])
        record(own_none in m_of(rep) and "下一首自己的变化）" in m_of(rep) and f"下一首自己的变化；{fell}" in m_of(rep),
               "压低 0.3 秒时，「原曲本来的起伏」那一栏是「无」；变轻的沿记在「其他突变」里、后面不带原因；"
               "变响的沿也记在「其他突变」里、原因写的是这一首自己在附近突然变轻过")
        # B1：只有后一格和原曲对不上。从 3.3 秒起成品一直比原曲响 20 dB：前一格和原曲一样，后一格对不上
        # （只比前一格、或者比的两格整体前移一格，这一条就不报了）
        loud = da.copy()
        loud[f1:] *= 10.0
        expect("下一首从正拍之后 3.3 秒起一直响 20 dB（原曲没有：前一格和原曲一样，后一格对不上）",
               handoff(b, a, db_, loud, cid="6b"), ["6b.5"])
        # B2：读不到原曲、推不出布局时不放行（check_handoff 这一层的两个出错分支）
        p2 = copy.deepcopy(plan_all)
        p2[a]["source"] = "selftest_no_such_track"
        rep = handoff(b, a, db_, bent, plan=p2, cid="6b")
        expect("原曲本来的起伏，可是下一首的原曲读不到（计划里的 source 写成一首不存在的曲子）", rep, ["6b.5"])
        record("读不到原曲" in m_of(rep) and "推不出计划的布局" not in m_of(rep), "读不到原曲时，报告里写明了是读不到原曲")
        p3 = copy.deepcopy(plan_all)
        del p3[a]["segments"]
        rep = handoff(b, a, db_, bent, plan=p3, cid="6b", sources={a: sag(src_a, s1, 20.0)})
        expect("原曲本来的起伏，可是下一首的计划推不出布局（segments 没了）", rep, ["6b.5"])
        record("推不出计划的布局" in m_of(rep) and "读不到原曲" not in m_of(rep),
               "推不出布局时，报告里写的是推不出布局（第二轮复查 X4：原来和「读不到原曲」并成一句，分不清是哪一种）")
        # B7：增益要取这一首自己的（不依赖营业曲 C 的真数据）。meta 里多写 3 dB，假的原曲整体轻 3 dB，两样正好抵消
        m = copy.deepcopy(meta_all)
        m[a]["gain_db"] = meta_all[a].get("gain_db", 0.0) + 3.0
        quiet_src = to_int16(sag(src_a, s1, 20.0).astype(np.float32) * np.float32(10 ** (-3.0 / 20)))
        expect_status("meta 里下一首的增益多写 3 dB、假的原曲整体轻 3 dB（两样抵消，照样对得上）",
                      handoff(b, a, db_, bent, m, cid="6b", sources={a: quiet_src}), {"6b.5": "PASS"})
        del quiet_src

        # 另一首在这两格里都要没有声音（低于 SILENCE_DB）才算：上一首放完以后还垫着一层杂音时，
        # 杂音轻到 -60 dBFS（听不见）照样算原曲的起伏；响到 -40 dBFS（听得见，两首叠着）就不算，照旧报。
        def with_floor(level_db: float, t0: float | None = None, t1: float | None = None) -> np.ndarray:
            """上一首后面接上静音，再垫一层杂音：从它结尾前 2 秒（或换歌点 t0 秒）垫到换歌点之后 6.5 秒（或 t1 秒）。

            杂音后面留 3 秒静音，免得「上一首收尾太急」也来报错（那样光看 FAIL 分不出是哪一条在起作用）。
            """
            x2 = np.concatenate([db_, np.zeros((max(v.n(h_b + 9.5) - len(db_), 0), 2), dtype=np.float32)])
            i2 = len(db_) - v.n(2.0) if t0 is None else v.n(h_b + t0)
            i3 = v.n(h_b + 6.5) if t1 is None else v.n(h_b + t1)
            x2[i2:i3] += (10 ** (level_db / 20) * rng.standard_normal((i3 - i2, 2))).astype(np.float32)
            return x2

        fake_a = sag(src_a, s1, 20.0)
        rep = handoff(b, a, with_floor(-60.0), bent, cid="6b", sources={a: fake_a})
        expect_status("原曲本来的起伏，上一首放完以后垫着 -60 dBFS 的杂音（听不见，照样算）", rep, {"6b.5": "PASS"})
        record(own_none not in m_of(rep), "垫着 -60 dBFS 的杂音时，这一处照样记在「原曲本来的起伏」里")
        # B3：杂音只垫在两格中的一格也不算（把「两格里响的那一格」换成「轻的那一格」、或者只看其中一格，下面总有一条不报）
        for name, t0, t1 in (("两格都垫着", None, None),
                             ("只垫到变响之前（前一格有，后一格没有）", 1.3, 3.3),
                             ("只垫在变响之后 0.3 秒（前一格没有，后一格有）", 3.3, 3.6)):
            rep = handoff(b, a, with_floor(-40.0, t0, t1), bent, cid="6b", sources={a: fake_a})
            expect(f"原曲本来的起伏，可是上一首放完以后还垫着 -40 dBFS 的杂音（{name}）：另一首有声音，不算", rep, ["6b.5"])
            record(own_none in m_of(rep) and "下一首自己的变化；不算原曲本来的起伏：另一首在这里还有声音" in m_of(rep)
                   and "收尾太急" not in m_of(rep),
                   f"杂音{name}时，这一处没有记进「原曲本来的起伏」，记在「其他突变」里，原因写的是另一首还有声音")
        del fake_a

        # B5：上一首那一边。上一首在换歌点之前 4.7 秒（照抄的地方，还没到收尾）突然变响 20 dB，原曲同一处也一样 → 放行；
        # 只有成品变了 → 照样报。（上一首那一边永远不放行，或者位置、增益、布局取成下一首的，第一条就不过。
        # 「原曲读成下一首的」这一种看不住：假的原曲是直接塞进去的，不经过读硬盘那一步。）
        bent_b = sag(db_, e1, 20.0)
        rep = handoff(b, a, bent_b, da, cid="6b", sources={b: sag(src_b, sb, 20.0)})
        expect_status("上一首在换歌点之前 4.7 秒突然变响 20 dB，原曲同一处也一样（原曲本来的起伏，上一首那一边）",
                      rep, {"6b.5": "PASS"}, no_fail=True)
        record(own_none not in m_of(rep) and "秒，上一首；它自己附近最多突然变轻" in m_of(rep),
               f"这一处记在「原曲本来的起伏」里，写着是上一首的（量到的：……{m_of(rep)[40:170]}……）")
        expect("上一首同一处突然变响 20 dB，可是原曲那里没有（是成品被弄坏了）", handoff(b, a, bent_b, da, cid="6b"), ["6b.5"])
        # 上一首那一边「只有后一格对不上」：突然响 20 dB、再慢慢回来。变响之前的两格都和原曲一样，
        # 所以比的两格整体前移一格、或者只比前一格，这一条就不报了（第一遍改坏试验里这一种没抓到，补的）
        expect("上一首从换歌点之前 4.7 秒起突然响 20 dB、再用 1 秒慢慢回到原来的音量（原曲没有：前一格和原曲一样，后一格对不上）",
               handoff(b, a, swell(db_, e1, 20.0), da, cid="6b"), ["6b.5"])

        # ---------------- 第二轮复查后加（卡 W10 的 X1、Y1、Z1）：放行之前，这一首自己在附近不能有突然变轻的地方。
        # 6.5 是按固定的 100 毫秒格子量的：原曲自带的「压低一截」起点不在格子线上时，变轻的那一下被摊进两格、报不出来，
        # 只剩变响的那一下，又和原曲对得上。上一版在好几个相位上把它放了过去；自测那时只在格子线上造了一例（上面的 A1），看不出来。
        lay_a, lay_b = rv.layout(plan_all[a], meta_all[a]), rv.layout(plan_all[b], meta_all[b])
        a0 = v.n(h_b - 6.0)                                # 6.5 看的 12 秒，从上一首（b）的这个采样点开始
        roomy = (rv.copied_span(lay_a, f1 - v.n(3.0), v.n(7.5)) is not None            # 下一首：3.3 秒处的前 3 秒到后 4.5 秒
                 and rv.copied_span(lay_b, a0 - v.n(1.1), e1 + n03 - (a0 - v.n(1.1))) is not None)   # 上一首：范围开始前 1.1 秒起
        if not roomy:
            record(False, f"{a} 正拍之后 0.3～7.8 秒、或者 {b} 换歌点之前 7.1～4.4 秒不在同一段原样照抄的地方，"
                          "「附近突然变轻过」这几条测不了（请更新自测）")
        else:
            def sweep(name: str, side: str, build) -> None:
                """同一种毛病，起点在格子里往后挪 10～90 毫秒各造一次（成品和假的原曲造得一样）：9 次都要报 6b.5。
                build(x, i1) 在 x 里造出「到第 i1 个采样点回来」的毛病。"""
                marks, caught = "", 0
                for ms in range(10, 100, 10):
                    d = v.n(ms / 1000.0)
                    if side == "next":
                        rep = handoff(b, a, db_, build(da, f1 + d), cid="6b", sources={a: build(src_a, s1 + d)})
                    else:
                        rep = handoff(b, a, build(db_, e1 + d), da, cid="6b", sources={b: build(src_b, sb + d)})
                    marks += "F" if any(r["id"] == "6b.5" and r["status"] == "FAIL" for r in rep.rows) else "P"
                    caught += fell in m_of(rep)
                record(marks == "F" * 9 and caught > 0,
                       f"弄坏：{name}，起点在 100 毫秒的格子里往后挪 10～90 毫秒 → 9 次都应该报 6b.5，实际 {marks}"
                       f"（F 报了，P 放过了）；其中 {caught} 次的原因里写着「这一首自己在附近突然变轻过」")

            sweep("下一首正拍之后 3 秒起压低 20 dB、0.3 秒，原曲同一处也一样", "next", lambda x, i1: dip(x, i1 - n03, i1, 20.0))
            sweep("上一首在换歌点之前 5 秒起压低 20 dB、0.3 秒，原曲同一处也一样", "prev", lambda x, i1: dip(x, i1 - n03, i1, 20.0))
            # 压得浅一些（Y1：只有很深的才不放行的话，这一条会漏）；压得久一些（范围只看这一下前后一两秒的话，这一条会漏）
            sweep("下一首正拍之后 3 秒起压低 15 dB、0.3 秒（浅一些），原曲同一处也一样", "next", lambda x, i1: dip(x, i1 - n03, i1, 15.0))
            sweep("下一首正拍之后 0.3 秒起压低 20 dB、压了 3 秒才回来，原曲同一处也一样", "next",
                  lambda x, i1: dip(x, i1 - v.n(3.0), i1, 20.0))

            # Y1：上一首那一边、压在格子线上的断档（两个沿在格子上都看得见）。「上一首变轻的也放行」的话这一条就不报了
            rep = handoff(b, a, dip(db_, e1 - n03, e1, 20.0), da, cid="6b", sources={b: dip(src_b, sb - n03, sb, 20.0)})
            expect("上一首在换歌点之前 5.0 秒起有 0.3 秒压低 20 dB，原曲同一处也一样（上一首那一边：两个沿都不放行）", rep, ["6b.5"])
            record(own_none in m_of(rep) and "上一首自己的变化）" in m_of(rep) and f"上一首自己的变化；{fell}" in m_of(rep),
                   "上一首那一边压低 0.3 秒时，变轻的沿记在「其他突变」里、后面不带原因；变响的沿也在「其他突变」里、"
                   "原因写的是这一首自己在附近突然变轻过")

            # 范围的两头各多看 OWN_FALL_EXTRA_S（2 秒）。变轻的那一下在 6.5 看的 12 秒之外、多看的 2 秒之内：
            # 格子上根本看不见它，只看得见范围里面变响的那一下。两头各一条（少看了哪一头，哪一条就不报了）
            i_out, i_in = a0 - v.n(1.0) + v.n(0.01), a0 + 3 * step
            rep = handoff(b, a, dip(db_, i_out, i_in, 20.0), da, cid="6b",
                          sources={b: dip(src_b, sb + (i_out - e1), sb + (i_in - e1), 20.0)})
            expect("上一首从检查范围开始之前 1 秒起压低 20 dB，到范围里面 0.3 秒处才回来（变轻的那一下在 12 秒之外、多看的 2 秒之内）",
                   rep, ["6b.5"])
            record(fell in m_of(rep), "这一条是「这一首自己在附近突然变轻过」拦下来的（开头那一头多看的 2 秒）")
            i_up = f1 + 25 * step                          # 换歌点之后 5.8 秒（格子线上），离范围的结尾 0.2 秒
            i_down = i_up + v.n(0.7) + v.n(0.01)           # 范围结尾之后 0.51 秒

            def hump(x: np.ndarray, i2: int, i3: int) -> np.ndarray:
                """到 i2 突然回来（之前 1 秒慢慢轻下去），到 i3 又突然轻 20 dB（再用 1 秒慢慢回来）：都不超过原来的音量，不会削顶"""
                return swell(sag(x, i2, 20.0), i3, -20.0)

            rep = handoff(b, a, db_, hump(da, i_up, i_down), cid="6b",
                          sources={a: hump(src_a, s1 + (i_up - f1), s1 + (i_down - f1))})
            expect("下一首在换歌点之后 5.8 秒突然变响 20 dB，0.7 秒以后（范围之外 0.5 秒）又突然轻回去，原曲同一处也一样", rep, ["6b.5"])
            record(fell in m_of(rep), "这一条是「这一首自己在附近突然变轻过」拦下来的（结尾那一头多看的 2 秒）")

            # 12 dB 的门槛夹在下面两条中间：上面放行的那一例（原曲本来的起伏）之后 1 秒、不在格子线上的地方，再突然轻一截
            # （保持 0.1 秒，再用 1 秒慢慢回来；在格子上摊成两格，看不出来）。挪着格子量不到 12 dB 的照样放行，超过的不放行。
            j = f1 + v.n(1.0) + v.n(0.01)

            def local_fall(depth: float) -> float:
                return rv.sudden_fall(swell(bent, j, -depth), j - 2 * step, j + 2 * step)[0]

            under = next((float(q) for q in np.arange(6.0, 18.01, 0.25) if 11.2 <= local_fall(q) <= 11.8), None)
            over = next((float(q) for q in np.arange(6.0, 18.01, 0.25) if 12.2 <= local_fall(q) <= 12.8), None)
            if under is None or over is None:
                record(False, "造不出挪着格子量正好是 11.2～11.8 dB、12.2～12.8 dB 的突然变轻，12 dB 的门槛这两条测不了（请更新自测）")
            else:
                rep = handoff(b, a, db_, swell(bent, j, -under), cid="6b",
                              sources={a: swell(sag(src_a, s1, 20.0), s1 + (j - f1), -under)})
                expect_status(f"原曲本来的起伏之后 1 秒又突然轻 {under:g} dB（挪着格子量 {local_fall(under):.1f} dB，不到 12 dB）：照样放行",
                              rep, {"6b.5": "PASS"}, no_fail=True)
                got = re.search(r"它自己附近最多突然变轻 ([\d.]+) dB", m_of(rep))
                record(got is not None and 11.1 <= float(got.group(1)) <= 11.9,
                       f"报告里写着它自己附近最多突然变轻 {got.group(1) if got else '（没写）'} dB（应该在 11.2～11.8 上下）")
                rep = handoff(b, a, db_, swell(bent, j, -over), cid="6b",
                              sources={a: swell(sag(src_a, s1, 20.0), s1 + (j - f1), -over)})
                expect(f"同一处突然轻 {over:g} dB（挪着格子量 {local_fall(over):.1f} dB，超过 12 dB）：不放行", rep, ["6b.5"])
                got = re.search(r"突然变轻过 ([\d.]+) dB（换歌点 ([+-][\d.]+) 秒", m_of(rep))
                record(got is not None and 12.1 <= float(got.group(1)) <= 12.9 and abs(float(got.group(2)) - 4.31) <= 0.03,
                       f"报告里写着突然变轻过 {got.group(1) if got else '（没写）'} dB、在换歌点 {got.group(2) if got else '?'} 秒"
                       "（应该是 12.2～12.8 dB 上下、+4.31 秒）")

        # Z1：只量照抄的那一段，淡出不算。营业曲当上一首时，淡出里本来就有变轻得快的地方（那归「上一首收尾」管）：
        # 淡出之前不到半秒的地方有一处原曲本来的起伏，照样要放行（连淡出一起量的话，这一条会被冤枉成 FAIL）。
        tail_a = len(da) - v.n(plan_all[a].get("fade_out", 0.0) + rv.TAIL_EXTRA_S)
        ia = next((i for i in (v.n(meta_all[a]["handoff"] - 6.0) + q * step for q in range(59, 0, -1)) if i + step <= tail_a), None)
        sa = None if ia is None else spot(a, ia)
        fade_drop = rv.sudden_fall(da, tail_a, len(da))[0]
        if sa is None or len(da) - ia > v.n(1.0) or fade_drop <= rv.JUMP_DB or overlap_samples(meta_all, a, b) > 0:
            record(False, f"{a} 的收尾里没有超过 {rv.JUMP_DB:.0f} dB 的突然变轻（量到 {fade_drop:.1f} dB），或者淡出之前 1 秒里"
                          "找不到一处照抄的地方，「淡出不算」这一条测不了（请更新自测）")
        else:
            rep = handoff(a, b, sag(da, ia, 20.0), db_, sources={a: sag(src_a, sa, 20.0)})
            expect_status(f"上一首在结尾前 {(len(da) - ia) / SR:.2f} 秒突然变响 20 dB（原曲同一处也一样），紧跟着是它自己的淡出"
                          f"（淡出里有一下降 {fade_drop:.1f} dB）：淡出不算在「附近突然变轻过」里，照样放行",
                          rep, {"6a.5": "PASS"}, no_fail=True)
            record("秒，上一首；它自己附近最多突然变轻" in measured_of(rep, "6a.5"), "这一处记在「原曲本来的起伏」里，写着是上一首的")
        del src_b, bent_b

    # 直接调用 original_jump：一段 1 秒的杂音，后半轻 20 dB，当作原曲；成品 = 原曲 × 0.5
    fake = 0.1 * rng.standard_normal((v.n(1.0), 2))
    fake[v.n(0.5):] *= 0.1
    fake16 = to_int16(fake * 32768.0)
    made = (fake16.astype(np.float64) / 32768.0 * 0.5).astype(np.float32)
    lay1 = {"copies": [(0, v.n(0.8), 0)], "edits": [], "total": len(made)}
    shifted = np.concatenate([np.zeros((v.n(0.2), 2), dtype=np.float32), made[:v.n(0.8)]])   # 成品开头多 0.2 秒别的东西
    lay2 = {"copies": [(v.n(0.2), v.n(1.0), 0)], "edits": [], "total": len(shifted)}
    lay3 = {"copies": [(v.n(0.2), v.n(1.0), v.n(0.1))], "edits": [], "total": len(shifted)}     # 原曲的位置写错 0.1 秒
    lay4 = {"copies": [(v.n(0.3), v.n(1.0), v.n(0.3))], "edits": [], "total": len(made)}        # 照抄的一段从 0.3 秒才开始
    half = made.copy()                                     # 只有后一格比原曲轻 20 dB（前一格和原曲一样）
    half[v.n(0.5):v.n(0.6)] *= 0.1
    # 封底：原曲的后一格是纯数字静音，成品同一格是 -110 dBFS 的底噪（两边都算 -99，对得上）；
    # 原曲的后一格 -60 dBFS、成品同一格 -80 dBFS（差 20 dB，对不上：封底抬到 -45 就看不出来了）
    zero16 = fake16.copy()
    zero16[v.n(0.5):v.n(0.6)] = 0
    hiss = (zero16.astype(np.float64) / 32768.0 * 0.5).astype(np.float32)
    hiss[v.n(0.5):v.n(0.6)] = (10 ** (-110 / 20) * rng.standard_normal((step, 2))).astype(np.float32)
    low16 = put(fake16, v.n(0.5), 10 ** (-60 / 20) / 0.5 * 32768.0 * rng.standard_normal((step, 2)))
    lower = (low16.astype(np.float64) / 32768.0 * 0.5).astype(np.float32)
    lower[v.n(0.5):v.n(0.6)] *= 0.1
    cases = [
        ("两格都在照抄的地方、和原曲对得上", rv.original_jump(made, fake16, lay1, 0.5, v.n(0.4)), True, "最多差 0.0 dB"),
        ("后一格伸出了照抄的那一段（碰到动过的地方）", rv.original_jump(made, fake16, lay1, 0.5, v.n(0.65)), False, "动过的地方"),
        ("两格正好贴着照抄那一段的结尾（没有伸出去）", rv.original_jump(made, fake16, lay1, 0.5, v.n(0.8) - 2 * step), True, ""),
        ("再往后 1 个采样点（伸出去 1 个采样点）", rv.original_jump(made, fake16, lay1, 0.5, v.n(0.8) - 2 * step + 1), False, "动过的地方"),
        ("前一格的前半在照抄的那一段之前（照抄从 0.3 秒开始，两格是 0.25～0.45 秒）",
         rv.original_jump(made, fake16, lay4, 0.5, v.n(0.25)), False, "动过的地方"),
        # 第二轮复查后加（Y5）：开头这一头也卡到 1 个采样点（原来只有结尾那一头卡到了）
        ("两格正好从照抄那一段的开头起（0.3～0.5 秒）", rv.original_jump(made, fake16, lay4, 0.5, v.n(0.3)), True, "最多差 0.0 dB"),
        ("再往前 1 个采样点（前一格有 1 个采样点在照抄的那一段之前）",
         rv.original_jump(made, fake16, lay4, 0.5, v.n(0.3) - 1), False, "动过的地方"),
        ("从文件开头之前算起", rv.original_jump(made, fake16, lay1, 0.5, -1), False, "伸到文件外面"),
        ("成品被截短到 0.55 秒（原曲还是 1 秒），两格是 0.4～0.6 秒",
         rv.original_jump(made[:v.n(0.55)], fake16, lay1, 0.5, v.n(0.4)), False, "伸到文件外面"),
        ("原曲被截短到 0.55 秒（成品还是 1 秒），两格是 0.4～0.6 秒",
         rv.original_jump(made, fake16[:v.n(0.55)], lay1, 0.5, v.n(0.4)), False, "原曲里没有这一段"),
        ("没有原曲", rv.original_jump(made, None, lay1, 0.5, v.n(0.4)), False, "读不到原曲"),
        ("没有布局", rv.original_jump(made, fake16, None, 0.5, v.n(0.4)), False, "推不出计划的布局"),
        ("增益差 2 dB（成品比原曲 × 增益轻 2 dB）", rv.original_jump(made, fake16, lay1, 0.5 * 10 ** (2 / 20), v.n(0.4)), False, "最多差 2.0 dB"),
        ("增益差 0.5 dB", rv.original_jump(made, fake16, lay1, 0.5 * 10 ** (0.5 / 20), v.n(0.4)), True, "最多差 0.5 dB"),
        # 1 dB 的门槛夹在下面两条中间（这里是直接算的，没有 MP3 的误差，夹得比上面换歌的那两条紧）
        ("增益差 0.9 dB（在 1 dB 以内）", rv.original_jump(made, fake16, lay1, 0.5 * 10 ** (0.9 / 20), v.n(0.4)), True, "最多差 0.9 dB"),
        ("增益差 1.2 dB（超过 1 dB）", rv.original_jump(made, fake16, lay1, 0.5 * 10 ** (1.2 / 20), v.n(0.4)), False, "最多差 1.2 dB"),
        ("只有后一格比原曲轻 20 dB（前一格和原曲一样）", rv.original_jump(half, fake16, lay1, 0.5, v.n(0.4)), False, "最多差 20.0 dB"),
        ("成品开头多 0.2 秒别的东西，布局里写对了原曲的位置", rv.original_jump(shifted, fake16, lay2, 0.5, v.n(0.6)), True, ""),
        ("同上，但布局里原曲的位置写错 0.1 秒（和原曲对不上）", rv.original_jump(shifted, fake16, lay3, 0.5, v.n(0.6)), False, "最多差"),
        ("原曲的后一格是纯数字静音，成品同一格是 -110 dBFS 的底噪（都算没有声音）", rv.original_jump(hiss, zero16, lay1, 0.5, v.n(0.4)), True, ""),
        ("原曲的后一格 -60 dBFS，成品同一格 -80 dBFS（差 20 dB）", rv.original_jump(lower, low16, lay1, 0.5, v.n(0.4)), False, "最多差 20.0 dB"),
    ]
    for name, got, want, why in cases:
        record(bool(got[0]) == want and why in got[1],
               f"original_jump：{name} → 应该{'算' if want else '不算'}原曲本来的起伏"
               + (f"、原因里写着「{why}」" if why else "") + f"，实际{'算' if got[0] else '不算'}（{got[1]}）")
    # 第二轮复查后改（X4）：读不到原曲、推不出布局原来并成一句「读不到原曲或推不出计划的布局」，现在各写各的
    why_src, why_lay = rv.original_jump(made, None, lay1, 0.5, v.n(0.4))[1], rv.original_jump(made, fake16, None, 0.5, v.n(0.4))[1]
    record(why_src == "读不到原曲" and why_lay == "推不出计划的布局",
           f"original_jump：没有原曲、没有布局，原因各写各的，实际「{why_src}」「{why_lay}」")

    # 第二轮复查后加：直接调用 sudden_fall（挪着格子量「突然变轻」）。一段 2 秒的杂音（-20 dBFS），从 1 秒多一点起轻 20 dB
    w = step
    pos = v.n(1.0) + 123
    flat = 0.1 * rng.standard_normal((v.n(2.0), 2))
    down = flat.copy()
    down[pos:] *= 0.1
    up2 = flat.copy()
    up2[pos:] *= 10.0
    falls = [
        # (说明, 结果, 应该量到大约多少 dB, 分界应该在第几个采样点（None = 不管）)
        ("整段都量", rv.sudden_fall(down, 0, len(down)), 20.0, pos),
        ("范围写到文件外面（自动收回来）", rv.sudden_fall(down, -5000, len(down) + 5000), 20.0, pos),
        ("范围到变轻之后正好 100 毫秒为止（后一个 100 毫秒刚好放得下）", rv.sudden_fall(down, 0, pos + w), 20.0, pos),
        ("范围到变轻的那一点为止（后一个 100 毫秒放不进去）", rv.sudden_fall(down, 0, pos), 0.0, None),
        ("范围从变轻之前正好 100 毫秒起（前一个 100 毫秒刚好放得下）", rv.sudden_fall(down, pos - w, len(down)), 20.0, pos),
        ("范围从变轻的那一点起（前一个 100 毫秒放不进去）", rv.sudden_fall(down, pos, len(down)), 0.0, None),
        ("变响 20 dB 不算变轻", rv.sudden_fall(up2, 0, len(up2)), 0.0, None),
        ("本来就听不见的地方（-50 dBFS 再轻 20 dB）不算", rv.sudden_fall(down * 10 ** (-30 / 20), 0, len(down)), 0.0, None),
        ("刚好听得见的地方（-40 dBFS 再轻 20 dB）算", rv.sudden_fall(down * 10 ** (-20 / 20), 0, len(down)), 20.0, pos),
    ]
    for name, got, want_db, want_at in falls:
        ok = abs(got[0] - want_db) <= 0.8 and (want_at is None or abs(got[1] - want_at) <= v.n(0.005))
        record(ok, f"sudden_fall：{name} → 应该量到大约 {want_db:g} dB" + (f"、分界在第 {want_at} 个采样点上下" if want_at else "")
               + f"，实际 {got[0]:.1f} dB、第 {got[1]} 个采样点")
    short = rv.sudden_fall(down, pos - w + 1, pos + w)
    record(short == (0.0, pos - w + 1), f"sudden_fall：范围不到 200 毫秒（差 1 个采样点）→ 量不了，返回 (0.0, 起点)，实际 {short}")
    exact = rv.sudden_fall(down, pos - w, pos + w)
    record(abs(exact[0] - 20.0) <= 0.8 and exact[1] == pos, f"sudden_fall：范围正好 200 毫秒 → 量得到这一对，实际 {exact[0]:.1f} dB、第 {exact[1]} 个采样点")

    # 计划里别的会轮流放的搭档（a↔b 上面查过了）：没弄坏的时候都要过。营业曲 C 接在 A 后面的那一处，
    # 就是靠「原曲本来的起伏」才过的（C 的原曲正拍之后 2 秒自己有一处 +13.6 dB）。
    extra = [pr for pr in rv.handoff_pairs(plan_all, songs)[0] if set(pr) != {a, b}] if "_pairs" in plan_all else []
    for k2 in sorted({k3 for pr in extra for k3 in pr} - set(decs)):
        p = tmp / f"{k2}_selftest.wav"
        v.decode_mp3(ffmpeg, v.PUBLIC / meta_all[k2]["file"], p)
        decs[k2] = v.read_wav(p).astype(np.float32)
    for prev, nxt in extra:
        if overlap_samples(meta_all, prev, nxt) > 0:
            record(False, f"{prev}→{nxt} 现在是重叠的接法，这一条是按「留气口」写的（请更新自测）")
            continue
        expect_status(f"没弄坏的时候换歌（{prev}→{nxt}，计划的 _pairs 里写的另一对）", handoff(prev, nxt, decs[prev], decs[nxt], cid="6x"),
                      {"6x.1": "PASS", "6x.3": "INFO", "6x.4": "PASS", "6x.5": "PASS", "6x.6": "PASS"}, no_fail=True)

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
    # 第五轮加：「原曲本来的起伏」只在留气口的接法里放行。重叠的接法现在没有在用，照旧「除了正拍那一下，别的突变都算」；
    # 以后真要用重叠的接法，再连同这一条一起改。
    if ready:
        rep = handoff(b, a, db_, bent, m1, p1, sources={a: sag(src_a, s1, 20.0)})
        expect("重叠的接法：下一首正拍之后 3.3 秒有一处原曲本来的起伏（重叠的接法不放行，照旧报）", rep, ["6a.5"])


# ================================================================ E. meta 写错，整套重跑

def run_whole(*args: str) -> tuple:
    """另开一个进程把 run_verify.py 整套跑一遍。返回（退出码, {(曲子, 编号): [(结果, 整行文字)]}, 全部输出）"""
    # 让子进程按 UTF-8 输出：这台电脑的终端默认是 GBK，不指定的话读回来是乱码，自测会误报
    p = subprocess.run([sys.executable, str(Path(__file__).with_name("run_verify.py")), *args],
                       capture_output=True, env=dict(os.environ, PYTHONIOENCODING="utf-8"))
    text = p.stdout.decode("utf-8", "replace")
    seen = {}
    for line in text.splitlines():
        parts = line.split()
        if len(parts) >= 3 and parts[0] in RANK:
            seen.setdefault((parts[2], parts[1]), []).append((parts[0], line))
    return p.returncode, seen, text


def part_source(plan_all: dict, meta_all: dict, tmp: Path) -> None:
    """收尾加（R4A-06、R4A-07）：main() 里处理 source 的那几步（0.3、读原曲、借小节格子），以前一条自测都没有"""
    print("\n---- E2. 计划里的 source：抄一份只有三首曲子的计划到系统临时文件夹（一首 song 的 source 写错名字，"
          "一首循环曲的 source 那一首不在计划里，再加一首完好的 song），整套检查再跑一遍（约 1 分钟）", flush=True)
    keys = [k for k in plan_all if not k.startswith("_")]
    with_source = [k for k in keys if v.source_key(k, plan_all[k]) != k]
    if not with_source:
        record(False, "计划里没有写了 source 的曲子了，这一段测不了（请更新自测）")
        return
    k = with_source[0]
    origin = v.source_key(k, plan_all[k])
    others = [q for q in keys if q not in (k, origin) and "source" not in plan_all[q]]
    if not others or not v.src_wav(k, plan_all[k]).exists():
        record(False, f"计划里除了 {k} 和 {origin} 没有别的曲子，或者 {origin} 的原曲文件不在，这一段测不了（请更新自测）")
        return
    wrong = others[0]
    ghost = "selftest_no_such_track"                       # 没有这一首，也没有它的原曲文件
    plan2 = {wrong: dict(plan_all[wrong], source=ghost), k: plan_all[k]}        # origin 故意不放进来
    # 小克 2026-12-08 加：一对里有一个不存在的名字（见这一段最后一条）。
    # 复查后改（卡 W10 的 A3、B6、B8）：不存在的名字写在一对的第一个（原来永远在第二个）；假计划里再放一首完好的 song，
    # 这样「写错的那一对不查」才有意义（原来只有一首 song，本来就没有可查的），也顺便看「没有搭档」是不是报 FAIL。
    third = next((q for q in others[1:] if plan_all[q]["mode"] == "song"), None) if plan_all[wrong]["mode"] == "song" else None
    if third is None:
        record(False, f"计划里除了 {origin} 找不到两首 song 了，_pairs 写错的那一条测不了（请更新自测）")
        return
    plan2[third] = plan_all[third]
    plan2["_pairs"] = [[ghost, wrong]]
    path = tmp / "plan_source.json"
    with open(path, "w", encoding="utf-8", newline="\n") as f:
        json.dump(plan2, f, ensure_ascii=False, indent=2)
    code, seen, text = run_whole("--plan", str(path))

    def status(track: str, cid: str) -> str | None:
        got = [s for s, _ in seen.get((track, cid), [])]
        return min(got, key=RANK.index) if got else None

    total = [ln for ln in text.splitlines() if ln.startswith("合计")]
    record(code == 1 and len(total) == 1, f"source 写错时整套检查跑得完（有一行合计），退出码是 1：实际退出码 {code}，合计 {len(total)} 行")
    got = {i: status(wrong, i) for i in ("0.3", "0.4", "1.3")}
    record(got == {"0.3": "FAIL", "0.4": "FAIL", "1.3": None},
           f"{wrong} 的 source 写成一首不存在的曲子：0.3、0.4 报 FAIL，逐项核对跳过（没有 1.3），实际 {got}")
    # origin 不在这份计划里，但它的原曲文件在：剪辑脚本剪得出来，0.3 不该报错（原来查的是「source 这个名字在不在计划里」）；
    # 小节格子照样借得到，9.1、9.2 有判定，9.5、9.6 至少有一行
    got = {i: status(k, i) for i in ("0.3", "0.4", "1.3", "9.1", "9.2")}
    rows = {i: status(k, i) for i in ("9.5", "9.6")}
    record(got == {"0.3": "PASS", "0.4": None, "1.3": "PASS", "9.1": "PASS", "9.2": "PASS"} and None not in rows.values(),
           f"{k} 的 source（{origin}）不在这份计划里、原曲文件在：0.3 过，这一首照常核对，小节格子借得到，实际 {got}，{rows}")
    # 小克 2026-12-08 加：假计划的 "_pairs" 里有一个不存在的名字。0.5 要报 FAIL，那一对不查：计划里明明有两首 song
    # （wrong 和 third），可是没有任何换歌的行。脚本不能因此停在半路（上面核对过有合计）。
    # 复查后改（卡 W10 的 A3）：两首 song 都没有搭档，各报一条 FAIL（原来只是 WARN），合起来的那一行里也写着。
    got = {"all": status("all", "0.5"), wrong: status(wrong, "0.5"), third: status(third, "0.5")}
    handoff_rows = sorted({t for (t, _cid) in seen if "→" in t})
    # 第二轮复查后改（Y7）：「点了名」原来只看整行里有没有这两个名字，而前面「写错的：」那一截里本来就有 wrong 的名字，
    # 等于没查。现在只在「没有着落的 song：」后面那一截里找；「写错的：」那一截里要有那个不存在的名字。
    lines = [ln for _, ln in seen.get(("all", "0.5"), [])]
    tail = lines[0].split("没有着落的 song：", 1)[1].split("  [门槛", 1)[0] if lines and "没有着落的 song：" in lines[0] else ""
    named = sorted(tail.split("、")) == sorted([wrong, third])
    told = bool(lines) and ghost in lines[0].split("写错的：", 1)[-1].split("；没有着落的 song", 1)[0] and "写错的：" in lines[0]
    record(got == {"all": "FAIL", wrong: "FAIL", third: "FAIL"} and not handoff_rows and named and told,
           f"_pairs 里写了一个不存在的名字：0.5 报 FAIL，{wrong}、{third} 没有搭档各报一条 FAIL（合起来的那一行里点了这两首的名、"
           f"也写着哪一对写错了），没有任何换歌的行，实际 {got}，换歌的行 {handoff_rows}，没有着落的那一截「{tail}」，写错的那一截里有 {ghost}：{told}")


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
    code, seen, _ = run_whole("--meta", str(path))

    def status(track: str, cid: str) -> str | None:
        got = [s for s, _ in seen.get((track, cid), [])]
        return min(got, key=RANK.index) if got else None

    def said(track: str, cid: str, word: str) -> bool:
        """这首曲子这个编号的行里，有没有哪一行写着 word"""
        return any(word in ln for _, ln in seen.get((track, cid), []))

    record(code == 1, f"meta 写错时整套检查的退出码是 1：实际 {code}")
    for name, want in groups:
        missing = [w for w in want if status(*w) != "FAIL"]
        record(not missing, f"meta 写错：{name} → 应该报错 {[f'{t} {i}' for t, i in want]}"
               + ("，都抓到了" if not missing else f"，没抓到 {[f'{t} {i}' for t, i in missing]}"))

    # 小克 2026-12-08 加：换歌的检查（6x、7.7）只查会轮流放的那几对，不多也不少。
    # 把 main() 里的 handoff_pairs 换回「两两都查」，或者 7.7 忘了跟着改，这一条就不过（计划里有三首 song、只写了两对时）。
    pairs, bad_pairs, _lonely, _solo = rv.handoff_pairs(plan_all, songs)
    want_rows = sorted(f"{x}→{y}" for x, y in pairs)
    rows6 = sorted({t for (t, cid) in seen if "→" in t and cid.startswith("6")})
    rows77 = sorted({t for (t, cid) in seen if cid == "7.7"})
    record(not bad_pairs and rows6 == want_rows and rows77 == want_rows,
           f"整套流程里换歌的行正好是会轮流放的那几对 {want_rows}：检查 6 实际 {rows6}，7.7 实际 {rows77}"
           + (f"；计划里的 _pairs 写错了：{bad_pairs}" if bad_pairs else ""))
    # 复查后加（卡 W10 的 B8）：每个方向各有自己的编号，照 _pairs 的顺序是 6a、6b、6c……，不重复
    # （原来只钉了 6a、6b 两个，第三、四个方向的编号写错了看不出来）
    want_ids = {f"{x}→{y}": [rv.handoff_id(i)] for i, (x, y) in enumerate(pairs, 1)}
    got_ids = {t: sorted({cid.split(".")[0] for (t2, cid) in seen if t2 == t and cid.startswith("6")}) for t in want_ids}
    record(got_ids == want_ids, f"整套流程里换歌的编号照 _pairs 的顺序排、不重复 {want_ids}：实际 {got_ids}")
    if "_pairs" in plan_all:
        record(status("all", "0.5") == "PASS", f"计划里的 _pairs 写得对：0.5 是 PASS，实际 {status('all', '0.5')}")

    # 下面几条和 meta 改没改无关（按计划和声音算的），顺便核对它们的结果
    # 收尾改（R4A-06、R4A-07）：格子用 rv.grid_of 取。原来写的是 rv.GRID.get(k)，写了 source 的曲子（biz_a_loop）自己没登记格子，
    #   在这里被悄悄跳过；所以 main() 里「借格子」那一步删掉、0.3 改成永远 PASS，自测都看不出来。
    for k in loops:
        grid = rv.grid_of(k, plan_all[k])
        # 每首循环曲的 9.x 都真的查了：每个编号至少有一行，而且不是「查不了」
        need = ["9.1", "9.3", "9.5", "9.6"] + (["9.2"] if grid.get("anchor") is not None else [])
        got = {i: status(k, i) for i in need}
        blind = [i for i in need if said(k, i, "查不了")]
        record(bool(grid.get("bar")) and None not in got.values() and not blind,
               f"{k} 整套流程里 {need} 都查了（每个编号至少一行，没有「查不了」）：实际 {got}" + (f"，写着「查不了」的 {blind}" if blind else ""))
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
    # 第四轮加：整套流程里，短过渡的循环曲走的是短过渡分支（5.0 说明 + 5.7～5.10），其余循环曲走的还是老分支（5.1～5.6）
    touched = set(loops[:2])                               # 上面改过 meta 的循环曲：循环点挪了，5.7～5.10 的读数会跟着变，不核对结果
    for k in loops:
        got = {i: status(k, i) for i in ("5.0", "5.1", "5.7", "5.8", "5.9", "5.10")}
        if plan_all[k].get("xfade", 0.5) >= rv.SHORT_XFADE_S:
            ok = got["5.1"] in ("PASS", "WARN", "FAIL") and all(got[i] is None for i in ("5.0", "5.7", "5.8", "5.9", "5.10"))
            record(ok, f"{k}（过渡 {plan_all[k].get('xfade', 0.5)} 秒）整套流程里走老分支：5.1 有判定，没有 5.0 和 5.7～5.10，实际 {got}")
        elif k in touched:
            record(got["5.0"] == "INFO", f"{k}（短过渡，meta 被改过）整套流程里走短过渡分支：5.0 应该是 INFO，实际 {got['5.0']}")
        else:
            want = {"5.0": "INFO", "5.1": "INFO", "5.7": "PASS", "5.8": "PASS", "5.9": "PASS", "5.10": "PASS"}
            record(got == want, f"{k}（短过渡）整套流程里走短过渡分支，而且都过：应该是 {want}，实际 {got}")
            # 收尾加（R4A-01、R4A-03、R4A-07）：整套流程里，这一首的过渡由 2.3 逐点核对；9.3、9.5 在接点上量（main() 把计划和 meta 都传给了它们）；
            # 计划里写了 source 的，0.3 要过
            got = {i: status(k, i) for i in ("2.3", "2.4", "9.1", "9.3", "9.8")}
            want = {"2.3": "PASS", "2.4": "INFO", "9.1": "PASS", "9.3": "PASS", "9.8": "PASS"}
            words = {"2.3": "逐点核对", "9.3": "接点", "9.8": "接点", "9.5": "以接点为界"}
            miss = [i for i, w in words.items() if not said(k, i, w)]
            record(got == want and not miss, f"{k}（短过渡）整套流程里：2.3 逐点核对，9.3、9.8、9.5 在接点上量：应该是 {want}，实际 {got}"
                   + (f"；这几行里没写明的 {miss}" if miss else ""))
            if "source" in plan_all[k]:
                record(status(k, "0.3") == "PASS", f"{k} 的计划里写了 source：0.3 应该是 PASS，实际 {status(k, '0.3')}")
    if len(songs) >= 2:
        a, b = songs[0], songs[1]
        # a→b 改完 lead_in 以后仍然不重叠：6a.3 应该是 INFO（不适用），不能是空的 PASS
        record(status(f"{a}→{b}", "6a.3") == "INFO", f"{a}→{b} 不重叠：6a.3（叠起来的峰值）应该是 INFO「不适用」，实际 {status(f'{a}→{b}', '6a.3')}")


# ================================================================ F. 短过渡（一刀切）的循环曲

def soft_tick(level_db: float) -> np.ndarray:
    """一个很轻的合成敲击声（1 毫秒起音、8 毫秒衰减，12 个泛音）：开头 20 毫秒的 RMS 是 level_db dBFS。双声道，满幅是 1"""
    t = np.arange(v.n(0.1)) / SR
    y = np.zeros_like(t)
    for h in range(1, 13):
        y += np.sin(2 * np.pi * 440.0 * h * t + 0.7 * h) / h
    y *= np.minimum(t / 0.001, 1.0) * np.exp(-t / 0.008)
    y *= 10 ** (level_db / 20) / np.sqrt(np.mean(np.square(y[:v.n(0.02)])))
    return np.stack([y, y], axis=1)


def part_short_xfade(plan_all: dict, meta_all: dict) -> None:
    print("\n---- F. 短过渡（循环前的过渡短于 0.1 秒，等于「一刀切」）：检查 5 不查 5.1～5.6，改查 5.7～5.10。"
          "在内存里用 build_suno.py 的 render_loop 重做各种剪法，直接调用 check_xfade", flush=True)
    loops = [k for k in plan_all if not k.startswith("_") and plan_all[k]["mode"] == "loop"]
    keys = [k for k in loops if plan_all[k].get("xfade", 0.5) < rv.SHORT_XFADE_S]
    if not keys:
        record(False, "计划里没有短过渡的循环曲了，这一段测不了（请更新自测）")
        return
    sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
    import build_suno as bs  # noqa: E402  只用它的 render_loop（在内存里算，不写文件）

    key = keys[0]
    plan, meta = plan_all[key], meta_all[key]
    src = v.read_wav_int16(v.src_wav(key, plan))
    out = v.read_wav_int16(v.SUNO_OUT / f"{key}.wav")
    lay = rv.layout(plan, meta)
    g = rv.check_fidelity(rv.Report(quiet=True), key, src, out, lay, meta)
    t0, t1, pad = plan["loop_start"], plan["loop_end"], meta["seam_pad"]
    beat = rv.grid_of(key, plan)["bar"] / 4                # 这一首自己没登记格子，借的是 source 那一首的
    na = {f"5.{i}": "INFO" for i in range(7)}              # 5.0 的说明，加上 5.1～5.6 各一行「不适用」
    good = {"5.7": "PASS", "5.8": "PASS", "5.9": "PASS", "5.10": "PASS"}
    gone = {i: None for i in ("5.0", "5.7", "5.8", "5.9", "5.10")}

    # ---------------- 没弄坏的时候
    rep = rv.Report(quiet=True)
    rv.check_xfade(rep, key, src, out, lay, meta, g)
    expect_status(f"没弄坏的时候（{key}，仓库里的成品）：5.0 说明、5.1～5.6 各写一行不适用、5.7～5.10 都过", rep, {**na, **good}, no_fail=True)
    told = [r for r in rep.rows if r["id"] == "5.0"]
    record(len(told) == 1 and "5.1～5.6 不查" in told[0]["what"] and "5.7～5.10" in told[0]["what"]
           and all("不适用" in r["what"] for r in rep.rows if r["id"] in ("5.1", "5.2", "5.3", "5.4", "5.5", "5.6")),
           "短过渡不是悄悄跳过：5.0 写明「5.1～5.6 不查，改查 5.7～5.10」，5.1～5.6 每一行都写着「不适用」")

    src_f = src.astype(np.float64) / 32768.0

    def make(change: dict, source: np.ndarray | None = None, spoil=None, nine: bool = False) -> rv.Report:
        """按改过的计划在内存里重做一遍（和正式流程同一个 render_loop，增益用成品量出来的那个），再跑检查 2 和检查 5。

        change：值写 None = 把这一项从计划里删掉（比如删掉 seam_pad，回到默认的 0.25 秒）。
        source：换一份原曲（int16）来做，给「往原曲里加一个音」的用例用。
        spoil：重做以后再把声音弄坏的函数 (声音, layout, 原曲) → 声音，给「过渡没照算法做」的用例用。
        nine：另外跑 9.1～9.4、9.8（check_loop_music）和 9.5（check_loop_continuity）。
        收尾改（R4A-03、R4A-04）：原来只跑检查 5。现在每个用例都一起跑检查 2（短过渡的 2.3 逐点核对在那里），
        所以写着「一条都不报错」的用例也看住了「照算法做的短过渡，2.3、2.4 不能误报」。
        """
        s = src if source is None else source
        p2 = {k2: val for k2, val in {**plan, **change}.items() if val is not None}
        x, m2 = bs.render_loop(src_f if source is None else s.astype(np.float64) / 32768.0, p2)
        o2 = to_int16(x * (g * 32768.0))                   # 检查里按「原曲 × 增益」比，这里也这样写回 int16
        m2 = dict(m2, gain_db=meta["gain_db"])
        lay2 = rv.layout(p2, m2)
        rep = rv.Report(quiet=True)
        g2 = rv.check_fidelity(rep, key, s, o2, lay2, m2)
        broken = sorted({r["id"] for r in rep.rows if r["status"] == "FAIL"})
        if broken:
            raise RuntimeError(f"自测在内存里重做的剪法（{change}）和 layout() 对不上：{broken}")
        if spoil is not None:
            o2 = spoil(o2, lay2, s)
        rep = rv.Report(quiet=True)
        rv.check_edges(rep, key, s, o2, lay2, g2)
        rv.check_xfade(rep, key, s, o2, lay2, m2, g2)
        if nine:
            rv.check_loop_music(rep, key, s, p2, m2)
            rv.check_loop_continuity(rep, key, o2, m2, p2)
        return rep

    exact = {"2.3": "PASS", "2.4": "INFO"}                 # 收尾加：短过渡由 2.3 逐个采样点核对，2.4 写一行不适用
    expect_status("在内存里照原计划重做一遍（验证自测的做法和正式流程一致）", make({}), {**na, **good, **exact}, no_fail=True)
    # 收尾改（R4A-04）：这几条现在连检查 2 一起看。原来过渡 30～60 毫秒时，剪辑脚本原样做出来的过渡被老的 2.4 判 FAIL
    #   （它用 5 毫秒一个的系数连成折线去重建，半余弦曲线在这么短的过渡里弯得太快，剩下 -30～-37 dB）
    for xf in (0.005, 0.03, 0.05, 0.099):
        expect_status(f"过渡改成 {xf * 1000:g} 毫秒（还是短过渡，别的不变）：检查 5 都过，2.3 逐点核对也过", make({"xfade": xf}),
                      {**na, **good, **exact}, no_fail=True)

    # ---------------- 过渡 ≥ 0.1 秒的走老分支，不受影响
    expect_status("过渡改成 100 毫秒（正好到线）：走老分支，有 5.1～5.6 的判定，没有 5.0 和 5.7～5.10",
                  make({"xfade": rv.SHORT_XFADE_S}), {**gone, "5.1": "PASS", "5.2": "PASS", "5.3": "PASS"})
    for k in [k for k in loops if k not in keys]:
        s2, o2 = v.read_wav_int16(v.src_wav(k, plan_all[k])), v.read_wav_int16(v.SUNO_OUT / f"{k}.wav")
        lay2 = rv.layout(plan_all[k], meta_all[k])
        g2 = rv.check_fidelity(rv.Report(quiet=True), k, s2, o2, lay2, meta_all[k])
        rep = rv.Report(quiet=True)
        rv.check_xfade(rep, k, s2, o2, lay2, meta_all[k], g2)
        expect_status(f"过渡 {plan_all[k].get('xfade', 0.5)} 秒的 {k}：走老分支，没有 5.0 和 5.7～5.10", rep, {**gone, "5.1": "PASS", "5.2": "PASS"})
        del s2, o2

    # ---------------- 5.7 旧的一路在接点够不够轻（括号里的读数是实测的，r4_lab.py）
    rep = make({"loop_end": round(t1 - 16 * beat, 3)})
    expect("循环终点早 16 拍：旧的一路在很响的地方被切（比循环体的中位数还响 2.2 dB）", rep, ["5.7"])
    expect_status("同上：接点处留下一个比曲子里平常的小空档更深的空档（6.3 dB），5.10 记 WARN", rep, {"5.10": "WARN"})
    rep = make({"loop_end": round(t1 - 8 * beat, 3)})
    expect("循环终点早 8 拍：旧的一路只比中位数轻 5.7 dB（FAIL 线是 6 dB，放松到 5 这一条就不报了）", rep, ["5.7"])
    expect_status("同上：新的一路有起音，比旧的响 8.8 dB，盖得住（「盖得住」的线是 6 dB，收紧到 9 这一条就变了）", rep, {"5.9": "PASS"})
    expect_status("循环终点早 6 拍：轻 6.9 dB，不算响也不算轻", make({"loop_end": round(t1 - 6 * beat, 3)}), {"5.7": "WARN"})
    expect_status("循环终点早 3 拍：轻 10.7 dB（PASS 线是 10 dB，收紧到 11 这一条就变了）",
                  make({"loop_end": round(t1 - 3 * beat, 3)}), {"5.7": "PASS"})

    # ---------------- 5.8 旧的一路有没有刚弹出来的音被切掉
    e = next(q for q in lay["edits"] if q["name"] == "loop_xfade")
    r = rv.short_xfade_readings(src, out, e, meta, g)
    strong = [o for o in r["old_onsets"] if o[1] >= 4.0 and o[2] >= 10.0]      # 接点附近的拨弦（强度 6 上下，音量抬升 14～18 dB）
    before, after = [o for o in strong if o[0] < -100.0], [o for o in strong if o[0] > 0.0]
    if not before or not after:
        record(False, f"{key} 的接点前 1 秒、后 0.3 秒里没有一前一后两个很强的起音了，「切在起音之后」这几条测不了（请更新自测）")
    else:
        j_old = r["j_old"] / SR
        t_before, t_after = j_old + before[-1][0] / 1000.0, j_old + after[0][0] / 1000.0

        def cut_after(t_on: float, ms: float) -> dict:
            """接点放在原曲 t_on 秒那个起音之后 ms 毫秒（新的一路不动）。计划里的时间要写到整毫秒"""
            return {"loop_end": round(round(t_on + ms / 1000.0, 3) + pad, 3)}

        for ms in (20, 40, 60):
            expect(f"接点晚 {after[0][0] + ms:.0f} 毫秒：原曲紧跟在接点后面的那下拨弦被带进来，弹出 {ms} 毫秒就被切掉",
                   make(cut_after(t_after, ms)), ["5.7", "5.8"])
        expect(f"接点挪到前一下拨弦（接点前 {-before[-1][0]:.0f} 毫秒那个）之后 40 毫秒", make(cut_after(t_before, 40)), ["5.7", "5.8"])
        expect_status("接点放在那下拨弦之后 10 毫秒：它的头落在过渡里（5.8 记 WARN；这时旧的一路已经很响，5.7 报错）",
                      make(cut_after(t_after, 10)), {"5.7": "FAIL", "5.8": "WARN"})
    # 响的合奏里，一个真的音的「强度」可能读不到 2（强度是比例量）。下面两个起音是 r4_soft.py real 找出来的，括号里是实测读数
    expect("接点放在原曲 151.234 秒那个起音之后 40 毫秒（强度只有 1.7，但音量一下子抬了 10.0 dB：也算明显的起音）",
           make({"loop_end": round(151.274 + pad, 3)}), ["5.8"])
    expect_status("接点放在原曲 48.932 秒那个起音之后 40 毫秒（强度 1.5，音量抬升 5.2 dB：弱一些的起音，记 WARN）",
                  make({"loop_end": round(48.972 + pad, 3)}), {"5.8": "WARN"})
    # 往原曲里旧的一路接点前 40 毫秒加一个很轻的敲击声：总音量几乎不变（5.7 还是 PASS），但确实有一个音刚冒出来就被切掉
    for level, want, note in ((-29.5, {"5.7": "PASS", "5.8": "FAIL"}, "5.7 看不出来，5.8 要报"),
                              (-34.0, {"5.7": "PASS", "5.8": "PASS"}, "已知查不出来的：它比余音还轻，音量抬不到 3 dB，5.7、5.8 都不报")):
        tick = src.astype(np.float64)
        a = r["j_old"] - v.n(0.04)
        tick[a:a + v.n(0.1)] += soft_tick(level) * (32768.0 / g)
        expect_status(f"原曲里接点前 40 毫秒加一个 {level:g} dBFS 的合成敲击声（{note}）", make({}, to_int16(tick)), want)
    del tick

    # ---------------- 5.9 新的一路是不是紧接着一个起音、盖不盖得住
    for ms in (60, 300):
        expect_status(f"只把循环起点挪晚 {ms} 毫秒：新的一路从笛子的音中间接进来，凭空多出一个起音（旧的一路没变，5.7、5.8 照样过）",
                      make({"loop_start": round(t0 + ms / 1000.0, 3)}), {"5.7": "PASS", "5.8": "PASS", "5.9": "FAIL"})
    expect_status("只把循环起点挪晚 10 毫秒：起音落在接点前 9.6 毫秒，头被过渡压低", make({"loop_start": round(t0 + 0.010, 3)}), {"5.9": "WARN"})
    expect_status("只把循环起点挪早 30 毫秒：起音在接点后 30.4 毫秒才来，接点露在前面", make({"loop_start": round(t0 - 0.030, 3)}), {"5.9": "WARN"})
    expect_status("只把循环起点挪晚 3 毫秒：起音在接点前 2.6 毫秒，在检测器 3 毫秒的误差余量以内", make({"loop_start": round(t0 + 0.003, 3)}), good, no_fail=True)
    expect_status("只把循环起点挪早 10 毫秒：起音在接点后 10.4 毫秒，在 15 毫秒以内", make({"loop_start": round(t0 - 0.010, 3)}), good, no_fail=True)
    expect_status("只把循环起点挪早 200 毫秒：没有起音，新的比旧的响 6.1 dB（FAIL 线是 10 dB，这一档拿不准，记 WARN）",
                  make({"loop_start": round(t0 - 0.200, 3)}), {"5.9": "WARN"})
    expect("两个循环点一起晚 4 拍：没有起音，新的比旧的响 11.2 dB",
           make({"loop_start": round(t0 + 4 * beat, 3), "loop_end": round(t1 + 4 * beat, 3)}), ["5.9"])
    expect_status("两个循环点一起早 2 拍：新的一路有起音（接点后 13.6 毫秒），但只比旧的响 5.8 dB，盖不盖得住拿不准",
                  make({"loop_start": round(t0 - 2 * beat, 3), "loop_end": round(t1 - 2 * beat, 3)}), {"5.9": "WARN"})
    rep = make({"seam_pad": 0.25})
    expect("seam_pad 改回 0.25（接点落在弱起的两个音中间）：旧的一路正响、刚弹的音被切掉", rep, ["5.7", "5.8"])
    expect_status("同上：新的一路没有起音，两路差不多响", rep, {"5.9": "WARN"})
    rep = make({"loop_start": round(105.498 + pad, 3)})
    expect_status("新的一路接到原曲 105.498 秒（和旧的余音差不多轻、前后没有起音）：5.9 不适用，记 INFO，其余照查", rep,
                  {"5.7": "PASS", "5.8": "PASS", "5.9": "INFO", "5.10": "PASS"}, no_fail=True)
    record(any(q["id"] == "5.9" and "不适用" in q["what"] for q in rep.rows), "5.9 判「不适用」时那一行写明了「不适用」和原因")
    head = {"start": 0.0, "fade_in": 0.0}
    expect_status("新的一路从曲子开头的静音里接进来（原曲 0.870 秒，30 毫秒以后才有第一个音）：5.9、5.10 都记 WARN",
                  make({**head, "loop_start": round(0.870 + pad, 3)}), {"5.9": "WARN", "5.10": "WARN"})
    expect_status("新的一路接到第一个弱起音前 5 毫秒（原曲 0.895 秒；那个音比旧的余音还轻 7.8 dB，盖不住）",
                  make({**head, "loop_start": round(0.895 + pad, 3)}), {"5.9": "WARN"})

    # ================================================================ 第四轮收尾加：逐条看住复查发现的修理
    # 括号里的读数是实测的（verify_scripts_tmp 里 r4_finish_probe.py、r4_finish_hunt.py）。
    # 每一条后面写着它看住的是什么：把那一处改回去（或者照 r4_finish_mutants.py 里的改法改坏），这一条就变红。

    # ---------------- R4A-03、R4A-04：短过渡由 2.3 逐个采样点核对
    rep = rv.Report(quiet=True)
    rv.check_edges(rep, key, src, out, lay, g)
    expect_status(f"仓库里的成品（{key}）：短过渡由 2.3 逐个采样点核对（以前是 WARN「量不出来」），2.4 写一行不适用", rep, exact, no_fail=True)
    record(any(q["id"] == "2.3" and "逐点核对" in q["what"] for q in rep.rows)
           and any(q["id"] == "2.4" and "不适用" in q["what"] for q in rep.rows),
           "2.3 那一行写明了是「逐点核对」，2.4 那一行写明了「不适用」和原因")
    expect("过渡写成 0（硬切，别的不变）：以前整套一条 FAIL 都没有，和过渡 20 毫秒的成品分不出来", make({"xfade": 0.0}), ["2.3"])
    expect("过渡写成 0.5 毫秒（24 个采样点，照算法做的，但等于硬切；FAIL 线是 1 毫秒）", make({"xfade": 0.0005}), ["2.3"])
    expect_status("过渡写成 2 毫秒（照算法做的；不到 5 毫秒的没有试验过，记 WARN）", make({"xfade": 0.002}), {"2.3": "WARN"})

    def xfade_parts(o2: np.ndarray, lay2: dict, s: np.ndarray) -> tuple:
        """交叉过渡那一段在文件里的位置，和原曲里的两路（乘上增益）"""
        e2 = next(q for q in lay2["edits"] if q["name"] == "loop_xfade")
        m2 = e2["o1"] - e2["o0"]
        return (e2, s[e2["out_src"]:e2["out_src"] + m2].astype(np.float64) * g, s[e2["in_src"]:e2["in_src"] + m2].astype(np.float64) * g)

    def old_only(o2: np.ndarray, lay2: dict, s: np.ndarray) -> np.ndarray:
        e2, a, _ = xfade_parts(o2, lay2, s)
        o3 = o2.copy()
        o3[e2["o0"]:e2["o1"]] = to_int16(a)
        return o3

    def straight(o2: np.ndarray, lay2: dict, s: np.ndarray) -> np.ndarray:
        e2, a, b = xfade_parts(o2, lay2, s)
        ramp = ((np.arange(len(a)) + 0.5) / len(a))[:, None]
        o3 = o2.copy()
        o3[e2["o0"]:e2["o1"]] = to_int16(a * (1.0 - ramp) + b * ramp)
        return o3

    expect("计划写的是 20 毫秒的过渡，文件里这一段全是旧的一路（硬切冒充过渡；每个点差到几千个台阶）", make({}, spoil=old_only), ["2.3"])
    expect("计划写的是 20 毫秒的过渡，文件里是直线过渡（不是剪辑脚本的算法；差到几百个台阶）", make({}, spoil=straight), ["2.3"])

    # song 模式里段和段之间的过渡默认 80 毫秒，也短于 0.1 秒，走的是同一支。现在的计划里没有这种过渡，在内存里造一份：
    # 同一首原曲的 song 版，中间跳掉 2 小节。照算法做的 30、50、80 毫秒都要过（老的 2.4 在 30、50 毫秒时误报 FAIL）
    song = next((k for k in plan_all if not k.startswith("_") and plan_all[k]["mode"] == "song"
                 and v.source_key(k, plan_all[k]) == v.source_key(key, plan)), None)
    if song is None:
        record(False, f"计划里没有和 {key} 用同一首原曲的 song 了，「段和段之间的短过渡」这一条测不了（请更新自测）")
    else:
        sp, sm = plan_all[song], meta_all[song]
        s_out = v.read_wav_int16(v.SUNO_OUT / f"{song}.wav")
        gs = rv.check_fidelity(rv.Report(quiet=True), song, src, s_out, rv.layout(sp, sm), sm)
        del s_out
        a0, a1 = sp["segments"][0][0], sp["segments"][-1][1]
        mid = round((a0 + a1) / 2 - 4 * beat, 2)
        for xf in (0.03, 0.05, 0.08):
            p2 = dict(sp, segments=[[a0, mid], [round(mid + 8 * beat, 2), a1]], xfade=xf)
            x, m2 = bs.render_song(src_f, p2)
            o2 = to_int16(x * (gs * 32768.0))
            m2 = dict(m2, gain_db=sm["gain_db"])
            lay2 = rv.layout(p2, m2)
            rep = rv.Report(quiet=True)
            g2 = rv.check_fidelity(rep, song, src, o2, lay2, m2)
            rv.check_edges(rep, song, src, o2, lay2, g2)
            expect_status(f"{song} 在内存里中间跳掉 2 小节，段和段之间的过渡 {xf * 1000:g} 毫秒（照算法做的）", rep, exact, no_fail=True)

    # ---------------- R4A-05：新的一路接进更安静的地方（没有起音，比被切掉的余音还轻 10 dB 以上），5.9 报 FAIL
    # 以前这种接法 5.7、5.8 都 PASS，5.9 只记 WARN：整套退出码 0。接到 0.7 秒时 5.10 也量不到空档（空档比 80 毫秒长），只有 5.9 拦得住。
    # 这两条也看住「新的一路很轻就一律不适用」这种改法（R4A-06 里自测看不出来的第 18 个）
    expect_status("新的一路接到原曲 0.5 秒（曲子开头的静音里，0.4 秒以后才有第一个音；比旧的余音轻 17.8 dB）",
                  make({**head, "loop_start": round(0.5 + pad, 3)}), {"5.7": "PASS", "5.8": "PASS", "5.9": "FAIL"})
    expect_status("新的一路接到原曲 0.7 秒（比旧的余音轻 18.0 dB；这时 5.10 量不到空档，只有 5.9 报）",
                  make({**head, "loop_start": round(0.7 + pad, 3)}), {"5.7": "PASS", "5.8": "PASS", "5.9": "FAIL", "5.10": "PASS"})
    # FAIL 线是轻 10 dB：轻得少一些的还是 WARN。新的一路接到原曲 105.498 秒（安静、前后没有起音），旧的一路挪到不那么轻的地方
    expect_status("新的一路接到原曲 105.498 秒、循环终点早 8 拍：没有起音，新的比旧的轻 6～7 dB（不到 10 dB），5.9 记 WARN",
                  make({"loop_start": round(105.498 + pad, 3), "loop_end": round(t1 - 8 * beat, 3)}), {"5.9": "WARN"})

    # ---------------- R4A-06：自测原来看不出来的几种「把判断逻辑改坏」
    # 第 3 个（5.7 量的窗口固定成 50 毫秒）：过渡 80、99 毫秒时旧的一路要按整个过渡的长度量
    for xf, wide in ((0.099, 8.4), (0.08, 9.0)):
        expect_status(f"过渡 {xf * 1000:g} 毫秒、循环终点晚 4 拍：旧的一路按接点前 {xf * 1000:g} 毫秒量只轻 {wide} dB（只量最后 50 毫秒是 10.0 dB）",
                      make({"xfade": xf, "loop_end": round(t1 + 4 * beat, 3)}), {"5.7": "WARN"})
    # 第 13 个（5.9 的起音不要求强度排在前一半）
    expect("新的一路接到原曲 89.430 秒：接点后 5 毫秒有个小起音（音量抬 6.0 dB），但强度只排 39%，不算起音；新的比旧的响 17.1 dB",
           make({"loop_start": round(89.430 + pad, 3)}), ["5.9"])
    # 第 19 个（5.9「新的一路很轻」的线从比中位数轻 10 dB 放到 0 dB）；这一条第 13 个也过不了
    expect("新的一路接到原曲 61.499 秒：没有够强的起音，只比循环体的中位数轻 1.6 dB（不算「很轻」），比旧的响 11.9 dB",
           make({"loop_start": round(61.499 + pad, 3)}), ["5.9"])
    # 第 23 个（5.10 对照的 95% 分位改成 99% 分位）
    expect_status("循环终点早 48 拍：接点处的空档 4.7 dB，在对照的 95% 分位（3.8 dB）和 99% 分位（5.8 dB）之间，5.10 记 WARN",
                  make({"loop_end": round(t1 - 48 * beat, 3)}), {"5.10": "WARN"})
    # 第 24 个（5.10 只在接点之后找空档，不看过渡段里面）。5.2 的「不适用」写着「互相抵消出来的空档由 5.10 查」，这里造一个：
    # 把原曲里新的一路过渡段换成旧的一路过渡段的反相，两路在过渡段里互相抵消，过渡走到一半的地方声音几乎没了（空档 16 dB，在接点前 29 毫秒）
    xf = 0.06
    _, m_pre = bs.render_loop(src_f, {**plan, "xfade": xf})
    e2 = next(q for q in rv.layout({**plan, "xfade": xf}, dict(m_pre, gain_db=meta["gain_db"]))["edits"] if q["name"] == "loop_xfade")
    mm = e2["o1"] - e2["o0"]
    anti = src.astype(np.float64)
    anti[e2["in_src"]:e2["in_src"] + mm] = -anti[e2["out_src"]:e2["out_src"] + mm]
    expect_status("过渡 60 毫秒，原曲里新的一路过渡段换成旧的一路的反相（两路在过渡段里互相抵消，接点之后没有空档）",
                  make({"xfade": xf}, to_int16(anti)), {"5.10": "WARN", "2.3": "PASS"})
    del anti

    # ---------------- R4A-01：一刀切的曲子，9.3、9.4、9.8、9.5 在接点上量；同一段声音换一种写法，读数要一样
    bar = 4 * beat
    seam_new, seam_old = t0 - pad, t1 - pad                # 接点在原曲里的位置：新的一路、旧的一路

    def judged(rep: rv.Report, ids: tuple) -> list:
        """这些编号的每一行（编号, 结果, 量到的）。「检查什么」那一栏里写着 seam_pad 的秒数，写法不同它也不同，不比"""
        return [(q["id"], q["status"], q["measured"]) for q in rep.rows if q["id"] in ids]

    seam_ids = ("9.3", "9.4", "9.8", "9.5")
    forms = (("成品的写法", {}),
             ("循环点紧跟接点、seam_pad 用默认的 0.25 秒",
              {"loop_start": round(seam_new + rv.DEFAULT_SEAM_PAD_S, 3), "loop_end": round(seam_old + rv.DEFAULT_SEAM_PAD_S, 3), "seam_pad": None}),
             ("循环点再往后一小节、seam_pad 加长一小节",
              {"loop_start": round(t0 + bar, 3), "loop_end": round(t1 + bar, 3), "seam_pad": round(pad + bar, 3)}))
    reps = [make(change, nine=True) for _, change in forms]
    expect_status("在内存里照原计划重做：9.1、9.2 按循环点查都过；9.3、9.8 在接点上量都过（+0.4 毫秒、早 6.8 毫秒；"
                  "以前在循环点上量是 +13.6 毫秒、晚 17.0 毫秒，离线只剩一点）；9.5 以接点为界读 +6.4 dB（平常 95% 在 ±3.2 dB 以内），记 WARN",
                  reps[0], {"9.1": "PASS", "9.2": "PASS", "9.3": "PASS", "9.8": "PASS", "9.5": "WARN"}, no_fail=True)
    record(any(q["id"] == "9.3" and "接点" in q["what"] for q in reps[0].rows)
           and any(q["id"] == "9.8" and "接点" in q["what"] for q in reps[0].rows)
           and any(q["id"] == "9.5" and "以接点为界" in q["what"] for q in reps[0].rows),
           "一刀切的曲子，9.3、9.8、9.5 那几行写明了是在接点上量的")
    base = judged(reps[0], seam_ids)
    for (name, _), rep in zip(forms[1:], reps[1:]):
        got = judged(rep, seam_ids)
        record(len(base) == len(seam_ids) and got == base,
               f"同一段声音换一种写法（{name}）：9.3、9.4、9.8、9.5 的结果和读数跟成品的写法一模一样"
               + ("" if got == base else f"；实际 {[q[:2] for q in got]}，成品的写法 {[q[:2] for q in base]}"))
        same5 = {i: statuses(rep).get(i) for i in good} == {i: statuses(reps[0]).get(i) for i in good}
        record(same5, f"同上（{name}）：5.7～5.10 的结果也一样")
    expect(f"{forms[1][0]}：循环点不在小节线上了，9.2 照旧按循环点查，要报", reps[1], ["9.2"])

    # 9.5 的判法：读数超过打印出来的 95% 分位就记 WARN。原来比的是排位（≥ 95%），对照只有几十条小节线，排位是一格一格跳的：
    # 成品按老办法以循环点为界量，全频段 +3.9 dB，95% 分位 3.7 dB，排位却只有 94.9%，于是 PASS
    rep = rv.Report(quiet=True)
    rv.check_loop_continuity(rep, key, out, dict(meta, seam_pad=rv.DEFAULT_SEAM_PAD_S),
                             dict(plan, xfade=0.5, seam_pad=rv.DEFAULT_SEAM_PAD_S))
    expect_status("成品按老办法以循环点为界量 9.5（假装它是过渡 0.5 秒、默认 seam_pad 的曲子）：+3.9 dB 超过 95% 分位 3.7 dB，记 WARN（以前排位 94.9%，PASS）",
                  rep, {"9.5": "WARN"})

    # 过渡不短的曲子：9.5 以「接点之后 0.25 秒」为界。seam_pad 是默认值时就是循环点（和以前一样）；
    # 计划里把循环点往后挪一小节、seam_pad 加长一小节，听到的声音没变，读数也不能变
    long_keys = [k for k in loops if k not in keys and rv.grid_of(k, plan_all[k]).get("anchor") is not None]
    if not long_keys:
        record(False, "计划里没有「过渡不短、登记了小节格子」的循环曲了，「过渡不短的曲子换一种写法」这一条测不了（请更新自测）")
    else:
        k = long_keys[0]
        pk, mk = plan_all[k], meta_all[k]
        s2, o_real = v.read_wav_int16(v.src_wav(k, pk)), v.read_wav_int16(v.SUNO_OUT / f"{k}.wav")
        gk = rv.check_fidelity(rv.Report(quiet=True), k, s2, o_real, rv.layout(pk, mk), mk)
        bar_k = rv.grid_of(k, pk)["bar"]
        s2f = s2.astype(np.float64) / 32768.0
        del s2
        got = []
        for change in ({}, {"loop_start": round(pk["loop_start"] + bar_k, 3), "loop_end": round(pk["loop_end"] + bar_k, 3),
                            "seam_pad": round(rv.DEFAULT_SEAM_PAD_S + bar_k, 3)}):
            p2 = {**pk, **change}
            x, m2 = bs.render_loop(s2f, p2)
            rep = rv.Report(quiet=True)
            rv.check_loop_continuity(rep, k, to_int16(x * (gk * 32768.0)), dict(m2, gain_db=mk["gain_db"]), p2)
            got.append(judged(rep, ("9.5",)))
        rep = rv.Report(quiet=True)
        rv.check_loop_continuity(rep, k, o_real, mk)       # 老的调用法：不给计划，以循环点为界
        old_way = judged(rep, ("9.5",))
        del s2f, o_real
        record(len(got[0]) == 1 and got[0] == old_way,
               f"过渡不短的 {k}（seam_pad 是默认值）：9.5 给了计划以后的读数，和不给计划、以循环点为界的老办法一模一样"
               + ("" if got[0] == old_way else f"；实际 {got[0]}，老办法 {old_way}"))
        record(len(got[0]) == 1 and got[1] == got[0],
               f"过渡不短的 {k} 换一种写法（循环点往后挪一小节、seam_pad 加长一小节）：9.5 的结果和读数不变"
               + ("" if got[1] == got[0] else f"；实际 {got[1]}，原来的写法 {got[0]}"))

    # ---------------- R4A-07：小节格子用 grid_of 取；没有格子的曲子要写「查不了」，不能一行都不打印
    record(key not in rv.GRID and rv.grid_of(key, plan) is rv.GRID.get(v.source_key(key, plan))
           and rv.grid_of("selftest_no_such_track", {"mode": "loop"}) == {},
           f"{key} 自己没登记小节格子，grid_of 借到的是 source（{v.source_key(key, plan)}）的那一份（不用谁先往 GRID 里抄）；没登记、也没写 source 的曲子拿到的是空的")
    bare = {k2: val for k2, val in plan.items() if k2 != "source"}
    rep = rv.Report(quiet=True)
    rv.check_loop_music(rep, "selftest_no_such_track", src, bare, meta)
    rv.check_loop_pulse(rep, "selftest_no_such_track", src, bare, meta)
    rv.check_loop_continuity(rep, "selftest_no_such_track", out, meta, bare)
    expect_status("没有登记小节格子的曲子（成品的声音，换一个没登记的名字）：9.1、9.6、9.5 各记一条 WARN", rep,
                  {"9.1": "WARN", "9.6": "WARN", "9.5": "WARN"}, no_fail=True)
    record(all(any(q["id"] == i and "查不了" in q["what"] for q in rep.rows) for i in ("9.1", "9.6", "9.5")),
           "这三行都写明了「查不了」和原因（以前一行都不打印，检查悄悄没了）")


def run_part(name: str, fn, *args) -> None:
    """跑一段。这一段自己出错（比如 run_verify.py 里少了它要用的东西）也记成一项「没达到预期」，后面的段照样跑，最后照样有合计"""
    try:
        fn(*args)
    except Exception as exc:  # noqa: BLE001
        traceback.print_exc()
        record(False, f"{name} 段没跑完（自测本身出错）：{type(exc).__name__}: {exc}")


# ================================================================ G. 哪几首会轮流放（_pairs）

def part_pairs(plan_all: dict) -> None:
    print("\n---- G. 哪几首会轮流放（计划里的 _pairs、_solo）：直接调用 handoff_pairs 和 check_pairs", flush=True)
    s3 = ["x", "y", "z"]

    def got(plan: dict, songs: list | None = None) -> tuple:
        """（要查的方向, 写错的地方, 没有着落的 song, 写在 _solo 里的 song）"""
        return rv.handoff_pairs(plan, s3 if songs is None else songs)

    record(got({}, ["x", "y"]) == ([("x", "y"), ("y", "x")], [], [], []),
           f"没写 _pairs、两首 song：查 x→y、y→x（和原来一样），实际 {got({}, ['x', 'y'])}")
    record(got({}) == ([("x", "y"), ("x", "z"), ("y", "x"), ("y", "z"), ("z", "x"), ("z", "y")], [], [], []),
           f"没写 _pairs、三首 song：两两都查，顺序和原来的两层循环一样，实际 {got({})[0]}")
    two = {"_pairs": [["x", "y"], ["x", "z"]]}
    record(got(two) == ([("x", "y"), ("y", "x"), ("x", "z"), ("z", "x")], [], [], []),
           f"写了 x↔y、x↔z：只查这两对的四个方向（先 x→y、y→x，所以老的一对还是 6a、6b），不查 y↔z，实际 {got(two)}")
    one = {"_pairs": [["x", "z"]]}
    record(got(one) == ([("x", "z"), ("z", "x")], [], ["y"], []), f"只写了 x↔z：y 算没有搭档，实际 {got(one)}")
    record(got({"_pairs": []}) == ([], [], s3, []), f"_pairs 是空的：一对都不查，三首都算没有搭档，实际 {got({'_pairs': []})}")
    # 第二轮复查后加（Y4）：正好两首 song 的时候（「至少两首才谈得上搭档」这个边界，原来只有三首和一首的用例）
    record(got({"_pairs": []}, ["x", "y"]) == ([], [], ["x", "y"], []),
           f"正好两首 song、_pairs 是空的：两首都算没有搭档，实际 {got({'_pairs': []}, ['x', 'y'])}")
    record(got({"_pairs": "x,y"}, ["x", "y"])[0] == [] and len(got({"_pairs": "x,y"}, ["x", "y"])[1]) == 1
           and got({"_pairs": "x,y"}, ["x", "y"])[2:] == (["x", "y"], []),
           f"正好两首 song、_pairs 不是列表：算一处写错，两首都算没有搭档，实际 {got({'_pairs': 'x,y'}, ['x', 'y'])}")
    # 复查后改（卡 W10 的 B6）：写错的名字原来永远排在一对的第二个，「只查第二个名字」的改法看不出来；
    # 每一项现在连「谁没有搭档」一起核对（写错的那一对里的名字不算有搭档）。
    wrongs = (("不是列表", "x,y", [], s3),
              ("一项不是列表", ["xy"], [], s3),
              ("一对里有三个名字", [["x", "y", "z"]], [], s3),
              ("名字不是字符串", [["x", 1]], [], s3),
              ("第二个名字不是这份计划里的 song", [["x", "w"]], [], s3),
              ("第一个名字不是这份计划里的 song", [["w", "x"]], [], s3),
              ("自己和自己", [["x", "x"]], [], s3),
              ("同一对写了两遍（第二遍反过来写）", [["x", "y"], ["y", "x"]], [("x", "y"), ("y", "x")], ["z"]),
              ("一对写对、一对写错", [["x", "y"], ["z", "w"]], [("x", "y"), ("y", "x")], ["z"]))
    for name, raw, want_pairs, want_lonely in wrongs:
        pairs, bad, lonely, solo = got({"_pairs": raw})
        record(len(bad) == 1 and pairs == want_pairs and lonely == want_lonely and solo == [],
               f"_pairs 写错：{name} → 应该认出 1 处写错、只查 {want_pairs}、没有搭档的 {want_lonely}，"
               f"实际写错的 {bad}，查 {pairs}，没有搭档的 {lonely}")
    # 复查后加（卡 W10 的 A3）：不参加轮流放的 song 要写进 "_solo"，写了才不算「没有搭档」
    xz = [("x", "z"), ("z", "x")]
    # 第二轮复查后改（X4）：每一项连「写在 _solo 里、写对了的」一起核对（最后一个）；加了最后两项
    solos = (("y 写在 _solo 里：不算没有搭档", {"_pairs": [["x", "z"]], "_solo": ["y"]}, s3, (xz, 0, [], ["y"])),
             ("_pairs 是空的、三首都写在 _solo 里：都不算", {"_pairs": [], "_solo": ["x", "y", "z"]}, s3, ([], 0, [], s3)),
             ("_solo 是空的：y 照样算没有搭档", {"_pairs": [["x", "z"]], "_solo": []}, s3, (xz, 0, ["y"], [])),
             ("_solo 不是列表", {"_pairs": [["x", "z"]], "_solo": "y"}, s3, (xz, 1, ["y"], [])),
             ("_solo 里的名字不是字符串", {"_pairs": [["x", "z"]], "_solo": [1]}, s3, (xz, 1, ["y"], [])),
             ("_solo 里的名字不是这份计划里的 song", {"_pairs": [["x", "z"]], "_solo": ["w"]}, s3, (xz, 1, ["y"], [])),
             ("_solo 里的名字又写在一对里", {"_pairs": [["x", "z"]], "_solo": ["y", "x"]}, s3, (xz, 1, [], ["y"])),
             ("_solo 里同一个名字写了两遍", {"_pairs": [["x", "z"]], "_solo": ["y", "y"]}, s3, (xz, 1, [], ["y"])),
             ("写了 _solo 却没写 _pairs（两两都查，算一处写错）", {"_solo": ["y"]}, ["x", "y"], ([("x", "y"), ("y", "x")], 1, [], [])),
             ("计划里只有一首 song、_pairs 是空的：没有搭档可言，不算", {"_pairs": []}, ["x"], ([], 0, [], [])),
             ("计划里只有一首 song、_pairs 不是列表：算一处写错，不另外算没有搭档", {"_pairs": "x"}, ["x"], ([], 1, [], [])),
             ("_pairs 不是列表、y 写在 _solo 里：y 不算没有着落（另外两首算）", {"_pairs": "x,z", "_solo": ["y"]}, s3, ([], 1, ["x", "z"], ["y"])),
             ("计划里只有一首 song、_pairs 是空的、它写在 _solo 里：照样记下来", {"_pairs": [], "_solo": ["x"]}, ["x"], ([], 0, [], ["x"])))
    for name, plan, songs_, (want_pairs, want_bad, want_lonely, want_solo) in solos:
        pairs, bad, lonely, solo = got(plan, songs_)
        record(pairs == want_pairs and len(bad) == want_bad and lonely == want_lonely and solo == want_solo,
               f"_solo：{name} → 应该查 {want_pairs}、{want_bad} 处写错、没有搭档的 {want_lonely}、写在 _solo 里的 {want_solo}，"
               f"实际查 {pairs}，写错的 {bad}，没有搭档的 {lonely}，写在 _solo 里的 {solo}")

    # 第二轮复查后加（Y2、Y3、Y7、X3）：0.5 这一段从 main() 里挪成了 check_pairs，这里拿假计划直接测它打印出来的每一行。
    # 「写错」和「没有着落」各自单独出现时，合起来的那一行都要 FAIL（原来只有两样一起出现的用例，拿掉一半看不出来）。
    def rows_of(plan: dict, songs: list | None = None) -> tuple:
        """（要查的方向, 合起来那一行的 (结果, 量到的文字) 列表, {song: 它自己那一行的结果}, 0.5 一共几行）"""
        rep = rv.Report(quiet=True)
        pairs = rv.check_pairs(rep, plan, s3 if songs is None else songs)
        rows = [r for r in rep.rows if r["id"] == "0.5"]
        return (pairs, [(r["status"], r["measured"]) for r in rows if r["track"] == "all"],
                {r["track"]: r["status"] for r in rows if r["track"] != "all"}, len(rows))

    def tail_of(text: str, mark: str) -> str:
        """text 里 mark 后面那一截（到下一个分号为止）"""
        return text.split(mark, 1)[1].split("；", 1)[0] if mark in text else ""

    pairs, whole, each, count = rows_of(two)
    record(pairs == got(two)[0] and whole == [("PASS", "2 对：x↔y、x↔z")] and each == {} and count == 1,
           f"check_pairs：写对了（x↔y、x↔z）→ 合起来一行 PASS、写着是哪两对，没有别的行，实际 {whole}，{each}")
    pairs, whole, each, count = rows_of({"_pairs": [["x", "y"], ["y", "z"], ["z", "w"]]})
    record(len(pairs) == 4 and len(whole) == 1 and whole[0][0] == "FAIL" and "'w'" in tail_of(whole[0][1], "写错的：")
           and "没有着落的 song" not in whole[0][1] and each == {} and count == 1,
           f"check_pairs：只有写错（多写了一对不存在的，三首歌各自都有搭档）→ 合起来那一行 FAIL、点出写错的那一对，"
           f"没有单首歌的行，写对的两对照查，实际 {whole}，{each}，查 {pairs}")
    pairs, whole, each, count = rows_of(one)
    record(len(whole) == 1 and whole[0][0] == "FAIL" and tail_of(whole[0][1], "没有着落的 song：") == "y"
           and "写错的" not in whole[0][1] and each == {"y": "FAIL"} and count == 2,
           f"check_pairs：只有没着落（只写了 x↔z）→ 合起来那一行 FAIL、点名 y，y 自己一行 FAIL，实际 {whole}，{each}")
    pairs, whole, each, count = rows_of({"_pairs": [["w", "x"]]})
    record(pairs == [] and len(whole) == 1 and whole[0][0] == "FAIL" and "'w'" in tail_of(whole[0][1], "写错的：")
           and tail_of(whole[0][1], "没有着落的 song：") == "x、y、z" and each == {"x": "FAIL", "y": "FAIL", "z": "FAIL"} and count == 4,
           f"check_pairs：写错、没着落两样都有 → 合起来那一行 FAIL，两样都写着，三首歌各一行 FAIL，实际 {whole}，{each}")
    pairs, whole, each, count = rows_of({"_pairs": [["x", "z"]], "_solo": ["y"]})
    record(pairs == xz and len(whole) == 1 and whole[0][0] == "PASS" and tail_of(whole[0][1], "写明不参加轮流放的（_solo）：") == "y"
           and each == {"y": "INFO"} and count == 2,
           f"check_pairs：y 写在 _solo 里 → 合起来那一行 PASS、写着 y 不参加轮流放，y 自己一行 INFO（不是 FAIL），实际 {whole}，{each}")
    for songs_, want_n in ((["x", "y"], 2), (s3, 6)):
        pairs, whole, each, count = rows_of({"_solo": ["y"]}, songs_)
        record(len(pairs) == want_n and len(whole) == 1 and whole[0][0] == "FAIL"
               and whole[0][1].startswith(f"没写 _pairs：song 两两都查（{want_n} 个方向）") and "对：" not in whole[0][1]
               and "写了 _solo 却没写 _pairs" in tail_of(whole[0][1], "写错的：") and each == {} and count == 1,
               f"check_pairs：{len(songs_)} 首 song、写了 _solo 没写 _pairs → 0.5 FAIL，照样两两都查（{want_n} 个方向），"
               f"那一行不再列「N 对」，实际 {whole}，查 {len(pairs)} 个方向")
    pairs, whole, each, count = rows_of({})
    record(len(pairs) == 6 and count == 0, f"check_pairs：没写 _pairs 也没写 _solo 的老计划 → 两两都查，不打印 0.5，实际查 {len(pairs)} 个方向、0.5 有 {count} 行")
    pairs, whole, each, count = rows_of({"_pairs": []}, ["x", "y"])
    record(pairs == [] and [s for s, _ in whole] == ["FAIL"] and each == {"x": "FAIL", "y": "FAIL"},
           f"check_pairs：正好两首 song、_pairs 是空的 → 0.5 FAIL，两首各一行 FAIL，实际 {whole}，{each}")
    pairs, whole, each, count = rows_of({"_pairs": [], "_solo": ["x"]}, ["x"])
    record(pairs == [] and [s for s, _ in whole] == ["PASS"] and each == {"x": "INFO"},
           f"check_pairs：只有一首 song、它写在 _solo 里 → 0.5 PASS，它自己一行 INFO，实际 {whole}，{each}")
    # 复查后加（卡 W10 的 A6）：换歌方向的编号不重复（原来超过 26 个以后都叫 6z）
    ids = [rv.handoff_id(i) for i in range(1, 761)]
    record(ids[:4] == ["6a", "6b", "6c", "6d"] and ids[25] == "6z" and ids[26:28] == ["6aa", "6ab"] and ids[701] == "6zz"
           and ids[702] == "6aaa" and len(set(ids)) == len(ids),
           f"换歌方向的编号：前四个 {ids[:4]}，第 26、27、28 个 {ids[25:28]}，第 702、703 个 {ids[701:703]}，"
           f"760 个里不重复的有 {len(set(ids))} 个")
    songs = [k for k in plan_all if not k.startswith("_") and plan_all[k]["mode"] == "song"]
    pairs, bad, lonely, _solo = rv.handoff_pairs(plan_all, songs)
    record(not bad, f"现在的计划：_pairs 没有写错的地方（会轮流放的 {[f'{x}↔{y}' for x, y in pairs[::2]]}"
           + (f"，没有搭档的 {lonely}" if lonely else "") + f"），实际写错的 {bad}")


def main() -> int:
    plan_all = json.loads(v.PLAN_PATH.read_text(encoding="utf-8"))
    meta_all = json.loads(v.META_PATH.read_text(encoding="utf-8"))
    ffmpeg = v.find_ffmpeg()
    with tempfile.TemporaryDirectory(prefix="suno_selftest_") as tmp:
        run_part("A", part_loop, plan_all, meta_all, Path(tmp), ffmpeg)
        run_part("A2", part_fade, plan_all, meta_all)
        run_part("B", part_pulse, plan_all, meta_all)
        run_part("C、D", part_handoff, plan_all, meta_all, Path(tmp), ffmpeg)
        run_part("F", part_short_xfade, plan_all, meta_all)
        run_part("G", part_pairs, plan_all)
        if "--quick" not in sys.argv:
            run_part("E", part_meta, plan_all, meta_all, Path(tmp))
            run_part("E2", part_source, plan_all, meta_all, Path(tmp))
        else:
            print("\n---- E、E2. 跳过（--quick）", flush=True)
    bad = results.count(False)
    print(f"\n自测：{len(results)} 项，{bad} 项没达到预期", flush=True)
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main())
