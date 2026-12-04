"""
把里程碑 ③ 的样张整理成网页要用的图片和声音，放进 public/samples/（上线后在 .../afternoon-teahouse/samples/）。
先跑过：node art_src/a/render.mjs、tools/style_draft.py（B 版选中的图）、tools/mockup_draft.py a/b、music_src/demo_business.py

用法：python tools/build_samples.py
"""
from __future__ import annotations

import shutil
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "public" / "samples"
INBOX = ROOT / "art_inbox"
A = ROOT / "art_processed" / "a"
B = ROOT / "art_processed" / "b"
REVIEW = ROOT / "art_processed" / "_review"
CREAM = (251, 243, 228, 255)
COUNTER = (122, 74, 42, 255)

# B 版每种图选中的变体（小克审图的结果，见 ART_LOG.md）
B_PICKS = {
    "b1-1_bg_teahouse": 3,
    "b1-2_grandma_wait": 2,
    "b1-3_grandma_happy": 2,
    "b1-4_green_tea": 3,
    "b1-5_xiaolongbao": 2,
    "b1-6_osmanthus_cake": 2,
    "b1-7a_btn_wood": 1,
    "b1-7b_btn_paper": 2,
    "b1-7c_btn_seal": 2,
    # Fumi 选定全部用 B 版以后（卡 B2+B3）
    "b2-1_bg_room": 1,
    "b2-2_counter": 2,
    "b3-1_bubble": 3,
    "b3-2_cups": 3,
    "b3-3_coin": 1,
    "b3-4_stars": 2,
}
WIDE = ("b1-1", "b1-7a", "b2-1", "b2-2", "b3-1")  # 横长的图：3 个变体上下排


def font(size: int) -> ImageFont.FreeTypeFont:
    return ImageFont.truetype("C:/Windows/Fonts/msyh.ttc", size)


def save_webp(im: Image.Image, name: str, max_w: int = 1400, quality: int = 82) -> None:
    if im.width > max_w:
        im = im.resize((max_w, round(im.height * max_w / im.width)), Image.LANCZOS)
    im.convert("RGB").save(OUT / name, "WEBP", quality=quality, method=6)


def on_cream(im: Image.Image) -> Image.Image:
    bg = Image.new("RGBA", im.size, CREAM)
    bg.alpha_composite(im.convert("RGBA"))
    return bg


def variants_sheet(key: str) -> Image.Image:
    """一种图的 3 个变体排成一排，选中的那张加框"""
    files = sorted(INBOX.glob(f"{key}_v*.png"))
    wide = key.startswith(WIDE)
    H = 300 if wide else 400
    tiles = []
    for f in files:
        im = Image.open(f).convert("RGBA")
        bbox = im.getchannel("A").getbbox() or (0, 0, im.width, im.height)
        im = im.crop(bbox)
        im = im.resize((round(im.width * H / im.height), H), Image.LANCZOS)
        tiles.append((f.stem.rsplit("_v", 1)[1], on_cream(im)))
    if wide:
        W = max(t.width for _, t in tiles) + 40
        sheet = Image.new("RGBA", (W, (H + 56) * len(tiles) + 10), (90, 60, 40, 255))
        pos = [(20, 46 + i * (H + 56)) for i in range(len(tiles))]
    else:
        W = sum(t.width for _, t in tiles) + 30 * (len(tiles) + 1)
        sheet = Image.new("RGBA", (W, H + 66), (90, 60, 40, 255))
        pos, x = [], 30
        for _, t in tiles:
            pos.append((x, 50))
            x += t.width + 30
    d = ImageDraw.Draw(sheet)
    picked = str(B_PICKS.get(key, 0))
    for (v, t), (x, y) in zip(tiles, pos):
        sheet.alpha_composite(t, (x, y))
        label = f"v{v}" + ("（选中）" if v == picked else "")
        d.text((x, y - 40), label, fill=(255, 226, 150) if v == picked else (255, 240, 220), font=font(26))
        if v == picked:
            d.rectangle((x - 6, y - 6, x + t.width + 5, y + t.height + 5), outline=(255, 200, 90), width=6)
    return sheet


