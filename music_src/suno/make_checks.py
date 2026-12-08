"""做「盲听」用的短片段，请 Gemini 听了打分（小克自己听不见声音）。

用法：
    python music_src/suno/make_checks.py g3 <输出文件夹> <答案文件.json>
    python music_src/suno/make_checks.py g4 <输出文件夹> <答案文件.json>

g3（2026-12-07 第一轮，AGENT_LOG 卡 G3）：
    handoff/hNN.mp3   一首营业曲收尾、另一首接进来（比较 B 在哪里结束、两种接法）
    seam/sNN.mp3      标题曲 / 商店曲循环接回去的地方（比较几种循环点）
                      里面混着「对照」：完全没剪过的原曲（应该听不出接缝），
                      和故意乱剪的（应该一听就听出来）。对照用来判断这位听众靠不靠谱。
g4（同一天第二轮，卡 G4）：
    tNN.mp3           营业曲 A 接 B，只差中间留白的长短（0、2、3、4 拍）
g5（2026-12-08，卡 G5）：
    python music_src/suno/make_checks.py g5 <输出文件夹> <答案文件.json>
    cNN.mp3           营业曲 A 单独循环：几种循环点接回去的地方，加没剪过的和故意剪坏的对照
g8（2026-12-08，卡 G8）：营业曲 A 和新来的营业曲 C 轮流放
    python music_src/suno/make_checks.py g8 <输出文件夹> <答案文件.json>
    ac/gNN.mp3        A 收尾 → C 进来，只差中间留白的长短
    vol/vNN.mp3       先一段 A、停一下、再一段 C，只差 C 的音量（混着一个「后一段也是 A」的对照）
    end/eNN.mp3       C 在不同的地方结束 → A 进来（混着一个故意剪在乐句中间的对照）
    ca/bNN.mp3        C 整首放完 → A 进来，只差中间等多久
g8b（同一天，卡 G8 的补测）：g8 的 ac 那一组，打分和实际的留白长短对不上，重做一次
    python music_src/suno/make_checks.py g8b <输出文件夹> <答案文件.json>
    pNN.mp3           A 收尾 → C 进来。四种留白，每种做两个片段（截的位置不一样），看两次打分一不一样

文件名是打乱顺序的编号，听的人不知道哪个是哪个。答案文件只给小克看，
必须放在输出文件夹外面（脚本会检查）。

这个脚本是当时怎么做片段的记录，所以候选方案直接写在下面（BASE 是第一轮时的方案），
不读 edit_plan.json：以后正式方案再改，这里重跑出来的还是当时那批片段。
已知的小毛病（复查员发现的，留着不改，免得和当时的片段对不上）：
- 标题曲的「故意乱剪」100.0→60.0 正好跳了 50 拍，其实踩在拍子上，不够乱；
  以后再做对照，落点要错开半拍左右（例如 100.0→60.3）。
- 答案里记的时间是「下一首的正拍」和「跳回去的那一下」；听得见的变化开始得更早
  （上一首提前 2.38 秒开始淡出，循环的交叉过渡在跳回去之前 0.25～1.05 秒），对答案时要留出这个量。
"""
import json
import random
import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).parent))
import build_suno as bs  # noqa: E402

SR = bs.SR

# 第一轮盲听时的方案（后来按盲听结果改过，现在的方案在 edit_plan.json）
BASE = {
    "biz_a": {"mode": "song", "segments": [[0.85, 100.80]], "fade_in": 0.03, "fade_out": 0.30,
              "downbeat": 2.43, "handoff_at": 100.83},
    "biz_b": {"mode": "song", "segments": [[0.10, 121.67]], "fade_in": 0.02, "fade_out": 2.38,
              "downbeat": 0.50, "handoff_at": 121.67, "lufs": -16.5},
    "title": {"mode": "loop", "start": 0.0, "loop_start": 51.85, "loop_end": 128.72, "xfade": 0.8, "fade_in": 0.02},
    "rest": {"mode": "loop", "start": 0.10, "loop_start": 65.765, "loop_end": 151.098, "xfade": 0.5, "fade_in": 0.05},
}


