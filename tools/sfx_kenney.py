"""
用 Kenney 的 CC0 音效素材做几个音效的「试听候选」；--install 把 PICKS 里选定的候选复制进游戏（src/assets/sfx/）。
（v0.2.1 时游戏里用过其中 7 个；v0.2.2 全部换回 make_sfx.py 合成；2026-12-18 Fumi 在试听页上一个一个比过，
 定了 6 个用这里的候选，见 PICKS。端给客人还是 make_sfx.py 做的。
 蒸笼的 steam_k1/k2（12-18）只在试听页上；淋蜜（12-20）游戏里先放 drizzle_k1（PICKS），k2 和 make_sfx.py 的代码版一起等 Fumi 挑。）

素材：kenney.nl 官方页面下载的 5 个音效包（许可都是 CC0，公有领域，不用署名）：
  impact-sounds（Impact Sounds 1.0）、interface-sounds（Interface Sounds 1.0）、rpg-audio（RPG Audio）、
  ui-audio（UI SFX Set）、casino-audio（Casino Audio 1.1）
  每个包放在 --src 下面自己的文件夹里，zip 原样解压到 <包名>/x/，声音文件在 <包名>/x/Audio/<名字>.ogg。

用法：
  python tools/sfx_kenney.py --src F:/teahouse-tools/scratch/sfx-dl
  python tools/sfx_kenney.py --src F:/teahouse-tools/scratch/sfx-dl --only open_a,tap_b   # 只重做这几个
  python tools/sfx_kenney.py --install                                                    # 选定的放进游戏（不用 --src）

写：
  public/samples/sfx/<候选>.mp3      试听候选：单声道、48000Hz、LAME VBR -q:a 4（和游戏里的音效一样）
  public/samples/sfx/<音效>_now.mp3  v0.2.0 时游戏里的代码版（试听页上的「v0.2.0」）。这个脚本只读不写
                                     （button_now、canister_now 由 make_sfx.py 照 v0.2.0 的配方写，见那边的 KENNEY_IN_GAME）
  src/assets/sfx/<音效>.mp3          只有 --install 写：把 PICKS 里选定的候选原样复制进游戏
  <草稿目录>/wav/<候选>.wav           编码前的波形（32 位浮点）
  <草稿目录>/overview.png            一览图（波形、频谱、开头结尾 5 毫秒）
  <草稿目录>/stats.json              每个候选的检查数字（从 MP3 解码回来量的）
  草稿目录默认 F:/teahouse-tools/scratch/sfx-kenney，可以用 --scratch 改。

做法（每个候选都一样）：
  1. 从 ogg 解码成 48000Hz 单声道（ffmpeg 把左右声道平均）
  2. 每一层：可以变速（rate>1 = 放快，音变高、变短，像更小的东西），剪出一段，
     开头 2 毫秒淡入（防爆音），各自去低频/高频，按音量和时间叠在一起
  3. 整体：一点点和 make_sfx.py 同一个「木头小屋」混响（让它和别的音效在一间屋子里）
     → 去低频（手机放不出来，耳机里会闷）→ 收一点高频（不刺耳）
  4. 截到规定的最长时长，结尾余弦淡出；开头 1.5 毫秒淡入
  5. 按 K 加权、最响 100 毫秒的响度对齐到目标（参照现在游戏里同类音效量出来的数），
     再用很快的限幅把峰值压在 -4 dBFS 以下；编成 MP3 后解码回来峰值要 ≤ -3 dBFS，超了就整体再降一点
同一份素材、同一份配方，每次生成的结果都一样（没有随机数）。
"""
from __future__ import annotations

import argparse
import json
import shutil
import sys
from dataclasses import dataclass, field
from fractions import Fraction
from pathlib import Path

import numpy as np
from scipy import signal
from scipy.io import wavfile

# make_sfx.py 和这个脚本放在同一个文件夹：借用它的 ffmpeg、量响度、限幅、混响、一览图（不改它）
sys.path.insert(0, str(Path(__file__).resolve().parent))
import make_sfx as ms  # noqa: E402

SR = ms.SR
ROOT = Path(__file__).resolve().parent.parent
OUT_DIR = ROOT / "public" / "samples" / "sfx"
GAME_SFX = ROOT / "src" / "assets" / "sfx"
DEFAULT_SCRATCH = Path("F:/teahouse-tools/scratch/sfx-kenney")

LIMIT_DB = -4.0         # WAV 峰值上限（MP3 编码会多出零点几 dB）
MP3_PEAK_MAX_DB = -3.0  # 解码回来的 MP3 峰值上限


# ---------------------------------------------------------------- 配方

@dataclass
class Layer:
    """一层素材。pack/name：哪个包里的哪个文件；start/end：从原始文件（变速以后）的第几秒剪到第几秒，
    start=None 表示自动从「开始出声前 3 毫秒」开始；rate：播放速度（1.25 = 快四分之一，音高升约 3.9 个半音）；
    at：放在成品的第几秒；gain_db：这一层的相对音量；hp/lp：这一层自己的去低频/去高频（Hz，0 = 不做）；
    fade_in：这一层开头淡入多少秒（默认 2 毫秒，只为防爆音；沙沙声可以长一点，进来更软）"""
    pack: str
    name: str
    start: float | None = None
    end: float | None = None
    rate: float = 1.0
    at: float = 0.0
    gain_db: float = 0.0
    hp: float = 0.0
    lp: float = 0.0
    fade_in: float = 0.002


