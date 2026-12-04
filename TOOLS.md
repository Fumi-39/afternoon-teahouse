# 工具清单

> 这个项目用到的工具：是什么、用来做什么、从哪里来、占多大、怎么卸载。
> 每装一样就记一笔。

## 电脑上本来就有的

| 工具 | 版本 | 用来做什么 |
|---|---|---|
| Git | 2.56.1 | 记录每一次改动 |
| Node.js / npm | 26.13.1 / 11.20.0 | 运行开发工具、打包游戏 |
| Python | 3.12.10 | 写小脚本（图标、以后的图片处理和作曲） |
| Pillow（Python 图片库） | 13.0.0 | 画临时图标；③ 起做审图辅助和风格工序 |
| numpy、scipy（Python 计算库） | 2.5.5 / 1.18.1 | ③ 起处理图片：去背景、描边、纸纹 |

## 为这个项目装的

| 工具 | 版本 | 安装日期 | 用来做什么 | 从哪里来 | 占用空间 | 怎么卸载 |
|---|---|---|---|---|---|---|
| GitHub CLI（gh） | 2.106.1 | 2026-12-04 | 建仓库、开 GitHub Pages | winget（`GitHub.cli`），GitHub 官方 | 约 40MB | `winget uninstall --id GitHub.cli` |
| Codex CLI | 0.174.0 | 2026-12-04 | Astra（GPT）干活的环境 | npm 上 OpenAI 官方的 `@openai/codex` | 约 458MB（计划里估的 100MB 偏小了） | `npm uninstall -g @openai/codex` |
| FFmpeg（essentials 版） | 9.0.2 | 2026-12-04 | 处理声音：统一响度、转成 MP3；以后剪辑 Suno 的歌、做循环点 | winget（`Gyan.FFmpeg.Essentials`），FFmpeg 官网推荐的 Windows 版 | 下载约 100MB，解开后约 315MB（装之前说的「约 100MB」只算了下载，偏小了） | `winget uninstall --id Gyan.FFmpeg.Essentials` |
| FluidSynth | 2.6.3 | 2026-12-04 | 把小克写的乐谱（MIDI）用音色库演奏成声音 | GitHub 上 FluidSynth 官方的发布页（免安装版，解压即用） | 约 6MB（另有 2.7MB 的下载包） | 删掉 `%LOCALAPPDATA%\teahouse-tools\fluidsynth` 和 `dl` 文件夹 |
| FluidR3Mono 音色库（`FluidR3Mono_GM.sf3`） | — | 2026-12-04 | FluidSynth 演奏时用的乐器声音 | MuseScore 官方 GitHub 仓库（`share/sound/`），MIT 许可 | 约 23MB | 删掉 `%LOCALAPPDATA%\teahouse-tools\soundfonts` 文件夹 |

FluidSynth 和音色库都放在 `%LOCALAPPDATA%\teahouse-tools\` 里，没有写进系统设置；整个 `teahouse-tools` 文件夹删掉就全没了。

## 只装在项目文件夹里的开发包

这些都在 `node_modules/` 里，删掉这个文件夹就没了，不影响电脑上的其他东西。

| 包 | 版本（锁定） | 用来做什么 | 许可 |
|---|---|---|---|
| phaser | 3.90.0 | 游戏引擎：画面、动画、点击 | MIT |
| vite | 8.4.1 | 开发时的预览服务器和打包工具 | MIT |
| typescript | 7.0.2 | 检查代码里的错误 | Apache-2.0 |
| @resvg/resvg-js | 2.6.2 | 把小克用代码画的 A 版图（SVG）转成图片；只在电脑上用，不打包进游戏 | MPL-2.0 |
