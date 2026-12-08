"""从信号上核对 Suno 的几首曲子剪得对不对（小克听不见声音，只能量）。

用法（用系统 Python，不要加 -I）：
    python music_src/suno/verify/run_verify.py                  # 全部检查，逐条打印 PASS / FAIL
    python music_src/suno/verify/run_verify.py --write-report   # 顺便把结果表格写进报告的自动生成段

读的东西（只读，不改）：
    music_src/suno/edit_plan.json            每首怎么剪（剪辑点都从这里读，脚本里不写死）
    public/samples/music_suno_meta.json      播放器用的长度、换歌时间、循环点
    music_src/out/suno/<key>_src.wav         原曲（计划里写了 "source" 的，读 source 那一首的原曲）
    music_src/out/suno/<key>.wav             剪好的无损版
    public/samples/music_suno_<key>.mp3      样张页用的 MP3
MP3 解码出来的临时 WAV 放在系统临时文件夹，跑完就删，不放进仓库。

退出码：有任何一条 FAIL 就不是 0。WARN 和 INFO 不算失败。
"""
from __future__ import annotations

import argparse
import hashlib
import json
import sys
import tempfile
import traceback
from pathlib import Path

import numpy as np
from scipy import signal

sys.path.insert(0, str(Path(__file__).resolve().parent))
import vlib as v  # noqa: E402

SR = v.SR
REPORT_PATH = v.SUNO_OUT / "verify_signal.md"
AUTO_BEGIN = "<!-- AUTO:BEGIN（这一段由 run_verify.py --write-report 自动生成，不要手改） -->"
AUTO_END = "<!-- AUTO:END -->"

# 小节线是原曲本身的性质（之前量好的，见 music_src/out/suno/reconcile_report.md 第 2.5 节），不是剪辑点。
# anchor = 第一条小节线在原曲里的秒数，bar = 一小节多少秒。title 的速度不恒定，没有固定的格子。
GRID = {
    "biz_a": {"anchor": 0.03, "bar": 2.4000},
    "biz_b": {"anchor": 0.50, "bar": 2.3759},
    # biz_c（小克 2026-12-08 加）：两位分析员各自量的，见 music_src/out/suno/song_c/ 里两份报告。
    # 一位量到第一条小节线 0.5634 秒、一小节 2.30700 秒，另一位 0.567 秒（±0.01）、2.30698 秒：
    # 到全曲最后一条小节线（第 52 条）两位差 2.4 毫秒（120.5276 对 120.5300 秒）。
    "biz_c": {"anchor": 0.563, "bar": 2.3070},
    "rest": {"anchor": 1.765, "bar": 2.66665},
    "title": {"anchor": None, "bar": 3.2000},
}

# ---- 门槛（任务书给的）----
D_MAX_MS = 60            # 解码器可能偏多少毫秒
D_STEP_MS = 5
SEAM_EXACT_S = 0.19      # 接缝两边至少这么多秒要一模一样（0.25 - 0.06）
XFADE_DIP_DB = 3.0       # 过渡段里音量凹下去或鼓起来超过这么多就算有问题
HANDOFF_MS = 20.0        # 换歌时正拍落点的误差
MIX_PEAK_DB = -1.0       # 两首叠在一起时的峰值上限
SILENCE_DB = -45.0
SILENCE_MAX_S = 1.2
JUMP_DB = 12.0
LUFS_TOL = 0.4
MP3_TP_MAX = -1.0
MP3_LEN_TOL_S = 0.060
ONSET_AFTER_MS = 15.0
# ---- 门槛（我自己定的，理由写在各项检查旁边）----
LSB_TOL = 0.52           # 四舍五入最多差 0.5 个量化台阶，再留一点点余量
GAIN_TOL_DB = 0.006      # meta 里的增益只留两位小数
# ---- 第三轮修检查工具时加的（2026-12-07，理由见各项检查旁边的「第三轮」注释）----
PULSE_WARN_MAX_MS = 2 * HANDOFF_MS   # 9.6：没有固定格子的曲子，读数超过门槛但不到这个数才降成 WARN，再大照样 FAIL
TAIL_EXTRA_S = 0.2       # 6.5：留气口时，上一首的「收尾」只认它最后（fade_out + 这么多）秒
FADE_STEP_MAX_DB = 30.0  # 6.5：收尾时相邻两个 100 毫秒之间最多降这么多，才算正常的淡出
                         #      （现在两首量到 19.6 / 6.9 dB；硬砍成静音是 55 dB 以上）
ENTRY_WINDOW_S = 0.5     # 6.5：留气口时，下一首「从静音里进来」只认它开头这么多秒
ENTRY_QUIET_DB = SILENCE_DB   # 6.5：下一首文件最开头 5 毫秒的峰值要低于这个数，才算「从静音里进来」
TINY_OVERLAP_S = 0.1     # 6.1：重叠比这还短，多半是想留气口却算错了一点，报错时加一句提示
# ---- 第三轮复查之后加的（2026-12-07，理由见各项检查旁边的「复查后」注释）----
NOMINAL_BAR_TOL = 1.0 / 16   # 9.1：没有固定格子的循环曲，循环一圈离整数个名义小节最多差这么多小节
FADE_SHAPE_TOL = 0.02    # 2.2：量出来的淡入淡出系数（0～1）和剪辑脚本用的半余弦曲线最多差这么多
                         #      （成品量到最多 0.003；淡出走到一半突然轻 1 dB 是 0.054，换成直线淡出是 0.105）
# ---- 第四轮加的（2026-12-08，过渡短到等于「一刀切」时改查 5.7～5.10；理由和试验数据见 check_xfade_short 旁边的注释）----
SHORT_XFADE_S = 0.1      # 5：循环前的交叉过渡短于这么多秒就走「短过渡」分支（50 毫秒一帧放不下两帧，5.1～5.6 量不了）
SHORT_QUIET_PASS_DB = 10.0   # 5.7：旧的一路在接点比循环体平常的音量轻这么多 dB 以上，算「已经轻下来了」
SHORT_QUIET_FAIL_DB = 6.0    # 5.7：轻不到这么多 dB 就是在响的地方一刀切，FAIL；两者之间记 WARN
SHORT_ONSET_RISE_DB = 3.0    # 5.8、5.9：起音强度曲线上的峰，音量要真的抬起来这么多 dB，才算「弹出了一个音」
SHORT_ONSET_CLEAR = 2.0      # 5.8：强度到这个数算「明显的起音」（和 5.5 用的是同一个数）
SHORT_ONSET_BIG_RISE_DB = 6.0   # 5.8：强度不到 2、但音量一下子抬了这么多 dB 以上的，也算「明显的起音」（响的合奏里强度读不高）
SHORT_ONSET_TOL_MS = 3.0     # 5.8、5.9：起音检测器的误差余量（和 9.3 的 -3 毫秒是同一个数）
SHORT_FLAM_MS = (15.0, 80.0)   # 5.8：明显的起音在接点之前这么多毫秒里，就是「刚弹出来就被切掉」（和 5.5 认「双音」的范围一样）
SHORT_NEAR_MS = (15.0, 50.0)   # 5.9：新的一路的起音不在 -3～+15 毫秒里，但在接点前 15 毫秒～后 50 毫秒里，算「偏了一点」，记 WARN
SHORT_COVER_DB = 6.0         # 5.9：新的一路在接点之后比被切掉的余音响这么多 dB 以上，才算「盖得住」
SHORT_BUMP_FAIL_DB = 10.0    # 5.9：新的一路没有起音、却比旧的响这么多 dB 以上，就是凭空多出一个起音，FAIL
                             #      收尾加：没有起音、比旧的轻这么多 dB 以上，是余音被掐进更安静的地方，也 FAIL
# ---- 第四轮收尾加的（2026-12-08，逐条处理复查发现 R4A-01～R4A-07；理由见各处的「收尾」注释）----
DEFAULT_SEAM_PAD_S = 0.25    # 计划、meta 里没写 seam_pad 时的值（和剪辑脚本的 SEAM_PAD 是同一个数）
SHORT_XFADE_HARD_S = 0.001   # 2.3：短过渡不到这么多秒（包括 0）就等于硬切，FAIL（这套检查量淡入淡出最细用的就是 1 毫秒的窗）
SHORT_XFADE_MIN_S = 0.005    # 2.3：短过渡不到这么多秒的没有试验过（第四轮的标定从 5 毫秒起），记 WARN
# ---- 第五轮加的（2026-12-08，营业曲 C 进来以后；理由见 original_jump 旁边的注释）----
OWN_MATCH_DB = 1.0           # 6.5：成品里这两个 100 毫秒的音量，和「原曲 × 增益」同一处各差不到这么多 dB，才算「原曲本来的起伏」
                             #      （营业曲 C 那一处量到差 0.1 dB，三首成品整首扫下来最多差 0.4 dB；
                             #       自测里对得上的最大差 0.9 dB、对不上的最小差 1.2 dB，把这个数夹在中间）
OWN_FALL_EXTRA_S = 2.0       # 6.5：放行「原曲本来的起伏」之前，要在这一首自己的声音里找有没有突然变轻的地方。找的范围是
                             #      6.5 看的那 12 秒（换歌点前后各 6 秒），两头再各多看这么多秒（见 check_handoff 的 (c)）


# ================================================================ 记录结果

class Report:
    def __init__(self, quiet: bool = False) -> None:
        self.rows = []
        self.notes = []          # 报告里要附上的长一点的内容（音量曲线等）
        self.quiet = quiet       # 自测时不打印每一行

    def _add(self, status: str, cid: str, track: str, what: str, measured: str, threshold: str) -> None:
        self.rows.append({"status": status, "id": cid, "track": track, "what": what,
                          "measured": measured, "threshold": threshold})
        if self.quiet:
            return
        thr = f"  [门槛 {threshold}]" if threshold else ""
        print(f"{status:<4} {cid:<5} {track:<12} {what}: {measured}{thr}", flush=True)

    def check(self, cid: str, track: str, what: str, measured: str, threshold: str, ok: bool) -> bool:
        self._add("PASS" if ok else "FAIL", cid, track, what, measured, threshold)
        return bool(ok)

    def warn(self, cid: str, track: str, what: str, measured: str, threshold: str = "") -> None:
        self._add("WARN", cid, track, what, measured, threshold)

    def info(self, cid: str, track: str, what: str, measured: str) -> None:
        self._add("INFO", cid, track, what, measured, "")

    def note(self, title: str, body: str) -> None:
        self.notes.append((title, body))

    def count(self, status: str) -> int:
        return sum(1 for r in self.rows if r["status"] == status)


# ================================================================ 从计划推出「文件里每一段是什么」

def song_out_time(t: float, segments: list) -> float:
    """原曲里的时间 → 剪好以后的时间（和 build_suno.py 的 src_to_out 一样的规则，这里独立再写一遍）"""
    pos = 0.0
    for i, (a, b) in enumerate(segments):
        if t <= b or i == len(segments) - 1:
            return pos + (t - a)
        pos += b - a
    raise ValueError("segments 是空的")


def layout(plan: dict, meta: dict) -> dict:
    """按计划推出：剪好的文件里，哪些段是原样照抄的（copies），哪些段是动过的（edits）。

    copies: [(out0, out1, src0)]         文件 [out0, out1) = 原曲 [src0, ...) × 增益
    edits:  [{name, o0, o1, kind, ...}]  淡入、淡出、交叉过渡、尾巴
    """
    copies, edits = [], []
    if plan["mode"] == "song":
        segs = plan["segments"]
        m = v.n(plan.get("xfade", 0.08))
        pos = 0
        for i, (a, b) in enumerate(segs):
            ln = v.n(b) - v.n(a)
            o0, o1 = pos, pos + ln
            c1 = o1
            if i < len(segs) - 1:      # 这一段的结尾和下一段开头之前的声音做交叉过渡
                edits.append({"name": f"splice{i + 1}", "kind": "xfade", "o0": o1 - m, "o1": o1,
                              "out_src": v.n(b) - m, "in_src": v.n(segs[i + 1][0]) - m})
                c1 = o1 - m
            copies.append((o0, c1, v.n(a)))
            pos = o1
        total = pos
        fi, fo = v.n(plan.get("fade_in", 0.0)), v.n(plan.get("fade_out", 0.0))
        if fi:
            edits.append({"name": "fade_in", "kind": "fade_in", "o0": 0, "o1": fi, "src": v.n(segs[0][0])})
        if fo:
            last_a, last_b = segs[-1]
            edits.append({"name": "fade_out", "kind": "fade_out", "o0": total - fo, "o1": total,
                          "src": v.n(last_b) - fo})
    else:
        start, t0, t1 = plan["start"], plan["loop_start"], plan["loop_end"]
        m, p = v.n(plan.get("xfade", 0.5)), v.n(meta.get("seam_pad", 0.25))
        length = v.n(t1) - v.n(start)                 # 循环终点在文件里的位置（采样点）
        total = v.n(meta["duration"])
        copies.append((0, length - p - m, v.n(start)))
        copies.append((length - p, length + p, v.n(t0) - p))
        edits.append({"name": "loop_xfade", "kind": "xfade", "o0": length - p - m, "o1": length - p,
                      "out_src": v.n(t1) - p - m, "in_src": v.n(t0) - p - m})
        edits.append({"name": "tail_fade", "kind": "fade_out", "o0": length + p, "o1": total,
                      "src": v.n(t0) + p})
        fi = v.n(plan.get("fade_in", 0.0))
        if fi:
            edits.append({"name": "fade_in", "kind": "fade_in", "o0": 0, "o1": fi, "src": v.n(start)})
    # 淡入淡出盖住的地方，从「原样照抄」里扣掉
    for e in edits:
        if e["kind"] == "xfade":
            continue
        trimmed = []
        for o0, o1, s0 in copies:
            if e["o1"] <= o0 or e["o0"] >= o1:
                trimmed.append((o0, o1, s0))
                continue
            if o0 < e["o0"]:
                trimmed.append((o0, e["o0"], s0))
            if e["o1"] < o1:
                trimmed.append((e["o1"], o1, s0 + (e["o1"] - o0)))
        copies = trimmed
    return {"copies": sorted(copies), "edits": sorted(edits, key=lambda e: e["o0"]), "total": total}


def fmt_s(i: int) -> str:
    return f"{i / SR:.4f}"


def grid_of(key: str, plan: dict | None = None) -> dict:
    """这首曲子用哪一份小节格子。收尾加（R4A-07）：原来是 main() 里把原曲的格子抄进 GRID 这张全局的表，
    直接调用检查函数的地方（自测、试验脚本）都得自己再抄一遍，忘了抄，9.1、9.2、9.5、9.6 就悄悄不查了。

    自己登记过的用自己的；没有、而计划里写了 "source" 的，用原曲那一首的（小节线是原曲的性质，
    同一首原曲的另一种剪法，格子不变）。都没有就返回空字典：调用的地方要明说「查不了」，不能什么都不打印。
    """
    if key in GRID:
        return GRID[key]
    return GRID.get(v.source_key(key, plan), {}) if plan else {}


def handoff_pairs(plan_all: dict, songs: list) -> tuple:
    """哪几首曲子会互相换歌。小克 2026-12-08 加（营业曲 C 进来以后）。

    返回（[(上一首, 下一首), ...]，[写错的地方（文字）, ...]，[没有着落的 song, ...]，[写在 _solo 里、写对了的 song, ...]）。

    原来的做法是「song 模式的曲子两两都查」。只有 A、B 两首时没问题；加了 C 以后，会多查出 B→C、C→B 两个方向，
    可是游戏里从来不这样放（A 的搭档要么是 B、要么是 C），那两个方向的气口是凑巧算出来的数，报 FAIL 或 PASS 都没有意义。
    所以计划里可以写一行 "_pairs"，说清楚哪几对是真的会轮流放的：
        "_pairs": [["biz_a", "biz_b"], ["biz_a", "biz_c"]]
    每一对查两个方向，先 x→y，再 y→x；编号 6a、6b、6c…… 照这个顺序排，所以老的 A↔B 还是 6a、6b。
    没写 "_pairs" 的计划照旧：song 模式的曲子两两都查（顺序也和原来一样）。
    写错的（不是两个名字、名字不是这份计划里的 song、自己和自己、同一对写了两遍）不查，由调用的地方报 FAIL（0.5）。

    复查后改（卡 W10 的 A3）：写了 "_pairs" 以后，哪一首 song 不在任何一对里，换歌的检查就查不到它。原来只提醒一句（WARN），
    少写一对、或者写成空列表时，6x 和 7.7 整组不见了，退出码还是 0。现在「没有搭档」由调用的地方报 FAIL，
    除非计划里明说这一首不参加轮流放：
        "_solo": ["名字", ...]
    "_solo" 也要写对：是名字的列表，每个名字是这份计划里的 song，不能同时又写在某一对里，不重复；没写 "_pairs" 时不能单独写。
    计划里只有一首 song 时没有「搭档」可言，不算。

    第二轮复查后改（卡 W10 的 X4）：多返回一样东西，就是写在 _solo 里、写对了的那几首（原来由调用的地方自己倒推，
    只有一首 song 时推不出来）；_pairs 写成了不是列表的东西时，_solo 照样看，写对了的那几首不再被说成「没有着落」。
    """
    if "_pairs" not in plan_all:
        bad = ["写了 _solo 却没写 _pairs（没写 _pairs 时 song 两两都查，_solo 不起作用）"] if "_solo" in plan_all else []
        return [(a, b) for a in songs for b in songs if a != b], bad, [], []
    raw = plan_all["_pairs"]
    pairs, bad, seen = [], [], set()
    if not isinstance(raw, list):
        bad.append(f"_pairs 应该是一个列表，现在是 {type(raw).__name__}")
        raw = []
    for item in raw:
        if not (isinstance(item, list) and len(item) == 2 and all(isinstance(x, str) for x in item)):
            bad.append(f"{item!r} 不是两个曲子的名字")
            continue
        x, y = item
        if x == y:
            bad.append(f"{item!r} 是自己和自己")
        elif x not in songs or y not in songs:
            bad.append(f"{item!r} 里的 {[k for k in item if k not in songs]} 不是这份计划里的 song（或者 meta 里没有它）")
        elif frozenset(item) in seen:
            bad.append(f"{item!r} 这一对写了两遍")
        else:
            seen.add(frozenset(item))
            pairs += [(x, y), (y, x)]
    used = {k for pair in pairs for k in pair}
    solo = []
    if "_solo" in plan_all:
        solo_raw = plan_all["_solo"]
        if not (isinstance(solo_raw, list) and all(isinstance(x, str) for x in solo_raw)):
            bad.append(f"_solo 应该是曲子名字的列表，现在是 {solo_raw!r}")
        else:
            for x in solo_raw:
                if x not in songs:
                    bad.append(f"_solo 里的 {x!r} 不是这份计划里的 song（或者 meta 里没有它）")
                elif x in used:
                    bad.append(f"_solo 里的 {x!r} 又写在 _pairs 的一对里（到底轮不轮流放，只能写一边）")
                elif x in solo:
                    bad.append(f"_solo 里的 {x!r} 写了两遍")
                else:
                    solo.append(x)
    lonely = [k for k in songs if k not in used and k not in solo] if len(songs) >= 2 else []
    return pairs, bad, lonely, solo


def check_pairs(rep: Report, plan_all: dict, songs: list) -> list:
    """0.5：计划里的 _pairs、_solo 写得对不对，每首 song 有没有着落。返回要查的换歌方向 [(上一首, 下一首), ...]。

    复查后改（卡 W10 的 A3）：写了 _pairs 以后，没有搭档的 song 报 FAIL（原来只是 WARN），除非写在 "_solo" 里。
    少写一对、或者把 _pairs 写成空列表时，换歌的检查会整组不见，不能让它悄悄通过。
    还看不住的一种：少写的那一对，两首各自还有别的搭档（比如三首两两都轮流放，只写了两对）。那要和播放器的代码对，
    现在只有试听页在轮流放（A 的搭档是 B 或 C），游戏本体里写轮流放的代码时，_pairs 要重新对一遍。
    第二轮复查后改（卡 W10 的 Y2）：这一段原来写在 main() 里，自测只能整套重跑才碰得到，「写错」和「没有着落」又总是
    一起出现，单独拿掉一半自测不会响。现在挪成一个函数，自测拿假计划直接测。
    没写 _pairs 也没写错的老计划：两两都查，没有什么可核对的，不打印 0.5。
    """
    pairs, bad, lonely, solo = handoff_pairs(plan_all, songs)
    if "_pairs" not in plan_all and not bad:
        return pairs
    if "_pairs" in plan_all:
        listed = f"{len(pairs) // 2} 对：{'、'.join(f'{x}↔{y}' for x, y in pairs[::2]) or '无'}"
    else:                                                  # 第二轮复查后改（X3）：这时方向不是一对一对排的，不能隔一个取一个来列
        listed = f"没写 _pairs：song 两两都查（{len(pairs)} 个方向）"
    rep.check("0.5", "all", "计划里的 _pairs（哪几首会轮流放）写得对，每首 song 都有着落",
              listed
              + (f"；写明不参加轮流放的（_solo）：{'、'.join(solo)}" if solo else "")
              + (f"；写错的：{'；'.join(bad)}" if bad else "")
              + (f"；没有着落的 song：{'、'.join(lonely)}" if lonely else ""),
              "每一对是两首不同的 song，都在计划和 meta 里，不重复；每首 song 要么在某一对里，要么写在 _solo 里",
              not bad and not lonely)
    for k in lonely:
        rep.check("0.5", k, "这首 song 写在 _pairs 的某一对里，或者写在 _solo 里（明说它不参加轮流放）",
                  "都没有：换歌的检查（6、7.7）查不到它", "播放器会让它和别的曲子轮流放，就把那一对补进 _pairs；不会，就写进 _solo",
                  False)
    for k in solo:
        rep.info("0.5", k, "这首 song 写在 _solo 里：不参加轮流放，换歌的检查（6、7.7）不查它", "计划的 _solo 里写明的")
    return pairs


def handoff_id(num: int) -> str:
    """第 num 个换歌方向（从 1 数）的编号：6a、6b …… 6z，再往后是 6aa、6ab ……

    复查后改（卡 W10 的 A6）：原来超过 26 个方向以后全部挤在「6z」上，报告里分不清是哪一对。
    """
    letters, text = "abcdefghijklmnopqrstuvwxyz", ""
    while num > 0:
        num, r = divmod(num - 1, len(letters))
        text = letters[r] + text
    return "6" + text


def heard_join(plan: dict, meta: dict | None = None) -> tuple:
    """循环接回去时「听得出变化的地方」比循环点早多少秒。返回（秒，是不是一刀切）。收尾加（R4A-01）。

    循环点前后各 seam_pad 秒是同一段声音（检查 3 逐点核对过），播放器在循环点跳回去的那一下什么都没发生；
    声音真正换掉的地方是接点 = 过渡做完的地方 = 循环点之前 seam_pad 秒。seam_pad 取 meta 里的
    （检查 1、3 拿它和文件逐点核对过），meta 没给就取计划里的，再没有就是默认的 0.25 秒。
      一刀切（过渡短于 SHORT_XFADE_S，走检查 5 短过渡分支的那种）：返回 seam_pad，也就是在接点上量。
      过渡不短的：返回 seam_pad - 0.25，也就是「接点之后 0.25 秒」。seam_pad 是默认值时这就是循环点本身，
        和以前的量法一模一样（四首老曲子的读数不变）；这种曲子两路叠着响半秒以上，没有哪一个点算「那一下」，
        沿用老的约定。计划里把 seam_pad 写长了，分界也不会跟着循环点跑远。
        （剪辑脚本不许 seam_pad 比 0.25 短；meta 里真写了更短的，这里按 0 算，也就是照旧在循环点上量。）
    这样同一段听到的声音，不管计划里写成「循环点靠近接点、默认 seam_pad」还是「循环点在后面的小节线上、seam_pad 写长」，
    9.3、9.4、9.8、9.5 量的都是同一个地方，读数一样（R4A-01 的例子：同一个接法四种写法，9.5 以前是 WARN / PASS / WARN / PASS）。
    """
    pad = (meta or {}).get("seam_pad", plan.get("seam_pad", DEFAULT_SEAM_PAD_S))
    cut = v.n(plan.get("xfade", 0.5)) < v.n(SHORT_XFADE_S)
    return (pad if cut else max(pad - DEFAULT_SEAM_PAD_S, 0.0)), cut


# ================================================================ 检查 1：照抄的地方真的一模一样

