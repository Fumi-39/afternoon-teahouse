// 浏览器里「只靠手指」玩营业画面的机器人（e2e/fullgame.spec.ts 用）。
//
// 做法：每一步先从 window.__game 读出营业画面现在的样子（DaySim 的状态、柜台和座位在画面上的位置、手上拿着什么、
// 教学走到哪一步、有没有弹窗），在这边（Node 里）决定下一下点哪里，再用 page.touchscreen.tap 像手指一样点下去，
// 等一小会儿再看。只读不改：不调 sim 的方法、不调 scene.start、不点调试版的「打烊」；能点的只有画面上的东西。
// 决定点什么的思路参考 tests/rules/robot.ts（规则层的机器人），但改成「算出该点画面哪里」。
import type { Page } from '@playwright/test';
import type { CustomerState, DayState, ItemId, Spot, TeaId } from '../src/game/rules/types';
import { findButton, tapGame } from './helpers';

/** 柜台上沿（src/scenes/day/dayLayout.ts 的 COUNTER_TOP）：点柜台要点在它下面，点桌子要点在它上面 */
const COUNTER_TOP = 585;
const TEAS: TeaId[] = ['green', 'red', 'chrysanthemum'];

// ---------------- 读画面 ----------------

/** 营业画面的位置（设计单位，DayLayout 里用得到的那几样） */
export interface DayLayoutLite {
  W: number;
  H: number;
  s: number;
  baseY: number;
  canisterX: number[];
  kettleX: number;
  brewX: number[];
  serveX: number[];
  steamerX: number[];
  honeyX: number | null;
  bucketX: number;
  seatX: number[];
  tableTop: number;
  tableBottom: number;
}

/** 这一天实际的设定（小铺买的东西算进去以后） */
export interface PlanLite {
  day: number;
  targets: [number, number, number];
  brewMs: number;
  steamers: { item: 'xiaolongbao' | 'osmanthus'; cookMs: number }[];
  steamLayers: number;
  honey: boolean;
  patiencePct: number;
  tipBonus: number;
  customers: number;
}

/** 营业画面此刻的样子 */
export interface DaySnap {
  stage: 'intro' | 'business' | 'closing' | 'results';
  modal: string | null;
  tut: string | null;
  tutBrew: number;
  tutServe: number;
  tutCustomer: number;
  speed: number;
  selected: Spot | null;
  potHeld: boolean;
  plan: PlanLite;
  st: DayState;
  L: DayLayoutLite;
  /** 柜台上水壶用的是哪张图（买了长嘴铜壶是 kettle_brass） */
  kettleTexture: string;
  /** 画面上现在有没有指路的小手 */
  handVisible: boolean;
}

/** 读营业画面（营业画面没开着就是 null） */
export async function readDay(page: Page): Promise<DaySnap | null> {
  return page.evaluate(() => {
    type Obj = Record<string, unknown>;
    const g = (window as unknown as { __game?: { scene: { isActive(k: string): boolean; getScene(k: string): unknown } } }).__game;
    if (!g || !g.scene.isActive('Day')) return null;
    const s = g.scene.getScene('Day') as Obj;
    const sim = s.sim as { state: DayState } | undefined;
    const plan = s.plan as Obj | undefined;
    const L = s.L as Obj | undefined;
    if (!sim || !plan || !L) return null;
    const counter = s.counter as { kettle: { texture: { key: string } } };
    const pointer = s.pointer as { hand?: { visible: boolean } } | undefined;
    const steamers = (plan.steamers as { item: 'xiaolongbao' | 'osmanthus'; cookMs: number }[] | undefined) ?? [];
    const snap = {
      stage: s.stage,
      modal: s.modal ?? null,
      tut: s.tut ?? null,
      tutBrew: s.tutBrew,
      tutServe: s.tutServe,
      tutCustomer: s.tutCustomer,
      speed: s.speed,
      selected: s.selected ?? null,
      potHeld: s.potHeld === true,
      plan: {
        day: plan.day,
        targets: plan.targets,
        brewMs: plan.brewMs,
        steamers,
        steamLayers: (plan.steamLayers as number | undefined) ?? 1,
        honey: plan.honey === true,
        patiencePct: (plan.patiencePct as number | undefined) ?? 100,
        tipBonus: (plan.tipBonus as number | undefined) ?? 0,
        customers: (plan.customers as unknown[]).length,
      },
      st: sim.state,
      L: {
        W: L.W,
        H: L.H,
        s: L.s,
        baseY: L.baseY,
        canisterX: L.canisterX,
        kettleX: L.kettleX,
        brewX: L.brewX,
        serveX: L.serveX,
        steamerX: L.steamerX,
        honeyX: L.honeyX,
        bucketX: L.bucketX,
        seatX: L.seatX,
        tableTop: L.tableTop,
        tableBottom: L.tableBottom,
      },
      kettleTexture: counter.kettle.texture.key,
      handVisible: pointer?.hand?.visible === true,
    };
    // 只要能存成 JSON 的部分（Infinity 之类的不会出现在这里）
    return JSON.parse(JSON.stringify(snap)) as DaySnap;
  });
}

