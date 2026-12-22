// 第二章「挑船」（docs/rules.md 12.4、12.6）。期望值都从规则推出来，不看 daySim.ts 里第二章的写法。
import test from 'node:test';
import assert from 'node:assert/strict';
import { CH2_CATALOG } from '../../src/data/ch2/catalog.ts';
import { DaySim } from '../../src/game/rules/daySim.ts';
import type {
  BoatRules, BoatTrip, DayEvent, DayPlan, ItemId, LoadFailReason, PlannedCustomer, Spot,
} from '../../src/game/rules/types.ts';
import { makePlan } from './fixtures.ts';

const brew = (index: number): Spot => ({ at: 'brew', index });
const steam = (index: number): Spot => ({ at: 'steam', index });
const counter = (index: number): Spot => ({ at: 'serve', index });
const POT: Spot = { at: 'pot', index: 0 };
const BOARD: Spot = { at: 'board', index: 0 };

// 故意和正式的数不一样，免得写死在代码里也看不出来
const RULES: BoatRules = { approachMs: 10000, dockMs: 8000, gapMs: 2000, earlyReward: 35, lateReward: 8, graceMs: 5000 };

// 座位都是最深的：小哥走 1800、想 700，到店后 2500 亮单；上齐以后开心 1400、走 1800，3200 毫秒后走完
const ORDERED = 2500;
const GONE_AFTER = 3200;
const DOCKED = ORDERED + RULES.approachMs; // 12500
const LEFT = DOCKED + RULES.dockMs; // 20500

const worker = (atMs: number, order: ItemId[] = ['lotus']): PlannedCustomer => ({ kind: 'worker', atMs, order });
/** 一直坐着等的客人：有他在，这一天不会打烊，到店时钟也不会快进 */
const stayer = (atMs = 0): PlannedCustomer => ({ kind: 'worker', atMs, order: ['green'], tutorial: true });

const LOTUS3: ItemId[] = ['lotus', 'lotus', 'lotus'];
const GINGER3: ItemId[] = ['gingerTea', 'gingerTea', 'gingerTea'];
const PAIR: BoatTrip = { afterGuest: 1, cards: [LOTUS3, GINGER3] };

interface Opt { relaxed?: boolean; rules?: Partial<BoatRules>; plan?: Partial<DayPlan> }

function harbor(trips: BoatTrip[], { relaxed = false, rules = {}, plan = {} }: Opt = {}) {
  return new DaySim(makePlan({
    day: 13, seatPreference: [0, 1, 2], seatDepth: [1, 1, 1], autoToCounter: false, honey: true,
    steamers: [{ item: 'dingsheng', cookMs: 1000 }],
    pot: { item: 'gingerTea', cookMs: 1000, bowls: 3 }, board: { item: 'lotus' },
    customers: [stayer()],
    boats: { rules: { ...RULES, ...rules }, trips },
    ...plan,
  }), { relaxed, catalog: CH2_CATALOG });
}

const BOAT_TYPES = ['boatsShown', 'boatAccepted', 'boatLoaded', 'boatNotWanted', 'boatPaid', 'boatDocked', 'boatsLeft'];
const boats = (events: DayEvent[]) => events.filter((e) => BOAT_TYPES.includes(e.type));
const types = (events: DayEvent[]) => events.map((e) => e.type);

/** 走到第 ms 毫秒（当天时间） */
function until(sim: DaySim, ms: number): DayEvent[] {
  const dt = ms - sim.state.nowMs;
  assert.ok(dt > 0, `已经过了 ${ms}`);
  return sim.tick(dt);
}

/** 走到第 ms 毫秒，这一串事件里船的正好在最后一毫秒发生 */
function atExactly(sim: DaySim, ms: number, expected: DayEvent[]) {
  if (ms - 1 > sim.state.nowMs) assert.deepEqual(boats(until(sim, ms - 1)), [], `${ms} 以前不该有船的事件`);
  assert.deepEqual(boats(sim.tick(1)), expected, `${ms} 毫秒`);
}

function reject(sim: DaySim, spot: Spot, card: number, reason: LoadFailReason) {
  const before = structuredClone(sim.state);
  const events: DayEvent[] = reason === 'notWanted'
    ? [{ type: 'boatNotWanted', trip: before.boat!.trip, card, item: itemAt(sim, spot) }]
    : [];
  assert.deepEqual(sim.load(spot, card), { ok: false, reason, events }, `${spot.at} ${spot.index} → ${card}`);
  assert.deepEqual(sim.state, before);
}

function itemAt(sim: DaySim, spot: Spot): ItemId {
  if (spot.at === 'serve') return sim.state.serve[spot.index]!;
  if (spot.at === 'brew') return sim.state.brew[spot.index].tea!;
  if (spot.at === 'steam') return sim.state.steam[spot.index].item;
  return spot.at === 'pot' ? 'gingerTea' : 'lotus';
}

function loadOk(sim: DaySim, spot: Spot, card: number): DayEvent[] {
  const r = sim.load(spot, card);
  assert.equal(r.ok, true, `应当装得上：${JSON.stringify(r)}`);
  return r.events;
}

const shown = (trip: number, cards: ItemId[][]): DayEvent => ({ type: 'boatsShown', trip, cards });
const docked = (trip: number): DayEvent => ({ type: 'boatDocked', trip });
const skipped = (trip: number): DayEvent => ({ type: 'boatsLeft', trip, card: null, how: 'skipped', price: 0 });

