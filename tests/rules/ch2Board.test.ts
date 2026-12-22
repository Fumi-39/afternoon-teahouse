// 第二章的案板：切一碟糖藕要等一小会儿（docs/rules.md 12.3，写了 cutMs 的一天）。
// 不用等的老规则（没写 cutMs）在 ch2Pot.test.ts 里测。期望值都从规则推出来。
import test from 'node:test';
import assert from 'node:assert/strict';
import { CH2_CATALOG } from '../../src/data/ch2/catalog.ts';
import { TRIAL_DAYS } from '../../src/data/ch2/trialDays.ts';
import { DaySim } from '../../src/game/rules/daySim.ts';
import { effectivePlan } from '../../src/game/rules/upgrades.ts';
import type { DayPlan, Spot } from '../../src/game/rules/types.ts';
import { makePlan } from './fixtures.ts';

const BOARD: Spot = { at: 'board', index: 0 };
const counter = (index: number): Spot => ({ at: 'serve', index });
const CUT_MS = 2000;
const IDLE = { phase: 'idle', item: 'lotus', elapsedMs: 0, readyAtMs: 0 };

function boardPlan(overrides: Partial<DayPlan> = {}): DayPlan {
  return makePlan({
    day: 9, seats: 1, seatPreference: [0], seatDepth: [1], autoToCounter: false, coolMs: 15000, honey: true,
    board: { item: 'lotus', cutMs: CUT_MS },
    customers: [{ kind: 'grandma', atMs: 0, order: ['lotus'], tutorial: true }],
    ...overrides,
  });
}

/** 开门走到 4000 毫秒：教学奶奶坐下点了单、一直等着 */
function open(overrides: Partial<DayPlan> = {}, relaxed = false) {
  const sim = new DaySim(boardPlan(overrides), { relaxed, catalog: CH2_CATALOG });
  sim.tick(4000);
  assert.equal(sim.state.customers[0].phase, 'waiting');
  return sim;
}

function cutOne(sim: DaySim) {
  assert.deepEqual(sim.tapBoard(), { ok: true, events: [{ type: 'boardStart', item: 'lotus' }] });
  assert.deepEqual(sim.tick(CUT_MS), [{ type: 'boardReady', item: 'lotus' }]);
}

/** 做了这件事以后状态一点没变 */
function unchanged<T>(sim: DaySim, act: () => T, expected: T, message?: string) {
  const before = structuredClone(sim.state);
  assert.deepEqual(act(), expected, message);
  assert.deepEqual(sim.state, before, message);
}

test('空案板点一下开始切；正好切满 2000 毫秒才好，差 1 毫秒都没好；再点一下端到出餐台，案板空出来', () => {
  const sim = open();
  assert.deepEqual(sim.state.board, IDLE);
  assert.deepEqual(sim.tapBoard(), { ok: true, events: [{ type: 'boardStart', item: 'lotus' }] });
  assert.deepEqual(sim.state.serve.filter(Boolean), []);
  assert.deepEqual(sim.tick(CUT_MS - 1), []);
  assert.deepEqual(sim.state.board, { phase: 'cutting', item: 'lotus', elapsedMs: CUT_MS - 1, readyAtMs: 0 });
  assert.deepEqual(sim.tick(1), [{ type: 'boardReady', item: 'lotus' }]);
  assert.deepEqual(sim.state.board, { phase: 'ready', item: 'lotus', elapsedMs: CUT_MS, readyAtMs: 4000 + CUT_MS });
  assert.deepEqual(sim.tapBoard(), { ok: true, events: [{ type: 'boardToCounter', to: 0, item: 'lotus' }] });
  assert.equal(sim.state.serve[0], 'lotus');
  assert.deepEqual(sim.state.board, IDLE);
});

test('还在切时又点：只报 boardBusy，不重新计时', () => {
  const sim = open();
  sim.tapBoard();
  sim.tick(1500);
  unchanged(sim, () => sim.tapBoard(), { ok: false, events: [{ type: 'boardBusy' }] });
  assert.deepEqual(sim.tick(500), [{ type: 'boardReady', item: 'lotus' }]);
});