// ---------------- 决定点哪里 ----------------

/** 要点的东西 */
export type TapTarget =
  | { at: 'canister'; tea: TeaId }
  | { at: 'kettle' }
  | { at: 'brew'; index: number }
  | { at: 'serve'; index: number }
  | { at: 'steamer'; index: number }
  | { at: 'honey' }
  | { at: 'bucket' }
  | { at: 'seat'; seat: number };

export type Decision = { kind: 'tap'; target: TapTarget; why: string } | { kind: 'wait'; why: string };

/** 做的时候算哪一样：淋蜜的桂花糕是原味的淋上蜜 */
function base(item: ItemId): ItemId {
  return item === 'osmanthusHoney' ? 'osmanthus' : item;
}

function isTea(item: ItemId): item is TeaId {
  return (TEAS as string[]).includes(item);
}

/** 这位客人还没上的东西 */
export function missing(c: CustomerState): ItemId[] {
  const left = [...c.order];
  for (const done of c.served) {
    const k = left.indexOf(done);
    if (k >= 0) left.splice(k, 1);
  }
  return left;
}

/** 这一格里是什么（和 DayScene.itemAt 一样） */
function itemAt(st: DayState, spot: Spot): ItemId | null {
  if (spot.at === 'serve') return st.serve[spot.index] ?? null;
  if (spot.at === 'steam') {
    const m = st.steam[spot.index];
    return m && m.phase !== 'idle' ? m.item : null;
  }
  const b = st.brew[spot.index];
  return b && b.phase !== 'empty' ? b.tea : null;
}

function isCold(st: DayState, spot: Spot): boolean {
  const list = spot.at === 'brew' ? st.heat.brew : spot.at === 'steam' ? st.heat.steam : st.heat.serve;
  return list[spot.index]?.cold === true;
}

/** 手上拿的这一样能直接端吗（茶要泡好、蒸笼要蒸好、不凉） */
function servable(st: DayState, spot: Spot): boolean {
  if (spot.at === 'brew' && st.brew[spot.index]?.phase !== 'ready') return false;
  if (spot.at === 'steam' && st.steam[spot.index]?.phase !== 'ready') return false;
  return itemAt(st, spot) !== null && !isCold(st, spot);
}

const tap = (target: TapTarget, why: string): Decision => ({ kind: 'tap', target, why });
const wait = (why: string): Decision => ({ kind: 'wait', why });

/**
 * 看一眼，决定下一下点哪里（一次只点一下）。只看画面上看得到的：坐下点了单的客人要什么、柜台上有什么、手上拿着什么。
 * 顺序：教学 → 手上拿着蜜罐 → 手上拿着东西（凉了倒掉、有人要就端过去、要淋蜜就点蜜罐）→ 现成的拿起来 →
 * 凉了的拿起来（下一下倒掉）→ 蒸笼 → 泡茶 → 冲水
 */
