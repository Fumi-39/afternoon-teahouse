// 第二章后四天加的规则：雾里的牌（docs/rules.md 12.10）、只在茶亭里有用的升级和装修（12.11）、自己划船来的船伯（12.12）。
// 期望值都从规则推出来。大 tick 和小 tick 一样在 ch2Same.test.ts 里比（第 5、8 天，买齐了的也比）。
import test from 'node:test';
import assert from 'node:assert/strict';
import { CH2_CATALOG } from '../../src/data/ch2/catalog.ts';
import { PAVILION_DAY5, PAVILION_DAY8, PAVILION_DAYS } from '../../src/data/ch2/pavilionDays.ts';
import { PAVILION_SHOP, STAYS_IN_OLD_SHOP } from '../../src/data/ch2/shop.ts';
import { DAYS } from '../../src/data/days.ts';
import { SHOP } from '../../src/data/shop.ts';
import { activeIds, buyableCount, decorCount, planWithShop, shopList } from '../../src/game/shop.ts';
import { DaySim, TEND_GAP_MS, TEND_SAME_MS } from '../../src/game/rules/daySim.ts';
import type { BoatRules, BoatTrip, DayEvent, DayPlan, ItemId, LoadFailReason, PlannedCustomer, Spot } from '../../src/game/rules/types.ts';
import { BENCH_EARLY_MS, TEND_BACK_MS, TEND_DELAY_MS, effectivePlan } from '../../src/game/rules/upgrades.ts';
import { defaultSave } from '../../src/systems/save/saveStore.ts';
import { ch2Perfect, playCh2Day, replayPlan, shake } from './ch2robot.ts';
import { makePlan } from './fixtures.ts';

const steam: Spot = { at: 'steam', index: 0 };
const POT: Spot = { at: 'pot', index: 0 };
const BOARD: Spot = { at: 'board', index: 0 };
const counter = (index: number): Spot => ({ at: 'serve', index });

// 和 ch2Boats.test.ts 一样，故意不用正式的数。小哥到店后 2500 亮单
const RULES: BoatRules = { approachMs: 10000, dockMs: 8000, gapMs: 2000, earlyReward: 35, lateReward: 8, graceMs: 5000 };
const ORDERED = 2500;
const DOCKED = ORDERED + RULES.approachMs;
const LEFT = DOCKED + RULES.dockMs;
const worker = (atMs: number, order: ItemId[] = ['lotus']): PlannedCustomer => ({ kind: 'worker', atMs, order });
/** 一直坐着等的客人：有他在，这一天不会打烊 */
const stayer = (atMs = 0): PlannedCustomer => ({ kind: 'worker', atMs, order: ['green'], tutorial: true });
const LOTUS3: ItemId[] = ['lotus', 'lotus', 'lotus'];
const GINGER3: ItemId[] = ['gingerTea', 'gingerTea', 'gingerTea'];
const FOGGY: BoatTrip = { afterGuest: 1, cards: [LOTUS3, GINGER3], fog: { card: 1, revealMs: 4000 } };

function harbor(trips: BoatTrip[], plan: Partial<DayPlan> = {}, relaxed = false) {
  return new DaySim(makePlan({
    day: 13, seatPreference: [0, 1, 2], seatDepth: [1, 1, 1], autoToCounter: false, honey: true,
    steamers: [{ item: 'dingsheng', cookMs: 1000 }],
    pot: { item: 'gingerTea', cookMs: 1000, bowls: 3 }, board: { item: 'lotus' },
    customers: [stayer()],
    boats: { rules: RULES, trips },
    ...plan,
  }), { relaxed, catalog: CH2_CATALOG });
}
const until = (sim: DaySim, ms: number) => sim.tick(ms - sim.state.nowMs);
const of = (events: DayEvent[], ...types: string[]) => events.filter((e) => types.includes(e.type));
const river = (events: DayEvent[]) => events.filter((e) => /boat/i.test(e.type));
function reject(sim: DaySim, spot: Spot, card: number, reason: LoadFailReason) {
  const before = structuredClone(sim.state);
  assert.deepEqual(sim.load(spot, card), { ok: false, reason, events: [] });
  assert.deepEqual(sim.state, before);
}

// ---------------- 雾里的牌 ----------------

test('雾：挂牌时那一块是空的，revealMs 那一毫秒写出来；写出来以后和没有雾的牌一模一样', () => {
  const sim = harbor([FOGGY]);
  assert.deepEqual(river(until(sim, ORDERED)), [{ type: 'boatsShown', trip: 0, cards: [LOTUS3, []], hidden: 1 }]);
  assert.deepEqual(sim.state.boat!.cards, [{ items: LOTUS3, loaded: [false, false, false] }, { items: [], loaded: [], hidden: true, revealLeftMs: 4000 }]);
  assert.deepEqual(river(sim.tick(3999)), []);
  assert.equal(sim.state.boat!.cards[1].revealLeftMs, 1);
  assert.deepEqual(river(sim.tick(1)), [{ type: 'boatRevealed', trip: 0, card: 1, items: GINGER3 }]);

  const plain = harbor([{ ...FOGGY, fog: undefined }]);
  const shown = river(until(plain, ORDERED));
  assert.deepEqual(shown, [{ type: 'boatsShown', trip: 0, cards: [LOTUS3, GINGER3] }]);
  plain.tick(4000);
  assert.deepEqual(sim.state, plain.state);
});

