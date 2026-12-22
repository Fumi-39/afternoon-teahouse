"""
第二章「挑船」试玩版的临时图（小克的帮手，2026-12-23）：全部用代码画，或者拿第一章处理好的图改，
存进 src/assets/later/ch2/（文件名就是贴图名，名单见分工单第 2 节）。正式的图画好以后，这个工具和这些图都不要了。

形状来自示意图（docs/ch2_design.md 第 3 节那张），描边、调色、宣纸颗粒照第一章的风格工序（style_draft.py）。
art_inbox/ 和 src/assets/day/ 里的图只读不写。

用法：python tools/ch2_placeholder.py            # 全部重做
      python tools/ch2_placeholder.py boat       # 只做名字里带 boat 的
"""
from __future__ import annotations

import math
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage

sys.path.insert(0, str(Path(__file__).resolve().parent))
import style_draft as sd  # noqa: E402

DAY = sd.ROOT / "src" / "assets" / "day"
OUT = sd.ROOT / "src" / "assets" / "later" / "ch2"

K = 4  # 先按四倍画，最后缩小，边缘才平滑


# ---------------- 画笔 ----------------

def rgb(h: str, a: int = 255) -> tuple[int, int, int, int]:
    h = h.lstrip("#")
    return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16), a)


def ell_pts(cx: float, cy: float, rx: float, ry: float, a0: float = 0, a1: float = 360, n: int = 72) -> list[tuple[float, float]]:
    """椭圆（或者一段弧）上的点；角度从右边开始顺时针（y 往下）"""
    return [
        (cx + rx * math.cos(math.radians(a0 + (a1 - a0) * i / n)), cy + ry * math.sin(math.radians(a0 + (a1 - a0) * i / n)))
        for i in range(n + 1)
    ]


def curve(pts: list[tuple[float, float]], n: int = 8) -> list[tuple[float, float]]:
    """把一圈点连成圆滑的闭合曲线（每个点都经过）"""
    out = []
    m = len(pts)
    for i in range(m):
        p0, p1, p2, p3 = (np.array(pts[(i + j) % m], float) for j in (-1, 0, 1, 2))
        for t in np.arange(n) / n:
            out.append(tuple(0.5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (3 * p1 - p0 - 3 * p2 + p3) * t**3)))
    return out


class Pen:
    """一块透明画布。所有形状都先变成多边形，所以可以整个转一个角度（斗笠、画夹是斜的）"""

    def __init__(self, w: float, h: float, ox: float = 0, oy: float = 0, turn: float = 0, k: int = K):
        self.k = k
        self.size = (round(w * k), round(h * k))
        self.im = Image.new("RGBA", self.size, (0, 0, 0, 0))
        self.ox, self.oy = ox, oy
        self.c, self.s = math.cos(math.radians(turn)), math.sin(math.radians(turn))

    def p(self, pts):
        return [((x * self.c - y * self.s + self.ox) * self.k, (x * self.s + y * self.c + self.oy) * self.k) for x, y in pts]

    def mask(self, pts) -> Image.Image:
        m = Image.new("L", self.size, 0)
        ImageDraw.Draw(m).polygon(self.p(pts), fill=255)
        return m

    def poly(self, pts, c, c2=None, clip: Image.Image | None = None, across: bool = False):
        """填一块；c2：从上到下（across：从左到右）渐变到这个颜色；clip：只画在这块里面"""
        m = self.mask(pts)
        if clip is not None:
            m = Image.fromarray(np.minimum(np.asarray(m), np.asarray(clip)))
        c = rgb(c) if isinstance(c, str) else c
        if c2 is None:
            fill = Image.new("RGBA", self.size, c)
        else:
            c2 = rgb(c2) if isinstance(c2, str) else c2
            box = self.mask(pts).getbbox() or (0, 0, 1, 1)
            lo, hi, n = (box[0], box[2], self.size[0]) if across else (box[1], box[3], self.size[1])
            t = np.clip((np.arange(n) - lo) / max(1, hi - lo), 0, 1)[:, None]
            col = ((1 - t) * np.array(c) + t * np.array(c2)).astype(np.uint8)
            arr = np.broadcast_to(col[None, :, :] if across else col[:, None, :], (self.size[1], self.size[0], 4))
            fill = Image.fromarray(arr.copy(), "RGBA")
        a = np.asarray(fill.getchannel("A")).astype(np.float32) * np.asarray(m) / 255
        fill.putalpha(Image.fromarray(a.astype(np.uint8)))
        self.im.alpha_composite(fill)

    def ell(self, cx, cy, rx, ry, c, c2=None, clip=None, across=False):
        self.poly(ell_pts(cx, cy, rx, ry), c, c2, clip, across)

    def rect(self, x0, y0, x1, y1, c, c2=None, clip=None, across=False):
        self.poly([(x0, y0), (x1, y0), (x1, y1), (x0, y1)], c, c2, clip, across)

    def line(self, pts, c, w, clip=None):
        c = rgb(c) if isinstance(c, str) else c
        lay = Image.new("RGBA", self.size, c[:3] + (0,))
        d = ImageDraw.Draw(lay)
        q = self.p(pts)
        d.line(q, fill=c, width=max(1, round(w * self.k)), joint="curve")
        r = w * self.k / 2
        for x, y in (q[0], q[-1]):  # 两头圆一点
            d.ellipse([x - r, y - r, x + r, y + r], fill=c)
        if clip is not None:
            lay.putalpha(Image.fromarray(np.minimum(np.asarray(lay.getchannel("A")), np.asarray(clip))))
        self.im.alpha_composite(lay)

    def alpha(self) -> Image.Image:
        return self.im.getchannel("A").copy()

    def small(self) -> Image.Image:
        """缩回一倍大（先乘上透明度再缩，边上不发黑）"""
        return self.im.convert("RGBa").resize((round(self.size[0] / self.k), round(self.size[1] / self.k)), Image.LANCZOS).convert("RGBA")

    def done(self, outline: float = 2.0) -> Image.Image:
        """照第一章的工序：调色、宣纸颗粒、描边（描边会让图每边大出 outline 进一的整数 + 2 个像素）"""
        return sd.add_outline(sd.sharpen(sd.stylize(self.small(), False)), outline, True)


def day(name: str) -> Image.Image:
    return Image.open(DAY / f"{name}.webp").convert("RGBA")


def save(img: Image.Image, name: str, quality: int = 90) -> None:
    img.save(OUT / f"{name}.webp", "WEBP", quality=quality, method=6)
    print(f"{name}: {img.width}×{img.height}，{(OUT / f'{name}.webp').stat().st_size / 1024:.1f}KB")


def smooth(x: np.ndarray, lo: float, hi: float) -> np.ndarray:
    """lo 时 0、hi 时 1，中间平滑过渡（lo 可以比 hi 大）"""
    t = np.clip((x - lo) / (hi - lo), 0, 1)
    return t * t * (3 - 2 * t)


# ---------------- 吃的喝的 ----------------

def ginger_tea() -> Image.Image:
    """姜枣茶：矮矮宽宽的粗陶碗，汤色深红，浮着姜片和红枣（和高高的熏豆茶杯、带耳朵的红茶杯形状都不一样）"""
    p = Pen(120, 82)
    p.poly([(38, 62), (82, 62), (78, 80), (42, 80)], "#7a4a2d", "#5c3620")
    body = [(5, 24), *[(60 - 55 * math.cos(t), 24 + 48 * math.sin(t) ** 0.85) for t in np.linspace(0.01, math.pi - 0.01, 40)], (115, 24)]
    p.poly(body, "#c98d5e", "#7f4c2e", across=True)
    clip = p.mask(body)
    # 上半截挂的浅色釉，下沿一滴一滴的
    p.poly([(4, 20), *[(x, 40 + 6 * math.sin(x / 6.5) + 3 * math.sin(x / 2.9)) for x in range(4, 118, 2)], (116, 20)], rgb("#e3b88a", 150), clip=clip)
    rs = np.random.RandomState(3)
    for _ in range(46):
        p.ell(rs.uniform(8, 112), rs.uniform(34, 72), 1.1, 0.9, rgb("#5c3620", 150), clip=clip)
    p.ell(60, 24, 55, 17, "#dcae80", "#b67c4f")
    p.ell(60, 25, 49, 13.5, "#6d3d22")
    soup = ell_pts(60, 27, 46, 11.5)
    p.poly(soup, "#a5401b", "#c96a2a")
    m = p.mask(soup)
    for x, y, r in [(35, 27, 11), (84, 25, 10.5), (62, 33, 9.5)]:  # 姜片
        p.ell(x, y + 1.2, r, r * 0.52, "#b98a34", clip=m)
        p.ell(x, y, r, r * 0.52, "#ffe89a", "#f0c95c", clip=m)
        p.line(ell_pts(x, y, r * 0.62, r * 0.3), rgb("#d2a13c", 220), 0.9, clip=m)
    for x, y in [(56, 22), (103, 27), (47, 34)]:  # 红枣
        p.ell(x, y, 8, 5, "#a01d1a", "#6d0f12", clip=m)
        p.line([(x - 4, y - 1.6), (x + 1, y - 2.6)], rgb("#f0a08c", 230), 1.2, clip=m)
    return p.done()


