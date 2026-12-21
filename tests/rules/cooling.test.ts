import test from 'node:test';
import assert from 'node:assert/strict';
import { DAY1, DAY2 } from '../../src/data/days.ts';
import { DaySim } from '../../src/game/rules/daySim.ts';
import type { DayEvent, DayPlan, Heat, ServeFailReason, Spot, TeaId } from '../../src/game/rules/types.ts';
import { makePlan } from './fixtures.ts';

const brew = (index: number): Spot => ({ at: 'brew', index });
const steam = (index: number): Spot => ({ at: 'steam', index });
const counter = (index: number): Spot => ({ at: 'serve', index });
const hot = { warmth: 1, cold: false };
const cold = { warmth: 0, cold: true };

// 默认让教学奶奶一直等着，时间走多久都不会打烊。只有 holdArrivals 才会暂停降温。
function openShop(overrides: Partial<DayPlan> = {}, relaxed = false) {
  const plan = makePlan({
    day: 2, seats: 1, seatPreference: [0], seatDepth: [1],
    autoToCounter: false, coolMs: 15000,
    steamers: [{ item: 'xiaolongbao', cookMs: 6000 }],
    ...overrides,
  });
  return new DaySim(plan, { relaxed });
}

function startTea(sim: DaySim, ...teas: TeaId[]) {
  for (const tea of teas) sim.tapCanister(tea);
  sim.tapKettle();
}

function cooled(events: DayEvent[]) {
  return events.filter(e => e.type === 'cooled');
}

// 只给 0 和 1 之间的比例留浮点舍入误差。满热、凉透和事件所在的毫秒都严格比较。
function checkWarm(heat: Heat, expected: number) {
  assert.equal(heat.cold, false);
  assert.ok(Math.abs(heat.warmth - expected) <= Number.EPSILON,
    `热度比例应为 ${expected}，实际为 ${heat.warmth}`);
}

function checkFullHeat(sim: DaySim) {
  const { brew, steam, serve, heat } = sim.state;
  assert.deepEqual(heat, {
    brew: brew.map(() => hot), steam: steam.map(() => hot), serve: serve.map(() => hot),
  });
}

test('第 1 天不写 coolMs，第 2 天做好 15000 毫秒后凉', () => {
  assert.equal('coolMs' in DAY1, false);
  assert.equal(DAY2.coolMs, 15000);
});

test('不写 coolMs 时三处的东西放十分钟仍能照常上菜，所有位子的热度始终是满的', () => {
  const sim = new DaySim(makePlan({
    day: 2, autoToCounter: false, steamers: [{ item: 'xiaolongbao', cookMs: 6000 }],
    customers: [{ atMs: 0, kind: 'grandma', order: ['green', 'red', 'xiaolongbao'], tutorial: true }],
  }), { relaxed: false });
  checkFullHeat(sim);
  startTea(sim, 'green', 'red');
  sim.tapSteamer(0);
  assert.deepEqual(cooled(sim.tick(6000)), []);
  assert.deepEqual(sim.moveToCounter(1), {
    ok: true, events: [{ type: 'toCounter', from: 1, to: 0, item: 'red' }],
  });
  checkFullHeat(sim);
  assert.deepEqual(sim.tick(10 * 60 * 1000), []);
  checkFullHeat(sim);
  for (const spot of [brew(0), counter(0), steam(0)]) {
    const result = sim.serve(spot, 1);
    assert.equal(result.ok, true);
    assert.deepEqual(cooled(result.events), []);
    checkFullHeat(sim);
  }
  assert.equal(sim.state.servedCount, 1);
});

test('空位、茶叶、正在泡的茶和正在蒸的点心都不降温，即使已过 coolMs', () => {
  const sim = openShop({
    coolMs: 1000, brewSpots: 3,
    steamers: [{ item: 'xiaolongbao', cookMs: 6000 }, { item: 'osmanthus', cookMs: 5000 }],
  });
  checkFullHeat(sim);
  startTea(sim, 'green');
  sim.tapCanister('red');
  sim.tapSteamer(0);
  for (const ms of [999, 1, 1999]) {
    assert.deepEqual(cooled(sim.tick(ms)), []);
    assert.deepEqual(sim.state.brew.map(s => s.phase), ['brewing', 'leaves', 'empty']);
    assert.deepEqual(sim.state.steam.map(s => s.phase), ['steaming', 'idle']);
    checkFullHeat(sim);
  }
});

