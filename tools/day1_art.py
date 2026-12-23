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
from PIL import Image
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
    # 两种托盘在游戏里会把中间一段横向拉长（九宫格），这里只导出一个适中的长度。
    # aa：描边带抗锯齿（托盘长长的上下沿，不加的话描边一格一格地跳，像锯齿；2026-12-19 起）
    "tray_tea": {"box_pt": (150, 50), "outline_px": 1.5, "soft_edge": False, "aa": True},
    "tray_serve": {"box_pt": (200, 66), "outline_px": 1.5, "soft_edge": False, "aa": True},
    "table": {"box_pt": (130, 66), "outline_px": 2.0, "soft_edge": False},
    # 纸：对话框、目标、结算单、暂停菜单，四边都会拉长；导出大一点，四个角才清楚
    "panel": {"box_pt": (300, 150), "outline_px": 0.0, "soft_edge": False},
    "hand": {"box_pt": (46, 50), "outline_px": 1.5, "soft_edge": False},
    "steam": {"box_pt": (20, 60), "outline_px": 0.0, "soft_edge": False},
    "fx": {"box_pt": (24, 24), "outline_px": 0.0, "soft_edge": False},
    # 小圆凳：导出成 SEATED_STOOL 写的高度（108）；坐姿图里的凳子要宽一点（奶奶 142、小哥 128，单画的 123），
    # 所以游戏里把空凳子横着放大 1.1 倍、竖着 0.96 倍、抬高 7（DayScene），换图时凳子差不多不跳。这里的框只是上限。
    # 学生妹妹小一号（第 4 天起），她图里的凳子只有 121～123 宽，比空凳子窄，坐下时凳脚往里收，见 src/data/figures.ts
    "stool": {"box_pt": (90, 90), "outline_px": 2.5, "soft_edge": True},
    # 第 2 天起（2026-12-18 D5）：泥炉和放在上面的蒸笼。盖着的蒸笼、打开的一笼小笼包用同一个框，
    # 两张图是同一张原图改出来的，大小、位置几乎一样，蒸好时换图不跳
    "stove": {"box_pt": (90, 60), "outline_px": 2.0, "soft_edge": False},
    "steamer": {"box_pt": (70, 70), "outline_px": 2.0, "soft_edge": False, "aa": True},
    # 端给客人的点心（小笼包、桂花糕；2026-12-19 D6 照柜台的角度重画以后）：从前面稍微往下看，图是扁的（约 2:1），
    # 所以框比 food 宽（72pt，比一杯茶宽一些，和真的一笼、一盘差不多）；描边带抗锯齿。
    # 出餐台上一格放不下这么宽，游戏里会缩到一格宽（CounterView.serveItemScale）
    "dish": {"box_pt": (72, 60), "outline_px": 2.0, "soft_edge": True, "aa": True},
    # 第 3 天的蜜罐（2026-12-19 D7 照柜台的角度重画）：矮胖、木勺往右上伸，图是横的（约 4:3）
    "honey": {"box_pt": (60, 50), "outline_px": 2.0, "soft_edge": False, "aa": True},
    # 学生妹妹（第 4 天起）：比奶奶、小哥小一号，框的高度是 character 的 0.9（src/data/figures.ts 的 KIND_SIZE；
    # Fumi 2026-12-20 说她应该稍微小一点）。改了比例要同时改那边和下面 TRIOS 里她坐姿的高度
    "child": {**sd.KINDS["character"], "box_pt": (110, 135)},
    # 小铺（2026-12-21 卡 D10，v0.4.3）。框按游戏里最大的用处定：小铺卡片上的图约 200×110 单位，
    # 店堂里按 src/scenes/day/shopDecor.ts 写的宽度缩小。
    # 摆在柜台、茶桌上的（瓜子碟；铜壶用上面的 "kettle"）和别的柜台东西一样描边；
    # 挂在店堂里的四样不描边：和店堂背景里画的灯笼、柜子一样是画出来的样子。而且描边是沿所有透明的边画的，
    # 鸟笼笼条之间、宫灯的穗子、留声机的镂空都会被描粗
    "shop_dish": {"box_pt": (100, 50), "outline_px": 1.5, "soft_edge": False, "aa": True},
    # 留声机：店堂里用连小花几的整件（gramophone_stand，游戏里 270 单位高）；小铺卡片上的图（gramophone）从同一张原图里
    # 只切出留声机（见下面 BOTTOM_CUTS），连花几的整件太瘦高，放进卡片的图框里留声机只有一点点大
    "gramophone": {"box_pt": (80, 80), "outline_px": 0.0, "soft_edge": False},
    "gramophone_stand": {"box_pt": (60, 135), "outline_px": 0.0, "soft_edge": False},
    "palace_lantern": {"box_pt": (80, 120), "outline_px": 0.0, "soft_edge": False},
    "landscape_scroll": {"box_pt": (230, 90), "outline_px": 0.0, "soft_edge": False},
    "bird_cage": {"box_pt": (64, 96), "outline_px": 0.0, "soft_edge": False},
}

# 坐着的客人（2026-12-11 C8）：一张图里从左到右画了「等着、不耐烦、开心」三个姿势。
# 三个用同一个缩放，按脚底那一带（凳腿和鞋）的中心和最下沿对齐，导出成一样大的图，游戏里换图时人不会跳。
# 缩放：第一个姿势（等着）从头顶到脚底 300 像素（站着的图是 310，坐下来矮一点；头的大小和站着时差不多）。
# （原图、三个输出的名字、等着的姿势要多高（导出像素，不算描边））。
# 原图也可以写成三张的列表：三个姿势各从哪一张里取（第 1 个姿势从第 1 张取第 1 个，以此类推）；
# 这时按凳脚对齐（几张原图里凳子画得高矮不一样，按鞋底对齐的话凳脚会动），见 process_trio_mixed
TRIOS = [
    ("c8-2_grandma_sit_v2.png", ["grandma_sit_wait", "grandma_sit_impatient", "grandma_sit_happy"], 300),
    ("c8-3_worker_sit_v1.png", ["worker_sit_wait", "worker_sit_impatient", "worker_sit_happy"], 300),
    # 第 4 天的学生妹妹（2026-12-20 D8）：Fumi 分开挑的，等着、开心用 3 号里的，等久了用 2 号里的（托腮）。
    # 她小一号：等着的姿势 270 像素高（300 × 0.9，见上面 KINDS 的 "child"）
    (
        ["d8-5_student_sit_v3.png", "d8-5_student_sit_v2.png", "d8-5_student_sit_v3.png"],
        ["student_sit_wait", "student_sit_impatient", "student_sit_happy"],
        270,
    ),
]
# 凳子画高了的那一张：把凳面到横撑之间那一段压矮，人和凳面跟着往下坐（2026-12-21）。
# 学生妹妹的托腮取自 2 号原图，2 号的凳子从凳面到横撑比 3 号高约 2.5 个导出像素（凳脚底、横撑两张一样高），
# 按凳脚对齐以后她和凳面比另外两张高一点，换表情时看得出往上坐了一下（Fumi 12-21 试玩时看到的）。
# （输出的名字 → 从凳脚底往上数的原图像素：要压的那一段的下沿、上沿，压掉几行）。
# 下沿是横撑的上沿；上沿比凳面最低的那块下沿（两条里侧凳腿之间的空当上沿）高 2 个原图像素，
# 凳面两边比中间高，整个凳面差不多都在这一段上面，跟着整块往下挪。这一段里只有凳腿、凳腿之间的空当和她的小腿，压矮了看不出来。
# 是在原图里量的（凳面两边最宽的地方、凳面下沿、横撑上下沿，三张都换算成导出像素比）；换了原图要重新量
SEAT_SQUASH = {"student_sit_impatient": (121, 166, 8)}
# 空座位上摆的小圆凳：和坐姿图里的凳子差不多大（凳面刚好从茶桌后面露出一点）
SEATED_STOOL = ("c8-1_stool_v1.png", "stool", 108)

