# 卡 C2：第一次打开游戏时的加载器（Astra）

- 日期：2026-12-08
- 模型和思考强度：`gpt-6.2-astra`，最高档（ultra）。经 Codex 插件调用。
- 这里存的是原始记录：发给 Astra 的任务卡全文，和它交回来的说明。结论和小克的验收写在 `AGENT_LOG.md`。

## 任务卡全文（原样发给 Astra）

````text
你是 Astra，《午后茶馆》项目的工程执行。总负责人是 Claude（小克）。请严格按下面这张任务卡做，卡上没写的不要做。
项目根目录就是当前工作目录。交付说明请用简体中文写；代码里的注释用中文，变量名和文件名用英文。

【任务】卡 C2：第一次打开游戏时的「加载器」，以及构建脚本里配套的三处改动。

【背景】
《午后茶馆》是 iPhone 横屏的网页游戏（Vite 8 + TypeScript 7 + Phaser 3.90），放在 GitHub Pages 上，玩家是一位住在中国大陆的长辈，
访问 github.io 可能很慢。Fumi（项目负责人）要在进入标题画面之前有一个带进度条的加载画面。
加载画面本身（index.html 里的一层网页、进度条怎么画）由小克做；你做「下载文件并报告进度」的那一部分，以及构建脚本。

现在的流程：index.html → src/main.ts → `import('./game/startGame')`（会把 1.2MB 的 Phaser 一起下载下来）→ 第一个画面。
问题：`import()` 下载的时候没有进度可报。
新的流程（小克已定，不要改方案）：
  1. 构建时把「第一次能玩要用到的文件」的清单（路径 + 字节数）写进 dist/index.html；
  2. 页面启动后，加载器用 fetch 把清单里的文件逐个下载下来，边下边报进度（文件进了浏览器自己的 HTTP 缓存）；
  3. 下载完，main.ts 再 `import('./game/startGame')`，这时候文件直接从缓存来；
  4. 第一次访问时，service worker 等加载完才登记；它安装时预缓存带 hash 的文件，用默认的缓存模式，这样同一个文件不会再下载一遍。

【你可以新建或修改的文件（只有这些）】
  新建  src/systems/loader/loadFirstPlay.ts
  新建  tests/loader/loadFirstPlay.test.ts
  修改  tools/generate-sw.mjs
  修改  tools/sw-template.js
  修改  tools/check-size.mjs
  修改  package.json（只加一行 "test" 脚本，见下面）

【不要做】
  - 不改 src/systems/loader/types.ts（接口已定；你觉得接口有问题，写在交付说明里，不要自己改）。
  - 不改 index.html、src/main.ts、src/ui/、src/scenes/、src/game/、vite.config.ts、tsconfig.json、.github/：这些小克正在改，同时动会互相覆盖。
  - 不安装任何东西（不加依赖、不 npm install 新包）。不 commit、不 push、不部署，不碰任何账号或密钥。
  - 不改体积上限的数字（15MB、3MB）：要不要放宽由 Fumi 决定，小克之后来改。

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
一、src/systems/loader/loadFirstPlay.ts
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
先读 src/systems/loader/types.ts（FirstPlayManifest、LoadProgress、LoadFailure、LoadOptions），照着实现。导出两样：

```ts
export class LoadError extends Error {
  readonly kind: LoadFailure;      // 'network' | 'http' | 'stalled' | 'aborted'
  readonly path: string | null;    // 出问题的那个文件（清单里的路径）；整体被取消时是 null
  readonly status: number | null;  // kind 为 'http' 时的状态码，其他情况是 null
}

export function loadFirstPlay(
  manifest: FirstPlayManifest | null | undefined,
  options: LoadOptions,
): Promise<void>;
```

