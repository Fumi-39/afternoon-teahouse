import test from 'node:test';
import assert from 'node:assert/strict';
import { DaySim } from '../../src/game/rules/daySim.ts';
import type { DayEvent, DayPlan, ServeFailReason, Spot, SteamPhase } from '../../src/game/rules/types.ts';
import { makePlan } from './fixtures.ts';

const steam: Spot = { at: 'steam', index: 0 };
const counter = (index: number): Spot => ({ at: 'serve', index });

function openShop(overrides: Partial<DayPlan> = {}) {
  const plan = makePlan({
    day: 2,
    seats: 1, seatPreference: [0], seatDepth: [1],
    autoToCounter: false,
    steamers: [{ item: 'xiaolongbao', cookMs: 6000 }],
    customers: [{ atMs: 0, kind: 'grandma', order: ['xiaolongbao'], tutorial: true }],
    ...overrides,
  });
  return new DaySim(plan, { relaxed: false });
}

function checkSteam(sim: DaySim, phase: SteamPhase, count: number) {
  const slot = sim.state.steam[0];
  assert.deepEqual([slot.item, slot.phase, slot.count], ['xiaolongbao', phase, count]);
}

test('不写 steamers 时没有蒸笼，点不存在的编号都失败，既不发事件也不改变状态', () => {
  const oldShop = new DaySim(makePlan(), { relaxed: false });
  assert.deepEqual(oldShop.state.steam, []);
  for (const sim of [oldShop, openShop()]) {
    sim.tick(1);
    const before = structuredClone(sim.state);
    for (const index of [-1, sim.state.steam.length]) {
      assert.deepEqual(sim.tapSteamer(index), { ok: false, events: [] });
      assert.deepEqual(sim.state, before);
    }
  }
});

test('开门就点蒸笼先开始蒸再迎客，忙时再点不重计时，满 6000 毫秒正好出一笼', () => {
  const sim = openShop();
  checkSteam(sim, 'idle', 0);
  assert.deepEqual(sim.tapSteamer(0), { ok: true, events: [
    { type: 'steamStart', steamer: 0, item: 'xiaolongbao' },
    { type: 'customerArrive', id: 1, kind: 'grandma', seat: 0, walkMs: 3200 },
  ] });
  checkSteam(sim, 'steaming', 1);
  assert.equal(sim.state.steam[0].elapsedMs, 0);
  assert.deepEqual(sim.tick(5999).filter(e => e.type === 'steamReady'), []);
  checkSteam(sim, 'steaming', 1);
  assert.equal(sim.state.steam[0].elapsedMs, 5999);
  const before = structuredClone(sim.state);
  assert.deepEqual(sim.tapSteamer(0), { ok: false, events: [{ type: 'steamBusy', steamer: 0 }] });
  assert.deepEqual(sim.state, before);
  assert.deepEqual(sim.tick(1), [{ type: 'steamReady', steamer: 0, item: 'xiaolongbao', count: 1 }]);
  checkSteam(sim, 'ready', 1);
  assert.equal(sim.state.steam[0].readyAtMs, 6000);
  assert.deepEqual(sim.state.serve, [null, null, null]);
  assert.deepEqual(sim.tapSteamer(0), {
    ok: true, events: [{ type: 'steamToCounter', steamer: 0, to: 0, item: 'xiaolongbao' }],
  });
  assert.deepEqual(sim.state.serve, ['xiaolongbao', null, null]);
  checkSteam(sim, 'idle', 0);
});