export function decide(s: DaySnap): Decision {
  if (s.stage !== 'business') return wait(`还没营业（${s.stage}）`);
  if (s.modal) return wait(`弹窗：${s.modal}`);
  const st = s.st;
  // 坐着等上菜的客人，耐心少的先顾
  const waiting = st.customers.filter((c) => c.phase === 'waiting' && c.seat !== null).sort((a, b) => a.patience - b.patience);
  const wants = (item: ItemId) => waiting.find((c) => missing(c).includes(item));
  const wantsHoney = waiting.some((c) => missing(c).includes('osmanthusHoney'));

  // ---- 第 1 天第一次玩：只能点教学指着的东西 ----
  if (s.tut) {
    switch (s.tut) {
      case 'canister':
        return tap({ at: 'canister', tea: 'green' }, '教学：点绿茶罐');
      case 'kettle':
        return tap({ at: 'kettle' }, '教学：点水壶');
      case 'place':
        return tap({ at: 'brew', index: s.tutBrew }, '教学：泡好的茶放到出餐台');
      case 'pick':
        return tap({ at: 'serve', index: s.tutServe }, '教学：拿起出餐台上的茶');
      case 'give': {
        const c = st.customers.find((x) => x.id === s.tutCustomer);
        if (c?.seat == null) return wait('教学：等客人坐下');
        return tap({ at: 'seat', seat: c.seat }, '教学：端给奶奶');
      }
      default:
        return wait(`教学：${s.tut}`);
    }
  }

  // ---- 拿着蜜罐：有热的原味桂花糕、有人要淋蜜的就淋；不然放下 ----
  if (s.potHeld) {
    const i = st.serve.findIndex((x, k) => x === 'osmanthus' && !st.heat.serve[k].cold);
    if (i >= 0 && wantsHoney) return tap({ at: 'serve', index: i }, '拿着蜜罐淋桂花糕');
    return tap({ at: 'honey' }, '放下蜜罐');
  }

  // ---- 手上拿着东西 ----
  const sel = s.selected;
  if (sel) {
    const item = itemAt(st, sel);
    if (item !== null && isCold(st, sel)) return tap({ at: 'bucket' }, `倒掉凉了的${item}`);
    if (item !== null && servable(st, sel)) {
      const c = wants(item);
      if (c && c.seat !== null) return tap({ at: 'seat', seat: c.seat }, `把${item}端给 ${c.id} 号客人`);
      if (item === 'osmanthus' && sel.at === 'serve' && wantsHoney) return tap({ at: 'honey' }, '给拿着的桂花糕淋蜜');
    }
  }

  const serveFree = st.serve.includes(null);
  const selIs = (spot: Spot) => sel !== null && sel.at === spot.at && sel.index === spot.index;

  // ---- 现成的：拿起来（出餐台上的）、放到出餐台（泡好的、蒸好的） ----
  for (const c of waiting) {
    for (const item of missing(c)) {
      const s1 = st.serve.findIndex((x, k) => x === item && !st.heat.serve[k].cold);
      if (s1 >= 0 && !selIs({ at: 'serve', index: s1 })) return tap({ at: 'serve', index: s1 }, `拿起出餐台上的${item}（${c.id} 号要）`);
      const b = st.brew.findIndex((x, k) => x.phase === 'ready' && x.tea === item && !st.heat.brew[k].cold);
      if (b >= 0 && !selIs({ at: 'brew', index: b })) return tap({ at: 'brew', index: b }, `泡好的${item}放到出餐台（满了就拿起来）`);
      if (item === 'osmanthusHoney') {
        const p = st.serve.findIndex((x, k) => x === 'osmanthus' && !st.heat.serve[k].cold);
        if (p >= 0 && !selIs({ at: 'serve', index: p })) return tap({ at: 'serve', index: p }, `拿起原味桂花糕去淋蜜（${c.id} 号要）`);
      }
      const m = st.steam.findIndex((x) => x.phase === 'ready' && x.item === base(item));
      if (m >= 0) {
        // 出餐台有空：点一下放过去；满了：拿起来直接端（要淋蜜的得先放到出餐台，等出餐台空出来）
        if (serveFree) return tap({ at: 'steamer', index: m }, `蒸好的${base(item)}放到出餐台（${c.id} 号要）`);
        if (item !== 'osmanthusHoney' && !selIs({ at: 'steam', index: m })) return tap({ at: 'steamer', index: m }, `出餐台满了，直接拿起蒸好的${item}`);
      }
    }
  }

  // ---- 凉了的：拿起来，下一下倒掉 ----
  const coldBrew = st.heat.brew.findIndex((h) => h.cold);
  if (coldBrew >= 0) return tap({ at: 'brew', index: coldBrew }, '拿起凉了的茶');
  const coldServe = st.heat.serve.findIndex((h, k) => h.cold && st.serve[k] !== null);
  if (coldServe >= 0) return tap({ at: 'serve', index: coldServe }, '拿起出餐台上凉了的');

  // ---- 还缺多少：客人要的 − 已经有的（做好的、正在做的都算；凉了的不算） ----
  const demand = new Map<ItemId, number>();
  for (const c of waiting) for (const it of missing(c)) demand.set(base(it), (demand.get(base(it)) ?? 0) + 1);
  const supply = new Map<ItemId, number>();
  const add = (it: ItemId, n = 1) => supply.set(base(it), (supply.get(base(it)) ?? 0) + n);
  st.serve.forEach((it, k) => {
    if (it && !st.heat.serve[k].cold) add(it);
  });
  st.brew.forEach((b, k) => {
    if (b.tea && !st.heat.brew[k].cold) add(b.tea);
  });
  for (const m of st.steam) if (m.phase !== 'idle') add(m.item, m.count);
  const short = (it: ItemId) => (demand.get(it) ?? 0) - (supply.get(it) ?? 0);

  // ---- 蒸笼最慢，先蒸上（蒸笼里的不会凉：空着就先蒸一笼备着）；双层蒸笼蒸着时还缺就再放一笼 ----
  for (let i = 0; i < st.steam.length; i++) {
    const m = st.steam[i];
    if (m.phase === 'idle' && (short(m.item) > 0 || (supply.get(m.item) ?? 0) === 0)) return tap({ at: 'steamer', index: i }, `蒸上${m.item}`);
    if (m.phase === 'steaming' && m.count < s.plan.steamLayers && short(m.item) > 0) return tap({ at: 'steamer', index: i }, `再放一笼${m.item}`);
  }

  const brewFree = st.brew.some((b) => b.phase === 'empty');
  const teaShort = TEAS.some((t) => short(t) > 0);

  // ---- 茶盘满了还要泡别的：泡好的放到出餐台，空出位子 ----
  if (!brewFree && teaShort && serveFree) {
    const i = st.brew.findIndex((b, k) => b.phase === 'ready' && !st.heat.brew[k].cold);
    if (i >= 0) return tap({ at: 'brew', index: i }, '茶盘满了，泡好的先放到出餐台');
  }

  // ---- 缺的茶：放茶叶 ----
  if (brewFree) {
    for (const c of waiting) {
      for (const it of missing(c)) {
        if (isTea(it) && short(it) > 0) return tap({ at: 'canister', tea: it }, `放${it}茶叶（${c.id} 号要）`);
      }
    }
  }

  // ---- 放了茶叶就冲水 ----
  if (st.brew.some((b) => b.phase === 'leaves')) return tap({ at: 'kettle' }, '冲水');

  return wait('没什么可做');
}

