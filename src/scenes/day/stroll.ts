// 第二章在茶亭外面走的路：阿舟在泥炉和埠头之间来回（小铺的「阿舟看火」），船伯从埠头上岸坐下、喝完原路走回船上。
// 给一个走到几成的数，算出人这一刻在哪里、画多大、在第几层。只算数，不碰画面，单元测试直接用。
import type { DayLayout } from './dayLayout.ts';
import { AZHOU_K } from './riverPlace.ts';

/**
 * 走到这里时人的样子：x、y 是脚。
 * s：近处那套大图（站着 310 高，船伯连斗笠 350）画多大，L.ss 已经乘进去了；far 时换埠头边那套小图，小图要画 s × AZHOU_FAR_UP。
 * left：顺着走（p 变大）时脸朝左；倒着走要自己反过来
 */
export interface Step {
  x: number;
  y: number;
  s: number;
  depth: number;
  left: boolean;
  far: boolean;
}

/** p：0 在起点，1 在终点；倒着走就从 1 数回 0 */
export type Stroll = (p: number) => Step;

/** 阿舟送船时挥手多久、走一趟多久：加起来正好是规则里他顾不上炉子的那一段（upgrades.ts 的 TEND_BACK_MS），走到炉边那一刻就能续火 */
export const AZHOU_WAVE_MS = 2400;
export const AZHOU_WALK_MS = 3000;

/** 同一个人，大图从头顶到脚底 299（tools/ch2_art.py 的 GROWN），埠头边的小图 160（AZHOU_FAR） */
export const AZHOU_FAR_UP = 299 / 160;
/** 缩到站在炉边时的几成以下换小图：再用大图，线条缩得太细，和埠头边那几张接不上 */
const FAR_UNDER = 0.7;

/** 阿舟在炉边时的脚：鞋尖被柜台挡住一点点 */
const STOVE_Y = 592;
/** 台基的外沿（边沿石的上沿）：脚在它里面时和客人一层，走到外面就在柱子、客人、担子的后面 */
const EDGE_Y = 500;
/** 沿着街走时脚在哪里：栏杆底边（405）和地上的担子（436 起）中间 */
const STREET_Y = 436;
/** 在街上的层次：和站在埠头的阿舟一样；船伯从他前面过，高一点点 */
const DEPTH_STREET = 6.2;
const DEPTH_PASS = 6.25;
/** 在炉边时：第三位客人（10.2）前面，排队的（10.35）旁边 */
const DEPTH_STOVE = 10.4;
/** 船伯在埠头的木板上哪里上岸（river_rail 的第几列，左边是系缆桩，右边是望柱）、脚在哪里 */
const LANDING_IN = 300;
const LANDING_Y = 392;
/** 屏幕上往上走一格，其实是往远处走，比左右一格远：算路长时当两格，不然人一眨眼就缩小了 */
const FAR_COST = 2;

interface Pt {
  x: number;
  y: number;
}

const mix = (a: number, b: number, t: number): number => a + (b - a) * t;

/** 从 a 弯到 b（c 是弯的那个角），不含 a */
function bend(a: Pt, c: Pt, b: Pt, n = 16): Pt[] {
  return Array.from({ length: n }, (_, i) => {
    const t = (i + 1) / n;
    return { x: mix(mix(a.x, c.x, t), mix(c.x, b.x, t), t), y: mix(mix(a.y, c.y, t), mix(c.y, b.y, t), t) };
  });
}

/** 沿着这些点一样快地走：p 是走了几成 */
function along(pts: readonly Pt[]): (p: number) => Pt {
  const far = [0];
  for (let i = 1; i < pts.length; i++) far.push(far[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, (pts[i].y - pts[i - 1].y) * FAR_COST));
  const all = far[far.length - 1];
  return (p) => {
    const d = Math.max(0, Math.min(1, p)) * all;
    let i = 1;
    while (i < pts.length - 1 && far[i] < d) i++;
    const t = Math.max(0, Math.min(1, (d - far[i - 1]) / Math.max(1e-6, far[i] - far[i - 1])));
    return { x: mix(pts[i - 1].x, pts[i].x, t), y: mix(pts[i - 1].y, pts[i].y, t) };
  };
}

/** 脚在 y 时人画多大：走到最近处（nearY）是 ss，站在埠头是阿舟平常那么大，中间按高低连着变 */
function sizeBy(L: DayLayout, nearY: number): (y: number) => number {
  const { river, boatScale } = pavilionOf(L);
  const dock = (AZHOU_K * boatScale) / AZHOU_FAR_UP;
  return (y) => dock + ((y - river.azhou.y) / (nearY - river.azhou.y)) * (L.ss - dock);
}

function pavilionOf(L: DayLayout): NonNullable<DayLayout['pavilion']> {
  if (!L.pavilion) throw new Error('stroll 要用第二章的排法（pavilionLayoutFor）');
  return L.pavilion;
}

/** 阿舟：0 在泥炉边（第三张桌子和排队的人中间，原来放担子的地方），1 在埠头他平常站着的地方 */
export function azhouRoute(L: DayLayout): Stroll {
  const R = pavilionOf(L).river;
  const size = sizeBy(L, STOVE_Y);
  const x = R.loads[0].x;
  const out = { x: x - 6, y: EDGE_Y };
  const street = { x: x - 70 * L.ss, y: STREET_Y };
  // 到埠头以前最后 28% 的路，斜着往上靠过去
  const turn = { x: mix(street.x, R.azhou.x, 0.72), y: STREET_Y };
  const at = along([{ x, y: STOVE_Y }, out, ...bend(out, { x: x - 14, y: STREET_Y + 4 }, street), turn, ...bend(turn, { x: mix(turn.x, R.azhou.x, 0.4), y: STREET_Y }, R.azhou)]);
  return (p) => {
    const { x: px, y } = at(p);
    const s = size(y);
    return { x: px, y, s, depth: y >= EDGE_Y ? DEPTH_STOVE : DEPTH_STREET, left: true, far: s < FAR_UNDER * L.ss };
  };
}

/** 船伯：0 在埠头的木板上（刚下船），1 在第 to 个座位的凳子边。先从栏杆的缺口上到街上，再从他那张桌子的左边绕进来 */
export function boatmanRoute(L: DayLayout, to: number): Stroll {
  const R = pavilionOf(L).river;
  const seat = { x: L.seatX[to], y: L.feetY };
  const size = sizeBy(L, seat.y);
  const land = { x: R.railX + LANDING_IN, y: LANDING_Y };
  const side = seat.x - 60 * L.ss;
  const gate = { x: land.x + 50, y: STREET_Y - 12 };
  const turn = { x: Math.max(gate.x + 10, side - 40 * L.ss), y: STREET_Y };
  const inside = { x: side, y: EDGE_Y };
  const at = along([land, ...bend(land, { x: land.x + 16, y: STREET_Y - 14 }, gate), turn, ...bend(turn, { x: side, y: STREET_Y }, inside), ...bend(inside, { x: side + 4 * L.ss, y: seat.y - 14 }, seat)]);
  return (p) => {
    const { x, y } = at(p);
    return { x, y, s: size(y), depth: y >= EDGE_Y ? 10 + to * 0.1 : DEPTH_PASS, left: false, far: false };
  };
}
