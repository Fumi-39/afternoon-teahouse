// 一天的营业规则（docs/rules.md）。不碰画面、不读系统时钟：画面那一层每一帧调用 tick(毫秒)，
// 玩家点了什么就调用对应的方法，再按返回的事件去播动画和声音。
//
// 时间的算法：每一件事都在它真正到点的那一毫秒发生。tick 里先找「下一件事什么时候到点」，
// 一步走到那里、处理掉，再找下一件；所以一次 tick 10 秒和分成 625 次 16 毫秒，结果完全一样。
// 耐心在内部乘 8 存成整数（坐着：普通模式每毫秒减 8，轻松模式减 4；在门口排队更慢，最慢每毫秒减 1），不会有小数误差。
// 变凉（docs/rules.md 3.8）用一只自己的「变凉时钟」：普通模式 1 毫秒走 2，轻松模式走 1（凉得慢一半），教学时停住；
// 每样做好的东西记下它开始变凉时变凉时钟走到哪里，走过 coolMs × 2 就凉了。茶从茶盘挪到出餐台，这个记号跟着走；
// 蒸笼里的点心在炉子上一直是热的（v0.4.5 起，Fumi 2026-12-21 说的），放到出餐台的那一刻才开始变凉。
//
// 第二章（docs/rules.md 第 12 节）的陶壶、案板、挑船、续点都是「加」的：plan 里不写那些字段，
// 走的路、发的事件、state 和 result() 的字段都和第一章一样。
// 船的时间都是「还剩多少毫秒」的整数，只在 advance 里减；教学停住到店时钟时不减。

import type {
  BoatCard,
  BoatRules,
  BoatState,
  BoatTrip,
  BrewSlot,
  Catalog,
  CustomerKind,
  CustomerPhase,
  CustomerState,
  DayEvent,
  DayPlan,
  DayResult,
  DaySimOptions,
  DayState,
  DrizzleFailReason,
  DrizzleResult,
  GuestBoatState,
  Heat,
  ItemId,
  ItemInfo,
  KindInfo,
  LoadFailReason,
  LoadResult,
  PotState,
  BoardState,
  ServeFailReason,
  ServeResult,
  SnackId,
  Spot,
  SteamSlot,
  TeaId,
} from './types.ts';
import { CATALOG } from '../../data/catalog.ts';

/** 坐下想一想（看菜单）多久 */
export const ORDERING_MS = 700;
/** 上齐以后开心多久，再起身走 */
export const HAPPY_MS = 1400;
/** 生气多久，再起身走 */
export const ANGRY_MS = 1200;
/** 两位客人进门至少隔多久 */
export const ARRIVAL_GAP_MS = 1000;
/** 店里没人时，下一位最多再等多久就来 */
export const EMPTY_SKIP_MS = 2000;
/** 耐心的茶杯数 */
export const CUPS = 5;
/** 连击奖励：每多连一位加多少，最多加到多少 */
export const COMBO_STEP = 2;
export const COMBO_CAP = 10;
/** 续点的客人坐着喝多久（plan.drinkMs 不写时；docs/rules.md 12.5） */
export const DRINK_MS = 6000;

/** 耐心的内部单位：1 毫秒 = 8（门口排队最慢是坐着时的 1/4，轻松模式再减半，要算到 1/8） */
const PU = 8;
/** 轻松模式下、不会走的客人（staysCalm），耐心最少剩多少：1 毫秒 */
const RELAXED_FLOOR = PU;
/** 进门走到门口站好、从门口走出去：走路基准的多少（docs/rules.md 4.6） */
const QUEUE_WALK = 0.4;
/** 变凉时钟：普通模式 1 毫秒走几格（轻松模式走一半；出餐台盖了棉罩子再慢一半，最慢走 1 格） */
const COOL_UNIT = 4;
/** 阿舟续了一样以后，至少隔多久才续另一样（一双手，先蒸笼、再陶壶；docs/rules.md 12.11）。双层蒸笼蒸着一笼，也是过这么久他叠上第二笼 */
export const TEND_GAP_MS = 1000;
/** 阿舟刚续上的这一小会儿，玩家也点了同一只炉子：当成是一起点的，不算「还在蒸」，也不多放一笼 */
export const TEND_SAME_MS = 500;

/** 时长都用整数毫秒算（timeToNext 只认 1 毫秒以上的）：设定里写了小数、负数也不会卡住 */
const wholeMs = (ms: number): number => Math.max(0, Math.round(ms));

/** 没写进菜单或客人表的东西要当场报出来：悄悄当成 0 文，要到结算才看得出不对 */
function lookUp<T>(table: Partial<Record<string, T>>, id: string, what: string): T {
  const info = table[id];
  if (!info) throw new Error(`catalog 里没有这种${what}：${id}（第二章的一天要传 CH2_CATALOG，见 src/data/ch2/catalog.ts）`);
  return info;
}

/** 一样做好的东西：什么时候开始变凉的（变凉时钟走到哪里）、报没报过「凉了」 */
interface Made {
  madeAt: number;
  coldSent: boolean;
}

interface Cust {
  id: number;
  kind: CustomerKind;
  /** 坐几号座位；还在门口排队时是 null */
  seat: number | null;
  order: ItemId[];
  served: ItemId[];
  phase: CustomerPhase;
  phaseLeft: number;
  phaseTotal: number;
  /** 走出去要多久（坐下了按座位算；还在门口时是从门口走出去的时间） */
  walkMs: number;
  /** 剩下的耐心（内部单位：1 毫秒 = PU） */
  p: number;
  pMax: number;
  tutorial: boolean;
  /** 上一次报给画面的茶杯数 */
  cups: number;
  /** 已经报过「不耐烦」了（回到 3 杯以上才会再报） */
  impatientSent: boolean;
  /** 还要续点的几样；没有要续的（或者已经续过了）是 null（docs/rules.md 12.5） */
  then: ItemId[] | null;
  /** 续点以前吃过、还没付钱的几样 */
  unpaid: ItemId[];
  /** 等多久都不会生气走（docs/rules.md 12.5） */
  staysCalm: boolean;
}

interface Slot extends BrewSlot, Made {
  /** 这一杯泡好了却走不到出餐台，已经报过 counterFull */
  fullNotified: boolean;
}

interface Steam extends SteamSlot {
  /** 蒸多久 */
  cookMs: number;
  /** 这一批蒸好了却走不到出餐台，已经报过 steamCounterFull */
  fullNotified: boolean;
  tend: Tended;
}

/** 阿舟看着的一只炉子（蒸笼或陶壶）：空着（或者蒸着，还能叠一笼）、他又在旁边，过了多久；他上一次往里放是什么时刻（这一批没动过手是 null） */
interface Tended {
  idleMs: number;
  startedAt: number | null;
}

/** 陶壶（docs/rules.md 12.2） */
interface Pot extends PotState {
  cookMs: number;
  /** 一壶煮好有几碗 */
  perPot: number;
  tend: Tended;
}

/** 要切一会儿的案板（docs/rules.md 12.3） */
interface Board extends BoardState {
  cutMs: number;
}

/** 现在这一趟船（docs/rules.md 12.4）；等不等（waits）是现算的，因为轻松模式随时会切换 */
interface Boat extends Omit<BoatState, 'waits' | 'approachMs' | 'dockMs'> {
  tripWaits: boolean;
  /** 靠岸以后过了多久（教学停住时不走）；「刚靠岸也算赶早」用（埠头长凳，docs/rules.md 12.11） */
  dockedMs: number;
  /** 一直等着的船：客人都走光以后还等多久 */
  graceLeftMs: number;
  /** 雾里还没写出来的那块牌：第几块、要什么、还有多久写出来；没有雾、写出来了、接了另一条是 null（docs/rules.md 12.10） */
  fog: { card: number; items: ItemId[]; leftMs: number } | null;
}

export class DaySim {
  readonly plan: DayPlan;
  private readonly catalog: Catalog;
  private relaxed: boolean;
  private held = false;

  private now = 0;
  private arrivalClock = 0;
  /** tick 传进来、还不够 1 毫秒的部分（单位：微秒，整数） */
  private carry = 0;
  private lastArrivalAt: number | null = null;
  private nextPlanned = 0;
  private nextId = 1;

  private readonly custs: Cust[] = [];
  private readonly brew: Slot[];
  private readonly steamers: Steam[];
  private readonly serveSlots: (ItemId | null)[];
  /** 出餐台每格那一样是什么时候开始变凉的（茶是泡好时，点心是放到出餐台时；和 serveSlots 一一对应；空格的不用看） */
  private readonly serveMade: Made[];
  /** 变凉时钟（见文件开头） */
  private coolClock = 0;
  /** 走过多少格就凉了：coolMs × COOL_UNIT；这一天不会凉是无穷大 */
  private readonly coolLimit: number;
  private readonly layers: number;
  private readonly queueSpots: number;
  private readonly queueSlowdown: number;
  /** 满耐心是设定的百分之几（plan.patiencePct，不写是 100） */
  private readonly patiencePct: number;
  /** 每位付钱的客人多给的小费（plan.tipBonus，不写是 0） */
  private readonly tipBonus: number;

  private income = 0;
  private tips = 0;
  private comboBonus = 0;
  private combo = 0;
  private bestCombo = 0;
  private servedCount = 0;
  private angryCount = 0;