def mix_handoff(x: np.ndarray, x_meta: dict, y: np.ndarray, y_meta: dict,
                extra_gap: float, before: float, after: float) -> tuple:
    """按播放器的算法把下一首 y 叠到 x 上，截出换歌前后的一段。
    返回（片段，y 的第一个正拍在片段里的秒数）。extra_gap = 让 y 比「踩在小节线上」再晚多少秒进来"""
    y_start = x_meta["handoff"] - y_meta["lead_in"] + extra_gap     # y 从 x 的第几秒开始放
    total = max(len(x), bs.n(y_start) + len(y))
    out = np.zeros((total, 2))
    out[:len(x)] += x
    out[bs.n(y_start):bs.n(y_start) + len(y)] += y
    line = x_meta["handoff"] + extra_gap                            # y 的第一个正拍落在这里
    return out[bs.n(x_meta["handoff"] - before):bs.n(line + after)], before + extra_gap


def seam_clip(x: np.ndarray, meta: dict, before: float, after: float) -> np.ndarray:
    """模拟播放器循环一次：放到循环终点，跳回循环起点接着放"""
    ls, le = bs.n(meta["loop_start"]), bs.n(meta["loop_end"])
    return np.concatenate([x[le - bs.n(before):le], x[ls:ls + bs.n(after)]])


def hard_cut(src: np.ndarray, t_out: float, t_in: float, before: float, after: float) -> np.ndarray:
    """故意乱剪：不看小节线，直接从 t_out 跳到 t_in（只留 5 毫秒的淡入淡出防咔哒声）"""
    a = src[bs.n(t_out - before):bs.n(t_out)].copy()
    b = src[bs.n(t_in):bs.n(t_in + after)].copy()
    m = bs.n(0.005)
    a[-m:] *= np.linspace(1, 0, m)[:, None]
    b[:m] *= np.linspace(0, 1, m)[:, None]
    return np.concatenate([a, b])


class Maker:
    """读原曲、按 BASE 算出每首的音量增减（候选方案都用同一个增减：只比剪法，不比音量）"""

    def __init__(self) -> None:
        self.ffmpeg = bs.find_ffmpeg()
        self.src = {k: bs.load(k) for k in BASE}
        self.gain = {}
        for k in BASE:
            name = f"chk_{k}"
            try:
                _, meta = bs.make(k, BASE[k], self.ffmpeg, name=name)
            finally:
                (bs.SRC_DIR / f"{name}.wav").unlink(missing_ok=True)
            self.gain[k] = 10 ** (meta["gain_db"] / 20)

    def song(self, key: str, **change) -> tuple:
        x, meta = bs.render_song(self.src[key], {**BASE[key], **change})
        return x * self.gain[key], meta

    def loop(self, key: str, **change) -> tuple:
        x, meta = bs.render_loop(self.src[key], {**BASE[key], **change})
        return x * self.gain[key], meta

    def write(self, folder: Path, prefix: str, items: list, rng: random.Random) -> dict:
        """打乱、编号、写成 MP3。返回 {文件名: 这个片段实际是什么}"""
        folder.mkdir(parents=True, exist_ok=True)
        # 只清掉自己上次编号的片段（h01.mp3 这种），文件夹里别的 MP3 不碰
        for old in folder.glob(f"{prefix}[0-9][0-9].mp3"):
            old.unlink()
        rng.shuffle(items)
        key = {}
        tmp = bs.SRC_DIR / "chk_tmp.wav"
        try:
            for i, item in enumerate(items, 1):
                name = f"{prefix}{i:02d}.mp3"
                # 片段头尾各淡 0.15 秒，免得片段本身的开头结尾被当成接缝
                clip = bs.fade_edges(item.pop("clip"), 0.15, 0.15)
                bs.write_wav(tmp, clip)
                bs.encode_mp3(self.ffmpeg, tmp, folder / name)
                item["seconds"] = round(len(clip) / SR, 2)
                key[name] = item
        finally:
            tmp.unlink(missing_ok=True)
        return key


