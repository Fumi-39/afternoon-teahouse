"""
第二章的河：把一整张河景切成三层，把两条船缩到游戏里的大小，再算出船在水里的倒影。
由 tools/ch2_art.py 调用（river、boats 两个命令），这里只管算图，不存文件。

为什么要切层：船从桥洞里划出来，一直划到埠头，要在栏杆、埠头的后面、桥洞的前面，所以栏杆和楼梯得单独一层。
后景和楼梯跟着屏幕右边走，栏杆和埠头跟着左边走；两层栏杆在楼梯口那根大柱子左边一格的正中间接起来
（接在哪里由 src/scenes/day/riverPlace.ts 算），屏幕多宽都对得上。

切法写在 STYLE.md「河的切法」。坐标都是原图 e1-3_river_empty_v1.png（2172×724）的像素；
缩放 S = 1864/2172，整幅往上挪 12：画面里的 y = 原图 y × S − 12（和 Fumi 看过说没问题的样张一样）。
"""
from __future__ import annotations

import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage

sys.path.insert(0, str(Path(__file__).resolve().parent))
import style_draft as sd  # noqa: E402

INBOX = sd.ROOT / "art_inbox"
RIVER_SRC = "e1-3_river_empty_v1.png"
AW, AH = 2172, 724
S = 1864 / AW
UP = 12  # 整幅往上挪多少（画面像素）

# ---------------- 遮罩用的形状 ----------------


def _post(l: float, r: float, bl: float, br: float) -> list[list[tuple[float, float]]]:
    """一根望柱：l..r 柱身外沿，bl..br 两边的小托"""
    return [
        [(l, 401), (l + 2, 396), (l + 8, 393.5), (r - 8, 393.5), (r - 2, 396), (r, 401), (r, 409), (r - 4, 413.5), (r - 1, 417), (r, 421),
         (r, 463), (r + 2, 466), (r + 2, 479), (l - 2, 479), (l - 2, 466), (l, 463), (l, 421), (l + 1, 417), (l + 4, 413.5), (l, 409)],
        [(bl, 437), (br, 437), (br, 462), (bl, 462)],
    ]


# 近处的石头和木桩，连深色描边一起
NEAR = [
    # 横栏、地栿
    [(-5, 419.5), (100, 419.5), (100, 438.5), (-5, 438.5)],
    [(-5, 458.5), (100, 458.5), (100, 480), (-5, 480)],
    [(410, 419.5), (1900, 419.5), (1900, 438.5), (410, 438.5)],
    [(410, 458), (1900, 458), (1900, 480), (410, 480)],
    # 石板街
    [(-5, 477), (2180, 477), (2180, 730), (-5, 730)],
    # 埠头的台面
    [(141, 463), (150, 458), (163, 452), (180, 444), (196, 440), (339, 440), (374, 465), (376, 480), (141, 480)],
    # 两根系船的木桩、绳子
    [(178, 401), (181, 398), (190, 396.5), (200, 398), (204, 401), (204, 411), (207, 415), (207, 422), (204, 427), (204, 449), (200, 451), (182, 451),
     (178, 448), (178, 427), (173.5, 421), (174, 415), (178, 411)],
    [(174, 425), (179, 427), (174, 438), (168, 449), (163, 457), (156, 455.5), (164, 446), (170, 434)],
    [(180, 441), (196, 428), (198, 431), (190, 441), (180, 449), (166, 457), (160, 456), (168, 449)],
    [(310.5, 408), (313, 405), (322, 404), (332, 405), (335.5, 408), (335.5, 420), (336.5, 423), (335.5, 426), (335.5, 447), (330, 450), (315, 450),
     (311, 447), (311, 426), (310, 423), (311, 420)],
    # 楼梯口的大柱子
    [(1889, 353), (1892, 347), (1930, 345.5), (1936, 352), (1936, 366), (1932, 372), (1936, 377), (1937, 480), (1889, 480), (1889, 377), (1893, 372), (1889, 366)],
    [(1879, 437), (1892, 437), (1892, 463), (1879, 463)],
]
for _p in [(96, 139, 88, 100), (376, 417, 396, 424), (611, 651, 601.5, 658), (891.5, 932, 884, 941), (1180, 1220, 1173, 1229),
           (1472, 1513, 1464.5, 1522), (1767, 1809, 1759, 1817)]:
    NEAR += _post(*_p)