test('双层蒸着时再点一下多放一笼，一起蒸好；每点一下只取一笼放到最小空格，取完才可以再蒸', () => {
  const sim = openShop({ steamLayers: 2 });
  sim.tapSteamer(0);
  sim.tapSteamer(0);
  sim.tapCanister('green');
  sim.tapCanister('red');
  sim.tapKettle();
  sim.tick(3000);
  sim.moveToCounter(0);
  sim.moveToCounter(1);
  sim.discard(counter(0));
  assert.deepEqual(sim.tick(3000).filter(e => e.type === 'steamReady'), [
    { type: 'steamReady', steamer: 0, item: 'xiaolongbao', count: 2 },
  ]);
  checkSteam(sim, 'ready', 2);
  for (const to of [0, 2]) {
    assert.deepEqual(sim.tapSteamer(0), {
      ok: true, events: [{ type: 'steamToCounter', steamer: 0, to, item: 'xiaolongbao' }],
    });
    if (to === 0) checkSteam(sim, 'ready', 1);
  }
  assert.deepEqual(sim.state.serve, ['xiaolongbao', 'red', 'xiaolongbao']);
  checkSteam(sim, 'idle', 0);
  assert.deepEqual(sim.tapSteamer(0), { ok: true, events: [{ type: 'steamStart', steamer: 0, item: 'xiaolongbao' }] });
  checkSteam(sim, 'steaming', 1);
});

test('双层蒸笼：只点一下就只蒸一笼；蒸到最后一毫秒再放也一起蒸好、不重新计时；放满了再点是 steamBusy', () => {
  // 只点一下：和没买一样，蒸好只有一笼
  const one = openShop({ steamLayers: 2 });
  one.tapSteamer(0);
  assert.deepEqual(one.tick(6000).filter(e => e.type === 'steamReady'), [
    { type: 'steamReady', steamer: 0, item: 'xiaolongbao', count: 1 },
  ]);
  // 蒸到 5999 毫秒再点一下：多放一笼，elapsedMs 不变，1 毫秒以后两笼一起好
  const sim = openShop({ steamLayers: 2 });
  sim.tapSteamer(0);
  sim.tick(5999);
  assert.deepEqual(sim.tapSteamer(0), { ok: true, events: [{ type: 'steamAddLayer', steamer: 0, item: 'xiaolongbao', count: 2 }] });
  checkSteam(sim, 'steaming', 2);
  assert.equal(sim.state.steam[0].elapsedMs, 5999);
  const before = structuredClone(sim.state);
  assert.deepEqual(sim.tapSteamer(0), { ok: false, events: [{ type: 'steamBusy', steamer: 0 }] });
  assert.deepEqual(sim.state, before);
  assert.deepEqual(sim.tick(1), [{ type: 'steamReady', steamer: 0, item: 'xiaolongbao', count: 2 }]);
  checkSteam(sim, 'ready', 2);
  // 没买双层蒸笼：蒸着时再点照旧是 steamBusy
  const single = openShop();
  single.tapSteamer(0);
  assert.deepEqual(single.tapSteamer(0), { ok: false, events: [{ type: 'steamBusy', steamer: 0 }] });
  checkSteam(single, 'steaming', 1);
});

test('出餐台满了每次手动点都报满，空出位置以后仍要再点一次', () => {
  const sim = openShop({ steamLayers: 2, serveSlots: 1 });
  sim.tapSteamer(0);
  sim.tapSteamer(0);
  sim.tick(6000);
  sim.tapSteamer(0);
  const before = structuredClone(sim.state);
  for (let i = 0; i < 2; i++) {
    assert.deepEqual(sim.tapSteamer(0), { ok: false, events: [{ type: 'steamCounterFull', steamer: 0 }] });
    assert.deepEqual(sim.state, before);
  }
  sim.discard(counter(0));
  sim.tick(6000);
  checkSteam(sim, 'ready', 1);
  assert.deepEqual(sim.state.serve, [null]);
  assert.equal(sim.tapSteamer(0).ok, true);
  assert.deepEqual(sim.state.serve, ['xiaolongbao']);
  checkSteam(sim, 'idle', 0);
});