def make_g3(mk: Maker, out_dir: Path) -> dict:
    rng = random.Random(20261207)
    a_x, a_meta = mk.song("biz_a")
    handoffs, seams = [], []

    # ---- 营业 B 收尾 → 营业 A 开头：比较 B 在哪里结束 ----
    b_ends = {
        "B结束于83.66（从81.28淡出）": 83.66,
        "B结束于102.66（从100.28淡出）": 102.66,
        "B结束于112.17（从109.79淡出）": 112.17,
        "B结束于121.67（从119.29淡出）【当时的方案】": 121.67,
    }
    for label, end in b_ends.items():
        b_x, b_meta = mk.song("biz_b", segments=[[0.10, end]], handoff_at=end)
        before, after = rng.uniform(17, 23), rng.uniform(10, 13)
        clip, at = mix_handoff(b_x, b_meta, a_x, a_meta, 0.0, before, after)
        handoffs.append({"what": "B→A", "label": label + "，A 的正拍踩在 B 的收尾小节线上（有重叠）",
                         "change_at": round(at, 2), "clip": clip})
    # 同一个收尾，换一种接法：等 B 完全淡完，A 再从头进来（不重叠）
    b_x, b_meta = mk.song("biz_b")
    before, after = rng.uniform(17, 23), rng.uniform(10, 13)
    clip, at = mix_handoff(b_x, b_meta, a_x, a_meta, a_meta["lead_in"], before, after)
    handoffs.append({"what": "B→A", "label": "B结束于121.67，A 等 B 淡完再进来（不重叠）",
                     "change_at": round(at, 2), "clip": clip})

    # ---- 营业 A 收尾 → 营业 B 开头：两种接法 ----
    for label, gap in (("B 的正拍踩在 A 的下一条小节线上【当时的方案】", 0.0),
                       ("B 晚一小节（2.4 秒）再进来", 2.40)):
        before, after = rng.uniform(17, 23), rng.uniform(10, 13)
        clip, at = mix_handoff(a_x, a_meta, b_x, b_meta, gap, before, after)
        handoffs.append({"what": "A→B", "label": label, "change_at": round(at, 2), "clip": clip})

    # ---- 循环的接缝 ----
    def add_seam(what: str, label: str, kind: str, clip_fn) -> None:
        before, after = rng.uniform(11, 19), rng.uniform(10, 14)
        seams.append({"what": what, "label": label, "kind": kind,
                      "seam_at": round(before, 2), "clip": clip_fn(before, after)})

    src, gain = mk.src, mk.gain
    for label, ls in (("循环 51.85→128.72【当时的方案】", 51.85), ("循环 77.44→128.72", 77.44)):
        x, meta = mk.loop("title", loop_start=ls)
        add_seam("title", label, "candidate", lambda b, a, x=x, meta=meta: seam_clip(x, meta, b, a))
    add_seam("title", "对照：原曲 128.72 前后，没有剪", "control_clean",
             lambda b, a: src["title"][bs.n(128.72 - b):bs.n(128.72 + a)] * gain["title"])
    add_seam("title", "对照：故意乱剪 100.0→60.0", "control_bad",
             lambda b, a: hard_cut(src["title"], 100.0, 60.0, b, a) * gain["title"])
    for label, ls, le in (("循环 65.765→151.098【当时的方案】", 65.765, 151.098),
                          ("循环 87.098→151.098", 87.098, 151.098),
                          ("循环 44.432→108.432", 44.432, 108.432)):
        x, meta = mk.loop("rest", loop_start=ls, loop_end=le)
        add_seam("rest", label, "candidate", lambda b, a, x=x, meta=meta: seam_clip(x, meta, b, a))
    add_seam("rest", "对照：原曲 151.098 前后，没有剪", "control_clean",
             lambda b, a: src["rest"][bs.n(151.098 - b):bs.n(151.098 + a)] * gain["rest"])
    add_seam("rest", "对照：故意乱剪 120.0→30.5", "control_bad",
             lambda b, a: hard_cut(src["rest"], 120.0, 30.5, b, a) * gain["rest"])

    key = {}
    for group, items, prefix in (("handoff", handoffs, "h"), ("seam", seams, "s")):
        for name, item in mk.write(out_dir / group, prefix, items, rng).items():
            key[f"{group}/{name}"] = item
    return key


