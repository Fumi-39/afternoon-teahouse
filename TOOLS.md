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
| FluidSynth | 2.6.3 | 2026-12-04 | 把小克写的乐谱（MIDI）用音色库演奏成声音 | GitHub 上 FluidSynth 官方的发布页（免安装版，解压即用） | 约 6MB（另有 2.7MB 的下载包） | 删掉 `F:\teahouse-tools\fluidsynth` 和 `dl` 文件夹 |
| FluidR3Mono 音色库（`FluidR3Mono_GM.sf3`） | — | 2026-12-04 | FluidSynth 演奏时用的乐器声音 | MuseScore 官方 GitHub 仓库（`share/sound/`），MIT 许可 | 约 23MB | 删掉 `F:\teahouse-tools\soundfonts` 文件夹 |
| REAPER（便携版） | 7.86 | 2026-12-04 | 编曲软件；试用 60 天（从 2026-12-04 算，到 2027-02-02 前决定买不买 60 美元的优惠授权） | winget（`Cockos.REAPER`），REAPER 官方；装好后复制成便携版；原来装在 C 盘的那份（`C:\Program Files\REAPER (x64)`）2026-12-11 小克查看时已经不在了（文件夹和「设置 → 应用」里都没有了），不用再卸 | 约 160MB | 删掉 `F:\teahouse-tools\REAPER` 和桌面上的「REAPER 午后茶馆」快捷方式 |
| REAPER 桥接工具 `xdarkzx-reaper-mcp` | 0.8.3 | 2026-12-04 | 让小克通过 MCP 操作 REAPER（Apache-2.0 许可） | PyPI 官方包，装在单独的 Python 环境里；REAPER 里的桥接脚本取自 GitHub 同版本 | 约 90MB | 删掉 `F:\teahouse-tools\reaper-mcp`，再删项目里的 `.mcp.json` |
| sfizz 播放器插件 | 1.2.3 | 2026-12-04 | 在 REAPER 里播放 SFZ 音色（BSD-2 许可） | GitHub `sfztools/sfizz-ui` 官方发布页的安装程序 | 约 20MB | Windows「设置 → 应用」里卸载「sfizz」 |
| sfizz 命令行渲染器 | 1.2.3 | 2026-12-04 | 不开 REAPER，直接试听音色映射 | GitHub `sfztools/sfizz` 官方发布页 | 约 4MB | 删掉 `F:\teahouse-tools\sfizz-cli` |
| DSK Asian DreamZ | 2010 版 | 2026-12-04 | 琵琶等民乐（32 位老插件，备选） | DSK Music 官网，「个人和商用都免费」 | 约 15MB | 删掉 `F:\teahouse-tools\plugins\DSK` |
| Antigravity CLI（`agy`） | 1.5.24 | 2026-12-05 | 让 Gemini 起草台词、扩写设定，以后帮小克「听」音乐 | Google 官方安装脚本（antigravity.google，下载后核对 SHA-512 指纹）；装在 `F:\teahouse-tools\agy\bin`，没有加进 PATH，也没改终端设置；会自己在后台更新 | 约 250MB | 先在 agy 里输入 `/logout` 退出登录，再删掉 `F:\teahouse-tools\agy`、`F:\teahouse-tools\gemini-work` 和 `%USERPROFILE%\.gemini\antigravity-cli` |
| 民乐和弦乐音色（VCSL、VSCO 2 CE、MDM Dizi） | — | 2026-12-04 | 筝、竹笛、弦乐、竖琴、钢琴、打击乐的录音 | VCSL、VSCO 2 CE：GitHub 官方仓库（CC0，版本号记在 `samples\SOURCES.txt`）；MDM Dizi：Fumi 从 Pianobook 下载 | 约 600MB | 删掉 `F:\teahouse-tools\samples` |

