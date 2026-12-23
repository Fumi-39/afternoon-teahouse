// 第二章在茶亭外面走的路：阿舟在泥炉和埠头之间来回（小铺的「阿舟看火」），船伯从埠头上岸坐下、喝完原路走回船上。
// 给一个走到几成的数，算出人这一刻在哪里、画多大、在第几层。只算数，不碰画面，单元测试直接用。
import type { DayLayout } from './dayLayout.ts';
import { AZHOU_K } from './riverPlace.ts';

/** 走到这里时人的样子：x、y 是脚；s 是画多大；left：脸朝左；far：在街那头，换远处的小图 */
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

/** 阿舟走一趟多久。挥手（AzhouView 的 WAVE_MS）加上走回来，正好是规则的 TEND_BACK_MS */
export const AZHOU_WALK_MS = 3000;

/** 阿舟平常站着的地方 */
function atDock(L: DayLayout): Step {
  const P = L.pavilion;
  if (!P) throw new Error('stroll 要用第二章的排法（pavilionLayoutFor）');
  return { ...P.river.azhou, s: AZHOU_K * P.boatScale, depth: 6.2, left: true, far: true };
}

/** 阿舟：0 在泥炉边，1 在埠头。空壳：一直站在埠头 */
export function azhouRoute(L: DayLayout): Stroll {
  const dock = atDock(L);
  return () => dock;
}

/** 船伯：0 在埠头，1 在第 to 个座位的凳子边。空壳：一直站在埠头 */
export function boatmanRoute(L: DayLayout, _to: number): Stroll {
  const dock = atDock(L);
  return () => dock;
}
