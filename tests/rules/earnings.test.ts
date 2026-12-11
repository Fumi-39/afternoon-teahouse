import test from 'node:test';
import assert from 'node:assert/strict';
import { CATALOG } from '../../src/data/catalog.ts';
import { DAY1 } from '../../src/data/days.ts';
import { DaySim } from '../../src/game/rules/daySim.ts';
import type { DayEvent, PlannedCustomer, TeaId } from '../../src/game/rules/types.ts';
import { makePlan } from './fixtures.ts';

function singleSeatPlan(customers: PlannedCustomer[]) {
  return makePlan({ seats: 1, seatPreference: [0], seatDepth: [1], brewMs: 1, customers });
}

function grandma(): PlannedCustomer {
  return { kind: 'grandma', atMs: 0, order: ['green'] };
}

// 只用营业时钟和可见的点单状态来安排操作。
function waitForOrder(sim: DaySim, id: number) {
  for (let elapsed = 0; elapsed <= 20000; elapsed += 100) {
    if (sim.state.customers.some(customer => customer.id === id && customer.phase === 'waiting')) return;
    sim.tick(100);
  }
  assert.fail(`第 ${id} 位客人没有进入等上菜阶段`);
}

function bringTea(sim: DaySim, id: number, tea: TeaId): DayEvent[] {
  sim.tapCanister(tea);
  sim.tapKettle();
  sim.tick(1);
  const index = sim.state.serve.indexOf(tea);
  assert.ok(index >= 0, '出餐台应有刚泡好的茶');
  const result = sim.serve({ at: 'serve', index }, id);
  assert.ok(result.ok, '客人应当收下点单里的茶');
  return result.events;
}

test('点了两样的客人只在上齐时付茶钱，小费按当时杯数和客人种类算', () => {
  const sim = new DaySim(singleSeatPlan([{ kind: 'worker', atMs: 0, order: ['red', 'green'] }]), { relaxed: false });
  waitForOrder(sim, 1);
  sim.tick(35000);
  assert.equal(sim.state.customers[0].cups, 2);

  assert.deepEqual(bringTea(sim, 1, 'green').filter(event => event.type === 'paid'), []);
  assert.deepEqual(sim.state.money, { income: 0, tips: 0, comboBonus: 0, total: 0 });
  assert.equal(sim.state.servedCount, 0);
  assert.equal(sim.state.customers[0].cups, 3);

  const events = bringTea(sim, 1, 'red');
  assert.deepEqual(events.filter(event => event.type === 'paid'), [
    { type: 'paid', id: 1, price: 22, tip: 6, comboBonus: 0, combo: 0, cups: 3 },
  ]);
  assert.deepEqual(sim.state.money, { income: 22, tips: 6, comboBonus: 0, total: 28 });
  assert.equal(sim.finished, false);
  assert.deepEqual(sim.result(), {
    day: 1, income: 22, tips: 6, comboBonus: 0, total: 28, stars: 0,
    servedCount: 1, angryCount: 0, bestCombo: 0, relaxed: false,
  });
});

test('七位连续满杯上齐，连击逐次累加，第六位起每次最多奖励十文', () => {
  const sim = new DaySim(singleSeatPlan(Array.from({ length: 7 }, grandma)), { relaxed: false });
  assert.equal(sim.state.combo, 0);
  assert.equal(sim.state.bestCombo, 0);
  const bonuses = [0, 2, 4, 6, 8, 10, 10];
  for (const [index, comboBonus] of bonuses.entries()) {
    const id = index + 1;
    waitForOrder(sim, id);
    const events = bringTea(sim, id, 'green');
    assert.deepEqual(events.filter(event => event.type === 'paid'), [
      { type: 'paid', id, price: 10, tip: 5, comboBonus, combo: id, cups: 5 },
    ]);
    assert.deepEqual(events.filter(event => event.type === 'comboBreak'), []);
    assert.equal(sim.state.combo, id);
    assert.equal(sim.state.bestCombo, id);
  }
  sim.tick(5000);
  assert.equal(sim.finished, true);
  assert.deepEqual(sim.result(), {
    day: 1, income: 70, tips: 35, comboBonus: 40, total: 145, stars: 2,
    servedCount: 7, angryCount: 0, bestCombo: 7, relaxed: false,
  });
});

