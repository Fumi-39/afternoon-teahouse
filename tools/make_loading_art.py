"""
加载画面用的两张图（卡 B4、B5）：茶馆门口的背景、竹槽进度条。

用法：
  python tools/make_loading_art.py

读（原图永远不动）：
  art_inbox/b4-1_bg_front_v3.png          茶馆门口（Fumi 2026-12-08 选的第三张）
  art_inbox/b5-1_bg_front_paper_v1.png    同一张图，Astra 把两扇窗改成了纸窗（卡 B5）。只用它窗格那两块，别处全用原图
  art_inbox/b6-*_sign_*.png               Astra 用毛笔写的「清风茶馆」（卡 B6）。用哪一张写在下面的 SIGN_SRC
  art_inbox/b4-2_load_bar_v1.png          盛满茶的竹槽（小克从 3 张里挑的）

写：
  src/assets/loading/front.webp      背景：高 860、宽 2408（够铺满最宽 2.8:1 的屏幕），不透明；招牌上的字已经画在里面
  src/assets/loading/bar.webp        进度条，上下两格一样大：上面一格是「盛满茶」，下面一格是「空槽」
  art_processed/_review/b4_loading.png   给小克审图用的一览图
  art_processed/_review/b5_windows.png   两扇窗的近景：原图、Astra 改的、最后用的，并排对比
  public/samples/windows_before_after.webp   给 Fumi 看的：两扇窗改之前、改之后
  并在屏幕上打印 index.html 里要用到的几个数（茶面左右两头的位置、招牌的位置、很小的模糊底图）

「空槽」不是另画的：是把同一张图里茶的那一块换成背阴的竹子内壁的颜色，
所以两格的每一个像素都对得上，进度条走到哪里都不会错位。
"""
from __future__ import annotations

import base64
import io
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage

import sign_art
import style_draft as sd

ROOT = Path(__file__).resolve().parent.parent
BG_SRC = ROOT / "art_inbox" / "b4-1_bg_front_v3.png"
PAPER_SRC = ROOT / "art_inbox" / "b5-1_bg_front_paper_v1.png"
# 招牌上「清风茶馆」四个字用哪一张（Astra 写的毛笔字，卡 B6；一共 6 张候选）。字怎么画上去的见 tools/sign_art.py
# 现在用的是行楷第 1 张（样张页上的 3 号），小克先挑的；Fumi 挑定别的就改这里，再跑一遍这个脚本
SIGN_SRC = ROOT / "art_inbox" / "b6-2_sign_xingkai_v1.png"
# 两扇窗大概在哪里（原图里的像素，左、上、右、下）。只是个大框，窗格具体的范围由 window_blocks() 自己量
WINDOW_BOXES = [(462, 242, 734, 458), (1440, 242, 1712, 458)]
BAR_SRC = ROOT / "art_inbox" / "b4-2_load_bar_v1.png"
OUT = ROOT / "src" / "assets" / "loading"
REVIEW = ROOT / "art_processed" / "_review"
SAMPLES = ROOT / "public" / "samples"

BG_H = 860      # 游戏画面的设计高度（2 倍）
BG_W = 2408     # 最宽的屏幕 2.8:1
BAR_W = 1120    # 进度条导出宽度：手机上最宽显示约 370pt，3 倍屏也够清楚
BAR_PAD = 6     # 进度条四周留的空白（像素），免得缩放时边缘被切

# 空槽里面的颜色：背阴的竹子内壁。从暗到亮三个点，按原图的明暗套上去
EMPTY_RAMP = [(0.00, (52, 36, 18)), (0.55, (118, 92, 48)), (1.00, (166, 138, 82))]


def hue_val(rgb: np.ndarray) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
    """每个像素的色相（0～360）、明度（0～1）、鲜艳程度（0～1）"""
    r, g, b = (rgb[..., i] / 255 for i in range(3))
    mx, mn = np.maximum(np.maximum(r, g), b), np.minimum(np.minimum(r, g), b)
    d = np.maximum(mx - mn, 1e-6)
    h = np.where(mx == r, (g - b) / d, np.where(mx == g, 2 + (b - r) / d, 4 + (r - g) / d))
    return (h * 60) % 360, mx, (mx - mn) / np.maximum(mx, 1e-6)


