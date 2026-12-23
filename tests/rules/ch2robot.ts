// 第二章的「机器人试玩」（docs/rules.md 12.8）：用固定的手速把有陶壶、案板、船的一天玩完，看能拿多少钱。
// 用来定试玩两天的目标（tools/botplay-ch2.ts 打印一张表），也用在 ch2Days.test.ts 里守住「打得完、够得着」。
// 第一章的 robot.ts 不动：那边的数写进了 docs/rules.md 第 8 节，一改就都对不上了。
//
// 和第一章的机器人一样：只看画面上看得到的东西，不犹豫、不点错；点一下就过去 tapMs 毫秒，两下的事过去两份。
import { DaySim } from '../../src/game/rules/daySim.ts';
import { CH2_CATALOG } from '../../src/data/ch2/catalog.ts';
import { replayPlan } from './robot.ts';
import type { BoatState, Catalog, CustomerState, DayEvent, DayPlan, DayResult, DayState, ItemId, Spot, TeaId } from '../../src/game/rules/types.ts';

export { replayPlan };

/**
 * 挑船的办法：
 * - look：看手边有什么。台上、笼里、壶里、正在做的，先分给桌上已经点了单的客人，剩下的够哪块牌多就接哪块（会挑的玩家）；
 *   一样多时看气泡：桌上正在要糕，就接要茶的
 * - first / last：总接第一块（第 1～4 天是红旗，要姜枣茶；练手和热闹那两天是糕）、总接最后一块（正好反过来）；只有一块牌时就接那一块
 * - none：一条都不接
 * - 'abab' 这样的字：第几趟接哪一块（a 是第一块，b 是第二块，- 不接），用来把所有接法都试一遍
 */
export type BoatPick = 'look' | 'first' | 'last' | 'none' | (string & {});

export interface Ch2RobotOptions {
  /** 多久点一下（毫秒）：手快的约 700，一般约 1200，慢的 2000 以上 */
  tapMs: number;
  relaxed?: boolean;
  /** 挑船的办法（不写是 look） */
  pick?: BoatPick;
  /**
   * 干活的办法（不写是 plain）：
   * - plain：照常玩。客人点了才做，谁的耐心少先顾谁（和第一章机器人一样），船排在刚坐下的客人前面一点
   * - sharp：会安排。蒸笼、陶壶空了就先备上；谁快要掉茶杯先顾谁，已经掉了的放后面；船赶在靠岸前装满
   */
  style?: 'plain' | 'sharp';
  /** 船牌挂出来以后，先想多久再挑（毫秒）；想的时候手上的活照做 */
  thinkMs?: number;
  /** 蒸笼、陶壶空了就先备上，不等有人点（不写时 plain 不备、sharp 备） */
  ahead?: boolean;
  /** plain：装船的事当成一位耐心还剩这么多（0～1）的客人来排；不写是 0.9，1.1 是最后才装，-1 是总是先装 */
  boatRank?: number;
  /** sharp：船的先后往后（正数）或往前（负数）挪多少毫秒，用来试「船放最后」「船总是先装」 */
  boatShiftMs?: number;
  /**
   * 雾里有一块牌没写出来时（docs/rules.md 12.10）怎么挑，只管 pick 是 look 的时候：
   * - now：先接看得见的那块；wait：等写出来再挑；
   * - smart（不写时）：看得见的那块，手边几乎凑得齐，或者桌上没人在要同样的东西，就先接；不然等；
   * - 'nwn' 这样的字：一趟一趟分开写（n 是 now，w 是 wait）
   */
  fog?: 'now' | 'wait' | 'smart' | (string & {});
  /** 买了「阿舟看火」（12.11）：他在炉子边时，空了的蒸笼、陶壶留给他续，自己不点 */
  leaveStove?: boolean;
  /** 囤货：手上没事时，红茶、熏豆茶各泡好一杯放到出餐台 */
  stock?: boolean;
  /** 最长玩多久（防止卡住，默认 15 分钟） */
  limitMs?: number;
}

/** 机器人动了一次手：什么时候、点了几下、做什么 */
export interface Act {
  atMs: number;
  taps: number;
  what: string;
}

