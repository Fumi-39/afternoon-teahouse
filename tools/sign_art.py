"""
招牌上的「清风茶馆」四个字（卡 B6）：把 Astra 写的毛笔字（白底黑字）做成刻在木招牌上、描了金的样子。

字不再由网页用字体来写（每台手机上的字体不一样，iPhone 上会变成普通的黑体），
而是直接画进背景图里，所以谁的手机上看到的都一模一样。

用法：
  python tools/sign_art.py            把 art_inbox/ 里所有 b6-*_sign_*.png 都试一遍，出候选图
  （正式用哪一张，写在 make_loading_art.py 的 SIGN_SRC 里）

读（原图永远不动）：
  art_inbox/b6-*_sign_*.png              Astra 写的字，白底黑字
  src/assets/loading/front.webp          只用来量画面大小；候选图是在「没写字的背景」上画的，见 make_loading_art.py

写：
  art_processed/_review/b6_sign.png      给小克审图用：每个候选的字形（放大）和放到招牌上的样子
  public/samples/sign_<编号>.webp        给 Fumi 挑的候选图（门口那一块，和手机上一样大）
"""
from __future__ import annotations

import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage

import style_draft as sd

ROOT = Path(__file__).resolve().parent.parent
INBOX = ROOT / "art_inbox"
REVIEW = ROOT / "art_processed" / "_review"
SAMPLES = ROOT / "public" / "samples"

# 招牌板面（木框以内那一块）在背景成品（2408×860）里的位置：左、上、右、下。在第三张门脸上量的
SIGN_FACE = (1006, 236, 1404, 311)
CHAR_H = 58          # 四个字整体的高度（像素）。板面高 75，上下各留 8 左右
PITCH_GAP = 0.42     # 字和字之间空多少（占最宽那个字的比例）
MAX_FILL = 0.82      # 四个字最多占板面宽度的多少
SS = 4               # 先放大 4 倍画，再缩回去，边缘才圆润

GOLD_TOP = np.array([250, 232, 178], np.float32)      # 金字：上面亮一点
GOLD_BOTTOM = np.array([232, 190, 106], np.float32)   # 下面深一点
CARVE_DARK = np.array([92, 56, 22], np.float32)       # 刻痕背光的一侧（左上）
CARVE_LIGHT = np.array([255, 246, 214], np.float32)   # 刻痕迎光的一侧（右下）


def load_glyphs(path: Path) -> list[tuple[np.ndarray, int, int]]:
    """白底黑字的一行四个字 → 四块「墨」的遮罩（0～1），外加每个字相对整行的位置。

    返回的每一项是 (遮罩, 左, 上)：遮罩裁到刚好包住这个字，左、上是它在整行墨迹范围里的位置。
    切字的办法：不按竖缝切（隶书的字很宽，「清」的长横会伸到「风」的撇脚上面，中间没有一条干净的竖缝），
    而是先找出一块一块连在一起的墨（一个字由几块组成，比如三点水的三个点），
    再看每一块的中心离哪个字最近，就归给哪个字。四个字差不多等宽，所以四个字的中心先猜在整行的 1/8、3/8、5/8、7/8，再修正几轮。
    """
    g = np.asarray(Image.open(path).convert("L")).astype(np.float32) / 255
    ink = np.clip((0.72 - g) / (0.72 - 0.25), 0, 1)          # 0.72 以上算纸，0.25 以下算墨
    lab, n = ndimage.label(ink > 0.35)
    if n == 0:
        raise SystemExit(f"{path.name}：没找到字")
    sizes = ndimage.sum(ink > 0.35, lab, range(1, n + 1))
    boxes = ndimage.find_objects(lab)
    # 太小的墨点不要（万一有溅出来的）：小于最大那一块的 0.4%
    parts = [(i + 1, boxes[i]) for i in range(n) if sizes[i] >= max(sizes.max() * 0.004, 20)]
    x0 = min(b[1].start for _, b in parts)
    x1 = max(b[1].stop for _, b in parts)
    y0 = min(b[0].start for _, b in parts)
    centres = [x0 + (x1 - x0) * (k + 0.5) / 4 for k in range(4)]
    groups: list[list] = []
    for _ in range(6):
        groups = [[] for _ in range(4)]
        for label, b in parts:
            cx = (b[1].start + b[1].stop) / 2
            groups[int(np.argmin([abs(cx - c) for c in centres]))].append((label, b))
        if any(not grp for grp in groups):
            raise SystemExit(f"{path.name}：分不出四个字（有一个位置上没有墨）")
        centres = [(min(b[1].start for _, b in grp) + max(b[1].stop for _, b in grp)) / 2 for grp in groups]
    out = []
    for grp in groups:
        gx0, gx1 = min(b[1].start for _, b in grp), max(b[1].stop for _, b in grp)
        gy0, gy1 = min(b[0].start for _, b in grp), max(b[0].stop for _, b in grp)
        pad = 3                                               # 边上半透明的那一圈也带上
        gx0, gy0 = max(gx0 - pad, 0), max(gy0 - pad, 0)
        gx1, gy1 = min(gx1 + pad, ink.shape[1]), min(gy1 + pad, ink.shape[0])
        own = np.isin(lab[gy0:gy1, gx0:gx1], [label for label, _ in grp])
        own = ndimage.binary_dilation(own, iterations=pad)    # 只取这个字自己的墨，旁边的字伸过来的不要
        out.append((ink[gy0:gy1, gx0:gx1] * own, gx0 - x0, gy0 - y0))
    return out

