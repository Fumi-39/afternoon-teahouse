import test from 'node:test';
import assert from 'node:assert/strict';
import { CATALOG } from '../../src/data/catalog.ts';
import { DaySim } from '../../src/game/rules/daySim.ts';
import type { CustomerPhase, DayEvent, DayPlan, PlannedCustomer } from '../../src/game/rules/types.ts';
import { makePlan } from './fixtures.ts';

function worker(atMs: number): PlannedCustomer {
  return { atMs, kind: 'worker', order: ['green'] };
}

function grandma(atMs: number): PlannedCustomer {
  return { atMs, kind: 'grandma', order: ['green'] };
}

// 第一位小哥一直占座，除非给他上茶。第二位 1000 进门，走 720 毫秒，1720 开始等座。
const first = { ...worker(0), tutorial: true };
const queuedAt = 1720;
const tea = { at: 'serve', index: 0 } as const;

function openShop(options: Partial<DayPlan> = {}, relaxed = false, catalog = CATALOG) {
  const plan = makePlan({
    seats: 1, seatPreference: [0], seatDepth: [1], brewMs: 1,
    customers: [first, worker(1000)], ...options,
  });
  return new DaySim(plan, { relaxed, catalog });
}

function guest(sim: DaySim, id: number) {
  const found = sim.state.customers.find(customer => customer.id === id);
  assert.ok(found, `第 ${id} 位客人应当在店里`);
  return found;
}

function checkPhase(sim: DaySim, id: number, phase: CustomerPhase, left: number, total: number) {
  const c = guest(sim, id);
  assert.deepEqual([c.phase, c.phaseLeftMs, c.phaseTotalMs], [phase, left, total]);
}

function checkWorker(sim: DaySim, id: number, remainingMs: number, cups: number) {
  const c = guest(sim, id);
  assert.equal(c.cups, cups);
  assert.ok(Math.abs(c.patience - remainingMs / 50000) < 1e-12,
    `第 ${id} 位小哥剩余耐心应为 ${remainingMs}/50000，实际比例为 ${c.patience}`);
}

function eventsOf<T extends DayEvent['type']>(events: DayEvent[], type: T) {
  return events.filter((event): event is Extract<DayEvent, { type: T }> => event.type === type);
}

// 最深的座位，首位小哥 1800 坐下、2500 亮单。马上上齐，3900 起身、5700 走完。
function serveFirst(sim: DaySim) {
  sim.tapCanister('green');
  sim.tapKettle();
  sim.tick(2500);
  assert.equal(sim.serve(tea, 1).ok, true);
}

for (const setting of [{}, { queueSpots: 0 }]) {
  test(`排队位${'queueSpots' in setting ? '为零' : '不写'}时，座满只在门外等，座位空出直接进店`, () => {
    const sim = openShop(setting);
    sim.tapCanister('green');
    sim.tapKettle();
    const events = sim.tick(60000);
    assert.deepEqual(events.map(e => e.type), ['teaReady', 'toCounter', 'customerSeated', 'orderShown']);
    assert.deepEqual(sim.state.customers.map(c => c.id), [1]);
    assert.deepEqual([sim.state.outside, sim.state.waitingToArrive], [1, 1]);
    assert.equal(sim.serve(tea, 1).ok, true);
    assert.deepEqual(sim.tick(3199), [{ type: 'customerLeave', id: 1, angry: false, walkMs: 1800 }]);
    assert.deepEqual(sim.tick(1), [
      { type: 'customerGone', id: 1, seat: 0 },
      { type: 'customerArrive', id: 2, kind: 'worker', seat: 0, walkMs: 1800 },
    ]);
    assert.equal(sim.state.outside, 0);
    checkWorker(sim, 2, 50000, 5);
  });
}