/** 要点的东西在画面上的位置（设计单位）：柜台上的点在东西底下一点（柜台上沿以下），座位点在茶桌上 */
export function pointFor(t: TapTarget, L: DayLayoutLite): { x: number; y: number } {
  const y = L.baseY - 24;
  switch (t.at) {
    case 'canister':
      return { x: L.canisterX[TEAS.indexOf(t.tea)], y };
    case 'kettle':
      return { x: L.kettleX, y };
    case 'brew':
      return { x: L.brewX[t.index], y };
    case 'serve':
      return { x: L.serveX[t.index], y };
    case 'steamer':
      return { x: L.steamerX[t.index], y };
    case 'honey':
      if (L.honeyX === null) throw new Error('这一天柜台上没有蜜罐');
      return { x: L.honeyX, y };
    case 'bucket':
      return { x: L.bucketX, y };
    case 'seat':
      // 茶桌的上半截（桌面往下一点）：在柜台上沿以上，又在进度圈、客人气泡下面
      return { x: L.seatX[t.seat], y: L.tableTop + (L.tableBottom - L.tableTop) * 0.4 };
  }
}

/** 一样要点的东西的简称（统计用） */
function targetKey(t: TapTarget): string {
  switch (t.at) {
    case 'canister':
      return `canister:${t.tea}`;
    case 'brew':
    case 'serve':
    case 'steamer':
      return `${t.at}:${t.index}`;
    case 'seat':
      return `seat:${t.seat}`;
    default:
      return t.at;
  }
}

/**
 * 检查机器人算的点是不是正好落在游戏自己认的那一样上（CounterView.hitTest，只是查一下，不改任何东西）。
 * 每一天开门时查一次：排法变了、机器人点歪了，马上能看出来。返回对不上的那几样（空数组：都对）
 */
