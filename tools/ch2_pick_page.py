"""
第二章的对照页：每样新画的图，候选并排，红框是游戏里现在用的那张，给 Fumi 挑。
页面在 trial-pages/pick/，打试玩版时（tools/build-trial.mjs）抄到 samples/ch2/pick/，不算进游戏的下载量。

用法：python tools/ch2_pick_page.py                      只重写页面（换了 PICKS 以后跑这个，红框就跟着换）
      python tools/ch2_pick_page.py --images             连候选大图一起重做（从 art_inbox/ 读，那里的原图只读）
      python tools/ch2_pick_page.py --images --tex 甲 乙  再把「手机上大约这么大」的小图也重做；甲、乙是没选的那几张做成的成品，
                                                          用 tools/ch2_art.py --pick … --out 甲 做出来，文件夹里要有一个 picks.json 写明用的号
      python tools/ch2_pick_page.py --shots 现在 换号     把两份营业画面的截图也重做
      python tools/ch2_pick_page.py --solo 文件夹         后四天的营业画面，只有「现在」的一份（名字见 SOLO）
      python tools/ch2_pick_page.py --scenes 文件夹       分组的那几样（groups）：每张候选放进真的游戏里截的图，里面是「编号-号.png」

红框读的是 tools/ch2_art.py 的 PICKS，不在这里另外写一遍；说明文字里的「小克挑几号」也从那里填。
"""
from __future__ import annotations

import argparse
import html
import json
import re
import sys
from pathlib import Path

from PIL import Image

sys.path.insert(0, str(Path(__file__).resolve().parent))
import ch2_art as art  # noqa: E402

PAGE = art.ROOT / "trial-pages" / "pick"
IMG = PAGE / "img"
BG = (236, 214, 182)  # 候选图的底色：单独打开放大看时也是这个颜色，不会变成黑底
MAX_SIDE = 1300
# 「手机上大约这么大」：茶亭在 15 Plus 上（从桌面打开）画出来的大小，在营业画面的截图上量过
TABLE = 0.786  # 台面上的罐子、陶壶、案板、蒸笼（Layout 的 L.s）
DISH = 0.58  # 放在出餐台上的一碟：再缩到放得下（CounterView.serveItemScale）
BOWL = 0.69
CUP = 0.745
AZHOU = 0.85  # riverPlace.ts 的 AZHOU_K


class Item:
    """一样东西。why：为什么挑现在这张；other：没挑的那张怎么样。tex、k：手机上大约这么大的小图（贴图名，缩放）。
    groups：候选分几种画法摆，一种一行（标题、说明、号）；每张底下另外放一小块真的营业画面。
    outline：照另一张改的，轮廓用那个号的（和放进游戏时一样）。by：谁挑的，Fumi 换过的写「Fumi 挑的」。drop：画过、不放上来的号。art_inbox 里有、这里两边都没写的号，出页面时会停下来问"""

    def __init__(self, no: str, name: str, why: str, other: str = "", *, where: str = "", shape: str = "",
                 tex: str = "", k: float = 1.0, cut: tuple[float, float] | None = None, outline: str = "", note: str = "",
                 groups: tuple[tuple[str, str, tuple[int, ...]], ...] = (), drop: tuple[int, ...] = (), by: str = "小克挑"):
        self.no, self.name, self.why, self.other, self.where, self.shape = no, name, why, other, where, shape
        self.tex, self.k, self.cut, self.outline, self.note = tex, k, cut, outline, note
        self.groups, self.drop, self.by = groups, drop, by

    @property
    def pick(self) -> int:
        return art.PICKS[self.no]

    def sources(self) -> list[tuple[int, Path]]:
        found = []
        for p in art.INBOX.glob(f"{art.stem(self.no)}_v*.png"):
            v = int(re.search(r"_v(\d+)$", p.stem)[1])
            if v not in self.drop:
                found.append((v, p))
        return sorted(found)


