import test from 'node:test';
import assert from 'node:assert/strict';
import { DaySim } from '../../src/game/rules/daySim.ts';
import type { DayEvent, DayPlan, ItemId, ServeFailReason, Spot } from '../../src/game/rules/types.ts';
import { makePlan } from './fixtures.ts';

const brew = (index: number): Spot => ({ at: 'brew', index });
const counter = (index: number): Spot => ({ at: 'serve', index });

function openShop(overrides: Partial<DayPlan> = {}) {
  const plan = makePlan({
    seats: 1,
    seatPreference: [0],
    seatDepth: [1],
    brewMs: 100,
    brewSpots: 2,
    serveSlots: 1,
    customers: [{ atMs: 0, kind: 'grandma', order: ['green', 'red'], tutorial: true }],
    ...overrides,
  });
  return new DaySim(plan, { relaxed: false });
}

// 这些小店泡一轮花 100 毫秒，奶奶走到 0 号座再点单共需 3900 毫秒。
function brewRound(sim: DaySim, ...teas: ItemId[]) {
  for (const tea of teas) sim.tapCanister(tea);
  sim.tapKettle();
  return sim.tick(100);
}

function assertServeFailure(sim: DaySim, spot: Spot, id: number, reason: ServeFailReason, events: DayEvent[] = []) {
  const before = structuredClone(sim.state);
  assert.deepEqual(sim.serve(spot, id), { ok: false, reason, events });
  assert.deepEqual(sim.state, before);
}

test('茶罐按编号填空位，满了报 brewFull，倒掉中间一杯后优先复用中间位', () => {
  const sim = openShop({ brewSpots: 3, serveSlots: 2 });
  assert.deepEqual(sim.state.brew.map(s => [s.phase, s.tea]), Array.from({ length: 3 }, () => ['empty', null]));
  assert.deepEqual(sim.state.serve, [null, null]);
  const teas: ItemId[] = ['green', 'red', 'chrysanthemum'];
  for (const [slot, tea] of teas.entries()) {
    assert.deepEqual(sim.tapCanister(tea), [{ type: 'leavesAdded', slot, tea }]);
  }
  assert.deepEqual(sim.state.brew.map(s => [s.phase, s.tea]), teas.map(tea => ['leaves', tea]));
  const before = structuredClone(sim.state);
  assert.deepEqual(sim.tapCanister('red'), [{ type: 'brewFull', tea: 'red' }]);
  assert.deepEqual(sim.state, before);

  sim.discard(brew(1));
  sim.discard(brew(2));
  assert.deepEqual(sim.tapCanister('green'), [{ type: 'leavesAdded', slot: 1, tea: 'green' }]);
  assert.deepEqual(sim.state.brew.map(s => s.phase), ['leaves', 'leaves', 'empty']);
});

test('一壶给所有新茶叶冲水，不重置已在泡的茶，各自在正好泡足时出茶', () => {
  const sim = openShop({ brewSpots: 3, serveSlots: 3 });
  sim.tapCanister('green');
  sim.tapKettle();
  sim.tick(40);
  sim.tapCanister('red');
  sim.tapCanister('chrysanthemum');
  assert.deepEqual(sim.tapKettle(), [{ type: 'kettlePour', slots: [1, 2] }]);
  assert.deepEqual(sim.state.brew.map(s => [s.phase, s.elapsedMs]), [['brewing', 40], ['brewing', 0], ['brewing', 0]]);
  assert.deepEqual(sim.tick(59).filter(e => e.type === 'teaReady'), []);
  assert.deepEqual(sim.state.serve, [null, null, null]);
  assert.deepEqual(sim.tick(1), [
    { type: 'teaReady', slot: 0, tea: 'green' },
    { type: 'toCounter', from: 0, to: 0, item: 'green' },
  ]);
  assert.deepEqual(sim.state.brew.map(s => s.phase), ['empty', 'brewing', 'brewing']);

  sim.tick(39);
  assert.deepEqual(sim.state.serve, ['green', null, null]);
  const end = sim.tick(1);
  assert.deepEqual(end.filter(e => e.type === 'teaReady').sort((a, b) => a.slot - b.slot), [
    { type: 'teaReady', slot: 1, tea: 'red' }, { type: 'teaReady', slot: 2, tea: 'chrysanthemum' },
  ]);
  assert.deepEqual(end.filter(e => e.type === 'toCounter'), [
    { type: 'toCounter', from: 1, to: 1, item: 'red' }, { type: 'toCounter', from: 2, to: 2, item: 'chrysanthemum' },
  ]);
  assert.deepEqual(sim.state.brew.map(s => [s.phase, s.tea]), [['empty', null], ['empty', null], ['empty', null]]);
});

