// 泡好的茶不自己走（plan.autoToCounter 关着，第 1～5 天都是这样）：玩家点一下 moveToCounter 才放到出餐台。
import test from 'node:test';
import assert from 'node:assert/strict';
import { DaySim } from '../../src/game/rules/daySim.ts';
import { DAYS } from '../../src/data/days.ts';
import type { DayEvent, DayPlan, ItemId, Spot } from '../../src/game/rules/types.ts';
import { makePlan } from './fixtures.ts';

const brew = (index: number): Spot => ({ at: 'brew', index });
const counter = (index: number): Spot => ({ at: 'serve', index });

function openShop(overrides: Partial<DayPlan> = {}) {
  const plan = makePlan({
    autoToCounter: false,
    seats: 1,
    seatPreference: [0],
    seatDepth: [1],
    brewMs: 100,
    brewSpots: 2,
    serveSlots: 2,
    customers: [{ atMs: 0, kind: 'grandma', order: ['green', 'red'], tutorial: true }],
    ...overrides,
  });
  return new DaySim(plan, { relaxed: false });
}

function brewRound(sim: DaySim, ...teas: ItemId[]): DayEvent[] {
  for (const tea of teas) sim.tapCanister(tea);
  sim.tapKettle();
  return sim.tick(100);
}

/** 让奶奶坐下、亮出点单（走路加想一想，最多 3900 毫秒） */
function untilWaiting(sim: DaySim): number {
  for (let i = 0; i < 100; i++) {
    const c = sim.state.customers[0];
    if (c && c.phase === 'waiting') return c.id;
    sim.tick(100);
  }
  throw new Error('客人一直没坐下');
}

test('第 1～5 天的设定都不开「自己走到出餐台」', () => {
  for (const plan of Object.values(DAYS)) assert.ok(!plan.autoToCounter, `第 ${plan.day} 天`);
});

test('泡好的茶留在茶盘上，不发 toCounter，放多久都不会自己走', () => {
  const sim = openShop();
  const events = brewRound(sim, 'green');
  assert.deepEqual(events.filter(e => e.type === 'teaReady'), [{ type: 'teaReady', slot: 0, tea: 'green' }]);
  assert.deepEqual(events.filter(e => e.type === 'toCounter' || e.type === 'counterFull'), []);
  const later = sim.tick(60000);
  assert.deepEqual(later.filter(e => e.type === 'toCounter' || e.type === 'counterFull'), []);
  assert.deepEqual(sim.state.brew.map(s => [s.phase, s.tea]), [['ready', 'green'], ['empty', null]]);
  assert.deepEqual(sim.state.serve, [null, null]);
});

test('点一下泡好的茶：放进编号最小的空格，茶盘的位子空出来', () => {
  const sim = openShop({ serveSlots: 3 });
  brewRound(sim, 'green', 'red');
  assert.deepEqual(sim.moveToCounter(1), { ok: true, events: [{ type: 'toCounter', from: 1, to: 0, item: 'red' }] });
  assert.deepEqual(sim.moveToCounter(0), { ok: true, events: [{ type: 'toCounter', from: 0, to: 1, item: 'green' }] });
  assert.deepEqual(sim.state.brew.map(s => [s.phase, s.tea, s.elapsedMs, s.readyAtMs]), [['empty', null, 0, 0], ['empty', null, 0, 0]]);
  assert.deepEqual(sim.state.serve, ['red', 'green', null]);
  // 中间那格空出来，下一杯放进中间
  sim.discard(counter(0));
  brewRound(sim, 'chrysanthemum');
  assert.deepEqual(sim.moveToCounter(0).events, [{ type: 'toCounter', from: 0, to: 0, item: 'chrysanthemum' }]);
});

test('空的、只放了茶叶的、还在泡的位子点了不算，状态不变', () => {
  const sim = openShop();
  const check = (slot: number) => {
    const before = structuredClone(sim.state);
    assert.deepEqual(sim.moveToCounter(slot), { ok: false, events: [] });
    assert.deepEqual(sim.state, before);
  };
  check(0);
  check(5);
  sim.tapCanister('green');
  check(0);
  sim.tapKettle();
  sim.tick(99);
  check(0);
  sim.tick(1);
  assert.equal(sim.moveToCounter(0).ok, true);
});

test('出餐台满了：报 counterFull，茶留在茶盘上，可以直接端给客人或倒掉', () => {
  const sim = openShop({ serveSlots: 1 });
  brewRound(sim, 'green', 'red');
  assert.equal(sim.moveToCounter(0).ok, true);
  const before = structuredClone(sim.state);
  assert.deepEqual(sim.moveToCounter(1), { ok: false, events: [{ type: 'counterFull', slot: 1 }] });
  assert.deepEqual(sim.state, before);
  // 再点一次还是照样报（画面那一层决定要不要说）
  assert.deepEqual(sim.moveToCounter(1).events, [{ type: 'counterFull', slot: 1 }]);
  const id = untilWaiting(sim);
  const r = sim.serve(brew(1), id);
  assert.equal(r.ok, true);
  assert.deepEqual(sim.state.brew[1].phase, 'empty');
  // 出餐台上的那一杯也端过去，上齐
  const done = sim.serve(counter(0), id);
  assert.equal(done.ok, true);
  assert.ok(done.events.some(e => e.type === 'paid'));
  // 再泡一杯，满不满都能倒
  brewRound(sim, 'green');
  assert.equal(sim.discard(brew(0)).ok, true);
});

test('出餐台空出来以后，滞留的茶不会自己补上去，要再点一下', () => {
  const sim = openShop({ serveSlots: 1 });
  brewRound(sim, 'green', 'red');
  sim.moveToCounter(0);
  sim.moveToCounter(1);
  const events = sim.discard(counter(0)).events;
  assert.deepEqual(events.filter(e => e.type === 'toCounter'), []);
  assert.deepEqual(sim.state.serve, [null]);
  assert.deepEqual(sim.moveToCounter(1).events, [{ type: 'toCounter', from: 1, to: 0, item: 'red' }]);
});