def make_g4(mk: Maker, out_dir: Path) -> dict:
    """营业曲 A 接 B：B 的第一个正拍落在 A 收尾小节线之后 0 / 2 / 3 / 4 拍"""
    rng = random.Random(41207)
    (a_x, a_meta), (b_x, b_meta) = mk.song("biz_a"), mk.song("biz_b")
    items = []
    for beats, gap in ((0, 0.0), (2, 1.2), (3, 1.8), (4, 2.4)):
        before, after = rng.uniform(16, 22), rng.uniform(11, 13)
        clip, at = mix_handoff(a_x, a_meta, b_x, b_meta, gap, before, after)
        items.append({"label": f"B 的正拍在 A 收尾小节线之后 {beats} 拍（{gap} 秒）",
                      "gap": gap, "b_downbeat_at": round(at, 2), "clip": clip})
    return mk.write(out_dir, "t", items, rng)


# g5 的候选：（给小克看的说明，loop_start，loop_end，xfade）。时间是营业曲 A 原曲里的秒数。
# 来源：两位分析员各自找的（报告在 music_src/out/suno/loop_a/f1、f2），核对员排过一遍。
# 乙的切法是「贴着拍子前 5 毫秒切一刀」，所以他的循环点比拍子晚 0.245 秒（剪辑脚本固定在循环点前 0.25 秒接）。
G5_LOOPS = [
    ("乙 a1_pickup_153：第二次琵琶独奏 → 笛子弱起 → 主题 A1，一圈 153.6 秒", 21.275, 174.875, 0.02),
    ("乙 a1_downbeat_153：同一圈，不带笛子弱起，直接从 A1 的重拍进", 21.875, 175.475, 0.01),
    ("乙 a2_downbeat_134：第二次琵琶独奏 → 主题 A2 的重拍，一圈 134.4 秒", 41.075, 175.475, 0.02),
    ("甲 C66_b7：再现段的长音 → 前奏最后 2 小节琵琶 → A1，一圈 141.6 秒", 16.83, 158.43, 0.2),
    ("甲 P50_b9：再现 B2' 开头 → 主题 A1 开头，一圈 120 秒", 21.63, 141.633, 0.06),
    ("甲 C42_b9：B2 收住 → 笛子弱起叠进来 → A1，一圈 79.2 秒", 21.63, 100.83, 0.35),
    ("乙 a1_pickup_79：B2 收住 → 笛子弱起 → A1（同一圈，贴着弱起切），一圈 79.2 秒", 21.275, 100.475, 0.02),
    ("甲 R25_b34：真正的重复，B2 开头 ↔ 再现 B2' 开头，一圈 60 秒", 81.63, 141.621, 0.25),
    ("乙 tag_repeat_72：第 67 小节 → 第 38 小节（原曲本来的走法），一圈 72 秒", 91.475, 163.475, 0.02),
]
G5_START = 0.85
# 对照：没剪过的（应该听不出接缝）。都选在「一段收住、下一段进来」的地方，和候选是同一类时刻
G5_CLEAN = [
    ("对照：原曲 21.03 前后（前奏 → 笛子弱起 → A1），没有剪", 21.03),
    ("对照：原曲 100.83 前后（B2 收住 → 间奏），没有剪", 100.83),
]
# 对照：故意剪坏的（应该一听就听出来）。(说明, 从哪里跳走, 跳到哪里)
#   第一个：错开半拍（130.00 在拍子后 0.37 秒，49.90 在拍子后 0.07 秒，一拍 0.6 秒）
#   第二个：拍子是对的（小节线接小节线），但两边都在乐句中间，旋律和配器对不上
G5_BAD = [
    ("对照：故意乱剪 130.00→49.90（拍子错开半拍）", 130.00, 49.90),
    ("对照：故意乱剪 127.23→31.23（踩在小节线上，但两边都在乐句中间）", 127.23, 31.23),
]


