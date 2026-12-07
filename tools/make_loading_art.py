"""
加载画面用的两张图（卡 B4）：茶馆门口的背景、竹槽进度条。

用法：
  python tools/make_loading_art.py

读（原图永远不动）：
  art_inbox/b4-1_bg_front_v2.png     茶馆门口（小克从 3 张里挑的）
  art_inbox/b4-2_load_bar_v1.png     盛满茶的竹槽（小克从 3 张里挑的）

写：
  src/assets/loading/front.webp      背景：高 860、宽 2408（够铺满最宽 2.8:1 的屏幕），不透明
  src/assets/loading/bar.webp        进度条，上下两格一样大：上面一格是「盛满茶」，下面一格是「空槽」
  art_processed/_review/b4_loading.png   给小克审图用的一览图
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

import style_draft as sd

ROOT = Path(__file__).resolve().parent.parent
BG_SRC = ROOT / "art_inbox" / "b4-1_bg_front_v2.png"
BAR_SRC = ROOT / "art_inbox" / "b4-2_load_bar_v1.png"
OUT = ROOT / "src" / "assets" / "loading"
REVIEW = ROOT / "art_processed" / "_review"

BG_H = 860      # 游戏画面的设计高度（2 倍）
BG_W = 2408     # 最宽的屏幕 2.8:1
BAR_W = 1120    # 进度条导出宽度：手机上最宽显示约 370pt，3 倍屏也够清楚
BAR_PAD = 6     # 进度条四周留的空白（像素），免得缩放时边缘被切

# 空槽里面的颜色：背阴的竹子内壁。从暗到亮三个点，按原图的明暗套上去
EMPTY_RAMP = [(0.00, (52, 36, 18)), (0.55, (118, 92, 48)), (1.00, (166, 138, 82))]


def make_background() -> tuple[Image.Image, str]:
    src = Image.open(BG_SRC).convert("RGB")
    s = BG_H / src.height
    big = src.resize((round(src.width * s), BG_H), Image.LANCZOS)
    left = (big.width - BG_W) // 2
    big = big.crop((left, 0, left + BG_W, BG_H))
    # 和店堂背景同一套工序：暖色调色 + 0.6 强度的宣纸纹理（STYLE.md 第 4 节）
    rgb = sd.warm_grade(np.asarray(big).astype(np.float32))
    rgb = rgb * (1 + (sd.paper_texture(big.size, 1.0) - 1) * 0.6)[..., None]
    big = Image.fromarray(np.clip(rgb, 0, 255).astype(np.uint8), "RGB")
    OUT.mkdir(parents=True, exist_ok=True)
    big.save(OUT / "front.webp", "WEBP", quality=80, method=6)

    # 很小的模糊底图：正式背景还没下载完的时候先垫在下面，写死在 index.html 里（几百字节）
    tiny = big.resize((42, 15), Image.LANCZOS)
    buf = io.BytesIO()
    tiny.save(buf, "WEBP", quality=55, method=6)
    data_uri = "data:image/webp;base64," + base64.b64encode(buf.getvalue()).decode("ascii")
    return big, data_uri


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
    d.text((24, y), "B4 加载画面 · 背景 front.webp（2408×860）· 进度条 bar.webp", fill=sd.INK, font=sd.font(26))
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
    bg, tiny_uri = make_background()
    sprite, info = make_bar()
    review_sheet(bg, sprite, info)
    kb = lambda p: f"{p.stat().st_size / 1024:.0f}KB"
    print(f"front.webp  {bg.width}×{bg.height}  {kb(OUT / 'front.webp')}")
    print(f"bar.webp    {sprite.width}×{sprite.height}（每格 {info['cell'][0]}×{info['cell'][1]}）  {kb(OUT / 'bar.webp')}")
    print(f"茶面：左 {info['tea_x0']:.4f}  右 {info['tea_x1']:.4f}  上 {info['tea_y0']:.4f}  下 {info['tea_y1']:.4f}（占一格宽、高的比例）")
    print(f"一格的宽高比 {info['cell'][0] / info['cell'][1]:.4f}")
    print(f"模糊底图（{len(tiny_uri)} 个字符）：\n{tiny_uri}")


if __name__ == "__main__":
    main()
