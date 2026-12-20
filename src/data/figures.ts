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
 */
export const KIND_SIZE: Record<CustomerKind, number> = { grandma: 1, worker: 1, student: 0.9 };
