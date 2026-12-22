// 第二章的陶壶、案板、不会凉的糖藕、淋蜜（docs/rules.md 12.1～12.3）。
// 期望值都从规则推出来，不看 daySim.ts 里第二章的写法。
import test from 'node:test';
import assert from 'node:assert/strict';
import { CH2_CATALOG } from '../../src/data/ch2/catalog.ts';
import { DaySim } from '../../src/game/rules/daySim.ts';
import { effectivePlan } from '../../src/game/rules/upgrades.ts';
import type { DayEvent, DayPlan, DrizzleFailReason, Spot } from '../../src/game/rules/types.ts';
import { makePlan } from './fixtures.ts';

const brew = (index: number): Spot => ({ at: 'brew', index });
const steam = (index: number): Spot => ({ at: 'steam', index });
const counter = (index: number): Spot => ({ at: 'serve', index });
const POT: Spot = { at: 'pot', index: 0 };
const BOARD: Spot = { at: 'board', index: 0 };
const HOT = { warmth: 1, cold: false };
const COLD = { warmth: 0, cold: true };
const POT_PLAN = { item: 'gingerTea', cookMs: 9000, bowls: 3 } as const;

function kitchenPlan(overrides: Partial<DayPlan> = {}): DayPlan {
  return makePlan({
    day: 7, seats: 1, seatPreference: [0], seatDepth: [1],
    autoToCounter: false, coolMs: 15000, honey: true,
    // 桂花糕蒸笼是为了和第一章的淋蜜对照着测
    steamers: [{ item: 'dingsheng', cookMs: 8000 }, { item: 'osmanthus', cookMs: 5000 }],
    pot: { ...POT_PLAN }, board: { item: 'lotus' },
    customers: [{ kind: 'grandma', atMs: 0, order: ['green'], tutorial: true }],
    ...overrides,
  });
}

/** 开门走到 4000 毫秒：教学奶奶 3900 已经亮单、一直等着，之后的事件里不会再有客人的 */
function openKitchen(overrides: Partial<DayPlan> = {}, relaxed = false) {
  const sim = new DaySim(kitchenPlan(overrides), { relaxed, catalog: CH2_CATALOG });
  sim.tick(4000);
  assert.equal(sim.state.customers[0].phase, 'waiting');
  return sim;
}

function boilPot(sim: DaySim) {
  assert.equal(sim.tapPot().ok, true);
  assert.deepEqual(sim.tick(9000), [{ type: 'potReady', item: 'gingerTea', bowls: 3 }]);
}

function fillCounterWithLotus(sim: DaySim) {
  while (sim.state.serve.includes(null)) assert.equal(sim.tapBoard().ok, true);
}

/** 做了这件事以后状态一点没变 */
function unchanged<T>(sim: DaySim, act: () => T, expected: T, message?: string) {
  const before = structuredClone(sim.state);
  assert.deepEqual(act(), expected, message);
  assert.deepEqual(sim.state, before, message);
}

const types = (events: DayEvent[]) => events.map((e) => e.type);

test('12.1 第二章新加的五样东西、三种客人的数；第一章的价钱和客人原样带着', () => {
  const { smokedBean, gingerTea, dingsheng, lotus, lotusHoney, red } = CH2_CATALOG.items;
  assert.deepEqual({ smokedBean, gingerTea, dingsheng, lotus, lotusHoney, red }, {
    smokedBean: { name: '熏豆茶', price: 14 },
    gingerTea: { name: '姜枣茶', price: 16 },
    dingsheng: { name: '定胜糕', price: 16 },
    lotus: { name: '桂花糖藕', price: 16, neverCools: true },
    lotusHoney: { name: '桂花糖藕·淋蜜', price: 20, neverCools: true },
    red: { name: '红茶', price: 12 },
  });
  const { porter, painter, boatman, grandma } = CH2_CATALOG.kinds;
  assert.deepEqual({ porter, painter, boatman, grandma }, {
    porter: { name: '挑担大叔', patienceMs: 40000, tipPerCup: 3, walkBaseMs: 1600 },
    painter: { name: '画画姑娘', patienceMs: 70000, tipPerCup: 2, walkBaseMs: 2400 },
    boatman: { name: '船伯', patienceMs: 75000, tipPerCup: 1, walkBaseMs: 3200 },
    grandma: { name: '街坊奶奶', patienceMs: 75000, tipPerCup: 1, walkBaseMs: 3200 },
  });
});