  private readonly pot: Pot | null;
  /** 要切一会儿的案板；没有案板、或者不用等（没写 cutMs）是 null */
  private readonly board: Board | null;
  private readonly drinkMs: number;

  private readonly boatRules: BoatRules | null;
  private readonly trips: BoatTrip[];
  private boat: Boat | null = null;
  /** 下一趟是第几趟（也就是已经来过几趟） */
  private nextTrip = 0;
  /** 上一趟走了以后，还要隔多久才能挂下一趟 */
  private boatGapLeft = 0;
  /** 点过单的、没点单就生气走了的客人编号：看能不能挂船牌 */
  private readonly settledGuests = new Set<number>();
  private boatReward = 0;
  private fullTrips = 0;

  /** 出餐台自己的变凉时钟：没有棉罩子时和 coolClock 走得一样 */
  private counterClock = 0;
  private readonly counterSlowdown: number;
  /** 阿舟看火：炉子空着多久他才续；没买是 null（docs/rules.md 12.11） */
  private readonly tendDelay: number | null;
  private lastTendAt: number | null = null;
  /** 船走以后他挥挥手、走回来，还有多久才回到炉子边（毫秒） */
  private azhouBackLeft = 0;
  /** 自己划船来的那位（最后一位）的船；还没来、这一天没有是 null（docs/rules.md 12.12） */
  private guestBoat: Omit<GuestBoatState, 'aboard'> | null = null;
  private readonly guestSail: number | null;
  /** 前面的船走了以后，还要隔多久他的船才出来 */
  private guestRestLeft = 0;

  constructor(plan: DayPlan, options: DaySimOptions) {
    this.plan = plan;
    this.catalog = options.catalog ?? CATALOG;
    this.relaxed = options.relaxed;
    this.brew = Array.from({ length: plan.brewSpots }, () => ({
      phase: 'empty' as const,
      tea: null,
      elapsedMs: 0,
      readyAtMs: 0,
      fullNotified: false,
      madeAt: 0,
      coldSent: false,
    }));
    this.steamers = (plan.steamers ?? []).map((sp) => ({
      phase: 'idle' as const,
      item: sp.item,
      cookMs: sp.cookMs,
      elapsedMs: 0,
      readyAtMs: 0,
      count: 0,
      fullNotified: false,
      tend: { idleMs: 0, startedAt: null },
    }));
    this.serveSlots = Array.from({ length: plan.serveSlots }, () => null);
    this.serveMade = Array.from({ length: plan.serveSlots }, () => ({ madeAt: 0, coldSent: false }));
    this.coolLimit = plan.coolMs === undefined ? Infinity : Math.max(0, plan.coolMs) * COOL_UNIT;
    this.layers = Math.max(1, Math.floor(plan.steamLayers ?? 1));
    this.queueSpots = Math.max(0, Math.floor(plan.queueSpots ?? 0));
    const slow = plan.queueSlowdown ?? 2;
    this.queueSlowdown = slow === 1 || slow === 4 ? slow : 2;
    const pct = plan.patiencePct ?? 100;
    this.patiencePct = Number.isFinite(pct) && pct > 0 ? pct : 100;
    const bonus = plan.tipBonus ?? 0;
    this.tipBonus = Number.isFinite(bonus) ? Math.max(0, Math.floor(bonus)) : 0;
    this.pot = plan.pot
      ? {
          phase: 'idle',
          item: plan.pot.item,
          elapsedMs: 0,
          readyAtMs: 0,
          bowls: 0,
          cookMs: wholeMs(plan.pot.cookMs),
          perPot: Math.max(1, Math.floor(plan.pot.bowls)),
          tend: { idleMs: 0, startedAt: null },
        }
      : null;
    this.board = plan.board?.cutMs === undefined
      ? null
      : { phase: 'idle', item: plan.board.item, elapsedMs: 0, readyAtMs: 0, cutMs: wholeMs(plan.board.cutMs) };
    this.drinkMs = wholeMs(plan.drinkMs ?? DRINK_MS);
    const br = plan.boats?.rules;
    this.boatRules = br
      ? { ...br, approachMs: wholeMs(br.approachMs), dockMs: wholeMs(br.dockMs), gapMs: wholeMs(br.gapMs), graceMs: wholeMs(br.graceMs) }
      : null;
    this.trips = plan.boats?.trips ?? [];
    this.counterSlowdown = plan.counterCoolSlowdown === 2 ? 2 : 1;
    this.tendDelay = plan.tend ? wholeMs(plan.tend.delayMs) : null;
    const own = plan.customers.findIndex((c) => c.byBoat);
    if (own >= 0 && own !== plan.customers.length - 1) throw new Error('自己划船来的客人（byBoat）只能写在到店表的最后一位');
    this.guestSail = own >= 0 ? wholeMs(plan.customers[own].byBoat!.sailMs) : null;
    this.checkCatalog();
  }

  private itemInfo(item: ItemId): ItemInfo {
    return lookUp(this.catalog.items, item, '东西');
  }

  private kindInfo(kind: CustomerKind): KindInfo {
    return lookUp(this.catalog.kinds, kind, '客人');
  }

  /** 开门前就把这一天用到的都查一遍：catalog 传错了马上知道，不用等玩到那一位客人才出错 */
  private checkCatalog(): void {
    const { plan } = this;
    for (const c of plan.customers) {
      this.kindInfo(c.kind);
      for (const item of [...c.order, ...(c.then ?? [])]) this.itemInfo(item);
    }
    for (const s of this.steamers) this.itemInfo(s.item);
    if (plan.pot) this.itemInfo(plan.pot.item);
    if (plan.board) this.itemInfo(plan.board.item);
    for (const trip of this.trips) for (const card of trip.cards) for (const item of card) this.itemInfo(item);
  }

  private sumPrice(items: ItemId[]): number {
    return items.reduce((sum, item) => sum + this.itemInfo(item).price, 0);
  }

  // ---------------- 时间 ----------------

  /** 往前走 dtMs 毫秒（小数部分攒着，够 1 毫秒再算），返回这期间发生的事件 */
  tick(dtMs: number): DayEvent[] {
    const events: DayEvent[] = [];
    if (!(dtMs > 0)) {
      this.processDue(events);
      return events;
    }
    // 小数部分按微秒（整数）攒着：直接攒小数会有浮点误差（十次 0.1 加起来是 0.9999…，C4 测出来的）
    this.carry += Math.round(dtMs * 1000);
    let remaining = Math.floor(this.carry / 1000);
    this.carry -= remaining * 1000;
    this.processDue(events);
    while (remaining > 0) {
      const step = Math.min(remaining, this.timeToNext());
      this.advance(step, events);
      remaining -= step;
      this.processDue(events);
    }
    return events;
  }

  /** 离下一件事到点还有多少毫秒（至少 1；没有就是无穷大） */
  private timeToNext(): number {
    let t = Infinity;
    const consider = (v: number) => {
      if (v >= 1 && v < t) t = v;
    };

    for (const c of this.custs) {
      if (c.phase === 'waiting' || c.phase === 'queued') {
        const r = this.rate(c);
        if (r === 0) continue;
        const calm = this.neverAngry(c);
        const floor = calm ? RELAXED_FLOOR : 0;
        if (c.p > floor) {
          // 茶杯数下一次变化
          const cups = this.cupsOf(c);
          const lowest = calm ? 1 : 0;
          if (cups > lowest) consider(Math.ceil((c.p * CUPS - (cups - 1) * c.pMax) / (CUPS * r)));
          // 普通模式：减到 0 生气
          if (!calm) consider(Math.ceil(c.p / r));
          // 轻松模式、不会走的客人：减到底
          else consider(Math.ceil((c.p - floor) / r));
        }
      } else if (c.phaseLeft > 0) {
        consider(c.phaseLeft);
      }
    }

    for (const s of this.brew) {
      if (s.phase === 'brewing') consider(this.plan.brewMs - s.elapsedMs);
    }
    for (const s of this.steamers) {
      if (s.phase === 'steaming') consider(s.cookMs - s.elapsedMs);
    }
    if (this.pot?.phase === 'cooking') consider(this.pot.cookMs - this.pot.elapsedMs);
    if (this.board?.phase === 'cutting') consider(this.board.cutMs - this.board.elapsedMs);
    // 船：靠岸、到时间走、可以挂下一趟（教学停住时都不走）
    if (!this.held) {
      const clock = this.boatClock();
      if (clock) consider(clock.left);
    }
    // 做好的东西哪一样先凉
    const cr = this.coolRate();
    if (cr > 0 && this.coolLimit !== Infinity) {
      for (const m of this.madeItems()) {
        const rate = m.at.at === 'serve' ? cr / this.counterSlowdown : cr;
        if (!m.made.coldSent) consider(Math.ceil((m.made.madeAt + this.coolLimit - this.clockAt(m.at)) / rate));
      }
    }
    for (const s of this.tendable()) consider(this.tendWait(s));
    if (this.azhouBackLeft > 0) consider(this.azhouBackLeft);
    consider(this.guestBoatWait());

    const next = this.plan.customers[this.nextPlanned];
    if (next && this.canEnter() && this.ashore(next)) {
      const tArrive = this.held ? (this.arrivalClock >= next.atMs ? 0 : Infinity) : next.atMs - this.arrivalClock;
      const tGap = this.lastArrivalAt === null ? 0 : this.lastArrivalAt + ARRIVAL_GAP_MS - this.now;
      const wait = Math.max(tArrive, tGap);
      if (wait !== Infinity) consider(wait);
    }
    return t;
  }