export interface Ch2Run {
  result: DayResult;
  events: DayEvent[];
  /** 玩完用了多久（营业时间，毫秒） */
  ms: number;
  taps: number;
  /** 这一天打完了没有 */
  finished: boolean;
  /** 每一趟接了哪一块：a、b，- 是没接 */
  picks: string;
  /** 船：靠岸前装满、靠岸后装满、接了没装满、没接，各几趟 */
  boats: { early: number; late: number; partial: number; skipped: number };
  /** 营业时凉掉几样、连击断了几次 */
  cooled: number;
  broke: number;
  acts: Act[];
}

const TEAS: readonly string[] = ['green', 'red', 'chrysanthemum', 'smokedBean'];
const isTea = (item: ItemId): item is TeaId => TEAS.includes(item);

/** 做的时候算哪一样：淋蜜的是原味的那一碟再淋上蜜 */
function base(item: ItemId): ItemId {
  if (item === 'lotusHoney') return 'lotus';
  return item === 'osmanthusHoney' ? 'osmanthus' : item;
}

function missing(c: CustomerState): ItemId[] {
  const left = [...c.order];
  for (const done of c.served) left.splice(left.indexOf(done), 1);
  return left;
}

/** 炉子上的：蒸笼和陶壶，还有要切一会儿的案板，看起来是一回事（要等、做好了不凉、拿完才能再做） */
interface Stove {
  item: ItemId;
  spot: Spot;
  phase: 'idle' | 'cooking' | 'ready';
  /** 在做的、做好的有几份 */
  count: number;
  leftMs: number;
  cookMs: number;
  /** 现在还能多放一笼（双层蒸笼） */
  canAdd: boolean;
}

/** 等着要东西的：一位客人，或者接下来的那条船 */
interface Client {
  /** 客人编号；船是 null */
  id: number | null;
  need: ItemId[];
  /** 越小越先顾 */
  key: number;
  /** 船：接了第几块牌 */
  card?: number;
}

/** 掉茶杯前来不来得及，容这么多误差（毫秒）：估的时间总是偏长一点 */
const HOPE_MS = 2000;
/** 茶杯已经掉了的客人，连击反正断了，往后让这么多（毫秒） */
const LOST_MS = 12000;
/** 靠岸前赶不上了的船：还有 10 文赏钱和一位连击，在开走前排得比掉了茶杯的客人靠前 */
const LATE_BOAT_MS = -4000;
/** 耐心只剩这么多（毫秒）的客人，不能再让了，不然会生气走 */
const URGENT_MS = 12000;

class Robot {
  readonly sim: DaySim;
  readonly events: DayEvent[] = [];
  readonly acts: Act[] = [];
  taps = 0;
  private readonly plan: DayPlan;
  private readonly opt: Ch2RobotOptions;
  private readonly sharp: boolean;
  private readonly ahead: boolean;
  private readonly catalog: Catalog;
  /** 上一次端出去、倒掉东西做完、手空出来的时刻。在这以前泡好的茶没能拿在手上（算法见 robot.ts 的 Hand） */
  private freeAt = -Infinity;
  /** 挑好了要接哪块：trip 是第几趟，card 是 null 就是这一趟不接 */
  private choice: { trip: number; card: number | null } | null = null;

  constructor(plan: DayPlan, opt: Ch2RobotOptions, catalog: Catalog) {
    this.plan = plan;
    this.opt = opt;
    this.sharp = opt.style === 'sharp';
    this.ahead = opt.ahead ?? this.sharp;
    this.catalog = catalog;
    this.sim = new DaySim(plan, { relaxed: opt.relaxed ?? false, catalog });
  }

  run(): void {
    const limit = this.opt.limitMs ?? 900_000;
    this.events.push(...this.sim.tick(0));
    while (!this.sim.finished && this.sim.state.nowMs < limit) {
      const at = this.sim.state.nowMs;
      const act = this.act(this.sim.state);
      if (act) {
        this.taps += act.taps;
        this.acts.push({ atMs: at, ...act });
      }
      // 画面上每一帧最多走 100 毫秒，最后一位（或最后一条船）走的那一帧走完就关门
      let left = Math.max(1, act?.taps ?? 0) * this.opt.tapMs;
      while (left > 0 && !this.sim.finished) {
        const step = Math.min(100, left);
        this.events.push(...this.sim.tick(step));
        left -= step;
      }
    }
  }

  // ---------------- 看 ----------------