def layout_mask(glyphs: list, size: tuple[int, int], face: tuple[int, int, int, int] = SIGN_FACE) -> np.ndarray:
    """把四个字排到招牌板面的正中：大小按整行的高度一起缩（字和字之间原来的大小关系不变），
    每个字的中心左右等距，上下保持它在原来那一行里的高低。返回和画面一样大的遮罩（0～1）。"""
    W, H = size
    row_h = max(top + m.shape[0] for m, _, top in glyphs)
    s = CHAR_H / row_h
    widest = max(m.shape[1] for m, _, _ in glyphs) * s
    pitch = widest * (1 + PITCH_GAP)
    face_w = face[2] - face[0]
    if pitch * 3 + widest > face_w * MAX_FILL:                # 太宽了：整体再缩小一点
        k = face_w * MAX_FILL / (pitch * 3 + widest)
        s, widest, pitch = s * k, widest * k, pitch * k
    cx = (face[0] + face[2]) / 2
    cy = (face[1] + face[3]) / 2
    canvas = Image.new("L", (W * SS, H * SS), 0)
    for i, (m, _, top) in enumerate(glyphs):
        gw, gh = max(1, round(m.shape[1] * s * SS)), max(1, round(m.shape[0] * s * SS))
        im = Image.fromarray((m * 255).astype(np.uint8)).resize((gw, gh), Image.LANCZOS)
        gx = (cx + (i - 1.5) * pitch) * SS - gw / 2
        gy = (cy - row_h * s / 2 + top * s) * SS
        canvas.paste(im, (round(gx), round(gy)), im)
    return np.asarray(canvas.resize((W, H), Image.LANCZOS)).astype(np.float32) / 255


def shift(a: np.ndarray, dx: float, dy: float) -> np.ndarray:
    return ndimage.shift(a, (dy, dx), order=1, mode="constant", cval=0.0)


