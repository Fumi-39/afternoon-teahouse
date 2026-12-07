// 加载画面和游戏代码之间的传话筒。
// 加载画面本身（背景、招牌、竹槽进度条、「网络有点慢」的提示）写在 index.html 里，
// 不依赖游戏代码，所以游戏代码还没下载下来时它已经在显示。这里只是把进度告诉它，
// 另外把加载画面已经下载好的背景图交给游戏接着用。

import type { FirstPlayManifest } from '../systems/loader/types';

interface BootApi {
  /** 第一次要下载哪些文件。构建时写进 index.html；开发时是 null */
  manifest: FirstPlayManifest | null;
  /** 进度 0～1（只往前走）；note 是临时换上去的一句话，不传就按进度显示「正在烧水……」这些 */
  set(fraction: number, note?: string): void;
  /**
   * 游戏代码还在管事，只是进度没动（重新下载一个文件时数据在来；或者下载器发现没下成、正要重新连接）：
   * 不算卡住，「网络有点慢」的计时重新开始、提示收起来
   */
  alive(): void;
  /**
   * 出错。给了 retry：按钮是「再试一次」，点了（或者网络恢复时）回到加载状态并调用 retry，不刷新页面；
   * 没给：按钮是「重新打开」，点了整页刷新。
   */
  fail(message: string, retry?: () => void): void;
  finish(): void;
}

declare global {
  interface Window {
    __teahouseBoot?: BootApi;
  }
}

/** 第一次要下载的文件清单（没有就是 null：开发模式，或者页面被改坏了） */
export function bootManifest(): FirstPlayManifest | null {
  return window.__teahouseBoot?.manifest ?? null;
}

/** 告诉加载画面现在的进度（0～1） */
export function setBootProgress(fraction: number, note?: string): void {
  window.__teahouseBoot?.set(fraction, note);
}

/**
 * 告诉加载画面：这边还在管事，没有卡住。两种时候说：
 *   - 数据在来：重新下载一个文件时，没追上以前下到的地方之前进度不会动；不说这一声，加载画面会误报「网络有点慢」「好像卡住了」。
 *   - 下载器发现这一次没下成、正要重新连接：不说这一声，加载画面会抢在下载器前面说「好像卡住了，请重新打开」。
 */
export function bootAlive(): void {
  window.__teahouseBoot?.alive();
}

/** 第一个画面已经画好：进度走到 100%，加载画面淡出 */
export function markBooted(): void {
  const api = window.__teahouseBoot;
  if (api) api.finish();
  else document.getElementById('boot')?.remove();
}

/**
 * 启动失败：显示原因和一个按钮。
 * 给了 retry（不刷新页面、原地再来一遍的做法）：按钮是「再试一次」；没给：按钮是「重新打开」（整页刷新）。
 */
export function showBootError(message: string, retry?: () => void): void {
  window.__teahouseBoot?.fail(message, retry);
}

function bootFront(): HTMLImageElement | null {
  return document.getElementById('bootFront') as HTMLImageElement | null;
}

/**
 * 加载画面的背景图（茶馆门脸）。已经下载好、能用，就返回这个 <img>，游戏直接拿它当贴图，不用再下载一遍；
 * 还没下载完、下载失败、或者页面里没有这张图，返回 null。
 */
export function bootArt(): HTMLImageElement | null {
  const img = bootFront();
  return img && img.complete && img.naturalWidth > 0 ? img : null;
}

/**
 * 等加载画面的背景图有个结果：下载好了、下载失败了、页面里没有这张图，或者等满 timeoutMs，都算有结果。
 * 只是「等一等」，从不报错；图早就好了的话马上完成。
 */
export function whenBootArtSettled(timeoutMs: number): Promise<void> {
  return new Promise((resolve) => {
    const img = bootFront();
    if (!img || img.complete) {
      resolve();
      return;
    }
    const done = () => {
      clearTimeout(timer);
      img.removeEventListener('load', done);
      img.removeEventListener('error', done);
      resolve();
    };
    const timer = setTimeout(done, timeoutMs);
    img.addEventListener('load', done);
    img.addEventListener('error', done);
  });
}

/** 浏览器记下的一次下载（performance.getEntriesByType('resource') 里的一条），这里只用到这两项 */
interface DownloadEntry {
  name: string;
  transferSize?: number;
}

/**
 * 把下载记录数成一句话，例如「下载：phaser 1 次（315KB），读缓存 1 次　front 1 次（260KB）」。
 * 浏览器每要一次文件就记一条，从缓存里读的也记，所以分开数：
 *   - 走了网络的才算「下载」，写出每次多大。不到 1KB 的，多半只是问了一下服务器「文件变了没有」，没有真的重新下载；
 *   - 大小是 0 的没有走网络，是从缓存里读的（浏览器自己的缓存，或者离线缓存），数成「读缓存」；
 *   - 拿不到大小的分不清，算下载，写「?」。
 *   - 下载失败的那几次（断网时），浏览器报的大小也是 0，会被数进「读缓存」。只有网断过才会这样，不影响看有没有重复下载。
 * 一次正常的加载是：phaser 下载 1 次、读缓存 1 次（加载器先把它下载下来，浏览器运行它的时候再从缓存里读）；front 下载 1 次。
 * 同一个文件「下载」了 2 次、而且两次都有大小，才是重复下载。
 */
export function describeDownloads(entries: readonly DownloadEntry[]): string {
  const count = (label: string, marker: string) => {
    const sizes: string[] = [];
    let cached = 0;
    for (const entry of entries) {
      if (typeof entry.name !== 'string' || !entry.name.includes(marker)) continue;
      const size = entry.transferSize;
      if (typeof size !== 'number' || !Number.isFinite(size)) sizes.push('?');
      else if (size <= 0) cached++;
      else sizes.push(size < 512 ? '不到 1KB' : `${Math.round(size / 1024)}KB`);
    }
    const downloaded = `${label} ${sizes.length} 次${sizes.length > 0 ? `（${sizes.join('、')}）` : ''}`;
    return cached > 0 ? `${downloaded}，读缓存 ${cached} 次` : downloaded;
  };
  return `下载：${count('phaser', '/assets/phaser-')}　${count('front', '/assets/front-')}`;
}

/**
 * 调试用（网址带 ?debug=1 时写在画面右上角）：游戏引擎和背景图这两个大文件，各下载了几次、每次多大，另外从缓存里读了几次。
 * 用来在真手机上确认没有重复下载（怎么看，写在 describeDownloads 的说明里）。
 * 浏览器不支持、或者读的时候出错，返回 null（不写这一行，不能因为调试信息让画面出错）。
 */
export function downloadTally(): string | null {
  try {
    return describeDownloads(performance.getEntriesByType('resource') as PerformanceResourceTiming[]);
  } catch {
    return null;
  }
}