def bean_cup(full: bool) -> Image.Image:
    """熏豆茶：高一点的青花杯，绿绿的熏豆、橘皮丝、芝麻浮在面上；full=False 只放了料，还没冲水"""
    p = Pen(94, 104)
    side = [(3, 18), (6, 48), (13, 78), (22, 99), (72, 99), (81, 78), (88, 48), (91, 18)]
    p.ell(47, 98, 25, 5, "#c7cdd0")
    p.poly(side, "#fffdf5", "#cfd8dc", across=True)
    clip = p.mask(side)
    for y, w in [(36, 3.2), (90, 2.6)]:
        p.line([(x, y + 7 * math.sqrt(max(0, 1 - ((x - 47) / 46) ** 2))) for x in range(1, 94, 2)], "#4a78a8", w, clip=clip)
    # 青花：中间一朵小花，两边卷草
    for a in range(0, 360, 60):
        p.ell(47 + 8 * math.cos(math.radians(a)), 66 + 7.5 * math.sin(math.radians(a)), 4.4, 4.2, "#4a78a8", clip=clip)
    p.ell(47, 66, 3.6, 3.4, "#fffdf5", clip=clip)
    for q in (-1, 1):
        p.line([(47 + q * (15 + t), 68 - 7 * math.sin(t / 4.2)) for t in range(0, 24)], "#6a94bd", 2.2, clip=clip)
        for t, dy in [(8, -11), (18, 8)]:
            p.ell(47 + q * (15 + t), 66 + dy, 3.6, 2.4, "#6a94bd", clip=clip)
    p.ell(47, 18, 44, 15.5, "#ffffff", "#dfe5e6")
    p.line(ell_pts(47, 18, 42.5, 14.3), "#4a78a8", 1.6)
    inner = ell_pts(47, 19, 39.5, 12.5)
    p.poly(inner, "#d5d9d2", "#f3f2ea")
    m = p.mask(inner)
    if full:
        p.ell(47, 21, 38.5, 11.4, "#d6cf72", "#b7bd5c", clip=m)
        beans = [(24, 20), (36, 26), (38, 16), (51, 21), (62, 27), (64, 15), (74, 21), (48, 29.5), (26, 27)]
        peel = [(30, 15, 20), (57, 14, -15), (70, 27, 25), (43, 23, -30)]
    else:
        # 料铺在杯底：低一点、小一圈
        p.ell(47, 26, 28, 6.4, rgb("#a9a68e", 150), clip=m)
        beans = [(30, 25), (38, 28), (41, 22), (50, 26.5), (59, 28), (60, 22.5), (67, 25)]
        peel = [(35, 22, 20), (54, 22, -15), (47, 30, 10)]
    for x, y in beans:
        p.ell(x, y + 1, 6.2, 4.4, "#3f5f22", clip=m)
        p.ell(x, y, 6.2, 4.4, "#8fb84e", "#5f8a30", clip=m)
        p.line([(x - 2.6, y - 1.4), (x + 1, y - 2)], rgb("#e3f0b4", 230), 1.1, clip=m)
    for x, y, a in peel:
        c, s = math.cos(math.radians(a)), math.sin(math.radians(a))
        p.line([(x - 6 * c, y - 6 * s), (x + 6 * c, y + 6 * s)], "#ee8a2a", 2.6, clip=m)
    rs = np.random.RandomState(8)
    for _ in range(12):
        x, y = rs.uniform(18, 76), rs.uniform(15, 30)
        p.ell(x, y, 1.5, 0.9, "#fff6da", clip=m)
    return p.done()


def plate(p: Pen, cx: float, cy: float, rx: float = 70, ry: float = 19) -> None:
    """白瓷碟：和第一章的桂花糕碟子一样的角度，边上一圈绿线"""
    p.ell(cx, cy + 4, rx, ry, "#b9b2a2")
    p.ell(cx, cy, rx, ry, "#fffdf4", "#e9e1d0")
    p.line(ell_pts(cx, cy, rx - 5, ry - 2.6), "#a9b88c", 1.5)
    p.ell(cx, cy + 1, rx - 15, ry - 6, rgb("#ded5c2", 170))


def waist(cx: float, bottom: float, w: float, h: float, pinch: float = 0.27, n: int = 14) -> list[tuple[float, float]]:
    """定胜糕的正面：两头宽、中间细（两边往里弯的弧）"""
    out = []
    for i in range(n + 1):
        t = i / n
        out.append((cx - w / 2 + w * pinch * math.sin(math.pi * t), bottom - h * t))
    for i in range(n + 1):
        t = 1 - i / n
        out.append((cx + w / 2 - w * pinch * math.sin(math.pi * t), bottom - h * t))
    return out


def pink_cake(p: Pen, cx: float, bottom: float, w: float, h: float, clip=None) -> None:
    front = waist(cx, bottom, w, h)
    p.poly(front, "#f7adb4", "#e2808d", clip=clip)
    p.line([*front, front[0]], "#c0616f", max(1.0, w / 34), clip=clip)
    top = bottom - h
    p.ell(cx, top, w / 2, h * 0.15, "#ffe3e1", "#f9c6c8", clip=clip)
    p.line(ell_pts(cx, top, w / 2, h * 0.15), "#c0616f", max(0.9, w / 40), clip=clip)
    p.ell(cx, bottom - h * 0.5, w * 0.12, w * 0.12, "#c8323a", clip=clip)  # 点的红印


def dingsheng() -> Image.Image:
    p = Pen(144, 76)
    plate(p, 72, 52)
    pink_cake(p, 72, 46, 50, 37)
    pink_cake(p, 41, 58, 52, 40)
    pink_cake(p, 103, 58, 52, 40)
    return p.done()


def steamer_dingsheng() -> Image.Image:
    """开着的蒸笼：竹笼就是第一章的 steamer_cake（盖上、打开、换点心时笼子不跳），只把笼口里的东西换成定胜糕"""
    base = day("steamer_cake")
    w, h = base.size
    p = Pen(w, h)
    mouth = [*ell_pts(74, 21.5, 64, 13.2, 180, 360), *ell_pts(74, 21.5, 64, 10.6, 0, 180)]
    clip = p.mask(mouth)
    p.poly(mouth, "#a7541f", "#c9762f")
    p.ell(74, 25, 61, 9.5, "#fbf1de", "#eadcc2", clip=clip)
    for x in (54, 94):
        pink_cake(p, x, 25, 27, 15, clip)
    for x in (33, 74, 115):
        pink_cake(p, x, 33, 29, 17, clip)
    base.alpha_composite(sd.stylize(p.small(), False))
    return base


def lotus_slice(p: Pen, cx: float, cy: float, rx: float, ry: float, honey: bool, clip=None) -> None:
    """一片藕：深色的边、浅色的肉、一圈孔（孔里是糯米）"""
    p.ell(cx + 1.6, cy + 1.2, rx, ry, "#7c3d24", clip=clip)
    p.ell(cx, cy, rx, ry, "#a65a38", clip=clip)
    p.ell(cx, cy, rx * 0.87, ry * 0.88, *(("#f6bd52", "#dd8a26") if honey else ("#f3d3b6", "#dda985")), clip=clip)
    for a in range(20, 380, 45):
        x, y = cx + rx * 0.56 * math.cos(math.radians(a)), cy + ry * 0.56 * math.sin(math.radians(a))
        p.ell(x, y, rx * 0.185, ry * 0.185, "#8a4527", clip=clip)
        p.ell(x, y, rx * 0.14, ry * 0.145, "#ffe9ae" if honey else "#fffaf0", clip=clip)
    p.ell(cx, cy, rx * 0.15, ry * 0.15, "#8a4527", clip=clip)
    p.ell(cx, cy, rx * 0.11, ry * 0.115, "#ffe9ae" if honey else "#fffaf0", clip=clip)


