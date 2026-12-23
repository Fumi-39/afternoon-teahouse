// 第二章的规则「都是加的」（docs/rules.md 第 12 节开头）：第一章五天的 state、result()、事件没有多出任何东西；
// 还有第 9 节、12.6：第二章的一天，tick 一次走很长和分成很多小步，结果要一样。
//
// 做法：用固定种子的「乱点的人」玩一遍，把每一步等多久、点了什么记下来，再照着记录用别的步长重放。
// 他多半做有用的事，偶尔乱点、切模式、让到店时钟停一下，这样每一种新事件都碰得到。
import test from 'node:test';
import assert from 'node:assert/strict';
import { CH2_CATALOG } from '../../src/data/ch2/catalog.ts';
import { PAVILION_DAYS, PAVILION_LABELS } from '../../src/data/ch2/pavilionDays.ts';
import { TRIAL_DAYS, TRIAL_LABELS } from '../../src/data/ch2/trialDays.ts';
import { DAYS } from '../../src/data/days.ts';
import { DaySim } from '../../src/game/rules/daySim.ts';
import type { Catalog, DayEvent, DayPlan, DayResult, DayState, ItemId, Spot, TeaId } from '../../src/game/rules/types.ts';
import { effectivePlan } from '../../src/game/rules/upgrades.ts';
import { playDay, replayPlan } from './robot.ts';

type Act =
  | { do: 'canister'; tea: TeaId }
  | { do: 'kettle' | 'pot' | 'board' }
  | { do: 'move' | 'steamer'; index: number }
  | { do: 'serve'; spot: Spot; id: number }
  | { do: 'load'; spot: Spot; card: number }
  | { do: 'drizzle' | 'discard'; spot: Spot }
  | { do: 'relaxed' | 'hold'; on: boolean };

/** 先等 wait 毫秒，再做 act */
interface Step { wait: number; act: Act }

/** 固定种子的随机数（mulberry32） */
function seeded(seed: number) {
  let a = seed >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    chance: (p: number) => next() < p,
    int: (from: number, to: number) => from + Math.floor(next() * (to - from + 1)),
    pick: <T>(list: readonly T[]): T => list[Math.floor(next() * list.length)],
  };
}
type Rng = ReturnType<typeof seeded>;

function run(sim: DaySim, act: Act): { ok?: boolean; reason?: string; events: DayEvent[] } {
  switch (act.do) {
    case 'canister': return { events: sim.tapCanister(act.tea) };
    case 'kettle': return { events: sim.tapKettle() };
    case 'pot': return sim.tapPot();
    case 'board': return sim.tapBoard();
    case 'move': return sim.moveToCounter(act.index);
    case 'steamer': return sim.tapSteamer(act.index);
    case 'serve': return sim.serve(act.spot, act.id);
    case 'load': return sim.load(act.spot, act.card);
    case 'drizzle': return sim.drizzle(act.spot);
    case 'discard': return sim.discard(act.spot);
    case 'relaxed': return { events: sim.setRelaxed(act.on) };
    case 'hold': sim.holdArrivals(act.on); return { events: [] };
  }
}

function left(order: ItemId[], done: ItemId[]): ItemId[] {
  const out = [...order];
  for (const item of done) out.splice(out.indexOf(item), 1);
  return out;
}

/** 做好了、没凉的东西都在哪里 */
function readyItems(st: DayState, plan: DayPlan): { spot: Spot; item: ItemId }[] {
  const out: { spot: Spot; item: ItemId }[] = [];
  st.serve.forEach((item, index) => { if (item && !st.heat.serve[index].cold) out.push({ spot: { at: 'serve', index }, item }); });
  st.brew.forEach((b, index) => { if (b.phase === 'ready' && b.tea && !st.heat.brew[index].cold) out.push({ spot: { at: 'brew', index }, item: b.tea }); });
  st.steam.forEach((s, index) => { if (s.phase === 'ready') out.push({ spot: { at: 'steam', index }, item: s.item }); });
  if (st.pot?.phase === 'ready') out.push({ spot: { at: 'pot', index: 0 }, item: st.pot.item });
  // 要切一会儿的案板（写了 cutMs）：切好了才有
  if (plan.board && (!st.board || st.board.phase === 'ready')) out.push({ spot: { at: 'board', index: 0 }, item: plan.board.item });
  return out;
}