test('门口走路和站定时都没有座位、不亮单、不能上菜，门外等过满耐心时长也不扣耐心', () => {
  const sim = openShop({ queueSpots: 1, customers: [first, worker(1000), grandma(2000), worker(2000)] });
  sim.tapCanister('green');
  sim.tapKettle();
  sim.tick(999);
  assert.equal(sim.state.outside, 0);
  assert.deepEqual(sim.tick(1), [{ type: 'customerQueue', id: 2, kind: 'worker', walkMs: 720 }]);
  checkPhase(sim, 2, 'queueing', 720, 720);
  assert.deepEqual(sim.tick(719), []);
  checkPhase(sim, 2, 'queueing', 1, 720);
  for (const phase of ['queueing', 'queued']) {
    if (phase === 'queued') assert.deepEqual(sim.tick(1), [{ type: 'customerQueued', id: 2 }]);
    assert.equal(guest(sim, 2).phase, phase);
    assert.equal(guest(sim, 2).seat, null);
    checkWorker(sim, 2, 50000, 5);
    const before = structuredClone(sim.state);
    assert.deepEqual(sim.serve(tea, 2), { ok: false, reason: 'notWaiting', events: [] });
    assert.deepEqual(sim.state, before);
  }
  sim.tick(1999 - queuedAt);
  assert.equal(sim.state.outside, 0);
  assert.deepEqual(sim.tick(1), []);
  assert.deepEqual([sim.state.outside, sim.state.waitingToArrive], [2, 2]);
  const wait = sim.tick(78000);
  assert.deepEqual(eventsOf(wait, 'orderShown'), [{ type: 'orderShown', id: 1, order: ['green'] }]);
  assert.deepEqual(sim.state.customers.map(c => c.id), [1, 2]);
  assert.equal(sim.state.angryCount, 0);
  assert.equal(sim.serve(tea, 1).ok, true);
  sim.tick(3199);
  assert.deepEqual(sim.tick(1), [
    { type: 'customerGone', id: 1, seat: 0 },
    { type: 'customerSeat', id: 2, seat: 0, walkMs: 1080 },
    { type: 'customerQueue', id: 3, kind: 'grandma', walkMs: 1280 },
  ]);
  assert.deepEqual([sim.state.outside, sim.state.waitingToArrive], [1, 1]);
  assert.deepEqual([guest(sim, 3).patience, guest(sim, 3).cups], [1, 5]);
  assert.deepEqual(sim.tick(1280).at(-1), { type: 'customerQueued', id: 3 });
  assert.equal(guest(sim, 3).patience, 1);
});

test('暂停到店后，去坐不用等一秒，已到点的门外客人仍要按上次进门时刻等够一秒', () => {
  const sim = openShop({ queueSpots: 1, customers: [first, worker(4900), worker(5000), worker(5001)] });
  serveFirst(sim);
  sim.tick(2500);
  sim.holdArrivals(true);
  assert.equal(sim.state.outside, 1);
  assert.deepEqual(sim.tick(699), [{ type: 'customerQueued', id: 2 }]);
  assert.deepEqual(sim.tick(1), [
    { type: 'customerGone', id: 1, seat: 0 },
    { type: 'customerSeat', id: 2, seat: 0, walkMs: 1080 },
  ]);
  assert.deepEqual(sim.tick(199), []);
  assert.equal(sim.state.outside, 1);
  assert.deepEqual(sim.tick(1), [{ type: 'customerQueue', id: 3, kind: 'worker', walkMs: 720 }]);
  assert.deepEqual([sim.state.arrivalClockMs, sim.state.outside, sim.state.waitingToArrive], [5000, 0, 1]);
  sim.holdArrivals(false);
  sim.tick(1);
  assert.equal(sim.state.outside, 1);
});

for (const queueSpots of [1, 2]) {
  test(`门口能站 ${queueSpots} 位时，座位空了也不能越过还在走向门口的奶奶`, () => {
    const sim = openShop({ queueSpots, customers: [first, grandma(4600), worker(5701)] });
    serveFirst(sim);
    sim.tick(3200);
    assert.deepEqual(sim.state.customers.map(c => [c.id, c.phase, c.seat]), [[2, 'queueing', null]]);
    const join = { type: 'customerQueue', id: 3, kind: 'worker', walkMs: 720 };
    assert.deepEqual(sim.tick(1), queueSpots === 1 ? [] : [join]);
    assert.equal(sim.state.outside, queueSpots === 1 ? 1 : 0);
    assert.deepEqual(sim.tick(178), []);
    checkPhase(sim, 2, 'queueing', 1, 1280);
    assert.deepEqual(sim.tick(1), [
      { type: 'customerQueued', id: 2 },
      { type: 'customerSeat', id: 2, seat: 0, walkMs: 1920 },
      ...(queueSpots === 1 ? [join] : []),
    ]);
    assert.equal(sim.state.outside, 0);
    assert.equal(guest(sim, 3).seat, null);
  });
}