# 楼梯口的大柱子、扶手和整片楼梯
STAIR = [(1889, 480), (1889, 377), (1893, 372), (1889, 366), (1889, 353), (1892, 347), (1930, 345.5), (1935, 347), (1963, 317),
         (1964, 311), (1963, 306), (1963, 291), (1966, 286), (1992, 286), (1995, 290), (2036, 238), (2039, 222), (2036.5, 218), (2036.5, 207),
         (2040, 203.5), (2063, 203.5), (2067, 207), (2180, 207), (2180, 480)]

RAIL_END = 1874  # 栏杆那层到这里为止（右边就是大柱子的小托）
STAIR_L = 1500  # 楼梯那层连左边这一段栏杆也带上，两层才有地方接
CUT_L = 1530  # 楼梯那层从这一列开始存
WATER_TOP = 392  # 近处的东西最高到这一行
WATER_END = 477  # 水面到这一行为止，往下是石板街
EXT = 640  # 左边镜像接出去多少（最宽的屏幕 2408 要 544/S = 634）
PERIOD = 876  # 栏杆往右接长：望柱 912 → 1788，三格一循环
LOOP_AT = 1758  # 从这一列开始循环
RAIL_W = 2634  # 接长以后多宽（最宽的屏幕上够接到楼梯）
RAIL_Y = (385, 486)  # 栏杆那层存哪几行
STAIR_Y = (198, 486)  # 楼梯那层存哪几行
WIDEST = 2408  # 最宽的屏幕
LINE = np.array([84, 56, 36], np.float32)  # 石头描边的深茶褐


def _mask(polys: list, k: int = 4) -> np.ndarray:
    m = Image.new("L", (AW * k, AH * k), 0)
    d = ImageDraw.Draw(m)
    for p in polys:
        d.polygon([(x * k, y * k) for x, y in p], fill=255)
    return np.asarray(m.resize((AW, AH), Image.BOX)).astype(np.float32) / 255


def _near_mask(rgb: np.ndarray) -> np.ndarray:
    """形状往外放宽两格，把石头外面那圈深色描边也包进来；这两格里只认暗的（描边），金色的倒影不要"""
    solid = _mask(NEAR) > 0.5
    wide = ndimage.binary_dilation(solid, iterations=2)
    lum = rgb.astype(np.float32) @ np.array([0.299, 0.587, 0.114], np.float32)
    dark = np.clip((108 - lum) / 40, 0, 1)
    a = np.where(solid, 1.0, np.where(wide, dark, 0.0)).astype(np.float32)
    a[a < 0.08] = 0
    a[480:] = 0
    return a


def _shrink(img: Image.Image) -> Image.Image:
    size = (round(img.width * S), round(img.height * S))
    if img.mode == "RGB":
        return img.resize(size, Image.LANCZOS)
    return img.convert("RGBa").resize(size, Image.LANCZOS).convert("RGBA")


def _rgba(rgb: np.ndarray, a: np.ndarray) -> Image.Image:
    return Image.fromarray(np.dstack([np.clip(rgb, 0, 255), np.clip(a, 0, 1) * 255]).astype(np.uint8), "RGBA")