// ---------------- 陶壶 ----------------

test('点空壶开始煮，煮着再点只报 potBusy、不重新计时，正好 9000 毫秒煮好三碗', () => {
  const sim = openKitchen();
  const idle = sim.state.pot;
  assert.deepEqual([idle?.phase, idle?.item, idle?.bowls], ['idle', 'gingerTea', 0]);
  assert.deepEqual(sim.tapPot(), { ok: true, events: [{ type: 'potStart', item: 'gingerTea' }] });
  assert.deepEqual([sim.state.pot?.phase, sim.state.pot?.elapsedMs, sim.state.pot?.bowls], ['cooking', 0, 0]);
  assert.deepEqual(sim.tick(5000), []);
  assert.equal(sim.state.pot?.elapsedMs, 5000);
  unchanged(sim, () => sim.tapPot(), { ok: false, events: [{ type: 'potBusy' }] });
  assert.deepEqual(sim.tick(3999), []);
  assert.equal(sim.state.pot?.phase, 'cooking');
  assert.deepEqual(sim.tick(1), [{ type: 'potReady', item: 'gingerTea', bowls: 3 }]);
  const ready = sim.state.pot;
  assert.deepEqual([ready?.phase, ready?.item, ready?.bowls, ready?.readyAtMs], ['ready', 'gingerTea', 3, 13000]);
});

test('煮多久、一壶几碗照 plan.pot 的数', () => {
  const sim = openKitchen({ pot: { item: 'gingerTea', cookMs: 1234, bowls: 2 } });
  sim.tapPot();
  assert.deepEqual(sim.tick(1233), []);
  assert.deepEqual(sim.tick(1), [{ type: 'potReady', item: 'gingerTea', bowls: 2 }]);
  assert.deepEqual(sim.tapPot().events, [{ type: 'potToCounter', to: 0, item: 'gingerTea', left: 1 }]);
  assert.deepEqual(sim.tapPot().events, [{ type: 'potToCounter', to: 1, item: 'gingerTea', left: 0 }]);
  assert.equal(sim.state.pot?.phase, 'idle');
});

test('一下倒一碗到编号最小的空格，倒完最后一碗才回到空壶，再点是煮下一壶', () => {
  const sim = openKitchen();
  boilPot(sim);
  assert.deepEqual(sim.tapPot(), { ok: true, events: [{ type: 'potToCounter', to: 0, item: 'gingerTea', left: 2 }] });
  assert.deepEqual(sim.tapPot(), { ok: true, events: [{ type: 'potToCounter', to: 1, item: 'gingerTea', left: 1 }] });
  assert.deepEqual([sim.state.pot?.phase, sim.state.pot?.bowls], ['ready', 1]);
  // 0 号格空出来，下一碗放回最小的空格
  assert.equal(sim.discard(counter(0)).ok, true);
  assert.deepEqual(sim.tapPot(), { ok: true, events: [{ type: 'potToCounter', to: 0, item: 'gingerTea', left: 0 }] });
  assert.deepEqual(sim.state.serve, ['gingerTea', 'gingerTea', null]);
  assert.deepEqual([sim.state.pot?.phase, sim.state.pot?.bowls], ['idle', 0]);
  assert.deepEqual(sim.tapPot(), { ok: true, events: [{ type: 'potStart', item: 'gingerTea' }] });
  assert.deepEqual(sim.tick(8999), []);
  assert.deepEqual(sim.tick(1), [{ type: 'potReady', item: 'gingerTea', bowls: 3 }]);
});