test('两个座位同时空出按排队先后和座位偏好入座，耐心接着用，离店走全程', () => {
  const sim = openShop({
    seats: 2, seatPreference: [1, 0], seatDepth: [0.5, 0.751], queueSpots: 2,
    customers: [first, { ...worker(1000), tutorial: true }, worker(2000), grandma(3000)],
  });
  sim.tapCanister('green');
  sim.tapCanister('green');
  sim.tapKettle();
  // 1 号座走 1621 毫秒，0 号座走 1440 毫秒。两人都在 24719 走完。
  sim.tick(21698);
  assert.equal(sim.serve(tea, 1).ok, true);
  sim.tick(181);
  assert.equal(sim.serve({ at: 'serve', index: 1 }, 2).ok, true);
  sim.tick(2839);
  assert.deepEqual(sim.state.customers.map(c => c.phase), ['leaving', 'leaving', 'queued', 'queued']);
  const freed = sim.tick(1);
  assert.deepEqual(freed.map(e => e.type), ['customerGone', 'customerGone', 'customerSeat', 'customerSeat']);
  // 小哥走 1800 × (0.2 + 0.4 × 0.751) = 900.72，奶奶走 3200 × 0.4 = 1280。
  assert.deepEqual(eventsOf(freed, 'customerSeat'), [
    { type: 'customerSeat', id: 3, seat: 1, walkMs: 901 },
    { type: 'customerSeat', id: 4, seat: 0, walkMs: 1280 },
  ]);
  assert.deepEqual([guest(sim, 3).seat, guest(sim, 4).seat], [1, 0]);
  // 第三位在 2720 站好，等座 21999 毫秒，耗掉 10999.5。走向座位、想单都不扣，半毫秒也保留。
  checkWorker(sim, 3, 39000.5, 4);
  sim.tick(900);
  checkPhase(sim, 3, 'entering', 1, 901);
  assert.deepEqual(sim.tick(1), [{ type: 'customerSeated', id: 3 }]);
  checkPhase(sim, 3, 'ordering', 700, 700);
  assert.deepEqual(sim.tick(699), [{ type: 'customerSeated', id: 4 }]);
  assert.deepEqual(sim.tick(1), [{ type: 'orderShown', id: 3, order: ['green'] }]);
  assert.equal(guest(sim, 3).phase, 'waiting');
  checkWorker(sim, 3, 39000.5, 4);
  sim.tapCanister('green');
  sim.tapKettle();
  sim.tick(9000);
  checkWorker(sim, 3, 30000.5, 4);
  assert.deepEqual(sim.tick(1), [{ type: 'patience', id: 3, cups: 3 }]);
  checkWorker(sim, 3, 29999.5, 3);
  assert.deepEqual(eventsOf(sim.serve(tea, 3).events, 'paid'), [
    { type: 'paid', id: 3, price: 10, tip: 6, comboBonus: 0, combo: 0, cups: 3 },
  ]);
  assert.deepEqual(sim.tick(1400), [{ type: 'customerLeave', id: 3, angry: false, walkMs: 1621 }]);
  sim.tick(1620);
  checkPhase(sim, 3, 'leaving', 1, 1621);
  assert.deepEqual(sim.tick(1), [{ type: 'customerGone', id: 3, seat: 1 }]);
});

for (const slowdown of [undefined, 1, 2, 4]) {
  for (const relaxed of [false, true]) {
    test(`${relaxed ? '轻松' : '普通'}模式排队，queueSlowdown ${slowdown ?? '不写'} 时逐杯检查耐心和不耐烦提醒`, () => {
      const setting = slowdown === undefined ? {} : { queueSlowdown: slowdown };
      const sim = openShop({ queueSpots: 1, ...setting }, relaxed);
      sim.tick(queuedAt);
      const factor = (slowdown ?? 2) * (relaxed ? 2 : 1);
      const cupMs = 10000 * factor;
      sim.tick(1);
      checkWorker(sim, 2, 50000 - 1 / factor, 5);
      for (const cups of [4, 3, 2, 1]) {
        const before = sim.tick(cupMs - (cups === 4 ? 2 : 1));
        assert.deepEqual(eventsOf(before, 'patience'), []);
        assert.deepEqual(eventsOf(before, 'impatient'), []);
        checkWorker(sim, 2, cups * 10000 + 1 / factor, cups + 1);
        const boundary = sim.tick(1);
        checkWorker(sim, 2, cups * 10000, cups);
        assert.deepEqual(eventsOf(boundary, 'patience'), [{ type: 'patience', id: 2, cups }]);
        assert.deepEqual(eventsOf(boundary, 'impatient'), cups === 2 ? [{ type: 'impatient', id: 2 }] : []);
      }
      if (relaxed) {
        assert.deepEqual(sim.tick(cupMs - factor), []);
        checkWorker(sim, 2, 1, 1);
        assert.deepEqual(sim.tick(500000), []);
        checkWorker(sim, 2, 1, 1);
        assert.equal(guest(sim, 2).phase, 'queued');
        assert.equal(sim.state.angryCount, 0);
      } else {
        assert.deepEqual(sim.tick(cupMs - 1), []);
        checkWorker(sim, 2, 1 / factor, 1);
        const end = sim.tick(1);
        checkWorker(sim, 2, 0, 0);
        assert.deepEqual(eventsOf(end, 'patience'), [{ type: 'patience', id: 2, cups: 0 }]);
        assert.deepEqual(eventsOf(end, 'impatient'), []);
        assert.deepEqual(eventsOf(end, 'angry'), [{ type: 'angry', id: 2 }]);
      }
    });
  }
}

