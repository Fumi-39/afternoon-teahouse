// 「机器人试玩」：照 docs/rules.md 的规则，用固定的手速把一天玩完，看能拿多少钱、几颗星。
// 用来定每一天的目标（tools/botplay.ts 打印一张表），也用在 tests/rules/days.test.ts 里守住「每一天都打得完」。
// 机器人只看画面上看得到的东西：坐下点了单的客人要什么、柜台上有什么；门口排队的客人还没点单，它不知道要什么。
import { DaySim } from '../../src/game/rules/daySim.ts';
import type { CustomerState, DayEvent, DayPlan, DayResult, DayState, ItemId, Spot, TeaId } from '../../src/game/rules/types.ts';

export interface RobotOptions {
  /** 多久点一下（毫秒）：高手约 700，一般约 1200，慢的 2000 以上 */
  tapMs: number;
  relaxed?: boolean;
  /** 蒸笼空着、还没人要时也先蒸上（高手的做法：蒸好的留在笼里不占地方） */
  presteam?: boolean;
  /** 最长玩多久（防止卡住，默认 15 分钟） */
  limitMs?: number;
}

export interface RobotRun {
  result: DayResult;
  events: DayEvent[];
  /** 玩完用了多久（营业时间，毫秒） */
  ms: number;
  /** 一共点了几下 */
  taps: number;
  /** 这一天打完了没有（到了最长时间还没打完就是 false） */
  finished: boolean;
}

const TEAS: readonly string[] = ['green', 'red', 'chrysanthemum'];

function isTea(item: ItemId): item is TeaId {
  return TEAS.includes(item);
}

/** 这位客人还没上的东西 */
function missing(c: CustomerState): ItemId[] {
  const left = [...c.order];
  for (const done of c.served) left.splice(left.indexOf(done), 1);
  return left;
}

/**
 * 做好了、能直接端的那一样在哪里：先出餐台，再茶台，再蒸笼。
 * - 茶台上泡好的茶：机器人当作茶还在泡的时候就先拿在手上了（画面上可以这样：点正在泡的那杯就拿起来），
 *   所以直接端过去只算 2 下。不先拿的话，出餐台有空位时点泡好的茶会先放到出餐台，要 3 下（docs/rules.md 8.2 有两种算法的数）。
 * - 蒸笼里蒸好的不能先拿（还在蒸时点它只会提示「还在蒸呢」）：出餐台有空位时点蒸好的蒸笼，那一笼先放到出餐台
 *   （DayScene 的 tapCounter），只有出餐台满了才能直接拿
 */
function readySpot(st: DayState, item: ItemId): Spot | null {
  const s = st.serve.indexOf(item);
  if (s >= 0) return { at: 'serve', index: s };
  const b = st.brew.findIndex((x) => x.phase === 'ready' && x.tea === item);
  if (b >= 0) return { at: 'brew', index: b };
  if (st.serve.includes(null)) return null;
  const m = st.steam.findIndex((x) => x.phase === 'ready' && x.item === item);
  if (m >= 0) return { at: 'steam', index: m };
  return null;
}

