# 委派记录

> 按 TEAM.md 第 5 节第 7 条：每次把代码任务交给 Astra，都把完整的任务卡和结果记在这里。
> 每条记：日期 / 卡号 / 模型和思考强度 / 任务卡全文 / 结果 / 有没有采用、为什么。

---

## 卡 A1：自动上线、离线外壳、体积检查

- 日期：2026-12-04
- 模型和思考强度：gpt-6.2-astra，`ultra`（Codex 模型清单里的最高档：最大思考深度，并会自动分派子任务）。
  委派方式：codex-plugin-cc 1.0.6 的 `codex-companion.mjs task --write --model gpt-6.2-astra`；插件的 `--effort` 参数最高只到 xhigh，所以不传，沿用 Codex 设置里的 `ultra`。
- 用时：约 8 分钟
- 状态：**已采用（小克改了一行）**

### 结果
- 新建：`.github/workflows/deploy.yml`、`tools/sw-template.js`、`tools/generate-sw.mjs`、`tools/check-size.mjs`；改动：`package.json`（三个脚本）、`src/systems/pwa/register.ts`。
- 没有越界：只动了卡上允许的文件，没有新增依赖，没有 commit。
- Astra 自测：两种构建都通过；预缓存 10 个文件、约 1.36MB；体积超限时会以 1 退出；关掉服务器后重新打开能离线显示。

### 小克复核
- 逐个文件看过。接口实现符合 `types.ts`：新版本只通知一次；点更新后只刷新一次；回到前台时检查更新，间隔 30 分钟。
- **改了一处**（`tools/sw-template.js`）：带 hash 的文件原来只在 sw 自己的缓存里找，改成在所有缓存里找。
  原因：旧版 sw 在后台把 index.html 换成新版后，新版要的文件只在「等待启用」的新版缓存里；这时如果断网，页面会打不开。
- 自己重跑：构建、`node --check dist/sw.js`、`check:size` 都通过；在内置浏览器里关掉预览服务器后重新打开，画面正常（离线可用）。
- 留给以后：预缓存现在只包括 JS/CSS/图标/首页。图片和声音加进来以后，分包和完整离线由卡 C2、D1 负责。

```
【任务】加上“推送到 GitHub 后自动上线”的工作流、最简单的离线缓存（service worker），以及检查下载体积的脚本。

【背景】《午后茶馆》是放在 GitHub Pages（https://fumi-39.github.io/afternoon-teahouse/ ，注意是子路径）上的
        iPhone 网页游戏，用 Vite 8 + TypeScript 7 + Phaser 3.90.0。玩家是长辈，网络可能很慢，也可能离线。
        这一步只做“外壳”：代码推送后自动上线；打开过一次以后，断网再打开也能显示页面；体积超标时构建失败。
        完整的分包和缓存在之后的卡里再做。

【要做】
  1. .github/workflows/deploy.yml
     - 触发：push 到 main，以及手动触发（workflow_dispatch）。
     - 步骤：actions/checkout → actions/setup-node（node-version-file: .nvmrc，开启 npm 缓存）→ npm ci
       → npm run build → npm run check:size → actions/configure-pages → actions/upload-pages-artifact（path: dist）
       → actions/deploy-pages。各 action 用当前最新的主版本号。
     - 权限只给 contents: read、pages: write、id-token: write；concurrency 组名 pages，不取消正在进行的部署。
  2. service worker（构建后生成 dist/sw.js；源文件放在 tools/ 或 public/ 都可以，你来定，但要说明）
     - 安装时预缓存：dist 里的 index.html、所有 JS/CSS（包括 Phaser 那个大块）、manifest.webmanifest、icons/ 下的图标。
     - 只处理同源的 GET 请求。页面导航请求：返回缓存里的 index.html（离线也能打开），有网时在后台更新它。
       assets/ 下带 hash 的文件：缓存优先。其他同源文件：先用缓存、后台更新。
     - 缓存名 = "teahouse-" + 构建版本号；版本号 = 构建时间 + git 短哈希（没有 git 时只用时间），由构建脚本自动写入，不能写死。
       activate 时删除其他以 "teahouse-" 开头的旧缓存，然后 clients.claim()。
     - 不要在 install 时自动 skipWaiting：新版本装好后先等待；收到页面发来的 {type: 'SKIP_WAITING'} 消息时才 skipWaiting。
     - 路径要能在 GitHub Pages 的子路径 /afternoon-teahouse/ 下工作，也要能在本地 vite preview 下工作。
  3. src/systems/pwa/register.ts：整份替换现在的占位代码，按 src/systems/pwa/types.ts 实现并导出 `pwa: PwaController`。
     - register()：只在 import.meta.env.PROD 且（https 或 localhost）时注册 sw（用 import.meta.env.BASE_URL 拼路径）；任何错误都吞掉。
     - onUpdateAvailable(cb)：已经有 waiting 的 worker 时立刻通知；之后有新 worker 装好（installed 且已有 controller）时通知；每个新版本只通知一次。
     - applyUpdate()：给 waiting worker 发 {type: 'SKIP_WAITING'}，收到 controllerchange 后刷新页面一次（防止反复刷新）。
     - 页面从后台回到前台（visibilitychange）时调用 registration.update()，两次之间至少隔 30 分钟。
  4. tools/check-size.mjs：统计 dist/ 的总大小，以及 sw 预缓存文件的总大小；总大小超过 15MB、或预缓存超过 3MB 时，
     以退出码 1 结束；打印按大小从大到小排列的文件表（KB）。
  5. package.json 的 scripts：
     - build：tsc --noEmit && vite build && 生成 sw
     - build:release：同上，但 vite build 加 --mode release（正式版用，会关掉调试开关）
     - check:size：node tools/check-size.mjs
     - 保留现有的 dev、typecheck、preview。

【不要做】
  - 不改 src/scenes/、src/ui/、src/game/、src/data/、src/env.ts、src/main.ts、index.html、vite.config.ts、
    public/manifest.webmanifest、public/icons/。需要改这些地方的，写在交付说明里，由小克来改。
  - 不改 src/systems/pwa/types.ts。
  - 不新增任何 npm 依赖，用 Node 自带的模块完成。
  - 不 commit、不 push、不改 Git 设置；不碰任何账号或密钥；不安装任何东西（需要的话停下来说明）。

【相关文件】package.json、.nvmrc（24）、vite.config.ts（base: '/afternoon-teahouse/'，Phaser 单独打成一个块）、
           src/systems/pwa/types.ts（接口）、src/systems/pwa/register.ts（占位，整份替换）、src/main.ts（调用方，只读）

【完成标准】
  - npm run build 和 npm run build:release 都成功；dist/sw.js 存在，缓存名带本次构建的版本号，预缓存列表和 dist 里的实际文件一致；
  - node --check dist/sw.js 通过；
  - npm run check:size 打印大小表并以 0 退出；临时把限制调低能看到它以 1 退出，验证后恢复；
  - npm run typecheck 没有错误。

【怎么验证】依次运行上面的命令，把输出贴在交付说明里。

【交付】改动和新建的文件列表，每个文件一两句说明；需要小克手动做的事；没把握的地方。
```

