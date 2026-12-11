import test from 'node:test';
import assert from 'node:assert/strict';
import { DaySim } from '../../src/game/rules/daySim.ts';
import type { CustomerPhase, DayEvent, DayPlan, PlannedCustomer } from '../../src/game/rules/types.ts';
import { makePlan } from './fixtures.ts';

// 小哥在 100 毫秒进门，最深的座位要走 1800 毫秒，坐好后再过 700 毫秒点单。
const worker: PlannedCustomer = { kind: 'worker', atMs: 100, order: ['green'] };
const waitingAt = 2600;

function openShop(options: Partial<DayPlan> = {}, relaxed = false) {
  const plan = makePlan({
    seats: 1, seatPreference: [0], seatDepth: [1], brewMs: 1,
    customers: [worker], ...options,
  });
  return new DaySim(plan, { relaxed });
}

function guest(sim: DaySim, id = 1) {
  const found = sim.state.customers.find(customer => customer.id === id);
  assert.ok(found, `第 ${id} 位客人应当在店里`);
  return found;
}

function checkPhase(sim: DaySim, phase: CustomerPhase, left: number, total: number) {
  const customer = guest(sim);
  assert.deepEqual([customer.phase, customer.phaseLeftMs, customer.phaseTotalMs], [phase, left, total]);
}

function checkPatience(sim: DaySim, remainingMs: number, cups: number, id = 1) {
  const customer = guest(sim, id);
  assert.equal(customer.cups, cups);
  assert.ok(Math.abs(customer.patience - remainingMs / 50000) < 1e-12,
    `小哥剩余耐心应为 ${remainingMs}/50000，实际比例为 ${customer.patience}`);
}

function eventsOf<T extends DayEvent['type']>(events: DayEvent[], type: T) {
  return events.filter((event): event is Extract<DayEvent, { type: T }> => event.type === type);
}

test('同刻到店按表排队，进门至少隔一秒，各自选偏好顺序里的第一个空座', () => {
  const sim = openShop({
    seats: 3, seatPreference: [2, 0, 1], seatDepth: [1, 0.5, 0.751],
    customers: [worker, { kind: 'grandma', atMs: 100, order: ['red'] },
      { kind: 'worker', atMs: 100, order: ['chrysanthemum'] }],
  });
  assert.equal(sim.state.waitingToArrive, 3);
  assert.deepEqual(sim.tick(99), []);
  // 1800 × (0.6 + 0.4 × 0.751) = 1620.72，四舍五入到 1621。
  for (const [id, kind, seat, walkMs] of [
    [1, 'worker', 2, 1621], [2, 'grandma', 0, 3200], [3, 'worker', 1, 1440],
  ] as const) {
    assert.deepEqual(eventsOf(sim.tick(1), 'customerArrive'), [{ type: 'customerArrive', id, kind, seat, walkMs }]);
    assert.equal(sim.state.waitingToArrive, 3 - id);
    if (id < 3) assert.deepEqual(eventsOf(sim.tick(999), 'customerArrive'), []);
  }
  assert.deepEqual([guest(sim, 1).order, guest(sim, 2).order, guest(sim, 3).order],
    [['green'], ['red'], ['chrysanthemum']]);
});

