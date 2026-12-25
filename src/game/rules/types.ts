// 游戏规则用到的类型（小克定）。规则见 docs/rules.md。
// 这里只有类型，没有会运行的代码，所以别的模块和测试用 `import type` 引用它。

/** 第一章能上给客人的东西：三种茶、两种点心，还有淋了蜜的桂花糕（第 3 天） */
export type Ch1ItemId = 'green' | 'red' | 'chrysanthemum' | 'xiaolongbao' | 'osmanthus' | 'osmanthusHoney';

/** 茶台上能泡的茶（熏豆茶是第二章的） */
export type TeaId = 'green' | 'red' | 'chrysanthemum' | 'smokedBean';

/** 蒸笼里蒸的点心（docs/rules.md 3.6；定胜糕是第二章的） */
export type SnackId = 'xiaolongbao' | 'osmanthus' | 'dingsheng';

/** 陶壶里煮的（docs/rules.md 12.2） */
export type PotItemId = 'gingerTea';

/** 案板上切的（docs/rules.md 12.3） */
export type BoardItemId = 'lotus';

/** 能上给客人的东西 */
export type ItemId = TeaId | SnackId | PotItemId | BoardItemId | 'osmanthusHoney' | 'lotusHoney';

/** 第一章的客人（第 1 天两种；第 4 天起有学生妹妹，一次点两样） */
export type Ch1Kind = 'grandma' | 'worker' | 'student';

/** 客人的种类。第二章：挑担大叔、画画姑娘、船伯 */
export type CustomerKind = Ch1Kind | 'porter' | 'painter' | 'boatman';