test('从蒸笼直接上菜要蒸好、客人在等且还需要，出餐台满时也能逐笼端走', () => {
  const sim = openShop({
    steamLayers: 2, serveSlots: 1,
    seats: 2, seatPreference: [0, 1], seatDepth: [1, 1],
    customers: [
      { atMs: 0, kind: 'grandma', order: ['xiaolongbao', 'red'], tutorial: true },
      { atMs: 1000, kind: 'worker', order: ['xiaolongbao'] },
    ],
  });
  function reject(id: number, reason: ServeFailReason, events: DayEvent[] = []) {
    const before = structuredClone(sim.state);
    assert.deepEqual(sim.serve(steam, id), { ok: false, reason, events });
    assert.deepEqual(sim.state, before);
  }
  sim.tick(3900);
  reject(1, 'empty');
  sim.tapSteamer(0);
  sim.tapSteamer(0);
  sim.tapCanister('red');
  sim.tapKettle();
  sim.tick(5999);
  sim.moveToCounter(0);
  reject(1, 'notReady');
  sim.tick(1);
  reject(777, 'notWaiting');
  assert.deepEqual(sim.serve(steam, 1), {
    ok: true, events: [{ type: 'served', id: 1, item: 'xiaolongbao', from: steam, complete: false }],
  });
  checkSteam(sim, 'ready', 1);
  assert.deepEqual(sim.state.customers[0].served, ['xiaolongbao']);
  reject(1, 'notWanted', [{ type: 'notWanted', id: 1, item: 'xiaolongbao' }]);
  const last = sim.serve(steam, 2);
  assert.equal(last.ok, true);
  assert.deepEqual(last.events.filter(e => e.type === 'served'), [
    { type: 'served', id: 2, item: 'xiaolongbao', from: steam, complete: true },
  ]);
  assert.deepEqual(last.events.filter(e => e.type === 'paid'), [
    { type: 'paid', id: 2, price: 16, tip: 10, comboBonus: 0, combo: 1, cups: 5 },
  ]);
  assert.deepEqual(sim.state.serve, ['red']);
  checkSteam(sim, 'idle', 0);
});

test('空笼和正在蒸的不能倒，蒸好的每次倒一笼，不扣已赚的钱', () => {
  const sim = openShop({ steamLayers: 2 });
  function cannotDiscard() {
    const before = structuredClone(sim.state);
    assert.deepEqual(sim.discard(steam), { ok: false, events: [] });
    assert.deepEqual(sim.state, before);
  }
  sim.tick(1);
  cannotDiscard();
  sim.tapSteamer(0);
  sim.tapSteamer(0);
  sim.tick(5999);
  cannotDiscard();
  sim.tick(1);
  sim.tapSteamer(0);
  assert.equal(sim.serve(counter(0), 1).ok, true);
  const earned = structuredClone(sim.state.money);
  assert.equal(earned.total, 21);
  assert.deepEqual(sim.discard(steam), {
    ok: true, events: [{ type: 'discarded', from: steam, item: 'xiaolongbao' }],
  });
  checkSteam(sim, 'idle', 0);
  assert.deepEqual(sim.state.money, earned);
  cannotDiscard();
});

test('蒸好的双层放一天也不会坏，倒掉上面一笼，下面一笼还能照价端给客人', () => {
  const sim = openShop({ steamLayers: 2 });
  sim.tapSteamer(0);
  sim.tapSteamer(0);
  sim.tick(6000);
  const before = structuredClone(sim.state.steam);
  assert.deepEqual(sim.tick(24 * 60 * 60 * 1000), []);
  assert.deepEqual(sim.state.steam, before);
  assert.deepEqual(sim.discard(steam), {
    ok: true, events: [{ type: 'discarded', from: steam, item: 'xiaolongbao' }],
  });
  checkSteam(sim, 'ready', 1);
  assert.equal(sim.serve(steam, 1).ok, true);
  assert.equal(sim.state.money.income, 16);
  checkSteam(sim, 'idle', 0);
});

test('同一毫秒先排队、亮单、生气，再泡好、蒸好，最后小伙计先端茶再端点心', () => {
  const sim = openShop({
    seats: 2, seatPreference: [0, 1], seatDepth: [1, 1], queueSpots: 1,
    autoToCounter: true, brewMs: 6000,
    customers: [
      { atMs: 0, kind: 'worker', order: ['xiaolongbao'] },
      { atMs: 48_600, kind: 'grandma', order: ['red'] },
      { atMs: 52_500, kind: 'worker', order: ['green'] },
    ],
  });
  // 小哥 1800 + 700 + 50000 耗尽耐心，奶奶 48600 + 3200 + 700 亮单。
  sim.tick(46_500);
  sim.tapSteamer(0);
  sim.tapCanister('red');
  sim.tapKettle();
  sim.tick(5999);
  assert.deepEqual(sim.tick(1).filter(e => e.type !== 'patience'), [
    { type: 'customerQueue', id: 3, kind: 'worker', walkMs: 720 },
    { type: 'orderShown', id: 2, order: ['red'] },
    { type: 'angry', id: 1 },
    { type: 'teaReady', slot: 0, tea: 'red' },
    { type: 'steamReady', steamer: 0, item: 'xiaolongbao', count: 1 },
    { type: 'toCounter', from: 0, to: 0, item: 'red' },
    { type: 'steamToCounter', steamer: 0, to: 1, item: 'xiaolongbao' },
  ]);
  assert.deepEqual(sim.serve(counter(1), 1), { ok: false, reason: 'notWaiting', events: [] });
});