test('出餐台满了倒不出来，报 potCounterFull；壶里的一碗可以直接端给客人，也可以倒掉', () => {
  const sim = openKitchen({
    customers: [{ kind: 'grandma', atMs: 0, order: ['gingerTea', 'red'], tutorial: true }],
  });
  boilPot(sim);
  fillCounterWithLotus(sim);
  unchanged(sim, () => sim.tapPot(), { ok: false, events: [{ type: 'potCounterFull' }] });
  assert.deepEqual(sim.serve(POT, 1), {
    ok: true, events: [{ type: 'served', id: 1, item: 'gingerTea', from: POT, complete: false }],
  });
  assert.deepEqual([sim.state.pot?.phase, sim.state.pot?.bowls], ['ready', 2]);
  // 已经上过一碗，第二碗不要；壶里的不少
  unchanged(sim, () => sim.serve(POT, 1), {
    ok: false, reason: 'notWanted', events: [{ type: 'notWanted', id: 1, item: 'gingerTea' }],
  });
  assert.deepEqual(sim.discard(POT), { ok: true, events: [{ type: 'discarded', from: POT, item: 'gingerTea' }] });
  assert.equal(sim.state.pot?.bowls, 1);
  assert.deepEqual(sim.discard(POT), { ok: true, events: [{ type: 'discarded', from: POT, item: 'gingerTea' }] });
  assert.deepEqual([sim.state.pot?.phase, sim.state.pot?.bowls], ['idle', 0]);
  assert.equal(sim.state.money.total, 0);
});

test('空壶上菜是 empty，没煮好是 notReady（都排在 notWaiting 前面）；两种时候都倒不掉', () => {
  const sim = openKitchen();
  unchanged(sim, () => sim.serve(POT, 999), { ok: false, reason: 'empty', events: [] });
  unchanged(sim, () => sim.discard(POT), { ok: false, events: [] });
  sim.tapPot();
  sim.tick(100);
  unchanged(sim, () => sim.serve(POT, 999), { ok: false, reason: 'notReady', events: [] });
  unchanged(sim, () => sim.discard(POT), { ok: false, events: [] });
  sim.tick(8900);
  unchanged(sim, () => sim.serve(POT, 999), { ok: false, reason: 'notWaiting', events: [] });
});

test('壶里的放多久都热，每一碗各从放到出餐台那一刻算 15 秒', () => {
  const sim = openKitchen();
  boilPot(sim);
  assert.deepEqual(sim.tick(60000), []);
  assert.equal(sim.tapPot().ok, true);
  assert.deepEqual(sim.state.heat.serve[0], HOT);
  sim.tick(6000);
  assert.equal(sim.tapPot().ok, true);
  assert.deepEqual(sim.tick(8999), []);
  assert.deepEqual(sim.tick(1), [{ type: 'cooled', at: counter(0), item: 'gingerTea' }]);
  assert.deepEqual(sim.state.heat.serve[0], COLD);
  assert.equal(sim.state.heat.serve[1].cold, false);
  assert.deepEqual(sim.tick(5999), []);
  assert.deepEqual(sim.tick(1), [{ type: 'cooled', at: counter(1), item: 'gingerTea' }]);
  // 壶里最后一碗还是热的
  assert.equal(sim.state.pot?.bowls, 1);
  assert.equal(sim.tapPot().ok, true);
  assert.deepEqual(sim.state.heat.serve[2], HOT);
});

test('轻松模式煮得一样快，放到出餐台凉得慢一半；教学停住时照常煮、不凉', () => {
  const relaxed = openKitchen({}, true);
  boilPot(relaxed);
  relaxed.tapPot();
  assert.deepEqual(relaxed.tick(29999), []);
  assert.deepEqual(relaxed.tick(1), [{ type: 'cooled', at: counter(0), item: 'gingerTea' }]);

  const held = openKitchen();
  held.holdArrivals(true);
  boilPot(held);
  held.tapPot();
  assert.deepEqual(held.tick(60000), []);
  assert.deepEqual(held.state.heat.serve[0], HOT);
  held.holdArrivals(false);
  assert.deepEqual(held.tick(14999), []);
  assert.deepEqual(types(held.tick(1)), ['cooled']);
});

