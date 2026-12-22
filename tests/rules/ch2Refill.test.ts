// 第二章的续点（画画姑娘）和不会走的客人（船伯），docs/rules.md 12.5。
// 期望值都从规则推出来，不看 daySim.ts 里第二章的写法。
import test from 'node:test';
import assert from 'node:assert/strict';
import { CH2_CATALOG } from '../../src/data/ch2/catalog.ts';
import { DaySim } from '../../src/game/rules/daySim.ts';
import type { DayEvent, DayPlan, PlannedCustomer, Spot } from '../../src/game/rules/types.ts';
import { makePlan } from './fixtures.ts';

const counter = (index: number): Spot => ({ at: 'serve', index });
const BOARD: Spot = { at: 'board', index: 0 };

// 座位最深：姑娘走 2400、想 700，3100 亮单；满耐心 70000，一个茶杯 14000。
// 船伯走 3200、想 700，3900 亮单；满耐心 75000，一个茶杯 15000。
const ASKED = 3100;
const BOATMAN_ASKED = 3900;
const painter = (extra: Partial<PlannedCustomer> = {}): PlannedCustomer =>
  ({ kind: 'painter', atMs: 0, order: ['lotus'], then: ['red'], ...extra });
const boatman = (extra: Partial<PlannedCustomer> = {}): PlannedCustomer =>
  ({ kind: 'boatman', atMs: 0, order: ['lotus'], staysCalm: true, ...extra });

function openPavilion(customers: PlannedCustomer[], plan: Partial<DayPlan> = {}, relaxed = false) {
  return new DaySim(makePlan({
    day: 13, seatPreference: [0, 1, 2], seatDepth: [1, 1, 1], autoToCounter: false,
    honey: true, board: { item: 'lotus' }, drinkMs: 6000, customers, ...plan,
  }), { relaxed, catalog: CH2_CATALOG });
}

/** 泡一杯红茶放到出餐台 0 号格（不写 coolMs，放着不会凉） */
function redOnCounter(sim: DaySim) {
  sim.tapCanister('red');
  sim.tapKettle();
  sim.tick(3000);
  assert.equal(sim.moveToCounter(0).ok, true);
  assert.equal(sim.state.serve[0], 'red');
}

function guest(sim: DaySim, id = 1) {
  const c = sim.state.customers.find((x) => x.id === id);
  assert.ok(c, `第 ${id} 位应当在店里`);
  return c;
}

function near(actual: number, expected: number) {
  assert.ok(Math.abs(actual - expected) < 1e-12, `应为 ${expected}，实际 ${actual}`);
}

const noPatience = (events: DayEvent[]) => events.filter((e) => e.type !== 'patience' && e.type !== 'impatient');
const types = (events: DayEvent[]) => events.map((e) => e.type);

// ---------------- 续点 ----------------

test('头一样上齐不付钱，坐着喝 6000 毫秒；喝完 order 换成续点的、served 清空，再上齐才一起付', () => {
  const sim = openPavilion([painter()]);
  redOnCounter(sim);
  sim.tick(ASKED - 3000);
  assert.deepEqual(guest(sim).order, ['lotus']);
  assert.deepEqual(sim.serve(BOARD, 1), {
    ok: true,
    events: [
      { type: 'served', id: 1, item: 'lotus', from: BOARD, complete: false },
      { type: 'drinking', id: 1, ms: 6000 },
    ],
  });
  const c = guest(sim);
  assert.deepEqual([c.phase, c.phaseLeftMs, c.phaseTotalMs], ['drinking', 6000, 6000]);
  assert.deepEqual([c.order, c.served], [['lotus'], ['lotus']]);
  assert.deepEqual(sim.state.money, { income: 0, tips: 0, comboBonus: 0, total: 0 });
  assert.deepEqual([sim.state.servedCount, sim.state.combo], [0, 0]);

  assert.deepEqual(sim.tick(5999), []);
  assert.equal(guest(sim).phaseLeftMs, 1);
  assert.deepEqual(sim.tick(1), [{ type: 'orderMore', id: 1, order: ['red'] }]);
  const again = guest(sim);
  assert.deepEqual([again.phase, again.phaseLeftMs, again.phaseTotalMs], ['waiting', 0, 0]);
  assert.deepEqual([again.order, again.served, again.cups], [['red'], [], 5]);

  assert.deepEqual(sim.serve(counter(0), 1).events, [
    { type: 'served', id: 1, item: 'red', from: counter(0), complete: true },
    { type: 'paid', id: 1, price: 28, tip: 10, comboBonus: 0, combo: 1, cups: 5 },
  ]);
  assert.deepEqual(sim.state.money, { income: 28, tips: 10, comboBonus: 0, total: 38 });
  assert.equal(sim.state.servedCount, 1);
  // 之后和别的客人一样：开心 1400、走 2400
  assert.deepEqual(types(sim.tick(3800)), ['customerLeave', 'customerGone']);
  assert.equal(sim.finished, true);
});