@dataclass
class Cand:
    """一个候选。sound：替换哪个音效；target_k：目标响度（K 加权最响 100 毫秒，dB）；
    max_dur：最长多少秒；fade：结尾淡出多少秒；room：混响多少；hp/lp：整体去低频/去高频；
    max_gr：限幅最多压几 dB（纸声是一粒粒很尖的小噼啪，压掉一些尖反而更柔，可以放到 6；木头、瓷器的「嗒」只压 3，保住清脆）"""
    cid: str
    sound: str
    layers: list[Layer]
    target_k: float
    max_dur: float
    fade: float
    room: float = 0.05
    hp: float = 150.0
    lp: float = 9000.0
    max_gr: float = 3.0
    note: str = ""
    extra: dict = field(default_factory=dict)


# 目标响度的参照（2026-12-11 量的现在游戏里的版本，K 加权最响 100 毫秒）：
#   tap -21.6、button -22.3、open -17.3、close -17.5、serve -16.9、canister -17.1
# 这次（第 2 轮，按第 1 轮 Gemini 试听的意见调过）：
#   button、tap 比别的轻（-23、-22）；open 比现在轻一点（-19）；close 比 open 再轻（-20.5）；
#   place、serve 第 1 轮被说「偏响、太重」，放轻到 -20.5 / -19.5（瓷盘做的 place_c、serve_c 再轻一点：-22.5 / -21.5）；
#   canister 第 1 轮全部被说「粗、响」，放轻到 -21。
# 限幅压不到目标的（很尖的声音），会自动让一点响度，实际值看 stats.json 的 k100_db。

IW, II, IR, IU, IC = "impact-sounds", "interface-sounds", "rpg-audio", "ui-audio", "casino-audio"

