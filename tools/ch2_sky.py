"""
第二章后四天的天气和傍晚要用的几张小图：大雾、长影子、湿石板、水滴、水花、水里的灯影、红灯笼。
全部用代码算，或者从后景图（river_back）上改、抠，就是正式的图，不另外画。
用法：python tools/ch2_sky.py（全部重做，存进 src/assets/later/ch2/；tools/ch2_art.py 的 sky 那一组做的是同一件事）。
后景图没换，重跑出来的就一样；换了后景图要重跑，红灯笼的位置（LANTERN）也要重新量。

摆在哪里、多浓、什么时候出来，都在代码里（src/scenes/day/ 的 skyFx、duskFx）；这里只有形状和颜色。
坐标都是 river_back 里的像素：它 2408 宽，右边 1864 那一段是平常屏幕看得见的（左边多出来的 544 是镜像接的）。
"""
from __future__ import annotations

from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage


def _smooth(t: np.ndarray) -> np.ndarray:
    t = np.clip(t, 0, 1)
    return t * t * (3 - 2 * t)


def _noise(rng: np.random.Generator, shape: tuple[int, int], sigma: tuple[float, float]) -> np.ndarray:
    n = ndimage.gaussian_filter(rng.normal(size=shape), sigma)
    return n / n.std()


def _rgba(rgb: np.ndarray, alpha: np.ndarray) -> Image.Image:
    return Image.fromarray(np.dstack([rgb, alpha]).clip(0, 255).astype(np.uint8), "RGBA")


def _flat(alpha: np.ndarray, color: tuple[int, int, int]) -> Image.Image:
    """整张一个颜色，只有透明度有深浅"""
    return _rgba(np.broadcast_to(np.array(color, np.float64), (*alpha.shape, 3)), alpha)


# ---------------- 第 5 天：大雾 ----------------

def fog() -> Image.Image:
    """1024×200。比早上那层薄雾（fx_mist）厚：中间几乎是实的，四边淡掉；一团一团的，不是一条一条的"""
    h, w = 200, 1024
    rng = np.random.default_rng(21)
    # 分子、分母是前后两次抽的随机数（分母只为了定大小）：照场景稿的算法留着，改了雾的样子就变了
    n = np.zeros((h, w))
    for k, amount in ((1, 0.25), (2, 0.45), (3.5, 0.6)):
        sigma = (6 * k, 34 * k)
        cloud = ndimage.gaussian_filter(rng.normal(size=(h, w)), sigma)
        n = n + cloud / ndimage.gaussian_filter(rng.normal(size=(h, w)), sigma).std() * amount
    y, x = np.linspace(0, 1, h)[:, None], np.linspace(0, 1, w)[None, :]
    edge = _smooth(y / 0.34 + 0.10 * n) * _smooth((1 - y) / 0.30 + 0.10 * n) * _smooth(x / 0.14) * _smooth((1 - x) / 0.14)
    return _flat(edge * np.clip(0.80 + 0.13 * n, 0.45, 0.97) * 255, (246, 247, 245))


# ---------------- 第 6 天：午后斜阳 ----------------

def long_shadow() -> Image.Image:
    """170×100。柱子、望柱拖在地上的长影子：从左上角往右下斜，越远越淡、越宽"""
    k = 4
    shape = Image.new("L", (170 * k, 100 * k))
    ImageDraw.Draw(shape).polygon([(8, 0), (72, 0), (640, 396), (470, 396)], fill=255)
    a = np.asarray(shape.filter(ImageFilter.GaussianBlur(9)).resize((170, 100), Image.LANCZOS)).astype(np.float32)
    return _flat(a * np.linspace(1, 0.25, 100)[:, None], (96, 52, 40))


# ---------------- 第 7 天：雨停了 ----------------

STREET = (402, 502)  # 石板街在后景图里的哪几行


def wet_street(back: Image.Image) -> Image.Image:
    """2408×100。湿石板，正好盖住后景图的石板街：压暗一点，加横着的水光和几个浅水洼。照现有的图改，石缝一条不动"""
    b = np.asarray(back.convert("RGB"))[STREET[0]:STREET[1]].astype(np.float32)
    h, w = b.shape[:2]
    rng = np.random.default_rng(11)
    lum = b.mean(2, keepdims=True)
    low = ndimage.gaussian_filter(lum[..., 0], (6, 26))[..., None]
    f = b * np.clip(188 / np.maximum(low, 1), 0.8, 1.02)  # 太阳晒的光斑收掉一些：下过雨是阴的
    grey = f.mean(2, keepdims=True)
    f = (grey + (f - grey) * 0.92) * np.array([0.70, 0.72, 0.78])
    near = np.linspace(0.35, 1, h)[:, None]  # 近处的水光亮，远处的淡
    sheen = np.clip(0.42 * _noise(rng, (h, w), (2.2, 46)) + 0.62 * _noise(rng, (h, w), (5, 90)) - 0.15, 0, 1.5) / 1.5
    puddle = ndimage.gaussian_filter((ndimage.gaussian_filter(rng.normal(size=(h, w)), (5.5, 40)) > 0.0265).astype(np.float32), (0.8, 1.6))
    k = np.clip(0.72 * sheen + 0.55 * puddle, 0, 0.84)[..., None] * near[..., None] ** 0.5
    f = f * (1 - k) + np.array([232, 232, 224], np.float32) * k
    f = f * (1 - 0.35 * np.clip((low - lum) / 40, 0, 1))  # 石缝压深，水光里也看得见缝
    top = np.ones(h)
    top[:5] = np.linspace(0, 1, 5)  # 上沿淡进来，和岸边接得上
    return _rgba(f, np.broadcast_to(top[:, None] * 255, (h, w)))