test('drinkMs 照设定；不写是 6000', () => {
  for (const [drinkMs, ms] of [[2500, 2500], [undefined, 6000]] as const) {
    const plan = makePlan({
      seatDepth: [1, 1, 1], autoToCounter: false, board: { item: 'lotus' }, customers: [painter()],
      ...(drinkMs === undefined ? {} : { drinkMs }),
    });
    const sim = new DaySim(plan, { relaxed: false, catalog: CH2_CATALOG });
    sim.tick(ASKED);
    assert.deepEqual(sim.serve(BOARD, 1).events.at(-1), { type: 'drinking', id: 1, ms });
    assert.deepEqual(sim.tick(ms - 1), []);
    assert.deepEqual(types(sim.tick(1)), ['orderMore']);
  }
});

test('头几样是两样：上了第一样只是补一个茶杯，两样都上齐才开始喝', () => {
  const sim = openPavilion([painter({ order: ['lotus', 'red'], then: ['lotusHoney', 'red'] })]);
  redOnCounter(sim);
  sim.tick(ASKED - 3000);
  assert.deepEqual(types(sim.serve(BOARD, 1).events), ['served']);
  assert.equal(guest(sim).phase, 'waiting');
  assert.deepEqual(types(sim.serve(counter(0), 1).events), ['served', 'drinking']);
  assert.deepEqual(sim.tick(6000), [{ type: 'orderMore', id: 1, order: ['lotusHoney', 'red'] }]);
  // 续点里没有原味糖藕了
  assert.deepEqual(sim.serve(BOARD, 1), {
    ok: false, reason: 'notWanted', events: [{ type: 'notWanted', id: 1, item: 'lotus' }],
  });
  sim.tapBoard();
  sim.drizzle(counter(0));
  // 续点的也是一样一样上；续点只有一回，上齐就付
  assert.deepEqual(sim.serve(counter(0), 1).events, [
    { type: 'served', id: 1, item: 'lotusHoney', from: counter(0), complete: false },
  ]);
  redOnCounter(sim);
  assert.deepEqual(sim.serve(counter(0), 1).events, [
    { type: 'served', id: 1, item: 'red', from: counter(0), complete: true },
    { type: 'paid', id: 1, price: 16 + 12 + 20 + 12, tip: 10, comboBonus: 0, combo: 1, cups: 5 },
  ]);
});

test('续点的和头一回一样也行：前后各付一份', () => {
  const sim = openPavilion([painter({ then: ['lotus'] })]);
  sim.tick(ASKED);
  sim.serve(BOARD, 1);
  sim.tick(6000);
  assert.deepEqual(guest(sim).served, []);
  assert.deepEqual(sim.serve(BOARD, 1).events.at(-1), {
    type: 'paid', id: 1, price: 32, tip: 10, comboBonus: 0, combo: 1, cups: 5,
  });
});

test('喝的时候不能上菜（notWaiting），连续点的那一样也要等亮出来', () => {
  const sim = openPavilion([painter()]);
  redOnCounter(sim);
  sim.tick(ASKED - 3000);
  sim.serve(BOARD, 1);
  sim.tick(5999);
  const before = structuredClone(sim.state);
  assert.deepEqual(sim.serve(counter(0), 1), { ok: false, reason: 'notWaiting', events: [] });
  assert.deepEqual(sim.serve(BOARD, 1), { ok: false, reason: 'notWaiting', events: [] });
  assert.deepEqual(sim.state, before);
  sim.tick(1);
  assert.equal(sim.serve(counter(0), 1).ok, true);
});

