"""
风格工序「草稿」：小克在样张阶段一边调一边看效果用的。
风格选定以后，由 Astra 按 STYLE.md 做成正式工具（卡 C5），这个文件就不再用了。

用法：
  python tools/style_draft.py art_inbox/b0_xiaolongbao_v1.png --kind food
  python tools/style_draft.py art_inbox/xxx.png --kind character --no-style   # 只去背景、裁切、导出，不改风格
  python tools/style_draft.py art_inbox/b3-2_cups_v1.png --kind icon24 --split 2   # 一对：切成 _1（左）和 _2（右）
  python tools/style_draft.py art_inbox/b2-1_bg_room_v1.png --kind room            # 两层背景：店堂 / 柜台（--kind counter）

输出（art_inbox 里的原图永远不动）：
  art_processed/<名字>.png        处理后的全尺寸图（透明背景）
  art_processed/<名字>.webp       按手机上的显示大小导出的成品（最高 2 倍）
  art_processed/_review/<名字>.png  一览图：原图、三种底色、边缘放大、实际大小、黑白版
"""
from __future__ import annotations

import argparse
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont
from scipy import ndimage

ROOT = Path(__file__).resolve().parent.parent

# 每类东西在妈妈手机上显示多大（pt）；游戏画面是 2 倍，所以导出像素 = pt × 2
KINDS = {
    "food": {"box_pt": (56, 56), "outline_px": 2.0, "soft_edge": True},
    "character": {"box_pt": (110, 150), "outline_px": 2.5, "soft_edge": True},
    "ui_wide": {"box_pt": (200, 64), "outline_px": 0.0, "soft_edge": False},
    "ui_tall": {"box_pt": (64, 96), "outline_px": 0.0, "soft_edge": False},
    "ui_square": {"box_pt": (64, 64), "outline_px": 0.0, "soft_edge": False},
    # B3 起：点单气泡和小图标（耐心茶杯、金币、星星）。小图标不加晕边，保持清楚
    "bubble": {"box_pt": (160, 90), "outline_px": 0.0, "soft_edge": False},
    "icon24": {"box_pt": (24, 24), "outline_px": 1.5, "soft_edge": False},
    "icon32": {"box_pt": (32, 32), "outline_px": 1.5, "soft_edge": False},
}
# B2 起背景分两层：店堂（room）按高度放大到 860，保留全宽，游戏里左右居中裁；
# 柜台（counter）是透明背景的长条，导出 2560 宽，够铺满最宽 2.8:1 的屏幕（2408 像素）
ROOM_H = 860
COUNTER_W = 2560
# 背景：铺满妈妈的 iPhone 15 Plus 横屏（932×430pt），不抠图
BG_PX = (1864, 860)
SCALE = 2  # 1pt = 2 个画面像素

INK = (74, 46, 28)  # 深茶褐描边 #4A2E1C
DARK_BG = (59, 38, 24)  # 游戏底色 #3b2618
LIGHT_BG = (251, 243, 228)  # 宣纸白
FONT_PATH = "C:/Windows/Fonts/msyh.ttc"


def font(size: int) -> ImageFont.FreeTypeFont:
    try:
        return ImageFont.truetype(FONT_PATH, size)
    except OSError:
        return ImageFont.load_default()


# ---------- 1. 读图、去背景 ----------

