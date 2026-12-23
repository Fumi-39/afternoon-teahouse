// 浏览器里「只靠手指」玩第二章茶亭的机器人（e2e/ch2trial.spec.ts、ch2late.spec.ts 用）。做法和第一章的 dayBot.ts 一样：
// 从 window.__game 读出画面现在的样子，在这边决定下一下点哪里，再像手指一样点屏幕坐标。只读不改：不调 sim 的方法、不直接换场景。
//
// 每一下都带着「点了以后应该看到什么」：没看到、又不是因为这中间东西凉了、船走了，就算「没反应的点击」（dead）。
// 每一步还顺便核对：河上的船、船牌、规则里的船，三边对得上。
import type { Page } from '@playwright/test';
import type { CustomerState, DayState, ItemId, Spot, TeaId } from '../src/game/rules/types';
import { findButton, tapGame } from './helpers';
import { layoutProblems, measure } from './screensUtil';
import type { Insets } from './helpers';

const TEAS: TeaId[] = ['red', 'smokedBean'];

// ---------------- 读画面 ----------------

interface Rect { x: number; y: number; w: number; h: number }

interface LayoutLite {
  W: number; H: number; s: number; ss: number; baseY: number;
  canisterX: number[]; kettleX: number; brewX: number[]; brewY: number; serveX: number[]; serveY: number;
  /** 蜜罐、案板第 1～3 天还没有，是 null */
  steamerX: number[]; honeyX: number | null; potX: number; boardX: number | null; bucketX: number;
  seatX: number[]; tableTop: number; tableBottom: number;
}

export interface Ch2Snap {
  stage: 'intro' | 'business' | 'closing' | 'results';
  modal: string | null;
  speed: number;
  selected: Spot | null;
  /** 拿着蜜罐 */
  honeyHeld: boolean;
  cardHeld: number | null;
  layers: number;
  st: DayState;
  L: LayoutLite;
  /** 还能点的船牌（收走了的是 null）；basket：已经换成提篮的图了 */
  cards: ({ r: Rect; basket: boolean } | null)[];
  /** 河上的船 */
  boats: { trip: number; card: number; leaving: boolean; x: number; y: number }[];
  /** 左上角写的钱数 */
  hudMoney: string;
  /** 顶上提示条正写着的（没有是空的） */
  toast: string;
  hand: boolean;
  /** 内部编号（6～13 是第二章第 1～8 天） */
  day: number;
  /**
   * 会动的东西现在的位置和透明度，各是一串数：景（竹帘、天气）、阿舟（没有他的一天是空的，最后一个数是走到哪里：0 炉边、1 埠头）、
   * 担子、河（头两个是船家在雾里喊了多久、多透明，后面是船伯自己的船）
   */
  scenery: { fx: number[]; azhou: number[]; porterLoad: number[]; river: number[] };
  /** 檐下的小铜铃看得见吗；没有这张图是 null */
  bell: boolean | null;
  /** 店里每位客人正用着的图（看换装、挑担子，缺图会是 __MISSING） */
  looks: string[];
}

export async function readCh2(page: Page): Promise<Ch2Snap | null> {
  return page.evaluate(() => {
    type Obj = Record<string, any>;
    const g = (window as unknown as { __game?: { scene: { isActive(k: string): boolean; getScene(k: string): unknown } } }).__game;
    if (!g || !g.scene.isActive('Day')) return null;
    const s = g.scene.getScene('Day') as Obj;
    if (!s.sim || !s.L || !s.cards) return null;
    const box = s.toast.box ?? null;
    const label = box?.list?.find((o: Obj) => o.type === 'Text');
    return JSON.parse(
      JSON.stringify({
        stage: s.stage,
        modal: s.modal ?? null,
        speed: s.speed,
        selected: s.selected ?? null,
        honeyHeld: s.potHeld === true,
        cardHeld: s.cardHeld ?? null,
        layers: s.plan.steamLayers ?? 1,
        st: s.sim.state,
        L: s.L,
        cards: (s.cards.cards as Obj[]).map((c) => (c ? { r: c.r, basket: c.frame.texture.key === 'boat_card_basket' } : null)),
        boats: (s.boatView.boats as Obj[]).map((b) => ({ trip: b.trip, card: b.card, leaving: b.leaving, x: b.root.x, y: b.root.y })),
        hudMoney: String(s.hud.money.text),
        toast: box && box.alpha > 0.05 ? String(label?.text ?? '') : '',
        hand: s.pointer.hand?.visible === true,
        day: s.plan.day,
        scenery: { fx: s.fx?.debugState() ?? [], azhou: s.azhou?.debugState() ?? [], porterLoad: s.porterLoad?.debugState() ?? [], river: s.river?.debugState() ?? [] },
        bell: s.bell ? s.bell.visible === true : null,
        looks: [...(s.views as Map<number, Obj>).values()].map((v) => String(v.body.texture.key)),
      }),
    ) as Ch2Snap;
  });
}

