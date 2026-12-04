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
