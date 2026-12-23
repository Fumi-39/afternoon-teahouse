# 素材和第三方代码的来源

> 每一个外部素材、第三方代码都记在这里：来源、作者、许可。
> 只用 CC0，或者允许再分发的许可（例如 CC-BY，要署名）。

## 代码

| 名称 | 作者 | 许可 | 用在哪里 |
|---|---|---|---|
| Phaser 3.90.0 | Phaser Studio Inc. | MIT | 游戏引擎，打包进游戏 |
| eventemitter3 5.0.4 | Arnout Kazemier | MIT | Phaser 自带的，跟着打包进游戏 |
| matter-js | Liam Brummitt and contributors | MIT | Phaser 里自带的物理引擎，跟着打包进游戏（游戏没用到物理，现在的打包方式会一起带上） |
| poly-decomp 0.3.0 | Stefan Hedman | MIT | matter-js 用的，跟着打包进游戏 |
| Earcut 2.2.4 | Mapbox | ISC | Phaser 里自带的（把多边形切成三角形），跟着打包进游戏 |
| Simplify.js | Vladimir Agafonkin | BSD-2-Clause | Phaser 里自带的（简化折线），跟着打包进游戏 |

这几样的许可都要求把版权声明和许可原文跟着软件一起发出去。打包时代码里的注释会被去掉，所以 v0.5.0 起另放了一个文件 `public/third-party-licenses.txt`（线上是 `…/afternoon-teahouse/third-party-licenses.txt`），里面是这几样的许可原文（后四样是 v0.5.0 发布前的复查发现漏了、补上的：matter-js、Earcut、Simplify.js 的原文抄自 Phaser 源码里的注释；poly-decomp 的源码注释里只写了作者和「MIT License」，版权行和正文是照标准 MIT 许可补的）。

## 图片

| 文件 | 来源 | 许可 |
|---|---|---|
| `public/icons/*`（手机桌面的图标，v0.5.0 起） | Astra 画的 `art_inbox/d11-*`（卡 D11，见下面一行），小克用 `tools/make_icons.py` 调色、加纸纹、缩成几种大小。v0.4.6 以前是小克用代码画的临时图标（`art_src/icon_placeholder.py`，留着做记录） | 同下面一行 |
| 引导页里的图标（手机、锁、分享、箭头） | 小克手写的 SVG，写在 `index.html` 里 | 项目自有 |
| 风格样张 A 版（`art_src/a/`，样张页 `public/samples/`） | 小克用代码画（SVG） | 项目自有 |
| B 版的图（`art_inbox/b0_*`、`b1-*`～`b6-*`、`c6*`、`c8-*`、`d5*`、`d6*`（包括 `d6b-*`）、`d7-*`、`d8-*`、`d9-*`（包括 `d9-2b_*`、`d9-3b_*`，Fumi 看过 v0.4.0 以后重画的 `d9-2c_*`、`d9-4c_*`，和看过 v0.4.1 以后第三次画的 `d9-4d_*`、`d9-4e_*`）、`d10-*`（v0.4.3 的老街地图和小铺的东西，包括补画的花几留声机 `d10-8_*`，和 v0.4.4 重画的鸟笼 `d10-9_*`）、`d11-*`（v0.5.0 的手机桌面图标，四张候选）、`e1-*`、`e2-*`、`e3-*`（第二章的河、船、茶亭、台面上的东西、新人物、学生妹妹的秋装、地图、小铺的东西和剧情插图，游戏里 `src/assets/later/ch2/` 的图；切层、接长、抠木桩、量位置是小克用 `tools/ch2_art.py`、`tools/ch2_river.py`、`tools/ch2_map.py` 做的，地图的铅笔线稿也是从上了色的那张算出来的；雾、斜阳、雨后、傍晚的光和灯是代码画的），参考图 `art_ref/`，样张页 `public/samples/`；包括加载画面的门脸、纸窗、竹槽进度条和招牌上的毛笔字「清风茶馆」，游戏里 `src/assets/day/` 的全部图：店堂、柜台、茶具、茶、小泥炉、蒸笼（锅沿那一层是小克从泥炉的图里切出来的）、小笼包、桂花糕、蜜罐、客人（奶奶、上班小哥、学生妹妹）、开门对话里的小满、按钮、纸签、小手、热气、花瓣、标题字，以及第一章结尾剧情的四张插图 `src/assets/later/story/`、老街地图、小铺的铜壶、瓜子碟、花几留声机、宫灯、山水画、鸟笼；宫灯底下的两块补丁 `lantern_patch_l`、`lantern_patch_r` 是小克从店堂图里抹掉原来的两盏圆灯笼做的） | Astra 通过 Codex 自带的画图功能生成（OpenAI 的图像模型），用的是 Fumi 自己的 ChatGPT 账号；提示词见 `ART_PROMPTS.md`，每张的记录见 `ART_LOG.md`；小克去背景、调色、加描边 | 按 OpenAI 的使用条款，生成内容的权利归使用者（见下面） |