# （原图、类别、切成几块、输出的名字）。切开的按从左到右的顺序对应名字
JOBS = [
    ("c6a-1_canisters_v1.png", "canister", ["canister_green", "canister_red", "canister_chrys"]),
    ("c6a-2_kettle_v3.png", "kettle", ["kettle"]),
    ("c6a-3_tea_tray_v1.png", "tray_tea", ["tray_tea"]),
    # 出餐托盘：2026-12-19 D6 照茶盘的角度重画。小克先挑了 3 号，Fumi 看了 v0.3.1 说 2 号的角度更好，换成 2 号
    ("d6-4_serve_tray_v2.png", "tray_serve", ["tray_serve"]),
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
    # 第 2 天（D5）：泥炉 v3
    ("d5a-1_stove_v3.png", "stove", ["stove"]),
    # 蒸笼和小笼包：2026-12-19 D6 照柜台的角度重画（d6-1 v1），Fumi 看了 v0.3.1 说底要厚一点、叠起来才合理，
    # 卡 D6b 在 d6-1 v1 上把竹壁加高，小克挑 1 号（竹壁是原来的 1.6 倍；2 号一样高，但盖子竹缝里有绿色、粉色的脏点；
    # 3 号最厚，可放到托盘和点单气泡里像竹桶、包子露得最少）。盖笼、打开的一笼是同一张改出来的，换图不跳
    ("d6b-2_steamer_lid_v1.png", "steamer", ["steamer_lid"]),
    ("d6b-1_steamer_xlb_v1.png", "steamer", ["steamer_xlb"]),
    ("d6b-1_steamer_xlb_v1.png", "dish", ["xiaolongbao"]),
    # 第 3 天：笼装桂花糕用和小笼包同号（1 号）加高的那一笼改的（换图不跳）；
    # 盘装的原味、淋蜜 Fumi 让小克挑，挑了 d6-5 / d6-6 的 2 号（盘子最贴柜台的角度，两张轮廓几乎重合，换图不跳）
    ("d6b-3_steamer_cake_v1.png", "steamer", ["steamer_cake"]),
    ("d6-6_cake_plain_v2.png", "dish", ["osmanthus"]),
    ("d6-5_cake_honey_v2.png", "dish", ["osmanthus_honey"]),
    # 蜜罐：D7 三张先用 1 号（蜜从罐口流下来、木勺上挂着一滴，最清楚），等 Fumi 挑
    ("d7-1_honey_v1.png", "honey", ["honey_pot"]),
    # 第 4 天（2026-12-20）：学生妹妹的标准形象（Fumi 12-19 选的 D5b-1 v2，也是开门对话里她说话时站着的图）；
    # 小满的标准形象（Fumi 选的 D5b-2 v1）：开门对话里小满说话时站在左边（以前只有奶奶，小满说话时奶奶变淡）。
    # 学生妹妹的图都用小一号的 "child" 框（Fumi 12-20 说她应该比奶奶、小哥稍微小一点）
    ("d5b-1_student_wait_v2.png", "child", ["student_wait"]),
    ("d5b-2_xiaoman_v1.png", "character", ["xiaoman"]),
    # 学生妹妹的四个动作（D8，照标准形象画的，每样 3 张）：Fumi 12-20 挑的走路 3 号、开心 2 号、等久了 1 号、生气走了 2 号
    # （站着的开心游戏里用不上：开心时一定坐着；和奶奶、小哥一样也做一张备用）
    ("d8-1_student_walk_v3.png", "child", ["student_walk"]),
    ("d8-2_student_happy_v2.png", "child", ["student_happy"]),
    ("d8-3_student_impatient_v1.png", "child", ["student_impatient"]),
    ("d8-4_student_angry_v2.png", "child", ["student_angry"]),
    # v0.4.3 小铺的东西（2026-12-21 卡 D10，各 3 张）：小克挑的（帮手盲挑、核实员核对，见 ART_LOG「卡 D10」），等 Fumi 看
    ("d10-2_kettle_brass_v3.png", "kettle", ["kettle_brass"]),
    ("d10-3_seed_dish_v1.png", "shop_dish", ["shop_dish"]),
    # 留声机：d10-4 摆在柜顶上会被气泡挡住，改用补画的「放在小花几上」（卡 D10b）
    # 挑 v1（帮手盲挑、核实员核对都选它）：唱针落在唱片最里圈的黑纹上，v2 的针在红标签上、v3 的针戳在中心轴上
    ("d10-8_gramophone_stand_v1.png", "gramophone_stand", ["gramophone_stand"]),
    ("d10-8_gramophone_stand_v1.png", "gramophone", ["gramophone"]),
    ("d10-5_palace_lantern_v1.png", "palace_lantern", ["palace_lantern"]),
    ("d10-6_landscape_scroll_v2.png", "landscape_scroll", ["landscape_scroll"]),
    # 鸟笼 v0.4.4 换成重画的 d10-9（卡 D10c：从下往上看、顶上有木钩、杯口没有笼条）；v0.4.3 用的是 d10-7 v3
    ("d10-9_bird_cage_v2.png", "bird_cage", ["bird_cage"]),
]