test('茶在 3000 泡好，10500 还剩一半热度，17999 仍热，18000 正好凉且只报一次', () => {
  const sim = openShop();
  startTea(sim, 'chrysanthemum');
  assert.deepEqual(sim.tick(2999), []);
  assert.deepEqual(sim.tick(1), [{ type: 'teaReady', slot: 0, tea: 'chrysanthemum' }]);
  assert.deepEqual(sim.state.heat.brew[0], hot);
  assert.deepEqual(cooled(sim.tick(7500)), []);
  assert.deepEqual(sim.state.heat.brew[0], { warmth: 0.5, cold: false });
  assert.deepEqual(sim.tick(7499), []);
  checkWarm(sim.state.heat.brew[0], 1 / 15000);
  assert.deepEqual(sim.tick(1), [{ type: 'cooled', at: brew(0), item: 'chrysanthemum' }]);
  assert.deepEqual(sim.state.heat.brew[0], cold);
  assert.deepEqual(sim.tick(60000), []);
  assert.equal(sim.state.brew[0].phase, 'ready');
  assert.deepEqual(sim.moveToCounter(0), {
    ok: true, events: [{ type: 'toCounter', from: 0, to: 0, item: 'chrysanthemum' }],
  });
  assert.deepEqual(sim.state.heat.brew[0], hot);
  assert.deepEqual(sim.state.heat.serve[0], cold);
  assert.deepEqual(sim.tick(60000), []);
  assert.equal(sim.state.serve[0], 'chrysanthemum');
  assert.deepEqual(sim.state.heat.serve[0], cold);
});

test('双层从蒸好起一起降温，笼里只报一次凉，凉了也要逐笼取完才能再蒸', () => {
  const sim = openShop({ steamLayers: 2 });
  sim.tapSteamer(0);
  sim.tapSteamer(0);
  assert.deepEqual(cooled(sim.tick(5999)), []);
  assert.deepEqual(sim.tick(1), [{ type: 'steamReady', steamer: 0, item: 'xiaolongbao', count: 2 }]);
  assert.deepEqual(sim.state.heat.steam, [hot]);
  assert.deepEqual(sim.tick(14999), []);
  checkWarm(sim.state.heat.steam[0], 1 / 15000);
  assert.deepEqual(sim.tick(1), [{ type: 'cooled', at: steam(0), item: 'xiaolongbao' }]);
  assert.deepEqual(sim.state.heat.steam, [cold]);
  assert.equal(sim.state.steam[0].count, 2);
  for (const to of [0, 1]) {
    assert.deepEqual(sim.tapSteamer(0), {
      ok: true, events: [{ type: 'steamToCounter', steamer: 0, to, item: 'xiaolongbao' }],
    });
    const slot = sim.state.steam[0];
    assert.deepEqual([slot.phase, slot.count], to === 0 ? ['ready', 1] : ['idle', 0]);
    assert.deepEqual(sim.state.heat.steam, [to === 0 ? cold : hot]);
    assert.deepEqual(sim.state.heat.serve[to], cold);
    assert.deepEqual(sim.tick(15000), []);
  }
  assert.deepEqual(sim.state.heat.serve, [cold, cold, hot]);
  assert.deepEqual(sim.tapSteamer(0), {
    ok: true, events: [{ type: 'steamStart', steamer: 0, item: 'xiaolongbao' }],
  });
});