  private stoves(st: DayState): Stove[] {
    const layers = this.plan.steamLayers ?? 1;
    const out: Stove[] = st.steam.map((s, i) => {
      const cookMs = this.plan.steamers?.[i].cookMs ?? 0;
      return {
        item: s.item,
        spot: { at: 'steam', index: i },
        phase: s.phase === 'steaming' ? 'cooking' : s.phase,
        count: s.count,
        leftMs: s.phase === 'steaming' ? cookMs - s.elapsedMs : 0,
        cookMs,
        canAdd: s.phase === 'steaming' && s.count < layers,
      };
    });
    if (st.pot && this.plan.pot) {
      const p = st.pot;
      const { cookMs, bowls } = this.plan.pot;
      out.push({
        item: p.item,
        spot: { at: 'pot', index: 0 },
        phase: p.phase,
        count: p.phase === 'cooking' ? bowls : p.bowls,
        leftMs: p.phase === 'cooking' ? cookMs - p.elapsedMs : 0,
        cookMs,
        canAdd: false,
      });
    }
    const cutMs = this.plan.board?.cutMs;
    if (st.board && cutMs !== undefined) {
      const b = st.board;
      const phase = b.phase === 'cutting' ? 'cooking' : b.phase;
      out.push({ item: b.item, spot: { at: 'board', index: 0 }, phase, count: b.phase === 'idle' ? 0 : 1, leftMs: b.phase === 'cutting' ? cutMs - b.elapsedMs : 0, cookMs: cutMs, canAdd: false });
    }
    return out;
  }

  /** 手边有几份：出餐台上的、茶盘上的、炉子上的（正在做的也算，凉了的不算） */
  private stock(st: DayState): Map<ItemId, number> {
    const have = new Map<ItemId, number>();
    const add = (item: ItemId, n = 1) => have.set(item, (have.get(item) ?? 0) + n);
    st.serve.forEach((item, i) => item && !st.heat.serve[i].cold && add(item));
    st.brew.forEach((b, i) => b.tea && !st.heat.brew[i].cold && add(b.tea));
    for (const s of this.stoves(st)) if (s.phase !== 'idle') add(s.item, s.count);
    return have;
  }

  private isInstant(item: ItemId): boolean {
    return this.plan.board?.item === item && this.plan.board.cutMs === undefined;
  }

  /** 接这块牌还要另外做多少：炉子上的一样算 2，现泡的茶、要切一会儿的糖藕算 1，不用等的案板不算 */
  private cardCost(st: DayState, items: ItemId[]): number {
    const have = this.stock(st);
    const use = (item: ItemId) => {
      const n = have.get(item) ?? 0;
      have.set(item, n - 1);
      return n > 0;
    };
    for (const c of st.customers) if (c.phase === 'waiting') for (const item of missing(c)) use(base(item));
    let cost = 0;
    for (const item of items) if (!use(base(item)) && !this.isInstant(base(item))) cost += isTea(item) || base(item) === 'lotus' ? 1 : 2;
    return cost;
  }

  /** 雾里看得见的那块好不好装：手边差不多都有（顶多差一样要泡、要切的），或者不和桌上抢、也差得不多 */
  private easyNow(st: DayState, items: ItemId[]): boolean {
    const cost = this.cardCost(st, items);
    const wanted = st.customers.filter((c) => c.phase === 'waiting').flatMap((c) => missing(c).map(base));
    const clash = items.map(base).some((x) => wanted.includes(x));
    return cost <= 1 || (!clash && cost <= 4);
  }

