import test from 'node:test';
import assert from 'node:assert/strict';
import { CATALOG } from '../../src/data/catalog.ts';
import { DAY1, DAY2, DAY3, DAYS, DAY_TITLES } from '../../src/data/days.ts';
import { DaySim } from '../../src/game/rules/daySim.ts';
import type { DayPlan, DrizzleFailReason, DrizzleResult, Spot } from '../../src/game/rules/types.ts';
import { makePlan } from './fixtures.ts';

const brew = (index: number): Spot => ({ at: 'brew', index });
const steam = (index: number): Spot => ({ at: 'steam', index });
const counter = (index: number): Spot => ({ at: 'serve', index });

// 默认只有一位点绿茶的教学奶奶，没人要桂花糕也可以淋蜜。
function cakePlan(overrides: Partial<DayPlan> = {}) {
  return makePlan({
    day: 3, autoToCounter: false, coolMs: 15000,
    steamers: [{ item: 'xiaolongbao', cookMs: 6000 }, { item: 'osmanthus', cookMs: 5000 }],
    ...overrides,
  });
}

function openShop(overrides: Partial<DayPlan> = {}, relaxed = false) {
  return new DaySim(cakePlan({ honey: true, ...overrides }), { relaxed });
}

/** double：买了双层蒸笼，蒸着时再点一下多放一笼（docs/rules.md 3.6） */
function putCakeOnCounter(sim: DaySim, double = false) {
  sim.tapSteamer(1);
  if (double) sim.tapSteamer(1);
  sim.tick(5000);
  assert.deepEqual(sim.tapSteamer(1), {
    ok: true, events: [{ type: 'steamToCounter', steamer: 1, to: 0, item: 'osmanthus' }],
  });
}

// 第 9 节：这两个检查用在到点的事已经处理完的时候。开门第一下单独测。
function reject(sim: DaySim, spot: Spot, reason: DrizzleFailReason) {
  const before = structuredClone(sim.state);
  assert.deepEqual(sim.drizzle(spot), { ok: false, reason, events: [] }, `${spot.at} ${spot.index}`);
  assert.deepEqual(sim.state, before);
}

function drizzle(sim: DaySim, slot: number) {
  const expected = structuredClone(sim.state);
  assert.equal(expected.serve[slot], 'osmanthus');
  assert.equal(expected.heat.serve[slot].cold, false);
  expected.serve[slot] = 'osmanthusHoney';
  const result: DrizzleResult = sim.drizzle(counter(slot));
  assert.deepEqual(result, { ok: true, events: [{ type: 'drizzled', slot }] });
  assert.deepEqual(sim.state, expected);
}

for (const setting of [{}, { honey: false }]) {
  test(`${'honey' in setting ? 'honey 为 false' : '不写 honey'}，点哪里都先报 noHoney，热的原味桂花糕也一样`, () => {
    const sim = new DaySim(cakePlan(setting), { relaxed: false });
    sim.tapCanister('red');
    sim.tapKettle();
    sim.tapSteamer(0);
    putCakeOnCounter(sim);
    assert.equal(sim.state.serve[0], 'osmanthus');
    assert.deepEqual(sim.state.heat.serve[0], { warmth: 1, cold: false });
    for (const spot of [counter(0), counter(1), brew(0), brew(1), steam(0), steam(1), counter(-1)]) {
      reject(sim, spot, 'noHoney');
    }
    assert.equal(sim.moveToCounter(0).ok, true);
    reject(sim, counter(1), 'noHoney');
    sim.tick(15000);
    reject(sim, counter(0), 'noHoney');
  });
}