# 最新的一批：放在页面最上面（Fumi 2026-12-25 都定了）
NEW: list[tuple[str, str, str, tuple[str, ...], list[Item]]] = [
    ("redo", "重新画的三样", "Fumi 都定了。原来那张也留着当记录。", ("ch2_painter", "ch2_bridge", "ch2_lights"), [
        Item("e3-25", "画画姑娘坐着画画", "照着她站着的样子整个重画。等着的时候低头看着画，脸和站着的时候一样。",
             "2 号是原来那张。4 号、5 号身子没动，只重画了脸，4 号等着的时候抬头看河。7 号和 6 号差不多。", shape="wide", drop=(1, 3), by="Fumi 挑的",
             where="从左到右：等着、等久了、开心。", tex="painter_sit_wait"),
        Item("e3-60", "过桥看茶亭", "外婆和小满一样高了。桥弯过河，稳稳落在茶亭门前的街上。每张桌上倒扣一只圆凳，两边各放一只。两个人都看着茶亭。",
             "3 号是原来那张。11 号、12 号是站在桥面上看，两个人从头到脚都看得见。", shape="wide", where="开头第 1 张。",
             drop=(1, 2, 4, 5, 6, 7, 8, 9, 10, 13), note="别的几张，人都抬着头，像在看天，没有放上来。13 号就是 14 号，只是漏画了竹帘和壶嘴。"),
        Item("e3-66", "满河的船灯", "照原来那张改的：只把三个人的头放平，看着河上的船。别的都没有动。",
             "2 号是原来那张。3 号也是只改头。5 号、7 号整个重画，小满趴在栏杆上，船伯伸手指着船。", shape="wide", where="结尾第 4 张，最后一张。",
             drop=(1, 6), note="6 号的船伯和外婆还是抬着头，没有放上来。"),
    ]),
]
# 后四天别的（Fumi 2026-12-25 都定了）
LATE: list[tuple[str, str, str, tuple[str, ...], list[Item]]] = [
    ("painter", "画画姑娘", "新客人，第 6 天来。人用 1 号，动作都是照 1 号画的。坐着画画的那几张在最上面。", (), [
        Item("e3-20", "画画姑娘的样子", "豆沙紫的大衣和河边的青绿、木头的暖色都分得开，盘起来的头发上插着一支铅笔，一眼就认得出是画画的。",
             "没挑的 2 号短发、灯芯绒外套，很精神，深青色在傍晚会暗一点；3 号开衫长裙，和学生妹妹、奶奶的红色近一点。", tex="painter_wait"),
        Item("e3-21", "画画姑娘走路", "慢慢散步的步子，一只手扶着背带。", "几乎一样，嘴巴张开一点，步子大一点。", tex="painter_walk"),
        Item("e3-23", "画画姑娘等久了", "叉腰那只手，手指分得清楚。", "皱眉的那道纹长一点，叉腰的手指挤在一起。", where="站着排队等久了。", tex="painter_impatient"),
        Item("e3-24", "画画姑娘失望地走了", "两只手分开握着背带，步子轻。", "两只手挨得紧，步子大一点。", where="普通模式里等太久才会看到。", tex="painter_angry"),
        Item("e3-22", "画画姑娘站着开心", "两只手叠在胸口，手指画得干净。", "几乎一样，指尖和背带叠在一起的地方有点乱。", where="先备着，现在游戏里还看不到：她开心的时候都是坐着的。", tex="painter_happy"),
    ]),
    ("story", "剧情的插图", "开头 2 张、第 5 天晚上 1 张、结尾 4 张。开头第 1 张和结尾最后一张重画了，在最上面。", (), [
        Item("e3-61", "茶柜里的小铜铃", "两张倒过来的凳子，四条腿和中间那一圈木头都画得清楚。", "外婆手里那张凳子，中间那一圈看着像一根横棍。", shape="wide", where="开头第 2 张。",
             drop=(1, 2), note="从 3 号开始：1 号的石栏杆立在水里、凳子只有三条腿，2 号桌子画多了，都重画过。"),
        Item("e3-62", "还是不够辣", "桌子底下，三个人的裤脚、裙边和鞋都踩在地上。", "几乎一样，小满裤脚的褶边多一点。", shape="wide", where="第 5 天晚上，提篮底下的纸条。纸上的字不画出来，对话里会念。",
             drop=(1, 2), note="从 3 号开始：1 号、2 号的桌子底下看不到人的腿，重画过。"),
        Item("e3-63", "来，给您续上", "桌子底下干净，外婆拿布包着壶，不烫手。", "桌子底下多了一张大得不对的凳子。", shape="wide", where="结尾第 1 张。"),
        Item("e3-64", "你就是那个小船娃", "壶嘴的方向和上一张一样，小铃铛放在船伯手心里。", "几乎一样。", shape="wide", where="结尾第 2 张。",
             drop=(1, 2), note="从 3 号开始：1 号、2 号的壶嘴和上一张反了，铃铛也没落在手心，重画过。"),
        Item("e3-65", "两只铃挂在一起", "铃铛的钩子钉在横梁上，挂得牢。", "钩子挂在卷起来的竹帘上，挂不住。", shape="wide", where="结尾第 3 张。"),
    ]),
    ("map", "第二章的地图", "画画姑娘的写生：一开始是铅笔线稿，过一天，那一块就上颜色。", ("ch2_map",), [
        Item("e3-8", "地图", "荷塘里的莲蓬都画全了。", "有一根莲梗断了头，上面没有莲蓬。", shape="wide", drop=(1, 2, 3, 4, 5, 6),
             note="从 7 号开始：前面几张的扁担悬在半空、石阶走上去是一棵树，改了两次才对。扁担现在靠在柳树上。"),
    ]),
    ("boatman", "船伯上岸", "人是 Fumi 说可以的 1 号，这里挑的是他的动作。第 8 天他自己划船来喝茶。", ("ch2_boatman",), [
        Item("e3-32", "船伯坐着", "四张凳子的腿都看得见。", "右边的凳脚被鞋挡住了大半。", shape="wide", where="从左到右：等着、摸着胡子等久了、开心、捧着碗慢慢喝。", tex="boatman_sit_wait"),
        Item("e3-31", "船伯走路", "步子小，走得稳，像老人家。", "后面那只脚跟抬得高一点，身子往前倾一点。", where="从埠头走到桌子，喝完再走回去。", tex="boatman_walk"),
        Item("e3-33", "船伯站着开心", "摸胡子那只手，四根手指都看得清楚。", "手指只看得到三根。", where="先备着，现在游戏里还看不到：他开心的时候都是坐着的。", tex="boatman_happy"),
    ]),
    ("coat", "学生妹妹的大衣", "天冷的几天穿：第 5、7、8 天。衣服和黑色裤袜是 Fumi 定的，这里挑的是动作。", ("ch2_coat",), [
        Item("e3-26", "大衣妹妹跑着来", "前面那只脚翘得高一点，跑得更欢。", "几乎一样，前面那只脚低一点。", tex="student_coat_walk", by="Fumi 挑的"),
        Item("e3-30", "大衣妹妹坐着", "大衣上三颗牛角扣，和站着的时候一样。", "三个人的大衣都多画了一颗扣子。", shape="wide", where="从左到右：等着、不耐烦、开心。", tex="student_coat_sit_wait"),
        Item("e3-28", "大衣妹妹不耐烦", "鼓着腮帮子，摸着肚子，额头干净。", "两条眉毛中间多了几道细细的皱纹。", where="站着排队等久了。", tex="student_coat_impatient"),
        Item("e3-29", "大衣妹妹委屈地走了", "眼角含着泪，和毛衣那套一样委屈。", "几乎一样。", where="普通模式里等太久才会看到。", tex="student_coat_angry"),
        Item("e3-27", "大衣妹妹站着开心", "两只拳头举在胸口。", "几乎一样。", by="Fumi 挑的", where="先备着，现在游戏里还看不到：她开心的时候都是坐着的。", tex="student_coat_happy"),
    ]),
    ("tend", "阿舟看火", "小铺里买了「阿舟看火」以后，他站在炉子旁边。人是 Fumi 定的 3 号。", ("ch2_tend",), [
        Item("e3-35a", "阿舟扇火", "扇子离腿远一点，看得出是在扇。", "扇子贴着裤腿。", where="炉子空了，他过来续上的那一下。", tex="azhou_fire", drop=(3, 4)),
        Item("e3-35b", "阿舟看着火", "手和裤子中间干净。", "手和裤子中间有一小片没擦干净的底色。", where="平时站在炉子旁边。", tex="azhou_stove", drop=(1, 2)),
        Item("e3-36", "阿舟快步走", "衣服上四颗扣子，和站着的时候一样。", "多画了一颗扣子，压在红腰带上面。", where="接了船，从炉子走到埠头，再走回来。扇子插在腰后面。", tex="azhou_walk"),
    ]),
    ("shop", "小铺的新东西", "茶亭的小铺：四样升级、三样装修（升级里的「阿舟看火」在上面）。", ("ch2_shop",), [
        Item("e3-1", "蓝花布帘", "一大朵、三小朵，花撒得匀。", "一大朵、两小朵，花大一点。", shape="strip", tex="valance", drop=(1, 2),
             note="从 3 号开始：1 号、2 号画成了一整座亭子，不能用。茶亭一格比图宽，所以游戏里照原样多接了一片布。"),
        Item("e3-2", "芦花陶瓮", "芦花蓬松一点，高高低低。", "芦花尖一点、整齐一点，瓮的肩膀圆一点。", tex="reed_urn", drop=(1, 2), note="从 3 号开始：1 号、2 号散得太宽，会挡到客人，重画过。"),
        Item("e3-3", "一串风灯", "窗格匀，顶上的提环是青铜色。", "几乎一样，屋檐宽一点。", tex="wind_lamp", k=0.5, note="灯纸画成没亮的，天黑以后的亮光是游戏里另外加的。"),
        Item("e3-4", "埠头长凳", "凳面平，木纹细一点。", "几乎一样，凳面厚一点。", shape="wide", tex="dock_bench", k=0.5, where="放在埠头边，给船家坐。"),
        Item("e3-5", "棉罩子", "包边厚实，看得出是棉的；红提环缝在布上。", "包边薄一点，里子的格子多一点。", shape="wide", tex="warm_cover", k=0.7, where="掀开着，立在出餐台后面。"),
        Item("e3-6", "好炭", "两层，堆得稳。", "堆了三层，最上面那根像要滚下来。", shape="wide", tex="good_charcoal", k=0.7, where="小铺里的图。"),
    ]),
    ("empty", "空的红旗船、空碗", "船伯上岸以后，船停在埠头，船上没有人；他喝过的碗留在桌上。", (), [
        Item("e3-9", "喝空了的碗", "碗底剩一口茶、一片姜、一颗枣，都看得清。", "差不多，碗底的东西露得少一点。", shape="wide", tex="ginger_tea_empty", outline="e2-22", k=0.9, where="第 8 天，船伯喝过的碗留在桌上不收。"),
        Item("e3-7", "空船", "船尾的弯头收得自然。", "船尾翘起来一个圆头，和船伯坐着时的船尾对不上。", shape="wide",
             note="游戏里只用船尾那一块，船头、船篷还是原来那条船的，所以换船的时候不会闪。"),
    ]),
]
# 前四天的（Fumi 都定了）
OLD: list[tuple[str, str, str, tuple[str, ...], list[Item]]] = [
    ("basket", "阿舟拎着提篮", "Fumi 说阿舟拎着提篮那张姿势有点奇怪，所以重画了：人站直，篮子直直地往下坠。三种站法，每种两张。Fumi 选了 4 号。", (), [
        Item("e2-53", "阿舟拎着提篮", "和他空着手站着的样子几乎一样。接了船，只是手里多了一只篮子，人不会跳一下。",
             where="接下船以后，站在埠头边等着装满。大图里他朝右；游戏里船在左边，所以翻过来朝左。", tex="azhou_far_basket", k=AZHOU,
             note="从 4 号开始，是因为 1～3 号是原来斜着身子、张开手的那种，不用了。",
             groups=(("单手拎着，另一只手叉腰", "两张几乎一样。", (4, 5)),
                     ("两只手一起提在身前", "7 号的篮子低一点、大一点。接船换图的那一下，人会稍微挪一点点。", (6, 7)),
                     ("挎在臂弯里", "篮子在离船远的那一边。红腰带平时垂在叉腰那一边，8 号垂到了中间，9 号垂到了另一边；接船换图的那一下会看出来一点，人也会稍微挪一点点。"
                                    "8 号扶着篮子的那只胳膊画长了一点，要用的话小克先请人改好。", (8, 9))), drop=(1, 2, 3)),
    ]),
    ("food", "台面上的茶和点心", "左边两只罐子、右边的小泥炉和蒸笼，还有端给客人的东西。", ("d4-06-busy", "d3-07-busy"), [
        Item("e2-20", "熏豆茶罐", "叶子大一点，罐子瘦一点点。缩小了一眼认得出是豆子。", "几乎一样，叶子小一点，罐子胖一点点。", tex="canister_bean", k=TABLE),
        Item("e2-21", "熏豆茶", "左边是干料，右边是冲好的。汤色清，豆子一颗颗看得清楚，不会看成茶叶。", "杯子矮一点、宽一点，汤色深一些。",
             shape="wide", tex="tea_bean", k=CUP),
        Item("e2-22", "姜枣茶", "姜片有一圈皮边，枣子有皱，不会看成鸡蛋和樱桃。", "画得也好，主要是姜和枣摆的位置不一样。", tex="ginger_tea", k=BOWL),
        Item("e2-23", "陶壶和小泥炉", "壶嘴收在炉子上面，没有伸出去。", "炉子窄一点，壶嘴就伸到炉子外面一点点。", tex="clay_pot", k=TABLE,
             note="炉口画成黑的，煮的时候火光是游戏里另外加的。"),
        Item("e2-24", "定胜糕", "中间的细腰看得清楚。", "几乎一样，糕看着厚一点。", shape="wide", tex="dingsheng", k=DISH),
        Item("e2-25", "一笼定胜糕", "笼子和第一章小笼包那只对得最齐，开盖的时候不会跳。", "笼口前面低了一点点，换上要多调一下。",
             shape="wide", tex="steamer_dingsheng", k=TABLE),
        Item("e2-26", "原味糖藕", "四片摆得整齐，每个孔都塞满糯米。", "最右边那片后面多露出一小块。", shape="wide", tex="lotus", k=DISH),
        Item("e2-27", "淋蜜糖藕", "藕片的样子和上面原味那碟更贴近，淋蜜的那一下不会跳。", "蜜差不多，花多一朵。",
             shape="wide", tex="lotus_honey", k=DISH, note="这样是照着原味糖藕 1 号画的。要是原味换成 2 号，这张要重画一次。"),
        Item("e2-28", "切藕的案板", "切面的孔是外面 7 个、中间 1 个，和切好的藕片一样。", "切面外面有 8 个孔，和藕片对不上。",
             shape="wide", tex="lotus_board", k=TABLE),
    ]),
    ("pavilion", "茶亭和船牌", "屋檐、柱子、竹帘，还有左边挂着的船牌。", ("d2-08-docked", "d1-04-blinds-half"), [
        Item("e2-6", "船牌", "边框细一点，纸面留得大。", "边框粗一点，颜色也深一点。", shape="wide", tex="boat_card"),
        Item("e2-7", "变成提篮的船牌", "缩小以后四个角还是圆的，和没变之前的船牌对得上。", "提梁拱得高一点。缩小以后上面两个角会歪（看下面的小图），要用的话小克得先调好。",
             shape="wide", where="接下这条船以后，牌子会变成这只提篮。", tex="boat_card_basket"),
        Item("e2-10", "挂船牌的木架", "两块横板厚一点。", "横板细一点，柱子粗一点点。放进游戏里几乎一样。", where="牌子还没来的时候，左边就是这个空架子。",
             note="空着的时候是有点素。想加点什么（比如挂一条布、贴一张红纸），也可以直接说。"),
        Item("e2-8", "盖蓝布的小提篮", "布鼓得自然，提梁两头绑得清楚。", "布堆得高一点。", where="船要走的时候，从阿舟手里飞到船头的那一篮。", tex="boat_basket", k=AZHOU),
        Item("e2-2", "屋檐和横梁", "木头的颜色和台面、桌子更近。", "偏黄一点，椽子排得密一点。", shape="strip", where="画面最上面那一条。"),
        Item("e2-3", "亭子的柱子", "木纹直，稳稳压在石墩上。", "几乎一样，石墩高一点。", cut=(0.62, 1.0), where="图里只截了下面一段。"),
        Item("e2-5", "放下来的竹帘", "竹片宽一点，一片片看得清楚。", "几乎一样，竹片细一点、密一点。", where="开门营业时往上卷的那几幅。"),
        Item("e2-4", "卷起来的竹帘", "两头的绳子扎得匀，竹帘卷得厚实。", "细一点，绳子也细。", shape="strip", where="卷上去以后，挂在横梁底下。"),
        Item("e2-13", "檐下的铜铃", "铃身高一点。", "几乎一样，矮一点、圆一点。", cut=(0.58, 1.0), where="第 1 天说完话挂上去，轻轻晃两下，以后一直挂在檐下。", tex="eave_bell",
             note="故事里它和船伯腰上那只是一对。船伯那只底下露出一点铃舌，这两张都没画出来；想补上可以说。"),
        Item("e2-12", "飘下来的叶子", "三片乌桕叶，翻过来的那面颜色浅，和真的一样。", "后两片翻过来的那面颜色深（一片棕、一片红），不像真叶子的背面那样浅。", shape="wide",
             where="第 4 天，慢慢飘下来。", tex="leaf_3"),
        Item("e2-11", "亭子边上的条石", "和前面的石板地颜色接得上。", "偏粉一点。", shape="strip", where="桌子后面那一道窄窄的石边。"),
    ]),
    ("porter", "挑担大叔", "人是 Fumi 定的 1 号，这里挑的是他的动作。", ("d3-04-load-down",), [
        Item("e2-56", "大叔挑着担子走", "扁担压在肩膀上。", "扁担像从脖子里穿过去。", shape="wide", where="来的路上，和喝好了离开的时候。", tex="porter_carry"),
        Item("e2-9", "放在地上的担子", "绳子在扁担上打了结，软软地垂到地上。", "几乎一样。绳子没有打结，只是绕在扁担上；筐里堆得低一点点。", shape="wide", tex="porter_load"),
        Item("e2-47", "大叔坐着", "凳脚都看得见。", "三个人右边那只凳脚都被鞋挡住了，最左边那个挡得最多。", shape="wide", where="从左到右：等着、不耐烦、开心。", tex="porter_sit_wait"),
        Item("e2-43", "大叔走路", "毛巾垂着，走得稳。", "毛巾飞起来，像在跑。", where="从担子边走到座位。", tex="porter_walk"),
        Item("e2-45", "大叔不耐烦", "拿毛巾擦汗、叉着腰。", "几乎一样。", where="站着排队等久了。", tex="porter_impatient"),
        Item("e2-46", "大叔失望地走了", "摆摆手，是失望，不是凶。", "几乎一样，手抬得高一点。", where="普通模式里等太久才会看到。", tex="porter_angry"),
        Item("e2-44", "大叔开心", "左手包着右拳，笑得开。", "几乎一样。", where="先备着，现在游戏里还看不到：他开心的时候都是坐着的。", tex="porter_happy"),
    ]),
    ("azhou", "阿舟挥手", "人是 Fumi 定的 3 号。拎着提篮的那张在最上面。", ("d2-12-leaving",), [
        Item("e2-54", "阿舟挥手", "扣子正好四颗，和站着的时候一样。", "4 号多画了一颗扣子；5 号和 3 号差不多。", where="船走的时候。", drop=(1, 2),
             tex="azhou_far_wave", k=AZHOU, note="没有 1 号、2 号：那两张是照原来的阿舟画的，换成现在这个阿舟以后就不能用了。"),
    ]),
    ("student", "学生妹妹的毛衣", "衣服和黑色裤袜是 Fumi 定的，这里挑的是她的动作。", ("d4-06-busy",), [
        Item("e2-48", "妹妹跑着来", "围巾往后飘。", "围巾的尾巴像从书包后面长出来。", tex="student_sweater_walk"),
        Item("e2-52", "妹妹坐着", "三个都干净。", "中间那个的凳腿旁边有一小块脏印。", shape="wide", where="从左到右：等着、不耐烦、开心。", tex="student_sweater_sit_wait"),
        Item("e2-49", "妹妹开心", "两只拳头举着。", "几乎一样。", where="先备着，现在游戏里还看不到：她开心的时候都是坐着的。", tex="student_sweater_happy"),
        Item("e2-50", "妹妹不耐烦", "鼓着腮帮子，摸着肚子。", "几乎一样。", where="站着排队等久了。", tex="student_sweater_impatient"),
        Item("e2-51", "妹妹委屈地走了", "眼角含着泪，很委屈。", "几乎一样，围巾垂得长一点点。", where="普通模式里等太久才会看到。", tex="student_sweater_angry"),
    ]),
    ("boat", "船伯的船", "红旗船。原来划船的是个年轻人，换成了船伯。", ("d2-06-two-boats",), [
        Item("e2-55", "红旗船", "斗笠尖尖的，袖口是浅青色，和 Fumi 看过的那张样张一样。", "几乎一样，斗笠顶上多一个小圆顶，袖口是灰白的。", shape="wide", tex="boat_a",
             note="游戏里只换船上的人。船身、船篷和桨用的还是 Fumi 看过的那张样张，换哪个号都不变。"),
    ]),
]

