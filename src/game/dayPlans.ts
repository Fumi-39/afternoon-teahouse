// 营业画面要开哪一天：设定、名字从哪里来。第一章的在 DAYS，第二章的在 PAVILION_DAYS（内部编号 6～13，现在只有试玩版开着）。
// 不碰画面、不读网址，单元测试可以直接用。
import { DAYS, DAY_TITLES, LAST_DAY } from '../data/days.ts';
import { PAVILION_DAY1, PAVILION_DAYS, PAVILION_LABELS } from '../data/ch2/pavilionDays.ts';
import type { DayRecord } from '../systems/save/types.ts';
import { dayCleared, latestOpenDay } from './progress.ts';
import type { DayPlan } from './rules/types.ts';

export interface DayInfo {
  plan: DayPlan;
  /** 左上角的纸牌、开门前的目标单上写的（「第 3 天」；试玩版写章内的第几天，不写内部编号） */
  label: string;
  title: string;
}

/** 这一天在第二章的茶亭里（有陶壶或者有船）：换排法、背景、菜单和提示的话 */
export function isPavilion(plan: DayPlan): boolean {
  return plan.pot !== undefined || plan.boats !== undefined;
}

/**
 * 第 day 天。找不到就给这一版的头一天（正式的是第 1 天，试玩版是第二章第 1 天）。
 * 试玩版的 7 是第二章第 2 天；同一个编号的「练手」、编号 90 的「热闹」（trialDays.ts）画面上打不开，只给规则测试用
 */
export function dayInfo(day: number | undefined, trial: boolean): DayInfo {
  if (trial) {
    const plan = PAVILION_DAYS[day ?? -1] ?? PAVILION_DAY1;
    return { plan, label: PAVILION_LABELS[plan.day].short, title: PAVILION_LABELS[plan.day].title };
  }
  const plan = DAYS[day ?? 1] ?? DAYS[1];
  return { plan, label: `第 ${plan.day} 天`, title: DAY_TITLES[plan.day] ?? '' };
}

/**
 * 按内部编号找一天，两章都查得到；没有这一天就是 null，不拿别的天顶替（dayInfo 会顶替）。
 * 地图的日卡要写这一天叫什么、目标多少时用它
 */
export function planOf(day: number): DayInfo | null {
  if (DAYS[day]) return dayInfo(day, false);
  return PAVILION_DAYS[day] ? dayInfo(day, true) : null;
}

/** 打完 day 以后能接着玩哪一天；没有就是 null。days：存档里每一天的记录（刚打完的这一次已经记进去了） */
export function nextDay(day: number, trial: boolean, days: Record<string, DayRecord>): number | null {
  // 两种都按最好的成绩算：以前过了的一天再玩一次、这次没拿到星，也照样能去下一天
  if (trial) return PAVILION_DAYS[day + 1] && dayCleared(days, day) ? day + 1 : null;
  return latestOpenDay(days, LAST_DAY) > day && DAYS[day + 1] ? day + 1 : null;
}
