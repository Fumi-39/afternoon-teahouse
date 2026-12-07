// 入口：先把引导页准备好（不依赖游戏引擎，网慢时也能马上看到），
// 再把第一次要用的文件下载下来（一边下一边把进度告诉加载画面），最后启动游戏。
// 文件没下载下来时，加载画面上的按钮是「再试一次」：不刷新页面，把 boot() 再跑一遍。

import { debugAllowed, params } from './env';
import { setupGuides } from './ui/guides';
import { bootAlive, bootManifest, setBootProgress, showBootError, whenBootArtSettled } from './ui/boot';
import { pwa } from './systems/pwa/register';
import { LoadError, loadFirstPlay } from './systems/loader/loadFirstPlay';

// ---------- 只做一次的事（「再试一次」时不会重复）----------

setupGuides();

// 以前来过（离线缓存已经在管这个页面）：马上登记，照常检查有没有新版本。
// 第一次来：等第一次要用的文件都下载完再登记，免得它在后台存离线缓存时和加载器抢网速。
const hasWorker = 'serviceWorker' in navigator && navigator.serviceWorker.controller !== null;
if (hasWorker) void pwa.register();
pwa.onUpdateAvailable(() => {
  // ④ 起改成在标题画面显示「有新版本，点一下更新」。
  // 在那之前游戏里还没有进度可丢，有新版本就直接换上并刷新：
  // 这样旧版离线外壳把 samples/ 样张页错换成游戏首页时，刷新一次就能看到样张页（小克在 ③ 加）
  pwa.applyUpdate();
});

// 页面上一次从后台（切到别的 App、锁屏）回到前台的时刻，告诉加载器用。
// iPhone 把页面放到后台时计时器是冻住的，一回来就都到点了；加载器靠这个时刻知道「刚回来，不算卡住」。
let away = document.visibilityState === 'hidden';
let resumedAt = 0;
document.addEventListener('visibilitychange', () => {
  away = document.visibilityState === 'hidden';
  if (!away) resumedAt = Date.now();
});
function lastResumeAt(): number {
  // 还在后台：当成「刚刚回来」，在后台的时间不算卡住
  if (document.visibilityState === 'hidden') {
    away = true;
    return Date.now();
  }
  // 已经回到前台，但 visibilitychange 还没轮到（加载器的计时器先响了）：现在就记下
  if (away) {
    away = false;
    resumedAt = Date.now();
  }
  return resumedAt;
}

// 进度条怎么分：入口脚本跑起来算 5%，下载文件占 5%～90%，游戏代码启动到 95%，第一个画面画出来 100%
const AT_START = 0.05;
const AT_LOADED = 0.9;
const AT_IMPORTED = 0.95;

// 加载画面的背景图最多等这么久（它和游戏文件同时在下；等不到就算了，游戏自己再去拿）
const ART_WAIT_MS = 10000;

// 纸签上临时换的两句话
const RECONNECTING = '网络有点慢，正在重新连接……';
const CATCHING_UP = '正在接着下载……';
// 数据在来、可画面上的数字停了这么久，纸签就换成「正在接着下载……」
const QUIET_MS = 3000;

/**
 * 试看用：网址后加 ?slow=8，加载画面至少显示 8 秒，方便在手机上看清楚它的样子（样张页上有链接）。
 * 不用同时加 debug=1，免得画面上多出调试用的红框；正式发布的版本（build:release）里这个开关失效。
 * 有引导页（「放到手机桌面」等）盖着的时候先不走，等引导页关了再开始。
 */
function demoSeconds(): number {
  if (!debugAllowed) return 0;
  const n = Number(params.get('slow'));
  return Number.isFinite(n) && n > 0 ? Math.min(n, 120) : 0;
}

function runDemo(seconds: number, onStep: (fraction: number) => void): Promise<void> {
  return new Promise((resolve) => {
    let elapsed = 0;
    const tick = 100;
    const timer = window.setInterval(() => {
      if (document.body.classList.contains('guide-open')) return;
      elapsed += tick;
      const f = Math.min(1, elapsed / (seconds * 1000));
      onStep(f);
      if (f >= 1) {
        window.clearInterval(timer);
        resolve();
      }
    }, tick);
  });
}