// ---------------- 决定点哪里 ----------------

type Pt = { x: number; y: number };

interface Tap {
  p: Pt;
  why: string;
  /** 点了以后应该变成这样 */
  ok: (after: Ch2Snap) => boolean;
  /** 读画面和点下去中间，这件事已经做不成了（凉了、客人走了、船走了）：不算没反应 */
  stale?: (after: Ch2Snap) => boolean;
  /** 做成了记一笔（统计各种玩法用到了没有） */
  tag?: string;
}

/**
 * 第几趟船怎么接：接哪一块（look：看手边有什么）；null 是不接；stopAfter：装上几样以后就不装了；
 * early：雾里有一块牌还空着，不等它写出来，在看得见的里面挑（不写就等都写出来再挑）
 */
export interface TripPolicy {
  card: number | 'look' | null;
  stopAfter?: number;
  early?: boolean;
}

export interface Ch2BotOptions {
  trips: TripPolicy[];
  /** 故意把出餐台放满，再直接从陶壶端一碗（做一次）。靠切糖藕来放满，没有案板的天不做 */
  fill: boolean;
  /** 故意拿一样牌上没有的点牌（做一次） */
  probeNotWanted: boolean;
  /** 雾里还空着的牌，故意去点：每一趟拿着东西点一次、空着手点一次 */
  probeFog?: boolean;
  /** 炉子空了这么久（营业时间，毫秒）自己才去点，留给阿舟续；不写就马上点 */
  stoveWaitMs?: number;
}

interface Mem {
  opt: Ch2BotOptions;
  /** 现在这一趟挑了哪块 */
  choice: { trip: number; card: number | null } | null;
  /** 装船、淋蜜的两种点法轮着用 */
  loads: number;
  honeys: number;
  fill: 'todo' | 'filling' | 'done';
  probe: 'todo' | 'done';
  /** 点过空牌的：第几趟、手里有没有东西 */
  foggy: Set<string>;
  /** 每只炉子从什么时候空着的 */
  idleFrom: Map<string, number>;
  rnd: () => number;
}

const base = (it: ItemId): ItemId => (it === 'lotusHoney' ? 'lotus' : it);

function missing(c: CustomerState): ItemId[] {
  const left = [...c.order];
  for (const done of c.served) {
    const k = left.indexOf(done);
    if (k >= 0) left.splice(k, 1);
  }
  return left;
}

const isCold = (st: DayState, spot: Spot): boolean =>
  (spot.at === 'brew' ? st.heat.brew : spot.at === 'serve' ? st.heat.serve : spot.at === 'steam' ? st.heat.steam : [])[spot.index]?.cold === true;

function itemAt(st: DayState, spot: Spot): ItemId | null {
  switch (spot.at) {
    case 'serve': return st.serve[spot.index] ?? null;
    case 'pot': return st.pot?.phase === 'ready' ? st.pot.item : null;
    case 'board': return st.board && st.board.phase !== 'ready' ? null : 'lotus';
    case 'steam': return st.steam[spot.index]?.phase === 'ready' ? st.steam[spot.index].item : null;
    default: return st.brew[spot.index]?.phase === 'ready' ? st.brew[spot.index].tea : null;
  }
}

const same = (a: Spot | null, b: Spot): boolean => a !== null && a.at === b.at && a.index === b.index;
const loadedCount = (s: Ch2Snap): number => s.st.boat?.cards.reduce((n, c) => n + c.loaded.filter(Boolean).length, 0) ?? 0;

