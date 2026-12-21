"""
样张页用：把每样东西的三张候选拼成一张对比图，第 1 天的放进 public/samples/day1/，第 2 天起的放进 public/samples/day2/。
红框圈出的是游戏里现在用的那一张（和 tools/day1_art.py 里选的一致）；
第一章结尾换过图的旧对比图（d9_、d9c_ 的第一口茶和老茶亭）圈的是当时用的那张，见 STORY_OLD_PICKS。
只读 art_inbox/ 里的原图，不改它们。

用法：python tools/day1_samples.py            # 全部重拼
      python tools/day1_samples.py xiaoman    # 只拼名字里带这段字的
"""
from __future__ import annotations

import re
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
INBOX = ROOT / "art_inbox"
OUT = ROOT / "public" / "samples" / "day1"
OUT2 = ROOT / "public" / "samples" / "day2"

sys.path.insert(0, str(Path(__file__).resolve().parent))
import day1_art  # noqa: E402

# （输出名、原图的前缀、每张的显示高度）。三张候选是 <前缀>_v1/v2/v3.png
GROUPS = [
    ("canisters", "c6a-1_canisters", 220),
    ("kettle", "c6a-2_kettle", 260),
    ("tea_tray", "c6a-3_tea_tray", 150),
    ("serve_tray", "c6a-4_serve_tray", 150),
    ("bucket", "c6a-5_bucket", 260),
    ("red_tea", "c6a-6_red_tea_pair", 220),
    ("chrys_tea", "c6a-7_chrys_tea_pair", 220),
    ("green_tea_dry", "c6a-8_green_tea_dry", 260),
    ("table", "c6a-9_tea_table", 200),
    ("grandma_walk", "c6b-2_grandma_walk", 360),
    ("grandma_impatient", "c6b-3_grandma_impatient", 360),
    ("grandma_angry", "c6b-4_grandma_angry", 360),
    ("worker_wait", "c6b-1_worker_wait", 360),
    ("worker_walk", "c6b2-1_worker_walk", 360),
    ("worker_happy", "c6b2-2_worker_happy", 360),
    ("worker_impatient", "c6b2-3_worker_impatient", 360),
    ("worker_angry", "c6b2-4_worker_angry", 360),
    ("panel", "c6c-1_paper_panel", 200),
    ("hand", "c6c-2_hand", 220),
    ("steam", "c6c-3_steam", 360),
    ("petal_sparkle", "c6c-4_petal_sparkle", 200),
    ("title", "c6c-5_title_xingkai", 130),
]

# 第 2 天起（2026-12-18 卡 D5）：工作台用的那张有红框；三个新人物 Fumi 12-19 选好了（见 FUMI_PICKS）。
# 蒸笼和出餐托盘 12-19 照柜台的角度重画了（卡 D6），对比图（day2/d6_before_after、d6_stove、d6_tray）是照游戏里的摆法拼的，
# 不在这里做（草稿脚本 d6_samples.py，不进仓库，见 AGENT_LOG「卡 D6 的挑图」）；12-19 蒸笼加高（卡 D6b）的 day2/d6b_stove、d6b_stack
# 也一样，是草稿脚本 d6b_samples.py 拼的（见 AGENT_LOG「卡 D6b 的挑图」）；
# 这里只有第 3 天要用的桂花糕（Fumi 让小克挑，挑了 2 号，见 FUMI_PICKS）
DAY2_GROUPS = [
    ("stove", "d5a-1_stove", 220),
    ("d6_cake_honey", "d6-5_cake_honey", 200),
    ("d6_cake_plain", "d6-6_cake_plain", 200),
    ("student", "d5b-1_student_wait", 420),
    ("xiaoman", "d5b-2_xiaoman", 420),
    ("waipo", "d5b-3_waipo", 420),
    # 第 4 天的学生妹妹（2026-12-20 卡 D8）：四个动作和一排坐姿，红框是游戏里用的那张（day1_art.py；Fumi 12-20 挑的）。
    # 坐姿 Fumi 分开挑（3 号的等着、2 号的等久了、3 号的开心）：红框只圈挑中的那几个人，不圈整组（day1_art.TRIOS 里写成三张的列表）
    ("d8_student_walk", "d8-1_student_walk", 360),
    ("d8_student_happy", "d8-2_student_happy", 360),
    ("d8_student_impatient", "d8-3_student_impatient", 360),
    ("d8_student_angry", "d8-4_student_angry", 360),
    ("d8_student_sit", "d8-5_student_sit", 200),
    # v0.4.3 小铺的东西（2026-12-21 卡 D10）：红框是游戏里用的那张（day1_art.JOBS）
    ("d10_kettle_brass", "d10-2_kettle_brass", 220),
    ("d10_seed_dish", "d10-3_seed_dish", 130),
    # 柜顶的留声机最后没用（宽屏上被点单气泡挡住），三张都没有红框；换成补画的「放在小花几上」（卡 D10b）
    ("d10_gramophone", "d10-4_gramophone", 240),
    ("d10_gramophone_stand", "d10-8_gramophone_stand", 380),
    ("d10_palace_lantern", "d10-5_palace_lantern", 260),
    ("d10_landscape_scroll", "d10-6_landscape_scroll", 150),
    ("d10_bird_cage", "d10-7_bird_cage", 300),
    # v0.4.4 重画的鸟笼（卡 D10c）：从下往上看、顶上有木钩（Fumi 12-21 说照小克发现的问题再改）
    ("d10c_bird_cage", "d10-9_bird_cage", 300),
]