# 去背景以后、缩小之前，按顺序改某些框（坐标是原图的像素，左上右下）。只有框和门槛两项时：透明度低于门槛的变成全透明。
# 第三项（可以没有）换一种做法：
#   ("pale", n)：只清透明度低于门槛、而且发白（R−B 小于 n）的像素（弯的笼条上的雾，笼条是金黄的，R−B 大）；
#   ("bars", 行)：框里只留竖笼条所在的那几列（在框外干净的那一行量透明度高于门槛的列，左右各放宽 1 像素），别的全清掉；
#   ("tile", 起, 止)：框里整块换成同几列第 起～止 行那一段（框外干净的一段竖笼条），竖着重复铺满（门槛不用）；
#   ("over", 起, 止)：把同几列第 起～止 行那一段按透明度叠在框里上面，不够长就竖着重复（补画被挡住的笼条；门槛不用）。
# bird_cage：d10-9 v2 笼子左边笼壁、左上笼顶画了一大片半透明的白色反光，雾心透明度 240～250、颜色近白，
# 和笼条一样「实」，只按门槛清不掉（v0.4.4 挑图的帮手和核实员试出来的做法）：
#   笼壁那一段的笼条是竖直的：整块换成同几列在杯子下面干净的一段（第 1076～1131 行；杯子下沿约 1066、下横圈上沿约 1138），
#   框右边停在 349（再往右是鸟嘴尖；评审原来的「只留笼条那几列」框到 368，把嘴尖切掉了，还会在笼条右沿留两道白边）；
#   笼顶的笼条是弯的：清透明度不到 247 而且发白的，再清不到 200 的；两道横圈之间、鸟肚子下面那一小截笼条残影
#   只有淡雾，清不到 200 的（框不碰脚趾）；整张图透明度 1～7 的薄膜也清掉。
#   右上两根弯笼条交汇处那条半透明的缝是笼条的过渡，不清（清了反而起锯齿）。
#   再补三段被挡住的前排笼条（从同一根笼条在栖杆下面干净的一段取）：鸟嘴前面那根（x 368～385），
#   让嘴尖从笼条左边露出来，鸟嘴就在笼条后面了；小水杯前面两根（x 251～268、308～325），杯子就挂在笼子里了。
#   被鸟脸挡住的 x≈439 那根补不了（会正好压在鸟眼睛上）。
#   （v0.4.3 用的 d10-7 v3 是在 (175,600,265,830)、(215,420,400,560) 两个框里清不到 230 的黄雾）
# gramophone_stand：d10-8 v1 前后腿之间的窄缝（6～9 像素）里有一层很淡的膜（透明度 16～40），白底上放大能看出一丝粉色
CutRule = (
    tuple[tuple[int, int, int, int], int]
    | tuple[tuple[int, int, int, int], int, tuple[str, int]]
    | tuple[tuple[int, int, int, int], int, tuple[str, int, int]]
)
ALPHA_CUTS: dict[str, list[CutRule]] = {
    "bird_cage": [
        ((158, 735, 349, 919), 0, ("tile", 1076, 1131)),
        ((172, 495, 368, 640), 247, ("pale", 110)),
        ((172, 495, 368, 640), 200),
        ((172, 640, 368, 735), 200),
        ((434, 950, 448, 968), 200),
        ((368, 746, 385, 782), 0, ("over", 1030, 1066)),
        ((251, 905, 268, 1072), 0, ("over", 1072, 1134)),
        ((308, 905, 325, 1072), 0, ("over", 1072, 1134)),
        ((0, 0, 1024, 1536), 8),
    ],
    "gramophone_stand": [((574, 1075, 582, 1341), 50), ((210, 1090, 219, 1191), 50)],
}

# 去背景以后、缩小之前，只留上半截（坐标是原图的像素）：(从第几行起全部不要, 底座那一条从第几行起, 底座左边, 底座右边)。
# 底座那一条里，留声机木箱底座以外的像素（后面露出来的花几面）也不要。
# gramophone：d10-8 v1 木箱底座的下沿在 854～856 行（深色描边），底座左右在 195～612；底座两边从 812 行起露出花几面
BOTTOM_CUTS: dict[str, tuple[int, int, int, int]] = {
    "gramophone": (858, 812, 195, 613),
}

# 上面两张表量的时候，原图是多大（宽, 高）。坐标是写死的原图像素：换了一张大小不同的原图（重画了），
# 框会落到别处或者被悄悄截短，清错了也看不出来。所以大小对不上、框超出原图就停下来报错（v0.4.3 复查时加的）
CUT_SRC_SIZE: dict[str, tuple[int, int]] = {
    "bird_cage": (1024, 1536),  # d10-9 v2（d10-7 v3 也是这么大）
    "gramophone_stand": (793, 1983),
    "gramophone": (793, 1983),
}


def _check_cuts(name: str, size: tuple[int, int]) -> None:
    """ALPHA_CUTS、BOTTOM_CUTS 的框和这张原图对得上（大小一样、框在图里、框不是空的）"""
    if name not in ALPHA_CUTS and name not in BOTTOM_CUTS:
        return
    want = CUT_SRC_SIZE.get(name)
    if want != size:
        raise ValueError(f"{name}：原图是 {size[0]}×{size[1]}，量框时的原图是 {want}，换了原图要重新量 ALPHA_CUTS / BOTTOM_CUTS")
    w, h = size
    for rule in ALPHA_CUTS.get(name, []):
        x0, y0, x1, y1 = rule[0]
        if not (0 <= x0 < x1 <= w and 0 <= y0 < y1 <= h):
            raise ValueError(f"{name}：ALPHA_CUTS 的框 {(x0, y0, x1, y1)} 超出原图 {w}×{h} 或者是空的")
        if len(rule) > 2:
            how, *args = rule[2]
            if how not in ("bars", "pale", "tile", "over"):
                raise ValueError(f"{name}：ALPHA_CUTS 不认识的清法 {how}")
            if len(args) != (2 if how in ("tile", "over") else 1):
                raise ValueError(f"{name}：ALPHA_CUTS 的 {how} 后面跟的数不对：{rule[2]}")
            if how == "bars" and not (0 <= args[0] < h and not y0 <= args[0] < y1):
                raise ValueError(f"{name}：ALPHA_CUTS 量笼条的那一行 {args[0]} 要在原图里、在框外")
            if how in ("tile", "over"):
                s0, s1 = args
                if not (0 <= s0 < s1 <= h and (s1 <= y0 or s0 >= y1)):
                    raise ValueError(f"{name}：ALPHA_CUTS 取笼条的那一段 {s0}～{s1} 要在原图里、和框不重叠")
    if name in BOTTOM_CUTS:
        bottom, band, x0, x1 = BOTTOM_CUTS[name]
        if not (0 <= band < bottom <= h and 0 <= x0 < x1 <= w):
            raise ValueError(f"{name}：BOTTOM_CUTS {BOTTOM_CUTS[name]} 超出原图 {w}×{h} 或者是空的")


def apply_alpha_cuts(name: str, cut: Image.Image) -> Image.Image:
    """按 ALPHA_CUTS 的顺序改去好背景的原图（原图大小，还没缩小）"""
    for rule in ALPHA_CUTS.get(name, []):
        (x0, y0, x1, y1), keep_from = rule[0], rule[1]
        arr = np.asarray(cut.convert("RGBA")).copy()
        blk = arr[y0:y1, x0:x1, 3]
        how = rule[2][0] if len(rule) > 2 else ""
        if how == "":
            blk[blk < keep_from] = 0
        elif how == "pale":
            rb = arr[y0:y1, x0:x1, 0].astype(int) - arr[y0:y1, x0:x1, 2].astype(int)
            blk[(blk < keep_from) & (rb < rule[2][1])] = 0
        elif how == "bars":  # 只留竖笼条所在的列
            ref = arr[rule[2][1], :, 3] > keep_from
            cols = ref.copy()
            cols[1:] |= ref[:-1]
            cols[:-1] |= ref[1:]
            blk[:, ~cols[x0:x1]] = 0
        else:  # "tile"、"over"：同几列第 s0～s1 行那一段竖着重复，铺满框的高
            s0, s1 = rule[2][1], rule[2][2]
            rows = (np.arange(y1 - y0) % (s1 - s0)) + s0
            seg = arr[rows, x0:x1].astype(np.float64)
            if how == "tile":
                arr[y0:y1, x0:x1] = seg.astype(np.uint8)
            else:  # 按透明度叠在上面（正常的「盖上去」）
                dst = arr[y0:y1, x0:x1].astype(np.float64)
                sa, da = seg[..., 3:] / 255, dst[..., 3:] / 255
                oa = sa + da * (1 - sa)
                rgb = (seg[..., :3] * sa + dst[..., :3] * da * (1 - sa)) / np.maximum(oa, 1e-6)
                arr[y0:y1, x0:x1, :3] = np.clip(np.round(rgb), 0, 255).astype(np.uint8)
                arr[y0:y1, x0:x1, 3] = np.clip(np.round(oa[..., 0] * 255), 0, 255).astype(np.uint8)
        cut = Image.fromarray(arr, "RGBA")
    return cut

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