  /** 接哪一块；null 是这一趟不接，'later' 是牌还没写出来、再等等 */
  private pickCard(st: DayState, boat: BoatState): number | null | 'later' {
    const pick = this.opt.pick ?? 'look';
    const last = boat.cards.length - 1;
    const hidden = boat.cards.findIndex((c) => c.hidden);
    if (hidden >= 0 && pick !== 'none') {
      const want = pick === 'first' ? 0 : pick === 'last' ? last : pick === 'look' ? null : pick[boat.trip] === 'a' ? 0 : pick[boat.trip] === 'b' ? last : null;
      if (pick !== 'look') return want === hidden ? 'later' : want;
      const seen = boat.cards.findIndex((c) => !c.hidden);
      const say = this.opt.fog ?? 'smart';
      const fog = /^[nw]+$/.test(say) ? (say[boat.trip] === 'n' ? 'now' : 'wait') : say;
      if (fog === 'now' || (fog === 'smart' && this.easyNow(st, boat.cards[seen].items))) return seen;
      return 'later';
    }
    if (pick === 'none') return null;
    if (pick === 'first') return 0;
    if (pick === 'last') return last;
    if (pick === 'look') {
      const wanted = st.customers.filter((c) => c.phase === 'waiting').flatMap((c) => missing(c).map(base));
      // 先比还要做多少；一样多才比和桌上抢几样（最多十来样，压不过前面那一项）
      const cost = boat.cards.map((c) => this.cardCost(st, c.items) * 100 + wanted.filter((x) => c.items.map(base).includes(x)).length);
      return cost.indexOf(Math.min(...cost));
    }
    const ch = pick[boat.trip];
    return ch === 'a' ? 0 : ch === 'b' ? last : null;
  }

  /** 正在装的那条船还要什么；没有船、还没挑、不接、装满了都是 null */
  private boatNeed(st: DayState): { boat: BoatState; card: number; need: ItemId[] } | null {
    const boat = st.boat;
    if (!boat || boat.full) return null;
    if (this.choice?.trip !== boat.trip) {
      const shownFor = boat.phase === 'coming' ? boat.approachMs - boat.approachLeftMs : Infinity;
      if (shownFor < (this.opt.thinkMs ?? 0)) return null;
      const card = this.pickCard(st, boat);
      if (card === 'later') return null;
      this.choice = { trip: boat.trip, card };
    }
    const card = this.choice.card;
    if (card === null) return null;
    return { boat, card, need: boat.cards[card].items.filter((_, i) => !boat.cards[card].loaded[i]) };
  }

  /** 粗估还要多久才凑得齐这几样：做好的只算点几下，没做好的加上等的时间 */
  private eta(st: DayState, need: ItemId[]): number {
    const have = this.stock(st);
    const stoves = this.stoves(st);
    const used = new Map<ItemId, number>();
    let wait = 0;
    let taps = 0;
    for (const item of need) {
      const it = base(item);
      const nth = (used.get(it) ?? 0) + 1;
      used.set(it, nth);
      taps += item === it ? 2 : 3;
      if (this.isInstant(it)) {
        taps += 1;
        continue;
      }
      if (st.serve.filter((x, i) => x === it && !st.heat.serve[i].cold).length >= nth) continue;
      if (isTea(it)) {
        const cups = st.brew
          .filter((b) => b.tea === it && (b.phase === 'brewing' || b.phase === 'ready'))
          .map((b) => (b.phase === 'ready' ? 0 : this.plan.brewMs - b.elapsedMs))
          .sort((x, y) => x - y);
        if (cups.length < nth) taps += 2;
        wait = Math.max(wait, cups[nth - 1] ?? this.plan.brewMs);
        continue;
      }
      const s = stoves.find((x) => x.item === it);
      if (!s) continue;
      taps += 1;
      if (s.phase !== 'idle' && nth <= s.count) wait = Math.max(wait, s.leftMs);
      else wait = Math.max(wait, s.leftMs + ((have.get(it) ?? 0) >= nth ? 0 : s.cookMs));
    }
    return wait + taps * this.opt.tapMs;
  }

  /** 会安排的人怎么排客人：还满着 5 杯、来得及的，看离掉第一杯还有多少余地；来不及的、已经掉了的往后让 */
  private urgency(st: DayState, c: CustomerState, need: ItemId[]): number {
    const full = (this.catalog.kinds[c.kind]!.patienceMs * (this.plan.patiencePct ?? 100)) / 100;
    const cup = full / 5;
    const left = c.patience * full;
    const spare = left - 4 * cup - this.eta(st, need);
    if (c.cups === 5 && (need.length > 1 || spare > -HOPE_MS)) return spare;
    if (left < URGENT_MS) return left - 8000;
    return left - (c.cups - 1) * cup + LOST_MS;
  }