test('雾：没写出来的装不了，报 foggy，什么都不变；写出来就能装', () => {
  const sim = harbor([FOGGY]);
  sim.tapPot();
  until(sim, ORDERED);
  reject(sim, POT, 1, 'foggy');
  // 看得见的那块照旧：不要的是 notWanted
  assert.equal((sim.load(POT, 0) as { reason: string }).reason, 'notWanted');
  sim.tick(4000);
  assert.equal(sim.load(POT, 1).ok, true);
});

test('雾：原因的先后：没东西、没做好在前，foggy 在凉了的前面', () => {
  const sim = harbor([FOGGY], { coolMs: 1000 });
  until(sim, ORDERED);
  reject(sim, counter(0), 1, 'empty');
  sim.tapPot();
  reject(sim, POT, 1, 'notReady');
  sim.tick(1000);
  sim.tapPot(); // 倒一碗到出餐台
  sim.tick(1500);
  assert.equal(sim.state.heat.serve[0].cold, true);
  reject(sim, counter(0), 1, 'foggy');
  sim.tick(1500);
  reject(sim, counter(0), 1, 'cold');
});

test('雾：接了看得见的那块，空着的那块不再写出来，再装它是 otherBoat', () => {
  const sim = harbor([FOGGY]);
  until(sim, ORDERED);
  assert.equal(sim.load(BOARD, 0).ok, true);
  assert.deepEqual(of(until(sim, LEFT + 100), 'boatRevealed'), []);
  const again = harbor([FOGGY]);
  again.tapPot();
  until(again, ORDERED);
  again.load(BOARD, 0);
  reject(again, POT, 1, 'otherBoat');
});

test('雾：写得再晚，靠岸那一毫秒也写出来了，排在靠岸前面', () => {
  const sim = harbor([{ ...FOGGY, fog: { card: 0, revealMs: 60000 } }]);
  assert.deepEqual(of(until(sim, DOCKED - 1), 'boatRevealed'), []);
  assert.deepEqual(river(sim.tick(1)).map((e) => e.type), ['boatRevealed', 'boatDocked']);
});

test('雾：到店时钟停住时也停；轻松模式写出来的时刻一样', () => {
  const sim = harbor([FOGGY]);
  until(sim, ORDERED + 1000);
  sim.holdArrivals(true);
  assert.deepEqual(river(sim.tick(60000)), []);
  sim.holdArrivals(false);
  assert.deepEqual(river(sim.tick(2999)), []);
  assert.deepEqual(river(sim.tick(1)).map((e) => e.type), ['boatRevealed']);
  const calm = harbor([FOGGY], {}, true);
  until(calm, ORDERED);
  assert.deepEqual(river(calm.tick(3999)), []);
  assert.deepEqual(river(calm.tick(1)).map((e) => e.type), ['boatRevealed']);
});

test('雾：不写 fog 的一天，牌上没有多出来的项', () => {
  for (const [day, plan] of Object.entries(PAVILION_DAYS)) {
    const run = playCh2Day(replayPlan(plan), { tapMs: 700, style: 'sharp' });
    const foggy = plan === PAVILION_DAY5;
    assert.equal(run.events.some((e) => e.type === 'boatRevealed' || (e.type === 'boatsShown' && 'hidden' in e)), foggy, day);
  }
});

const mean = (l: number[]) => l.reduce((x, y) => x + y, 0) / l.length;
test('第 5 天：先接和等，第 1 趟差不多，第 2 趟先接划算，第 3 趟等着划算（会安排，0.6～1.0 秒平均）', () => {
  const plan = replayPlan(PAVILION_DAY5);
  const money = (fog: string) => mean([600, 700, 800, 900, 1000].flatMap((tapMs) => [0, 1, 2, 3, 4, 5, 6, 7].map((s) => playCh2Day(shake(plan, s), { tapMs, style: 'sharp', fog }).result.total)));
  const best = money('wnw');
  assert.ok(Math.abs(money('nnw') - best) <= 20);
  assert.ok(best - money('www') >= 30);
  assert.ok(best - money('wnn') >= 30);
  // 前两趟空的是红旗、蓝旗换着来
  assert.deepEqual(PAVILION_DAY5.boats!.trips.map((t) => t.fog?.card), [1, 0, 0]);
});

// ---------------- 只在茶亭里有用的 ----------------

test('好炭、长凳、棉罩子、看火：只在茶亭里有；第一章买了也和没买一样', () => {
  const all = PAVILION_SHOP.filter((x) => x.kind === 'upgrade').map((x) => x.id);
  assert.deepEqual(all, ['charcoal', 'bench', 'cover', 'helper']);
  for (const plan of Object.values(DAYS)) assert.deepEqual(effectivePlan(plan, all), effectivePlan(plan, []));
  const base = PAVILION_DAY8;
  const p = effectivePlan(base, all);
  assert.equal(p.pot!.cookMs, 6000);
  assert.deepEqual(p.boats!.rules, { ...base.boats!.rules, dockMs: 23000, earlyDockMs: BENCH_EARLY_MS });
  assert.equal(p.counterCoolSlowdown, 2);
  assert.deepEqual(p.tend, { delayMs: TEND_DELAY_MS, backMs: TEND_BACK_MS });
  // 原来的到店表没有被改到
  assert.equal(base.pot!.cookMs, 9000);
  assert.equal(base.boats!.rules.dockMs, 15000);
  // 本来就更快的陶壶不会变慢
  assert.equal(effectivePlan({ ...base, pot: { ...base.pot!, cookMs: 4000 } }, ['charcoal']).pot!.cookMs, 4000);
  // 留声机留在老店
  assert.equal(effectivePlan(base, ['phono']).queueSlowdown, base.queueSlowdown);
  assert.notEqual(effectivePlan(DAYS[5], ['phono']).queueSlowdown, DAYS[5].queueSlowdown);
});