// ---------------- 挂牌 ----------------

test('第 1 位客人亮单的那一毫秒挂牌，排在 orderShown 后面；state.boat 每一项都对', () => {
  const sim = harbor([PAIR]);
  sim.tick(ORDERED - 1);
  assert.equal(sim.state.boat, null);
  assert.deepEqual(sim.tick(1), [{ type: 'orderShown', id: 1, order: ['green'] }, shown(0, [LOTUS3, GINGER3])]);
  assert.deepEqual(sim.state.boat, {
    trip: 0, phase: 'coming',
    cards: [{ items: LOTUS3, loaded: [false, false, false] }, { items: GINGER3, loaded: [false, false, false] }],
    accepted: null, full: false,
    approachLeftMs: 10000, approachMs: 10000, dockLeftMs: 8000, dockMs: 8000, waits: false,
  });
});

test('同一毫秒：客人亮单、茶泡好、陶壶煮好，都在挂牌前面', () => {
  const sim = harbor([PAIR], { plan: { brewMs: ORDERED, pot: { item: 'gingerTea', cookMs: ORDERED, bowls: 3 } } });
  sim.tapCanister('red');
  sim.tapKettle();
  sim.tapPot();
  sim.tick(ORDERED - 1);
  assert.deepEqual(types(sim.tick(1)), ['orderShown', 'teaReady', 'potReady', 'boatsShown']);
});

test('看的是第 afterGuest 位客人自己：后面的人先亮单不算', () => {
  // 2 号奶奶 1000 到店、4900 亮单；3 号小哥 2000 到店、4500 就亮单了
  const sim = harbor([{ ...PAIR, afterGuest: 2 }], {
    plan: { customers: [stayer(), { kind: 'grandma', atMs: 1000, order: ['green'] }, worker(2000)] },
  });
  const events = until(sim, 4500);
  assert.deepEqual(events.filter((e) => e.type === 'orderShown').map((e) => e.type === 'orderShown' && e.id), [1, 3]);
  assert.deepEqual(boats(events), []);
  atExactly(sim, 4900, [shown(0, [LOTUS3, GINGER3])]);
});

test('第 afterGuest 位在门口没点单就生气走了，也算：angry 那一毫秒挂牌；还在排队时不算', () => {
  // 只有一个座位、被占着。2 号 1000 进门、1720 站好，门口耐心和坐着一样快，50000 毫秒后生气
  const sim = harbor([{ ...PAIR, afterGuest: 2 }], {
    plan: { seats: 1, seatPreference: [0], seatDepth: [1], queueSpots: 1, queueSlowdown: 1, customers: [stayer(), worker(1000)] },
  });
  assert.deepEqual(boats(until(sim, 51719)), []);
  const events = sim.tick(1).filter((e) => e.type !== 'patience');
  assert.deepEqual(events, [{ type: 'angry', id: 2 }, shown(0, [LOTUS3, GINGER3])]);
});

test('第 afterGuest 位早就点过单、已经走了，也一直算数', () => {
  // 第 1 趟等 2 号；1 号那时早走了。第 2 趟看 1 号
  const sim = harbor([{ ...PAIR, afterGuest: 2 }, { ...PAIR, afterGuest: 1 }], {
    plan: { customers: [worker(0), { ...stayer(6000) }] },
  });
  until(sim, ORDERED);
  assert.equal(sim.serve(BOARD, 1).ok, true);
  atExactly(sim, 8500, [shown(0, [LOTUS3, GINGER3])]);
  atExactly(sim, 18500, [docked(0)]);
  atExactly(sim, 26500, [skipped(0)]);
  atExactly(sim, 28500, [shown(1, [LOTUS3, GINGER3])]);
});

test('一趟一趟来：前一趟还在就不挂下一趟，走了以后正好隔 gapMs 才挂', () => {
  const second: ItemId[][] = [['lotus', 'red']];
  const sim = harbor([PAIR, { afterGuest: 1, cards: second }]);
  until(sim, ORDERED);
  atExactly(sim, DOCKED, [docked(0)]);
  assert.deepEqual([sim.state.boat?.phase, sim.state.boat?.approachLeftMs, sim.state.boat?.dockLeftMs], ['docked', 0, 8000]);
  atExactly(sim, LEFT, [skipped(0)]);
  assert.equal(sim.state.boat, null);
  atExactly(sim, LEFT + 2000, [shown(1, second)]);
  assert.deepEqual([sim.state.boat?.trip, sim.state.boat?.approachLeftMs, sim.state.boat?.cards.length], [1, 10000, 1]);
});

test('隔够了 gapMs、可是下一趟等的那位还没亮单：等他亮单再挂', () => {
  const sim = harbor([PAIR, { ...PAIR, afterGuest: 2 }], { plan: { customers: [stayer(), worker(30000)] } });
  until(sim, LEFT);
  atExactly(sim, 32500, [shown(1, [LOTUS3, GINGER3])]);
});

test('dockMs、gapMs 是 0：靠岸、走、挂下一趟在同一毫秒，按这个顺序', () => {
  const sim = harbor([PAIR, PAIR], { rules: { dockMs: 0, gapMs: 0 } });
  until(sim, ORDERED);
  atExactly(sim, DOCKED, [docked(0), skipped(0), shown(1, [LOTUS3, GINGER3])]);
});