# 泥炉的「锅前沿」那一层（2026-12-19）：蒸笼坐进锅里，锅的前沿和锅外壁要挡住笼底，看起来才是坐在锅里，
# 不是摆在锅前面。从处理好的 stove.webp 里只留下锅内口前沿那条弧线以下的部分，存成 stove_front.webp，
# 游戏里画在蒸笼上面（CounterView）。弧线是在 stove.webp（188×126）上量的：锅内口是个椭圆，
# 中心 (94, 25.5)、半宽 81、半高 15.5（量了 7 列，前沿亮边的位置都差不到 1 像素）。换了泥炉的图要重新量。
STOVE_LIP = (94.0, 25.5, 81.0, 15.5)

# 章末剧情的整幅插图（第一章结尾，2026-12-21 卡 D9）：不去背景，整张缩放到 STORY_H 高，调色、加宣纸纹理
# （和店堂背景一样的做法：style_draft.py 的 room），存进 src/assets/later/story/（第一次打开不用下，后台慢慢下）。
# 游戏里铺满屏幕、再慢慢推近 4%（StoryScene）：导出得比画面的 860 高一点，最宽的屏幕（约 2.17:1）铺满再推近也几乎不用放大。
# （原图、输出的名字）。名字对应 src/data/ending.ts 里每一页的 image（去掉 story_）
STORY_OUT = ROOT / "src" / "assets" / "later" / "story"
STORY_H = 940
SCENES: list[tuple[str, str]] = [
    ("d9-1_ending_door_v3.png", "c1_door"),
    # ② Fumi 看过 v0.4.0 说小满脸显老，v0.4.1 换成重画的 d9-2c 3 号；Fumi 看过 v0.4.1 说那张小满没看外婆、错得更多，
    # 上一版的朝向和表情都对，只是有法令纹。所以 v0.4.2 回到 d9-2b，只用 SCENE_FIXES 擦掉脸上的几道线（卡 D9d）。
    # ④ 原来的 d9-4 茶亭不像茶亭、门口台阶直接下到水里，v0.4.1 换成 d9-4c（卡 D9c）；Fumi 看过 v0.4.1 说对岸茶亭的石台
    # 直接接到水里、对岸的人走在水边窄路上，v0.4.2 换成第三次画的 d9-4e 3 号（卡 D9d）：对岸也是石栏杆加宽街，茶亭在干地上
    ("d9-2b_ending_sip_v1.png", "c1_sip"),
    ("d9-3b_ending_smile_v1.png", "c1_smile"),
    ("d9-4e_ending_pavilion_v3.png", "c1_pavilion"),
]

# 原图上的局部修补（缩放之前做，坐标是原图的像素，左上右下）。
# c1_pavilion：老茶亭「空了好些年」，可对岸茶亭里铜壶下的小炭炉炉口画出了一点橘红的火光（d9-4e 3 号约 4×4 像素），
# 把炉口里偏橘红、偏亮的像素压成炉口本来的暗色（换了原图要重新量；v0.4.1 的 d9-4c 1 号框的是 (1388, 359, 1405, 367)）
# c1_sip：d9-2b 上小满的脸有几道细线，看着显老（Fumi 2026-12-21：「看起来有法令纹显老了」），一道道擦掉，别的像素不动。
# （v0.4.1 用 d9-2c 3 号时这里还有一个把窗纸调回淡紫的 calm_paper，现在不用了，见 git 里 v0.4.1 的这个文件）
SIP_LINES = [
    # 嘴左边的「(」（法令纹）：597 是「(」接到嘴上的那一个像素，一起擦掉（不擦会在嘴角留个小疙瘩），598 起是嘴
    (588, 310, 598, 331),
    # 左眼下面脸颊上的几道短线：线从 307 行起；再往上是下眼睑线和眼白下面的阴影，框到会被眼白带亮（复查发现），
    # 561 起是脸颊上的白色高光
    (534, 307, 561, 322),
    (581, 221, 591, 237),  # 眉心几道淡淡的竖线
    (601, 217, 608, 228),
]
SIP_LIDS = [
    # 左眼上面的弯线（双眼皮线）：标准形象上没有，擦掉更像标准形象（样张页上的 B）。
    # 弯线的尾巴往左下一直拖到睫毛外角（约 545, 281），框到 545、278 才擦得掉（框里那缕头发是深色，不会动）；
    # 再往下紧贴睫毛的六七个像素在深色保护圈里擦不到，看着像睫毛的边
    (545, 257, 583, 278),
    (615, 240, 641, 255),  # 右眼上面的弯线（紧贴睫毛的两三个像素同样擦不到）
]
# 第一章的老街地图（2026-12-21 卡 D10，v0.4.3）：和剧情插图一样整张不去背景、调暖色、加宣纸纹理，
# 不缩放（原图 887 高，游戏里铺满 860 高的画面），存进 src/assets/day/（标题画面一起载入，点「继续营业」就到地图）。
# 换了地图要重新量 src/data/map.ts 里每一天的位置。
# 用 v2（盲挑的评审排 v1 第一）：评审扣 v2 最重的一条是「老茶亭大半在顶上一成半里，钱包放右上就挡没了」，
# 是按「顶上一成半有一条界面」的假设扣的；实际地图顶边对齐、钱包在左上、右上角空着，老茶亭整个露出来；v2 的桂花树长在院子里、学堂门里有小桌凳、左边石桥两头都看得清接到岸上，
# 这三处 v1 都不如它（核实员也这么说）。v2 剩下的毛病：底下两个角有截断的屋顶（大半被按钮盖住）、后岸远处一小段石阶下到水边（旁边有船）
MAP_SRC = "d10-1_map_v2.png"
MAP_H = 887

SCENE_FIXES: dict[str, list[tuple[str, tuple[int, int, int, int]]]] = {
    "c1_sip": [("erase_lines", b) for b in SIP_LINES + SIP_LIDS],
    # 只框炉口：上面 304 行以上是炉沿和铜壶底，下面 310 行起是柜台面（铜和木头也偏橘，不能碰）
    "c1_pavilion": [("douse", (1432, 304, 1446, 310))],
}