function teasOf(plan: DayPlan): TeaId[] {
  const all = plan.customers.flatMap((c) => [...c.order, ...(c.then ?? [])]);
  return (['green', 'red', 'chrysanthemum', 'smokedBean'] as TeaId[]).filter((t) => all.includes(t));
}

/** 有用的事：端给客人、装船、淋蜜、泡茶、蒸、煮、把凉了的倒掉 */
function usefulActs(st: DayState, plan: DayPlan, seesBoat: boolean): Act[] {
  const acts: Act[] = [];
  const ready = readyItems(st, plan);
  const waiting = st.customers.filter((c) => c.phase === 'waiting');
  const wanted = waiting.flatMap((c) => left(c.order, c.served));
  for (const { spot, item } of ready) {
    for (const c of waiting) if (left(c.order, c.served).includes(item)) acts.push({ do: 'serve', spot, id: c.id });
    if (seesBoat) st.boat?.cards.forEach((card, i) => {
      if (st.boat?.full || (st.boat?.accepted ?? i) !== i) return;
      if (card.items.some((x, k) => x === item && !card.loaded[k])) acts.push({ do: 'load', spot, card: i });
    });
  }
  // 端得出去就先端，不然桌上的东西越堆越多
  if (acts.length > 0) return acts;
  st.serve.forEach((item, index) => {
    const spot: Spot = { at: 'serve', index };
    if (item && st.heat.serve[index].cold) acts.push({ do: 'discard', spot });
    if (item === 'lotus' && wanted.includes('lotusHoney')) acts.push({ do: 'drizzle', spot });
    if (item === 'osmanthus' && wanted.includes('osmanthusHoney')) acts.push({ do: 'drizzle', spot });
  });
  st.heat.brew.forEach((h, index) => { if (h.cold) acts.push({ do: 'discard', spot: { at: 'brew', index } }); });
  for (const item of wanted) {
    if (teasOf(plan).includes(item as TeaId)) acts.push({ do: 'canister', tea: item as TeaId });
    if (item === 'lotusHoney' && !st.board) acts.push({ do: 'board' });
  }
  // 有人（或船牌）要糖藕就切一碟；切好了还没端走的，先放到出餐台
  const cards = seesBoat ? (st.boat?.cards.flatMap((c) => c.items) ?? []) : [];
  const lotus = [...wanted, ...cards].some((x) => x === 'lotus' || x === 'lotusHoney');
  if (st.board?.phase === 'ready' || (st.board?.phase === 'idle' && lotus)) acts.push({ do: 'board' });
  if (st.brew.some((b) => b.phase === 'leaves')) acts.push({ do: 'kettle' });
  st.steam.forEach((s, index) => { if (s.phase !== 'steaming') acts.push({ do: 'steamer', index }); });
  if (st.pot && st.pot.phase !== 'cooking') acts.push({ do: 'pot' });
  if (!st.serve.includes(null)) acts.push({ do: 'discard', spot: { at: 'serve', index: 0 } });
  return acts;
}

/** 乱点：多半不成，成了也没什么用 */
function anyAct(st: DayState, plan: DayPlan, rng: Rng): Act {
  const spot: Spot = rng.pick<Spot>([
    { at: 'serve', index: rng.int(0, plan.serveSlots) }, { at: 'brew', index: rng.int(0, plan.brewSpots) },
    { at: 'steam', index: rng.int(0, 2) }, { at: 'pot', index: 0 }, { at: 'board', index: 0 },
  ]);
  return rng.pick<() => Act>([
    () => ({ do: 'serve', spot, id: rng.pick([...st.customers.map((c) => c.id), 999]) }),
    () => ({ do: 'load', spot, card: rng.int(0, 2) }),
    () => ({ do: 'drizzle', spot }),
    () => ({ do: 'discard', spot }),
    () => ({ do: 'pot' }),
    () => ({ do: 'board' }),
    () => ({ do: 'kettle' }),
    () => ({ do: 'steamer', index: rng.int(0, 2) }),
    () => ({ do: 'move', index: rng.int(0, plan.brewSpots) }),
    () => ({ do: 'canister', tea: rng.pick(teasOf(plan)) }),
  ])();
}