要求：
 1. 清单是 null、undefined 或者 files 为空：调用一次 onProgress（loadedBytes 0、totalBytes 0、fraction 1、filesDone 0、filesTotal 0），然后正常结束。
    （开发模式下 index.html 里的清单就是 null。）
 2. 网址 = options.baseUrl + 路径；路径按「/」分段，每段用 encodeURIComponent 编码（和 tools/sw-template.js 里的做法一致）。
 3. 用 options.fetchImpl（没给就用全局 fetch）。请求时不要指定 cache 模式（用浏览器默认的，这样才会进 HTTP 缓存、之后的 import 才能用上）。
 4. 边下边报进度：用 response.body.getReader() 一块一块读，累计字节数。response.body 是 null 时退回 `await response.arrayBuffer()`，读完一次算完。
    读到的内容不用保留。
 5. 进度按清单里的字节数加权。单个文件读到的字节数超过清单写的，就按清单的数算；文件读完，按清单的数算满。
 6. onProgress 里的 fraction 和 loadedBytes 只增不减（某个文件重试、从头再下时，不许往回退）。
    全部文件下完之前 fraction 必须小于 1；最后一次调用 fraction 正好是 1、filesDone === filesTotal。
 7. 同时最多下载 options.concurrency 个文件（默认 3），按清单的顺序取。
 8. 失败和重试：
    - 网络错误（fetch 抛错、读到一半断了）→ 'network'；
    - 状态码不是 2xx → 'http'。其中 404 和 410 不重试，马上失败（多半是网站刚更新、旧文件已经不在了，重试没有用）；其他状态码照常重试；
    - 连续 options.stallMs 毫秒（默认 20000）没有收到任何新数据（包括一直等不到响应头）→ 放弃这一次，算 'stalled'，重试；
    - 每个文件第一次失败以后最多再试 options.retries 次（默认 3）；第 n 次重试之前等 options.retryDelayMs(n) 毫秒（默认 1000、3000、6000，再往后都是 6000）。
      每次准备重试时调用一次 options.onRetry({ path, attempt: n, reason })。
    - 某个文件彻底失败：取消其他还在下载的请求，整个 Promise 以这个文件的 LoadError 拒绝。
 9. options.signal 被取消：马上停掉所有请求和等待中的重试，Promise 以 LoadError（kind 'aborted'，path null）拒绝。调用时 signal 已经是取消状态，也一样。
10. Promise 结束（成功或失败）以后，不许再调用 onProgress、onRetry，也不许留下还在跑的计时器或请求。
11. onProgress、onRetry 自己抛了错，不能让加载器坏掉（吞掉，继续）。
12. 只用这些全局：fetch、AbortController、setTimeout / clearTimeout、Error。不碰 DOM、window、document、location，这样测试能直接在 Node 里跑。
13. 这个文件要能被 Node 直接运行（Node 自带的「去掉类型」模式）：
    - 对 ./types 只写 `import type { … } from './types'`，不要有会留到运行时的相对路径 import；
    - 不用 enum、namespace、构造函数参数属性（`constructor(private x)`）这类去掉类型以后跑不了的写法。
14. 同时要通过项目的类型检查（`npm run typecheck`，strict、noUnusedLocals、noUnusedParameters）。

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
二、tests/loader/loadFirstPlay.test.ts
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
用 Node 自带的测试工具（`node:test` + `node:assert/strict`），不装任何东西。
  - 这个文件放在 src 外面，不参加项目的类型检查；import 实现时要写全扩展名：
    `import { loadFirstPlay, LoadError } from '../../src/systems/loader/loadFirstPlay.ts';`
  - package.json 的 scripts 里加一行：`"test": "node --test \"tests/**/*.test.ts\""`
  - 用假的 fetchImpl（自己造 Response / ReadableStream），retryDelayMs 传 `() => 0`、stallMs 传几十毫秒，整套测试几秒内跑完；不要真的联网。