SECTIONS = [*NEW, *LATE, *OLD]

# 后四天的营业画面，只放现在的样子：名字 → 图底下的说明
SOLO: dict[str, str] = {
    "ch2_bridge": "开头第 1 张",
    "ch2_lights": "结尾最后一张",
    "ch2_painter": "第 7 天，画画姑娘边吃边画",
    "ch2_map": "八天都过了，整张画都上了颜色",
    "ch2_boatman": "第 8 天晚上，船伯喝第一碗，他的船停在埠头",
    "ch2_coat": "第 7 天，雨刚停，学生妹妹穿着大衣",
    "ch2_tend": "阿舟站在炉子旁边，陶壶、蒸笼都是他续上的",
    "ch2_shop": "第 8 天晚上，布帘、风灯、芦花陶瓮、埠头长凳、棉罩子都摆上了",
}

# 上面和下面的说明是照这些号写的。PICKS 换了号，说明多半就说反了（「没挑的」变成「现在用的」），
# 所以对不上时不出页面：先把那一样的说明重写一遍，再把这里的号改过来
SAID = {
    "e2-2": 1, "e2-3": 1, "e2-4": 2, "e2-5": 1, "e2-6": 2, "e2-7": 1, "e2-8": 2, "e2-9": 1, "e2-10": 1, "e2-11": 2, "e2-12": 1, "e2-13": 1,
    "e2-20": 2, "e2-21": 2, "e2-22": 2, "e2-23": 2, "e2-24": 1, "e2-25": 1, "e2-26": 1, "e2-27": 2, "e2-28": 1,
    "e2-40": 1, "e2-41": 3, "e2-42": 1, "e2-43": 1, "e2-44": 1, "e2-45": 1, "e2-46": 1, "e2-47": 2,
    "e2-48": 2, "e2-49": 1, "e2-50": 1, "e2-51": 2, "e2-52": 2, "e2-53": 4, "e2-54": 3, "e2-55": 2, "e2-56": 1,
    "e3-1": 3, "e3-2": 3, "e3-3": 2, "e3-4": 2, "e3-5": 1, "e3-6": 1, "e3-7": 1, "e3-8": 8, "e3-9": 1,
    "e3-20": 1, "e3-21": 1, "e3-22": 1, "e3-23": 1, "e3-24": 1, "e3-25": 6,
    "e3-26": 2, "e3-27": 2, "e3-28": 2, "e3-29": 2, "e3-30": 1, "e3-31": 1, "e3-32": 2, "e3-33": 2, "e3-35a": 2, "e3-35b": 3, "e3-36": 1,
    "e3-60": 14, "e3-61": 4, "e3-62": 3, "e3-63": 2, "e3-64": 3, "e3-65": 2, "e3-66": 4,
}