CANDS: list[Cand] = [
    # ---------------- open：设置/暂停面板（一张宣纸）展开
    Cand("open_a", "open", [
        # rpg-audio/bookFlip3：翻一页书（0.23 秒，三下很轻的纸响）。从 0.026 秒（第一下纸响前一点）用到底，
        # 稍微放慢一点（0.92 倍）让它更柔、更舒展
        Layer(IR, "bookFlip3", start=0.026, rate=0.92),
    ], target_k=-19.0, max_dur=0.4, fade=0.07, room=0.06, hp=250, lp=8500, max_gr=6,
        note="翻一页书「唰」，放慢一点点"),
    Cand("open_b", "open", [
        # rpg-audio/bookFlip2：轻轻翻一页（原始很轻、有三下软的纸响，分别在 0.04、0.22、0.35 秒），
        # 剪前 0.33 秒（第三下纸页拍下来的声音比较突兀，不要）
        Layer(IR, "bookFlip2", start=0.0, end=0.33),
    ], target_k=-19.0, max_dur=0.33, fade=0.08, room=0.06, hp=250, lp=8000, max_gr=6,
        note="另一种翻页，短促一点"),
    Cand("open_c", "open", [
        # 和 open_a 同一个素材（rpg-audio/bookFlip3），放慢到 0.85 倍、收掉 6kHz 以上：更暗、更软的一版
        Layer(IR, "bookFlip3", start=0.026, rate=0.85),
    ], target_k=-19.5, max_dur=0.4, fade=0.08, room=0.06, hp=250, lp=6000, max_gr=6,
        note="和 a 一样的翻页，更暗更软"),

    # ---------------- close：面板收起
    Cand("close_a", "close", [
        # casino-audio/card-place-1：一张纸牌放到桌上（纸轻轻落下「嗒」，落下那一下在原始文件的 0.158 秒），
        # 从 0.12 秒剪到 0.42 秒（落下前留 40 毫秒纸的擦声）
        Layer(IC, "card-place-1", start=0.12, end=0.42),
    ], target_k=-20.5, max_dur=0.3, fade=0.08, room=0.05, hp=300, lp=8000, max_gr=6,
        note="一张纸轻轻落下"),
    Cand("close_b", "close", [
        # casino-audio/card-slide-6：纸牌轻轻滑一下停住（短「唰」，最响在原始文件的 0.147 秒），
        # 从 0.11 秒剪到 0.41 秒
        Layer(IC, "card-slide-6", start=0.11, end=0.41),
    ], target_k=-20.5, max_dur=0.3, fade=0.1, room=0.05, hp=300, lp=8000, max_gr=6,
        note="纸轻轻滑一下停住"),
    Cand("close_c", "close", [
        # 和 open_a 同一个翻页素材（rpg-audio/bookFlip3），放快到 1.15 倍，从 0.02 秒（变速后的时间）剪到 0.2 秒、收掉 7kHz 以上：
        # 「同一张纸，收得更快更轻」，和 open_a 配成一对
        Layer(IR, "bookFlip3", start=0.02, end=0.2, rate=1.15),
    ], target_k=-21.0, max_dur=0.18, fade=0.06, room=0.05, hp=300, lp=7000, max_gr=6,
        note="和 open_a 同一张纸，收得快一点"),

    # ---------------- button：点木牌/纸签按钮（每个按钮都响，要很轻很短）
    Cand("button_a", "button", [
        # casino-audio/card-slide-6 里纸牌停住的那一下（最响在原始文件 0.170 秒）：第 1 轮 Gemini 盲听说像「木棋子落在木棋盘上」。
        # 只剪这一下：0.160～0.280 秒（最响前留 10 毫秒），去 250Hz 以下、收掉 4.5kHz 以上
        # （第 2 轮 Gemini 说它「自然但偏脆偏硬」，所以高频收得比别的多一点）
        Layer(IC, "card-slide-6", start=0.16, end=0.28),
    ], target_k=-23.0, max_dur=0.12, fade=0.05, room=0.04, hp=250, lp=4500,
        note="像木棋子轻落棋盘"),
    Cand("button_b", "button", [
        # rpg-audio/bookClose 合书那一下（原始文件 0.072 秒；第 1 轮盲听说像「指节轻敲实木桌」）：放快到 1.3 倍（更小更轻），从合上前 5 毫秒开始剪，
        # 去 400Hz 以下（不要书本的闷重）、收掉 5kHz 以上，只剪 0.11 秒
        Layer(IR, "bookClose", start=0.05, end=0.2, rate=1.3, hp=400, lp=5000),
    ], target_k=-23.0, max_dur=0.11, fade=0.05, room=0.04, hp=350, lp=6000,
        note="指节轻敲木头"),
    Cand("button_c", "button", [
        # impact-sounds/impactWood_light_000：轻敲木头。去掉 300Hz 以下的闷响，剪 0.13 秒（第 1 轮的 button_a）。
        # 注意：第 1 轮 Gemini 盲听说它有点像「电子合成的啵」，带着上下文听又说是温润的木头「笃」，说法不一
        Layer(IW, "impactWood_light_000", start=0.0, end=0.14, hp=300),
    ], target_k=-23.0, max_dur=0.13, fade=0.05, room=0.04, hp=300, lp=7000,
        note="轻敲木块（有一点音高）"),

    # ---------------- tap：拿起一杯茶（选中出餐台上的茶）
    Cand("tap_a", "tap", [
        # impact-sounds/impactGlass_light_001：轻碰玻璃杯「叮」，剪 0.18 秒
        Layer(IW, "impactGlass_light_001", start=0.0, end=0.2),
    ], target_k=-22.0, max_dur=0.18, fade=0.08, room=0.05, hp=300, lp=7000,
        note="轻碰玻璃杯「叮」"),
    Cand("tap_b", "tap", [
        # 杯子：impact-sounds/impactGlass_light_000，放慢到 0.9 倍（大一点的杯子），剪 0.18 秒
        # 底下垫一点木头：impact-sounds/impactWood_light_000（去 300Hz 以下），轻一点，同时响
        # （第 1 轮里这个组合被盲听说成「小勺轻碰薄瓷茶杯的叮」；这次收掉 6kHz 以上，让它不扎耳）
        Layer(IW, "impactGlass_light_000", start=0.0, end=0.2, rate=0.9),
        Layer(IW, "impactWood_light_000", start=0.0, end=0.1, gain_db=-6, hp=300),
    ], target_k=-22.0, max_dur=0.18, fade=0.08, room=0.05, hp=300, lp=6000,
        note="瓷杯轻碰「叮」"),
    Cand("tap_c", "tap", [
        # 杯子：impact-sounds/impactGlass_medium_001（厚一点的杯子，音低一点、圆一点），放快到 1.15 倍，剪 0.18 秒
        # 底下垫一点木头：impact-sounds/impactWood_light_002（去 300Hz 以下），轻一点，同时响
        Layer(IW, "impactGlass_medium_001", start=0.0, end=0.2, rate=1.15),
        Layer(IW, "impactWood_light_002", start=0.0, end=0.1, gain_db=-6, hp=300),
    ], target_k=-22.0, max_dur=0.18, fade=0.08, room=0.05, hp=300, lp=6000,
        note="厚一点的瓷杯「叮」，更圆"),

    # ---------------- canister：点茶罐，一小撮干茶叶落进杯子
    Cand("canister_a", "canister", [
        # impact-sounds/footstep_snow_000 和 footstep_snow_003 两个踩雪的颗粒声，都放快到 1.4 倍、错开 25 毫秒叠在一起
        # （颗粒更密、单粒更轻，像细细一撮），去 700Hz 以下、收掉 4.5kHz 以上（第 1 轮被说「粗、扎耳」，这次去掉脆的那部分），
        # 开头 8 毫秒慢慢进来
        Layer(IW, "footstep_snow_000", start=0.0, end=0.25, rate=1.4, at=0.0, hp=700, lp=4500, fade_in=0.008),
        Layer(IW, "footstep_snow_003", start=0.0, end=0.25, rate=1.4, at=0.025, hp=700, lp=4500, fade_in=0.008),
    ], target_k=-21.0, max_dur=0.3, fade=0.12, room=0.06, hp=600, lp=5000,
        note="细细的沙沙（更软）"),
    Cand("canister_b", "canister", [
        # 先瓷罐盖很轻地「叮」一下：impact-sounds/impactGlass_light_002，放快到 1.6 倍（小瓷盖），很轻，剪 0.06 秒
        Layer(IW, "impactGlass_light_002", start=0.0, end=0.06, rate=1.6, at=0.0, gain_db=-9, hp=600),
        # 再接一段顺滑的「沙——」：casino-audio/cards-pack-take-out-2（从纸盒里抽出一叠牌的摩擦声）的 0.05～0.30 秒，
        # 去 800Hz 以下、收掉 5kHz 以上，开头 15 毫秒慢慢进来
        Layer(IC, "cards-pack-take-out-2", start=0.05, end=0.30, at=0.03, hp=800, lp=5000, fade_in=0.015),
    ], target_k=-21.0, max_dur=0.3, fade=0.1, room=0.06, hp=600, lp=5500,
        note="瓷盖轻碰 + 顺滑的沙沙"),
    Cand("canister_c", "canister", [
        # rpg-audio/bookFlip1：慢慢翻一页时细细碎碎的纸擦声（原始文件 0.07 秒有一下低低的碰书声，0.28～0.50 秒是细碎的纸擦声，
        # 0.59 秒有一下很响的纸页拍下来）。只用 0.27～0.55 秒这段，去 700Hz 以下、收掉 5.5kHz 以上，开头 10 毫秒慢慢进来。
        # 第 2 轮 Gemini 盲听（当时放在 open 里）自己说它「像一小撮干茶叶撒落」
        Layer(IR, "bookFlip1", start=0.27, end=0.55, hp=700, lp=5500, fade_in=0.01),
    ], target_k=-21.0, max_dur=0.28, fade=0.1, room=0.06, hp=600, lp=5500, max_gr=6,
        note="细碎的干纸/干叶沙沙"),

    # ---------------- place：点泡好的茶，茶杯从茶盘放到朱红漆托盘上
    Cand("place_a", "place", [
        # 杯子：impact-sounds/impactGlass_light_000，放慢到 0.9 倍，只留 0.12 秒（放在托盘上，杯子的余音很快被压住）
        Layer(IW, "impactGlass_light_000", start=0.0, end=0.12, rate=0.9, gain_db=-5),
        # 托盘：impact-sounds/impactWood_light_000，去 250Hz 以下，剪 0.14 秒，同时响
        Layer(IW, "impactWood_light_000", start=0.0, end=0.14, hp=250),
    ], target_k=-20.5, max_dur=0.22, fade=0.08, room=0.05, hp=200, lp=7000,
        note="瓷杯 + 木托盘「嗒」"),
    Cand("place_b", "place", [
        # 杯子：impact-sounds/impactGlass_light_003，放慢到 0.8 倍（大一点、厚一点的杯子），剪 0.2 秒，轻一点
        Layer(IW, "impactGlass_light_003", start=0.0, end=0.2, rate=0.8, gain_db=-6),
        # 托盘：impact-sounds/impactGeneric_light_000（轻轻碰一个空心的东西，像薄木漆盘），去 250Hz 以下，同时响
        Layer(IW, "impactGeneric_light_000", start=0.0, end=0.16, hp=250),
    ], target_k=-20.5, max_dur=0.24, fade=0.09, room=0.05, hp=200, lp=7000,
        note="瓷杯 + 空心的漆托盘"),
    Cand("place_c", "place", [
        # impact-sounds/impactPlate_light_002：瓷器轻轻放在硬面上，剪 0.24 秒（第 1、2 轮带上下文听都说「太响、太冲」，
        # 盲听却说很自然；这次比第 1 轮轻 3 dB、暗一点）
        Layer(IW, "impactPlate_light_002", start=0.0, end=0.28),
    ], target_k=-22.5, max_dur=0.24, fade=0.1, room=0.05, hp=250, lp=6500,
        note="瓷器放在硬面上（更实）"),

    # ---------------- serve：茶端到客人的木桌上放下（比 place 实一点）
    Cand("serve_a", "serve", [
        # 杯子：impact-sounds/impactGlass_medium_001（厚一点的杯子），剪 0.3 秒
        Layer(IW, "impactGlass_medium_001", start=0.0, end=0.32, gain_db=-3),
        # 木桌：impact-sounds/impactWood_light_002，去 200Hz 以下，同时响
        Layer(IW, "impactWood_light_002", start=0.0, end=0.16, hp=200),
    ], target_k=-19.5, max_dur=0.3, fade=0.11, room=0.06, hp=150, lp=7000,
        note="厚瓷杯 + 木桌「嗒」"),
    Cand("serve_b", "serve", [
        # 和 serve_a 一样，但整体放慢到 0.9 倍（低一点、更稳），再垫一层更厚的木桌：
        # impact-sounds/impactWood_medium_002（去 180Hz 以下，轻一点）
        Layer(IW, "impactGlass_medium_001", start=0.0, end=0.34, rate=0.9, gain_db=-3),
        Layer(IW, "impactWood_light_002", start=0.0, end=0.18, rate=0.9, hp=200),
        Layer(IW, "impactWood_medium_002", start=0.0, end=0.16, gain_db=-8, hp=180),
    ], target_k=-19.5, max_dur=0.32, fade=0.11, room=0.06, hp=150, lp=7000,
        note="和 a 一样，更低更稳"),
    Cand("serve_c", "serve", [
        # 瓷：impact-sounds/impactPlate_light_003，剪 0.3 秒；
        # 木桌：impact-sounds/impactWood_medium_002，去 180Hz 以下，轻一点，同时响（第 1 轮的 serve_a；
        # 带上下文听两次都说「太响、太冲」，盲听两次都说很自然；这次比第 1 轮轻 3 dB）
        # 2026-12-11 小克：游戏里先用它，响度从 -21.5 提到 -20.0，比放到托盘（place_c）实一点，紧跟着的金币声也盖不住它
        Layer(IW, "impactPlate_light_003", start=0.0, end=0.32),
        Layer(IW, "impactWood_medium_002", start=0.0, end=0.2, gain_db=-5, hp=180),
    ], target_k=-20.0, max_dur=0.3, fade=0.11, room=0.06, hp=150, lp=7000,
        note="瓷器 + 实木桌（更闷更重）"),

    # ---------------- steam：蒸笼放上灶、开始蒸（第 2 天起，2026-12-18 新做；和 make_sfx.py 的代码版 steam、steam_b 放在一起给 Fumi 挑）
    # 这包里没有真正的蒸汽声；用 rpg-audio/clothBelt2（皮带、布料很快地擦过去，0.75 秒，重心约 5.9kHz，
    # 0.065 秒起声、0.12 秒最响、0.5 秒后小下去 30 dB），只留 2.5kHz 以上，听起来就是一口「嘶」的热气
    Cand("steam_k1", "steam", [
        # 竹笼放下：rpg-audio/bookPlace2（一本书轻轻放到桌上，0.034 秒起声），放快 1.15 倍（更轻、更薄，像竹子），
        # 去 300Hz 以下
        Layer(IR, "bookPlace2", start=0.024, end=0.22, rate=1.15, hp=300),
        # 热气：clothBelt2 从起声前 10 毫秒用到底，晚 0.03 秒进来，淡入 30 毫秒（不要「擦」的那一下太冲）
        Layer(IR, "clothBelt2", start=0.055, at=0.03, gain_db=-3, hp=2500, lp=9500, fade_in=0.03),
    ], target_k=-19.5, max_dur=0.6, fade=0.22, room=0.08, hp=200, lp=9500, max_gr=4,
        note="竹笼轻轻放下 + 一口「嘶」的热气"),
    Cand("steam_k2", "steam", [
        # 竹圈碰到锅：impact-sounds/impactWood_light_002 放快 1.2 倍（小、轻的木头），去 300Hz 以下；
        # 垫一点点 rpg-audio/metalPot3（锅沿，0.064 秒起声）：轻 12 dB、只留 4.5kHz 以下，只是让人听出下面是口锅
        Layer(IW, "impactWood_light_002", start=0.0, end=0.12, rate=1.2, hp=300),
        Layer(IR, "metalPot3", start=0.06, end=0.3, gain_db=-12, lp=4500),
        # 热气：clothBelt2 放慢到 0.85 倍（更长、更软），收掉 8kHz 以上
        Layer(IR, "clothBelt2", start=0.065, at=0.04, rate=0.85, gain_db=-3, hp=2200, lp=8000, fade_in=0.04),
    ], target_k=-19.5, max_dur=0.65, fade=0.25, room=0.08, hp=200, lp=9000, max_gr=4,
        note="竹笼碰到锅沿 + 慢一点、软一点的热气"),

    # ---------------- drizzle：给出餐台上的桂花糕淋桂花蜜（第 3 天起，2026-12-20 新做；和 make_sfx.py 的代码版 drizzle_a/b/c 放在一起给 Fumi 挑）
    # 画面：0～0.14 秒蜜罐抬起、倾斜，停 0.2 秒再放回；5 滴蜜在 0.04、0.085、0.13、0.175、0.22 秒离开罐口，各飞 0.26 秒，
    # 所以落到糕上是 0.300、0.345、0.390、0.435、0.480 秒（下面每滴的 at）。0.4 秒左右闪一下光（这里不配声音）。
    # 要的感觉：稠、慢、黏、暖：一滴滴软软的「嗒」落在软糕上，闷，不溅水；不要倒水的「哗」、水花、咕嘟，不要明显的音高。
    # 每滴都从「开始出声前 3 毫秒」用起（start=None），淡入 4 毫秒（比默认的 2 毫秒软一点，去掉「啪」的那一下脆）；
    # 第一滴最大，后面一滴比一滴小一点（放得快一点 = 小一点、高一点，音量也轻一点）。
    # 这包里没有真正的蜂蜜、果冻声。蜜滴用 impact-sounds 的 footstep_carpet（脚踩在地毯上：很闷、很短、没有余音），
    # 放快 1.45～2.05 倍，变成一下下小小的软「嗒」（footstep_carpet_002 和 001、004 和 003 是同一个文件，所以只用 000、001、003）
    Cand("drizzle_k1", "drizzle", [
        # 拉丝：rpg-audio/handleSmallLeather2（手里攥着小皮件，皮子被拉紧时细细碎碎的「吱吱」声，原始文件 0.1～0.22 秒最密）。
        # 放慢到 0.62 倍（更低、更慢，像蜜被拉长），用变速后 0.16～0.42 秒（原始 0.1～0.26 秒），
        # 去 350Hz 以下、收掉 2.2kHz 以上，淡入 60 毫秒，比蜜滴轻 11 dB：只是「黏黏地拉一下」，0.07～0.33 秒，正好接上第一滴
        Layer(IR, "handleSmallLeather2", start=0.16, end=0.42, rate=0.62, at=0.07, gain_db=-11, hp=350, lp=2200, fade_in=0.06),
        # 五滴：impact-sounds/footstep_carpet，放快 1.7～2.05 倍，去 180Hz 以下、收掉 2.8kHz 以上
        Layer(IW, "footstep_carpet_000", rate=1.7, at=0.300, gain_db=0, hp=180, lp=2800, fade_in=0.004),
        Layer(IW, "footstep_carpet_001", rate=1.85, at=0.345, gain_db=-2, hp=180, lp=2800, fade_in=0.004),
        Layer(IW, "footstep_carpet_003", rate=1.75, at=0.390, gain_db=-1, hp=180, lp=2800, fade_in=0.004),
        Layer(IW, "footstep_carpet_000", rate=1.95, at=0.435, gain_db=-3.5, hp=180, lp=2800, fade_in=0.004),
        Layer(IW, "footstep_carpet_001", rate=2.05, at=0.480, gain_db=-5, hp=180, lp=2800, fade_in=0.004),
    ], target_k=-19.5, max_dur=0.75, fade=0.2, room=0.07, hp=150, lp=6000, max_gr=4,
        note="先黏黏地拉一下丝，再五滴软软的「嗒」"),
    Cand("drizzle_k2", "drizzle", [
        # 没有拉丝，只有五滴，但每滴更厚、更闷：
        # 底子：footstep_carpet 放得慢一点（1.45～1.8 倍，滴更大），收掉 2.2kHz 以上
        Layer(IW, "footstep_carpet_000", rate=1.45, at=0.300, gain_db=0, hp=180, lp=2200, fade_in=0.004),
        Layer(IW, "footstep_carpet_001", rate=1.6, at=0.345, gain_db=-2, hp=180, lp=2200, fade_in=0.004),
        Layer(IW, "footstep_carpet_003", rate=1.5, at=0.390, gain_db=-1, hp=180, lp=2200, fade_in=0.004),
        Layer(IW, "footstep_carpet_000", rate=1.7, at=0.435, gain_db=-3.5, hp=180, lp=2200, fade_in=0.004),
        Layer(IW, "footstep_carpet_001", rate=1.8, at=0.480, gain_db=-5, hp=180, lp=2200, fade_in=0.004),
        # 再叠一层软软的「啪嗒」：rpg-audio/dropLeather（一只皮袋子掉在地上，原始文件 0.127、0.171 秒是两下皮子软软地拍下去，
        # 波形很圆、不规则，没有清楚的音高）。两下轮流剪出来：原始 0.117～0.165 秒、0.163～0.215 秒（start/end 是变速后的秒数，所以除以 rate），
        # 放快 1.6～1.95 倍，去 180Hz 以下、收掉 2.5kHz 以上，比底子轻 5～10 dB
        Layer(IR, "dropLeather", start=0.117 / 1.6, end=0.165 / 1.6, rate=1.6, at=0.300, gain_db=-5, hp=180, lp=2500, fade_in=0.004),
        Layer(IR, "dropLeather", start=0.163 / 1.7, end=0.215 / 1.7, rate=1.7, at=0.345, gain_db=-7, hp=180, lp=2500, fade_in=0.004),
        Layer(IR, "dropLeather", start=0.117 / 1.75, end=0.165 / 1.75, rate=1.75, at=0.390, gain_db=-6, hp=180, lp=2500, fade_in=0.004),
        Layer(IR, "dropLeather", start=0.163 / 1.85, end=0.215 / 1.85, rate=1.85, at=0.435, gain_db=-8.5, hp=180, lp=2500, fade_in=0.004),
        Layer(IR, "dropLeather", start=0.117 / 1.95, end=0.165 / 1.95, rate=1.95, at=0.480, gain_db=-10, hp=180, lp=2500, fade_in=0.004),
    ], target_k=-19.5, max_dur=0.75, fade=0.2, room=0.07, hp=150, lp=5000, max_gr=4,
        note="五滴更厚、更闷的「啪嗒」（没有拉丝）"),
]