test('走进、想单、等茶、开心和走出都在规定的一毫秒转换，最后一位走完才打烊', () => {
  const sim = openShop();
  sim.tapCanister('green');
  sim.tapKettle();
  const events = sim.tick(100);
  assert.deepEqual(eventsOf(events, 'customerArrive'), [{ type: 'customerArrive', id: 1, kind: 'worker', seat: 0, walkMs: 1800 }]);
  checkPhase(sim, 'entering', 1800, 1800);
  sim.tick(1799);
  checkPhase(sim, 'entering', 1, 1800);
  checkPatience(sim, 50000, 5);
  assert.deepEqual(sim.tick(1), [{ type: 'customerSeated', id: 1 }]);
  checkPhase(sim, 'ordering', 700, 700);
  sim.tick(699);
  checkPhase(sim, 'ordering', 1, 700);
  assert.deepEqual(eventsOf(sim.tick(1), 'orderShown'), [{ type: 'orderShown', id: 1, order: ['green'] }]);
  checkPhase(sim, 'waiting', 0, 0);
  checkPatience(sim, 50000, 5);

  sim.tick(10001);
  const delivery = sim.serve({ at: 'serve', index: 0 }, 1);
  assert.equal(delivery.ok, true);
  assert.deepEqual(delivery.events.map(event => event.type), ['served', 'paid']);
  checkPhase(sim, 'happy', 1400, 1400);
  checkPatience(sim, 39999, 4);
  sim.tick(1399);
  checkPhase(sim, 'happy', 1, 1400);
  checkPatience(sim, 39999, 4);
  assert.deepEqual(sim.tick(1), [{ type: 'customerLeave', id: 1, angry: false, walkMs: 1800 }]);
  checkPhase(sim, 'leaving', 1800, 1800);
  sim.tick(1799);
  checkPhase(sim, 'leaving', 1, 1800);
  checkPatience(sim, 39999, 4);
  assert.equal(sim.finished, false);
  assert.deepEqual(sim.tick(1), [{ type: 'customerGone', id: 1, seat: 0 }]);
  assert.deepEqual(sim.state.customers, []);
  assert.equal(sim.finished, true);
});

test('座位从进门起一直占到完全走出，排队的下一位在同一毫秒进门', () => {
  const sim = openShop({ customers: [worker, { kind: 'grandma', atMs: 1200, order: ['red'] }] });
  sim.tapCanister('green');
  sim.tapKettle();
  assert.deepEqual(eventsOf(sim.tick(waitingAt), 'customerArrive').map(event => event.id), [1]);
  assert.equal(sim.serve({ at: 'serve', index: 0 }, 1).ok, true);
  assert.deepEqual(eventsOf(sim.tick(1400 + 1799), 'customerArrive'), []);
  assert.deepEqual([sim.state.waitingToArrive, sim.state.customers.length], [1, 1]);
  assert.deepEqual(sim.tick(1), [
    { type: 'customerGone', id: 1, seat: 0 },
    { type: 'customerArrive', id: 2, kind: 'grandma', seat: 0, walkMs: 3200 },
  ]);
  assert.equal(sim.finished, false);
});

test('空店只跳过超过两秒的空档，只拨到店时钟，一天实际经过的毫秒数不跳', () => {
  for (const atMs of [1999, 2000, 2001, 90000]) {
    const sim = openShop({ customers: [{ ...worker, atMs }] });
    const waitMs = Math.min(2000, atMs);
    assert.deepEqual(eventsOf(sim.tick(waitMs - 1), 'customerArrive'), []);
    assert.equal(sim.state.arrivalClockMs, atMs - 1);
    assert.equal(sim.state.nowMs, waitMs - 1);
    assert.deepEqual(eventsOf(sim.tick(1), 'customerArrive').map(event => event.id), [1]);
    assert.equal(sim.state.nowMs, waitMs);
    assert.equal(sim.state.arrivalClockMs, atMs);
  }
});

test('店里还有走路中的人就不拨钟，客人完全走出后才把下一个长空档缩到两秒', () => {
  const sim = openShop({ customers: [worker, { ...worker, atMs: 90000 }] });
  sim.tapCanister('green');
  sim.tapKettle();
  sim.tick(1899);
  assert.equal(sim.state.arrivalClockMs, 1899);
  sim.tick(waitingAt - 1899);
  assert.equal(sim.serve({ at: 'serve', index: 0 }, 1).ok, true);
  sim.tick(1400 + 1799);
  assert.equal(sim.state.arrivalClockMs, 5799);
  assert.deepEqual(eventsOf(sim.tick(1), 'customerGone').map(event => event.id), [1]);
  assert.equal(sim.finished, false);
  assert.deepEqual(sim.state.customers, []);
  assert.deepEqual(eventsOf(sim.tick(1999), 'customerArrive'), []);
  assert.deepEqual(eventsOf(sim.tick(1), 'customerArrive').map(event => event.id), [2]);
});