export async function checkTapPoints(page: Page, s: DaySnap): Promise<string[]> {
  const targets: TapTarget[] = [
    ...TEAS.map((tea): TapTarget => ({ at: 'canister', tea })),
    { at: 'kettle' },
    ...s.L.brewX.map((_, index): TapTarget => ({ at: 'brew', index })),
    ...s.L.serveX.map((_, index): TapTarget => ({ at: 'serve', index })),
    ...s.L.steamerX.map((_, index): TapTarget => ({ at: 'steamer', index })),
    ...(s.L.honeyX !== null ? [{ at: 'honey' } as TapTarget] : []),
    { at: 'bucket' },
  ];
  const probes = targets.map((t) => ({ key: targetKey(t), ...pointFor(t, s.L) }));
  const seatYs = s.L.seatX.map((_, seat) => pointFor({ at: 'seat', seat }, s.L).y);
  const got = await page.evaluate(
    ({ probes, seatYs, top }) => {
      type Hit = { type: string; tea?: string; index?: number } | null;
      const g = (window as unknown as { __game: { scene: { getScene(k: string): unknown } } }).__game;
      const scene = g.scene.getScene('Day') as { counter: { hitTest(x: number, y: number): Hit } };
      const name = (h: Hit) => (h === null ? 'null' : h.type === 'canister' ? `canister:${h.tea}` : h.index !== undefined ? `${h.type}:${h.index}` : h.type);
      return {
        counter: probes.map((p) => ({ key: p.key, hit: name(scene.counter.hitTest(p.x, p.y)), below: p.y >= top })),
        seatsAbove: seatYs.every((y) => y < top),
      };
    },
    { probes, seatYs, top: COUNTER_TOP },
  );
  const bad = got.counter.filter((c) => c.hit !== c.key || !c.below).map((c) => `${c.key} 点到了 ${c.hit}`);
  if (!got.seatsAbove) bad.push('点茶桌的位置不在柜台上沿以上');
  return bad;
}

// ---------------- 一天营业 ----------------

export interface DayRun {
  day: number;
  total: number;
  /** 规则算的账：茶钱、小费、连击奖励（加起来是 total），结算单上每一行要和它一样 */
  income: number;
  tips: number;
  comboBonus: number;
  stars: number;
  servedCount: number;
  angryCount: number;
  bestCombo: number;
  customers: number;
  /** 点了几下（营业中的，不算对话、按钮） */
  taps: number;
  /** 每种东西点了几下 */
  tapsBy: Record<string, number>;
  /** 从开门对话到结算单出来，真实时间（毫秒） */
  realMs: number;
  /** 营业时间（游戏里的，毫秒） */
  gameMs: number;
  /** 营业中出现过的弹窗（暂停之类，正常应该只有教学说明） */
  modals: string[];
  /** 奇怪的地方（点了没反应之类） */
  notes: string[];
  /** 试过的「教学没指着的东西点了没用」（probeTutorial 时：'canister'、'give'） */
  tutProbes: string[];
}

export interface PlayOptions {
  /** 点「×1」切到 ×4 快进 */
  fast: boolean;
  /**
   * 第 1 天手把手教学时，试一下教学没指着的东西点了没反应（DayScene.tutAllows）：
   * 教「点绿茶罐」时点菊花罐，茶盘上不能多出茶叶；教「端给奶奶」时点小木桶，手上那杯茶不能被倒掉
   */
  probeTutorial?: boolean;
  /** 营业中截图存到这里（客人招待了 3 位时截一张） */
  businessShot?: string;
  /** 一天最多玩多久（真实时间，毫秒） */
  limitMs?: number;
}

const sleep = (page: Page, ms: number) => page.waitForTimeout(ms);

/** 状态的「指纹」：点了一下以后这个变了，说明点到了 */
function signature(s: DaySnap): string {
  const st = s.st;
  return JSON.stringify([
    st.money.total,
    st.servedCount,
    st.brew.map((b) => `${b.phase}:${b.tea}`),
    st.serve,
    st.steam.map((m) => `${m.phase}:${m.count}`),
    s.selected,
    s.potHeld,
    s.tut,
    st.customers.map((c) => `${c.id}:${c.phase}:${c.served.length}`),
  ]);
}

/**
 * 从营业画面刚打开（开门前的小对话、今天的目标）一直玩到结算单出来。
 * 只用手指点：对话点一下继续、「开门营业」、教学说明的按钮、（可选）「×1」快进、柜台和客人。
 */