test('客人走光时还没挂牌的趟数不来了；船还在就没打烊，船走了才打烊', () => {
  const sim = harbor([PAIR, PAIR, PAIR], { plan: { customers: [worker(0)] } });
  until(sim, ORDERED);
  assert.equal(sim.serve(BOARD, 1).ok, true);
  assert.equal(until(sim, ORDERED + GONE_AFTER).at(-1)?.type, 'customerGone');
  assert.deepEqual(sim.state.customers, []);
  assert.equal(sim.finished, false);
  atExactly(sim, DOCKED, [docked(0)]);
  assert.equal(sim.finished, false);
  atExactly(sim, LEFT, [skipped(0)]);
  assert.equal(sim.finished, true);
  assert.deepEqual(sim.tick(60000), []);
  assert.deepEqual(sim.result().boats, { reward: 0, full: 0, trips: 1 });
});

test('最后一位走出门和隔够 gapMs 在同一毫秒：先算客人走光，船不来', () => {
  const sim = harbor([PAIR, PAIR], { plan: { customers: [worker(0)] } });
  until(sim, LEFT + 2000 - GONE_AFTER);
  assert.equal(sim.serve(BOARD, 1).ok, true);
  until(sim, LEFT + 1999);
  assert.deepEqual(sim.tick(1), [{ type: 'customerGone', id: 1, seat: 0 }]);
  assert.equal(sim.finished, true);
  assert.equal(sim.state.boat, null);
});

test('第一趟都没轮到客人就走光了：一趟也没有，照常打烊', () => {
  const sim = harbor([{ ...PAIR, afterGuest: 9 }], { plan: { customers: [worker(0)] } });
  until(sim, ORDERED);
  sim.serve(BOARD, 1);
  assert.deepEqual(boats(sim.tick(GONE_AFTER)), []);
  assert.equal(sim.finished, true);
  assert.deepEqual(sim.result().boats, { reward: 0, full: 0, trips: 0 });
});

// ---------------- 装不上 ----------------

test('没有船时：先看 empty、notReady，再是 noBoat；开门还没 tick 就装，也不处理到点的事', () => {
  const sim = harbor([PAIR]);
  reject(sim, counter(0), 0, 'empty');
  reject(sim, BOARD, 0, 'noBoat');
  assert.equal(sim.state.customers.length, 0);
  sim.tick(1);
  for (const spot of [counter(0), counter(9), brew(0), steam(0), POT]) reject(sim, spot, 0, 'empty');
  sim.tapCanister('red');
  reject(sim, brew(0), 0, 'notReady');
  sim.tapKettle();
  sim.tapSteamer(0);
  sim.tapPot();
  for (const spot of [brew(0), steam(0), POT]) reject(sim, spot, 0, 'notReady');
  sim.tick(1000);
  for (const spot of [steam(0), POT, BOARD]) reject(sim, spot, 0, 'noBoat');
});

test('有船时：没有这块牌是 noBoat；接了一块以后点另一块是 otherBoat，不能换', () => {
  const sim = harbor([PAIR]);
  sim.tick(ORDERED);
  for (const card of [-1, 2]) reject(sim, BOARD, card, 'noBoat');
  reject(sim, counter(0), 5, 'empty');
  loadOk(sim, BOARD, 0);
  // 牌 1 上没有糖藕，可是先报 otherBoat
  reject(sim, BOARD, 1, 'otherBoat');
  reject(sim, BOARD, 2, 'noBoat');
  reject(sim, POT, 1, 'empty');
  sim.tapPot();
  reject(sim, POT, 1, 'notReady');
  sim.tick(1000);
  reject(sim, POT, 1, 'otherBoat');
  assert.equal(sim.state.boat?.accepted, 0);
});

test('装满了还没靠岸：两块牌都是 noBoat（排在 otherBoat 前面）', () => {
  const sim = harbor([{ afterGuest: 1, cards: [['lotus'], GINGER3] }]);
  sim.tick(ORDERED);
  loadOk(sim, BOARD, 0);
  assert.deepEqual([sim.state.boat?.phase, sim.state.boat?.full], ['coming', true]);
  reject(sim, BOARD, 0, 'noBoat');
  reject(sim, BOARD, 1, 'noBoat');
  reject(sim, counter(0), 0, 'empty');
});

test('凉了的：otherBoat 在 cold 前面，cold 在 notWanted 前面', () => {
  const sim = harbor([{ afterGuest: 1, cards: [['lotus', 'lotus'], ['dingsheng']] }], { plan: { coolMs: 1000 } });
  sim.tapSteamer(0);
  sim.tick(1000);
  sim.tapSteamer(0);
  sim.tick(ORDERED - 1000);
  assert.deepEqual(sim.state.heat.serve[0], { warmth: 0, cold: true });
  reject(sim, counter(0), 1, 'cold');
  reject(sim, counter(0), 0, 'cold');
  loadOk(sim, BOARD, 0);
  reject(sim, counter(0), 1, 'otherBoat');
  reject(sim, counter(0), 0, 'cold');
});

