// 游戏规则用到的类型（小克定）。规则见 docs/rules.md。
// 这里只有类型，没有会运行的代码，所以别的模块和测试用 `import type` 引用它。

/** 茶台上能泡的茶 */
export type TeaId = 'green' | 'red' | 'chrysanthemum';

/** 能上给客人的东西（第 1 天只有茶；以后加点心） */
export type ItemId = TeaId;

/** 客人的种类（第 1 天两种） */
export type CustomerKind = 'grandma' | 'worker';

/** 一样东西的设定 */
export interface ItemInfo {
  name: string;
  /** 价钱（文） */
  price: number;
}

/** 一种客人的设定（docs/rules.md 4.1） */
export interface KindInfo {
  name: string;
  /** 满耐心（毫秒，普通模式下从满到 0 要这么久） */
  patienceMs: number;
  /** 上齐时每剩一个茶杯给多少小费（文） */
  tipPerCup: number;
  /** 走进来的基准时间（毫秒），实际时间还要乘座位的远近（docs/rules.md 4.2） */
  walkBaseMs: number;
}

export interface Catalog {
  items: Record<ItemId, ItemInfo>;
  kinds: Record<CustomerKind, KindInfo>;
}

/** 到店表上的一位客人 */
export interface PlannedCustomer {
  kind: CustomerKind;
  /** 到店时刻（到店时钟，毫秒） */
  atMs: number;
  /** 点什么（一样或几样） */
  order: ItemId[];
  /** 教学用：耐心不减 */
  tutorial?: boolean;
}

/** 一天的设定 */
export interface DayPlan {
  day: number;
  /** 一星、二星、三星的目标（文） */
  targets: [number, number, number];
  seats: number;
  /** 进门挑座位的顺序（座位编号） */
  seatPreference: number[];
  /** 每个座位离门有多远（0～1，越大越远，走得越久） */
  seatDepth: number[];
  brewSpots: number;
  serveSlots: number;
  brewMs: number;
  /**
   * 泡好的茶自己走到出餐台（以后的升级「小伙计」）。不写或 false：泡好的茶留在茶盘上，
   * 玩家点一下（moveToCounter）才放到出餐台。2026-12-11 Fumi 试玩后定的：前期要玩家自己动手。
   */
  autoToCounter?: boolean;
  customers: PlannedCustomer[];
}

/** 一样东西放在哪里 */
export type Spot = { at: 'brew'; index: number } | { at: 'serve'; index: number };

export type BrewPhase = 'empty' | 'leaves' | 'brewing' | 'ready';

export interface BrewSlot {
  phase: BrewPhase;
  /** 放的是什么茶；empty 时为 null */
  tea: TeaId | null;
  /** brewing：已经泡了多久（毫秒） */
  elapsedMs: number;
  /** ready：什么时刻泡好的（当天时间，毫秒）；自己走到出餐台时用来决定谁先走 */
  readyAtMs: number;
}

export type CustomerPhase = 'entering' | 'ordering' | 'waiting' | 'happy' | 'angry' | 'leaving' | 'gone';

export interface CustomerState {
  /** 当天第几位进门的客人，从 1 开始 */
  id: number;
  kind: CustomerKind;
  /** 坐几号座位 */
  seat: number;
  order: ItemId[];
  /** 已经上了的东西（按上的先后） */
  served: ItemId[];
  phase: CustomerPhase;
  /** 这个状态还剩多久结束（毫秒）；waiting 没有固定时长，为 0 */
  phaseLeftMs: number;
  /** 这个状态一共多长（毫秒），画面做动画用；waiting 为 0 */
  phaseTotalMs: number;
  /** 现在显示几个茶杯（0～5） */
  cups: number;
  /** 剩下的耐心占满耐心的多少（0～1），画面用 */
  patience: number;
  /** 教学用的客人（耐心不减） */
  tutorial: boolean;
}

export interface DayState {
  /** 当天过了多久（毫秒，只算营业中） */
  nowMs: number;
  /** 到店时钟（毫秒） */
  arrivalClockMs: number;
  relaxed: boolean;
  brew: BrewSlot[];
  /** 出餐台每格放的东西，空格为 null */
  serve: (ItemId | null)[];
  /** 现在在店里的客人（包括走路中的；gone 的不在这里） */
  customers: CustomerState[];
  /** 到店表上还没进门的客人有几位 */
  waitingToArrive: number;
  money: { income: number; tips: number; comboBonus: number; total: number };
  combo: number;
  bestCombo: number;
  servedCount: number;
  angryCount: number;
}

export type ServeFailReason = 'empty' | 'notReady' | 'notWaiting' | 'notWanted';

export type DayEvent =
  | { type: 'customerArrive'; id: number; kind: CustomerKind; seat: number; walkMs: number }
  | { type: 'customerSeated'; id: number }
  | { type: 'orderShown'; id: number; order: ItemId[] }
  | { type: 'patience'; id: number; cups: number }
  | { type: 'impatient'; id: number }
  | { type: 'angry'; id: number }
  | { type: 'leavesAdded'; slot: number; tea: TeaId }
  | { type: 'brewFull'; tea: TeaId }
  | { type: 'kettlePour'; slots: number[] }
  | { type: 'kettleIdle' }
  | { type: 'teaReady'; slot: number; tea: TeaId }
  | { type: 'toCounter'; from: number; to: number; item: ItemId }
  | { type: 'counterFull'; slot: number }
  | { type: 'served'; id: number; item: ItemId; from: Spot; complete: boolean }
  | { type: 'notWanted'; id: number; item: ItemId }
  | { type: 'paid'; id: number; price: number; tip: number; comboBonus: number; combo: number; cups: number }
  | { type: 'comboBreak'; was: number }
  | { type: 'customerLeave'; id: number; angry: boolean; walkMs: number }
  | { type: 'customerGone'; id: number; seat: number }
  | { type: 'discarded'; from: Spot; item: ItemId };

export type ServeResult =
  | { ok: true; events: DayEvent[] }
  | { ok: false; reason: ServeFailReason; events: DayEvent[] };

export interface DayResult {
  day: number;
  income: number;
  tips: number;
  comboBonus: number;
  total: number;
  stars: 0 | 1 | 2 | 3;
  servedCount: number;
  angryCount: number;
  bestCombo: number;
  relaxed: boolean;
}

export interface DaySimOptions {
  relaxed: boolean;
  /** 不传就用 src/data/catalog.ts 里的正式设定 */
  catalog?: Catalog;
}