def looks_like_fake_checker(rgb: np.ndarray) -> bool:
    """AI 有时会把「透明」画成灰白格子图案。看四个角是不是灰白交替。"""
    h, w, _ = rgb.shape
    s = max(8, min(h, w) // 16)
    corners = [rgb[:s, :s], rgb[:s, -s:], rgb[-s:, :s], rgb[-s:, -s:]]
    hits = 0
    for c in corners:
        c = c.astype(int)
        grey = np.abs(c[..., 0] - c[..., 1]) + np.abs(c[..., 1] - c[..., 2]) < 12
        light = c.mean(axis=2) > 170
        spread = c.mean(axis=2).std()
        if grey.mean() > 0.95 and light.mean() > 0.95 and spread > 8:
            hits += 1
    return hits >= 3


def cut_out(img: Image.Image) -> tuple[Image.Image, str]:
    """返回 (透明背景的 RGBA 图, 用了哪种方法)"""
    rgba = img.convert("RGBA")
    a = np.asarray(rgba)[..., 3]
    if (a < 250).mean() > 0.05:
        return rgba, "原图自带透明背景"

    rgb = np.asarray(rgba)[..., :3].astype(np.float32)
    if looks_like_fake_checker(rgb.astype(np.uint8)):
        print("警告：背景像是画出来的灰白格子（假透明），需要重画或手动处理", file=sys.stderr)

    # 品红背景：R、B 都高、G 低。用 min(R,B)-G 衡量「有多品红」
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    k = np.minimum(r, b) - g
    lo, hi = 0.0, 235.0  # 暖色主体的 min(R,B)-G 都不大于 0；纯品红是 255
    alpha = 1.0 - np.clip((k - lo) / (hi - lo), 0, 1)

    # 只把和画面四边连通的品红当成背景，主体里的粉色不误删
    bg_core = k > 200
    labels, _ = ndimage.label(bg_core)
    border = set(np.unique(np.concatenate([labels[0], labels[-1], labels[:, 0], labels[:, -1]]))) - {0}
    connected = np.isin(labels, list(border))
    near_bg = ndimage.binary_dilation(connected, iterations=6)
    alpha = np.where(near_bg, alpha, 1.0)

    # 去掉边缘混进来的品红（反推出主体本来的颜色）
    m = np.array([255.0, 0.0, 255.0])
    a3 = np.clip(alpha, 1e-3, 1)[..., None]
    unmixed = (rgb - (1 - a3) * m) / a3
    rgb_out = np.where(alpha[..., None] < 0.999, np.clip(unmixed, 0, 255), rgb)

    # 去品红溢色：只在靠近背景的一圈里，R、B 都比 G 高出来的部分压回去（暖褐色 B 低，不受影响）
    band = near_bg & (alpha > 0)
    rr, gg, bb = rgb_out[..., 0], rgb_out[..., 1], rgb_out[..., 2]
    spill = np.clip(np.minimum(rr, bb) - gg, 0, None) * band
    rgb_out = np.dstack([rr - spill * 0.9, gg, bb - spill * 0.9])

    # 半透明的边缘像素，颜色改用旁边实心像素的颜色（反推出来的颜色在这里最不准，会留一圈杂色）
    solid = (alpha > 0.85).astype(np.float32)
    num = np.dstack([ndimage.gaussian_filter(rgb_out[..., i] * solid, 2.0) for i in range(3)])
    den = ndimage.gaussian_filter(solid, 2.0)[..., None]
    fill = num / np.maximum(den, 1e-4)
    soft = (alpha <= 0.85) & band & (den[..., 0] > 1e-3)
    rgb_out = np.where(soft[..., None], fill, rgb_out)
    out = np.dstack([np.clip(rgb_out, 0, 255), alpha * 255]).astype(np.uint8)
    return Image.fromarray(out, "RGBA"), "品红背景抠图"


def clean_alpha(img: Image.Image) -> Image.Image:
    """去掉零碎的小块，边缘收进半个像素，避免一圈杂色"""
    arr = np.asarray(img).copy()
    a = arr[..., 3].astype(np.float32) / 255
    solid = a > 0.5
    labels, n = ndimage.label(solid)
    if n > 1:
        sizes = ndimage.sum(solid, labels, range(1, n + 1))
        keep = np.zeros(n + 1, bool)
        keep[1:] = sizes >= max(sizes.max() * 0.01, 50)
        mask = ndimage.binary_dilation(keep[labels], iterations=3)
        a = np.where(mask, a, 0)
    a = ndimage.grey_erosion(a, size=(2, 2))
    arr[..., 3] = (a * 255).astype(np.uint8)
    return Image.fromarray(arr, "RGBA")


def trim(img: Image.Image, margin: float = 0.03) -> Image.Image:
    bbox = img.getchannel("A").point(lambda v: 255 if v > 8 else 0).getbbox()
    if not bbox:
        return img
    l, t, r, b = bbox
    pad = int(max(r - l, b - t) * margin)
    return img.crop((max(0, l - pad), max(0, t - pad), min(img.width, r + pad), min(img.height, b + pad)))


# ---------- 2. 风格（草稿参数，选定风格后写进 STYLE.md） ----------

def paper_texture(size: tuple[int, int], grain_px: float, seed: int = 7) -> np.ndarray:
    """代码生成的宣纸纹理：细颗粒 + 很淡的纤维，值在 1 附近"""
    w, h = size
    rng = np.random.default_rng(seed)
    fine = ndimage.gaussian_filter(rng.standard_normal((h, w)), grain_px)
    fine /= fine.std() + 1e-6
    fiber = ndimage.gaussian_filter(rng.standard_normal((h, w)), (grain_px * 0.6, grain_px * 6))
    fiber /= fiber.std() + 1e-6
    return 1 + 0.02 * fine + 0.012 * fiber


def warm_grade(rgb: np.ndarray) -> np.ndarray:
    """往午后暖光拉：白平衡偏暖、饱和度收一点、暗部稍微提亮、左上方一层很淡的暖光"""
    x = rgb / 255.0
    x = x * np.array([1.015, 1.0, 0.97])  # 偏暖（太暖会把奶奶的银发调成金发，所以只轻轻拉一点）
    lum = x @ np.array([0.299, 0.587, 0.114])
    x = lum[..., None] + (x - lum[..., None]) * 0.94  # 饱和度收 6%
    x = x + (1 - x) * 0.06 * (1 - lum[..., None])  # 暗部提亮
    h, w = lum.shape
    yy, xx = np.mgrid[0:h, 0:w]
    glow = np.clip(1 - (xx / w + yy / h) / 1.6, 0, 1)[..., None]  # 左上亮、右下暗
    x = x * (0.98 + 0.04 * glow) + np.array([0.008, 0.005, 0]) * glow
    return np.clip(x * 255, 0, 255)


def stylize(img: Image.Image, soft_edge: bool) -> Image.Image:
    arr = np.asarray(img).astype(np.float32)
    rgb, a = arr[..., :3], arr[..., 3]
    rgb = warm_grade(rgb)
    grain = max(1.0, img.width / 700)  # 颗粒大小跟着图的大小走，导出后看起来一致
    rgb = rgb * paper_texture(img.size, grain)[..., None]
    if soft_edge:
        # 水彩晕边：边缘的透明度带一点不规则的柔和
        rng = np.random.default_rng(11)
        wob = ndimage.gaussian_filter(rng.standard_normal(a.shape), img.width / 200)
        wob = wob / (np.abs(wob).max() + 1e-6)
        edge = (a > 0) & (a < 255) | (ndimage.binary_dilation(a > 200, iterations=2) & (a <= 200))
        a = np.where(edge, np.clip(a * (1 + 0.12 * wob), 0, 255), a)
    out = np.dstack([np.clip(rgb, 0, 255), a]).astype(np.uint8)
    return Image.fromarray(out, "RGBA")


# ---------- 3. 导出 ----------

def fit_box(img: Image.Image, box: tuple[int, int]) -> Image.Image:
    bw, bh = box
    s = min(bw / img.width, bh / img.height)
    size = (max(1, round(img.width * s)), max(1, round(img.height * s)))
    # 先在预乘透明度的状态下缩小，边缘才不会发黑或发白
    pm = img.convert("RGBa").resize(size, Image.LANCZOS).convert("RGBA")
    return pm


def add_outline(img: Image.Image, px: float, aa: bool = False) -> Image.Image:
    """沿外轮廓加一圈统一粗细的深茶褐描边（在导出尺寸上加，所以所有图看起来一样粗）

    aa=True：在 4 倍大小上算描边再缩回来，描边带抗锯齿。
    不加的话，长长的、差不多水平的边（托盘的上下沿）上，描边会一格一格地跳，看着像锯齿（2026-12-19 Fumi 指出）。
    """
    if px <= 0:
        return img
    pad = int(np.ceil(px)) + 2
    base = Image.new("RGBA", (img.width + pad * 2, img.height + pad * 2), (0, 0, 0, 0))
    base.paste(img, (pad, pad))
    a = np.asarray(base)[..., 3].astype(np.float32) / 255
    if aa:
        k = 4
        h, w = a.shape
        big = np.asarray(Image.fromarray((a * 255).astype(np.uint8)).resize((w * k, h * k), Image.BILINEAR))
        # 这里量的是到最近的「里面那格小像素」（放大后的）中心的距离，比轮廓线（透明度 0.5 的地方）远半个小像素，
        # 所以加回 0.5 / k；这样直边上和下面那种描边一样粗（2026-12-19 复查时量过：px=1.5、2 都对上）。
        # 弧线和斜边上下面那种本来就偏粗一点，这种细一点，多在 0.1 像素以内（45° 斜边最多约 0.11），看不出来
        dist = ndimage.distance_transform_edt(big < 128) / k  # 换算回导出像素
        ring = np.clip(px + 0.5 / k - dist, 0, 1).reshape(h, k, w, k).mean(axis=(1, 3))
    else:
        dist = ndimage.distance_transform_edt(a < 0.5)
        ring = np.clip(px + 0.5 - dist, 0, 1)
    ring = np.maximum(ring, a)
    stroke = np.zeros((base.height, base.width, 4), np.uint8)
    stroke[..., :3] = INK
    stroke[..., 3] = (ring * 255).astype(np.uint8)
    out = Image.fromarray(stroke, "RGBA")
    out.alpha_composite(base)
    return out


def sharpen(img: Image.Image) -> Image.Image:
    rgb = img.convert("RGB").filter(ImageFilter.UnsharpMask(radius=0.8, percent=60, threshold=2))
    out = rgb.convert("RGBA")
    out.putalpha(img.getchannel("A"))
    return out


# ---------- 4. 一览图 ----------

def checker(size: tuple[int, int], cell: int = 16) -> Image.Image:
    w, h = size
    yy, xx = np.mgrid[0:h, 0:w]
    c = ((xx // cell + yy // cell) % 2) * 40 + 190
    return Image.fromarray(np.dstack([c, c, c]).astype(np.uint8), "RGB").convert("RGBA")


def on_bg(img: Image.Image, bg: Image.Image | tuple[int, int, int]) -> Image.Image:
    base = bg.copy() if isinstance(bg, Image.Image) else Image.new("RGBA", img.size, bg + (255,))
    base = base.resize(img.size) if base.size != img.size else base
    base.alpha_composite(img)
    return base


def thumb(img: Image.Image, h: int) -> Image.Image:
    s = h / img.height
    return img.resize((max(1, round(img.width * s)), h), Image.LANCZOS)


def edge_zoom(img: Image.Image, bg: tuple[int, int, int], zoom: int = 4, win: int = 64) -> Image.Image:
    """找一段边缘放大看，检查白边、光晕、残留的背景色"""
    a = np.asarray(img)[..., 3]
    ys, xs = np.nonzero((a > 20) & (a < 235))
    if len(xs) == 0:
        cy, cx = img.height // 2, img.width // 2
    else:
        i = np.argmin(xs + ys)  # 左上方的一段边缘
        cy, cx = ys[i], xs[i]
    box = (max(0, cx - win // 2), max(0, cy - win // 2), cx + win // 2, cy + win // 2)
    crop = on_bg(img.crop(box), bg)
    return crop.resize((crop.width * zoom, crop.height * zoom), Image.NEAREST)


def review_sheet(name: str, original: Image.Image, full: Image.Image, export: Image.Image, method: str, kind: str) -> Image.Image:
    W = 1800
    sheet = Image.new("RGBA", (W, 1000), LIGHT_BG + (255,))
    d = ImageDraw.Draw(sheet)
    d.text((24, 16), f"{name}   ·   类别 {kind}   ·   {method}   ·   成品 {export.width}×{export.height}px", fill=INK, font=font(26))

    # 第一行：原图、透明格子、深底、浅底
    y = 70
    x = 24
    H = 380
    for label, im in [
        ("原图", thumb(original.convert("RGBA"), H)),
        ("去背景后 · 格子底", on_bg(thumb(full, H), checker(thumb(full, H).size))),
        ("深色底", on_bg(thumb(full, H), DARK_BG)),
        ("浅色底", on_bg(thumb(full, H), LIGHT_BG)),
    ]:
        d.text((x, y), label, fill=INK, font=font(20))
        sheet.alpha_composite(im, (x, y + 30))
        x += im.width + 24

    # 第二行：边缘放大、实际大小（游戏里的像素）、手机上的「1pt=1px」大小、黑白版
    y = 70 + H + 60
    x = 24
    zd = edge_zoom(full, DARK_BG)
    zl = edge_zoom(full, LIGHT_BG)
    for label, im in [("边缘放大 · 深底", zd), ("边缘放大 · 浅底", zl)]:
        d.text((x, y), label, fill=INK, font=font(20))
        sheet.alpha_composite(im, (x, y + 30))
        x += im.width + 24

    counter = Image.new("RGBA", (export.width * 3 + 40, export.height + 40), (122, 74, 42, 255))
    cx = 20
    gray = export.convert("LA").convert("RGBA")
    for im in [export, export.resize((export.width // 2, export.height // 2), Image.LANCZOS), gray]:
        counter.alpha_composite(im, (cx, counter.height - 20 - im.height))
        cx += im.width + 10
    d.text((x, y), "实际大小（游戏像素）· 一半大小 · 黑白", fill=INK, font=font(20))
    sheet.alpha_composite(counter, (x, y + 30))
    return sheet


# ---------- 主流程 ----------

def split_parts(img: Image.Image, n: int) -> list[Image.Image]:
    """一张图里画了 n 个分开的东西（例如满杯和空杯），按从左到右切开"""
    a = np.asarray(img)[..., 3] > 30
    # 先把挨得很近的碎块连起来（例如杯子里的茶水高光和杯身），再找最大的 n 块
    merged = ndimage.binary_closing(a, iterations=6)
    labels, count = ndimage.label(merged)
    if count < n:
        raise SystemExit(f"只找到 {count} 个东西，不够切成 {n} 个")
    sizes = ndimage.sum(merged, labels, range(1, count + 1))
    keep = np.argsort(sizes)[::-1][:n] + 1
    boxes = [(ndimage.find_objects((labels == k).astype(int))[0], k) for k in keep]
    boxes.sort(key=lambda b: b[0][1].start)
    parts = []
    for (ys, xs), k in boxes:
        arr = np.asarray(img).copy()
        arr[..., 3] = np.where(ndimage.binary_dilation(labels == k, iterations=4), arr[..., 3], 0)
        part = Image.fromarray(arr, "RGBA").crop((xs.start, ys.start, xs.stop, ys.stop))
        parts.append(trim(part))
    return parts


def process_layer(args, original: Image.Image, name: str) -> None:
    """B2 起的两层背景：店堂（不透明）和柜台（透明长条）"""
    if args.kind == "room":
        src = original.convert("RGB")
        s = ROOM_H / src.height
        big = src.resize((round(src.width * s), ROOM_H), Image.LANCZOS)
        if not args.no_style:
            rgb = warm_grade(np.asarray(big).astype(np.float32))
            rgb = rgb * (1 + (paper_texture(big.size, 1.0) - 1) * 0.6)[..., None]
            big = Image.fromarray(np.clip(rgb, 0, 255).astype(np.uint8), "RGB")
        big.save(args.out / f"{name}.webp", "WEBP", quality=82, method=6)
        ratio = big.width / big.height
        note = "够铺满最宽的屏幕" if big.width >= 2408 else f"不够铺满 2.8:1 的屏幕（差 {2408 - big.width} 像素）"
        print(f"{name}: 店堂，原图 {src.width}×{src.height}，放大 {s:.2f} 倍 → {big.width}×{big.height}（{ratio:.2f}:1，{note}）")
        return
    # 柜台：去背景、清理，按宽度缩放到 COUNTER_W，只裁上面的空白
    cut, method = cut_out(original)
    cut = clean_alpha(cut)
    bbox = cut.getchannel("A").point(lambda v: 255 if v > 8 else 0).getbbox()
    cut = cut.crop((0, bbox[1], cut.width, cut.height))
    full = cut if args.no_style else stylize(cut, False)
    s = COUNTER_W / full.width
    export = full.convert("RGBa").resize((COUNTER_W, round(full.height * s)), Image.LANCZOS).convert("RGBA")
    export.save(args.out / f"{name}.webp", "WEBP", quality=85, method=6)
    full.save(args.out / f"{name}.png", optimize=True)
    # 柜台上沿是不是一条水平直线：每一列最上面不透明像素的高度，看看差多少
    a = np.asarray(export)[..., 3] > 128
    tops = np.array([np.argmax(col) if col.any() else -1 for col in a.T])
    valid = tops[tops >= 0]
    print(f"{name}: 柜台，{method}；成品 {export.width}×{export.height}px；上沿高低差 {valid.max() - valid.min()} 像素"
          f"（中间 80% 的范围内 {np.ptp(valid[len(valid)//10: -len(valid)//10])} 像素）；左右两边有没有空：{tops[0] < 0 or tops[-1] < 0}")


def main() -> None:
    # Windows 控制台默认不是 UTF-8，中文会变乱码
    for stream in (sys.stdout, sys.stderr):
        try:
            stream.reconfigure(encoding="utf-8")
        except (AttributeError, ValueError):
            pass
    ap = argparse.ArgumentParser(description="风格工序草稿")
    ap.add_argument("src", type=Path)
    ap.add_argument("--kind", choices=[*KINDS.keys(), "background", "room", "counter"], required=True)
    ap.add_argument("--split", type=int, default=1, help="一张图里画了几个分开的东西（例如满杯和空杯一对 = 2），按从左到右切开分别处理")
    ap.add_argument("--out", type=Path, default=ROOT / "art_processed")
    ap.add_argument("--no-style", action="store_true", help="不做调色、纹理、晕边（第 ① 档：直接用）")
    args = ap.parse_args()

    name = args.src.stem
    original = Image.open(args.src)
    original.load()
    args.out.mkdir(parents=True, exist_ok=True)

    if args.kind == "background":
        # 等比放大到盖满屏幕；上下多出来的部分多裁上面（房梁），少裁下面（柜台）
        src = original.convert("RGB")
        s = max(BG_PX[0] / src.width, BG_PX[1] / src.height)
        big = src.resize((round(src.width * s), round(src.height * s)), Image.LANCZOS)
        ex, ey = big.width - BG_PX[0], big.height - BG_PX[1]
        big = big.crop((ex // 2, int(ey * 0.7), ex // 2 + BG_PX[0], int(ey * 0.7) + BG_PX[1]))
        if not args.no_style:
            rgb = warm_grade(np.asarray(big).astype(np.float32))
            rgb = rgb * (1 + (paper_texture(big.size, 1.0) - 1) * 0.6)[..., None]
            big = Image.fromarray(np.clip(rgb, 0, 255).astype(np.uint8), "RGB")
        big.save(args.out / f"{name}.webp", "WEBP", quality=82, method=6)
        kb = (args.out / f"{name}.webp").stat().st_size / 1024
        print(f"{name}: 背景，原图 {src.width}×{src.height}，放大 {s:.2f} 倍后裁成 {BG_PX[0]}×{BG_PX[1]}，{kb:.0f}KB")
        return

    if args.kind in ("room", "counter"):
        process_layer(args, original, name)
        return

    cfg = KINDS[args.kind]

    cut, method = cut_out(original)
    cut = clean_alpha(cut) if args.split > 1 else trim(clean_alpha(cut))
    parts = split_parts(cut, args.split) if args.split > 1 else [cut]
    (args.out / "_review").mkdir(exist_ok=True)
    for i, part in enumerate(parts, 1):
        pname = f"{name}_{i}" if args.split > 1 else name
        full = part if args.no_style else stylize(part, cfg["soft_edge"])
        box = (cfg["box_pt"][0] * SCALE, cfg["box_pt"][1] * SCALE)
        export = sharpen(fit_box(full, box))
        export = add_outline(export, 0 if args.no_style else cfg["outline_px"])
        full.save(args.out / f"{pname}.png", optimize=True)
        export.save(args.out / f"{pname}.webp", "WEBP", quality=90, method=6)
        review_sheet(pname, original, full, export, method, args.kind).convert("RGB").save(args.out / "_review" / f"{pname}.png")
        webp_kb = (args.out / f"{pname}.webp").stat().st_size / 1024
        print(f"{pname}: {method}；成品 {export.width}×{export.height}px，{webp_kb:.1f}KB")


if __name__ == "__main__":
    main()