test('牌上没有的、那几样都装上了的：notWanted，发 boatNotWanted，不算接了', () => {
  const sim = harbor([{ afterGuest: 1, cards: [['lotus', 'dingsheng'], GINGER3] }]);
  sim.tick(ORDERED);
  reject(sim, BOARD, 1, 'notWanted');
  assert.equal(sim.state.boat?.accepted, null);
  loadOk(sim, BOARD, 0);
  reject(sim, BOARD, 0, 'notWanted');
  // 淋蜜的和原味的不是一样
  sim.tapBoard();
  sim.drizzle(counter(0));
  reject(sim, counter(0), 0, 'notWanted');
});

test('装不上不处理到点的事：放开教学以后到店时钟要等下一次 tick 才快进；装上了就马上处理', () => {
  // 1 号走完时到店时钟停着，没有快进；放开以后，下一次处理到点的事就拨到 60000 − 2000
  const start = () => {
    const sim = harbor([{ afterGuest: 1, cards: [['lotus'], ['red']] }], { plan: { customers: [worker(0), worker(60000)] } });
    sim.tick(ORDERED);
    sim.serve(BOARD, 1);
    sim.tick(1000);
    sim.holdArrivals(true);
    sim.tick(GONE_AFTER);
    assert.deepEqual([sim.state.customers.length, sim.state.arrivalClockMs], [0, 3500]);
    sim.holdArrivals(false);
    return sim;
  };
  const failed = start();
  reject(failed, BOARD, 1, 'notWanted');
  failed.tick(0);
  assert.equal(failed.state.arrivalClockMs, 58000);
  const ok = start();
  loadOk(ok, BOARD, 0);
  assert.equal(ok.state.arrivalClockMs, 58000);
});

// ---------------- 装上 ----------------

test('第一样先发 boatAccepted，再发 boatLoaded；重复的东西装进编号最小的空位', () => {
  const sim = harbor([{ afterGuest: 1, cards: [['dingsheng', 'lotus', 'lotus'], GINGER3] }]);
  sim.tick(ORDERED);
  assert.deepEqual(loadOk(sim, BOARD, 0), [
    { type: 'boatAccepted', trip: 0, card: 0 },
    { type: 'boatLoaded', trip: 0, card: 0, slot: 1, item: 'lotus', from: BOARD, full: false },
  ]);
  assert.equal(sim.state.boat?.accepted, 0);
  assert.deepEqual(sim.state.boat?.cards[0], { items: ['dingsheng', 'lotus', 'lotus'], loaded: [false, true, false] });
  assert.deepEqual(loadOk(sim, BOARD, 0), [
    { type: 'boatLoaded', trip: 0, card: 0, slot: 2, item: 'lotus', from: BOARD, full: false },
  ]);
  reject(sim, BOARD, 0, 'notWanted');
  assert.deepEqual(sim.state.boat?.cards[0].loaded, [false, true, true]);
  // 还没装满，钱一文没进
  assert.equal(sim.state.money.total, 0);
});

test('五种地方的东西都能直接装，from 写对，原来的地方少一样', () => {
  const sim = harbor([{ afterGuest: 1, cards: [['smokedBean', 'dingsheng', 'gingerTea', 'lotus', 'lotusHoney', 'red']] }], {
    plan: { brewMs: 1000, steamLayers: 2 },
  });
  sim.tapCanister('smokedBean');
  sim.tapKettle();
  sim.tapSteamer(0);
  sim.tapSteamer(0);
  sim.tapPot();
  sim.tick(ORDERED);
  sim.tapBoard();
  sim.drizzle(counter(0));
  const fromOf = (events: DayEvent[]) => {
    const e = events.find((x) => x.type === 'boatLoaded');
    return e?.type === 'boatLoaded' ? [e.slot, e.item, e.from] : null;
  };
  assert.deepEqual(fromOf(loadOk(sim, brew(0), 0)), [0, 'smokedBean', brew(0)]);
  assert.equal(sim.state.brew[0].phase, 'empty');
  assert.deepEqual(fromOf(loadOk(sim, steam(0), 0)), [1, 'dingsheng', steam(0)]);
  assert.deepEqual([sim.state.steam[0].phase, sim.state.steam[0].count], ['ready', 1]);
  assert.deepEqual(fromOf(loadOk(sim, POT, 0)), [2, 'gingerTea', POT]);
  assert.equal(sim.state.pot?.bowls, 2);
  assert.deepEqual(fromOf(loadOk(sim, BOARD, 0)), [3, 'lotus', BOARD]);
  assert.deepEqual(fromOf(loadOk(sim, counter(0), 0)), [4, 'lotusHoney', counter(0)]);
  assert.deepEqual(sim.state.serve, [null, null, null]);
});

test('装上船的不会凉', () => {
  const sim = harbor([{ afterGuest: 1, cards: [['dingsheng', 'red']] }], { plan: { coolMs: 3000 } });
  sim.tapSteamer(0);
  sim.tick(ORDERED);
  sim.tapSteamer(0);
  loadOk(sim, counter(0), 0);
  const events = until(sim, LEFT);
  assert.deepEqual(events.filter((e) => e.type === 'cooled'), []);
  assert.deepEqual(events.at(-1), { type: 'boatsLeft', trip: 0, card: 0, how: 'partial', price: 16 });
});