# 换掉了的图：旧的候选图照样圈当时用的那张，和样张页那一节写的「红框是 N 号」对得上
OLD_PICKS = {
    "d10-7_bird_cage": 3,  # v0.4.3 用的，v0.4.4 换成 d10-9
}

# 还没放进游戏、但已经选好的（不在 day1_art.JOBS 里）：Fumi 2026-12-19 挑的外婆，和交给小克挑的桂花糕。
# 学生妹妹 2 号、小满 1 号第 4 天放进了游戏（day1_art.JOBS），从这里拿掉了
FUMI_PICKS = {
    "d5b-3_waipo": 2,
    # 第 3 天的桂花糕：Fumi 2026-12-19 说「都还行，小克选一个喜欢的」，小克挑 2 号（盘子的角度最贴柜台；
    # 淋蜜和原味的糕叠在一起比过，换图不跳；1 号淋蜜和原味在手机上分得最不清，3 号盘子上有一颗浮着的红果）
    "d6-5_cake_honey": 2,
    "d6-6_cake_plain": 2,
}

# 第一章结尾剧情的四张整幅插图（2026-12-21 卡 D9、D9b）：每张的候选排成两列，红框是游戏里用的那张（day1_art.SCENES）。
# 店里那两张多了一张「4 号」：卡 D9b 照改过的提示词补画的（窗户画成糊纸的、看不到外面）
STORY_SHEETS = [
    ("d9_door", ["d9-1_ending_door_v1.png", "d9-1_ending_door_v2.png", "d9-1_ending_door_v3.png"]),
    ("d9_sip", ["d9-2_ending_sip_v1.png", "d9-2_ending_sip_v2.png", "d9-2_ending_sip_v3.png", "d9-2b_ending_sip_v1.png"]),
    ("d9_smile", ["d9-3_ending_smile_v1.png", "d9-3_ending_smile_v2.png", "d9-3_ending_smile_v3.png", "d9-3b_ending_smile_v1.png"]),
    ("d9_pavilion", ["d9-4_ending_pavilion_v1.png", "d9-4_ending_pavilion_v2.png", "d9-4_ending_pavilion_v3.png"]),
    # Fumi 看过 v0.4.0 以后重画的两张（卡 D9c）：第一口茶的小满脸太老、老茶亭不像茶亭、门口的路直接下到水里。
    # 1～4 号是新画的，5 号是 v0.4.0 用的那张，放在最后对比
    ("d9c_sip", ["d9-2c_ending_sip_v1.png", "d9-2c_ending_sip_v2.png", "d9-2c_ending_sip_v3.png",
                 "d9-2c_ending_sip_v4.png", "d9-2b_ending_sip_v1.png"]),
    ("d9c_pavilion", ["d9-4c_ending_pavilion_v1.png", "d9-4c_ending_pavilion_v2.png",
                      "d9-4c_ending_pavilion_v3.png", "d9-4c_ending_pavilion_v4.png", "d9-4_ending_pavilion_v1.png"]),
    # Fumi 看过 v0.4.1 以后第三次画的老茶亭（卡 D9d）：对岸的茶亭石台直接接到水里、对岸的人走在水边窄路上。
    # 1～3 号没带上一版当参考（D9-4d，对岸只照文字画），4～6 号多带了 v0.4.1 那张当参考图（D9-4e），7 号是 v0.4.1 用的那张
    ("d9d_pavilion", ["d9-4d_ending_pavilion_v1.png", "d9-4d_ending_pavilion_v2.png", "d9-4d_ending_pavilion_v3.png",
                      "d9-4e_ending_pavilion_v1.png", "d9-4e_ending_pavilion_v2.png", "d9-4e_ending_pavilion_v3.png",
                      "d9-4c_ending_pavilion_v1.png"]),
]
# ②④ 换过图（v0.4.1 换成 d9c，v0.4.2 第一口茶回到 d9-2b 擦线、老茶亭再换）：旧对比图照样圈当时用的那张，
# 和样张页各节写的「红框是 vX 用的」对得上（不写死的话，重拼时红框会跑到别处，或者一个都没有）
STORY_OLD_PICKS = {
    "d9_sip": "d9-2b_ending_sip_v1.png",  # v0.4.0
    "d9_pavilion": "d9-4_ending_pavilion_v1.png",  # v0.4.0
    "d9c_sip": "d9-2c_ending_sip_v3.png",  # v0.4.1
    "d9c_pavilion": "d9-4c_ending_pavilion_v1.png",  # v0.4.1
}
# 每一轮对比图最后一张是上一版用的那张（「N 号（原来的，vX）」）
STORY_OLD_LABEL = {"d9c_": "v0.4.0", "d9d_": "v0.4.1"}