def lotus(honey: bool) -> Image.Image:
    p = Pen(144, 72)
    plate(p, 72, 48)
    if honey:  # 碟子里淌了一汪蜜
        p.poly([(72 + (58 + 5 * math.sin(a * 5)) * math.cos(a), 52 + (12.5 + 1.6 * math.sin(a * 4)) * math.sin(a)) for a in np.linspace(0, 2 * math.pi, 60)], "#f2b43c", "#cf7d16")
        p.line([(28, 56), (44, 60)], rgb("#fff3c4", 230), 2)
    for x, y in [(112, 32), (92, 30), (72, 29), (52, 30), (32, 32)]:
        lotus_slice(p, x, y, 20, 25 if honey else 24, honey)
    if honey:
        m = p.alpha()
        # 蜜从上面盖下来，一滴一滴往下挂
        top = [(12, 16), (30, 5), (72, 2), (114, 5), (132, 16)]
        low = [(132, 24), (124, 40), (116, 26), (106, 22), (99, 44), (91, 24), (80, 20), (73, 46), (66, 22), (54, 20), (46, 41), (38, 24), (26, 22), (19, 38), (12, 24)]
        p.poly(top + low, rgb("#f7b52e", 205), rgb("#d97f10", 225), clip=m)
        for x, y in [(46, 38), (73, 43), (99, 41), (19, 35), (124, 37)]:
            p.ell(x, y, 3.4, 4.6, "#f3a51d", clip=m)
            p.ell(x - 1, y - 1.4, 1, 1.5, "#fff6d2", clip=m)
        for a, b in [((28, 13), (48, 9)), ((62, 8), (78, 7.5)), ((96, 10), (110, 13))]:
            p.line([a, b], rgb("#fffbe2", 245), 2.6, clip=m)
        for x, y in [(36, 17), (57, 13), (86, 14), (104, 19), (70, 17), (120, 20)]:  # 桂花
            for a in range(45, 405, 90):
                p.ell(x + 2.5 * math.cos(math.radians(a)), y + 2.3 * math.sin(math.radians(a)), 2.2, 2.1, "#fff07a")
            p.ell(x, y, 1.2, 1.1, "#d96f12")
    return p.done()


def lotus_board() -> Image.Image:
    """案板：左边一节没切的藕（切口看得见孔），右边几片切好的，后面放着菜刀"""
    p = Pen(160, 92)
    p.poly([(18, 48), (144, 48), (158, 78), (2, 78)], "#f0cf98", "#dcb074")
    p.poly([(2, 78), (158, 78), (158, 90), (2, 90)], "#c79558", "#a87640")
    for y in (55, 63, 71):
        t = (y - 48) / 30
        p.line([(18 - 16 * t + 5, y), (144 + 14 * t - 5, y)], rgb("#c69a5c", 150), 1.2)
    # 菜刀（斜放在后面）
    p.poly([(84, 26), (136, 16), (141, 38), (89, 50)], "#e9edee", "#aab3b8")
    p.line([(89, 49.5), (141, 38)], "#ffffff", 1.6)
    p.poly([(136, 18), (155, 13), (157, 21), (138, 27)], "#7c4d2c", "#5c3620")
    # 一节藕
    p.ell(50, 74, 48, 6, rgb("#8c5a30", 110))
    body = [(4, 50), (10, 41), (24, 33), (48, 31), (70, 34), (84, 41), (86, 56), (84, 68), (70, 74), (46, 77), (22, 75), (9, 67), (4, 58)]
    p.poly(body, "#dba07a", "#a4603c")
    m = p.mask(body)
    p.ell(44, 40, 30, 5, rgb("#f7d3b2", 200), clip=m)
    for x, y in [(20, 60), (38, 66), (56, 56), (30, 50), (62, 68)]:
        p.line([(x, y), (x + 7, y + 0.6)], rgb("#7c4227", 160), 1.2, clip=m)
    p.ell(5, 54, 4, 8, "#7c4227")
    lotus_slice(p, 85, 54, 11, 17.5, False)
    for x in (108, 122, 137):
        lotus_slice(p, x, 60, 13, 16.5, False)
    return p.done()


def clay_pot() -> Image.Image:
    """泥炉上坐着陶壶。炉口在图的正中（counter 在那里画火），所以左右留得一样宽"""
    p = Pen(160, 150)
    # 壶：提梁、壶嘴、壶身、盖子
    p.line(ell_pts(80, 42, 39, 33, 180, 360), "#4a3226", 7)
    p.line(ell_pts(80, 42, 39, 34.5, 200, 300), rgb("#8d6a52", 220), 2)
    p.poly([(116, 58), (142, 33), (154, 35), (150, 45), (124, 80)], "#8a6853", "#5f4334")
    p.ell(80, 63, 50, 31, "#9a7862", "#543a2d")
    p.ell(60, 52, 18, 9, rgb("#c7a68e", 170))
    p.line([(33, 71), (55, 78), (80, 80), (105, 78), (127, 71)], rgb("#412b20", 130), 1.8)
    p.ell(80, 37, 27, 8, "#856351", "#5f4334")
    p.ell(80, 34.5, 23, 6, "#a07d68", "#745544")
    p.ell(80, 27, 6.5, 6, "#6b4c3b", "#4a3226")
    # 炉
    p.poly([(24, 94), (136, 94), (126, 148), (34, 148)], "#d97a4e", "#9d4b2c", across=True)
    p.poly([(18, 84), (142, 84), (142, 97), (18, 97)], "#ee9a6c", "#bd6440")
    p.line([(22, 87), (138, 87)], rgb("#ffc9a0", 190), 2)
    p.line([(31, 137), (129, 137)], rgb("#8a4025", 140), 2)
    p.ell(80, 121, 21, 18, "#8d3f24")
    mouth = [*ell_pts(80, 121, 16.5, 14, 180, 360), (96.5, 134), (63.5, 134)]
    p.poly(mouth, "#2f150c", "#5a2413")
    return p.done()


def canister_bean() -> Image.Image:
    """熏豆罐：绿茶罐的铁罐换成杏黄色，叶子的地方贴一张纸，画几颗青豆"""
    a = np.asarray(day("canister_green")).astype(np.float32)
    c = a[..., :3]
    lum = c.mean(-1, keepdims=True)
    tint = np.clip(lum * np.array([1.16, 0.92, 0.56]) + np.array([8, 4, 0]), 0, 255)
    keep = smooth(lum, 70, 110)  # 描边不动
    a[..., :3] = c * (1 - keep) + tint * keep
    img = Image.fromarray(a.astype(np.uint8), "RGBA")
    p = Pen(*img.size)
    bow = lambda x: 3.2 * math.sqrt(max(0.0, 1 - ((x - 40) / 36) ** 2))  # 纸贴在圆罐上，上下沿带一点弧
    xs = list(range(9, 72, 3))
    paper = [(x, 48 + bow(x)) for x in xs] + [(x, 112 + bow(x)) for x in reversed(xs)]
    p.poly(paper, "#fff8e4", "#f0dfbd")
    p.line([*paper, paper[0]], "#a5532a", 1.8)
    m = p.mask(paper)
    for x, y, q in [(28, 68, -25), (50, 72, 20), (38, 86, -8), (56, 95, 30), (26, 100, 12)]:
        s, c2 = math.sin(math.radians(q)), math.cos(math.radians(q))
        pts = [(x + ax * c2 - ay * s, y + ax * s + ay * c2) for ax, ay in ell_pts(0, 0, 10.5, 7)]
        p.poly(pts, "#9cc258", "#5f8a30", clip=m)
        p.line([*pts, pts[0]], "#41611f", 1.3, clip=m)
        p.line([(x - 4, y - 2.5), (x + 2, y - 3.4)], rgb("#eaf5c0", 235), 1.5, clip=m)
    img.alpha_composite(sd.stylize(p.small(), False))
    return img


# ---------------- 船 ----------------
# 原点：船的正中、吃水线。BoatView.ts 的 BOAT_ORIGIN 照这里的数写，改了要两边一起改
BOAT_W, BOAT_H, BOAT_CX, BOAT_WL = 264, 136, 132, 112


def flag(p: Pen, kind: str, x: float, y: float, k: float) -> None:
    """小旗：a 红色三角，b 蓝色方的（中间一道白，黑白的时候也分得开）；(x, y) 是旗杆顶"""
    if kind == "a":
        pts = [(x + 1, y), (x + 40 * k, y + 14.5 * k), (x + 1, y + 29 * k)]
        p.poly(pts, "#ec5644", "#c42f24")
    else:
        pts = [(x + 1, y), (x + 34 * k, y), (x + 34 * k, y + 27 * k), (x + 1, y + 27 * k)]
        p.poly(pts, "#4d9bd0", "#2b6c9f")
        p.rect(x + 1, y + 10 * k, x + 34 * k, y + 17 * k, "#f6f3e6")


