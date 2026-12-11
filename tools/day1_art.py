"""
里程碑 ④：把第 1 天要用的图处理好，放进 src/assets/day/（游戏直接用这些文件）。

做法和 tools/style_draft.py 一样（去背景 → 调色和宣纸纹理 → 缩小到手机上的显示大小 → 描边），
只是多了几类东西的显示大小，并且把「用哪一张候选」写在下面的表里，重跑一遍就能得到同样的结果。
art_inbox/ 里的原图永远不动。

用法：python tools/day1_art.py            # 全部重做
      python tools/day1_art.py kettle      # 只做名字里带 kettle 的
"""
from __future__ import annotations

import shutil
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage

sys.path.insert(0, str(Path(__file__).resolve().parent))
import style_draft as sd  # noqa: E402

ROOT = sd.ROOT
INBOX = ROOT / "art_inbox"
OUT = ROOT / "src" / "assets" / "day"
REVIEW = ROOT / "art_processed" / "_review" / "day1"

# 每类东西在手机上的显示大小（pt，导出像素 = ×2）、描边粗细（导出像素）、要不要水彩晕边
KINDS = {
    **sd.KINDS,
    "canister": {"box_pt": (50, 64), "outline_px": 2.0, "soft_edge": False},
    "kettle": {"box_pt": (80, 72), "outline_px": 2.0, "soft_edge": False},
    "bucket": {"box_pt": (62, 58), "outline_px": 2.0, "soft_edge": False},
    # 两种托盘在游戏里会把中间一段横向拉长（九宫格），这里只导出一个适中的长度
    "tray_tea": {"box_pt": (150, 50), "outline_px": 1.5, "soft_edge": False},
    "tray_serve": {"box_pt": (200, 66), "outline_px": 1.5, "soft_edge": False},
    "table": {"box_pt": (130, 66), "outline_px": 2.0, "soft_edge": False},
    # 纸：对话框、目标、结算单、暂停菜单，四边都会拉长；导出大一点，四个角才清楚
    "panel": {"box_pt": (300, 150), "outline_px": 0.0, "soft_edge": False},
    "hand": {"box_pt": (46, 50), "outline_px": 1.5, "soft_edge": False},
    "steam": {"box_pt": (20, 60), "outline_px": 0.0, "soft_edge": False},
    "fx": {"box_pt": (24, 24), "outline_px": 0.0, "soft_edge": False},
}

# （原图、类别、切成几块、输出的名字）。切开的按从左到右的顺序对应名字
JOBS = [
    ("c6a-1_canisters_v1.png", "canister", ["canister_green", "canister_red", "canister_chrys"]),
    ("c6a-2_kettle_v3.png", "kettle", ["kettle"]),
    ("c6a-3_tea_tray_v1.png", "tray_tea", ["tray_tea"]),
    ("c6a-4_serve_tray_v2.png", "tray_serve", ["tray_serve"]),
    ("c6a-5_bucket_v1.png", "bucket", ["bucket"]),
    ("c6a-6_red_tea_pair_v2.png", "food", ["tea_red_dry", "tea_red"]),
    ("c6a-7_chrys_tea_pair_v2.png", "food", ["tea_chrys_dry", "tea_chrys"]),
    ("c6a-8_green_tea_dry_v1.png", "food", ["tea_green_dry"]),
    ("b1-4_green_tea_v3.png", "food", ["tea_green"]),
    ("c6a-9_tea_table_v3.png", "table", ["table"]),
    ("c6b-2_grandma_walk_v2.png", "character", ["grandma_walk"]),
    ("c6b-3_grandma_impatient_v2.png", "character", ["grandma_impatient"]),
    ("c6b-4_grandma_angry_v1.png", "character", ["grandma_angry"]),
    ("b1-2_grandma_wait_v2.png", "character", ["grandma_wait"]),
    ("b1-3_grandma_happy_v2.png", "character", ["grandma_happy"]),
    ("c6b-1_worker_wait_v3.png", "character", ["worker_wait"]),
    ("c6b2-1_worker_walk_v1.png", "character", ["worker_walk"]),
    ("c6b2-2_worker_happy_v2.png", "character", ["worker_happy"]),
    ("c6b2-3_worker_impatient_v1.png", "character", ["worker_impatient"]),
    ("c6b2-4_worker_angry_v3.png", "character", ["worker_angry"]),
    ("c6c-1_paper_panel_v2.png", "panel", ["panel"]),
    ("c6c-2_hand_v2.png", "hand", ["hand"]),
    ("c6c-3_steam_v1.png", "steam", ["steam"]),
    ("c6c-4_petal_sparkle_v2.png", "fx", ["petal", "sparkle"]),
]

# ③ 已经处理好的成品，直接拿来用（art_processed/b/ 里的文件 → 游戏里的名字）
COPIES = {
    "b2-1_bg_room_v1.webp": "room",
    "b2-2_counter_v2.webp": "counter",
    "b3-1_bubble_v3.webp": "bubble",
    "b3-2_cups_v3_1.webp": "cup_full",
    "b3-2_cups_v3_2.webp": "cup_empty",
    "b3-3_coin_v1.webp": "coin",
    "b3-4_stars_v2_1.webp": "star_full",
    "b3-4_stars_v2_2.webp": "star_empty",
    "b1-7a_btn_wood_v1.webp": "btn_wood",
    "b1-7b_btn_paper_v2.webp": "btn_paper",
    "b1-7c_btn_seal_v2.webp": "btn_seal",
}