test('双层分开后同刻在两处报凉，同刻腾出的座位等这一轮报完凉才迎客', () => {
  const sim = openShop({
    steamLayers: 2, coolMs: 4000,
    customers: [
      { atMs: 0, kind: 'worker', order: ['green'] },
      { atMs: 1000, kind: 'worker', order: ['xiaolongbao'] },
    ],
  });
  sim.tapSteamer(0);
  sim.tapSteamer(0);
  startTea(sim, 'green');
  // 两笼在 6000 + 4000 变凉。第一位在 6800 上齐，6800 + 1400 + 1800 正好走完。
  assert.deepEqual(cooled(sim.tick(6800)), []);
  assert.equal(sim.tapSteamer(0).ok, true);
  assert.equal(sim.serve(brew(0), 1).ok, true);
  assert.deepEqual(sim.tick(3199), [{ type: 'customerLeave', id: 1, angry: false, walkMs: 1800 }]);
  checkWarm(sim.state.heat.steam[0], 1 / 4000);
  checkWarm(sim.state.heat.serve[0], 1 / 4000);
  assert.deepEqual(sim.tick(1), [
    { type: 'customerGone', id: 1, seat: 0 },
    { type: 'cooled', at: steam(0), item: 'xiaolongbao' },
    { type: 'cooled', at: counter(0), item: 'xiaolongbao' },
    { type: 'customerArrive', id: 2, kind: 'worker', seat: 0, walkMs: 1800 },
  ]);
  assert.deepEqual(sim.state.heat.steam[0], cold);
  assert.deepEqual(sim.state.heat.serve[0], cold);
});

test('先放点心再放茶，热度跟着走，仍在 18000、21000 按各自所在的出餐格报凉', () => {
  const sim = openShop();
  startTea(sim, 'red');
  sim.tapSteamer(0);
  assert.deepEqual(cooled(sim.tick(9000)), []);
  const tea = structuredClone(sim.state.heat.brew[0]);
  const snack = structuredClone(sim.state.heat.steam[0]);
  checkWarm(tea, 9000 / 15000);
  checkWarm(snack, 12000 / 15000);
  assert.deepEqual(sim.tapSteamer(0).events, [{ type: 'steamToCounter', steamer: 0, to: 0, item: 'xiaolongbao' }]);
  assert.deepEqual(sim.moveToCounter(0).events, [{ type: 'toCounter', from: 0, to: 1, item: 'red' }]);
  assert.deepEqual(sim.state.heat, { brew: [hot, hot], steam: [hot], serve: [snack, tea, hot] });
  assert.deepEqual(sim.tick(8999), []);
  assert.deepEqual(sim.tick(1), [{ type: 'cooled', at: counter(1), item: 'red' }]);
  checkWarm(sim.state.heat.serve[0], 3000 / 15000);
  assert.deepEqual(sim.state.heat.serve.slice(1), [cold, hot]);
  assert.deepEqual(sim.tick(2999), []);
  assert.deepEqual(sim.tick(1), [{ type: 'cooled', at: counter(0), item: 'xiaolongbao' }]);
  assert.deepEqual(sim.state.heat.serve, [cold, cold, hot]);
  assert.deepEqual(sim.tick(30000), []);
});

test('出餐台满时等着的茶和点心，小伙计补位时带走剩余热度，变凉时刻不推迟', () => {
  const sim = openShop({ autoToCounter: true, serveSlots: 1 });
  startTea(sim, 'green', 'red');
  sim.tapSteamer(0);
  assert.deepEqual(cooled(sim.tick(9000)), []);
  assert.deepEqual(sim.state.serve, ['green']);
  assert.deepEqual(sim.discard(counter(0)).events, [
    { type: 'discarded', from: counter(0), item: 'green' },
    { type: 'toCounter', from: 1, to: 0, item: 'red' },
  ]);
  checkWarm(sim.state.heat.serve[0], 9000 / 15000);
  assert.deepEqual(sim.tick(8999), []);
  assert.deepEqual(sim.tick(1), [{ type: 'cooled', at: counter(0), item: 'red' }]);
  assert.deepEqual(sim.discard(counter(0)).events, [
    { type: 'discarded', from: counter(0), item: 'red' },
    { type: 'steamToCounter', steamer: 0, to: 0, item: 'xiaolongbao' },
  ]);
  checkWarm(sim.state.heat.serve[0], 3000 / 15000);
  assert.deepEqual(sim.tick(2999), []);
  assert.deepEqual(sim.tick(1), [{ type: 'cooled', at: counter(0), item: 'xiaolongbao' }]);
  assert.deepEqual(sim.state.heat.serve, [cold]);
});