// 小克按 C4 的报告补了说明书（第 9 节「玩家的操作」）：操作做完以后也会处理当刻到点的事，排在操作自己的事件后面
test('开门后第一次 tick 前点空水壶：先报 kettleIdle，再报当刻到点的第一位客人进门；茶台不变', () => {
  const sim = openShop();
  const before = structuredClone(sim.state);
  const events = sim.tapKettle();
  assert.deepEqual(events[0], { type: 'kettleIdle' });
  assert.deepEqual(events.slice(1).map((e) => e.type), ['customerArrive']);
  assert.deepEqual(sim.state.brew, before.brew);
  assert.deepEqual(sim.state.serve, before.serve);
});

test('首位客人进门后，空台、有茶在泡或泡好滞留时，若没有干茶叶，点水壶只报 kettleIdle', () => {
  const sim = openShop();
  sim.tick(1);
  function checkIdle() {
    const before = structuredClone(sim.state);
    assert.deepEqual(sim.tapKettle(), [{ type: 'kettleIdle' }]);
    assert.deepEqual(sim.state, before);
  }
  checkIdle();
  sim.tapCanister('red');
  sim.tapCanister('green');
  sim.tapKettle();
  sim.tick(20);
  checkIdle();
  sim.tick(80);
  assert.deepEqual(sim.state.brew.map(s => s.phase), ['empty', 'ready']);
  checkIdle();
});

test('出餐台有多个空格时，新泡好的茶占编号最小的空格', () => {
  const sim = openShop({ brewSpots: 3, serveSlots: 3 });
  brewRound(sim, 'green', 'red', 'chrysanthemum');
  sim.discard(counter(2));
  sim.discard(counter(0));
  const events = brewRound(sim, 'chrysanthemum', 'green');
  assert.deepEqual(events.filter(e => e.type === 'toCounter'), [
    { type: 'toCounter', from: 0, to: 0, item: 'chrysanthemum' },
    { type: 'toCounter', from: 1, to: 2, item: 'green' },
  ]);
  assert.deepEqual(sim.state.serve, ['chrysanthemum', 'red', 'green']);
});

test('出餐台满时同时泡好的两杯各报一次 counterFull，空出位置后按泡茶位编号补上', () => {
  const sim = openShop();
  brewRound(sim, 'green');
  const blocked = brewRound(sim, 'red', 'chrysanthemum');
  assert.deepEqual(blocked.filter(e => e.type === 'counterFull').map(e => e.slot).sort(), [0, 1]);
  assert.deepEqual(sim.state.brew.map(s => [s.phase, s.readyAtMs]), [['ready', 200], ['ready', 200]]);
  assert.deepEqual(sim.state.serve, ['green']);
  for (const dt of [1, 16, 500]) assert.deepEqual(sim.tick(dt).filter(e => e.type === 'counterFull'), []);

  for (const [from, item] of (['red', 'chrysanthemum'] as const).entries()) {
    const { events } = sim.discard(counter(0));
    assert.deepEqual(events.filter(e => e.type === 'toCounter'), [{ type: 'toCounter', from, to: 0, item }]);
    assert.deepEqual(events.filter(e => e.type === 'counterFull'), []);
    assert.deepEqual(sim.state.serve, [item]);
    assert.deepEqual([sim.state.brew[from].phase, sim.state.brew[from].tea], ['empty', null]);
  }
  const nextCup = brewRound(sim, 'red');
  assert.deepEqual(nextCup.filter(e => e.type === 'counterFull'), [{ type: 'counterFull', slot: 0 }]);
});