/** 正在装的那块牌、还要几样；没有船、不接、装够了都是空的 */
function boatNeed(s: Ch2Snap, m: Mem): { card: number; need: ItemId[] } | null {
  const boat = s.st.boat;
  if (!boat || boat.full) return null;
  const policy = m.opt.trips[boat.trip] ?? { card: 'look' };
  if (m.choice?.trip !== boat.trip) {
    if (!policy.early && boat.cards.some((c) => c.hidden)) return null;
    let card: number | null;
    if (policy.card === 'look') {
      const have = [...s.st.serve, ...s.st.steam.filter((x) => x.phase !== 'idle').map((x) => x.item), ...(s.st.pot && s.st.pot.phase !== 'idle' ? [s.st.pot.item, s.st.pot.item] : [])];
      const score = boat.cards.map((c) => (c.hidden ? -1 : have.filter((h) => h !== null && c.items.includes(h)).length));
      card = score.indexOf(Math.max(...score));
    } else card = policy.card === null ? null : Math.min(policy.card, boat.cards.length - 1);
    m.choice = { trip: boat.trip, card };
  }
  const card = m.choice.card;
  if (card === null) return null;
  const c = boat.cards[card];
  if (policy.stopAfter !== undefined && c.loaded.filter(Boolean).length >= policy.stopAfter) return null;
  return { card, need: c.items.filter((_, i) => !c.loaded[i]) };
}