test('同一毫秒一起凉，先茶台再蒸笼再出餐台，每处按编号从小到大各报一次', () => {
  const sim = openShop({
    brewSpots: 4, steamers: [{ item: 'xiaolongbao', cookMs: 3000 }, { item: 'osmanthus', cookMs: 3000 }],
  });
  sim.tapSteamer(1);
  sim.tapSteamer(0);
  startTea(sim, 'green', 'red', 'chrysanthemum', 'green');
  assert.deepEqual(cooled(sim.tick(3000)), []);
  sim.moveToCounter(3);
  sim.moveToCounter(1);
  assert.deepEqual(cooled(sim.tick(14999)), []);
  assert.deepEqual(sim.tick(1), [
    { type: 'cooled', at: brew(0), item: 'green' },
    { type: 'cooled', at: brew(2), item: 'chrysanthemum' },
    { type: 'cooled', at: steam(0), item: 'xiaolongbao' },
    { type: 'cooled', at: steam(1), item: 'osmanthus' },
    { type: 'cooled', at: counter(0), item: 'green' },
    { type: 'cooled', at: counter(1), item: 'red' },
  ]);
  assert.deepEqual(sim.state.heat, {
    brew: [cold, hot, cold, hot], steam: [cold, cold], serve: [cold, cold, hot],
  });
  assert.deepEqual(sim.tick(30000), []);
});

test('轻松模式下 3000 泡好的茶到 33000 才凉，最后半毫秒热度也会减完', () => {
  const sim = openShop({}, true);
  startTea(sim, 'green');
  assert.deepEqual(cooled(sim.tick(18000)), []);
  assert.deepEqual(sim.state.heat.brew[0], { warmth: 0.5, cold: false });
  assert.deepEqual(sim.tick(14999), []);
  checkWarm(sim.state.heat.brew[0], 0.5 / 15000);
  assert.deepEqual(sim.tick(1), [{ type: 'cooled', at: brew(0), item: 'green' }]);
  assert.equal(sim.state.nowMs, 33000);
  assert.deepEqual(sim.state.heat.brew[0], cold);
});

test('普通转轻松，先用掉 5000，剩下 10000 再过 20000 毫秒才凉', () => {
  const sim = openShop();
  startTea(sim, 'green');
  assert.deepEqual(cooled(sim.tick(8000)), []);
  assert.deepEqual(sim.setRelaxed(true), []);
  checkWarm(sim.state.heat.brew[0], 10000 / 15000);
  assert.deepEqual(sim.tick(19999), []);
  checkWarm(sim.state.heat.brew[0], 0.5 / 15000);
  assert.deepEqual(sim.tick(1), [{ type: 'cooled', at: brew(0), item: 'green' }]);
  assert.equal(sim.state.nowMs, 28000);
  assert.deepEqual(sim.state.heat.brew[0], cold);
});

test('轻松转普通，保留半毫秒热度，不补热，最后十次 0.1 毫秒凑整才凉', () => {
  const sim = openShop({}, true);
  startTea(sim, 'red');
  // 30001 时已经放了 27001 毫秒，剩 15000 - 27001 / 2 = 1499.5，普通模式要再走 1500 整毫秒。
  assert.deepEqual(cooled(sim.tick(30001)), []);
  assert.deepEqual(sim.setRelaxed(false), []);
  checkWarm(sim.state.heat.brew[0], 1499.5 / 15000);
  assert.deepEqual(sim.tick(1499), []);
  for (let i = 0; i < 9; i++) assert.deepEqual(sim.tick(0.1), []);
  assert.equal(sim.state.nowMs, 31500);
  checkWarm(sim.state.heat.brew[0], 0.5 / 15000);
  assert.deepEqual(sim.tick(0.1), [{ type: 'cooled', at: brew(0), item: 'red' }]);
  assert.equal(sim.state.nowMs, 31501);
  assert.deepEqual(sim.state.heat.brew[0], cold);
});

test('coolMs 为 0，泡好那一毫秒的同一次返回里 teaReady 后紧跟 cooled', () => {
  const sim = openShop({ coolMs: 0 });
  startTea(sim, 'green');
  assert.deepEqual(sim.tick(2999), []);
  checkFullHeat(sim);
  assert.deepEqual(sim.tick(1), [
    { type: 'teaReady', slot: 0, tea: 'green' },
    { type: 'cooled', at: brew(0), item: 'green' },
  ]);
  assert.deepEqual(sim.state.heat.brew[0], cold);
  assert.deepEqual(cooled(sim.tick(15000)), []);
});