test('头几样上齐时补一个茶杯（先报 patience 再报 drinking），喝的时候耐心不减，喝完接着减', () => {
  const sim = openPavilion([painter()]);
  redOnCounter(sim);
  // 等了 30000：剩 40000，3 杯；补 14000 是 54000，4 杯
  sim.tick(ASKED - 3000 + 30000);
  assert.equal(guest(sim).cups, 3);
  assert.deepEqual(sim.serve(BOARD, 1).events, [
    { type: 'served', id: 1, item: 'lotus', from: BOARD, complete: false },
    { type: 'patience', id: 1, cups: 4 },
    { type: 'drinking', id: 1, ms: 6000 },
  ]);
  near(guest(sim).patience, 54000 / 70000);
  sim.tick(5999);
  near(guest(sim).patience, 54000 / 70000);
  sim.tick(1);
  near(guest(sim).patience, 54000 / 70000);
  // 再等 12000 剩正好 42000，是 3 杯
  assert.deepEqual(sim.tick(11999), []);
  assert.deepEqual(sim.tick(1), [{ type: 'patience', id: 1, cups: 3 }]);
  assert.deepEqual(sim.serve(counter(0), 1).events.at(-1), {
    type: 'paid', id: 1, price: 28, tip: 6, comboBonus: 0, combo: 0, cups: 3,
  });
});

test('补的那一个茶杯最多补满', () => {
  const sim = openPavilion([painter()]);
  sim.tick(ASKED + 5000);
  sim.serve(BOARD, 1);
  assert.deepEqual([guest(sim).patience, guest(sim).cups], [1, 5]);
});

test('连击只在最后付钱时算一次：满杯加一位、奖励接着前面的；掉了杯就断', () => {
  const others: PlannedCustomer[] = [{ kind: 'worker', atMs: 1000, order: ['lotus'] }];
  const good = openPavilion([painter({ then: ['lotus'] }), ...others]);
  good.tick(ASKED);
  good.serve(BOARD, 1);
  good.tick(400); // 3500：小哥 1000 到店，走 1800、想 700
  assert.equal(good.serve(BOARD, 2).ok, true);
  assert.equal(good.state.combo, 1);
  good.tick(5600);
  const paid = good.serve(BOARD, 1).events.find((e) => e.type === 'paid');
  assert.deepEqual(paid, { type: 'paid', id: 1, price: 32, tip: 10, comboBonus: 2, combo: 2, cups: 5 });

  const slow = openPavilion([painter({ then: ['lotus'] }), ...others]);
  slow.tick(ASKED);
  slow.serve(BOARD, 1);
  slow.tick(400);
  slow.serve(BOARD, 2);
  slow.tick(5600 + 14000); // 续点以后又等掉一个茶杯：剩 56000，4 杯
  assert.deepEqual(slow.serve(BOARD, 1).events, [
    { type: 'served', id: 1, item: 'lotus', from: BOARD, complete: true },
    { type: 'comboBreak', was: 1 },
    { type: 'paid', id: 1, price: 32, tip: 8, comboBonus: 0, combo: 0, cups: 4 },
  ]);
});

test('续点的客人只付一次小费：装修多给的 1 文也只加一次', () => {
  const sim = openPavilion([painter({ then: ['lotus'] })], { tipBonus: 3 });
  sim.tick(ASKED);
  sim.serve(BOARD, 1);
  sim.tick(6000);
  sim.serve(BOARD, 1);
  assert.deepEqual(sim.state.money, { income: 32, tips: 13, comboBonus: 0, total: 45 });
});

test('续点以后等不及走了：头几样的钱也不付，算一位生气走的', () => {
  const sim = openPavilion([painter()]);
  sim.tick(ASKED);
  sim.serve(BOARD, 1);
  sim.tick(6000);
  assert.deepEqual(noPatience(sim.tick(69999)), []);
  assert.deepEqual(noPatience(sim.tick(1)), [{ type: 'angry', id: 1 }]);
  sim.tick(1200 + 2400);
  assert.equal(sim.finished, true);
  const r = sim.result();
  assert.deepEqual([r.total, r.servedCount, r.angryCount], [0, 0, 1]);
});