---

## 卡 R2：里程碑 ② 前端代码审查（只读）

- 日期：2026-12-04
- 模型和思考强度：gpt-6.2-astra，`ultra`（同卡 A1）。
  委派方式：codex-plugin-cc 1.0.6 的 `codex-companion.mjs task --model gpt-6.2-astra`，**不加 `--write`**（只读）。
- 用时：约 6 分钟
- 状态：**9 条意见采用 8 条，都由小克自己改**（被审的是小克写的代码，按分工由小克修）

### 结果
Astra 只读审查，没有改任何文件；它自己跑了 `npm run typecheck`，通过。共 9 条：

| # | 问题 | 处理 |
|---|---|---|
| 1 | Safari 地址栏伸缩、只有高度变化时，画面按旧尺寸缩放，上下会被裁掉一点 | 采用：先 `getParentBounds()` 重新量容器，再按需 `setGameSize()` 或 `refresh()`（`startGame.ts`） |
| 2 | 转屏重建画面时，旧文字的纹理没释放，转得多了会越来越占内存 | 采用：改成逐个 `destroy()`（`ComingSoonScene.ts`） |
| 3 | 网络差、脚本没下载下来时，会一直停在「正在摆茶具……」 | 采用：`index.html` 里加了独立的启动看门狗（15 秒没好就给「重新打开」按钮；脚本下载失败立刻提示）；启动提示改成等第一个画面画出来才拿掉（`boot.ts`、`main.ts`） |
| 4 | 灵动岛、底部横条的安全区域重复计算，版本号缩得太靠里 | 采用：和画布实际位置求交再换算（`layout.ts`） |
| 5 | Safari 工具栏展开、画面变矮时，小字会低于 16pt | 采用：新增 `fontPx()`，按画布实际高度保证最小字号；宽高比上限从 2.4 放宽到 2.8，让矮画面也尽量铺满（`layout.ts`） |
| 6 | 在 Chrome 或其他 App 里打开时，也会看到「点 Safari 的分享按钮」；iPad 的分享按钮位置写错 | 采用：其他浏览器改为通用版「用 Safari 打开」；iPad 改成「在 Safari 窗口的右上方」（`env.ts`、`guides.ts`） |
| 7 | 「放到桌面」后第一次从桌面图标打开要有网，教程里没说 | 采用：第 4 步加一句「第一次点开时要有网，等它准备好；以后没网也能玩」（`index.html`） |
| 8 | 极少数退回 Canvas 绘制时，墙面和柜台的渐变画不出来 | 采用：先给纯色打底（`ComingSoonScene.ts`） |
| 9 | 小建议：已经放到桌面的人回 Safari 打开，还会再看到教程 | **不采用**：这正好提醒以后都从桌面图标打开（两边进度分开存），对长辈反而有用 |