test('棉罩子：出餐台上凉得慢一倍，茶盘上照旧；挪过去的茶，已经凉了的几成跟着走', () => {
  const plan: Partial<DayPlan> = { coolMs: 4000, brewMs: 1000, counterCoolSlowdown: 2, boats: undefined };
  const sim = harbor([], plan);
  sim.tapPot();
  sim.tapCanister('red');
  sim.tapKettle();
  sim.tick(1000);
  sim.tapPot(); // 陶壶里倒一碗到 0 号格
  sim.tick(2000);
  assert.equal(sim.state.heat.brew[0].warmth, 0.5);
  assert.equal(sim.state.heat.serve[0].warmth, 0.75);
  sim.moveToCounter(0); // 茶凉了一半，挪到 1 号格，剩下的一半走 4000 毫秒
  assert.equal(sim.state.heat.serve[1].warmth, 0.5);
  assert.deepEqual(of(sim.tick(3999), 'cooled'), []);
  assert.equal(of(sim.tick(1), 'cooled').length, 1);
  assert.equal(of(sim.tick(1999), 'cooled').length, 0);
  assert.equal(of(sim.tick(1), 'cooled').length, 1); // 陶壶那碗，一共 8000
});

const TEND: Partial<DayPlan> = { tend: { delayMs: 2000 }, steamers: [{ item: 'dingsheng', cookMs: 30000 }], pot: { item: 'gingerTea', cookMs: 30000, bowls: 3 } };
const starts = (events: DayEvent[]) => of(events, 'steamStart', 'potStart');

/** 后面还有客人要来，炉子就一直有人续 */
const MORE = { customers: [stayer(), worker(500000)] };

test('看火：炉子空着 2 秒，先续蒸笼，隔 1 秒再续陶壶；事件写着是他放的', () => {
  const sim = harbor([], { ...TEND, ...MORE, boats: undefined });
  assert.equal(sim.state.azhou, 'stove');
  assert.deepEqual(starts(sim.tick(1999)), []);
  assert.deepEqual(starts(sim.tick(1)), [{ type: 'steamStart', steamer: 0, item: 'dingsheng', auto: true }]);
  assert.deepEqual(starts(sim.tick(TEND_GAP_MS - 1)), []);
  assert.deepEqual(starts(sim.tick(1)), [{ type: 'potStart', item: 'gingerTea', auto: true }]);
});

test('看火：玩家先点了就是玩家的，没有 auto；他刚续上半秒里玩家也点了，算一起点的', () => {
  const sim = harbor([], { ...TEND, ...MORE, steamLayers: 2, boats: undefined });
  sim.tick(1000);
  assert.deepEqual(sim.tapPot().events, [{ type: 'potStart', item: 'gingerTea' }]);
  sim.tick(1000); // 他续上蒸笼
  assert.equal(sim.state.steam[0].count, 1);
  sim.tick(TEND_SAME_MS - 1);
  assert.deepEqual(sim.tapSteamer(0), { ok: true, events: [] });
  assert.equal(sim.state.steam[0].count, 1);
});

const layered = (events: DayEvent[]) => of(events, 'steamStart', 'potStart', 'steamAddLayer');

test('看火、双层蒸笼：两只炉子都续上了，再隔 1 秒叠第二笼；不重新计时，两笼一起蒸好', () => {
  const sim = harbor([], { ...TEND, ...MORE, steamLayers: 2, boats: undefined });
  assert.deepEqual(layered(sim.tick(2000 + TEND_GAP_MS)).map((e) => e.type), ['steamStart', 'potStart']);
  assert.deepEqual(layered(sim.tick(TEND_GAP_MS - 1)), []);
  assert.deepEqual(layered(sim.tick(1)), [{ type: 'steamAddLayer', steamer: 0, item: 'dingsheng', count: 2, auto: true }]);
  // 叠满了就不再叠；蒸好的时刻从第一笼算起
  assert.deepEqual(layered(sim.tick(30000 - 2 * TEND_GAP_MS - 1)), []);
  assert.deepEqual(of(sim.tick(1), 'steamReady'), [{ type: 'steamReady', steamer: 0, item: 'dingsheng', count: 2 }]);
  // 没买双层蒸笼的，只有一笼
  const single = harbor([], { ...TEND, ...MORE, boats: undefined });
  assert.deepEqual(of(single.tick(20000), 'steamAddLayer'), []);
});