# 每个音效：v0.2.0 时游戏里的代码版（<音效>_now.mp3，一览图里拿来比较；place 是 v0.2.1 新加的，没有 v0.2.0 的版本）
NOW = ["open", "close", "button", "tap", "canister", "serve"]

# 游戏里用哪个候选（前 6 个是 2026-12-18 Fumi 在试听页上一个一个比过定的；淋蜜是 12-20 小克先放的，等 Fumi 挑）：
# --install 把它们原样复制成 src/assets/sfx/<音效>.mp3。
# 前 4 个就是 v0.2.1 游戏里用过的；放茶叶换成「茶叶 B」，放到出餐台换成「托盘 A」（v0.2.1 是 canister_c、place_c）。
# 端给客人不在这里：用 make_sfx.py 在 v0.2.2 做的代码版。这 7 个 make_sfx.py 不往游戏里写（那边的 KENNEY_IN_GAME）。
PICKS = {
    "open": "open_a",
    "close": "close_c",
    "button": "button_a",
    "tap": "tap_a",
    "canister": "canister_b",
    "place": "place_a",
    # 淋蜜（2026-12-20 新做，等 Fumi 挑）：独立复查时最像稠蜜（没有音高、不像水，Gemini 盲听也排第一），先放它
    "drizzle": "drizzle_k1",
}