def river() -> dict[str, Image.Image]:
    """切成 river_back（不透明，2408 宽）、river_rail（栏杆和埠头）、river_stairs（楼梯和它左边一格栏杆）"""
    src = np.array(Image.open(INBOX / RIVER_SRC).convert("RGB"))
    if src.shape[:2] != (AH, AW):
        raise SystemExit(f"{RIVER_SRC} 的大小变了（{src.shape[1]}×{src.shape[0]}），切层的坐标要重新量")
    g = sd.warm_grade(src.astype(np.float32))
    near = _near_mask(src)
    yy, xx = np.mgrid[0:AH, 0:AW].astype(np.float32)
    stair = _mask([STAIR])
    front = np.maximum(near * (xx >= STAIR_L), stair)
    rail = near * (xx < RAIL_END)

    # 后景：把近处的东西擦掉，补成水（上面那段水上下翻过来，倒影的光柱接得上）
    hole = np.clip(ndimage.grey_dilation(np.maximum(rail, front * (xx < 1950)), size=(7, 7)), 0, 1)
    hole[:WATER_TOP] = 0
    ys = np.where(yy > WATER_TOP + 1, WATER_TOP + 1 - (yy - WATER_TOP - 1) * 0.86, yy)
    fill = np.dstack([ndimage.map_coordinates(g[..., c], [ys, xx], order=1, mode="nearest") for c in range(3)])
    # 贴着石头的那一圈（石头不挪开时也露得出来）用旁边真的河水抹过来，免得沿着石头冒出一圈金点
    ok = 1 - (hole > 0.02).astype(np.float32)
    ok[WATER_END:] = 0
    w0 = ndimage.gaussian_filter(ok, (1.5, 5))
    side = np.dstack([ndimage.gaussian_filter(g[..., c] * ok, (1.5, 5)) for c in range(3)]) / np.maximum(w0, 1e-4)[..., None]
    depth = ndimage.distance_transform_edt(hole > 0.02)
    t = (np.clip((7 - depth) / 4, 0, 1) * np.clip(w0 / 0.02, 0, 1))[..., None]
    fill = fill * (1 - t) + side * t
    k = np.maximum(ndimage.gaussian_filter(hole, 1.6), hole)[..., None]
    back = g * (1 - k) + fill * k
    back[WATER_END:] = g[WATER_END:]
    # 楼梯那边照原样（楼梯和后景一起动，擦掉没有用处）
    back = back * (1 - stair[..., None]) + g * stair[..., None]
    wide = np.concatenate([back[:, 1:EXT + 1][:, ::-1], back], axis=1)  # 左边镜像接出去
    b = _shrink(Image.fromarray(np.clip(wide, 0, 255).astype(np.uint8)))
    full = b.crop((b.width - 1864, 0, b.width, b.height))
    b = b.crop((b.width - WIDEST, UP, b.width, b.height))  # 最上面 12 行游戏里在屏幕外，不要

    def edged(a: np.ndarray) -> np.ndarray:
        """半透明的边就是描边：直接用描边的深茶褐，挪到别处不会带一圈绿"""
        return np.where(((a > 0) & (a < 0.98))[..., None], LINE, g)

    idx = np.arange(RAIL_W)
    idx = np.where(idx < LOOP_AT, idx, idx - PERIOD)
    r = _shrink(_rgba(edged(rail)[:, idx], rail[:, idx]))
    r = r.crop((0, round(RAIL_Y[0] * S), r.width, round(RAIL_Y[1] * S)))
    s = _shrink(_rgba(np.where((stair > 0.5)[..., None], g, edged(front)), front))
    s = s.crop((round(CUT_L * S), round(STAIR_Y[0] * S), s.width, round(STAIR_Y[1] * S)))

    # 自己检查：原样叠回去应该和没切的一样
    chk = full.convert("RGBA")
    cut = round(CUT_L * S)
    chk.alpha_composite(r.crop((0, 0, cut, r.height)), (0, round(RAIL_Y[0] * S)))
    chk.alpha_composite(s, (cut, round(STAIR_Y[0] * S)))
    ref = _shrink(Image.fromarray(g.astype(np.uint8)))
    d = np.abs(np.asarray(chk.convert("RGB")).astype(int) - np.asarray(ref).astype(int)).max(axis=2)
    print(f"三层叠回去和没切的比：差超过 12 的像素 {int((d > 12).sum())} 个（一共 {d.size} 个），差最多 {int(d.max())}")
    print(f"放在画面里：river_rail 的 y {round(RAIL_Y[0] * S) - UP}；river_stairs 在 river_back 原图第 0 列往右 {cut}、y {round(STAIR_Y[0] * S) - UP}")
    return {"river_back": b, "river_rail": r, "river_stairs": s}