test('装上以后把到点的事处理一遍，排在后面：出餐台空出来，小伙计把等着的茶端过来', () => {
  const sim = harbor([{ afterGuest: 1, cards: [['lotus', 'red']] }], {
    plan: { serveSlots: 1, brewMs: 1000, autoToCounter: true },
  });
  sim.tapBoard();
  sim.tapCanister('red');
  sim.tapKettle();
  sim.tick(ORDERED);
  assert.deepEqual(loadOk(sim, counter(0), 0), [
    { type: 'boatAccepted', trip: 0, card: 0 },
    { type: 'boatLoaded', trip: 0, card: 0, slot: 0, item: 'lotus', from: counter(0), full: false },
    { type: 'toCounter', from: 0, to: 0, item: 'red' },
  ]);
});

// ---------------- 装满 ----------------

test('靠岸前一毫秒装满：给 earlyReward，船还在划，到岸那一刻先靠岸再走（价钱不重复给）', () => {
  const sim = harbor([{ afterGuest: 1, cards: [['lotus', 'dingsheng'], GINGER3] }]);
  sim.tapSteamer(0);
  sim.tick(ORDERED);
  loadOk(sim, BOARD, 0);
  until(sim, DOCKED - 1);
  assert.deepEqual(loadOk(sim, steam(0), 0), [
    { type: 'boatLoaded', trip: 0, card: 0, slot: 1, item: 'dingsheng', from: steam(0), full: true },
    { type: 'boatPaid', trip: 0, card: 0, price: 32, reward: 35, early: true, comboBonus: 0, combo: 1 },
  ]);
  assert.deepEqual([sim.state.boat?.phase, sim.state.boat?.full, sim.state.boat?.approachLeftMs], ['coming', true, 1]);
  const money = { income: 32, tips: 0, comboBonus: 0, total: 67, boatReward: 35 };
  assert.deepEqual(sim.state.money, money);
  assert.deepEqual(sim.tick(1), [docked(0), { type: 'boatsLeft', trip: 0, card: 0, how: 'full', price: 0 }]);
  assert.equal(sim.state.boat, null);
  assert.deepEqual(sim.state.money, money);
});

test('靠岸那一毫秒起装满：给 lateReward，马上走，boatsLeft 和装船的事件一起返回', () => {
  const sim = harbor([{ afterGuest: 1, cards: [['lotus'], GINGER3] }]);
  until(sim, DOCKED);
  assert.equal(sim.state.boat?.phase, 'docked');
  assert.deepEqual(loadOk(sim, BOARD, 0), [
    { type: 'boatAccepted', trip: 0, card: 0 },
    { type: 'boatLoaded', trip: 0, card: 0, slot: 0, item: 'lotus', from: BOARD, full: true },
    { type: 'boatPaid', trip: 0, card: 0, price: 16, reward: 8, early: false, comboBonus: 0, combo: 1 },
    { type: 'boatsLeft', trip: 0, card: 0, how: 'full', price: 0 },
  ]);
  assert.equal(sim.state.boat, null);
  assert.deepEqual(sim.state.money, { income: 16, tips: 0, comboBonus: 0, total: 24, boatReward: 8 });
});

test('最后一毫秒还装得上；到点那一毫秒船已经走了，是 noBoat', () => {
  const card: BoatTrip = { afterGuest: 1, cards: [['lotus']] };
  const last = harbor([card]);
  until(last, LEFT - 1);
  assert.deepEqual(types(loadOk(last, BOARD, 0)), ['boatAccepted', 'boatLoaded', 'boatPaid', 'boatsLeft']);
  const late = harbor([card]);
  until(late, LEFT);
  reject(late, BOARD, 0, 'noBoat');
});

test('装满以后隔 gapMs 才来下一趟：从船真的走的那一刻算，不从装满那一刻算', () => {
  const card: BoatTrip = { afterGuest: 1, cards: [['lotus']] };
  const early = harbor([card, card]);
  until(early, ORDERED);
  loadOk(early, BOARD, 0);
  atExactly(early, DOCKED, [docked(0), { type: 'boatsLeft', trip: 0, card: 0, how: 'full', price: 0 }]);
  atExactly(early, DOCKED + 2000, [shown(1, [['lotus']])]);
  const late = harbor([card, card]);
  until(late, DOCKED + 3000);
  loadOk(late, BOARD, 0);
  atExactly(late, DOCKED + 5000, [shown(1, [['lotus']])]);
});

test('船和客人的连击接着数：客人 1、船 2（奖 2 文）、客人 3（奖 4 文）；servedCount 只数客人', () => {
  const sim = harbor([{ afterGuest: 1, cards: [['lotus']] }], { plan: { customers: [worker(0), worker(1000), stayer(2000)] } });
  sim.tick(3500);
  assert.equal(sim.serve(BOARD, 1).ok, true);
  assert.deepEqual(loadOk(sim, BOARD, 0).at(-1), {
    type: 'boatPaid', trip: 0, card: 0, price: 16, reward: 35, early: true, comboBonus: 2, combo: 2,
  });
  assert.deepEqual(sim.serve(BOARD, 2).events.filter((e) => e.type === 'paid'), [
    { type: 'paid', id: 2, price: 16, tip: 10, comboBonus: 4, combo: 3, cups: 5 },
  ]);
  const st = sim.state;
  assert.deepEqual([st.combo, st.bestCombo, st.servedCount], [3, 3, 2]);
  assert.deepEqual(st.money, { income: 48, tips: 20, comboBonus: 6, total: 109, boatReward: 35 });
  const { income, tips, comboBonus, total, servedCount, bestCombo } = sim.result();
  assert.deepEqual({ income, tips, comboBonus, total, servedCount, bestCombo },
    { income: 48, tips: 20, comboBonus: 6, total: 109, servedCount: 2, bestCombo: 3 });
});

