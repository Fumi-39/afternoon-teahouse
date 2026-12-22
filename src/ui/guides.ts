// 引导页：
// - 微信里：提示「用 Safari 打开」（点右上角「···」）
// - 其他 App 或非 Safari 浏览器里（iPhone / iPad）：也提示「用 Safari 打开」，但换一套通用的说法
// - Safari 里、还没放到桌面：提示「放到手机桌面」（iPad 的分享按钮位置不一样）；第二章的试玩版不弹这个
// 「请把手机横过来」只用 CSS 控制（index.html），这里只负责引导页打开时把它让开

import { isDebug, isIOS, isIOSSafari, isIPad, isStandalone, isTrial, isWeChat, params } from '../env';
import { storageNames } from '../systems/save/names';

const HOME_DISMISSED_KEY = storageNames(isTrial).homeGuide;

function el(id: string): HTMLElement {
  const node = document.getElementById(id);
  if (!node) throw new Error(`页面里缺少 #${id}`);
  return node;
}

function syncBodyClass(): void {
  // 有引导页开着时，不显示「请横过来」，因为引导页横竖都要能看
  const anyOpen = document.querySelector('.guide.show') !== null;
  document.body.classList.toggle('guide-open', anyOpen);
}

function open(id: string): void {
  el(id).classList.add('show');
  syncBodyClass();
}

function close(id: string): void {
  el(id).classList.remove('show');
  syncBodyClass();
}

function homeDismissedThisVisit(): boolean {
  try {
    return sessionStorage.getItem(HOME_DISMISSED_KEY) === '1';
  } catch {
    return false;
  }
}

function rememberHomeDismissed(): void {
  try {
    sessionStorage.setItem(HOME_DISMISSED_KEY, '1');
  } catch {
    // 隐私模式等情况下存不了，下次再显示一次也没关系
  }
}

/** 不是微信、也不是 Safari：换成通用的「用 Safari 打开」说法，去掉指向右上角的箭头 */
function useGenericOpenInSafari(): void {
  el('ovWx').classList.add('generic');
  el('wxWhy').textContent = '在这里不能放到桌面，也不能没网玩';
  el('wxStep1').innerHTML = '点屏幕上的<b>「···」</b>或<b>分享</b>按钮';
  el('wxStep2').innerHTML =
    '选<b>在 Safari 中打开</b><span class="sub">找不到的话：复制这个网页的链接，打开 Safari，粘贴到最上面的地址栏</span>';
  el('btnWxStay').textContent = '先在这里看看';
}

/** iPad 的 Safari：分享按钮在窗口右上方 */
function useIPadShareHint(): void {
  el('homeShareHint').textContent = '在 Safari 窗口的右上方';
}

export function setupGuides(): void {
  // 试玩版在 Safari 里也不放桌面、不能没网玩：不拿这两样当理由
  const trialWhy = () => {
    if (isTrial) el('wxWhy').textContent = '试玩版用 Safari 打开，玩起来更顺';
  };
  // 调试用：?debug=1&guide=wx / other / home / ipad，在电脑上也能看到各种引导页
  const forced = isDebug ? params.get('guide') : null;

  const needSafari = isIOS && !isStandalone && !isWeChat && !isIOSSafari;
  // 试玩版不提「放到手机桌面」：桌面上的图标要留给正式的游戏，试玩版也没有离线缓存
  const needHome = isIOSSafari && !isStandalone && !isTrial && !homeDismissedThisVisit();

  if (forced === 'wx' || (!forced && isWeChat)) {
    trialWhy();
    open('ovWx');
  } else if (forced === 'other' || (!forced && needSafari)) {
    useGenericOpenInSafari();
    trialWhy();
    open('ovWx');
  } else if (forced === 'home' || forced === 'ipad' || (!forced && needHome)) {
    if (forced === 'ipad' || isIPad) useIPadShareHint();
    open('ovHome');
  }

  el('btnWxStay').addEventListener('click', () => close('ovWx'));
  el('btnHomeOk').addEventListener('click', () => {
    close('ovHome');
    rememberHomeDismissed();
  });
}