def make_g5(mk: Maker, out_dir: Path) -> dict:
    """营业曲 A 单独循环：比较几种循环点（2026-12-08，AGENT_LOG 卡 G5）"""
    rng = random.Random(51208)
    src, gain = mk.src["biz_a"], mk.gain["biz_a"]
    items = []

    def add(label: str, kind: str, clip_fn) -> None:
        before, after = rng.uniform(13, 20), rng.uniform(12, 16)
        items.append({"label": label, "kind": kind, "seam_at": round(before, 2), "clip": clip_fn(before, after)})

    for label, t0, t1, xf in G5_LOOPS:
        x, meta = bs.render_loop(src, {"mode": "loop", "start": G5_START, "loop_start": t0, "loop_end": t1,
                                       "xfade": xf, "fade_in": 0.03})
        x = x * gain
        # seam_at 记的是播放器跳回去的那一下；听得见的接点在它之前 0.25 秒（SEAM_PAD），过渡更早
        add(label, "candidate", lambda b, a, x=x, meta=meta: seam_clip(x, meta, b, a))
    for label, t in G5_CLEAN:
        add(label, "control_clean", lambda b, a, t=t: src[bs.n(t - b):bs.n(t + a)] * gain)
    for label, t_out, t_in in G5_BAD:
        add(label, "control_bad", lambda b, a, t_out=t_out, t_in=t_in: hard_cut(src, t_out, t_in, b, a) * gain)
    return mk.write(out_dir, "c", items, rng)


# ---- g8：营业曲 A 和营业曲 C 轮流放（2026-12-08，AGENT_LOG 卡 G8）
# A 用的是现在的剪法（和 BASE 里一样）。C 是做这批片段时打算用的剪法：整首用完，
# 开头从 0.37 秒起（前面只有很轻的高频杂音），结尾在 121.00 秒（最后一个和弦自己散掉，再淡 1 秒）。
# 时间点是两位分析员量的（music_src/out/suno/song_c/），小节线 = 0.563 + 2.3070 × 第几条。
G8_C = {"mode": "song", "segments": [[0.37, 121.00]], "fade_in": 0.03, "fade_out": 1.00,
        "downbeat": 0.563, "handoff_at": 121.00, "lufs": -17.0}
G8_A_LINE = 100.83          # A 收尾的那条小节线（原曲里的秒数）
G8_A_BEAT = 0.6             # A 的一拍
# A→C：C 的第一个正拍落在 A 收尾小节线之后几拍（按 A 的拍子）。C 的弱起只有 0.19 秒，比 B（0.40 秒）短
G8_AC_BEATS = (1, 1.5, 2, 3, 4)
# 音量：C 整首的响度目标（A 是 -16）
G8_C_LUFS = (-16.0, -16.5, -17.0, -18.0)
# C 在哪里结束：（给小克看的说明，结束的秒数，淡出多少秒，A 在 C 放完之后多少秒开始，是不是对照）
G8_ENDS = (
    ("整首用完：最后一个和弦自己散掉（121.00，淡出 1.0 秒），A 紧接着开始", 121.00, 1.00, 0.0, "candidate"),
    ("用到第 48 条小节线前（110.69，淡出 0.25 秒）：最后一次主题收在主音上，尾声不用（分析员甲的中间候选第一名）", 110.69, 0.25, 0.6, "candidate"),
    ("用到第 40 条小节线前（92.80，淡出 0.45 秒）：间奏收在主和弦上，后面「一拍重音加留白」的四小节和尾声不用（Gemini 提的 1:32.5）", 92.80, 0.45, 0.6, "candidate"),
    ("用到第 32 条小节线前（74.36，淡出 0.25 秒）：主题再现收在主和弦上，后面的间奏都不用（Gemini 提的 1:14.5，它的首选）", 74.36, 0.25, 0.6, "candidate"),
    ("对照：故意停在乐句中间（60.00，淡出 0.30 秒）", 60.00, 0.30, 0.6, "control_bad"),
)
# C→A（整首用完）：A 的文件在 C 的文件放完之后多少秒开始。-0.45 的那一种把 C 的尾巴收短到 120.55 秒
G8_CA_WAITS = (-0.45, 0.0, 0.6, 1.2, 1.8)


