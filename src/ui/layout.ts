// 画面尺寸：高度固定，宽度跟着屏幕比例变，这样宽屏窄屏都能铺满、不留黑边
//
// 设计高度 860 = 妈妈的 iPhone 15 Plus 横屏高度 430pt × 2（分辨率上限 2 倍）。
// 从桌面图标打开时，1 个设计单位 = 0.5pt；在 Safari 里工具栏展开时画面会变矮，
// 同样的设计单位显示出来更小，所以字号要用 fontPx() 按实际显示高度来算。

export const DESIGN_H = 860;

/**
 * 最窄按 4:3（iPad），最宽按 2.8:1。
 * iPhone 横屏从桌面打开约 2.17:1；在 Safari 里工具栏展开时可以到 2.5:1 以上，
 * 上限放宽到 2.8，避免这时两边出现空条。
 */
export const MIN_ASPECT = 4 / 3;
export const MAX_ASPECT = 2.8;

/** 放游戏画布的元素（铺满整个可视区域） */
export function hostRect(): DOMRect {
  const host = document.getElementById('game');
  return host ? host.getBoundingClientRect() : new DOMRect(0, 0, window.innerWidth, window.innerHeight);
}

export function computeGameWidth(rect: { width: number; height: number } = hostRect()): number {
  const aspect = rect.height > 0 ? rect.width / rect.height : 2;
  const clamped = Math.min(MAX_ASPECT, Math.max(MIN_ASPECT, aspect));
  return Math.round(DESIGN_H * clamped);
}

/** 画布在屏幕上实际显示的高度（网页像素 ≈ pt） */
function canvasCssHeight(canvas?: HTMLCanvasElement | null): number {
  const h = canvas?.getBoundingClientRect().height ?? 0;
  return h > 0 ? h : Math.max(1, hostRect().height);
}

/**
 * 按「实际显示出来至少多少 pt」换算成设计单位的字号。
 * 例：fontPx(16) 保证不管画面多矮，字都不小于 16pt；从桌面打开时最小也有 32。
 */
export function fontPx(minPt: number, canvas?: HTMLCanvasElement | null): number {
  return Math.max(minPt * 2, Math.ceil((minPt * DESIGN_H) / canvasCssHeight(canvas)));
}

/**
 * 按「实际显示出来至少多少 pt」换算成设计单位的长度（按钮的大小用）。
 * 例：unitsForPt(48) 保证按钮在屏幕上不小于 48pt；从桌面打开时是 96。
 */
export function unitsForPt(minPt: number, canvas?: HTMLCanvasElement | null): number {
  return Math.max(minPt * 2, Math.ceil((minPt * DESIGN_H) / canvasCssHeight(canvas)));
}

export interface Insets {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

/** 读出刘海 / 灵动岛 / 底部横条占掉的位置（网页像素，相对整个可视区域） */
export function readSafeAreaCss(): Insets {
  const probe = document.getElementById('safe-probe');
  if (!probe) return { top: 0, right: 0, bottom: 0, left: 0 };
  const s = getComputedStyle(probe);
  const px = (v: string) => Number.parseFloat(v) || 0;
  return { top: px(s.paddingTop), right: px(s.paddingRight), bottom: px(s.paddingBottom), left: px(s.paddingLeft) };
}

/**
 * 画布里要避开的边距（设计单位），再加一点余量。
 * 画布两边或上下如果已经留了空，那部分不用重复避开（Astra 审查第 4 条）。
 */
export function safeAreaInGame(canvas?: HTMLCanvasElement | null, margin = 16): Insets {
  const css = readSafeAreaCss();
  const view = hostRect();
  const r = canvas?.getBoundingClientRect();
  const c = r && r.height > 0 ? r : view;
  const scale = DESIGN_H / Math.max(1, c.height);
  return {
    top: Math.max(0, css.top - (c.top - view.top)) * scale + margin,
    right: Math.max(0, css.right - (view.right - c.right)) * scale + margin,
    bottom: Math.max(0, css.bottom - (view.bottom - c.bottom)) * scale + margin,
    left: Math.max(0, css.left - (c.left - view.left)) * scale + margin,
  };
}
