// 游戏规则用到的类型（小克定）。规则见 docs/rules.md。
// 这里只有类型，没有会运行的代码，所以别的模块和测试用 `import type` 引用它。

/** 茶台上能泡的茶 */
export type TeaId = 'green' | 'red' | 'chrysanthemum';

/** 蒸笼里蒸的点心（docs/rules.md 3.6） */
export type SnackId = 'xiaolongbao' | 'osmanthus';

/** 能上给客人的东西：茶、点心，还有淋了蜜的桂花糕（第 3 天） */
export type ItemId = TeaId | SnackId | 'osmanthusHoney';

/** 客人的种类（第 1 天两种；第 4 天起有学生妹妹，一次点两样） */
export type CustomerKind = 'grandma' | 'worker' | 'student';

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
   * 开着时蒸笼蒸好的点心也自己走（docs/rules.md 3.6）。
   */
  autoToCounter?: boolean;
  /** 蒸笼（docs/rules.md 3.6），从左到右；不写就没有蒸笼 */
  steamers?: SteamerPlan[];
  /**
   * 一只蒸笼最多一次蒸几笼（不写是 1；小铺的「双层蒸笼」是 2）。空着时点一下只放一笼开始蒸，
   * 蒸着的时候再点一下多放一笼（docs/rules.md 3.6，v0.4.3）
   */
  steamLayers?: number;
  /** 门里能站几位等座位的客人（docs/rules.md 4.6；不写是 0：没有门口排队） */
  queueSpots?: number;
  /** 在门口等时耐心减得慢几倍（不写是 2；只能是 1、2、4） */
  queueSlowdown?: number;
  /**
   * 做好的茶和点心放多久会凉（毫秒，docs/rules.md 3.8）：凉了客人不要，只能倒掉。
   * 茶从泡好那一刻算；点心在蒸笼里一直是热的，从放到出餐台那一刻算（v0.4.5 起）。
   * 不写就不会凉（v2 的老规则）。2026-12-19 Fumi 试玩后加的：不能靠提前做好一大堆来过关
   */
  coolMs?: number;
  /** 柜台上有蜜罐（docs/rules.md 3.7，第 3 天起）：出餐台上的原味桂花糕可以淋上桂花蜜。不写就没有 */
  honey?: boolean;
  /**
   * 客人的满耐心是设定的百分之几（docs/rules.md 4.5、第 10 节；不写是 100）。
   * 小铺的「瓜子小碟」是 115：每位客人的满耐心 × 1.15（坐着、在门口排队都按它算）
   */
  patiencePct?: number;
  /** 每位付钱的客人另外多给几文小费（docs/rules.md 第 5、10 节；不写是 0）。小铺的装修：摆出来一件 +1 */
  tipBonus?: number;
  customers: PlannedCustomer[];
}

/** 一只蒸笼的设定 */
export interface SteamerPlan {
  /** 蒸什么 */
  item: SnackId;
  /** 蒸多久（毫秒） */
  cookMs: number;
}

/** 一样东西放在哪里（steam：那只蒸笼里最上面的一笼） */
export type Spot = { at: 'brew'; index: number } | { at: 'serve'; index: number } | { at: 'steam'; index: number };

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

export type SteamPhase = 'idle' | 'steaming' | 'ready';

export interface SteamSlot {
  phase: SteamPhase;
  /** 这只蒸笼蒸什么（一直不变） */
  item: SnackId;
  /** steaming：已经蒸了多久（毫秒） */
  elapsedMs: number;
  /** ready：什么时刻蒸好的（当天时间，毫秒） */
  readyAtMs: number;
  /** steaming：正在蒸几笼；ready：笼里还有几笼；idle 为 0 */
  count: number;
}

/** 一样做好的东西还热不热（docs/rules.md 3.8） */
export interface Heat {
  /** 还剩几成热：1 是刚做好，0 是凉了。这个位子不是做好的东西（空着、还在泡、还在蒸）、是蒸笼（蒸笼里的一直是热的，v0.4.5 起），或者这一天不会凉，是 1 */
  warmth: number;
  /** 凉了（客人不要，只能倒掉） */
  cold: boolean;
}

/** queueing：进门走到门口站好；queued：在门口等座位（docs/rules.md 4.6） */
export type CustomerPhase = 'queueing' | 'queued' | 'entering' | 'ordering' | 'waiting' | 'happy' | 'angry' | 'leaving' | 'gone';

export interface CustomerState {
  /** 当天第几位进门的客人，从 1 开始 */
  id: number;
  kind: CustomerKind;
  /** 坐几号座位；还在门口排队（没坐过）时是 null */
  seat: number | null;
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
  /** 蒸笼（没有蒸笼是空数组） */
  steam: SteamSlot[];
  /** 出餐台每格放的东西，空格为 null */
  serve: (ItemId | null)[];
  /** 做好的东西凉没凉（docs/rules.md 3.8）：每个位子一项，顺序和 brew、steam、serve 一样（蒸笼里的一直是热的，v0.4.5 起） */
  heat: { brew: Heat[]; steam: Heat[]; serve: Heat[] };
  /** 现在在店里的客人（包括走路中的；gone 的不在这里） */
  customers: CustomerState[];
  /** 到店表上还没进门的客人有几位（包括下面的 outside） */
  waitingToArrive: number;
  /** 到店时钟已经到了、还没进门的客人有几位（门口站满了、等着隔够 1000 毫秒、第 1 天等座位的都算；docs/rules.md 4.6）。画面现在不用它 */
  outside: number;
  money: { income: number; tips: number; comboBonus: number; total: number };
  combo: number;
  bestCombo: number;
  servedCount: number;
  angryCount: number;
}

export type ServeFailReason = 'empty' | 'notReady' | 'notWaiting' | 'cold' | 'notWanted';

/** 淋蜜不成的原因（docs/rules.md 3.7 的顺序） */
export type DrizzleFailReason = 'noHoney' | 'empty' | 'notOnCounter' | 'notPlain' | 'cold';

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
  | { type: 'customerGone'; id: number; seat: number | null }
  | { type: 'discarded'; from: Spot; item: ItemId }
  | { type: 'customerQueue'; id: number; kind: CustomerKind; walkMs: number }
  | { type: 'customerQueued'; id: number }
  | { type: 'customerSeat'; id: number; seat: number; walkMs: number }
  | { type: 'steamStart'; steamer: number; item: SnackId }
  | { type: 'steamBusy'; steamer: number }
  /** 双层蒸笼蒸着的时候又点了一下：多放一笼（count 是现在蒸着几笼），和下面那一笼一起蒸好 */
  | { type: 'steamAddLayer'; steamer: number; item: SnackId; count: number }
  | { type: 'steamReady'; steamer: number; item: SnackId; count: number }
  | { type: 'steamToCounter'; steamer: number; to: number; item: SnackId }
  | { type: 'steamCounterFull'; steamer: number }
  /** 做好的东西凉了（docs/rules.md 3.8）：at 是它这时候在哪里（茶台或出餐台；蒸笼里的不会凉，v0.4.5 起） */
  | { type: 'cooled'; at: Spot; item: ItemId }
  /** 出餐台第 slot 格的原味桂花糕淋上了蜜（docs/rules.md 3.7） */
  | { type: 'drizzled'; slot: number };

export type ServeResult =
  | { ok: true; events: DayEvent[] }
  | { ok: false; reason: ServeFailReason; events: DayEvent[] };

export type DrizzleResult =
  | { ok: true; events: DayEvent[] }
  | { ok: false; reason: DrizzleFailReason; events: DayEvent[] };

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
