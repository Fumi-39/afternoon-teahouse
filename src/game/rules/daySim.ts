// 一天的营业规则（docs/rules.md）。不碰画面、不读系统时钟：画面那一层每一帧调用 tick(毫秒)，
// 玩家点了什么就调用对应的方法，再按返回的事件去播动画和声音。
//
// 时间的算法：每一件事都在它真正到点的那一毫秒发生。tick 里先找「下一件事什么时候到点」，
// 一步走到那里、处理掉，再找下一件；所以一次 tick 10 秒和分成 625 次 16 毫秒，结果完全一样。
// 耐心在内部乘 2 存成整数（普通模式每毫秒减 2，轻松模式每毫秒减 1），不会有小数误差。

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
  ItemId,
  ServeFailReason,
  ServeResult,
  Spot,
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

/** 轻松模式下耐心最少剩多少（内部单位：1 毫秒 = 2） */
const RELAXED_FLOOR = 2;

interface Cust {
  id: number;
  kind: CustomerKind;
  seat: number;
  order: ItemId[];
  served: ItemId[];
  phase: CustomerPhase;
  phaseLeft: number;
  phaseTotal: number;
  walkMs: number;
  /** 剩下的耐心（内部单位：1 毫秒 = 2） */
  p: number;
  pMax: number;
  tutorial: boolean;
  /** 上一次报给画面的茶杯数 */
  cups: number;
  /** 已经报过「不耐烦」了（回到 3 杯以上才会再报） */
  impatientSent: boolean;
}