**2026-12-08 补记：音乐定用 Suno 了，REAPER 这一套（REAPER、桥接工具、sfizz、DSK、民乐音色）以后用不上，REAPER 不用买。** 现在留着不碍事；Fumi 想腾地方的话，按上表最后一栏卸载就行（FFmpeg 还要用，别删）。

编曲用的工具和音色都放在 `F:\teahouse-tools\` 里。2026-12-04 从 `%LOCALAPPDATA%` 搬过来，因为 Claude 应用会把写进 AppData 的文件转存到它自己的专用文件夹，REAPER 和 Fumi 都看不到。除了 sfizz 插件，都没有写进系统设置；整个 `F:\teahouse-tools` 删掉就全没了。

**跑测试的临时文件也放 F 盘（2026-12-11 起，Fumi 同意的）**：`F:\teahouse-tools\scratch\`。以前放在 C 盘（系统的临时文件夹和 Claude 的草稿文件夹），2026-12-08 帮手同时跑了太多试验，把 C 盘写满了几分钟。现在：

- 跑音乐检查、自测、改坏试验这类会写很多临时声音文件的程序之前，先把 `TEMP`、`TMP` 指到 `F:\teahouse-tools\scratch\tmp`（只在那一次的命令里设，不改电脑的系统设置）；
- 帮手的草稿放在 `F:\teahouse-tools\scratch\<任务卡编号>\`；
- 里面的东西随时可以删，整个 `scratch` 删掉也不影响游戏（文件夹里有一份 `说明.txt`）。
- `w10-review-tools\` 是卡 W10 三轮复查用过的试验脚本和结果（不含声音文件），检查工具的待办（AGENT_LOG 卡 W10）做的时候还要用。

## 只装在项目文件夹里的开发包

这些都在 `node_modules/` 里，删掉这个文件夹就没了，不影响电脑上的其他东西。

| 包 | 版本（锁定） | 用来做什么 | 许可 |
|---|---|---|---|
| phaser | 3.90.0 | 游戏引擎：画面、动画、点击 | MIT |
| vite | 8.4.1 | 开发时的预览服务器和打包工具 | MIT |
| typescript | 7.0.2 | 检查代码里的错误 | Apache-2.0 |
| @resvg/resvg-js | 2.6.2 | 把小克用代码画的 A 版图（SVG）转成图片；只在电脑上用，不打包进游戏 | MPL-2.0 |
| @playwright/test | 1.66.1 | 2026-12-22 起（v0.5.0，Fumi 同意装的）：浏览器自动测试，用 WebKit（Safari 的内核）模拟 iPhone 15 Plus 横屏，从标题一路点到结尾、截图检查；只在电脑上用，不打包进游戏 | Apache-2.0（微软官方） |

**Playwright 的浏览器（WebKit 27.2）**：`npm run e2e:install` 从微软官方的下载地址装（下载约 66MB，装好约 186MB），装在项目里的 `.pw-browsers/` 文件夹（不进仓库、不占 C 盘）。卸载：删掉 `.pw-browsers/` 文件夹；再 `npm uninstall @playwright/test` 就把测试工具也去掉了。浏览器测试只在电脑上跑（`npm run e2e`），自动上线时不跑。第二章的测试也在 `npm run e2e` 里；试玩版和正式版不一样的那几处（存档分开、没有离线缓存、「跳过第一章」），单独用 `npm run e2e:trial` 查（2026-12-23 起，没有装新东西）。

自动测试（`npm test`）用的是 Node.js 自带的测试功能，没有另外装东西。`tools/serve-dist.mjs` 是小克自己写的测试用小服务器（数一数每个文件被下载了几次），也没有装东西。`tools/verify-live.mjs`（`npm run verify:live`）也是小克自己写的：每次上线以后，把线上的每个文件和离线缓存的清单对一遍，同样没有装东西。

2026-12-08 这一轮（加载画面、离线缓存重做、营业曲 A 单独循环版）**没有装任何新工具**。
