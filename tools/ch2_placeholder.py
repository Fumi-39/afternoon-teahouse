"""
第二章「挑船」试玩版的临时图（小克的帮手，2026-12-23）：全部用代码画，或者拿第一章处理好的图改，
存进 src/assets/later/ch2/（文件名就是贴图名，名单见分工单第 2 节）。正式的图画好以后，这个工具和这些图都不要了。

形状来自示意图（docs/ch2_design.md 第 3 节那张），描边、调色、宣纸颗粒照第一章的风格工序（style_draft.py）。
art_inbox/ 和 src/assets/day/ 里的图只读不写。

前四天的图正在一样一样换成正式的（tools/ch2_art.py）：已经有正式图的（河、船、小旗一开始就有）这里重跑时跳过，不会盖掉。
还没有正式图的由 ch2_art.py 来叫这里画（stand_in），大小和锚点照正式图的规格，正式图来了同名盖上，代码不用改。

用法：python tools/ch2_placeholder.py            # 全部重做（跳过已经有正式图的）
      python tools/ch2_placeholder.py porter     # 只做名字里带 porter 的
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
    """案板：一整节藕（右头的切口看得见孔），后面放着菜刀。切好的那一碟由画面另外画在上面，所以这里没有切好的片"""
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
    p.ell(66, 75, 62, 6, rgb("#8c5a30", 110))
    body = [(8, 50), (14, 41), (32, 33), (64, 31), (96, 34), (118, 40), (121, 56), (118, 69), (96, 74), (62, 77), (30, 75), (13, 67), (8, 58)]
    p.poly(body, "#dba07a", "#a4603c")
    m = p.mask(body)
    p.ell(60, 40, 44, 5, rgb("#f7d3b2", 200), clip=m)
    for x, y in [(24, 60), (46, 66), (72, 56), (38, 50), (88, 67), (98, 50)]:
        p.line([(x, y), (x + 7, y + 0.6)], rgb("#7c4227", 160), 1.2, clip=m)
    p.ell(9, 54, 4, 8, "#7c4227")
    lotus_slice(p, 119, 55, 11, 18, False)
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


# ---------------- 提篮 ----------------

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


# ---------------- 场景 ----------------

def scene_finish(img: Image.Image, grain: float = 0.6) -> Image.Image:
    """和店堂背景一样：调成暖色、加一层很淡的宣纸颗粒，不描边"""
    a = np.asarray(img.convert("RGBA")).astype(np.float32)
    c = sd.warm_grade(a[..., :3])
    c = c * (1 + (sd.paper_texture(img.size, 1.0) - 1) * grain)[..., None]
    a[..., :3] = np.clip(c, 0, 255)
    return Image.fromarray(a.astype(np.uint8), "RGBA")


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


# ---------------- 前四天新加的名字（2026-12-23）：正式图没来以前先顶着 ----------------
# 大小、锚点照代码方案的贴图表：场景里的东西四边不留空（图多大，看见的就多大），台面上的东西和人留着描边外那一圈空白

def tight(img: Image.Image) -> Image.Image:
    """四边的空白剪掉"""
    return img.crop(img.getchannel("A").point(lambda v: 255 if v > 8 else 0).getbbox())


def resized(img: Image.Image, w: int, h: int) -> Image.Image:
    return img.convert("RGBa").resize((w, h), Image.LANCZOS).convert("RGBA")


def pavilion_eave() -> Image.Image:
    """从亭子里往外看的檐口：椽子和望板（0～16）、横梁（16～54）、椽子头和滴水瓦的背面（54～78）"""
    w = 2560
    p = Pen(w, 78, k=2)
    p.rect(0, 0, w, 18, "#d8b48a", "#c79e70")
    for x in range(0, w, 40):
        p.rect(x + 12, 0, x + 28, 18, "#9c6a42", "#7d5030")
        p.rect(x + 16, 50, x + 24, 64, "#6d452a", "#54331e")
        p.poly([(x + 1, 58), (x + 39, 58), *ell_pts(x + 20, 62, 19, 15, 0, 180)], "#8b8791", "#5f5b68")
    p.rect(0, 52, w, 60, "#7a767f", "#8b8791")
    p.rect(0, 16, w, 54, "#a8734a", "#855536")
    p.line([(0, 17), (w, 17)], rgb("#6b4429", 200), 2)
    p.line([(0, 52), (w, 52)], rgb("#d79c66", 210), 2.4)
    return scene_finish(p.small())


def pavilion_pillar() -> Image.Image:
    """方木柱（32 宽）立在方石墩（48 宽）上，472 高"""
    p = Pen(48, 472)
    p.rect(8, 0, 40, 444, "#c98c5c", "#8a5834", across=True)
    p.rect(10, 0, 14, 444, rgb("#eab78a", 140))
    for x in (20, 27, 33):
        p.line([(x, 0), (x + 0.6, 442)], rgb("#6a3f25", 90), 1.1)
    p.poly([(4, 438), (44, 438), (48, 444), (0, 444)], "#f0dfcc", "#e2cdb6")
    p.rect(0, 444, 48, 472, "#dcc3ae", "#b89c86")
    return tight(sd.stylize(p.small(), False))


def pavilion_blind() -> Image.Image:
    """卷起来的竹帘，36 高。两头各 90（连着绳圈）不变形，中间一段可以横着拉长"""
    w = 507
    p = Pen(w, 36)
    p.poly([*ell_pts(12, 18, 12, 17.6, 90, 270), *ell_pts(w - 12, 18, 12, 17.6, 270, 450)], "#f3d79c", "#b98c4c")
    m = p.alpha()
    for y in range(4, 34, 5):
        p.line([(2, y), (w - 2, y)], rgb("#97692f", 120), 1.3, clip=m)
    for x in (50, w - 50):
        p.rect(x - 3, 0, x + 3, 36, "#7a4a30", "#54301e", clip=m)
    return sd.stylize(p.small(), False)


def pavilion_blind_down() -> Image.Image:
    """放下来的竹帘，620×438：一根根横的竹丝，四道竖的绳子，底下一根粗竹竿"""
    w, h = 620, 438
    p = Pen(w, h, k=2)
    p.rect(0, 0, w, h - 4, "#ecd097", "#d9b878")
    for i, y in enumerate(np.arange(0, h - 12, 6.1)):
        p.line([(0, y), (w, y)], rgb("#8f6530", 130 if i % 3 else 175), 1.3)
    for x in (34, 218, 402, 586):
        p.line([(x, 0), (x, h - 8)], "#6d4630", 2.6)
    p.rect(0, h - 13, w, h, "#e2bd78", "#a87c40")
    return sd.stylize(p.small(), False)


def pavilion_edge() -> Image.Image:
    """台基边沿的一排条石，2560×30"""
    w = 2560
    p = Pen(w, 30, k=2)
    p.rect(0, 0, w, 30, "#ead0ba", "#d9b9a0")
    p.line([(0, 1), (w, 1)], "#5e4030", 2)
    p.line([(0, 4), (w, 4)], rgb("#fff0de", 170), 2)
    for x in range(120, w, 256):
        p.line([(x, 2), (x, 30)], rgb("#6e4f3c", 200), 1.6)
    p.line([(0, 29.4), (w, 29.4)], rgb("#6e4f3c", 160), 1.4)
    return scene_finish(p.small())


def eave_bell() -> Image.Image:
    """檐下的小铜铃，连绳子 28×85 以内；绳子的上头就是图的最上面"""
    p = Pen(26, 84)
    p.line([(13, -2), (13, 50)], "#5e3d26", 2.4)
    p.line(ell_pts(13, 49, 3.6, 3.6), "#a9781f", 2)
    p.poly([(7, 57), *ell_pts(13, 57, 6.5, 6, 180, 360), (19.5, 57), (21, 70), (24, 78), (2, 78), (5, 70)], "#f0c052", "#a8731c", across=True)
    p.line([(9.5, 57), (7.5, 71)], rgb("#fff0b8", 230), 2)
    p.poly([(2, 77), (24, 77), (24, 80.5), (2, 80.5)], "#d29a32", "#8c5d16")
    return tight(p.done(1.5))


def leaf(n: int) -> Image.Image:
    """乌桕叶：菱形、一个尖、一根细柄。1 正面，2 半侧，3 斜的"""
    c, c2, narrow, turn = [("#d8392c", "#b0241f", 1.0, 0), ("#e8683a", "#c4452a", 0.6, 14), ("#efa640", "#d2622e", 0.9, -38)][n - 1]
    p = Pen(30, 30, 15, 14, turn)
    p.line([(0, -7), (0, -13)], c2, 1.3)
    p.poly(curve([(0, -8), (6.5 * narrow, -4), (8 * narrow, 0), (4 * narrow, 5), (0, 11), (-4 * narrow, 5), (-8 * narrow, 0), (-6.5 * narrow, -4)]), c, c2)
    p.line([(0, -7), (0, 9)], rgb("#ffe0b0", 170), 1)
    out = tight(sd.stylize(p.small(), False))
    k = min(1, 24 / max(out.size))
    return resized(out, round(out.width * k), round(out.height * k))


CARD_BODY = (300, 108)  # 牌（和提篮的篮身）连描边多大；提梁在上面另外多出来 CARD_HANDLE
CARD_HANDLE = 28


def boat_card(basket: bool) -> Image.Image:
    """船牌：木边、宣纸面；basket：变成提篮（竹编的边、蓝布的里子、一根提梁），纸面一点不动"""
    w, h = CARD_BODY
    top = CARD_HANDLE if basket else 0
    p = Pen(w - 4, h - 4 + top, 0, top)
    w, h = w - 4, h - 4
    corner = lambda x0, y0, x1, y1, r: [*ell_pts(x1 - r, y0 + r, r, r, 270, 360, 8), *ell_pts(x1 - r, y1 - r, r, r, 0, 90, 8), *ell_pts(x0 + r, y1 - r, r, r, 90, 180, 8), *ell_pts(x0 + r, y0 + r, r, r, 180, 270, 8)]
    if basket:
        p.line(ell_pts(w / 2, 8, w / 2 - 26, 30, 180, 360), "#9a6a2e", 9)
        p.line(ell_pts(w / 2, 7, w / 2 - 26, 30, 200, 340), "#d9a860", 4)
        frame = corner(0, 0, w, h, 14)
        p.poly(frame, "#d3a058", "#a8763a")
        m = p.mask(frame)
        for x in range(-6, w, 11):
            p.line([(x, h), (x + 8, 0)], rgb("#8f6128", 200), 2.6, clip=m)
        p.rect(0, 0, w, 5, "#c48f48", clip=m)
        p.rect(10, 4, w - 10, 8, "#46729c")
    else:
        p.poly(corner(0, 0, w, h, 14), "#c98a54", "#a5683a")
        p.line([(12, 2.2), (w - 12, 2.2)], rgb("#f0bf8a", 200), 2)
    p.poly(corner(7.5, 7.5, w - 7.5, h - 7.5, 7), "#fff6e2", "#fbecd2")
    p.line([*corner(7.5, 7.5, w - 7.5, h - 7.5, 7), (w - 14.5, 7.5)], rgb("#4a2e1c", 120), 1.6)
    out = tight(p.done(2.0))
    return resized(out, CARD_BODY[0], CARD_BODY[1] + top)


def card_rack() -> Image.Image:
    """两层的小木架，290×252：层板的上沿在第 120、236 行（两块牌的下沿），厚 8"""
    p = Pen(286, 248, -2, -2)
    for y in (120, 236):
        p.rect(4, y + 1.5, 286, y + 7, "#d39c66", "#a5683a")
    for x in (3, 275):
        p.rect(x, 4, x + 12, 246, "#d8a16a", "#a86c3c", across=True)
        p.poly([(x - 1, 243), (x + 13, 243), (x + 13, 250), (x - 1, 250)], "#b97c48", "#8f5a30")
        p.ell(x + 6, 5, 6, 3, "#e8b884")
    return resized(tight(p.done(2.0)), 290, 252)


def porter_load() -> Image.Image:
    """放在地上的担子，190×95：左边一筐柿子、右边一筐芋头，扁担搁在两只筐口上"""
    p = Pen(190, 96)
    for x, fruit in ((52, "#ec7f2c"), (138, "#8d6446")):
        load_basket(p, x, 92, 38, 54, fruit)
    p.poly([(4, 40), (186, 40), (186, 46), (4, 46)], "#d9a75e", "#a5733a")
    for x in (30, 160):
        p.line(curve([(x, 44), (x - 9, 62), (x - 6, 84), (x + 5, 86), (x + 7, 62)]), "#cda86c", 2.6)
    return resized(tight(p.done(2.0)), 190, 95)


def load_basket(p: Pen, x: float, bottom: float, r: float, h: float, fruit: str) -> None:
    """一只箩筐：筐口在 bottom − h，装着一堆圆圆的东西"""
    top = bottom - h
    side = [(x - r, top), (x + r, top), (x + r * 0.78, bottom - 4), *ell_pts(x, bottom - 4, r * 0.78, 4, 0, 180), (x - r * 0.78, bottom - 4)]
    p.poly(side, "#dca75c", "#a5733a")
    m = p.mask(side)
    for y in np.arange(top + 7, bottom, 8):
        p.line(ell_pts(x, y, r, 5, 0, 180), rgb("#7c5226", 170), 1.6, clip=m)
    for q in np.arange(-0.8, 0.81, 0.32):
        p.line([(x + q * r, top), (x + q * r * 0.8, bottom)], rgb("#7c5226", 140), 1.4, clip=m)
    p.ell(x, top, r, r * 0.34, "#8a5c2c")
    for dx, dy in ((-0.55, -0.02), (0.55, -0.02), (-0.2, -0.14), (0.26, -0.13), (0.02, 0.06)):
        p.ell(x + dx * r, top + dy * r - 3, r * 0.3, r * 0.27, fruit)
        p.ell(x + dx * r - r * 0.08, top + dy * r - 3 - r * 0.08, r * 0.09, r * 0.06, rgb("#fff0d8", 150))


def porter_carry() -> Image.Image:
    """大叔挑着担子走：porter_walk 加一副担子。两脚中间在图的正中，人和 porter_walk 一样大"""
    man = from_worker("walk", "porter")
    w, h = 376, man.height
    out = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    x0 = round(w / 2 - 97)  # porter_walk 两只鞋的正中在第 97 列
    out.alpha_composite(man, (x0, 0))
    p = Pen(w, h)
    sx, sy = x0 + 78, 150  # 肩膀
    for x, fruit in ((48, "#8d6446"), (w - 48, "#ec7f2c")):
        load_basket(p, x, h - 16, 38, 58, fruit)
        for q in (-32, 0, 32):
            p.line([(x, 160), (x + q, h - 72)], "#cda86c", 2.4)
    p.line([(28, 164), (sx - 40, 154), (sx, sy), (sx + 90, 154), (w - 28, 164)], "#5e3d22", 9)
    p.line([(28, 163), (sx - 40, 153), (sx, sy - 1), (sx + 90, 153), (w - 28, 163)], "#d0a05c", 5)
    pole = sd.add_outline(sd.stylize(p.small(), False), 2.2, True).crop((5, 5, 5 + w, 5 + h))
    out.alpha_composite(pole)
    return out


def azhou(pose: str) -> Image.Image:
    """阿舟：上班小哥换成青灰短褂、黑头发、红腰带（310 高）"""
    src = day(f"worker_{pose}")
    w, h = src.size
    a = np.asarray(src).astype(np.float32)
    c, al = a[..., :3], a[..., 3]
    yy, xx = np.mgrid[0:h, 0:w]
    r, g, b = c[..., 0], c[..., 1], c[..., 2]
    lum = c.mean(-1)
    inner = smooth(ndimage.distance_transform_edt(al > 128), 2.5, 4.5)
    below = smooth(yy.astype(np.float32), 104, 110)
    tie = below * smooth(g - r, -5, 1) * smooth(g - b, -4, 2) * (lum < 175)
    shirt = below * smooth(r - b, 74, 40) * smooth(lum, 105, 135) * (yy < 200)
    head = WORKER_FACE[pose][0]
    skin = smooth(r - b, 78, 100) * smooth(lum, 120, 150) * ((yy > 52) & (xx > head - 26))
    hair = (yy < 106) * (1 - skin) * inner * ~((yy > 62) & (xx > head + 4) & (yy < 104))
    c = mix(c, np.maximum(shirt, tie), (0.46, 0.55, 0.55))
    c = mix(c, hair, (0.42, 0.40, 0.44))
    out = Image.fromarray(np.dstack([np.clip(c, 0, 255), al]).astype(np.uint8), "RGBA")
    # 红腰带
    body = np.asarray(out)[..., 3] > 128
    row = np.where(body[196])[0]
    x0, x1 = int(row.min()) + (44 if pose != "walk" else 50), int(np.where(body[186])[0].max()) - (2 if pose != "wait" else 14)
    p = Pen(w, h)
    p.poly([(x0, 186), (x1, 184), (x1, 197), (x0, 199)], "#e2492f", "#b8301f")
    p.poly([(x0 + 8, 196), (x0 + 20, 196), (x0 + 16, 224), (x0 + 4, 220)], "#d83f28", "#a82a1b")
    out.alpha_composite(p.small())
    return out


AZHOU_FAR_H = 160
AZHOU_FAR_CANVAS = (152, 184)  # 和 ch2_art.py 的 azhou_far 一样大：够放下拎着的提篮、举起来的手


def azhou_far(what: str) -> Image.Image:
    """站在埠头边的阿舟：头顶到脚底 160。what：空着手、拎着提篮（basket）、挥手（wave）；三张一样大，两脚中间在正中，脚底贴着下沿"""
    man = azhou("happy" if what == "wave" else "wait")
    box = man.getchannel("A").point(lambda v: 255 if v > 128 else 0).getbbox()
    k = AZHOU_FAR_H / (box[3] - box[1])
    foot = np.where((np.asarray(man)[box[3] - 14:box[3], :, 3] > 128).any(0))[0]
    cx = (foot.min() + foot.max()) / 2
    w, h = AZHOU_FAR_CANVAS
    body = resized(man.crop((0, 0, man.width, box[3])), round(man.width * k), round(box[3] * k))
    out = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    out.alpha_composite(body, (round(w / 2 - cx * k), h - body.height))
    if what == "basket":
        b = tight(boat_basket())
        out.alpha_composite(b, (w - b.width - 6, h - b.height - 6))
    return out


def student_sweater(pose: str) -> Image.Image:
    """学生妹妹的毛衣：第一章的她，衬衫调成米白、脖子上加一条杏色围巾（只为看得出换了衣服）"""
    src = day(f"student_{pose}")
    w, h = src.size
    knot = STUDENT_SPOTS[pose][4]
    if pose == "sit_impatient":
        knot = (96, 128, 12, 10)
    x, y = knot[0], knot[1]
    p = Pen(w, h)
    p.poly(curve([(x - 26, y - 10), (x, y - 4), (x + 22, y - 12), (x + 24, y - 1), (x + 2, y + 10), (x - 26, y + 3)]), "#f2a552", "#cf7a2e")
    p.poly([(x - 14, y + 2), (x - 1, y + 5), (x - 3, y + 34), (x - 16, y + 32)], "#f0a04c", "#c9732a")
    src.alpha_composite(sd.stylize(p.small(), False))
    return src


def boat_basket_tight() -> Image.Image:
    return tight(boat_basket())


# ---------------- 名单 ----------------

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
    "boat_basket": boat_basket_tight,
    "pavilion_pillar": pavilion_pillar,
    "pavilion_eave": pavilion_eave,
    "pavilion_blind": pavilion_blind,
    "pavilion_blind_down": pavilion_blind_down,
    "pavilion_edge": pavilion_edge,
    "eave_bell": eave_bell,
    "boat_card": lambda: boat_card(False),
    "boat_card_basket": lambda: boat_card(True),
    "card_rack": card_rack,
    "porter_load": porter_load,
    "porter_carry": porter_carry,
    "azhou_wait": lambda: azhou("wait"),
    "azhou_far": lambda: azhou_far(""),
    "azhou_far_basket": lambda: azhou_far("basket"),
    "azhou_far_wave": lambda: azhou_far("wave"),
}
for _n in (1, 2, 3):
    JOBS[f"leaf_{_n}"] = lambda q=_n: leaf(q)
for _pose in STAND + SIT:
    JOBS[f"porter_{_pose}"] = lambda q=_pose: from_worker(q, "porter")
    JOBS[f"boatman_{_pose}"] = lambda q=_pose: from_worker(q, "boatman")
    JOBS[f"painter_{_pose}"] = lambda q=_pose: painter(q)
    JOBS[f"student_sweater_{_pose}"] = lambda q=_pose: student_sweater(q)

def stand_in(name: str) -> bool:
    """给一个名字画临时图；这里没有它的画法就返回 False"""
    if name not in JOBS:
        return False
    save(JOBS[name](), name, 82 if name == "pavilion_eave" else 90)
    return True


def main() -> None:
    for stream in (sys.stdout, sys.stderr):
        try:
            stream.reconfigure(encoding="utf-8")
        except (AttributeError, ValueError):
            pass
    only = sys.argv[1] if len(sys.argv) > 1 else ""
    OUT.mkdir(parents=True, exist_ok=True)
    import ch2_art  # 在这里才引：那边也要引这个文件
    ch2_art.d1.OUT = OUT
    done = ch2_art.final_names() | ch2_art.kept_names()
    for name in JOBS:
        if only not in name:
            continue
        if name in done:
            print(f"{name}: 跳过（已经有正式图）")
        else:
            stand_in(name)
    total = sum(f.stat().st_size for f in OUT.glob("*.webp"))
    print(f"一共 {len(list(OUT.glob('*.webp')))} 张，{total / 1024:.0f}KB")


if __name__ == "__main__":
    main()
