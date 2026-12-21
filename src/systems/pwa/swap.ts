// 别的页面（比如另一个标签页）换上了新版本，这个页面的文件也跟着换了管家（离线缓存）：
// 旧的程序配新的缓存，后台还没下载的音乐、插图可能找不到。在「安全的停顿点」（标题画面、地图）就马上刷新；
// 营业到一半、看剧情时先不刷，回到这两处时再刷。
// v0.4.3 以前只有标题画面查（TitleScene 里）；v0.4.3 起打完一天回地图，很少再经过标题画面，所以地图也要查（复查时发现的）
// v0.5.0 起，自己在标题上点「有新版本」的那一次也走这里：点完马上去营业、新版又启用得慢时，不在营业中途刷新（Astra 审查 D7 第 7 条）
import { pwa } from './register';

let safeStop = false;
let changed = false;
// 第一次打开时，离线缓存第一次接管页面也会发 controllerchange（从「没有管家」变成「有」），
// 那不是换版本，不能刷新（不然第一次打开会莫名其妙重来一遍加载画面）
let lastController: ServiceWorker | null =
  typeof navigator !== 'undefined' && 'serviceWorker' in navigator ? navigator.serviceWorker.controller : null;
pwa.onControllerChange((requested) => {
  const prev = lastController;
  lastController = navigator.serviceWorker?.controller ?? null;
  // 第一次接管不刷新；可要是妈妈自己点了「有新版本」，就算这一页原来没人管，也要换上新版
  if (!prev && !requested) return;
  changed = true;
  if (safeStop) window.location.reload();
});

/**
 * 标题画面、地图 create 时调用：已经换过版本就刷新，返回 true（这个画面别再往下画了）；
 * 没换过就记下「现在停在安全的地方」，之后换了版本马上刷新
 */
export function enterSafeStop(): boolean {
  if (changed) {
    window.location.reload();
    return true;
  }
  safeStop = true;
  return false;
}

/** 离开标题画面、地图（shutdown）时调用 */
export function leaveSafeStop(): void {
  safeStop = false;
}
