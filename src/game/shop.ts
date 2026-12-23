// 小铺的买卖（docs/rules.md 第 10 节）：哪样上架了、买不买得起、买下、收起来 / 摆出来。只是几个纯函数，不碰画面，单元测试直接用。
import type { DayRecord, SaveData } from '../systems/save/types.ts';
import { DECOR_TIP, SHOP, type ShopItem } from '../data/shop.ts';
import { PAVILION_SHOP } from '../data/ch2/shop.ts';
import { isPavilion } from './dayPlans.ts';
import { effectivePlan } from './rules/upgrades.ts';
import type { DayPlan } from './rules/types.ts';

/** 这一样上架了没有：第 afterDay 天拿到过星星 */
export function onSale(item: ShopItem, days: Record<string, DayRecord>): boolean {
  return (days[String(item.afterDay)]?.bestStars ?? 0) >= 1;
}

export type ShopStatus =
  | { state: 'locked' } // 还没上架
  | { state: 'short'; need: number } // 上架了，钱不够（还差 need 文）
  | { state: 'buyable' }
  | { state: 'owned'; on: boolean }; // 买过了；on：摆出来 / 用着

export function shopStatus(item: ShopItem, save: SaveData): ShopStatus {
  if (save.owned.includes(item.id)) return { state: 'owned', on: !save.off.includes(item.id) };
  if (!onSale(item, save.days)) return { state: 'locked' };
  if (save.wallet < item.price) return { state: 'short', need: item.price - save.wallet };
  return { state: 'buyable' };
}

/** 买下：钱够、上架了、还没买过才成，返回新的存档；不成返回 null（钱包不会变成负的） */
export function buy(save: SaveData, item: ShopItem): SaveData | null {
  if (shopStatus(item, save).state !== 'buyable') return null;
  return {
    ...save,
    wallet: save.wallet - item.price,
    owned: [...save.owned, item.id],
    off: save.off.filter((id) => id !== item.id),
  };
}

/** 收起来 / 摆出来（买过的才行）；返回新的存档 */
export function setOn(save: SaveData, id: string, on: boolean): SaveData {
  if (!save.owned.includes(id)) return save;
  const off = save.off.filter((x) => x !== id);
  return { ...save, off: on ? off : [...off, id] };
}

/** 这一边的小铺里有哪些，看每一样的 chapters：老店是原来的八样；茶亭是带过来的四样加新的七样 */
export function shopList(pavilion = false): ShopItem[] {
  return [...SHOP, ...PAVILION_SHOP].filter((it) => (it.chapters ?? [1]).includes(pavilion ? 2 : 1));
}

/** 用着的东西：买了、没收起来的（只算这一版认识的、这一边有的） */
export function activeIds(save: SaveData, pavilion = false): string[] {
  return shopList(pavilion).filter((it) => save.owned.includes(it.id) && !save.off.includes(it.id)).map((it) => it.id);
}

/** 这一样现在用着吗 */
export function isActive(save: SaveData, id: string): boolean {
  return save.owned.includes(id) && !save.off.includes(id);
}

/** 摆出来的装修有几件（老店的只在老店算，茶亭的只在茶亭算） */
export function decorCount(save: SaveData, pavilion = false): number {
  return shopList(pavilion).filter((it) => it.kind === 'decor' && isActive(save, it.id)).length;
}

/** 照存档里买的东西，算出今天实际的设定 */
export function planWithShop(base: DayPlan, save: SaveData): DayPlan {
  const pavilion = isPavilion(base);
  return effectivePlan(base, activeIds(save, pavilion), decorCount(save, pavilion), DECOR_TIP);
}

/** 上架了、买得起、还没买的有几样（地图上「小铺」按钮的「新」字用） */
export function buyableCount(save: SaveData, pavilion = false): number {
  return shopList(pavilion).filter((it) => shopStatus(it, save).state === 'buyable').length;
}