至少覆盖（每条一个或几个用例）：
  a. 清单为 null / 空；
  b. 正常下载：分几块到达时进度一步步涨，只增不减，最后正好是 1；
  c. 同时进行的请求数不超过 concurrency；
  d. 网络错误后重试成功；onRetry 收到的 path、attempt、reason 对；
  e. 500 会重试；404 不重试、马上失败，LoadError 的 kind / path / status 对；
  f. 卡住（流一直不给数据；以及一直等不到响应头）→ 'stalled' → 重试；重试用完后以 kind 'stalled' 拒绝；
  g. 中途取消 → kind 'aborted'；之后不再有任何回调；调用前已取消也一样；
  h. 文件下到一半失败、重试从头再下：fraction 不往回退；
  i. response.body 为 null 的退路；
  j. 路径里有空格、中文、「#」时网址编码正确；
  k. 一个文件彻底失败时，其他还在下载的请求被取消（它们收到的 signal 变成 aborted）；
  l. 回调抛错不影响加载；
  m. 实际字节数和清单不一致（多了、少了）时，进度仍然合规（不超过 1、不回退、最后是 1）。

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
三、tools/generate-sw.mjs
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
现在它只把 index.html、manifest.webmanifest、icons/、*.js、*.css 写进预缓存清单。改成：
 1. 预缓存清单 PRECACHE_FILES 再加上 dist/assets/ 下面的**所有**文件（图片、声音等任何扩展名）。samples/ 照旧不进。
 2. 生成「第一次能玩」的清单，写进 dist/index.html：
    - 范围：dist/assets/ 下面的文件，去掉 assets/later/ 开头的（这是留给以后「后台慢慢下」的素材的约定，现在还没有这样的文件），
      再去掉 dist/index.html 的文本里已经出现了路径的文件（入口 JS、CSS、加载画面自己的图片，这些页面自己会下载，不用加载器再下一遍）。
    - 格式：`{"files":[["assets/phaser-xxxx.js",1194290], …]}`，路径相对网站根目录、不带开头的斜杠，字节数是文件的实际大小；按字节数从大到小排。
    - 写法：dist/index.html 里有一个占位符 `/*__FIRST_PLAY__*/null`（小克会放在一段内联脚本里）。把它整个换成上面的 JSON。
      JSON 里的 `<` 要写成 `<`，避免在内联脚本里出问题。
    - 占位符必须正好出现一次：一次都没有，或者多于一次，都让构建失败并说明原因。
      注意：你做这张卡的时候，小克可能还没把占位符放进 index.html。验证时可以临时在 dist/index.html 里手动加一个占位符来试，
      但不要去改项目根目录的 index.html。
    - 这一步要在统计 index.html 之前做完没有关系（预缓存清单只记文件名），但 dist/sw.js 和 dist/index.html 都要写成功才算构建成功。
 3. 最后一行日志说明：预缓存多少个文件、第一次能玩的清单多少个文件共多少字节。

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
四、tools/sw-template.js
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
 1. 安装（install）时：带 hash 的文件（assets/ 下面、文件名是「名字-八位哈希.扩展名」）用默认的缓存模式去取，
    这样加载器刚下载过的文件直接从浏览器的 HTTP 缓存来，不会再下一遍；
    不带 hash 的文件（index.html、manifest.webmanifest、icons/）仍然用 `cache: 'reload'`，保证拿到的是最新的。
    「是不是带 hash 的文件」的判断，安装和 fetch 事件要用同一个函数，不要写两份。
 2. 其他行为不变（导航、samples/ 不进缓存、在所有版本的缓存里找带 hash 的文件、SKIP_WAITING 等）。里面标了「小克在 ③ 加」「小克复核时加」的注释和逻辑不要删。

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
五、tools/check-size.mjs
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
 1. 把「预缓存总计」这一项改成「第一次能玩的下载量」：= 预缓存清单里的文件，去掉 assets/later/ 开头的。
    上限的常量改名为 FIRST_PLAY_LIMIT，数字不变（3MB）；TOTAL_LIMIT 不变（15MB）。表格里多一列，标出每个文件算不算「第一次能玩」。
 2. 读出 dist/index.html 里写进去的清单并核对：每个文件都存在、字节数和实际一致、都在预缓存清单里、没有 assets/later/ 的文件、没有 samples/ 的文件；
    index.html 里还留着没替换的占位符也算失败。任何一条不符就让检查失败并说明是哪个文件。
 3. 样张页（samples/）的统计和提醒照旧。

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
【完成标准 / 怎么验证】（都由你自己跑一遍，把输出的关键几行贴进交付说明）
  1. `npm test` 全部通过。
  2. `npm run typecheck` 通过。
  3. `npm run build` 能跑完。（如果因为根目录 index.html 里还没有占位符而失败，这是预期的：请说明，
     并用「先跑 `npx vite build`，手动在 dist/index.html 里加占位符，再跑 `node tools/generate-sw.mjs` 和 `node tools/check-size.mjs`」的办法验证你的改动，
     验证完把 dist/ 留着就行，它不进仓库。）
  4. 生成的 dist/sw.js 语法正确（`node --check dist/sw.js`），PRECACHE_FILES 里有 assets/ 下面的全部文件、没有 samples/ 的文件。
  5. 故意试几种坏情况，确认会被拦住：占位符出现两次；清单里某个文件的字节数被改错；清单里混进 samples/ 的文件。