def a_overview() -> Image.Image:
    """A 版一览：人物（两种表情）、三种食物、三种按钮底、点单气泡和耐心茶杯，放大版和实际大小各一份"""
    big = [Image.open(A / f"{n}@big.png").convert("RGBA") for n in ["grandma_wait", "grandma_happy"]]
    food = [Image.open(A / f"{n}@big.png").convert("RGBA") for n in ["green_tea", "xiaolongbao", "osmanthus_cake"]]
    ui = [Image.open(A / f"{n}@big.png").convert("RGBA") for n in ["btn_wood", "btn_paper", "btn_seal", "bubble"]]
    sheet = Image.new("RGBA", (1800, 1240), CREAM)
    d = ImageDraw.Draw(sheet)
    d.text((30, 16), "A 版（小克用代码画）· 放大看", fill=(74, 46, 28), font=font(30))
    x = 30
    for im in big:
        im = im.resize((330, 450), Image.LANCZOS)
        sheet.alpha_composite(im, (x, 70))
        x += 350
    x = 760
    for im in food:
        im = im.resize((330, 330), Image.LANCZOS)
        sheet.alpha_composite(im, (x, 120))
        x += 340
    x, y = 30, 560
    for im in ui:
        s = 220 / im.height
        im = im.resize((round(im.width * s), 220), Image.LANCZOS)
        sheet.alpha_composite(im, (x, y))
        x += im.width + 40
    d.text((30, 820), "实际大小（妈妈手机上的大小，柜台色底）· 下面一排是黑白版", fill=(74, 46, 28), font=font(30))
    strip = Image.new("RGBA", (1740, 360), COUNTER)
    small = [Image.open(A / f"{n}.png").convert("RGBA") for n in ["grandma_wait", "grandma_happy", "green_tea", "xiaolongbao", "osmanthus_cake"]]
    x = 30
    for im in small:
        strip.alpha_composite(im, (x, 330 - im.height))
        x += im.width + 30
    for im in small[2:]:
        g = im.convert("LA").convert("RGBA")
        strip.alpha_composite(g, (x, 330 - g.height))
        x += g.width + 30
    sheet.alpha_composite(strip, (30, 870))
    return sheet


def main() -> None:
    for stream in (sys.stdout, sys.stderr):
        try:
            stream.reconfigure(encoding="utf-8")
        except (AttributeError, ValueError):
            pass
    OUT.mkdir(parents=True, exist_ok=True)
    # 1. 两版的营业画面样机图
    for v in ("a", "b", "b2"):
        save_webp(Image.open(REVIEW / f"mockup_{v}.png"), f"mockup_{v}.webp", max_w=1600, quality=84)
    # 2. B 版：每种图的 3 个变体，和选中那张的一览图（原图、去背景、深浅底、边缘放大、实际大小、黑白）
    for key, v in B_PICKS.items():
        save_webp(variants_sheet(key), f"{key}_variants.webp", max_w=1400)
        sheet = B / "_review" / f"{key}_v{v}.png"
        if sheet.exists():
            save_webp(Image.open(sheet), f"{key}_review.webp", max_w=1400)
    # 3. A 版一览
    save_webp(a_overview(), "a_overview.webp", max_w=1600)
    # 4. 音乐试听
    shutil.copyfile(ROOT / "music_src" / "out" / "business_demo.mp3", OUT / "music_a_business.mp3")
    total = sum(f.stat().st_size for f in OUT.iterdir() if f.is_file())
    print(f"样张网页素材：{len(list(OUT.iterdir()))} 个文件，共 {total / 1024 / 1024:.2f}MB → {OUT}")


if __name__ == "__main__":
    main()