def erase_lines(rgb: np.ndarray, box: tuple[int, int, int, int], thresh: float = 4.0, ramp: float = 10.0,
                dark: float = 95.0, r: float = 3.0) -> None:
    """把框里皮肤上的细线擦掉（就地改 rgb）：比四周皮肤暗的像素，换成四周皮肤的颜色，越暗换得越多。
    四周皮肤的颜色 = 框外扩一圈里「不是线、不是深色」的像素按距离加权平均（高斯半径 r）。
    睫毛、头发、眼珠这些深色的（亮度 dark 以下）连同旁边 2 像素都不动、也不拿来当皮肤，这样睫毛边不会被削细。
    亮度是 RGB 三个数的平均（2026-12-21 在 d9-2b 上量的）：要擦的线大多 110～185，法令纹最深处约 109，
    双眼皮线约 125 起；睫毛大多 25～45，最暗约 19。所以 dark 不能超过约 105，不然法令纹最深的几个像素会被当成深色护起来"""
    x0, y0, x1, y1 = box
    p = int(4 * r) + 2
    if y0 - p < 0 or x0 - p < 0 or y1 + p > rgb.shape[0] or x1 + p > rgb.shape[1]:
        raise ValueError(f"erase_lines {box}：框离图边太近（要留 {p} 像素取周围的皮肤），换了原图要重新量")
    big = rgb[y0 - p:y1 + p, x0 - p:x1 + p]
    lum = big.mean(axis=2)
    inner = np.zeros_like(lum)
    inner[p:p + y1 - y0, p:p + x1 - x0] = 1
    light = 1 - ndimage.maximum_filter((lum < dark).astype(np.float32), size=5)
    if light.sum() == 0:
        raise ValueError(f"erase_lines {box}：框里外全是深色，没有皮肤可以取，换了原图要重新量")
    skin = light.copy()
    for _ in range(2):  # 第一遍把线也算进皮肤（线细，影响小），找出线以后第二遍不算它
        num = np.stack([ndimage.gaussian_filter(big[..., c] * skin, r, mode="nearest") for c in range(3)], axis=-1)
        bg = num / np.maximum(ndimage.gaussian_filter(skin, r, mode="nearest"), 1e-3)[..., None]
        line = np.clip((bg.mean(axis=2) - lum - thresh) / ramp, 0, 1)
        skin = light * (1 - np.clip(line * 3, 0, 1))
    w = line * light * inner
    big[...] = big * (1 - w[..., None]) + bg * w[..., None]


def douse(rgb: np.ndarray, box: tuple[int, int, int, int]) -> None:
    """把框里的火光压暗：越橘红、越亮的像素，越接近框里暗处的颜色（就地改 rgb）"""
    x0, y0, x1, y1 = box
    part = rgb[y0:y1, x0:x1]
    r, g, b = part[..., 0], part[..., 1], part[..., 2]
    # 0 = 不是火光，1 = 最亮的火。暗红的余烬（约 105,55,32）也算：d9-4e 3 号只压亮的会剩一圈暗红的火边（2026-12-21 试过）
    glow = np.clip((r - g - 15) / 30, 0, 1) * np.clip((r - 70) / 40, 0, 1)
    dark = part[glow == 0]
    if len(dark) == 0:  # 框在图外、或者框里全是火光：没有暗色可以取，宁可报错
        raise ValueError(f"douse {box}：框里没有不发光的像素，换了原图要重新量")
    sums = dark.sum(axis=1)
    darkest = dark[sums < np.percentile(sums, 40)]  # 炉口里暗的那些
    if len(darkest) == 0:  # 颜色都一样时「小于」一个都取不到，退一步用「不大于」（median 是 NaN 的话整框会变黑）
        darkest = dark[sums <= np.percentile(sums, 40)]
    target = np.median(darkest, axis=0)
    part[...] = part * (1 - glow[..., None]) + target * glow[..., None]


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
    for name in names:
        _check_cuts(name, original.size)
        cut = apply_alpha_cuts(name, cut)
        if name in BOTTOM_CUTS:
            bottom, band, x0, x1 = BOTTOM_CUTS[name]
            arr = np.asarray(cut).copy()
            arr[bottom:, :, 3] = 0
            arr[band:bottom, :x0, 3] = 0
            arr[band:bottom, x1:, 3] = 0
            cut = Image.fromarray(arr, "RGBA")
    n = len(names)
    cut = sd.clean_alpha(cut) if n > 1 else sd.trim(sd.clean_alpha(cut))
    parts = sd.split_parts(cut, n) if n > 1 else [cut]
    for name, part in zip(names, parts):
        full = sd.stylize(part, cfg["soft_edge"])
        box = (cfg["box_pt"][0] * sd.SCALE, cfg["box_pt"][1] * sd.SCALE)
        export = sd.sharpen(sd.fit_box(full, box))
        export = sd.add_outline(export, cfg["outline_px"], cfg.get("aa", False))
        export.save(OUT / f"{name}.webp", "WEBP", quality=90, method=6)
        sheet = sd.review_sheet(name, original, full, export, method, kind)
        sheet.convert("RGB").save(REVIEW / f"{name}.png")
        kb = (OUT / f"{name}.webp").stat().st_size / 1024
        print(f"{name}: {src}，{method}；{export.width}×{export.height}px，{kb:.1f}KB")


def _feet_anchor(a: np.ndarray) -> tuple[float, int]:
    """脚底那一带（最下面 12%）不透明部分的横向中心，和最下面一行"""
    ys = np.where(a.any(1))[0]
    top, bottom = int(ys.min()), int(ys.max())
    band = a[bottom - max(4, int((bottom - top) * 0.12)): bottom + 1]
    xs = np.where(band.any(0))[0]
    return float(xs.min() + xs.max()) / 2, bottom


def _load_trio_sheet(src: str):
    """一张坐姿原图：去背景，切成三个姿势；返回（原图、去背景的方法、三块、三块的不透明区域）"""
    original = Image.open(INBOX / src)
    original.load()
    cut, method = sd.cut_out(original)
    cut = sd.clean_alpha(cut)
    parts = sd.split_parts(cut, 3)
    alphas = [np.asarray(p)[..., 3] > 40 for p in parts]
    return original, method, parts, alphas


def _stool_anchor(a: np.ndarray) -> tuple[float, int]:
    """坐姿里凳子的两条外侧凳脚：左右的中心，和凳脚底那一行（两条取平均）。
    最下面 20% 那一带里最靠左、最靠右的不透明列就是往外撇的凳脚（鞋在中间，凳面在这一带上面）；
    各往里取一小段（宽的 5%），找最下面一行"""
    ys = np.where(a.any(1))[0]
    top, bottom = int(ys.min()), int(ys.max())
    band = a[bottom - max(6, int((bottom - top) * 0.2)): bottom + 1]
    xs = np.where(band.any(0))[0]
    xl, xr = int(xs.min()), int(xs.max())
    k = max(3, int(a.shape[1] * 0.05))
    yl = int(np.where(a[:, xl: xl + k].any(1))[0].max())
    yr = int(np.where(a[:, xr - k + 1: xr + 1].any(1))[0].max())
    return (xl + xr) / 2, round((yl + yr) / 2)