test('空店暂停到店时不拨钟，恢复后下一位仍需等两秒', () => {
  const sim = openShop({ customers: [{ ...worker, atMs: 90000 }] });
  sim.holdArrivals(true);
  assert.deepEqual(eventsOf(sim.tick(100000), 'customerArrive'), []);
  assert.equal(sim.state.arrivalClockMs, 0);
  assert.equal(sim.state.nowMs, 100000);
  assert.equal(sim.state.waitingToArrive, 1);
  sim.holdArrivals(false);
  assert.deepEqual(eventsOf(sim.tick(1999), 'customerArrive'), []);
  assert.deepEqual(eventsOf(sim.tick(1), 'customerArrive').map(event => event.id), [1]);
});

test('暂停到店时耐心照常减少，恢复后接着暂停前的时钟算到店时刻', () => {
  const sim = openShop({ seats: 2, seatPreference: [0, 1], seatDepth: [1, 1],
    customers: [worker, { ...worker, atMs: 4000 }] });
  sim.tick(waitingAt);
  sim.holdArrivals(true);
  const events = sim.tick(10000);
  assert.equal(sim.state.arrivalClockMs, waitingAt);
  assert.deepEqual(eventsOf(events, 'customerArrive'), []);
  checkPatience(sim, 40000, 4);
  sim.holdArrivals(false);
  assert.deepEqual(eventsOf(sim.tick(1399), 'customerArrive'), []);
  assert.deepEqual(eventsOf(sim.tick(1), 'customerArrive').map(event => event.id), [2]);
});

test('耐心杯数向上取整，每个整杯边界才换杯，零杯时生气且不付钱', () => {
  const sim = openShop();
  sim.tick(waitingAt);
  checkPatience(sim, 50000, 5);
  for (const cups of [4, 3, 2, 1, 0]) {
    const before = sim.tick(9999);
    checkPatience(sim, cups * 10000 + 1, cups + 1);
    assert.deepEqual(eventsOf(before, 'patience'), []);
    const boundary = sim.tick(1);
    checkPatience(sim, cups * 10000, cups);
    assert.deepEqual(eventsOf(boundary, 'patience'), [{ type: 'patience', id: 1, cups }]);
    assert.deepEqual(eventsOf(boundary, 'angry'), cups === 0 ? [{ type: 'angry', id: 1 }] : []);
  }
  checkPhase(sim, 'angry', 1200, 1200);
  assert.equal(sim.state.angryCount, 1);
  assert.deepEqual(sim.state.money, { income: 0, tips: 0, comboBonus: 0, total: 0 });
  assert.equal(sim.finished, false);
  sim.tick(1199);
  checkPhase(sim, 'angry', 1, 1200);
  assert.deepEqual(sim.tick(1), [{ type: 'customerLeave', id: 1, angry: true, walkMs: 1800 }]);
  checkPhase(sim, 'leaving', 1800, 1800);
  sim.tick(1799);
  assert.equal(sim.finished, false);
  assert.deepEqual(sim.tick(1), [{ type: 'customerGone', id: 1, seat: 0 }]);
  assert.deepEqual(sim.state.customers, []);
  assert.equal(sim.finished, true);
});

test('轻松模式逐毫秒按一半扣耐心，最低剩一毫秒，再久也不生气', () => {
  const sim = openShop({}, true);
  sim.tick(waitingAt);
  sim.tick(19999);
  checkPatience(sim, 40000.5, 5);
  assert.deepEqual(eventsOf(sim.tick(1), 'patience'), [{ type: 'patience', id: 1, cups: 4 }]);
  checkPatience(sim, 40000, 4);
  sim.tick(79998);
  checkPatience(sim, 1, 1);
  const events = sim.tick(200001);
  checkPatience(sim, 1, 1);
  checkPhase(sim, 'waiting', 0, 0);
  assert.deepEqual(eventsOf(events, 'angry'), []);
  assert.equal(sim.state.angryCount, 0);
  assert.equal(sim.finished, false);
});

