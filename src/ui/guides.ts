// 引导页：微信里提示「用 Safari 打开」，Safari 里提示「放到手机桌面」
// 「请把手机横过来」只用 CSS 控制（index.html），这里只负责引导页打开时把它让开

import { isDebug, isIOS, isStandalone, isWeChat, params } from '../env';

const HOME_DISMISSED_KEY = 'teahouse-home-guide-dismissed';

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

export function setupGuides(): void {
  // 调试用：?debug=1&guide=wx 或 ?debug=1&guide=home，在电脑上也能看到引导页
  const forced = isDebug ? params.get('guide') : null;

  if (forced === 'wx' || (!forced && isWeChat)) {
    open('ovWx');
  } else if (forced === 'home' || (!forced && isIOS && !isStandalone && !homeDismissedThisVisit())) {
    open('ovHome');
  }

  el('btnWxStay').addEventListener('click', () => close('ovWx'));
  el('btnHomeOk').addEventListener('click', () => {
    close('ovHome');
    rememberHomeDismissed();
  });
}
