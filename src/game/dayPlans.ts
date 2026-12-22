// 营业画面要开哪一天：设定、名字从哪里来。第一章的在 DAYS，试玩版的在 TRIAL_DAYS。
// 不碰画面、不读网址，单元测试可以直接用。
import { DAYS, DAY_TITLES } from '../data/days.ts';
import { TRIAL_DAYS, TRIAL_LABELS } from '../data/ch2/trialDays.ts';
import type { DayPlan } from './rules/types.ts';

export interface DayInfo {
  plan: DayPlan;
  /** 左上角的纸牌、开门前的目标单上写的（「第 3 天」；试玩版写「练手」「热闹」） */
  label: string;
  title: string;
}

/** 这一天在第二章的茶亭里（有陶壶或者有船）：换排法、背景、菜单和提示的话 */
export function isPavilion(plan: DayPlan): boolean {
  return plan.pot !== undefined || plan.boats !== undefined;
}

/** 第 day 天。找不到就给这一版的头一天（正式的是第 1 天，试玩版是练手） */
export function dayInfo(day: number | undefined, trial: boolean): DayInfo {
  if (trial) {
    const plan = TRIAL_DAYS[day ?? -1] ?? Object.values(TRIAL_DAYS)[0];
    const l = TRIAL_LABELS[plan.day];
    return { plan, label: l?.short ?? '试玩', title: l?.title ?? '' };
  }
  const plan = DAYS[day ?? 1] ?? DAYS[1];
  return { plan, label: `第 ${plan.day} 天`, title: DAY_TITLES[plan.day] ?? '' };
}
