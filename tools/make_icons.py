"""
手机桌面的图标（卡 D11，v0.5.0）：把 Astra 画的正方形图做成 public/icons/ 里的四个图标。
art_inbox/ 里的原图永远不动。

做法（和章末插图一样的工序，STYLE.md 第 5 节）：裁成正方形 → 暖色调色 → 叠一层很淡的宣纸纹理 →
缩成 512、192、180 三种大小（不透明 PNG：iPhone 会把透明的地方填成黑色）。
「可裁切图标」（maskable，安卓用：系统可能把它切成圆形，只保证中间 80% 的圆看得到）：
整张缩到 80%，放在同一张图放大、虚化以后的底上，四周接得上，主体一定在圆里。

用法：python tools/make_icons.py            # 用 ICON_SRC 那张做正式图标
      python tools/make_icons.py --preview  # 把所有 d11-* 候选做成样张页上比较用的小图（切圆角、按手机桌面的大小）

注意：原图在 art_inbox/（不进仓库），所以只有在这台电脑上能重做；换了 Pillow 版本，
做出来的字节也可能变，那样离线缓存会换一个版本号（玩家会多下载一次图标，不影响别的）。
"""
from __future__ import annotations

import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

sys.path.insert(0, str(Path(__file__).resolve().parent))
import style_draft as sd  # noqa: E402

ROOT = sd.ROOT
INBOX = ROOT / "art_inbox"
OUT = ROOT / "public" / "icons"
PREVIEW = ROOT / "public" / "samples" / "icons"

# 用哪一张（Fumi 2026-12-22 挑定：样张页上的 2 号）
ICON_SRC = "d11-1_icon_cup_v2.png"
# 安卓「可裁切图标」：整张缩到多大放在中间
MASKABLE_SCALE = 0.8


def graded_square(src: str, size: int = 1024) -> Image.Image:
    """裁成正方形、缩到 size，调暖色、加淡纸纹"""
    img = Image.open(INBOX / src).convert("RGB")
    side = min(img.size)
    left, top = (img.width - side) // 2, (img.height - side) // 2
    img = img.crop((left, top, left + side, top + side)).resize((size, size), Image.LANCZOS)
    rgb = sd.warm_grade(np.asarray(img).astype(np.float32))
    rgb = rgb * (1 + (sd.paper_texture(img.size, 1.0) - 1) * 0.6)[..., None]
    return Image.fromarray(np.clip(rgb, 0, 255).astype(np.uint8), "RGB")


def maskable(base: Image.Image) -> Image.Image:
    """整张缩到 MASKABLE_SCALE 放中间；四周垫同一张图整张虚化的底（边上都是背景色，接得上），
    中间那张的四边用渐变羽化，看不出接缝"""
    size = base.width
    back = base.filter(ImageFilter.GaussianBlur(size / 10))
    inner = round(size * MASKABLE_SCALE)
    off = (size - inner) // 2
    feather = max(1, round(inner * 0.06))
    ramp = np.minimum(np.arange(inner), np.arange(inner)[::-1]) / feather
    edge = np.clip(np.minimum.outer(ramp, ramp), 0, 1)
    mask = Image.fromarray((edge * 255).astype(np.uint8), "L")
    back.paste(base.resize((inner, inner), Image.LANCZOS), (off, off), mask)
    return back


def make_icons() -> None:
    base = graded_square(ICON_SRC)
    OUT.mkdir(parents=True, exist_ok=True)
    for px in (512, 192, 180):
        base.resize((px, px), Image.LANCZOS).save(OUT / f"icon-{px}.png", optimize=True)
    maskable(base).resize((512, 512), Image.LANCZOS).save(OUT / "icon-maskable-512.png", optimize=True)
    for f in sorted(OUT.glob("icon-*.png")):
        print(f"{f.name}: {Image.open(f).size}，{f.stat().st_size / 1024:.0f}KB")
    print(f"原图：{ICON_SRC}")


def rounded(img: Image.Image, px: int) -> Image.Image:
    """按 iPhone 桌面的样子缩小、切圆角（圆角半径约为边长的 22.5%），放在浅色底上"""
    small = img.resize((px, px), Image.LANCZOS)
    mask = Image.new("L", (px * 4, px * 4), 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, px * 4 - 1, px * 4 - 1), radius=round(px * 4 * 0.225), fill=255)
    mask = mask.resize((px, px), Image.LANCZOS)
    out = Image.new("RGB", (px, px), (238, 232, 222))
    out.paste(small, (0, 0), mask)
    return out


def make_preview() -> None:
    """每张候选出两种大小：180 像素（放大看）和 120 像素（约等于桌面上 60pt 的实际大小，按 2 倍算）"""
    PREVIEW.mkdir(parents=True, exist_ok=True)
    for src in sorted(INBOX.glob("d11-*.png")):
        base = graded_square(src.name)
        for px in (180, 120):
            rounded(base, px).save(PREVIEW / f"{src.stem}_{px}.png", optimize=True)
        print(f"{src.name} → {PREVIEW.relative_to(ROOT)}")


if __name__ == "__main__":
    if "--preview" in sys.argv:
        make_preview()
    else:
        make_icons()