test('同刻先到店、亮单、生气、泡好、蒸好，再按原位报凉，最后小伙计照样端走凉茶和凉点心', () => {
  const sim = openShop({
    seats: 3, seatPreference: [0, 1, 2], seatDepth: [1, 1, 1],
    coolMs: 0, autoToCounter: true,
    customers: [
      { atMs: 0, kind: 'worker', order: ['green'] },
      { atMs: 50000, kind: 'worker', order: ['red'] },
      { atMs: 52500, kind: 'grandma', order: ['xiaolongbao'] },
    ],
  });
  // 小哥走 1800、想 700，第一位在 2500 + 50000 生气，第二位在 50000 + 2500 亮单。
  sim.tick(46500);
  sim.tapSteamer(0);
  sim.tick(3000);
  startTea(sim, 'red');
  assert.deepEqual(cooled(sim.tick(2999)), []);
  assert.deepEqual(sim.tick(1).filter(e => e.type !== 'patience'), [
    { type: 'customerArrive', id: 3, kind: 'grandma', seat: 2, walkMs: 3200 },
    { type: 'orderShown', id: 2, order: ['red'] },
    { type: 'angry', id: 1 },
    { type: 'teaReady', slot: 0, tea: 'red' },
    { type: 'steamReady', steamer: 0, item: 'xiaolongbao', count: 1 },
    { type: 'cooled', at: brew(0), item: 'red' },
    { type: 'cooled', at: steam(0), item: 'xiaolongbao' },
    { type: 'toCounter', from: 0, to: 0, item: 'red' },
    { type: 'steamToCounter', steamer: 0, to: 1, item: 'xiaolongbao' },
  ]);
  assert.deepEqual(sim.state.heat, { brew: [hot, hot], steam: [hot], serve: [cold, cold, hot] });
  assert.deepEqual(cooled(sim.tick(15000)), []);
});

test('暂停到店时茶保持半热，新蒸好的点心保持满热，耐心照减，放开后各自接着算', () => {
  const sim = openShop({
    coolMs: 4000, seats: 2, seatPreference: [0, 1], seatDepth: [1, 1],
    customers: [
      { atMs: 0, kind: 'worker', order: ['green'] },
      { atMs: 6000, kind: 'grandma', order: ['red'] },
    ],
  });
  startTea(sim, 'green', 'red');
  sim.tapSteamer(0);
  assert.deepEqual(cooled(sim.tick(5000)), []);
  sim.moveToCounter(1);
  const half = { warmth: 0.5, cold: false };
  const held = { brew: [half, hot], steam: [hot], serve: [half, hot, hot] };
  assert.deepEqual(sim.state.heat, held);
  sim.holdArrivals(true);
  const events = sim.tick(10000);
  assert.deepEqual(events.filter(e => e.type !== 'patience'), [
    { type: 'steamReady', steamer: 0, item: 'xiaolongbao', count: 1 },
  ]);
  assert.deepEqual([sim.state.nowMs, sim.state.arrivalClockMs], [15000, 5000]);
  assert.deepEqual(sim.state.heat, held);
  // 小哥 2500 开始等，15000 时已等 12500 毫秒。
  assert.deepEqual(sim.state.customers.map(c => [c.patience, c.cups]), [[37500 / 50000, 4]]);
  sim.holdArrivals(false);
  assert.deepEqual(sim.tick(999), []);
  assert.deepEqual(sim.tick(1), [{ type: 'customerArrive', id: 2, kind: 'grandma', seat: 1, walkMs: 3200 }]);
  assert.deepEqual(sim.tick(999), []);
  assert.deepEqual(sim.tick(1), [
    { type: 'cooled', at: brew(0), item: 'green' },
    { type: 'cooled', at: counter(0), item: 'red' },
  ]);
  assert.deepEqual(sim.state.heat.steam, [half]);
  assert.deepEqual(sim.tick(1999), []);
  assert.deepEqual(sim.tick(1), [{ type: 'cooled', at: steam(0), item: 'xiaolongbao' }]);
});