def _squash_rows(part: Image.Image, y0: int, y1: int, rows: int) -> Image.Image:
    """把第 y0 到 y1 行（不含 y1）那一段竖着压掉 rows 行：y1 以下一点不动，这一段均匀压矮，
    上面整块往下挪 rows 行（整行挪，不插值）。图的大小不变，最上面空出 rows 行透明。
    颜色先乘上透明度再插值，半透明的边上不会发黑"""
    arr = np.asarray(part.convert("RGBA")).astype(np.float64)
    h = arr.shape[0]
    pre = arr.copy()
    pre[..., :3] *= arr[..., 3:] / 255
    n = (y1 - y0) - rows  # 压完以后这一段有几行
    yd = np.arange(y1, dtype=np.float64)  # 只有 y1 以上的行会变
    ys = np.where(yd >= y1 - n, y1 - (y1 - yd) * (y1 - y0) / n, yd - rows)  # 每一行从原图的哪一行取
    i0 = np.floor(ys).astype(int)
    f = (ys - i0)[:, None, None]

    def take(i: np.ndarray) -> np.ndarray:
        ok = ((i >= 0) & (i < h))[:, None, None]
        return np.where(ok, pre[np.clip(i, 0, h - 1)], 0.0)

    top = take(i0) * (1 - f) + take(i0 + 1) * f
    alpha = top[..., 3:]
    top[..., :3] = np.where(alpha > 0, top[..., :3] / np.maximum(alpha / 255, 1e-9), 0)
    out = arr.copy()
    out[:y1] = top
    return Image.fromarray(np.clip(np.round(out), 0, 255).astype(np.uint8), "RGBA")


def process_trio_mixed(srcs: list[str], names: list[str], height_px: int) -> None:
    """三个姿势从不同的原图里取（Fumi 2026-12-20 给学生妹妹分开挑的）：第 i 个姿势取第 i 张原图里的第 i 个。
    每张原图按它自己的「等着」那个姿势定缩放（和只用一张时一样：等着的从头顶到脚底 height_px），
    几张原图画的大小有一点不一样也对得齐。三个按凳脚对齐（不按鞋底，和只用一张时不一样）：
    两条外侧凳脚的中心对在图的正中，凳脚底对在同一行，三张导出成一样大。
    不同原图里凳子画得高矮差一点（学生妹妹 2 号的凳子从凳面到横撑比 3 号高约 2.5 个导出像素），只靠平移，
    凳面和凳脚总有一处对不齐。按鞋底对齐的话，换表情时露在桌腿中间的凳脚会上下动（v0.3.8 复查找到的）；
    按凳脚对齐，凳腿、横撑、脚踏圈都不动，可人和凳面高一点，换表情时看得出往上坐了一下（Fumi 12-21 看到的）。
    所以先按凳脚对齐，再把高了的那张凳面到横撑之间那一段压矮（SEAT_SQUASH），人和凳面一起往下坐回去"""
    cfg = KINDS["character"]
    sheets = {s: _load_trio_sheet(s) for s in dict.fromkeys(srcs)}
    picks = []
    for i, s in enumerate(srcs):
        original, method, parts, alphas = sheets[s]
        ys0 = np.where(alphas[0].any(1))[0]
        scale = height_px / (ys0.max() - ys0.min() + 1)
        ax, by = _stool_anchor(alphas[i])
        bottom = int(np.where(alphas[i].any(1))[0].max())
        part = parts[i]
        if names[i] in SEAT_SQUASH:
            # 凳脚底和它以下不动，所以上面量的凳脚中心、凳脚底、最下面一行都还对
            lo, hi, rows = SEAT_SQUASH[names[i]]
            part = _squash_rows(part, by - hi, by - lo, rows)
        picks.append((s, original, method, part, scale, ax, by, bottom))
    # 一样大的画布（导出像素）：左右按凳脚中心往两边最宽的那个；上下按凳脚底往上最高的、往下（鞋比凳脚低）最低的；
    # 四边各留 4 个原图像素那么宽
    margin = 4 * min(p[4] for p in picks)
    half_w = max(max(ax, part.width - ax) * sc for _, _, _, part, sc, ax, _, _ in picks)
    up = max((by + 1) * sc for _, _, _, _, sc, _, by, _ in picks)
    down = max((bottom - by) * sc for _, _, _, _, sc, _, by, bottom in picks)
    out_w, out_h = int(np.ceil(half_w * 2 + margin * 2)), int(np.ceil(up + down + margin * 2))
    # 凳脚底在导出图里的位置（从上往下数，导出像素）
    anchor_y = out_h - margin - down
    for name, (s, original, method, part, sc, ax, by, _) in zip(names, picks):
        cw, ch = round(out_w / sc), round(out_h / sc)
        canvas = Image.new("RGBA", (cw, ch), (0, 0, 0, 0))
        canvas.alpha_composite(part, (int(round(cw / 2 - ax)), int(round(anchor_y / sc - 1 - by))))
        full = sd.stylize(canvas, cfg["soft_edge"])
        export = sd.sharpen(full.convert("RGBa").resize((out_w, out_h), Image.LANCZOS).convert("RGBA"))
        export = sd.add_outline(export, cfg["outline_px"])
        export.save(OUT / f"{name}.webp", "WEBP", quality=90, method=6)
        sheet = sd.review_sheet(name, original, full, export, method, "character")
        sheet.convert("RGB").save(REVIEW / f"{name}.png")
        kb = (OUT / f"{name}.webp").stat().st_size / 1024
        print(f"{name}: {s}，{method}；缩放 {sc:.3f}；{export.width}×{export.height}px，{kb:.1f}KB")


def process_trio(src: str | list[str], names: list[str], height_px: int) -> None:
    srcs = [src] if isinstance(src, str) else list(src)
    missing = [s for s in dict.fromkeys(srcs) if not (INBOX / s).exists()]
    if missing:
        print(f"跳过（还没有这张原图）：{'、'.join(missing)}")
        return
    if len(set(srcs)) > 1:
        process_trio_mixed(srcs, names, height_px)
        return
    src = srcs[0]
    path = INBOX / src
    cfg = KINDS["character"]
    original = Image.open(path)
    original.load()
    cut, method = sd.cut_out(original)
    cut = sd.clean_alpha(cut)
    parts = sd.split_parts(cut, len(names))  # 第二章的船伯一排坐着四个
    alphas = [np.asarray(p)[..., 3] > 40 for p in parts]
    # 缩放按第一个姿势（等着）的高度定
    ys0 = np.where(alphas[0].any(1))[0]
    scale = height_px / (ys0.max() - ys0.min() + 1)
    anchors = [_feet_anchor(a) for a in alphas]
    half_w = max(max(ax, p.width - ax) for p, (ax, _) in zip(parts, anchors))
    height = max(by for _, by in anchors) + 1
    cw, ch = int(np.ceil(half_w * 2)) + 8, height + 8
    for name, part, (ax, by) in zip(names, parts, anchors):
        canvas = Image.new("RGBA", (cw, ch), (0, 0, 0, 0))
        canvas.alpha_composite(part, (int(round(cw / 2 - ax)), int(ch - 4 - 1 - by)))
        full = sd.stylize(canvas, cfg["soft_edge"])
        size = (max(1, round(cw * scale)), max(1, round(ch * scale)))
        export = sd.sharpen(full.convert("RGBa").resize(size, Image.LANCZOS).convert("RGBA"))
        export = sd.add_outline(export, cfg["outline_px"])
        export.save(OUT / f"{name}.webp", "WEBP", quality=90, method=6)
        sheet = sd.review_sheet(name, original, full, export, method, "character")
        sheet.convert("RGB").save(REVIEW / f"{name}.png")
        kb = (OUT / f"{name}.webp").stat().st_size / 1024
        print(f"{name}: {src}，{method}；缩放 {scale:.3f}；{export.width}×{export.height}px，{kb:.1f}KB")