function decide(s: Ch2Snap, m: Mem): Tap | null {
  const { st, L } = s;
  const y = L.baseY - 40;
  /** 手指不会每次都点在正中间 */
  const jit = (p: Pt, dx = 18, dy = 12): Pt => ({ x: p.x + (m.rnd() - 0.5) * 2 * dx, y: p.y + (m.rnd() - 0.5) * 2 * dy });
  const at = (x: number): Pt => jit({ x, y });
  const serveP = (i: number): Pt => jit({ x: L.serveX[i], y: L.serveY - 24 });
  const waiting = st.customers.filter((c) => c.phase === 'waiting' && c.seat !== null).sort((a, b) => a.patience - b.patience);
  const boat = boatNeed(s, m);
  for (const [key, idle] of [['pot', st.pot?.phase === 'idle'] as const, ...st.steam.map((q, i) => [`steam${i}`, q.phase === 'idle'] as const)]) {
    if (!idle) m.idleFrom.delete(key);
    else if (!m.idleFrom.has(key)) m.idleFrom.set(key, st.nowMs);
  }
  /** 空了够久了：该自己去点了 */
  const rested = (key: string): boolean => st.nowMs - (m.idleFrom.get(key) ?? st.nowMs) >= (m.opt.stoveWaitMs ?? 0);
  const wantBy = (it: ItemId) => waiting.find((c) => missing(c).includes(it));
  const onCard = (it: ItemId): boolean => boat?.need.includes(it) === true;
  const someHoney = wantBy('lotusHoney') !== undefined || onCard('lotusHoney');
  const free = st.serve.includes(null);

  /** 点船牌：有时点中间，有时点下面那一截（伸到柜台上的也要算） */
  const cardP = (i: number): Pt => {
    const r = s.cards[i]?.r ?? { x: 0, y: 0, w: 0, h: 0 };
    return jit({ x: r.x + r.w / 2, y: r.y + r.h * (m.rnd() < 0.5 ? 0.4 : 0.88) }, r.w * 0.35, 6);
  };
  const giveTo = (c: CustomerState, it: ItemId): Tap => ({
    p: jit({ x: L.seatX[c.seat!], y: L.tableTop + (L.tableBottom - L.tableTop) * 0.4 }, 40, 8),
    why: `${it} 端给 ${c.id} 号`,
    ok: (a) => {
      const now = a.st.customers.find((x) => x.id === c.id);
      return !now || now.phase !== 'waiting' || now.served.length > c.served.length || now.order.join() !== c.order.join();
    },
    stale: (a) => (s.selected ? isCold(a.st, s.selected) : false),
    tag: s.selected?.at === 'pot' ? '从陶壶直接端给客人' : s.selected?.at === 'board' ? '从案板直接端给客人' : undefined,
  });
  const boatGone = (a: Ch2Snap) => a.st.boat?.trip !== st.boat?.trip || a.st.boat?.full === true;
  const loadCard = (card: number, it: ItemId): Tap => ({
    p: cardP(card),
    why: `${it} 装上第 ${card} 块牌（先拿东西）`,
    ok: (a) => loadedCount(a) > loadedCount(s) || boatGone(a),
    stale: (a) => boatGone(a) || (s.selected ? isCold(a.st, s.selected) : false),
    tag: s.selected?.at === 'pot' ? '从陶壶直接装船' : '装船：先东西后牌',
  });
  const pick = (i: number, why: string): Tap => ({
    p: serveP(i),
    why,
    ok: (a) => same(a.selected, { at: 'serve', index: i }),
    stale: (a) => a.st.serve[i] !== st.serve[i],
  });
  // 只有第 4 天起才有人要淋蜜的、要糖藕，那时蜜罐和案板都在
  const honeyX = L.honeyX ?? 0;
  const boardX = L.boardX ?? 0;
  const honey = (why: string, ok: Tap['ok'], tag?: string): Tap => ({ p: at(honeyX), why, ok, tag });
  const bucket = (why: string): Tap => ({ p: at(L.bucketX), why, ok: (a) => a.selected === null, tag: '倒掉' });

  // ---- 故意点雾里还空着的牌：东西还在手上、牌没拿起来、船没接 ----
  const blank = m.opt.probeFog && !s.honeyHeld && s.cardHeld === null ? (st.boat?.cards.findIndex((c, i) => c.hidden && s.cards[i] !== null) ?? -1) : -1;
  const blankKey = `${st.boat?.trip}${s.selected ? '拿着东西' : '空着手'}`;
  if (blank >= 0 && !m.foggy.has(blankKey)) {
    m.foggy.add(blankKey);
    const was = s.selected;
    return {
      p: cardP(blank), why: `故意${was ? '拿着东西' : '空着手'}点还空着的第 ${blank} 块牌`,
      ok: (a) => (was ? same(a.selected, was) : a.selected === null) && a.cardHeld === null && loadedCount(a) === loadedCount(s),
      tag: was ? '拿着东西点空牌' : '空着手点空牌',
    };
  }

  // ---- 拿着蜜罐：淋上，或者放下 ----
  if (s.honeyHeld) {
    const i = st.serve.indexOf('lotus');
    if (i >= 0 && someHoney) return { p: serveP(i), why: '拿着蜜罐点糖藕', ok: (a) => a.st.serve[i] === 'lotusHoney', tag: '淋蜜：先蜜罐后糖藕' };
    return honey('放下蜜罐', (a) => !a.honeyHeld);
  }

  // ---- 手上拿着东西 ----
  const sel = s.selected;
  const held = sel ? itemAt(st, sel) : null;
  if (sel && held) {
    if (isCold(st, sel)) return bucket(`倒掉凉了的 ${held}`);
    const two = s.cards.filter((c) => c !== null).length === 2 && st.boat && !st.boat.full;
    if (m.opt.probeNotWanted && m.probe === 'todo' && two) {
      const no = st.boat!.cards.findIndex((c) => !c.hidden && !c.items.includes(held));
      if (no >= 0) {
        m.probe = 'done';
        // 牌上没有的：牌摇头，东西还在手上，船还没接
        return { p: cardP(no), why: `故意拿 ${held} 点第 ${no} 块牌（牌上没有）`, ok: (a) => same(a.selected, sel) && loadedCount(a) === loadedCount(s), tag: '牌上没有的点牌' };
      }
    }
    const c = wantBy(held);
    // 客人快急了先给客人，不然船和客人轮着来
    if (onCard(held) && (!c || (c.cups >= 4 && m.rnd() < 0.5))) return loadCard(boat!.card, held);
    if (c) return giveTo(c, held);
    if (held === 'lotus' && someHoney) {
      if (sel.at === 'serve') return honey('手上的糖藕淋蜜', (a) => a.st.serve[sel.index] === 'lotusHoney', '淋蜜：先糖藕后蜜罐');
    } else if (sel.at === 'serve' && !free) return bucket(`腾地方：倒掉没人要的 ${held}`);
  }

  // ---- 拿着船牌：点出餐台上的装船 ----
  if (s.cardHeld !== null && boat?.card === s.cardHeld) {
    const i = st.serve.findIndex((it, k) => it !== null && onCard(it) && !isCold(st, { at: 'serve', index: k }));
    if (i >= 0) {
      return {
        p: serveP(i), why: `拿着船牌点 ${st.serve[i]}`, ok: (a) => loadedCount(a) > loadedCount(s) || boatGone(a),
        stale: (a) => boatGone(a) || isCold(a.st, { at: 'serve', index: i }), tag: '装船：先牌后东西',
      };
    }
  }

  // ---- 故意放满出餐台，再从陶壶直接端 ----
  const ginger = wantBy('gingerTea') !== undefined || onCard('gingerTea');
  if (m.opt.fill && L.boardX !== null && m.fill !== 'done' && ginger && st.pot?.phase === 'ready' && !st.serve.includes('gingerTea') && !sel) {
    if (free) {
      m.fill = 'filling';
      // 还在切：等它切好
      if (st.board?.phase === 'cutting') return null;
      return {
        p: at(boardX), why: '放满出餐台：切糖藕',
        ok: (a) => a.st.serve.filter(Boolean).length > st.serve.filter(Boolean).length || (st.board?.phase === 'idle' && a.st.board?.phase !== 'idle'),
      };
    }
    m.fill = 'done';
    return { p: at(L.potX), why: '出餐台满了，直接从陶壶拿', ok: (a) => a.selected?.at === 'pot', tag: '出餐台满了拿陶壶' };
  }

  // ---- 出餐台上有人要的 ----
  for (const c of waiting) {
    for (const it of missing(c)) {
      const i = st.serve.findIndex((x, k) => x === it && !isCold(st, { at: 'serve', index: k }));
      if (i >= 0) return pick(i, `拿起 ${it}（${c.id} 号要）`);
      if (it === 'lotusHoney') {
        const p = st.serve.indexOf('lotus');
        if (p >= 0) return m.honeys++ % 2 === 0 ? honey('先拿蜜罐', (a) => a.honeyHeld) : pick(p, '拿起糖藕去淋蜜');
      }
    }
  }
  if (boat && s.cardHeld === null) {
    const i = st.serve.findIndex((it, k) => it !== null && onCard(it) && !isCold(st, { at: 'serve', index: k }));
    if (i >= 0) {
      if (m.loads++ % 2 === 0) return pick(i, `拿起 ${st.serve[i]} 去装船`);
      return { p: cardP(boat.card), why: `先拿起第 ${boat.card} 块牌`, ok: (a) => a.cardHeld === boat.card, stale: boatGone };
    }
  }

  // ---- 凉了的拿起来（下一下倒掉） ----
  for (const spot of [...st.brew.map((_, index) => ({ at: 'brew' as const, index })), ...st.serve.map((_, index) => ({ at: 'serve' as const, index }))]) {
    if (!itemAt(st, spot) || !isCold(st, spot)) continue;
    const p = spot.at === 'brew' ? jit({ x: L.brewX[spot.index], y }) : serveP(spot.index);
    return { p, why: `拿起凉了的 ${itemAt(st, spot)}`, ok: (a) => same(a.selected, spot) };
  }

  // ---- 做好了的放到出餐台（满了就拿在手上） ----
  const wants = [...waiting.flatMap(missing), ...(boat?.need ?? [])];
  const have = [...st.serve];
  const lack = wants.filter((it) => {
    const k = have.indexOf(it);
    if (k < 0) return true;
    have.splice(k, 1);
    return false;
  });
  const count = (a: Ch2Snap) => a.st.serve.filter(Boolean).length;
  const out = (x: number, spot: Spot, it: ItemId): Tap => ({
    p: at(x), why: free ? `${it} 放到出餐台` : `出餐台满了，拿起 ${it}`,
    ok: (a) => (free ? count(a) > count(s) : same(a.selected, spot)),
  });
  for (const it of lack) {
    const b = st.brew.findIndex((x, k) => x.phase === 'ready' && x.tea === it && !isCold(st, { at: 'brew', index: k }));
    if (b >= 0) return out(L.brewX[b], { at: 'brew', index: b }, it);
    if (it === 'gingerTea' && st.pot?.phase === 'ready') return out(L.potX, { at: 'pot', index: 0 }, it);
    const m2 = st.steam.findIndex((x) => x.phase === 'ready' && x.item === it);
    if (m2 >= 0) return out(L.steamerX[m2], { at: 'steam', index: m2 }, it);
    if (base(it) === 'lotus' && st.board?.phase !== 'idle' && st.board?.phase !== 'cutting' && !(it === 'lotusHoney' && (!free || have.includes('lotus')))) return out(boardX, { at: 'board', index: 0 }, 'lotus');
  }

  // ---- 炉子：缺了就做，空着就先备上 ----
  const n = (it: ItemId) => lack.filter((x) => x === it).length;
  if (st.pot?.phase === 'idle' && rested('pot')) return { p: at(L.potX), why: '煮一壶姜枣茶', ok: (a) => a.st.pot?.phase !== 'idle' };
  if (st.board?.phase === 'idle') return { p: at(boardX), why: '切一碟糖藕', ok: (a) => a.st.board?.phase !== 'idle' };
  for (let i = 0; i < st.steam.length; i++) {
    const q = st.steam[i];
    if ((q.phase === 'idle' && rested(`steam${i}`)) || (q.phase === 'steaming' && q.count < s.layers && n('dingsheng') > q.count)) {
      return { p: at(L.steamerX[i]), why: '蒸一笼定胜糕', ok: (a) => a.st.steam[i].phase !== q.phase || a.st.steam[i].count > q.count, stale: (a) => a.st.steam[i].phase === 'ready' };
    }
  }

  // ---- 茶 ----
  for (const tea of TEAS) {
    const making = st.brew.filter((b, k) => b.tea === tea && !isCold(st, { at: 'brew', index: k })).length;
    if (n(tea) > making && st.brew.some((b) => b.phase === 'empty')) {
      const used = (a: Ch2Snap) => a.st.brew.filter((b) => b.phase !== 'empty').length;
      return { p: at(L.canisterX[TEAS.indexOf(tea)]), why: `放茶叶 ${tea}`, ok: (a) => used(a) > used(s) };
    }
  }
  if (st.brew.some((b) => b.phase === 'leaves')) return { p: at(L.kettleX), why: '冲水', ok: (a) => !a.st.brew.some((b) => b.phase === 'leaves') };

  // ---- 出餐台满了、谁都不要：腾地方 ----
  if (!free && lack.length > 0) return pick(st.serve.findIndex((it) => it !== null && !wants.includes(it)), '出餐台满了，拿起没人要的');
  return null;
}