test('满台时只淋指定的那一块，钱、已有连击和耐心都不变，端给点淋蜜的小哥按 18 文结账', () => {
  const sim = openShop({
    steamLayers: 2,
    customers: [
      { atMs: 0, kind: 'worker', order: ['green'] },
      { atMs: 1000, kind: 'worker', order: ['osmanthusHoney'] },
    ],
  });
  sim.tapCanister('green');
  sim.tapCanister('red');
  sim.tapKettle();
  putCakeOnCounter(sim, true);
  sim.tapSteamer(1);
  sim.moveToCounter(1);
  assert.equal(sim.serve(brew(0), 1).ok, true);
  assert.deepEqual(sim.state.serve, ['osmanthus', 'osmanthus', 'red']);
  assert.equal(sim.state.money.total, 20);
  assert.equal(sim.state.combo, 1);
  // 第二位在 1000 + 1800 + 700 开始等，到 5000 已经用掉 1500 毫秒耐心。
  assert.equal(sim.state.customers[1].patience, 48500 / 50000);
  drizzle(sim, 1);

  const served = sim.serve(counter(1), 2);
  assert.equal(served.ok, true);
  assert.deepEqual(served.events.filter(e => e.type === 'served'), [
    { type: 'served', id: 2, item: 'osmanthusHoney', from: counter(1), complete: true },
  ]);
  assert.deepEqual(served.events.filter(e => e.type === 'paid'), [
    { type: 'paid', id: 2, price: 18, tip: 10, comboBonus: 2, combo: 2, cups: 5 },
  ]);
  assert.deepEqual(sim.state.serve, ['osmanthus', null, 'red']);
  assert.deepEqual(sim.state.money, { income: 28, tips: 20, comboBonus: 2, total: 50 });
});

test('空格、空泡茶位、空蒸笼和三处越界的编号都先报 empty', () => {
  const sim = openShop();
  sim.tick(1);
  for (const spot of [
    counter(0), brew(0), steam(0), steam(1),
    counter(-1), counter(3), brew(-1), brew(2), steam(-1), steam(2),
  ]) reject(sim, spot, 'empty');
});

test('有茶叶、在泡、泡好或蒸笼在蒸、蒸好都报 notOnCounter，出餐台满了也不能直接淋', () => {
  const sim = openShop({ serveSlots: 1 });
  sim.tapCanister('green');
  reject(sim, brew(0), 'notOnCounter');
  sim.tapKettle();
  sim.tapSteamer(0);
  sim.tapSteamer(1);
  for (const spot of [brew(0), steam(0), steam(1)]) reject(sim, spot, 'notOnCounter');
  sim.tick(3000);
  reject(sim, brew(0), 'notOnCounter');
  assert.equal(sim.moveToCounter(0).ok, true);
  sim.tick(3000);
  assert.deepEqual(sim.tapSteamer(1), { ok: false, events: [{ type: 'steamCounterFull', steamer: 1 }] });
  for (const spot of [steam(0), steam(1)]) reject(sim, spot, 'notOnCounter');
  sim.tick(15000);
  reject(sim, steam(1), 'notOnCounter');
});

test('出餐台上的小笼包、淋过蜜的桂花糕和茶都报 notPlain，凉了也先报这一条', () => {
  const sim = openShop();
  sim.tapSteamer(0);
  sim.tapSteamer(1);
  sim.tapCanister('red');
  sim.tapKettle();
  sim.tick(6000);
  sim.tapSteamer(0);
  sim.tapSteamer(1);
  sim.moveToCounter(0);
  assert.deepEqual(sim.state.serve, ['xiaolongbao', 'osmanthus', 'red']);
  drizzle(sim, 1);
  for (const slot of [0, 1, 2]) reject(sim, counter(slot), 'notPlain');
  sim.tick(15000);
  assert.deepEqual(sim.state.heat.serve.map(h => h.cold), [true, true, true]);
  for (const slot of [0, 1, 2]) reject(sim, counter(slot), 'notPlain');
});

for (const relaxed of [false, true]) {
  const duration = relaxed ? 30000 : 15000;
  test(`${relaxed ? '轻松' : '普通'}模式下半热才淋蜜，和同批原味在 ${5000 + duration} 毫秒各报一次凉`, () => {
    const sim = openShop({ steamLayers: 2 }, relaxed);
    putCakeOnCounter(sim, true);
    sim.tapSteamer(1);
    assert.deepEqual(sim.tick(duration / 2), []);
    const half = { warmth: 0.5, cold: false };
    assert.deepEqual(sim.state.heat.serve.slice(0, 2), [half, half]);
    drizzle(sim, 1);
    assert.deepEqual(sim.tick(duration / 2 - 1), []);
    for (const heat of sim.state.heat.serve.slice(0, 2)) {
      assert.equal(heat.cold, false);
      assert.ok(Math.abs(heat.warmth - 1 / duration) <= Number.EPSILON);
    }
    assert.deepEqual(sim.tick(1), [
      { type: 'cooled', at: counter(0), item: 'osmanthus' },
      { type: 'cooled', at: counter(1), item: 'osmanthusHoney' },
    ]);
    assert.equal(sim.state.nowMs, 5000 + duration);
    const cold = { warmth: 0, cold: true };
    assert.deepEqual(sim.state.heat.serve.slice(0, 2), [cold, cold]);
    reject(sim, counter(0), 'cold');
    reject(sim, counter(1), 'notPlain');
    assert.deepEqual(sim.tick(60000), []);
  });
}