### 小克复核
- 第 1 条在内置浏览器里复现过：视口 932×380 → 932×350，修好后画布正好 932×350 铺满，没有裁边。
- 第 3 条：确认第一个画面画出来后启动提示才消失。
- 第 6、7 条：用 `?debug=1&guide=other`、`&guide=ipad`、`&guide=home`、`&guide=wx` 在横竖两个方向都看过，文字和排版正常。
- `npm run build` 通过，预缓存约 1.36MB，控制台没有报错（只有浏览器自己去找根目录 favicon.ico 的 404，不影响）。
- 真机上的地址栏动画和文字清晰度，要等 Fumi 用 iPhone 试过才能确认。

```
你是 Astra，《午后茶馆》项目的底层工程师。总负责人是 Claude（小克）。这是一次**只读的代码审查**，请严格按下面的任务卡做。交付说明用简体中文写。

【任务】审查小克在里程碑 ② 写的前端代码，找出会在玩家的 iPhone 上出问题的地方。只读，不改任何文件。

【背景】《午后茶馆》是给长辈玩的 iPhone 横屏网页游戏（Vite 8 + TypeScript 7 + Phaser 3.90.0），发布在 GitHub Pages 子路径 /afternoon-teahouse/。
        主要玩家用 iPhone 15 Plus、iOS 18.3.2（横屏 932×430pt，有灵动岛），会在 Safari 里打开，也会“添加到主屏幕”后从桌面打开。
        画面设计：高度固定 860 个设计单位（= 430pt × 2），宽度随屏幕比例变化（4:3 到 2.4:1），Phaser 用 Scale.FIT。
        「请横过来」提示、微信里的「请用 Safari 打开」、Safari 里的「放到手机桌面」都用 HTML/CSS 做，不依赖 Phaser。

【要看的文件】index.html、src/main.ts、src/env.ts、src/ui/guides.ts、src/ui/layout.ts、src/game/startGame.ts、
             src/scenes/ComingSoonScene.ts、public/manifest.webmanifest、vite.config.ts。
             （tools/ 和 src/systems/pwa/ 是你上一张卡写的，这次不用看。）

【重点检查】
  1. iOS 18 Safari 和主屏幕模式下：横竖屏切换后画面会不会错位、模糊、留黑边或被裁掉；灵动岛、底部横条的安全区域读得对不对；
     viewport 和 100% 高度在 Safari 地址栏出现/收起时有没有问题。
  2. 引导页的判断逻辑：微信、Safari、已放到桌面、iPad 这几种情况下，会不会该出现时不出现、不该出现时出现；
     引导页开着时「请横过来」是否正确让开；按钮点了之后能否正确关闭。
  3. Phaser 3.90 的缩放：setGameSize + Scale.FIT + refresh 的用法是否正确；场景在 resize 时重建（removeAll + tweens.killAll）有没有泄漏或报错。
  4. 可读性要求：正文不小于 16pt、主要按钮不小于 48×48pt（HTML 部分按 CSS px 算，Phaser 部分 2 个设计单位 = 1pt）。
  5. 任何会导致白屏、卡住、控制台报错的地方。

【不要做】不修改、不新建、不删除任何文件；不运行会改动文件的命令（可以运行 npm run typecheck、npm run build 这类只生成 dist/ 的命令）；不 commit、不 push；不安装任何东西。

【交付】按严重程度（会出错 > 体验问题 > 小建议）列出问题：文件和行号、在什么情况下出什么问题、建议怎么改。
        没有把握的要说明。没有问题就直说没有。不要列纯粹的写法偏好。
```

---

## 补记：小克在里程碑 ③ 改了 Astra 写的 `tools/sw-template.js`

- 日期：2026-12-04
- 不是委派，是小克自己改的。按「不同时改同一批文件」的规矩，改的时候 Astra 手上没有任何任务。
- 原因：这次要在同一个网站下放一个样张页（`samples/`）。原来的离线外壳会把网站下面**所有**网页都换成游戏首页，样张页就打不开；样张页里的图片和 MP3 也会被存进游戏的缓存，白白占妈妈手机的空间，而且 iPhone 播放经过缓存的 MP3 容易出问题。
- 改动（两处，都加了中文注释）：
  1. 只有打开游戏首页（网站根目录或 `index.html`，可以带 `?debug=1` 这类参数）才用缓存里的入口；其他网页照常联网打开。
  2. `samples/` 下面的请求，离线外壳完全不管。
- 验证：见 CHANGELOG v0.1.1 的上线记录（本地预览里先装好离线外壳，再打开样张页，确认样张页正常、游戏首页离线仍能打开）。