  private clients(st: DayState): Client[] {
    const list: Client[] = [];
    for (const c of st.customers) {
      if (c.phase !== 'waiting') continue;
      const need = missing(c);
      list.push({ id: c.id, need, key: this.sharp ? this.urgency(st, c, need) : c.patience });
    }
    const b = this.boatNeed(st);
    if (b) {
      let key = this.opt.boatRank ?? 0.9;
      if (this.sharp) {
        const spare = b.boat.approachLeftMs - this.eta(st, b.need);
        // 一直等着的船没有「快走了」：靠岸前赶不上的话，等手上没别的急事再装
        const lateSpare = spare + (b.boat.waits ? 60_000 : b.boat.dockLeftMs) + LATE_BOAT_MS;
        // 靠岸以后 approachLeftMs 停在 0，不能再拿它看「赶不赶得上靠岸前」
        const inTime = b.boat.phase === 'coming' && spare >= -1000;
        key = (inTime ? spare : lateSpare) + (this.opt.boatShiftMs ?? 0);
      }
      list.push({ id: null, need: b.need, key, card: b.card });
    }
    return list.sort((x, y) => x.key - y.key);
  }

  // ---------------- 做 ----------------

  private act(st: DayState): Omit<Act, 'atMs'> | null {
    const clients = this.clients(st);
    const free = st.serve.includes(null);
    if (this.sharp) {
      const n = this.startStove(st, clients);
      if (n) return n;
    }
    return (
      this.deliver(st, clients, free) ??
      (free ? this.toCounter(st, clients) : null) ??
      this.dumpCold(st) ??
      this.startStove(st, clients) ??
      this.brewTea(st, clients, free) ??
      (free ? null : this.makeRoom(st, clients)) ??
      (this.opt.stock ? this.stockUp(st) : null)
    );
  }

  /** 拿起来、点客人（或船牌）：两下；要先淋蜜的多一下 */
  private give(st: DayState, q: Client, spot: Spot, item: ItemId, taps: number): Omit<Act, 'atMs'> {
    const r = q.id === null ? this.sim.load(spot, q.card!) : this.sim.serve(spot, q.id);
    if (!r.ok) throw new Error(`机器人端错了：${item} 给 ${q.id ?? '船'}，${r.reason}（${st.nowMs} 毫秒）`);
    this.events.push(...r.events);
    this.freeAt = st.nowMs + taps * this.opt.tapMs;
    return { taps, what: `${item} → ${q.id === null ? '船' : `${q.id} 号`}` };
  }

  private deliver(st: DayState, clients: Client[], free: boolean): Omit<Act, 'atMs'> | null {
    for (const q of clients) {
      for (const item of q.need) {
        const s = st.serve.findIndex((x, i) => x === item && !st.heat.serve[i].cold);
        if (s >= 0) return this.give(st, q, { at: 'serve', index: s }, item, 2);
        const b = st.brew.findIndex((x, i) => x.phase === 'ready' && x.tea === item && !st.heat.brew[i].cold);
        if (b >= 0) {
          // 这一杯不在手上，出餐台又有空位：点它是先放到出餐台（一下），下一回再端
          if (free && st.brew[b].readyAtMs <= this.freeAt) {
            this.events.push(...this.sim.moveToCounter(b).events);
            return { taps: 1, what: `${item} → 出餐台` };
          }
          return this.give(st, q, { at: 'brew', index: b }, item, 2);
        }
        if (item !== base(item)) {
          const h = st.serve.findIndex((x, i) => x === base(item) && !st.heat.serve[i].cold);
          if (h >= 0) {
            const spot: Spot = { at: 'serve', index: h };
            this.events.push(...this.sim.drizzle(spot).events);
            return this.give(st, q, spot, item, 3);
          }
        }
        // 出餐台满了，点炉子、案板才是直接拿在手上；要淋蜜的不行（只能淋出餐台上的）
        if (!free) {
          const stove = this.stoves(st).find((x) => x.phase === 'ready' && x.item === item);
          if (stove) return this.give(st, q, stove.spot, item, 2);
          if (this.isInstant(item)) return this.give(st, q, { at: 'board', index: 0 }, item, 2);
        }
      }
    }
    return null;
  }