  /** 这位客人现在不会生气走（轻松模式，或者他本来就等得住） */
  private neverAngry(c: Cust): boolean {
    return this.relaxed || c.staysCalm;
  }

  /** 耐心每毫秒减多少（内部单位）：坐着等上菜、在门口排队时才减 */
  private rate(c: Cust): number {
    if (c.tutorial) return 0;
    const seated = this.relaxed ? PU / 2 : PU;
    if (c.phase === 'waiting') return seated;
    if (c.phase === 'queued') return seated / this.queueSlowdown;
    return 0;
  }

  /** 变凉时钟 1 毫秒走几格：教学时（holdArrivals）停住，轻松模式慢一半 */
  private coolRate(): number {
    if (this.held) return 0;
    return this.relaxed ? COOL_UNIT / 2 : COOL_UNIT;
  }

  private advance(step: number, events: DayEvent[]): void {
    this.now += step;
    if (!this.held) this.arrivalClock += step;
    this.coolClock += step * this.coolRate();
    this.counterClock += (step * this.coolRate()) / this.counterSlowdown;
    for (const c of this.custs) {
      if (c.phase === 'waiting' || c.phase === 'queued') {
        const r = this.rate(c);
        if (r > 0) {
          const floor = this.neverAngry(c) ? RELAXED_FLOOR : 0;
          c.p = Math.max(floor, c.p - r * step);
          this.reportCups(c, events);
        }
      } else if (c.phaseLeft > 0) {
        c.phaseLeft = Math.max(0, c.phaseLeft - step);
      }
    }
    for (const s of this.brew) {
      if (s.phase === 'brewing') s.elapsedMs = Math.min(this.plan.brewMs, s.elapsedMs + step);
    }
    for (const s of this.steamers) {
      if (s.phase === 'steaming') s.elapsedMs = Math.min(s.cookMs, s.elapsedMs + step);
    }
    const pot = this.pot;
    if (pot?.phase === 'cooking') pot.elapsedMs = Math.min(pot.cookMs, pot.elapsedMs + step);
    const board = this.board;
    if (board?.phase === 'cutting') board.elapsedMs = Math.min(board.cutMs, board.elapsedMs + step);
    if (!this.held) {
      this.boatClock()?.spend(step);
      if (this.boat?.phase === 'docked') this.boat.dockedMs += step;
      this.guestRestLeft = Math.max(0, this.guestRestLeft - step);
      if (this.guestBoat) this.guestBoat.leftMs = Math.max(0, this.guestBoat.leftMs - step);
    }
    for (const s of this.tendable()) s.tend.idleMs += step;
    this.azhouBackLeft = Math.max(0, this.azhouBackLeft - step);
  }

  /** 把「现在」到点的事都处理掉；一轮处理完又有新的事，就再来一轮 */
  private processDue(events: DayEvent[]): void {
    for (let guard = 0; guard < 100; guard++) {
      const before = events.length;
      let changed = false;
      changed = this.processArrivals(events) || changed;
      changed = this.processPhases(events) || changed;
      changed = this.processAngry(events) || changed;
      changed = this.processBrew(events) || changed;
      changed = this.processSteam(events) || changed;
      changed = this.processPot(events) || changed;
      changed = this.processBoard(events) || changed;
      changed = this.processCool(events) || changed;
      if (this.plan.autoToCounter) changed = this.processCounter(events) || changed;
      changed = this.processBoats(events) || changed;
      changed = this.processGuestBoat(events) || changed;
      changed = this.processTend(events) || changed;
      if (!changed && events.length === before) return;
    }
  }

  // ---------------- 到店 ----------------

  private freeSeat(): number | null {
    for (const seat of this.plan.seatPreference) {
      if (!this.custs.some((c) => c.seat === seat)) return seat;
    }
    return null;
  }

  /** 门口排着的（正走过去的、站好了的）有几位 */
  private queueCount(): number {
    return this.custs.filter((c) => c.phase === 'queueing' || c.phase === 'queued').length;
  }

  /** 门口的位子占了几个：排着的，加上在门口生气、正往外走的（走出门才空出来，和座位一样） */
  private queueOccupied(): number {
    return this.custs.filter((c) => c.seat === null).length;
  }

  /**
   * 下一位到了时刻能不能进门：能直接去坐（有空座位，门口也没人排在他前面），或者门口还站得下。
   * 没有门口排队（queueSpots 0）时就是「有空座位」，和 v1.1 一样。
   */
  private canEnter(): boolean {
    return (this.queueCount() === 0 && this.freeSeat() !== null) || this.queueOccupied() < this.queueSpots;
  }

  private processArrivals(events: DayEvent[]): boolean {
    let changed = false;
    // 门口排队的先去坐（不算进门，不用隔 1000 毫秒；docs/rules.md 4.6）
    for (;;) {
      const q = this.custs.find((c) => c.phase === 'queued');
      const seat = q ? this.freeSeat() : null;
      if (!q || seat === null) break;
      const kind = this.kindInfo(q.kind);
      const depth = this.plan.seatDepth[seat] ?? 1;
      const walkMs = Math.round(kind.walkBaseMs * (0.2 + 0.4 * depth));
      q.seat = seat;
      // 以后走出去：从座位走到门外，和直接进门坐下的一样
      q.walkMs = Math.round(kind.walkBaseMs * (0.6 + 0.4 * depth));
      this.setPhase(q, 'entering', walkMs);
      events.push({ type: 'customerSeat', id: q.id, seat, walkMs });
      changed = true;
    }

    const next = this.plan.customers[this.nextPlanned];
    if (!next) return changed;
    // 店里没人时不让玩家干等（docs/rules.md 4.3）。正在给船装东西就不是干等，先不快进（12.4）
    if (!this.held && !this.loadingBoat() && this.custs.length === 0 && next.atMs - this.arrivalClock > EMPTY_SKIP_MS) {
      this.arrivalClock = next.atMs - EMPTY_SKIP_MS;
      changed = true;
    }
    if (this.arrivalClock < next.atMs || !this.ashore(next)) return changed;
    if (this.lastArrivalAt !== null && this.now - this.lastArrivalAt < ARRIVAL_GAP_MS) return changed;
    const queued = this.queueCount();
    const seat = queued === 0 ? this.freeSeat() : null;
    if (seat === null && this.queueOccupied() >= this.queueSpots) return changed;

    const kind = this.kindInfo(next.kind);
    // 满耐心 × patiencePct%（小铺的瓜子小碟；docs/rules.md 4.5）：先取整到毫秒，再乘内部单位，还是整数
    const pMax = Math.round((kind.patienceMs * this.patiencePct) / 100) * PU;
    let walkMs: number;
    let leaveMs: number;
    if (seat !== null) {
      const depth = this.plan.seatDepth[seat] ?? 1;
      // seatDepth 是从右边进门算的远近；自己划船来的从左边的埠头上岸，远近正好倒过来（docs/rules.md 12.12）
      const far = next.byBoat ? Math.max(...this.plan.seatDepth) + Math.min(...this.plan.seatDepth) - depth : depth;
      walkMs = Math.round(kind.walkBaseMs * (0.6 + 0.4 * far));
      leaveMs = walkMs;
    } else {
      // 没地方坐：进门站到门口
      walkMs = Math.round(kind.walkBaseMs * QUEUE_WALK);
      leaveMs = walkMs;
    }
    const c: Cust = {
      id: this.nextId++,
      kind: next.kind,
      seat,
      order: [...next.order],
      served: [],
      phase: seat !== null ? 'entering' : 'queueing',
      phaseLeft: walkMs,
      phaseTotal: walkMs,
      walkMs: leaveMs,
      p: pMax,
      pMax,
      tutorial: next.tutorial === true,
      cups: CUPS,
      impatientSent: false,
      then: next.then && next.then.length > 0 ? [...next.then] : null,
      unpaid: [],
      staysCalm: next.staysCalm === true,
    };
    this.custs.push(c);
    this.nextPlanned++;
    this.lastArrivalAt = this.now;
    if (seat !== null) events.push({ type: 'customerArrive', id: c.id, kind: c.kind, seat, walkMs });
    else events.push({ type: 'customerQueue', id: c.id, kind: c.kind, walkMs });
    return true;
  }

  // ---------------- 客人的状态 ----------------

  private setPhase(c: Cust, phase: CustomerPhase, ms: number): void {
    c.phase = phase;
    c.phaseLeft = ms;
    c.phaseTotal = ms;
  }

