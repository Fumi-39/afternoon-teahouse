// 小铺买的东西怎么改一天的设定（docs/rules.md 第 10 节）。DaySim 不认识小铺：开门前用这里算出「今天实际的设定」交给它。
// 纯函数，不改传进来的对象。
import type { DayPlan } from './types.ts';

/** 长嘴铜壶：泡一杯茶要多久（毫秒） */
export const KETTLE_BREW_MS = 2000;
/** 旺火：蒸的时间乘几（6 秒 → 4.5 秒，5 秒 → 3.75 秒） */
export const FIRE_COOK = 0.75;
/** 瓜子小碟：满耐心是原来的百分之几 */
export const DISH_PATIENCE_PCT = 115;
/** 留声机：门口排队时耐心减得比坐着慢几倍（不买是 2） */
export const PHONO_QUEUE_SLOWDOWN = 4;

// ---- 只在茶亭里有用的四样（docs/rules.md 12.11）----
/** 好炭：煮一壶姜枣茶要多久（毫秒） */
export const COAL_COOK_MS = 6000;
/** 埠头长凳：船靠岸以后多等多久（毫秒） */
export const BENCH_DOCK_MS = 8000;
/** 埠头长凳：靠岸以后这么久以内装满，也算赶早（毫秒） */
export const BENCH_EARLY_MS = 5000;
/** 棉罩子：出餐台上凉得慢几倍 */
export const COZY_SLOWDOWN = 2;
/** 阿舟看火：蒸笼、陶壶空着多久，他就续上（毫秒） */
export const TEND_DELAY_MS = 2000;
/** 阿舟看火：船走以后他挥手 2.4 秒、走回来 3 秒，这一段还续不了（毫秒；和画面上的一样长） */
export const TEND_BACK_MS = 5400;

/**
 * 今天实际的设定。active：买了、没收起来的东西（编号）；decorCount：摆出来的装修有几件（每件每位客人 +tipPer 文小费）。
 * 不认识的编号不管（以后版本加的东西）
 */
export function effectivePlan(base: DayPlan, active: readonly string[], decorCount = 0, tipPer = 1): DayPlan {
  const has = (id: string) => active.includes(id);
  const plan: DayPlan = { ...base };
  if (has('kettle')) plan.brewMs = Math.min(base.brewMs, KETTLE_BREW_MS);
  if (has('fire') && base.steamers) plan.steamers = base.steamers.map((s) => ({ ...s, cookMs: Math.round(s.cookMs * FIRE_COOK) }));
  if (has('layers') && base.steamers?.length) plan.steamLayers = Math.max(2, base.steamLayers ?? 1);
  if (has('dish')) plan.patiencePct = DISH_PATIENCE_PCT;
  // 有陶壶、有船的是茶亭（和 dayPlans.ts 的 isPavilion 一样）：留声机在老店陪外婆，新的四样只在茶亭里有
  const pavilion = base.pot !== undefined || base.boats !== undefined;
  if (!pavilion && has('phono') && (base.queueSpots ?? 0) > 0) plan.queueSlowdown = PHONO_QUEUE_SLOWDOWN;
  if (pavilion) {
    if (has('charcoal') && base.pot) plan.pot = { ...base.pot, cookMs: Math.min(base.pot.cookMs, COAL_COOK_MS) };
    if (has('bench') && base.boats) plan.boats = { ...base.boats, rules: { ...base.boats.rules, dockMs: base.boats.rules.dockMs + BENCH_DOCK_MS, earlyDockMs: BENCH_EARLY_MS } };
    if (has('cover') && base.coolMs !== undefined) plan.counterCoolSlowdown = COZY_SLOWDOWN;
    if (has('helper')) plan.tend = { delayMs: TEND_DELAY_MS, backMs: TEND_BACK_MS };
  }
  const bonus = Math.max(0, Math.floor(decorCount)) * tipPer;
  if (bonus > 0) plan.tipBonus = (base.tipBonus ?? 0) + bonus;
  return plan;
}