# ---------------- 船 ----------------

BOAT_LEN = 256  # 船身（不算桨）在图里多长
BOAT_OUTLINE = 1.2
BOATS = {
    # hull：船身左右（不算桨）；wl：吃水线在原图里多高；flag：剪旗的框（横、竖），杆子以外（pole 往右）只留 cloth 以上
    "a": {"src": "e1-4a_boat_red_v2.png", "hull": (208, 1812), "wl": 598, "flag": (322, 200, 545, 420), "pole": 366, "cloth": 335},
    "b": {"src": "e1-4b_boat_blue_v2.png", "hull": (201, 1838), "wl": 596, "flag": (282, 172, 455, 400), "pole": 325, "cloth": 338},
}
# 船伯换张老一点的脸（E2-55）：只取人这一块（左、上、右、下），别的地方全用原图。
# 右下角（OLD_MAN_CORNER 往右往下）是橹和船尾，也用原图：斗笠的右边比腿往右伸得多，所以框要宽、右下角要挖掉
OLD_MAN = (1425, 48, 1768, 508)
OLD_MAN_CORNER = (1672, 348)
FLAG_BOX = (58, 84)
WATER_SIZE = (376, 60)
WATER_ORIGIN = (188, 12)  # 船身正中、吃水线在倒影图里的位置


def main_shape(img: Image.Image) -> Image.Image:
    """只留最大的一整块，透明度 16 以下的归零：去掉四周的碎点"""
    a = np.array(img.convert("RGBA"))
    al = a[..., 3]
    lab, n = ndimage.label(al >= 16, structure=np.ones((3, 3)))
    big = 1 + int(np.argmax(ndimage.sum(np.ones_like(al), lab, range(1, n + 1))))
    a[..., 3] = np.where(lab == big, al, 0)
    a[a[..., 3] == 0] = 0  # 透明的地方颜色也清掉，缩小时不会渗出红边
    return Image.fromarray(a, "RGBA")


def with_old_man(old: Image.Image, new: Image.Image) -> Image.Image:
    """E2-55：模型照原图改出来的船，除了人以外的地方多少会挪一点点。所以只把人那一块拼回原图。
    拼之前先看船沿、篷子有没有挪位：在人的左边、下边各取一块，找对得最齐的平移，挪超过 6 像素就不拼，叫人来看"""
    a, b = np.asarray(old.convert("RGBA")).astype(np.float32), np.asarray(new.convert("RGBA").resize(old.size, Image.LANCZOS)).astype(np.float32)
    x0, y0, x1, y1 = OLD_MAN
    ref = [(x0 - 330, 250, x0 - 20, 560), (x0 - 120, y1 + 12, x1 + 2, y1 + 82)]  # 篷子的右半边；人脚下的船沿

    def cost(dx: int, dy: int) -> float:
        return sum(float(np.abs(a[t:d, l:r, :3] - b[t + dy:d + dy, l + dx:r + dx, :3]).mean()) for l, t, r, d in ref)

    best = min(((dx, dy) for dx in range(-14, 15) for dy in range(-14, 15)), key=lambda q: cost(*q))
    print(f"船伯那张和原图比：挪了（{best[0]}，{best[1]}）像素，对齐以后平均差 {cost(*best) / len(ref):.1f}")
    if max(abs(best[0]), abs(best[1])) > 6:
        print("挪得太多，不拼（还用原来的船）：先看看这张能不能用")
        return old
    b = np.roll(b, (-best[1], -best[0]), axis=(0, 1))
    # 人的框：四边淡入淡出 6 像素；右下角用原图
    yy, xx = np.mgrid[0:a.shape[0], 0:a.shape[1]].astype(np.float32)
    inside = np.minimum.reduce([xx - x0, x1 - xx, yy - y0, y1 - yy])
    corner = np.clip(np.minimum(xx - OLD_MAN_CORNER[0], yy - OLD_MAN_CORNER[1]) / 6, 0, 1)
    k = np.clip(inside / 6, 0, 1) * (1 - corner)
    pa, pb = a[..., 3] / 255, b[..., 3] / 255
    al = pa * (1 - k) + pb * k
    rgb = (a[..., :3] * (pa * (1 - k))[..., None] + b[..., :3] * (pb * k)[..., None]) / np.maximum(al, 1e-4)[..., None]
    return _rgba(rgb, al)