  private processPhases(events: DayEvent[]): boolean {
    let changed = false;
    for (const c of [...this.custs]) {
      if (c.phase === 'waiting' || c.phase === 'queued' || c.phaseLeft > 0) continue;
      switch (c.phase) {
        case 'queueing':
          this.setPhase(c, 'queued', 0);
          events.push({ type: 'customerQueued', id: c.id });
          changed = true;
          break;
        case 'entering':
          this.setPhase(c, 'ordering', ORDERING_MS);
          events.push({ type: 'customerSeated', id: c.id });
          changed = true;
          break;
        case 'ordering':
          this.setPhase(c, 'waiting', 0);
          this.settledGuests.add(c.id);
          events.push({ type: 'orderShown', id: c.id, order: [...c.order] });
          changed = true;
          break;
        case 'drinking':
          // 喝完了，换成续点的几样；前面那几样记着，最后一起付钱（docs/rules.md 12.5）
          c.unpaid.push(...c.order);
          c.order = c.then ?? [];
          c.then = null;
          c.served = [];
          this.setPhase(c, 'waiting', 0);
          events.push({ type: 'orderMore', id: c.id, order: [...c.order] });
          changed = true;
          break;
        case 'happy':
          this.setPhase(c, 'leaving', c.walkMs);
          events.push({ type: 'customerLeave', id: c.id, angry: false, walkMs: c.walkMs });
          changed = true;
          break;
        case 'angry':
          this.setPhase(c, 'leaving', c.walkMs);
          events.push({ type: 'customerLeave', id: c.id, angry: true, walkMs: c.walkMs });
          changed = true;
          break;
        case 'leaving':
          c.phase = 'gone';
          this.custs.splice(this.custs.indexOf(c), 1);
          events.push({ type: 'customerGone', id: c.id, seat: c.seat });
          changed = true;
          break;
        default:
          break;
      }
    }
    return changed;
  }

  private processAngry(events: DayEvent[]): boolean {
    if (this.relaxed) return false;
    let changed = false;
    for (const c of this.custs) {
      if ((c.phase !== 'waiting' && c.phase !== 'queued') || c.tutorial || c.staysCalm || c.p > 0) continue;
      this.setPhase(c, 'angry', ANGRY_MS);
      this.settledGuests.add(c.id);
      this.angryCount++;
      events.push({ type: 'angry', id: c.id });
      this.breakCombo(events);
      changed = true;
    }
    return changed;
  }

  private cupsOf(c: Cust): number {
    return Math.max(0, Math.min(CUPS, Math.ceil((c.p * CUPS) / c.pMax)));
  }

  /** 茶杯数变了就告诉画面；掉到 2 杯以下报一次「不耐烦」 */
  private reportCups(c: Cust, events: DayEvent[]): void {
    const cups = this.cupsOf(c);
    if (cups === c.cups) return;
    c.cups = cups;
    events.push({ type: 'patience', id: c.id, cups });
    if (cups <= 2 && !c.impatientSent) {
      c.impatientSent = true;
      events.push({ type: 'impatient', id: c.id });
    } else if (cups >= 3) {
      c.impatientSent = false;
    }
  }

  // ---------------- 泡茶和出餐台 ----------------

  private processBrew(events: DayEvent[]): boolean {
    let changed = false;
    this.brew.forEach((s, i) => {
      if (s.phase === 'brewing' && s.elapsedMs >= this.plan.brewMs) {
        s.phase = 'ready';
        s.readyAtMs = this.now;
        s.fullNotified = false;
        s.madeAt = this.coolClock;
        s.coldSent = false;
        events.push({ type: 'teaReady', slot: i, tea: s.tea as TeaId });
        changed = true;
      }
    });
    return changed;
  }

  /** 蒸到时间的蒸笼变成蒸好（docs/rules.md 3.6） */
  private processSteam(events: DayEvent[]): boolean {
    let changed = false;
    this.steamers.forEach((s, i) => {
      if (s.phase === 'steaming' && s.elapsedMs >= s.cookMs) {
        s.phase = 'ready';
        s.readyAtMs = this.now;
        // 蒸着几笼就蒸好几笼（双层蒸笼蒸着时多放的那一笼一起好）
        s.count = Math.max(1, s.count);
        s.fullNotified = false;
        events.push({ type: 'steamReady', steamer: i, item: s.item, count: s.count });
        changed = true;
      }
    });
    return changed;
  }

  /** 煮到时间的陶壶变成煮好（docs/rules.md 12.2） */
  private processPot(events: DayEvent[]): boolean {
    const pot = this.pot;
    if (!pot || pot.phase !== 'cooking' || pot.elapsedMs < pot.cookMs) return false;
    pot.phase = 'ready';
    pot.readyAtMs = this.now;
    pot.bowls = pot.perPot;
    events.push({ type: 'potReady', item: pot.item, bowls: pot.bowls });
    return true;
  }

  /** 切到时间的一碟糖藕变成切好（docs/rules.md 12.3） */
  private processBoard(events: DayEvent[]): boolean {
    const board = this.board;
    if (!board || board.phase !== 'cutting' || board.elapsedMs < board.cutMs) return false;
    board.phase = 'ready';
    board.readyAtMs = this.now;
    events.push({ type: 'boardReady', item: board.item });
    return true;
  }

  // ---------------- 变凉（docs/rules.md 3.8） ----------------

  /** 这样东西在这一天会不会凉（本来就凉吃的糖藕不会；docs/rules.md 12.3） */
  private canCool(item: ItemId): boolean {
    return this.coolLimit !== Infinity && !this.itemInfo(item).neverCools;
  }

  /**
   * 现在所有会变凉的东西：泡好的茶、出餐台上的，按这个顺序、编号从小到大。
   * 蒸笼里蒸好的点心不在里面：在炉子上一直是热的（v0.4.5 起），放到出餐台才开始变凉。陶壶里的也一样；
   * 本来就凉吃的（neverCools）放在哪里都不算
   */
  private madeItems(): { at: Spot; item: ItemId; made: Made }[] {
    const out: { at: Spot; item: ItemId; made: Made }[] = [];
    this.brew.forEach((s, i) => {
      if (s.phase === 'ready' && s.tea && this.canCool(s.tea)) out.push({ at: { at: 'brew', index: i }, item: s.tea, made: s });
    });
    this.serveSlots.forEach((item, i) => {
      if (item && this.canCool(item)) out.push({ at: { at: 'serve', index: i }, item, made: this.serveMade[i] });
    });
    return out;
  }

  /** 这个位子上的东西照哪一只变凉时钟算：出餐台有自己的一只 */
  private clockAt(at: Spot): number {
    return at.at === 'serve' ? this.counterClock : this.coolClock;
  }

  private isCold(m: Made, clock: number): boolean {
    return clock - m.madeAt >= this.coolLimit;
  }

  /** 到时间的变凉：每样东西只报一次 cooled（凉了的茶挪到出餐台以后不再报；点心只会在出餐台上报） */
  private processCool(events: DayEvent[]): boolean {
    if (this.coolLimit === Infinity) return false;
    let changed = false;
    for (const m of this.madeItems()) {
      if (m.made.coldSent || !this.isCold(m.made, this.clockAt(m.at))) continue;
      m.made.coldSent = true;
      events.push({ type: 'cooled', at: { ...m.at }, item: m.item });
      changed = true;
    }
    return changed;
  }

  /** 这一格里做好的东西凉了没有（不是做好的东西：没凉） */
  private coldAt(spot: Spot): boolean {
    return this.madeItems().some((m) => m.at.at === spot.at && m.at.index === spot.index && this.isCold(m.made, this.clockAt(m.at)));
  }

  private heatOf(m: Made | null, clock = this.coolClock): Heat {
    if (!m || this.coolLimit === Infinity) return { warmth: 1, cold: false };
    const cold = this.isCold(m, clock);
    const warmth = this.coolLimit === 0 ? 0 : Math.max(0, 1 - (clock - m.madeAt) / this.coolLimit);
    return { warmth: cold ? 0 : warmth, cold };
  }

  /** 茶挪到出餐台第 to 格：已经凉掉的那几成跟着走，换成出餐台那只时钟接着算 */
  private carryMade(to: number, from: Made): void {
    this.serveMade[to] = { madeAt: this.counterClock - (this.coolClock - from.madeAt), coldSent: from.coldSent };
  }

  /** 蒸好的点心、煮好的姜枣茶离开炉子、放到出餐台第 to 格：从这一刻开始变凉（热度是满的） */
  private startCooling(to: number): void {
    this.serveMade[to] = { madeAt: this.counterClock, coldSent: false };
  }

  /** 做好的茶和点心自己走到出餐台（只在 plan.autoToCounter 时） */
  private processCounter(events: DayEvent[]): boolean {
    let changed = false;
    for (;;) {
      // 最早做好的先走；同时做好的，茶台先走，再按编号小的先走
      let pick: { from: 'brew' | 'steam'; i: number; at: number } | null = null;
      this.brew.forEach((s, i) => {
        if (s.phase === 'ready' && (!pick || s.readyAtMs < pick.at)) pick = { from: 'brew', i, at: s.readyAtMs };
      });
      this.steamers.forEach((s, i) => {
        if (s.phase === 'ready' && (!pick || s.readyAtMs < pick.at)) pick = { from: 'steam', i, at: s.readyAtMs };
      });
      const p = pick as { from: 'brew' | 'steam'; i: number; at: number } | null;
      if (!p) break;
      const to = this.serveSlots.indexOf(null);
      if (to < 0) {
        // 出餐台满了：每一杯（每只蒸笼的每一批）只报一次
        this.brew.forEach((s, i) => {
          if (s.phase === 'ready' && !s.fullNotified) {
            s.fullNotified = true;
            events.push({ type: 'counterFull', slot: i });
          }
        });
        this.steamers.forEach((s, i) => {
          if (s.phase === 'ready' && !s.fullNotified) {
            s.fullNotified = true;
            events.push({ type: 'steamCounterFull', steamer: i });
          }
        });
        break;
      }
      if (p.from === 'brew') {
        const s = this.brew[p.i];
        const item = s.tea as TeaId;
        this.serveSlots[to] = item;
        this.carryMade(to, s);
        this.clearSlot(s);
        events.push({ type: 'toCounter', from: p.i, to, item });
      } else {
        const s = this.steamers[p.i];
        const item = s.item;
        this.serveSlots[to] = item;
        this.startCooling(to);
        this.takeSteam(s);
        events.push({ type: 'steamToCounter', steamer: p.i, to, item });
      }
      changed = true;
    }
    return changed;
  }