test('最高连击也算船加的那一位；连击奖励照样最多 10 文', () => {
  // 六位客人都满杯上齐，连击 6；船是第 7 位，2 × 6 = 12，封顶 10
  const sim = harbor([{ afterGuest: 6, cards: [['lotus']] }], {
    plan: {
      seats: 7, seatPreference: [0, 1, 2, 3, 4, 5, 6], seatDepth: [1, 1, 1, 1, 1, 1, 1],
      customers: [0, 1, 2, 3, 4, 5].map((i) => worker(i * 1000)).concat(stayer(6000)),
    },
  });
  sim.tick(ORDERED + 5000);
  for (let id = 1; id <= 6; id++) assert.equal(sim.serve(BOARD, id).ok, true);
  assert.equal(sim.state.combo, 6);
  const paid = loadOk(sim, BOARD, 0).find((e) => e.type === 'boatPaid');
  assert.ok(paid?.type === 'boatPaid');
  assert.deepEqual([paid.combo, paid.comboBonus], [7, 10]);
  assert.equal(sim.state.bestCombo, 7);
});

// ---------------- 没装满、没接 ----------------

test('接了没装满：到时间走，装上的照价付，没有赏钱，连击不断也不加', () => {
  const sim = harbor([{ afterGuest: 1, cards: [['lotus', 'lotusHoney', 'red'], GINGER3] }], {
    plan: { customers: [worker(0), stayer(1000), worker(20000)] },
  });
  sim.tick(ORDERED);
  sim.serve(BOARD, 1);
  assert.equal(sim.state.combo, 1);
  loadOk(sim, BOARD, 0);
  sim.tapBoard();
  sim.drizzle(counter(0));
  loadOk(sim, counter(0), 0);
  assert.deepEqual(sim.state.money, { income: 16, tips: 10, comboBonus: 0, total: 26, boatReward: 0 });
  until(sim, LEFT - 1);
  assert.deepEqual(boats(sim.tick(1)), [{ type: 'boatsLeft', trip: 0, card: 0, how: 'partial', price: 36 }]);
  assert.deepEqual(sim.state.money, { income: 52, tips: 10, comboBonus: 0, total: 62, boatReward: 0 });
  assert.deepEqual([sim.state.combo, sim.state.bestCombo], [1, 1]);
  until(sim, 22500);
  const paid = sim.serve(BOARD, 3).events.find((e) => e.type === 'paid');
  assert.ok(paid?.type === 'paid');
  assert.deepEqual([paid.combo, paid.comboBonus], [2, 2]);
  assert.deepEqual(sim.result().boats, { reward: 0, full: 0, trips: 1 });
});

test('一直没接：两条一起走，一文不扣，连击不断', () => {
  const sim = harbor([PAIR], { plan: { customers: [worker(0), stayer(1000)] } });
  sim.tick(ORDERED);
  sim.serve(BOARD, 1);
  const money = sim.state.money;
  const events = until(sim, LEFT);
  assert.deepEqual(boats(events), [docked(0), skipped(0)]);
  assert.deepEqual(events.filter((e) => e.type === 'comboBreak'), []);
  assert.deepEqual(sim.state.money, money);
  assert.equal(sim.state.combo, 1);
});

test('四趟合起来结算：靠岸前装满、靠岸后装满、没装满、没接各一趟', () => {
  const card: BoatTrip = { afterGuest: 1, cards: [['lotus', 'lotus']] };
  // 靠岸前装满的：12500 走，之后每趟都是上一趟走后 2000 毫秒挂牌
  const sim = harbor([card, card, card, card], { plan: { targets: [155, 156, 157] } });
  until(sim, ORDERED);
  loadOk(sim, BOARD, 0);
  loadOk(sim, BOARD, 0); // 32 + 35，连击 1
  until(sim, 14500 + 10000);
  loadOk(sim, BOARD, 0);
  loadOk(sim, BOARD, 0); // 32 + 8，连击 2 奖 2，马上走
  until(sim, 26500);
  assert.equal(sim.state.boat?.trip, 2);
  loadOk(sim, BOARD, 0); // 只装一样：16
  until(sim, 26500 + 18000);
  assert.equal(sim.state.boat, null);
  until(sim, 46500 + 18000);
  assert.equal(sim.state.boat, null);
  const r = sim.result();
  assert.deepEqual(r.boats, { reward: 43, full: 2, trips: 4 });
  assert.deepEqual([r.income, r.tips, r.comboBonus, r.total, r.servedCount], [80, 0, 2, 125, 0]);
  assert.equal(r.stars, 0);
});

test('赏钱算进星星：总数正好够一星', () => {
  const sim = harbor([{ afterGuest: 1, cards: [['lotus']] }], { plan: { targets: [51, 52, 53] } });
  until(sim, ORDERED);
  loadOk(sim, BOARD, 0);
  assert.deepEqual([sim.result().total, sim.result().stars], [51, 1]);
});

// ---------------- 一直等着的船 ----------------