test('客人曾掉到四杯，部分上菜补回五杯后仍按满杯续连击', () => {
  const plan = singleSeatPlan([grandma(), { ...grandma(), order: ['green', 'red'] }]);
  const sim = new DaySim(plan, { relaxed: false });
  waitForOrder(sim, 1);
  bringTea(sim, 1, 'green');
  waitForOrder(sim, 2);
  sim.tick(16000);
  assert.equal(sim.state.customers[0].cups, 4);
  const partial = bringTea(sim, 2, 'green');
  assert.equal(sim.state.customers[0].cups, 5);
  assert.equal(sim.state.combo, 1);
  assert.deepEqual(partial.filter(event => event.type === 'paid' || event.type === 'comboBreak'), []);
  assert.deepEqual(bringTea(sim, 2, 'red').filter(event => event.type === 'paid'), [
    { type: 'paid', id: 2, price: 22, tip: 5, comboBonus: 2, combo: 2, cups: 5 },
  ]);
});

test('未满五杯上齐会清零连击，只有原连击大于零才报中断，最高连击保留', () => {
  const sim = new DaySim(singleSeatPlan(Array.from({ length: 5 }, grandma)), { relaxed: false });
  for (const id of [1, 2]) {
    waitForOrder(sim, id);
    bringTea(sim, id, 'green');
  }
  for (const id of [3, 4]) {
    waitForOrder(sim, id);
    sim.tick(16000);
    const events = bringTea(sim, id, 'green');
    assert.deepEqual(events.filter(event => event.type === 'comboBreak'), id === 3 ? [{ type: 'comboBreak', was: 2 }] : []);
    assert.deepEqual(events.filter(event => event.type === 'paid'), [
      { type: 'paid', id, price: 10, tip: 4, comboBonus: 0, combo: 0, cups: 4 },
    ]);
    assert.equal(sim.state.combo, 0);
    assert.equal(sim.state.bestCombo, 2);
  }
  waitForOrder(sim, 5);
  bringTea(sim, 5, 'green');
  assert.equal(sim.state.combo, 1);
  assert.equal(sim.state.bestCombo, 2);
});

test('生气离开不付钱并打断已有连击，连续两位生气只报一次连击中断', () => {
  const worker: PlannedCustomer = { kind: 'worker', atMs: 0, order: ['red'] };
  const sim = new DaySim(singleSeatPlan([grandma(), worker, { ...worker }]), { relaxed: false });
  waitForOrder(sim, 1);
  bringTea(sim, 1, 'green');
  for (const id of [2, 3]) {
    waitForOrder(sim, id);
    const events = sim.tick(55000);
    assert.deepEqual(events.filter(event => event.type === 'angry'), [{ type: 'angry', id }]);
    assert.deepEqual(events.filter(event => event.type === 'comboBreak'), id === 2 ? [{ type: 'comboBreak', was: 1 }] : []);
    assert.deepEqual(events.filter(event => event.type === 'paid'), []);
    assert.equal(sim.state.combo, 0);
    assert.equal(sim.state.bestCombo, 1);
    assert.deepEqual(sim.state.money, { income: 10, tips: 5, comboBonus: 0, total: 15 });
  }
  assert.equal(sim.finished, true);
  assert.equal(sim.result().angryCount, 2);
  assert.equal(sim.result().servedCount, 1);
});

test('普通模式在每档目标少一文与正好达到时给出相应星数', () => {
  const cases = [[79, 0], [80, 1], [139, 1], [140, 2], [189, 2], [190, 3], [191, 3]];
  for (const [total, stars] of cases) {
    // 奶奶满杯给五文小费，调单价使总收入恰好落在要检查的位置。
    const catalog = { ...CATALOG, items: { ...CATALOG.items, green: { name: '绿茶', price: total - 5 } } };
    const sim = new DaySim(singleSeatPlan([grandma()]), { relaxed: false, catalog });
    waitForOrder(sim, 1);
    bringTea(sim, 1, 'green');
    sim.tick(5000);
    assert.equal(sim.finished, true);
    assert.equal(sim.result().total, total);
    assert.equal(sim.result().stars, stars, `收入 ${total} 文`);
  }
});

test('同样是十五文收入，结算时处于轻松模式保底一星，切回普通模式是零星', () => {
  for (const relaxedAtClose of [true, false]) {
    const sim = new DaySim(singleSeatPlan([grandma()]), { relaxed: !relaxedAtClose });
    waitForOrder(sim, 1);
    bringTea(sim, 1, 'green');
    sim.setRelaxed(relaxedAtClose);
    sim.tick(5000);
    assert.equal(sim.finished, true);
    assert.equal(sim.result().relaxed, relaxedAtClose);
    assert.equal(sim.result().total, 15);
    assert.equal(sim.result().stars, relaxedAtClose ? 1 : 0);
  }
});