test('同刻两杯茶和两只双层蒸笼做好，小伙计按茶台优先、编号从小到大逐笼端走', () => {
  const sim = openShop({
    autoToCounter: true, brewMs: 6000, steamLayers: 2, serveSlots: 6,
    steamers: [{ item: 'xiaolongbao', cookMs: 6000 }, { item: 'osmanthus', cookMs: 6000 }],
  });
  sim.tapSteamer(1);
  sim.tapSteamer(1);
  sim.tapSteamer(0);
  sim.tapSteamer(0);
  sim.tapCanister('green');
  sim.tapCanister('red');
  sim.tapKettle();
  sim.tick(5999);
  const events = sim.tick(1);
  // 第 9 节规定同类事件的发生阶段，第 3.6 节规定搬动的先后。
  assert.deepEqual(events.slice(0, 4).map(e => e.type), ['teaReady', 'teaReady', 'steamReady', 'steamReady']);
  assert.deepEqual(events.slice(4), [
    { type: 'toCounter', from: 0, to: 0, item: 'green' },
    { type: 'toCounter', from: 1, to: 1, item: 'red' },
    { type: 'steamToCounter', steamer: 0, to: 2, item: 'xiaolongbao' },
    { type: 'steamToCounter', steamer: 0, to: 3, item: 'xiaolongbao' },
    { type: 'steamToCounter', steamer: 1, to: 4, item: 'osmanthus' },
    { type: 'steamToCounter', steamer: 1, to: 5, item: 'osmanthus' },
  ]);
  assert.deepEqual(sim.state.serve, ['green', 'red', 'xiaolongbao', 'xiaolongbao', 'osmanthus', 'osmanthus']);
  assert.deepEqual(sim.state.steam.map(s => [s.phase, s.count]), [['idle', 0], ['idle', 0]]);
});

test('小伙计只放得下一笼时保留另一笼，玩家上菜后当场补位', () => {
  const sim = openShop({
    autoToCounter: true, steamLayers: 2, serveSlots: 1,
    customers: [{ atMs: 0, kind: 'grandma', order: ['xiaolongbao', 'green'], tutorial: true }],
  });
  sim.tapSteamer(0);
  sim.tapSteamer(0);
  sim.tick(5999);
  assert.deepEqual(sim.tick(1), [
    { type: 'steamReady', steamer: 0, item: 'xiaolongbao', count: 2 },
    { type: 'steamToCounter', steamer: 0, to: 0, item: 'xiaolongbao' },
    { type: 'steamCounterFull', steamer: 0 },
  ]);
  checkSteam(sim, 'ready', 1);
  assert.deepEqual(sim.tick(1000), []);
  assert.deepEqual(sim.serve(counter(0), 1), { ok: true, events: [
    { type: 'served', id: 1, item: 'xiaolongbao', from: counter(0), complete: false },
    { type: 'steamToCounter', steamer: 0, to: 0, item: 'xiaolongbao' },
  ] });
  assert.deepEqual(sim.state.serve, ['xiaolongbao']);
  checkSteam(sim, 'idle', 0);
});