  /** 做好了、有人要的：点一下炉子或案板，放到出餐台 */
  private toCounter(st: DayState, clients: Client[]): Omit<Act, 'atMs'> | null {
    const stoves = this.stoves(st);
    for (const q of clients) {
      for (const item of q.need) {
        const it = base(item);
        const s = stoves.find((x) => x.phase === 'ready' && x.item === it);
        if (s) {
          this.events.push(...this.tapStove(s));
          return { taps: 1, what: `${it} → 出餐台` };
        }
        if (this.isInstant(it)) {
          this.events.push(...this.sim.tapBoard().events);
          return { taps: 1, what: `切 ${it}` };
        }
      }
    }
    return null;
  }

  private tapStove(s: Stove): DayEvent[] {
    if (s.spot.at === 'board') return this.sim.tapBoard().events;
    return s.spot.at === 'pot' ? this.sim.tapPot().events : this.sim.tapSteamer(s.spot.index).events;
  }

  private dump(st: DayState, spot: Spot, what: string): Omit<Act, 'atMs'> {
    this.events.push(...this.sim.discard(spot).events);
    this.freeAt = st.nowMs + 2 * this.opt.tapMs;
    return { taps: 2, what };
  }

  private dumpCold(st: DayState): Omit<Act, 'atMs'> | null {
    const b = st.heat.brew.findIndex((h) => h.cold);
    if (b >= 0) return this.dump(st, { at: 'brew', index: b }, `倒掉凉了的 ${st.brew[b].tea}`);
    const s = st.heat.serve.findIndex((h) => h.cold);
    if (s >= 0) return this.dump(st, { at: 'serve', index: s }, `倒掉凉了的 ${st.serve[s]}`);
    return null;
  }

  /** 还缺几份：要的减去手边有的 */
  private shortage(st: DayState, clients: Client[], asBase: boolean): (item: ItemId) => number {
    const have = this.stock(st);
    const want = new Map<ItemId, number>();
    for (const q of clients) for (const x of q.need) want.set(asBase ? base(x) : x, (want.get(asBase ? base(x) : x) ?? 0) + 1);
    return (item) => (want.get(item) ?? 0) - (have.get(item) ?? 0);
  }

  private startStove(st: DayState, clients: Client[]): Omit<Act, 'atMs'> | null {
    const short = this.shortage(st, clients, true);
    const have = this.stock(st);
    for (const s of this.stoves(st)) {
      if (this.opt.leaveStove && st.azhou === 'stove' && s.phase === 'idle' && s.spot.at !== 'board') continue;
      const ahead = this.ahead && !(have.get(s.item) ?? 0);
      if ((s.phase === 'idle' && (short(s.item) > 0 || ahead)) || (s.canAdd && short(s.item) > 0)) {
        this.events.push(...this.tapStove(s));
        return { taps: 1, what: `${s.phase === 'idle' ? '开始做' : '多放一笼'} ${s.item}` };
      }
    }
    return null;
  }

  /** 没事做：两种茶各备一杯，泡好的挪到出餐台（至少留一格空着） */
  private stockUp(st: DayState): Omit<Act, 'atMs'> | null {
    const room = st.serve.filter((x) => x === null).length;
    const ready = st.brew.findIndex((b, i) => b.phase === 'ready' && !st.heat.brew[i].cold);
    if (ready >= 0 && room >= 2) {
      this.events.push(...this.sim.moveToCounter(ready).events);
      return { taps: 1, what: '囤：茶 → 出餐台' };
    }
    if (room < 2 || !st.brew.some((b) => b.phase === 'empty')) return null;
    const have = this.stock(st);
    const tea = (['smokedBean', 'red'] as const).find((t) => !(have.get(t) ?? 0));
    if (!tea) return null;
    this.events.push(...this.sim.tapCanister(tea));
    return { taps: 1, what: `囤：放茶叶 ${tea}` };
  }

  private brewTea(st: DayState, clients: Client[], free: boolean): Omit<Act, 'atMs'> | null {
    const short = this.shortage(st, clients, false);
    const empty = st.brew.some((b) => b.phase === 'empty');
    const wanted = clients.flatMap((q) => q.need).filter((x): x is TeaId => isTea(x) && short(x) > 0);
    // 茶盘满了还要泡别的：把泡好的放到出餐台，空出位子
    if (!empty && free && wanted.length > 0) {
      const i = st.brew.findIndex((b) => b.phase === 'ready');
      if (i >= 0) {
        this.events.push(...this.sim.moveToCounter(i).events);
        return { taps: 1, what: `${st.brew[i].tea} → 出餐台` };
      }
    }
    if (empty && wanted.length > 0) {
      this.events.push(...this.sim.tapCanister(wanted[0]));
      return { taps: 1, what: `放茶叶 ${wanted[0]}` };
    }
    if (st.brew.some((b) => b.phase === 'leaves')) {
      this.events.push(...this.sim.tapKettle());
      return { taps: 1, what: '冲水' };
    }
    return null;
  }