// ---------------- 核对 ----------------

/** 河上的船、船牌和规则对不对得上；对得上是空的 */
export function boatMismatch(s: Ch2Snap): string | null {
  const boat = s.st.boat ?? null;
  const live = s.cards.map((c, i) => (c ? i : -1)).filter((i) => i >= 0);
  const stay = s.boats.filter((b) => !b.leaving).map((b) => b.card).sort();
  const want = !boat ? [] : boat.accepted !== null ? [boat.accepted] : boat.cards.map((_, i) => i);
  // 画面在一帧里先走规则再画，读到的总是画完的样子，所以三边要正好一样
  if (live.join() !== want.join()) return `规则里能装的牌是 [${want}]，画面上是 [${live}]`;
  if (s.stage === 'business' && !s.modal && stay.join() !== want.join()) return `规则里还在的船是 [${want}]，河上是 [${stay}]`;
  if (boat && boat.accepted !== null && s.cards[boat.accepted]?.basket !== true) return '接下的那块牌没有变成提篮';
  return null;
}

// ---------------- 打一天 ----------------

export interface Ch2Shot {
  name: string;
  when: (s: Ch2Snap, prev: Ch2Snap | null) => boolean;
  /** 等多久再截（真实时间，毫秒） */
  delay?: number;
}