test('看火、双层蒸笼：玩家放的第一笼，隔 1 秒他也来叠（炉子空了多久不算在里面）；玩家自己叠了就没他的事', () => {
  const open = () => {
    const sim = harbor([], { ...TEND, ...MORE, steamLayers: 2, boats: undefined });
    sim.tapPot();
    sim.tick(1900);
    assert.deepEqual(sim.tapSteamer(0).events, [{ type: 'steamStart', steamer: 0, item: 'dingsheng' }]);
    return sim;
  };
  const sim = open();
  assert.deepEqual(layered(sim.tick(TEND_GAP_MS - 1)), []);
  assert.deepEqual(layered(sim.tick(1)).map((e) => e.type), ['steamAddLayer']);
  // 他刚叠上，玩家也点了：算一起点的，不说「还在蒸」；过了半秒才说
  assert.deepEqual(sim.tapSteamer(0), { ok: true, events: [] });
  sim.tick(TEND_SAME_MS);
  assert.deepEqual(sim.tapSteamer(0).events, [{ type: 'steamBusy', steamer: 0 }]);
  const mine = open();
  mine.tick(500);
  assert.deepEqual(mine.tapSteamer(0).events, [{ type: 'steamAddLayer', steamer: 0, item: 'dingsheng', count: 2 }]);
  assert.deepEqual(layered(mine.tick(20000)), []);
});

test('看火、双层蒸笼：他在埠头的时候不叠，回来以后隔 1 秒，还在蒸就叠上', () => {
  const sim = harbor([{ afterGuest: 1, cards: [LOTUS3, GINGER3] }], { ...TEND, ...MORE, steamLayers: 2, tend: { delayMs: 500000 }, steamers: [{ item: 'dingsheng', cookMs: 200000 }] });
  until(sim, ORDERED);
  assert.equal(sim.load(BOARD, 0).ok, true);
  sim.tapSteamer(0);
  assert.deepEqual(layered(until(sim, LEFT + TEND_GAP_MS - 1)), []);
  assert.equal(sim.state.azhou, 'stove');
  assert.deepEqual(layered(sim.tick(1)).map((e) => e.type), ['steamAddLayer']);
});

test('看火、双层蒸笼：快打烊时只缺一份就只蒸一笼；出餐台上有一碟热的，也算进去', () => {
  const last = (order: ItemId[]) => harbor([], { ...TEND, steamLayers: 2, steamers: [{ item: 'dingsheng', cookMs: 3000 }], boats: undefined, customers: [{ kind: 'worker', atMs: 0, order, tutorial: true }] });
  const layers = (sim: DaySim) => of(sim.tick(20000), 'steamAddLayer').length;
  const ordered = (sim: DaySim) => { while (sim.state.customers[0]?.phase !== 'waiting') { if (sim.state.steam[0].phase === 'ready') { sim.tapSteamer(0); sim.discard({ at: 'serve', index: sim.state.serve.lastIndexOf('dingsheng') }); } sim.tick(50); } };
  const one = last(['dingsheng', 'lotus']);
  ordered(one);
  // 把现在蒸着、蒸好的都清掉，从空的蒸笼看起
  const empty = (sim: DaySim) => { while (sim.state.steam[0].phase === 'steaming') sim.tick(50); while (sim.state.steam[0].phase === 'ready') sim.discard(steam); };
  empty(one);
  assert.equal(layers(one), 0);
  assert.equal(one.state.steam[0].count, 1);
  const two = last(['dingsheng', 'dingsheng']);
  ordered(two);
  empty(two);
  assert.equal(layers(two), 1);
  // 缺两份、台上已经有一碟：只补一笼
  const half = last(['dingsheng', 'dingsheng']);
  ordered(half);
  while (half.state.steam[0].phase !== 'ready') half.tick(50);
  assert.equal(half.tapSteamer(0).ok, true);
  empty(half);
  assert.equal(half.state.serve.filter((x) => x === 'dingsheng').length, 1);
  assert.equal(layers(half), 0);
  assert.equal(half.state.steam[0].count, 1);
});