test('喝的时候座位还占着：门口排队的等她真的走了才去坐', () => {
  const sim = openPavilion([painter(), { kind: 'worker', atMs: 1000, order: ['lotus'] }], {
    seats: 1, seatPreference: [0], seatDepth: [1], queueSpots: 1,
  });
  sim.tick(ASKED);
  sim.serve(BOARD, 1);
  assert.deepEqual(noPatience(sim.tick(6000)), [{ type: 'orderMore', id: 1, order: ['red'] }]);
  assert.deepEqual([guest(sim, 2).phase, guest(sim, 2).seat], ['queued', null]);
});

test('喝着的时候切成轻松模式再切回来：喝多久不变，耐心一点不动', () => {
  const sim = openPavilion([painter()]);
  sim.tick(ASKED + 30000);
  sim.serve(BOARD, 1);
  sim.tick(1000);
  assert.deepEqual(sim.setRelaxed(true), []);
  sim.tick(2000);
  assert.deepEqual(sim.setRelaxed(false), []);
  near(guest(sim).patience, 54000 / 70000);
  assert.deepEqual(sim.tick(2999), []);
  assert.deepEqual(sim.tick(1), [{ type: 'orderMore', id: 1, order: ['red'] }]);
  near(guest(sim).patience, 54000 / 70000);
});

// 12.5「切回普通模式时，正在喝的客人耐心也补到至少一个茶杯」：上齐那一刻已经补过一个茶杯，喝的时候又不减，
// 所以正在喝的总在一个茶杯以上；这里用耐心最少的情形（轻松模式减到底）核对结果满足这一条
test('轻松模式等到底再上齐：喝的时候切回普通模式，耐心至少一个茶杯；续点以后按普通速度减', () => {
  const sim = openPavilion([painter()], {}, true);
  sim.tick(ASKED + 200000);
  near(guest(sim).patience, 1 / 70000);
  sim.serve(BOARD, 1);
  assert.equal(guest(sim).phase, 'drinking');
  sim.setRelaxed(false);
  near(guest(sim).patience, 14001 / 70000);
  sim.tick(6000);
  assert.deepEqual(noPatience(sim.tick(14000)), []);
  assert.deepEqual(noPatience(sim.tick(1)), [{ type: 'angry', id: 1 }]);
});

test('续点以后切模式：轻松模式减得慢一半、不会走；切回来至少补到一个茶杯', () => {
  const sim = openPavilion([painter()]);
  sim.tick(ASKED);
  sim.serve(BOARD, 1);
  sim.tick(6000);
  sim.setRelaxed(true);
  sim.tick(20000);
  near(guest(sim).patience, 60000 / 70000);
  assert.deepEqual(noPatience(sim.tick(500000)), []);
  near(guest(sim).patience, 1 / 70000);
  assert.deepEqual(sim.setRelaxed(false), []); // 1 杯补到正好 1 杯，杯数没变
  near(guest(sim).patience, 14000 / 70000);
  assert.deepEqual(noPatience(sim.tick(13999)), []);
  assert.deepEqual(noPatience(sim.tick(1)), [{ type: 'angry', id: 1 }]);
});

test('教学用的客人也能续点，耐心一直不减', () => {
  const sim = openPavilion([painter({ tutorial: true, then: ['lotus'] })]);
  sim.tick(ASKED + 100000);
  sim.serve(BOARD, 1);
  sim.tick(6000 + 100000);
  assert.deepEqual([guest(sim).order, guest(sim).patience], [['lotus'], 1]);
  assert.equal(sim.serve(BOARD, 1).ok, true);
  assert.equal(sim.state.combo, 1);
});

// ---------------- 不会走的客人 ----------------

for (const relaxed of [false, true]) {
  test(`船伯（${relaxed ? '轻松' : '普通'}模式）：耐心照样减，最少剩 1 毫秒、一个茶杯，等多久都不走`, () => {
    const sim = openPavilion([boatman()], {}, relaxed);
    sim.tick(BOATMAN_ASKED + 30000);
    near(guest(sim).patience, (relaxed ? 60000 : 45000) / 75000);
    const events = sim.tick(60 * 60 * 1000);
    assert.deepEqual(noPatience(events), []);
    assert.equal(events.filter((e) => e.type === 'impatient').length, 1);
    assert.deepEqual([guest(sim).phase, guest(sim).cups], ['waiting', 1]);
    near(guest(sim).patience, 1 / 75000);
    assert.deepEqual(sim.serve(BOARD, 1).events.at(-1), {
      type: 'paid', id: 1, price: 16, tip: 1, comboBonus: 0, combo: 0, cups: 1,
    });
    assert.equal(sim.result().angryCount, 0);
  });
}