for (const wanted of ['osmanthus', 'osmanthusHoney'] as const) {
  const item = wanted === 'osmanthus' ? 'osmanthusHoney' : 'osmanthus';
  test(`点 ${wanted} 却端去 ${item} 会摇头，凉了先查客人在不在等，再报 cold`, () => {
    const sim = openShop({ customers: [{ atMs: 0, kind: 'grandma', order: [wanted] }] });
    putCakeOnCounter(sim);
    if (item === 'osmanthusHoney') drizzle(sim, 0);
    const before = structuredClone(sim.state);
    assert.deepEqual(sim.serve(counter(0), 1), {
      ok: false, reason: 'notWanted', events: [{ type: 'notWanted', id: 1, item }],
    });
    assert.deepEqual(sim.state, before);
    sim.tick(15000);
    const afterCooling = structuredClone(sim.state);
    assert.deepEqual(sim.serve(counter(0), 999), { ok: false, reason: 'notWaiting', events: [] });
    assert.deepEqual(sim.serve(counter(0), 1), { ok: false, reason: 'cold', events: [] });
    assert.deepEqual(sim.state, afterCooling);
  });
}

test('点淋蜜的客人已经在等，小伙计也只把原味桂花糕端到出餐台', () => {
  const sim = openShop({
    autoToCounter: true, customers: [{ atMs: 0, kind: 'grandma', order: ['osmanthusHoney'] }],
  });
  sim.tapSteamer(1);
  sim.tick(4999);
  assert.equal(sim.state.customers[0].phase, 'waiting');
  assert.deepEqual(sim.tick(1), [
    { type: 'steamReady', steamer: 1, item: 'osmanthus', count: 1 },
    { type: 'steamToCounter', steamer: 1, to: 0, item: 'osmanthus' },
  ]);
  assert.deepEqual(sim.state.serve, ['osmanthus', null, null]);
  assert.deepEqual(sim.tick(1000), []);
  assert.equal(sim.state.serve[0], 'osmanthus');
});

// 3.7 的失败没有淋蜜事件。Astra 写的时候按 3.7 末条和第 9 节推的是「0 毫秒到店的奶奶仍应在本次操作后进门」；
// 小克核对：放到出餐台、上菜、倒掉不成时一直都是直接返回、不处理到点的事（点水壶、点蒸笼才处理），淋蜜和它们一样；
// 说明 v4 在 3.7 和第 9 节补写清楚了，这两条照补写后的说明改成：事件是空的，奶奶等下一次 tick 才进门。
for (const [plan, reason] of [[DAY1, 'noHoney'], [DAY3, 'empty']] as const) {
  test(`第 ${plan.day} 天还没 tick 就淋蜜，失败报 ${reason}，不处理到点的事（下一次 tick 才进门）`, () => {
    const sim = new DaySim(plan, { relaxed: false });
    assert.deepEqual(sim.drizzle(counter(0)), { ok: false, reason, events: [] });
    assert.equal(sim.state.nowMs, 0);
    assert.equal(sim.state.customers.length, 0);
    assert.deepEqual(sim.tick(1).map((e) => e.type), ['customerArrive']);
    reject(sim, counter(0), reason);
  });
}

// 第 9 节：tick 已处理完同刻到点的事。淋蜜不走时间、不腾格，本身不会触发新的到点事件。
test('19999 毫秒茶刚泡好就淋蜜，泡好归这次 tick，淋蜜单独返回，下一毫秒才报淋蜜糕凉', () => {
  const sim = openShop();
  putCakeOnCounter(sim);
  sim.tick(11999);
  sim.tapCanister('green');
  sim.tapKettle();
  sim.tick(2999);
  assert.deepEqual(sim.tick(1), [{ type: 'teaReady', slot: 0, tea: 'green' }]);
  assert.equal(sim.state.nowMs, 19999);
  drizzle(sim, 0);
  assert.deepEqual(sim.tick(1), [{ type: 'cooled', at: counter(0), item: 'osmanthusHoney' }]);
});

