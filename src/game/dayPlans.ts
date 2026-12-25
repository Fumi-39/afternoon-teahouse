// 营业画面要开哪一天：设定、名字从哪里来。第一章的在 DAYS，第二章的在 PAVILION_DAYS（内部编号 6～13）。
// 不碰画面、不读网址，单元测试可以直接用。
import { CHAPTERS, chapterOf } from '../data/chapters.ts';
import { DAYS, DAY_TITLES } from '../data/days.ts';
import { PAVILION_DAYS, PAVILION_LABELS } from '../data/ch2/pavilionDays.ts';
import type { DayRecord } from '../systems/save/types.ts';
import { newestDay } from './progress.ts';
import type { DayPlan } from './rules/types.ts';

export interface DayInfo {
  plan: DayPlan;
  /** 左上角的纸牌、开门前的目标单上写的（「第 3 天」；第二章写章内的第几天，不写内部编号） */
  label: string;
  title: string;
}

/** 这一天在第二章的茶亭里（有陶壶或者有船）：换排法、背景、菜单和提示的话 */
export function isPavilion(plan: DayPlan): boolean {
  return plan.pot !== undefined || plan.boats !== undefined;
}

/**
 * 按内部编号找一天，两章都查得到；没有这一天就是 null，不拿别的天顶替。
 * 第二章和「热闹」「练手」（trialDays.ts，只给规则测试用）编号有重的，这里只认正式的八天
 */
export function planOf(day: number): DayInfo | null {
  const plan = DAYS[day];
  if (plan) return { plan, label: `第 ${plan.day} 天`, title: DAY_TITLES[plan.day] ?? '' };
  const later = PAVILION_DAYS[day];
  return later ? { plan: later, label: PAVILION_LABELS[later.day].short, title: PAVILION_LABELS[later.day].title } : null;
}

/** 营业画面开第 day 天；没有这一天（不该发生）就开第 1 天 */
export function dayInfo(day: number | undefined): DayInfo {
  return planOf(day ?? 1) ?? planOf(1)!;
}

/**
 * 打完 day 以后能接着玩哪一天；没有就是 null。days：存档里每一天的记录（刚打完的这一次已经记进去了）。
 * 和地图上看同一个数：下一天的印章开着才有。按最好的成绩算：以前过了的一天再玩一次、这次没拿到星，也照样能去下一天。
 * 一章的最后一天后面没有：去下一章要先看结尾，从纸签或者地图上过去
 */
export function nextDay(day: number, days: Record<string, DayRecord>): number | null {
  const { first, last } = CHAPTERS[chapterOf(day)];
  return newestDay(days, first, last) > day ? day + 1 : null;
}