def biggest(mask: np.ndarray) -> np.ndarray:
    """只留最大的一块"""
    lab, n = ndimage.label(mask)
    if n == 0:
        return mask
    return lab == 1 + int(np.argmax(ndimage.sum(mask, lab, range(1, n + 1))))


def window_blocks(orig: np.ndarray, paper: np.ndarray) -> tuple[list[tuple[int, int, int, int]], list[str]]:
    """两扇窗里「窗格那一块」各自的范围（左、上、右、下），外加几句核对用的话。

    原图的窗格后面像玻璃（偏黄偏绿、映着柳叶），木头是橙棕色，按色相分得开：
    木头的色相 22～29；玻璃 35 以上；30～34 之间的看明暗（亮的是屋檐阴影里的玻璃，暗的是偏黄的木条）。
    被木头围住的一个个「洞」就是窗格。窗框、窗台上被围住的小高光不算，所以只认最大的六个洞周围的那一片
    （每扇窗有三个大格，每个大格被中间的四瓣花分成上下两半）。
    """
    blocks, notes = [], []
    for x0, y0, x1, y1 in WINDOW_BOXES:
        o, a = orig[y0:y1, x0:x1], paper[y0:y1, x0:x1]
        h, v, _ = hue_val(o)
        wood = biggest(~((h > 34.5 - 3.0 * np.clip((v - 0.76) / 0.06, 0, 1)) & (h < 200)))
        holes = ndimage.binary_fill_holes(wood) & ~wood
        lab, n = ndimage.label(holes)
        sizes = ndimage.sum(holes, lab, range(1, n + 1))
        ys, xs = np.nonzero(np.isin(lab, 1 + np.argsort(sizes)[-6:]))
        keep = np.zeros_like(holes)
        keep[max(ys.min() - 26, 0):ys.max() + 27, max(xs.min() - 14, 0):xs.max() + 15] = True
        holes &= keep & np.isin(lab, 1 + np.nonzero(sizes >= 12)[0])
        ys, xs = np.nonzero(holes)
        # 往外多带 4 个像素：边落在窗扇的木框上（木框有十几个像素宽），两张图在那里都是木头，接得上
        bx0, by0, bx1, by1 = xs.min() - 4, ys.min() - 4, xs.max() + 5, ys.max() + 5
        blocks.append((x0 + bx0, y0 + by0, x0 + bx1, y0 + by1))

        # 核对：Astra 重画的木格和原图的木格是不是同一个样子（它的纸很亮、颜色很淡，木头不是）
        _, va, sa = hue_val(a)
        wood_o = ~holes[by0:by1, bx0:bx1]
        wood_a = ~((va > 0.84) & (sa < 0.46))[by0:by1, bx0:bx1]
        near_a = ndimage.binary_dilation(wood_a, iterations=2)
        near_o = ndimage.binary_dilation(wood_o, iterations=2)
        still_glass = (hue_val(a[by0:by1, bx0:bx1])[0] > 45) & ~wood_a      # 还偏绿的像素 = 没改干净
        notes.append(
            f"窗（原图 x {x0 + bx0}～{x0 + bx1}，y {y0 + by0}～{y0 + by1}）："
            f"原图的木格有 {100 * (wood_o & near_a).sum() / wood_o.sum():.1f}% 在 Astra 的图里 2 个像素以内也是木头，"
            f"Astra 的木格有 {100 * (wood_a & near_o).sum() / wood_a.sum():.1f}% 在原图里 2 个像素以内也是木头；"
            f"纸上还偏绿的像素 {int(still_glass.sum())} 个"
        )
    return blocks, notes