test('第一天的座位、茶台、出餐台、泡茶时间和三档目标与第八节一致', () => {
  const { customers, ...settings } = DAY1;
  assert.equal(customers.length, 10);
  assert.deepEqual(settings, {
    day: 1, seats: 3, seatPreference: [1, 0, 2], seatDepth: [1, 0.75, 0.5],
    brewSpots: 2, serveSlots: 3, brewMs: 3000, targets: [80, 140, 190],
  });
});

test('第一天十笔到店记录的顺序、毫秒、种类、整份点单和教学标记与第八节一致', () => {
  assert.deepEqual(DAY1.customers.map(({ atMs, kind, order, tutorial }) => [atMs, kind, order, tutorial ?? false]), [
    [0, 'grandma', ['green'], true],
    [4000, 'worker', ['green'], false],
    [12000, 'grandma', ['chrysanthemum'], false],
    [22000, 'worker', ['red'], false],
    [40000, 'grandma', ['green'], false],
    [48000, 'worker', ['red'], false],
    [62000, 'worker', ['green'], false],
    [70000, 'grandma', ['chrysanthemum'], false],
    [84000, 'worker', ['chrysanthemum'], false],
    [92000, 'grandma', ['red'], false],
  ]);
});

// 第一天每人点一杯。机器人看到点单才做茶，每次行动先把现成的茶端给客人。
function attendDayOne(sim: DaySim): DayEvent[] {
  const events: DayEvent[] = [];
  for (const customer of sim.state.customers.filter(customer => customer.phase === 'waiting')) {
    const tea = customer.order[0];
    const counter = sim.state.serve.indexOf(tea);
    const brewer = sim.state.brew.findIndex(slot => slot.phase === 'ready' && slot.tea === tea);
    if (counter < 0 && brewer < 0) continue;
    const result = sim.serve(counter >= 0 ? { at: 'serve', index: counter } : { at: 'brew', index: brewer }, customer.id);
    assert.ok(result.ok, '机器人端出的茶应与点单一致');
    events.push(...result.events);
  }

  // 数清台上和正在泡的茶；同一杯只能留给一位客人。
  const available = [...sim.state.serve, ...sim.state.brew.map(slot => slot.tea)];
  for (const customer of sim.state.customers.filter(customer => customer.phase === 'waiting')) {
    const tea = customer.order[0];
    const reserved = available.indexOf(tea);
    if (reserved >= 0) {
      available.splice(reserved, 1);
    } else if (sim.state.brew.some(slot => slot.phase === 'empty')) {
      events.push(...sim.tapCanister(tea));
    }
  }
  if (sim.state.brew.some(slot => slot.phase === 'leaves')) events.push(...sim.tapKettle());
  return events;
}

const robotCases = [
  { name: '普通模式每六百毫秒看一次，十位全上齐、无人气走、拿三星', relaxed: false, interval: 600, minStars: 3 },
  { name: '轻松模式每六百毫秒看一次，十位全上齐、无人气走、拿三星', relaxed: true, interval: 600, minStars: 3 },
  { name: '轻松模式每六秒才行动一次，也能打烊、无人气走、至少一星', relaxed: true, interval: 6000, minStars: 1 },
];

for (const { name, relaxed, interval, minStars } of robotCases) {
  test(`自动玩完第一天：${name}`, () => {
    const sim = new DaySim(DAY1, { relaxed });
    const events: DayEvent[] = [];
    // 留十分钟营业时间作为防卡死上限，各次行动间都让游戏照常推进。
    for (let elapsed = 0; !sim.finished && elapsed < 600000; elapsed += interval) {
      events.push(...attendDayOne(sim), ...sim.tick(interval));
    }
    assert.equal(sim.finished, true, '机器人应能送走最后一位客人');
    const result = sim.result();
    assert.equal(result.servedCount, 10);
    assert.equal(result.angryCount, 0);
    assert.deepEqual(events.filter(event => event.type === 'angry'), []);
    assert.deepEqual(events.filter(event => event.type === 'paid').map(event => event.id).sort((a, b) => a - b),
      [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    assert.equal(result.income, 112);
    if (minStars === 3) assert.equal(result.stars, 3);
    else assert.ok(result.stars >= 1, '轻松模式打烊至少给一星');
  });
}