def check_fidelity(rep: Report, key: str, src: np.ndarray, out: np.ndarray, lay: dict, meta: dict) -> float:
    """src、out 是 int16。返回增益（倍数）：量出来的；量出来的逐点对不上、而 meta 的名义倍数对得上时，返回名义倍数。"""
    # 1a 文件有没有被计划完整地解释（没有多出来或少掉的采样点）
    spans = sorted([(o0, o1) for o0, o1, _ in lay["copies"]] + [(e["o0"], e["o1"]) for e in lay["edits"]])
    pos, holes, overlaps = 0, 0, 0
    for o0, o1 in spans:
        if o0 > pos:
            holes += o0 - pos
        overlaps += max(0, min(pos, o1) - o0)
        pos = max(pos, o1)
    ok_len = len(out) == lay["total"] and pos == lay["total"]
    rep.check("1.1", key, "文件长度和计划推出来的一样，每个采样点都有说法",
              f"文件 {len(out)} 点，计划 {lay['total']} 点，没说法的 {holes} 点", "相等，0 点",
              ok_len and holes == 0)
    if overlaps:
        rep.warn("1.1", key, "计划里的淡入淡出和交叉过渡互相重叠", f"{overlaps} 点（{overlaps / SR * 1000:.1f} 毫秒）")

    # 1b 量增益（最小二乘），和 meta 里写的比
    num = den = 0.0
    for o0, o1, s0 in lay["copies"]:
        o = out[o0:o1].astype(np.float64)
        s = src[s0:s0 + (o1 - o0)].astype(np.float64)
        num += float(np.sum(o * s))
        den += float(np.sum(s * s))
    g = num / den
    g_db = v.db(g * 32768.0 / 32767.0)       # build 读的时候除以 32768，写的时候乘 32767
    rep.check("1.2", key, "量出来的增益和 meta 里写的一样", f"{g_db:+.4f} dB（meta {meta['gain_db']:+.2f} dB）",
              f"差 ≤ {GAIN_TOL_DB} dB", g > 0 and abs(g_db - meta["gain_db"]) <= GAIN_TOL_DB)

    # 1c 照抄的地方逐点比
    def compare(scale: float) -> tuple:
        """照抄的部分和「原曲 × scale」逐点比：返回（超出的点数，最大差）"""
        worst_, bad_ = 0.0, 0
        for o0, o1, s0 in lay["copies"]:
            d = np.abs(out[o0:o1].astype(np.float64) - src[s0:s0 + (o1 - o0)].astype(np.float64) * scale)
            worst_ = max(worst_, float(d.max()) if d.size else 0.0)
            bad_ += int((d.max(axis=1) > LSB_TOL).sum()) if d.size else 0
        return bad_, worst_

    n_all = sum(o1 - o0 for o0, o1, _ in lay["copies"])
    n_bad, worst = compare(g)
    how = ""
    if n_bad:
        # 第三轮修：最小二乘量出来的倍数对不上时，再按 meta 的增益算出来的名义倍数比一次，取对得上的那个。
        # 增益正好是 0 dB 时，实际倍数是 32767/32768（build 读的时候除以 32768、写的时候乘 32767）：
        # 绝对值小于 16384 的采样点四舍五入以后和原曲一模一样，会把最小二乘带偏到几乎正好是 1，
        # 响的采样点就差出将近一个台阶，以前会平白报 FAIL。两个候选都是「原曲 × 一个固定的数」，
        # 只要有一个固定的数能让每个点都对上，这一项要证明的事就成立；这个数和 meta 对不对得上由 1.2 管。
        g_nom = 10 ** (meta["gain_db"] / 20) * 32767.0 / 32768.0
        bad_nom, worst_nom = compare(g_nom)
        how = (f"；按量出来的倍数 {g:.8f} 比：最大差 {worst:.3f}、超出 {n_bad} 点，"
               f"按 meta 增益的名义倍数 {g_nom:.8f} 比：最大差 {worst_nom:.3f}、超出 {bad_nom} 点")
        if (bad_nom, worst_nom) < (n_bad, worst):
            g, n_bad, worst = g_nom, bad_nom, worst_nom
            how += "，取名义倍数"
        else:
            how += "，取量出来的倍数"
    rep.check("1.3", key, "照抄的部分 = 原曲 × 增益（逐个采样点）",
              f"共 {n_all} 点（{n_all / SR:.2f} 秒），最大差 {worst:.3f} 个量化台阶，超出的 {n_bad} 点{how}",
              f"≤ {LSB_TOL} 台阶，0 点", n_bad == 0)

    # 1d 动过的地方：实际和「原样」不一样的范围，要正好落在计划的范围里
    for e in lay["edits"]:
        s0 = e["src"] if e["kind"] != "xfade" else e["out_src"]
        o = out[e["o0"]:e["o1"]].astype(np.float64)
        s = src[s0:s0 + len(o)].astype(np.float64)
        diff = np.flatnonzero(np.abs(o - s * g).max(axis=1) > LSB_TOL)
        if len(diff):
            span = f"实际不同的范围 {fmt_s(e['o0'] + diff[0])}～{fmt_s(e['o0'] + diff[-1] + 1)} 秒，{len(diff)} 点"
        else:
            span = "和原样完全相同（这一段原曲本来就是静音？）"
        rep.info("1.4", key, f"动过的段 {e['name']}（计划 {fmt_s(e['o0'])}～{fmt_s(e['o1'])} 秒）", span)

    # 1e 左右声道没对调、没反相
    o0, o1, s0 = max(lay["copies"], key=lambda c: c[1] - c[0])
    k = min(o1 - o0, 30 * SR)
    o = out[o0:o0 + k].astype(np.float64)
    s = src[s0:s0 + k].astype(np.float64)

    def cc(a: np.ndarray, b: np.ndarray) -> float:
        return float(np.sum(a * b) / max(np.sqrt(np.sum(a * a) * np.sum(b * b)), 1e-9))

    straight = min(cc(o[:, 0], s[:, 0]), cc(o[:, 1], s[:, 1]))
    swapped = max(cc(o[:, 0], s[:, 1]), cc(o[:, 1], s[:, 0]))
    gl = np.sum(o[:, 0] * s[:, 0]) / np.sum(s[:, 0] ** 2)
    gr = np.sum(o[:, 1] * s[:, 1]) / np.sum(s[:, 1] ** 2)
    rep.check("10.1", key, "无损版：左右声道没对调、没反相、两边增益一样",
              f"左对左/右对右相关 {straight:.6f}，左对右 {swapped:.3f}，左右增益差 {v.db(gl / gr):+.5f} dB",
              "相关 > 0.9999 且大于对调的，增益差 < 0.001 dB",
              straight > 0.9999 and straight > swapped and abs(v.db(gl / gr)) < 0.001)

    # 1f 加了增益以后有没有削顶
    peak = int(np.abs(out.astype(np.int32)).max())
    n_clip = int((np.abs(out.astype(np.int32)) >= 32767).sum())
    rep.check("10.2", key, "无损版没有削顶", f"采样点峰值 {v.db(peak / 32768.0):.2f} dBFS，顶到头的 {n_clip} 点",
              "0 点", n_clip == 0)
    return g


# ================================================================ 检查 2：头尾和淡入淡出的形状

def fit_weights(out: np.ndarray, inputs: list, win: int, min_rms: float = 20.0) -> tuple:
    """一小窗一小窗地解：out ≈ Σ w_i × inputs_i，求每个窗里的 w。单位是量化台阶。

    返回（窗中心的采样点位置，w 数组 [窗数, 输入个数]，这个窗能不能信）
    """
    count = len(out) // win
    w = np.zeros((count, len(inputs)))
    valid = np.zeros(count, dtype=bool)
    centers = (np.arange(count) + 0.5) * win
    for k in range(count):
        sl = slice(k * win, (k + 1) * win)
        a = np.stack([inp[sl].ravel() for inp in inputs], axis=1)
        b = out[sl].ravel()
        if np.sqrt((a * a).mean(axis=0)).min() < min_rms:
            continue                                       # 太轻，量不准
        if len(inputs) > 1 and np.linalg.cond(a) > 30:
            continue                                       # 两路声音太像，分不开
        sol = np.linalg.lstsq(a, b, rcond=None)[0]
        w[k] = sol
        valid[k] = True
    return centers, w, valid


def fade_curve(kind: str, m: int) -> np.ndarray:
    """剪辑脚本做淡入淡出用的曲线（半个余弦）：m 个采样点各乘多少。照着规则在这里独立再写一遍，不引用 build_suno.py。

    淡入：第 k 个点乘 0.5 - 0.5·cos(π·k/m)，第一个点正好是 0；
    淡出：第 k 个点乘 0.5 + 0.5·cos(π·(k+1)/m)，最后一个点正好是 0。k 从 0 数起。
    """
    k = np.arange(m)
    if kind == "fade_in":
        return 0.5 - 0.5 * np.cos(np.pi * k / m)
    return 0.5 + 0.5 * np.cos(np.pi * (k + 1) / m)


def xfade_weights(a: np.ndarray, b: np.ndarray) -> tuple:
    """剪辑脚本做交叉过渡用的两条曲线：a（旧的一路）渐弱、b（新的一路）渐强，各乘多少。返回（旧的系数，新的系数，r）。
    照着规则在这里独立再写一遍，不引用 build_suno.py（收尾加，给 2.3 的短过渡逐点核对用）。

    第 k 个点：s = 0.5 - 0.5·cos(π·(k+0.5)/m)，新的乘 s、旧的乘 1-s，再一起除以 sqrt(s² + (1-s)² + 2·r·s·(1-s))；
    r = 两路（左右声道平均以后）在这一段里的相关系数，截到 0～1。两路越像，直接相加越容易变响，所以要除这个数。
    """
    m = len(a)
    s = 0.5 - 0.5 * np.cos(np.pi * (np.arange(m) + 0.5) / m)
    am, bm = a.mean(axis=1), b.mean(axis=1)
    den = np.sqrt(np.sum(am * am) * np.sum(bm * bm))
    r = float(np.clip(np.sum(am * bm) / den, 0.0, 1.0)) if den > 0 else 0.0
    norm = np.sqrt(s * s + (1 - s) * (1 - s) + 2 * r * s * (1 - s))
    return (1 - s) / norm, s / norm, r


def check_edges(rep: Report, key: str, src: np.ndarray, out: np.ndarray, lay: dict, g: float) -> None:
    x = out.astype(np.float64) / 32768.0
    m5, m1 = v.n(0.005), v.n(0.001)
    for name, seg, edge, last_ms in (("开头", x[:m5], x[0], x[:m1]), ("结尾", x[-m5:], x[-1], x[-m1:])):
        e_lsb = float(np.abs(edge).max() * 32768)
        peak, level, peak1 = v.db(np.abs(seg).max()), v.db(v.rms(seg)), v.db(np.abs(last_ms).max())
        # 咔哒声来自「突然的台阶」。门槛：最边上的采样点是 0（±1 台阶），所以没有台阶；
        # 5 毫秒的 RMS ≤ -40 dBFS（比音乐本身约 -19 dBFS 低 20 dB 以上）；最靠边的 1 毫秒峰值 ≤ -45 dBFS。
        rep.check("2.1", key, f"无损版{name} 5 毫秒接近静音，最边上没有台阶",
                  f"最边上 {e_lsb:.0f} 台阶；5 毫秒 RMS {level:.1f} dBFS、峰值 {peak:.1f} dBFS；最靠边 1 毫秒峰值 {peak1:.1f} dBFS",
                  "边上 ≤ 1 台阶，RMS ≤ -40 dBFS，1 毫秒峰值 ≤ -45 dBFS",
                  e_lsb <= 1 and level <= -40.0 and peak1 <= -45.0)
    dc = np.abs(x[:m5].mean(axis=0)).max() * 32768
    rep.info("2.1", key, "开头 5 毫秒的直流偏移", f"{dc:.2f} 台阶")

    for e in lay["edits"]:
        o = out[e["o0"]:e["o1"]].astype(np.float64)
        if e["kind"] in ("fade_in", "fade_out"):
            s = src[e["src"]:e["src"] + len(o)].astype(np.float64) * g
            if e["name"] in ("fade_in", "fade_out"):
                # 淡入淡出盖住的那一段原曲本来有多响（很轻 = 只是防咔哒声；响 = 真的在把音乐淡掉）
                rep.info("2.6", key, f"{e['name']} 盖住的那一段原曲本来的音量",
                         f"{len(o) / SR * 1000:.0f} 毫秒，RMS {v.db(v.rms(s) / 32768.0):.1f} dBFS，峰值 {v.db(np.abs(s).max() / 32768.0):.1f} dBFS")
            win = v.n(0.001)
            centers, w, valid = fit_weights(o, [s], win)
            if valid.sum() < 4:
                rep.info("2.2", key, f"{e['name']} 的形状", f"这一段原曲太轻（{v.db(v.rms(s) / 32768):.1f} dBFS），量不出形状")
                continue
            # 复查后加（第三轮复查 M3）：原来只查「单调、两头到位」。淡出中途突然掉一截（比如轻 14 dB，之后照旧淡出）
            # 也是单调的，这里查不出来；它又落在 6.5「上一首收尾」的豁免里（每 100 毫秒降不超过 30 dB 就算正常），
            # 整套检查不报。现在把量出来的每一个 1 毫秒窗和剪辑脚本用的半余弦曲线逐个比。
            # 期望值不是直接取窗中心的半余弦值，而是窗里每个采样点的半余弦值按原曲在那个点的能量加权平均：
            # 最小二乘量出来的本来就是这个数。这样很短的淡入（十几毫秒，一个窗里曲线就变不少）也不会平白差出一截。
            # 门槛 FADE_SHAPE_TOL 是看了数据以后定的（r3_fade_shape_probe.py）：四首成品最多差 0.003
            # （原曲很轻的窗，四舍五入到整数台阶的误差最多约 0.005）；淡出走到一半突然轻 0.5 / 1 / 3 dB 分别是
            # 0.028 / 0.054 / 0.146，突然轻 14 dB 是 0.56 以上，换成直线淡出是 0.105，淡出短 10% 是 0.096。
            count = len(o) // win
            energy = np.sum(np.square(s[:count * win]), axis=1).reshape(count, win)
            curve = fade_curve(e["kind"], len(o))[:count * win].reshape(count, win)
            want = np.sum(energy * curve, axis=1) / np.maximum(energy.sum(axis=1), 1e-12)
            dev = np.where(valid, np.abs(w[:, 0] - want), 0.0)
            k_dev = int(np.argmax(dev))
            shape_dev, shape_at = float(dev[k_dev]), float(centers[k_dev] / SR * 1000)
            w, where = w[valid, 0], centers[valid] / len(o)       # where：在这段淡入淡出里的位置（0～1）
            steps = np.diff(w)
            rising = e["kind"] == "fade_in"
            back = float(max(0.0, (-steps).max() if rising else steps.max()))
            ok = back <= 0.01 and w.min() >= -0.01 and w.max() <= 1.01 and shape_dev <= FADE_SHAPE_TOL
            ends = []
            # 两头到不到位：只有原曲在那一头够响、量得到的时候才判
            if where[0] <= 0.15:
                ok = ok and (w[0] <= 0.15 if rising else w[0] >= 0.9)
                ends.append(f"开头 {w[0]:.3f}")
            else:
                ends.append("开头量不到（原曲太轻）")
            if where[-1] >= 0.85:
                ok = ok and (w[-1] >= 0.9 if rising else w[-1] <= 0.15)
                ends.append(f"结尾 {w[-1]:.3f}")
            else:
                ends.append("结尾量不到（原曲太轻）")
            rep.check("2.2", key, f"{e['name']} 的音量曲线是单调的（{'只升不降' if rising else '只降不升'}），形状就是剪辑脚本用的半余弦曲线",
                      f"{len(w)}/{len(valid)} 个 1 毫秒窗可用，{'，'.join(ends)}，最大逆向 {back:.4f}，范围 {w.min():.3f}～{w.max():.3f}；"
                      f"和半余弦曲线最多差 {shape_dev:.4f}（在这一段的第 {shape_at:.1f} 毫秒）",
                      "逆向 ≤ 0.01，全程在 -0.01～1.01 之间，量得到的两头到位（低 ≤ 0.15，高 ≥ 0.9）；"
                      f"每个量得到的 1 毫秒窗和半余弦曲线差 ≤ {FADE_SHAPE_TOL}", ok)
        else:
            a = src[e["out_src"]:e["out_src"] + len(o)].astype(np.float64) * g
            b = src[e["in_src"]:e["in_src"] + len(o)].astype(np.float64) * g
            if len(o) < v.n(SHORT_XFADE_S):
                # 收尾加（R4A-03、R4A-04）：短过渡（短于 0.1 秒）不用下面按 5 毫秒一窗的量法，改成逐个采样点核对。
                # 下面的量法要 6 个 5 毫秒的窗才量得出两条曲线：过渡不到 30 毫秒时一定是 WARN「量不出来」，2.4 跳过，
                #   也就是没有任何一项核实「过渡真的做了」。实测：成品别的不变、过渡写成 0（硬切），整套一条 FAIL 都没有，
                #   唯一的 WARN 就是这条「量不出来」，和过渡 20 毫秒的成品一模一样（10.4 读 16.5 倍，全曲最大 27.0 倍，拦不住）。
                # 30～60 毫秒时反过来：2.4 用 5 毫秒一个的系数连成折线去重建，半余弦曲线在这么短的过渡里弯得太快，
                #   重建后剩下 -30～-37 dB，过不了 40 dB 的线：剪辑脚本原样做出来的过渡被判 FAIL（70 毫秒以上才过）。
                # 逐点核对：这一段应该正好等于「旧的一路 × 渐弱 + 新的一路 × 渐强」，两条曲线照剪辑脚本的规则在 xfade_weights 里
                #   独立再算一遍（和 2.2 拿半余弦曲线逐窗比是同一个思路）。照计划做出来的，每个点只差四舍五入的半个台阶
                #   （成品 960 点最大差 0.499；0.5 毫秒～99 毫秒的都一样）；硬切冒充过渡、换成直线过渡、混进别的东西，都差出几十上百个台阶。
                #   不依赖剪辑脚本曲线的量法（一小窗一小窗解两个系数）在这么短的过渡上做不到：1 毫秒的窗里两路波形几乎都是直线，分不开。
                #   代价：剪辑脚本哪天换了交叉过渡的算法，xfade_weights 要跟着改，否则这里会报错（这是有意的，2.2 也一样）。
                # 过渡太短：不到 1 毫秒（包括 0）就是硬切，FAIL；1～5 毫秒记 WARN（第四轮的试验从 5 毫秒起，更短的没有人试过，也没人听过）。
                # 没查的：只核对「是不是照这个算法做的」，算法本身做出来的音量曲线好不好不在这里判（短过渡由 5.10 看空档）。
                # 这条规则对所有短于 0.1 秒的交叉过渡都生效，包括 song 模式里段和段之间的过渡（默认 0.08 秒；现在的计划里没有这种过渡）。
                what = (f"{e['name']}（短过渡，逐点核对）：过渡段的每个采样点 = 旧的一路 × 渐弱 + 新的一路 × 渐强"
                        "（剪辑脚本的交叉过渡算法），而且过渡没有短到等于硬切")
                limit = (f"每个点差 ≤ {LSB_TOL} 台阶；过渡不到 {SHORT_XFADE_HARD_S * 1000:g} 毫秒（包括 0）FAIL，"
                         f"不到 {SHORT_XFADE_MIN_S * 1000:g} 毫秒记 WARN（没有试验过这么短的）")
                if len(o):
                    wa, wb, r = xfade_weights(a, b)
                    d = np.abs(o - (a * wa[:, None] + b * wb[:, None])).max(axis=1)
                    n_bad = int((d > LSB_TOL).sum())
                    text = (f"过渡 {len(o) / SR * 1000:g} 毫秒（{len(o)} 点）：最大差 {float(d.max()):.3f} 个量化台阶，超出的 {n_bad} 点；"
                            f"旧的系数 {wa[0]:.3f}→{wa[-1]:.3f}，新的 {wb[0]:.3f}→{wb[-1]:.3f}（两路的相关系数取 {r:.2f}）")
                    if len(o) < v.n(SHORT_XFADE_HARD_S):
                        text += f"；过渡不到 {SHORT_XFADE_HARD_S * 1000:g} 毫秒，等于硬切"
                else:
                    n_bad, text = 0, "计划里的过渡长度是 0：旧的一路直接硬切到新的一路，一个采样点都没有过渡"
                if n_bad or len(o) < v.n(SHORT_XFADE_HARD_S):
                    rep.check("2.3", key, what, text, limit, False)
                elif len(o) < v.n(SHORT_XFADE_MIN_S):
                    rep.warn("2.3", key, what + "：过渡是照算法做的，但这么短，接近硬切，要用耳朵确认", text, limit)
                else:
                    rep.check("2.3", key, what, text, limit, True)
                rep.info("2.4", key, f"{e['name']} 里只有这两路声音，没有别的东西混进来：不适用（短过渡）",
                         "2.3 已经逐个采样点核对过：混进别的东西，2.3 就对不上")
                continue
            win = v.n(0.005)
            centers, w, valid = fit_weights(o, [a, b], win)
            if valid.sum() < 6:
                rep.warn("2.3", key, f"{e['name']} 的两条音量曲线", "两路声音太像或太轻，量不出来")
                continue
            wa, wb, c = w[valid, 0], w[valid, 1], centers[valid]
            back_a, back_b = float(max(0.0, np.diff(wa).max())), float(max(0.0, (-np.diff(wb)).max()))
            rep.check("2.3", key, f"{e['name']}：旧的只降不升、新的只升不降，两头到位",
                      f"旧 {wa[0]:.3f}→{wa[-1]:.3f}（最大逆向 {back_a:.4f}），新 {wb[0]:.3f}→{wb[-1]:.3f}（最大逆向 {back_b:.4f}），"
                      f"{int(valid.sum())}/{len(valid)} 个 5 毫秒窗可用",
                      "逆向 ≤ 0.02；旧的从 ≥ 0.95 到 ≤ 0.05，新的从 ≤ 0.05 到 ≥ 0.95",
                      back_a <= 0.02 and back_b <= 0.02 and wa[0] >= 0.95 and wa[-1] <= 0.05
                      and wb[0] <= 0.05 and wb[-1] >= 0.95)
            # 用量出来的两条曲线重建这一段，看剩下多少「解释不了的声音」
            idx = np.arange(len(o))
            ia, ib = np.interp(idx, c, wa), np.interp(idx, c, wb)
            resid = o - (a * ia[:, None] + b * ib[:, None])
            r_db = v.db(v.rms(resid)) - v.db(v.rms(o))
            rep.check("2.4", key, f"{e['name']} 里只有这两路声音，没有别的东西混进来",
                      f"重建后剩下的比这一段低 {-r_db:.1f} dB；两条曲线相加 {np.min(wa + wb):.3f}～{np.max(wa + wb):.3f}",
                      "≥ 40 dB", r_db <= -40.0)


# ================================================================ 检查 8：说明文件和实际文件对不对得上

def check_metadata(rep: Report, key: str, plan: dict, meta: dict, out_len: int, dec_len: int, dec_raw_len: int,
                   ffprobe: str) -> dict:
    wav_path = v.SUNO_OUT / f"{key}.wav"
    mp3_path = v.PUBLIC / meta["file"]
    head = v.wav_header(wav_path)
    rep.check("8.1", key, "无损版格式", f"{head.get('sample_rate')} Hz，{head.get('channels')} 声道，{head.get('bits')} 位",
              "48000 Hz，2 声道，16 位",
              head.get("sample_rate") == SR and head.get("channels") == 2 and head.get("bits") == 16)
    rep.check("8.2", key, "meta 的 duration = 无损版的长度", f"meta {meta['duration']} 秒，文件 {out_len / SR:.5f} 秒",
              "差不到半个毫秒", abs(meta["duration"] - out_len / SR) < 0.0005)
    rep.check("8.3", key, "MP3 解码后的长度 = duration（ffmpeg 默认解码）",
              f"{dec_len / SR:.5f} 秒，比无损版多 {dec_len - out_len} 点", f"差 ≤ {MP3_LEN_TOL_S * 1000:.0f} 毫秒",
              abs(dec_len / SR - meta["duration"]) <= MP3_LEN_TOL_S)
    size = mp3_path.stat().st_size
    digest = hashlib.sha1(mp3_path.read_bytes()).hexdigest()[:8]
    rep.check("8.4", key, "meta 的 bytes 和 hash 与 MP3 文件一致",
              f"{size} 字节（meta {meta['bytes']}），hash {digest}（meta {meta['hash']}）", "相等",
              size == meta["bytes"] and digest == meta["hash"])
    kbps = size * 8 / meta["duration"] / 1000
    rep.info("8.4", key, "MP3 大小", f"{size / 1e6:.2f} MB，折合 {kbps:.1f} kbps")

    lame = v.mp3_lame_info(mp3_path)
    probe = v.ffprobe_info(ffprobe, mp3_path)
    has_tag = lame.get("tag") in ("Xing", "Info") and "enc_delay" in lame
    rep.check("8.5", key, "MP3 文件头里有 Xing/Info 和编码器延迟信息",
              f"{lame.get('tag')} 标签，编码器 {lame.get('encoder')!r}，开头垫 {lame.get('enc_delay')} 点、结尾垫 {lame.get('enc_padding')} 点，"
              f"{lame.get('sample_rate')} Hz {lame.get('channel_mode')}，ID3 {lame.get('id3_bytes')} 字节",
              "有", has_tag)
    rep.check("8.6", key, "MP3 是 48000 Hz 双声道（ffprobe）",
              f"{probe.get('stream.sample_rate')} Hz，{probe.get('stream.channels')} 声道，{probe.get('stream.codec_name')}，"
              f"start_time {probe.get('stream.start_time')} 秒，start_pts {probe.get('stream.start_pts')}",
              "48000 Hz，2 声道", probe.get("stream.sample_rate") == str(SR) and probe.get("stream.channels") == "2")
    rep.info("8.7", key, "ffmpeg 有没有去掉编码器在开头垫的声音",
             f"默认解码 {dec_len} 点（无损版 {out_len} 点）；不去掉的话 {dec_raw_len} 点，多 {dec_raw_len - out_len} 点"
             f"（= {(dec_raw_len - out_len) / SR * 1000:.1f} 毫秒）")

    if plan["mode"] == "loop":
        ls, le = meta["loop_start"], meta["loop_end"]
        fs, fe = ls * SR, le * SR                # 和浏览器里 JavaScript 的算法一样（双精度浮点）
        exact = fs == np.floor(fs) and fe == np.floor(fe)
        near = abs(fs - round(fs)) < 1e-6 and abs(fe - round(fe)) < 1e-6
        rep.check("8.8", key, "loop_start、loop_end 乘 48000 是整数",
                  f"{fs!r}、{fe!r}（离整数 {abs(fs - round(fs)):.2e}、{abs(fe - round(fe)):.2e}）",
                  "离整数 < 1e-6", near)
        if near and not exact:
            rep.info("8.8", key, "浮点误差", "乘出来不是严格的整数（差在第 10 位小数以后），浏览器会走「插值」的读法，但结果和整数一样")
        want_len = v.n(plan["loop_end"]) - v.n(plan["loop_start"])
        got_len = round(fe) - round(fs)
        want_ls = v.n(plan["loop_start"]) - v.n(plan["start"])
        rep.check("8.9", key, "循环一圈的长度 = 计划里原曲上的距离；循环起点位置也对",
                  f"meta {got_len} 点（{got_len / SR:.4f} 秒），计划 {want_len} 点；起点 meta {round(fs)}，计划 {want_ls}",
                  "相等", got_len == want_len and round(fs) == want_ls)
        margin = dec_len / SR - le
        rep.check("8.10", key, "循环终点后面还有声音（解码偏了也不会读到文件外面）",
                  f"终点后面还有 {margin:.3f} 秒", f"≥ seam_pad（{meta.get('seam_pad', 0.25)} 秒）",
                  margin >= meta.get("seam_pad", 0.25))
        f44s, f44e = ls * 44100, le * 44100
        both = abs(f44s - round(f44s)) < 1e-6 and abs(f44e - round(f44e)) < 1e-6
        text = f"×44100 = {f44s:.1f}、{f44e:.1f}"
        if both:
            rep.info("8.11", key, "万一浏览器用 44.1 kHz：循环点还是不是整数", text + "，是整数，没影响")
        else:
            rep.warn("8.11", key, "万一浏览器用 44.1 kHz：循环点不是整数",
                     text + "，浏览器会改用插值读法，高音会随圈数忽明忽暗一点（播放器已经指定 48 kHz，只有退回默认值时才会碰到）")
    else:
        segs = plan["segments"]
        lead, hand = song_out_time(plan["downbeat"], segs), song_out_time(plan["handoff_at"], segs)
        rep.check("8.8", key, "lead_in、handoff 和计划推出来的一样",
                  f"lead_in {meta['lead_in']}（计划 {lead:.4f}），handoff {meta['handoff']}（计划 {hand:.4f}）",
                  "差不到半个毫秒", abs(meta["lead_in"] - lead) < 0.0005 and abs(meta["handoff"] - hand) < 0.0005)
        rep.info("8.9", key, "handoff 和文件长度的关系",
                 f"handoff 比文件结尾{'晚' if meta['handoff'] >= meta['duration'] else '早'} "
                 f"{abs(meta['handoff'] - meta['duration']) * 1000:.0f} 毫秒")
    return {"lame": lame, "probe": probe}


# ================================================================ 检查 3：循环接缝（无损版）

def d_list() -> list:
    """要试的解码偏移（毫秒）"""
    return list(range(-D_MAX_MS, D_MAX_MS + 1, D_STEP_MS))


def loop_points(meta: dict) -> tuple:
    return int(round(meta["loop_start"] * SR)), int(round(meta["loop_end"] * SR))


