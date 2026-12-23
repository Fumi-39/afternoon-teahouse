"""
第二章的地图：从一张彩图做出铅笔线稿，再分成一天一块的八块遮罩。
用法：python tools/ch2_map.py 彩图.png 存到哪个文件夹（tools/ch2_art.py 的 map 那一组做的是同一件事，用挑中的那张）。

游戏里（src/scenes/map/riverMap.ts）先画线稿，过了哪一天，就把「彩图 × 那一块遮罩」盖上去，画就一块一块上了颜色：
- map2：彩图，1774×887
- map2_line：和彩图一样大、一样的构图，米色纸上的铅笔线稿
- map2_zone_1～8：四分之一大（443×221），只有透明度。存成八张切好的彩图要大得多，所以只存遮罩

换了一张彩图：先看八处在哪里，改下面的 SPOTS（分块用），再改 src/data/ch2/map.ts 里印章的 fx、fy。
"""
from __future__ import annotations

import sys
from functools import lru_cache
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage

sys.path.insert(0, str(Path(__file__).resolve().parent))
import style_draft as sd  # noqa: E402

W, H = 1774, 887  # 和第一章的地图一样大
ZONE = (443, 221)

# 每一天那一处的中心在图上的比例（横、竖）：只用来分块，不是印章的位置
SPOTS = {1: (0.33, 0.47), 2: (0.462, 0.66), 3: (0.525, 0.45), 4: (0.605, 0.72), 5: (0.695, 0.34), 6: (0.762, 0.66), 7: (0.86, 0.42), 8: (0.90, 0.74)}
FEATHER = 84  # 每一块往别人那边淡出去多宽（像素）

PAPER = np.array([247, 240, 224], np.float32)  # 米色的画纸
LEAD = np.array([92, 82, 78], np.float32)  # 铅笔


def color(src: Image.Image) -> Image.Image:
    """彩图：正好 1774×887，调色、宣纸纹理照第一章的地图（day1_art.py 的 process_scene）"""
    img = src.convert("RGB")
    k = max(W / img.width, H / img.height)
    w, h = W / k, H / k  # 不是正好 2:1 的，两边（或者上下）各裁一点
    x, y = (img.width - w) / 2, (img.height - h) / 2
    if max(x, y) > 0.5:
        print(f"map2：原图 {img.width}×{img.height} 不是 2:1，左右各裁 {x:.0f}、上下各裁 {y:.0f}；八处的位置要对一遍")
    if img.size != (W, H):
        img = img.resize((W, H), Image.LANCZOS, box=(x, y, x + w, y + h))
    rgb = sd.warm_grade(np.asarray(img).astype(np.float32))
    rgb = rgb * (1 + (sd.paper_texture(img.size, 1.0) - 1) * 0.6)[..., None]
    return Image.fromarray(np.clip(rgb, 0, 255).astype(np.uint8), "RGB")


def line(img: Image.Image) -> Image.Image:
    """铅笔线稿：比周围暗的地方就是线。img 是 color() 出来的彩图，两张一个像素不差地对得上"""
    a = np.asarray(img.convert("RGB")).astype(np.float32)
    h, w = a.shape[:2]
    rng = np.random.default_rng(4)
    grey = a @ np.array([0.30, 0.59, 0.11], np.float32)
    # 先抹掉纸纹和叶子上的碎点，再留明显的边
    calm = ndimage.gaussian_filter(ndimage.median_filter(grey, 3), 0.6)
    ink = np.zeros_like(grey)
    for sigma, gain in ((2.2, 2.6), (6, 1.5)):  # 细线、粗一点的线各找一遍
        around = ndimage.gaussian_filter(calm, sigma)
        ink = np.maximum(ink, np.clip((around - calm) / np.maximum(around, 40) * gain * 2.2 - 0.10, 0, 1))
    # 碎的地方（树叶、草）线减淡，不然黑成一团
    busy = ndimage.gaussian_filter((ink > 0.3).astype(np.float32), 13)
    ink *= 1 - 0.55 * np.clip((busy - 0.20) / 0.28, 0, 1)
    # 暗的大块（瓦、树干）铺一层很淡的斜排线
    yy, xx = np.mgrid[0:h, 0:w]
    wander = ndimage.gaussian_filter(rng.normal(size=(h, w)), 14) * 14
    hatch = np.clip(np.sin((xx * 0.8 + yy) / 1.55 + 1.2 * wander) * 0.5 + 0.15, 0, 1)
    shade = np.clip((165 - ndimage.gaussian_filter(grey, 5)) / 120, 0, 1) * hatch * 0.34
    grain = ndimage.gaussian_filter(rng.normal(size=(h, w)), 0.7)
    k = np.clip((ink ** 0.85 * 0.92 + shade) * (1 + 0.20 * grain / grain.std()), 0, 0.92)[..., None]
    fibre = ndimage.gaussian_filter(rng.normal(size=(h, w)), (1.2, 2.4))
    paper = PAPER + (fibre / fibre.std())[..., None] * 2.2
    return Image.fromarray(np.clip(paper * (1 - k) + LEAD * k, 0, 255).astype(np.uint8), "RGB")