export interface PlayCh2Options extends Ch2BotOptions {
  /** 营业到这个时刻以前是正常速度，以后点「×1」变成 ×4（营业时间，毫秒） */
  normalUntilMs: number;
  /** 过了这个时刻（写了 when 的，还要正好是那个样子）就做的事：暂停、换轻松模式，一样做一次 */
  at?: { ms: number; when?: (s: Ch2Snap) => boolean; run: (page: Page) => Promise<void> }[];
  shots: Ch2Shot[];
  shotDir: string;
  insets: Insets;
  limitMs?: number;
  /** 正常速度时两下之间另外等多久（像真人） */
  tapGapMs?: number;
}

export interface Ch2DayRun {
  last: Ch2Snap;
  taps: number;
  /** 没反应的点击 */
  dead: string[];
  /** 点下去时已经来不及的（凉了、走了） */
  late: string[];
  /** 船和牌对不上的 */
  mismatch: string[];
  /** 截图时量到的排版问题 */
  layout: string[];
  tags: Record<string, number>;
  /** 出现过的提示 */
  toasts: string[];
  /** 每一趟怎么走的 */
  trips: string[];
  /** 客人用过的图 */
  looks: string[];
  /** 看火的一天，阿舟先后在哪里：炉边、路上、埠头 */
  azhou: string[];
  /** 到打烊都没碰上的 at（写的是第几件，从 0 数） */
  missed: number[];
  normalMs: number;
  shots: string[];
  log: string[];
}

