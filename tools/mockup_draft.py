"""
样机图草稿：把一版样张的背景、客人、点单气泡、食物、按钮，按妈妈的 iPhone 15 Plus 横屏（932×430pt，
游戏画面 1864×860 像素）摆成一张营业画面，标出灵动岛和底部横条，用来审图第 5 关「放进画面里看」。

用法：python tools/mockup_draft.py a      （或 b；b2 = Fumi 选定全部用 B 版以后：两层背景 + B 版气泡和茶杯）
输出：art_processed/_review/mockup_<版本>.png 和 .webp
"""
from __future__ import annotations

import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
A = ROOT / "art_processed" / "a"
B = ROOT / "art_processed" / "b"
OUT = ROOT / "art_processed" / "_review"

W, H = 1864, 860  # 游戏画面像素（1pt = 2 像素）
SAFE_SIDE, SAFE_BOTTOM = 118, 42  # 横屏安全区：左右各 59pt，底部 21pt
INK = (74, 46, 28)
CREAM = (248, 239, 217)

# 两版各自用哪张图（B 版是小克审图后选中的变体）
SETS = {
    "a": {
        "bg": A / "bg_teahouse.png",
        "grandma": A / "grandma_wait.png",
        "tea": A / "green_tea.png",
        "bao": A / "xiaolongbao.png",
        "cake": A / "osmanthus_cake.png",
        "wood": A / "btn_wood.png",
        "paper": A / "btn_paper.png",
        "seal": A / "btn_seal.png",
    },
    "b": {
        "bg": B / "b1-1_bg_teahouse_v3.webp",
        "grandma": B / "b1-2_grandma_wait_v2.webp",
        "tea": B / "b1-4_green_tea_v3.webp",
        "bao": B / "b1-5_xiaolongbao_v2.webp",
        "cake": B / "b1-6_osmanthus_cake_v2.webp",
        "wood": B / "b1-7a_btn_wood_v1.webp",
        "paper": B / "b1-7b_btn_paper_v2.webp",
        "seal": B / "b1-7c_btn_seal_v2.webp",
    },
}
# 两版共用的界面（小克用代码画）
SHARED = {"bubble": A / "bubble.png", "cup_full": A / "cup_full.png", "cup_empty": A / "cup_empty.png"}

# b2：全部 B 版。B2、B3 每种选中的变体（小克审图的结果，见 ART_LOG.md）
B2_PICKS = {"room": 1, "counter": 2, "bubble": 3, "cups": 3, "coin": 1, "stars": 2}
COUNTER_TOP = 0.68  # 柜台上沿在画面高度 68% 的地方：店堂的墙脚在 60% 左右，中间留一点地板，看得出前后


def b2_set() -> dict[str, Path]:
    p = B2_PICKS
    return {
        **SETS["b"],
        "room": B / f"b2-1_bg_room_v{p['room']}.webp",
        "counter": B / f"b2-2_counter_v{p['counter']}.webp",
        "bubble": B / f"b3-1_bubble_v{p['bubble']}.webp",
        "cup_full": B / f"b3-2_cups_v{p['cups']}_1.webp",
        "cup_empty": B / f"b3-2_cups_v{p['cups']}_2.webp",
        "coin": B / f"b3-3_coin_v{p['coin']}.webp",
        "star_full": B / f"b3-4_stars_v{p['stars']}_1.webp",
        "star_empty": B / f"b3-4_stars_v{p['stars']}_2.webp",
    }


def font(size: int, bold: bool = True) -> ImageFont.FreeTypeFont:
    # 电脑上用微软雅黑代替 iPhone 的苹方，粗细和大小接近
    return ImageFont.truetype("C:/Windows/Fonts/msyhbd.ttc" if bold else "C:/Windows/Fonts/msyh.ttc", size)


def load(p: Path) -> Image.Image:
    return Image.open(p).convert("RGBA")


def fit_h(im: Image.Image, h: int) -> Image.Image:
    return im.resize((max(1, round(im.width * h / im.height)), h), Image.LANCZOS)


def fit_box(im: Image.Image, w: int, h: int) -> Image.Image:
    s = min(w / im.width, h / im.height)
    return im.resize((max(1, round(im.width * s)), max(1, round(im.height * s))), Image.LANCZOS)


def paste_bottom_center(canvas: Image.Image, im: Image.Image, cx: int, bottom: int) -> None:
    canvas.alpha_composite(im, (round(cx - im.width / 2), bottom - im.height))