test('coolMs 是 0：倒到出餐台的那一刻就凉，cooled 紧跟在 potToCounter 后面', () => {
  const sim = openKitchen({ coolMs: 0 });
  boilPot(sim);
  assert.deepEqual(sim.tapPot().events, [
    { type: 'potToCounter', to: 0, item: 'gingerTea', left: 2 },
    { type: 'cooled', at: counter(0), item: 'gingerTea' },
  ]);
});

test('没有陶壶、没有案板的一天：点了没反应，也不处理到点的事，state 里没有 pot', () => {
  const plan = kitchenPlan();
  delete plan.pot;
  delete plan.board;
  const sim = new DaySim(plan, { relaxed: false, catalog: CH2_CATALOG });
  assert.equal('pot' in sim.state, false);
  unchanged(sim, () => sim.tapPot(), { ok: false, events: [] });
  unchanged(sim, () => sim.tapBoard(), { ok: false, events: [] });
  // 第一位客人还等着下一次 tick 才进门
  assert.equal(sim.state.customers.length, 0);
  assert.deepEqual(types(sim.tick(1)), ['customerArrive']);
});

test('开门还没 tick 就点陶壶、点案板，到点的客人排在自己的事件后面一起返回', () => {
  const pot = new DaySim(kitchenPlan(), { relaxed: false, catalog: CH2_CATALOG });
  assert.deepEqual(types(pot.tapPot().events), ['potStart', 'customerArrive']);
  const board = new DaySim(kitchenPlan(), { relaxed: false, catalog: CH2_CATALOG });
  assert.deepEqual(types(board.tapBoard().events), ['boardToCounter', 'customerArrive']);
});

// 店里没人、下一位还早：教学停住时到店时钟不拨；放开以后，下一次「把到点的事处理一遍」就拨到 atMs − 2000（4.3）。
// 用它看得出一次不成的操作到底处理了没有
test('不成的点法（potBusy、potCounterFull、boardCounterFull）也把到点的事处理一遍', () => {
  const later = { customers: [{ kind: 'grandma', atMs: 60000, order: ['green'] }] } as Partial<DayPlan>;
  const start = () => {
    const sim = new DaySim(kitchenPlan(later), { relaxed: false, catalog: CH2_CATALOG });
    sim.holdArrivals(true);
    return sim;
  };
  const busy = start();
  busy.tapPot();
  const potFull = start();
  boilPot(potFull);
  fillCounterWithLotus(potFull);
  const boardFull = start();
  fillCounterWithLotus(boardFull);
  for (const [sim, act, type] of [
    [busy, () => busy.tapPot(), 'potBusy'],
    [potFull, () => potFull.tapPot(), 'potCounterFull'],
    [boardFull, () => boardFull.tapBoard(), 'boardCounterFull'],
  ] as const) {
    assert.equal(sim.state.arrivalClockMs, 0);
    sim.holdArrivals(false);
    assert.deepEqual(act(), { ok: false, events: [{ type }] });
    assert.equal(sim.state.arrivalClockMs, 58000, type);
  }
});

test('同一毫秒：茶泡好、点心蒸好、陶壶煮好，然后才是变凉', () => {
  const sim = openKitchen({ brewMs: 9000, coolMs: 0, steamers: [{ item: 'dingsheng', cookMs: 9000 }] });
  // 先点陶壶、再蒸、最后冲水：顺序只看规则，不看点的先后
  sim.tapPot();
  sim.tapSteamer(0);
  sim.tapCanister('smokedBean');
  sim.tapKettle();
  assert.deepEqual(sim.tick(9000), [
    { type: 'teaReady', slot: 0, tea: 'smokedBean' },
    { type: 'steamReady', steamer: 0, item: 'dingsheng', count: 1 },
    { type: 'potReady', item: 'gingerTea', bowls: 3 },
    { type: 'cooled', at: brew(0), item: 'smokedBean' },
  ]);
});