def make_g8(mk: Maker, out_dir: Path) -> dict:
    rng = random.Random(81208)
    a_x, a_meta = mk.song("biz_a", handoff_at=G8_A_LINE)        # handoff 记在收尾的小节线上，留白用 extra_gap 加
    c_src = bs.load("biz_c")
    name = "chk_biz_c"
    try:
        _, made = bs.make("biz_c", G8_C, mk.ffmpeg, name=name)
    finally:
        (bs.SRC_DIR / f"{name}.wav").unlink(missing_ok=True)
    c_gain = 10 ** (made["gain_db"] / 20)                         # C 调到 -17 LUFS 要乘的倍数

    def c_song(level: float = G8_C["lufs"], **change) -> tuple:
        x, meta = bs.render_song(c_src, {**G8_C, **change})
        return x * c_gain * 10 ** ((level - G8_C["lufs"]) / 20), meta

    c_x, c_meta = c_song()
    key = {}

    # ---- A → C：留白的长短
    items = []
    for beats in G8_AC_BEATS:
        gap = beats * G8_A_BEAT
        before, after = rng.uniform(15, 20), rng.uniform(11, 14)
        clip, at = mix_handoff(a_x, a_meta, c_x, c_meta, gap, before, after)
        c_start = a_meta["handoff"] + gap - c_meta["lead_in"]      # C 的文件从 A 的第几秒开始
        items.append({"label": f"C 的正拍在 A 收尾小节线之后 {beats} 拍（{gap:.1f} 秒）", "beats": beats,
                      "file_gap": round(c_start - a_meta["duration"], 3), "c_downbeat_at": round(at, 2), "clip": clip})
    for fname, item in mk.write(out_dir / "ac", "g", items, rng).items():
        key[f"ac/{fname}"] = item

    # ---- 音量：15 秒 A 的主题，停 0.8 秒，15 秒 C 的主题（打击乐进来以后的那一段）
    def part(x: np.ndarray, t_file: float, seconds: float = 15.0) -> np.ndarray:
        return bs.fade_edges(x[bs.n(t_file):bs.n(t_file + seconds)], 0.15, 0.4)

    a_part = part(a_x, 21.63 - 0.85)                               # A：主题 A1 从头
    pause = np.zeros((bs.n(0.8), 2))
    items = []
    for level in G8_C_LUFS:
        x, _ = c_song(level)
        items.append({"label": f"前 A（-16 LUFS），后 C（整首调到 {level} LUFS）", "kind": "candidate", "c_lufs": level,
                      "second_starts_at": 15.8, "clip": np.concatenate([a_part, pause, part(x, 19.023 - 0.37)])})
    items.append({"label": "对照：前后都是 A（后一段是 A 的 B 段，从原曲 60.03 秒起），音量没动", "kind": "control_same",
                  "second_starts_at": 15.8, "clip": np.concatenate([a_part, pause, part(a_x, 60.03 - 0.85)])})
    for fname, item in mk.write(out_dir / "vol", "v", items, rng).items():
        key[f"vol/{fname}"] = item

    # ---- C 在哪里结束 → A
    items = []
    for label, end, fade, wait, kind in G8_ENDS:
        x, meta = c_song(segments=[[0.37, end]], fade_out=fade, handoff_at=end)
        before, after = rng.uniform(16, 21), rng.uniform(10, 13)
        # A 的文件在 C 放完之后 wait 秒开始：mix_handoff 里 A 的开始 = handoff - lead_in + extra_gap
        clip, at = mix_handoff(x, meta, a_x, a_meta, a_meta["lead_in"] + wait, before, after)
        items.append({"label": label, "kind": kind, "c_ends_at": round(before, 2), "a_starts_at": round(before + wait, 2),
                      "a_downbeat_at": round(at, 2), "clip": clip})
    for fname, item in mk.write(out_dir / "end", "e", items, rng).items():
        key[f"end/{fname}"] = item

    # ---- C 整首放完 → A：等多久
    items = []
    for wait in G8_CA_WAITS:
        x, meta = (c_x, c_meta) if wait >= 0 else c_song(segments=[[0.37, 121.00 + wait]], fade_out=0.80, handoff_at=121.00 + wait)
        before, after = rng.uniform(16, 21), rng.uniform(10, 13)
        clip, at = mix_handoff(x, meta, a_x, a_meta, a_meta["lead_in"] + max(wait, 0.0), before, after)
        label = (f"C 整首放完（121.00），A 在 {wait:.1f} 秒之后开始" if wait >= 0
                 else f"C 的尾巴收短到 {121.00 + wait:.2f} 秒（淡出 0.8 秒），A 紧接着开始")
        items.append({"label": label, "wait": wait, "a_starts_at": round(before + max(wait, 0.0), 2),
                      "a_downbeat_at": round(at, 2), "clip": clip})
    for fname, item in mk.write(out_dir / "ca", "b", items, rng).items():
        key[f"ca/{fname}"] = item
    return key