test('看火、双层蒸笼：最后一位也点了单，他只蒸还缺的份数：船牌、雾、后面的船、已经上了的、凉了的都算得对', () => {
  const last = (order: ItemId[], trips?: BoatTrip[], coolMs?: number) => harbor([], {
    ...TEND, coolMs, steamLayers: 2, steamers: [{ item: 'dingsheng', cookMs: 5000 }], customers: [{ kind: 'worker', atMs: 0, order, tutorial: true }],
    boats: trips && { rules: { ...RULES, approachMs: 60000 }, trips },
  });
  const cooked = (sim: DaySim) => { while (sim.state.steam[0].phase !== 'ready') sim.tick(20); };
  const dump = (sim: DaySim) => { while (sim.state.steam[0].phase === 'ready') sim.discard(steam); };
  /** 走到点了单，把他先前蒸的倒干净 */
  const settle = (sim: DaySim) => {
    while (sim.state.customers[0]?.phase !== 'waiting') sim.tick(20);
    if (sim.state.steam[0].phase === 'steaming') cooked(sim);
    dump(sim);
    return sim;
  };
  /** 接下来这一批他蒸几笼 */
  const layers = (sim: DaySim) => of(sim.tick(4900), 'steamStart', 'steamAddLayer').filter((e) => 'auto' in e && e.auto).length;
  const river = (cards: ItemId[][], more: Partial<BoatTrip> = {}, then: BoatTrip[] = []) => settle(last(['green'], [{ afterGuest: 1, cards, ...more }, ...then]));

  assert.equal(layers(river([['dingsheng'], ['dingsheng', 'gingerTea']])), 1, '两块牌各要一碟：只会接一条，蒸一笼');
  assert.equal(layers(river([['gingerTea'], ['dingsheng', 'dingsheng']])), 2, '一块牌要两碟');
  assert.equal(layers(river([['gingerTea'], ['lotus']])), 0, '两块牌都不要糕');
  assert.equal(layers(river([['gingerTea'], ['lotus']], { fog: { card: 1, revealMs: 40000 } })), 2, '雾里那块还没写出来，说不定要');
  assert.equal(layers(river([['gingerTea'], ['lotus']], {}, [{ afterGuest: 1, cards: [['gingerTea'], ['lotus']] }])), 2, '后面还有一趟船');

  const served = settle(last(['dingsheng', 'dingsheng']));
  served.tapSteamer(0);
  cooked(served);
  assert.equal(served.tapSteamer(0).ok, true);
  dump(served);
  assert.equal(served.serve(counter(0), 1).ok, true);
  assert.equal(layers(served), 1, '要两份，已经上了一份');

  // 台上那碟放凉了：客人不要凉的，还是缺两份
  const cold = settle(last(['dingsheng', 'dingsheng'], undefined, 1000));
  cold.tapSteamer(0);
  cooked(cold);
  assert.equal(cold.tapSteamer(0).ok, true);
  dump(cold);
  cold.tick(1100);
  assert.equal(cold.state.heat.serve[0]?.cold, true);
  assert.equal(layers(cold), 2, '要两份，台上那碟凉了');
});

test('看火、双层蒸笼：教学把时间停住的时候不叠，放开以后才叠', () => {
  const sim = harbor([], { ...TEND, ...MORE, steamLayers: 2, boats: undefined });
  sim.tapPot();
  sim.tapSteamer(0);
  sim.holdArrivals(true);
  assert.deepEqual(layered(sim.tick(5000)), []);
  sim.holdArrivals(false);
  assert.deepEqual(layered(sim.tick(TEND_GAP_MS)).map((e) => e.type), ['steamAddLayer']);
});

test('看火：接了船到船走，他在埠头，不续；船走了重新数 2 秒', () => {
  const sim = harbor([{ afterGuest: 1, cards: [LOTUS3, GINGER3] }], { ...TEND, ...MORE, tend: { delayMs: 3000 } });
  until(sim, ORDERED);
  assert.equal(sim.load(BOARD, 0).ok, true);
  assert.equal(sim.state.azhou, 'boat');
  assert.deepEqual(starts(until(sim, LEFT - 1)), []);
  sim.tick(1);
  assert.equal(sim.state.boat, null);
  assert.equal(sim.state.azhou, 'stove');
  assert.deepEqual(starts(sim.tick(2999)), []);
  assert.deepEqual(starts(sim.tick(1)).map((e) => e.type), ['steamStart']);
});

test('看火：船走以后他走回来 backMs，这一段还算在埠头，回来以后再数；没接的船走了不耽误他', () => {
  const walk: Partial<DayPlan> = { ...TEND, ...MORE, tend: { delayMs: 3000, backMs: 5400 } };
  const sim = harbor([{ afterGuest: 1, cards: [LOTUS3, GINGER3] }], walk);
  until(sim, ORDERED);
  assert.equal(sim.load(BOARD, 0).ok, true);
  assert.deepEqual(starts(until(sim, LEFT + 5399)), []);
  assert.equal(sim.state.boat, null);
  assert.equal(sim.state.azhou, 'boat');
  assert.deepEqual(starts(sim.tick(1)), []);
  assert.equal(sim.state.azhou, 'stove');
  assert.deepEqual(starts(sim.tick(2999)), []);
  assert.deepEqual(starts(sim.tick(1)).map((e) => e.type), ['steamStart']);
  // 没接的船：他一直在炉子边
  const idle = harbor([{ afterGuest: 1, cards: [LOTUS3, GINGER3] }], walk);
  until(idle, LEFT + 1);
  assert.equal(idle.state.boat, null);
  assert.equal(idle.state.azhou, 'stove');
});

/** 接一条只要一碟糖藕的船，靠岸以后过 ms 毫秒才装；hold 是先教学停住多久。返回赏钱和事件里的 early */
function rewardAt(ms: number, earlyDockMs?: number, relaxed = false, hold = 0): [number, boolean] {
  const trips: BoatTrip[] = [{ afterGuest: 1, cards: [['lotus']] }];
  const rules = { ...RULES, ...(earlyDockMs === undefined ? {} : { earlyDockMs }) };
  const sim = harbor([], { ...MORE, boats: { rules, trips } }, relaxed);
  until(sim, DOCKED);
  if (hold > 0) {
    sim.holdArrivals(true);
    sim.tick(hold);
    sim.holdArrivals(false);
  }
  sim.tick(ms);
  const paid = sim.load(BOARD, 0).events.find((e) => e.type === 'boatPaid');
  assert.ok(paid?.type === 'boatPaid');
  return [paid.reward, paid.early];
}

