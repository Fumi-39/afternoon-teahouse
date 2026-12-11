import type { DayPlan } from '../../src/game/rules/types.ts';

// 每次返回独立的到店表和座位数组，单个用例只覆盖它关心的设定。
export function makePlan(overrides: Partial<DayPlan> = {}): DayPlan {
  return {
    day: 1,
    targets: [80, 140, 190],
    seats: 3,
    seatPreference: [1, 0, 2],
    seatDepth: [1, 0.75, 0.5],
    brewSpots: 2,
    serveSlots: 3,
    brewMs: 3000,
    customers: [{ kind: 'grandma', atMs: 0, order: ['green'], tutorial: true }],
    ...overrides,
  };
}