test('小伙计不管陶壶：煮好以后一直在壶里，出餐台空着也不自己走', () => {
  const sim = openKitchen({ autoToCounter: true });
  boilPot(sim);
  assert.deepEqual(sim.tick(30000), []);
  assert.deepEqual(sim.state.serve, [null, null, null]);
  assert.equal(sim.state.pot?.bowls, 3);
  fillCounterWithLotus(sim);
  assert.deepEqual(sim.tick(1000), []);
});

test('旺火、双层蒸笼不影响陶壶：还是煮 9000 毫秒、三碗，煮着再点还是 potBusy', () => {
  const plan = effectivePlan(kitchenPlan(), ['fire', 'layers']);
  assert.deepEqual(plan.pot, POT_PLAN);
  const sim = openKitchen({ steamers: plan.steamers, steamLayers: plan.steamLayers, pot: plan.pot });
  sim.tapPot();
  assert.deepEqual(sim.tapPot(), { ok: false, events: [{ type: 'potBusy' }] });
  assert.deepEqual(sim.tick(8999), []);
  assert.deepEqual(sim.tick(1), [{ type: 'potReady', item: 'gingerTea', bowls: 3 }]);
});

// ---------------- 案板 ----------------

test('点案板马上切好一碟放到编号最小的空格，想切几碟切几碟；满了报 boardCounterFull', () => {
  const sim = openKitchen();
  for (const to of [0, 1, 2]) {
    assert.deepEqual(sim.tapBoard(), { ok: true, events: [{ type: 'boardToCounter', to, item: 'lotus' }] });
  }
  unchanged(sim, () => sim.tapBoard(), { ok: false, events: [{ type: 'boardCounterFull' }] });
  assert.equal(sim.discard(counter(1)).ok, true);
  assert.deepEqual(sim.tapBoard(), { ok: true, events: [{ type: 'boardToCounter', to: 1, item: 'lotus' }] });
  assert.deepEqual(sim.state.serve, ['lotus', 'lotus', 'lotus']);
});

test('案板上的可以直接端给客人，出餐台满着也行；倒掉没有意义', () => {
  const sim = openKitchen({
    customers: [{ kind: 'grandma', atMs: 0, order: ['lotus', 'lotus', 'green'], tutorial: true }],
  });
  fillCounterWithLotus(sim);
  for (let i = 0; i < 2; i++) {
    assert.deepEqual(sim.serve(BOARD, 1), {
      ok: true, events: [{ type: 'served', id: 1, item: 'lotus', from: BOARD, complete: false }],
    });
  }
  assert.deepEqual(sim.state.serve, ['lotus', 'lotus', 'lotus']);
  unchanged(sim, () => sim.serve(BOARD, 1), {
    ok: false, reason: 'notWanted', events: [{ type: 'notWanted', id: 1, item: 'lotus' }],
  });
  unchanged(sim, () => sim.serve(BOARD, 999), { ok: false, reason: 'notWaiting', events: [] });
  unchanged(sim, () => sim.discard(BOARD), { ok: false, events: [] });
});

for (const coolMs of [15000, 0]) {
  test(`coolMs 是 ${coolMs}：糖藕（原味、淋蜜）放十分钟也不凉，不发 cooled，热度一直是满的`, () => {
    const sim = openKitchen({
      coolMs, customers: [{ kind: 'grandma', atMs: 0, order: ['lotus', 'lotusHoney', 'green'], tutorial: true }],
    });
    assert.deepEqual(types(sim.tapBoard().events), ['boardToCounter']);
    assert.deepEqual(types(sim.tapBoard().events), ['boardToCounter']);
    assert.deepEqual(types(sim.drizzle(counter(1)).events), ['drizzled']);
    assert.deepEqual(sim.tick(10 * 60 * 1000), []);
    assert.deepEqual(sim.state.heat.serve, [HOT, HOT, HOT]);
    assert.equal(sim.serve(counter(0), 1).ok, true);
    assert.equal(sim.serve(counter(1), 1).ok, true);
  });
}