test('长凳：靠岸以后 earlyDockMs 以内装满，也给赶早的赏钱；事件的 early 还是只说靠岸前', () => {
  assert.deepEqual(rewardAt(0), [RULES.lateReward, false]);
  assert.deepEqual(rewardAt(0, 5000), [RULES.earlyReward, false]);
  assert.deepEqual(rewardAt(4999, 5000), [RULES.earlyReward, false]);
  assert.deepEqual(rewardAt(5000, 5000), [RULES.lateReward, false]);
  // 轻松模式里船一直等着，一样只算头 5 秒；教学停住的那一段不算
  assert.deepEqual(rewardAt(4999, 5000, true), [RULES.earlyReward, false]);
  assert.deepEqual(rewardAt(5000, 5000, true), [RULES.lateReward, false]);
  assert.deepEqual(rewardAt(4999, 5000, false, 9000), [RULES.earlyReward, false]);
});

test('看火：大家都点过单、没人缺这一样了，就不再续，免得白煮；还缺的那一样照续', () => {
  const sim = harbor([], { ...TEND, boats: undefined, customers: [{ kind: 'worker', atMs: 0, order: ['gingerTea'], tutorial: true }] });
  sim.tapPot();
  sim.tapSteamer(0);
  sim.tick(30000);
  assert.equal(sim.discard(steam).ok, true);
  for (const n of [1, 2, 3]) { sim.tapPot(); assert.ok(n); }
  // 两只炉子都空了：没人要糕，桌上还缺姜枣茶
  assert.deepEqual(starts(sim.tick(20000)).map((e) => e.type), ['potStart']);
});

test('看火：要续姜枣茶的客人还坐着，他先煮上；等得生气要走了，就不再替这位煮', () => {
  const potsAfter = (leaveAngry: boolean) => {
    const sim = harbor([], {
      ...TEND, tend: { delayMs: 100, backMs: 0 }, pot: { item: 'gingerTea', cookMs: 100, bowls: 3 }, boats: undefined,
      customers: [stayer(), { kind: 'painter', atMs: 0, order: ['lotus'], then: ['gingerTea'] }],
    });
    const painter = () => sim.state.customers.find((c) => c.kind === 'painter');
    for (let ms = 0; ms < 300000 && painter()?.phase !== (leaveAngry ? 'angry' : 'waiting'); ms += 50) sim.tick(50);
    assert.equal(painter()?.phase, leaveAngry ? 'angry' : 'waiting');
    // 这时候陶壶空了
    sim.tick(50);
    while (sim.state.pot!.phase === 'cooking') sim.tick(50);
    for (let n = 0; n < 3; n++) assert.equal(sim.tapPot().ok, true);
    assert.equal(sim.state.pot!.phase, 'idle');
    assert.equal(painter()?.phase, leaveAngry ? 'angry' : 'waiting');
    return of(sim.tick(400), 'potStart').length;
  };
  assert.equal(potsAfter(false), 1);
  assert.equal(potsAfter(true), 0);
});

test('看火：state.azhou 只有买了的一天才有；会安排的人买了、自己照点，不会少赚', () => {
  assert.ok(!('azhou' in harbor([FOGGY]).state));
  for (const base of [PAVILION_DAY5, PAVILION_DAY8]) {
    for (const tapMs of [600, 700, 800]) {
      const opt = { tapMs, style: 'sharp' } as const;
      const without = playCh2Day(replayPlan(base), opt).result.total;
      const withHim = playCh2Day(effectivePlan(replayPlan(base), ['helper']), opt).result.total;
      assert.ok(withHim >= without, `第 ${base.day} 天 ${tapMs}：${without} → ${withHim}`);
    }
    // 双层蒸笼也买了：他会自己叠第二笼。单看一局，机器人接哪条船会跟着变，有多有少；晃几次取平均，不会少赚
    const [layers, both] = [['layers'], ['layers', 'helper']].map((ids) => mean([600, 700, 800, 900, 1000].flatMap((tapMs) => [0, 1, 2, 3, 4, 5].map((s) => playCh2Day(shake(effectivePlan(replayPlan(base), ids), s), { tapMs, style: 'sharp' }).result.total))));
    assert.ok(both >= layers, `第 ${base.day} 天，双层蒸笼：平均 ${layers} → ${both}`);
  }
});

// ---------------- 船伯 ----------------

const BOATMAN: PlannedCustomer = { kind: 'boatman', atMs: 30000, order: ['gingerTea'], staysCalm: true, byBoat: { sailMs: 5000, restMs: 4000 } };

test('船伯：到他的时刻以前 5 秒，船从桥洞出来，正好那时候靠岸，他同一毫秒进门；船停到打烊', () => {
  const sim = harbor([{ afterGuest: 1, cards: [LOTUS3] }], { customers: [stayer(), BOATMAN] });
  assert.equal(sim.state.guestBoat, null);
  // 前面那条船 20500 走，早就隔够了
  assert.deepEqual(of(until(sim, 24999), 'guestBoatComing'), []);
  assert.deepEqual(river(sim.tick(1)), [{ type: 'guestBoatComing', ms: 5000 }]);
  assert.deepEqual(sim.state.guestBoat, { phase: 'coming', leftMs: 5000, sailMs: 5000, aboard: true });
  assert.deepEqual(river(sim.tick(4999)), []);
  assert.deepEqual(sim.tick(1).filter((e) => /guestBoat|customerArrive/.test(e.type)).map((e) => e.type), ['guestBoatDocked', 'customerArrive']);
  // 他一进门，船就空了，一直停着
  assert.deepEqual(sim.state.guestBoat, { phase: 'docked', leftMs: 0, sailMs: 5000, aboard: false });
  sim.tick(20000);
  assert.deepEqual(sim.state.guestBoat, { phase: 'docked', leftMs: 0, sailMs: 5000, aboard: false });
});

