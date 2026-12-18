// 天和天之间：哪一天开着（docs/rules.md 第 7 节：前一天拿到过一颗星以上，下一天就开了）
import type { DayRecord } from '../systems/save/types.ts';

/**
 * 标题画面「营业」从哪一天开始：开着的最后一天。
 * days：存档里每一天的记录；lastDay：现在一共做好了几天。
 */
export function latestOpenDay(days: Record<string, DayRecord>, lastDay: number): number {
  let n = 1;
  while (n < lastDay && (days[String(n)]?.bestStars ?? 0) >= 1) n++;
  return n;
}