test('编号大的茶先泡好时，即使编号小的也在等，仍让先泡好的先上出餐台', () => {
  const sim = openShop();
  brewRound(sim, 'green');
  sim.tapCanister('green');
  sim.tapCanister('chrysanthemum');
  sim.tapKettle();
  sim.discard(brew(0));
  sim.tick(50);
  sim.tapCanister('red');
  sim.tapKettle();
  sim.tick(100);
  assert.deepEqual(sim.state.brew.map(s => [s.phase, s.readyAtMs]), [['ready', 250], ['ready', 200]]);
  for (const [from, item] of [[1, 'chrysanthemum'], [0, 'red']] as const) {
    const { events } = sim.discard(counter(0));
    assert.deepEqual(events.filter(e => e.type === 'toCounter'), [{ type: 'toCounter', from, to: 0, item }]);
    assert.deepEqual(sim.state.serve, [item]);
  }
});

test('空茶台和空出餐格上菜报 empty，干茶叶和泡到最后一毫秒的茶上菜报 notReady', () => {
  const sim = openShop();
  sim.tick(3900);
  assertServeFailure(sim, brew(0), 1, 'empty');
  assertServeFailure(sim, counter(0), 1, 'empty');
  sim.tapCanister('green');
  assertServeFailure(sim, brew(0), 1, 'notReady');
  sim.tapKettle();
  sim.tick(99);
  assertServeFailure(sim, brew(0), 1, 'notReady');
});

test('拿着成茶给找不到、走路、点单、已上齐、离店中或已离店的客人均报 notWaiting', () => {
  const sim = openShop({
    serveSlots: 2,
    customers: [{ atMs: 0, kind: 'grandma', order: ['green'] }],
  });
  brewRound(sim, 'green', 'green');
  assertServeFailure(sim, counter(0), 777, 'notWaiting');
  assert.equal(sim.state.customers[0].phase, 'entering');
  assertServeFailure(sim, counter(0), 1, 'notWaiting');
  sim.tick(3100);
  assert.equal(sim.state.customers[0].phase, 'ordering');
  assertServeFailure(sim, counter(0), 1, 'notWaiting');
  sim.tick(700);
  assert.equal(sim.serve(counter(0), 1).ok, true);
  assert.equal(sim.state.customers[0].phase, 'happy');
  assertServeFailure(sim, counter(1), 1, 'notWaiting');
  sim.tick(1400);
  assert.equal(sim.state.customers[0].phase, 'leaving');
  assertServeFailure(sim, counter(1), 1, 'notWaiting');
  sim.tick(3200);
  assert.equal(sim.state.customers.length, 0);
  assertServeFailure(sim, counter(1), 1, 'notWaiting');
});

test('客人已经生气时，拿着他原先想喝的茶也报 notWaiting', () => {
  const sim = openShop({ customers: [{ atMs: 0, kind: 'worker', order: ['green'] }] });
  brewRound(sim, 'green');
  sim.tick(1800 + 700 + 50000 - 100);
  assert.equal(sim.state.customers[0].phase, 'angry');
  assertServeFailure(sim, counter(0), 1, 'notWaiting');
});

test('没点的茶、已经上过的单份茶都报 notWanted，发出对应客人和茶的事件', () => {
  const sim = openShop({ serveSlots: 3 });
  sim.tick(3900);
  brewRound(sim, 'chrysanthemum', 'green');
  brewRound(sim, 'green');
  assertServeFailure(sim, counter(0), 1, 'notWanted', [{ type: 'notWanted', id: 1, item: 'chrysanthemum' }]);
  assert.equal(sim.serve(counter(1), 1).ok, true);
  assertServeFailure(sim, counter(2), 1, 'notWanted', [{ type: 'notWanted', id: 1, item: 'green' }]);
});

