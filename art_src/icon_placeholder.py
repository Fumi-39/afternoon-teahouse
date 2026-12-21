"""临时图标（里程碑 ② 用）：杏黄底上一只冒热气的盖碗。

已经不用了：v0.5.0 起正式图标由 tools/make_icons.py 做。只留着当记录。
再跑一次会把正式图标盖回临时图标，所以现在要加 --overwrite-official 才肯写。
用法：python art_src/icon_placeholder.py --overwrite-official
输出：public/icons/ 下的 icon-180.png、icon-192.png、icon-512.png、icon-maskable-512.png
"""
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "public" / "icons"
S = 1024  # 先画大图，再缩小，边缘更平滑

PAPER = (251, 243, 228)
WOOD_DARK = (74, 46, 28)
JADE = (47, 127, 111)


def draw_icon(scale: float) -> Image.Image:
    """scale < 1 时把画面往中间收，给 maskable 图标留出安全边距。"""
    img = Image.new("RGB", (S, S))
    top, bottom = (248, 224, 176), (226, 162, 96)
    px = img.load()
    for y in range(S):
        t = y / (S - 1)
        c = tuple(round(top[i] + (bottom[i] - top[i]) * t) for i in range(3))
        for x in range(S):
            px[x, y] = c

    # 左上方的斜光
    light = Image.new("L", (S, S), 0)
    ld = ImageDraw.Draw(light)
    for i in range(3):
        x0 = 60 + i * 150
        ld.polygon([(x0, 0), (x0 + 70, 0), (x0 + 420, S), (x0 + 300, S)], fill=40)
    light = light.filter(ImageFilter.GaussianBlur(18))
    img = Image.composite(Image.new("RGB", (S, S), (255, 255, 255)), img, light)

    layer = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)

    def p(x: float, y: float) -> tuple[float, float]:
        # 以画面中心为原点缩放
        return (S / 2 + (x - S / 2) * scale, S / 2 + (y - S / 2) * scale)

    def box(x0: float, y0: float, x1: float, y1: float) -> list[tuple[float, float]]:
        return [p(x0, y0), p(x1, y1)]

    lw = max(6, round(22 * scale))

    # 热气
    steam = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    sd = ImageDraw.Draw(steam)
    for dx in (-90, 0, 90):
        sd.arc(box(452 + dx, 120, 572 + dx, 260), 90, 270, fill=(255, 255, 255, 210), width=round(26 * scale))
        sd.arc(box(452 + dx, 230, 572 + dx, 370), 270, 450, fill=(255, 255, 255, 210), width=round(26 * scale))
    steam = steam.filter(ImageFilter.GaussianBlur(4))
    layer = Image.alpha_composite(layer, steam)
    d = ImageDraw.Draw(layer)

    # 茶托
    d.ellipse(box(222, 770, 802, 870), fill=PAPER, outline=WOOD_DARK, width=lw)
    # 碗身
    d.polygon([p(292, 560), p(732, 560), p(652, 800), p(372, 800)], fill=PAPER, outline=WOOD_DARK, width=lw)
    d.line([p(312, 620), p(712, 620)], fill=JADE, width=round(30 * scale))
    # 碗盖
    d.ellipse(box(262, 520, 762, 600), fill=PAPER, outline=WOOD_DARK, width=lw)
    d.chord(box(322, 380, 702, 700), 180, 360, fill=PAPER, outline=WOOD_DARK, width=lw)
    d.ellipse(box(474, 340, 550, 416), fill=PAPER, outline=WOOD_DARK, width=lw)

    img = Image.alpha_composite(img.convert("RGBA"), layer).convert("RGB")
    return img


def main() -> None:
    if "--overwrite-official" not in sys.argv:
        sys.exit("这是里程碑 ② 的临时图标，会盖掉 v0.5.0 的正式图标；正式图标请用 tools/make_icons.py。"
                 "真要写，加 --overwrite-official。")
    OUT.mkdir(parents=True, exist_ok=True)
    full = draw_icon(1.0)
    for size in (180, 192, 512):
        full.resize((size, size), Image.LANCZOS).save(OUT / f"icon-{size}.png", optimize=True)
    draw_icon(0.78).resize((512, 512), Image.LANCZOS).save(OUT / "icon-maskable-512.png", optimize=True)
    print("icons written to", OUT)


if __name__ == "__main__":
    main()