def drop() -> Image.Image:
    """6×22。檐口滴下来的一滴水"""
    img = Image.new("RGBA", (6 * 8, 22 * 8))
    d = ImageDraw.Draw(img)
    d.polygon([(24, 0), (42, 120), (6, 120)], fill=(226, 238, 242, 230))
    d.ellipse((4, 96, 44, 172), fill=(236, 246, 250, 245))
    return img.resize((6, 22), Image.LANCZOS)


def splash() -> Image.Image:
    """40×22。水滴落地溅开的一小圈"""
    img = Image.new("RGBA", (40 * 6, 22 * 6))
    d = ImageDraw.Draw(img)
    d.ellipse((12, 60, 228, 126), outline=(240, 248, 250, 210), width=9)
    d.ellipse((72, 78, 168, 108), outline=(240, 248, 250, 160), width=6)
    for x, y in ((60, 30), (120, 8), (184, 36)):
        d.ellipse((x - 8, y, x + 8, y + 18), fill=(240, 248, 250, 230))
    return img.resize((40, 22), Image.LANCZOS)


# ---------------- 第 8 天：傍晚 ----------------

def lamp_water() -> Image.Image:
    """48×132。水里的灯影：一条竖着的暖光，被横的水纹切开。用加亮的方式叠上去"""
    w, h = 48, 132
    y, x = np.mgrid[0:h, 0:w].astype(np.float32)
    v = y / h
    sway = 5 * np.sin(y / 5.3) * v + 3 * np.sin(y / 2.7 + 1) * v
    a = np.exp(-(((x - w / 2 - sway) / (5 + 9 * v)) ** 2)) * np.clip(1.15 - v, 0, 1) ** 1.1 * np.clip(y / 6, 0, 1)
    cut = 0.55 + 0.45 * np.sign(np.sin(y * 2 * np.pi / (5 + 5 * v) + np.sin(x / 7) * 0.8))
    cut = np.asarray(Image.fromarray((cut * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(0.8))) / 255
    a = np.clip(a * cut, 0, 1)
    return _rgba(np.dstack([np.full_like(a, 255), 206 + 30 * a, 118 + 80 * a]), a * 255)


LANTERN = (1005 + 544, 113)  # 清风茶馆门口左边那只红灯笼的正中，在后景图里的像素；右边那只一模一样，在 1128.5 + 544
LANTERN_SIZE = (28, 30)


def red_lantern(back: Image.Image) -> Image.Image:
    """28×30。从后景图上把红灯笼抠出来，不带墙，也不带底下的穗子：天黑时整张后景染暗，这一小块不染，盖回原来的地方，灯笼就亮了。
    图的正中就是 LANTERN，所以锚点用正中、放在同一个坐标上，正好盖住"""
    x, y = LANTERN
    img = back.convert("RGB").crop((x - 16, y - 17, x + 16, y + 33))
    a = np.asarray(img).astype(int)
    red = (a[..., 0] - a[..., 1] > 88) & (a[..., 0] > 150)
    solid = ndimage.binary_fill_holes(ndimage.binary_closing(red, iterations=2))
    lab, n = ndimage.label(solid)
    if not n:
        raise SystemExit("red_lantern：后景图上没找到红灯笼，坐标要重新量（LANTERN）")
    solid = lab == 1 + int(np.argmax(ndimage.sum(solid, lab, range(1, n + 1))))
    img.putalpha(Image.fromarray((solid * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(0.7)))
    w, h = LANTERN_SIZE
    out = img.crop((16 - w // 2, 17 - h // 2, 16 + w // 2, 17 + h // 2))
    lost = int((np.asarray(img)[..., 3] > 40).sum() - (np.asarray(out)[..., 3] > 40).sum())
    if lost > 12:
        print(f"注意：red_lantern 比 {w}×{h} 大，边上剪掉了 {lost} 个像素")
    return out


# ---------------- 存 ----------------

def make(out: Path) -> None:
    """七张都做好，存进 out（后景图也从 out 里读）"""
    back = Image.open(out / "river_back.webp").convert("RGBA")
    for name, img, quality in (
        ("fx_fog", fog(), 70),
        ("fx_long_shadow", long_shadow(), 90),
        ("river_street_wet", wet_street(back), 82),
        ("fx_drop", drop(), 90),
        ("fx_splash", splash(), 90),
        ("fx_lamp_water", lamp_water(), 90),
        ("red_lantern", red_lantern(back), 92),
    ):
        p = out / f"{name}.webp"
        img.save(p, "WEBP", quality=quality, method=6)
        print(f"{name}: {img.width}×{img.height}，{p.stat().st_size / 1024:.1f}KB")


if __name__ == "__main__":
    make(Path(__file__).resolve().parents[1] / "src" / "assets" / "later" / "ch2")