/** 每一步做完的样子：事件（不算可以合并的茶杯变化）、成不成、当时的状态 */
interface Seen { step: string; ok?: boolean; reason?: string; events: DayEvent[]; state: DayState }

const comparable = (events: DayEvent[]) => events.filter((e) => e.type !== 'patience' && e.type !== 'impatient');

function doStep(sim: DaySim, step: Step, chunks: readonly number[], all?: DayEvent[]): Seen {
  const events: DayEvent[] = [];
  let rest = step.wait;
  for (let i = 0; rest > 0; i++) {
    const dt = Math.min(rest, chunks[i % chunks.length]);
    events.push(...sim.tick(dt));
    rest -= dt;
  }
  const r = run(sim, step.act);
  events.push(...r.events);
  all?.push(...events);
  return { step: JSON.stringify(step), ok: r.ok, reason: r.reason, events: comparable(events), state: sim.state };
}

interface Recorded { steps: Step[]; seen: Seen[]; all: DayEvent[]; result: DayResult; finished: boolean }

/** 乱点的人玩一遍，记下每一步。waitMax：两下之间最多隔多久（越大手越慢，越容易有船等不及走掉） */
function record(plan: DayPlan, seed: number, waitMax: number, catalog?: Catalog): Recorded {
  const rng = seeded(seed);
  const sim = new DaySim(plan, { relaxed: false, ...(catalog ? { catalog } : {}) });
  const steps: Step[] = [];
  const seen: Seen[] = [];
  const all: DayEvent[] = [];
  let held = false;
  const go = (step: Step) => {
    steps.push(step);
    seen.push(doStep(sim, step, [Infinity], all));
  };
  // 20 分钟还没打完就算了（不该发生，下面会断言打完了）
  while (!sim.finished && sim.state.nowMs < 1_200_000) {
    // 先走时间，再看着那一刻的样子决定点什么：记成「等 wait、点水壶」太别扭，所以等和点分两步记
    go({ wait: rng.int(1, waitMax), act: { do: 'hold', on: held } });
    const st = sim.state;
    let act: Act | null = null;
    if (held) act = { do: 'hold', on: false };
    else if (rng.chance(0.03)) act = { do: 'hold', on: true };
    else if (rng.chance(st.relaxed ? 0.08 : 0.02)) act = { do: 'relaxed', on: !st.relaxed };
    else if (rng.chance(0.12)) act = anyAct(st, plan, rng);
    else {
      // 每三趟船有一趟不理：不然每趟都接了，比不到「没接就走」
      const useful = usefulActs(st, plan, ((st.boat?.trip ?? 0) + seed) % 3 !== 0);
      if (useful.length > 0) act = rng.pick(useful);
    }
    if (!act) continue;
    if (act.do === 'hold') held = act.on;
    go({ wait: 0, act });
  }
  // 打烊以后再走一会儿：什么都不该再发生
  go({ wait: 5000, act: { do: 'hold', on: false } });
  return { steps, seen, all, result: sim.result(), finished: sim.finished };
}

function replay(plan: DayPlan, rec: Recorded, chunks: readonly number[], catalog?: Catalog) {
  const sim = new DaySim(plan, { relaxed: false, ...(catalog ? { catalog } : {}) });
  rec.steps.forEach((step, i) => {
    // 一步一步比，差在哪一步一眼看得见
    assert.deepEqual(doStep(sim, step, chunks), rec.seen[i], `步长 ${chunks.join('、')}，第 ${i} 步`);
  });
  assert.deepEqual(sim.result(), rec.result);
  assert.equal(sim.finished, rec.finished);
}

// ---------------- 第一章没有多出东西 ----------------