test('上出餐台的茶后阻塞的茶当场补位，客人按实际顺序记已上，只有上齐时 complete 为真', () => {
  const sim = openShop();
  sim.tick(3900);
  brewRound(sim, 'red', 'green');
  const first = sim.serve(counter(0), 1);
  assert.equal(first.ok, true);
  assert.deepEqual(first.events.filter(e => e.type === 'served'), [
    { type: 'served', id: 1, item: 'red', from: counter(0), complete: false },
  ]);
  assert.deepEqual(first.events.filter(e => e.type === 'paid'), []);
  assert.deepEqual(first.events.filter(e => e.type === 'toCounter'), [{ type: 'toCounter', from: 1, to: 0, item: 'green' }]);
  assert.deepEqual(sim.state.customers[0].served, ['red']);
  assert.equal(sim.state.customers[0].phase, 'waiting');
  assert.deepEqual(sim.state.serve, ['green']);
  const second = sim.serve(counter(0), 1);
  assert.equal(second.ok, true);
  assert.deepEqual(second.events.filter(e => e.type === 'served'), [
    { type: 'served', id: 1, item: 'green', from: counter(0), complete: true },
  ]);
  assert.deepEqual(sim.state.serve, [null]);
  assert.deepEqual(sim.state.customers[0].served, ['red', 'green']);
  assert.equal(sim.state.customers[0].phase, 'happy');
});

test('出餐格的茶和堵在茶台的茶放一天仍能照价上菜，茶台的成茶可直接端走', () => {
  const sim = openShop();
  brewRound(sim, 'green', 'red');
  const before = structuredClone(sim.state.money);
  const events = sim.tick(24 * 60 * 60 * 1000);
  assert.deepEqual(events.filter(e => ['discarded', 'teaReady', 'toCounter', 'counterFull'].includes(e.type)), []);
  assert.deepEqual(sim.state.money, before);
  assert.deepEqual(sim.state.serve, ['green']);
  assert.deepEqual([sim.state.brew[1].phase, sim.state.brew[1].tea], ['ready', 'red']);
  const direct = sim.serve(brew(1), 1);
  assert.equal(direct.ok, true);
  assert.deepEqual(direct.events.filter(e => e.type === 'served'), [
    { type: 'served', id: 1, item: 'red', from: brew(1), complete: false },
  ]);
  assert.deepEqual([sim.state.brew[1].phase, sim.state.brew[1].tea], ['empty', null]);
  assert.deepEqual(sim.state.serve, ['green']);
  assert.equal(sim.serve(counter(0), 1).ok, true);
  assert.equal(sim.state.money.income, 22);
});

test('倒空茶台或空出餐格返回失败，状态和事件都不变', () => {
  const sim = openShop();
  for (const spot of [brew(0), counter(0)]) {
    const before = structuredClone(sim.state);
    assert.deepEqual(sim.discard(spot), { ok: false, events: [] });
    assert.deepEqual(sim.state, before);
  }
});

test('干茶叶、泡着的茶、堵住的成茶、出餐格的茶都能倒，报 discarded 且不扣已赚的钱', () => {
  const sim = openShop({ customers: [{ atMs: 0, kind: 'grandma', order: ['green'] }] });
  sim.tick(3900);
  brewRound(sim, 'green');
  assert.equal(sim.serve(counter(0), 1).ok, true);
  const earned = structuredClone(sim.state.money);
  assert.ok(earned.total > 0);
  function checkDiscard(spot: Spot, item: ItemId) {
    assert.deepEqual(sim.discard(spot), { ok: true, events: [{ type: 'discarded', from: spot, item }] });
    if (spot.at === 'brew') assert.deepEqual([sim.state.brew[spot.index].phase, sim.state.brew[spot.index].tea], ['empty', null]);
    else assert.equal(sim.state.serve[spot.index], null);
    assert.deepEqual(sim.state.money, earned);
  }
  sim.tapCanister('red');
  checkDiscard(brew(0), 'red');
  sim.tapCanister('green');
  sim.tapKettle();
  sim.tick(99);
  checkDiscard(brew(0), 'green');
  assert.deepEqual(sim.tick(1), []);
  brewRound(sim, 'chrysanthemum', 'red');
  checkDiscard(brew(1), 'red');
  checkDiscard(counter(0), 'chrysanthemum');
});