【交付】
  - 改了、建了哪些文件，每个文件一两句话说明；
  - 上面 1～5 条的验证结果（贴关键输出）；
  - 你做的任何超出或偏离这张卡的决定，以及理由；
  - 你发现的问题或风险（比如：你认为「先 fetch、再 import 同一个网址，靠 HTTP 缓存不重复下载」在 iPhone 的 Safari 上有没有靠不住的地方；
    接口 types.ts 有没有该改的地方；service worker 这样改有没有离线方面的隐患），只报告，不要自己扩大范围去改；
  - 你没做到、没验证到的地方，照实写。
````

## Astra 交回的说明（原文，文件链接改成了相对路径）

**卡 C2 已完成。** 18 项离线测试全部通过，类型检查和完整构建通过。加载器负责下载的 3 个文件共 **1,198,756 字节**，其中 Phaser 占 1,194,299 字节。计入首页、入口脚本、加载画面等预缓存文件后，第一次能玩的下载量为 **1,718,731 字节**，低于 3 MB 上限。

### 文件交付

| 文件 | 改动 |
|---|---|
| `src/systems/loader/loadFirstPlay.ts` | 新建。按清单顺序并发取文件，逐块报告字节进度。重试沿用该文件已报告的最高进度，取消或彻底失败时会停止其他请求和重试等待。 |
| `tests/loader/loadFirstPlay.test.ts` | 新建。18 项假网络测试覆盖卡片 a–m，也验证了 HTTP 410、取消后响应迟到和全零字节清单。 |
| `tools/generate-sw.mjs` | 将全部 `assets/` 文件纳入预缓存，按实际字节数降序注入首次加载清单，并检查占位符恰好出现一次。 |
| `tools/sw-template.js` | 安装和处理请求共用八位 hash 判断。安装时，带 hash 的资源用 `default`，其余预缓存文件用 `reload`。 |
| `tools/check-size.mjs` | 表格逐文件标明是否计入首次下载，并核对内联清单中的路径、字节数、预缓存归属和排除目录。 |
| `package.json` | 仅新增任务卡指定的 `test` 脚本。 |

### 验收结果

| 项目 | 实际结果 |
|---|---|
| `npm test` | `tests 18`，`pass 18`，`fail 0`，约 0.55 秒 |
| `npm run typecheck` | `tsc --noEmit`，退出码 0 |
| `npm run build` | `预缓存 12 个文件，第一次能玩的清单 3 个文件，共 1198756 字节` |
| `node tools/check-size.mjs` | `第一次能玩的下载量：1718731 B / 3 MB`。游戏总计 `1722770 B / 15 MB`，样张单列 `11816592 B` |
| `node --check dist/sw.js` 及产物核对 | 语法检查退出码 0。`assets/` 命中 **6/6**，`samples/` 命中 **0**。模拟安装得到 `default 6, reload 6` |

三次故障注入均以退出码 1 拦截，关键输出如下。随后已逐字节恢复 `dist/index.html`，复跑体积检查通过。

```text
占位符 /*__FIRST_PLAY__*/null 必须正好出现一次，实际出现 2 次
首次加载清单字节数不符：assets/phaser-DS6cK7kr.js，清单 1194300 B，实际 1194299 B
首次加载清单不应包含 samples/index.html
```

### 范围与风险

本次只改了表中六个文件，`types.ts` 现有接口足以实现任务卡。第一次构建时首页占位符尚未就绪，生成器按预期报告 0 次；小克的首页改动到位后，已用真实入口重新完成构建。正常 `dist/` 已保留。未安装依赖、提交、推送或部署。

**iPhone Safari 的实际传输次数仍待真机验证。** 默认 HTTP 缓存可以复用匹配且新鲜的响应。缓存过期时可能发出验证请求，`Vary` 指定的请求头不同也可能导致重新下载。本次没有测量中国大陆网络访问 GitHub Pages 时的实际流量。[MDN 缓存模式](https://developer.mozilla.org/en-US/docs/Web/API/Request/cache) · [MDN Vary](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Vary)

**首次离线可玩要等 service worker 安装成功。** 加载器报 100% 时，安装预缓存可能还在进行。未来 `assets/later/` 中的文件也会参与安装，其中一个下载失败就会使整批预缓存失败。本次验证了安装请求的缓存模式，未做 iPhone 真机断网重启测试。[MDN Cache.addAll](https://developer.mozilla.org/en-US/docs/Web/API/Cache/addAll)