def check_loop_lossless(rep: Report, key: str, src: np.ndarray, out: np.ndarray, plan: dict, meta: dict,
                        g: float) -> None:
    """模拟播放器：放到 loop_end + d，跳回 loop_start + d。接缝两边要和原曲在循环起点附近「连着放」完全一样。"""
    ls, le = loop_points(meta)
    t0 = v.n(plan["loop_start"])
    need, w = v.n(SEAM_EXACT_S), v.n(1.0)
    min_before, min_after, worst, identical, out_of_file = w, w, 0.0, True, []
    detail = {}
    for ms in d_list():
        nd = int(round(ms * SR / 1000))
        if le + nd > len(out) or ls + nd - w < 0 or t0 + nd - w < 0 or t0 + nd + w > len(src):
            out_of_file.append(ms)
            continue
        before = out[le + nd - w:le + nd].astype(np.float64)       # 跳之前放的
        after = out[ls + nd:ls + nd + w].astype(np.float64)        # 跳之后放的
        eb = np.abs(before - src[t0 + nd - w:t0 + nd].astype(np.float64) * g).max(axis=1)
        ea = np.abs(after - src[t0 + nd:t0 + nd + w].astype(np.float64) * g).max(axis=1)
        bb, ba = np.flatnonzero(eb[::-1] > LSB_TOL), np.flatnonzero(ea > LSB_TOL)
        ext_b, ext_a = (int(bb[0]) if len(bb) else w), (int(ba[0]) if len(ba) else w)
        detail[ms] = (ext_b, ext_a)
        min_before, min_after = min(min_before, ext_b), min(min_after, ext_a)
        worst = max(worst, float(eb[-need:].max()), float(ea[:need].max()))
        identical = identical and np.array_equal(out[le + nd - need:le + nd], out[ls + nd - need:ls + nd])
    shown = "，".join(f"d={ms:+d}：前 {detail[ms][0] / SR:.3f} 秒" for ms in (-D_MAX_MS, 0, D_MAX_MS) if ms in detail)
    rep.check("3.1", key, f"循环接缝两边和原曲连着放一模一样（d = -{D_MAX_MS}～+{D_MAX_MS} 毫秒，每 {D_STEP_MS} 毫秒试一次）",
              f"接缝前至少 {min_before / SR:.3f} 秒、接缝后至少 {min_after / SR:.3f} 秒完全相同（{shown}）；"
              f"±{SEAM_EXACT_S} 秒内最大差 {worst:.3f} 台阶；读到文件外面的 d：{out_of_file or '无'}",
              f"两边各 ≥ {SEAM_EXACT_S} 秒，差 ≤ {LSB_TOL} 台阶",
              min_before >= need and min_after >= need and worst <= LSB_TOL and not out_of_file)
    rep.check("3.2", key, "接缝前 0.19 秒的数据，和文件里循环起点前 0.19 秒的数据逐位相同（所有 d）",
              "相同" if identical else "不同", "相同", identical)

    # 3.3 这个做法到底能容忍多大的偏移：接缝前 20 毫秒还完全相同的 d 的范围
    ok_d = []
    for ms in range(-400, 401, 5):
        nd = int(round(ms * SR / 1000))
        k = v.n(0.02)
        if le + nd > len(out) or le + nd - k < 0:
            continue
        if np.array_equal(out[le + nd - k:le + nd], out[ls + nd - k:ls + nd]):
            ok_d.append(ms)
    lo = hi = 0
    while lo - 5 in ok_d:
        lo -= 5
    while hi + 5 in ok_d:
        hi += 5
    rep.info("3.3", key, "实际能容忍的偏移范围（接缝前 20 毫秒逐位相同）", f"d 从 {lo:+d} 到 {hi:+d} 毫秒")
    # 3.4 尾巴的淡出：d 是正数时会不会被听到
    tail = [e for e in layout(plan, meta)["edits"] if e["name"] == "tail_fade"][0]
    reach = (tail["o0"] - le) / SR
    rep.check("3.4", key, "d 是正数时听不到尾巴的 50 毫秒淡出",
              f"淡出从循环终点之后 {reach:.3f} 秒才开始，d 最大 +{D_MAX_MS / 1000:.2f} 秒，还差 {reach - D_MAX_MS / 1000:.3f} 秒",
              f"淡出开始得比 +{D_MAX_MS} 毫秒晚", reach > D_MAX_MS / 1000)
    # 3.5 循环点差一个采样点会怎样（浏览器取整方式不同时）
    x = out.astype(np.float64) / 32768.0
    m0 = seam_metrics(x, ls, le, 0)
    m1 = seam_metrics(x, ls + 1, le, 0)
    m2 = seam_metrics(x, ls - 1, le, 0)
    worst_slip = max(m1["excess_ratio"], m2["excess_ratio"])
    rep.check("3.5", key, "循环起点差一个采样点时，接缝处多出来的跳动仍然比平常的跳动小",
              f"正好对齐时多出来 {m0['excess_ratio']:.3f} 倍；差一个点时最多 {worst_slip:.3f} 倍（相对附近 2 秒里 99.9% 分位的跳动）",
              "≤ 1 倍", worst_slip <= 1.0)


# ================================================================ 检查 4：循环接缝（MP3 解码以后）

def seam_metrics(x: np.ndarray, ls: int, le: int, nd: int) -> dict:
    """模拟循环一次，量接缝处像不像咔哒声。x 是浮点双声道。

    looped = 实际听到的（放到 le+nd，跳回 ls+nd）；cont = 对照（循环起点附近连着放，没有接缝）。
    """
    w = v.n(1.0)
    looped = np.concatenate([x[le + nd - w:le + nd], x[ls + nd:ls + nd + w]]).astype(np.float64)
    cont = x[ls + nd - w:ls + nd + w].astype(np.float64)
    # (a) 接缝那一下的跳动
    dl = np.abs(np.diff(looped, axis=0))
    p999 = max(float(np.percentile(dl, 99.9)), 1e-9)
    jump = float(dl[w - 1].max())
    excess = float(np.abs(looped[w - 1] - cont[w - 1]).max())     # 比「连着放」多出来的跳动
    # (b) 接缝附近 6 kHz 以上的短时能量（2 毫秒一帧，接缝在一帧的正中间）
    hl, hc = v.highpass_6k(looped), v.highpass_6k(cont)
    f = v.n(0.002)
    half, count = f // 2, int(0.5 / 0.002)

    def frames(h: np.ndarray) -> np.ndarray:
        a = w - half - count * f
        seg = h[a:a + (2 * count + 1) * f]
        return np.sum(np.square(seg).reshape(2 * count + 1, f, -1), axis=(1, 2)) + 1e-14

    el, ec = frames(hl), frames(hc)
    jun = el[count]
    sur = np.delete(el, [count - 1, count, count + 1])
    hf_vs_cont = max(v.pdb(el[k] / ec[k]) for k in (count - 1, count, count + 1))
    # (c) 接缝前 0.19 秒，和「连着放」差多少
    need = v.n(SEAM_EXACT_S)
    res = looped[w - need:w] - cont[w - need:w]
    res_db = v.db(v.rms(res)) - v.db(max(v.rms(cont[w - need:w]), 1e-9))
    # 接缝前最后 2 毫秒里的差（最容易变成咔哒声的地方）
    last = v.db(max(float(np.abs(res[-v.n(0.002):]).max()), 1e-9)) - v.db(p999)
    return {"jump_ratio": jump / p999, "excess_ratio": excess / p999, "p999_db": v.db(p999),
            "hf_vs_median": v.pdb(jun / np.median(sur)), "hf_vs_p95": v.pdb(jun / np.percentile(sur, 95)),
            "hf_vs_max": v.pdb(jun / sur.max()), "hf_vs_cont": hf_vs_cont, "res_db": res_db, "res_last_db": last}


def bad_seam_stats(x: np.ndarray, ls: int, le: int, count: int = 30) -> dict:
    """对照：故意接错。从循环体里随机挑 count 个地方直接跳回循环起点（不做任何过渡），看这些指标读出多少。

    每个指标给出中位数，和「最不像咔哒声的那 10%」的数（如果真的接缝比它还好，说明指标分得开）。
    """
    rng = np.random.default_rng(20261207)          # 固定种子：每次跑结果一样
    rows = []
    for _ in range(count):
        cut = int(rng.integers(ls + 5 * SR, le - 5 * SR))
        rows.append(seam_metrics(x, ls, cut, 0))
    out = {}
    for name in ("excess_ratio", "hf_vs_cont", "res_db"):
        vals = np.array([r[name] for r in rows])
        out[name] = (float(np.median(vals)), float(np.percentile(vals, 10)))
    return out


def measure_offset(wav: np.ndarray, dec: np.ndarray) -> tuple:
    """MP3 解码出来的声音比无损版晚了多少采样点。在开头、中间、结尾各量一次。"""
    size, max_lag = 1 << 17, 4800
    lags, peaks = [], []
    usable = min(len(wav), len(dec)) - size - 2 * max_lag
    for frac in (0.1, 0.5, 0.9):
        a = max_lag + int(usable * frac)
        lag, _ = v.xcorr_lag(wav[a:a + size].mean(axis=1), dec[a:a + size].mean(axis=1), max_lag)
        # 对齐以后再算一次相关系数（这样不同的偏移之间才好比）
        p, q = wav[a:a + size].mean(axis=1), dec[a + lag:a + lag + size].mean(axis=1)
        peaks.append(float(np.sum(p * q) / max(np.sqrt(np.sum(p * p) * np.sum(q * q)), 1e-12)))
        lags.append(lag)
    return lags, peaks


def check_loop_mp3(rep: Report, key: str, out: np.ndarray, dec: np.ndarray, meta: dict, variant: str,
                   cid: str) -> None:
    """out：无损版（int16）；dec：MP3 解码后的浮点。variant：这一种解码方式的名字。"""
    ls, le = loop_points(meta)
    x = out.astype(np.float64) / 32768.0
    lags, peaks = measure_offset(x, dec)
    same = len(set(lags)) == 1
    rep.check(f"{cid}.1", key, f"MP3（{variant}）和无损版的时间偏移，开头/中间/结尾一致（没有越放越偏）",
              f"偏移 {lags} 点（= {lags[1] / SR * 1000:+.2f} 毫秒），相关系数 {min(peaks):.4f}",
              f"三处相同，|偏移| ≤ {D_MAX_MS} 毫秒，相关 > 0.98",
              same and abs(lags[1]) <= D_MAX_MS * SR / 1000 and min(peaks) > 0.98)
    lag = lags[1]
    # MP3 本身的编码误差有多大（接缝附近），当作参照
    need = v.n(SEAM_EXACT_S)
    noise = []
    for center in (ls, le):
        a, b = center - need, center + need
        if a - lag < 0 or b - lag > len(x) or b > len(dec):
            continue
        ref = x[a - lag:b - lag]
        noise.append(v.db(v.rms(dec[a:b] - ref)) - v.db(max(v.rms(ref), 1e-9)))
    noise_db = max(noise) if noise else float("nan")

    rows, skipped = [], []
    for ms in d_list():
        nd = int(round(ms * SR / 1000))
        if le + nd > len(dec) or ls + nd - v.n(1.0) < 0:
            skipped.append(ms)
            continue
        m = seam_metrics(dec, ls, le, nd)
        m["d"] = ms
        rows.append(m)
    if not rows:
        rep.check(f"{cid}.2", key, f"MP3（{variant}）接缝", "一个 d 都试不了", "", False)
        return

    def worst(name: str) -> dict:
        return max(rows, key=lambda r: r[name])

    wa, wj = worst("excess_ratio"), worst("jump_ratio")
    rep.check(f"{cid}.2", key, f"MP3（{variant}）(a) 接缝那一下，比连着放多出来的跳动",
              f"最多 {wa['excess_ratio']:.3f} 倍（d={wa['d']:+d}）；接缝处的跳动本身最多 {wj['jump_ratio']:.2f} 倍（d={wj['d']:+d}）；"
              f"倍数相对附近 2 秒里 99.9% 分位的跳动（约 {wa['p999_db']:.1f} dBFS）；试不了的 d：{skipped or '无'}",
              "多出来的 ≤ 1 倍", wa["excess_ratio"] <= 1.0 and not skipped)
    # (b) 高频能量：比连着放多 3 dB 以上，而且比附近一秒里 95% 的帧都响，才算可疑
    suspicious = [r for r in rows if r["hf_vs_cont"] > 3.0 and r["hf_vs_p95"] > 0.0]
    wc, wp = worst("hf_vs_cont"), worst("hf_vs_p95")
    rep.check(f"{cid}.3", key, f"MP3（{variant}）(b) 接缝处 6 kHz 以上的短时能量（2 毫秒一帧）",
              f"比连着放最多多 {wc['hf_vs_cont']:+.2f} dB（d={wc['d']:+d}）；接缝那一帧比附近一秒的 95% 分位 {wp['hf_vs_p95']:+.1f} dB、"
              f"比最响的一帧 {worst('hf_vs_max')['hf_vs_max']:+.1f} dB（d={wp['d']:+d}）；可疑的 d：{[r['d'] for r in suspicious] or '无'}",
              "没有「比连着放多 3 dB 以上，同时又比附近 95% 的帧都响」的 d", not suspicious)
    wr, wl = worst("res_db"), worst("res_last_db")
    rep.check(f"{cid}.4", key, f"MP3（{variant}）(c) 接缝前 0.19 秒和连着放的差别，不比 MP3 本身的编码误差大多少",
              f"差别比音乐低 {-wr['res_db']:.1f} dB（最差 d={wr['d']:+d}）；MP3 编码误差本身比音乐低 {-noise_db:.1f} dB；"
              f"接缝前最后 2 毫秒里最大的差，是平常跳动的 {10 ** (wl['res_last_db'] / 20):.2f} 倍",
              "差别 ≤ 编码误差 + 6 dB", wr["res_db"] <= noise_db + 6.0)
    bad = bad_seam_stats(dec, ls, le)

    def med(name: str) -> float:
        return float(np.median([r[name] for r in rows]))

    rep.info(f"{cid}.5", key, f"对照（{variant}）：故意接错 30 次（随机位置硬跳回循环起点）时这些指标的读数",
             f"(a) 多出来的跳动：接错时中位 {bad['excess_ratio'][0]:.2f} 倍、最好的 10% 是 {bad['excess_ratio'][1]:.2f} 倍"
             f"（真的接缝：中位 {med('excess_ratio'):.2f} 倍、最差 {wa['excess_ratio']:.2f} 倍）；"
             f"(b) 高频比连着放：接错时中位 {bad['hf_vs_cont'][0]:+.1f} dB（真的接缝：中位 {med('hf_vs_cont'):+.1f} dB、最差 {wc['hf_vs_cont']:+.1f} dB）；"
             f"(c) 差别比音乐：接错时中位 {bad['res_db'][0]:+.1f} dB、最好的 10% 是 {bad['res_db'][1]:+.1f} dB"
             f"（真的接缝：中位 {med('res_db'):+.1f} dB、最差 {wr['res_db']:+.1f} dB）")


# ================================================================ 检查 5：循环前的那段交叉过渡

def third_octave_bands() -> list:
    centers = [63 * 2 ** (k / 3) for k in range(0, 25)]            # 63 Hz ～ 16 kHz
    return [(c / 2 ** (1 / 6), c * 2 ** (1 / 6), c) for c in centers]


def check_xfade(rep: Report, key: str, src: np.ndarray, out: np.ndarray, lay: dict, meta: dict, g: float) -> None:
    e = [e for e in lay["edits"] if e["name"] == "loop_xfade"][0]
    if e["o1"] - e["o0"] < v.n(SHORT_XFADE_S):
        # 第四轮加（2026-12-08）：过渡短于 0.1 秒（等于「一刀切」）时，下面 5.1～5.6 的量法用不上，改走短过渡分支（5.7～5.10）。
        # 过渡 ≥ 0.1 秒的曲子不进这里，下面的代码一行没动，结果和以前完全一样。
        check_xfade_short(rep, key, src, out, e, meta, g)
        return
    ls, le = loop_points(meta)
    x = out.astype(np.float64) / 32768.0
    heard = np.concatenate([x[:le], x[ls:ls + 2 * SR]])           # 听到的样子：穿过接缝接回循环起点
    m = e["o1"] - e["o0"]
    step = v.n(0.05)
    k_in = m // step
    a0 = e["o0"] - 20 * step
    lv = v.level_frames(heard[a0:a0 + (40 + k_in) * step], 0.05)
    before, inside, after = lv[:20], lv[20:20 + k_in], lv[20 + k_in:]
    a = src[e["out_src"]:e["out_src"] + m].astype(np.float64) * g / 32768.0     # 原来的结尾（渐弱的那一路）
    b = src[e["in_src"]:e["in_src"] + m].astype(np.float64) * g / 32768.0       # 循环起点之前的声音（渐强的那一路）
    la, lb = v.level_frames(a, 0.05), v.level_frames(b, 0.05)
    around = np.concatenate([before, after])
    # 5.1 字面上的检查：过渡段里每 50 毫秒的音量，有没有比前后各 1 秒里最低的还低 3 dB、或比最高的还高 3 dB
    dip_lit, bump_lit = float(around.min() - inside.min()), float(inside.max() - around.max())
    rep.check("5.1", key, "过渡段的音量（每 50 毫秒）没有比前后各 1 秒凹下去或鼓起来",
              f"过渡段 {inside.min():.1f}～{inside.max():.1f} dBFS（中位 {np.median(inside):.1f}）；"
              f"前 1 秒 {before.min():.1f}～{before.max():.1f}（中位 {np.median(before):.1f}）；"
              f"后 1 秒 {after.min():.1f}～{after.max():.1f}（中位 {np.median(after):.1f}）；"
              f"比前后最低处低 {max(dip_lit, 0):.1f} dB，比最高处高 {max(bump_lit, 0):.1f} dB",
              f"都 ≤ {XFADE_DIP_DB} dB", dip_lit <= XFADE_DIP_DB and bump_lit <= XFADE_DIP_DB)
    # 5.2 和两路输入比：混出来的音量不该比两路里轻的那路还轻 3 dB（抵消），或比响的那路还响 3 dB（叠加）
    dip_in, bump_in = np.minimum(la, lb) - inside, inside - np.maximum(la, lb)
    kd, kb = int(np.argmax(dip_in)), int(np.argmax(bump_in))
    rep.check("5.2", key, "过渡段的音量落在两路输入之间（没有互相抵消，也没有叠加变响）",
              f"最多比轻的一路低 {max(float(dip_in[kd]), 0):.1f} dB（过渡第 {kd * 50} 毫秒），"
              f"最多比响的一路高 {max(float(bump_in[kb]), 0):.1f} dB（第 {kb * 50} 毫秒）",
              f"都 ≤ {XFADE_DIP_DB} dB", float(dip_in.max()) <= XFADE_DIP_DB and float(bump_in.max()) <= XFADE_DIP_DB)
    rep.note(f"{key}：过渡段前后的音量曲线（每 50 毫秒一个，dBFS）",
             "前 1 秒：" + " ".join(f"{q:.1f}" for q in before) + "\n\n"
             "过渡段（听到的）：" + " ".join(f"{q:.1f}" for q in inside) + "\n\n"
             "过渡段，旧的一路（原曲结尾，没淡出时）：" + " ".join(f"{q:.1f}" for q in la) + "\n\n"
             "过渡段，新的一路（循环起点之前，没淡入时）：" + " ".join(f"{q:.1f}" for q in lb) + "\n\n"
             "后 1 秒（过渡完 → 接缝 → 循环起点之后）：" + " ".join(f"{q:.1f}" for q in after))

    # 5.3 两路声音像不像（太像又错开一点点，就会出现梳状滤波）
    am, bm = a.mean(axis=1), b.mean(axis=1)
    r0 = float(np.sum(am * bm) / max(np.sqrt(np.sum(am * am) * np.sum(bm * bm)), 1e-12))
    max_lag = v.n(0.03)
    size = 1 << int(np.ceil(np.log2(2 * m)))
    cc = np.fft.irfft(np.fft.rfft(bm, size) * np.conj(np.fft.rfft(am, size)), size)
    vals = np.concatenate([cc[-max_lag:], cc[:max_lag + 1]]) / max(np.sqrt(np.sum(am * am) * np.sum(bm * bm)), 1e-12)
    kk = int(np.argmax(np.abs(vals)))
    rep.check("5.3", key, "两路输入不是「同一个声音错开一点点」（否则会有梳状滤波）",
              f"不错开时相关 {r0:+.3f}；错开 ±30 毫秒以内最大相关 {vals[kk]:+.3f}（错开 {(kk - max_lag) / SR * 1000:+.2f} 毫秒）",
              "|相关| ≤ 0.5", abs(float(vals[kk])) <= 0.5)

    # 5.4 频谱：混出来的每个频段，和「两路各自加权后的能量相加」比
    o = x[e["o0"]:e["o1"]]
    centers, wts, valid = fit_weights(o * 32768.0, [a * 32768.0, b * 32768.0], v.n(0.005))
    if valid.sum() < 6:
        rep.warn("5.4", key, "过渡段的频谱", "两条音量曲线量不出来，没法比")
        return
    idx = np.arange(m)
    wa_, wb_ = np.interp(idx, centers[valid], wts[valid, 0]), np.interp(idx, centers[valid], wts[valid, 1])
    win = signal.windows.hann(m)[:, None]
    freqs = np.fft.rfftfreq(m, 1 / SR)

    def spec(sig: np.ndarray) -> np.ndarray:
        return np.sum(np.abs(np.fft.rfft(sig * win, axis=0)) ** 2, axis=1)

    pr, pa, pb = spec(o), spec(a * wa_[:, None]), spec(b * wb_[:, None])
    bands = []
    for lo, hi, c in third_octave_bands():
        sel = (freqs >= lo) & (freqs < hi)
        if sel.sum() < 2:
            continue
        bands.append((c, float(pr[sel].sum()), float(pa[sel].sum() + pb[sel].sum())))
    top = max(q[1] for q in bands)
    # 「够响的频段」：能量在最响频段的 -30 dB 以内（更轻的频段即使被抵消也听不出）
    loud = [(c, v.pdb(er / max(ei, 1e-30)), v.pdb(max(er, ei) / top)) for c, er, ei in bands
            if er >= top * 1e-3 or ei >= top * 1e-3]
    lo_band, hi_band = min(loud, key=lambda q: q[1]), max(loud, key=lambda q: q[1])
    total = v.pdb(sum(q[1] for q in bands) / sum(q[2] for q in bands))
    worst = max(-lo_band[1], hi_band[1])
    text = (f"整体 {total:+.2f} dB；够响的 {len(loud)} 个频段里最低 {lo_band[1]:+.1f} dB（{lo_band[0]:.0f} Hz，"
            f"这个频段比最响的频段低 {-lo_band[2]:.0f} dB），最高 {hi_band[1]:+.1f} dB（{hi_band[0]:.0f} Hz）")
    what = "过渡段的频谱：每个 1/3 倍频程和「两路能量相加」差不多（没有哪个频段被抵消掉）"
    # 门槛：±3 dB 以内算正常；3～6 dB 之间记 WARN（两段相似的长音碰巧反相就会这样，需要用耳朵确认）；
    # 整段过渡平均下来少了 6 dB 以上（两路在这个频段大半反相）才算 FAIL。6 dB 这条线是我看到数据以后定的。
    if worst <= XFADE_DIP_DB:
        rep.check("5.4", key, what, text, f"每个频段都在 ±{XFADE_DIP_DB} dB 以内", True)
    elif worst <= 6.0:
        rep.warn("5.4", key, what, text, f"±{XFADE_DIP_DB} dB 以内算正常，超过 6 dB 算 FAIL")
    else:
        rep.check("5.4", key, what, text, "±6 dB 以内", False)
    rep.note(f"{key}：过渡段各频段（1/3 倍频程）相对「两路能量相加」的差（dB）",
             " ".join(f"{c:.0f}Hz:{d:+.1f}" for c, d, _ in loud))

    # 5.5 两路里的起音有没有错开（两边都还听得见的时候，同一个音前后响两次 = 「双音」）
    ctx = v.n(0.3)
    na = v.novelty(src[e["out_src"] - ctx:e["out_src"] + m + ctx].astype(np.float64) * g / 32768.0)[ctx:ctx + m]
    nb = v.novelty(src[e["in_src"] - ctx:e["in_src"] + m + ctx].astype(np.float64) * g / 32768.0)[ctx:ctx + m]
    pa_, _ = signal.find_peaks(na, height=2.0, distance=v.n(0.04))
    pb_, _ = signal.find_peaks(nb, height=2.0, distance=v.n(0.04))
    pairs, flams = [], []
    for i in pa_:
        for j in pb_:
            gap = (j - i) / SR * 1000
            if abs(gap) <= 80.0:
                wi, wj = float(wa_[i]), float(wb_[j])
                pairs.append(f"过渡第 {i / SR * 1000:.0f} 毫秒：新的比旧的{'晚' if gap > 0 else '早'} {abs(gap):.0f} 毫秒（这时旧的音量系数 {wi:.2f}、新的 {wj:.2f}）")
                if abs(gap) > 15.0 and min(wi, wj) >= 0.3:
                    flams.append(pairs[-1])
    text = f"旧的一路有 {len(pa_)} 个明显的起音，新的一路有 {len(pb_)} 个；前后 80 毫秒内成对的：{'；'.join(pairs) or '无'}"
    what = "过渡段里两路的起音没有错开成「双音」（错开 15～80 毫秒，而且两路都还有三成以上音量）"
    if flams:
        rep.warn("5.5", key, what, text, "没有这样的一对")
    else:
        rep.check("5.5", key, what, text, "没有这样的一对", True)

    # 5.6 两路的音有没有相冲（差半音）
    ca, cb = v.chroma(a), v.chroma(b)
    top_a = [k for k in np.argsort(ca)[::-1] if ca[k] >= 0.10]
    top_b = [k for k in np.argsort(cb)[::-1] if cb[k] >= 0.10]
    clash = [(v.NOTE_NAMES[i], v.NOTE_NAMES[j]) for i in top_a for j in top_b if (i - j) % 12 in (1, 11)]
    text = (f"旧的一路主要的音：{'、'.join(f'{v.NOTE_NAMES[k]} {ca[k] * 100:.0f}%' for k in top_a)}；"
            f"新的一路：{'、'.join(f'{v.NOTE_NAMES[k]} {cb[k] * 100:.0f}%' for k in top_b)}；差半音的：{clash or '无'}")
    what = "过渡段里两路的主要音（各占 10% 以上能量的音名）没有差半音的"
    if clash:
        rep.warn("5.6", key, what, text, "无")
    else:
        rep.check("5.6", key, what, text, "无", True)
    if worst > XFADE_DIP_DB:
        # 最差的那个频段，随时间看（每 50 毫秒）
        c = lo_band[0] if -lo_band[1] >= hi_band[1] else hi_band[0]
        sos = signal.butter(4, (c / 2 ** (1 / 6), c * 2 ** (1 / 6)), btype="bandpass", fs=SR, output="sos")
        pad = v.n(0.5)
        heard_full = np.concatenate([x[e["o0"] - pad:le], x[ls:ls + pad]])      # 过渡段前后各带一点，滤波才不会有边缘效应
        y = signal.sosfiltfilt(sos, heard_full, axis=0)[pad:pad + m]
        lo_ = v.level_frames(y, 0.05)
        ya = signal.sosfiltfilt(sos, src[e["out_src"] - pad:e["out_src"] + m + pad].astype(np.float64) * g / 32768.0,
                                axis=0)[pad:pad + m] * wa_[:, None]
        yb = signal.sosfiltfilt(sos, src[e["in_src"] - pad:e["in_src"] + m + pad].astype(np.float64) * g / 32768.0,
                                axis=0)[pad:pad + m] * wb_[:, None]
        expect = 10 * np.log10(10 ** (v.level_frames(ya, 0.05) / 10) + 10 ** (v.level_frames(yb, 0.05) / 10))
        dev = lo_ - expect
        k = int(np.argmin(dev)) if -lo_band[1] >= hi_band[1] else int(np.argmax(dev))
        broadband = v.db(v.rms(o))
        rep.info("5.4", key, f"{c:.0f} Hz 这个频段随时间的变化",
                 f"偏差最大的 50 毫秒在过渡第 {k * 50} 毫秒：{dev[k]:+.1f} dB；偏差超过 3 dB 的时间共 {int((np.abs(dev) > 3).sum()) * 50} 毫秒；"
                 f"这个频段这时的音量 {lo_[k]:.1f} dBFS，整段过渡的总音量 {broadband:.1f} dBFS")
        rep.note(f"{key}：{c:.0f} Hz 频段在过渡段里每 50 毫秒相对「两路能量相加」的差（dB）",
                 " ".join(f"{q:+.1f}" for q in dev))