test('门口切到轻松不补耐心，切回普通只把不足一杯的补到一杯', () => {
  const sim = openShop({ queueSpots: 2, customers: [first, worker(1000), worker(86000)] });
  sim.tick(87720);
  checkWorker(sim, 2, 7000, 1);
  checkWorker(sim, 3, 49500, 5);
  sim.setRelaxed(true);
  checkWorker(sim, 2, 7000, 1);
  sim.tick(8000);
  checkWorker(sim, 2, 5000, 1);
  sim.setRelaxed(false);
  checkWorker(sim, 2, 10000, 1);
  checkWorker(sim, 3, 47500, 5);
  sim.tick(19999);
  checkWorker(sim, 2, 0.5, 1);
  assert.deepEqual(eventsOf(sim.tick(1), 'angry'), [{ type: 'angry', id: 2 }]);
});

test('教学客人在门口不减耐心，普通和轻松模式都不亮单也不生气', () => {
  for (const relaxed of [false, true]) {
    const sim = openShop({ queueSpots: 1, customers: [first, { ...worker(1000), tutorial: true }] }, relaxed);
    sim.tick(2500);
    assert.deepEqual(sim.tick(500000), []);
    assert.equal(guest(sim, 2).phase, 'queued');
    checkWorker(sim, 2, 50000, 5);
    assert.equal(sim.finished, false);
  }
});

test('门口耐心归零打断连击，不收钱，最后一位生气走出门口才打烊', () => {
  // 把小哥的满耐心缩为 2800，第二位在 1720 + 2800 = 4520 生气，第一位 5700 离店。
  const catalog = { ...CATALOG, kinds: { ...CATALOG.kinds, worker: { ...CATALOG.kinds.worker, patienceMs: 2800 } } };
  const sim = openShop({ queueSpots: 1, queueSlowdown: 1 }, false, catalog);
  serveFirst(sim);
  sim.tick(2019);
  assert.equal(guest(sim, 2).phase, 'queued');
  assert.deepEqual([sim.state.combo, sim.state.angryCount], [1, 0]);
  const end = sim.tick(1);
  assert.deepEqual(eventsOf(end, 'angry'), [{ type: 'angry', id: 2 }]);
  assert.deepEqual(eventsOf(end, 'comboBreak'), [{ type: 'comboBreak', was: 1 }]);
  assert.deepEqual(eventsOf(end, 'paid'), []);
  checkPhase(sim, 2, 'angry', 1200, 1200);
  assert.deepEqual([sim.state.combo, sim.state.bestCombo, sim.state.angryCount], [0, 1, 1]);
  assert.deepEqual(sim.tick(1180), [{ type: 'customerGone', id: 1, seat: 0 }]);
  assert.equal(sim.finished, false);
  sim.tick(19);
  checkPhase(sim, 2, 'angry', 1, 1200);
  assert.deepEqual(sim.tick(1), [{ type: 'customerLeave', id: 2, angry: true, walkMs: 720 }]);
  sim.tick(719);
  checkPhase(sim, 2, 'leaving', 1, 720);
  assert.equal(guest(sim, 2).seat, null);
  assert.equal(sim.finished, false);
  assert.deepEqual(sim.tick(1), [{ type: 'customerGone', id: 2, seat: null }]);
  assert.equal(sim.finished, true);
  assert.deepEqual(sim.state.customers, []);
  assert.deepEqual(sim.state.money, { income: 10, tips: 10, comboBonus: 0, total: 20 });
  assert.deepEqual([sim.result().servedCount, sim.result().angryCount], [1, 1]);
});