test('糖藕占过的格子再放姜枣茶，照样从放下那一刻开始凉；反过来糖藕也不沾上凉', () => {
  const sim = openKitchen({ serveSlots: 1 });
  boilPot(sim);
  sim.tapBoard();
  sim.tick(20000);
  sim.discard(counter(0));
  sim.tapPot();
  assert.deepEqual(sim.tick(14999), []);
  assert.deepEqual(sim.tick(1), [{ type: 'cooled', at: counter(0), item: 'gingerTea' }]);
  sim.discard(counter(0));
  sim.tapBoard();
  assert.deepEqual(sim.state.heat.serve[0], HOT);
  assert.deepEqual(sim.tick(20000), []);
});

// ---------------- 淋蜜 ----------------

test('糖藕淋蜜还在原来那一格，drizzled 带 item；桂花糕的 drizzled 照旧只有 slot', () => {
  const sim = openKitchen();
  sim.tapSteamer(1);
  sim.tick(5000);
  sim.tapSteamer(1);
  sim.tapBoard();
  assert.deepEqual(sim.state.serve, ['osmanthus', 'lotus', null]);
  assert.deepEqual(sim.drizzle(counter(1)), {
    ok: true, events: [{ type: 'drizzled', slot: 1, item: 'lotusHoney' }],
  });
  const cake = sim.drizzle(counter(0));
  assert.deepEqual(cake, { ok: true, events: [{ type: 'drizzled', slot: 0 }] });
  // 连「值是 undefined 的 item」也不能有：第一章的事件一个字不变
  assert.deepEqual(Object.keys(cake.events[0]).sort(), ['slot', 'type']);
  assert.deepEqual(sim.state.serve, ['osmanthusHoney', 'lotusHoney', null]);
  assert.equal(sim.state.money.total, 0);
});

test('淋蜜不成的原因照 3.7 的顺序：案板、壶里、蒸笼上的是 notOnCounter，空壶是 empty，别的东西是 notPlain', () => {
  const sim = openKitchen();
  const reject = (spot: Spot, reason: DrizzleFailReason) =>
    unchanged(sim, () => sim.drizzle(spot), { ok: false, reason, events: [] }, `${spot.at} ${spot.index}`);
  reject(BOARD, 'notOnCounter');
  reject(POT, 'empty');
  reject(counter(0), 'empty');
  sim.tapPot();
  sim.tapSteamer(0);
  reject(POT, 'notOnCounter');
  sim.tick(9000);
  reject(POT, 'notOnCounter');
  reject(steam(0), 'notOnCounter');
  sim.tapPot();
  sim.tapSteamer(0);
  sim.tapBoard();
  sim.drizzle(counter(2));
  assert.deepEqual(sim.state.serve, ['gingerTea', 'dingsheng', 'lotusHoney']);
  for (const slot of [0, 1, 2]) reject(counter(slot), 'notPlain');
  // 凉了也先报 notPlain
  sim.tick(15000);
  assert.deepEqual(sim.state.heat.serve.map((h) => h.cold), [true, true, false]);
  for (const slot of [0, 1, 2]) reject(counter(slot), 'notPlain');
});

test('没有蜜罐的一天，糖藕也淋不了：先报 noHoney', () => {
  const sim = openKitchen({ honey: false });
  sim.tapBoard();
  for (const spot of [counter(0), counter(1), BOARD, POT]) {
    unchanged(sim, () => sim.drizzle(spot), { ok: false, reason: 'noHoney', events: [] });
  }
});

test('原味和淋蜜的糖藕是两种点单，端错了客人摇头；端对了照价付', () => {
  const sim = openKitchen({
    customers: [{ kind: 'worker', atMs: 0, order: ['lotusHoney'], tutorial: true }],
  });
  unchanged(sim, () => sim.serve(BOARD, 1), {
    ok: false, reason: 'notWanted', events: [{ type: 'notWanted', id: 1, item: 'lotus' }],
  });
  sim.tapBoard();
  sim.drizzle(counter(0));
  assert.deepEqual(sim.serve(counter(0), 1).events, [
    { type: 'served', id: 1, item: 'lotusHoney', from: counter(0), complete: true },
    { type: 'paid', id: 1, price: 20, tip: 10, comboBonus: 0, combo: 1, cups: 5 },
  ]);
});