# ---------------------------------------------------------------- 检查 5 的「短过渡」分支（2026-12-08 第四轮加）
#
# 什么时候走这一支：循环前的交叉过渡短于 SHORT_XFADE_S（0.1 秒）。现在只有 biz_a_loop（过渡 0.02 秒）。
# 这么短的过渡等于「一刀切」：两路声音叠着响的时间只有几十毫秒，5.1～5.6 那一套（按 50 毫秒一帧量过渡段里
# 两路叠在一起会不会抵消、梳状滤波、双音、差半音）既量不了（过渡段放不下两帧；不到 50 毫秒的连一帧都放不下，
# 以前会直接出错：zero-size array），也不是这种接法会出的毛病。
# 一刀切会出的毛病是另外四样，所以改查：
#   5.7  旧的一路在接点已经轻下来了（不是在很响的地方一刀切断）
#   5.8  旧的一路没有「刚弹出来的音」被切掉
#   5.9  新的一路在接点之后紧接着是一个起音，而且比被切掉的余音响（接点藏在起音前面，靠起音盖住）
#   5.10 听到的样子：接点前后的音量曲线；接点那一下有没有「比前后都轻的空档」
# 名词：接点 = 过渡做完的地方（文件里的 e["o1"]，不是循环点；写了 seam_pad 的曲子接点在循环点之前 seam_pad 秒）。
#       旧的一路 = 原曲里本来的结尾，到接点为止被切掉；新的一路 = 循环起点之前接进来的声音，从接点起就是它。
#
# 门槛是拿营业曲 A 的原曲做试验定的：在内存里用 build_suno.render_loop 做出各种剪法，读数见下面各项。
# 试验脚本（都在 music_src/suno/verify_scripts_tmp/）：r4_lab.py（各种剪法的读数和判定）、r4_onset_rise.py（「音量抬升」这个量法的依据）、
# r4_soft.py（往原曲里加轻音、找响处的弱起音，单独试 5.8）、r4_mutants.py（把下面的门槛一个个改松改紧，看自测 F 段抓不抓得到）。
# 每一项的读数、门槛放在哪里、为什么、没查什么，写在 check_xfade_short 里那一项的旁边。
# 门槛只在营业曲 A 这一首上标定过；换一首曲子用短过渡时，先用 r4_lab.py 的做法看一遍读数。

def onsets_with_rise(seg: np.ndarray, min_height: float, min_gap: float) -> list:
    """seg（浮点双声道）里的起音：[(采样点位置, 强度, 音量抬升 dB)]。

    强度 = 起音强度曲线（vlib.novelty）上的峰高。它是比例量，不看绝对音量：安静的余音里一点小起伏也会读出 2 以上，
    所以每个峰再量一个「音量抬升」= 峰之后 20 毫秒的 RMS - 峰之前 30～5 毫秒的 RMS（dB）。真的弹出一个音，音量会抬起来。
    """
    nov = v.novelty(seg)
    pk, pr = signal.find_peaks(nov, height=min_height, distance=v.n(min_gap))
    c = np.concatenate([[0.0], np.cumsum(np.mean(np.square(seg), axis=1))])

    def span_db(a: int, b: int) -> float:
        a, b = max(a, 0), min(b, len(seg))
        return v.pdb((c[b] - c[a]) / (b - a)) if b > a else float("nan")

    return [(int(p), float(h), span_db(int(p), int(p) + v.n(0.02)) - span_db(int(p) - v.n(0.03), int(p) - v.n(0.005)))
            for p, h in zip(pk, pr["peak_heights"])]