def boat(kind: str) -> Image.Image:
    p = Pen(BOAT_W, BOAT_H, BOAT_CX, BOAT_WL)
    # 船家（站在船尾，橹另外一张图）：a 斗笠蓝布衣；b 白头巾、枣红衣
    if kind == "a":
        p.poly([(74, -14), (76, -52), (82, -60), (95, -60), (101, -52), (103, -14)], "#5f86a6", "#3f6484")
        p.ell(88, -68, 12.5, 12.5, "#f7d2ae", "#eab88f")
        p.line([(80, -61), (88, -56), (95, -61)], "#f3eee2", 3.4)  # 白胡子
        p.poly([(60, -70), (84, -95), (92, -95), (116, -70), (88, -64)], "#ecc678", "#c4944a")
    else:
        p.poly([(74, -14), (76, -52), (82, -60), (95, -60), (101, -52), (103, -14)], "#a4525a", "#7c3640")
        p.ell(88, -68, 12.5, 12.5, "#f7d2ae", "#eab88f")
        p.poly([(74, -66), (75, -78), (84, -85), (94, -84), (102, -76), (106, -60), (100, -62), (97, -74), (80, -74)], "#fbf7ec", "#d6dbe2")
        for x, y in [(81, -79), (89, -80), (97, -76)]:
            p.ell(x, y, 1.7, 1.7, "#4a78a8")
    p.line([(86, -44), (100, -36)], "#eab88f", 6)
    # 篷：a 金黄的竹篾篷，b 乌篷
    roof = [*ell_pts(-3, -14, 60, 60, 180, 360)]
    p.poly(roof, *(("#e9bd70", "#b98440") if kind == "a" else ("#6a6470", "#38343d")))
    m = p.mask(roof)
    rib = "#8f6430" if kind == "a" else "#a59a86"
    for q in (-46, -26, -4, 18, 38):
        p.line(ell_pts(q, -14, 9, 59, 180, 292), rib, 2.4, clip=m)
    for y in (-30, -48):
        p.line([(-64, y), (58, y)], rgb(rib, 150), 1.4, clip=m)
    p.line(ell_pts(-3, -14, 59, 59, 180, 360), rib, 3.2)
    p.poly(ell_pts(-52, -14, 11, 38, 180, 360), "#5a3a22", "#2f1d12", clip=m)  # 篷口
    # 船身
    hull = [(-124, -30), (-100, -18), (94, -18), (122, -34), (104, 6), (84, 14), (-86, 14), (-106, 5)]
    p.poly(hull, "#a87048", "#6d4227")
    m = p.mask(hull)
    p.line([(-108, -4), (106, -4)], rgb("#5a341d", 170), 1.8, clip=m)
    p.line([(-104, 5), (100, 5)], rgb("#5a341d", 120), 1.6, clip=m)
    p.line([(-124, -30), (-100, -18), (94, -18), (122, -34)], "#d39c6a", 5)
    # 旗杆插在船头
    p.line([(-86, -18), (-86, -92)], "#7a5635", 3.2)
    flag(p, kind, -85, -92, 1.0)
    return p.done(1.6)


def boat_oar() -> Image.Image:
    """橹：竖着画，游戏里斜着摇（中心对着船家的手）"""
    p = Pen(16, 116)
    p.poly([(6, 2), (10, 2), (10.5, 74), (13, 84), (12, 112), (4, 112), (3, 84), (5.5, 74)], "#b58a58", "#8a6238")
    return p.done(1.2)


def boat_basket() -> Image.Image:
    """装满以后放在船头的提篮（盖着蓝布棉套）"""
    p = Pen(50, 46)
    p.line(ell_pts(25, 22, 15, 19, 180, 360), "#8a6238", 3.6)
    p.poly([(4, 22), (46, 22), (41, 43), (9, 43)], "#d2a05c", "#a5733a")
    m = p.mask([(4, 22), (46, 22), (41, 43), (9, 43)])
    for y in (29, 36):
        p.line([(3, y), (47, y)], rgb("#7c5226", 170), 1.6, clip=m)
    for x in range(8, 48, 7):
        p.line([(x, 23), (x, 43)], rgb("#7c5226", 120), 1.4, clip=m)
    cloth = [(2, 24), (8, 15), (25, 11), (42, 15), (48, 24), (40, 27), (32, 24), (24, 28), (15, 24), (8, 27)]
    p.poly(cloth, "#6f9cc4", "#46729c")
    for x, y in [(12, 20), (21, 17), (30, 20), (39, 19), (25, 23)]:
        p.ell(x, y, 1.6, 1.4, "#f3f6f6")
    return p.done(1.6)


def flag_icon(kind: str) -> Image.Image:
    p = Pen(48, 56)
    p.line([(5, 3), (5, 53)], "#7a5635", 3.6)
    flag(p, kind, 6, 3, 1.0)
    return p.done(1.6)


# ---------------- 河景 ----------------
# 都按画面高 860 画，1 个像素 = 1 个单位。左右怎么对，见 src/scenes/day/pavilion.ts（那里的数照这里写）
FAR_W, FAR_H = 2720, 480
FAR_TEA = 1240       # 清风茶馆的门在远景图的第几列（摆在第二、三位客人中间的空当里）
FAR_BRIDGE = 1590    # 桥大约在这里：这一段不画房子，画树
BANK_Y = 334         # 对岸石岸的水边
LANE = 392           # 船走的水线
BRIDGE_X0, BRIDGE_Y0, BRIDGE_W, BRIDGE_H = -190, 190, 660, 290   # 桥图左上角（相对桥洞正中的横坐标、画面里的纵坐标）和大小
NEAR_W, NEAR_Y0, NEAR_H = 2900, 360, 262
NEAR_DOCK = 780      # 埠头右边在近景图的第几列


def scene_finish(img: Image.Image, grain: float = 0.6) -> Image.Image:
    """和店堂背景一样：调成暖色、加一层很淡的宣纸颗粒，不描边"""
    a = np.asarray(img.convert("RGBA")).astype(np.float32)
    c = sd.warm_grade(a[..., :3])
    c = c * (1 + (sd.paper_texture(img.size, 1.0) - 1) * grain)[..., None]
    a[..., :3] = np.clip(c, 0, 255)
    return Image.fromarray(a.astype(np.uint8), "RGBA")