  /** 从煮好的陶壶里倒走一碗；倒完了回到空着，才能再煮 */
  private takePot(pot: Pot): void {
    pot.bowls = Math.max(0, pot.bowls - 1);
    if (pot.bowls > 0) return;
    pot.phase = 'idle';
    pot.elapsedMs = 0;
    pot.readyAtMs = 0;
    pot.tend = { idleMs: 0, startedAt: null };
  }

  /** 案板上切好的一碟拿走了：回到空着，才能再切 */
  private takeBoard(board: Board): void {
    board.phase = 'idle';
    board.elapsedMs = 0;
    board.readyAtMs = 0;
  }

  /** 从蒸好的蒸笼里拿走最上面一笼；拿完了回到空着 */
  private takeSteam(s: Steam): void {
    s.count = Math.max(0, s.count - 1);
    if (s.count > 0) return;
    s.phase = 'idle';
    s.elapsedMs = 0;
    s.readyAtMs = 0;
    s.fullNotified = false;
    s.tend = { idleMs: 0, startedAt: null };
  }

  private clearSlot(s: Slot): void {
    s.phase = 'empty';
    s.tea = null;
    s.elapsedMs = 0;
    s.readyAtMs = 0;
    s.fullNotified = false;
    s.madeAt = 0;
    s.coldSent = false;
  }

  // ---------------- 船（docs/rules.md 12.4） ----------------

  /** 到店表的客人全部走了（船可能还在） */
  private get guestsGone(): boolean {
    return this.nextPlanned >= this.plan.customers.length && this.custs.length === 0;
  }

  /** 船用的「客人都走光了」：自己划船来的那位（最后一位）要等船都走了才来，来没来都不算他（docs/rules.md 12.12） */
  private get tableGuestsGone(): boolean {
    const last = this.plan.customers.length;
    if (this.guestSail === null) return this.guestsGone;
    return this.nextPlanned >= last - 1 && this.custs.every((c) => c.id === last);
  }

  /** 接了船、还没装满 */
  private loadingBoat(): boolean {
    return this.boat !== null && this.boat.accepted !== null && !this.boat.full;
  }

  /** 这一趟一直等着、靠岸后不倒数（轻松模式，或者教学船） */
  private boatWaits(boat: Boat): boolean {
    return this.relaxed || boat.tripWaits;
  }

  /**
   * 船现在走的是哪一只表、还剩多久；没有在走的是 null。
   * 找下一件事（timeToNext）和往前走（advance）都问它，两边就不会对不上
   */
  private boatClock(): { left: number; spend: (step: number) => void } | null {
    const boat = this.boat;
    if (!boat) {
      if (this.boatGapLeft <= 0) return null;
      return { left: this.boatGapLeft, spend: (step) => (this.boatGapLeft = Math.max(0, this.boatGapLeft - step)) };
    }
    if (boat.phase === 'coming') {
      const { fog } = boat;
      return {
        // 雾里的牌写出来在靠岸以前（最晚同一刻）
        left: fog && fog.leftMs > 0 ? Math.min(fog.leftMs, boat.approachLeftMs) : boat.approachLeftMs,
        spend: (step) => {
          boat.approachLeftMs = Math.max(0, boat.approachLeftMs - step);
          if (fog) fog.leftMs = Math.max(0, fog.leftMs - step);
        },
      };
    }
    if (!this.boatWaits(boat)) {
      return { left: boat.dockLeftMs, spend: (step) => (boat.dockLeftMs = Math.max(0, boat.dockLeftMs - step)) };
    }
    if (!this.tableGuestsGone) return null;
    return { left: boat.graceLeftMs, spend: (step) => (boat.graceLeftMs = Math.max(0, boat.graceLeftMs - step)) };
  }

  /** 雾里的牌写出来 → 靠岸 → 到时间走 → 挂下一趟 */
  private processBoats(events: DayEvent[]): boolean {
    if (!this.boatRules) return false;
    let changed = false;
    const boat = this.boat;
    if (boat?.fog && boat.fog.leftMs <= 0) {
      const { card, items } = boat.fog;
      boat.fog = null;
      boat.cards[card] = { items: [...items], loaded: items.map(() => false) };
      events.push({ type: 'boatRevealed', trip: boat.trip, card, items: [...items] });
      changed = true;
    }
    if (boat && boat.phase === 'coming' && boat.approachLeftMs <= 0) {
      boat.phase = 'docked';
      events.push({ type: 'boatDocked', trip: boat.trip });
      changed = true;
    }
    if (boat && boat.phase === 'docked') {
      const timeUp = this.boatWaits(boat) ? this.tableGuestsGone && boat.graceLeftMs <= 0 : boat.dockLeftMs <= 0;
      if (boat.full || timeUp) {
        this.boatLeaves(boat, events);
        changed = true;
      }
    }
    const next = this.trips[this.nextTrip];
    if (next && !this.boat && this.boatGapLeft <= 0 && !this.tableGuestsGone && this.settledGuests.has(next.afterGuest)) {
      const foggy = next.fog && next.cards[next.fog.card] ? next.fog : null;
      const shown = next.cards.map((items, i) => (i === foggy?.card ? [] : [...items]));
      this.boat = {
        trip: this.nextTrip++,
        phase: 'coming',
        cards: shown.map((items, i) => ({ items, loaded: items.map(() => false), ...(i === foggy?.card ? { hidden: true as const } : {}) })),
        accepted: null,
        full: false,
        approachLeftMs: this.boatRules.approachMs,
        dockLeftMs: this.boatRules.dockMs,
        graceLeftMs: this.boatRules.graceMs,
        tripWaits: next.waits === true,
        dockedMs: 0,
        fog: foggy ? { card: foggy.card, items: [...next.cards[foggy.card]], leftMs: Math.min(wholeMs(foggy.revealMs), this.boatRules.approachMs) } : null,
      };
      events.push({ type: 'boatsShown', trip: this.boat.trip, cards: shown.map((items) => [...items]), ...(foggy ? { hidden: foggy.card } : {}) });
      changed = true;
    }
    return changed;
  }

  /** 这一趟走了。接了没装满的：装上的照价付，没有赏钱，不断连击也不加 */
  private boatLeaves(boat: Boat, events: DayEvent[]): void {
    let how: 'full' | 'partial' | 'skipped' = 'skipped';
    let price = 0;
    if (boat.full) {
      how = 'full';
    } else if (boat.accepted !== null) {
      how = 'partial';
      const card = boat.cards[boat.accepted];
      price = this.sumPrice(card.items.filter((_, i) => card.loaded[i]));
      this.income += price;
    }
    if (this.plan.tend && boat.accepted !== null) this.azhouBackLeft = wholeMs(this.plan.tend.backMs ?? 0);
    this.boat = null;
    this.boatGapLeft = this.boatRules?.gapMs ?? 0;
    this.guestRestLeft = wholeMs(this.plan.customers[this.plan.customers.length - 1]?.byBoat?.restMs ?? 0);
    events.push({ type: 'boatsLeft', trip: boat.trip, card: boat.accepted, how, price });
  }

  /** 装满了：付东西的钱和赏钱，连击加一位 */
  private boatPays(boat: Boat, card: BoatCard, rules: BoatRules, events: DayEvent[]): void {
    boat.full = true;
    this.fullTrips++;
    const early = boat.phase === 'coming';
    // 买了埠头长凳：刚靠岸的头几秒装满，也给赶早的赏钱。事件里的 early 照旧只说「靠岸前」，画面照它排字
    const reward = early || boat.dockedMs < (rules.earlyDockMs ?? 0) ? rules.earlyReward : rules.lateReward;
    const price = this.sumPrice(card.items);
    const comboBonus = this.addCombo();
    this.income += price;
    this.boatReward += reward;
    events.push({ type: 'boatPaid', trip: boat.trip, card: boat.cards.indexOf(card), price, reward, early, comboBonus, combo: this.combo });
  }

  // ---------------- 自己划船来的客人（docs/rules.md 12.12） ----------------

  /** 这位客人能进门了：走路来的随时行。自己划船来的要等船靠岸，还要有空桌、檐下没人排队，不然先坐在船里等（免得一上岸又穿过整条街去排队） */
  private ashore(c: { byBoat?: unknown }): boolean {
    if (!c.byBoat) return true;
    return this.guestBoat?.phase === 'docked' && this.queueCount() === 0 && this.freeSeat() !== null;
  }