def boat_source(which: str, old_man: Path | None = None) -> Image.Image:
    img = Image.open(INBOX / BOATS[which]["src"])
    img.load()
    if which == "a" and old_man is not None:
        img = with_old_man(img, Image.open(old_man))
    return main_shape(img)


def _wave(xx: np.ndarray, cx: float, wy: float) -> np.ndarray:
    """吃水线：中间比两头低一点点（稍微从上往下看），再带一点小起伏"""
    t = (xx - cx) / (BOAT_LEN / 2)
    return wy + 1.6 * (1 - np.clip(np.abs(t), 0, 1.2) ** 2) + 0.5 * np.sin(xx * 0.23) + 0.35 * np.sin(xx * 0.61 + 1)


def boat(which: str, old_man: Path | None = None) -> tuple[Image.Image, Image.Image, tuple[float, float]]:
    """返回（船，水里的倒影，船的原点）。原点 = 船身正中、吃水线，在船图里的像素；倒影图里同一个点在 WATER_ORIGIN。
    船水下那截淡掉了，倒影图里有倒影、贴着船身的一道暗影和几道浅色水纹：两张按原点叠在一起，船才像泡在水里"""
    b = BOATS[which]
    s = BOAT_LEN / (b["hull"][1] - b["hull"][0])
    img = sd.stylize(boat_source(which, old_man), False)
    small = sd.sharpen(img.convert("RGBa").resize((round(img.width * s), round(img.height * s)), Image.LANCZOS).convert("RGBA"))
    big = sd.add_outline(small, BOAT_OUTLINE, True)
    pad = (big.width - small.width) // 2
    ox, oy = (b["hull"][0] + b["hull"][1]) / 2 * s + pad, b["wl"] * s + pad

    # 船：吃水线往下 2 格里淡掉。线放低 0.8，船跟着浪往上浮一点时，船身和水之间不会露出缝
    a = np.asarray(big).astype(np.float32)
    yy, xx = np.mgrid[0:big.height, 0:big.width].astype(np.float32)
    shown = a.copy()
    shown[..., 3] *= np.clip((_wave(xx, ox, oy) + 0.8 - yy) / 1.6 + 0.5, 0, 1)
    ship = Image.fromarray(np.clip(shown, 0, 255).astype(np.uint8), "RGBA")

    # 倒影：在一块够大的画布上算，最后剪成 WATER_SIZE
    W, H = WATER_SIZE[0], 200
    cx, wy = WATER_ORIGIN[0], 140
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    # 把船放进这块画布（原点的小数部分用插值对准）
    pre = a[..., :3] * a[..., 3:] / 255
    at = [yy - wy + oy, xx - cx + ox]
    al = ndimage.map_coordinates(a[..., 3] / 255, at, order=1)
    pre = np.dstack([ndimage.map_coordinates(pre[..., i], at, order=1) for i in range(3)])
    line = _wave(xx, cx, wy)
    depth = yy - line

    rgb = np.zeros((H, W, 3), np.float32)  # 预乘过透明度的颜色
    out = np.zeros((H, W), np.float32)

    def over(color: np.ndarray, k: np.ndarray) -> None:
        nonlocal rgb, out
        rgb = rgb * (1 - k[..., None]) + color * k[..., None]
        out = out * (1 - k) + k

    # 1 倒影：上下翻过来，左右抖一抖，越往下越淡，混进河水的绿色
    jitter = 2.2 * np.sin(depth * 1.15 + 0.4) + 1.2 * np.sin(depth * 2.3 + xx * 0.02)
    sy, sx = np.clip(2 * line - yy, 0, H - 1), np.clip(xx + jitter, 0, W - 1)
    ra = ndimage.map_coordinates(al, [sy, sx], order=1)
    rc = np.dstack([ndimage.map_coordinates(pre[..., i], [sy, sx], order=1) for i in range(3)]) / np.maximum(ra, 1e-3)[..., None]
    rc = rc * 0.52 + np.array([96, 118, 92], np.float32) * 0.48
    k = np.where(depth > 0, np.clip(1 - depth / 34, 0, 1) ** 1.2, 0) * (0.72 + 0.2 * np.sin(depth * 1.9 + xx * 0.05))
    over(rc, np.clip(k, 0, 1) * ra * 0.62)
    # 2 贴着船身一道暗影（只在船真的碰到水的地方）
    touch = ndimage.gaussian_filter1d(ndimage.uniform_filter1d(al[wy], 5), 3)
    over(np.array([52, 66, 50], np.float32), np.exp(-(((yy - line - 1.4) / 1.5) ** 2)) * touch[None, :] * 0.55)
    # 3 外面几道浅色的水纹，断断续续的
    rng = np.random.default_rng(5)
    left, right = np.nonzero(touch > 0.4)[0][[0, -1]]
    for off, amp, spread in [(3.4, 0.62, 6), (6.6, 0.42, 14), (10.4, 0.28, 20)]:
        n = ndimage.gaussian_filter1d(rng.standard_normal(W), 7)
        n = np.clip(n / n.std() * 0.7 + 0.45, 0, 1)
        edge = np.clip((np.arange(W) - (left - spread)) / 14, 0, 1) * np.clip(((right + spread) - np.arange(W)) / 14, 0, 1)
        y1 = line + off + 0.6 * np.sin(xx * 0.17 + off)
        over(np.array([214, 224, 190], np.float32), np.exp(-(((yy - y1) / 0.8) ** 2)) * (n * edge)[None, :] * amp)
    water = _rgba(rgb / np.maximum(out, 1e-4)[..., None], out)
    top = wy - WATER_ORIGIN[1]
    return ship, water.crop((0, top, W, top + WATER_SIZE[1])), (ox, oy)


def flag(which: str) -> Image.Image:
    """牌上的小旗：从船的原图上剪，和船头那面是同一面（玩家才对得上）"""
    b = BOATS[which]
    x0, y0, x1, y1 = b["flag"]
    arr = np.asarray(main_shape(Image.open(INBOX / b["src"]))).copy()
    yy, xx = np.mgrid[0:arr.shape[0], 0:arr.shape[1]]
    arr[(xx >= b["pole"]) & (yy >= b["cloth"])] = 0
    cut = main_shape(Image.fromarray(arr[y0:y1, x0:x1], "RGBA"))
    cut = cut.crop(cut.getchannel("A").point(lambda v: 255 if v > 8 else 0).getbbox())
    pad = 2 * (int(np.ceil(BOAT_OUTLINE)) + 2)
    small = sd.sharpen(sd.fit_box(sd.stylize(cut, False), (FLAG_BOX[0] - pad, FLAG_BOX[1] - pad)))
    return sd.add_outline(small, BOAT_OUTLINE, True)