test('船伯减到底的时刻：74999 毫秒时剩 1 毫秒，之后不再动', () => {
  const sim = openPavilion([boatman()]);
  sim.tick(BOATMAN_ASKED + 74998);
  near(guest(sim).patience, 2 / 75000);
  sim.tick(1);
  near(guest(sim).patience, 1 / 75000);
  assert.deepEqual(sim.tick(1), []);
  near(guest(sim).patience, 1 / 75000);
});

test('看的是 staysCalm，不是船伯这个种类：不写的船伯会走，写了的小哥不会走', () => {
  const plain = openPavilion([{ kind: 'boatman', atMs: 0, order: ['lotus'] }]);
  assert.deepEqual(noPatience(plain.tick(BOATMAN_ASKED + 75000)).at(-1), { type: 'angry', id: 1 });
  const calm = openPavilion([{ kind: 'worker', atMs: 0, order: ['lotus'], staysCalm: true }]);
  calm.tick(600000);
  assert.equal(guest(calm).phase, 'waiting');
});

test('船伯在门口排队也不会走：耐心最少 1 毫秒，坐下以后接着是 1 毫秒', () => {
  const sim = openPavilion([{ kind: 'worker', atMs: 0, order: ['lotus'], tutorial: true }, boatman({ atMs: 1000 })], {
    seats: 1, seatPreference: [0], seatDepth: [1], queueSpots: 1,
  });
  // 1000 进门，走 1280 站好；门口慢一半，等 30000 只减 15000
  sim.tick(2280 + 30000);
  near(guest(sim, 2).patience, 60000 / 75000);
  assert.deepEqual(noPatience(sim.tick(600000)), []);
  assert.deepEqual([guest(sim, 2).phase, guest(sim, 2).cups], ['queued', 1]);
  near(guest(sim, 2).patience, 1 / 75000);
  assert.equal(sim.serve(BOARD, 1).ok, true);
  // 小哥 3200 毫秒走完；船伯从门口走 3200 × 0.6 = 1920，再想 700
  assert.deepEqual(types(noPatience(sim.tick(3200 + 1920 + 700))),
    ['customerLeave', 'customerGone', 'customerSeat', 'customerSeated', 'orderShown']);
  assert.deepEqual(sim.tick(100000), []);
  near(guest(sim, 2).patience, 1 / 75000);
  assert.equal(sim.serve(BOARD, 2).ok, true);
});

test('船伯等到底时从轻松切回普通：和别人一样补到一个茶杯，再减还是停在 1 毫秒', () => {
  const sim = openPavilion([boatman()], {}, true);
  sim.tick(600000);
  sim.setRelaxed(false);
  near(guest(sim).patience, 15000 / 75000);
  sim.tick(5000);
  near(guest(sim).patience, 10000 / 75000);
  assert.deepEqual(noPatience(sim.tick(100000)), []);
  near(guest(sim).patience, 1 / 75000);
});

test('不会走的客人也能续点；别的客人照样会走', () => {
  const sim = openPavilion([boatman({ then: ['lotus'] }), { kind: 'worker', atMs: 1000, order: ['red'] }]);
  sim.tick(BOATMAN_ASKED + 200000);
  assert.equal(sim.state.angryCount, 1);
  assert.deepEqual(sim.serve(BOARD, 1).events, [
    { type: 'served', id: 1, item: 'lotus', from: BOARD, complete: false },
    // 剩 1 毫秒，补 15000 是 15001，两杯
    { type: 'patience', id: 1, cups: 2 },
    { type: 'drinking', id: 1, ms: 6000 },
  ]);
  sim.tick(6000 + 200000);
  assert.deepEqual([guest(sim).phase, guest(sim).order], ['waiting', ['lotus']]);
  near(guest(sim).patience, 1 / 75000);
  assert.equal(sim.serve(BOARD, 1).ok, true);
  assert.deepEqual([sim.state.servedCount, sim.state.angryCount], [1, 1]);
});
