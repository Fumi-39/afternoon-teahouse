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
  /**
   * 囤货：没事做时三种茶各泡好这么多杯放着（2026-12-19 Fumi 试玩时发现提前做好一大堆就很容易，
   * 所以加了变凉，docs/rules.md 3.8）。用来看变凉以后囤货还占不占便宜；一般和 presteam 一起开
   */
  stock?: number;
  /**
   * 旧的算法（v0.3.2 以前）：茶台上泡好的茶一律当作泡着时就拿在手上了，端过去都只算 2 下。
   * 不开（默认）：画面上一次只能拿一样，泡好以后手上端过、倒过别的，这杯就不在手上了（见 readySpot 上面的说明）
   */
  freeHand?: boolean;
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

/** 做的时候算哪一样：淋蜜的桂花糕是原味的那一块淋上蜜（docs/rules.md 3.7），蒸的、数够不够都按原味算 */
function base(item: ItemId): ItemId {
  return item === 'osmanthusHoney' ? 'osmanthus' : item;
}

/** 这位客人还没上的东西 */
function missing(c: CustomerState): ItemId[] {
  const left = [...c.order];
  for (const done of c.served) left.splice(left.indexOf(done), 1);
  return left;
}

/**
 * 机器人的手（画面上一次只能拿一样）：
 * - 茶还在泡的时候点它就拿起来了，泡好直接端过去只算 2 下（拿起来、点客人）。点茶罐、水壶、蒸笼不会把手上的放下，
 *   所以只要泡着的时候手空过一下，就当它拿在手上了。
 * - 可是要是一直到泡好，手上都拿着别的（正在端、正在倒），或者泡好以后又端过、倒过别的，这杯就不在手上：
 *   出餐台有空位时点泡好的茶，是先放到出餐台（DayScene 的 tapCounter），再拿起来端过去，要 3 下；
 *   出餐台满了才是点它拿起来（2 下）。
 * - 算法：记下上一次端、倒（两下）做完、手空出来的时刻 freeAt。这杯泡好的时刻（readyAtMs）不比 freeAt 晚，
 *   就不在手上（泡着的时候手一直没空过，或者泡好以后手上又换过东西）。
 * 2026-12-19 v0.3.3 复查时改的（两轮）：以前一律算 2 下（RobotOptions.freeHand），囤好的茶就算多了
 * （囤着的茶等客人点的时候，手上早端过别的了）。docs/rules.md 8.2 有几种算法的数。
 */
interface Hand {
  /** 上一次端出去、倒掉东西（手上换过东西）做完、手空出来的时刻 */
  freeAt: number;
}

/**
 * 做好了、能直接端的那一样在哪里：先出餐台，再茶台，再蒸笼。
 * - 茶台上泡好的茶：见上面 Hand 的说明。
 * - 蒸笼里蒸好的不能先拿（还在蒸时点它只会提示「还在蒸呢」）：出餐台有空位时点蒸好的蒸笼，那一笼先放到出餐台
 *   （DayScene 的 tapCounter），只有出餐台满了才能直接拿
 */
function readySpot(st: DayState, item: ItemId): Spot | null {
  // 凉了的不算（客人不要，docs/rules.md 3.8）
  const s = st.serve.findIndex((x, i) => x === item && !st.heat.serve[i].cold);
  if (s >= 0) return { at: 'serve', index: s };
  const b = st.brew.findIndex((x, i) => x.phase === 'ready' && x.tea === item && !st.heat.brew[i].cold);
  if (b >= 0) return { at: 'brew', index: b };
  if (st.serve.includes(null)) return null;
  const m = st.steam.findIndex((x, i) => x.phase === 'ready' && x.item === item && !st.heat.steam[i].cold);
  if (m >= 0) return { at: 'steam', index: m };
  return null;
}

/** 凉了的东西在哪里（先茶盘、再蒸笼、再出餐台）；没有就是 null。v0.4.5 起蒸笼里的不会凉，那一支走不到，留着以防规则再变 */
function coldSpot(st: DayState): Spot | null {
  const b = st.heat.brew.findIndex((h) => h.cold);
  if (b >= 0) return { at: 'brew', index: b };
  const m = st.heat.steam.findIndex((h) => h.cold);
  if (m >= 0) return { at: 'steam', index: m };
  const s = st.heat.serve.findIndex((h) => h.cold);
  if (s >= 0) return { at: 'serve', index: s };
  return null;
}