test('暂停降温期间，已到点等座的客人照样进门，差一毫秒才到的不计入门外人数', () => {
  const sim = openShop({
    coolMs: 1000,
    customers: [
      { atMs: 0, kind: 'worker', order: ['green'] },
      { atMs: 1000, kind: 'worker', order: ['red'] },
      { atMs: 3001, kind: 'worker', order: ['red'] },
    ],
  });
  startTea(sim, 'green', 'red');
  sim.tick(3000);
  assert.equal(sim.serve(brew(0), 1).ok, true);
  assert.equal(sim.state.outside, 1);
  sim.holdArrivals(true);
  assert.deepEqual(sim.tick(3200), [
    { type: 'customerLeave', id: 1, angry: false, walkMs: 1800 },
    { type: 'customerGone', id: 1, seat: 0 },
    { type: 'customerArrive', id: 2, kind: 'worker', seat: 0, walkMs: 1800 },
  ]);
  assert.deepEqual([sim.state.arrivalClockMs, sim.state.outside, sim.state.waitingToArrive], [3000, 0, 1]);
  assert.deepEqual(sim.state.heat.brew[1], hot);
  sim.holdArrivals(false);
  sim.tick(1);
  assert.equal(sim.state.outside, 1);
  assert.deepEqual(sim.tick(998), []);
  assert.deepEqual(sim.tick(1), [{ type: 'cooled', at: brew(1), item: 'red' }]);
});

function reject(sim: DaySim, from: Spot, id: number, reason: ServeFailReason, events: DayEvent[] = []) {
  const before = structuredClone(sim.state);
  assert.deepEqual(sim.serve(from, id), { ok: false, reason, events });
  assert.deepEqual(sim.state, before);
}

test('上菜先查空位和没做好，再查客人在等、东西没凉，最后才查点单', () => {
  const sim = openShop({ brewMs: 500, coolMs: 1000 });
  startTea(sim, 'red');
  assert.equal(sim.state.customers[0].phase, 'entering');
  reject(sim, counter(0), 1, 'empty');
  reject(sim, brew(0), 1, 'notReady');
  sim.tick(1500);
  assert.deepEqual(sim.state.heat.brew[0], cold);
  assert.equal(sim.state.customers[0].phase, 'entering');
  reject(sim, brew(0), 1, 'notWaiting');
  sim.tick(2400);
  assert.equal(sim.state.customers[0].phase, 'waiting');
  assert.deepEqual(sim.state.customers[0].order, ['green']);
  reject(sim, brew(0), 1, 'cold');
  startTea(sim, 'red');
  sim.tick(500);
  reject(sim, brew(1), 1, 'notWanted', [{ type: 'notWanted', id: 1, item: 'red' }]);
});

test('变凉前一毫秒还能上菜，端走后不再报凉，正好到点再端就报 cold', () => {
  for (const ms of [17999, 18000]) {
    const sim = openShop();
    startTea(sim, 'green');
    const events = cooled(sim.tick(ms));
    if (ms === 17999) {
      assert.deepEqual(events, []);
      assert.equal(sim.serve(brew(0), 1).ok, true);
      assert.deepEqual(sim.state.heat.brew[0], hot);
      assert.deepEqual(sim.tick(1), []);
    } else {
      assert.deepEqual(events, [{ type: 'cooled', at: brew(0), item: 'green' }]);
      reject(sim, brew(0), 1, 'cold');
    }
  }
});

// 第一单已收 20 文，第二单只上过绿茶。剩下三样都是客人还要、但已经凉了的。
function coldOrder() {
  const sim = openShop({
    brewSpots: 3, seats: 2, seatPreference: [0, 1], seatDepth: [1, 1],
    customers: [
      { atMs: 0, kind: 'worker', order: ['green'] },
      { atMs: 1000, kind: 'worker', order: ['green', 'red', 'chrysanthemum', 'xiaolongbao'] },
    ],
  });
  startTea(sim, 'red', 'chrysanthemum', 'green');
  sim.tapSteamer(0);
  sim.tick(3000);
  assert.equal(sim.serve(brew(2), 1).ok, true);
  assert.equal(sim.moveToCounter(1).ok, true);
  startTea(sim, 'green');
  sim.tick(3000);
  assert.equal(sim.serve(brew(1), 2).ok, true);
  sim.tick(15000);
  assert.equal(sim.state.money.total, 20);
  assert.deepEqual(sim.state.heat, { brew: [cold, hot, hot], steam: [cold], serve: [cold, hot, hot] });
  return sim;
}