export async function playDay(page: Page, day: number, opts: PlayOptions): Promise<DayRun> {
  const t0 = Date.now();
  const limit = opts.limitMs ?? 300_000;
  let taps = 0;
  const tapsBy: Record<string, number> = {};
  const modals: string[] = [];
  const notes: string[] = [];
  let checked = false;
  let shot = false;
  let speedTaps = 0;
  const tutProbes: string[] = [];
  // 同一个决定、状态一点没变，连着点了几次（点了没反应）
  let same = 0;
  let lastKey = '';
  let lastSig = '';
  for (;;) {
    if (Date.now() - t0 > limit) throw new Error(`第 ${day} 天玩了 ${Math.round((Date.now() - t0) / 1000)} 秒还没打烊`);
    const s = await readDay(page);
    if (!s) throw new Error(`第 ${day} 天：营业画面不见了`);
    if (s.plan.day !== day) throw new Error(`应该是第 ${day} 天，画面上是第 ${s.plan.day} 天`);
    if (s.stage === 'results') {
      return {
        day,
        total: s.st.money.total,
        income: s.st.money.income,
        tips: s.st.money.tips,
        comboBonus: s.st.money.comboBonus,
        stars: starsFor(s.st.money.total, s.plan.targets),
        servedCount: s.st.servedCount,
        angryCount: s.st.angryCount,
        bestCombo: s.st.bestCombo,
        customers: s.plan.customers,
        taps,
        tapsBy,
        realMs: Date.now() - t0,
        gameMs: s.st.nowMs,
        modals,
        notes,
        tutProbes,
      };
    }
    if (s.stage === 'intro') {
      if (s.modal === 'story') {
        // 开门前的小对话：点一下继续（字还在出来时点一下是整句显示）
        await tapGame(page, s.L.W / 2, s.L.H / 2);
        await sleep(page, 220);
      } else if (s.modal === 'open') {
        const b = await findButton(page, 'Day', /^开门营业$/);
        if (b) await tapGame(page, b.x, b.y);
        await sleep(page, 300);
      } else {
        await sleep(page, 150);
      }
      continue;
    }
    if (s.stage === 'closing') {
      await sleep(page, 200);
      continue;
    }
    // ---- 营业中 ----
    if (s.modal) {
      if (!modals.includes(s.modal)) modals.push(s.modal);
      if (s.modal === 'tut') {
        // 第 1 天教完以后的三段说明：「好的」「好的」「开门迎客」
        const b = await findButton(page, 'Day', /^(好的|开门迎客)$/);
        if (b) await tapGame(page, b.x, b.y);
        await sleep(page, 300);
      } else if (s.modal === 'pause') {
        notes.push('营业中弹出了「休息一下」（自动暂停），点了「继续营业」');
        const b = await findButton(page, 'Day', /^继续营业$/);
        if (b) await tapGame(page, b.x, b.y);
        await sleep(page, 300);
      } else {
        await sleep(page, 150);
      }
      continue;
    }
    if (!checked) {
      checked = true;
      const bad = await checkTapPoints(page, s);
      if (bad.length) throw new Error(`第 ${day} 天：机器人算的点和游戏认的对不上：${bad.join('；')}`);
    }
    if (opts.fast && s.speed === 1) {
      // 调试版的「×1」：切到 ×4
      if (++speedTaps > 5) throw new Error('「×1」点了 5 次还没切到 ×4');
      const b = await findButton(page, 'Day', /^×1$/);
      if (b) await tapGame(page, b.x, b.y);
      await sleep(page, 200);
      continue;
    }
    // 教学没指着的东西点了要没反应（各试一次，试完接着按教学走）
    if (opts.probeTutorial && s.tut === 'canister' && !tutProbes.includes('canister')) {
      const p = pointFor({ at: 'canister', tea: 'chrysanthemum' }, s.L);
      await tapGame(page, p.x, p.y);
      await sleep(page, 300);
      const after = await readDay(page);
      if (!after || after.tut !== 'canister' || !after.st.brew.every((b) => b.phase === 'empty')) {
        throw new Error(`教学指着绿茶罐时点了菊花罐，不该有反应：教学步骤 ${after?.tut}，茶盘 ${JSON.stringify(after?.st.brew.map((b) => `${b.phase}:${b.tea}`))}`);
      }
      tutProbes.push('canister');
      continue;
    }
    if (opts.probeTutorial && s.tut === 'give' && s.selected !== null && !tutProbes.includes('give')) {
      const before = JSON.stringify([s.st.serve, s.selected]);
      const p = pointFor({ at: 'bucket' }, s.L);
      await tapGame(page, p.x, p.y);
      await sleep(page, 300);
      const after = await readDay(page);
      const now = after ? JSON.stringify([after.st.serve, after.selected]) : '';
      if (!after || after.tut !== 'give' || now !== before) {
        throw new Error(`教学「端给奶奶」时点了小木桶，手上的茶不该被倒掉：教学步骤 ${after?.tut}，之前 ${before}，之后 ${now}`);
      }
      tutProbes.push('give');
      continue;
    }
    if (opts.businessShot && !shot && s.st.servedCount >= 3) {
      shot = true;
      await page.screenshot({ path: opts.businessShot });
    }
    const d = decide(s);
    if (d.kind === 'wait') {
      lastKey = '';
      same = 0;
      await sleep(page, 120);
      continue;
    }
    const key = targetKey(d.target);
    const sig = signature(s);
    if (key === lastKey && sig === lastSig) {
      same++;
      if (same >= 12) {
        throw new Error(`第 ${day} 天卡住了：「${d.why}」点了 ${same} 次都没反应。状态：${JSON.stringify({ sel: s.selected, pot: s.potHeld, serve: s.st.serve, brew: s.st.brew, steam: s.st.steam, customers: s.st.customers.map((c) => ({ id: c.id, seat: c.seat, phase: c.phase, order: c.order, served: c.served })) })}`);
      }
      if (same === 4) notes.push(`「${d.why}」连点 4 次没反应（第 ${Math.round(s.st.nowMs / 1000)} 秒）`);
    } else {
      same = 0;
    }
    lastKey = key;
    lastSig = sig;
    const p = pointFor(d.target, s.L);
    await tapGame(page, p.x, p.y);
    taps++;
    tapsBy[d.target.at] = (tapsBy[d.target.at] ?? 0) + 1;
    await sleep(page, 160);
  }
}