/** 看一眼、点一下（或两下）：返回这次点了几下（0：没什么可做） */
function act(sim: DaySim, plan: DayPlan, opt: RobotOptions, events: DayEvent[], hand: Hand): number {
  const st = sim.state;
  // 先顾耐心少的
  const waiting = st.customers.filter((c) => c.phase === 'waiting').sort((a, b) => a.patience - b.patience);

  // 1. 有现成的就端过去（拿起来、点客人：两下）
  for (const c of waiting) {
    for (const item of missing(c)) {
      const spot = readySpot(st, item);
      if (!spot) continue;
      // 茶台上的这杯不在手上（见 Hand），出餐台又有空位：点它是先放到出餐台（一下），下一回再从出餐台端
      if (!opt.freeHand && spot.at === 'brew' && st.serve.includes(null) && st.brew[spot.index].readyAtMs <= hand.freeAt) {
        events.push(...sim.moveToCounter(spot.index).events);
        return 1;
      }
      const r = sim.serve(spot, c.id);
      events.push(...r.events);
      if (r.ok) {
        hand.freeAt = st.nowMs + 2 * opt.tapMs;
        return 2;
      }
    }
    // 要淋蜜的、出餐台上有热的原味桂花糕：点它、点蜜罐（淋好了还拿在手上）、点客人，三下（docs/rules.md 3.7）
    if (plan.honey && missing(c).includes('osmanthusHoney')) {
      const s = st.serve.findIndex((x, i) => x === 'osmanthus' && !st.heat.serve[i].cold);
      if (s >= 0) {
        const spot: Spot = { at: 'serve', index: s };
        events.push(...sim.drizzle(spot).events);
        const r = sim.serve(spot, c.id);
        events.push(...r.events);
        hand.freeAt = st.nowMs + 3 * opt.tapMs;
        return 3;
      }
    }
  }

  // 1b. 蒸好了、有人要（出餐台还有空位）：点一下蒸笼，放到出餐台；下一下再端过去（要淋蜜的也先放过去）
  if (st.serve.includes(null)) {
    for (const c of waiting) {
      for (const item of missing(c)) {
        const m = st.steam.findIndex((x, i) => x.phase === 'ready' && x.item === base(item) && !st.heat.steam[i].cold);
        if (m >= 0) {
          events.push(...sim.tapSteamer(m).events);
          return 1;
        }
      }
    }
  }

  // 1c. 凉了的倒掉：点它、再点小木桶（两下；茶盘上凉了的，画面上点一下是拿起来，不往出餐台放；v0.4.5 以前蒸笼里的也会凉）
  const cold = coldSpot(st);
  if (cold) {
    events.push(...sim.discard(cold).events);
    hand.freeAt = st.nowMs + 2 * opt.tapMs;
    return 2;
  }

  // 还缺多少：客人要的 − 已经有的（出餐台、茶台、蒸笼里的，做好的和正在做的都算；凉了的不算，上面刚倒掉）。
  // 淋蜜的桂花糕按原味的算（base）：蒸一笼原味的，要淋蜜的也用得上
  const demand = new Map<ItemId, number>();
  for (const c of waiting) for (const it of missing(c)) demand.set(base(it), (demand.get(base(it)) ?? 0) + 1);
  const supply = new Map<ItemId, number>();
  const add = (it: ItemId, n = 1) => supply.set(base(it), (supply.get(base(it)) ?? 0) + n);
  for (const it of st.serve) if (it) add(it);
  for (const b of st.brew) if (b.tea) add(b.tea);
  for (const s of st.steam) if (s.phase !== 'idle') add(s.item, s.count);
  const short = (it: ItemId) => (demand.get(it) ?? 0) - (supply.get(it) ?? 0);
  const layers = plan.steamLayers ?? 1;

  // 2. 蒸笼最慢，先蒸上；双层蒸笼蒸着时还缺，就再放一笼（docs/rules.md 3.6）
  for (let i = 0; i < st.steam.length; i++) {
    const s = st.steam[i];
    const start = s.phase === 'idle' && (short(s.item) > 0 || (opt.presteam && (supply.get(s.item) ?? 0) === 0));
    const addLayer = s.phase === 'steaming' && s.count < layers && short(s.item) > 0;
    if (start || addLayer) {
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

  // 6. 囤货（opt.stock）：没别的事做，三种茶各备几杯
  const stock = opt.stock ?? 0;
  if (stock > 0) {
    // 茶盘满了、出餐台有空：泡好的放过去，空出茶盘
    if (!brewFree && counterFree) {
      const i = st.brew.findIndex((b) => b.phase === 'ready');
      if (i >= 0) {
        events.push(...sim.moveToCounter(i).events);
        return 1;
      }
    }
    if (brewFree) {
      for (const t of TEAS) {
        if ((supply.get(t as TeaId) ?? 0) < stock) {
          events.push(...sim.tapCanister(t as TeaId));
          return 1;
        }
      }
    }
  }
  return 0;
}

/** 用一种手速把一天玩完 */
export function playDay(plan: DayPlan, opt: RobotOptions): RobotRun {
  const sim = new DaySim(plan, { relaxed: opt.relaxed ?? false });
  const events: DayEvent[] = [...sim.tick(0)];
  const limit = opt.limitMs ?? 900_000;
  let taps = 0;
  const hand: Hand = { freeAt: -Infinity };
  while (!sim.finished && sim.state.nowMs < limit) {
    const n = act(sim, plan, opt, events, hand);
    taps += n;
    // 一小段一小段地走（画面上每一帧最多 100 毫秒），最后一位客人走的那一帧走完就关门，和画面一样：
    // 关门以后才凉的不算（v0.3.3 第二轮复查时发现「凉了几样」把关门后凉的也算进去了）
    let left = Math.max(1, n) * opt.tapMs;
    while (left > 0 && !sim.finished) {
      const step = Math.min(100, left);
      events.push(...sim.tick(step));
      left -= step;
    }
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
