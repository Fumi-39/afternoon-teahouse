// 天和天之间：哪一天开着（docs/rules.md 第 7 节：前一天拿到过一颗星以上，下一天就开了）、图鉴开了哪几页（第 11 节）
import type { DayRecord } from '../systems/save/types.ts';

/**
 * 开着的最后一天，第一章原来的算法。现在只给测试对照用：地图上哪几枚印章开着、结算单的「下一天」，看的都是下面的 newestDay。
 * days：存档里每一天的记录；lastDay：现在一共做好了几天。
 */
export function latestOpenDay(days: Record<string, DayRecord>, lastDay: number): number {
  let n = 1;
  while (n < lastDay && (days[String(n)]?.bestStars ?? 0) >= 1) n++;
  return n;
}

/** 和 latestOpenDay 一样，只是从 first 数起（内部编号）：一章一张地图，第二章从 6 数到 13 */
export function newestDay(days: Record<string, DayRecord>, first: number, last: number): number {
  let n = first;
  while (n < last && dayCleared(days, n)) n++;
  return n;
}

/** 这一天拿到过星星没有 */
export function dayCleared(days: Record<string, DayRecord>, day: number): boolean {
  return (days[String(day)]?.bestStars ?? 0) >= 1;
}

/** 图鉴的这一页开了没有：出它的那一天打烊结算过（拿没拿到星星都算，docs/rules.md 第 11 节） */
export function dexOpen(days: Record<string, DayRecord>, day: number): boolean {
  return (days[String(day)]?.plays ?? 0) >= 1;
}

/** 玩过没有（第一次打开、一天都没打烊过的话，标题画面「开张营业」直接进第 1 天，不先看地图） */
export function playedAny(days: Record<string, DayRecord>): boolean {
  return Object.values(days).some((d) => d.plays >= 1);
}