/** 三张桌子都有人（上菜以前谁都不走），船伯 30000 靠岸 */
const FULL_HOUSE = [stayer(), stayer(1000), stayer(2000)];
const boatmanIn = (events: DayEvent[]) => events.filter((e) => (e.type === 'customerArrive' || e.type === 'customerQueue') && e.kind === 'boatman').map((e) => e.type);

test('船伯：靠了岸没有空桌，就坐在船里等，不去檐下排队；一有空桌，同一毫秒进门', () => {
  const sim = harbor([], { queueSpots: 1, customers: [...FULL_HOUSE, BOATMAN] });
  assert.deepEqual(boatmanIn(until(sim, 60000)), []);
  assert.deepEqual(sim.state.guestBoat, { phase: 'docked', leftMs: 0, sailMs: 5000, aboard: true });
  assert.equal(sim.state.waitingToArrive, 1);
  sim.tapCanister('green');
  sim.tapKettle();
  sim.tick(6000);
  assert.equal(sim.serve({ at: 'brew', index: 0 }, 1).ok, true);
  const after = sim.tick(20000);
  const types = after.map((e) => e.type);
  assert.deepEqual(boatmanIn(after), ['customerArrive']);
  assert.equal(types[types.indexOf('customerGone') + 1], 'customerArrive');
  assert.equal(sim.state.guestBoat!.aboard, false);
});

test('船伯：从左边的埠头上来，左边的桌子近、右边的远（别的客人从右边进门，正好相反）；走回去一样久', () => {
  const walk = (seat: number, byBoat: boolean) => {
    const { byBoat: own, ...rest } = BOATMAN;
    const sim = harbor([], { seatPreference: [seat, ...[0, 1, 2].filter((s) => s !== seat)], seatDepth: [1, 0.75, 0.5], customers: [byBoat ? { ...rest, byBoat: own } : rest] });
    const came = until(sim, 60000).find((e) => e.type === 'customerArrive') as { seat: number; walkMs: number };
    assert.equal(came.seat, seat);
    sim.tapPot();
    sim.tick(1000);
    assert.equal(sim.serve(POT, 1).ok, true);
    const left = sim.tick(20000);
    assert.ok(left.some((e) => e.type === 'customerGone'));
    return [came.walkMs, (left.find((e) => e.type === 'customerLeave') as { walkMs: number }).walkMs];
  };
  assert.deepEqual([0, 1, 2].map((s) => walk(s, true)), [[3360, 3360], [3780, 3780], [4200, 4200]]);
  assert.deepEqual([0, 1, 2].map((s) => walk(s, false)), [[4200, 4200], [3780, 3780], [3360, 3360]]);
});

test('船伯：檐下有人排着，空出来的桌子先给排着的，他接着等下一张', () => {
  const sim = harbor([], { queueSpots: 1, customers: [...FULL_HOUSE, worker(3000, ['green']), BOATMAN] });
  until(sim, 31000);
  assert.equal(sim.state.customers[3].phase, 'queued');
  assert.equal(sim.state.guestBoat!.aboard, true);
  for (const id of [1, 2]) {
    sim.tapCanister('green');
    sim.tapKettle();
    sim.tick(6000);
    assert.equal(sim.serve({ at: 'brew', index: 0 }, id).ok, true);
    const events = sim.tick(12000);
    // 第一张给排队的小哥，第二张才是他的
    assert.equal(events.some((e) => e.type === 'customerSeat' && e.id === 4), id === 1);
    assert.deepEqual(boatmanIn(events), id === 1 ? [] : ['customerArrive']);
  }
});

test('船伯：第 8 天不管多快多慢，他都是直接去坐，从来不去檐下排队', () => {
  for (const tapMs of [600, 1000, 1500, 2500]) {
    for (const relaxed of [false, true]) {
      for (const seed of [0, 1, 2]) {
        const run = playCh2Day(shake(replayPlan(PAVILION_DAY8), seed), { tapMs, relaxed, limitMs: 1_800_000 });
        assert.ok(run.finished);
        assert.deepEqual(boatmanIn(run.events), ['customerArrive'], ` 毫秒一下，晃法 ，轻松 `);
      }
    }
  }
});

test('看火：船伯的船一出来，阿舟就去埠头接爷爷，到打烊都不续；没有船伯的一天照旧', () => {
  const sim = harbor([], { ...TEND, customers: [stayer(), BOATMAN] });
  until(sim, 24999);
  assert.equal(sim.state.azhou, 'stove');
  sim.tick(1);
  assert.equal(sim.state.azhou, 'boat');
  // 蒸笼、陶壶 2 秒、3 秒时他续过，30 秒煮好；拿空以后没人再续
  until(sim, 34000);
  assert.equal(sim.discard(steam).ok, true);
  for (let i = 0; i < 3; i++) sim.tapPot();
  assert.equal(sim.state.pot!.phase, 'idle');
  assert.deepEqual(starts(sim.tick(30000)), []);
  assert.equal(sim.state.azhou, 'boat');
  // 玩家自己点照样行
  assert.deepEqual(sim.tapPot().events, [{ type: 'potStart', item: 'gingerTea' }]);
});