def text_center(d: ImageDraw.ImageDraw, box: tuple[int, int, int, int], s: str, size: int, fill, vertical=False) -> None:
    f = font(size)
    l, t, r, b = box
    if vertical:
        # 竖排：一个字一行
        total = len(s) * size * 1.1
        y = (t + b) / 2 - total / 2
        for ch in s:
            w = d.textlength(ch, font=f)
            d.text(((l + r) / 2 - w / 2, y), ch, font=f, fill=fill)
            y += size * 1.1
        return
    w = d.textlength(s, font=f)
    bb = f.getbbox(s)
    d.text(((l + r) / 2 - w / 2, (t + b) / 2 - (bb[1] + bb[3]) / 2), s, font=f, fill=fill)


def stretch_middle(im: Image.Image, new_h: int, y0: float = 0.3, y1: float = 0.5) -> Image.Image:
    """只拉长中间一段（上面的圆角、下面的圆角和小尾巴都不变形），气泡就能按内容变高"""
    a, b = round(im.height * y0), round(im.height * y1)
    mid_h = new_h - a - (im.height - b)
    if mid_h <= b - a:
        return im
    out = Image.new("RGBA", (im.width, new_h), (0, 0, 0, 0))
    out.alpha_composite(im.crop((0, 0, im.width, a)), (0, 0))
    out.alpha_composite(im.crop((0, a, im.width, b)).resize((im.width, mid_h), Image.LANCZOS), (0, a))
    out.alpha_composite(im.crop((0, b, im.width, im.height)), (0, a + mid_h))
    return out