test('从泡茶位、出餐台、蒸笼端凉的都报 cold，没有事件，已上、耐心、钱和各处东西全不变', () => {
  const sim = coldOrder();
  const guest = sim.state.customers[0];
  assert.deepEqual([guest.id, guest.phase, guest.served, guest.patience], [2, 'waiting', ['green'], 35000 / 50000]);
  for (const spot of [brew(0), counter(0), steam(0)]) reject(sim, spot, 2, 'cold');
});

test('三处凉掉的都能倒，清空后热度复原、不扣钱，原位马上重泡同种茶会重新计时', () => {
  const sim = coldOrder();
  const earned = structuredClone(sim.state.money);
  for (const [from, item] of [[brew(0), 'red'], [counter(0), 'chrysanthemum'], [steam(0), 'xiaolongbao']] as const) {
    assert.deepEqual(sim.discard(from), { ok: true, events: [{ type: 'discarded', from, item }] });
    assert.deepEqual(sim.state.heat[from.at][from.index], hot);
    assert.deepEqual(sim.state.money, earned);
  }
  assert.deepEqual([sim.state.brew[0].phase, sim.state.serve[0], sim.state.steam[0].phase], ['empty', null, 'idle']);
  startTea(sim, 'red');
  assert.equal(sim.state.brew[0].phase, 'brewing');
  assert.deepEqual(sim.tick(3000), [{ type: 'teaReady', slot: 0, tea: 'red' }]);
  assert.deepEqual(sim.state.heat.brew[0], hot);
  assert.deepEqual(cooled(sim.tick(14999)), []);
  checkWarm(sim.state.heat.brew[0], 1 / 15000);
  assert.deepEqual(sim.tick(1), [{ type: 'cooled', at: brew(0), item: 'red' }]);
});

// 第 9 节：每十秒上一次小笼包。茶和桂花糕在两次操作之间凉掉，变凉时刻不对齐 16 或 10 毫秒。
function play(step: number, relaxed: boolean) {
  const sim = openShop({
    autoToCounter: true, coolMs: 3001, queueSpots: 1,
    steamers: [{ item: 'xiaolongbao', cookMs: 7000 }, { item: 'osmanthus', cookMs: 3500 }],
    customers: [
      { atMs: 0, kind: 'worker', order: ['xiaolongbao'] },
      { atMs: 1000, kind: 'worker', order: ['xiaolongbao'] },
    ],
  }, relaxed);
  const events: DayEvent[] = [];
  const checkpoints = [];
  function advance(ms: number) {
    for (let left = ms; left > 0; left -= step) events.push(...sim.tick(Math.min(left, step)));
    checkpoints.push(structuredClone(sim.state));
  }
  events.push(...sim.tapCanister('green'), ...sim.tapKettle(), ...sim.tapSteamer(1).events);
  for (const id of [1, 2]) {
    events.push(...sim.tapSteamer(0).events);
    advance(10000);
    assert.deepEqual(sim.state.heat.serve.slice(0, 2), [cold, cold]);
    checkWarm(sim.state.heat.serve[2], (relaxed ? 1501 : 1) / 3001);
    const delivery = sim.serve(counter(2), id);
    assert.equal(delivery.ok, true);
    events.push(...delivery.events);
  }
  advance(3200);
  assert.deepEqual(cooled(events), [
    { type: 'cooled', at: counter(0), item: 'green' },
    { type: 'cooled', at: counter(1), item: 'osmanthus' },
  ]);
  assert.equal(sim.finished, true);
  // 第二位 1720 站好，13200 去坐，14980 开等。普通模式耗掉 5740 + 5020，有 4 杯；轻松有 5 杯。
  assert.equal(sim.result().total, relaxed ? 26 + 26 + 2 : 26 + 24);
  const compared: DayEvent['type'][] = [
    'customerArrive', 'orderShown', 'teaReady', 'toCounter', 'paid', 'customerLeave', 'customerGone',
    'customerQueue', 'customerQueued', 'customerSeat', 'steamStart', 'steamReady', 'steamToCounter', 'cooled',
  ];
  return { events: events.filter(e => compared.includes(e.type)), checkpoints, result: sim.result() };
}

for (const relaxed of [false, true]) {
  test(`${relaxed ? '轻松' : '普通'}模式下整段十秒和分成 16、10 毫秒的变凉等事件、状态、结算相同`, () => {
    const expected = play(10000, relaxed);
    for (const step of [16, 10]) assert.deepEqual(play(step, relaxed), expected);
  });
}
