// 客人的图在游戏里有多大。tools/day1_art.py 按这里的大小处理图（学生妹妹用小一号的框），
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
 * 第二章的三位（临时的图，tools/ch2_placeholder.py 拿第一章的人改的，在 src/assets/later/ch2/）：大叔、船伯是小哥改的，人缩小了 5%，
 * 斗笠尖正好顶到小哥头顶的高度，所以也是 1；画画姑娘是学生妹妹改的，拉长到 300（站）、303（坐）高，是 0.97。换正式的图时重新量。
 */
export const KIND_SIZE: Record<CustomerKind, number> = { grandma: 1, worker: 1, student: 0.9, porter: 1, painter: 0.97, boatman: 1 };