TITLE_SRC = "c6c-5_title_xingkai_v2.png"
TITLE_W = 1000  # 标题字导出的宽度（像素）；游戏里按屏幕缩放


def process(src: str, kind: str, names: list[str]) -> None:
    path = INBOX / src
    if not path.exists():
        print(f"跳过（还没有这张原图）：{src}")
        return
    cfg = KINDS[kind]
    original = Image.open(path)
    original.load()
    cut, method = sd.cut_out(original)
    n = len(names)
    cut = sd.clean_alpha(cut) if n > 1 else sd.trim(sd.clean_alpha(cut))
    parts = sd.split_parts(cut, n) if n > 1 else [cut]
    for name, part in zip(names, parts):
        full = sd.stylize(part, cfg["soft_edge"])
        box = (cfg["box_pt"][0] * sd.SCALE, cfg["box_pt"][1] * sd.SCALE)
        export = sd.sharpen(sd.fit_box(full, box))
        export = sd.add_outline(export, cfg["outline_px"])
        export.save(OUT / f"{name}.webp", "WEBP", quality=90, method=6)
        sheet = sd.review_sheet(name, original, full, export, method, kind)
        sheet.convert("RGB").save(REVIEW / f"{name}.png")
        kb = (OUT / f"{name}.webp").stat().st_size / 1024
        print(f"{name}: {src}，{method}；{export.width}×{export.height}px，{kb:.1f}KB")


def make_title() -> None:
    """标题字：白底黑字 → 透明底的米金色字，外面一圈深茶褐描边和一点投影（放在屋顶上也看得清）"""
    path = INBOX / TITLE_SRC
    if not path.exists():
        print(f"跳过（还没有标题字原图）：{TITLE_SRC}")
        return
    g = np.asarray(Image.open(path).convert("L")).astype(np.float32)
    ink = np.clip((235 - g) / 195, 0, 1)  # 墨越黑越不透明；白底变透明
    ys, xs = np.where(ink > 0.1)
    pad = 40
    y0, y1 = max(0, ys.min() - pad), min(g.shape[0], ys.max() + pad)
    x0, x1 = max(0, xs.min() - pad), min(g.shape[1], xs.max() + pad)
    ink = ink[y0:y1, x0:x1]
    s = TITLE_W / ink.shape[1]
    h = round(ink.shape[0] * s)
    a = np.asarray(Image.fromarray((ink * 255).astype(np.uint8)).resize((TITLE_W, h), Image.LANCZOS)).astype(np.float32) / 255

    # 字的颜色：上面浅米色、下面暖金色，带一点宣纸颗粒
    yy = np.linspace(0, 1, h)[:, None]
    top, bottom = np.array([252, 240, 206]), np.array([236, 182, 92])
    rgb = top + (bottom - top) * yy[..., None]
    rgb = rgb * sd.paper_texture((TITLE_W, h), 1.2)[..., None]

    # 描边（6 像素）和右下的投影
    dist = ndimage.distance_transform_edt(a < 0.5)
    stroke = np.clip(6.5 - dist, 0, 1)
    shadow = ndimage.shift(np.maximum(stroke, a), (7, 5), order=1)
    shadow = ndimage.gaussian_filter(shadow, 4) * 0.45

    out = np.zeros((h, TITLE_W, 4), np.float32)
    # 从下往上叠：投影 → 描边 → 字
    def over(color, alpha):
        nonlocal out
        ca = alpha[..., None]
        out[..., :3] = color * ca + out[..., :3] * (1 - ca)
        out[..., 3:] = ca + out[..., 3:] * (1 - ca)
    over(np.array([40, 24, 12], np.float32), shadow)
    over(np.array(sd.INK, np.float32), stroke)
    over(rgb.astype(np.float32), a)
    # out 的颜色是预乘过的，换回普通的
    alpha = np.clip(out[..., 3:], 1e-6, 1)
    col = np.clip(out[..., :3] / alpha, 0, 255)
    img = Image.fromarray(np.dstack([col, out[..., 3:] * 255]).astype(np.uint8), "RGBA")
    img.save(OUT / "title.webp", "WEBP", quality=90, method=6)
    kb = (OUT / "title.webp").stat().st_size / 1024
    print(f"title: {TITLE_SRC}；{img.width}×{img.height}px，{kb:.1f}KB")


def main() -> None:
    for stream in (sys.stdout, sys.stderr):
        try:
            stream.reconfigure(encoding="utf-8")
        except (AttributeError, ValueError):
            pass
    only = sys.argv[1] if len(sys.argv) > 1 else ""
    OUT.mkdir(parents=True, exist_ok=True)
    REVIEW.mkdir(parents=True, exist_ok=True)
    for src, name in COPIES.items():
        if only and only not in name:
            continue
        shutil.copyfile(ROOT / "art_processed" / "b" / src, OUT / f"{name}.webp")
        print(f"{name}: 用 ③ 的成品 {src}")
    for src, kind, names in JOBS:
        if only and not any(only in n for n in names):
            continue
        process(src, kind, names)
    if not only or only in "title":
        make_title()


if __name__ == "__main__":
    main()