export async function playCh2(page: Page, o: PlayCh2Options): Promise<Ch2DayRun> {
  let seed = 20261223;
  const rnd = () => {
    seed = (Math.imul(seed, 1103515245) + 12345) & 0x7fffffff;
    return seed / 0x7fffffff;
  };
  const m: Mem = { opt: o, choice: null, loads: 0, honeys: 0, fill: 'todo', probe: 'todo', foggy: new Set(), idleFrom: new Map(), rnd };
  const run: Ch2DayRun = { last: null as unknown as Ch2Snap, taps: 0, dead: [], late: [], mismatch: [], layout: [], tags: {}, toasts: [], trips: [], looks: [], azhou: [], missed: [], normalMs: 0, shots: [], log: [] };
  const todo = [...(o.at ?? [])];
  const shots = [...o.shots];
  const t0 = Date.now();
  let prev: Ch2Snap | null = null;
  let deadInRow = 0;
  /** reward：这一趟来的时候赏钱一共多少。靠岸以后才装满的，船当场就走，读不到「满」，要看赏钱多了没有 */
  let tripSeen = null as { trip: number; accepted: number | null; loaded: number; reward: number } | null;
  for (;;) {
    if (Date.now() - t0 > (o.limitMs ?? 400_000)) throw new Error(`打了 ${Math.round((Date.now() - t0) / 1000)} 秒还没打烊：${JSON.stringify(prev?.st)}`);
    const s = await readCh2(page);
    if (!s) throw new Error('营业画面不见了');
    run.last = s;
    const sec = (s.st.nowMs / 1000).toFixed(1);
    if (s.toast && s.toast !== run.toasts.at(-1)) {
      run.toasts.push(s.toast);
      run.log.push(`${sec}  提示：${s.toast}`);
    }
    for (const look of s.looks) if (!run.looks.includes(look)) run.looks.push(look);
    if (s.st.azhou && s.scenery.azhou.length > 0) {
      const p = s.scenery.azhou.at(-1)!;
      const where = p === 0 ? '炉边' : p === 1 ? '埠头' : '路上';
      if (run.azhou.at(-1) !== where) run.azhou.push(where);
    }
    const bad = boatMismatch(s);
    if (bad) run.mismatch.push(`${sec} 秒：${bad}`);
    // 每一趟怎么走的
    const b = s.st.boat;
    const reward = s.st.money.boatReward ?? 0;
    if (tripSeen && b?.trip !== tripSeen.trip) {
      run.trips.push(reward > tripSeen.reward ? '装满' : tripSeen.accepted === null ? '没接' : `装了 ${tripSeen.loaded} 样`);
      tripSeen = null;
    }
    if (b) tripSeen = { trip: b.trip, accepted: b.accepted, loaded: loadedCount(s), reward: tripSeen?.reward ?? prev?.st.money.boatReward ?? 0 };
    // 截图：停住画面再截，量一量排版
    for (const shot of shots.filter((x) => x.when(s, prev))) {
      shots.splice(shots.indexOf(shot), 1);
      if (shot.delay) await page.waitForTimeout(shot.delay);
      await freezeShot(page, shot.name, o, run);
    }
    prev = s;
    if (s.stage === 'results') {
      run.missed = todo.map((x) => (o.at ?? []).indexOf(x));
      return run;
    }
    if (s.stage !== 'business' || s.modal) {
      await page.waitForTimeout(150);
      continue;
    }
    const due = todo.findIndex((x) => s.st.nowMs >= x.ms && (x.when?.(s) ?? true));
    if (due >= 0) {
      const [job] = todo.splice(due, 1);
      await job.run(page);
      continue;
    }
    if (s.speed === 1 && s.st.nowMs >= o.normalUntilMs) {
      run.normalMs = s.st.nowMs;
      const fast = await findButton(page, 'Day', /^×1$/);
      if (fast) await tapGame(page, fast.x, fast.y);
      await page.waitForTimeout(150);
      continue;
    }
    const d = decide(s, m);
    if (!d) {
      await page.waitForTimeout(100);
      continue;
    }
    await tapGame(page, d.p.x, d.p.y);
    run.taps++;
    run.log.push(`${sec}  ${d.why}`);
    await page.waitForTimeout(70);
    let after = await readCh2(page);
    if (after && !d.ok(after)) {
      await page.waitForTimeout(220);
      after = await readCh2(page);
    }
    if (after && !d.ok(after)) {
      const line = `${sec} 秒：${d.why}，点在 (${Math.round(d.p.x)}, ${Math.round(d.p.y)})，之后手上 ${JSON.stringify(after.selected)}，牌 ${after.cardHeld}，提示「${after.toast}」`;
      if (d.stale?.(after) || after.stage !== 'business') run.late.push(line);
      else {
        run.dead.push(line);
        if (++deadInRow >= 8) throw new Error(`卡住了：连着 ${deadInRow} 下没反应\n${run.dead.slice(-8).join('\n')}\n${JSON.stringify(after.st)}`);
      }
    } else {
      deadInRow = 0;
      if (d.tag) run.tags[d.tag] = (run.tags[d.tag] ?? 0) + 1;
    }
    if (s.speed === 1 && o.tapGapMs) await page.waitForTimeout(o.tapGapMs);
  }
}