def process_stool(src: str, name: str, height_px: int) -> None:
    """空座位上的凳子：缩放到 height_px 高（不算描边）"""
    path = INBOX / src
    if not path.exists():
        print(f"跳过（还没有这张原图）：{src}")
        return
    cfg = KINDS["stool"]
    original = Image.open(path)
    original.load()
    cut, method = sd.cut_out(original)
    cut = sd.trim(sd.clean_alpha(cut))
    cut = sd.trim(cut, 0)
    full = sd.stylize(cut, cfg["soft_edge"])
    s = height_px / cut.height
    size = (max(1, round(cut.width * s)), max(1, round(cut.height * s)))
    export = sd.sharpen(full.convert("RGBa").resize(size, Image.LANCZOS).convert("RGBA"))
    export = sd.add_outline(export, cfg["outline_px"])
    export.save(OUT / f"{name}.webp", "WEBP", quality=90, method=6)
    sheet = sd.review_sheet(name, original, full, export, method, "stool")
    sheet.convert("RGB").save(REVIEW / f"{name}.png")
    kb = (OUT / f"{name}.webp").stat().st_size / 1024
    print(f"{name}: {src}，{method}；缩放 {s:.3f}；{export.width}×{export.height}px，{kb:.1f}KB")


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


def apply_fixes(original: Image.Image, fixes: list[tuple[str, tuple[int, int, int, int]]], name: str = "") -> Image.Image:
    """在原图上做 SCENE_FIXES 里的局部修补，返回新图（原图对象不动）。样张页的对比图也用它"""
    if not fixes:
        return original
    arr = np.asarray(original).astype(np.float32).copy()
    for kind, box in fixes:
        if kind == "douse":
            douse(arr, box)
        elif kind == "erase_lines":
            erase_lines(arr, box)
        else:  # 名字拼错时别悄悄跳过
            raise ValueError(f"{name}：不认识的修补「{kind}」")
    return Image.fromarray(np.clip(arr + 0.5, 0, 255).astype(np.uint8), "RGB")


def process_scene(src: str, name: str, out_dir: Path = STORY_OUT, height: int = STORY_H) -> None:
    """整幅的图（章末剧情的插图、地图）：整张缩放到 height 高，调成午后（傍晚）的暖色、加一层很淡的宣纸纹理，存成 webp"""
    path = INBOX / src
    if not path.exists():
        print(f"跳过（还没有这张原图）：{src}")
        return
    original = apply_fixes(Image.open(path).convert("RGB"), SCENE_FIXES.get(name, []), name)
    s = height / original.height
    big = original.resize((round(original.width * s), height), Image.LANCZOS) if s != 1 else original
    rgb = sd.warm_grade(np.asarray(big).astype(np.float32))
    rgb = rgb * (1 + (sd.paper_texture(big.size, 1.0) - 1) * 0.6)[..., None]
    out = Image.fromarray(np.clip(rgb, 0, 255).astype(np.uint8), "RGB")
    out_dir.mkdir(parents=True, exist_ok=True)
    out.save(out_dir / f"{name}.webp", "WEBP", quality=82, method=6)
    kb = (out_dir / f"{name}.webp").stat().st_size / 1024
    print(f"{name}: {src}，原图 {original.width}×{original.height} → {out.width}×{out.height}（{out.width / out.height:.2f}:1），{kb:.0f}KB")


def make_stove_front() -> None:
    src = OUT / "stove.webp"
    if not src.exists():
        print("跳过 stove_front：还没有 stove.webp")
        return
    arr = np.asarray(Image.open(src).convert("RGBA")).astype(np.float32)
    h, w = arr.shape[:2]
    cx, cy, a, b = STOVE_LIP
    dx = np.clip(np.abs(np.arange(w) - cx) / a, 0, 1)
    lip = cy + b * np.sqrt(1 - dx**2)  # 每一列：锅前沿亮边的上沿在第几行（锅口两头以外取椭圆中线）
    keep = np.clip(np.arange(h)[:, None] - lip[None, :] + 1, 0, 1)  # 上沿那一行按小数部分留一半，边是软的
    # 只留泥炉本来就完全不透明的地方：泥炉边上那一圈半透明的抗锯齿像素不留，空泥炉叠上它不会把描边叠两遍变深。
    # 蒸笼真正被挡住的那一块（锅前沿后面）泥炉都是不透明的，挡笼底的效果不变（2026-12-19 复查时量过）
    keep = keep * (arr[..., 3] >= 250)
    arr[..., 3] *= keep
    out = Image.fromarray(arr.astype(np.uint8), "RGBA")
    # 无损存：颜色和读进来的 stove.webp 逐像素一样，叠在泥炉上看不出接缝
    out.save(OUT / "stove_front.webp", "WEBP", lossless=True, method=6)
    print(f"stove_front: 从 stove.webp 切出锅前沿以下，{w}×{h}px")


def make_bubble_mirror() -> None:
    """气泡的另一边（小尾巴在右下）：客人往门口走时气泡放在人的左边用。
    不整张左右翻：左上角的阳光高光要留在左上角（屋里的光从左边来）。上面照原样，
    只把带小尾巴的底下那一条左右翻过来，中间 MIX_ROWS 行慢慢过渡，看不出接缝。"""
    src = OUT / "bubble.webp"
    a = np.asarray(Image.open(src).convert("RGBA")).astype(np.float32)
    h = a.shape[0]
    start, mix_rows = 88, 20  # 从第 88 行开始过渡（高光在第 60 行以上，碰不到）
    flipped = a[:, ::-1]
    w = np.clip((np.arange(h) - start) / mix_rows, 0, 1)[:, None, None]
    out = a * (1 - w) + flipped * w
    img = Image.fromarray(np.clip(out + 0.5, 0, 255).astype(np.uint8), "RGBA")
    img.save(OUT / "bubble_r.webp", "WEBP", quality=90, method=6)
    kb = (OUT / "bubble_r.webp").stat().st_size / 1024
    print(f"bubble_r: bubble 的底下一条左右翻（小尾巴到右边）；{img.width}×{img.height}px，{kb:.1f}KB")


# 小铺的「宫灯一对」（2026-12-21，v0.4.3）：宫灯是六角的、比原来的素面圆灯笼窄，直接盖上去两边和底下会露出一圈红边、
# 一根红穗子。所以从 room.webp 上把两盏圆灯笼「抹掉」，存成两小块补丁，买了宫灯时先铺补丁、再挂宫灯（shopDecor.ts）。
# 每盏灯笼（room.webp 坐标，2026-12-21 放大量的）：灯身椭圆（中心 x、y，半宽、半高），上金帽、下金帽、穗子三个框（左上右下）。
# 挂绳（上金帽以上，LANTERN_CORD_Y 行以上）留着：宫灯挂在同一根绳上。
LANTERN_SPOTS = {
    "lantern_patch_l": ((846, 93, 58, 58), [(828, 30, 868, 47), (825, 137, 871, 161), (834, 157, 860, 218)]),
    "lantern_patch_r": ((1738, 92, 57, 56), [(1719, 31, 1761, 46), (1716, 137, 1763, 159), (1730, 155, 1756, 216)]),
}
LANTERN_CORD_Y = 28
# 补丁存成多大一块（room.webp 坐标，左上右下）；shopDecor.ts 的 LANTERN_PATCH 要写一样的左上角
LANTERN_PATCH_BOX = {"lantern_patch_l": (760, 18, 932, 244), "lantern_patch_r": (1652, 18, 1824, 244)}
# 右边那盏的穗子尾巴压在柜子顶板上（196 行以下）：这一小块用同一条顶板左右挪过来的一段直接盖上
LANTERN_CABINET_Y = 196