# 第一口茶 v0.4.2 没重画，只擦掉小满脸上的几道线（day1_art.SIP_LINES、SIP_LIDS）：整张看不出差别，所以拼一张脸的特写对比
SIP_FACE_BOX = (505, 200, 665, 340)  # d9-2b 原图上小满的脸（左上右下）

PAPER = (243, 230, 207)
INK = (74, 46, 28)
RED = (184, 53, 42)
MAX_W = 1400

# 这几组候选垫一块深色的底再拼（默认是米色纸底）：鸟笼 1、2 号笼条之间是一整块不透明的米色，铺在米色纸上看不出来，
# 垫上门洞那样的深色才看得出「像一块板」（v0.4.3 复查时发现的）。
# d10-9（v0.4.4 重画的）笼条之间是透明的；垫深色底是为了和 d10-7 那组一样，像在游戏的门洞里看，好比较
DARK_UNDER = {"d10-7_bird_cage": (59, 38, 24), "d10-9_bird_cage": (59, 38, 24)}


def chosen_versions() -> dict[str, int]:
    """day1_art.py 里每个前缀选的是第几张（站着的 JOBS、坐着的 TRIOS，加上 FUMI_PICKS）。
    坐姿三个分开挑的（TRIOS 里原图是三张的列表），值是三个姿势各自的号码"""
    picks: dict[str, int | list[int]] = dict(FUMI_PICKS)
    srcs = [src for src, _, _ in day1_art.JOBS] + [src for src, _, _ in day1_art.TRIOS if isinstance(src, str)] + [day1_art.TITLE_SRC]
    for src in srcs:
        m = re.match(r"(.+)_v(\d)\.png$", src)
        if m:
            picks[m.group(1)] = int(m.group(2))
    for src, _, _ in day1_art.TRIOS:
        if isinstance(src, str):
            continue
        ms = [re.match(r"(.+)_v(\d)\.png$", s) for s in src]
        if all(ms) and len({m.group(1) for m in ms}) == 1:
            picks[ms[0].group(1)] = [int(m.group(2)) for m in ms]
    return picks