const waitsTrip: BoatTrip = { ...PAIR, waits: true };
for (const [name, trip, relaxed] of [['轻松模式', PAIR, true], ['教学船（普通模式）', waitsTrip, false]] as const) {
  test(`${name}：划过来照常计时，靠岸以后不倒数，等多久都在`, () => {
    const sim = harbor([trip, PAIR], { relaxed });
    until(sim, ORDERED);
    assert.equal(sim.state.boat?.waits, true);
    until(sim, ORDERED + 4000);
    assert.equal(sim.state.boat?.approachLeftMs, 6000);
    atExactly(sim, DOCKED, [docked(0)]);
    assert.deepEqual(sim.tick(10 * 60 * 1000), []);
    assert.deepEqual([sim.state.boat?.trip, sim.state.boat?.dockLeftMs, sim.state.boat?.waits], [0, 8000, true]);
    // 这时装满算靠岸后，马上走
    for (let i = 0; i < 2; i++) loadOk(sim, BOARD, 0);
    assert.deepEqual(loadOk(sim, BOARD, 0).slice(1), [
      { type: 'boatPaid', trip: 0, card: 0, price: 48, reward: 8, early: false, comboBonus: 0, combo: 1 },
      { type: 'boatsLeft', trip: 0, card: 0, how: 'full', price: 0 },
    ]);
  });

  test(`${name}：客人在靠岸前就走光，从靠岸那一刻起再等 graceMs；这期间没打烊`, () => {
    const sim = harbor([trip, PAIR], { relaxed, plan: { customers: [worker(0)] } });
    until(sim, ORDERED);
    sim.serve(BOARD, 1);
    loadOk(sim, BOARD, 0);
    atExactly(sim, DOCKED, [docked(0)]);
    assert.equal(sim.finished, false);
    atExactly(sim, DOCKED + 5000, [{ type: 'boatsLeft', trip: 0, card: 0, how: 'partial', price: 16 }]);
    assert.equal(sim.finished, true);
    assert.deepEqual(sim.tick(60000), []);
    assert.equal(sim.result().boats?.trips, 1);
  });

  test(`${name}：靠岸以后客人才走光，从最后一位走出门那一刻起再等 graceMs；没接就是 skipped`, () => {
    const sim = harbor([trip], { relaxed, plan: { customers: [worker(0)] } });
    until(sim, 30000);
    assert.equal(sim.serve(BOARD, 1).ok, true);
    assert.equal(until(sim, 30000 + GONE_AFTER).at(-1)?.type, 'customerGone');
    atExactly(sim, 30000 + GONE_AFTER + 5000, [skipped(0)]);
    assert.equal(sim.finished, true);
  });

  test(`${name}：客人走光以后还在等的那一会儿，照样装得满，装满就走、打烊`, () => {
    const sim = harbor([trip], { relaxed, plan: { customers: [worker(0)] } });
    until(sim, ORDERED);
    sim.serve(BOARD, 1);
    until(sim, DOCKED + 4999);
    for (let i = 0; i < 2; i++) loadOk(sim, BOARD, 0);
    assert.deepEqual(types(loadOk(sim, BOARD, 0)), ['boatLoaded', 'boatPaid', 'boatsLeft']);
    assert.equal(sim.finished, true);
  });
}

test('靠岸以后开轻松模式就停，关掉从停下来的地方接着倒数', () => {
  const sim = harbor([PAIR]);
  until(sim, DOCKED + 3000);
  assert.deepEqual([sim.state.boat?.dockLeftMs, sim.state.boat?.waits], [5000, false]);
  sim.setRelaxed(true);
  assert.equal(sim.state.boat?.waits, true);
  assert.deepEqual(sim.tick(100000), []);
  assert.equal(sim.state.boat?.dockLeftMs, 5000);
  sim.setRelaxed(false);
  assert.deepEqual([sim.state.boat?.dockLeftMs, sim.state.boat?.waits], [5000, false]);
  assert.deepEqual(sim.tick(4999), []);
  assert.deepEqual(sim.tick(1), [skipped(0)]);
});

test('还在划的时候切来切去不影响靠岸的时刻；教学船切回普通模式也还是等着', () => {
  const sim = harbor([PAIR]);
  until(sim, 5000);
  sim.setRelaxed(true);
  until(sim, 8000);
  sim.setRelaxed(false);
  atExactly(sim, DOCKED, [docked(0)]);
  atExactly(sim, LEFT, [skipped(0)]);

  const lesson = harbor([waitsTrip], { relaxed: true });
  until(lesson, DOCKED + 1000);
  lesson.setRelaxed(false);
  assert.equal(lesson.state.boat?.waits, true);
  assert.deepEqual(boats(lesson.tick(100000)), []);
});

test('客人走光、船在等的时候关掉轻松模式：回到倒数，从停下来的地方走完 dockMs', () => {
  const sim = harbor([PAIR], { relaxed: true, plan: { customers: [worker(0)] } });
  until(sim, ORDERED);
  sim.serve(BOARD, 1);
  until(sim, DOCKED + 2000);
  sim.setRelaxed(false);
  atExactly(sim, DOCKED + 2000 + 8000, [skipped(0)]);
  assert.equal(sim.finished, true);
});

// ---------------- 教学停住、快进 ----------------

