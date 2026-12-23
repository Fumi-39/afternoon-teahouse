// 客人的图在游戏里有多大。tools/day1_art.py（第二章是 tools/ch2_art.py）按这里的大小处理图（学生妹妹用小一号的框），
// CustomerView 按这里放气泡（头顶上方）。
import type { CustomerKind } from '../game/rules/types.ts';

/** 站着的图多高（奶奶、小哥是 310） */
export const BODY_H = 310;
/** 坐姿图连凳子 313 高，头顶在 306 左右 */
export const SIT_H = 306;

/**
 * 每种客人的大小（奶奶、小哥是 1）。学生妹妹是孩子，小一号：Fumi 2026-12-20 说比奶奶和小哥稍微小一点。
 * 坐姿图连凳子一起变小：凳脚最外沿量，她图里的凳子 121～123 宽，小哥 128、奶奶 142，空凳子（放大 1.1 倍后）约 135。
 * 所以她坐下时，空凳子换成她图里的凳子，凳脚每边往里收约 6～7 个单位（小哥约 3 个），大半被桌子挡着。
 * 改这里要同时改 tools/day1_art.py 的 "child" 框和学生妹妹坐姿的高度，再重跑那个工具；
 * tests/rules/figures.test.ts 量图的大小核对两边一样。
 *
 * 第二章的图在 src/assets/later/ch2/。挑担大叔和小哥一样高（1），换了毛衣的学生妹妹还是 0.9：
 * tools/ch2_art.py 把每个姿势从头顶到脚底缩到同一个高度，tests/rules/ch2Figures.test.ts 量图核对。
 * 画画姑娘、船伯做客人时用的还是临时图（tools/ch2_placeholder.py 拿第一章的人改的）：船伯连斗笠和小哥一样高（1），
 * 画画姑娘是学生妹妹拉长到 300（站）、303（坐）高，是 0.97。换正式的图时重新量。
 */
export const KIND_SIZE: Record<CustomerKind, number> = { grandma: 1, worker: 1, student: 0.9, porter: 1, painter: 0.97, boatman: 1 };

/** 从第几天起学生妹妹换上毛衣（第 6 天是第二章的第 1 天，入秋了） */
const SWEATER_FROM = 6;

/**
 * 贴图名的前半截（后面接 _walk、_sit_wait 这些）。全游戏换装只看这里：
 * 第二章的学生妹妹穿米白毛衣、杏色围巾（student_sweater）；大衣那套以后再加
 */
export function figureOf(kind: CustomerKind, day: number): string {
  return kind === 'student' && day >= SWEATER_FROM ? 'student_sweater' : kind;
}
