// 运行环境判断：是不是 iPhone、是不是在微信里、是不是从桌面图标打开的，以及调试开关

const ua = navigator.userAgent;

export const params = new URLSearchParams(location.search);

/** iPhone / iPad（新的 iPad 会伪装成 Mac，所以要再看触点数量） */
export const isIOS =
  /iPhone|iPad|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

/** 微信内置浏览器 */
export const isWeChat = /MicroMessenger/i.test(ua);

/** 从手机桌面图标打开（不是在 Safari 里） */
export const isStandalone = (() => {
  try {
    const nav = navigator as Navigator & { standalone?: boolean };
    return nav.standalone === true || matchMedia('(display-mode: standalone)').matches;
  } catch {
    return false;
  }
})();

/**
 * 调试开关：网址后加 ?debug=1 打开。
 * 正式发布时用 `npm run build:release` 构建（mode 为 release），调试开关就彻底失效。
 */
export const debugAllowed = import.meta.env.MODE !== 'release';
export const isDebug = debugAllowed && params.get('debug') === '1';