/** 一样东西的设定 */
export interface ItemInfo {
  name: string;
  /** 价钱（文） */
  price: number;
  /** 本来就是凉吃的，放多久都不会「凉了」（第二章的糖藕，docs/rules.md 12.3）；不写就会凉 */
  neverCools?: boolean;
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

/** 菜单和客人。第一章的（src/data/catalog.ts）没有第二章的东西；第二章用 src/data/ch2/catalog.ts，两章的都有 */
export interface Catalog {
  items: Record<Ch1ItemId, ItemInfo> & Partial<Record<ItemId, ItemInfo>>;
  kinds: Record<Ch1Kind, KindInfo> & Partial<Record<CustomerKind, KindInfo>>;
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
  /** 上齐以后坐着喝一会儿（plan.drinkMs），再续点这几样，最后一起付钱（画画姑娘，docs/rules.md 12.5） */
  then?: ItemId[];
  /** 等多久都不会生气走掉：耐心最少剩一个小茶杯（船伯，docs/rules.md 12.5） */
  staysCalm?: boolean;
  /**
   * 自己划船来的客人（船伯，docs/rules.md 12.12），只能写在到店表的最后一位：前面的船都走了，他的船才从桥洞出来，
   * 划 sailMs 毫秒靠岸，有空桌、檐下没人排队了他才进门；船一直停在埠头，到打烊。
   * restMs：前面那条船走了以后，至少隔多久他的船才出来（不写就是船的 gapMs），免得刚开走又回来
   */
  byBoat?: { sailMs: number; restMs?: number };
}

/** 泥炉上的陶壶（docs/rules.md 12.2） */
export interface PotPlan {
  item: PotItemId;
  /** 煮一壶多久（毫秒） */
  cookMs: number;
  /** 一壶几碗 */
  bowls: number;
}

/** 一趟船（docs/rules.md 12.4） */
export interface BoatTrip {
  /** 第几位客人（从 1 数）点了单、或者没点单就走了以后，挂出船牌 */
  afterGuest: number;
  /** 船牌：一块或两块，每块写着要哪几样（可以重复） */
  cards: ItemId[][];
  /** 船一直等着（教学用）：和轻松模式一样，靠岸以后不倒数 */
  waits?: boolean;
  /** 雾里的牌（docs/rules.md 12.10）：第 card 块牌挂出来时是空的，过 revealMs 毫秒（最晚靠岸那一刻）才写上要什么 */
  fog?: { card: number; revealMs: number };
}

/** 船的规矩（docs/rules.md 12.4） */
export interface BoatRules {
  /** 从挂牌到靠岸（毫秒） */
  approachMs: number;
  /** 靠岸以后等多久（毫秒） */
  dockMs: number;
  /** 上一趟走了以后，至少隔多久才挂下一趟（毫秒） */
  gapMs: number;
  /** 靠岸前装满给多少赏钱、靠岸后装满给多少（文） */
  earlyReward: number;
  lateReward: number;
  /** 一直等着的船（轻松模式、教学船）：客人都走光以后再等多久（毫秒） */
  graceMs: number;
  /** 靠岸以后这么久以内装满，也照 earlyReward 给（毫秒；不写是 0）。小铺的「埠头长凳」（docs/rules.md 12.11） */
  earlyDockMs?: number;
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
  /** 出餐台上的凉得慢几倍（不写是 1；只能是 1、2）。小铺的「棉罩子」是 2；茶盘上的茶不受影响（docs/rules.md 12.11） */
  counterCoolSlowdown?: number;
  /** 阿舟看火（小铺的升级，docs/rules.md 12.11）：蒸笼、陶壶空着 delayMs 毫秒以后，他自动续上。不写就没有。
   * backMs：船走以后他挥手、走回来要多久，这一段还不算在炉子边（不写是 0） */
  tend?: { delayMs: number; backMs?: number };
  /** 泥炉上的陶壶（第二章，docs/rules.md 12.2）；不写就没有 */
  pot?: PotPlan;
  /** 切糖藕的案板（第二章，docs/rules.md 12.3）；不写就没有 */
  board?: BoardPlan;
  /** 续点的客人（PlannedCustomer.then）坐着喝多久（毫秒，不写是 6000） */
  drinkMs?: number;
  /** 挑船（第二章，docs/rules.md 12.4）；不写就没有船 */
  boats?: { rules: BoatRules; trips: BoatTrip[] };
  customers: PlannedCustomer[];
}

/** 案板的设定（docs/rules.md 12.3） */
export interface BoardPlan {
  /** 切什么 */
  item: BoardItemId;
  /** 切一碟要多久（毫秒）。不写就是不用等、不限量，点一下就是一碟（试玩第 1 版的规则） */
  cutMs?: number;
}

/** 一只蒸笼的设定 */
export interface SteamerPlan {
  /** 蒸什么 */
  item: SnackId;
  /** 蒸多久（毫秒） */
  cookMs: number;
}

/** 一样东西放在哪里（steam：那只蒸笼里最上面的一笼；pot：陶壶里的一碗；board：案板上切好的一碟。后两样只有一个，index 总是 0） */
export type Spot =
  | { at: 'brew'; index: number }
  | { at: 'serve'; index: number }
  | { at: 'steam'; index: number }
  | { at: 'pot'; index: number }
  | { at: 'board'; index: number };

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

export interface PotState {
  phase: 'idle' | 'cooking' | 'ready';
  item: PotItemId;
  /** cooking：已经煮了多久（毫秒） */
  elapsedMs: number;
  /** ready：什么时刻煮好的（当天时间，毫秒） */
  readyAtMs: number;
  /** ready：壶里还有几碗；别的时候是 0 */
  bowls: number;
}

/** 案板（docs/rules.md 12.3）：一次切一碟，切好的放在案板上，拿走了才能再切 */
export interface BoardState {
  phase: 'idle' | 'cutting' | 'ready';
  item: BoardItemId;
  /** cutting：已经切了多久（毫秒） */
  elapsedMs: number;
  /** ready：什么时刻切好的（当天时间，毫秒） */
  readyAtMs: number;
}

/** 一块船牌（docs/rules.md 12.4） */
export interface BoatCard {
  items: ItemId[];
  /** 每一样装上了没有（和 items 一一对应） */
  loaded: boolean[];
  /** 雾里还没写出来（docs/rules.md 12.10）：这时 items、loaded 都是空的，也不能装。写出来以后就没有这两项了 */
  hidden?: true;
  /** 还有多久才写出来（毫秒） */
  revealLeftMs?: number;
}

/** 现在这一趟船（docs/rules.md 12.4） */
export interface BoatState {
  /** 第几趟，从 0 数 */
  trip: number;
  /** coming：正划过来；docked：靠岸了 */
  phase: 'coming' | 'docked';
  cards: BoatCard[];
  /** 接了哪一块（0 或 1）；还没接是 null */
  accepted: number | null;
  /** 装满了（靠岸前就装满时，船还要划到岸边才走） */
  full: boolean;
  /** 离靠岸还有多久、一共多久（毫秒） */
  approachLeftMs: number;
  approachMs: number;
  /** 靠岸后还等多久、一共等多久（毫秒） */
  dockLeftMs: number;
  dockMs: number;
  /**
   * 船一直等着（轻松模式或教学船）：画面不画「快走了」。客人都走光以后的最后 graceMs 里也还是 true，
   * 水线照样不缩，画面另外说一句（docs/rules.md 12.4）
   */
  waits: boolean;
}

/** 自己划船来的客人的那条船（docs/rules.md 12.12） */
export interface GuestBoatState {
  /** coming：正划过来；docked：停在埠头，一直停到打烊 */
  phase: 'coming' | 'docked';
  /** 他还在船上：划着的时候，还有靠了岸、等着有空桌的时候。进门（customerArrive）那一毫秒变成 false，画面照它换成空船 */
  aboard: boolean;
  /** 离靠岸还有多久、一共多久（毫秒） */
  leftMs: number;
  sailMs: number;
}

/** 一样做好的东西还热不热（docs/rules.md 3.8） */
export interface Heat {
  /** 还剩几成热：1 是刚做好，0 是凉了。这个位子不是做好的东西（空着、还在泡、还在蒸）、是蒸笼（蒸笼里的一直是热的，v0.4.5 起），或者这一天不会凉，是 1 */
  warmth: number;
  /** 凉了（客人不要，只能倒掉） */
  cold: boolean;
}

/** queueing：进门走到门口站好；queued：在门口等座位（docs/rules.md 4.6）；drinking：头几样上齐了，坐着喝，等会儿续点（12.5） */
export type CustomerPhase = 'queueing' | 'queued' | 'entering' | 'ordering' | 'waiting' | 'drinking' | 'happy' | 'angry' | 'leaving' | 'gone';

export interface CustomerState {
  /** 当天第几位进门的客人，从 1 开始 */
  id: number;
  kind: CustomerKind;
  /** 坐几号座位；还在门口排队（没坐过）时是 null */
  seat: number | null;
  /** 点了什么；续点的客人（12.5）续点以后，这里换成续点的那几样 */
  order: ItemId[];
  /** order 里已经上了的东西（按上的先后） */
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
  /** boatReward（船家的赏钱）只在有船的一天才有；船上装的东西的价钱算在 income 里 */
  money: { income: number; tips: number; comboBonus: number; total: number; boatReward?: number };
  /** 陶壶（没有陶壶的一天没有这一项） */
  pot?: PotState;
  /** 案板（没有案板的一天、切起来不用等的一天没有这一项） */
  board?: BoardState;
  /** 现在这一趟船；没有船在是 null（没有船的一天没有这一项） */
  boat?: BoatState | null;
  /** 阿舟在哪里（只有 plan.tend 的一天才有）：stove 在炉子边看火；boat 接了船，顾不上（docs/rules.md 12.11） */
  azhou?: 'stove' | 'boat';
  /** 船伯自己的船（只有到店表上有 byBoat 客人的一天才有）；还没来是 null（docs/rules.md 12.12） */
  guestBoat?: GuestBoatState | null;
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
  /** auto：阿舟放的，不是玩家点的（docs/rules.md 12.11；steamAddLayer、potStart 也一样）。玩家点的没有这一项 */
  | { type: 'steamStart'; steamer: number; item: SnackId; auto?: true }
  | { type: 'steamBusy'; steamer: number }
  /** 双层蒸笼蒸着的时候又点了一下：多放一笼（count 是现在蒸着几笼），和下面那一笼一起蒸好 */
  | { type: 'steamAddLayer'; steamer: number; item: SnackId; count: number; auto?: true }
  | { type: 'steamReady'; steamer: number; item: SnackId; count: number }
  | { type: 'steamToCounter'; steamer: number; to: number; item: SnackId }
  | { type: 'steamCounterFull'; steamer: number }
  /** 做好的东西凉了（docs/rules.md 3.8）：at 是它这时候在哪里（茶台或出餐台；蒸笼里的不会凉，v0.4.5 起） */
  | { type: 'cooled'; at: Spot; item: ItemId }
  /** 出餐台第 slot 格的原味桂花糕淋上了蜜（docs/rules.md 3.7） */
  | { type: 'drizzled'; slot: number; item?: 'osmanthusHoney' | 'lotusHoney' }
  // ---- 第二章（docs/rules.md 第 12 节）----
  | { type: 'potStart'; item: PotItemId; auto?: true }
  | { type: 'potBusy' }
  | { type: 'potReady'; item: PotItemId; bowls: number }
  /** 倒了一碗到出餐台第 to 格，壶里还剩 left 碗 */
  | { type: 'potToCounter'; to: number; item: PotItemId; left: number }
  | { type: 'potCounterFull' }
  /** 开始切一碟；还在切时又点了；切好了（只有写了 cutMs 的一天才有这三种） */
  | { type: 'boardStart'; item: BoardItemId }
  | { type: 'boardBusy' }
  | { type: 'boardReady'; item: BoardItemId }
  | { type: 'boardToCounter'; to: number; item: BoardItemId }
  | { type: 'boardCounterFull' }
  /** 头几样上齐了，坐着喝 ms 毫秒，等会儿续点 */
  | { type: 'drinking'; id: number; ms: number }
  /** 喝完了，续点这几样 */
  | { type: 'orderMore'; id: number; order: ItemId[] }
  /** 挂出船牌。hidden：雾里还没写出来的是第几块（那一块的 cards 是空的）；没有雾就没有这一项 */
  | { type: 'boatsShown'; trip: number; cards: ItemId[][]; hidden?: number }
  /** 船近了，船家喊了一声：第 card 块牌写出来了（docs/rules.md 12.10） */
  | { type: 'boatRevealed'; trip: number; card: number; items: ItemId[] }
  /** 装进了第一样：接下了第 card 块牌（另一条船走了） */
  | { type: 'boatAccepted'; trip: number; card: number }
  /** 装上了一样：slot 是牌上第几样 */
  | { type: 'boatLoaded'; trip: number; card: number; slot: number; item: ItemId; from: Spot; full: boolean }
  | { type: 'boatNotWanted'; trip: number; card: number; item: ItemId }
  /** 装满了：price 是东西的价钱，reward 是赏钱，early：靠岸前装满的 */
  | { type: 'boatPaid'; trip: number; card: number; price: number; reward: number; early: boolean; comboBonus: number; combo: number }
  | { type: 'boatDocked'; trip: number }
  /** 这一趟走了。full：装满了；partial：接了没装满（price 是装上的那几样的钱，可能是 0）；skipped：没接 */
  | { type: 'boatsLeft'; trip: number; card: number | null; how: 'full' | 'partial' | 'skipped'; price: number }
  /** 船伯自己的船从桥洞出来了，划 ms 毫秒靠岸；靠岸了，有空桌他就进门（customerArrive），没有就坐在船里等（docs/rules.md 12.12） */
  | { type: 'guestBoatComing'; ms: number }
  | { type: 'guestBoatDocked' };

export type ServeResult =
  | { ok: true; events: DayEvent[] }
  | { ok: false; reason: ServeFailReason; events: DayEvent[] };

/**
 * 装船不成的原因（docs/rules.md 12.4 的顺序）。otherBoat：已经接了另一条；foggy：这块牌还没写出来（12.10）
 */
export type LoadFailReason = 'empty' | 'notReady' | 'noBoat' | 'otherBoat' | 'foggy' | 'cold' | 'notWanted';

export type LoadResult =
  | { ok: true; events: DayEvent[] }
  | { ok: false; reason: LoadFailReason; events: DayEvent[] };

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
  /** 有船的一天才有：赏钱一共多少、装满了几趟、一共来了几趟 */
  boats?: { reward: number; full: number; trips: number };
}

export interface DaySimOptions {
  relaxed: boolean;
  /** 不传就用 src/data/catalog.ts 里的正式设定 */
  catalog?: Catalog;
}