test('还没切：上菜、装船算那里没东西；还在切：没做好；都不改变什么', () => {
  const sim = open();
  unchanged(sim, () => sim.serve(BOARD, 1), { ok: false, reason: 'empty', events: [] });
  unchanged(sim, () => sim.load(BOARD, 0), { ok: false, reason: 'empty', events: [] });
  sim.tapBoard();
  unchanged(sim, () => sim.serve(BOARD, 1), { ok: false, reason: 'notReady', events: [] });
  unchanged(sim, () => sim.load(BOARD, 0), { ok: false, reason: 'notReady', events: [] });
});

test('切好的一碟可以直接端给客人，端走以后案板空出来，要再点才切下一碟', () => {
  const sim = open();
  cutOne(sim);
  const r = sim.serve(BOARD, 1);
  assert.equal(r.ok, true);
  assert.deepEqual(r.events[0], { type: 'served', id: 1, item: 'lotus', from: BOARD, complete: true });
  assert.deepEqual(sim.state.board, IDLE);
  assert.equal(sim.tick(CUT_MS).some((e) => e.type === 'boardReady'), false);
});

test('切好的一碟可以直接装船，装走以后案板空出来', () => {
  const sim = open({
    boats: {
      rules: { approachMs: 18000, dockMs: 15000, gapMs: 2000, earlyReward: 40, lateReward: 10, graceMs: 20000 },
      trips: [{ afterGuest: 1, cards: [['lotus', 'lotus']] }],
    },
  });
  cutOne(sim);
  const r = sim.load(BOARD, 0);
  assert.equal(r.ok, true);
  assert.deepEqual(r.events.map((e) => e.type), ['boatAccepted', 'boatLoaded']);
  assert.deepEqual(sim.state.board, IDLE);
});

test('出餐台满了：切好的留在案板上，报 boardCounterFull；空出一格再点就端过去', () => {
  const sim = open();
  while (sim.state.serve.includes(null)) {
    cutOne(sim);
    sim.tapBoard();
  }
  cutOne(sim);
  unchanged(sim, () => sim.tapBoard(), { ok: false, events: [{ type: 'boardCounterFull' }] });
  assert.equal(sim.discard(counter(1)).ok, true);
  assert.deepEqual(sim.tapBoard(), { ok: true, events: [{ type: 'boardToCounter', to: 1, item: 'lotus' }] });
});

test('切好的放在案板上多久都不会凉；案板上的倒不掉（空着、在切、切好了都一样）', () => {
  const sim = open();
  unchanged(sim, () => sim.discard(BOARD), { ok: false, events: [] });
  sim.tapBoard();
  unchanged(sim, () => sim.discard(BOARD), { ok: false, events: [] });
  sim.tick(CUT_MS);
  unchanged(sim, () => sim.discard(BOARD), { ok: false, events: [] });
  assert.deepEqual(sim.tick(120_000), []);
  assert.equal(sim.state.board?.phase, 'ready');
  sim.tapBoard();
  assert.deepEqual(sim.state.heat.serve[0], { warmth: 1, cold: false });
});

test('案板上的不能淋蜜，要先放到出餐台', () => {
  const sim = open();
  cutOne(sim);
  unchanged(sim, () => sim.drizzle(BOARD), { ok: false, reason: 'notOnCounter', events: [] });
  sim.tapBoard();
  assert.equal(sim.drizzle(counter(0)).ok, true);
  assert.equal(sim.state.serve[0], 'lotusHoney');
});

test('轻松模式、四样升级都不影响切多久', () => {
  const shop = effectivePlan(boardPlan(), ['dish', 'kettle', 'fire', 'layers']);
  assert.deepEqual(shop.board, { item: 'lotus', cutMs: CUT_MS });
  cutOne(open({}, true));
});

test('没写 cutMs 的一天：state 里没有案板这一项，点一下就是一碟，不发新的三种事件', () => {
  const sim = open({ board: { item: 'lotus' } });
  assert.equal('board' in sim.state, false);
  assert.deepEqual(sim.tapBoard(), { ok: true, events: [{ type: 'boardToCounter', to: 0, item: 'lotus' }] });
});

test('试玩的几天，有案板的都要切 2 秒', () => {
  for (const plan of Object.values(TRIAL_DAYS)) if (plan.board) assert.equal(plan.board.cutMs, CUT_MS);
});