  /**
   * 出餐台满了，又有人要淋蜜的（只能在出餐台上淋）或者要泡茶腾不出茶盘：倒掉一样现在没人要的。
   * 糖藕不会凉，等是等不走的；不这么做，要糖藕的客人生气走了以后，出餐台可能一直占着
   */
  private makeRoom(st: DayState, clients: Client[]): Omit<Act, 'atMs'> | null {
    const short = this.shortage(st, clients, false);
    const honey = clients.some((q) => q.need.some((x) => x !== base(x)));
    const tea = clients.some((q) => q.need.some((x) => isTea(x) && short(x) > 0)) && st.brew.every((b) => b.phase === 'ready');
    if (!honey && !tea) return null;
    return this.dump(st, { at: 'serve', index: 0 }, `腾地方，倒掉 ${st.serve[0]}`);
  }
}

/** 用一种手速、一种打法把一天玩完 */
export function playCh2Day(plan: DayPlan, opt: Ch2RobotOptions, catalog: Catalog = CH2_CATALOG): Ch2Run {
  const robot = new Robot(plan, opt, catalog);
  robot.run();
  const { sim, events } = robot;
  const left = events.filter((e) => e.type === 'boatsLeft');
  const paid = events.filter((e) => e.type === 'boatPaid');
  return {
    result: sim.result(),
    events,
    ms: sim.state.nowMs,
    taps: robot.taps,
    finished: sim.finished,
    picks: left.map((e) => (e.card === null ? '-' : 'ab'[e.card])).join(''),
    boats: {
      early: paid.filter((e) => e.early).length,
      late: paid.filter((e) => !e.early).length,
      partial: left.filter((e) => e.how === 'partial').length,
      skipped: left.filter((e) => e.how === 'skipped').length,
    },
    cooled: events.filter((e) => e.type === 'cooled').length,
    broke: events.filter((e) => e.type === 'comboBreak').length,
    acts: robot.acts,
  };
}

/**
 * 满分：每位都满杯上齐（续点的也算）、每一趟船都赶在靠岸前装满（两块牌里钱多的那块）、连击一直接着。
 * 客人和船谁先谁后不影响：连击奖励只看一共几位
 */
export function ch2Perfect(plan: DayPlan, catalog: Catalog = CH2_CATALOG): number {
  const sum = (items: ItemId[]) => items.reduce((s, it) => s + catalog.items[it]!.price, 0);
  let total = 0;
  for (const c of plan.customers) total += sum(c.order) + sum(c.then ?? []) + 5 * catalog.kinds[c.kind]!.tipPerCup + (plan.tipBonus ?? 0);
  const trips = plan.boats?.trips ?? [];
  for (const t of trips) total += Math.max(...t.cards.map(sum)) + plan.boats!.rules.earlyReward;
  for (let combo = 2; combo <= plan.customers.length + trips.length; combo++) total += Math.min(2 * (combo - 1), 10);
  return total;
}

/**
 * 到店时刻前后晃一晃（真人每次玩，快一点慢一点，碰到的情况都不一样）。机器人的钱数对几百毫秒很敏感，
 * 只看一局会跳几十文；晃几十次取平均才看得出「差不多多少」。seed 是 0 时不晃
 */
export function shake(plan: DayPlan, seed: number, swingMs = 3000): DayPlan {
  if (seed === 0) return plan;
  let s = (seed * 2654435761) >>> 0;
  const rnd = () => {
    s = (Math.imul(s ^ (s >>> 15), 2246822519) + 1013904223) >>> 0;
    return ((s ^ (s >>> 13)) >>> 0) / 4294967296;
  };
  rnd();
  const customers = plan.customers.map((c, i) => ({ ...c, atMs: i === 0 ? c.atMs : Math.max(0, Math.round(c.atMs + (rnd() - 0.5) * swingMs)) }));
  return { ...plan, customers };
}