# g8b：留白（拍）。每种做两个片段。C 的音量用做这批片段时打算采用的 -16.5 LUFS
G8B_BEATS = (1, 1.5, 2, 3)
G8B_C_LUFS = -16.5


def make_g8b(mk: Maker, out_dir: Path) -> dict:
    """g8 的 ac 那一组重做：每种留白两个片段。同一种留白两次打分差得远，就说明这位听众分不出这么小的差别"""
    rng = random.Random(81209)
    a_x, a_meta = mk.song("biz_a", handoff_at=G8_A_LINE)
    plan = {**G8_C, "lufs": G8B_C_LUFS}
    name = "chk_biz_c"
    try:
        c_x, made = bs.make("biz_c", plan, mk.ffmpeg, name=name)      # 已经调到 -16.5 LUFS
    finally:
        (bs.SRC_DIR / f"{name}.wav").unlink(missing_ok=True)
    items = []
    for beats in G8B_BEATS:
        gap = beats * G8_A_BEAT
        for copy in (1, 2):
            before, after = rng.uniform(13, 21), rng.uniform(10, 14)
            clip, at = mix_handoff(a_x, a_meta, c_x, made, gap, before, after)
            c_start = a_meta["handoff"] + gap - made["lead_in"]
            items.append({"label": f"C 的正拍在 A 收尾小节线之后 {beats} 拍（{gap:.1f} 秒），第 {copy} 个",
                          "beats": beats, "file_gap": round(c_start - a_meta["duration"], 3),
                          "a_ends_at": round(before + a_meta["duration"] - a_meta["handoff"], 2),
                          "c_first_sound_at": round(at - made["lead_in"] + 0.04, 2), "c_downbeat_at": round(at, 2), "clip": clip})
    return mk.write(out_dir, "p", items, rng)


def main() -> int:
    makers = {"g3": make_g3, "g4": make_g4, "g5": make_g5, "g8": make_g8, "g8b": make_g8b}
    if len(sys.argv) != 4 or sys.argv[1] not in makers:
        print(__doc__)
        return 1
    out_dir, key_path = Path(sys.argv[2]).resolve(), Path(sys.argv[3]).resolve()
    assert out_dir not in key_path.parents, "答案文件不能放在给听众的文件夹里面"
    mk = Maker()
    key = makers[sys.argv[1]](mk, out_dir)
    key_path.write_text(json.dumps(key, ensure_ascii=False, indent=2) + "\n", encoding="utf-8", newline="\n")
    for name, item in key.items():
        print(name, item)
    return 0


if __name__ == "__main__":
    sys.exit(main())