def paper_windows(src: Image.Image) -> tuple[Image.Image, list[str]]:
    """把两扇窗换成纸窗：窗格那两块用 Astra 改过的图（卡 B5），别处一个像素都不动。

    Astra 改图的时候把整张画都稍微重画了一遍（别处变得略平滑），所以不整张换，只取窗格那两块；
    边上羽化 1.5 个像素，落在木框上，看不出接缝。
    """
    paper = Image.open(PAPER_SRC).convert("RGB")
    if paper.size != src.size:
        raise SystemExit(f"纸窗那张图的尺寸 {paper.size} 和原图 {src.size} 不一样，不能直接拼")
    o = np.asarray(src).astype(np.float32)
    a = np.asarray(paper).astype(np.float32)
    blocks, notes = window_blocks(o, a)
    mask = np.zeros(o.shape[:2], np.float32)
    for bx0, by0, bx1, by1 in blocks:
        mask[by0:by1, bx0:bx1] = 1.0
    mask = ndimage.gaussian_filter(mask, 1.5)[..., None]
    out = Image.fromarray(np.clip(o * (1 - mask) + a * mask, 0, 255).astype(np.uint8), "RGB")

    # 近景对比图：原图、Astra 改的、最后用的
    REVIEW.mkdir(parents=True, exist_ok=True)
    rows = []
    for x0, y0, x1, y1 in WINDOW_BOXES:
        box = (x0 - 22, y0 - 17, x1 + 22, y1 + 17)
        tiles = [im.crop(box).resize(((box[2] - box[0]) * 2, (box[3] - box[1]) * 2), Image.LANCZOS) for im in (src, paper, out)]
        row = Image.new("RGB", (sum(t.width + 8 for t in tiles) - 8, tiles[0].height), (20, 20, 20))
        for i, t in enumerate(tiles):
            row.paste(t, (i * (t.width + 8), 0))
        rows.append(row)
    sheet = Image.new("RGB", (rows[0].width, sum(r.height + 8 for r in rows) - 8), (20, 20, 20))
    for i, r in enumerate(rows):
        sheet.paste(r, (0, i * (r.height + 8)))
    sheet.save(REVIEW / "b5_windows.png")
    # 给 Fumi 看的「改前 / 改后」：左边原图，右边最后用的（样张页上用）
    pair = Image.new("RGB", (rows[0].width * 2 // 3 - 3, sheet.height), (251, 243, 228))
    for i, r in enumerate(rows):
        w3 = (r.width - 16) // 3
        pair.paste(r.crop((0, 0, w3, r.height)), (0, i * (r.height + 8)))
        pair.paste(r.crop((2 * (w3 + 8), 0, r.width, r.height)), (w3 + 8, i * (r.height + 8)))
    pair.save(SAMPLES / "windows_before_after.webp", "WEBP", quality=86, method=6)
    return out, notes


def background_before_sign(notes: list[str] | None = None) -> Image.Image:
    """门脸：换好纸窗、缩到成品大小（2408×860）、左右裁好；招牌还是空的，也还没调色"""
    src, lines = paper_windows(Image.open(BG_SRC).convert("RGB"))
    if notes is not None:
        notes.extend(lines)
    s = BG_H / src.height
    big = src.resize((round(src.width * s), BG_H), Image.LANCZOS)
    left = (big.width - BG_W) // 2
    return big.crop((left, 0, left + BG_W, BG_H))


def finish(big: Image.Image) -> Image.Image:
    """和店堂背景同一套工序：暖色调色 + 0.6 强度的宣纸纹理（STYLE.md 第 4 节）"""
    rgb = sd.warm_grade(np.asarray(big).astype(np.float32))
    rgb = rgb * (1 + (sd.paper_texture(big.size, 1.0) - 1) * 0.6)[..., None]
    return Image.fromarray(np.clip(rgb, 0, 255).astype(np.uint8), "RGB")


def make_background() -> tuple[Image.Image, str, list[str]]:
    notes: list[str] = []
    big = background_before_sign(notes)
    # 招牌上的字直接画进图里（不再由网页用字体写），所以每台手机上看到的都一样
    mask = sign_art.layout_mask(sign_art.load_glyphs(SIGN_SRC), big.size)
    big = finish(Image.fromarray(sign_art.paint(np.asarray(big).astype(np.float32), mask).astype(np.uint8), "RGB"))
    OUT.mkdir(parents=True, exist_ok=True)
    big.save(OUT / "front.webp", "WEBP", quality=80, method=6)

    # 很小的模糊底图：正式背景还没下载完的时候先垫在下面，写死在 index.html 里（几百字节）
    tiny = big.resize((42, 15), Image.LANCZOS)
    buf = io.BytesIO()
    tiny.save(buf, "WEBP", quality=55, method=6)
    data_uri = "data:image/webp;base64," + base64.b64encode(buf.getvalue()).decode("ascii")
    return big, data_uri, notes


def interior_mask(rgb: np.ndarray, alpha: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
    """茶面是哪一块。返回（0～1 的软边遮罩，没羽化的形状）

    茶面四周有一圈很细的深色描边，外面是槽的内壁（也是橙色）和竹子的边。
    颜色分不开茶面和内壁，所以沿着那圈描边找：从正中间往外「灌水」，碰到描边就停。
    灌出来的那一块，左、右、下三边很准，上边被水面的高光弄得坑坑洼洼；
    茶面其实就是一个圆角的长条，所以只取它的上下左右四个数，再用干净的下半边配出圆角的大小。
    """
    r, g, b = (rgb[..., i].astype(np.float32) for i in range(3))
    lum = rgb.astype(np.float32) @ np.array([0.299, 0.587, 0.114], np.float32)
    amber = (r - g > 52) & (b < 110) & (alpha > 200)   # 琥珀色：R 比 G 高很多、B 很低
    line = lum < ndimage.gaussian_filter(lum, 6) - 12   # 比周围暗一截的细线 = 描边
    free = ndimage.binary_opening(amber & ~ndimage.binary_dilation(line, iterations=1), iterations=3)
    labels, _ = ndimage.label(free)
    h, w = free.shape
    centre = labels[h // 2, w // 2]
    if centre == 0:
        raise SystemExit("正中间不是茶的颜色，遮罩做不出来")
    region = ndimage.binary_fill_holes(labels == centre)
    ys, xs = np.nonzero(region)
    left, right, top, bottom = float(xs.min()), float(xs.max()), float(ys.min()), float(ys.max())

    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)

    def rounded(radius: float, grow: float = 0.0) -> np.ndarray:
        # 圆角长条：到「缩进 radius 的小长条」的距离不超过 radius
        dx = np.maximum(np.maximum(left + radius - xx, xx - (right - radius)), 0)
        dy = np.maximum(np.maximum(top + radius - yy, yy - (bottom - radius)), 0)
        return np.hypot(dx, dy) <= radius + grow

    half = (bottom - top) / 2
    lower = yy > top + half   # 只拿干净的下半边来比
    best_r, best_iou = 0.0, -1.0
    for radius in np.arange(8.0, half + 0.01, 1.0):
        shape = rounded(float(radius)) & lower
        iou = (shape & region & lower).sum() / max(((shape | region) & lower).sum(), 1)
        if iou > best_iou:
            best_r, best_iou = float(radius), float(iou)
    print(f"茶面（原图里的像素）：左 {left:.0f} 右 {right:.0f} 上 {top:.0f} 下 {bottom:.0f}，圆角 {best_r:.0f}（下半边贴合度 {best_iou:.4f}）")
    shape = rounded(best_r)
    soft = rounded(best_r, grow=1.5)  # 往外多盖 1.5 像素，压住描边的里半边，不留一圈橙色的细边
    return np.clip(ndimage.gaussian_filter(soft.astype(np.float32), 1.2), 0, 1), shape


def empty_variant(rgb: np.ndarray, mask: np.ndarray, shape: np.ndarray) -> np.ndarray:
    """把茶的那一块换成背阴的竹子内壁。明暗按形状重新画（上沿有槽口投下的阴影，四周往里弯），不带水面的高光"""
    h, w = shape.shape
    grown = ndimage.binary_dilation(shape, iterations=4)
    dist = ndimage.distance_transform_edt(grown)             # 离边缘多远
    rows = np.nonzero(shape.any(axis=1))[0]
    v = np.clip((np.arange(h)[:, None] - rows.min()) / max(rows.max() - rows.min(), 1), 0, 1)  # 0 = 最上，1 = 最下
    t = 0.50 + 0.22 * v                                        # 下面比上面亮一点（光从上面照进来）
    t = t - 0.42 * np.exp(-(v * (rows.max() - rows.min())) / 16.0)   # 槽口在上沿投下的阴影
    t = t - 0.20 * np.exp(-dist / 7.0)                         # 四周一圈略暗，像槽壁往里弯
    t = t + (sd.paper_texture((w, h), 2.2, seed=23) - 1) * 1.6  # 水彩纸的颗粒，不然像一块平涂
    t = np.clip(t, 0, 1)
    stops = np.array([s for s, _ in EMPTY_RAMP], np.float32)
    cols = np.array([c for _, c in EMPTY_RAMP], np.float32)
    ramp = np.dstack([np.interp(t, stops, cols[:, i]) for i in range(3)])
    m = mask[..., None]
    return np.clip(rgb * (1 - m) + ramp * m, 0, 255)


def make_bar() -> tuple[Image.Image, dict]:
    src = Image.open(BAR_SRC).convert("RGBA")
    arr = np.asarray(src).copy()
    # 原图外圈有一层几乎看不见的杂色（透明度 1～64）：去掉；实心部分的透明度是 250 左右：补成 255
    a = arr[..., 3].astype(np.float32)
    a = np.where(a < 72, 0, np.clip((a - 72) / (236 - 72), 0, 1) * 255)
    arr[..., 3] = a.astype(np.uint8)
    cut = sd.clean_alpha(Image.fromarray(arr, "RGBA"))
    bbox = cut.getchannel("A").point(lambda v: 255 if v > 8 else 0).getbbox()
    cut = cut.crop(bbox)

    full = sd.stylize(cut, False)  # 暖色调色 + 宣纸纹理；界面类不加晕边
    farr = np.asarray(full).astype(np.float32)
    mask, shape = interior_mask(np.asarray(cut)[..., :3], np.asarray(cut)[..., 3])
    empty_rgb = empty_variant(farr[..., :3], mask, shape)
    empty = Image.fromarray(np.dstack([empty_rgb, farr[..., 3]]).astype(np.uint8), "RGBA")

    # 缩到导出宽度（预乘透明度下缩，边缘不发黑），上下两格拼成一张
    inner_w = BAR_W - BAR_PAD * 2
    s = inner_w / full.width
    size = (inner_w, round(full.height * s))

    def shrink(im: Image.Image) -> Image.Image:
        return sd.sharpen(im.convert("RGBa").resize(size, Image.LANCZOS).convert("RGBA"))

    cell_h = size[1] + BAR_PAD * 2
    sprite = Image.new("RGBA", (BAR_W, cell_h * 2), (0, 0, 0, 0))
    sprite.alpha_composite(shrink(full), (BAR_PAD, BAR_PAD))
    sprite.alpha_composite(shrink(empty), (BAR_PAD, BAR_PAD + cell_h))
    sprite.save(OUT / "bar.webp", "WEBP", quality=88, method=6)

    # 茶面左右两头在整张图里的位置（占宽度的比例）：进度条 0% 和 100% 对应这两个位置
    small_mask = np.asarray(Image.fromarray((shape * 255).astype(np.uint8)).resize(size, Image.LANCZOS)) > 128
    cols = np.nonzero(small_mask.any(axis=0))[0]
    rows = np.nonzero(small_mask.any(axis=1))[0]
    info = {
        "cell": (BAR_W, cell_h),
        "tea_x0": (cols.min() + BAR_PAD) / BAR_W,
        "tea_x1": (cols.max() + 1 + BAR_PAD) / BAR_W,
        "tea_y0": (rows.min() + BAR_PAD) / cell_h,
        "tea_y1": (rows.max() + 1 + BAR_PAD) / cell_h,
        "mask": Image.fromarray((mask * 255).astype(np.uint8)),
        "cut": cut,
    }
    return sprite, info


def review_sheet(bg: Image.Image, sprite: Image.Image, info: dict) -> None:
    """一览图：背景在三种屏幕比例下看到的范围；进度条 0%、35%、70%、100% 放在背景上的样子；黑白版"""
    REVIEW.mkdir(parents=True, exist_ok=True)
    W = 1800
    sheet = Image.new("RGB", (W, 3000), sd.LIGHT_BG)
    d = ImageDraw.Draw(sheet)
    y = 20
    d.text((24, y), "B4、B5 加载画面 · 背景 front.webp（2408×860，第三张 + 纸窗）· 进度条 bar.webp", fill=sd.INK, font=sd.font(26))
    y += 50
    # 背景全图 + 三种比例的可见范围
    s = (W - 48) / bg.width
    small = bg.resize((W - 48, round(bg.height * s)), Image.LANCZOS)
    sheet.paste(small, (24, y))
    for ratio, colour, label in [(4 / 3, (200, 40, 40), "4:3"), (932 / 430, (30, 110, 200), "妈妈的手机 2.17:1"), (2.8, (20, 140, 60), "2.8:1")]:
        vis = min(BG_W, ratio * BG_H) * s
        x0 = 24 + (small.width - vis) / 2
        d.rectangle([x0, y + 2, x0 + vis - 1, y + small.height - 3], outline=colour, width=3)
        d.text((x0 + 8, y + 8), label, fill=colour, font=sd.font(20))
    y += small.height + 30

    cw, ch = info["cell"]
    full = sprite.crop((0, 0, cw, ch))
    empty = sprite.crop((0, ch, cw, ch * 2))

    def composed(p: float) -> Image.Image:
        x = round((info["tea_x0"] + (info["tea_x1"] - info["tea_x0"]) * p) * cw)
        out = empty.copy()
        out.alpha_composite(full.crop((0, 0, x, ch)), (0, 0))
        return out

    # 按妈妈手机上的样子拼：背景裁成 2.17:1，进度条放在石板路上
    vis_w = round(932 / 430 * BG_H)
    phone = bg.crop(((BG_W - vis_w) // 2, 0, (BG_W + vis_w) // 2, BG_H)).convert("RGBA")
    bar_w = round(vis_w * 0.40)
    for i, p in enumerate([0.0, 0.35, 0.7, 1.0]):
        frame = phone.copy()
        bar = composed(p)
        bar = bar.resize((bar_w, round(bar.height * bar_w / bar.width)), Image.LANCZOS)
        frame.alpha_composite(bar, ((vis_w - bar_w) // 2, round(BG_H * 0.955) - bar.height))
        fs = 860 / frame.width
        frame = frame.resize((860, round(frame.height * fs)), Image.LANCZOS)
        px, py = 24 + (i % 2) * 890, y + (i // 2) * (frame.height + 44)
        d.text((px, py), f"进度 {round(p * 100)}%（妈妈手机的比例）", fill=sd.INK, font=sd.font(20))
        sheet.paste(frame.convert("RGB"), (px, py + 28))
    y += 2 * (round(BG_H * 860 / vis_w) + 44) + 20

    # 进度条本身：深底、浅底、黑白、遮罩
    for label, im, bgc in [
        ("70% · 深色底", composed(0.7), sd.DARK_BG),
        ("70% · 浅色底", composed(0.7), sd.LIGHT_BG),
        ("70% · 黑白（不靠颜色也要分得出装到哪里）", composed(0.7).convert("LA").convert("RGBA"), (120, 120, 120)),
    ]:
        d.text((24, y), label, fill=sd.INK, font=sd.font(20))
        sheet.paste(sd.on_bg(im, bgc).convert("RGB"), (24, y + 28))
        y += ch + 44
    d.text((24, y), "圈出来的「茶」的范围（白色）叠在原图上", fill=sd.INK, font=sd.font(20))
    cut = info["cut"]
    over = sd.on_bg(cut, sd.DARK_BG)
    tint = Image.new("RGBA", cut.size, (0, 200, 255, 110))
    over.paste(tint, (0, 0), info["mask"].point(lambda v: v * 110 // 255))
    over = over.resize((BAR_W, round(over.height * BAR_W / over.width)), Image.LANCZOS)
    sheet.paste(over.convert("RGB"), (24, y + 28))
    y += over.height + 60
    sheet.crop((0, 0, W, y)).save(REVIEW / "b4_loading.png")


def main() -> None:
    for stream in (sys.stdout, sys.stderr):
        try:
            stream.reconfigure(encoding="utf-8")
        except (AttributeError, ValueError):
            pass
    bg, tiny_uri, notes = make_background()
    sprite, info = make_bar()
    review_sheet(bg, sprite, info)
    kb = lambda p: f"{p.stat().st_size / 1024:.0f}KB"
    for line in notes:
        print(line)
    print(f"front.webp  {bg.width}×{bg.height}  {kb(OUT / 'front.webp')}")
    print(f"bar.webp    {sprite.width}×{sprite.height}（每格 {info['cell'][0]}×{info['cell'][1]}）  {kb(OUT / 'bar.webp')}")
    print(f"茶面：左 {info['tea_x0']:.4f}  右 {info['tea_x1']:.4f}  上 {info['tea_y0']:.4f}  下 {info['tea_y1']:.4f}（占一格宽、高的比例）")
    print(f"一格的宽高比 {info['cell'][0] / info['cell'][1]:.4f}")
    print(f"模糊底图（{len(tiny_uri)} 个字符）：\n{tiny_uri}")


if __name__ == "__main__":
    main()