test('只剩走向门口的客人也不拨快到店时钟，站好的同一毫秒就能去坐', () => {
  // 用非整百的步行基准检验四舍五入。3202 × 0.4 = 1280.8，门口到座位是 3202 × 0.6。
  const catalog = { ...CATALOG, kinds: { ...CATALOG.kinds, grandma: { ...CATALOG.kinds.grandma, walkBaseMs: 3202 } } };
  const sim = openShop({ queueSpots: 1, customers: [first, grandma(4700), worker(90000)] }, false, catalog);
  serveFirst(sim);
  assert.deepEqual(eventsOf(sim.tick(2200), 'customerQueue'), [
    { type: 'customerQueue', id: 2, kind: 'grandma', walkMs: 1281 },
  ]);
  sim.tick(1000);
  assert.deepEqual(sim.state.customers.map(c => c.phase), ['queueing']);
  assert.equal(sim.state.arrivalClockMs, 5700);
  sim.tick(280);
  for (let i = 0; i < 9; i++) assert.deepEqual(sim.tick(0.1), []);
  checkPhase(sim, 2, 'queueing', 1, 1281);
  assert.deepEqual(sim.tick(0.1), [
    { type: 'customerQueued', id: 2 },
    { type: 'customerSeat', id: 2, seat: 0, walkMs: 1921 },
  ]);
  assert.equal(sim.state.arrivalClockMs, 5981);
});

test('只有站定等座的客人时不拨钟，他完全离店后才把下次到店缩到两秒', () => {
  // 专门隔离 queued 对时钟的影响。若安排座位，客人站好就会去坐，或另有占座的客人。
  const sim = openShop({
    seats: 0, seatPreference: [], seatDepth: [], queueSpots: 1, queueSlowdown: 1,
    customers: [worker(0), worker(90000)],
  });
  sim.tick(720 + 49999);
  assert.deepEqual(sim.state.customers.map(c => c.phase), ['queued']);
  assert.equal(sim.state.arrivalClockMs, 50719);
  checkWorker(sim, 1, 1, 1);
  sim.tick(1 + 1200 + 719);
  assert.equal(sim.state.arrivalClockMs, 52639);
  assert.deepEqual(sim.tick(1), [{ type: 'customerGone', id: 1, seat: null }]);
  assert.deepEqual(sim.tick(1999), []);
  assert.equal(sim.state.arrivalClockMs, 89999);
  assert.deepEqual(sim.tick(1), [{ type: 'customerQueue', id: 2, kind: 'worker', walkMs: 720 }]);
});

test('同刻走完、泡好、蒸好时，先完成这一轮的出餐，再让队首去坐、门外的进门', () => {
  const sim = openShop({
    queueSpots: 1, customers: [first, worker(3000), grandma(4000)],
    brewMs: 1600, steamers: [{ item: 'xiaolongbao', cookMs: 3200 }],
  });
  serveFirst(sim);
  sim.tapSteamer(0);
  sim.tick(1600);
  sim.tapCanister('red');
  sim.tapKettle();
  sim.tick(1599);
  assert.equal(sim.state.outside, 1);
  assert.deepEqual(sim.tick(1), [
    { type: 'customerGone', id: 1, seat: 0 },
    { type: 'teaReady', slot: 0, tea: 'red' },
    { type: 'steamReady', steamer: 0, item: 'xiaolongbao', count: 1 },
    { type: 'toCounter', from: 0, to: 0, item: 'red' },
    { type: 'steamToCounter', steamer: 0, to: 1, item: 'xiaolongbao' },
    { type: 'customerSeat', id: 2, seat: 0, walkMs: 1080 },
    { type: 'customerQueue', id: 3, kind: 'grandma', walkMs: 1280 },
  ]);
});

test('座位腾出和门口耐心归零在同一毫秒，先走完再生气，不会在下一轮去坐', () => {
  // 5700 才腾出座位；第二位从 1720 等到 5700，正好用完 3980 毫秒。
  const catalog = { ...CATALOG, kinds: { ...CATALOG.kinds, worker: { ...CATALOG.kinds.worker, patienceMs: 3980 } } };
  const sim = openShop({ queueSpots: 1, queueSlowdown: 1 }, false, catalog);
  serveFirst(sim);
  sim.tick(3199);
  const events = sim.tick(1).filter(e => e.type !== 'patience' && e.type !== 'comboBreak');
  assert.deepEqual(events, [
    { type: 'customerGone', id: 1, seat: 0 },
    { type: 'angry', id: 2 },
  ]);
  assert.deepEqual([guest(sim, 2).phase, guest(sim, 2).seat], ['angry', null]);
});