test('船伯：前面的船走得晚，他就晚来，至少隔 restMs；船还没走时绝不出来', () => {
  const late = harbor([{ afterGuest: 2, cards: [LOTUS3] }], { customers: [stayer(), worker(20000, ['green']), BOATMAN] });
  // 第 2 位 22500 亮单、挂牌；40500 开走；44500 船伯的船出来；49500 靠岸
  const seen: [number, string][] = [];
  for (let ms = 100; ms <= 60000; ms += 100) for (const e of river(late.tick(100))) seen.push([ms, e.type]);
  assert.deepEqual(seen, [[22500, 'boatsShown'], [32500, 'boatDocked'], [40500, 'boatsLeft'], [44500, 'guestBoatComing'], [49500, 'guestBoatDocked']]);
});

test('船伯：轻松模式里前面的船一直不接，也不会互相等：客人走光、船走了，他照样来，这一天打得完', () => {
  for (const pick of ['look', 'none', 'first', 'last']) {
    const run = playCh2Day(PAVILION_DAY8, { tapMs: 6000, relaxed: true, pick, limitMs: 1_800_000 });
    assert.ok(run.finished, pick);
    assert.equal(run.result.servedCount, PAVILION_DAY8.customers.length);
    const at = (t: string) => run.events.findIndex((e) => e.type === t);
    const lastLeft = run.events.map((e) => e.type).lastIndexOf('boatsLeft');
    assert.ok(lastLeft < at('guestBoatComing') && at('guestBoatComing') < at('guestBoatDocked'));
    // 他来了以后不会再挂船牌
    assert.ok(run.events.map((e) => e.type).lastIndexOf('boatsShown') < at('guestBoatComing'));
  }
});

test('船伯：byBoat 只能写在最后一位；别的天没有 state.guestBoat', () => {
  assert.throws(() => harbor([], { customers: [BOATMAN, stayer(40000)] }));
  assert.ok(!('guestBoat' in harbor([FOGGY]).state));
  assert.equal(PAVILION_DAY8.customers.at(-1)!.kind, 'boatman');
});

// ---------------- 小铺分两边 ----------------

test('小铺：老店的留声机和装修在茶亭里不算，茶亭的在老店不算，带过来的四样两边都算', () => {
  const save = { ...defaultSave(), owned: [...SHOP, ...PAVILION_SHOP].map((x) => x.id) };
  assert.deepEqual(activeIds(save), SHOP.map((x) => x.id));
  assert.deepEqual(activeIds(save, true), ['dish', 'kettle', 'fire', 'layers', 'charcoal', 'bench', 'cover', 'helper', 'curtain', 'urn', 'windlamps']);
  assert.equal(decorCount(save), 3);
  assert.equal(decorCount(save, true), 3);
  const old = { ...defaultSave(), owned: SHOP.map((x) => x.id) };
  assert.equal(decorCount(old, true), 0);
  for (const plan of Object.values(DAYS)) assert.deepEqual(planWithShop(plan, save), planWithShop(plan, old));
  assert.equal(planWithShop(PAVILION_DAY8, save).tipBonus, 3);
  assert.equal(planWithShop(PAVILION_DAY8, old).tipBonus ?? 0, 0);
  assert.equal(planWithShop(PAVILION_DAY8, { ...save, off: ['helper'] }).tend, undefined);
});

test('小铺：编号不重复，说明两行、每行不超过 8 个字；都在第二章里上架；手快的打完第 7 天差不多能全买', () => {
  const ids = [...SHOP, ...PAVILION_SHOP].map((x) => x.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const id of STAYS_IN_OLD_SHOP) assert.ok(SHOP.some((x) => x.id === id));
  for (const it of PAVILION_SHOP) {
    const lines = it.desc.split('\n');
    assert.equal(lines.length, 2);
    for (const l of lines) assert.ok([...l].length <= 8, l);
    assert.deepEqual(it.chapters, [2]);
    assert.ok(it.afterDay >= 6 && it.afterDay <= 10);
  }
  assert.equal(shopList(true).length, 11);
  const total = PAVILION_SHOP.reduce((x, it) => x + it.price, 0);
  const seven = Object.values(PAVILION_DAYS).slice(0, 7).reduce((x, p) => x + playCh2Day(replayPlan(p), { tapMs: 700, style: 'sharp' }).result.total, 0);
  assert.ok(total <= seven && total >= seven * 0.85, `一共 ${total}，七天 ${seven}`);
  // 老店的小铺不会冒出茶亭的东西
  const rich = { ...defaultSave(), wallet: 99999, days: Object.fromEntries([1, 2, 3, 6, 7, 8, 9, 10].map((d) => [d, { bestStars: 3 as const, bestTotal: 1, plays: 1 }])) };
  assert.equal(buyableCount(rich), SHOP.length);
  assert.equal(buyableCount(rich, true), 11);
});

test('第 8 天的满分不靠升级：买齐了也还是这么多，装修另加', () => {
  const p = effectivePlan(replayPlan(PAVILION_DAY8), ['charcoal', 'bench', 'cover', 'helper']);
  assert.equal(ch2Perfect(p), ch2Perfect(PAVILION_DAY8));
});