// 下面几样在「再试一次」之间是留着的：演示只演一遍（演过的部分不重来），背景图只等一轮
const demo = demoSeconds();
let real = 0; // 这一遍真正下载到的进度（每一遍从 0 数起；加载画面那边只增不减，不会倒退）
let fake = demo > 0 ? 0 : 1; // 演示走到哪了；不演示就一直是 1
let demoDone: Promise<void> | undefined;
let artSettled: Promise<void> | undefined;
let peak = 0; // 报给加载画面的进度最高到过哪。加载画面只增不减：没超过它的时候，画面上的数字不动
let gainedAt = Date.now(); // 画面上的数字上一次往前走的时刻
let note: string | undefined; // 纸签上临时换的那句话；数字往前走了，就换回平常的「正在烧水……」这些

function report(): void {
  const value = AT_START + (AT_LOADED - AT_START) * Math.min(real, fake);
  if (value > peak) {
    peak = value;
    gainedAt = Date.now();
    note = undefined;
  }
  setBootProgress(value, note);
}

// ---------- 可以再跑一遍的部分 ----------

async function start(): Promise<void> {
  note = undefined;
  setBootProgress(AT_START);

  real = 0;
  if (demo > 0) {
    demoDone ??= runDemo(demo, (f) => {
      fake = f;
      report();
    });
  }
  // 背景图由加载画面的 <img> 在下，这里只是等它有个结果，好让游戏直接拿来用（不用再下载一遍）
  artSettled ??= whenBootArtSettled(ART_WAIT_MS);

  await Promise.all([
    loadFirstPlay(bootManifest(), {
      baseUrl: import.meta.env.BASE_URL,
      lastResumeAt,
      onProgress: (p) => {
        real = p.fraction;
        report();
      },
      onRetry: () => {
        // 加载器自己发现这一次没下成、正要重新连接：它还在管事，不算卡住。
        // 不说这一声的话，一个字节都不来时，加载画面第 45 秒会先说「好像卡住了，请重新打开」（整页刷新），
        // 抢在加载器试满以后给的「再试一次」（不刷新）前面（小克 2026-12-08 定）
        bootAlive();
        note = RECONNECTING;
        report();
      },
      onActivity: () => {
        // 数据在来就不算卡住，哪怕进度没动：重新下载时（点了「再试一次」，或者某个文件卡住后自动重下），
        // 没追上以前到过的地方之前，画面上的数字不会动。不说这一声，加载画面会误报「网络有点慢」「好像卡住了」
        bootAlive();
        // 纸签上还写着「正在重新连接」、或者数字已经停了一会儿：换一句话，让人知道连上了、还在下载、没有坏
        if (note === RECONNECTING || (note === undefined && Date.now() - gainedAt >= QUIET_MS)) {
          note = CATCHING_UP;
          report();
        }
      },
    }),
    demoDone,
    artSettled,
  ]);

  const game = await import('./game/startGame');
  setBootProgress(AT_IMPORTED);
  game.startGame();

  if (!hasWorker) void pwa.register();
}

/** 文件已经不在了（404 / 410）：多半是网站刚更新、旧文件已经换掉，重新打开就能拿到新的 */
function isGone(error: unknown): boolean {
  return error instanceof LoadError && error.kind === 'http' && (error.status === 404 || error.status === 410);
}

/** 文件没下载下来（断网、卡住、服务器一时出错）：不用刷新页面，原地再下一遍就行 */
function canRetryInPlace(error: unknown): boolean {
  if (!(error instanceof LoadError) || isGone(error)) return false;
  return error.kind === 'network' || error.kind === 'stalled' || error.kind === 'http';
}

let running = false;

function boot(): void {
  // 同一时间只跑一遍；游戏启动成功以后 running 一直是 true，不会再跑第二遍
  if (running) return;
  running = true;
  start().catch((error: unknown) => {
    running = false;
    if (isGone(error)) {
      showBootError('游戏刚更新过，请点下面的按钮重新打开');
    } else if (canRetryInPlace(error)) {
      showBootError('没加载出来，请检查一下网络', boot);
    } else {
      // 游戏代码没取到、或者启动时出错：只能整页刷新
      //（动态 import 失败以后，在同一个页面里再 import 一次不一定会重新联网）
      showBootError('没加载出来，请检查一下网络');
    }
  });
}

boot();