test('第 3 天沿用第 2 天的茶台、座位、排队和变凉，按 8.3 增加桂花糕蒸笼、蜜罐并换目标', () => {
  const { customers, steamLayers = 1, autoToCounter = false, ...settings } = DAY3;
  assert.equal(customers.length, 19);
  assert.equal(steamLayers, 1);
  assert.equal(autoToCounter, false);
  // 8.3 要求省略 queueSlowdown，沿用 4.6 的默认值 2。目标是 v9（v0.4.6）提高的（8.6）。
  assert.deepEqual(settings, {
    day: 3, seats: 3, seatPreference: [1, 0, 2], seatDepth: [1, 0.75, 0.5],
    brewSpots: 2, serveSlots: 3, brewMs: 3000, targets: [235, 365, 535],
    steamers: [{ item: 'xiaolongbao', cookMs: 6000 }, { item: 'osmanthus', cookMs: 5000 }],
    honey: true, queueSpots: 1, coolMs: 15000,
  });
});

test('第 3 天三阵共十九位的时刻、客人种类、整份点单和教学标记与 8.3 一致', () => {
  assert.deepEqual(DAY3.customers.map(({ atMs, kind, order, tutorial }) => [atMs, kind, order, tutorial ?? false]), [
    [0, 'grandma', ['osmanthusHoney'], true],
    [4000, 'worker', ['green'], false],
    [9000, 'grandma', ['xiaolongbao'], false],
    [14000, 'worker', ['osmanthus'], false],
    [18000, 'grandma', ['chrysanthemum'], false],

    [24000, 'worker', ['red'], false],
    [27000, 'worker', ['osmanthusHoney'], false],
    [30000, 'grandma', ['xiaolongbao'], false],
    [33000, 'worker', ['green'], false],
    [36000, 'grandma', ['osmanthus'], false],
    [39000, 'worker', ['xiaolongbao'], false],
    [42000, 'grandma', ['osmanthusHoney'], false],

    [56000, 'worker', ['red'], false],
    [59000, 'grandma', ['osmanthusHoney'], false],
    [62000, 'worker', ['xiaolongbao'], false],
    [65000, 'worker', ['chrysanthemum'], false],
    [70000, 'grandma', ['green'], false],
    [74000, 'worker', ['osmanthusHoney'], false],
    [78000, 'worker', ['xiaolongbao'], false],
  ]);
});

test('按第 5、6 节逐单核算，第 3 天十九位都满杯上齐、连击不断，合计 586 文', () => {
  let tea = 0;
  let buns = 0;
  let plain = 0;
  let honey = 0;
  let tips = 0;
  let comboBonus = 0;
  for (const [index, customer] of DAY3.customers.entries()) {
    for (const item of customer.order) {
      const price = CATALOG.items[item].price;
      if (item === 'xiaolongbao') buns += price;
      else if (item === 'osmanthus') plain += price;
      else if (item === 'osmanthusHoney') honey += price;
      else tea += price;
    }
    tips += 5 * CATALOG.kinds[customer.kind].tipPerCup;
    const combo = index + 1;
    comboBonus += Math.min(2 * (combo - 1), 10);
  }
  assert.deepEqual({ tea, buns, plain, honey }, { tea: 78, buns: 80, plain: 28, honey: 90 });
  const income = tea + buns + plain + honey;
  assert.equal(income, 276);
  assert.equal(tips, 150);
  assert.equal(comboBonus, 160);
  assert.equal(income + tips + comboBonus, 586);
});

test('第 1、2 天都不写 honey，DAYS 和 DAY_TITLES 收录第 3 天「桂花蜜飘香」', () => {
  assert.equal('honey' in DAY1, false);
  assert.equal('honey' in DAY2, false);
  assert.deepEqual(DAYS[3], DAY3);
  assert.equal(DAY_TITLES[3], '桂花蜜飘香');
});