def paint(rgb: np.ndarray, mask: np.ndarray) -> np.ndarray:
    """在画面（浮点 RGB）上按遮罩画出「刻进木头、描了金」的字。光从左上来：
    刻痕的左上沿背光发暗，右下沿迎光发亮；字的外面一圈木头略暗，字就立得住。"""
    H, W = mask.shape
    m = np.clip(mask, 0, 1)
    out = rgb.copy()
    # 1. 字外面的一圈暗、右下方的一点投影（让金字从木纹里跳出来，不靠描黑边）
    halo = np.clip(ndimage.gaussian_filter(m, 2.4) * 1.5, 0, 1)
    drop = np.clip(ndimage.gaussian_filter(shift(m, 1.2, 1.8), 1.1), 0, 1)
    dark = np.clip(0.34 * halo + 0.42 * drop, 0, 0.62)[..., None]
    out = out * (1 - dark) + np.array([44, 26, 12], np.float32) * dark
    # 2. 金色：上亮下深，再带一点水彩的深浅和宣纸的颗粒，不然像贴上去的平涂
    ys = np.nonzero(m.max(axis=1) > 0.05)[0]
    t = np.clip((np.arange(H, dtype=np.float32) - ys.min()) / max(ys.max() - ys.min(), 1), 0, 1)[:, None, None]
    gold = GOLD_TOP * (1 - t) + GOLD_BOTTOM * t
    rng = np.random.default_rng(39)
    mottle = ndimage.gaussian_filter(rng.standard_normal((H, W)).astype(np.float32), 5.0)
    mottle = mottle / max(float(np.abs(mottle).max()), 1e-6)
    grain = sd.paper_texture((W, H), 1.0, seed=7) - 1
    gold = gold * (1 + 0.07 * mottle + 0.6 * grain)[..., None]
    # 3. 刻痕：左上沿暗、右下沿亮
    soft = ndimage.gaussian_filter(m, 0.6)
    rim_dark = np.clip(m - shift(soft, 1.3, 1.3), 0, 1)[..., None]
    rim_light = np.clip(m - shift(soft, -1.1, -1.1), 0, 1)[..., None]
    gold = gold * (1 - 0.58 * rim_dark) + CARVE_DARK * 0.58 * rim_dark
    gold = gold * (1 - 0.34 * rim_light) + CARVE_LIGHT * 0.34 * rim_light
    a = m[..., None]
    return np.clip(out * (1 - a) + gold * a, 0, 255)


def candidates() -> list[Path]:
    return sorted(INBOX.glob("b6-*_sign_*.png"))


def main() -> None:
    for stream in (sys.stdout, sys.stderr):
        try:
            stream.reconfigure(encoding="utf-8")
        except (AttributeError, ValueError):
            pass
    import make_loading_art as mla   # 背景怎么做的只写在那一处

    bare = mla.background_before_sign()                       # 没写字、没调色的背景（2408×860）
    W, H = bare.size
    base = np.asarray(bare).astype(np.float32)
    REVIEW.mkdir(parents=True, exist_ok=True)
    tiles = []
    for n, path in enumerate(candidates(), 1):
        try:
            glyphs = load_glyphs(path)
        except SystemExit as e:
            print(f"[跳过] {e}")
            continue
        mask = layout_mask(glyphs, (W, H))
        done = mla.finish(Image.fromarray(paint(base, mask).astype(np.uint8), "RGB"))
        # 给 Fumi 看的：门口那一块（招牌、灯笼、门），按 2 倍屏的大小
        crop = done.crop((764, 150, 1644, 620))
        crop.save(SAMPLES / f"sign_{n}.webp", "WEBP", quality=86, method=6)
        # 给小克审的：字形放大（黑白）+ 招牌近景放大 3 倍
        gh = max(m.shape[0] + top for m, _, top in glyphs)
        gw = max(m.shape[1] + left for m, left, _ in glyphs)
        raw = Image.new("L", (gw, gh), 255)
        for m, left, top in glyphs:
            raw.paste(Image.fromarray((255 - m * 255).astype(np.uint8)), (int(left), int(top)))
        raw = raw.resize((880, round(gh * 880 / gw)), Image.LANCZOS).convert("RGB")
        near = done.crop((980, 215, 1430, 335)).resize((1350, 360), Image.LANCZOS)
        tiles.append((f"{n}. {path.name}", raw, near, crop))
        print(f"{n}. {path.name}：四个字的宽 {[m.shape[1] for m, _, _ in glyphs]}，高 {[m.shape[0] for m, _, _ in glyphs]}（原图像素）")
    if not tiles:
        print("art_inbox/ 里没有能用的 b6-*_sign_*.png")
        return
    sheet_h = sum(40 + max(t[1].height, t[2].height) + 20 + t[3].height + 30 for t in tiles) + 20
    sheet = Image.new("RGB", (2300, sheet_h), sd.LIGHT_BG)
    d = ImageDraw.Draw(sheet)
    y = 16
    for label, raw, near, crop in tiles:
        d.text((24, y), label, fill=sd.INK, font=sd.font(26))
        y += 40
        sheet.paste(raw, (24, y))
        sheet.paste(near, (930, y))
        y += max(raw.height, near.height) + 20
        sheet.paste(crop, (24, y))
        y += crop.height + 30
    sheet.save(REVIEW / "b6_sign.png")
    print(f"一览图：art_processed/_review/b6_sign.png（{len(tiles)} 个候选）")


if __name__ == "__main__":
    main()
