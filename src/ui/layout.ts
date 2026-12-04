// 画面尺寸：高度固定，宽度跟着屏幕比例变，这样宽屏窄屏都能铺满、不留黑边
//
// 设计高度 860 = 妈妈的 iPhone 15 Plus 横屏高度 430pt × 2（分辨率上限 2 倍）。
// 在妈妈的手机上，1 个设计单位 = 0.5pt，所以 16pt 的字要写成 32 以上。
// 更矮的手机（例如 iPhone SE 横屏高 375pt）上字会小一些，正文统一用 36 以上，保证各种手机都不小于 16pt。

export const DESIGN_H = 860;

/** 最窄按 4:3（iPad），最宽按 2.4:1；iPhone 横屏大约是 2.17:1 */
export const MIN_ASPECT = 4 / 3;
export const MAX_ASPECT = 2.4;

/** 正文最小字号（设计单位） */
export const MIN_FONT = 36;

export function computeGameWidth(vw = window.innerWidth, vh = window.innerHeight): number {
  const aspect = vh > 0 ? vw / vh : 2;
  const clamped = Math.min(MAX_ASPECT, Math.max(MIN_ASPECT, aspect));
  return Math.round(DESIGN_H * clamped);
}

export interface Insets {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

/** 读出刘海 / 灵动岛 / 底部横条占掉的位置（网页像素） */
export function readSafeAreaCss(): Insets {
  const probe = document.getElementById('safe-probe');
  if (!probe) return { top: 0, right: 0, bottom: 0, left: 0 };
  const s = getComputedStyle(probe);
  const px = (v: string) => Number.parseFloat(v) || 0;
  return { top: px(s.paddingTop), right: px(s.paddingRight), bottom: px(s.paddingBottom), left: px(s.paddingLeft) };
}

/** 换算成游戏里的设计单位，再留一点余量 */
export function safeAreaInGame(margin = 16): Insets {
  const css = readSafeAreaCss();
  const scale = DESIGN_H / Math.max(1, window.innerHeight);
  return {
    top: css.top * scale + margin,
    right: css.right * scale + margin,
    bottom: css.bottom * scale + margin,
    left: css.left * scale + margin,
  };
}
