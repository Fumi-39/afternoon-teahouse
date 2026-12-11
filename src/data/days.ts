// 每一天的设定（docs/rules.md 第 8 节）。第 1 天：只有茶，教上菜。
import type { DayPlan } from '../game/rules/types.ts';

export const DAY1: DayPlan = {
  day: 1,
  targets: [80, 140, 190],
  seats: 3,
  seatPreference: [1, 0, 2],
  seatDepth: [1, 0.75, 0.5],
  brewSpots: 2,
  serveSlots: 3,
  brewMs: 3000,
  customers: [
    { kind: 'grandma', atMs: 0, order: ['green'], tutorial: true },
    { kind: 'worker', atMs: 4000, order: ['green'] },
    { kind: 'grandma', atMs: 12000, order: ['chrysanthemum'] },
    { kind: 'worker', atMs: 22000, order: ['red'] },
    { kind: 'grandma', atMs: 40000, order: ['green'] },
    { kind: 'worker', atMs: 48000, order: ['red'] },
    { kind: 'worker', atMs: 62000, order: ['green'] },
    { kind: 'grandma', atMs: 70000, order: ['chrysanthemum'] },
    { kind: 'worker', atMs: 84000, order: ['chrysanthemum'] },
    { kind: 'grandma', atMs: 92000, order: ['red'] },
  ],
};

export const DAYS: Record<number, DayPlan> = { 1: DAY1 };
