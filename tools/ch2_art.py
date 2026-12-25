"""
第二章的图：把 art_inbox/ 里挑中的原图处理好，放进 src/assets/later/ch2/（文件名就是贴图名，游戏直接用）。

最要紧的是下面的 PICKS：挑中哪一张，就填它的号（例如 "e2-20": 1 就是 e2-20_canister_bean_v1.png），再跑一遍。
还没挑中的（None）先放临时图（tools/ch2_placeholder.py 画的），大小、锚点和正式图一样，换图时代码不用改。
原图还没画好的不会报错：跳过，最后说一声少了哪几张；那几个名字留着临时图。
第一章的图不归这里管（tools/day1_art.py），这里一张也不碰；art_inbox/、art_ref/ 里的原图只读。

用法：python tools/ch2_art.py                 # 全部重做：挑中的出正式图，没挑中的出临时图
      python tools/ch2_art.py river boats     # 只做这几组（river、sky、map、boats、fx、pavilion、items、decor、people、story）；没挑中的跳过
      python tools/ch2_art.py stand-in        # 只补临时图（已经有正式图的不动）
      python tools/ch2_art.py measure         # 量一量：换了图以后，代码里要跟着改的数
      python tools/ch2_art.py list            # 每个号现在用的哪一张，哪些还是临时图
      试一张、不动游戏里的图：python tools/ch2_art.py items --pick e2-20=2 --out F:/teahouse-tools/scratch/试

放进游戏的每张成品，是用哪几个号做的、文件的指纹，记在 tools/ch2_made.json（tests/save/pickPage.test.ts 会核对）：
只改了 PICKS、忘了重跑的，对照页的红框就和游戏里的不是同一张。
"""
from __future__ import annotations

import argparse
import hashlib
import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageChops, ImageDraw
from scipy import ndimage

sys.path.insert(0, str(Path(__file__).resolve().parent))
import ch2_map as cm  # noqa: E402
import ch2_river as rv  # noqa: E402
import ch2_sky as sky  # noqa: E402
import day1_art as d1  # noqa: E402  只借用里面的做法；它往哪里存，下面 main 里改掉
import style_draft as sd  # noqa: E402

ROOT = sd.ROOT
INBOX = ROOT / "art_inbox"
REF = ROOT / "art_ref"
OUT = ROOT / "src" / "assets" / "later" / "ch2"
REVIEW = ROOT / "art_processed" / "_review" / "ch2"
MADE = ROOT / "tools" / "ch2_made.json"

# ---------------- 挑中的号（小克填） ----------------
# 改图的几样是照着另一张改的，那一张要先挑好：e2-7 照 e2-6，e2-27 照 e2-26，e2-53、e2-54 照 e2-41
PICKS: dict[str, int | None] = {
    # 亭子、船牌、担子
    "e2-2": 1,
    "e2-3": 1,
    "e2-4": 2,
    "e2-5": 1,
    "e2-6": 2,
    "e2-7": 1,
    "e2-8": 2,
    "e2-9": 1,
    "e2-10": 1,
    "e2-11": 2,
    "e2-12": 1,
    "e2-13": 1,
    # 台面上的
    "e2-20": 2,
    "e2-21": 2,
    "e2-22": 2,
    "e2-23": 2,
    "e2-24": 1,
    "e2-25": 1,
    "e2-26": 1,
    "e2-27": 2,
    "e2-28": 1,
    # 人
    "e2-40": 1,
    "e2-41": 3,
    "e2-42": 1,
    "e2-43": 1,
    "e2-44": 1,
    "e2-45": 1,
    "e2-46": 1,
    "e2-47": 2,
    "e2-48": 2,
    "e2-49": 1,
    "e2-50": 1,
    "e2-51": 2,
    "e2-52": 2,
    "e2-53": 4,  # 换号要跟着改 AzhouView.ts 的 HAND（提篮从他手里飞出去的位置和大小）
    "e2-54": 3,
    "e2-55": 2,
    "e2-56": 1,
    # 后四天（2026-12-24 小克先挑的，Fumi 2026-12-25 看过；为什么挑它见 ART_LOG.md 的「卡 E3 第一批」）
    # 小铺和亭子里的、空船、地图。e3-7 照 e2-55 改的；e3-8 换号要跟着改 ch2_map.py 的 SPOTS、src/data/ch2/map.ts 的印章
    "e3-1": 3,  # v1、v2 画成了整座亭子，只能在 v3、v4 里换
    "e3-2": 3,
    "e3-3": 2,
    "e3-4": 2,
    "e3-5": 1,
    "e3-6": 1,
    "e3-7": 1,
    "e3-8": 8,
    "e3-9": 1,  # 照 e2-22 的 2 号改的
    # 人。画画姑娘用 1 号（Fumi 2026-12-25 定的），动作都照 1 号画的
    "e3-20": 1,
    "e3-21": 1,
    "e3-22": 1,
    "e3-23": 1,
    "e3-24": 1,
    "e3-25": 4,  # 重画的（2026-12-25），4 号是三张单张拼成一排的
    "e3-26": 2,  # 这两样 Fumi 换的（2026-12-25）
    "e3-27": 2,
    "e3-28": 2,
    "e3-29": 2,
    "e3-30": 1,
    "e3-31": 1,
    "e3-32": 2,
    "e3-33": 2,
    # e3-35 一个号里画了两种样子，各挑一张：a 蹲着扇火（v1、v2），b 看着火（v3、v4）
    "e3-35a": 2,
    "e3-35b": 3,
    "e3-36": 1,
    # 剧情插图
    "e3-60": 14,  # 重画的（2026-12-25）：5 号的画面，两个人的头放平（13 号），再补上竹帘、壶嘴，改好凳子腿和桥洞
    "e3-61": 4,
    "e3-62": 3,
    "e3-63": 2,
    "e3-64": 3,
    "e3-65": 2,
    "e3-66": 4,  # 重画的（2026-12-25）：只把三个人的头放平
}

# 每个号的原图叫什么（后面接 _v几.png）
FILES = {
    "e2-2": "eave_inside", "e2-3": "pillar", "e2-4": "blind_rolled", "e2-5": "blind_down", "e2-6": "boat_card", "e2-7": "boat_card_basket",
    "e2-8": "basket_cloth", "e2-9": "shoulder_load", "e2-10": "card_rack", "e2-11": "floor_edge", "e2-12": "tallow_leaves", "e2-13": "eave_bell",
    "e2-20": "canister_bean", "e2-21": "bean_tea_pair", "e2-22": "ginger_tea", "e2-23": "clay_pot", "e2-24": "dingsheng",
    "e2-25": "steamer_dingsheng", "e2-26": "lotus_plain", "e2-27": "lotus_honey", "e2-28": "lotus_board",
    "e2-40": "porter_wait", "e2-41": "azhou_wait", "e2-42": "boatman_wait", "e2-43": "porter_walk", "e2-44": "porter_happy", "e2-45": "porter_impatient",
    "e2-46": "porter_angry", "e2-47": "porter_sit", "e2-48": "student_sweater_walk", "e2-49": "student_sweater_happy",
    "e2-50": "student_sweater_impatient", "e2-51": "student_sweater_angry", "e2-52": "student_sweater_sit", "e2-53": "azhou_basket",
"e2-54": "azhou_wave", "e2-55": "boat_red_old", "e2-56": "porter_carry",
    "e3-1": "valance", "e3-2": "reed_urn", "e3-3": "wind_lamp", "e3-4": "dock_bench", "e3-5": "warm_cover", "e3-6": "good_charcoal",
    "e3-7": "boat_red_empty", "e3-8": "map2", "e3-9": "ginger_tea_empty",
    "e3-20": "painter_wait", "e3-21": "painter_walk", "e3-22": "painter_happy", "e3-23": "painter_impatient", "e3-24": "painter_angry", "e3-25": "painter_sit",
    "e3-26": "student_coat_walk", "e3-27": "student_coat_happy", "e3-28": "student_coat_impatient", "e3-29": "student_coat_angry", "e3-30": "student_coat_sit",
    "e3-31": "boatman_walk", "e3-32": "boatman_sit", "e3-33": "boatman_happy", "e3-35a": "azhou_fire", "e3-35b": "azhou_fire", "e3-36": "azhou_walk",
    "e3-60": "story_bridge", "e3-61": "story_bell", "e3-62": "story_note", "e3-63": "story_refill", "e3-64": "story_know", "e3-65": "story_bells", "e3-66": "story_lights",
}

# 头顶和脚底在原图的第几行（不写就自动找：最上面、最下面不透明的一行；手举得比头高、扁担比头高时按头顶算）。
# 自动找错了（报出来的数不对）才在这里写：{"e2-54": (头顶, 脚底)}
BODY_ROWS: dict[str, tuple[int, int]] = {}

# 台面上新的几类（大小照 prompts_items.md 的表；框是 pt，导出像素 = ×2，描边另外算）
NEW_KINDS = {
    # 姜枣茶：比茶杯宽。宽要超过高的 1.4 倍，不然点单气泡会把它当成「不扁的」画小（CustomerView.isWideIcon）
    "bowl": {"box_pt": (60, 50), "outline_px": 2.0, "soft_edge": True, "aa": True},
    "clay_pot": {"box_pt": (80, 75), "outline_px": 2.0, "soft_edge": False, "aa": True},
    "board": {"box_pt": (80, 46), "outline_px": 2.0, "soft_edge": False, "aa": True},
}


def stem(no: str) -> str:
    """原图文件名里 _v几 前面那一段（e3-35a、e3-35b 是同一个号的两种样子，文件名里没有 a、b）"""
    return f"{no.rstrip('ab')}_{FILES[no]}"


def pick_path(no: str) -> Path | None:
    """挑中的那张原图；没挑、或者文件还没画好就是 None"""
    n = PICKS[no]
    if n is None:
        return None
    p = INBOX / f"{stem(no)}_v{n}.png"
    return p if p.exists() else None


# ---------------- 小工具 ----------------

def haze(img: Image.Image, name: str) -> int:
    """原图自带的半透明「雾」：离实心的地方 6 像素以外、还看得见的像素有多少（光和倒影本来就是半透明的，不算）"""
    if img.mode != "RGBA" or name.startswith(("fx_", "boat_water")):
        return 0
    al = np.asarray(img)[..., 3]
    return int(((ndimage.distance_transform_edt(al <= 128) > 6) & (al > 8)).sum())