/** 看一眼、点一下（或两下）：返回这次点了几下（0：没什么可做） */
function act(sim: DaySim, plan: DayPlan, opt: RobotOptions, events: DayEvent[]): number {
  const st = sim.state;
  // 先顾耐心少的
  const waiting = st.customers.filter((c) => c.phase === 'waiting').sort((a, b) => a.patience - b.patience);

  // 1. 有现成的就端过去（拿起来、点客人：两下）
  for (const c of waiting) {
    for (const item of missing(c)) {
      const spot = readySpot(st, item);
      if (!spot) continue;
      const r = sim.serve(spot, c.id);
      events.push(...r.events);
      if (r.ok) return 2;
    }
  }

  // 1b. 蒸好了、有人要（出餐台还有空位）：点一下蒸笼，放到出餐台；下一下再端过去
  if (st.serve.includes(null)) {
    for (const c of waiting) {
      for (const item of missing(c)) {
        const m = st.steam.findIndex((x) => x.phase === 'ready' && x.item === item);
        if (m >= 0) {
          events.push(...sim.tapSteamer(m).events);
          return 1;
        }
      }
    }
  }

  // 还缺多少：客人要的 − 已经有的（出餐台、茶台、蒸笼里的，做好的和正在做的都算）
  const demand = new Map<ItemId, number>();
  for (const c of waiting) for (const it of missing(c)) demand.set(it, (demand.get(it) ?? 0) + 1);
  const supply = new Map<ItemId, number>();
  const add = (it: ItemId, n = 1) => supply.set(it, (supply.get(it) ?? 0) + n);
  for (const it of st.serve) if (it) add(it);
  for (const b of st.brew) if (b.tea) add(b.tea);
  const layers = plan.steamLayers ?? 1;
  for (const s of st.steam) {
    if (s.phase === 'steaming') add(s.item, layers);
    else if (s.phase === 'ready') add(s.item, s.count);
  }
  const short = (it: ItemId) => (demand.get(it) ?? 0) - (supply.get(it) ?? 0);

  // 2. 蒸笼最慢，先蒸上
  for (let i = 0; i < st.steam.length; i++) {
    const s = st.steam[i];
    if (s.phase !== 'idle') continue;
    if (short(s.item) > 0 || (opt.presteam && (supply.get(s.item) ?? 0) === 0)) {
      events.push(...sim.tapSteamer(i).events);
      return 1;
    }
  }

  const counterFree = st.serve.includes(null);
  const brewFree = st.brew.some((b) => b.phase === 'empty');
  const teaShort = TEAS.some((t) => short(t as TeaId) > 0);

  // 3. 茶盘满了还要泡别的：把泡好的放到出餐台，空出位子
  if (!brewFree && teaShort && counterFree) {
    const i = st.brew.findIndex((b) => b.phase === 'ready');
    if (i >= 0) {
      events.push(...sim.moveToCounter(i).events);
      return 1;
    }
  }

  // 4. 缺的茶：放茶叶
  if (brewFree) {
    for (const c of waiting) {
      for (const it of missing(c)) {
        if (isTea(it) && short(it) > 0) {
          events.push(...sim.tapCanister(it));
          return 1;
        }
      }
    }
  }

  // 5. 放了茶叶就冲水
  if (st.brew.some((b) => b.phase === 'leaves')) {
    events.push(...sim.tapKettle());
    return 1;
  }
  return 0;
}

/** 用一种手速把一天玩完 */
export function playDay(plan: DayPlan, opt: RobotOptions): RobotRun {
  const sim = new DaySim(plan, { relaxed: opt.relaxed ?? false });
  const events: DayEvent[] = [...sim.tick(0)];
  const limit = opt.limitMs ?? 900_000;
  let taps = 0;
  while (!sim.finished && sim.state.nowMs < limit) {
    const n = act(sim, plan, opt, events);
    taps += n;
    events.push(...sim.tick(Math.max(1, n) * opt.tapMs));
  }
  return { result: sim.result(), events, ms: sim.state.nowMs, taps, finished: sim.finished };
}

/** 重玩时的样子：教学用的客人变成普通客人（会掉耐心），比第一次玩难一点 */
export function replayPlan(plan: DayPlan): DayPlan {
  return { ...plan, customers: plan.customers.map((c) => ({ ...c, tutorial: false })) };
}

/** 满分：每位都满杯上齐、连击一直接着（docs/rules.md 第 5、6 节） */
export function perfectTotal(plan: DayPlan, catalog: { items: Record<string, { price: number }>; kinds: Record<string, { tipPerCup: number }> }): number {
  let total = 0;
  plan.customers.forEach((c, i) => {
    total += c.order.reduce((s, it) => s + catalog.items[it].price, 0);
    total += 5 * catalog.kinds[c.kind].tipPerCup;
    const combo = i + 1;
    total += combo >= 2 ? Math.min(2 * (combo - 1), 10) : 0;
  });
  return total;
}