def figure_spans(im: Image.Image, n: int = 3) -> list[tuple[int, int]]:
    """一张图里并排的 n 个人各占哪几列：在最宽的 n-1 条空列处切开"""
    occ = np.asarray(im.convert("RGBA"))[..., 3].max(0) > 8
    w = len(occ)
    gaps, x = [], 0
    while x < w:
        if occ[x]:
            x += 1
            continue
        s = x
        while x < w and not occ[x]:
            x += 1
        if s > 0 and x < w:
            gaps.append((x - s, s, x))
    cuts = sorted(sorted(gaps, reverse=True)[: n - 1], key=lambda g: g[1])
    edges = [0] + [(g[1] + g[2]) // 2 for g in cuts] + [w]
    return list(zip(edges[:-1], edges[1:]))


def tight(im: Image.Image) -> Image.Image:
    """透明的图裁掉四周的空白，三张放在一起大小才好比"""
    if im.mode == "RGBA":
        box = im.getchannel("A").point(lambda a: 255 if a > 8 else 0).getbbox()
        if box:
            return im.crop(box)
    return im


def sheet(prefix: str, cell_h: int, pick: int | list[int]) -> Image.Image:
    font = ImageFont.truetype("C:/Windows/Fonts/msyhbd.ttc", 30)
    tiles = []
    for v in (1, 2, 3):
        im = tight(Image.open(INBOX / f"{prefix}_v{v}.png").convert("RGBA"))
        s = cell_h / im.height
        tiles.append(im.resize((max(1, round(im.width * s)), cell_h), Image.LANCZOS))
    pad, top, frame = 24, 52, 5
    w = sum(t.width for t in tiles) + pad * 4
    h = cell_h + top + pad
    out = Image.new("RGB", (w, h), PAPER)
    d = ImageDraw.Draw(out)
    x = pad
    under = DARK_UNDER.get(prefix)
    for v, t in zip((1, 2, 3), tiles):
        if under:
            d.rectangle([x, top, x + t.width - 1, top + cell_h - 1], fill=under)
        out.paste(t, (x, top), t)
        d.text((x, 8), f"{v} 号", fill=INK, font=font)
        if v == pick:
            d.rounded_rectangle(
                [x - 12, top - 10, x + t.width + 12, top + cell_h + 10], radius=14, outline=RED, width=frame
            )
        elif isinstance(pick, list) and v in pick:
            # 分开挑的坐姿：只圈这一组里被挑中的那几个人（3 号组圈两个）
            spans = figure_spans(t, len(pick))
            for i, (x0, x1) in enumerate(spans):
                if i < len(pick) and pick[i] == v:
                    d.rounded_rectangle([x + x0 - 4, top - 10, x + x1 + 4, top + cell_h + 10], radius=12, outline=RED, width=frame)
        x += t.width + pad
    if out.width > MAX_W:
        out = out.resize((MAX_W, round(out.height * MAX_W / out.width)), Image.LANCZOS)
    return out


def scene_sheet(files: list[str], pick: str, cell_w: int = 660, old: str = "", old_ver: str = "", dialog_line: bool = True) -> Image.Image:
    """整幅插图的候选：两列排开，每张上面写「N 号」，游戏里用的那张画红框。
    每张下面三成画一条虚线：游戏里对话纸片大约盖到这里（dialog_line=False 不画：地图没有对话）。old 是上一版用的那张，号码后面注一句「原来的，old_ver」"""
    font = ImageFont.truetype("C:/Windows/Fonts/msyhbd.ttc", 30)
    tiles = []
    for f in files:
        im = Image.open(INBOX / f).convert("RGB")
        tiles.append(im.resize((cell_w, round(im.height * cell_w / im.width)), Image.LANCZOS))
    cell_h = max(t.height for t in tiles)
    pad, top = 24, 52
    cols = 2
    rows = (len(tiles) + cols - 1) // cols
    out = Image.new("RGB", (pad + cols * (cell_w + pad), rows * (top + cell_h + pad) + pad // 2), PAPER)
    d = ImageDraw.Draw(out)
    for i, (f, t) in enumerate(zip(files, tiles)):
        x = pad + (i % cols) * (cell_w + pad)
        y = (i // cols) * (top + cell_h + pad)
        out.paste(t, (x, y + top))
        d.text((x, y + 8), f"{i + 1} 号" + (f"（原来的，{old_ver}）" if f == old else ""), fill=INK, font=font)
        line_y = y + top + round(t.height * 0.7)
        for x0 in (range(x, x + cell_w, 18) if dialog_line else ()):
            d.line([(x0, line_y), (min(x0 + 9, x + cell_w), line_y)], fill=(255, 250, 235), width=2)
        if f == pick:
            d.rounded_rectangle([x - 10, y + top - 10, x + cell_w + 10, y + top + t.height + 10], radius=12, outline=RED, width=5)
    return out


def sip_face_sheet(cell_w: int = 448) -> Image.Image:
    """第一口茶小满的脸：v0.4.0 原来的、A（擦掉法令纹和脸上的细线）、B（再擦掉眼睛上面的弯线）三张并排，
    和游戏里用的一样的那张（day1_art.SCENE_FIXES["c1_sip"]）画红框"""
    src_name = dict((n, s) for s, n in day1_art.SCENES)["c1_sip"]
    src = Image.open(INBOX / src_name).convert("RGB")
    a = [("erase_lines", b) for b in day1_art.SIP_LINES]
    b = a + [("erase_lines", x) for x in day1_art.SIP_LIDS]
    used = day1_art.SCENE_FIXES.get("c1_sip", [])
    versions = [("原来的（v0.4.0）", []), ("A", a), ("B", b)]
    font = ImageFont.truetype("C:/Windows/Fonts/msyhbd.ttc", 30)
    pad, top = 24, 52
    tiles = []
    for _, fixes in versions:
        c = day1_art.apply_fixes(src, fixes, "c1_sip").crop(SIP_FACE_BOX)
        tiles.append(c.resize((cell_w, round(c.height * cell_w / c.width)), Image.LANCZOS))
    cell_h = tiles[0].height
    out = Image.new("RGB", (pad + len(tiles) * (cell_w + pad), top + cell_h + pad + pad // 2), PAPER)
    d = ImageDraw.Draw(out)
    for i, ((label, fixes), t) in enumerate(zip(versions, tiles)):
        x = pad + i * (cell_w + pad)
        out.paste(t, (x, top))
        d.text((x, 8), label, fill=INK, font=font)
        if fixes == used:
            d.rounded_rectangle([x - 10, top - 10, x + cell_w + 10, top + cell_h + 10], radius=12, outline=RED, width=5)
    return out


# 游戏里的成品并排（src/assets/day/ 里处理好的图，放大 2 倍，按图的底边放在同一条线上，和游戏里的摆法、大小比例一样）
GAME = ROOT / "src" / "assets" / "day"
FINALS = [
    # （输出名、一排一排的（图名、标签））
    (
        "d8_student_sit_final",
        [[("student_sit_wait", "等着（3 号）"), ("student_sit_impatient", "等久了（2 号）"), ("student_sit_happy", "开心（3 号）")]],
    ),
    (
        "d8_size",
        [
            [("grandma_wait", "奶奶"), ("worker_wait", "小哥"), ("student_wait", "学生妹妹")],
            [("grandma_sit_wait", "奶奶"), ("worker_sit_wait", "小哥"), ("student_sit_wait", "学生妹妹")],
        ],
    ),
]


def finals_sheet(rows: list[list[tuple[str, str]]], scale: int = 2) -> Image.Image:
    font = ImageFont.truetype("C:/Windows/Fonts/msyhbd.ttc", 26)
    pad, label_h, gap = 24, 44, 40
    parts = []
    for row in rows:
        ims = []
        for name, label in row:
            im = Image.open(GAME / f"{name}.webp").convert("RGBA")
            ims.append((im.resize((im.width * scale, im.height * scale), Image.LANCZOS), label))
        h = max(im.height for im, _ in ims)
        w = sum(im.width for im, _ in ims) + gap * (len(ims) - 1)
        out = Image.new("RGB", (w + pad * 2, h + label_h + pad), PAPER)
        d = ImageDraw.Draw(out)
        base = pad + h
        d.line([(pad // 2, base - 2), (w + pad * 3 // 2, base - 2)], fill=(206, 186, 152), width=3)
        x = pad
        for im, label in ims:
            out.paste(im, (x, base - im.height), im)
            tw = d.textlength(label, font=font)
            d.text((x + (im.width - tw) / 2, base + 6), label, fill=INK, font=font)
            x += im.width + gap
        parts.append(out)
    total = Image.new("RGB", (max(p.width for p in parts), sum(p.height for p in parts)), PAPER)
    y = 0
    for p in parts:
        total.paste(p, (0, y))
        y += p.height
    return total


def main() -> None:
    only = sys.argv[1] if len(sys.argv) > 1 else ""
    picks = chosen_versions()
    total = 0
    todo = [(OUT, g) for g in GROUPS] + [(OUT2, g) for g in DAY2_GROUPS]
    for out_dir, (name, prefix, cell_h) in todo:
        if only and only not in name:
            continue
        out_dir.mkdir(parents=True, exist_ok=True)
        pick = picks.get(prefix, OLD_PICKS.get(prefix, 0))
        im = sheet(prefix, cell_h, pick)
        path = out_dir / f"{name}.webp"
        im.save(path, "WEBP", quality=80, method=6)
        total += path.stat().st_size
        print(f"{name}: 选的是 {pick} 号，{im.width}×{im.height}，{path.stat().st_size / 1024:.0f}KB")
    for name, rows in FINALS:
        if only and only not in name:
            continue
        im = finals_sheet(rows)
        path = OUT2 / f"{name}.webp"
        im.save(path, "WEBP", quality=85, method=6)
        total += path.stat().st_size
        print(f"{name}: 游戏里的成品并排，{im.width}×{im.height}，{path.stat().st_size / 1024:.0f}KB")
    scene_picks = {name: src for src, name in day1_art.SCENES}
    for name, files in STORY_SHEETS:
        if only and only not in name:
            continue
        # d9_door、d9d_pavilion → c1_door、c1_pavilion（游戏里现在用的）；换过图的旧对比图圈当时用的
        pick = STORY_OLD_PICKS.get(name) or scene_picks.get("c1_" + name.split("_", 1)[1], "")
        old_ver = STORY_OLD_LABEL.get(name.split("_", 1)[0] + "_", "")
        im = scene_sheet(files, pick, old=files[-1] if old_ver else "", old_ver=old_ver)
        path = OUT2 / f"{name}.webp"
        im.save(path, "WEBP", quality=80, method=6)
        total += path.stat().st_size
        print(f"{name}: 选的是 {pick}，{im.width}×{im.height}，{path.stat().st_size / 1024:.0f}KB")
    # v0.4.3 的老街地图（卡 D10）：四张候选两列排开，红框是游戏里用的那张（day1_art.MAP_SRC）
    if not only or only in "d10_map":
        files = [f"d10-1_map_v{v}.png" for v in (1, 2, 3, 4)]
        im = scene_sheet(files, day1_art.MAP_SRC, dialog_line=False)
        path = OUT2 / "d10_map.webp"
        im.save(path, "WEBP", quality=80, method=6)
        total += path.stat().st_size
        print(f"d10_map: 选的是 {day1_art.MAP_SRC}，{im.width}×{im.height}，{path.stat().st_size / 1024:.0f}KB")
    if not only or only in "d9d_sip_face":
        im = sip_face_sheet()
        path = OUT2 / "d9d_sip_face.webp"
        im.save(path, "WEBP", quality=85, method=6)
        total += path.stat().st_size
        print(f"d9d_sip_face: 小满的脸三张并排，{im.width}×{im.height}，{path.stat().st_size / 1024:.0f}KB")
    print(f"一共 {total / 1024:.0f}KB")


if __name__ == "__main__":
    main()