def save(img: Image.Image, name: str, quality: int = 90, note: str = "") -> None:
    if (n := haze(img, name)) > 50:
        note = f"{note}{'；' if note else ''}注意：背后有一片半透明的雾（{n} 像素），原图没画干净，换一张候选"
    p = d1.OUT / f"{name}.webp"
    img.save(p, "WEBP", quality=quality, method=6)
    print(f"{name}: {img.width}×{img.height}，{p.stat().st_size / 1024:.1f}KB{'；' + note if note else ''}")


def review(name: str, src: Path, full: Image.Image, export: Image.Image, kind: str) -> None:
    sd.review_sheet(name, Image.open(src).convert("RGBA"), full, export, src.name, kind).convert("RGB").save(d1.REVIEW / f"{name}.png")


def load(path: Path) -> Image.Image:
    """去背景、去碎点（不裁边）"""
    img = Image.open(path)
    img.load()
    return sd.clean_alpha(sd.cut_out(img)[0])


def box_of(img: Image.Image, th: int = 128) -> tuple[int, int, int, int]:
    return img.getchannel("A").point(lambda v: 255 if v > th else 0).getbbox()


def resized(img: Image.Image, w: int, h: int) -> Image.Image:
    return img.convert("RGBa").resize((max(1, w), max(1, h)), Image.LANCZOS).convert("RGBA")


def pieces(img: Image.Image, xs: list[tuple[float, float]], ys: list[tuple[float, float]]) -> Image.Image:
    """分段缩放：xs、ys 是（原图的位置，导出的位置），两两之间匀着缩。
    用在「两头不变形、中间拉长」「立柱拉长、层板不拉」这种地方；分段的地方要选在颜色平、没有斜线的位置"""
    dst_w, dst_h = round(xs[-1][1]), round(ys[-1][1])
    pre = img.convert("RGBa")
    cols = Image.new("RGBa", (dst_w, img.height))
    for (s0, d0), (s1, d1_) in zip(xs, xs[1:]):
        a, b = round(d0), round(d1_)
        if b > a:
            cols.paste(pre.resize((b - a, img.height), Image.LANCZOS, box=(s0, 0, s1, img.height)), (a, 0))
    out = Image.new("RGBa", (dst_w, dst_h))
    for (s0, d0), (s1, d1_) in zip(ys, ys[1:]):
        a, b = round(d0), round(d1_)
        if b > a:
            out.paste(cols.resize((dst_w, b - a), Image.LANCZOS, box=(0, s0, dst_w, s1)), (0, a))
    return out.convert("RGBA")


def outlined(img: Image.Image, px: float) -> Image.Image:
    """加一圈平滑的描边，四边正好各多出 px（不留空白）：锚点写死的东西用这个"""
    big = sd.add_outline(img, px, True)
    pad = int(np.ceil(px)) + 2
    cut = pad - int(np.ceil(px))
    return big.crop((cut, cut, big.width - cut, big.height - cut))


def finish(img: Image.Image, px: float = 0) -> Image.Image:
    small = sd.sharpen(img)
    return outlined(small, px) if px else small


def lum(img: Image.Image) -> np.ndarray:
    return np.asarray(img.convert("RGB")).astype(np.float32) @ np.array([0.299, 0.587, 0.114], np.float32)


# ---------------- 效果 ----------------

def fx_mist() -> Image.Image:
    """河面上的薄雾：白色，一团一团横着拉长，四边都淡到完全透明（1024×160）"""
    w, h = 1024, 160
    rng = np.random.default_rng(23)
    n = np.zeros((h, w), np.float32)
    for sy, sx, k in ((26, 120, 1.0), (13, 60, 0.6), (6, 30, 0.28)):
        layer = ndimage.gaussian_filter(rng.standard_normal((h, w)), (sy, sx), mode="wrap").astype(np.float32)
        n += layer / layer.std() * k
    n = (n - n.min()) / (n.max() - n.min())
    body = np.clip((n - 0.22) / 0.62, 0, 1) ** 1.15
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)

    def soft(d: np.ndarray, reach: float) -> np.ndarray:
        t = np.clip(d / reach, 0, 1)
        return t * t * (3 - 2 * t)

    edge = soft(np.minimum(yy, h - 1 - yy), 62) * soft(np.minimum(xx, w - 1 - xx), 210)
    a = body * edge * 235
    return Image.fromarray(np.dstack([np.full((h, w, 3), 255, np.uint8), np.clip(a, 0, 255).astype(np.uint8)]), "RGBA")


def fx_noon() -> Image.Image:
    """正午的光：几道斜斜的光带从檐口落下来，越往下越淡（1024×300，暖白）。用加亮的方式叠上去"""
    w, h = 1024, 300
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    u = xx - yy * 0.62 - 40  # 斜着的坐标：光从左上往右下
    a = np.zeros((h, w), np.float32)
    for c, half, k in ((70, 46, 0.9), (196, 24, 0.55), (300, 66, 1.0), (452, 30, 0.6), (560, 52, 0.85), (690, 22, 0.45), (770, 40, 0.7)):
        spread = half * (1 + yy / h * 0.55)  # 往下慢慢散开
        a += k * np.exp(-(((u - c - yy * 0.06) / spread) ** 2) * 2.2)
    down = 1 - yy / h
    edge = np.clip(np.minimum(xx, w - 1 - xx) / 90, 0, 1)
    a = np.clip(a, 0, 1.15) * down ** 1.25 * edge * edge * (3 - 2 * edge) * 200
    rgb = np.empty((h, w, 3), np.uint8)
    rgb[:] = (255, 240, 200)
    return Image.fromarray(np.dstack([rgb, np.clip(a, 0, 255).astype(np.uint8)]), "RGBA")


# ---------------- 亭子 ----------------

EAVE = {"w": 2560, "rafter": 16, "beam": 54, "h": 78, "scale": 0.30}


def _beam(img: Image.Image) -> tuple[int, int]:
    """横梁的上沿、下沿在哪一行：都是一条横着贯穿整张图的深色线（整行连最亮的地方都暗下来）。
    上面那条在整个高度的三到五成，下面那条在七到九成"""
    _, y0, _, y1 = box_of(img)
    p = np.percentile(lum(img), 90, axis=1)
    drop = ndimage.maximum_filter1d(p, 13) - p
    h = y1 - y0
    a = y0 + int(h * 0.3)
    top = a + int(np.argmax(drop[a: y0 + int(h * 0.52)]))
    b = y0 + int(h * 0.7)
    bottom = b + int(np.argmax(drop[b: y0 + int(h * 0.92)]))
    if drop[top] < 20 or drop[bottom] < 20:
        raise SystemExit(f"e2-2：没认准横梁的上下两条线（{top}、{bottom}），对着原图手写")
    return top - 1, bottom + 2


def eave() -> None:
    """檐口：找到横梁的上沿、下沿，三段各缩到该有的高度；切整数根椽子的一段横着重复铺"""
    path = pick_path("e2-2")
    img = load(path)
    x0, top, x1, bottom = box_of(img)
    full = sd.stylize(img, False)
    beam_top, beam_bottom = _beam(img)
    # 椽子隔多远：椽子那一段每列的明暗，和自己错开比，最像的那个距离
    prof = lum(img)[top + 20:beam_top - 8].mean(0)
    prof = prof - ndimage.uniform_filter1d(prof, 301)
    score = {p: float((prof[x0:x1 - p] * prof[x0 + p:x1]).mean()) for p in range(110, 320)}
    pitch0 = max(score, key=score.get)
    # 切哪一段：整数根椽子，头和尾要接得上。原图里椽子、瓦隔得不是一样匀，所以挨个试，找头尾最像的那一段
    fade = 26
    arr = np.asarray(full.convert("RGBa")).astype(np.float32)
    look = arr[beam_top - 50: bottom + 4: 2]
    n0 = (x1 - x0 - fade - 8) // pitch0
    best = (1e9, 0, 0)
    for n in range(max(3, n0 - 3), n0 + 1):
        for seg in range(round(n * pitch0) - 16, round(n * pitch0) + 17, 2):
            for start in range(x0 + 4, x1 - seg - fade - 3, 6):
                d = float(np.abs(look[:, start:start + fade:3] - look[:, start + seg:start + seg + fade:3]).mean())
                best = min(best, (d, start, seg))
    _, start, seg = best
    piece = arr[:, start:start + seg].copy()
    t = (np.arange(fade) / max(1, fade))[None, :, None]
    piece[:, :fade] = arr[:, start + seg:start + seg + fade] * (1 - t) + piece[:, :fade] * t
    s = EAVE["scale"]
    keep = EAVE["rafter"] / s  # 椽子只要贴着横梁的这么多行（按原来的比例，不压扁）
    cell = round(seg * s)
    tile = pieces(Image.fromarray(np.clip(piece, 0, 255).astype(np.uint8), "RGBa").convert("RGBA"), [(0, 0), (seg, cell)],
                  [(beam_top - keep, 0), (beam_top, EAVE["rafter"]), (beam_bottom, EAVE["beam"]), (bottom, EAVE["h"])])
    tile = sd.sharpen(tile)
    out = Image.new("RGBA", (EAVE["w"], EAVE["h"]))
    x = 0
    while x < EAVE["w"]:
        out.paste(tile, (x, 0))
        x += cell
    # 横梁下沿平不平：一段一段找那条深色线
    L = lum(img)
    line = [int(np.argmin(L[beam_bottom - 14: beam_bottom + 12, c: c + 40].mean(1))) for c in range(x0, x1 - 40, 40)]
    save(out, "pavilion_eave", 84, f"横梁在原图第 {beam_top}～{beam_bottom} 行，{round(seg / pitch0)} 根椽子一段（{cell} 像素）重复铺，头尾差 {best[0]:.1f}；横梁下沿的高低差 {np.ptp(line) * s:.1f} 像素")
    review("pavilion_eave", path, full, out.crop((0, 0, 620, 78)), "檐口")


PILLAR = {"w": 48, "shaft": 32, "h": 472}