# 已经定了的：只给看，不放按钮。（名字、说明、[(号, 原图文件名)]、用的号、排法、谁定的）
SETTLED = [
    ("阿舟", "Fumi 挑的 3 号。", [(1, "e2-41_azhou_wait_v1"), (2, "e2-41_azhou_wait_v2"), (3, "e2-41_azhou_wait_v3")], art.PICKS["e2-41"], ""),
    ("挑担大叔", "用小克选的 1 号，Fumi 说可以。", [(1, "e2-40_porter_wait_v1"), (2, "e2-40_porter_wait_v2"), (3, "e2-40_porter_wait_v3")], art.PICKS["e2-40"], ""),
    ("船伯", "用小克选的 1 号，Fumi 说可以。", [(1, "e2-42_boatman_wait_v1"), (2, "e2-42_boatman_wait_v2"), (3, "e2-42_boatman_wait_v3")], art.PICKS["e2-42"], ""),
    ("学生妹妹的毛衣", "Fumi 挑的黑色裤袜（1 号），2 号是咖啡色。", [(1, "e2-1b_sweater_tights_black_v1"), (2, "e2-1b_sweater_tights_brown_v1")], 1, ""),
    ("学生妹妹的大衣", "也是黑色裤袜（1 号）。大衣第 5、7、8 天穿。", [(1, "e2-1a_coat_tights_black_v1"), (2, "e2-1a_coat_tights_brown_v1")], 1, ""),
    ("蓝旗船", "用 2 号。1 号船娘的腿被船边切掉了。", [(1, "e1-4b_boat_blue_v1"), (2, "e1-4b_boat_blue_v2")], 2, "wide"),
    ("河", "用 1 号。2 号几乎一样，水面的反光多一处。", [(1, "e1-3_river_empty_v1"), (2, "e1-3_river_empty_v2")], 1, "strip"),
]