// 照 v10 的 types.ts 列的（第一章的字段，一个不多一个不少）
const CH1_KEYS = {
  state: ['nowMs', 'arrivalClockMs', 'relaxed', 'brew', 'steam', 'serve', 'heat', 'customers', 'waitingToArrive', 'outside',
    'money', 'combo', 'bestCombo', 'servedCount', 'angryCount'],
  money: ['income', 'tips', 'comboBonus', 'total'],
  heat: ['brew', 'steam', 'serve'],
  brew: ['phase', 'tea', 'elapsedMs', 'readyAtMs'],
  steam: ['phase', 'item', 'elapsedMs', 'readyAtMs', 'count'],
  customer: ['id', 'kind', 'seat', 'order', 'served', 'phase', 'phaseLeftMs', 'phaseTotalMs', 'cups', 'patience', 'tutorial'],
  result: ['day', 'income', 'tips', 'comboBonus', 'total', 'stars', 'servedCount', 'angryCount', 'bestCombo', 'relaxed'],
};
const CH1_EVENTS: Record<string, string[]> = {
  customerArrive: ['id', 'kind', 'seat', 'walkMs'], customerSeated: ['id'], orderShown: ['id', 'order'],
  patience: ['id', 'cups'], impatient: ['id'], angry: ['id'], leavesAdded: ['slot', 'tea'], brewFull: ['tea'],
  kettlePour: ['slots'], kettleIdle: [], teaReady: ['slot', 'tea'], toCounter: ['from', 'to', 'item'], counterFull: ['slot'],
  served: ['id', 'item', 'from', 'complete'], notWanted: ['id', 'item'],
  paid: ['id', 'price', 'tip', 'comboBonus', 'combo', 'cups'], comboBreak: ['was'],
  customerLeave: ['id', 'angry', 'walkMs'], customerGone: ['id', 'seat'], discarded: ['from', 'item'],
  customerQueue: ['id', 'kind', 'walkMs'], customerQueued: ['id'], customerSeat: ['id', 'seat', 'walkMs'],
  steamStart: ['steamer', 'item'], steamBusy: ['steamer'], steamAddLayer: ['steamer', 'item', 'count'],
  steamReady: ['steamer', 'item', 'count'], steamToCounter: ['steamer', 'to', 'item'], steamCounterFull: ['steamer'],
  cooled: ['at', 'item'], drizzled: ['slot'],
};

function sameKeys(value: object, keys: string[], what: string) {
  assert.deepEqual(Object.keys(value).sort(), [...keys].sort(), what);
}

function checkCh1State(st: DayState) {
  sameKeys(st, CH1_KEYS.state, 'state');
  sameKeys(st.money, CH1_KEYS.money, 'money');
  sameKeys(st.heat, CH1_KEYS.heat, 'heat');
  for (const b of st.brew) sameKeys(b, CH1_KEYS.brew, 'brew');
  for (const s of st.steam) sameKeys(s, CH1_KEYS.steam, 'steam');
  for (const c of st.customers) sameKeys(c, CH1_KEYS.customer, 'customer');
}

for (const plan of Object.values(DAYS)) {
  test(`第一章第 ${plan.day} 天：乱点着玩完，每一步的 state、每个事件、result() 都没有多出字段`, () => {
    for (const seed of [1, 2]) {
      const rec = record(plan, plan.day * 100 + seed, 1500);
      assert.ok(rec.finished);
      for (const s of rec.seen) checkCh1State(s.state);
      sameKeys(rec.result, CH1_KEYS.result, 'result');
      for (const e of rec.all) {
        const keys = CH1_EVENTS[e.type];
        assert.ok(keys, `第一章不该有 ${e.type}`);
        sameKeys(e, ['type', ...keys], e.type);
      }
      // 换成两章都有的菜单，第一章的一天玩出来一样
      replay(plan, rec, [Infinity], CH2_CATALOG);
    }
  });

  test(`第一章第 ${plan.day} 天：点陶壶、案板、船牌什么都不会发生`, () => {
    const sim = new DaySim(plan, { relaxed: false });
    for (const ms of [0, 5000]) {
      if (ms > 0) sim.tick(ms);
      const before = structuredClone(sim.state);
      assert.deepEqual(sim.tapPot(), { ok: false, events: [] });
      assert.deepEqual(sim.tapBoard(), { ok: false, events: [] });
      for (const at of ['pot', 'board', 'serve'] as const) {
        const spot: Spot = { at, index: 0 };
        assert.deepEqual(sim.load(spot, 0), { ok: false, reason: 'empty', events: [] }, at);
        assert.deepEqual(sim.serve(spot, 1), { ok: false, reason: 'empty', events: [] }, at);
        assert.deepEqual(sim.discard(spot), { ok: false, events: [] }, at);
      }
      assert.deepEqual(sim.state, before);
    }
  });
}

