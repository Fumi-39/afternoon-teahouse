// 画面尺寸：高度固定，宽度跟着屏幕比例变，这样宽屏窄屏都能铺满、不留黑边
//
// 设计高度 860 = 妈妈的 iPhone 15 Plus 横屏高度 430pt × 2（分辨率上限 2 倍）。
// 从桌面图标打开时，1 个设计单位 = 0.5pt；在 Safari 里工具栏展开时画面会变矮，整个画面（连字带框）一起缩小。
// 2026-12-11 Fumi：妈妈视力很好，不用特意把字放大。以前在 Safari 里字会按 pt 放大、框不跟着变，字就跑出框外了；
// 现在字和按钮都按设计单位定（从桌面打开时正好是写的 pt 数），画面怎么缩放，字和框都一起缩放，不会再挤出去。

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

type Box = { left: number; top: number; width: number; height: number };

/** 画布是不是正好铺在容器里：等比缩到放得下，左右、上下都居中（差不到 1.5 像素算对） */
export function canvasFits(host: Box, canvas: Box, gameW: number): boolean {
  if (gameW !== computeGameWidth(host)) return false;
  const k = Math.min(host.width / gameW, host.height / DESIGN_H);
  const w = gameW * k;
  const h = DESIGN_H * k;
  const near = (a: number, b: number) => Math.abs(a - b) < 1.5;
  return near(canvas.width, w) && near(canvas.height, h)
    && near(canvas.left - host.left, (host.width - w) / 2) && near(canvas.top - host.top, (host.height - h) / 2);
}

/**
 * 字号（设计单位）：pt × 2，也就是从桌面图标打开时正好 pt 这么大；Safari 工具栏展开时跟着画面一起小一点。
 * canvas 参数留着不用（以前按实际显示高度放大字，见文件开头）。
 */
export function fontPx(pt: number, _canvas?: HTMLCanvasElement | null): number {
  return Math.round(pt * 2);
}

/**
 * 长度（设计单位，按钮的大小用）：pt × 2，从桌面图标打开时正好 pt 这么大。
 * 例：unitsForPt(48) 是 96，从桌面打开时按钮 48pt 高。
 */
export function unitsForPt(pt: number, _canvas?: HTMLCanvasElement | null): number {
  return Math.round(pt * 2);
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