/** 停住营业画面（Phaser 的 scene.pause：不走时间、照样画），藏起左上角的调试按钮（妈妈看不到它们），截图，量排版，再接着走 */
export async function freezeShot(page: Page, name: string, o: { shotDir: string; insets: Insets }, run?: Pick<Ch2DayRun, 'layout' | 'shots'>): Promise<void> {
  type G = { __game: { scene: { pause(k: string): void; resume(k: string): void } } };
  const debugButtons = (on: boolean) => page.evaluate((v) => {
    type Obj = { type: string; text?: string; list?: Obj[]; setVisible(v: boolean): void };
    const s = (window as unknown as { __game: { scene: { getScene(k: string): { children: { list: Obj[] } } } } }).__game.scene.getScene('Day');
    for (const o of s.children.list) if (o.list?.some((c) => c.type === 'Text' && /^(×1|×4|打烊)$/.test(c.text ?? ''))) o.setVisible(v);
  }, on);
  await page.evaluate(() => (window as unknown as G).__game.scene.pause('Day'));
  await debugButtons(false);
  await page.waitForTimeout(60);
  const path = `${o.shotDir}/${name}.png`;
  await page.screenshot({ path });
  if (run) {
    run.shots.push(path);
    for (const p of layoutProblems(await measure(page, 'Day'), o.insets)) run.layout.push(`${name}：${p}`);
  }
  await debugButtons(true);
  await page.evaluate(() => (window as unknown as G).__game.scene.resume('Day'));
}