test('上了一样没上齐回一杯并封顶，杯数回到三杯后再掉到两杯才会再报不耐烦', () => {
  const sim = openShop({ customers: [{ ...worker, order: ['green', 'red', 'chrysanthemum'] }] });
  sim.tapCanister('green');
  sim.tapCanister('red');
  sim.tapKettle();
  sim.tick(waitingAt + 500);
  const first = sim.serve({ at: 'serve', index: 0 }, 1);
  assert.equal(first.ok, true);
  checkPatience(sim, 50000, 5);
  const firstDrop = sim.tick(30000);
  assert.deepEqual(eventsOf(firstDrop, 'impatient'), [{ type: 'impatient', id: 1 }]);
  assert.deepEqual(eventsOf(sim.tick(500), 'impatient'), []);
  checkPatience(sim, 19500, 2);
  const second = sim.serve({ at: 'serve', index: 1 }, 1);
  assert.equal(second.ok, true);
  assert.deepEqual(eventsOf(second.events, 'patience'), [{ type: 'patience', id: 1, cups: 3 }]);
  checkPatience(sim, 29500, 3);
  assert.deepEqual(eventsOf(sim.tick(9499), 'impatient'), []);
  assert.deepEqual(eventsOf(sim.tick(1), 'impatient'), [{ type: 'impatient', id: 1 }]);
  assert.deepEqual(eventsOf(sim.tick(19999), 'impatient'), []);
});

test('从普通切轻松不补耐心，从轻松切普通给所有低耐心的等茶客人各补足一整杯', () => {
  const sim = openShop({ seats: 2, seatPreference: [0, 1], seatDepth: [1, 1],
    customers: [worker, { ...worker, atMs: 1100 }] });
  sim.tick(waitingAt + 42000);
  checkPatience(sim, 8000, 1, 1);
  checkPatience(sim, 9000, 1, 2);
  sim.setRelaxed(true);
  assert.equal(sim.state.relaxed, true);
  checkPatience(sim, 8000, 1, 1);
  checkPatience(sim, 9000, 1, 2);
  sim.tick(3);
  checkPatience(sim, 7998.5, 1, 1);
  checkPatience(sim, 8998.5, 1, 2);
  sim.setRelaxed(false);
  assert.equal(sim.state.relaxed, false);
  checkPatience(sim, 10000, 1, 1);
  checkPatience(sim, 10000, 1, 2);
  sim.tick(9999);
  checkPatience(sim, 1, 1, 1);
  checkPatience(sim, 1, 1, 2);
  assert.deepEqual(eventsOf(sim.tick(1), 'angry').map(event => event.id).sort(), [1, 2]);
});

test('从轻松切普通时，已经多于一杯的耐心按原量保留', () => {
  const sim = openShop({}, true);
  sim.tick(waitingAt + 30000);
  sim.setRelaxed(false);
  checkPatience(sim, 35000, 4);
  sim.tick(1000);
  checkPatience(sim, 34000, 4);
});

for (const relaxed of [false, true]) {
  test(`${relaxed ? '轻松' : '普通'}模式下教学客人一直等茶也保持满耐心`, () => {
    const sim = openShop({ customers: [{ ...worker, tutorial: true }] }, relaxed);
    sim.tick(waitingAt);
    assert.equal(guest(sim).tutorial, true);
    const events = sim.tick(200000);
    checkPatience(sim, 50000, 5);
    checkPhase(sim, 'waiting', 0, 0);
    assert.deepEqual(events, []);
    assert.equal(sim.finished, false);
  });
}