def _lantern_mask(room: np.ndarray, ellipse: tuple[int, int, int, int], boxes: list[tuple[int, int, int, int]]) -> np.ndarray:
    h, w = room.shape[:2]
    yy, xx = np.mgrid[0:h, 0:w]
    cx, cy, hw, hh = ellipse
    m = ((xx - cx) / hw) ** 2 + ((yy - cy) / hh) ** 2 <= 1
    for x0, y0, x1, y1 in boxes:
        m[y0:y1, x0:x1] = True
    # 灯笼边上偏红的像素也算进来（墙是黄褐色，r-g 约 50；灯笼纸 100 以上）：不算的话补出来边上会洇开一圈粉红（试过）
    red = (room[..., 0] - room[..., 1] > 72) & ndimage.binary_dilation(m, iterations=14)
    m = ndimage.binary_dilation(m | red, iterations=4)
    m[:LANTERN_CORD_Y] = False
    return m


def _best_shift(img: np.ndarray, mask: np.ndarray, forbid: np.ndarray, dxs, dys) -> tuple[int, int]:
    """找一个左右（上下）挪动量：挪过去那一块的外圈和这里的外圈最像（减掉平均色以后比），并且挪过去的地方没有灯笼"""
    ring = ndimage.binary_dilation(mask, iterations=10) & ~ndimage.binary_dilation(mask, iterations=2)
    ys, xs = np.nonzero(ring)
    my, mx = np.nonzero(mask)
    h, w = mask.shape
    best = None
    for dy in dys:
        for dx in dxs:
            sy, sx = ys + dy, xs + dx
            if sx.min() < 0 or sx.max() >= w or sy.min() < 0 or sy.max() >= h or forbid[my + dy, mx + dx].any():
                continue
            a, b = img[ys, xs], img[sy, sx]
            s = (((a - a.mean(0)) - (b - b.mean(0))) ** 2).mean()
            if best is None or s < best[0]:
                best = (s, dx, dy)
    if best is None:
        raise ValueError("lantern patch：找不到可以搬过来的一块，换了店堂图要重新量")
    return best[1], best[2]


def _poisson_fill(img: np.ndarray, mask: np.ndarray, dx: int, dy: int) -> None:
    """无缝搬运（就地改 img）：挪过来那一块的纹理（梯度）+ 边上和这里接得上的颜色，解一个泊松方程"""
    from scipy import sparse
    from scipy.sparse.linalg import spsolve
    ys, xs = np.nonzero(mask)
    idx = -np.ones(mask.shape, int)
    idx[ys, xs] = np.arange(len(ys))
    rows, cols, vals = [], [], []
    b = np.zeros((len(ys), 3))
    for i, (y, x) in enumerate(zip(ys, xs)):
        rows.append(i); cols.append(i); vals.append(4.0)
        for qy, qx in ((y - 1, x), (y + 1, x), (y, x - 1), (y, x + 1)):
            b[i] += img[y + dy, x + dx] - img[qy + dy, qx + dx]
            if mask[qy, qx]:
                rows.append(i); cols.append(idx[qy, qx]); vals.append(-1.0)
            else:
                b[i] += img[qy, qx]
    a = sparse.csr_matrix((vals, (rows, cols)), shape=(len(ys), len(ys)))
    for c in range(3):
        img[ys, xs, c] = spsolve(a, b[:, c])


def make_lantern_patches() -> None:
    src = OUT / "room.webp"
    if not src.exists():
        print("跳过 lantern_patch：还没有 room.webp")
        return
    room = np.asarray(Image.open(src).convert("RGB")).astype(np.float64)
    masks = {name: _lantern_mask(room, *spot) for name, spot in LANTERN_SPOTS.items()}
    forbid = ndimage.binary_dilation(np.logical_or.reduce(list(masks.values())), iterations=12)
    work = room.copy()
    far = [d for d in range(-520, 521, 2) if abs(d) >= 150]  # 灯笼约 120 宽：挪得比它远，才搬得到干净的墙和梁
    yy = np.arange(room.shape[0])[:, None]
    for name, m in masks.items():
        low = m & (yy >= LANTERN_CABINET_Y) if name.endswith("_r") else np.zeros_like(m)
        if low.any():
            dx, dy = _best_shift(work, low, forbid, [d for d in range(-120, 121) if abs(d) >= 22], range(-2, 3))
            ly, lx = np.nonzero(low)
            work[ly, lx] = work[ly + dy, lx + dx]
        up = m & ~low
        dx, dy = _best_shift(work, up, forbid, far, range(-4, 5))
        _poisson_fill(work, up, dx, dy)
        x0, y0, x1, y1 = LANTERN_PATCH_BOX[name]
        dist = ndimage.distance_transform_edt(~m)
        alpha = np.clip(1 - (dist - 2) / 6, 0, 1)  # 抹掉的地方往外 2 像素全盖，再往外 6 像素慢慢淡掉
        ys, xs = np.nonzero(alpha > 0)
        if xs.min() < x0 or xs.max() >= x1 or ys.min() < y0 or ys.max() >= y1:
            raise ValueError(f"{name}：补丁超出 LANTERN_PATCH_BOX，换了店堂图要重新量")
        rgba = np.dstack([work[y0:y1, x0:x1], alpha[y0:y1, x0:x1] * 255])
        out = Image.fromarray(np.clip(rgba + 0.5, 0, 255).astype(np.uint8), "RGBA")
        out.save(OUT / f"{name}.webp", "WEBP", quality=90, method=6)
        kb = (OUT / f"{name}.webp").stat().st_size / 1024
        print(f"{name}: 从 room.webp 抹掉圆灯笼（纹理从 {dx:+d} 像素外搬来），左上角 ({x0}, {y0})，{x1 - x0}×{y1 - y0}px，{kb:.1f}KB")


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
    for src, names, head_px in TRIOS:
        if only and not any(only in n for n in names):
            continue
        process_trio(src, names, head_px)
    if not only or only in SEATED_STOOL[1]:
        process_stool(*SEATED_STOOL)
    if not only or only in "stove_front":
        make_stove_front()
    if not only or only in "title":
        make_title()
    if not only or only in "bubble_r":
        make_bubble_mirror()
    if not only or only in "lantern_patch":
        make_lantern_patches()
    for src, name in SCENES:
        if only and only not in name:
            continue
        process_scene(src, name)
    if MAP_SRC and (not only or only in "map"):
        process_scene(MAP_SRC, "map", OUT, MAP_H)


if __name__ == "__main__":
    main()