# ---------------------------------------------------------------- 处理

_cache: dict[str, np.ndarray] = {}


def load(src: Path, ffmpeg: str, pack: str, name: str) -> np.ndarray:
    key = f"{pack}/{name}"
    if key not in _cache:
        path = src / pack / "x" / "Audio" / f"{name}.ogg"
        if not path.exists():
            sys.exit(f"找不到素材：{path}")
        _cache[key] = ms.decode(ffmpeg, path)
    return _cache[key]


def change_rate(x: np.ndarray, rate: float) -> np.ndarray:
    """变速（音高跟着变）：rate=1.25 → 长度变成 1/1.25，音高升约 3.9 个半音。用多相重采样，不会有毛刺"""
    if abs(rate - 1.0) < 1e-6:
        return x
    fr = Fraction(rate).limit_denominator(100)
    return signal.resample_poly(x, fr.denominator, fr.numerator)


def onset(x: np.ndarray) -> int:
    """开始出声的位置：第一个超过峰值 -40 dB 的采样"""
    pk = np.abs(x).max() + 1e-12
    return int(np.argmax(np.abs(x) > pk * 10 ** (-40 / 20)))


def cos_in(n):
    return 0.5 * (1 - np.cos(np.pi * np.arange(n) / n))


def cos_out(n):
    return 0.5 * (1 + np.cos(np.pi * np.linspace(0, 1, n)))