test('出餐台堵住时每只蒸笼每批只报一次，补位按做好时间，早做好的两笼都排在茶前', () => {
  const sim = openShop({
    autoToCounter: true, serveSlots: 1, steamLayers: 2,
    steamers: [{ item: 'xiaolongbao', cookMs: 6000 }, { item: 'osmanthus', cookMs: 5000 }],
  });
  sim.tapCanister('green');
  sim.tapKettle();
  sim.tick(3000);
  for (const i of [0, 0, 1, 1]) sim.tapSteamer(i);
  sim.tick(2500);
  sim.tapCanister('red');
  sim.tapKettle();
  // 绿茶占着唯一的格子，桂花糕、红茶、小笼包分别在 8000、8500、9000 毫秒做好。
  assert.deepEqual(sim.tick(3500), [
    { type: 'steamReady', steamer: 1, item: 'osmanthus', count: 2 },
    { type: 'steamCounterFull', steamer: 1 },
    { type: 'teaReady', slot: 0, tea: 'red' },
    { type: 'counterFull', slot: 0 },
    { type: 'steamReady', steamer: 0, item: 'xiaolongbao', count: 2 },
    { type: 'steamCounterFull', steamer: 0 },
  ]);
  assert.deepEqual(sim.state.steam.map(s => [s.readyAtMs, s.count]), [[9000, 2], [8000, 2]]);
  for (const dt of [1, 16, 500]) assert.deepEqual(sim.tick(dt), []);
  let item = 'green';
  for (const move of [
    { type: 'steamToCounter', steamer: 1, to: 0, item: 'osmanthus' },
    { type: 'steamToCounter', steamer: 1, to: 0, item: 'osmanthus' },
    { type: 'toCounter', from: 0, to: 0, item: 'red' },
    { type: 'steamToCounter', steamer: 0, to: 0, item: 'xiaolongbao' },
    { type: 'steamToCounter', steamer: 0, to: 0, item: 'xiaolongbao' },
  ]) {
    assert.deepEqual(sim.state.serve, [item]);
    assert.deepEqual(sim.discard(counter(0)), {
      ok: true, events: [{ type: 'discarded', from: counter(0), item }, move],
    });
    item = move.item;
  }
  assert.deepEqual(sim.state.serve, ['xiaolongbao']);
  sim.tapSteamer(0);
  sim.tapSteamer(0);
  assert.deepEqual(sim.tick(6000), [
    { type: 'steamReady', steamer: 0, item: 'xiaolongbao', count: 2 },
    { type: 'steamCounterFull', steamer: 0 },
  ]);
});

test('蒸点心、泡茶、上菜后自动补位直到打烊，整段和按 16、10 毫秒推进的事件、状态和结算相同', () => {
  function play(step: number) {
    const sim = openShop({
      autoToCounter: true, serveSlots: 2,
      seats: 2, seatPreference: [0, 1], seatDepth: [1, 1],
      steamers: [{ item: 'xiaolongbao', cookMs: 6000 }, { item: 'osmanthus', cookMs: 5000 }],
      customers: [
        { atMs: 0, kind: 'grandma', order: ['green', 'xiaolongbao'] },
        { atMs: 4000, kind: 'worker', order: ['osmanthus'] },
      ],
    });
    const events: DayEvent[] = [];
    function advance() {
      for (let elapsed = 0; elapsed < 10_000; elapsed += step) events.push(...sim.tick(step));
    }
    events.push(...sim.tapSteamer(0).events, ...sim.tapSteamer(1).events);
    events.push(...sim.tapCanister('green'), ...sim.tapKettle());
    advance();
    const beforeServing = structuredClone(sim.state);
    for (const [slot, id] of [[0, 1], [1, 2], [0, 1]]) {
      const served = sim.serve(counter(slot), id);
      assert.equal(served.ok, true);
      events.push(...served.events);
    }
    advance();
    assert.equal(sim.finished, true);
    assert.equal(sim.result().total, 57); // 10 + 16 + 14，满杯小费 5 + 10，连击奖励 2。
    const compared = events.filter(e => [
      'customerArrive', 'orderShown', 'teaReady', 'toCounter', 'paid', 'customerLeave', 'customerGone',
      'steamStart', 'steamReady', 'steamToCounter',
    ].includes(e.type));
    return { events: compared, beforeServing, state: sim.state, result: sim.result() };
  }
  const expected = play(10_000);
  for (const step of [16, 10]) assert.deepEqual(play(step), expected);
});
