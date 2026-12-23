// 第二章第 8 天的傍晚：天黑到几成了、每一段后景染什么颜色、每盏灯亮几成。
// 只算数，不碰画面（画在 duskFx.ts），单元测试直接用
import type { DayPlan } from '../../game/rules/types.ts';

/** 开门 ranMs 毫秒以后天黑到几成（0 日落，1 全黑）：照计划表算，船伯的船出来以前要走到 1。空壳：一直是白天 */
export function duskAt(_ranMs: number, _plan: DayPlan): number {
  return 0;
}

/** 后景在画面高 y 的地方，天黑到 t 成时乘上去的颜色。空壳：不染 */
export function duskColor(_y: number, _t: number): number {
  return 0xffffff;
}

/** 从 t = from 开始点的灯，天黑到 t 成时亮几成（0～1）。空壳：都没点 */
export function lampAlpha(_from: number, _t: number): number {
  return 0;
}