def tone(img: Image.Image, gain: tuple[float, float, float], top: int = 0) -> Image.Image:
    """第 top 行往下的颜色按红绿蓝各乘一点：石头和街面、栏杆的石头要是同一种暖色（2026-12-23 量的，石墩、边沿石原来偏粉）"""
    a = np.asarray(img.convert("RGBA")).astype(np.float32)
    a[top:, :, :3] = np.clip(a[top:, :, :3] * np.array(gain, np.float32), 0, 255)
    return Image.fromarray(a.round().astype(np.uint8), "RGBA")


def pillar() -> None:
    """柱子：柱身缩到 32 宽，高了从上面裁、矮了只拉长柱身；石墩缩到 48 宽，不拉"""
    path = pick_path("e2-3")
    img = load(path)
    full = sd.stylize(img, False)
    x0, y0, x1, y1 = box_of(img)
    a = np.asarray(img)[..., 3] > 128
    wide = a.sum(1)
    shaft = float(np.median(wide[y0 + (y1 - y0) // 5: y0 + (y1 - y0) // 2]))
    # 石墩从哪一行开始：往下走，第一次宽出柱身很多的地方
    base = next(y for y in range(y0, y1) if wide[y] > shaft * 1.25)
    mid = np.where(a[y0 + (y1 - y0) // 3])[0]
    s0, s1 = int(mid.min()), int(mid.max()) + 1
    sx = PILLAR["shaft"] / (s1 - s0)
    side = (PILLAR["w"] - PILLAR["shaft"]) / 2
    stone = round((y1 - base) * PILLAR["w"] / (x1 - x0))  # 石墩整个按它自己的宽缩，不变形
    room = PILLAR["h"] - stone
    top = base - room / sx  # 柱身从石墩往上取这么多行
    cap = y0 + 24  # 最上面那条横的描边不要（柱子顶在横梁后面）
    ys = [(max(top, cap), 0), (base, room), (y1, PILLAR["h"])]
    out = finish(pieces(full, [(x0, 0), (s0, side), (s1, PILLAR["w"] - side), (x1, PILLAR["w"])], ys))
    out = tone(out, (1.01, 1.05, 0.95), PILLAR["h"] - stone)
    note = f"石墩 {stone} 高" + (f"；柱身不够长，拉长了 {(top - cap) / (base - cap) * -100:.0f}%" if top < cap else f"；柱身上面裁掉 {top - y0:.0f} 行")
    save(out, "pavilion_pillar", 90, note)
    review("pavilion_pillar", path, full, out, "柱子")


def blind_rolled() -> None:
    """卷起来的竹帘：缩到 36 高，长度照原来的比例。两头各 90 像素里有绳圈，游戏里不拉；只拉中间"""
    path = pick_path("e2-4")
    img = load(path)
    full = sd.stylize(img, False)
    b = box_of(img)
    s = 36 / (b[3] - b[1])
    out = finish(resized(full.crop(b), round((b[2] - b[0]) * s), 36))
    save(out, "pavilion_blind", 90)
    review("pavilion_blind", path, full, out, "竹帘")


def blind_down() -> None:
    path = pick_path("e2-5")
    img = load(path)
    full = sd.stylize(img, False)
    out = finish(resized(full.crop(box_of(img)), 620, 438))
    save(out, "pavilion_blind_down", 88)
    review("pavilion_blind_down", path, full, out, "竹帘")


def floor_edge() -> None:
    """边沿石：找到石缝，切成一块一块（每块左边带一条缝），轮着铺成 2560×30"""
    path = pick_path("e2-11")
    img = load(path)
    full = sd.stylize(img, False)
    x0, y0, x1, y1 = box_of(img)
    band = lum(img)[y0 + (y1 - y0) // 3: y1 - (y1 - y0) // 4].mean(0)
    dark = ndimage.uniform_filter1d(band, 101) - band
    joints: list[int] = []
    for x in np.argsort(-dark):
        if dark[x] < 25 or len(joints) >= 6:
            break
        if all(abs(int(x) - j) > 120 for j in joints) and x0 + 60 < x < x1 - 60:
            joints.append(int(x))
    joints.sort()
    if not joints:
        raise SystemExit("e2-11：没找到石缝")
    arr = np.asarray(full.convert("RGBa")).astype(np.float32)
    j = joints[0]
    edge = 9  # 一条缝连两边一共多宽（一半）
    stones = []
    for l, r in zip([x0, *joints], [*joints, x1]):
        if r - l < 200:
            continue
        s = arr[y0:y1, l:r].copy()
        if l == x0:
            # 最左边那块开头没有缝：把第一条缝抄过来，往右淡出
            k = np.clip(np.arange(edge * 2) / edge - 1, 0, 1)[None, :, None]
            s[:, :edge * 2] = arr[y0:y1, j:j + edge * 2] * (1 - k) + s[:, :edge * 2] * k
        stones.append(s)
    s = 30 / (y1 - y0)
    row = Image.fromarray(np.clip(np.concatenate(stones, 1), 0, 255).astype(np.uint8), "RGBa").convert("RGBA")
    cell = round(row.width * s)
    tile = finish(resized(row, cell, 30))
    out = Image.new("RGBA", (2560, 30))
    for x in range(0, 2560, cell):
        out.paste(tile, (x, 0))
    out = tone(out, (1.0, 0.985, 0.92))
    save(out, "pavilion_edge", 88, f"{len(stones)} 块石头一轮，{cell} 像素")
    review("pavilion_edge", path, full, out.crop((0, 0, 900, 30)), "边沿石")


def _brick(img: Image.Image) -> Image.Image:
    """第一片乌桕叶原图是一整片大红，缩到 16×24 以后像一小块红纸：调成偏橙的砖红，中间补一条看得见的叶脉、把叶柄描深"""
    a = np.asarray(img).astype(np.float32)
    k = lum(img)[..., None] / 112
    a[..., :3] = a[..., :3] * 0.35 + np.clip(np.array([204, 92, 44], np.float32) * k, 0, 255) * 0.65
    solid = a[..., 3] > 128
    wide = solid.sum(1)
    top = int(np.argmax(wide >= 4))  # 叶柄到这里为止
    dark = np.array([112, 42, 20], np.float32)
    for y in np.where(solid.any(1))[0]:
        xs = np.where(solid[y])[0]
        x = int(round((xs.min() + xs.max()) / 2))
        a[y, x, :3] = a[y, x, :3] * (0.2 if y < top else 0.42) + dark * (0.8 if y < top else 0.58)
    return Image.fromarray(np.clip(a, 0, 255).astype(np.uint8), "RGBA")


def leaves() -> None:
    path = pick_path("e2-12")
    img = load(path)
    for i, part in enumerate(sd.split_parts(img, 3), 1):
        part = part.crop(box_of(part))
        full = sd.stylize(part, False)
        out = sd.sharpen(sd.fit_box(full, (24, 24)))
        if i == 1:
            out = _brick(out)
        save(out, f"leaf_{i}", 92)
        review(f"leaf_{i}", path, full, out, "叶子")


# 小铜铃的绳子接到这么长：铃身要挂在提示条的下沿（画面里 114）下面，出提示的时候也看得见
BELL_ROPE = 62


def bell() -> None:
    """小铜铃连绳子：宽 28 以内；绳子的上头齐着图的最上面（挂在横梁底下），太短就接长到 BELL_ROPE"""
    path = pick_path("e2-13")
    img = load(path)
    full = sd.stylize(img, False)
    b = box_of(img)
    px = 1.5
    room = (28 - 4, 85 - 2)
    s = min(room[0] / (b[2] - b[0]), room[1] / (b[3] - b[1]))
    small = sd.sharpen(resized(full.crop(b), round((b[2] - b[0]) * s), round((b[3] - b[1]) * s)))
    out = outlined(small, px)
    out = out.crop((0, 2, out.width, out.height))  # 绳子上头那一道描边不要
    # 绳子要在图的正中（锚点在正中）：铃画偏了就补一点空白
    a = np.asarray(out)[..., 3] > 128
    rope = np.where(a[2:12].any(0))[0]
    c = (rope.min() + rope.max() + 1) / 2
    half = int(np.ceil(max(c, out.width - c)))
    wide = Image.new("RGBA", (half * 2, out.height))
    wide.paste(out, (round(half - c), 0))
    rows = a.sum(1)
    top = int(np.argmax(rows > (rope.max() + 1 - rope.min()) * 1.6))  # 铃从这一行开始，上面都是绳子
    body = out.height - top
    # 绳子接长：中间那一段正着、倒着轮流接，花纹对得上
    seg = wide.crop((0, 4, wide.width, top - 4))
    longer = Image.new("RGBA", (wide.width, max(0, BELL_ROPE - top) + wide.height))
    y, flip = 0, False
    longer.paste(wide.crop((0, 0, wide.width, 4)), (0, 0))
    while y < longer.height - wide.height:
        longer.paste(seg.transpose(Image.Transpose.FLIP_TOP_BOTTOM) if not flip else seg, (0, 4 + y))
        y, flip = y + seg.height, not flip
    longer.paste(wide.crop((0, 4, wide.width, wide.height)), (0, longer.height - wide.height + 4))
    wide = longer
    save(wide, "eave_bell", 92, f"铃身约 {body} 高")
    review("eave_bell", path, full, wide, "铜铃")


# ---------------- 船牌、木架 ----------------

CARD = {"w": 300, "h": 108, "px": 2, "corner": 26}


def paper_box(img: Image.Image, body: tuple[int, int, int, int]) -> tuple[int, int, int, int]:
    """牌上那张空白宣纸在哪里：最大的一块又亮又淡的颜色"""
    a = np.asarray(img).astype(np.int32)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    ok = (a[..., 3] > 200) & (r > 225) & (g > 198) & (b > 135) & (r - b < 115)
    lab, n = ndimage.label(ndimage.binary_opening(ok, iterations=3))
    big = 1 + int(np.argmax(ndimage.sum(ok, lab, range(1, n + 1))))
    m = lab == big
    # 边上有光斑、阴影：一行（列）里有一半以上是纸才算
    rows, cols = np.where(m.sum(1) > (body[2] - body[0]) * 0.5)[0], np.where(m.sum(0) > (body[3] - body[1]) * 0.4)[0]
    return int(cols.min()), int(rows.min()), int(cols.max()) + 1, int(rows.max()) + 1


def _card_maps(b: tuple[int, int, int, int]) -> tuple[list, list]:
    """牌缩成 296×104（描边另外 2）：左右照比例缩；上下四个角不变形，只拉中间一段（原图画得比要的扁）"""
    w, h = CARD["w"] - CARD["px"] * 2, CARD["h"] - CARD["px"] * 2
    s = w / (b[2] - b[0])
    c = CARD["corner"]
    return [(b[0], 0), (b[2], w)], [(b[1], 0), (b[1] + c / s, c), (b[3] - c / s, h - c), (b[3], h)]


def card() -> None:
    path = pick_path("e2-6")
    img = load(path)
    full = sd.stylize(img, False)
    b = box_of(img)
    out = finish(pieces(full, *_card_maps(b)), CARD["px"])
    p = paper_box(img, b)
    s = (CARD["w"] - 4) / (b[2] - b[0])
    save(out, "boat_card", 90, f"纸面从左边 {(p[0] - b[0]) * s + 2:.1f}、上边 {(p[1] - b[1]) * s + 2:.1f} 开始（规格 9）")
    review("boat_card", path, full, out, "船牌")


def _warm_rim(img: Image.Image, handle: int) -> Image.Image:
    """篮口那一条原图画成了发冷的灰黑，又直又长，像没抠干净的边：换成和牌子描边一样的茶褐，深浅照旧"""
    a = np.asarray(img).astype(np.float32)
    k = lum(img)
    band = np.zeros(k.shape, bool)
    band[max(0, handle - 3): handle + 9] = True
    cold = band & (a[..., 3] > 0) & (a[..., 0] - a[..., 2] < 46) & (k < 150)
    t = np.clip(k / 150, 0, 1)[..., None]
    warm = np.array([72, 38, 18], np.float32) * (1 - t) + np.array([176, 116, 62], np.float32) * t
    a[cold, :3] = warm[cold]
    print(f"篮口调暖 {int(cold.sum())} 个像素")
    return Image.fromarray(np.clip(a, 0, 255).astype(np.uint8), "RGBA")


def card_basket() -> None:
    """提篮：照挑中的牌改的图。纸面、篮身的四条边都对到牌上（同一个缩放、同一个框），提梁往上多出来的另外算"""
    path, base = pick_path("e2-7"), load(pick_path("e2-6"))
    img = load(path)
    if img.size != base.size:
        img = resized(img, *base.size)
    full = sd.stylize(img, False)
    b = box_of(base)
    p = paper_box(base, b)
    q0 = box_of(img)
    q = paper_box(img, b)
    a = np.asarray(img)[..., 3] > 128
    rows = np.where(a[q[1]:q[3]].any(0))[0]
    left, right = int(rows.min()), int(rows.max()) + 1
    # 篮口：从纸面往上走，最后一行还有七成宽是实的
    rim = next((y + 1 for y in range(q[1], 0, -1) if a[y, left:right].mean() < 0.7), 0)
    print(f"提篮和牌比（原图像素）：纸面差 {[q[i] - p[i] for i in range(4)]}，篮身左右差 {left - b[0]}、{right - b[2]}，篮口差 {rim - b[1]}，篮底差 {q0[3] - b[3]}")
    mx, my = _card_maps(b)

    def to_card(v: float, m: list) -> float:
        return float(np.interp(v, [s for s, _ in m], [d for _, d in m]))

    s = (CARD["w"] - 4) / (b[2] - b[0])
    handle = max(0, round((rim - q0[1]) * s))
    c = CARD["corner"] / s
    xs = [(left, 0), (q[0], to_card(p[0], mx)), (q[2], to_card(p[2], mx)), (right, CARD["w"] - 4)]
    ys = [(rim, 0), (q[1], to_card(p[1], my)), (b[1] + c, CARD["corner"]), (b[3] - c, CARD["h"] - 4 - CARD["corner"]), (q[3], to_card(p[3], my)), (q0[3], CARD["h"] - 4)]
    ys = [(q0[1], 0)] * (handle > 0) + [(v, d + handle) for v, d in ys]
    out = _warm_rim(finish(pieces(full, xs, ys), CARD["px"]), handle)
    save(out, "boat_card_basket", 90, f"提梁高 {out.height - CARD['h']}")
    review("boat_card_basket", path, full, out, "提篮")


RACK = {"w": 290, "h": 252, "shelf": (120, 236), "thick": 8, "px": 1.5}


def rack() -> None:
    """木架：两块层板的上沿要正好在第 120、236 行（两块牌的下沿），厚 8；画得不准就拉长、压短立柱"""
    path = pick_path("e2-10")
    img = load(path)
    full = sd.stylize(img, False)
    b = box_of(img)
    a = np.asarray(img)[..., 3] > 128
    mid = a[:, b[0] + (b[2] - b[0]) // 3: b[2] - (b[2] - b[0]) // 3].mean(1) > 0.5
    lab, n = ndimage.label(mid)
    runs = [(int(np.where(lab == i)[0].min()), int(np.where(lab == i)[0].max()) + 1) for i in range(1, n + 1)]
    runs = [r for r in runs if r[1] - r[0] > 8]
    if len(runs) != 2:
        raise SystemExit(f"e2-10：应该有两块层板，找到 {len(runs)} 块：{runs}")
    px = RACK["px"]
    o = int(np.ceil(px))
    (t1, u1), (t2, u2) = runs
    s1, s2 = RACK["shelf"]
    k = RACK["thick"] - 2 * px
    w, h = RACK["w"] - 2 * o, RACK["h"] - 2 * o
    xs = [(b[0], 0), (b[2], w)]
    ys = [(b[1], 0), (t1, s1 + px - o), (u1, s1 + px - o + k), (t2, s2 + px - o), (u2, s2 + px - o + k), (b[3], h)]
    out = finish(pieces(full, xs, ys), px)
    save(out, "card_rack", 90, f"原图层板在 {runs}")
    review("card_rack", path, full, out, "木架")


def small_basket() -> None:
    path = pick_path("e2-8")
    img = load(path)
    full = sd.stylize(img, False)
    b = box_of(img)
    out = finish(sd.fit_box(full.crop(b), (52 - 4, 56 - 4)), 2)
    save(out, "boat_basket", 92)
    review("boat_basket", path, full, out, "小提篮")


def load_on_ground() -> None:
    path = pick_path("e2-9")
    img = load(path)
    full = sd.stylize(img, False)
    out = finish(sd.fit_box(full.crop(box_of(img)), (190 - 4, 200)), 2)
    save(out, "porter_load", 90)
    review("porter_load", path, full, out, "担子")


# ---------------- 台面上的 ----------------

def item(no: str, kind: str, name: str):
    return lambda: d1.process(pick_path(no).name, kind, [name])


def ginger(no: str = "e2-22", name: str = "ginger_tea") -> None:
    """姜枣茶：宽要超过高的 1.4 倍（整张图算，连描边外的空白），不然点单气泡把它当成「不扁的」画小
    （CustomerView.isWideIcon）。原图画高了一点点就压扁一点补上，最多压一成；再高就要重画。
    喝空了的碗（e3-9）是照 e2-22 改的，裁、缩都和它一样，换图时碗不动"""
    path, base = pick_path(no), load(pick_path("e2-22"))
    cfg = d1.KINDS["bowl"]
    img, b = base, box_of(base)
    if no != "e2-22":
        # 改图时碗的外形一个像素都没挪，只是背后多了一片光晕：颜色用新的，轮廓直接用原来那只碗的
        img = Image.open(path).convert("RGBA")
        same = np.abs(lum(img) - lum(base))[round(b[1] + (b[3] - b[1]) * 0.7): b[3]][np.asarray(base)[round(b[1] + (b[3] - b[1]) * 0.7): b[3], :, 3] > 250].mean()
        print(f"{name}：碗的下半截和原来那只平均差 {same:.1f} 级（要在 12 以内；大了就是碗挪了，不能这样换）")
        img.putalpha(base.getchannel("A"))
    full = sd.stylize(img.crop(b), cfg["soft_edge"])
    small = sd.fit_box(full, (cfg["box_pt"][0] * sd.SCALE, cfg["box_pt"][1] * sd.SCALE))
    pad = 2 * (int(np.ceil(cfg["outline_px"])) + 2)
    h = min(small.height, int((small.width + pad) / 1.42) - pad)
    squash = 1 - h / small.height
    if squash > 0.1:
        print(f"注意：{name} 画得太高，要压扁 {squash:.0%} 才够宽，请重画或另挑")
        h = small.height
    elif squash > 0:
        small = resized(full, small.width, h)
    out = sd.add_outline(sd.sharpen(small), cfg["outline_px"], True)
    save(out, name, 90, f"宽 / 高 {out.width / out.height:.2f}（要大于 1.4）" + (f"；压扁了 {squash:.0%}" if h < small.height or squash > 0 else ""))
    review(name, path, full, out, "bowl")


# 图鉴右边的大图：最宽 500、最高 250（dexPanel.ts 的 imgMaxW、imgH）。用柜台上的小图放大三倍会糊，所以从原图另出一张
DEX_BOX = (500, 250)


def dex(no: str, name: str, part: int | None = None) -> None:
    """part：原图里一排画了几样时取第几个（熏豆茶：没冲水、冲好了）"""
    path = pick_path(no)
    img = load(path)
    if part is not None:
        img = sd.split_parts(img, 2)[part]
    full = sd.stylize(img.crop(box_of(img)), True)
    out = sd.add_outline(sd.sharpen(sd.fit_box(full, (DEX_BOX[0] - 10, DEX_BOX[1] - 10))), 3, True)
    save(out, name, 88)
    review(name, path, full, out, "图鉴")


def bean_pair() -> None:
    """熏豆茶：没冲水、冲好了，一对。同一个缩放、一样大的画布，按杯底对齐：泡好的那一刻是原地淡入，杯子不能动"""
    path = pick_path("e2-21")
    cfg = d1.KINDS["food"]
    parts = [p.crop(box_of(p)) for p in sd.split_parts(load(path), 2)]
    box = [v * sd.SCALE for v in cfg["box_pt"]]
    s = min(min(box[0] / p.width, box[1] / p.height) for p in parts)

    def foot(p: Image.Image) -> tuple[float, int]:
        a = np.asarray(p)[..., 3] > 128
        xs = np.where(a[int(p.height * 0.94):].any(0))[0]
        return (xs.min() + xs.max() + 1) / 2, p.height

    feet = [foot(p) for p in parts]
    half = max(max(c, p.width - c) for p, (c, _) in zip(parts, feet))
    w, h = int(np.ceil(half * 2)) + 8, max(p.height for p in parts) + 8
    rims = []
    for name, p, (c, _) in zip(["tea_bean_dry", "tea_bean"], parts, feet):
        canvas = Image.new("RGBA", (w, h))
        canvas.alpha_composite(p, (round(w / 2 - c), h - 4 - p.height))
        full = sd.stylize(canvas, cfg["soft_edge"])
        out = sd.sharpen(resized(full, round(w * s), round(h * s)))
        rims.append(box_of(out))
        out = sd.add_outline(out, cfg["outline_px"])
        save(out, name)
        review(name, path, full, out, "food")
    print(f"两只杯子差多少（导出像素）：左 {rims[1][0] - rims[0][0]}、上 {rims[1][1] - rims[0][1]}、右 {rims[1][2] - rims[0][2]}、下 {rims[1][3] - rims[0][3]}（要在 1 以内）")


def like(no: str, base: Path, base_name: str, kind: str, name: str) -> None:
    """改图：照 base 改出来的那张，导出的缩放和框要和 base 的成品一样，换图时不跳。
    按两张都没变的那部分（碟子、蒸笼：最左、最右、最下）对齐；淋的蜜、换掉的点心只会让上面高一点"""
    path = pick_path(no)
    cfg = d1.KINDS[kind]
    a, b = load(base), load(path)
    ba, bb = box_of(a), box_of(b)
    k = (ba[2] - ba[0]) / (bb[2] - bb[0])
    print(f"{name} 和 {base.stem} 比：宽 {1 / k:.3f} 倍，左右差 {bb[0] - ba[0]}、{bb[2] - ba[2]}，底差 {bb[3] - ba[3]}（原图像素）")
    # base 的成品：trim 以后按框缩（day1_art.process 的做法）
    trimmed = sd.trim(a)
    m = trimmed.getchannel("A").point(lambda v: 255 if v > 8 else 0).getbbox()
    raw = a.getchannel("A").point(lambda v: 255 if v > 8 else 0).getbbox()
    ox, oy = raw[0] - m[0], raw[1] - m[1]  # trim 从 base 的哪里开始剪
    s = min(cfg["box_pt"][0] * sd.SCALE / trimmed.width, cfg["box_pt"][1] * sd.SCALE / trimmed.height)
    size = (max(1, round(trimmed.width * s)), max(1, round(trimmed.height * s)))
    # 新图比 base 高出来的（蜜、点心）在上面多留几行，导出图往上长；底边不动
    up = max(0, int(np.ceil((ba[3] - (bb[3] - bb[1]) * k) * -1 + oy + 6)))
    extra = int(np.ceil(up * s))
    canvas = Image.new("RGBA", (trimmed.width, trimmed.height + round(extra / s)))
    big = resized(b, round(b.width * k), round(b.height * k)) if abs(k - 1) > 0.0015 else b
    dx, dy = ba[0] - bb[0] * k - ox, ba[3] - bb[3] * k - oy + round(extra / s)
    canvas.paste(big, (round(dx), round(dy)))
    full = sd.stylize(canvas, cfg["soft_edge"])
    out = sd.sharpen(resized(full, size[0], size[1] + extra))
    out = sd.add_outline(out, cfg["outline_px"], cfg.get("aa", False))
    save(out, name)
    review(name, path, full, out, kind)
    ref = d1.OUT / f"{base_name}.webp"
    if not ref.exists():
        ref = ROOT / "src" / "assets" / "day" / f"{base_name}.webp"
    if ref.exists():
        r = Image.open(ref).convert("RGBA")
        x, y = box_of(r), box_of(out)
        print(f"  成品和 {base_name} 比：左 {y[0] - x[0]}、右 {y[2] - x[2]}、底（从图的下沿量）{(out.height - y[3]) - (r.height - x[3])}（要在 1 以内）；图大小 {out.size} / {r.size}")


# ---------------- 人 ----------------

# 站着的人：图多高、描边以后头顶在第几行、脚底离图的下沿多远（照第一章处理好的图量的：小哥 310 高，6～305；学生妹妹 280 高，6～272）
GROWN = (310, 6, 5)
CHILD = (280, 6, 8)
# 船伯戴斗笠：连斗笠 340 上下，不然人会比别人小一圈
HATTED = (350, 6, 5)


def _head_top(a: np.ndarray) -> int:
    """头顶在第几行。手、扁担举得比头高时，最上面那一行不是头顶：先把细的（手、棍子）磨掉，剩下最高的那一团是头，
    再在头那几列里找最上面一行"""
    ys = np.where(a.any(1))[0]
    h = int(ys.max() - ys.min())
    q = 4  # 缩小了算，快
    small = a[::q, ::q]
    r = max(2, round(h * 0.075 / q))
    yy, xx = np.mgrid[-r:r + 1, -r:r + 1]
    core = ndimage.binary_opening(np.pad(small, r + 1), yy * yy + xx * xx <= r * r)[r + 1:-r - 1, r + 1:-r - 1]
    if not core.any():
        return int(ys.min())
    top = np.where(core.any(1))[0].min()
    cols = np.where(core[top:top + max(2, round(h * 0.06 / q))].any(0))[0] * q
    return int(np.where(a[:, cols.min(): cols.max() + q].any(1))[0].min())


def person(no: str, name: str, spec: tuple[int, int, int] = GROWN, center: str = "box", outline: float = 2.5, aa: bool = False, path: Path | None = None) -> None:
    """站着的人：从头顶到脚底缩到同一个高度，每个姿势都一样，换图时人不会忽大忽小。
    center：图的正中对着什么。"box" 整个人左右的正中（第一章的做法）；"feet" 两只脚的正中（左右翻的时候脚不动）"""
    path = path or pick_path(no)
    img = load(path)
    a = np.asarray(img)[..., 3] > 128
    x0, y0, x1, y1 = box_of(img)
    if no in BODY_ROWS:
        head, foot = BODY_ROWS[no]
    else:
        head, foot = y0, y1
        t = _head_top(a)
        if t - y0 > (y1 - y0) * 0.012:
            print(f"{name}: 最上面不是头顶（{y0} 行），按头顶 {t} 行算")
            head = t
    H, top, bottom = spec
    body = H - top - bottom - outline * 2
    s = body / (foot - head)
    pad = int(np.ceil(outline)) + 2
    # 脚的正中：贴地那一带里，离头不太远的（两头的筐不算）
    band = a[int(foot - (foot - head) * 0.1): foot].any(0)
    hx = np.where(a[head: head + int((foot - head) * 0.12)].any(0))[0]
    near = np.abs(np.arange(a.shape[1]) - (hx.min() + hx.max()) / 2) < (foot - head) * 0.3
    fx = np.where(band & near)[0] if (band & near).any() else np.where(band)[0]
    cx = (fx.min() + fx.max() + 1) / 2 if center == "feet" else (x0 + x1) / 2
    half = max(cx - x0, x1 - cx) * s
    w = 2 * (int(np.ceil(half)) + pad + (6 if center == "box" else 1))
    over = max(0, int(np.ceil((head - y0) * s)))  # 手比头高：图往上长，人不缩小
    h = H + over
    full = sd.stylize(img.crop((x0, y0, x1, y1)), True)
    small = sd.sharpen(resized(full, round((x1 - x0) * s), round((y1 - y0) * s)))
    ring = sd.add_outline(small, outline, aa)
    out = Image.new("RGBA", (w, h))
    out.alpha_composite(_shift(ring, w, h, w / 2 - (cx - x0) * s - pad, h - bottom - outline - small.height - pad))
    b = box_of(out)
    save(out, name, 90, f"头顶到脚底 {h - bottom - top - over}（描边算进去），左右 {b[0]}～{b[2]}")
    review(name, path, full, out, "character")


def _shift(img: Image.Image, w: int, h: int, x: float, y: float) -> Image.Image:
    """放进 w×h 的空白里（整像素；出界的剪掉）"""
    out = Image.new("RGBA", (w, h))
    x, y = round(x), round(y)
    cut = img.crop((max(0, -x), max(0, -y), min(img.width, w - x), min(img.height, h - y)))
    out.paste(cut, (max(0, x), max(0, y)))
    return out


AZHOU_FAR = 160


def azhou_far(no: str, name: str) -> None:
    """埠头边的阿舟（空着手、拎提篮、挥手）：头顶到脚底 160，描边细一点（1.5）。
    三张一样大的画布：两脚中间在正中，脚底贴着图的下沿，所以换图时人不跳"""
    path = pick_path(no)
    img = load(path)
    a = np.asarray(img)[..., 3] > 128
    x0, y0, x1, y1 = box_of(img)
    head, foot = BODY_ROWS.get(no, (_head_top(a), y1))
    px = 1.5
    o = int(np.ceil(px))
    s = (AZHOU_FAR - px * 2) / (foot - head)
    hx = np.where(a[head: head + int((foot - head) * 0.12)].any(0))[0]
    band = a[int(foot - (foot - head) * 0.06): foot].any(0)
    near = np.abs(np.arange(a.shape[1]) - (hx.min() + hx.max()) / 2) < (foot - head) * 0.22
    fx = np.where(band & near)[0]
    cx = (fx.min() + fx.max() + 1) / 2
    full = sd.stylize(img.crop((x0, y0, x1, y1)), False)
    out = outlined(sd.sharpen(resized(full, round((x1 - x0) * s), round((y1 - y0) * s))), px)
    w, h = 152, 184  # 够放下拎着的提篮、举起来的手（代码里提篮飞出去的位置也跟着这三张图，AzhouView.ts 的 HAND）
    left = w / 2 - (cx - x0) * s - o
    if left < 0 or left + out.width > w or out.height > h:
        print(f"注意：{name} 超出 {w}×{h} 的画布（左 {left:.0f}，宽 {out.width}，高 {out.height}），边上会剪掉")
    canvas = _shift(out, w, h, left, h - out.height)
    save(canvas, name, 92, f"头顶在第 {h - round((foot - head) * s) - 2 * o} 行，头顶到脚底 {round((foot - head) * s + 2 * px)}")
    review(name, path, full, canvas, "character")


def trio(no: str, names: list[str], height: int):
    return lambda: d1.process_trio(pick_path(no).name, names, height)


STOVE_SIDE = 140  # 阿舟在炉边看火，左右只有这么宽（场景稿第 5 节量的）


def by_stove(no: str, name: str) -> None:
    person(no, name, center="feet")
    b = box_of(Image.open(d1.OUT / f"{name}.webp").convert("RGBA"))
    if b[2] - b[0] > STOVE_SIDE:
        print(f"注意：{name} 看得见的有 {b[2] - b[0]} 宽，炉边只放得下 {STOVE_SIDE}：换一张，或者场景里挪位置")


# ---------------- 小铺和亭子里的（后四天） ----------------

def one_more(cut: Image.Image, size: tuple[int, int]) -> Image.Image:
    """檐帘：模型画的六片布不够长（原图 7.5:1，亭子一格要 9.3:1）。从正中那条缝把一片布再接几遍，不用把花拉扁"""
    w, h = cut.size
    shade = lum(cut)[int(h * 0.3): int(h * 0.8)].mean(0)
    flat = shade - shade.mean()
    # 一片布多宽：和自己错开比，最像的那个距离
    one = max(range(int(w * 0.12), int(w * 0.22)), key=lambda d: float((flat[:-d] * flat[d:]).mean()))
    more = round((size[0] / size[1] * h - w) / one)
    if more < 1:
        return cut
    if more > 3:
        print("注意：这张不像一条檐帘，没有接长：换一张候选")
        return cut
    near = ndimage.uniform_filter1d(shade, 5)[(a := round(w / 2 - one * 0.15)): round(w / 2 + one * 0.15)]
    slit = a + int(np.argmin(near))  # 正中的缝：那一带最暗的一列
    out = Image.new("RGBA", (w + one * more, h))
    for i in range(more + 1):  # 从左往右一段压一段：每一段都从缝开始，接的地方还是缝
        out.paste(cut.crop((slit, 0, w, h)) if i else cut, (slit + one * i if i else 0, 0))
    print(f"檐帘：一片布 {one} 宽，从第 {slit} 列的缝多接了 {more} 片")
    return out


def place(no: str, name: str, size: tuple[int, int], px: float, up: str = "bottom", center: str = "box", stretch: float = 0.0, fix=None) -> None:
    """放进正好 size 大的画布：场景里按这个大小和锚点摆的，换哪一张候选都不用改代码。
    up：贴着上沿（挂着的）、下沿（站着的）还是居中；center：图的正中对着什么，"box" 左右的正中、"top" 挂钩、"foot" 底座；
    stretch：为了填满，最多把哪一边拉长几成；fix：缩小以前先改一改"""
    path = pick_path(no)
    img = load(path)
    full = sd.stylize(img, False)
    cut = full.crop(box_of(img))
    if fix:
        cut = fix(cut, size)
    o = int(np.ceil(px))
    w, h = size[0] - 2 * o, size[1] - 2 * o
    cx = cut.width / 2
    if center != "box":
        rows = np.asarray(cut)[..., 3] > 128
        band = max(3, cut.height // 20)
        xs = np.where((rows[:band] if center == "top" else rows[-band:]).any(0))[0]
        cx = (xs.min() + xs.max() + 1) / 2
    wide = max(cx, cut.width - cx) * 2
    s = min(w / wide, h / cut.height)
    sx, sy = min(w / wide, s * (1 + stretch)), min(h / cut.height, s * (1 + stretch))
    small = finish(resized(cut, round(cut.width * sx), round(cut.height * sy)), px)
    top = {"top": 0, "middle": (size[1] - small.height) / 2, "bottom": size[1] - small.height}[up]
    out = _shift(small, *size, size[0] / 2 - cx * sx - o, top)
    pull = max(sx, sy) / min(sx, sy) - 1
    save(out, name, 90, f"东西本身 {small.width}×{small.height}" + (f"，拉长了 {pull:.0%}" if pull > 0.005 else ""))
    if small.width * small.height < size[0] * size[1] * 0.55:
        print(f"注意：{name} 的形状和 {size[0]}×{size[1]} 差得多，放进去偏小：换一张候选，或者跟着改场景里的大小")
    review(name, path, full, out, name)


# ---------------- 空的红旗船 ----------------

STERN = 1425  # 从这一列往右是船尾（篷子右沿的外面），原图里的像素；船伯那一块也是从这里开始（rv.OLD_MAN）


def ship_like_a(img: Image.Image) -> Image.Image:
    """照 rv.boat 里红旗船的做法出图：同样的缩放、描边、吃水线，所以和 boat_a 一样大、同一个原点，两张可以直接换。
    船动的时候只画水上那一截，倒影还用 boat_water_a"""
    b = rv.BOATS["a"]
    s = rv.BOAT_LEN / (b["hull"][1] - b["hull"][0])
    img = rv.main_shape(img)
    small = sd.sharpen(resized(sd.stylize(img, False), round(img.width * s), round(img.height * s)))
    big = sd.add_outline(small, rv.BOAT_OUTLINE, True)
    pad = (big.width - small.width) // 2
    ox, oy = (b["hull"][0] + b["hull"][1]) / 2 * s + pad, b["wl"] * s + pad
    a = np.asarray(big).astype(np.float32).copy()
    yy, xx = np.mgrid[0:big.height, 0:big.width].astype(np.float32)
    a[..., 3] *= np.clip((rv._wave(xx, ox, oy) + 0.8 - yy) / 1.6 + 0.5, 0, 1)
    return Image.fromarray(np.clip(a, 0, 255).astype(np.uint8), "RGBA")


def empty_boat() -> None:
    """E3-7：模型照原图改的，没让它动的地方也会挪一点点。所以只把船尾那一块拼回原来的船（和 rv.with_old_man 一个道理），
    船头、旗子、篷子和 boat_a 一个像素不差，换图的那一刻只有船尾变"""
    path = pick_path("e3-7")
    old = rv.boat_source("a", pick_path("e2-55"))
    new = rv.main_shape(Image.open(path).convert("RGBA").resize(old.size, Image.LANCZOS))
    a, b = (np.asarray(i).astype(np.float32) for i in (old, new))
    ref = [(STERN - 330, 250, STERN - 20, 560), (STERN - 120, 525, STERN + 300, 595)]  # 篷子的右半边；船尾的船身

    def cost(dx: int, dy: int) -> float:
        return sum(float(np.abs(a[t:d, l:r, :3] - b[t + dy:d + dy, l + dx:r + dx, :3]).mean()) for l, t, r, d in ref) / len(ref)

    dx, dy = min(((x, y) for x in range(-16, 17) for y in range(-16, 17)), key=lambda q: cost(*q))
    print(f"空船和原来的船比：挪了（{dx}，{dy}）像素，对齐以后平均差 {cost(dx, dy):.1f}")
    if max(abs(dx), abs(dy)) > 12:
        print("注意：挪得太多，拼缝会错位，换一张候选")
    b = np.roll(b, (-dy, -dx), axis=(0, 1))
    k = np.clip((np.arange(a.shape[1]) - STERN) / 6, 0, 1)[None, :, None]
    pa, pb = a[..., 3:] / 255 * (1 - k), b[..., 3:] / 255 * k
    al = pa + pb
    rgb = (a[..., :3] * pa + b[..., :3] * pb) / np.maximum(al, 1e-4)
    full = Image.fromarray(np.clip(np.dstack([rgb, al * 255]), 0, 255).astype(np.uint8), "RGBA")
    out = ship_like_a(full)
    save(out, "boat_a_empty", 90, "和 boat_a 同一个原点")
    review("boat_a_empty", path, full, out, "空船")


def scene(no: str, page: str) -> None:
    """剧情插图：和第一章的一样大（940 高）、一样的调色，放在 story/ 里（后台下载）"""
    d1.process_scene(pick_path(no).name, f"c2_{page}", d1.OUT / "story", d1.STORY_H)


# ---------------- 名单 ----------------

# 船牌的水线左头那根系船的木桩：从栏杆那一层的埠头上抠（桩子连着绳子的外沿，river_rail 里的坐标），缩到 24×28 以内的两倍
DOCK_POST = [(148, 8.5), (150, 10), (178, 10), (179.5, 23), (178.5, 37), (175.5, 39), (175.5, 57), (155, 57.5), (142, 63), (134.5, 62.5), (147, 36), (147.5, 24)]


def _dock_mark(rail: Image.Image) -> None:
    x0, y0, x1, y1 = 133, 8, 181, 64
    k = 8
    mask = Image.new("L", ((x1 - x0) * k, (y1 - y0) * k), 0)
    ImageDraw.Draw(mask).polygon([((x - x0) * k, (y - y0) * k) for x, y in DOCK_POST], fill=255)
    img = rail.convert("RGBA").crop((x0, y0, x1, y1))
    img.putalpha(ImageChops.multiply(img.getchannel("A"), mask.resize(img.size, Image.LANCZOS)))
    save(img.crop(img.getchannel("A").getbbox()), "dock_mark", 92)


def _river() -> None:
    for name, img in rv.river().items():
        save(img, name, 82 if name == "river_back" else 88)
        if name == "river_rail":
            _dock_mark(img)


# 船牌水线上的小船是大图的几分之几（BoatCards.ts 的 MINI_K）
MINI_BOAT = 0.25


def _boats() -> None:
    old = pick_path("e2-55")
    for w in ("a", "b"):
        ship, water, (ox, oy) = rv.boat(w, old if w == "a" else None)
        save(ship, f"boat_{w}", 90, f"船身正中、吃水线在（{ox:.1f}，{oy:.1f}）")
        save(sd.sharpen(resized(ship, round(ship.width * MINI_BOAT), round(ship.height * MINI_BOAT))), f"boat_mini_{w}", 92)
        save(water, f"boat_water_{w}", 88, f"同一个点在（{rv.WATER_ORIGIN[0]}，{rv.WATER_ORIGIN[1]}）")
        save(rv.flag(w), f"flag_{w}", 92)


SIT = ["sit_wait", "sit_impatient", "sit_happy"]
PAGES = {"e3-60": "bridge", "e3-61": "bell", "e3-62": "note", "e3-63": "refill", "e3-64": "know", "e3-65": "bells", "e3-66": "lights"}
XLB = INBOX / "d6b-1_steamer_xlb_v1.png"

# （组、出哪几张、要先挑好哪几个号、怎么做）
WORK: list[tuple[str, list[str], list[str], object]] = [
    ("river", ["river_back", "river_rail", "river_stairs", "dock_mark"], [], _river),
    ("boats", ["boat_a", "boat_b", "boat_mini_a", "boat_mini_b", "boat_water_a", "boat_water_b", "flag_a", "flag_b"], ["e2-55"], _boats),
    ("fx", ["fx_mist"], [], lambda: save(fx_mist(), "fx_mist", 80)),
    ("fx", ["fx_noon"], [], lambda: save(fx_noon(), "fx_noon", 80)),
    ("pavilion", ["pavilion_eave"], ["e2-2"], eave),
    ("pavilion", ["pavilion_pillar"], ["e2-3"], pillar),
    ("pavilion", ["pavilion_blind"], ["e2-4"], blind_rolled),
    ("pavilion", ["pavilion_blind_down"], ["e2-5"], blind_down),
    ("pavilion", ["pavilion_edge"], ["e2-11"], floor_edge),
    ("pavilion", ["leaf_1", "leaf_2", "leaf_3"], ["e2-12"], leaves),
    ("pavilion", ["eave_bell"], ["e2-13"], bell),
    ("pavilion", ["boat_card"], ["e2-6"], card),
    ("pavilion", ["boat_card_basket"], ["e2-7", "e2-6"], card_basket),
    ("pavilion", ["card_rack"], ["e2-10"], rack),
    ("pavilion", ["boat_basket"], ["e2-8"], small_basket),
    ("pavilion", ["porter_load"], ["e2-9"], load_on_ground),
    ("items", ["canister_bean"], ["e2-20"], item("e2-20", "canister", "canister_bean")),
    ("items", ["tea_bean_dry", "tea_bean"], ["e2-21"], bean_pair),
    ("items", ["ginger_tea"], ["e2-22"], ginger),
    ("items", ["ginger_tea_empty"], ["e3-9", "e2-22"], lambda: ginger("e3-9", "ginger_tea_empty")),
    ("dex", ["dex_smokedBean"], ["e2-21"], lambda: dex("e2-21", "dex_smokedBean", 1)),
    ("dex", ["dex_gingerTea"], ["e2-22"], lambda: dex("e2-22", "dex_gingerTea")),
    ("dex", ["dex_dingsheng"], ["e2-24"], lambda: dex("e2-24", "dex_dingsheng")),
    ("dex", ["dex_lotus"], ["e2-27"], lambda: dex("e2-27", "dex_lotus")),
    ("items", ["clay_pot"], ["e2-23"], item("e2-23", "clay_pot", "clay_pot")),
    ("items", ["dingsheng"], ["e2-24"], item("e2-24", "dish", "dingsheng")),
    ("items", ["steamer_dingsheng"], ["e2-25"], lambda: like("e2-25", XLB, "steamer_xlb", "steamer", "steamer_dingsheng")),
    ("items", ["lotus"], ["e2-26"], item("e2-26", "dish", "lotus")),
    ("items", ["lotus_honey"], ["e2-27", "e2-26"], lambda: like("e2-27", pick_path("e2-26"), "lotus", "dish", "lotus_honey")),
    ("items", ["lotus_board"], ["e2-28"], item("e2-28", "board", "lotus_board")),
    ("people", ["student_sweater_wait"], [], lambda: person("sweater", "student_sweater_wait", CHILD, path=REF / "student_sweater.png")),
    ("people", ["waipo"], [], lambda: person("waipo", "waipo", path=REF / "waipo.png")),
    ("people", ["porter_wait"], ["e2-40"], lambda: person("e2-40", "porter_wait", center="feet")),
    ("people", ["azhou_wait"], ["e2-41"], lambda: person("e2-41", "azhou_wait")),
    ("people", ["azhou_far"], ["e2-41"], lambda: azhou_far("e2-41", "azhou_far")),
    ("people", ["boatman_wait"], ["e2-42"], lambda: person("e2-42", "boatman_wait", HATTED)),
    ("people", ["porter_walk"], ["e2-43"], lambda: person("e2-43", "porter_walk", center="feet")),
    ("people", ["porter_happy"], ["e2-44"], lambda: person("e2-44", "porter_happy", center="feet")),
    ("people", ["porter_impatient"], ["e2-45"], lambda: person("e2-45", "porter_impatient", center="feet")),
    ("people", ["porter_angry"], ["e2-46"], lambda: person("e2-46", "porter_angry", center="feet")),
    ("people", [f"porter_{p}" for p in SIT], ["e2-47"], trio("e2-47", [f"porter_{p}" for p in SIT], 300)),
    ("people", ["student_sweater_walk"], ["e2-48"], lambda: person("e2-48", "student_sweater_walk", CHILD)),
    ("people", ["student_sweater_happy"], ["e2-49"], lambda: person("e2-49", "student_sweater_happy", CHILD)),
    ("people", ["student_sweater_impatient"], ["e2-50"], lambda: person("e2-50", "student_sweater_impatient", CHILD)),
    ("people", ["student_sweater_angry"], ["e2-51"], lambda: person("e2-51", "student_sweater_angry", CHILD)),
    ("people", [f"student_sweater_{p}" for p in SIT], ["e2-52"], trio("e2-52", [f"student_sweater_{p}" for p in SIT], 270)),
    ("people", ["azhou_far_basket"], ["e2-53", "e2-41"], lambda: azhou_far("e2-53", "azhou_far_basket")),
    ("people", ["azhou_far_wave"], ["e2-54", "e2-41"], lambda: azhou_far("e2-54", "azhou_far_wave")),
    ("people", ["porter_carry"], ["e2-56"], lambda: person("e2-56", "porter_carry", center="feet")),
    # 后四天
    ("sky", ["fx_fog", "fx_long_shadow", "river_street_wet", "fx_drop", "fx_splash", "fx_lamp_water", "red_lantern"], [], lambda: sky.make(d1.OUT)),
    ("map", ["map2", "map2_line", *[f"map2_zone_{n}" for n in cm.SPOTS]], ["e3-8"], lambda: cm.make(pick_path("e3-8"), d1.OUT)),
    ("boats", ["boat_a_empty"], ["e3-7", "e2-55"], empty_boat),
    ("decor", ["valance"], ["e3-1"], lambda: place("e3-1", "valance", (520, 56), 1.2, "top", stretch=0.1, fix=one_more)),
    ("decor", ["reed_urn"], ["e3-2"], lambda: place("e3-2", "reed_urn", (120, 236), 2, center="foot")),
    ("decor", ["wind_lamp"], ["e3-3"], lambda: place("e3-3", "wind_lamp", (68, 104), 2.4, "top", center="top")),
    ("decor", ["dock_bench"], ["e3-4"], lambda: place("e3-4", "dock_bench", (208, 80), 2.4)),
    ("decor", ["warm_cover"], ["e3-5"], lambda: place("e3-5", "warm_cover", (400, 92), 2, stretch=0.1)),
    ("decor", ["good_charcoal"], ["e3-6"], lambda: place("e3-6", "good_charcoal", (200, 150), 2, "middle")),
    ("people", ["painter_wait"], ["e3-20"], lambda: person("e3-20", "painter_wait", center="feet")),
    ("people", ["painter_walk"], ["e3-21"], lambda: person("e3-21", "painter_walk", center="feet")),
    ("people", ["painter_happy"], ["e3-22"], lambda: person("e3-22", "painter_happy", center="feet")),
    ("people", ["painter_impatient"], ["e3-23"], lambda: person("e3-23", "painter_impatient", center="feet")),
    ("people", ["painter_angry"], ["e3-24"], lambda: person("e3-24", "painter_angry", center="feet")),
    ("people", [f"painter_{p}" for p in SIT], ["e3-25"], trio("e3-25", [f"painter_{p}" for p in SIT], 300)),
    ("people", ["student_coat_wait"], [], lambda: person("coat", "student_coat_wait", CHILD, path=REF / "student_coat.png")),
    ("people", ["student_coat_walk"], ["e3-26"], lambda: person("e3-26", "student_coat_walk", CHILD)),
    ("people", ["student_coat_happy"], ["e3-27"], lambda: person("e3-27", "student_coat_happy", CHILD)),
    ("people", ["student_coat_impatient"], ["e3-28"], lambda: person("e3-28", "student_coat_impatient", CHILD)),
    ("people", ["student_coat_angry"], ["e3-29"], lambda: person("e3-29", "student_coat_angry", CHILD)),
    ("people", [f"student_coat_{p}" for p in SIT], ["e3-30"], trio("e3-30", [f"student_coat_{p}" for p in SIT], 270)),
    ("people", ["boatman_walk"], ["e3-31"], lambda: person("e3-31", "boatman_walk", HATTED, center="feet")),
    ("people", ["boatman_happy"], ["e3-33"], lambda: person("e3-33", "boatman_happy", HATTED, center="feet")),
    # 船伯坐着一排四个：第四个捧着碗慢慢喝
    ("people", [f"boatman_{p}" for p in [*SIT, "sit_sip"]], ["e3-32"], trio("e3-32", [f"boatman_{p}" for p in [*SIT, "sit_sip"]], 335)),
    ("people", ["azhou_fire"], ["e3-35a"], lambda: by_stove("e3-35a", "azhou_fire")),
    ("people", ["azhou_stove"], ["e3-35b"], lambda: by_stove("e3-35b", "azhou_stove")),
    ("people", ["azhou_walk"], ["e3-36"], lambda: person("e3-36", "azhou_walk", center="feet")),
    ("people", ["azhou_far_walk"], ["e3-36"], lambda: azhou_far("e3-36", "azhou_far_walk")),
    *[("story", [f"story/c2_{page}"], [no], lambda n=no, p=page: scene(n, p)) for no, page in PAGES.items()],
]
GROUPS = list(dict.fromkeys(g for g, *_ in WORK))


def temporary(name: str) -> bool:
    """现在的成品是不是临时图"""
    import ch2_placeholder as ph  # 在这里才引：那边也要引这个文件

    p = d1.OUT / f"{name}.webp"
    return p.exists() and ph.is_stand_in(p)


def missing(needs: list[str]) -> str:
    """少了哪几张原图"""
    return "、".join(f"{stem(n)}_v{PICKS[n]}.png" if PICKS[n] else f"{n}（还没挑）" for n in needs if pick_path(n) is None)


def ready(needs: list[str]) -> bool:
    return all(pick_path(n) is not None for n in needs)


def final_names() -> set[str]:
    """现在已经有正式图的贴图名（ch2_placeholder.py 重跑时跳过它们）"""
    return {n for _, names, needs, _ in WORK if ready(needs) for n in names}


def kept_names() -> set[str]:
    """号已经挑好、成品也在，只是这台电脑上找不到原图的：留着现在的成品，别拿临时图盖掉。
    成品本身就是临时图的不算（后四天的号先都填着 1，原图还没画好）"""
    done = final_names()
    kept = {n for _, names, needs, _ in WORK if needs and all(PICKS[x] for x in needs)
            for n in names if n not in done and (d1.OUT / f"{n}.webp").exists() and not temporary(n)}
    for n in sorted(kept):
        print(f"注意：{n} 挑好了，但 art_inbox 里找不到原图：留着现在的成品，没有重做")
    return kept


def stand_in() -> None:
    import ch2_placeholder as ph

    ph.OUT = d1.OUT
    done = final_names() | kept_names()
    names = [n for _, names, _, _ in WORK for n in names if n not in done]
    # 第 8 天前后才用到的几位（画眉伯、船伯坐着的……）还没有图号，也由临时图顶着
    for n in [*names, *[n for n in ph.JOBS if n not in done and n not in names]]:
        if not ph.stand_in(n):
            print(f"注意：{n} 没有正式图，也没有临时图的画法")


# ---------------- 量一量 ----------------

def measure() -> None:
    """换了图以后代码里要跟着改的数。量的是 OUT 里现在的成品（临时图也能量）"""
    def tex(n: str) -> Image.Image:
        return Image.open(d1.OUT / f"{n}.webp").convert("RGBA")

    print("== src/scenes/day/CounterView.ts ==")
    pot = tex("clay_pot")
    w, h = pot.size
    a = np.asarray(pot)
    solid = a[..., 3] > 128
    L = lum(pot)
    x0, y0, x1, y1 = box_of(pot)
    # 炉口：下半截里靠中间最大的一块暗的
    dark = solid & (L < 78)
    dark[: int(h * 0.55)] = False
    dark[:, : int(w * 0.25)] = dark[:, int(w * 0.75):] = False
    lab, n = ndimage.label(ndimage.binary_opening(dark, iterations=2))
    if n:
        big = 1 + int(np.argmax(ndimage.sum(dark, lab, range(1, n + 1))))
        fy, fx = np.where(lab == big)
        fire = ((fx.min() + fx.max() + 1) / 2, fy.min() + (fy.max() + 1 - fy.min()) * 0.62)
        print(f"炉口在 x {fx.min()}～{fx.max()}、y {fy.min()}～{fy.max()}，离图正中 {fire[0] - w / 2:+.1f}（要在 2 以内）")
    else:
        fire = (w / 2, h * 0.83)
        print("没找到炉口，先按中间算")
    # 壶嘴：上面六成里最靠右的一点
    up = solid[: int(h * 0.6)]
    sx = int(np.where(up.any(0))[0].max())
    sy = int(np.where(up[:, sx - 2: sx + 1].any(1))[0].min())
    # 提梁里的空当：上半截、中间那几列里被围住的透明
    hole = ndimage.binary_fill_holes(solid) & ~solid
    hole[int(h * 0.6):] = False
    if hole.any():
        lab, n = ndimage.label(hole)
        big = 1 + int(np.argmax(ndimage.sum(hole, lab, range(1, n + 1))))
        hy, hx = np.where(lab == big)
        ring = ((hx.min() + hx.max() + 1) / 2, (hy.min() + hy.max() + 1) / 2)
        print(f"提梁里的空当 {hx.max() + 1 - hx.min()}×{hy.max() + 1 - hy.min()}，正中（{ring[0]:.0f}，{ring[1]:.0f}）")
    # 进度圈（半径 24）套在提梁的空当里；空当比圈矮就往下让，圈的上沿不高过提梁顶（再高就盖到桌子了）
    ring_up = (h - max(y0 + 24, ring[1] if hole.any() else 0)) / h
    print("const POT_AT = {")
    print(f"  fire: {{ x: {fire[0] / w:.3f}, up: {(h - fire[1]) / h:.3f} }},")
    print(f"  spout: {{ x: {(sx - 3) / w:.3f}, up: {(h - sy) / h:.3f} }},")
    print(f"  ring: {{ x: {((x0 + x1) / 2) / w if not hole.any() else ring[0] / w:.3f}, up: {ring_up:.3f} }},")
    print(f"  count: {{ x: {min(0.86, (sx - 14) / w):.3f}, up: {(h - sy) / h - 0.34:.3f} }},")
    print("};  // 图 %d×%d" % (w, h))

    board = tex("lotus_board")
    w, h = board.size
    b = box_of(board)
    # 案板的前棱（台面和前立面的交界）：下半截里，从亮的台面到暗的立面，暗得最快的那一行
    mid = slice(int(w * 0.15), int(w * 0.85))
    bright = ndimage.gaussian_filter1d(lum(board)[:, mid].mean(1), 1.0)
    lo, hi = int(h * 0.5), b[3] - 5
    edge = lo + int(np.argmin(np.diff(bright)[lo:hi]))
    # 盘子（图底下有 7 像素空白，画六成大）看得见的下沿正好在前棱上：盘子的圈足比盘沿小一圈，足是踩在台面上的
    print(f"const BOARD_PLATE_UP = {(h - edge - 7 * 0.6) / h:.2f};  // 案板的前棱在第 {edge} 行（图 {w}×{h}）；放上盘子看一眼有没有压着刀、架在藕上")
    g = box_of(tex("ginger_tea"))
    print(f"姜枣茶：看得见的宽 / 高 = {(g[2] - g[0]) / (g[3] - g[1]):.2f}；整张图 {tex('ginger_tea').width / tex('ginger_tea').height:.2f}（气泡按整张图算，要大于 1.4）")

    print("== src/scenes/day/BoatCards.ts ==")
    c = tex("boat_card")
    p = paper_box(c, box_of(c))
    k = tex("boat_card_basket")
    q = paper_box(k.crop((0, k.height - 108, k.width, k.height)), box_of(c))
    print(f"船牌纸面 {p}；提篮纸面（篮身那 108 高里）{q}：两个差在 1 以内，换图时才不跳")

    print("== src/scenes/day/BoatView.ts（丙） ==")
    for w_ in ("a", "b"):
        i = tex(f"boat_{w_}")
        bb = rv.BOATS[w_]
        s = rv.BOAT_LEN / (bb["hull"][1] - bb["hull"][0])
        ox, oy = (bb["hull"][0] + bb["hull"][1]) / 2 * s + 4, bb["wl"] * s + 4
        print(f"boat_{w_}: {i.width}×{i.height}，原点（{ox:.1f} / {i.width}，{oy:.1f} / {i.height}）")
    print(f"boat_a_empty: {tex('boat_a_empty').size}，要和 boat_a 一样大")
    print(f"boat_water_a、b: {rv.WATER_SIZE[0]}×{rv.WATER_SIZE[1]}，原点（{rv.WATER_ORIGIN[0]} / {rv.WATER_SIZE[0]}，{rv.WATER_ORIGIN[1]} / {rv.WATER_SIZE[1]}）")


def note_made(names: list[str], needs: list[str]) -> None:
    """记下来：这几张成品用的是哪几个号，做出来的文件是哪一个"""
    made = json.loads(MADE.read_text("utf-8")) if MADE.exists() else {}
    for n in names:
        made[n] = {"from": {no: PICKS[no] for no in needs}, "sha": hashlib.sha256((OUT / f"{n}.webp").read_bytes()).hexdigest()[:16]}
    lines = ",\n".join(f"  {json.dumps(n)}: {json.dumps(made[n])}" for n in sorted(made))
    MADE.write_text(f"{{\n{lines}\n}}\n", encoding="utf-8", newline="\n")


def show_list() -> None:
    for no, n in PICKS.items():
        have = sorted(p.name for p in INBOX.glob(f"{stem(no)}_v*.png"))
        print(f"{no:6} {'用 ' + str(n) + ' 号' if n else '还没挑'}  {'、'.join(have) or '（还没画好）'}")
    names = dict.fromkeys(n for _, group, _, _ in WORK for n in group)
    print(f"现在还是临时图的：{'、'.join(n for n in names if temporary(n)) or '没有'}")


def main() -> None:
    for stream in (sys.stdout, sys.stderr):
        try:
            stream.reconfigure(encoding="utf-8")
        except (AttributeError, ValueError):
            pass
    ap = argparse.ArgumentParser(description="第二章的图")
    ap.add_argument("what", nargs="*", default=["all"], help=f"{'、'.join(GROUPS)}、stand-in、measure、list、all；也可以直接写贴图名")
    ap.add_argument("--pick", action="append", default=[], help="试一张：e2-20=2（只这一次有效，不改 PICKS）")
    ap.add_argument("--out", type=Path, default=OUT, help="存到别处（试的时候用）")
    args = ap.parse_args()
    if args.pick and args.out == OUT:
        raise SystemExit("--pick 是试用的，要和 --out 一起写（免得没挑定的图进了游戏）。定了就填进 PICKS")
    for p in args.pick:
        no, n = p.split("=")
        PICKS[no] = int(n)
    d1.OUT, d1.REVIEW = args.out, REVIEW if args.out == OUT else args.out / "_review"
    d1.KINDS.update(NEW_KINDS)
    d1.OUT.mkdir(parents=True, exist_ok=True)
    d1.REVIEW.mkdir(parents=True, exist_ok=True)
    if "list" in args.what:
        return show_list()
    if "measure" in args.what:
        return measure()
    everything = "all" in args.what
    skipped = []
    for group, names, needs, make in WORK:
        if not (everything or group in args.what or any(n in args.what for n in names)):
            continue
        if ready(needs):
            make()
            if needs and args.out == OUT:
                note_made(names, needs)
        else:
            skipped.append(f"  {'、'.join(names)}：少 {missing(needs)}")
    if everything or "stand-in" in args.what:
        stand_in()
    if skipped:  # 放在最后说，不会被前面的一大串盖掉
        print("\n".join([f"跳过了 {len(skipped)} 样（没挑，或者原图还没画好），游戏里留着原来的图或者临时图：", *skipped]))


if __name__ == "__main__":
    main()