// 第 9 节只比较指定事件的内容和次序。每隔十秒上一次菜，期间有进门、排队、补位和离店。
function playQueue(step: number, relaxed: boolean) {
  const sim = openShop({
    queueSpots: 1, queueSlowdown: 4, brewMs: 3000, steamers: [{ item: 'xiaolongbao', cookMs: 6000 }],
    customers: [first, worker(1000), { ...grandma(2000), order: ['xiaolongbao'] }, worker(3000)],
  }, relaxed);
  const events: DayEvent[] = [];
  const checkpoints = [];
  function advance(ms: number) {
    for (let left = ms; left > 0; left -= step) events.push(...sim.tick(Math.min(left, step)));
    checkpoints.push(structuredClone(sim.state));
  }
  events.push(...sim.tapCanister('green'), ...sim.tapCanister('green'), ...sim.tapKettle(), ...sim.tapSteamer(0).events);
  for (const [id, index] of [[1, 0], [2, 1], [3, 2], [4, 0]]) {
    advance(10000);
    const delivery = sim.serve({ at: 'serve', index }, id);
    assert.equal(delivery.ok, true);
    events.push(...delivery.events);
    if (id === 3) events.push(...sim.tapCanister('green'), ...sim.tapKettle());
  }
  advance(3200);
  assert.equal(sim.finished, true);
  assert.equal(sim.result().total, 46 + 35 + 12);
  for (const type of ['customerQueue', 'customerQueued', 'customerSeat'] as const) {
    assert.deepEqual(eventsOf(events, type).map(e => e.id), [2, 3, 4]);
  }
  const compared = [
    'customerArrive', 'orderShown', 'teaReady', 'toCounter', 'paid', 'customerLeave', 'customerGone',
    'customerQueue', 'customerQueued', 'customerSeat', 'steamStart', 'steamReady', 'steamToCounter',
  ];
  return { events: events.filter(e => compared.includes(e.type)), checkpoints, result: sim.result() };
}

for (const relaxed of [false, true]) {
  test(`${relaxed ? '轻松' : '普通'}模式排队，整段十秒和分成 16、10 毫秒的事件、状态、结算相同`, () => {
    const expected = playQueue(10000, relaxed);
    for (const step of [16, 10]) assert.deepEqual(playQueue(step, relaxed), expected);
  });
}

// 小克补（2026-12-18）：门口生气的客人走出门（customerGone）以后，门口的位子才空出来（docs/rules.md 4.6），
// 不然下一位会走到还站着生气的人身上
test('门口的客人生气了，要等他走出门，下一位才能站到门口', () => {
  const catalog = { ...CATALOG, kinds: { ...CATALOG.kinds, worker: { ...CATALOG.kinds.worker, patienceMs: 2000 } } };
  const sim = openShop({ queueSpots: 1, queueSlowdown: 1, customers: [first, worker(1000), worker(4000)] }, false, catalog);
  const events: DayEvent[] = [];
  let goneAt = -1;
  let queuedAt3 = -1;
  for (let t = 1; t <= 9000; t++) {
    const batch = sim.tick(1);
    events.push(...batch);
    if (batch.some(e => e.type === 'customerGone' && e.id === 2)) goneAt = t;
    if (batch.some(e => e.type === 'customerQueue' && e.id === 3)) queuedAt3 = t;
  }
  assert.deepEqual(eventsOf(events, 'angry')[0], { type: 'angry', id: 2 });
  assert.ok(goneAt > 4000, `第 2 位应该在 4000 以后才走出门，实际 ${goneAt}`);
  assert.equal(queuedAt3, goneAt, '第 3 位应该在第 2 位走出门的那一刻站到门口');
  const gone = events.findIndex(e => e.type === 'customerGone' && e.id === 2);
  const queue = events.findIndex(e => e.type === 'customerQueue' && e.id === 3);
  assert.ok(gone < queue);
  assert.deepEqual(eventsOf(events, 'customerGone').find(e => e.id === 2), { type: 'customerGone', id: 2, seat: null });
});