@lru_cache(None)
def zones() -> dict[int, np.ndarray]:
    """每一天一块，整张大小、0～1。每个像素归最近的一处（边界抖一抖，像水彩的边）；
    自己那块全是 1，只往别人那边淡出去，所以挨着的两块都上了色时，中间没有缝"""
    rng = np.random.default_rng(9)

    def wobble(sigma: float, reach: float) -> np.ndarray:
        n = ndimage.gaussian_filter(rng.normal(size=(H, W)), sigma)
        return n / n.std() * reach

    dx, dy = wobble(34, 26) + wobble(9, 7), wobble(34, 26) + wobble(9, 7)
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    away = np.stack([np.hypot(xx + dx - fx * W, (yy + dy - fy * H) * 1.12) for fx, fy in SPOTS.values()])
    owner = away.argmin(0)
    out = {}
    for i, day in enumerate(SPOTS):
        mine = owner == i
        t = np.clip(1 - (ndimage.distance_transform_edt(~mine) + wobble(7, 9) * ~mine) / FEATHER, 0, 1)
        out[day] = np.where(mine, 1, t * t * (3 - 2 * t)).astype(np.float32)
    return out


def zone(day: int) -> Image.Image:
    """存进游戏的那一块：白色，只有透明度有深浅"""
    a = Image.fromarray((zones()[day] * 255).astype(np.uint8)).resize(ZONE, Image.LANCZOS)
    img = Image.new("RGBA", ZONE, (255, 255, 255, 0))
    img.putalpha(a)
    return img


def painted(img: Image.Image, pencil: Image.Image, days: list[int]) -> Image.Image:
    """过了这几天以后，游戏里看到的样子（只给人看的，不进游戏）"""
    o, c = np.asarray(pencil.convert("RGB")).astype(np.float32), np.asarray(img).astype(np.float32)
    for d in days:
        m = np.asarray(zone(d).getchannel("A").resize((W, H), Image.BILINEAR)).astype(np.float32)[..., None] / 255
        o = o * (1 - m) + c * m
    return Image.fromarray(o.astype(np.uint8), "RGB")


def make(src: Path, out: Path) -> None:
    """一张彩图 → map2、map2_line、map2_zone_1～8"""
    img = color(Image.open(src))
    # 遮罩糊一点看不出来：透明度也压，八块一共约 20KB（不压要 34KB）
    jobs = [("map2", img, {"quality": 82}), ("map2_line", line(img), {"quality": 55})]
    jobs += [(f"map2_zone_{d}", zone(d), {"quality": 60, "alpha_quality": 60}) for d in SPOTS]
    for name, one, how in jobs:
        p = out / f"{name}.webp"
        one.save(p, "WEBP", method=6, **how)
        print(f"{name}: {one.width}×{one.height}，{p.stat().st_size / 1024:.1f}KB")


if __name__ == "__main__":
    if len(sys.argv) != 3:
        raise SystemExit("用法：python tools/ch2_map.py 彩图.png 存到哪个文件夹")
    make(Path(sys.argv[1]), Path(sys.argv[2]))