def river_far() -> Image.Image:
    """天空、远山、对岸老街、河面。船在河面上走，桥另外一张"""
    p = Pen(FAR_W, FAR_H, k=2)
    p.rect(0, 0, FAR_W, 300, "#bfd2e6", "#fbe6c8")
    for x, y, w in [(330, 120, 190), (905, 168, 150), (1420, 132, 170), (2060, 116, 210), (2500, 172, 150)]:  # 云
        for dx, dy, r in [(-0.5, 5, 0.42), (0, 0, 0.6), (0.45, 6, 0.46)]:
            p.ell(x + dx * w, y + dy, r * w, 11, rgb("#fffaf0", 90))
    for x, rx, ry, c in [(120, 420, 74, "#cfd6da"), (760, 520, 100, "#c6cfd4"), (1420, 480, 78, "#d0d7da"), (1980, 540, 104, "#c6cfd4"), (2600, 420, 80, "#cfd6da")]:
        p.poly(ell_pts(x, 292, rx, ry, 180, 360), c, "#e6dfd2")

    def tree(x, y, r, c, c2):
        p.rect(x - r * 0.09, y - r * 0.4, x + r * 0.09, 322, "#7b5a42")
        for a, b, q in [(-0.5, 0, 0.62), (0.5, 0.05, 0.6), (0, 0.1, 0.7), (0, -0.45, 0.7)]:
            p.ell(x + a * r, y + b * r - r * 0.3, r * q, r * q * 0.86, c2, c) if b != -0.45 else p.ell(x, y - 0.75 * r, r * q, r * q * 0.86, c, c2)

    def house(x, w, h):
        top = 320 - h
        p.rect(x, top, x + w, 322, "#f6eee0", "#e8dcc6")
        p.poly([(x - 14, top + 4), (x + 12, top - 30), (x + w - 12, top - 30), (x + w + 14, top + 4)], "#5f5a67", "#7d7884")
        p.line([(x + 10, top - 31), (x + w - 10, top - 31)], "#4d4957", 4)
        for i in range(int((w - 24) // 58)):
            wx = x + 18 + i * 58
            for wy in ([top + 18] if h <= 92 else [top + 16, top + 58]):
                p.rect(wx, wy, wx + 30, wy + 26, "#a8744a")
                p.rect(wx + 3.5, wy + 3.5, wx + 26.5, wy + 22.5, "#fbe3a8", "#f1c97e")
                p.line([(wx + 15, wy + 3), (wx + 15, wy + 23)], "#a8744a", 1.8)

    p.rect(0, 290, FAR_W, 322, "#cfcfa6", "#a3a67c")  # 房子中间露出来的矮树丛

    red, red2, olive, olive2 = "#d98055", "#b5512f", "#ccc97c", "#98984c"
    trees = [(70, 218, 50), (330, 210, 54), (560, 224, 44), (800, 212, 52), (1075, 222, 46), (1440, 214, 46), (1535, 226, 52), (1640, 216, 58), (1745, 226, 50),
             (1980, 214, 52), (2230, 222, 46), (2450, 210, 56), (2670, 220, 50)]
    for i, (x, y, r) in enumerate(trees):
        tree(x, y, r, *((red, red2) if i % 2 == 0 else (olive, olive2)))
    u, i = -40, 0
    sizes = [(150, 78), (124, 108), (172, 74), (136, 112), (152, 84)]
    while u < FAR_W:
        w, h = sizes[i % 5]
        i += 1
        if u + w > FAR_TEA - 128 and u < FAR_TEA + 128:  # 给清风茶馆让地方
            u = FAR_TEA + 134
            continue
        if u + w > FAR_BRIDGE - 150 and u < FAR_BRIDGE + 170:
            u = FAR_BRIDGE + 176
            continue
        house(u, w, h)
        u += w + 22
    # 清风茶馆：宽一点，红灯笼、开着的门、茶旗
    t, a, b, top = FAR_TEA, FAR_TEA - 106, FAR_TEA + 106, 214
    p.rect(a, top, b, 322, "#fbf2e2", "#efe0c6")
    p.poly([(a - 24, top + 7), (a + 14, top - 38), (b - 14, top - 38), (b + 24, top + 7)], "#524d5b", "#77717f")
    p.line([(a - 26, top - 2), (a - 14, top + 6), (b + 14, top + 6), (b + 26, top - 2)], "#454150", 5)
    p.rect(t - 44, top + 13, t + 44, top + 36, "#7c4a2a")
    p.rect(t - 38, top + 18, t + 38, top + 31, "#e8bf6a")
    p.rect(t - 30, top + 44, t + 30, 322, "#ffe2a0", "#f9bf62")
    for q in (-36, 36):
        p.rect(t + q - 6, top + 44, t + q + 6, 322, "#8e5633")
    for q in (-66, 66):
        p.line([(t + q, top + 6), (t + q, top + 54)], "#7c4a2a", 2)
        p.ell(t + q, top + 67, 15, 14, "#ef5e45", "#c8352a")
        p.rect(t + q - 6, top + 52, t + q + 6, top + 56, "#e8b64c")
        p.rect(t + q - 6, top + 79, t + q + 6, top + 83, "#e8b64c")
    # 石岸
    p.rect(0, 320, FAR_W, BANK_Y, "#dcc9b2", "#b9a48c")
    p.line([(0, 320.5), (FAR_W, 320.5)], "#efe0ca", 2.6)
    for x in range(20, FAR_W, 74):
        p.line([(x, 323), (x, BANK_Y)], rgb("#9d8871", 140), 1.4)
    # 河
    p.rect(0, BANK_Y, FAR_W, FAR_H, "#b3cfc8", "#6b9a9e")
    p.rect(0, BANK_Y, FAR_W, BANK_Y + 24, rgb("#8c9c92", 110), rgb("#8c9c92", 0))  # 石岸的倒影
    rs = np.random.RandomState(4)
    for _ in range(230):
        x, y, l = rs.uniform(0, FAR_W), rs.uniform(BANK_Y + 6, 462), rs.uniform(14, 56)
        p.line([(x, y), (x + l, y)], rgb("#ecf5ee", int(rs.uniform(60, 130))), 1.6)
    for _ in range(34):  # 茶馆灯火的倒影
        x, y = t + rs.uniform(-72, 72), rs.uniform(BANK_Y + 4, 388)
        p.line([(x - 9, y), (x + 9, y)], rgb("#ffc48c", 170), 2.2)
    img = p.small().filter(ImageFilter.GaussianBlur(0.7))  # 远处的东西边缘软一点，不和前面的客人抢
    a = np.asarray(img).astype(np.float32)
    # 水面上一层薄薄的晨雾
    yy = np.arange(FAR_H)[:, None]
    fog = 0.34 * np.exp(-(((yy - 322) / 26) ** 2)) + 0.16 * np.clip(1 - np.abs(yy - 240) / 110, 0, 1)
    a[..., :3] = a[..., :3] * (1 - fog[..., None]) + np.array([250, 240, 224]) * fog[..., None]
    return scene_finish(Image.fromarray(a.astype(np.uint8), "RGBA")).convert("RGB")


def bridge() -> tuple[Image.Image, Image.Image]:
    """石拱桥：左头搭在对岸，右头落到近岸。返回（整座桥，盖在船前面的那一半）。
    船（深度 4）画在整座桥上面；船还没钻出来的时候，靠「前面那一半」（桥洞右边的石头和它脚下的水）挡住"""
    p = Pen(BRIDGE_W, BRIDGE_H, -BRIDGE_X0, -BRIDGE_Y0)
    deck = [(-172, 326), (-120, 298), (-60, 262), (10, 240), (90, 237), (185, 254), (285, 304), (385, 386), (462, 456)]
    # 石头露出水面的下沿：左头越走越远，下沿斜着上去、落在对岸的石岸上；右边近一点（低，挡得住船身）
    feet = [(462, 476), (330, 470), (226, LANE + 15), (76, LANE + 15), (76, LANE - 4), (-76, LANE - 4), (-172, BANK_Y + 5)]
    stone = deck + feet
    p.poly(stone, "#dcc6ad", "#b0967c")
    m = p.mask(stone)
    for y in range(262, 474, 22):  # 石缝
        p.line([(-172, y), (462, y)], rgb("#8f765e", 95), 1.4, clip=m)
        for x in range(-172 + (y // 22 % 2) * 26, 462, 52):
            p.line([(x, y), (x, y + 22)], rgb("#8f765e", 80), 1.3, clip=m)
    hole_y = LANE - 4
    ring = [*ell_pts(0, hole_y, 91, 109, 180, 360), (91, LANE + 15), (-91, LANE - 6)]
    p.poly(ring, "#c9b096", "#a68c72", clip=m)
    for a in range(186, 360, 14):
        c, s = math.cos(math.radians(a)), math.sin(math.radians(a))
        p.line([(76 * c, hole_y + 94 * s), (91 * c, hole_y + 109 * s)], rgb("#7d654f", 150), 1.6, clip=m)
    # 桥洞里：暗暗的，下面是水，洞那头透一点亮
    hole = [*ell_pts(0, hole_y, 76, 94, 180, 360), (76, LANE + 15), (-76, LANE - 4)]
    p.poly(hole, "#4b5f63", "#5f8488")
    hm = p.mask(hole)
    p.poly([*ell_pts(16, hole_y - 14, 46, 62, 180, 360)], "#cfdcd2", "#a9c6bf", clip=hm)
    p.rect(-80, 374, 80, LANE + 16, "#7da3a4", "#6f9ea1", clip=hm)
    for x0, x1, y in [(-60, -20, 382), (-8, 34, 388), (-46, 6, 396), (22, 60, 399)]:
        p.line([(x0, y), (x1, y)], rgb("#e4efe8", 130), 1.6, clip=hm)
    # 桥面的石栏：实心的石板，挡得住后面的船家
    rail = [*[(x, y - 31) for x, y in deck], *reversed(deck)]
    p.poly(rail, "#eadac3", "#cbb59b")
    p.line(deck, "#a68c72", 3)
    p.line([(x, y - 31) for x, y in deck], "#f6eada", 5)
    dx = [x for x, _ in deck]
    dy = [y for _, y in deck]
    for x in range(-160, 460, 44):
        y = float(np.interp(x, dx, dy))
        p.rect(x - 6, y - 41, x + 6, y + 1, "#f1e4d0", "#cdb89f")
        p.ell(x, y - 42, 7, 5, "#f6ecdb")
    whole = scene_finish(p.small())
    # 前面那一半：桥洞右边沿往右的石头，和它脚下的水（水是透明的，所以从石头的下沿剪齐就行）
    front = np.asarray(whole).copy()
    h, w = front.shape[:2]
    xx, yy = np.meshgrid(np.arange(w) + 0.5 + BRIDGE_X0, np.arange(h) + 0.5 + BRIDGE_Y0)
    inside = np.where(yy < hole_y, np.clip(1 - ((hole_y - yy) / 94) ** 2, 0, 1) ** 0.5 * 76, 76)
    keep = np.clip(xx - inside + 0.5, 0, 1) * (xx > 0)
    front[..., 3] = (front[..., 3] * keep).astype(np.uint8)
    return whole, Image.fromarray(front, "RGBA")


def river_near() -> Image.Image:
    """近岸：左边的埠头（往河里伸的石台），石栏杆，石板街，茶亭的台基和地面。盖在船前面"""
    p = Pen(NEAR_W, NEAR_H, 0, -NEAR_Y0, k=2)
    d = NEAR_DOCK
    # 埠头：平平的石台，右边两级石阶下到水里
    p.poly([(0, 378), (d - 8, 378), (d + 14, 470), (0, 470)], "#c2aa91", "#a68d74")
    p.poly([(0, 371), (d - 16, 371), (d - 6, 381), (0, 381)], "#f1e3cf", "#e0ccb2")
    p.line([(0, 381), (d - 6, 381)], "#a3896f", 2)
    p.poly([(0, 386), (d - 2, 386), (d + 4, 398), (0, 398)], "#ead9c2", "#d8c2a7")
    p.line([(0, 398), (d + 4, 398)], "#a3896f", 2)
    p.poly([(0, 401), (d + 4, 401), (d + 14, 470), (0, 470)], "#dcc7ad", "#cdb497")
    for x in range(30, d - 20, 92):
        p.line([(x, 371), (x + 6, 398)], rgb("#a3896f", 120), 1.4)
    for x in (d - 60, d - 400):  # 拴船的石桩
        p.rect(x - 8, 350, x + 8, 376, "#e6d5bf", "#b9a187")
        p.ell(x, 350, 9, 4, "#f4e8d6")
        p.line([(x - 8, 364), (x + 8, 366)], "#8a6238", 3)
    # 栏杆
    y0, y1 = 402, 456
    xs = list(range(d + 28, NEAR_W + 130, 128))
    p.rect(xs[0], y0 + 8, NEAR_W, y0 + 21, "#efe0ca", "#cfb99f")
    p.rect(xs[0], y0 + 21, NEAR_W, y0 + 24, rgb("#8c745c", 150))
    p.rect(xs[0], y1 - 13, NEAR_W, y1 + 2, "#d9c4ab", "#bda489")
    for x in xs:
        p.rect(x - 11, y0 - 6, x + 11, y1 + 2, "#e8d7c0", "#c6ae94")
        p.rect(x - 14, y0 - 12, x + 14, y0 - 1, "#f6ead8", "#dcc8ae")
        if x + 64 < NEAR_W:
            p.ell(x + 64, y0 + 31, 6, 9, "#d9c4ab", "#bda489")  # 两根横档中间的石鼓
    # 石板街
    p.rect(0, y1, NEAR_W, 512, "#dcc6ac", "#d0b799")
    for i, x in enumerate(range(-30, NEAR_W + 60, 118)):
        lean = (x - NEAR_W / 2) * 0.012
        p.line([(x + lean, y1), (x + lean * 2, 484)], rgb("#a98f74", 150), 1.8)
        p.line([(x + 59 + lean * 2, 484), (x + 59 + lean * 3, 512)], rgb("#a98f74", 150), 1.8)
    p.line([(0, 484), (NEAR_W, 484)], rgb("#a98f74", 150), 1.8)
    # 茶亭的台基和方砖地
    p.rect(0, 507, NEAR_W, 520, "#efe0ca", "#dcc7ad")
    p.rect(0, 519, NEAR_W, 525, "#96795f", "#b2937a")
    p.rect(0, 524, NEAR_W, NEAR_Y0 + NEAR_H, "#cda98a", "#dab896")
    for y in (546, 574, 606):
        p.line([(0, y), (NEAR_W, y)], rgb("#a17e5f", 150), 1.6)
    for x in range(-60, NEAR_W + 120, 150):
        lean = (x - NEAR_W / 2) * 0.03
        p.line([(x + lean, 525), (x + lean * 3.4, 624)], rgb("#a17e5f", 130), 1.6)
    return scene_finish(p.small())


def pavilion_pillar() -> Image.Image:
    p = Pen(44, 486)
    p.rect(8, 0, 36, 470, "#c98c60", "#7d4c2e", across=True)
    p.rect(12, 0, 16, 470, rgb("#eab78a", 130))
    for x in (21, 28):
        p.line([(x, 0), (x + 1, 470)], rgb("#6a3f25", 90), 1.2)
    p.poly([(6, 462), (38, 462), (43, 484), (1, 484)], "#e8d7c0", "#b9a187")  # 石头柱脚
    p.line([(5, 465), (39, 465)], "#f4e8d6", 2.4)
    return p.done(0)


def pavilion_eave() -> Image.Image:
    """屋檐：一排瓦当、椽子头、横梁"""
    w = 2560
    p = Pen(w, 62, k=2)
    p.rect(0, 0, w, 20, "#4d4957", "#6a6573")
    for x in range(0, w, 34):
        p.rect(x + 9, 10, x + 25, 36, "#8a5a38", "#69412a")  # 椽子头
        p.ell(x + 17, 15, 12, 9, "#7d7885", "#524e5b")       # 瓦当
        p.ell(x + 17, 15, 5, 4, "#8f8a96")
    p.rect(0, 32, w, 57, "#a26c45", "#7a4a2c")
    p.line([(0, 34), (w, 34)], rgb("#d29c6c", 200), 2.4)
    p.line([(0, 56), (w, 56)], "#573320", 3)
    return scene_finish(p.small())


def pavilion_blind() -> Image.Image:
    """卷起来的竹帘：中间可以横着拉长（全是横的竹丝，拉长看不出来）"""
    w = 620
    p = Pen(w, 48)
    p.poly([*ell_pts(12, 23, 10, 17, 90, 270), *ell_pts(w - 12, 23, 10, 17, 270, 450)], "#f0cf94", "#b98c4c")
    m = p.alpha()
    for y in (12, 17, 23, 29, 34):
        p.line([(4, y), (w - 4, y)], rgb("#97692f", 130), 1.6, clip=m)
    for x in (0.2, 0.8):
        p.rect(w * x - 3.5, 0, w * x + 3.5, 46, "#a8553a", "#7f3a26")
    p.ell(w - 12, 23, 6, 11, "#dbb273", "#a97b3e")
    p.ell(w - 12, 23, 2.6, 5, "#7f5a2a")
    return p.done(1.2)


# ---------------- 三位新客人（拿第一章的人改） ----------------

STAND = ["walk", "wait", "impatient", "happy", "angry"]
SIT = ["sit_wait", "sit_impatient", "sit_happy"]

# 上班小哥每个样子的头在哪里（worker_*.webp 上量的，像素）：头的中线、两只眼睛、嘴
WORKER_FACE = {
    "walk": (90, (97, 78), (126, 70), (117, 90)),
    "wait": (74, (80, 77), (108, 67), (100, 90)),
    "impatient": (75, (84, 88), (109, 82), (100, 102)),
    "happy": (74, (80, 78), (112, 70), (101, 91)),
    "angry": (88, (97, 80), (125, 74), (117, 93)),
    "sit_wait": (70, (80, 77), (107, 67), (98, 90)),
    "sit_impatient": (76, (79, 87), (105, 86), (93, 103)),
    "sit_happy": (66, (74, 76), (103, 67), (95, 87)),
}
# 戴斗笠要往上长出一截：人缩到 95%，斗笠尖正好在原来头顶的高度，气泡的位置就不用改（KIND_SIZE 是 1）
HAT_BODY = 0.95
# 改完的图多宽（斗笠比肩膀宽）：站着的、坐着的各一样宽，换样子时不跳
HAT_CANVAS = 210


def mix(c: np.ndarray, m: np.ndarray, scale: tuple[float, float, float], add: tuple[float, float, float] = (0, 0, 0)) -> np.ndarray:
    """m 的地方换成「亮度 × 颜色」，明暗还是原来画的"""
    lum = c.mean(-1, keepdims=True)
    return c * (1 - m[..., None]) + np.clip(lum * np.array(scale) + np.array(add), 0, 255) * m[..., None]


def hat(p: Pen, light: str, dark: str, line: str, flat: float) -> None:
    """斗笠：原点在帽檐正中。flat 越大越扁"""
    top = -50 + flat
    cone = [(-85, 2), (-50, -20 + flat * 0.3), (-7, top), (7, top), (50, -20 + flat * 0.3), (85, 2), *ell_pts(0, 2, 85, 13, 0, 180)]
    p.poly(cone, light, dark)
    m = p.mask(cone)
    for q in (-66, -42, -20, 0, 20, 42, 66):  # 一根根竹篾
        p.line([(q * 0.1, top + 2), (q, 14)], rgb(line, 190), 1.6, clip=m)
    for t in (0.35, 0.68):
        p.line(ell_pts(0, top + (2 - top) * t, 85 * t, 13 * t, 0, 180), rgb(line, 170), 1.5, clip=m)
    p.line(ell_pts(0, 2, 83, 11.5, 0, 180), rgb(line, 255), 3, clip=m)
    p.ell(0, top + 1, 7, 4, line, clip=m)


def from_worker(pose: str, who: str) -> Image.Image:
    src = day(f"worker_{pose}")
    w, h = src.size
    a = np.asarray(src).astype(np.float32)
    c, al = a[..., :3], a[..., 3]
    yy, xx = np.mgrid[0:h, 0:w]
    r, g, b = c[..., 0], c[..., 1], c[..., 2]
    lum = c.mean(-1)
    sit = pose.startswith("sit")
    inner = smooth(ndimage.distance_transform_edt(al > 128), 2.5, 4.5)  # 外圈的描边不动
    head, e1, e2, mouth = WORKER_FACE[pose]
    below = smooth(yy.astype(np.float32), 104, 110)
    # 领带（发绿的）、衬衫（发灰紫的，黄的高光留着）、裤子（暗，在下半身）
    tie = below * smooth(g - r, -5, 1) * smooth(g - b, -4, 2) * (lum < 175)
    shirt = below * smooth(r - b, 74, 40) * smooth(lum, 105, 135) * (yy < (205 if sit else 200)) * (1 - tie)
    pants = smooth(yy.astype(np.float32), 188, 196) * smooth(r - b, 66, 48) * smooth(lum, 40, 62) * (lum < 150) * (yy < 283) * inner
    if who == "porter":  # 土褐短褂、藏青裤子，领带变成脖子上搭的白汗巾
        c = mix(c, shirt, (0.98, 0.70, 0.44))
        c = mix(c, pants, (0.70, 0.86, 1.10))
        c = mix(c, tie, (1.55, 1.52, 1.42), (52, 48, 40))
    else:  # 靛蓝短褂、灰裤子、白头发
        c = mix(c, shirt, (0.42, 0.52, 0.68))
        c = mix(c, tie, (0.60, 0.74, 0.96))
        c = mix(c, pants, (0.94, 0.90, 0.86), (12, 10, 8))
        eyes = np.zeros_like(lum)
        for ex, ey in (e1, e2):
            eyes = np.maximum(eyes, (((xx - ex) / 14) ** 2 + ((yy - ey) / 12.5) ** 2 < 1).astype(np.float32))
        skin = smooth(r - b, 92, 108) * smooth(lum, 150, 170)  # 脸；头发上金黄的高光偏黄（g 高），不算
        gold = smooth(g - b, 62, 80) * smooth(r - g, 40, 26)
        near_face = (xx > e1[0] - 34) & (yy > e1[1] - 30)
        hair = (yy < 106) * (1 - eyes) * np.maximum(1 - skin, gold * ~near_face) * inner
        # 脸上只把暗的（眉毛、鬓角）变白，腮红不动
        hair = np.where(near_face, hair * smooth(lum, 128, 100), hair)
        c = mix(c, hair, (0.62, 0.61, 0.60), (112, 110, 108))
    body = Image.fromarray(np.dstack([np.clip(c, 0, 255), al]).astype(np.uint8), "RGBA")

    # 胡子（画在原来大小的图上）
    p = Pen(w, h)
    mx, my = mouth
    if who == "porter":  # 下巴上一小撮胡子
        p.poly(curve([(mx - 10, my + 11), (mx - 1, my + 13), (mx + 7, my + 11), (mx + 5, my + 18), (mx - 1, my + 22), (mx - 7, my + 18)]), "#5b3c2a", "#3f281b")
    else:  # 一大把白胡子，嘴露在外面；两撇从鼻子底下绕到嘴角
        beard = curve([(mx - 43, my - 7), (mx - 42, my + 8), (mx - 33, my + 22), (mx - 22, my + 33), (mx - 9, my + 41), (mx + 2, my + 38), (mx + 13, my + 28),
                       (mx + 22, my + 13), (mx + 24, my - 1), (mx + 15, my + 6), (mx + 3, my + 11), (mx - 11, my + 10), (mx - 24, my + 3), (mx - 34, my - 3)])
        p.poly(beard, "#fffdf6", "#e3dccf")
        p.line([*beard, beard[0]], rgb("#94867a", 200), 1.2)
        m = p.mask(beard)
        for q in (-32, -21, -10, 1, 11):
            p.line([(mx + q, my + 8), (mx + q * 0.8 - 2, my + 22), (mx + q * 0.62 - 3, my + 36)], rgb("#beb5a7", 190), 1.3, clip=m)
        for q, l in ((-1, 20), (1, 15)):
            p.line([(mx + q * 1.5, my - 6.5), (mx + q * l * 0.55, my - 6), (mx + q * l * 0.95, my + 3)], "#94867a", 4.6)
            p.line([(mx + q * 1.5, my - 6.5), (mx + q * l * 0.55, my - 6), (mx + q * l * 0.95, my + 3)], "#fffdf6", 3.2)
    body.alpha_composite(p.small())

    # 缩到 95%，脚底不动；左右正中不动
    k = HAT_BODY
    small = body.convert("RGBa").resize((round(w * k), round(h * k)), Image.LANCZOS).convert("RGBA")
    canvas = Image.new("RGBA", (HAT_CANVAS, h), (0, 0, 0, 0))
    canvas.alpha_composite(small, (round((HAT_CANVAS - small.width) / 2), h - small.height))
    px = lambda x: (x - w / 2) * k + HAT_CANVAS / 2
    py = lambda y: h - (h - y) * k
    # 斗笠：前沿压在眉毛那里，跟着头歪一点
    turn = math.degrees(math.atan2(e2[1] - e1[1], e2[0] - e1[0])) * 0.45
    hx, ex, ey = px(head), px((e1[0] + e2[0]) / 2), py((e1[1] + e2[1]) / 2)
    hy = ey - 17 - 15 - (ex - hx) * math.tan(math.radians(turn))
    flat = 0 if who == "porter" else 10
    hy = max(hy, 58 - flat)  # 尖顶别出画布
    arr = np.asarray(canvas).copy()
    cut = Pen(HAT_CANVAS, h, hx, hy, turn)
    # 斗笠上面露出来的头发去掉；帽檐底下的脸上落一条影子
    top = -50 + flat
    above = cut.mask([(-200, -200), (200, -200), (200, 2), (85, 2), (50, -20 + flat * 0.3), (7, top), (-7, top), (-50, -20 + flat * 0.3), (-85, 2), (-200, 2)]).resize(canvas.size, Image.BOX)
    arr[..., 3] = (arr[..., 3] * (1 - np.asarray(above) / 255)).astype(np.uint8)
    shade = np.asarray(cut.mask([*ell_pts(0, 9, 80, 15, 0, 180), (-80, 0), (80, 0)]).resize(canvas.size, Image.BOX).filter(ImageFilter.GaussianBlur(2))) / 255 * 0.42
    arr[..., :3] = (arr[..., :3] * (1 - shade[..., None]) + np.array([92, 52, 30]) * shade[..., None]).astype(np.uint8)
    canvas = Image.fromarray(arr, "RGBA")
    p = Pen(HAT_CANVAS, h, hx, hy, turn)
    if who == "porter":
        hat(p, "#f3cf80", "#c8984a", "#a3763a", flat)
    else:
        hat(p, "#b58e63", "#80603f", "#5a4029", flat)
    top_hat = sd.add_outline(sd.stylize(p.small(), False), 2.2, True)
    canvas.alpha_composite(top_hat.crop((5, 5, 5 + HAT_CANVAS, 5 + h)))  # 描边多出来的 5 像素剪掉
    return canvas


# 学生妹妹每个样子的（student_*.webp 上量的，像素）：贝雷帽的中心；袖子左边沿（背包在它左边）；
# 两个头花（用多边形圈：脸颊、耳朵和头花颜色几乎一样，得贴着边圈）；领结（中心、半宽、半高；被手挡住的是 None）
STUDENT_SPOTS = {
    "walk": ((84, 28), 62, [(20, 66), (48, 66), (62, 80), (66, 104), (40, 112), (20, 92)], [(134, 60), (150, 60), (150, 95), (136, 95), (133, 84), (136, 76)], (111, 113, 12, 14)),
    "wait": ((72, 28), 48, [(16, 74), (40, 74), (47, 84), (50, 106), (16, 106)], [(115, 60), (128, 60), (128, 94), (117, 94), (113, 86), (117, 76)], (92, 113, 12, 14)),
    "impatient": ((67, 28), 44, [(12, 74), (40, 74), (48, 84), (49, 106), (12, 106)], [(115, 62), (127, 62), (127, 94), (116, 94), (112, 86), (116, 76)], (91, 113, 12, 14)),
    "happy": ((75, 28), 56, [(12, 70), (40, 70), (55, 82), (57, 108), (12, 108)], [(126, 58), (142, 58), (142, 91), (128, 91), (123, 82), (126, 74)], (101, 111, 12, 14)),
    "angry": ((78, 29), 45, [(15, 70), (40, 72), (49, 82), (52, 105), (15, 105)], [(113, 74), (127, 74), (127, 105), (112, 105), (112, 92), (115, 84)], (87, 112, 8, 12)),
    "sit_wait": ((78, 30), 55, [(16, 78), (42, 78), (53, 88), (60, 112), (16, 112)], [(127, 75), (141, 75), (141, 109), (128, 109), (122, 99), (127, 91)], (96, 132, 13, 14)),
    "sit_impatient": ((78, 34), 52, [(14, 82), (40, 82), (52, 94), (56, 118), (14, 118)], [(134, 80), (147, 80), (147, 111), (134, 111), (130, 102), (134, 93)], None),
    "sit_happy": ((72, 28), 44, [(8, 76), (32, 76), (44, 86), (48, 112), (8, 112)], [(120, 68), (131, 68), (131, 103), (120, 103), (115, 93), (119, 84)], (90, 125, 13, 14)),
}
# 她是大姑娘，不是小孩：头不动，身子和裙子拉长（从第几行、到第几行、拉长几倍）。
# 站着 280 → 300、坐着 286 → 303 高，KIND_SIZE 是 0.97（src/data/figures.ts）
GROW_STAND = [(0, 100, 1.0), (100, 148, 1.04), (148, 206, 1.31), (206, 280, 1.0)]
GROW_SIT = [(0, 105, 1.0), (105, 200, 1.18), (200, 286, 1.0)]
# 画夹比背包宽，两边留够
PAINTER_CANVAS = 228


def grow(img: Image.Image, bands: list[tuple[int, int, float]]) -> tuple[Image.Image, "np.ndarray"]:
    """按段竖着拉长。返回新图，和「原来第 y 行现在在第几行」的表"""
    a = np.asarray(img.convert("RGBa")).astype(np.float32)
    at = [0.0]
    for y0, y1, k in bands:
        at.append(at[-1] + (y1 - y0) * k)
    old = [bands[0][0], *[b[1] for b in bands]]
    n = round(at[-1])
    ys = np.interp(np.arange(n) + 0.5, at, old) - 0.5
    i0 = np.clip(np.floor(ys).astype(int), 0, a.shape[0] - 1)
    i1 = np.clip(i0 + 1, 0, a.shape[0] - 1)
    f = np.clip(ys - i0, 0, 1)[:, None, None]
    out = a[i0] * (1 - f) + a[i1] * f
    return Image.fromarray(np.clip(out + 0.5, 0, 255).astype(np.uint8), "RGBa").convert("RGBA"), np.interp(np.arange(a.shape[0] + 1), old, at)


def painter(pose: str) -> Image.Image:
    """画画姑娘：学生妹妹改的——个子高一点、黑头发、枣红贝雷帽、青绿长裙，背后背着画夹"""
    src = day(f"student_{pose}")
    w, h = src.size
    sit = pose.startswith("sit")
    beret, arm, bow_l, bow_r, knot = STUDENT_SPOTS[pose]
    pack = (arm - 13, 148 if sit else 138)
    a = np.asarray(src).astype(np.float32)
    c, al = a[..., :3], a[..., 3]
    yy, xx = np.mgrid[0:h, 0:w]
    r, g, b = c[..., 0], c[..., 1], c[..., 2]
    lum = c.mean(-1)
    inner = smooth(ndimage.distance_transform_edt(al > 128), 2.5, 4.5)
    def area(pts) -> np.ndarray:
        return np.asarray(Pen(w, h, k=1).mask(pts)).astype(np.float32) / 255

    lo, hi = (160, 206) if sit else (142, 212)
    skirt = smooth(yy.astype(np.float32), lo, lo + 6) * (yy < hi) * smooth(r - b, 44, 26) * smooth(lum, 62, 82) * (lum < 175)
    blouse = (yy > 96) * (yy < (180 if sit else 165)) * smooth(r - b, 88, 66) * smooth(lum, 165, 195)
    bag = area([(arm - 40, 184), (arm - 40, 115), (arm - 6, 98), (arm + 4, 102), (arm - 3, 122), (arm - 3, 146), (arm + 20, 158), (arm + 6, 170), (arm - 12, 186)])
    bag = bag * smooth(r - b, 45, 65) * smooth(lum, 95, 125) * inner
    ribbon = np.maximum(area(bow_l), area(bow_r))
    if knot:
        ribbon = np.maximum(ribbon, area(ell_pts(*knot)))
    ribbon = ribbon * smooth(r - b, 66, 88) * smooth(lum, 90, 120) * inner
    hair = (yy < (132 if sit else 124)) * smooth(lum, 135, 112) * smooth(r - b, 75, 55) * inner
    c = mix(c, hair, (0.62, 0.60, 0.70))
    c = mix(c, blouse, (0.93, 0.97, 1.02))
    c = mix(c, skirt, (0.62, 1.14, 1.02), (0, 8, 6))
    c = mix(c, bag, (0.86, 0.62, 0.42))
    c = mix(c, ribbon, (1.05, 0.42, 0.40))
    body = Image.fromarray(np.dstack([np.clip(c, 0, 255), al]).astype(np.uint8), "RGBA")
    body, row = grow(body, GROW_SIT if sit else GROW_STAND)
    h2 = body.height
    cw = PAINTER_CANVAS
    dx = (cw - w) / 2
    # 画夹：在身子后面，斜背着；纸从上面露出一截
    p = Pen(cw, h2, pack[0] + dx - 4, float(row[pack[1]]) - 6, -14)
    p.poly([(-34, -62), (32, -62), (32, 40), (-34, 40)], "#fffdf2", "#efe4cc")
    p.poly([(-41, -53), (39, -53), (39, 52), (-41, 52)], "#4f7a5e", "#2f5641")
    p.line([(-36, -47), (34, -47), (34, 46), (-36, 46), (-36, -47)], rgb("#a8c4a6", 200), 1.8)
    for q in (-24, 22):
        p.rect(q - 4, -58, q + 4, -44, "#d9b15e", "#a67c30")
    back = sd.add_outline(sd.stylize(p.small(), False), 2.2, True).crop((5, 5, 5 + cw, 5 + h2))
    out = Image.new("RGBA", (cw, h2), (0, 0, 0, 0))
    out.alpha_composite(back)
    out.alpha_composite(body, (round(dx), 0))
    # 贝雷帽
    p = Pen(cw, h2, beret[0] + dx, beret[1], -9)
    p.poly(curve([(-50, 3), (-43, -11), (-26, -20), (-2, -22), (22, -19), (41, -9), (49, 3), (43, 10), (18, 6), (-8, 6), (-36, 12)]), "#c4505c", "#8c2c3c")
    p.ell(-16, -11, 20, 5, rgb("#f0a0a4", 120))
    p.line([(-36, 11), (-6, 5.5), (20, 5.5), (43, 9)], "#6b1f2d", 4)
    p.line([(2, -21), (4, -23)], "#6b1f2d", 3.6)
    cap = sd.add_outline(sd.stylize(p.small(), False), 2.2, True).crop((5, 5, 5 + cw, 5 + h2))
    out.alpha_composite(cap)
    return out


# ---------------- 名单 ----------------

def make_bridge() -> None:
    whole, front = bridge()
    save(whole, "river_bridge")
    save(front, "river_bridge_front")


JOBS = {
    "canister_bean": canister_bean,
    "tea_bean": lambda: bean_cup(True),
    "tea_bean_dry": lambda: bean_cup(False),
    "ginger_tea": ginger_tea,
    "dingsheng": dingsheng,
    "steamer_dingsheng": steamer_dingsheng,
    "lotus": lambda: lotus(False),
    "lotus_honey": lambda: lotus(True),
    "lotus_board": lotus_board,
    "clay_pot": clay_pot,
    "boat_a": lambda: boat("a"),
    "boat_b": lambda: boat("b"),
    "boat_oar": boat_oar,
    "boat_basket": boat_basket,
    "flag_a": lambda: flag_icon("a"),
    "flag_b": lambda: flag_icon("b"),
    "river_far": river_far,
    "river_near": river_near,
    "pavilion_pillar": pavilion_pillar,
    "pavilion_eave": pavilion_eave,
    "pavilion_blind": pavilion_blind,
}
for _pose in STAND + SIT:
    JOBS[f"porter_{_pose}"] = lambda q=_pose: from_worker(q, "porter")
    JOBS[f"boatman_{_pose}"] = lambda q=_pose: from_worker(q, "boatman")
    JOBS[f"painter_{_pose}"] = lambda q=_pose: painter(q)


def main() -> None:
    for stream in (sys.stdout, sys.stderr):
        try:
            stream.reconfigure(encoding="utf-8")
        except (AttributeError, ValueError):
            pass
    only = sys.argv[1] if len(sys.argv) > 1 else ""
    OUT.mkdir(parents=True, exist_ok=True)
    for name, make in JOBS.items():
        if only in name:
            img = make()
            save(img, name, 82 if name in ("river_far", "river_near") else 90)
    if only in "river_bridge" or only in "river_bridge_front":
        make_bridge()
    total = sum(f.stat().st_size for f in OUT.glob("*.webp"))
    print(f"一共 {len(list(OUT.glob('*.webp')))} 张，{total / 1024:.0f}KB")


if __name__ == "__main__":
    main()
