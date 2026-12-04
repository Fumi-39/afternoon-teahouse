# 素材和第三方代码的来源

> 每一个外部素材、第三方代码都记在这里：来源、作者、许可。
> 只用 CC0，或者允许再分发的许可（例如 CC-BY，要署名）。

## 代码

| 名称 | 作者 | 许可 | 用在哪里 |
|---|---|---|---|
| Phaser 3.90.0 | Phaser Studio Inc. | MIT | 游戏引擎，打包进游戏 |

## 图片

| 文件 | 来源 | 许可 |
|---|---|---|
| `public/icons/*`（临时图标） | 小克用代码画（`art_src/icon_placeholder.py`） | 项目自有 |
| 引导页里的图标（手机、锁、分享、箭头） | 小克手写的 SVG，写在 `index.html` 里 | 项目自有 |
| 风格样张 A 版（`art_src/a/`，样张页 `public/samples/`） | 小克用代码画（SVG） | 项目自有 |
| B 版的图（`art_inbox/b0_*`、`b1-*`、`b2-*`、`b3-*`，参考图 `art_ref/`，样张页 `public/samples/`） | Astra 通过 Codex 自带的画图功能生成（OpenAI 的图像模型），用的是 Fumi 自己的 ChatGPT 账号；提示词见 `ART_PROMPTS.md`，每张的记录见 `ART_LOG.md`；小克去背景、调色、加描边 | 按 OpenAI 的使用条款，生成内容的权利归使用者。正式采用前小克会再核对一次最新条款 |

样张页里的图只是给 Fumi 挑风格用的，风格定下来以后会从网站上撤掉。

## 字体

不下载字体，用手机自带的系统字体（iPhone 上是苹方）。

## 音乐和音效

| 文件 | 来源 | 许可 |
|---|---|---|
| 营业曲 30 秒试听（`music_src/demo_business.py`，样张页 `music_a_business.mp3`） | 小克作曲（用代码写乐谱），用下面的音色库演奏 | 项目自有 |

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
- 正式版游戏会在「设置 → 制作名单」里列出这些署名。

### 只在电脑上用的工具（不打包进游戏）

- FluidSynth 2.6.3（LGPL-2.1）：把乐谱演奏成声音。
- FFmpeg（GPL 版本的编译包）：调响度、转 MP3。
- 用工具做出来的声音文件，不受这些工具许可的限制。

### Suno

还没有用。条款的结论见 `MUSIC_PROMPTS.md`：免费版不能用在公开的游戏里，要 Pro 或以上才行，由 Fumi 决定。
