// 一天的营业规则（docs/rules.md）。不碰画面、不读系统时钟：画面那一层每一帧调用 tick(毫秒)，
// 玩家点了什么就调用对应的方法，再按返回的事件去播动画和声音。
//
// 时间的算法：每一件事都在它真正到点的那一毫秒发生。tick 里先找「下一件事什么时候到点」，
// 一步走到那里、处理掉，再找下一件；所以一次 tick 10 秒和分成 625 次 16 毫秒，结果完全一样。
// 耐心在内部乘 8 存成整数（坐着：普通模式每毫秒减 8，轻松模式减 4；在门口排队更慢，最慢每毫秒减 1），不会有小数误差。
// 变凉（docs/rules.md 3.8）用一只自己的「变凉时钟」：普通模式 1 毫秒走 2，轻松模式走 1（凉得慢一半），教学时停住；
// 每样做好的东西记下它开始变凉时变凉时钟走到哪里，走过 coolMs × 2 就凉了。茶从茶盘挪到出餐台，这个记号跟着走；
// 蒸笼里的点心在炉子上一直是热的（v0.4.5 起，Fumi 2026-12-21 说的），放到出餐台的那一刻才开始变凉。

import type {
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
  Heat,
  ItemId,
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

/** 耐心的内部单位：1 毫秒 = 8（门口排队最慢是坐着时的 1/4，轻松模式再减半，要算到 1/8） */
const PU = 8;
/** 轻松模式下耐心最少剩多少：1 毫秒 */
const RELAXED_FLOOR = PU;
/** 进门走到门口站好、从门口走出去：走路基准的多少（docs/rules.md 4.6） */
const QUEUE_WALK = 0.4;
/** 变凉时钟：普通模式 1 毫秒走几格（轻松模式走 1 格，凉得慢一半） */
const COOL_UNIT = 2;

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
        const floor = this.relaxed ? RELAXED_FLOOR : 0;
        if (c.p > floor) {
          // 茶杯数下一次变化
          const cups = this.cupsOf(c);
          const lowest = this.relaxed ? 1 : 0;
          if (cups > lowest) consider(Math.ceil((c.p * CUPS - (cups - 1) * c.pMax) / (CUPS * r)));
          // 普通模式：减到 0 生气
          if (!this.relaxed) consider(Math.ceil(c.p / r));
          // 轻松模式：减到底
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
    // 做好的东西哪一样先凉
    const cr = this.coolRate();
    if (cr > 0 && this.coolLimit !== Infinity) {
      for (const m of this.madeItems()) {
        if (!m.made.coldSent) consider(Math.ceil((m.made.madeAt + this.coolLimit - this.coolClock) / cr));
      }
    }

    const next = this.plan.customers[this.nextPlanned];
    if (next && this.canEnter()) {
      const tArrive = this.held ? (this.arrivalClock >= next.atMs ? 0 : Infinity) : next.atMs - this.arrivalClock;
      const tGap = this.lastArrivalAt === null ? 0 : this.lastArrivalAt + ARRIVAL_GAP_MS - this.now;
      const wait = Math.max(tArrive, tGap);
      if (wait !== Infinity) consider(wait);
    }
    return t;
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
    for (const c of this.custs) {
      if (c.phase === 'waiting' || c.phase === 'queued') {
        const r = this.rate(c);
        if (r > 0) {
          const floor = this.relaxed ? RELAXED_FLOOR : 0;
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
      changed = this.processCool(events) || changed;
      if (this.plan.autoToCounter) changed = this.processCounter(events) || changed;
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
      const kind = this.catalog.kinds[q.kind];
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
    // 店里没人时不让玩家干等（docs/rules.md 4.3）
    if (!this.held && this.custs.length === 0 && next.atMs - this.arrivalClock > EMPTY_SKIP_MS) {
      this.arrivalClock = next.atMs - EMPTY_SKIP_MS;
      changed = true;
    }
    if (this.arrivalClock < next.atMs) return changed;
    if (this.lastArrivalAt !== null && this.now - this.lastArrivalAt < ARRIVAL_GAP_MS) return changed;
    const queued = this.queueCount();
    const seat = queued === 0 ? this.freeSeat() : null;
    if (seat === null && this.queueOccupied() >= this.queueSpots) return changed;

    const kind = this.catalog.kinds[next.kind];
    // 满耐心 × patiencePct%（小铺的瓜子小碟；docs/rules.md 4.5）：先取整到毫秒，再乘内部单位，还是整数
    const pMax = Math.round((kind.patienceMs * this.patiencePct) / 100) * PU;
    let walkMs: number;
    let leaveMs: number;
    if (seat !== null) {
      const depth = this.plan.seatDepth[seat] ?? 1;
      walkMs = Math.round(kind.walkBaseMs * (0.6 + 0.4 * depth));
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
          events.push({ type: 'orderShown', id: c.id, order: [...c.order] });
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
      if ((c.phase !== 'waiting' && c.phase !== 'queued') || c.tutorial || c.p > 0) continue;
      this.setPhase(c, 'angry', ANGRY_MS);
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

  // ---------------- 变凉（docs/rules.md 3.8） ----------------

  /**
   * 现在所有会变凉的东西：泡好的茶、出餐台上的，按这个顺序、编号从小到大。
   * 蒸笼里蒸好的点心不在里面：在炉子上一直是热的（v0.4.5 起），放到出餐台才开始变凉
   */
  private madeItems(): { at: Spot; item: ItemId; made: Made }[] {
    const out: { at: Spot; item: ItemId; made: Made }[] = [];
    this.brew.forEach((s, i) => {
      if (s.phase === 'ready' && s.tea) out.push({ at: { at: 'brew', index: i }, item: s.tea, made: s });
    });
    this.serveSlots.forEach((item, i) => {
      if (item) out.push({ at: { at: 'serve', index: i }, item, made: this.serveMade[i] });
    });
    return out;
  }

  private isCold(m: Made): boolean {
    return this.coolClock - m.madeAt >= this.coolLimit;
  }

  /** 到时间的变凉：每样东西只报一次 cooled（凉了的茶挪到出餐台以后不再报；点心只会在出餐台上报） */
  private processCool(events: DayEvent[]): boolean {
    if (this.coolLimit === Infinity) return false;
    let changed = false;
    for (const m of this.madeItems()) {
      if (m.made.coldSent || !this.isCold(m.made)) continue;
      m.made.coldSent = true;
      events.push({ type: 'cooled', at: { ...m.at }, item: m.item });
      changed = true;
    }
    return changed;
  }

  /** 这一格里做好的东西凉了没有（不是做好的东西：没凉） */
  private coldAt(spot: Spot): boolean {
    return this.madeItems().some((m) => m.at.at === spot.at && m.at.index === spot.index && this.isCold(m.made));
  }

  private heatOf(m: Made | null): Heat {
    if (!m || this.coolLimit === Infinity) return { warmth: 1, cold: false };
    const cold = this.isCold(m);
    const warmth = this.coolLimit === 0 ? 0 : Math.max(0, 1 - (this.coolClock - m.madeAt) / this.coolLimit);
    return { warmth: cold ? 0 : warmth, cold };
  }

  /** 茶挪到出餐台第 to 格：开始变凉的时刻跟着走 */
  private carryMade(to: number, from: Made): void {
    this.serveMade[to] = { madeAt: from.madeAt, coldSent: from.coldSent };
  }

  /** 蒸好的点心离开炉子、放到出餐台第 to 格：从这一刻开始变凉（热度是满的） */
  private startCooling(to: number): void {
    this.serveMade[to] = { madeAt: this.coolClock, coldSent: false };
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

  /** 从蒸好的蒸笼里拿走最上面一笼；拿完了回到空着 */
  private takeSteam(s: Steam): void {
    s.count = Math.max(0, s.count - 1);
    if (s.count > 0) return;
    s.phase = 'idle';
    s.elapsedMs = 0;
    s.readyAtMs = 0;
    s.fullNotified = false;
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
      events.push({ type: 'steamStart', steamer: index, item: s.item });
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

  /** spot 里放的东西；茶台上只有 empty 算空，蒸笼上只有 idle 算空 */
  private itemAt(spot: Spot): ItemId | null {
    if (spot.at === 'serve') return this.serveSlots[spot.index] ?? null;
    if (spot.at === 'steam') {
      const st = this.steamers[spot.index];
      return st && st.phase !== 'idle' ? st.item : null;
    }
    const s = this.brew[spot.index];
    return s && s.phase !== 'empty' ? s.tea : null;
  }

  private takeFrom(spot: Spot): void {
    if (spot.at === 'serve') {
      this.serveSlots[spot.index] = null;
      this.serveMade[spot.index] = { madeAt: 0, coldSent: false };
    } else if (spot.at === 'steam') this.takeSteam(this.steamers[spot.index]);
    else this.clearSlot(this.brew[spot.index]);
  }

  /** 上菜（docs/rules.md 3.4） */
  serve(spot: Spot, customerId: number): ServeResult {
    const events: DayEvent[] = [];
    const fail = (reason: ServeFailReason): ServeResult => ({ ok: false, reason, events });
    const item = this.itemAt(spot);
    if (item === null) return fail('empty');
    if (spot.at === 'brew' && this.brew[spot.index].phase !== 'ready') return fail('notReady');
    if (spot.at === 'steam' && this.steamers[spot.index].phase !== 'ready') return fail('notReady');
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
    const complete = c.served.length === c.order.length;
    events.push({ type: 'served', id: c.id, item, from: { ...spot }, complete });
    if (complete) {
      this.pay(c, events);
    } else {
      // 上了一样、还没上齐：耐心加一个茶杯的量
      c.p = Math.min(c.pMax, c.p + Math.ceil(c.pMax / CUPS));
      this.reportCups(c, events);
    }
    this.processDue(events);
    return { ok: true, events };
  }

  private breakCombo(events: DayEvent[]): void {
    if (this.combo > 0) events.push({ type: 'comboBreak', was: this.combo });
    this.combo = 0;
  }

  private pay(c: Cust, events: DayEvent[]): void {
    const cups = this.cupsOf(c);
    const price = c.order.reduce((sum, item) => sum + this.catalog.items[item].price, 0);
    // 小铺的装修：每位付钱的客人另外多给 tipBonus 文（docs/rules.md 第 5 节），算在小费里
    const tip = cups * this.catalog.kinds[c.kind].tipPerCup + this.tipBonus;
    if (cups === CUPS) {
      this.combo++;
      this.bestCombo = Math.max(this.bestCombo, this.combo);
    } else {
      this.breakCombo(events);
    }
    const bonus = this.combo >= 2 ? Math.min(COMBO_STEP * (this.combo - 1), COMBO_CAP) : 0;
    this.income += price;
    this.tips += tip;
    this.comboBonus += bonus;
    this.servedCount++;
    events.push({ type: 'paid', id: c.id, price, tip, comboBonus: bonus, combo: this.combo, cups });
    this.setPhase(c, 'happy', HAPPY_MS);
  }

  /**
   * 淋蜜（docs/rules.md 3.7）：出餐台上的一块原味桂花糕淋上桂花蜜，变成淋蜜的，还在原来那一格。
   * 热度接着原味那一块算（不重新算）。不成的原因按这个顺序报第一条：noHoney、empty、notOnCounter、notPlain、cold
   */
  drizzle(spot: Spot): DrizzleResult {
    const events: DayEvent[] = [];
    const fail = (reason: DrizzleFailReason): DrizzleResult => ({ ok: false, reason, events });
    if (!this.plan.honey) return fail('noHoney');
    const item = this.itemAt(spot);
    if (item === null) return fail('empty');
    if (spot.at !== 'serve') return fail('notOnCounter');
    if (item !== 'osmanthus') return fail('notPlain');
    if (this.coldAt(spot)) return fail('cold');
    this.serveSlots[spot.index] = 'osmanthusHoney';
    events.push({ type: 'drizzled', slot: spot.index });
    this.processDue(events);
    return { ok: true, events };
  }

  /** 倒进小木桶 */
  discard(spot: Spot): { ok: boolean; events: DayEvent[] } {
    const events: DayEvent[] = [];
    const item = this.itemAt(spot);
    if (item === null) return { ok: false, events };
    // 正在蒸的倒不了（一只蒸笼只蒸一种，不会蒸错；docs/rules.md 3.5）
    if (spot.at === 'steam' && this.steamers[spot.index].phase !== 'ready') return { ok: false, events };
    this.takeFrom(spot);
    events.push({ type: 'discarded', from: { ...spot }, item });
    this.processDue(events);
    return { ok: true, events };
  }

  /** 切换轻松模式（随时可以）；切回普通模式时，等着的客人耐心至少补到一个茶杯 */
  setRelaxed(relaxed: boolean): DayEvent[] {
    const events: DayEvent[] = [];
    if (relaxed === this.relaxed) return events;
    this.relaxed = relaxed;
    if (!relaxed) {
      for (const c of this.custs) {
        if (c.phase !== 'waiting' && c.phase !== 'queued') continue;
        c.p = Math.max(c.p, Math.ceil(c.pMax / CUPS));
        this.reportCups(c, events);
      }
    }
    return events;
  }

  /** 让到店时钟停住（教学时用）；做好的东西变凉也一起停住（docs/rules.md 3.8） */
  holdArrivals(hold: boolean): void {
    this.held = hold;
  }

  // ---------------- 读状态 ----------------

  get isRelaxed(): boolean {
    return this.relaxed;
  }

  /** 到店表的客人全部走了 */
  get finished(): boolean {
    return this.nextPlanned >= this.plan.customers.length && this.custs.length === 0;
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
        brew: this.brew.map((s) => this.heatOf(s.phase === 'ready' ? s : null)),
        // 蒸笼里的一直是热的（v0.4.5 起）
        steam: this.steamers.map(() => this.heatOf(null)),
        serve: this.serveSlots.map((item, i) => this.heatOf(item ? this.serveMade[i] : null)),
      },
      customers,
      waitingToArrive: this.plan.customers.length - this.nextPlanned,
      outside: this.plan.customers.slice(this.nextPlanned).filter((c) => c.atMs <= this.arrivalClock).length,
      money: {
        income: this.income,
        tips: this.tips,
        comboBonus: this.comboBonus,
        total: this.income + this.tips + this.comboBonus,
      },
      combo: this.combo,
      bestCombo: this.bestCombo,
      servedCount: this.servedCount,
      angryCount: this.angryCount,
    };
  }

  /** 结算（docs/rules.md 第 7 节） */
  result(): DayResult {
    const total = this.income + this.tips + this.comboBonus;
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
    };
  }
}