# ---------------- 图 ----------------

def flat(img: Image.Image, box: tuple[int, int, int, int]) -> Image.Image:
    img = img.crop(box)
    out = Image.new("RGB", img.size, BG)
    out.paste(img, (0, 0), img)
    out.thumbnail((MAX_SIDE, MAX_SIDE), Image.LANCZOS)
    return out


def solid(img: Image.Image) -> tuple[int, int, int, int]:
    return img.getchannel("A").point(lambda v: 255 if v > 40 else 0).getbbox()


def same_canvas(imgs: list[Image.Image], boxes: list[tuple[int, int, int, int]]) -> list[Image.Image]:
    """画布大小不一样的候选：各自裁到东西的边，缩到一样高，放到同样大的画布正中"""
    cut = [i.crop(b) for i, b in zip(imgs, boxes)]
    h = min(c.height for c in cut)
    cut = [c.resize((round(c.width * h / c.height), h), Image.LANCZOS) for c in cut]
    w = max(c.width for c in cut)
    out = []
    for c in cut:
        one = Image.new("RGBA", (round(w * 1.12), round(h * 1.12)), (0, 0, 0, 0))
        one.paste(c, ((one.width - c.width) // 2, (one.height - h) // 2))
        out.append(one)
    return out


def frame(paths: list[Path], cut: tuple[float, float] | None = None, outline: str = "") -> list[Image.Image]:
    """几张候选用同一个框裁（留一点边），大小才比得准。outline：轮廓用这个号的（和放进游戏时一样）"""
    imgs = [Image.open(p).convert("RGBA") for p in paths]
    if outline:
        alpha = art.load(art.pick_path(outline)).getchannel("A")
        for i in imgs:
            i.putalpha(alpha)
    boxes = [solid(i) for i in imgs]
    if len({i.size for i in imgs}) != 1:
        imgs = same_canvas(imgs, boxes)
        boxes = [solid(i) for i in imgs]
        print(f"{paths[0].stem[:-3]}：几张候选的画布不一样大，缩到一样高再摆")
    x0, y0, x1, y1 = (f(b[n] for b in boxes) for n, f in enumerate((min, min, max, max)))
    if cut:
        h = y1 - y0
        y0, y1 = y0 + round(h * cut[0]), y0 + round(h * cut[1])
    w, h = imgs[0].size
    pad = round(max(x1 - x0, y1 - y0) * 0.04)
    if cut:  # 细长的东西：左右多留一点，不然是一根细条
        side = max(pad, round(((y1 - y0) * 0.9 - (x1 - x0)) / 2))
        box = (max(0, x0 - side), y0, min(w, x1 + side), min(h, y1 + pad))
    else:
        box = (max(0, x0 - pad), max(0, y0 - pad), min(w, x1 + pad), min(h, y1 + pad))
    return [flat(i, box) for i in imgs]


def put(img: Image.Image, name: str, quality: int = 86) -> None:
    img.save(IMG / f"{name}.webp", "WEBP", quality=quality, method=6)


def make_images() -> None:
    for _, _, _, _, items in SECTIONS:
        for it in items:
            src = it.sources()
            for (v, _), im in zip(src, frame([p for _, p in src], it.cut, it.outline)):
                put(im, f"{it.no}_{v}")
    for n, (_, _, cands, _, _) in enumerate(SETTLED):
        for (v, _), im in zip(cands, frame([art.INBOX / f"{f}.png" for _, f in cands])):
            put(im, f"done{n}_{v}")


def make_textures(folders: list[Path]) -> None:
    """手机上大约这么大的小图：现在用的从游戏里拿，别的从几份换号的成品里拿"""
    sets = [(art.PICKS, art.OUT)] + [(json.loads((f / "picks.json").read_text("utf-8")), f) for f in folders]
    for _, _, _, _, items in SECTIONS:
        for it in items:
            if not it.tex:
                continue
            for v, _ in it.sources():
                src = next((f / f"{it.tex}.webp" for picks, f in sets if picks.get(it.no) == v and (f / f"{it.tex}.webp").exists()), None)
                if src is None and (IMG / f"real_{it.no}_{v}.webp").exists():
                    continue  # 以前做过的就留着（前四天定了的，不用每次都带上那几份成品）
                if src is None:
                    raise SystemExit(f"{it.name} {v} 号没有成品，先用 ch2_art.py --pick {it.no}={v} --out 做一份")
                (IMG / f"real_{it.no}_{v}.webp").write_bytes(src.read_bytes())


SCENE = (330, 372, 330 + 510, 372 + 300)  # 埠头那一块：15 Plus 的截图（3 倍）上的框，170×100pt


def make_scenes(folder: Path) -> None:
    for it in (i for s in SECTIONS for i in s[4] if i.groups):
        for v, _ in it.sources():
            put(Image.open(folder / f"{it.no}-{v}.png").convert("RGB").crop(SCENE), f"scene_{it.no}_{v}", 88)


def make_solo(folder: Path) -> None:
    for name in SOLO:
        im = Image.open(folder / f"{name}.png").convert("RGB")
        put(im.resize((1864, round(im.height * 1864 / im.width)), Image.LANCZOS), f"shot_{name}", 84)


def make_shots(now: Path, other: Path) -> None:
    for name in dict.fromkeys(n for s in OLD for n in s[3]):
        for tag, folder in (("now", now), ("other", other)):
            im = Image.open(folder / f"plus-{name}.png").convert("RGB")
            put(im.resize((1864, 860), Image.LANCZOS), f"shot_{name}_{tag}", 84)


# ---------------- 页面 ----------------

def size(name: str) -> tuple[int, int]:
    with Image.open(IMG / f"{name}.webp") as im:
        return im.size


def pic(name: str, alt: str) -> str:
    w, h = size(name)
    return f'<a href="img/{name}.webp"><img loading="lazy" src="img/{name}.webp" width="{w}" height="{h}" alt="{html.escape(alt)}"></a>'


def item_html(it: Item) -> str:
    src = it.sources()
    if it.pick not in [v for v, _ in src]:
        raise SystemExit(f"{it.name}：游戏里用的 {it.pick} 号不在页面的候选里")
    figs = {}
    for v, _ in src:
        now = v == it.pick
        real = ""
        if it.tex:
            w, h = size(f"real_{it.no}_{v}")
            real = (f'<div class="real"><img loading="lazy" src="img/real_{it.no}_{v}.webp" width="{w}" height="{h}" style="width:{w * it.k / 2:.1f}px" alt="">'
                    f'<span>手机上大约这么大</span></div>')
        if it.groups:
            w, h = size(f"scene_{it.no}_{v}")
            real += (f'<div><a class="scene" href="img/scene_{it.no}_{v}.webp" style="width:{w / 3:.0f}px"><img loading="lazy" src="img/scene_{it.no}_{v}.webp" width="{w}" height="{h}" alt="{it.name} {v} 号，放进营业画面里"></a></div>'
                     f'<div class="real"><span>放进游戏里，也是手机上的大小</span></div>')
        label = f"{v} 号<small>现在用的</small>" if now else f"换成 {v} 号"
        figs[v] = (f'<figure class="cand{" now" if now else ""}">{pic(f"{it.no}_{v}", f"{it.name} {v} 号")}'
                   f'<button type="button" data-v="{v}" aria-pressed="{"true" if now else "false"}">{label}</button>{real}</figure>')
    others = [v for v, _ in src if v != it.pick]
    # 只有一张没挑时，前面补上「没挑的 X 号」；有好几张时说明里自己写了号
    other = (f"没挑的 {others[0]} 号：{it.other}" if len(others) == 1 else it.other) if it.other else ""
    lines = [f"<strong>{it.by} {it.pick} 号</strong>：{it.why}{other}"]
    if it.note:
        lines.append(f'<span class="note">{it.note}</span>')
    where = f'<p class="where">{it.where}</p>' if it.where else ""
    rows = [(f'<h4>{t}</h4>\n<p class="where">{say}</p>\n', vs) for t, say, vs in it.groups] or [("", tuple(figs))]
    if sorted(v for _, vs in rows for v in vs) != sorted(figs):
        raise SystemExit(f"{it.name}：分组里的号和候选对不上。候选是 {sorted(figs)}；不要的号写进 drop")
    cands = "\n".join(f'{head}<div class="cands n{len(vs)} {it.shape}">\n' + "\n".join(figs[v] for v in vs) + "\n</div>" for head, vs in rows)
    many = {2: "两", 3: "三"}.get(len(src), "这几")
    return (f'<section class="item" id="{it.no}" data-no="{it.no}" data-name="{it.name}" data-now="{it.pick}">\n<h3>{it.name}</h3>\n{where}{cands}\n'
            + f'<p class="why">{"<br>".join(lines)}</p>\n'
            + f'<button type="button" class="none" data-v="0" aria-pressed="false">{many}张都不喜欢，想重画</button>\n</section>')


def shots_html(names: tuple[str, ...]) -> str:
    out = []
    for n in names:
        if n in SOLO:
            out.append(f'<figure class="solo">{pic(f"shot_{n}", SOLO[n])}<figcaption>现在游戏里：{SOLO[n]}</figcaption></figure>')
            continue
        out.append(f'<div class="pair"><figure>{pic(f"shot_{n}_now", "营业画面，现在的样子")}<figcaption>现在游戏里</figcaption></figure>'
                   f'<figure>{pic(f"shot_{n}_other", "营业画面，换成没挑的那些")}<figcaption>新画的东西全换成没挑的那张</figcaption></figure></div>')
    return "\n".join(out)


def settled_html() -> str:
    out = []
    for n, (name, text, cands, pick, shape) in enumerate(SETTLED):
        figs = "\n".join(f'<figure class="cand{" now" if v == pick else ""}">{pic(f"done{n}_{v}", f"{name} {v} 号")}<figcaption>{v} 号</figcaption></figure>' for v, _ in cands)
        out.append(f'<h3>{name}</h3>\n<div class="cands n{len(cands)} {shape}">\n{figs}\n</div>\n<p class="why">{text}</p>')
    return "\n".join(out)


STYLE = """
  /* 对照页：只给 Fumi 挑图用，不是游戏的一部分。样子照第一章的样张页，不用任何外部文件 */
  :root { --ink: #4a2e1c; --paper: #fbf3e4; --card: #fffaf0; --line: #e4d3b6; --red: #b8352a; --green: #3f7d6b; }
  * { box-sizing: border-box; }
  html { -webkit-text-size-adjust: 100%; }
  body {
    margin: 0; background: var(--paper); color: var(--ink);
    font: 17px/1.7 -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif;
    padding: max(16px, env(safe-area-inset-top)) max(16px, env(safe-area-inset-right)) max(24px, env(safe-area-inset-bottom)) max(16px, env(safe-area-inset-left));
  }
  main { max-width: 980px; margin: 0 auto; }
  h1 { font-size: 26px; margin: 8px 0 4px; }
  h2 { font-size: 22px; margin: 44px 0 6px; padding-left: 12px; border-left: 6px solid var(--red); }
  h3 { font-size: 19px; margin: 0 0 4px; }
  p, li { margin: 6px 0; }
  .sub, .where, .note { color: #7a5a40; }
  .where { margin: 0 0 6px; font-size: 16px; }
  .card { background: var(--card); border: 1px solid var(--line); border-radius: 14px; padding: 14px 16px; margin: 12px 0; }
  .card.pick { border: 2px solid var(--red); }
  a.go { display: flex; align-items: center; min-height: 56px; margin: 10px 0; padding: 8px 14px; font-weight: 600; color: #fff; background: var(--green); border-radius: 12px; text-decoration: none; }
  nav { display: flex; flex-wrap: wrap; gap: 10px; margin: 12px 0; }
  nav a { display: flex; align-items: center; min-height: 48px; padding: 4px 14px; color: var(--green); background: #fff; border: 2px solid var(--green); border-radius: 12px; text-decoration: none; font-weight: 600; }
  figure { margin: 0; }
  figure > a { display: block; }
  img { display: block; width: 100%; height: auto; border-radius: 10px; background: #ecd6b6; }
  figcaption { font-size: 16px; color: #6b4b33; margin-top: 4px; }
  .pair { display: grid; grid-template-columns: 1fr; gap: 12px; margin: 12px 0; }
  .solo { margin: 12px 0; }
  .item { background: var(--card); border: 1px solid var(--line); border-radius: 14px; padding: 14px 14px 12px; margin: 16px 0; }
  .cands { display: grid; gap: 12px; grid-template-columns: 1fr 1fr; align-items: start; }
  .cands.n3 { grid-template-columns: 1fr 1fr 1fr; }
  .cands.wide, .cands.strip { grid-template-columns: 1fr; }
  /* 红框 = 游戏里现在用的；绿框 = 刚点了想换的 */
  .cand > a { border: 4px solid transparent; border-radius: 14px; }
  .cand.now > a { border-color: var(--red); }
  .cand.want > a { border-color: var(--green); }
  button { font: inherit; font-weight: 600; cursor: pointer; touch-action: manipulation; -webkit-tap-highlight-color: transparent; border-radius: 12px; }
  .cand button { width: 100%; min-height: 48px; margin-top: 6px; padding: 4px 6px; color: var(--green); background: #fff; border: 2px solid var(--green); }
  .cand button small { font-size: 16px; font-weight: 400; margin-left: 6px; }
  .n3 .cand button { min-height: 64px; line-height: 1.4; }
  .n3 .cand button small { display: block; margin: 0; }
  .cand.now button { color: var(--red); border-color: var(--red); }
  .cand button[aria-pressed="true"] { color: #fff; background: var(--green); }
  .cand.now button[aria-pressed="true"] { background: var(--red); }
  .none { min-height: 48px; padding: 4px 14px; color: #6b4b33; background: transparent; border: 1px solid var(--line); font-weight: 400; }
  .none[aria-pressed="true"] { color: #fff; background: #6b4b33; }
  .real { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 10px; margin-top: 8px; font-size: 16px; color: #7a5a40; }
  .real img { flex: none; background: none; border-radius: 0; }
  .item h4 { font-size: 18px; margin: 22px 0 2px; }
  .scene { display: block; max-width: 100%; margin-top: 8px; }
  .why { margin: 10px 0; }
  details { margin: 12px 0; }
  summary { cursor: pointer; min-height: 48px; display: flex; align-items: center; font-weight: 600; color: var(--green); }
  details h3 { margin-top: 20px; }
  /* 底下的小条：换了哪几样，一按就复制 */
  #bar { position: sticky; bottom: 0; z-index: 2; margin: 24px -16px -24px; padding: 10px 16px max(10px, env(safe-area-inset-bottom)); background: #fffaf0; border-top: 2px solid var(--red); box-shadow: 0 -4px 14px rgba(74, 46, 28, 0.15); }
  #bar[hidden] { display: none; }
  #said { margin: 0 0 8px; max-height: 5.2em; overflow: auto; user-select: text; -webkit-user-select: text; }
  #bar div { display: flex; gap: 10px; }
  #bar button { min-height: 48px; padding: 4px 16px; border: 2px solid var(--green); color: #fff; background: var(--green); }
  #bar #clear { color: #6b4b33; background: transparent; border-color: var(--line); }
  footer { margin-top: 40px; font-size: 16px; color: #8a6a50; }
  @media (min-width: 600px) { .cands.wide, .pair { grid-template-columns: 1fr 1fr; } .cands { max-width: 760px; } .cands.wide, .cands.strip, .cands.n3 { max-width: none; } }
"""

SCRIPT = """
(() => {
  // 点了哪一张只记在这台手机（电脑）上，和游戏存档没有关系；存不了也照样能点、能复制
  const KEY = 'ch2-pick-page-v1';
  const items = [...document.querySelectorAll('.item')];
  const want = {};
  const bar = document.getElementById('bar');
  const said = document.getElementById('said');
  const copy = document.getElementById('copy');
  try {
    const old = JSON.parse(localStorage.getItem(KEY) || '{}');
    // 只收还对得上的：图换过号以后，以前点的就不算了
    for (const it of items) {
      const o = old && old[it.dataset.no];
      if (o && o.now === it.dataset.now && o.v !== it.dataset.now && it.querySelector(`button[data-v="${Number(o.v)}"]`)) want[it.dataset.no] = String(o.v);
    }
  } catch { /* 读不到就当没点过 */ }
  const words = () => items.filter((it) => want[it.dataset.no] !== undefined)
    .map((it) => (want[it.dataset.no] === '0' ? `${it.dataset.name}想重画` : `${it.dataset.name}换 ${want[it.dataset.no]} 号`));
  function show() {
    for (const it of items) {
      const v = want[it.dataset.no] ?? it.dataset.now;
      for (const b of it.querySelectorAll('button[data-v]')) {
        b.setAttribute('aria-pressed', String(b.dataset.v === v));
        b.closest('.cand')?.classList.toggle('want', b.dataset.v === v && v !== it.dataset.now);
      }
    }
    const w = words();
    bar.hidden = w.length === 0;
    said.textContent = w.length ? `小克，${w.join('、')}。` : '';
    copy.textContent = '复制这句话';
  }
  function keep() {
    try {
      localStorage.setItem(KEY, JSON.stringify(Object.fromEntries(items.filter((it) => want[it.dataset.no] !== undefined).map((it) => [it.dataset.no, { v: want[it.dataset.no], now: it.dataset.now }]))));
    } catch { /* 存不了就算了 */ }
  }
  for (const it of items) {
    for (const b of it.querySelectorAll('button[data-v]')) {
      b.addEventListener('click', () => {
        // 点现在用的那张、或者再点一次，就是不换了
        if (b.dataset.v === it.dataset.now || want[it.dataset.no] === b.dataset.v) delete want[it.dataset.no];
        else want[it.dataset.no] = b.dataset.v;
        keep();
        show();
      });
    }
  }
  copy.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(said.textContent);
      copy.textContent = '复制好了';
    } catch {
      // 不让复制的浏览器：把这句话选中，长按就能拷
      const r = document.createRange();
      r.selectNodeContents(said);
      getSelection().removeAllRanges();
      getSelection().addRange(r);
      copy.textContent = '长按上面这句来复制';
    }
  });
  document.getElementById('clear').addEventListener('click', () => { for (const k of Object.keys(want)) delete want[k]; keep(); show(); });
  keep(); // 过期的记录现在就清掉：不然以后换回原来的号，上一轮点的「想重画」又会冒出来
  show();
})();
"""


def page() -> str:
    stale = [f"{no}（说明照 {SAID.get(no)} 号写的，现在用 {n} 号）" for no, n in art.PICKS.items() if SAID.get(no) != n]
    if stale:
        raise SystemExit(f"换过号了，这几样的说明要重写，再改 SAID；游戏里的图也要用 tools/ch2_art.py 重做：{'、'.join(stale)}")
    count, late_count, before = (sum(len(s[4]) for s in part) for part in (NEW, LATE, OLD))
    nav = "\n".join(f'<a href="#{it.no}">{it.name}</a>' for s in NEW for it in s[4]) + '\n<a href="#late">后四天别的</a>\n<a href="#before">前四天的</a>\n<a href="#done">最早定的</a>\n<a href="../music/">Suno 提示词</a>'
    body, late, old = ("\n".join(
        f'<h2 id="{i}">{t}</h2>\n<p class="sub">{intro}</p>\n{shots_html(shots)}\n' + "\n".join(item_html(it) for it in items)
        for i, t, intro, shots, items in part) for part in (NEW, LATE, OLD))
    return f"""<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="robots" content="noindex">
<title>第二章的图 · 对照页</title>
<link rel="icon" href="../../../icons/icon-192.png">
<!-- 这一页是 tools/ch2_pick_page.py 生成的，要改去改那里 -->
<style>{STYLE}</style>
</head>
<body>
<main>

<h1>第二章的图 · 对照页</h1>
<p class="sub">重新画的，一共 {count} 样 · 2026-12-25 · 小克整理</p>

<div class="card pick">
  <p><strong>红框是现在用的</strong>，试玩版里就是这些，Fumi 都定了。</p>
</div>

<div class="card">
  <ul>
    <li>图片点一下可以单独打开、放大看。</li>
    <li>想换哪样，就点那张下面的按钮。屏幕底下会写好一句话，<strong>复制下来发给小克</strong>就行。直接打字说也可以。</li>
    <li>没点的就是不换。都不喜欢的，点「想重画」，再告诉小克哪里不对。</li>
    <li>有几样不是从 1 号开始的：前面几张有明显画错的地方，重画过，就不放上来了。</li>
  </ul>
  <a class="go" href="../">▶ 打开第二章试玩</a>
</div>

<nav>
{nav}
</nav>

{body}

<h2 id="late">后四天别的</h2>
<details>
<summary>打开看看：后四天的另外 {late_count} 样，Fumi 都定了</summary>
<p class="sub">留着当记录。想改也可以再点。</p>
{late}
</details>

<h2 id="before">前四天的</h2>
<details>
<summary>打开看看：前四天的 {before} 样，Fumi 都定了</summary>
<p class="sub">留着当记录。想改也可以再点。</p>
{old}
</details>

<h2 id="done">最早定的</h2>
<details>
<summary>打开看看：三位新人物、学生妹妹的衣服、蓝旗船、河</summary>
<p class="sub">这些 Fumi 看过了，放在这里当记录。想改也可以直接说。</p>
{settled_html()}
</details>

<div id="bar" hidden>
  <p id="said"></p>
  <div><button type="button" id="copy">复制这句话</button><button type="button" id="clear">全都不换了</button></div>
</div>

<footer>第一章的样张在<a href="../../">这一页</a>。</footer>
</main>
<script>{SCRIPT}</script>
</body>
</html>
"""


def main() -> None:
    for stream in (sys.stdout, sys.stderr):
        stream.reconfigure(encoding="utf-8")
    ap = argparse.ArgumentParser(description="第二章的对照页")
    ap.add_argument("--images", action="store_true", help="重做候选大图")
    ap.add_argument("--tex", nargs="*", type=Path, default=[], help="没选的那几张做成的成品（文件夹，里面有 picks.json）")
    ap.add_argument("--shots", nargs=2, type=Path, help="营业画面：现在的、换号的（两个文件夹）")
    ap.add_argument("--solo", type=Path, help="后四天的营业画面，只有现在的样子（文件夹，名字见 SOLO）")
    ap.add_argument("--scenes", type=Path, help="分组的那几样：每张候选放进游戏里截的图（文件夹）")
    args = ap.parse_args()
    IMG.mkdir(parents=True, exist_ok=True)
    if args.images:
        make_images()
    if args.tex:
        make_textures(args.tex)
    if args.shots:
        make_shots(*args.shots)
    if args.solo:
        make_solo(args.solo)
    if args.scenes:
        make_scenes(args.scenes)
    text = page()
    (PAGE / "index.html").write_text(text, encoding="utf-8", newline="\n")
    used = set(re.findall(r'(?:src|href)="img/([^"]+)"', text))
    extra = sorted(p.name for p in IMG.iterdir() if p.name not in used)
    total = sum((IMG / n).stat().st_size for n in used)
    print(f"对照页写好了：{sum(len(s[4]) for s in SECTIONS)} 样，{len(used)} 张图，{total / 1048576:.1f}MB" + (f"；没用到的图：{'、'.join(extra)}" if extra else ""))


if __name__ == "__main__":
    main()