  /** 他的船能出来了：轮到他了，前面的船都走了、也不会再有船来 */
  private get riverClear(): boolean {
    if (this.guestSail === null || this.guestBoat || this.nextPlanned !== this.plan.customers.length - 1) return false;
    return !this.boat && this.boatGapLeft <= 0 && (!this.trips[this.nextTrip] || this.tableGuestsGone);
  }

  /** 离他的船出来、靠岸还有多久；没有在等的是无穷大 */
  private guestBoatWait(): number {
    if (this.held || this.guestSail === null) return Infinity;
    if (this.guestBoat) return this.guestBoat.phase === 'coming' ? this.guestBoat.leftMs : Infinity;
    if (!this.riverClear) return Infinity;
    return Math.max(this.plan.customers[this.nextPlanned].atMs - this.guestSail - this.arrivalClock, this.guestRestLeft);
  }

  /** 到他的时刻以前 sailMs 毫秒，船就出来，正好那时候靠岸；前面的船走得晚就跟着晚 */
  private processGuestBoat(events: DayEvent[]): boolean {
    const sailMs = this.guestSail;
    if (sailMs === null) return false;
    const mine = this.guestBoat;
    if (mine) {
      if (mine.phase === 'docked' || mine.leftMs > 0) return false;
      mine.phase = 'docked';
      events.push({ type: 'guestBoatDocked' });
      return true;
    }
    if (!this.riverClear || this.guestRestLeft > 0 || this.arrivalClock < this.plan.customers[this.nextPlanned].atMs - sailMs) return false;
    this.guestBoat = { phase: 'coming', leftMs: sailMs, sailMs };
    events.push({ type: 'guestBoatComing', ms: sailMs });
    return true;
  }

  // ---------------- 阿舟看火（docs/rules.md 12.11） ----------------

  /** 接了船，到船走、他走回来之前，都顾不上炉子。爷爷（船伯）的船一出来，他也去埠头接，一直待到打烊 */
  private get azhouAway(): boolean {
    return this.azhouBackLeft > 0 || this.guestBoat !== null || (this.boat !== null && this.boat.accepted !== null);
  }

  /** 他现在会去续的炉子：空着、他在旁边、还会有人要。先蒸笼，再陶壶，最后才是给蒸着的蒸笼叠第二笼（双层蒸笼） */
  private tendable(): (Steam | Pot)[] {
    if (this.tendDelay === null || this.held || this.azhouAway) return [];
    const list: (Steam | Pot)[] = [...this.steamers, ...(this.pot ? [this.pot] : [])];
    return [...list.filter((s) => s.phase === 'idle' && this.stillWanted(s.item) > 0), ...this.steamers.filter((s) => this.canStack(s))];
  }

  /** 蒸着，还叠得下一笼，而且做好的、正在蒸的加起来还不够以后要的 */
  private canStack(s: Steam): boolean {
    if (s.phase !== 'steaming' || s.count >= this.layers) return false;
    const onCounter = this.serveSlots.filter((x, i) => x === s.item && !this.serveMade[i].coldSent).length;
    const steamed = this.steamers.reduce((n, x) => n + (x.item === s.item ? x.count : 0), 0);
    return this.stillWanted(s.item) > onCounter + steamed;
  }

  private tendWait(s: Steam | Pot): number {
    const gap = this.lastTendAt === null ? 0 : this.lastTendAt + TEND_GAP_MS - this.now;
    const delay = s.phase === 'idle' ? (this.tendDelay ?? Infinity) : TEND_GAP_MS;
    return Math.max(delay - s.tend.idleMs, gap);
  }

  /**
   * 这一样以后还要几份。还有人没点单（没进门、没坐下、等着续点），或者还有船要来：说不准，当作要很多（Infinity）；
   * 不然就是桌上、船牌上还缺的几份
   */
  private stillWanted(item: ItemId): number {
    if (this.nextPlanned < this.plan.customers.length) return Infinity;
    // 等得生气要走的，不会再续点了
    if (this.custs.some((c) => !this.settledGuests.has(c.id) || (c.then !== null && c.phase !== 'angry' && c.phase !== 'leaving'))) return Infinity;
    if (this.trips[this.nextTrip] && !this.tableGuestsGone) return Infinity;
    const count = (order: ItemId[]) => order.filter((x) => x === item).length;
    const tables = this.custs.reduce((n, c) => n + (c.phase === 'waiting' ? Math.max(0, count(c.order) - count(c.served)) : 0), 0);
    const boat = this.boat;
    if (boat === null || boat.full) return tables;
    // 两块牌只接得了一块：算要得多的那块；雾里还没写出来的，也说不准
    return tables + Math.max(0, ...boat.cards.map((c) => (c.hidden ? Infinity : count(c.items))));
  }

  private processTend(events: DayEvent[]): boolean {
    // 他一去埠头，炉子空了多久就重新数：回来以后再过 delayMs 才续
    if (this.tendDelay !== null && this.azhouAway) for (const s of [...this.steamers, ...(this.pot ? [this.pot] : [])]) s.tend.idleMs = 0;
    for (const s of this.tendable()) {
      if (this.tendWait(s) > 0) continue;
      this.lastTendAt = this.now;
      s.tend = { idleMs: 0, startedAt: this.now };
      if ('count' in s && s.phase === 'steaming') {
        // 叠上第二笼：和玩家点的一样，不重新计时，和下面那一笼一起蒸好
        s.count += 1;
        events.push({ type: 'steamAddLayer', steamer: this.steamers.indexOf(s), item: s.item, count: s.count, auto: true });
        return true;
      }
      s.elapsedMs = 0;
      if ('count' in s) {
        s.phase = 'steaming';
        s.count = 1;
        events.push({ type: 'steamStart', steamer: this.steamers.indexOf(s), item: s.item, auto: true });
      } else {
        s.phase = 'cooking';
        events.push({ type: 'potStart', item: s.item, auto: true });
      }
      return true;
    }
    return false;
  }

  /** 阿舟刚续上，玩家的手指也正好点下来：当成一起点的，什么都不变 */
  private sameTap(t: Tended): boolean {
    return t.startedAt !== null && this.now - t.startedAt < TEND_SAME_MS;
  }

  // ---------------- 玩家的操作 ----------------

  /** 点茶罐：放进编号最小的空泡茶位 */
  tapCanister(tea: TeaId): DayEvent[] {
    const events: DayEvent[] = [];
    const i = this.brew.findIndex((s) => s.phase === 'empty');
    if (i < 0) {
      events.push({ type: 'brewFull', tea });
      return events;
    }
    const s = this.brew[i];
    s.phase = 'leaves';
    s.tea = tea;
    s.elapsedMs = 0;
    events.push({ type: 'leavesAdded', slot: i, tea });
    return events;
  }

  /** 点水壶：所有放了茶叶的位一起冲水 */
  tapKettle(): DayEvent[] {
    const events: DayEvent[] = [];
    const slots: number[] = [];
    this.brew.forEach((s, i) => {
      if (s.phase === 'leaves') {
        s.phase = 'brewing';
        s.elapsedMs = 0;
        slots.push(i);
      }
    });
    if (slots.length === 0) events.push({ type: 'kettleIdle' });
    else events.push({ type: 'kettlePour', slots });
    // brewMs 是 0 的话马上就泡好
    this.processDue(events);
    return events;
  }

  /**
   * 点一下泡好的茶：放到出餐台编号最小的空格，发出 toCounter。
   * 出餐台满了：不动，发出 counterFull（画面那一层就让玩家把这一杯拿在手上，可以直接端给客人或倒掉）。
   * 还没泡好、是空的：什么也不做（ok 为 false，没有事件）。
   */
  moveToCounter(slot: number): { ok: boolean; events: DayEvent[] } {
    const events: DayEvent[] = [];
    const s = this.brew[slot];
    if (!s || s.phase !== 'ready') return { ok: false, events };
    const to = this.serveSlots.indexOf(null);
    if (to < 0) {
      events.push({ type: 'counterFull', slot });
      return { ok: false, events };
    }
    const item = s.tea as TeaId;
    this.serveSlots[to] = item;
    this.carryMade(to, s);
    this.clearSlot(s);
    events.push({ type: 'toCounter', from: slot, to, item });
    this.processDue(events);
    return { ok: true, events };
  }