// 8.6 写着的数：不买东西、1.2 秒一下照常玩，第 2～5 天 369 / 413 / 446 / 557 文。第一章一点没变，这几个数就不会动
test('第一章的收入没变：1.2 秒一下照常玩和 8.6 写的一样', () => {
  const totals = [2, 3, 4, 5].map((day) => playDay(replayPlan(DAYS[day]), { tapMs: 1200 }).result.total);
  assert.deepEqual(totals, [369, 413, 446, 557]);
});

// ---------------- 第二章：大 tick 和小 tick 一样 ----------------

// 手快的三份、手慢的一份（船更容易没装满、没接就走）
const SEEDS: [number, number][] = [[11, 700], [12, 1200], [13, 1800], [14, 4000]];
const met = new Set<string>();
/** 小铺里的升级全买齐了：阿舟看火会自己动手，也不能跟着步长变 */
const EVERYTHING = ['dish', 'kettle', 'fire', 'layers', 'charcoal', 'bench', 'cover', 'helper'];
// 试玩的两天、第 1～8 天；第 5、8 天再比一遍买齐了的
const CH2_DAYS: [string, DayPlan][] = [
  ...Object.values(TRIAL_DAYS).map((plan): [string, DayPlan] => [TRIAL_LABELS[plan.day].short, plan]),
  ...Object.values(PAVILION_DAYS).map((plan): [string, DayPlan] => [PAVILION_LABELS[plan.day].short, plan]),
  ...[10, 13].map((day): [string, DayPlan] => [`${PAVILION_LABELS[day].short}，买齐了`, effectivePlan(PAVILION_DAYS[day], EVERYTHING)]),
];

for (const [name, plan] of CH2_DAYS) {
  for (const [seed, waitMax] of SEEDS) {
    test(`第二章「${name}」（种子 ${seed}）：整段走、16 毫秒、10 毫秒、1 毫秒、长短不一，每一步都一样`, () => {
      const rec = record(plan, seed, waitMax, CH2_CATALOG);
      assert.ok(rec.finished, '应当打得完');
      for (const e of rec.all) met.add(e.type === 'boatsLeft' ? `boatsLeft ${e.how}` : e.type);
      for (const chunks of [[16], [10], [1], [7, 333, 1, 58, 1021]]) replay(plan, rec, chunks, CH2_CATALOG);
    });
  }
}

test('上面几局合起来，第二章的每一种事件都碰到过（没碰到就等于没比）', () => {
  const need = [
    'potStart', 'potReady', 'potToCounter', 'boardStart', 'boardBusy', 'boardReady', 'boardToCounter', 'boardCounterFull', 'drizzled', 'drinking', 'orderMore',
    'boatsShown', 'boatAccepted', 'boatLoaded', 'boatPaid', 'boatDocked', 'boatsLeft full', 'boatsLeft partial', 'boatsLeft skipped',
    'boatRevealed', 'guestBoatComing', 'guestBoatDocked',
    'steamReady', 'teaReady', 'cooled', 'paid', 'angry', 'customerQueue', 'customerSeat',
  ];
  assert.deepEqual(need.filter((t) => !met.has(t)), []);
});

for (const relaxed of [false, true]) {
  test(`一下都不点（${relaxed ? '轻松' : '普通'}模式）：10 分钟一次走完和分成小步，事件、状态、结算都一样`, () => {
    for (const [, plan] of CH2_DAYS) {
      const play = (chunk: number) => {
        const sim = new DaySim(plan, { relaxed, catalog: CH2_CATALOG });
        const events: DayEvent[] = [];
        for (let ms = 0; ms < 600_000; ms += chunk) events.push(...sim.tick(chunk));
        return { events: comparable(events), state: sim.state, result: sim.result(), finished: sim.finished };
      };
      const expected = play(600_000);
      // 轻松模式里没人会走：桌子坐满以后再没有人点单，头一趟船要等的那位排在后面的话，船就一直不来
      const comes = !relaxed || plan.boats!.trips[0].afterGuest <= plan.seats;
      assert.equal(expected.events.some((e) => e.type === 'boatsShown'), comes);
      // 600000 除得尽：16、10 毫秒；12000 是一次跨过好几件事的大步
      for (const chunk of [16, 10, 12_000]) assert.deepEqual(play(chunk), expected, `步长 ${chunk}`);
    }
  });
}
