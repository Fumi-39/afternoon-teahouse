// 第二章第 8 天的傍晚：天黑到几成了、每一段后景染什么颜色、每盏灯亮几成；还有后四天别的天气也用的配色小工具。
// 只算数，不碰画面（画在 duskFx.ts、skyFx.ts），单元测试直接用
import type { DayPlan } from '../../game/rules/types.ts';

// ---------------- 颜色 ----------------

const clamp01 = (t: number): number => Math.max(0, Math.min(1, t));

/** 两种颜色中间 t（0～1）的颜色 */
export function mix(a: number, b: number, t: number): number {
  const ch = (shift: number) => Math.round(((a >> shift) & 255) + (((b >> shift) & 255) - ((a >> shift) & 255)) * t) << shift;
  return ch(16) | ch(8) | ch(0);
}

/** 从上到下几个高度各是什么颜色，中间匀着过渡 */
export type Gradient = readonly (readonly [y: number, color: number])[];

export function colorAt(g: Gradient, y: number): number {
  const i = g.findIndex(([at]) => at >= y);
  if (i === 0) return g[0][1];
  if (i < 0) return g[g.length - 1][1];
  const [y0, c0] = g[i - 1];
  const [y1, c1] = g[i];
  return mix(c0, c1, (y - y0) / (y1 - y0));
}

// ---------------- 天黑到几成 ----------------

/** 开门以后先亮着这么久；船伯的船最早出来以前这么久就黑透 */
const HOLD_MS = 20000;
const AHEAD_MS = 15000;

/** 从什么时候开始暗、什么时候黑透（开门以后的毫秒）：跟着到店表算，关卡改了时间这里不用改 */
export function duskSpan(plan: Pick<DayPlan, 'customers'>): { from: number; to: number } {
  // 坐船来的那一位，atMs 是他上岸进门的时刻，船要早 sailMs 出来
  const last = Math.max(0, ...plan.customers.map((c) => c.atMs - (c.byBoat?.sailMs ?? 0)));
  return { from: HOLD_MS, to: Math.max(HOLD_MS + 1, last - AHEAD_MS) };
}

/** 开门 ranMs 毫秒以后天黑到几成（0 日落，1 全黑） */
export function duskAt(ranMs: number, plan: Pick<DayPlan, 'customers'>): number {
  const { from, to } = duskSpan(plan);
  return clamp01((ranMs - from) / (to - from));
}

// ---------------- 天色 ----------------

/** 日落（橘粉）、暮色（紫粉）、点灯以后（蓝紫，街上被亭子里的灯照着，亮一点）：上面是天和对岸，255～400 是河，最下面是街 */
const SUNSET: Gradient = [[0, 0xffe2c4], [150, 0xffd8b8], [255, 0xfad4be], [400, 0xf6d2bc], [609, 0xf6d4be]];
const TWILIGHT: Gradient = [[0, 0xe2acb0], [150, 0xd6aaac], [255, 0xbea6ba], [400, 0xb4a0b4], [609, 0xceacac]];
const NIGHT: Gradient = [[0, 0x7c74ac], [150, 0x8a7ca4], [255, 0x7072a4], [400, 0x6c6c9a], [609, 0xb698a2]];

/** 后景在画面高 y 的地方，天黑到 t 成时乘上去的颜色 */
export function duskColor(y: number, t: number): number {
  const k = clamp01(t) * 2;
  return k <= 1 ? mix(colorAt(SUNSET, y), colorAt(TWILIGHT, y), k) : mix(colorAt(TWILIGHT, y), colorAt(NIGHT, y), k - 1);
}

/** 后景裁成几段画：在这些高度分开，每一段自己上下过渡 */
export const DUSK_CUTS: readonly number[] = SUNSET.map(([y]) => y);

/** 黑透以后别的东西染的颜色：船和埠头在外面，暗；亭子的木头次之；人、桌凳、柜台在灯下面，只暗一点点，脸和吃的都看得清 */
export const NIGHT_TONE = { boats: 0xc4b2c4, frame: 0xd6c0c4, people: 0xeee2e8, wood: 0xeee2e8, counter: 0xf8ece8 };

// ---------------- 点灯 ----------------

/** 一盏灯从开始点到亮满，天要再黑多少 */
export const LAMP_FADE = 0.12;

/** 从 t = from 开始点的灯，天黑到 t 成时亮几成（0～1） */
export function lampAlpha(from: number, t: number): number {
  return clamp01((t - from) / LAMP_FADE);
}

/**
 * 每一处从天黑到几成时开始点：茶馆门口的红灯笼最早，再是门、檐下的风灯、河上来往的船、一户一户的窗，
 * 桥洞里远处的人家和对岸歇着的船最晚。都要在 1 − LAMP_FADE 以前，天黑透时全亮着
 */
export const LAMP_FROM = {
  lantern: 0.22,
  windLamp: 0.26,
  door: 0.28,
  boat: 0.3,
  windows: [0.34, 0.52, 0.44, 0.6, 0.4, 0.3, 0.36, 0.56, 0.48],
  farHomes: 0.5,
  farBoats: [0.46, 0.56, 0.66, 0.76],
} as const;