/** 按目标算几颗星（普通模式；和 DaySim.result 一样） */
export function starsFor(total: number, targets: [number, number, number]): number {
  return total >= targets[2] ? 3 : total >= targets[1] ? 2 : total >= targets[0] ? 1 : 0;
}

// ---------------- 画面上的字和印章 ----------------

/** 画面上看得见的字（每一段一项，中心在画面上的位置） */
export async function sceneTexts(page: Page, sceneKey: string): Promise<{ text: string; x: number; y: number }[]> {
  return page.evaluate((key) => {
    type Obj = {
      type: string;
      visible?: boolean;
      alpha?: number;
      text?: string;
      list?: Obj[];
      parentContainer?: Obj | null;
      getBounds?: () => { centerX: number; centerY: number };
    };
    const g = (window as unknown as { __game: { scene: { getScene(k: string): { children: { list: Obj[] } } } } }).__game;
    const shown = (o: Obj): boolean => {
      for (let p: Obj | null | undefined = o; p; p = p.parentContainer) if (p.visible === false || p.alpha === 0) return false;
      return true;
    };
    const out: { text: string; x: number; y: number }[] = [];
    const walk = (list: Obj[]) => {
      for (const o of list) {
        if (o.type === 'Text' && shown(o) && o.text) {
          const b = o.getBounds!();
          out.push({ text: o.text, x: b.centerX, y: b.centerY });
        }
        if (o.list) walk(o.list);
      }
    };
    walk(g.scene.getScene(key).children.list);
    return out;
  }, sceneKey);
}

/** 地图上的一枚印章：中间写着 label（「1」……「5」「结尾」），上面一排星星（★ 拿到的） */
export interface MapPin {
  label: string;
  x: number;
  y: number;
  /** 上面一排星星里亮着几颗（没开的印章、结尾印章没有星星：null） */
  stars: number | null;
  /** 印章上画了小锁（还没开） */
  locked: boolean;
}

/** 地图上所有能点的印章（每一天的、结尾的） */
export async function mapPins(page: Page): Promise<MapPin[]> {
  return page.evaluate(() => {
    type Obj = {
      type: string;
      x: number;
      y: number;
      visible?: boolean;
      text?: string;
      list?: Obj[];
      input?: { enabled: boolean } | null;
      parentContainer?: Obj | null;
    };
    const g = (window as unknown as { __game: { scene: { getScene(k: string): { children: { list: Obj[] } } } } }).__game;
    const texts = (o: Obj, acc: string[] = []): string[] => {
      for (const c of o.list ?? []) {
        if (c.type === 'Text' && c.text) acc.push(c.text);
        if (c.list) texts(c, acc);
      }
      return acc;
    };
    // 小锁是印章里第二张 Graphics（第一张是圆印）：没开的印章里有两张 Graphics
    const graphicsIn = (o: Obj): number => (o.list ?? []).reduce((n, c) => n + (c.type === 'Graphics' ? 1 : 0) + (c.list ? graphicsIn(c) : 0), 0);
    const out: { label: string; x: number; y: number; stars: number | null; locked: boolean }[] = [];
    for (const o of g.scene.getScene('Map').children.list) {
      // 印章是最上一层的容器（不在弹窗里），能点，里面写着一个数字或「结尾」
      if (o.type !== 'Container' || !o.input?.enabled || o.parentContainer) continue;
      const t = texts(o);
      const label = t.find((s) => /^(\d+|结尾)$/.test(s));
      if (!label) continue;
      const starText = t.find((s) => /^[★☆]{3}$/.test(s));
      out.push({
        label,
        x: o.x,
        y: o.y,
        stars: starText ? [...starText].filter((c) => c === '★').length : null,
        // 印章里：小尖（Graphics）+ 圆印（容器：Graphics + 字 [+ 小锁 Graphics]）[+ 星星的底 Graphics]
        locked: label !== '结尾' && !starText && graphicsIn(o) >= 3,
      });
    }
    return out;
  });
}