interface Slot extends BrewSlot {
  /** 这一杯泡好了却走不到出餐台，已经报过 counterFull */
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
  private readonly serveSlots: (ItemId | null)[];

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
    }));
    this.serveSlots = Array.from({ length: plan.serveSlots }, () => null);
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
      if (c.phase === 'waiting') {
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

    const next = this.plan.customers[this.nextPlanned];
    if (next && this.freeSeat() !== null) {
      const tArrive = this.held ? (this.arrivalClock >= next.atMs ? 0 : Infinity) : next.atMs - this.arrivalClock;
      const tGap = this.lastArrivalAt === null ? 0 : this.lastArrivalAt + ARRIVAL_GAP_MS - this.now;
      const wait = Math.max(tArrive, tGap);
      if (wait !== Infinity) consider(wait);
    }
    return t;
  }

  private rate(c: Cust): number {
    if (c.tutorial) return 0;
    return this.relaxed ? 1 : 2;
  }

  private advance(step: number, events: DayEvent[]): void {
    this.now += step;
    if (!this.held) this.arrivalClock += step;
    for (const c of this.custs) {
      if (c.phase === 'waiting') {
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

  private processArrivals(events: DayEvent[]): boolean {
    const next = this.plan.customers[this.nextPlanned];
    if (!next) return false;
    let changed = false;
    // 店里没人时不让玩家干等（docs/rules.md 4.3）
    if (!this.held && this.custs.length === 0 && next.atMs - this.arrivalClock > EMPTY_SKIP_MS) {
      this.arrivalClock = next.atMs - EMPTY_SKIP_MS;
      changed = true;
    }
    if (this.arrivalClock < next.atMs) return changed;
    if (this.lastArrivalAt !== null && this.now - this.lastArrivalAt < ARRIVAL_GAP_MS) return changed;
    const seat = this.freeSeat();
    if (seat === null) return changed;

    const kind = this.catalog.kinds[next.kind];
    const depth = this.plan.seatDepth[seat] ?? 1;
    const walkMs = Math.round(kind.walkBaseMs * (0.6 + 0.4 * depth));
    const pMax = kind.patienceMs * 2;
    const c: Cust = {
      id: this.nextId++,
      kind: next.kind,
      seat,
      order: [...next.order],
      served: [],
      phase: 'entering',
      phaseLeft: walkMs,
      phaseTotal: walkMs,
      walkMs,
      p: pMax,
      pMax,
      tutorial: next.tutorial === true,
      cups: CUPS,
      impatientSent: false,
    };
    this.custs.push(c);
    this.nextPlanned++;
    this.lastArrivalAt = this.now;
    events.push({ type: 'customerArrive', id: c.id, kind: c.kind, seat, walkMs });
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
      if (c.phase === 'waiting' || c.phaseLeft > 0) continue;
      switch (c.phase) {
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
      if (c.phase !== 'waiting' || c.tutorial || c.p > 0) continue;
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
        events.push({ type: 'teaReady', slot: i, tea: s.tea as TeaId });
        changed = true;
      }
    });
    return changed;
  }

  /** 泡好的茶自己走到出餐台（只在 plan.autoToCounter 时） */
  private processCounter(events: DayEvent[]): boolean {
    let changed = false;
    for (;;) {
      // 最早泡好的先走；同时泡好的，编号小的先走
      let pick = -1;
      this.brew.forEach((s, i) => {
        if (s.phase !== 'ready') return;
        if (pick < 0 || s.readyAtMs < this.brew[pick].readyAtMs) pick = i;
      });
      if (pick < 0) break;
      const to = this.serveSlots.indexOf(null);
      if (to < 0) {
        // 出餐台满了：每一杯只报一次
        this.brew.forEach((s, i) => {
          if (s.phase === 'ready' && !s.fullNotified) {
            s.fullNotified = true;
            events.push({ type: 'counterFull', slot: i });
          }
        });
        break;
      }
      const s = this.brew[pick];
      const item = s.tea as TeaId;
      this.serveSlots[to] = item;
      this.clearSlot(s);
      events.push({ type: 'toCounter', from: pick, to, item });
      changed = true;
    }
    return changed;
  }

  private clearSlot(s: Slot): void {
    s.phase = 'empty';
    s.tea = null;
    s.elapsedMs = 0;
    s.readyAtMs = 0;
    s.fullNotified = false;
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
    this.clearSlot(s);
    events.push({ type: 'toCounter', from: slot, to, item });
    this.processDue(events);
    return { ok: true, events };
  }

  /** spot 里放的东西；茶台上只有 empty 算空 */
  private itemAt(spot: Spot): ItemId | null {
    if (spot.at === 'serve') return this.serveSlots[spot.index] ?? null;
    const s = this.brew[spot.index];
    return s && s.phase !== 'empty' ? s.tea : null;
  }

  private takeFrom(spot: Spot): void {
    if (spot.at === 'serve') this.serveSlots[spot.index] = null;
    else this.clearSlot(this.brew[spot.index]);
  }

  /** 上菜（docs/rules.md 3.4） */
  serve(spot: Spot, customerId: number): ServeResult {
    const events: DayEvent[] = [];
    const fail = (reason: ServeFailReason): ServeResult => ({ ok: false, reason, events });
    const item = this.itemAt(spot);
    if (item === null) return fail('empty');
    if (spot.at === 'brew' && this.brew[spot.index].phase !== 'ready') return fail('notReady');
    const c = this.custs.find((x) => x.id === customerId);
    if (!c || c.phase !== 'waiting') return fail('notWaiting');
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
    const tip = cups * this.catalog.kinds[c.kind].tipPerCup;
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

  /** 倒进小木桶 */
  discard(spot: Spot): { ok: boolean; events: DayEvent[] } {
    const events: DayEvent[] = [];
    const item = this.itemAt(spot);
    if (item === null) return { ok: false, events };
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
        if (c.phase !== 'waiting') continue;
        c.p = Math.max(c.p, Math.ceil(c.pMax / CUPS));
        this.reportCups(c, events);
      }
    }
    return events;
  }

  /** 让到店时钟停住（教学时用） */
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
      serve: [...this.serveSlots],
      customers,
      waitingToArrive: this.plan.customers.length - this.nextPlanned,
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