  /**
   * 点蒸笼（docs/rules.md 3.6）：空着 → 放一笼开始蒸；正在蒸 → 还能多放（双层蒸笼）就多放一笼，不然 steamBusy；
   * 蒸好了 → 最上面一笼放到出餐台（出餐台满了：不动，发出 steamCounterFull，画面让玩家拿在手上）。
   */
  tapSteamer(index: number): { ok: boolean; events: DayEvent[] } {
    const events: DayEvent[] = [];
    const s = this.steamers[index];
    if (!s) return { ok: false, events };
    let ok = false;
    if (s.phase === 'idle') {
      s.phase = 'steaming';
      s.elapsedMs = 0;
      s.count = 1;
      // 阿舟隔一会儿来叠第二笼，从这一刻数起
      s.tend.idleMs = 0;
      events.push({ type: 'steamStart', steamer: index, item: s.item });
      ok = true;
    } else if (s.phase === 'steaming' && this.sameTap(s.tend)) {
      ok = true;
    } else if (s.phase === 'steaming' && s.count < this.layers) {
      // 双层蒸笼（v0.4.3）：蒸着的时候再点一下，多放一笼，和下面那一笼一起蒸好（不重新计时）。
      // 以前是一开始就蒸两笼：没人要的那一笼放凉了要倒掉，还占着蒸笼，机器人试玩时买了反而少赚（复查发现的）。
      // v0.4.5 起蒸笼里的不会凉了，还是照这样：想蒸两笼时再点一下，不点就和没买一样
      s.count += 1;
      events.push({ type: 'steamAddLayer', steamer: index, item: s.item, count: s.count });
      ok = true;
    } else if (s.phase === 'steaming') {
      events.push({ type: 'steamBusy', steamer: index });
    } else {
      const to = this.serveSlots.indexOf(null);
      if (to < 0) {
        events.push({ type: 'steamCounterFull', steamer: index });
      } else {
        const item: SnackId = s.item;
        this.serveSlots[to] = item;
        this.startCooling(to);
        this.takeSteam(s);
        events.push({ type: 'steamToCounter', steamer: index, to, item });
        ok = true;
      }
    }
    // cookMs 是 0 的话马上就蒸好；也把「现在」到点的事处理掉
    this.processDue(events);
    return { ok, events };
  }

  /**
   * 点陶壶（docs/rules.md 12.2）：空着 → 开始煮一壶；正在煮 → potBusy；
   * 煮好了 → 倒一碗放到出餐台（出餐台满了：不动，发出 potCounterFull，画面让玩家拿在手上）。
   */
  tapPot(): { ok: boolean; events: DayEvent[] } {
    const events: DayEvent[] = [];
    const pot = this.pot;
    if (!pot) return { ok: false, events };
    let ok = false;
    if (pot.phase === 'idle') {
      pot.phase = 'cooking';
      pot.elapsedMs = 0;
      events.push({ type: 'potStart', item: pot.item });
      ok = true;
    } else if (pot.phase === 'cooking' && this.sameTap(pot.tend)) {
      ok = true;
    } else if (pot.phase === 'cooking') {
      events.push({ type: 'potBusy' });
    } else {
      const to = this.serveSlots.indexOf(null);
      if (to < 0) {
        events.push({ type: 'potCounterFull' });
      } else {
        this.serveSlots[to] = pot.item;
        this.startCooling(to);
        this.takePot(pot);
        events.push({ type: 'potToCounter', to, item: pot.item, left: pot.bowls });
        ok = true;
      }
    }
    this.processDue(events);
    return { ok, events };
  }

  /**
   * 点案板（docs/rules.md 12.3）：空着 → 开始切一碟；正在切 → boardBusy；
   * 切好了 → 放到出餐台（出餐台满了：不动，发出 boardCounterFull，画面让玩家拿在手上）。
   * 没写 cutMs 的一天不用等：点一下就是切好的一碟
   */
  tapBoard(): { ok: boolean; events: DayEvent[] } {
    const events: DayEvent[] = [];
    const board = this.plan.board;
    if (!board) return { ok: false, events };
    const cut = this.board;
    if (cut && cut.phase !== 'ready') {
      const ok = cut.phase === 'idle';
      if (ok) {
        cut.phase = 'cutting';
        cut.elapsedMs = 0;
        events.push({ type: 'boardStart', item: cut.item });
      } else events.push({ type: 'boardBusy' });
      this.processDue(events);
      return { ok, events };
    }
    const to = this.serveSlots.indexOf(null);
    if (to < 0) {
      events.push({ type: 'boardCounterFull' });
    } else {
      if (cut) this.takeBoard(cut);
      this.serveSlots[to] = board.item;
      this.startCooling(to);
      events.push({ type: 'boardToCounter', to, item: board.item });
    }
    this.processDue(events);
    return { ok: to >= 0, events };
  }

  /** spot 里放的东西；茶台上只有 empty 算空，蒸笼、陶壶、案板只有 idle 算空（不用等的案板上永远有） */
  private itemAt(spot: Spot): ItemId | null {
    if (spot.at === 'serve') return this.serveSlots[spot.index] ?? null;
    if (spot.at === 'steam') {
      const st = this.steamers[spot.index];
      return st && st.phase !== 'idle' ? st.item : null;
    }
    // 陶壶、案板都只有一只
    if (spot.at === 'pot') return spot.index === 0 && this.pot && this.pot.phase !== 'idle' ? this.pot.item : null;
    if (spot.at === 'board') return spot.index === 0 && this.plan.board && this.board?.phase !== 'idle' ? this.plan.board.item : null;
    const s = this.brew[spot.index];
    return s && s.phase !== 'empty' ? s.tea : null;
  }

  /** 里面有东西的 spot，做好了没有（出餐台上的、不用等的案板都算做好了） */
  private isReady(spot: Spot): boolean {
    if (spot.at === 'brew') return this.brew[spot.index].phase === 'ready';
    if (spot.at === 'steam') return this.steamers[spot.index].phase === 'ready';
    if (spot.at === 'pot') return this.pot?.phase === 'ready';
    if (spot.at === 'board' && this.board) return this.board.phase === 'ready';
    return true;
  }

  private takeFrom(spot: Spot): void {
    if (spot.at === 'serve') {
      this.serveSlots[spot.index] = null;
      this.serveMade[spot.index] = { madeAt: 0, coldSent: false };
    } else if (spot.at === 'steam') this.takeSteam(this.steamers[spot.index]);
    else if (spot.at === 'brew') this.clearSlot(this.brew[spot.index]);
    else if (spot.at === 'pot' && this.pot) this.takePot(this.pot);
    else if (spot.at === 'board' && this.board) this.takeBoard(this.board);
    // 不用等的案板不限量，拿走一碟还有
  }

  /** 上菜（docs/rules.md 3.4） */
  serve(spot: Spot, customerId: number): ServeResult {
    const events: DayEvent[] = [];
    const fail = (reason: ServeFailReason): ServeResult => ({ ok: false, reason, events });
    const item = this.itemAt(spot);
    if (item === null) return fail('empty');
    if (!this.isReady(spot)) return fail('notReady');
    const c = this.custs.find((x) => x.id === customerId);
    if (!c || c.phase !== 'waiting') return fail('notWaiting');
    // 凉了：客人不要（docs/rules.md 3.8）
    if (this.coldAt(spot)) return fail('cold');
    const left = [...c.order];
    for (const done of c.served) left.splice(left.indexOf(done), 1);
    if (!left.includes(item)) {
      events.push({ type: 'notWanted', id: c.id, item });
      return fail('notWanted');
    }

    this.takeFrom(spot);
    c.served.push(item);
    const allServed = c.served.length === c.order.length;
    // 还要续点的，头几样上齐了也不算上齐：等续的也上了再一起付钱（docs/rules.md 12.5）
    const complete = allServed && c.then === null;
    events.push({ type: 'served', id: c.id, item, from: { ...spot }, complete });
    if (complete) {
      this.pay(c, events);
    } else {
      // 上了一样、还没上齐：耐心加一个茶杯的量
      c.p = Math.min(c.pMax, c.p + Math.ceil(c.pMax / CUPS));
      this.reportCups(c, events);
      if (allServed) {
        this.setPhase(c, 'drinking', this.drinkMs);
        events.push({ type: 'drinking', id: c.id, ms: this.drinkMs });
      }
    }
    this.processDue(events);
    return { ok: true, events };
  }

  /**
   * 装船（docs/rules.md 12.4）：把 spot 里的东西装进第 card 块牌，第一样装进去就算接了这块牌。
   * 不成的原因按这个顺序报第一条：empty、notReady、noBoat、otherBoat、foggy、cold、notWanted
   */
  load(spot: Spot, card: number): LoadResult {
    const events: DayEvent[] = [];
    const fail = (reason: LoadFailReason): LoadResult => ({ ok: false, reason, events });
    const item = this.itemAt(spot);
    if (item === null) return fail('empty');
    if (!this.isReady(spot)) return fail('notReady');
    const rules = this.boatRules;
    const boat = this.boat;
    const target = boat?.cards[card];
    if (!rules || !boat || !target || boat.full) return fail('noBoat');
    if (boat.accepted !== null && boat.accepted !== card) return fail('otherBoat');
    if (target.hidden) return fail('foggy');
    if (this.coldAt(spot)) return fail('cold');
    const slot = target.items.findIndex((want, i) => want === item && !target.loaded[i]);
    if (slot < 0) {
      events.push({ type: 'boatNotWanted', trip: boat.trip, card, item });
      return fail('notWanted');
    }

    this.takeFrom(spot);
    if (boat.accepted === null) {
      boat.accepted = card;
      // 雾里那条船走了，牌不会再写出来
      boat.fog = null;
      events.push({ type: 'boatAccepted', trip: boat.trip, card });
    }
    target.loaded[slot] = true;
    const full = target.loaded.every(Boolean);
    events.push({ type: 'boatLoaded', trip: boat.trip, card, slot, item, from: { ...spot }, full });
    if (full) {
      this.boatPays(boat, target, rules, events);
      // 已经靠岸的马上走；还在划的，靠岸那一刻再走（processBoats）
      if (boat.phase === 'docked') this.boatLeaves(boat, events);
    }
    this.processDue(events);
    return { ok: true, events };
  }