/**
 * 找一张卡片（小铺）、一格（图鉴）里的按钮：容器里有一行字正好是 name，按钮上的字合 label。
 * 返回按钮中心在画面上的位置；找不到是 null
 */
export async function findInCard(page: Page, sceneKey: string, name: string, label: RegExp | null): Promise<{ x: number; y: number } | null> {
  return page.evaluate(
    ({ key, name, re, flags }) => {
      type Obj = {
        type: string;
        visible?: boolean;
        alpha?: number;
        text?: string;
        list?: Obj[];
        input?: { enabled: boolean } | null;
        parentContainer?: Obj | null;
        getBounds?: () => { centerX: number; centerY: number };
      };
      const g = (window as unknown as { __game: { scene: { getScene(k: string): { children: { list: Obj[] } } } } }).__game;
      const shown = (o: Obj): boolean => {
        for (let p: Obj | null | undefined = o; p; p = p.parentContainer) if (p.visible === false || p.alpha === 0) return false;
        return true;
      };
      const rx = re === null ? null : new RegExp(re, flags);
      const center = (o: Obj) => {
        const b = o.getBounds!();
        return { x: b.centerX, y: b.centerY };
      };
      const walk = (list: Obj[]): { x: number; y: number } | null => {
        for (const o of list) {
          if (o.type === 'Container' && o.list && shown(o) && o.list.some((c) => c.type === 'Text' && c.text === name)) {
            // 没给 label：这个容器自己能点（图鉴的一格）
            if (rx === null && o.input?.enabled) return center(o);
            if (rx !== null) {
              const btn = o.list.find((c) => c.type === 'Container' && c.input?.enabled && shown(c) && c.list?.some((t) => t.type === 'Text' && rx.test(t.text ?? '')));
              if (btn) return center(btn);
            }
          }
          if (o.list) {
            const hit = walk(o.list);
            if (hit) return hit;
          }
        }
        return null;
      };
      return walk(g.scene.getScene(key).children.list);
    },
    { key: sceneKey, name, re: label?.source ?? null, flags: label?.flags ?? '' },
  );
}

/**
 * 一张卡片（小铺）里看得见的所有字（连卡片上按钮的字）：找第一个直接放着一行字正好是 name 的容器。
 * 找不到是 null
 */
export async function cardTexts(page: Page, sceneKey: string, name: string): Promise<string[] | null> {
  return page.evaluate(
    ({ key, name }) => {
      type Obj = { type: string; visible?: boolean; alpha?: number; text?: string; list?: Obj[]; parentContainer?: Obj | null };
      const g = (window as unknown as { __game: { scene: { getScene(k: string): { children: { list: Obj[] } } } } }).__game;
      const shown = (o: Obj): boolean => {
        for (let p: Obj | null | undefined = o; p; p = p.parentContainer) if (p.visible === false || p.alpha === 0) return false;
        return true;
      };
      const texts = (o: Obj, acc: string[] = []): string[] => {
        for (const c of o.list ?? []) {
          if (c.type === 'Text' && c.text && shown(c)) acc.push(c.text);
          if (c.list) texts(c, acc);
        }
        return acc;
      };
      const walk = (list: Obj[]): string[] | null => {
        for (const o of list) {
          if (o.type === 'Container' && o.list && shown(o) && o.list.some((c) => c.type === 'Text' && c.text === name)) return texts(o);
          if (o.list) {
            const hit = walk(o.list);
            if (hit) return hit;
          }
        }
        return null;
      };
      return walk(g.scene.getScene(key).children.list);
    },
    { key: sceneKey, name },
  );
}

/** 读手机里的存档（localStorage，游戏每次改了都马上写进去） */
export interface SaveLite {
  wallet: number;
  days: Record<string, { bestStars: number; bestTotal: number; plays: number }>;
  seen: string[];
  owned: string[];
  off: string[];
}

export async function readSave(page: Page): Promise<SaveLite | null> {
  return page.evaluate(() => {
    try {
      const raw = localStorage.getItem('teahouse-save');
      return raw ? (JSON.parse(raw) as SaveLite) : null;
    } catch {
      return null;
    }
  });
}