def build_b2() -> Image.Image:
    """全部 B 版：店堂 + 柜台两层背景，B 版的气泡、茶杯、金币、星星"""
    S = {k: load(v) for k, v in b2_set().items()}
    room = S["room"]
    x0 = (room.width - W) // 2
    screen = room.crop((x0, 0, x0 + W, H)).copy()
    d = ImageDraw.Draw(screen)

    # 客人站在柜台后面的客座区
    top = round(H * COUNTER_TOP)
    gx, feet = 720, top - 8
    grandma = fit_h(S["grandma"], 300)
    paste_bottom_center(screen, grandma, gx, feet)

    # 柜台一层盖在前面
    counter = S["counter"]
    xc = (counter.width - W) // 2
    screen.alpha_composite(counter.crop((xc, 0, xc + W, min(counter.height, H - top))), (0, top))

    # 点单气泡（在奶奶头的右上方）：上排是点的东西，下排是 5 个耐心茶杯（还剩 4 个）
    bub = stretch_middle(fit_box(S["bubble"], 330, 190), 196)
    bx, by = gx - 40, feet - grandma.height - bub.height + 30
    screen.alpha_composite(bub, (bx, by))
    inner_top = by + round(bub.height * 0.12)
    for i, key in enumerate(["tea", "bao"]):
        icon = fit_box(S[key], 88, 88)
        screen.alpha_composite(icon, (bx + bub.width // 2 - 100 + i * 112 + (88 - icon.width) // 2, inner_top + (88 - icon.height) // 2))
    for i in range(5):
        c = fit_box(S["cup_full"] if i < 4 else S["cup_empty"], 44, 44)
        screen.alpha_composite(c, (bx + bub.width // 2 - 125 + i * 50, inner_top + 92))

    # 出餐台：做好的三样东西摆在柜台上（各约 56pt）
    for i, key in enumerate(["tea", "bao", "cake"]):
        icon = fit_box(S[key], 112, 112)
        paste_bottom_center(screen, icon, 1060 + i * 150, 740)

    # 左上：木牌「第 1 天」，下面一行金币和今天的星星
    wood = fit_box(S["wood"], 280, 96)
    wx, wy = SAFE_SIDE + 16, 24
    screen.alpha_composite(wood, (wx, wy))
    text_center(d, (wx, wy, wx + wood.width, wy + wood.height), "第 1 天", 36, INK)
    coin = fit_box(S["coin"], 52, 52)
    cy = wy + wood.height + 14
    screen.alpha_composite(coin, (wx + 8, cy))
    # 金额的字加一圈浅色描边，放在背景上也看得清
    d.text((wx + 8 + coin.width + 12, cy + coin.height // 2), "120", font=font(36), fill=INK, anchor="lm",
           stroke_width=4, stroke_fill=CREAM)
    for i in range(3):
        st = fit_box(S["star_full"] if i < 1 else S["star_empty"], 56, 56)
        screen.alpha_composite(st, (wx + 8 + i * 60, cy + coin.height + 10))

    seal = fit_box(S["seal"], 104, 104)
    sx, sy = W - SAFE_SIDE - 16 - seal.width, 24
    screen.alpha_composite(seal, (sx, sy))
    text_center(d, (sx, sy, sx + seal.width, sy + seal.height), "暂停", 32, CREAM)
    paper = fit_box(S["paper"], 80, 150)
    px, py = sx - 24 - paper.width, 18
    screen.alpha_composite(paper, (px, py))
    text_center(d, (px, py + paper.height * 0.18, px + paper.width, py + paper.height), "菜单", 32, INK, vertical=True)
    return phone_frame(screen)


def phone_frame(screen: Image.Image) -> Image.Image:
    # 屏幕圆角、灵动岛（横屏时在左边）、底部横条
    mask = Image.new("L", (W, H), 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, W - 1, H - 1), radius=110, fill=255)
    phone = Image.new("RGBA", (W + 64, H + 64), (24, 22, 22, 255))
    ImageDraw.Draw(phone).rounded_rectangle((0, 0, W + 63, H + 63), radius=140, fill=(24, 22, 22, 255))
    phone.paste(screen, (32, 32), mask)
    pd = ImageDraw.Draw(phone)
    pd.rounded_rectangle((32 + 22, 32 + H / 2 - 126, 32 + 22 + 74, 32 + H / 2 + 126), radius=37, fill=(0, 0, 0, 255))
    pd.rounded_rectangle((32 + W / 2 - 134, 32 + H - 26, 32 + W / 2 + 134, 32 + H - 16), radius=5, fill=(250, 250, 250, 230))
    return phone


def build(version: str) -> Image.Image:
    if version == "b2":
        return build_b2()
    S = {k: load(v) for k, v in {**SETS[version], **SHARED}.items()}
    bg = S["bg"]
    if bg.width > W:  # A 版背景是 2400 宽，取中间
        x0 = (bg.width - W) // 2
        bg = bg.crop((x0, 0, x0 + W, H))
    screen = bg.resize((W, H)) if bg.size != (W, H) else bg.copy()
    d = ImageDraw.Draw(screen)

    # 客人：街坊奶奶站在柜台后面的客座区，约 150pt 高
    gx, feet = 700, 578
    grandma = fit_h(S["grandma"], 300)
    paste_bottom_center(screen, grandma, gx, feet)

    # 点单气泡：上排是点的东西，下排是 5 个耐心茶杯（这里还剩 4 个）
    bub = S["bubble"]
    bx, by = gx - 60, 52
    screen.alpha_composite(bub, (bx, by))
    for i, key in enumerate(["tea", "bao"]):
        icon = fit_box(S[key], 92, 92)
        screen.alpha_composite(icon, (bx + 52 + i * 112 + (92 - icon.width) // 2, by + 16 + (92 - icon.height) // 2))
    for i in range(5):
        c = S["cup_full"] if i < 4 else S["cup_empty"]
        screen.alpha_composite(fit_box(c, 36, 36), (bx + 60 + i * 38, by + 112))

    # 出餐台：做好的三样东西摆在柜台上（各约 56pt）
    for i, key in enumerate(["tea", "bao", "cake"]):
        icon = fit_box(S[key], 112, 112)
        paste_bottom_center(screen, icon, 1060 + i * 150, 760)

    # 左上：木牌「第 1 天」；右上：纸签「菜单」和印章「暂停」
    wood = fit_box(S["wood"], 280, 96)
    wx, wy = SAFE_SIDE + 16, 24
    screen.alpha_composite(wood, (wx, wy))
    text_center(d, (wx, wy, wx + wood.width, wy + wood.height), "第 1 天", 36, INK)

    seal = fit_box(S["seal"], 104, 104)
    sx, sy = W - SAFE_SIDE - 16 - seal.width, 24
    screen.alpha_composite(seal, (sx, sy))
    text_center(d, (sx, sy, sx + seal.width, sy + seal.height), "暂停", 32, CREAM)

    paper = fit_box(S["paper"], 80, 150)
    px, py = sx - 24 - paper.width, 18
    screen.alpha_composite(paper, (px, py))
    text_center(d, (px, py + paper.height * 0.18, px + paper.width, py + paper.height), "菜单", 32, INK, vertical=True)

    return phone_frame(screen)


def main() -> None:
    for stream in (sys.stdout, sys.stderr):
        try:
            stream.reconfigure(encoding="utf-8")
        except (AttributeError, ValueError):
            pass
    version = sys.argv[1] if len(sys.argv) > 1 else "a"
    OUT.mkdir(parents=True, exist_ok=True)
    im = build(version)
    im.convert("RGB").save(OUT / f"mockup_{version}.png")
    im.convert("RGB").save(OUT / f"mockup_{version}.webp", "WEBP", quality=88, method=6)
    print(f"样机图 {version.upper()} 版：{OUT / f'mockup_{version}.png'}")


if __name__ == "__main__":
    main()