def render_layer(src, ffmpeg, ly: Layer) -> np.ndarray:
    x = change_rate(load(src, ffmpeg, ly.pack, ly.name), ly.rate)
    i0 = max(0, onset(x) - ms.n_samples(0.003)) if ly.start is None else ms.n_samples(ly.start)
    i1 = len(x) if ly.end is None else min(len(x), ms.n_samples(ly.end))
    y = x[i0:i1].copy()
    ni = max(2, ms.n_samples(ly.fade_in))
    y[:ni] *= cos_in(ni)                     # 每层开头淡入（默认 2 毫秒；剪在声音中间也不会爆音）
    if ly.end is not None and i1 < len(x):   # 剪在声音中间：结尾 10 毫秒淡出
        no = min(len(y) // 3, ms.n_samples(0.01))
        y[-no:] *= cos_out(no)
    if ly.hp:
        y = ms.sos_filter(y, "highpass", ly.hp, 2)
    if ly.lp:
        y = ms.sos_filter(y, "lowpass", ly.lp, 2)
    # 每层先按峰值归一，再按 gain_db 叠（这样配方里的音量是「这一层相对别的层」）
    return y / (np.abs(y).max() + 1e-12) * 10 ** (ly.gain_db / 20)


def k100(x) -> float:
    """K 加权、最响 100 毫秒的响度（和 make_sfx.measure 里的 k100_db 一样算法）"""
    return ms.max_rms_db(ms.k_weight(x)) - 0.691


def finish(x: np.ndarray, c: Cand) -> tuple[np.ndarray, float]:
    x = np.asarray(x, float)
    if c.room > 0:   # 和 make_sfx.py 同一个小木屋混响，湿声去掉 250Hz 以下
        wet = ms.sos_filter(signal.fftconvolve(x, ms.ROOM_IR), "highpass", 250, 2)
        x = np.pad(x, (0, len(wet) - len(x))) + c.room * wet
    if c.hp:
        x = ms.sos_filter(x, "highpass", c.hp, 2)
    if c.lp:
        x = ms.sos_filter(x, "lowpass", c.lp, 2)
    # 结尾：自然衰减到峰值以下 50 dB 的地方，或者规定的最长时长；最后一段余弦淡出到 0
    peak = np.abs(x).max()
    env = ms.maximum_filter1d(np.abs(x), ms.n_samples(0.01))
    above = np.nonzero(env > peak * 10 ** (-50 / 20))[0]
    end = min(int(above[-1]) + 1, ms.n_samples(c.max_dur))
    x = x[:end].copy()
    nf = min(ms.n_samples(c.fade), int(end * 0.6))
    x[end - nf:] *= cos_out(nf)
    ni = ms.n_samples(0.0015)
    x[:ni] *= cos_in(ni)                     # 开头 1.5 毫秒淡入
    # 对齐响度 → 限幅，重复几次（限幅会让响度掉一点）。
    # 纸声这类很「尖」的声音，要压很多才到得了目标响度，压多了会发扁、发糙；
    # 所以限幅最多压 c.max_gr dB，再多就把目标响度往下让（宁可轻一点，也要自然）
    target = c.target_k
    raw = x.copy()
    for _ in range(3):
        x = raw.copy()
        gr = 0.0
        for _ in range(4):
            x *= 10 ** ((target - k100(x)) / 20)
            x, g = ms.limit(x, LIMIT_DB)
            gr = max(gr, g)
        if gr <= c.max_gr + 0.05:
            break
        target -= gr - c.max_gr
    c.extra["final_target_k"] = round(target, 2)
    return x, gr


def main():
    ap = argparse.ArgumentParser(description="用 Kenney CC0 素材做音效试听候选")
    ap.add_argument("--src", default="", help="下载的 Kenney 包所在的文件夹（每个包一个子文件夹，解压在 <包>/x/）")
    ap.add_argument("--scratch", default=str(DEFAULT_SCRATCH), help="草稿目录（WAV、一览图、检查数字）")
    ap.add_argument("--only", default="", help="只重做这几个候选，用逗号分开")
    ap.add_argument("--install", action="store_true", help="不做候选，只把 PICKS 里选定的候选复制进游戏（src/assets/sfx/）")
    args = ap.parse_args()

    if args.install:
        # 两个脚本要说好同一批音效：这里放进游戏的，make_sfx.py 就不能再往游戏里写，反过来也一样
        if set(PICKS) != set(ms.KENNEY_IN_GAME):
            sys.exit(f"PICKS 和 make_sfx.py 的 KENNEY_IN_GAME 对不上：{sorted(PICKS)} / {sorted(ms.KENNEY_IN_GAME)}")
        for sound, cid in PICKS.items():
            shutil.copyfile(OUT_DIR / f"{cid}.mp3", GAME_SFX / f"{sound}.mp3")
            print(f"游戏里的 {sound}.mp3 ← 候选 {cid}")
        return
    if not args.src:
        sys.exit("做候选要给 --src（下载的 Kenney 包所在的文件夹）")

    src = Path(args.src)
    scratch = Path(args.scratch)
    wav_dir = scratch / "wav"
    wav_dir.mkdir(parents=True, exist_ok=True)
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    ffmpeg = ms.find_ffmpeg()

    todo = [s for s in args.only.split(",") if s]
    known = {c.cid for c in CANDS}
    if set(todo) - known:
        sys.exit(f"没有这些候选：{sorted(set(todo) - known)}")

    # v0.2.0 的代码版（<音效>_now.mp3）已经在试听页文件夹里，这里只读来比较，不复制、不覆盖
    for sid in NOW:
        if not (OUT_DIR / f"{sid}_now.mp3").exists():
            print(f"缺 {sid}_now.mp3（v0.2.0 的代码版），一览图里就不比它了")

    for c in CANDS:
        if todo and c.cid not in todo:
            continue
        tr = ms.Track()
        for ly in c.layers:
            tr.add(render_layer(src, ffmpeg, ly), ly.at)
        x, gr = finish(tr.buf, c)
        wav_path = wav_dir / f"{c.cid}.wav"
        mp3_path = OUT_DIR / f"{c.cid}.mp3"
        for _ in range(4):                   # 编码后峰值超过 -3 dBFS 就整体压一点再编
            wavfile.write(wav_path, SR, x.astype(np.float32))
            ms.encode_mp3(ffmpeg, wav_path, mp3_path)
            dec_peak = 20 * np.log10(np.abs(ms.decode(ffmpeg, mp3_path)).max() + 1e-12)
            if dec_peak <= MP3_PEAK_MAX_DB - 0.1:
                break
            x = x * 10 ** ((MP3_PEAK_MAX_DB - 0.3 - dec_peak) / 20)
        c.extra["limiter_db"] = round(gr, 2)
        print(f"做好了 {c.cid:12s} {len(x) / SR:.3f}s  限幅最多压了 {gr:.1f} dB  响度目标 {c.target_k} → {c.extra['final_target_k']}")

    # 全部候选和现在的版本：从 MP3 解码回来量一遍、画一览图
    results, rows = {}, []
    items = []
    for sound in ["open", "close", "button", "tap", "canister", "place", "serve", "steam", "drizzle"]:
        if sound in NOW:
            items.append((f"{sound}_now", sound, "v0.2.0 时游戏里的代码版"))
        items += [(c.cid, sound, c.note) for c in CANDS if c.sound == sound]
    for cid, sound, note in items:
        p = OUT_DIR / f"{cid}.mp3"
        if not p.exists():
            continue
        dec = ms.decode(ffmpeg, p)
        st = ms.measure(dec)
        st["bytes"] = p.stat().st_size
        st["note"] = note
        cand = next((c for c in CANDS if c.cid == cid), None)
        if cand:
            st["target_k"] = cand.target_k
            st["max_dur"] = cand.max_dur
            st["sources"] = [f"{ly.pack}/{ly.name}" for ly in cand.layers]
        results[cid] = st
        rows.append((cid, note, dec, st, st["bytes"]))
    (scratch / "stats.json").write_text(json.dumps(results, ensure_ascii=False, indent=1), "utf-8")
    ms.draw_overview(rows, scratch / "overview.png")

    print()
    print(f"{'id':13s} {'时长s':>6s} {'KB':>5s} {'峰值':>6s} {'真峰':>6s} {'K100':>6s} {'手机':>6s} "
          f"{'头5ms':>6s} {'尾5ms':>6s} {'起声ms':>6s} {'<300%':>6s} {'>5k%':>5s} {'重心Hz':>6s}")
    for cid, st in results.items():
        print(f"{cid:13s} {st['duration_s']:6.3f} {st['bytes'] / 1024:5.1f} {st['peak_dbfs']:6.1f} "
              f"{st['true_peak_dbfs']:6.1f} {st['k100_db']:6.1f} {st['phone_k100_db']:6.1f} "
              f"{st['head5_rel_db']:6.1f} {st['tail5_rel_db']:6.1f} {st['onset_ms']:6.2f} "
              f"{st['low300_pct']:6.1f} {st['above5k_pct']:5.1f} {st['centroid_hz']:6d}")


if __name__ == "__main__":
    main()