def short_xfade_readings(src: np.ndarray, out: np.ndarray, e: dict, meta: dict, g: float) -> dict:
    """过渡短到等于「一刀切」时量的东西。这里只量、不判（判在 check_xfade_short 里），试验脚本也直接调用它。

    src、out 是 int16；e 是 layout() 里 loop_xfade 那一项；g 是增益（倍数）。
    时间都写成「相对接点的毫秒」，负数是接点之前。
    """
    ls, le = loop_points(meta)
    x = out.astype(np.float64) / 32768.0
    m = e["o1"] - e["o0"]
    j = e["o1"]                                           # 接点在文件里的位置
    j_old, j_new = e["out_src"] + m, e["in_src"] + m      # 接点在原曲里的位置：旧的一路、新的一路
    step = v.n(0.05)

    def piece(a: int, b: int) -> np.ndarray:
        """原曲的一段（乘上增益）。超出原曲头尾的部分截掉"""
        return src[max(a, 0):max(min(b, len(src)), 0)].astype(np.float64) * g / 32768.0

    def ms(i: int) -> float:
        return i / SR * 1000.0

    r = {"m": m, "j": j, "j_old": j_old, "j_new": j_new}

    # ---- 循环体平常的音量（每 50 毫秒一帧）
    body = v.level_frames(x[ls:le], 0.05)
    r["body"] = body
    r["body_med"] = float(np.median(body)) if len(body) else float("nan")

    # ---- 5.7 旧的一路在接点有多响：接点前 max(50 毫秒, 过渡长度) 的 RMS。
    #      量的是原曲（out_src 那一段和它之前的一小段），也就是还没被淡出压低时的样子
    win = max(step, m)
    r["old_win_ms"] = ms(win)
    r["old_at"] = v.db(v.rms(piece(j_old - win, j_old)))
    r["old_trend"] = v.level_frames(piece(j_old - 6 * step, j_old), 0.05)       # 接点前 300 毫秒，每 50 毫秒
    r["old_below"] = r["body_med"] - r["old_at"]                                # 比循环体的中位数轻多少 dB
    r["old_louder_pct"] = float((body > r["old_at"]).mean() * 100) if len(body) else float("nan")

    # ---- 5.8 旧的一路在接点前 1 秒到后 0.3 秒里的起音（强度 ≥ 1 的都列出来）。量的是原曲，接点之后本来的声音也在内
    a0 = max(j_old - v.n(1.0), 0)
    r["old_onsets"] = [(ms(p + a0 - j_old), h, up)
                       for p, h, up in onsets_with_rise(piece(a0, j_old + v.n(0.3)), 1.0, 0.04)]     # (时间, 强度, 音量抬升)

    # ---- 5.9 新的一路在接点前后 0.1 秒里的起音（找法和 9.3 一样：前后 12 秒里的峰都找出来，看强度排第几），
    #      以及它自己在接点后、前各 50 毫秒的音量
    b0 = max(j_new - v.n(12.0), 0)
    found = onsets_with_rise(piece(b0, j_new + v.n(12.0)), 0.0, 0.05)
    hs = np.array([q[1] for q in found])
    r["new_onsets"] = [(ms(p + b0 - j_new), h, float((hs < h).mean() * 100), up)
                       for p, h, up in found if abs(p + b0 - j_new) <= v.n(0.1)]     # (时间, 强度, 强度超过百分之几的起音, 音量抬升)
    r["new_after"] = v.db(v.rms(piece(j_new, j_new + step)))
    r["new_before"] = v.db(v.rms(piece(j_new - step, j_new)))
    r["new_below"] = r["body_med"] - r["new_after"]
    r["step"] = r["new_after"] - r["old_at"]              # 接点之后新的一路，比接点之前旧的一路响多少 dB

    # ---- 5.10 听到的样子
    heard = np.concatenate([x[:le], x[ls:ls + 2 * SR]])           # 穿过接点、再穿过循环点接回循环起点
    k0 = min(20, j // step)
    r["heard_50"] = v.level_frames(heard[j - k0 * step:j + 20 * step], 0.05)
    r["heard_50_before"] = k0
    f10 = v.n(0.01)
    k1 = min(10, j // f10)
    r["heard_10"] = v.level_frames(heard[j - k1 * f10:j + 10 * f10], 0.01)
    r["heard_10_before"] = k1
    # 「空档」：从过渡开始到接点后 30 毫秒这一小段里，滑动的 10 毫秒窗（每 1 毫秒挪一次）最轻的地方，
    # 比「过渡开始之前 50 毫秒」和「接点后 30～80 毫秒」这两头里轻的那一头还轻多少 dB（负数 = 没有比两头都轻的地方）
    cum = np.concatenate([[0.0], np.cumsum(np.mean(np.square(heard), axis=1))])
    zone, w, hop = v.n(0.03), f10, v.n(0.001)
    offs = np.arange(-m, zone + 1, hop)

    def gap(q: np.ndarray) -> tuple:
        c = q[:, None] + offs[None, :]
        lv = 10.0 * np.log10(np.maximum((cum[c + w // 2] - cum[c - w // 2]) / w, 1e-20))
        k = np.argmin(lv, axis=1)
        lo = lv[np.arange(len(q)), k]
        before = 10.0 * np.log10(np.maximum((cum[q - m] - cum[q - m - step]) / step, 1e-20))
        after = 10.0 * np.log10(np.maximum((cum[q + zone + step] - cum[q + zone]) / step, 1e-20))
        return np.minimum(before, after) - lo, lo, offs[k], before, after

    d, lo, at, before, after = gap(np.array([j]))
    r["gap_db"], r["gap_low"], r["gap_at_ms"] = float(d[0]), float(lo[0]), ms(int(at[0]))
    r["gap_before"], r["gap_after"] = float(before[0]), float(after[0])
    # 对照：曲子里没动过的地方（循环体里每 25 毫秒取一处，离过渡 0.5 秒以上），同样的量法读出多少。
    # 音乐本身就有「一个音散了、下一个音还没起」的小空档，所以要和它们比，不能只看一个固定的数
    q = np.arange(ls + m + step + w, e["o0"] - v.n(0.5) - zone - step - w, v.n(0.025))
    r["gap_natural"] = gap(q)[0] if len(q) else np.array([])
    return r


def check_xfade_short(rep: Report, key: str, src: np.ndarray, out: np.ndarray, e: dict, meta: dict, g: float) -> None:
    """检查 5 的「短过渡」分支：过渡短到等于一刀切时，不查 5.1～5.6，改查 5.7～5.10（为什么，见上面的说明）"""
    r = short_xfade_readings(src, out, e, meta, g)
    m_ms = r["m"] / SR * 1000.0
    n_xf = "这一首循环前的过渡"

    # ---- 5.0 说明：这是短过渡，没查什么、改查什么（不能悄悄跳过）
    rep.info("5.0", key, f"{n_xf}只有 {m_ms:.0f} 毫秒（短于 {SHORT_XFADE_S * 1000:.0f} 毫秒），等于「一刀切」：5.1～5.6 不查，改查 5.7～5.10",
             f"接点（过渡做完的地方）在文件 {fmt_s(r['j'])} 秒：旧的一路在原曲 {fmt_s(r['j_old'])} 秒被切掉，"
             f"新的一路从原曲 {fmt_s(r['j_new'])} 秒接进来。5.1～5.6 查的是两路声音叠着响的时候会出的毛病，要按 50 毫秒一帧量过渡段，"
             f"这么短一帧都放不下（或只放得下一帧），量不了；两路叠着响也只有这 {m_ms:.0f} 毫秒，而且 5.7 要求旧的一路在这段时间里已经很轻。"
             "一刀切要查的是另外四样：5.7 旧的一路在接点够不够轻，5.8 旧的一路有没有刚弹出来的音被切掉，"
             "5.9 新的一路是不是紧接着一个起音、盖不盖得住，5.10 听到的音量曲线和空档。"
             "过渡是不是照计划做出来的（不是硬切）由 2.3 逐个采样点核对；接点有没有咔哒声由 10.4 查（它的门槛是全曲最尖的那一下，偏松）；"
             "循环点两边一不一样由 3.x、4.x 查，不受过渡长短影响；9.3、9.4、9.8、9.5 这一首也在接点上量，不在循环点上量")
    for cid, name, why in (
            ("5.1", "过渡段的音量（每 50 毫秒）没有比前后各 1 秒凹下去或鼓起来", "过渡段放不下两个 50 毫秒的帧；改由 5.10 按 10 毫秒的窗查接点处有没有空档"),
            ("5.2", "过渡段的音量落在两路输入之间", "同上，量不了；互相抵消出来的空档由 5.10 查，叠加变响没有查"),
            ("5.3", "两路输入不是「同一个声音错开一点点」（梳状滤波）", "两路叠着响的时间太短，量不了也听不出梳状滤波；没有替代的检查"),
            ("5.4", "过渡段的频谱（每个 1/3 倍频程）", "这么短的一段分不出 1/3 倍频程；没有替代的检查"),
            ("5.5", "过渡段里两路的起音没有错开成「双音」", "改由 5.8（旧的一路接点前 80 毫秒里有没有起音）和 5.9（新的一路的起音离接点多远）查"),
            ("5.6", "过渡段里两路的主要音没有差半音的", "这么短的一段量不出音名；没有替代的检查")):
        rep.info(cid, key, f"{name}：不适用（短过渡）", why)

    # ---- 5.7 旧的一路在接点已经轻下来了
    # 量法：原曲里接点之前 max(50 毫秒, 过渡长度) 的 RMS（还没被淡出压低时的样子），和循环体每 50 毫秒一帧的中位数比。
    # 门槛：比中位数轻 ≥ 10 dB 算 PASS；6～10 dB 记 WARN；不到 6 dB FAIL。
    #   10 dB = 功率只有平常的十分之一：这点余音就算没被切、叠在平常音量的音乐上，总音量只多 0.4 dB；
    #    6 dB = 功率是平常的四分之一：叠上去总音量多 1 dB，再响就不能说「已经轻下来了」。
    #   换成这首曲子自己的说法：轻 10 dB 的地方，循环体里约 99% 的帧比它响；轻 6 dB 的地方约 95%。
    #   两条线放在试验读数的空当里：故意切在响处的最高读 3.8，成品和它的各种过渡长短最低读 12.1；6 和 10 把中间这一段分成三份，
    #   中间那一份（6～10 dB）我听不见、拿不准，所以只记 WARN。
    # 试验读数（比中位数轻多少 dB；营业曲 A 循环体的中位数是 -18.5 dBFS）：
    #   成品 13.3（-31.8 dBFS；循环体里 99.7% 的帧比它响）。过渡改成 0.005～0.05 秒不变，0.08 秒 12.6，0.099 秒 12.1 → 都 PASS。
    #   只挪循环终点、新的一路不变（接点仍在某一拍前 5 毫秒）：
    #     故意挑的响处：-12 拍 -0.4，-16 拍 -2.2，-32 拍 -1.3，-48 拍 1.3，-64 拍 2.0，-96 拍 -1.1，+2 拍 3.8 → 都 FAIL；
    #     不响也不轻的地方：-8 拍 5.7，-128 拍 5.8 → FAIL（离 6 dB 这条线只有 0.2～0.3 dB）；-6 拍 6.9，-1 拍 7.4，-2 拍 8.3 → WARN；
    #     轻的地方：-24 拍 10.0，+4 拍 10.0（这两处压线），-3 拍 10.7，-4 拍 11.5，+1 拍 11.8 → PASS。
    #   接点挪到一个真的起音之后约 20、40、60 毫秒（10 个音量抬升 5.5～18 dB 的起音，共 30 种）：-5.2～3.4，全部 FAIL。
    #   seam_pad 改成 0.25（接点落在一下拨弦之后 54 毫秒）：-2.0 → FAIL。
    #   循环体里每个八分音符前 5 毫秒切一刀（512 处）：轻 ≥ 10 dB 的只有 14 处（2.7%），轻 ≥ 6 dB 的 63 处（12.3%），中位数 1.7。
    #   弱参考（盲听 G5，分数主要反映音乐上顺不顺，没有拿来定门槛）：1 分的 13.3；2 分的 11.9；3 分的 12.0 和 8.5；5 分的 6.7；4 分的 -4.3。
    # 没查的：只看总音量，不分频段：总音量够轻、但有一个很低的长音没散，这一项看不出来。
    #   也不看新的一路盖不盖得住：旧的一路不算轻、但被一个很响的起音盖住的接法，这一项照样 FAIL（偏严）。
    below = round(r["old_below"], 1)                      # 按打印出来的一位小数来比，免得出现「写着 10.0 却没过」
    what = "旧的一路在接点已经轻下来了（不是在很响的地方一刀切断）"
    text = (f"原曲里接点前 {r['old_win_ms']:.0f} 毫秒 {r['old_at']:.1f} dBFS，比循环体平常的音量（每 50 毫秒一帧的中位数 "
            f"{r['body_med']:.1f} dBFS）轻 {below:.1f} dB；循环体里 {r['old_louder_pct']:.1f}% 的帧比它响；"
            f"接点前 300 毫秒起每 50 毫秒：{' '.join(f'{q:.1f}' for q in r['old_trend'])}")
    limit = (f"轻 ≥ {SHORT_QUIET_PASS_DB:.0f} dB 算 PASS；{SHORT_QUIET_FAIL_DB:.0f}～{SHORT_QUIET_PASS_DB:.0f} dB 记 WARN（要用耳朵确认）；"
             f"不到 {SHORT_QUIET_FAIL_DB:.0f} dB FAIL")
    if below >= SHORT_QUIET_PASS_DB:
        rep.check("5.7", key, what, text, limit, True)
    elif below >= SHORT_QUIET_FAIL_DB:
        rep.warn("5.7", key, what + "：不算响，也不算轻，要用耳朵确认", text, limit)
    else:
        rep.check("5.7", key, what, text, limit, False)

    # ---- 5.8 旧的一路没有「刚弹出来的音」被切掉
    # 「起音」怎么认：起音强度曲线上的峰，而且音量真的抬起来了（峰之后 20 毫秒比峰之前 30～5 毫秒响 ≥ 3 dB）。
    #   只看强度不行：成品接点前 119 毫秒有一个强度 2.4 的峰，可那里的音量只抬了 0.6 dB，是余音里的小起伏，不是新弹的音。
    #   3 dB 这条线：循环体里强度 1～1.5 的小峰（1037 个）有 95% 抬升不到 2.5 dB；强度 ≥ 3 的峰（83 个）中位数抬 7 dB，
    #   试验里挑的真起音抬 5.5～18 dB，成品接点附近的小起伏抬 -2.9～+0.6 dB（r4_onset_rise.py、r4_lab.py 第 5 段）。
    # 「明显的起音」：强度 ≥ 2（和 5.5 用的是同一个数），或者音量一下子抬了 6 dB 以上。后一条是给响的合奏准备的：
    #   强度是比例量，音乐很满的时候一个真的音可能只读 1.5 上下，但音量抬 6 dB（功率 4 倍）不会是小起伏
    #   （循环体里强度 1～1.5 的 1037 个小峰只有 6 个抬 6 dB 以上，强度 1.5～2 的 561 个里有 26 个）。
    # 判法（峰的时间比接点早不到 3 毫秒的不算「接点之前」：3 毫秒是起音检测器的误差余量，和 9.3 一样）：
    #   FAIL：接点前 15～80 毫秒里有明显的起音。15～80 毫秒是 5.5 认「双音」的范围：
    #         这个音刚弹出来就被切掉，紧跟着新的一路的起音，听起来是磕绊的两下。
    #   WARN：明显的起音在接点前 3～15 毫秒（它的头落在过渡里，被压低了，和新的起音并成一下，多半听不出，要用耳朵确认）；
    #         或者接点前 3～80 毫秒里有弱一些的起音（强度 1～2，音量抬升 3～6 dB）。
    #   PASS：都没有。80 毫秒以前弹的音如果还很响，由 5.7 管（那时接点前 50 毫秒的音量下不来）。
    # 试验读数：成品最后一个明显的起音在接点前 293 毫秒（强度 6.3，抬 13.8 dB），之后的 4 个小峰（强度 1.5～2.5）抬升都不到 1 dB → PASS。
    #   接点挪到真起音（10 个，强度 2.4～7.5，音量抬升 5.5～18 dB）之后约 20、40、60 毫秒：30 种全部 FAIL；
    #     之后约 5、10 毫秒：20 种全部 WARN；之后约 90、120 毫秒：这一项不再报，由 5.7 接手（20 种里 18 种 FAIL、2 种 WARN）。
    #   seam_pad 改成 0.25（接点落在旧的一路一下拨弦之后 54 毫秒，强度 7.5，抬 17.5 dB）：FAIL。
    #   循环终点 +2 拍（接点前有一个刚起的音）：FAIL。
    #   响的合奏里强度不到 2 的真起音（r4_soft.py real，12 个，强度 1.2～1.8，音量抬升 4.0～10.0 dB），接点放在它之后 40 毫秒：
    #     抬 6 dB 以上的 3 个 → FAIL，其余 9 个 → WARN（这 12 种 5.7 都 FAIL，读 -4.3～2.2）。
    #   往原曲里旧的一路接点前 40 毫秒加一个很轻的合成敲击声（r4_soft.py；1 毫秒起音、8 毫秒衰减）：
    #     -28 dBFS 时强度 7.7、抬 4.6 dB → FAIL，而 5.7 还是 PASS（轻 10.1 dB）：5.7 看不出来的，这一项看得出来。
    #     -31 dBFS 时抬 3.0 dB（压线，没报），-34 dBFS 时抬 1.8 dB（比余音还轻），这一项不报。
    # 没查的：音量抬不到 3 dB 的起音这一项认不出来。两种情况：
    #   (1) 混在很满的合奏里（试验里有两个强度 3.8、2.4 的只抬 1.9、1.4 dB）：切在它们之后 5～120 毫秒的 14 种，这一项都 PASS，
    #       5.7 都 FAIL（那种地方本来就响，读 -1.9～2.6）；
    #   (2) 比余音还轻的敲击声（上面 -31、-34 dBFS 的例子）：5.7 也 PASS，两项都不报。它比已经在响的余音还轻，我估计听不出，但没有验证。
    onsets = [o for o in r["old_onsets"] if o[0] <= -SHORT_ONSET_TOL_MS and o[2] >= SHORT_ONSET_RISE_DB]   # 接点之前、音量真的抬起来的起音
    clear = [o for o in onsets if o[1] >= SHORT_ONSET_CLEAR or o[2] >= SHORT_ONSET_BIG_RISE_DB]
    cut = [o for o in clear if SHORT_FLAM_MS[0] <= -o[0] <= SHORT_FLAM_MS[1]]
    edge = [o for o in clear if -o[0] < SHORT_FLAM_MS[0]]
    soft = [o for o in onsets if o not in clear and -o[0] <= SHORT_FLAM_MS[1]]
    ripple = [o for o in r["old_onsets"] if -SHORT_FLAM_MS[1] <= o[0] <= -SHORT_ONSET_TOL_MS and o[2] < SHORT_ONSET_RISE_DB]
    later = [o for o in r["old_onsets"] if o[0] > -SHORT_ONSET_TOL_MS and o[2] >= SHORT_ONSET_RISE_DB]

    def show_old(rows: list) -> str:
        return "、".join(f"{o[0]:+.0f} 毫秒（强度 {o[1]:.1f}，音量抬升 {o[2]:+.1f} dB）" for o in rows)

    text = (f"旧的一路在接点之前最后一个明显的起音：{show_old(clear[-1:])}" if clear
            else "旧的一路在接点之前 1 秒里没有明显的起音")
    if soft:
        text += f"；接点前 {SHORT_FLAM_MS[1]:.0f} 毫秒里弱一些的起音：{show_old(soft)}"
    text += (f"；接点前 {SHORT_FLAM_MS[1]:.0f} 毫秒里另有 {len(ripple)} 个强度 ≥ 1 的小峰（{show_old(ripple)}），"
             f"音量没有抬到 {SHORT_ONSET_RISE_DB:.0f} dB，算余音里的小起伏" if ripple
             else f"；接点前 {SHORT_FLAM_MS[1]:.0f} 毫秒里没有别的强度 ≥ 1 的小峰")
    if later and later[0][0] > 0:
        text += (f"；原曲在接点之后本来的下一个起音在 {later[0][0]:+.0f} 毫秒（强度 {later[0][1]:.1f}），没被带进来"
                 f"（余量只有这么多：接点再晚 {later[0][0]:.0f} 毫秒，它的头就落进过渡里了）")
    elif later:
        text += (f"；原曲本来的下一个起音正落在接点上（{later[0][0]:+.0f} 毫秒，强度 {later[0][1]:.1f}；"
                 f"不到 {SHORT_ONSET_TOL_MS:.0f} 毫秒，在检测器的误差余量以内，不算被切掉）")
    what = "旧的一路没有「刚弹出来的音」被切掉"
    limit = (f"接点前 {SHORT_FLAM_MS[0]:.0f}～{SHORT_FLAM_MS[1]:.0f} 毫秒里没有明显的起音（音量抬升 ≥ {SHORT_ONSET_RISE_DB:.0f} dB，"
             f"而且强度 ≥ {SHORT_ONSET_CLEAR:.0f} 或抬升 ≥ {SHORT_ONSET_BIG_RISE_DB:.0f} dB），有就 FAIL；"
             f"明显的起音在接点前 {SHORT_ONSET_TOL_MS:.0f}～{SHORT_FLAM_MS[0]:.0f} 毫秒，"
             f"或者接点前 {SHORT_FLAM_MS[1]:.0f} 毫秒里有弱一些的起音（强度 1～{SHORT_ONSET_CLEAR:.0f}，抬升 {SHORT_ONSET_RISE_DB:.0f}～{SHORT_ONSET_BIG_RISE_DB:.0f} dB），记 WARN")
    if cut:
        rep.check("5.8", key, what, text, limit, False)
    elif edge or soft:
        rep.warn("5.8", key, what + "：接点前有一个起音，可能听得出被切了一下，要用耳朵确认", text, limit)
    else:
        rep.check("5.8", key, what, text, limit, True)

    # ---- 5.9 新的一路在接点之后紧接着是一个起音，而且比被切掉的余音响
    # 一刀切靠两样东西藏住：(1) 新的一路正好在这里起一个音（过渡做出来的「凭空变响」和真的起音并在一起），
    #                      (2) 这个音比被切掉的余音响得多（余音没了也听不出）。
    # 量法：(1) 新的一路在接点 -3～+15 毫秒里有起音：范围和 9.3 查循环起点用的一样，强度要排在前后 12 秒的前一半（也和 9.3 一样），
    #           另外音量抬升 ≥ 3 dB（和 5.8 一样的理由：光看强度排位，安静的地方随便一个小起伏都排得进前一半）。
    #       (2) 原曲里新的一路接点后 50 毫秒的音量 - 旧的一路接点前的音量（5.7 量的那个数）≥ 6 dB：
    #           余音比新的音轻 6 dB 时，就算它没被切、叠在新的音上，总音量也只多 1 dB，切掉它听不出。
    # 判法（从上往下，先碰到哪条算哪条）：
    #   有起音（在 -3～+15 毫秒里）：新的比旧的响 ≥ 6 dB → PASS；不到 6 dB → WARN（盖不盖得住要用耳朵确认）。
    #   起音偏了（在接点前 15～3 毫秒：它的头落在过渡里被压低；或在接点后 15～50 毫秒：接点露在起音前面）→ WARN。
    #   接点前 15 毫秒～后 50 毫秒里都没有起音：
    #     新的一路在接点之后本来就很轻（比循环体的中位数轻 ≥ 10 dB，和 5.7 的 PASS 是同一条线）：
    #         两路差不到 3 dB → 不适用，记 INFO（安静接安静，没有东西要盖，这种接法靠 5.7、5.10 把关）；差得多 → WARN。
    #     新的一路不轻：比旧的响 ≥ 10 dB → FAIL（新的一路从一个音的中间接进来，凭空多出一个不在拍子上的起音）；其余 → WARN。
    #     收尾加（R4A-05）：没有起音、新的一路比旧的余音轻 ≥ 10 dB → FAIL（不管新的一路算不算「很轻」；排在「不适用」之后、其余几条之前）。
    #       和上面那条对称：余音本来就轻（5.7 要它比平常轻 10 dB 以上），新的一路比它还轻 10 dB，等于接到静音里，音乐在这里断一下。
    #       实测：新的一路接到原曲 0.5 秒（-49.6 dBFS，比旧的余音轻 17.8 dB，0.4 秒以后才有第一个音）：以前 5.7、5.8 PASS，5.9、5.10 只是 WARN；
    #       接到 0.7 秒时 5.10 也 PASS（空档比 80 毫秒长，它量不到），整套只剩 5.9 一条 WARN、退出码 0。现在这两种 5.9 都 FAIL。
    #   没有起音时的 FAIL 线放在 10 dB，不是 6 dB：试验里明显坏的（从笛子的长音中间进来）读 11.2～17.0 dB；
    #   6～10 dB 之间只碰到一例（6.1 dB），我听不见、拿不准，所以这一段只记 WARN。
    # 试验读数：成品：起音在接点后 0.4 毫秒（强度 1.9，排 83%，音量抬 9.0 dB），新的比旧的响 16.6 dB → PASS。
    #   只挪循环起点（旧的一路不变，新的一路那个起音跟着挪）：
    #     起音落在接点前 2.6 毫秒～后 10.4 毫秒（循环起点晚 3 毫秒～早 10 毫秒）→ PASS；
    #     落在接点前 5.6～14.6 毫秒（晚 6～15 毫秒）或接点后 15.4～45.4 毫秒（早 15～45 毫秒）→ WARN；
    #     循环起点晚 20～300 毫秒（起音已经过去，从笛子的音中间进来，比旧的响 15.0～17.0 dB）→ 全部 FAIL；
    #     早 60 毫秒：接点正好落在前奏另一个小起音前 1 毫秒（强度 1.7，抬 3.2 dB，比旧的响 9.6 dB）→ PASS（接点确实藏在一个起音前面）；
    #     早 200 毫秒：没有起音，比旧的响 6.1 dB → WARN。
    #   两个循环点一起挪：+1 拍（盲听候选 a1_downbeat 的剪法）起音在接点后 26.6 毫秒 → WARN；+4 拍没有起音、响 11.2 dB → FAIL；
    #     +8 拍：接点后 4.1 毫秒有个强度 2.1 的峰，但音量只抬 2.4 dB，不算起音，两路差 5.8 dB → WARN；-2 拍：有起音但只响 5.8 dB → WARN。
    #   seam_pad 改成 0.25（接点落在弱起两个音中间，两路都响）：没有起音，两路差 1.9 dB → WARN（5.7、5.8 FAIL）。
    #   新的一路接到曲子开头的静音里（比旧的轻 18 dB）→ 第四轮是 WARN，收尾以后是 FAIL（见上面「收尾加」那一条）；
    #   接到第一个音前 30 毫秒（起音来得晚，比旧的轻 8.6 dB）→ WARN；接到第一个弱起音前 5 毫秒（那个音比旧的余音还轻 7.8 dB）→ WARN；
    #   接到和旧的余音一样轻、前后没有起音的地方（3 处，两路差 1.2～1.5 dB）→ 不适用。
    # 没查的：起音是不是「对的那个音」（音高、拍子）不在这里查，拍子由 9.x 查。
    #   新的一路很轻的时候，哪怕比旧的响 10 dB 以上也只记 WARN（轻的东西冒出来不容易听见，但我没有数据）。
    win_ok = (-SHORT_ONSET_TOL_MS, ONSET_AFTER_MS)
    real = [o for o in r["new_onsets"] if o[2] >= 50.0 and o[3] >= SHORT_ONSET_RISE_DB]      # 强度排在前一半，而且音量真的抬起来了
    ok = [o for o in real if win_ok[0] <= o[0] <= win_ok[1]]
    near = [o for o in real if -SHORT_NEAR_MS[0] <= o[0] < win_ok[0] or win_ok[1] < o[0] <= SHORT_NEAR_MS[1]]
    step = round(r["step"], 1)                            # 按打印出来的一位小数来比
    quiet = r["new_below"] >= SHORT_QUIET_PASS_DB

    def show_new(o: tuple) -> str:
        return (f"接点{'后' if o[0] >= 0 else '前'} {abs(o[0]):.1f} 毫秒（强度 {o[1]:.1f}，超过前后 12 秒里 {o[2]:.0f}% 的起音，"
                f"音量抬升 {o[3]:+.1f} dB）")

    levels = (f"原曲里新的一路接点后 50 毫秒 {r['new_after']:.1f} dBFS"
              f"（比循环体的中位数{'轻' if r['new_below'] >= 0 else '响'} {abs(r['new_below']):.1f} dB），"
              f"比旧的一路接点前（{r['old_at']:.1f} dBFS）{'响' if step >= 0 else '轻'} {abs(step):.1f} dB")
    what = "新的一路在接点之后紧接着是一个起音，而且比被切掉的余音响（接点藏在起音前面）"
    limit = (f"PASS：接点 -{SHORT_ONSET_TOL_MS:.0f}～+{ONSET_AFTER_MS:.0f} 毫秒里有起音（强度排在前一半，音量抬升 ≥ {SHORT_ONSET_RISE_DB:.0f} dB），"
             f"而且新的比旧的响 ≥ {SHORT_COVER_DB:.0f} dB。WARN：有起音但不够响；起音偏了（在接点前 {SHORT_NEAR_MS[0]:.0f} 毫秒～后 {SHORT_NEAR_MS[1]:.0f} 毫秒里）；"
             f"没有起音、两路差不到 {SHORT_BUMP_FAIL_DB:.0f} dB。FAIL：没有起音，新的却比旧的响 ≥ {SHORT_BUMP_FAIL_DB:.0f} dB，或者轻 ≥ {SHORT_BUMP_FAIL_DB:.0f} dB。"
             f"新的一路也很轻（比中位数轻 ≥ {SHORT_QUIET_PASS_DB:.0f} dB）、没有起音、两路差不到 {XFADE_DIP_DB:.0f} dB 时不适用")
    if ok:
        best = max(ok, key=lambda o: o[1])
        text = f"新的一路的起音在{show_new(best)}；{levels}"
        if step >= SHORT_COVER_DB:
            rep.check("5.9", key, what, text, limit, True)
        else:
            rep.warn("5.9", key, what + "：有起音，但不比被切掉的余音响多少，盖不盖得住要用耳朵确认", text, limit)
    elif near:
        best = min(near, key=lambda o: abs(o[0]))
        text = f"新的一路离接点最近的起音在{show_new(best)}，不在接点 -{SHORT_ONSET_TOL_MS:.0f}～+{ONSET_AFTER_MS:.0f} 毫秒里；{levels}"
        rep.warn("5.9", key, what + ("：起音在接点之前，它的头落在过渡里被压低了，要用耳朵确认" if best[0] < 0
                                     else "：起音来得晚了一点，接点露在起音前面，要用耳朵确认"), text, limit)
    else:
        text = (f"新的一路在接点前 {SHORT_NEAR_MS[0]:.0f} 毫秒～后 {SHORT_NEAR_MS[1]:.0f} 毫秒里没有起音"
                f"（强度排在前一半、音量抬升 ≥ {SHORT_ONSET_RISE_DB:.0f} dB 的）；{levels}")
        if quiet and abs(step) <= XFADE_DIP_DB:
            rep.info("5.9", key, what + "：不适用（新的一路在接点之后本来就很轻，和旧的余音差不多轻，没有东西要盖；这种接法靠 5.7、5.10 把关）", text)
        elif step <= -SHORT_BUMP_FAIL_DB:
            # 收尾加（R4A-05）：和下面「没有起音却响 10 dB 以上 → FAIL」对称。以前这种接法只记 WARN，退出码还是 0。
            rep.check("5.9", key, what + "：没有起音，新的一路比被切掉的余音还轻一大截，余音被掐进更安静的地方（音乐在这里断一下）", text, limit, False)
        elif quiet and step < 0:
            rep.warn("5.9", key, what + "：新的一路在接点之后很轻、没有起音，旧的余音被切进更安静的地方，要用耳朵确认", text, limit)
        elif quiet:
            rep.warn("5.9", key, what + "：新的一路在接点之后很轻、没有起音，但比旧的余音响，会轻轻冒出一个没有头的音，要用耳朵确认", text, limit)
        elif step >= SHORT_BUMP_FAIL_DB:
            rep.check("5.9", key, what + "：新的一路是从一个音的中间接进来的，凭空多出一个起音", text, limit, False)
        elif step >= SHORT_COVER_DB:
            rep.warn("5.9", key, what + "：没有起音，新的一路却比旧的响，可能冒出一个没有头的音，要用耳朵确认", text, limit)
        elif step <= -SHORT_COVER_DB:
            rep.warn("5.9", key, what + "：没有起音，新的一路比旧的轻不少，音量会突然掉下去，要用耳朵确认", text, limit)
        else:
            rep.warn("5.9", key, what + "：没有起音，两路差不多响，是从一个音的中间换到另一个音的中间，要用耳朵确认", text, limit)

    # ---- 5.10 听到的样子：音量曲线，和接点那一下有没有「比前后都轻的空档」
    # 量法：听到的声音（文件穿过接点、再穿过循环点接回去）里，从过渡开始到接点后 30 毫秒，10 毫秒的窗每 1 毫秒挪一次，找最轻的地方；
    #       和两头比：过渡开始之前 50 毫秒、接点后 30～80 毫秒。比两头里轻的那一头还轻多少 dB，就是「空档」的深度。
    # 门槛：≤ 3 dB（和 5.1 用的是同一个数），或者不超过曲子里没动过的地方用同样量法读数的 95% 分位，算 PASS；超过记 WARN。
    #   音乐自己就有这种小空档（一个音散了、下一个音还没起），所以要和曲子自己比：营业曲 A 循环体里每 25 毫秒量一处（6092 处），
    #   中位数 1.0 dB，95% 分位 3.8 dB，99% 分位 5.7 dB，最大 10.0 dB。
    #   只记 WARN、不判 FAIL：十几毫秒的空档紧跟着一个起音，多半被起音盖住；我听不见，拿不准，所以写「要用耳朵确认」。
    # 试验读数：成品 -0.4 dB（没有空档：旧的余音还没淡完，新的一路已经进来了）。
    #   过渡 0.005～0.099 秒：-3.9、1.4、2.4、3.1、2.7、3.0 dB，都 PASS（过渡越长，「过渡开始之前」那一头离接点越远、余音自然衰减得越多，
    #     读数跟着变大；同样量法的对照也跟着变大，95% 分位从 3.3 涨到 5.4 dB，所以要和对照比，不能只看 3 dB）。
    #   旧的一路在很响的地方被切（循环终点 -12、-16、-32、-48、-96、+2 拍）：4.7～6.3 dB → WARN（这几种 5.7 已经 FAIL）；
    #     响处里只有 -64 拍读 3.8 dB、对照的 95% 分位 3.9 dB，压线 PASS。其余只挪循环终点、两点一起挪的 26 种：0.2～2.8 dB，PASS。
    #   新的一路从曲子开头的静音里接进来、30 毫秒后才有第一个音：7.8 dB → WARN。
    # 没查的：空档比 80 毫秒还长时，「接点后 30～80 毫秒」这一头也落在空档里，读数反而小（新的一路接到整段静音里读 0.4 dB，PASS）；
    #   那种情况是「接到安静的地方」，由 5.9 报（收尾以后：没有起音、比旧的轻 10 dB 以上是 FAIL，不到 10 dB 是 WARN）。
    #   过渡里叠加变响（鼓起来）没有查。
    nat = r["gap_natural"]
    p95 = float(np.percentile(nat, 95)) if len(nat) else float("nan")
    rank = float((nat < r["gap_db"]).mean() * 100) if len(nat) else float("nan")
    b50, b10 = r["heard_50_before"], r["heard_10_before"]
    rep.info("5.10", key, "听到的样子：接点前后各 0.5 秒，每 50 毫秒的音量（dBFS，「|」是接点）",
             " ".join(f"{q:.1f}" for q in r["heard_50"][max(b50 - 10, 0):b50]) + " | "
             + " ".join(f"{q:.1f}" for q in r["heard_50"][b50:b50 + 10]))
    what = "接点那一下没有「比前后都轻的空档」（10 毫秒的窗）"
    text = (f"从过渡开始到接点后 30 毫秒，最轻的 10 毫秒在接点 {r['gap_at_ms']:+.0f} 毫秒处，{r['gap_low']:.1f} dBFS；"
            f"过渡开始之前 50 毫秒 {r['gap_before']:.1f} dBFS，接点后 30～80 毫秒 {r['gap_after']:.1f} dBFS；"
            f"比两头里轻的一头{'还轻' if r['gap_db'] > 0 else '响'} {abs(r['gap_db']):.1f} dB"
            + ("（没有比两头都轻的地方）" if r["gap_db"] <= 0 else "")
            + (f"。对照：曲子里没动过的 {len(nat)} 处用同样的量法，95% 在 {p95:.1f} dB 以内，这一下比其中 {rank:.0f}% 的地方深"
               if len(nat) else "。循环体太短，没有对照")
            + f"。接点前后各 0.1 秒每 10 毫秒：{' '.join(f'{q:.0f}' for q in r['heard_10'][:b10])} | {' '.join(f'{q:.0f}' for q in r['heard_10'][b10:])}")
    limit = f"空档 ≤ {XFADE_DIP_DB:.0f} dB，或者不超过曲子里没动过的地方的 95% 分位；超过记 WARN（要用耳朵确认）"
    if r["gap_db"] <= XFADE_DIP_DB or (len(nat) and r["gap_db"] <= p95):
        rep.check("5.10", key, what, text, limit, True)
    else:
        rep.warn("5.10", key, what + "：有一个比曲子里平常的小空档更深的空档，要用耳朵确认", text, limit)
    rep.note(f"{key}：接点前后的音量曲线（短过渡；dBFS）",
             "听到的，接点前 1 秒（每 50 毫秒一个）：" + " ".join(f"{q:.1f}" for q in r["heard_50"][:b50]) + "\n\n"
             "听到的，接点后 1 秒（接点 → 循环点 → 循环起点之后）：" + " ".join(f"{q:.1f}" for q in r["heard_50"][b50:]) + "\n\n"
             "听到的，接点前 0.1 秒（每 10 毫秒一个）：" + " ".join(f"{q:.1f}" for q in r["heard_10"][:b10]) + "\n\n"
             "听到的，接点后 0.1 秒：" + " ".join(f"{q:.1f}" for q in r["heard_10"][b10:]) + "\n\n"
             "旧的一路（原曲，没淡出时），接点前 300 毫秒（每 50 毫秒一个）：" + " ".join(f"{q:.1f}" for q in r["old_trend"]))


# ================================================================ 检查 9：循环点在音乐上对不对

def check_loop_music(rep: Report, key: str, src: np.ndarray, plan: dict, meta: dict | None = None) -> None:
    t0, t1 = plan["loop_start"], plan["loop_end"]
    length = t1 - t0
    grid = grid_of(key, plan)
    bar = grid.get("bar")
    if bar and grid.get("anchor") is not None:
        bars = length / bar
        err = (length - round(bars) * bar) * 1000
        rep.check("9.1", key, "循环一圈是整数个小节",
                  f"{length:.4f} 秒 ÷ {bar} 秒 = {bars:.4f} 小节，离 {round(bars)} 小节差 {err:+.1f} 毫秒",
                  "差 ≤ 10 毫秒", abs(err) <= 10.0)
        for name, t in (("循环起点", t0), ("循环终点", t1)):
            k = round((t - grid["anchor"]) / bar)
            off = (t - (grid["anchor"] + k * bar)) * 1000
            rep.check("9.2", key, f"{name}落在小节线上", f"原曲 {t} 秒，第 {k} 条小节线在 {grid['anchor'] + k * bar:.4f} 秒，差 {off:+.1f} 毫秒",
                      "差 ≤ 10 毫秒", abs(off) <= 10.0)
    elif bar:
        # 复查后改（第三轮复查 M1）：原来这里只是 INFO。这首没有固定的小节格子，9.2 查不了，循环点对不对只靠 9.6 的脉搏量法；
        # 而脉搏量法量的是八分音符的脉搏，循环终点挪开差不多整整一个八分音符（1/8 小节）时它看不出来
        # （实测：直接调用 9.x 的检查函数扫一遍，标题曲循环终点晚 340～405、早 390～440、晚 780 毫秒时一条都不报；
        #   晚 380、400 毫秒整条流程重做再整套检查，也是退出码 0，晚 380 毫秒连 WARN 都没有，比成品还「干净」）。
        # 现在按名义小节粗查一次：循环一圈离整数个名义小节不超过 1/16 小节。
        # 1/16 小节正好是「落在小节线上」和「错开一个八分音符」的正中间，再大就分不开这两种情况了。
        # 前提：循环那一段的平均速度离名义速度不远（16 小节的循环最多差 0.39%）。标题曲现在差 80 毫秒（0.16%），门槛 200 毫秒。
        # 这首开头比较快（一小节 3.17 秒），哪天循环点改到那里去，这一项可能误报，那时先核对 GRID 里的名义小节长度。
        # 查不出来的：错开整整一小节或几小节（有格子的曲子的 9.1、9.2 也一样查不出来）。
        bars = length / bar
        whole = round(bars)
        err = (length - whole * bar) * 1000
        tol = NOMINAL_BAR_TOL * bar * 1000
        avg = f"，平均每小节 {length / whole:.4f} 秒（每分钟 {240 / (length / whole):.2f} 拍）" if whole else ""
        rep.check("9.1", key, "循环一圈接近整数个名义小节（这首速度不恒定，没有固定的小节格子，只能按名义小节粗查）",
                  f"{length:.3f} 秒 = {bars:.3f} 个名义小节（{bar} 秒一小节）；按 {whole} 小节算，"
                  f"比名义长度{'长' if err > 0 else '短'} {abs(err):.0f} 毫秒{avg}",
                  f"差 ≤ 1/{round(1 / NOMINAL_BAR_TOL)} 小节（{tol:.0f} 毫秒，半个八分音符）",
                  whole >= 1 and abs(err) <= tol + 1e-6)             # + 1e-6：正好压线时（比如晚 120 毫秒）浮点数会多出一点点
    else:
        # 收尾加（R4A-07）：没有小节格子的曲子，9.1、9.2 原来一行都不打印（检查悄悄没了）。现在明说查不了
        rep.warn("9.1", key, "循环一圈是不是整数个小节、循环点在不在小节线上（9.1、9.2）：查不了",
                 "这首没有登记小节格子（GRID 里没有它；计划里写了 source 的话，source 那一首也没有登记）", "")
    # 9.3 循环起点是不是踩在一个音的起音上（而不是从一个音的中间开始）
    # 收尾改（R4A-01）：一刀切的曲子（过渡短于 0.1 秒）9.3、9.4、9.8 改在接点上量（接点 = 过渡做完的地方 = 循环点之前 seam_pad 秒）。
    #   循环点前后各 seam_pad 秒是同一段声音，播放器在循环点跳回去的那一下什么都没发生；这种曲子声音是在接点上一刀换掉的。
    #   以前在循环点上量，读数和听到的东西对不上：成品（seam_pad 0.613）9.3 读 +13.6 毫秒（离 15 的线只剩 1.4），9.8 读「晚 17.0」（线是 20）；
    #   在接点上量是 +0.4 毫秒、「早 6.8 毫秒」。而且同一段声音换一种写法（循环点往后挪一小节、seam_pad 加长一小节），结论就跟着变：
    #   盲听 2 分、3 分的两种接法按成品的写法 9.3 是 FAIL（循环点落在一个软的重拍上），一听就听出的那一种反而 PASS。
    #   过渡不短的曲子（现在的 title、rest）不变，还在循环点上量：它们的循环点就写在小节线上，9.3 查的是「这条小节线上真有重拍」。
    #   9.1、9.2 不变，一律按循环点查（循环一圈的长度、循环点在不在小节线上）。
    #   和 5.9 的关系：一刀切的曲子，9.3 和 5.9 量的是同一个起音。9.3 用任务书的线（-3～+15 毫秒，否则 FAIL）；
    #   5.9 另外看音量抬升和盖不盖得住，起音晚 15～50 毫秒时它只记 WARN，这时以 9.3 的 FAIL 为准。
    back, cut = heard_join(plan, meta)
    found = {}
    if cut:
        spots = ((f"接点（循环起点之前 {back:g} 秒，新的一路从这里接进来）", t0 - back, "9.3"),
                 (f"接点（循环终点之前 {back:g} 秒；原曲里这里本来的那个音）", t1 - back, "9.4"))
        where, first, second = "接点", "接点之后新的一路的起音", "原曲在接点本来的起音"
    else:
        spots = (("循环起点", t0, "9.3"), ("循环终点（原曲里这里本来的那个音）", t1, "9.4"))
        where, first, second = "循环终点", "循环起点的起音", "循环终点原来的起音"
    for name, t, cid in spots:
        a, b = v.n(t - 12.0), v.n(t + 12.0)
        a, b = max(a, 0), min(b, len(src))
        seg = src[a:b].astype(np.float64) / 32768.0
        nov = v.novelty(seg)
        peaks, props = signal.find_peaks(nov, distance=v.n(0.05), height=0.0)
        heights = props["peak_heights"]
        centre = v.n(t) - a
        near = [(int(p), float(h)) for p, h in zip(peaks, heights) if abs(p - centre) <= v.n(0.05)]
        if not near:
            if cid == "9.3":
                rep.check(cid, key, f"{name}附近有起音", "前后 50 毫秒里没有找到起音", "", False)
            else:
                rep.info(cid, key, name, f"前后 50 毫秒里没有找到起音（原曲在{where}这里本来没有新的音）")
            continue
        p, h = max(near, key=lambda q: q[1])
        off = (p - centre) / SR * 1000
        rank = float((heights < h).mean() * 100)
        found[cid] = (off, rank)
        text = (f"前后 50 毫秒里最强的起音在 {off:+.1f} 毫秒，强度超过前后 12 秒里 {rank:.0f}% 的起音")
        if cid == "9.3":
            rep.check(cid, key, f"{name}之后 {ONSET_AFTER_MS:.0f} 毫秒内有一个起音", text,
                      f"起音在 -3～+{ONSET_AFTER_MS:.0f} 毫秒之间（-3 是检测器的误差余量），强度排在前一半",
                      -3.0 <= off <= ONSET_AFTER_MS and rank >= 50.0)
        else:
            rep.info(cid, key, name, text)
    # 9.8 原曲在循环终点本来就有一个音：循环时这个音被换成循环起点的那个音。两个音各自离循环点的距离一样，
    #     接回去的那一下就和原来的演奏一样准；差多少，那一下就早或晚多少。
    #     收尾改（R4A-01）：一刀切的曲子，「那个音」是接点上的（原曲在接点之后本来的下一个音，被换成新的一路接点之后的第一个音）。
    what = f"接回去的第一个音，和原曲在{where}本来的那个音比，早晚差多少"
    if "9.3" in found and "9.4" in found and found["9.4"][1] >= 50.0:
        diff = found["9.3"][0] - found["9.4"][0]
        rep.check("9.8", key, what,
                  f"{first}在 {found['9.3'][0]:+.1f} 毫秒，{second}在 {found['9.4'][0]:+.1f} 毫秒，"
                  f"接回去的那一下比原来的演奏{'晚' if diff > 0 else '早'} {abs(diff):.1f} 毫秒",
                  f"≤ {HANDOFF_MS:.0f} 毫秒", abs(diff) <= HANDOFF_MS)
    else:
        rep.info("9.8", key, what, f"原曲在{where}前后 50 毫秒里没有够强的起音（强度排不进前一半），这样比不了")


PULSE_SPANS = (8.0, 12.0, 16.0, 24.0, 32.0)   # 9.6 换这几种量取长度（秒），看结果稳不稳
PATTERN_MIN_CORR = 0.5                        # 9.7 两段起音曲线的相关系数至少这么高，才算「同一个音型」


def check_loop_pulse(rep: Report, key: str, src: np.ndarray, plan: dict, meta: dict) -> None:
    """循环接回去的那一下，拍子有没有抢拍或拖拍。两种量法：

    9.6（间接）从声音里量接缝之前、之后的八分音符脉搏，看两边的脉搏接不接得上。换 5 种量取长度，看结果稳不稳。
    9.7（直接）交叉过渡的时候，「循环终点之前那一小段」和「循环起点之前那一小段」是叠在一起放的。
         把这两段的起音曲线对一对：如果是同一个音型，它们应该正好对齐；错开多少，叠起来就有多大的「双音」。
    """
    grid = grid_of(key, plan)
    bar = grid.get("bar")
    t0, t1 = plan["loop_start"], plan["loop_end"]

    def piece(a: int, b: int) -> np.ndarray:
        return src[max(a, 0):min(b, len(src))].astype(np.float64) / 32768.0

    if not bar:
        # 收尾加（R4A-07）：没有小节格子（不知道一小节多长）时 9.6 原来一行都不打印。现在明说查不了
        rep.warn("9.6", key, "循环接回去时拍子有没有抢拍或拖拍（间接量法）：查不了",
                 "这首没有登记小节格子（不知道八分音符大概多长，脉搏没法量）", "")
    if bar:
        rows = []
        for span in PULSE_SPANS:
            a0, a1 = max(v.n(t1 - span), 0), v.n(t1 - 0.2)           # 接缝之前（原曲里循环终点之前）
            b0, b1 = v.n(t0), min(v.n(t0 + span), len(src))          # 接缝之后（循环起点之后）
            per_a, ph_a, st_a = v.best_pulse(piece(a0, a1), a0 / SR, bar / 8)
            per_b, ph_b, st_b = v.best_pulse(piece(b0, b1), b0 / SR, bar / 8)
            e_a = (((t1 - ph_a + per_a / 2) % per_a) - per_a / 2) * 1000   # 循环终点离「之前的脉搏」多远
            e_b = (((t0 - ph_b + per_b / 2) % per_b) - per_b / 2) * 1000   # 循环起点离「之后的脉搏」多远
            rows.append((span, e_b - e_a, min(st_a, st_b), per_a, per_b))
        text = "；".join(f"量 {r[0]:.0f} 秒：错开 {r[1]:+.1f} 毫秒（整齐度 {r[2]:.2f}，八分音符 {r[3] * 1000:.1f} / {r[4] * 1000:.1f} 毫秒）"
                        for r in rows)
        what = "循环接回去时拍子没有抢拍或拖拍（间接量法：量接缝前、后的八分音符脉搏，换 5 种量取长度）"
        valid = [r[1] for r in rows if r[2] >= 0.2]
        no_grid = grid.get("anchor") is None
        if not valid:
            rep.info("9.6", key, what + "：脉搏不够整齐，量不了", text)
        else:
            worst, spread = max(abs(x) for x in valid), max(valid) - min(valid)
            text += f"。整齐度够的 {len(valid)} 种里：最大 {worst:.1f} 毫秒，几种量法之间相差 {spread:.1f} 毫秒"
            limit = f"每一种都 ≤ {HANDOFF_MS:.0f} 毫秒"
            if spread > HANDOFF_MS:
                # 第三轮加的说明（第二轮 N-l）：这首曲子上几种量取长度自己就差出一个门槛了，
                # 只要这个差还比门槛大，读数一超门槛就落进下面「下不了结论」那一支，报不出 FAIL。
                # 实测（r3_title_pulse_shift.py）：休息曲现在的循环点相差 25.4 毫秒；循环终点往后挪 10～400 毫秒，
                # 这个差一直是 25～36 毫秒，9.6 全是 INFO（9.1、9.2 报错）；只有往前挪 30、60 毫秒时差缩到 17 毫秒，9.6 才报得出 FAIL。
                text += f"。注意：几种量法自己就相差 {spread:.1f} 毫秒，比门槛还大；"
                if no_grid:
                    # 复查后改（第三轮复查 M1）：没有小节格子的曲子不再拿「几种量法对不上」当理由放过去，见下面的判法
                    text += "这首没有小节格子（9.2）兜底，所以不管相差多少，都按最大的那个读数判"
                else:
                    text += "只要这个差还比门槛大，"
                    text += ("读数一超门槛就落进「下不了结论」，这一项就报不出 FAIL，所以这里的 PASS 不能当证据；"
                             "循环点对不对由 9.1、9.2（小节格子）把关")
            # 判法。有小节格子的曲子（由 9.1、9.2 把关，这一项的行为一直没变）：
            #   每一种都 ≤ 20 毫秒 PASS；几种量法互相差出一个门槛 → INFO「下不了结论」；否则 FAIL。
            # 没有小节格子的曲子（只看最大的那个读数，不看几种量法相差多少）：
            #   ≤ 20 毫秒 PASS；20～40 毫秒 WARN；超过 40 毫秒 FAIL。
            # 来历：
            #   小克 2026-12-07 改：这首曲子速度不恒定，用一段时间里的平均脉搏去推接缝处的拍子本来就有偏差，读数只超出门槛一点时只当提醒。
            #   第三轮修（第二轮 S1）：原来的 WARN 没有上限，循环终点挪开 60、200 毫秒也只是 WARN，整套检查照样退出码 0。
            #     现在只有读数不超过门槛的两倍（40 毫秒）才降成 WARN。「以 9.3、9.8 为准」那句话也去掉了：9.3 只看循环起点；
            #     9.8 只在循环终点前后 50 毫秒里找最强的起音，循环终点真的挪开时它会抓到旁边别的音照样 PASS，都兜不住这一项。
            #   复查后改（第三轮复查 M1）：第三轮只在「每一种量法都超过 40 毫秒」时才不看相差多少，照样 FAIL。
            #     循环终点晚 340 毫秒时三种读数是 49.7 / 58.8 / 38.8：最大的早就超过 40，却因为最小的没超过、几种量法又相差 20 毫秒，
            #     落进了 INFO。现在没有格子的曲子一律按最大的读数判。顺带：相差大、最大读数在 20～40 毫秒之间的，原来是 INFO，现在是 WARN。
            if worst <= HANDOFF_MS:
                rep.check("9.6", key, what, text, limit, True)
            elif no_grid and worst <= PULSE_WARN_MAX_MS:
                rep.warn("9.6", key, what + f"：这首速度不恒定，间接量法有偏差，超出门槛不多（≤ {PULSE_WARN_MAX_MS:.0f} 毫秒）时只当提醒",
                         text, f"{limit}算 PASS；这首没有固定的小节格子，{HANDOFF_MS:.0f}～{PULSE_WARN_MAX_MS:.0f} 毫秒记 WARN，"
                               f"超过 {PULSE_WARN_MAX_MS:.0f} 毫秒 FAIL（都按最大的那个读数算，不看几种量法相差多少）")
            elif spread > HANDOFF_MS and not no_grid:
                # 几种量取长度互相都差出一个门槛了：说明这个量法在这首曲子上不准，不能拿来下结论
                rep.info("9.6", key, what + f"：几种量取长度的结果互相差了 {spread:.0f} 毫秒，这个量法在这首曲子上不准，下不了结论（看 9.7）", text)
            else:
                if no_grid:
                    limit += f"（这首没有固定的小节格子，放宽到 {PULSE_WARN_MAX_MS:.0f} 毫秒以内记 WARN；已经超过了"
                    limit += f"。几种量法互相差了 {spread:.0f} 毫秒，照样按最大的读数判）" if spread > HANDOFF_MS else "）"
                rep.check("9.6", key, what, text, limit, False)

    # ---- 9.7 直接对起音位置
    pad = meta.get("seam_pad", 0.25)
    pre = min(pad + plan.get("xfade", 0.5) + 0.5, t0)                # 交叉过渡那一段，再往前多看 0.5 秒
    post = max(min(0.3, len(src) / SR - t1 - 0.15), 0.0)             # 循环点之后也看 0.3 秒（那一下重拍）
    margin = 0.1
    max_lag = v.n(0.08)
    na = v.novelty(piece(v.n(t1 - pre - margin), v.n(t1 + post + margin)))
    nb = v.novelty(piece(v.n(t0 - pre - margin), v.n(t0 + post + margin)))
    m, w = v.n(margin), v.n(pre + post)
    what = "交叉过渡时叠在一起的两段（循环终点之前、循环起点之前）起音位置对得上（直接量法）"
    if min(len(na), len(nb)) < m + w + max_lag or pre < 0.3:
        rep.info("9.7", key, what, "循环点离原曲的头尾太近，量不了")
        return
    ref = nb[m:m + w] - nb[m:m + w].mean()
    best = (0, -1.0)
    zero = 0.0
    for lag in range(-max_lag, max_lag + 1, 12):                     # 每 0.25 毫秒试一次
        seg = na[m + lag:m + lag + w]
        seg = seg - seg.mean()
        c = float(np.dot(seg, ref) / max(np.sqrt(np.dot(seg, seg) * np.dot(ref, ref)), 1e-12))
        if lag == 0:
            zero = c
        if c > best[1]:
            best = (lag, c)
    lag_ms = best[0] / SR * 1000
    text = (f"看循环点之前 {pre:.2f} 秒到之后 {post:.2f} 秒：两段的起音曲线在错开 {lag_ms:+.1f} 毫秒时最像（相关系数 {best[1]:.2f}），"
            f"不错开时相关系数 {zero:.2f}")
    if best[1] >= PATTERN_MIN_CORR:
        rep.check("9.7", key, what, text, f"相关系数 ≥ {PATTERN_MIN_CORR} 时，|错开| ≤ {HANDOFF_MS:.0f} 毫秒", abs(lag_ms) <= HANDOFF_MS)
    else:
        rep.info("9.7", key, what + f"：两段不够像（相关系数 < {PATTERN_MIN_CORR}），不是同一个音型，这样量不了", text)


TONE_BANDS = (("40～250 Hz", 40, 250), ("250 Hz～2 kHz", 250, 2000), ("2～6 kHz", 2000, 6000), ("6～16 kHz", 6000, 16000))


def check_loop_continuity(rep: Report, key: str, out: np.ndarray, meta: dict, plan: dict | None = None) -> None:
    """循环接回去的那一下，音色（各频段的音量）变了多少；和曲子里平常的小节线前后的变化比。

    plan：这首曲子的计划（用来找小节格子、判断是不是一刀切）。不给的话按老办法：格子只认 GRID 里自己的，以循环点为界。
    """
    what = "接回循环起点时，各频段音量的变化不比曲子里平常的小节线变化大（前后各 2 小节）"
    bar = grid_of(key, plan).get("bar")
    if not bar:
        # 收尾加（R4A-07）：没有小节格子时 9.5 原来直接 return，一行都不打印。现在明说查不了
        rep.warn("9.5", key, what + "：查不了", "这首没有登记小节格子（不知道一小节多长）", "")
        return
    ls, le = loop_points(meta)
    # 收尾改（R4A-01）：「之前 2 小节」「之后 2 小节」的分界从循环点改成「听得出变化的地方」（heard_join）。
    #   循环点前后各 seam_pad 秒是同一段声音，以循环点为界时，「之前 2 小节」里混进了 seam_pad 秒已经换成新的一路的声音，
    #   seam_pad 越长，接点上的变化就被量得越小。成品（seam_pad 0.613，一刀切）以前读「全频段 +3.9 dB」，以接点为界是 +6.4 dB。
    #   同一个接法（盲听 5 分的那一种）四种写法（循环点依次往后挪一小节、seam_pad 跟着加长），以前是 WARN / PASS / WARN / PASS。
    #   做法：把两个循环点一起往前挪 back 秒再量。文件里循环起点之前 seam_pad 秒，和循环终点之前 seam_pad 秒是同一段声音
    #   （检查 3 逐点核对过），所以挪过以后「之后 2 小节」还是接回去以后听到的声音，「之前 2 小节」到接点为止。
    #   对照用的「平常的小节线」跟着一起挪：比的是曲子里每一小节同样位置前后的变化。
    #   过渡不短、seam_pad 是默认值的曲子（现在的 title、rest）back = 0，和以前一模一样。
    back = v.n(heard_join(plan, meta)[0]) if plan else 0
    if back:
        what += f"；以{'接点' if heard_join(plan, meta)[1] else '接点之后 0.25 秒'}为界（循环点之前 {back / SR:g} 秒；循环点两边是同一段声音）"
        ls, le = ls - back, le - back
    x = out.astype(np.float64) / 32768.0
    w, step = v.n(2 * bar), v.n(bar)
    rows, flagged = [], []
    bands = (("全频段", None, None),) + TONE_BANDS
    for name, lo, hi in bands:
        if lo is None:
            p = np.sum(x * x, axis=1)
        else:
            sos = signal.butter(4, (lo, hi), btype="bandpass", fs=SR, output="sos")
            p = np.sum(np.square(signal.sosfiltfilt(sos, x, axis=0)), axis=1)
        c = np.concatenate([[0.0], np.cumsum(p)])

        def level(a: int, b: int) -> float:
            return v.pdb((c[b] - c[a]) / (b - a))

        seam = level(ls, ls + w) - level(le - w, le)                 # 接回去之后 2 小节 - 接回去之前 2 小节
        natural = []
        b0 = ls + 2 * step
        while b0 + w <= le - 2 * step:                               # 曲子中间每一条小节线前后各 2 小节
            natural.append(level(b0, b0 + w) - level(b0 - w, b0))
            b0 += step
        natural = np.abs(np.array(natural))
        rank = float((natural < abs(seam)).mean() * 100) if len(natural) else 0.0
        p95 = float(np.percentile(natural, 95)) if len(natural) else 0.0
        rows.append(f"{name} {seam:+.1f} dB（平常 95% 的小节线变化在 ±{p95:.1f} dB 以内，这一下排在 {rank:.0f}%）")
        # 收尾改（R4A-01 的第 4 条证据）：原来写的是 rank >= 95.0（排位）。对照只有几十条小节线，排位是一格一格跳的，
        # 会出现「读数比打印出来的 95% 分位还大，排位却只有 94.9%，于是 PASS」（成品以循环点为界时就是这样：+3.9 dB，95% 分位 3.7 dB）。
        # 现在直接和打印出来的 95% 分位比，判法和门槛那句话是同一回事。
        if abs(seam) > 3.0 and abs(seam) > p95:
            flagged.append(f"{name} {seam:+.1f} dB")
    if flagged:
        rep.warn("9.5", key, what, "；".join(rows) + "。超出的：" + "、".join(flagged),
                 "变化 ≤ 3 dB，或者不超过平常小节线变化的 95% 分位")
    else:
        rep.check("9.5", key, what, "；".join(rows), "变化 ≤ 3 dB，或者不超过平常小节线变化的 95% 分位", True)


# ================================================================ 检查 10：其他可能出问题的地方

def check_edit_kinks(rep: Report, key: str, out: np.ndarray, lay: dict, plan: dict, meta: dict) -> None:
    """动过的地方（淡入淡出、交叉过渡、循环接缝）有没有比曲子本身更尖的「折断」"""
    x = out.astype(np.float64) / 32768.0
    score = v.kink_score(x)
    in_edit = np.zeros(len(x), dtype=bool)
    pad = v.n(0.005)
    for e in lay["edits"]:
        in_edit[max(0, e["o0"] - pad):e["o1"] + pad] = True
    body = score[~in_edit]
    body_max, body_p = float(body.max()), float(np.percentile(body, 99.99))
    worst_name, worst = "", 0.0
    for e in lay["edits"]:
        s = float(score[max(0, e["o0"] - pad):e["o1"] + pad].max())
        if s > worst:
            worst_name, worst = e["name"], s
    text = f"动过的地方最大 {worst:.1f} 倍（{worst_name}）；没动过的部分最大 {body_max:.1f} 倍、99.99% 分位 {body_p:.1f} 倍"
    if plan["mode"] == "loop":
        ls, le = loop_points(meta)
        k = v.n(0.1)
        heard = np.concatenate([x[le - k:le], x[ls:ls + k]])
        cont = x[ls - k:ls + k]
        js, cs = float(v.kink_score(heard)[k - 3:k + 3].max()), float(v.kink_score(cont)[k - 3:k + 3].max())
        worst = max(worst, js)
        text += f"；循环接缝处 {js:.1f} 倍（连着放时同一处 {cs:.1f} 倍）"
    rep.check("10.4", key, "动过的地方没有比曲子本身更尖的波形折断（二阶差分相对前后 5 毫秒的倍数）", text,
              "不超过没动过的部分的最大值", worst <= body_max)


def check_dropouts(rep: Report, key: str, out: np.ndarray) -> None:
    """曲子中间有没有断掉的地方：一段全是 0 的数据，或者长时间没声音"""
    x = out
    zero = (x[:, 0] == 0) & (x[:, 1] == 0)
    edge = v.n(0.5)
    inner = zero[edge:len(zero) - edge]
    # 最长的一段全 0
    change = np.diff(np.concatenate([[0], inner.astype(np.int8), [0]]))
    starts, ends = np.flatnonzero(change == 1), np.flatnonzero(change == -1)
    longest, where = (0, 0)
    if len(starts):
        k = int(np.argmax(ends - starts))
        longest, where = int(ends[k] - starts[k]), int(starts[k]) + edge
    lv = v.level_frames(x.astype(np.float64) / 32768.0, 0.05)
    quiet = lv < -50.0
    change = np.diff(np.concatenate([[0], quiet.astype(np.int8), [0]]))
    qs, qe = np.flatnonzero(change == 1), np.flatnonzero(change == -1)
    q_long, q_where = (0.0, 0.0)
    if len(qs):
        k = int(np.argmax(qe - qs))
        q_long, q_where = float((qe[k] - qs[k]) * 0.05), float(qs[k] * 0.05)
    rep.check("10.5", key, "曲子中间没有断掉的地方",
              f"最长的全 0 数据 {longest / SR * 1000:.1f} 毫秒（在 {where / SR:.2f} 秒）；"
              f"最长的低于 -50 dBFS 的一段 {q_long:.2f} 秒（从 {q_where:.2f} 秒起）",
              f"全 0 ≤ 2 毫秒（头尾各 0.5 秒不算），安静 ≤ {SILENCE_MAX_S} 秒",
              longest <= v.n(0.002) and q_long <= SILENCE_MAX_S + 1e-9)      # + 1e-9：24 × 0.05 在浮点数里比 1.2 大一点点
    pk = [v.db(np.abs(x[i * 480:(i + 1) * 480]).max() / 32768.0) for i in range(10)]
    rep.info("2.5", key, "开头 100 毫秒，每 10 毫秒的峰值（dBFS）", " ".join(f"{q:.0f}" for q in pk))


def check_mp3_fidelity(rep: Report, key: str, out: np.ndarray, dec: np.ndarray, dec_raw: np.ndarray) -> None:
    """MP3 解码以后和无损版比：声道、正反相、音量、头尾有没有多出来的静音"""
    x = out.astype(np.float64) / 32768.0
    m = min(len(x), len(dec))
    a, b = m // 2 - min(m // 2, 15 * SR), m // 2 + min(m // 2, 15 * SR)        # 中间 30 秒
    w, d = x[a:b], dec[a:b].astype(np.float64)

    def cc(p: np.ndarray, q: np.ndarray) -> float:
        return float(np.sum(p * q) / max(np.sqrt(np.sum(p * p) * np.sum(q * q)), 1e-12))

    straight = min(cc(w[:, 0], d[:, 0]), cc(w[:, 1], d[:, 1]))
    swapped = max(cc(w[:, 0], d[:, 1]), cc(w[:, 1], d[:, 0]))
    rep.check("10.3", key, "MP3 解码后：左右声道没对调、没反相",
              f"左对左/右对右相关 {straight:+.4f}，左对右 {swapped:+.3f}",
              "相关 > 0.98 且大于对调的", straight > 0.98 and straight > swapped)
    # MP3 是不是从现在这一版无损版编出来的：从头到尾每 2 秒比一次
    blk = 2 * SR
    count = m // blk
    xb = x[:count * blk].mean(axis=1).reshape(count, blk)
    db_ = dec[:count * blk].astype(np.float64).mean(axis=1).reshape(count, blk)
    num = np.sum(xb * db_, axis=1)
    den = np.sqrt(np.sum(xb * xb, axis=1) * np.sum(db_ * db_, axis=1))
    loud = np.sqrt(np.mean(xb * xb, axis=1)) > 10 ** (-50 / 20)
    corr = np.where(den > 0, num / np.maximum(den, 1e-20), 0.0)[loud]
    at = np.flatnonzero(loud)[int(np.argmin(corr))] * 2.0 if len(corr) else 0.0
    rep.check("10.9", key, "MP3 和无损版从头到尾是同一个版本（每 2 秒比一次相关系数）",
              f"{int(loud.sum())} 段里最低 {corr.min():.4f}（在 {at:.0f} 秒），中位 {np.median(corr):.4f}", "每一段都 > 0.9",
              bool(len(corr)) and float(corr.min()) > 0.9)
    # 编码有没有改变音量：把解码后的声音投影到无损版上，得到一个倍数
    scale = float(np.sum(x[:m] * dec[:m]) / np.sum(x[:m] * x[:m]))
    level = v.db(v.rms(dec[:m])) - v.db(v.rms(x[:m]))
    rep.check("7.9", key, "MP3 编码没有改变音量",
              f"解码后是无损版的 {scale:.4f} 倍（{v.db(scale):+.2f} dB）；整体 RMS 差 {level:+.2f} dB",
              "|变化| ≤ 0.2 dB", abs(v.db(scale)) <= 0.2)
    # 直流偏移：这里造不成咔哒声（开头结尾有淡入淡出，接缝两边的偏移一样），所以只记录；大到 -50 dBFS 以上才提醒
    dc = np.abs(x.mean(axis=0)).max()
    if v.db(dc) > -50.0:
        rep.warn("10.10", key, "无损版的直流偏移偏大", f"{dc * 32768:.1f} 个量化台阶（{v.db(dc):.0f} dBFS）", "≤ -50 dBFS")
    else:
        rep.info("10.10", key, "无损版的直流偏移", f"{dc * 32768:.1f} 个量化台阶（{v.db(dc):.0f} dBFS）")
    # MP3 把各个频段改了多少（先把 0.95 倍这类整体的音量变化扣掉，再看剩下的误差）
    rows = []
    for name, lo, hi in TONE_BANDS:
        sos2 = signal.butter(4, (lo, hi), btype="bandpass", fs=SR, output="sos")
        bw, bd = signal.sosfiltfilt(sos2, w, axis=0), signal.sosfiltfilt(sos2, d, axis=0)
        gain = float(np.sum(bw * bd) / max(np.sum(bw * bw), 1e-20))
        err = v.db(v.rms(bd - gain * bw)) - v.db(max(v.rms(bw), 1e-12))
        rows.append(f"{name}：音量 {v.db(max(gain, 1e-9)):+.2f} dB，误差比这个频段的音乐低 {-err:.1f} dB")
    rep.info("10.11", key, "MP3 在各频段的编码误差（中间 30 秒）", "；".join(rows))
    # 16 kHz 以上还剩多少（MP3 会把最高的高音切掉；只是记录）
    sos = signal.butter(8, 16000, btype="highpass", fs=SR, output="sos")
    hw, hd = v.rms(signal.sosfiltfilt(sos, w, axis=0)), v.rms(signal.sosfiltfilt(sos, d, axis=0))
    rep.info("10.7", key, "16 kHz 以上的声音", f"无损版 {v.db(hw):.1f} dBFS，MP3 解码后 {v.db(hd):.1f} dBFS")
    peak, tp = v.db(float(np.abs(dec).max())), v.true_peak_db(dec.astype(np.float64))
    rep.check("10.8", key, "MP3 解码后（浮点）峰值没有超过 0 dBFS", f"采样点峰值 {peak:.2f} dBFS，4 倍过采样的真峰值 {tp:.2f} dBTP",
              f"真峰值 ≤ {MP3_TP_MAX} dBTP", tp <= MP3_TP_MAX)

    def silent_run(sig: np.ndarray, from_end: bool) -> int:
        mag = np.abs(sig).max(axis=1)
        if from_end:
            mag = mag[::-1]
        hit = np.flatnonzero(mag > 10 ** (-80 / 20))            # 第一个超过 -80 dBFS 的采样点
        return int(hit[0]) if len(hit) else len(mag)

    lead_w, tail_w = silent_run(x, False), silent_run(x, True)
    lead_d, tail_d = silent_run(dec, False), silent_run(dec, True)
    lead_r, tail_r = silent_run(dec_raw, False), silent_run(dec_raw, True)
    extra_lead, extra_tail = (lead_r - lead_w) / SR * 1000, (tail_r - tail_w) / SR * 1000
    rep.check("10.6", key, "头尾的静音（低于 -80 dBFS）：MP3 没有比无损版多出一截",
              f"无损版 头 {lead_w / SR * 1000:.1f} / 尾 {tail_w / SR * 1000:.1f} 毫秒；"
              f"MP3 默认解码 头 {lead_d / SR * 1000:.1f} / 尾 {tail_d / SR * 1000:.1f} 毫秒；"
              f"不去掉垫的声音时 头 {lead_r / SR * 1000:.1f} / 尾 {tail_r / SR * 1000:.1f} 毫秒",
              f"默认解码和无损版差 ≤ 5 毫秒；不去掉时多出来的 ≤ {D_MAX_MS} 毫秒",
              abs(lead_d - lead_w) <= v.n(0.005) and abs(tail_d - tail_w) <= v.n(0.005)
              and extra_lead <= D_MAX_MS and extra_tail <= D_MAX_MS)


# ================================================================ 检查 6：营业曲互相换歌

def tail_fall(x: np.ndarray, span: float) -> dict:
    """一首歌收尾收得急不急：在它最后 span 秒里，任意相邻的两个 100 毫秒之间，音量最多降了多少 dB。

    逐个采样点滑动着量，所以结果和 100 毫秒的格子正好怎么对齐没有关系（硬砍一刀，不管砍在哪里都量得到）。
    文件放完以后算没有声音（-99）。前一个 100 毫秒已经低于 SILENCE_DB（本来就听不见了）的地方不算。
    返回 drop（最多降多少 dB）、before_end（那一处分界离文件结尾多少秒）、up / lo（分界前、后各 100 毫秒的音量）、
    last（文件最后 100 毫秒的音量）。
    """
    w = v.n(0.1)
    m = min(len(x), v.n(span) + w)                       # 往前多带 100 毫秒：最早的那个分界也要有「前一个 100 毫秒」
    seg = np.concatenate([x[len(x) - m:].astype(np.float64), np.zeros((w, x.shape[1]))])
    c = np.concatenate([[0.0], np.cumsum(np.mean(np.square(seg), axis=1))])
    lv = np.maximum(10.0 * np.log10(np.maximum((c[w:] - c[:-w]) / w, 1e-20)), -99.0)    # lv[i] = seg[i:i+w] 的音量
    out = {"drop": 0.0, "before_end": 0.0, "up": -99.0, "lo": -99.0, "last": float(lv[max(m - w, 0)])}
    if m <= w:
        return out
    up, lo = lv[:m - w + 1], lv[w:m + 1]                 # 第 i 对：前 = seg[i:i+w]，后 = seg[i+w:i+2w]，分界在 i+w
    drop = np.where(up >= SILENCE_DB, up - lo, 0.0)
    k = int(np.argmax(drop))
    out.update(drop=float(drop[k]), before_end=(m - (k + w)) / SR, up=float(up[k]), lo=float(lo[k]))
    return out


def sudden_fall(x: np.ndarray, i0: int, i1: int) -> tuple:
    """x 的第 i0～i1 个采样点这一段里，任意相邻的两个 100 毫秒之间，音量最多突然降了多少 dB。

    返回（降了多少 dB, 那一处分界是第几个采样点）。第二轮复查后加（卡 W10 的 X1，用在 check_handoff 的 (c)）。
    和 tail_fall 同一个量法：逐个采样点滑动着量，所以结果和 100 毫秒的格子正好怎么对齐没有关系。
    两个 100 毫秒都要整个落在这一段里；前一个 100 毫秒已经低于 SILENCE_DB（本来就听不见了）的地方不算；
    这一段不到 200 毫秒（放不下两个 100 毫秒）时量不了，返回 (0.0, i0)。
    """
    w = v.n(0.1)
    i0, i1 = max(i0, 0), min(i1, len(x))
    if i1 - i0 < 2 * w:
        return 0.0, i0
    c = np.concatenate([[0.0], np.cumsum(np.mean(np.square(x[i0:i1].astype(np.float64)), axis=1))])
    lv = np.maximum(10.0 * np.log10(np.maximum((c[w:] - c[:-w]) / w, 1e-20)), -99.0)    # lv[i] = x[i0+i : i0+i+w] 的音量
    drop = np.where(lv[:-w] >= SILENCE_DB, lv[:-w] - lv[w:], 0.0)                       # 第 i 对的分界在 i0 + i + w
    k = int(np.argmax(drop))
    return float(drop[k]), i0 + k + w


def copied_span(lay: dict, f0: int, count: int) -> tuple | None:
    """成品里从第 f0 个采样点起的 count 个采样点，整个落在计划里哪一段「原样照抄」的地方。

    返回（这一段在成品里的起点, 终点, 在原曲里的起点），都是采样点；不是整个落在同一段里（碰到淡入、淡出、接缝）就返回 None。
    """
    return next(((o0, o1, s0) for o0, o1, s0 in lay["copies"] if o0 <= f0 and f0 + count <= o1), None)


def original_jump(dec: np.ndarray, src: np.ndarray | None, lay: dict | None, gain: float, f0: int) -> tuple:
    """成品（MP3 解码后）里从第 f0 个采样点起的两个 100 毫秒，是不是「原曲本来的起伏」。返回（是不是, 为什么）。

    小克 2026-12-08 加（营业曲 C 进来以后）。C 的开头是「弹一个音、散掉、再弹一个音」：正拍之后 2 秒有一处
    从 -35 dBFS 回到 -21 dBFS（+13.6 dB），超过了 6.5 的 12 dB。可是这一下是 Suno 原曲自己的起伏，
    和换歌没有关系。6.5 要抓的是剪出来的毛病（硬切、断档、杂音），不是曲子自己的强弱。
    这样的地方三首营业曲都有（卡 W10 复查时每 10 毫秒挪一次格子，整首扫过：C 21 处、A 5 处、B 2～3 处
    （两位复查员数的不一样），全部是「突然变响」，没有一处是变轻）；A、B 以前没碰到，只是 100 毫秒的格子正好没有落在那上面。
    要同时满足三条才算（缺一条就不算，照旧报）：
      (1) 这两个 100 毫秒整个落在计划里「原样照抄」的同一段里：没有碰到淡入、淡出、接缝，也没有伸到文件外面；
      (2) 读得到原曲；
      (3) 这两个 100 毫秒各自的音量，和「原曲 × 增益」同一处的音量差 ≤ OWN_MATCH_DB：
          也就是原曲在这里本来就是这样一轻一响。成品被弄坏了（杂音、断档、压低一截）的地方对不上，照旧报。
    这个函数只管「和原曲对不对得上」，不管是变响还是变轻，也不管附近有没有别的毛病。原曲自己带的断档、压低一截、
    响杂音也「和原曲对得上」：把它们挡在外面的是 check_handoff 的 (c)（只放行变响的；而且这一首附近不能有突然变轻的地方）。
    src 是 int16 的原曲，dec 是浮点的成品，lay 是 layout() 的结果，gain 是增益（倍数）。
    """
    step = v.n(0.1)
    if src is None:
        return False, "读不到原曲"
    if not lay:
        return False, "推不出计划的布局"
    if f0 < 0 or f0 + 2 * step > len(dec):
        return False, "伸到文件外面了"
    span = copied_span(lay, f0, 2 * step)
    if span is None:
        return False, "碰到了动过的地方（淡入、淡出或接缝）"
    s = span[2] + (f0 - span[0])
    if s < 0 or s + 2 * step > len(src):
        return False, "原曲里没有这一段"
    ref = src[s:s + 2 * step].astype(np.float64) / 32768.0 * gain
    got = dec[f0:f0 + 2 * step].astype(np.float64)

    def level(x: np.ndarray) -> float:
        # 和 vlib.level_frames 同一个量法，同样在 -99 封底：原曲那一格是纯数字静音（全 0）、成品同一格是
        # MP3 留下的一点点底噪（-110 dBFS 上下）时，两边都算 -99，对得上；不封底的话会差出 90 dB。
        return max(10.0 * np.log10(max(float(np.mean(np.square(x))), 1e-20)), -99.0)

    diff = max(abs(level(got[:step]) - level(ref[:step])), abs(level(got[step:]) - level(ref[step:])))
    return diff <= OWN_MATCH_DB, f"和原曲同一处最多差 {diff:.1f} dB"


def check_handoff(rep: Report, cid: str, prev: str, nxt: str, plan_all: dict, meta_all: dict,
                  p_dec: np.ndarray, n_dec: np.ndarray, sources: dict | None = None) -> None:
    """照播放器的算法把下一首叠上去：下一首开始 = 上一首开始 + 上一首的 handoff - 下一首的 lead_in

    两种接法，各查各的（第三轮修：用采样点数来分，不再用浮点数的秒）：
      留气口：meta 推出来两首不重叠（重叠 ≤ 0 个采样点）。上一首放完，下一首才进来。
      重叠  ：meta 推出来两首重叠至少 1 个采样点。这时要求下一首的正拍踩在上一首的小节线上。
    哪怕只重叠 1 毫秒也按「重叠」查，6.1 多半会报错：这是有意的。两种接法之间没有「差不多算留气口」的中间状态，
    计划想留气口，就要让 meta 里的 handoff - lead_in ≥ 上一首的 duration（正好相等可以）。

    sources：{曲子: int16 的原曲}，只有自测用（塞一份假的原曲进来）；平常不给，6.5 用到时自己从硬盘读。
    """
    pair = f"{prev}→{nxt}"
    mp, mn, pp = meta_all[prev], meta_all[nxt], plan_all[prev]
    h = mp["handoff"]
    start = h - mn["lead_in"]
    off = int(round(start * SR))
    # 小克 2026-12-07 改：现在的接法是「留一口气」，上一首放完，下一首才进来。
    # 第三轮修（第二轮 N-b）：原来是 `overlap = duration - start; breath = overlap <= 0`，用浮点数的秒来比。
    # B→A 的设计正好是 0，浮点算出来是 -1.4e-14，走哪一支全靠舍入误差的正负号。现在换成整数的采样点数。
    overlap_n = v.n(mp["duration"]) - off
    breath = overlap_n <= 0
    if breath:
        when = (f"上一首的第 {start:.3f} 秒；不重叠：上一首放完之后 {-overlap_n / SR:.3f} 秒（{-overlap_n} 个采样点）下一首才开始，"
                "按「留气口」的接法查")
    else:
        when = f"上一首的第 {start:.3f} 秒；两首重叠 {overlap_n / SR:.3f} 秒（{overlap_n} 个采样点），按「重叠」的接法查"
    rep.check(f"{cid}.0", pair, "下一首开始的时刻", when,
              "下一首不早于上一首的开头（上一首的第 0 秒）开始；留气口还是重叠都可以，各自的要求见 6.1", off >= 0)
    if off < 0:
        return

    # ---- (a) 下一首的第一个正拍落在哪里
    seg = n_dec[:min(len(n_dec), v.n(mn["lead_in"] + 1.5))].astype(np.float64)
    t_on, strength, med = v.strongest_onset(seg, 0.0, mn["lead_in"], 0.12)
    land = start + t_on                                   # 落在上一首的第几秒
    t_src = pp["handoff_at"] + (land - h)                 # 换算成上一首原曲里的时间
    grid = grid_of(prev, pp)
    detail = (f"下一首的正拍实际在它自己的第 {t_on:.4f} 秒（meta 说 {mn['lead_in']} 秒，差 {(t_on - mn['lead_in']) * 1000:+.1f} 毫秒，"
              f"起音强度是这一段中位数的 {strength / max(med, 1e-9):.0f} 倍）")
    if breath:
        # 小克 2026-12-07 改：留气口时不要求踩在上一首的小节线上（Gemini 两次盲听：留白以后听不出、也不需要跨曲对拍）。
        # 这里只查两件事：气口的长短在设计范围里；下一首的正拍确实在 meta 说的地方。
        # 第三轮修（第二轮 N-c）：气口的上限原来写的是 2.0 秒，6.4 的静音上限是 1.2 秒，气口 1.9 秒时这里 PASS、6.4 FAIL。
        # 现在两处用同一个数 SILENCE_MAX_S（1.2 秒）：「多长算太长」只有一个说法了。
        # 两条量的东西不一样：这里是文件之间的空档（按 meta 算）；6.4 是实际听到的静音，
        # 还要加上上一首淡到听不见的尾巴和下一首还很轻的开头，比气口长 0.2 秒左右，所以先碰线的总是 6.4
        # （气口 1.0 秒时 6.4 量到 1.2 秒，刚好过；气口 1.2 秒时这里过、6.4 量到 1.4 秒过不了）。
        # 现在的成品：A→B 气口 0.83 秒、静音 1.0 秒；B→A 气口 0 秒、静音 0.4 秒。
        # 1.2 秒这条线的意思：留两拍（现在的做法）能过，留三拍（静音约 1.6 秒，Gemini 盲听说偏长）过不了。
        gap_n = -overlap_n
        rep.check(f"{cid}.1", pair, "两首之间的气口（上一首的文件放完，到下一首的文件开始）",
                  f"{gap_n / SR:.3f} 秒；下一首的第一个正拍在上一首放完之后 {land - mp['duration']:.3f} 秒；{detail}",
                  f"气口 ≤ {SILENCE_MAX_S} 秒（和 6.4 的静音上限是同一个数；6.4 量的是实际听到的静音，比气口长一点，通常是它先碰线）；"
                  f"正拍和 meta 差 ≤ {HANDOFF_MS:.0f} 毫秒",
                  gap_n <= v.n(SILENCE_MAX_S) and abs(t_on - mn["lead_in"]) * 1000 <= HANDOFF_MS)
        if grid.get("anchor") is not None:
            beat = grid["bar"] / 4
            kb = round((t_src - grid["anchor"]) / beat)
            rep.info(f"{cid}.2", pair, "下一首的正拍离上一首的拍子多远（留气口的接法不要求对上，只是记一下）",
                     f"落在上一首原曲的 {t_src:.4f} 秒，离最近的一拍 {(t_src - (grid['anchor'] + kb * beat)) * 1000:+.1f} 毫秒")
    elif grid.get("anchor") is not None:
        k = round((t_src - grid["anchor"]) / grid["bar"])
        line = grid["anchor"] + k * grid["bar"]
        err = (t_src - line) * 1000
        hint = ""
        if overlap_n < v.n(TINY_OVERLAP_S):
            # 第三轮加：重叠这么短，不像是有意对拍的重叠，多半是想留气口、handoff_at 算早了一点
            hint = (f"；注意：两首只重叠 {overlap_n / SR * 1000:.1f} 毫秒，如果本意是留气口，"
                    "计划里的 handoff_at 要往后挪到 meta 的 handoff - lead_in ≥ duration")
        rep.check(f"{cid}.1", pair, "下一首的第一个正拍落在上一首的小节线上（按之前量好的小节格子）",
                  f"落在上一首原曲的 {t_src:.4f} 秒，第 {k} 条小节线在 {line:.4f} 秒，差 {err:+.1f} 毫秒；{detail}{hint}",
                  f"|差| ≤ {HANDOFF_MS:.0f} 毫秒", abs(err) <= HANDOFF_MS)
        # 独立再量一次：不用现成的格子，直接从上一首最后 40 秒的声音里量八分音符的脉搏
        fade = pp.get("fade_out", 0.0)
        w0, w1 = max(0, v.n(h - 40.0)), v.n(min(h, mp["duration"]) - fade - 0.1)
        per = grid["bar"] / 8
        phase, pulse = v.pulse_phase(p_dec[w0:w1].astype(np.float64), w0 / SR, per)
        perr = (((land - phase + per / 2) % per) - per / 2) * 1000
        text = f"离上一首最后 40 秒的八分音符脉搏 {perr:+.1f} 毫秒（脉搏整齐度 {pulse:.2f}，八分音符 = {per * 1000:.0f} 毫秒）"
        if pulse >= 0.2:
            rep.check(f"{cid}.2", pair, "下一首的第一个正拍落在上一首的拍子上（直接从声音里量脉搏，不用现成的格子）",
                      text, f"|差| ≤ {HANDOFF_MS:.0f} 毫秒", abs(perr) <= HANDOFF_MS)
        else:
            rep.info(f"{cid}.2", pair, "上一首的脉搏不够整齐，这一项量不准", text)
    else:
        # 第三轮加：重叠的接法、上一首又没有登记小节格子时，原来这里什么都不打印（检查悄悄没了）。现在明说查不了。
        rep.warn(f"{cid}.1", pair, "下一首的第一个正拍有没有落在上一首的小节线上：查不了",
                 f"两首重叠 {overlap_n / SR:.3f} 秒，但上一首没有登记小节格子（GRID 里没有 anchor）；{detail}", "")

    # ---- 叠在一起：换歌点前后各 6 秒
    a, b = v.n(h - 6.0), v.n(h + 6.0)
    solo_p, solo_n = np.zeros((b - a, 2)), np.zeros((b - a, 2))
    pa, pe = max(a, 0), min(b, len(p_dec))
    if pe > pa:
        solo_p[pa - a:pe - a] = p_dec[pa:pe]
    ns, ne = max(a, off), min(b, off + len(n_dec))
    if ne > ns:
        solo_n[ns - a:ne - a] = n_dec[ns - off:ne - off]
    mix = solo_p + solo_n
    t_mix, _, _ = v.strongest_onset(mix, a / SR, h, 0.12)
    rep.info(f"{cid}.1", pair, "叠在一起以后，换歌点附近最强的起音", f"在上一首的第 {t_mix:.4f} 秒，离 handoff（{h} 秒）{(t_mix - h) * 1000:+.1f} 毫秒")

    # ---- (b) 重叠部分的峰值
    o0, o1 = max(off, a) - a, max(min(len(p_dec), b) - a, 0)
    whole = v.db(float(np.abs(mix).max()))
    if o1 > o0:
        ov = mix[max(0, o0 - v.n(0.05)):o1 + v.n(0.05)]
        peak, tp = v.db(float(np.abs(ov).max())), v.true_peak_db(ov)
        extra = ""
        if breath:
            extra = f"；meta 推出来两首不重叠，但解码出来的上一首比 meta 写的长，实际叠了 {(o1 - o0) / SR * 1000:.1f} 毫秒"
        rep.check(f"{cid}.3", pair, "两首重叠的那一段，叠起来的峰值",
                  f"采样点峰值 {peak:.2f} dBFS，真峰值 {tp:.2f} dBTP（前后 6 秒整段的峰值 {whole:.2f} dBFS）{extra}",
                  f"≤ {MIX_PEAK_DB} dBFS", max(peak, tp) <= MIX_PEAK_DB)
    else:
        # 第三轮修（第二轮 M2）：不重叠时原来把峰值记成 -200 dBFS 再判 PASS，是一条空的 PASS。现在明说不适用。
        rep.info(f"{cid}.3", pair, "两首重叠的那一段，叠起来的峰值：不适用，两首不重叠，没有叠在一起的地方",
                 f"前后 6 秒整段的峰值 {whole:.2f} dBFS（只是两首各自的峰值，供参考；各自的峰值由 7.2、10.8 把关）")

    # ---- (c) 音量曲线（每 100 毫秒）
    lm, lp, ln = (np.maximum(v.level_frames(s, 0.1), -99.0) for s in (mix, solo_p, solo_n))
    quiet = lm < SILENCE_DB
    change = np.diff(np.concatenate([[0], quiet.astype(np.int8), [0]]))
    qs, qe = np.flatnonzero(change == 1), np.flatnonzero(change == -1)
    longest = float((qe - qs).max() * 0.1) if len(qs) else 0.0
    q_at = float(qs[int(np.argmax(qe - qs))] * 0.1 - 6.0) if len(qs) else 0.0
    rep.check(f"{cid}.4", pair, f"换歌前后 6 秒里没有长时间的静音（低于 {SILENCE_DB:.0f} dBFS）",
              f"最长 {longest:.1f} 秒" + (f"（从换歌点 {q_at:+.1f} 秒起）" if longest else "") + f"；这 12 秒里最轻的 100 毫秒是 {lm.min():.1f} dBFS",
              f"≤ {SILENCE_MAX_S} 秒", longest <= SILENCE_MAX_S + 1e-9)       # + 1e-9：12 × 0.1 在浮点数里比 1.2 大一点点
    centre = len(lm) // 2                                  # 第 centre 帧从换歌点开始
    step = v.n(0.1)
    pw_p, pw_n = 10.0 ** (lp / 10.0), 10.0 ** (ln / 10.0)  # 每一格的功率（判断「这一下是谁变了」时用功率比，不用 dB）
    # 第三轮修（第二轮 M2）。小克 2026-12-07 的改法是：留气口时，只要是某一首「自己的变化」就一律不算突变。
    # 可是不重叠时每一格的总音量就是两首各自相加，任何突变都一定是某一首自己的，结果这一项什么都报不出来。
    # 现在留气口时只有两种变化不算突变，其余照旧算（第五轮又加了第三种 (c)「原曲本来的起伏」，见下面）：
    #   (a) 上一首的收尾：是上一首在变轻；发生在它最后（fade_out + TAIL_EXTRA_S）秒里；而且收得不急
    #       （tail_fall：这一段里任意相邻两个 100 毫秒之间最多降 FADE_STEP_MAX_DB，文件放完以后算静音）。
    #   (b) 下一首从静音里进来：是下一首在变响；发生在它开头 ENTRY_WINDOW_S 秒里；变响之前那一格低于 SILENCE_DB；
    #       而且它的文件最开头 5 毫秒确实是静的（砍掉开头、从很响的地方硬切进来的不算）。
    # 重叠的接法不变：除了正拍那一下，别的突变都算。
    fade = pp.get("fade_out", 0.0)
    tail = tail_fall(p_dec, fade + TAIL_EXTRA_S)
    tail_ok = tail["drop"] <= FADE_STEP_MAX_DB
    tail_from = len(p_dec) - v.n(fade + TAIL_EXTRA_S)      # 上一首的「收尾」从它的第几个采样点开始
    entry_peak = v.db(float(np.abs(n_dec[:v.n(0.005)]).max())) if len(n_dec) else -200.0
    entry_ok = entry_peak <= ENTRY_QUIET_DB
    # 第五轮加（小克 2026-12-08）：留气口时第三种不算突变的变化 —— 原曲本来的起伏（见 original_jump 的说明）。
    #   (c) 四条都满足才算：是某一首自己在变响；另一首在这两个 100 毫秒里都没有声音（低于 SILENCE_DB）；这两个 100 毫秒
    #       整个落在这一首「原样照抄」的地方，而且音量和「原曲 × 增益」同一处对得上；这一首自己在附近没有突然变轻的地方。
    # 复查后改（卡 W10 的 A1，必须改的一条）：只放行变响（delta > 0），变轻的不放行。第一版不分升降，结果原曲自己带的
    #   「压低一截」和低频的响杂音，只要落在换歌前后 6 秒里，6.5 就从 FAIL 变成 PASS（复查员照剪辑脚本的做法编码成 MP3
    #   再解码试过）。曲子自己的起伏（弹一个音）只有变响的沿，音是慢慢散掉的；三首成品整首扫下来，超过 12 dB 的
    #   自然突变 28 处全是变响，所以这样改不影响现有的成品。
    # 第二轮复查后再改（卡 W10 的 X1，也是必须改的）：光「不放行变轻的」还不够。上一版想的是「那些毛病都带一个变轻的沿，
    #   那个沿照旧会报」，这句话不成立：6.5 是按固定的 100 毫秒格子量的，压低一截的起点只要不正好在格子线上，变轻的那一下
    #   就被摊进两格、每格都不到 12 dB，报不出来；只剩变响的那一下，又和原曲对得上，就被放行了（两位复查员各试了几百例：
    #   格子上看得见的毛病里漏掉一成多，个别位置过半）。现在放行之前多查一条（下面的 own_fall）：在这一首自己的声音里、
    #   这一下所在的那一段照抄的地方之内、6.5 看的这 12 秒再两头各加 OWN_FALL_EXTRA_S 秒的范围里，挪着格子量
    #   （sudden_fall），只要有一处突然变轻超过 JUMP_DB，这一段里变响的就都不放行，原因写在「其他突变」那一条后面。
    #   - 只量照抄的那一段：淡出里本来就有变轻得快的地方（营业曲 A 的收尾有一下 -19.6 dB），那归 (a) 管，不能算进来。
    #   - 范围取整个检查范围、不只是这一下的前后一两秒：压低得久一些（好几秒）的也要看得见。
    #   - 现在的成品离 12 dB 这条线还远：四个方向量到的最大值是 8.6 dB（营业曲 A 淡出之前）和 8.4 dB（B、C 的开头）。
    #   改完以后仍然放得过去的（已知限度。下面的比例是第三轮复查密着扫出来的：两位各自造了十几万例、两万例，
    #   说的都是「格子上本来看得见的毛病里，原曲也带着时放过去多少」。前三种光看音量分不出来，要靠耳朵）：
    #   - 原曲自带的压低正好压在音乐本来在变响的地方：「压低的深度 − 那里本来变响的幅度」不超过 12 dB 就量不到。
    #     三首里本来变响最多的是营业曲 A 的第一个音（0.14 秒，约 16 dB；它前面是静音，开头的压低没有「变轻」可量），
    #     所以深到 25 dB 上下的都可能漏：压低 0.3 秒，15 dB 的漏一成多，20 dB 的约 4%，25 dB 的不到 1%，
    #     30 dB 和整段断掉的不漏。漏得最集中的就是营业曲 A 开头的半秒，而 A 是两对里都有的下一首，试听时要留意；
    #   - 原曲自带的 0.1～0.3 秒响杂音，后面紧跟着本来就响的音：回落不到 12 dB，和「弹一个音」一个样子（漏一成上下）；
    #   - 慢慢轻下去再一下子回来、一下子响起来再慢慢轻回去：没有突然变轻的沿，和真的弹一个音分不出来，设计上就放行
    #     （自测里的 sag、swell 就是这个形状）。这一类漏四成到八成多；
    #   - 变轻的那一下落在量的范围之外（压低了很久才回来；实际量得到的是换歌点前后约 7.9 秒，最外面 0.1 秒量不到），
    #     或者落在淡入、淡出、接缝里，或者紧挨着它们的 100 毫秒里（变轻的沿前后各要有一个完整的 100 毫秒落在照抄的
    #     那一段里才量得到）。其中「照抄段最后 100 毫秒」这一条（第三轮的 X2：上一首淡出之前的一声响杂音，比音乐响
    #     12～30 dB，回落的那一下被 (a) 当成正常的收尾）有现成的改法：下面 own_fall 的范围在照抄段结尾多伸一个 step。
    #     两位复查员在内存里试过管用；这一版没有改（改判定要再请人查一轮），待办记在 AGENT_LOG 卡 W10 的第三轮；
    #   - 原来就有、不是这几轮改出来的：0.1 秒的断档不在格子线上时，两个沿都被摊开，6.5 一直看不见
    #     （全是 0 的断档另有 10.5 在查）。这一种不是量不到：不看格子、直接挪着量，九成以上看得见。这一版没有加，
    #     因为营业曲 C 的 56 秒处自己就有一下 11.3 dB，离 12 dB 只差 0.7，要不要加以后再权衡。
    #     同样原来就有的两处：只断一个声道几乎看不见（两个声道合起来量只差 3 dB）；下一首开头 0.5 秒里的深压低或断档，
    #     就算只有成品坏，也会被 (b) 当成「从静音里进来」。
    # 排在 (a)(b) 后面：(a)(b) 认的变化归它们；它们不认的开头、收尾的变化，落在照抄的地方并且和原曲对得上的，也归这一条
    #   （硬切进来的开头不会：第一对 100 毫秒有一半在文件开始之前，不在照抄的地方）。
    # 原曲和布局用到时才读，读不到就不算（照旧报）；没有放行的原因写在「其他突变」那一条后面（卡 W10 的 C2）。
    # 已知的小毛病（卡 W10 的 C1，原来就有，不是这次改出来的）：6.5 的结果和 100 毫秒的格子落在哪里有关。营业曲 A 文件
    #   开头的第一个音（-40 → -24 dBFS），在某一种格子相位下（下一首晚 60 毫秒进来）既不算「从静音里进来」（前一格不低于
    #   -45 dBFS），又有一格压在淡入上、不算照抄，会报 FAIL。现在的计划不在那个相位上。格子落在下一首的哪里，只看
    #   下一首自己的 lead_in（它的开头留多长），和上一首的 handoff_at 没有关系（第二轮复查 X2）：以后改营业曲 A 开头的剪法，
    #   6.5 突然报「换歌点 -1.4 秒，下一首自己的变化」时，先想到这个。要根治，得让这一条在淡入那一段里拿
    #   「原曲 × 增益 × 淡入曲线」来比。
    src_cache, lay_cache, fall_cache = dict(sources or {}), {}, {}

    def original(key: str, dec: np.ndarray, f0: int) -> tuple:
        if key not in src_cache:
            try:
                src_cache[key] = v.read_wav_int16(v.src_wav(key, plan_all[key]))
            except Exception:  # noqa: BLE001  读不到原曲：这一条不适用
                src_cache[key] = None
        if key not in lay_cache:
            try:
                lay_cache[key] = layout(plan_all[key], meta_all[key])
            except Exception:  # noqa: BLE001  计划推不出布局：这一条不适用
                lay_cache[key] = None
        gain = 10.0 ** (meta_all[key].get("gain_db", 0.0) / 20.0)
        return original_jump(dec, src_cache[key], lay_cache[key], gain, f0)

    def own_fall(key: str, dec: np.ndarray, f0: int, shift: int) -> tuple:
        """这一首自己在附近最多突然变轻多少 dB、那一处在换歌点前后几秒（范围和理由见上面 X1 那一段）。

        只在 original() 认了以后才调用（这时布局一定推得出来，这两格也一定落在某一段照抄的地方里）。
        f0 是这一首自己的第几个采样点；shift 是这一首的第 0 个采样点在上一首时间轴上的位置（上一首是 0，下一首是 off）。
        同一首的同一段只量一次。
        """
        span = copied_span(lay_cache[key], f0, 2 * step)
        if (key, span[0]) not in fall_cache:
            extra = v.n(OWN_FALL_EXTRA_S)
            drop, at = sudden_fall(dec, max(span[0], a - extra - shift), min(span[1], b + extra - shift))
            fall_cache[(key, span[0])] = (drop, (at + shift - (a + centre * step)) / SR)
        return fall_cache[(key, span[0])]

    odd, expected, normal, own = [], [], [], []
    for k in range(len(lm) - 1):
        delta = lm[k + 1] - lm[k]
        if abs(delta) <= JUMP_DB or max(lm[k], lm[k + 1]) < SILENCE_DB:
            continue
        when = (k + 1 - centre) * 0.1
        if delta > 0 and centre - 1 <= k + 1 <= centre + 1:
            expected.append(f"{delta:+.1f} dB（换歌点 {when:+.1f} 秒，下一首的正拍）")
            continue
        # 这一下是谁的能量变了：看两首各自的功率，朝总音量变化的方向各变了多少，变得多的那一首算
        # （原来是比各自的 dB 变化，上一首从 -69 掉到 -99 dBFS 这种听不见的变化也会被算成「上一首自己的变化」）
        sign = 1.0 if delta > 0 else -1.0
        by_prev = sign * (pw_p[k + 1] - pw_p[k]) >= sign * (pw_n[k + 1] - pw_n[k])
        own_db = (lp[k + 1] - lp[k]) if by_prev else (ln[k + 1] - ln[k])
        who = "上一首" if by_prev else "下一首"
        label = f"{who}自己的变化" if (breath or abs(own_db) > JUMP_DB) else "两首叠出来的"
        edge = a + (k + 1) * step                          # 这两格的分界，在上一首的时间轴上是第几个采样点
        if breath and by_prev and delta < 0 and edge - step >= tail_from and tail_ok:
            normal.append(f"{delta:+.1f} dB（换歌点 {when:+.1f} 秒，上一首收尾）")
            continue
        if breath and not by_prev and delta > 0 and edge - off < v.n(ENTRY_WINDOW_S) and ln[k] < SILENCE_DB and entry_ok:
            normal.append(f"{delta:+.1f} dB（换歌点 {when:+.1f} 秒，下一首从静音里进来）")
            continue
        why = ""
        if breath and delta > 0:                           # (c) 只看变响的；变轻的不放行，也不用写原因
            other = ln if by_prev else lp                  # 另一首在这两格里的音量
            if max(other[k], other[k + 1]) >= SILENCE_DB:
                why = "；不算原曲本来的起伏：另一首在这里还有声音"
            else:
                key, own_dec, shift = (prev, p_dec, 0) if by_prev else (nxt, n_dec, off)
                f0 = a + k * step - shift                  # 这两格在这一首自己的文件里从第几个采样点起
                same, reason = original(key, own_dec, f0)
                if same:
                    drop, where = own_fall(key, own_dec, f0, shift)
                    if drop <= JUMP_DB:
                        own.append(f"{delta:+.1f} dB（换歌点 {when:+.1f} 秒，{who}；它自己附近最多突然变轻 {drop:.1f} dB）")
                        continue
                    reason = (f"和原曲对得上，可是这一首自己在附近突然变轻过 {drop:.1f} dB（换歌点 {where:+.2f} 秒，挪着格子量的），"
                              "像原曲自带的断档、压低一截或杂音")
                why = f"；不算原曲本来的起伏：{reason}"
        odd.append(f"{delta:+.1f} dB（换歌点 {when:+.1f} 秒，{label}{why}）")
    if breath:
        tail_text = (f"上一首最后 {fade + TAIL_EXTRA_S:.2f} 秒里相邻两个 100 毫秒之间最多降 {tail['drop']:.1f} dB"
                     + (f"（在结尾前 {tail['before_end'] * 1000:.0f} 毫秒：{tail['up']:.1f} → {tail['lo']:.1f} dBFS）" if tail["drop"] > 0 else "")
                     + f"，最后 100 毫秒 {tail['last']:.1f} dBFS；下一首文件最开头 5 毫秒的峰值 {entry_peak:.1f} dBFS")
        if not tail_ok:
            odd.append(f"上一首收尾太急：结尾前 {tail['before_end'] * 1000:.0f} 毫秒处，100 毫秒之内从 {tail['up']:.1f} 掉到 {tail['lo']:.1f} dBFS"
                       f"（降 {tail['drop']:.1f} dB，上限 {FADE_STEP_MAX_DB:.0f} dB）")
        if not entry_ok and any("下一首自己的变化" in q for q in odd):
            odd.append(f"下一首不是从静音里进来的：文件最开头 5 毫秒的峰值 {entry_peak:.1f} dBFS（要 ≤ {ENTRY_QUIET_DB:.0f} dBFS）")
        rep.check(f"{cid}.5", pair,
                  f"相邻两个 100 毫秒之间没有超过 {JUMP_DB:.0f} dB 的突变（下一首的正拍、上一首的收尾、下一首从静音里进来、原曲本来的起伏除外）",
                  f"正拍那一下：{'、'.join(expected) or '没有超过 12 dB'}；留气口时算正常的：{'、'.join(normal) or '无'}；"
                  f"原曲本来的起伏（照抄的地方，和原曲对得上）：{'、'.join(own) or '无'}；"
                  f"{tail_text}；其他突变：{'、'.join(odd) or '无'}",
                  f"其他突变：无。留气口时只有三种变化算正常：上一首最后（fade_out + {TAIL_EXTRA_S}）秒里变轻，"
                  f"而且任意相邻两个 100 毫秒之间降 ≤ {FADE_STEP_MAX_DB:.0f} dB；下一首开头 {ENTRY_WINDOW_S} 秒里"
                  f"从静音（< {SILENCE_DB:.0f} dBFS，文件最开头 5 毫秒峰值 ≤ {ENTRY_QUIET_DB:.0f} dBFS）变响；"
                  f"原曲本来的起伏（只算突然变响的：只有一首在响，这两个 100 毫秒落在它原样照抄的地方，"
                  f"音量和原曲 × 增益各差 ≤ {OWN_MATCH_DB:g} dB；而且这一首在换歌点前后 {6 + OWN_FALL_EXTRA_S:g} 秒、"
                  f"同一段照抄的地方里，挪着格子量也没有超过 {JUMP_DB:.0f} dB 的突然变轻。"
                  "分不出来的几种见代码里 (c) 的说明：压得浅又正好压在变响的地方、响杂音后面紧跟着响的音、压低了很久才回来）",
                  not odd)
    else:
        rep.check(f"{cid}.5", pair, f"相邻两个 100 毫秒之间没有超过 {JUMP_DB:.0f} dB 的突变（下一首的正拍除外）",
                  f"正拍那一下：{'、'.join(expected) or '没有超过 12 dB'}；其他突变：{'、'.join(odd) or '无'}",
                  "其他突变：无", not odd)
    last_s = lm[centre - 10:centre]
    rep.info(f"{cid}.5", pair, "换歌点前 1 秒的音量（每 100 毫秒）", " ".join(f"{q:.0f}" for q in last_s) + f" dBFS → 正拍 {lm[centre]:.0f} dBFS")
    rep.note(f"{pair}：换歌点前后 6 秒的音量曲线（每 100 毫秒一个，dBFS；第 61 个数从换歌点开始；-99 = 没有声音）",
             "叠在一起：" + " ".join(f"{q:.0f}" for q in lm) + "\n\n"
             "只有上一首：" + " ".join(f"{q:.0f}" for q in lp) + "\n\n"
             "只有下一首：" + " ".join(f"{q:.0f}" for q in ln))

    # ---- (d) 上一首放到最后一个采样点时是不是已经没声音了
    m5 = v.n(0.005)
    end5, end50 = p_dec[-m5:], p_dec[-v.n(0.05):]
    rep.check(f"{cid}.6", pair, "上一首（MP3 解码后）放到最后已经没声音",
              f"最后一个采样点 {v.db(float(np.abs(p_dec[-1]).max())):.1f} dBFS；最后 5 毫秒 RMS {v.db(v.rms(end5)):.1f}、峰值 {v.db(float(np.abs(end5).max())):.1f} dBFS；"
              f"最后 50 毫秒 RMS {v.db(v.rms(end50)):.1f} dBFS",
              "最后 5 毫秒峰值 ≤ -60 dBFS", v.db(float(np.abs(end5).max())) <= -60.0)

    # ---- (e) 重叠的时候两首的音有没有相冲（差半音）
    if o1 > o0:
        seg_p, seg_n = solo_p[o0:o1], solo_n[o0:o1]
        lvl_p, lvl_n = v.db(v.rms(seg_p)), v.db(v.rms(seg_n))
        if min(lvl_p, lvl_n) < -40.0 or (o1 - o0) < v.n(0.5):
            rep.info(f"{cid}.7", pair, "重叠时两首的音有没有相冲",
                     f"重叠 {(o1 - o0) / SR:.2f} 秒，上一首 {lvl_p:.1f} dBFS、下一首 {lvl_n:.1f} dBFS：太短或其中一首太轻，不会相冲，不用量")
        else:
            cp, cn = v.chroma(seg_p), v.chroma(seg_n)
            top_p = [k for k in np.argsort(cp)[::-1] if cp[k] >= 0.10]
            top_n = [k for k in np.argsort(cn)[::-1] if cn[k] >= 0.10]
            clash = [(v.NOTE_NAMES[i], v.NOTE_NAMES[j]) for i in top_p for j in top_n if (i - j) % 12 in (1, 11)]
            names_p = "、".join(f"{v.NOTE_NAMES[k]} {cp[k] * 100:.0f}%" for k in top_p)
            names_n = "、".join(f"{v.NOTE_NAMES[k]} {cn[k] * 100:.0f}%" for k in top_n)
            text = (f"重叠 {(o1 - o0) / SR:.2f} 秒（上一首 {lvl_p:.1f} dBFS，下一首 {lvl_n:.1f} dBFS）；"
                    f"上一首主要的音：{names_p}；下一首主要的音：{names_n}；差半音的：{clash or '无'}")
            if clash:
                rep.warn(f"{cid}.7", pair, "重叠时两首的主要音里有差半音的（可能听起来相冲，要用耳朵确认）", text)
            else:
                rep.check(f"{cid}.7", pair, "重叠时两首的主要音（各占 10% 以上能量的音名）没有差半音的", text, "无", True)

        # ---- (f) 重叠的时候，两首的起音有没有错开成「双音」（响度相近、前后差 15～80 毫秒）
        def loud_onsets(sig: np.ndarray) -> list:
            nov = v.novelty(sig)
            peaks, _ = signal.find_peaks(nov, height=2.0, distance=v.n(0.04))
            found = []
            for q in peaks:
                if o0 <= q < o1:
                    lvl = v.db(float(np.abs(sig[q:q + v.n(0.03)]).max()))
                    if lvl >= -35.0:
                        found.append((int(q), lvl))
            return found

        on_p, on_n = loud_onsets(solo_p), loud_onsets(solo_n)
        flams = [f"换歌点 {(i - (v.n(h) - a)) / SR:+.3f} 秒：两个起音差 {abs(j - i) / SR * 1000:.0f} 毫秒（{li:.0f} / {lj:.0f} dBFS）"
                 for i, li in on_p for j, lj in on_n if v.n(0.015) < abs(j - i) <= v.n(0.08) and abs(li - lj) <= 15.0]
        text = f"重叠时上一首有 {len(on_p)} 个够响的起音，下一首有 {len(on_n)} 个；错开的：{'；'.join(flams) or '无'}"
        what = "重叠时两首的起音没有错开成「双音」（都高于 -35 dBFS、响度差 15 dB 以内、前后差 15～80 毫秒）"
        if flams:
            rep.warn(f"{cid}.9", pair, what, text, "无")
        else:
            rep.check(f"{cid}.9", pair, what, text, "无", True)
    else:
        # 第三轮加：不重叠时这两项原来直接不出现在表里，看不出是「查过没问题」还是「没查」。现在明说不适用。
        rep.info(f"{cid}.7", pair, "重叠时两首的音有没有相冲：不适用", "两首不重叠，没有同时响的地方")
        rep.info(f"{cid}.9", pair, "重叠时两首的起音有没有错开成「双音」：不适用", "两首不重叠，没有同时响的地方")

    # ---- (g) 上一首的原曲里，handoff_at 那里是不是本来就有一个起音（说明这条小节线是真的）
    src_prev = v.read_wav_int16(v.src_wav(prev, pp))
    t_h = pp["handoff_at"]
    s0, s1 = max(0, v.n(t_h - 12.0)), min(len(src_prev), v.n(t_h + 12.0))
    if v.n(t_h + 0.1) < len(src_prev):
        nov = v.novelty(src_prev[s0:s1].astype(np.float64) / 32768.0)
        peaks, props = signal.find_peaks(nov, distance=v.n(0.05), height=0.0)
        centre_s = v.n(t_h) - s0
        near = [(int(q), float(hh)) for q, hh in zip(peaks, props["peak_heights"]) if abs(q - centre_s) <= v.n(0.05)]
        if near:
            q, hh = max(near, key=lambda item: item[1])
            rank = float((props["peak_heights"] < hh).mean() * 100)
            rep.info(f"{cid}.8", pair, f"上一首的原曲在 handoff_at（{t_h} 秒）附近本来的起音",
                     f"前后 50 毫秒里最强的在 {(q - centre_s) / SR * 1000:+.1f} 毫秒，强度超过前后 12 秒里 {rank:.0f}% 的起音")
        else:
            rep.info(f"{cid}.8", pair, f"上一首的原曲在 handoff_at（{t_h} 秒）附近本来的起音", "前后 50 毫秒里没有起音")
    else:
        rep.info(f"{cid}.8", pair, "上一首的原曲在 handoff_at 附近本来的起音", "handoff_at 已经在原曲结尾之外，量不了")
    del src_prev


# ================================================================ 检查 7：响度（MP3 编码以后）

def check_loudness(rep: Report, keys: list, plan_all: dict, meta_all: dict, ffmpeg: str, dec_paths: dict) -> None:
    """7.7（换歌时的响度落差）只算会轮流放的那几对，见 handoff_pairs。"""
    ends = {}
    for k in keys:
        plan, meta = plan_all[k], meta_all[k]
        target = plan.get("lufs", -16.0)
        mp3, wav = v.PUBLIC / meta["file"], v.SUNO_OUT / f"{k}.wav"
        r = v.ebur128(ffmpeg, mp3)
        x = v.read_wav(dec_paths[k])
        own_i, own_tp = v.integrated_lufs(x), v.true_peak_db(x)
        text = f"{r['I']:.1f} LUFS（目标 {target}，差 {r['I'] - target:+.1f}）；我自己量到两位小数是 {own_i:.2f}（差 {own_i - target:+.2f}）"
        limit = f"ffmpeg 的读数和目标差 ≤ {LUFS_TOL} LU"
        ok_ffmpeg = abs(r["I"] - target) <= LUFS_TOL + 1e-9
        if ok_ffmpeg and abs(own_i - target) > LUFS_TOL + 1e-9:
            # ffmpeg 只给一位小数，四舍五入以后刚好压线；多量一位就已经在线外了。不能算干干净净的 PASS
            rep.warn("7.1", k, "MP3 整体响度：ffmpeg 的一位小数读数刚好压线，量到两位小数已经超出", text, limit)
        else:
            rep.check("7.1", k, "MP3 整体响度（ffmpeg ebur128，只显示一位小数）", text, limit, ok_ffmpeg)
        rep.check("7.2", k, "MP3 真峰值（ffmpeg ebur128）", f"{r['TP']:.1f} dBTP", f"≤ {MP3_TP_MAX} dBTP", r["TP"] <= MP3_TP_MAX)
        rep.info("7.3", k, "MP3 响度范围 LRA", f"{r['LRA']:.1f} LU")
        rw = v.ebur128(ffmpeg, wav)
        rep.check("7.5", k, "编码之前的无损版：响度到目标，真峰值留够余量",
                  f"{rw['I']:.1f} LUFS、{rw['TP']:.1f} dBTP；编码后响度变了 {r['I'] - rw['I']:+.1f} LU，真峰值变了 {r['TP'] - rw['TP']:+.1f} dB；"
                  f"meta 写的是编码后的 MP3：{meta['lufs']} LUFS、{meta['true_peak']} dBTP（这次量 MP3 是 {r['I']:.1f}、{r['TP']:.1f}）",
                  "无损版响度和目标差 ≤ 0.1 LU、真峰值 ≤ -1.5 dBTP；meta 和 MP3 的读数一致",
                  abs(rw["I"] - target) <= 0.1 + 1e-9 and rw["TP"] <= -1.5 + 1e-9
                  and abs(r["I"] - meta["lufs"]) <= 0.05 and abs(r["TP"] - meta["true_peak"]) <= 0.05)
        rep.check("7.4", k, "我自己实现的 BS.1770 量法和 ffmpeg 的读数一致（互相核对）",
                  f"响度 {own_i:.2f} LUFS（ffmpeg {r['I']:.1f}），真峰值 {own_tp:.2f} dBTP（ffmpeg {r['TP']:.1f}）",
                  "响度差 ≤ 0.2 LU，真峰值差 ≤ 0.5 dB", abs(own_i - r["I"]) <= 0.2 and abs(own_tp - r["TP"]) <= 0.5)
        ten = 10 * SR
        first, last = x[:ten], x[-ten:]
        st_f, st_l = v.short_term(first), v.short_term(last)
        i_f, i_l = v.integrated_lufs(first), v.integrated_lufs(last)
        ff_f = v.ebur128(ffmpeg, mp3, start=0.0, end=10.0)["I"]
        ff_l = v.ebur128(ffmpeg, mp3, start=meta["duration"] - 10.0, end=meta["duration"])["I"]
        ends[k] = (i_f, i_l)
        rep.info("7.6", k, "头 10 秒 / 尾 10 秒的响度",
                 f"头 10 秒 {i_f:.1f} LUFS（ffmpeg {ff_f:.1f}；3 秒短时响度 {st_f.min():.1f}～{st_f.max():.1f}）；"
                 f"尾 10 秒 {i_l:.1f} LUFS（ffmpeg {ff_l:.1f}；短时 {st_l.min():.1f}～{st_l.max():.1f}）")
        if plan["mode"] == "loop":
            ls, le = loop_points(meta)
            body = v.integrated_lufs(x[ls:le])
            intro = v.integrated_lufs(x[:ls])
            rep.info("7.8", k, "前奏和循环体各自的响度（循环起来以后听到的只有循环体）",
                     f"前奏 {intro:.1f} LUFS，循环体 {body:.1f} LUFS，整个文件 {own_i:.1f} LUFS")
        del x
    songs = [k for k in keys if plan_all[k]["mode"] == "song"]
    for prev, nxt in handoff_pairs(plan_all, songs)[0]:
        diff = ends[nxt][0] - ends[prev][1]
        rep.info("7.7", f"{prev}→{nxt}", "换歌时的响度落差：下一首头 10 秒 - 上一首尾 10 秒",
                 f"{ends[nxt][0]:.1f} - ({ends[prev][1]:.1f}) = {diff:+.1f} LU")


# ================================================================ 写报告

def md_cell(text: str) -> str:
    return str(text).replace("|", "\\|").replace("\n", " ")


def auto_section(rep: Report, plan_hash: str, meta_hash: str, exit_code: int) -> str:
    lines = [AUTO_BEGIN, "",
             f"计划 `{v.rel(v.PLAN_PATH)}` 的指纹 `{plan_hash}`，说明文件 `{v.rel(v.META_PATH)}` 的指纹 `{meta_hash}`。",
             f"合计：PASS {rep.count('PASS')}，FAIL {rep.count('FAIL')}，WARN {rep.count('WARN')}，INFO {rep.count('INFO')}；退出码 {exit_code}。",
             "", "| 结果 | 编号 | 曲子 | 检查什么 | 量到的 | 门槛 |", "|---|---|---|---|---|---|"]
    for r in rep.rows:
        lines.append(f"| {r['status']} | {r['id']} | {r['track']} | {md_cell(r['what'])} | {md_cell(r['measured'])} | {md_cell(r['threshold'])} |")
    lines += ["", "### 附：曲线和明细", ""]
    for title, body in rep.notes:
        lines += [f"**{title}**", "", body, ""]
    lines.append(AUTO_END)
    return "\n".join(lines)


def write_report(rep: Report, plan_hash: str, meta_hash: str, exit_code: int) -> None:
    section = auto_section(rep, plan_hash, meta_hash, exit_code)
    if REPORT_PATH.exists():
        text = REPORT_PATH.read_text(encoding="utf-8")
        if AUTO_BEGIN in text and AUTO_END in text:
            head, rest = text.split(AUTO_BEGIN, 1)
            tail = rest.split(AUTO_END, 1)[1]
            text = head + section + tail
        else:
            text = text.rstrip("\n") + "\n\n" + section + "\n"
    else:
        text = "# Suno 的几首曲子：信号层面的核对\n\n" + section + "\n"
    REPORT_PATH.write_text(text, encoding="utf-8", newline="\n")
    print(f"报告的自动生成段已写进 {v.rel(REPORT_PATH)}", flush=True)


# ================================================================ 主流程

def load_json(path: Path) -> dict:
    return json.loads(path.read_text(encoding="utf-8"))


def guard(rep: Report, cid: str, track: str, fn, *args):
    """跑一项检查；检查本身出错（比如计划改了以后数组越界）也记成 FAIL，不让整个脚本停下来"""
    try:
        return fn(*args)
    except Exception as exc:  # noqa: BLE001
        traceback.print_exc()
        rep.check(cid, track, f"{fn.__name__} 没跑完（检查本身出错）", f"{type(exc).__name__}: {exc}", "能跑完", False)
        return None


def main() -> int:
    ap = argparse.ArgumentParser(description="核对 Suno 几首曲子的剪辑（信号层面）")
    ap.add_argument("--write-report", action="store_true", help="把结果表格写进 verify_signal.md 的自动生成段")
    ap.add_argument("--plan", type=Path, default=v.PLAN_PATH, help="换一份计划文件（只在自测时用）")
    ap.add_argument("--meta", type=Path, default=v.META_PATH, help="换一份 meta 文件（只在自测时用）")
    args = ap.parse_args()
    custom = args.plan.resolve() != v.PLAN_PATH.resolve() or args.meta.resolve() != v.META_PATH.resolve()
    if custom and args.write_report:
        print("用了 --plan / --meta 的时候不写报告（那是自测用的假数据）")
        return 2

    plan_all, meta_all = load_json(args.plan), load_json(args.meta)
    keys = [k for k in plan_all if not k.startswith("_")]
    ffmpeg = v.find_ffmpeg()
    ffprobe = v.find_ffprobe(ffmpeg)
    rep = Report()
    plan_hash = hashlib.sha1(args.plan.read_bytes()).hexdigest()[:8]
    meta_hash = hashlib.sha1(args.meta.read_bytes()).hexdigest()[:8]
    print(f"计划 {v.rel(args.plan)}（{plan_hash}），说明 {v.rel(args.meta)}（{meta_hash}）"
          + ("【自测：用的不是仓库里的文件】" if custom else ""), flush=True)

    missing = [k for k in keys if k not in meta_all]
    rep.check("0.1", "all", "计划里的每首歌在 meta 里都有", f"缺 {missing or '无'}", "不缺", not missing)
    for k in keys:
        same = plan_all[k]["mode"] == meta_all.get(k, {}).get("mode")
        if not same:
            rep.check("0.1", k, "计划和 meta 的 mode 一样", f"{plan_all[k]['mode']} / {meta_all.get(k, {}).get('mode')}", "一样", False)
    keys = [k for k in keys if k in meta_all]

    # 小克 2026-12-08 加：计划里写了 "source" 的曲子是同一首原曲的另一种剪法（营业曲 A 的单独循环版），
    # 小节线是原曲的性质，所以格子直接用原曲那一首的；原曲文件也读那一首的（见 vlib.src_wav）。
    # 收尾改（R4A-07）：
    #   (1) 0.3 原来查的是「source 这个名字在计划里有没有」。可是剪辑脚本只要 <source>_src.wav 在就能剪：哪天把轮流放的 biz_a
    #       从计划里删掉、只留 biz_a_loop，剪得出来，这里却报 FAIL。现在查真正用得到的两样：原曲文件在不在，小节格子借不借得到。
    #   (2) 格子不再抄进 GRID 这张全局的表，各项检查自己通过 grid_of(key, plan) 去取（直接调用检查函数的地方不用再自己抄一遍）。
    for k in keys:
        s = v.source_key(k, plan_all[k])
        if s != k:
            path = v.src_wav(k, plan_all[k])
            has_grid = bool(grid_of(k, plan_all[k]).get("bar"))
            rep.check("0.3", k, "计划里写了 source：那一首的原曲文件在，小节格子也借得到",
                      f"source = {s}；原曲 {v.rel(path)} {'在' if path.exists() else '不在'}；"
                      + (f"小节格子用 {k if k in GRID else s} 的" if has_grid
                         else "这一首和它的 source 都没有登记小节格子（9.1、9.2、9.5、9.6 查不了）"),
                      "原曲文件在，小节格子有", path.exists() and has_grid)

    bias = v.onset_bias()
    rep.info("0.2", "all", "起音检测器的偏差（用合成的拨弦音校准）",
             f"中位数 {bias[0]:+.1f} 毫秒（{bias[1]:+.1f}～{bias[2]:+.1f}）")

    with tempfile.TemporaryDirectory(prefix="suno_verify_") as tmp:
        tmp_dir = Path(tmp)
        dec, dec_raw = {}, {}
        for k in keys:
            dec[k], dec_raw[k] = tmp_dir / f"{k}_dec.wav", tmp_dir / f"{k}_raw.wav"
            v.decode_mp3(ffmpeg, v.PUBLIC / meta_all[k]["file"], dec[k], trim=True)
            v.decode_mp3(ffmpeg, v.PUBLIC / meta_all[k]["file"], dec_raw[k], trim=False)

        for k in keys:
            plan, meta = plan_all[k], meta_all[k]
            # 收尾改（R4A-07）：原曲读不到（比如 source 写错了名字）时，原来整个脚本在这里停掉：没有合计，后面的曲子都不查。
            # 现在记一条 FAIL，跳过这一首的逐项核对，接着查别的曲子（无损成品读不到也一样处理）。
            paths = (v.src_wav(k, plan), v.SUNO_OUT / f"{k}.wav")
            try:
                src, out = v.read_wav_int16(paths[0]), v.read_wav_int16(paths[1])
            except Exception as exc:  # noqa: BLE001
                why = f"{type(exc).__name__}" + (f": {exc}" if isinstance(exc, ValueError) else "")   # 找不到文件的报错里有本机的绝对路径，不打印
                rep.check("0.4", k, "原曲和无损成品读得到",
                          "，".join(f"{v.rel(p)} {'在' if p.exists() else '不在'}" for p in paths)
                          + f"（{why}）；这一首的检查 1～5、8～10 都没做", "读得到", False)
                continue
            d = v.read_wav(dec[k]).astype(np.float32)
            d_raw = v.read_wav(dec_raw[k]).astype(np.float32)
            lay = guard(rep, "1", k, layout, plan, meta)
            guard(rep, "8", k, check_metadata, rep, k, plan, meta, len(out), len(d), len(d_raw), ffprobe)
            guard(rep, "10", k, check_dropouts, rep, k, out)
            guard(rep, "10", k, check_mp3_fidelity, rep, k, out, d, d_raw)
            g = guard(rep, "1", k, check_fidelity, rep, k, src, out, lay, meta) if lay else None
            if lay and g:
                guard(rep, "2", k, check_edges, rep, k, src, out, lay, g)
                guard(rep, "10", k, check_edit_kinks, rep, k, out, lay, plan, meta)
            if plan["mode"] == "loop":
                if lay and g:
                    guard(rep, "3", k, check_loop_lossless, rep, k, src, out, plan, meta, g)
                    guard(rep, "5", k, check_xfade, rep, k, src, out, lay, meta, g)
                guard(rep, "4a", k, check_loop_mp3, rep, k, out, d, meta, "ffmpeg 默认解码", "4a")
                guard(rep, "4b", k, check_loop_mp3, rep, k, out, d_raw, meta, "不去掉开头垫的声音", "4b")
                guard(rep, "9", k, check_loop_music, rep, k, src, plan, meta)
                guard(rep, "9", k, check_loop_pulse, rep, k, src, plan, meta)
                guard(rep, "9", k, check_loop_continuity, rep, k, out, meta, plan)
            del src, out, d, d_raw

        # 营业曲互相换歌（用 MP3 解码后的声音，照播放器的算法叠）。
        # 小克 2026-12-08 改：只查会轮流放的那几对（计划里的 "_pairs"；没写就和原来一样两两都查），见 handoff_pairs。
        songs = [k for k in keys if plan_all[k]["mode"] == "song"]
        pairs = check_pairs(rep, plan_all, songs)          # 0.5：_pairs、_solo 写得对不对（说明见 check_pairs）
        loaded ={k: v.read_wav(dec[k]).astype(np.float32) for k in {k for pair in pairs for k in pair}}
        for num, (prev, nxt) in enumerate(pairs, 1):
            cid = handoff_id(num)
            guard(rep, cid, f"{prev}→{nxt}", check_handoff, rep, cid, prev, nxt, plan_all, meta_all,
                  loaded[prev], loaded[nxt])
        del loaded

        guard(rep, "7", "all", check_loudness, rep, keys, plan_all, meta_all, ffmpeg, dec)

    n_fail, n_warn = rep.count("FAIL"), rep.count("WARN")
    print(f"\n合计：PASS {rep.count('PASS')}，FAIL {n_fail}，WARN {n_warn}，INFO {rep.count('INFO')}", flush=True)
    for r in rep.rows:
        if r["status"] in ("FAIL", "WARN"):
            print(f"  {r['status']} {r['id']} {r['track']} {r['what']}", flush=True)
    code = 1 if n_fail else 0
    if args.write_report:
        write_report(rep, plan_hash, meta_hash, code)
    return code


if __name__ == "__main__":
    sys.exit(main())