**OpenAI 条款的核对（2026-12-22，交付初版前，小克的帮手读的原文）**：Terms of Use（2026-01-01 生效；欧洲版 2026-01-16 更新）写着使用者拥有生成的内容，OpenAI 把它在这些内容上的权利（如果有的话）都转让给使用者，所以可以放进公开的游戏里。要守的：不能说成是人画的（所以这里和 README 都写明是 AI 画的）；不能侵犯别人的权利、不能画真人；别的用户可能得到相似的图，那些不归我们。条款里没有要求署名。

样张页里的图是给 Fumi 挑风格、看改动用的，一直放在网站的 `samples/` 下面（游戏不会去下载它们，也不进离线缓存）。

## 字体

不下载字体，用手机自带的系统字体（iPhone 上是苹方）。

招牌上的「清风茶馆」四个毛笔字不是字体：是 Astra 画的图（见上面「图片」一栏的 B 版的图，卡 B6），由小克做成刻字描金的样子，直接画在背景图里。

## 音乐和音效

| 文件 | 来源 | 许可 |
|---|---|---|
| 游戏里的 14 个音效（`src/assets/sfx/` 里的冲水、蒸笼放上灶、泡好、端给客人、金币、开心、生气、连击、倒掉、点错、星星和三段提示音乐），和音效试听页上代码做的版本（`*_now`、`*_v022`、折扇、蒸笼 A 和 B、淋蜜 A、B、C、画眉 A、B，和画眉的两个「店里听」） | 用代码合成（`tools/make_sfx.py`），没有用任何录音或外部素材。大部分是小克的帮手在 v0.2.0 做的；端给客人，和试听页上的 `*_v022`、折扇，是小克在 2026-12-12（v0.2.2）做的；蒸笼放上灶（`steam`，试听页上的蒸笼 A）和蒸笼 B 是小克在 2026-12-18（v0.3.0）做的；淋蜜 A、B、C（`drizzle_a/b/c`，只在试听页上：Fumi 听过觉得怪，游戏里淋蜜只用「泡好」那声「叮」）是小克的帮手在 2026-12-20（v0.3.5）做的；画眉叫声 A、B（`bird_a`、`bird_b`，只在试听页上：Fumi 2026-12-21 定了游戏里不加）是小克在 2026-12-21（v0.4.4）做的，试听页上的「店里听」（`bird_a_in_shop`、`bird_b_in_shop`）是用 `tools/bird_demo.py` 把它们混进营业曲 A（见下面「Suno」一节）的一小段 | 项目自有（「店里听」里的营业曲按 Suno 那一节） |
| 游戏里的 6 个音效（2026-12-18 起，Fumi 在试听页上选的：打开和关上面板 `open`、`close`，按钮 `button`，拿起茶 `tap`，放茶叶 `canister`，放到出餐台 `place`；v0.3.5 时淋蜜也放过一阵候选 `drizzle_k1`，v0.3.6 拿掉了），和音效试听页 `public/samples/sfx/` 里的其他 Kenney 候选（v0.2.1 时游戏里用过 7 个，v0.2.2 拿掉过一次；2026-12-18 小克加了蒸笼的两个候选 `steam_k1`、`steam_k2`，用的是 RPG Audio 的 bookPlace2、clothBelt2、metalPot3 和 Impact Sounds 的 impactWood_light_002，只在试听页上；2026-12-20 小克的帮手加了淋蜜的两个候选 `drizzle_k1`、`drizzle_k2`（只在试听页上），用的是 Impact Sounds 的 footstep_carpet_000、001、003 和 RPG Audio 的 handleSmallLeather2（k1）、dropLeather（k2）） | 小克的帮手用 Kenney（kenney.nl）的三个音效包剪辑、变速、混合、调响度做成（`tools/sfx_kenney.py`，每个音效用了哪几个原始文件写在脚本里）：**Impact Sounds**（1.0）、**RPG Audio**、**Casino Audio**（1.1），作者 Kenney（kenney.nl）。另外下载过的 Interface Sounds、UI Audio 两个包最后没有用。下载的原包放在 `F:\teahouse-tools\scratch\sfx-dl\`（不进仓库） | **CC0**（公有领域，可以商用、可以改，不用署名；每个包里的 License.txt 都写着 Creative Commons Zero）。署名不是必须的，这里写上是为了记清楚来源 |
| 游戏里的四首音乐（`src/assets/later/music/`：营业曲 A、营业曲 C、标题曲、商店和结算曲） | Fumi 用 Suno 生成，小克剪辑，见下面「Suno」一节 | 见下面「Suno」一节 |
| 营业曲 30 秒试听（`music_src/demo_business.py`，样张页 `music_a_business.mp3`） | 小克作曲（用代码写乐谱），用下面的 FluidR3Mono 演奏 | 项目自有 |
| 营业曲 30 秒试听 · REAPER 新音色版（`music_src/reaper/build_business_reaper.py`，样张页 `music_b_business_reaper.mp3`） | 同一首曲子，小克通过 REAPER 桥接在 REAPER 里编曲、混音，用下面的民乐和管弦录音演奏 | 项目自有 |

### 演奏用的音色库：FluidR3Mono

- 文件：`FluidR3Mono_GM.sf3`，从 MuseScore 官方 GitHub 仓库（`musescore/MuseScore` 的 `share/sound/`）下载，许可文件 `FluidR3Mono_License.md` 一起保存在电脑上。
- 许可：MIT。许可文件要求在衍生作品里保留下面这些署名：
  - FluidR3 (original version) by Frank Wen, Copyright © 2000-2002, 2008
  - Mono conversion (FluidR3Mono) by Michael Cowgill, Copyright © 2014-17
  - Adaptation for MS_General.sf2 by S. Christian Collins, Copyright © 2018
  - Temple Blocks instrument provided by Ethan Winer, Copyright © 2002
  - Drumline Percussion provided by Michael Schorsch, Copyright © 2016
  - FluidR3 的原作者还感谢了：Suren M. Seron、Scott Hanan、Steve Aupperle、Chris Gillman、Alex Taubr、Chris Prola、Andrew Klenk、Winfried Hubbe、Dylan、Tim、Gort、Uros Katic、Ethan Winer
- 原作者说明：音色是他自己录的，另有一部分来自公有领域的采样，来源清楚。
- 这套音色只用在样张页上的旧版 30 秒试听里（游戏里的音乐是 Suno 的，没有用它），所以署名写在样张页那段试听的下面（v0.5.0 补的）；游戏里不用写。

### 演奏用的录音（REAPER 新音色版，2026-12-04 起）

录音本身都不放进游戏和仓库，只留在 Fumi 的电脑上（`F:\teahouse-tools\samples`）；游戏里只有混好的 MP3。
小克给每套录音写了音色映射（`music_src/sfz/build_sfz.py`，量过每条录音的音高并校正），每个映射文件开头也写着来源和许可。

| 音色 | 录音来源 | 作者 | 许可 |
|---|---|---|---|
| 筝（越南筝 Dan Tranh：普通弹、摇指、揉弦、刮奏）、木鱼、碰铃、手鼓、锣、手铃 | VCSL（Versilian Community Sample Library），GitHub `sgossner/VCSL`，版本 `c1ea7bc` | Versilian Studios（Sam Gossner）等 | CC0 1.0（公有领域，不用署名） |
| 大提琴组（长音、拨弦）、中提琴组（长音）、竖琴、立式钢琴 | VSCO 2 Community Edition，GitHub `sgossner/VSCO-2-CE`，版本 `4403009` | Versilian Studios | CC0 1.0（公有领域，不用署名） |
| 竹笛 | Pianobook 上的「MDM Dizi v1.1」（Fumi 登录 Pianobook 下载） | Mića de Mijatović y Senić（自己做的笛子、自己录的音） | Pianobook 的使用协议：可以用在自己创作的曲子里（包括公开发布的作品），但不能把录音单独分发、也不能拿去单独当音效。所以竹笛只出现在混好的曲子里，不单独做成游戏音效 |

- 这几套录音也只用在样张页上的 REAPER 新音色版试听里，游戏里没有。样张页上写了用的哪几套、作者是谁（CC0 的两套本来不要求署名，写上是感谢作者）。
- 还下载了 DSK Asian DreamZ（DSK Music，官网写「个人和商用都免费」，里面有琵琶等）当备选，这次没有用到。
- 之前想用的 Nu Guzheng 没下载：没找到写清楚的许可，按规矩不用。

### 只在电脑上用的工具（不打包进游戏）

- FluidSynth 2.6.3（LGPL-2.1）：把乐谱演奏成声音（旧版试听用）。
- REAPER 7.86（Cockos，商业软件，试用 60 天，之后要买授权）：编曲和混音。
- xdarkzx-reaper-mcp 0.8.3（Apache-2.0）：让小克通过 MCP 操作 REAPER 的桥接工具。
- sfizz 1.2.3（BSD-2-Clause，sfztools）：在 REAPER 里播放 SFZ 音色的插件，以及试听用的命令行版。
- REAPER 自带的 ReaVerbate：混响。
- FFmpeg（GPL 版本的编译包）：调响度、转 MP3。
- 用工具做出来的声音文件，不受这些工具许可的限制。

### Suno（营业曲 A、营业曲 B、营业曲 C、标题曲、商店和结算曲）

2026-12-07 起，样张页上的曲子用的是 Suno 生成的音乐。**2026-12-08 Fumi 听完确认：游戏的音乐定用 Suno。** 营业曲 A、标题曲、商店和结算曲定下来了；营业曲 B 太热闹，Fumi 新选了一首「营业 C」，2026-12-08 剪成「A、C 轮流放」。**2026-12-11 Fumi 听完确认：营业时 A、C 轮流放。** B 不用了，只在样张页上留着对比。

- **谁做的**：Fumi 用自己的 Suno 账号生成。提示词是小克写的（`MUSIC_PROMPTS.md`），Fumi 在 Suno 网站上生成、挑选，用网站自己的「Download → WAV Audio」下载。
- **套餐**：Pro（Fumi 在 2026-12-05 开通）。按 Suno 的条款，Pro 期间生成的歌可以用在公开的游戏里，退订以后也能继续用。五首都是开通之后做的：下载的原文件里记着 Suno 写的制作时间，都是 2026-12-07。
- **模型**：v6（Fumi 在 2026-12-08 确认）。
- **没有做的事**：没有用 Remix / Cover 功能，没有用任何非官方的工具或接口，没有用免费版生成的歌。

| 游戏里的用途 | Suno 上的标题 | 原文件里记的制作时间（世界时） | 用了原曲的哪一段 |
|---|---|---|---|
| 营业曲 A | 清风茶馆·营业A | 2026-12-07 07:51 | 开头～1 分 40 秒 |
| 营业曲 A（单独循环的那一版，2026-12-08 做；Fumi 听过说没问题，但最后选了 A、C 轮流放，这一版只留在样张页上） | 同上，是同一首原曲 | 同上 | 开头～2 分 55 秒（21 秒～2 分 55 秒这一段循环） |
| 营业曲 B（不用了，只留在样张页上对比） | 清风茶馆·营业B | 2026-12-07 07:52 | 开头～2 分 02 秒 |
| 营业曲 C（2026-12-08 剪，2026-12-11 Fumi 确认和 A 轮流放） | 清风茶馆·营业C | 2026-12-07 16:32 | 整首（开头～2 分 01 秒；最前面不到半秒的杂音没有用） |
| 标题曲 | 清风茶馆·标题 | 2026-12-07 07:42 | 开头～2 分 09 秒（1 分 17 秒～2 分 09 秒这一段循环） |
| 商店和结算曲 | 清风茶馆·小憩 | 2026-12-07 08:08 | 开头～2 分 31 秒（1 分 06 秒～2 分 31 秒这一段循环） |

- 每首歌在 Suno 上的编号也记在原文件里。原文件放在 `audio_inbox/`，只留在 Fumi 的电脑上，没有改动过。
- **小克做的处理**：只有剪辑（取其中一段、开头结尾的淡入淡出、循环接缝处不到 1 秒的交叉过渡）、整体调音量、转成 MP3。做法写在 `music_src/suno/build_suno.py` 和 `edit_plan.json` 里。
- 之前查的条款结论见 `MUSIC_PROMPTS.md`：免费版不能用在公开的游戏里，要 Pro 或以上才行。
