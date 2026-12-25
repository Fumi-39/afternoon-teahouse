// 运行环境判断：是不是 iPhone、是不是在微信里、是不是从桌面图标打开的，以及调试开关

const ua = navigator.userAgent;

export const params = new URLSearchParams(location.search);

/** iPhone / iPad（新的 iPad 会伪装成 Mac，所以要再看触点数量） */
export const isIOS =
  /iPhone|iPad|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

/** iPad（包括伪装成 Mac 的新 iPad） */
export const isIPad = /iPad/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

/** 微信内置浏览器 */
export const isWeChat = /MicroMessenger/i.test(ua);

/**
 * iPhone / iPad 上真正的 Safari。
 * Safari 的 UA 里同时有 "Version/" 和 "Safari/"；Chrome、Firefox、Edge 等会带自己的标记；
 * QQ、微博、钉钉等 App 里的内置浏览器通常没有 "Safari/"。
 */
export const isIOSSafari =
  isIOS && /Version\//.test(ua) && /Safari\//.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS|GSA\/|DuckDuckGo|YaBrowser/.test(ua);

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
export const debugAllowed = import.meta.env.MODE !== 'release' && import.meta.env.MODE !== 'trial';
export const isDebug = debugAllowed && params.get('debug') === '1';

/**
 * 试玩版：给 Fumi 先试的下一版，单独打包、放在单独的网址（samples/ch2/）。和正式的游戏只差三样：
 * 存档用自己的名字（src/systems/save/names.ts）、不登记离线缓存（systems/pwa/register.ts）、标题上写着试玩第几版。
 * mode 是 trial（给 Fumi 的，没有调试开关）或 trial-debug（自动测试用）
 */
export const isTrial = import.meta.env.MODE.startsWith('trial');