test('holdArrivals：划船、靠岸后的倒数、等下一趟都停住，放开以后接着走', () => {
  const sim = harbor([PAIR, PAIR]);
  const pause = () => {
    sim.holdArrivals(true);
    const boat = structuredClone(sim.state.boat);
    assert.deepEqual(sim.tick(50000), []);
    assert.deepEqual(sim.state.boat, boat);
    sim.holdArrivals(false);
  };
  sim.tick(ORDERED + 4000);
  assert.equal(sim.state.boat?.approachLeftMs, 6000);
  pause();
  assert.deepEqual(sim.tick(5999), []);
  assert.deepEqual(sim.tick(1), [docked(0)]);
  sim.tick(3000);
  assert.equal(sim.state.boat?.dockLeftMs, 5000);
  pause();
  assert.deepEqual(sim.tick(4999), []);
  assert.deepEqual(sim.tick(1), [skipped(0)]);
  sim.tick(500);
  pause();
  assert.deepEqual(sim.tick(1499), []);
  assert.deepEqual(sim.tick(1), [shown(1, [LOTUS3, GINGER3])]);
});

test('教学停住时照样装得上、装得满；靠岸前装满的还是算靠岸前', () => {
  const sim = harbor([{ afterGuest: 1, cards: [['lotus']] }]);
  sim.tick(ORDERED);
  sim.holdArrivals(true);
  sim.tick(60000);
  const paid = loadOk(sim, BOARD, 0).at(-1);
  assert.ok(paid?.type === 'boatPaid');
  assert.deepEqual([paid.reward, paid.early], [35, true]);
  assert.deepEqual(sim.tick(60000), []);
  sim.holdArrivals(false);
  assert.deepEqual(types(sim.tick(10000)), ['boatDocked', 'boatsLeft']);
});

// 1 号 2500 上齐、5700 走完；2 号 60000 才来。平常 5700 那一刻到店时钟就拨到 58000（4.3）
function quietShop(trip: BoatTrip) {
  const sim = harbor([trip], { plan: { customers: [worker(0), worker(60000)] } });
  sim.tick(ORDERED);
  assert.equal(sim.serve(BOARD, 1).ok, true);
  return sim;
}

test('没接船：店里没人照常快进', () => {
  const sim = quietShop(PAIR);
  until(sim, 5699);
  assert.equal(sim.state.arrivalClockMs, 5699);
  sim.tick(1);
  assert.equal(sim.state.arrivalClockMs, 58000);
  assert.deepEqual(until(sim, 7700).map((e) => e.type), ['customerArrive']);
});

test('接了没装满：先不快进，等这一趟走的那一刻再快进', () => {
  const sim = quietShop(PAIR);
  loadOk(sim, BOARD, 0);
  until(sim, 5700);
  assert.equal(sim.state.customers.length, 0);
  assert.equal(sim.state.arrivalClockMs, 5700);
  until(sim, LEFT - 1);
  assert.equal(sim.state.arrivalClockMs, LEFT - 1);
  assert.deepEqual(sim.tick(1), [{ type: 'boatsLeft', trip: 0, card: 0, how: 'partial', price: 16 }]);
  assert.equal(sim.state.arrivalClockMs, 58000);
  assert.deepEqual(sim.tick(1999), []);
  assert.deepEqual(types(sim.tick(1)), ['customerArrive']);
});

for (const [name, at] of [['靠岸前', 9000], ['靠岸后', 15000]] as const) {
  test(`接了船、店里没人，${name}装满的那一刻就快进`, () => {
    const sim = quietShop({ afterGuest: 1, cards: [['lotus', 'lotus'], GINGER3] });
    loadOk(sim, BOARD, 0);
    until(sim, at);
    assert.equal(sim.state.arrivalClockMs, at);
    loadOk(sim, BOARD, 0);
    assert.equal(sim.state.arrivalClockMs, 58000);
  });
}

// ---------------- 有没有这几个字段 ----------------

test('有船的一天一开始就有 boat（null）、boatReward（0）、result().boats；没有船的一天这几项都没有', () => {
  const sim = harbor([PAIR]);
  assert.equal(sim.state.boat, null);
  assert.deepEqual(sim.state.money, { income: 0, tips: 0, comboBonus: 0, total: 0, boatReward: 0 });
  assert.deepEqual(sim.result().boats, { reward: 0, full: 0, trips: 0 });

  const none = new DaySim(makePlan({ board: { item: 'lotus' } }), { relaxed: false, catalog: CH2_CATALOG });
  none.tick(5000);
  assert.equal('boat' in none.state, false);
  assert.deepEqual(none.state.money, { income: 0, tips: 0, comboBonus: 0, total: 0 });
  assert.equal('boats' in none.result(), false);
  // 没有船的一天装船：照 12.4 的顺序，有做好的东西就是 noBoat
  assert.deepEqual(none.load(BOARD, 0), { ok: false, reason: 'noBoat', events: [] });
  assert.deepEqual(none.load(counter(0), 0), { ok: false, reason: 'empty', events: [] });
});

test('state 给的是拷贝：改它的牌不影响规则里的，也不改 plan', () => {
  const sim = harbor([{ afterGuest: 1, cards: [['lotus', 'red']] }]);
  sim.tick(ORDERED);
  const boat = sim.state.boat!;
  boat.cards[0].items[0] = 'green';
  boat.cards[0].loaded[1] = true;
  assert.deepEqual(sim.state.boat?.cards[0], { items: ['lotus', 'red'], loaded: [false, false] });
  assert.deepEqual(sim.plan.boats?.trips[0].cards, [['lotus', 'red']]);
});