  private breakCombo(events: DayEvent[]): void {
    if (this.combo > 0) events.push({ type: 'comboBreak', was: this.combo });
    this.combo = 0;
  }

  /** 连击加一位，返回这一次的连击奖励（已经记进合计）；客人和船一样算（docs/rules.md 第 6 节） */
  private addCombo(): number {
    this.combo++;
    this.bestCombo = Math.max(this.bestCombo, this.combo);
    const bonus = this.combo >= 2 ? Math.min(COMBO_STEP * (this.combo - 1), COMBO_CAP) : 0;
    this.comboBonus += bonus;
    return bonus;
  }

  private pay(c: Cust, events: DayEvent[]): void {
    const cups = this.cupsOf(c);
    const price = this.sumPrice([...c.unpaid, ...c.order]);
    // 小铺的装修：每位付钱的客人另外多给 tipBonus 文（docs/rules.md 第 5 节），算在小费里
    const tip = cups * this.kindInfo(c.kind).tipPerCup + this.tipBonus;
    let bonus = 0;
    if (cups === CUPS) bonus = this.addCombo();
    else this.breakCombo(events);
    this.income += price;
    this.tips += tip;
    this.servedCount++;
    events.push({ type: 'paid', id: c.id, price, tip, comboBonus: bonus, combo: this.combo, cups });
    this.setPhase(c, 'happy', HAPPY_MS);
  }

  /**
   * 淋蜜（docs/rules.md 3.7、12.3）：出餐台上的一块原味桂花糕（或一碟糖藕）淋上桂花蜜，变成淋蜜的，还在原来那一格。
   * 热度接着原味那一块算（不重新算）。不成的原因按这个顺序报第一条：noHoney、empty、notOnCounter、notPlain、cold
   */
  drizzle(spot: Spot): DrizzleResult {
    const events: DayEvent[] = [];
    const fail = (reason: DrizzleFailReason): DrizzleResult => ({ ok: false, reason, events });
    if (!this.plan.honey) return fail('noHoney');
    const item = this.itemAt(spot);
    if (item === null) return fail('empty');
    if (spot.at !== 'serve') return fail('notOnCounter');
    if (item !== 'osmanthus' && item !== 'lotus') return fail('notPlain');
    if (this.coldAt(spot)) return fail('cold');
    if (item === 'lotus') {
      this.serveSlots[spot.index] = 'lotusHoney';
      events.push({ type: 'drizzled', slot: spot.index, item: 'lotusHoney' });
    } else {
      // 桂花糕的事件照第一章的样子，不带 item
      this.serveSlots[spot.index] = 'osmanthusHoney';
      events.push({ type: 'drizzled', slot: spot.index });
    }
    this.processDue(events);
    return { ok: true, events };
  }

  /** 倒进小木桶 */
  discard(spot: Spot): { ok: boolean; events: DayEvent[] } {
    const events: DayEvent[] = [];
    const item = this.itemAt(spot);
    if (item === null) return { ok: false, events };
    // 正在蒸的倒不了（一只蒸笼只蒸一种，不会蒸错；docs/rules.md 3.5），正在煮的也一样；案板上的倒掉没有意义
    if ((spot.at === 'steam' || spot.at === 'pot') && !this.isReady(spot)) return { ok: false, events };
    if (spot.at === 'board') return { ok: false, events };
    this.takeFrom(spot);
    events.push({ type: 'discarded', from: { ...spot }, item });
    this.processDue(events);
    return { ok: true, events };
  }

  /** 切换轻松模式（随时可以）；切回普通模式时，等着的（和喝着等会儿续点的）客人耐心至少补到一个茶杯 */
  setRelaxed(relaxed: boolean): DayEvent[] {
    const events: DayEvent[] = [];
    if (relaxed === this.relaxed) return events;
    this.relaxed = relaxed;
    if (!relaxed) {
      for (const c of this.custs) {
        if (c.phase !== 'waiting' && c.phase !== 'queued' && c.phase !== 'drinking') continue;
        c.p = Math.max(c.p, Math.ceil(c.pMax / CUPS));
        this.reportCups(c, events);
      }
    }
    return events;
  }

  /** 让到店时钟停住（教学时用）；做好的东西变凉（docs/rules.md 3.8）、船（12.4）也一起停住 */
  holdArrivals(hold: boolean): void {
    this.held = hold;
  }

  // ---------------- 读状态 ----------------

  get isRelaxed(): boolean {
    return this.relaxed;
  }

  /** 到店表的客人全部走了，也没有船在 */
  get finished(): boolean {
    return this.guestsGone && this.boat === null;
  }

  private get total(): number {
    return this.income + this.tips + this.comboBonus + this.boatReward;
  }

  private boatState(): BoatState | null {
    const boat = this.boat;
    if (!boat || !this.boatRules) return null;
    return {
      trip: boat.trip,
      phase: boat.phase,
      cards: boat.cards.map((c) => ({
        items: [...c.items],
        loaded: [...c.loaded],
        ...(c.hidden ? { hidden: true as const, ...(boat.fog ? { revealLeftMs: boat.fog.leftMs } : {}) } : {}),
      })),
      accepted: boat.accepted,
      full: boat.full,
      approachLeftMs: boat.approachLeftMs,
      approachMs: this.boatRules.approachMs,
      dockLeftMs: boat.dockLeftMs,
      dockMs: this.boatRules.dockMs,
      waits: this.boatWaits(boat),
    };
  }

  get state(): DayState {
    const customers: CustomerState[] = this.custs.map((c) => ({
      id: c.id,
      kind: c.kind,
      seat: c.seat,
      order: [...c.order],
      served: [...c.served],
      phase: c.phase,
      phaseLeftMs: c.phaseLeft,
      phaseTotalMs: c.phaseTotal,
      cups: this.cupsOf(c),
      patience: c.p / c.pMax,
      tutorial: c.tutorial,
    }));
    return {
      nowMs: this.now,
      arrivalClockMs: this.arrivalClock,
      relaxed: this.relaxed,
      brew: this.brew.map((s) => ({ phase: s.phase, tea: s.tea, elapsedMs: s.elapsedMs, readyAtMs: s.readyAtMs })),
      steam: this.steamers.map((s) => ({ phase: s.phase, item: s.item, elapsedMs: s.elapsedMs, readyAtMs: s.readyAtMs, count: s.count })),
      serve: [...this.serveSlots],
      heat: {
        brew: this.brew.map((s) => this.heatOf(s.phase === 'ready' && s.tea && this.canCool(s.tea) ? s : null)),
        // 蒸笼里的一直是热的（v0.4.5 起）
        steam: this.steamers.map(() => this.heatOf(null)),
        serve: this.serveSlots.map((item, i) => this.heatOf(item && this.canCool(item) ? this.serveMade[i] : null, this.counterClock)),
      },
      customers,
      waitingToArrive: this.plan.customers.length - this.nextPlanned,
      outside: this.plan.customers.slice(this.nextPlanned).filter((c) => c.atMs <= this.arrivalClock).length,
      money: {
        income: this.income,
        tips: this.tips,
        comboBonus: this.comboBonus,
        total: this.total,
        // 没有船的一天不带这一项（下面的 pot、boat 也一样）：第一章的 state 一个字都不变
        ...(this.boatRules ? { boatReward: this.boatReward } : {}),
      },
      ...(this.pot
        ? {
            pot: {
              phase: this.pot.phase,
              item: this.pot.item,
              elapsedMs: this.pot.elapsedMs,
              readyAtMs: this.pot.readyAtMs,
              bowls: this.pot.bowls,
            },
          }
        : {}),
      ...(this.board
        ? { board: { phase: this.board.phase, item: this.board.item, elapsedMs: this.board.elapsedMs, readyAtMs: this.board.readyAtMs } }
        : {}),
      ...(this.boatRules ? { boat: this.boatState() } : {}),
      ...(this.tendDelay !== null ? { azhou: this.azhouAway ? ('boat' as const) : ('stove' as const) } : {}),
      ...(this.guestSail !== null ? { guestBoat: this.guestBoat ? { ...this.guestBoat, aboard: this.nextPlanned < this.plan.customers.length } : null } : {}),
      combo: this.combo,
      bestCombo: this.bestCombo,
      servedCount: this.servedCount,
      angryCount: this.angryCount,
    };
  }

  /** 结算（docs/rules.md 第 7 节） */
  result(): DayResult {
    const total = this.total;
    const [one, two, three] = this.plan.targets;
    let stars: 0 | 1 | 2 | 3 = total >= three ? 3 : total >= two ? 2 : total >= one ? 1 : 0;
    if (this.relaxed && stars === 0) stars = 1;
    return {
      day: this.plan.day,
      income: this.income,
      tips: this.tips,
      comboBonus: this.comboBonus,
      total,
      stars,
      servedCount: this.servedCount,
      angryCount: this.angryCount,
      bestCombo: this.bestCombo,
      relaxed: this.relaxed,
      ...(this.boatRules ? { boats: { reward: this.boatReward, full: this.fullTrips, trips: this.nextTrip } } : {}),
    };
  }
}
