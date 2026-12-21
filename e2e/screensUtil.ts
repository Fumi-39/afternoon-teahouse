// 排版检查（e2e/screens.spec.ts）用的小工具：
// - 几种屏幕的设定（视口、刘海和横条占掉的位置、是不是从桌面打开）
// - 「全打完」的存档
// - 量画面：把能点的东西（按钮、印章、图鉴格子、弹窗）、要读的字、营业时的 HUD 和客人的气泡都量出来，
//   换成网页上的位置（CSS px，iPhone 上 1px = 1pt），再检查在不在安全区域里、出没出屏幕、互相叠没叠、按钮够不够大
// - 截图（盖一层半透明的斜纹，标出刘海和横条那一条，方便人看）
import { expect, type Page } from '@playwright/test';
import { devices } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { IPHONE_15_PLUS_HOME_VIEWPORT, IPHONE_15_PLUS_INSETS, tapGame, type Insets } from './helpers';

// ---------------- 屏幕 ----------------

export interface ScreenUse {
  viewport: { width: number; height: number };
  userAgent?: string;
  deviceScaleFactor?: number;
  isMobile?: boolean;
  hasTouch?: boolean;
}

export interface ScreenSpec {
  /** 截图文件名里用的（英文） */
  id: string;
  /** 测试名里用的 */
  name: string;
  use: ScreenUse;
  /** 刘海 / 灵动岛 / 底部横条占掉的位置（网页像素 = pt） */
  insets: Insets;
  /** 当作从桌面图标打开 */
  standalone: boolean;
}

const NO_INSETS: Insets = { top: 0, right: 0, bottom: 0, left: 0 };
const SE = devices['iPhone SE landscape'];

export const SCREENS: ScreenSpec[] = [
  {
    id: '15plus-home',
    name: 'iPhone 15 Plus 从桌面打开（932×430，左右各 59、下 21）',
    use: { viewport: IPHONE_15_PLUS_HOME_VIEWPORT },
    insets: IPHONE_15_PLUS_INSETS,
    standalone: true,
  },
  {
    id: 'island-left',
    name: '灵动岛在左边（932×430，只有左 59、下 21）',
    use: { viewport: IPHONE_15_PLUS_HOME_VIEWPORT },
    insets: { top: 0, right: 0, bottom: 21, left: 59 },
    standalone: true,
  },
  {
    id: 'island-right',
    name: '灵动岛在右边（932×430，只有右 59、下 21）',
    use: { viewport: IPHONE_15_PLUS_HOME_VIEWPORT },
    insets: { top: 0, right: 59, bottom: 21, left: 0 },
    standalone: true,
  },
  {
    id: '15plus-safari',
    name: 'iPhone 15 Plus 在 Safari 里（814×380，左右各 59、下 21）',
    use: { viewport: { width: 814, height: 380 } },
    insets: IPHONE_15_PLUS_INSETS,
    standalone: false,
  },
  {
    id: 'se',
    name: `iPhone SE 横屏（${SE.viewport.width}×${SE.viewport.height}，没有刘海）`,
    // 不带 defaultBrowserType：describe 里不能换浏览器（项目本来就是 WebKit）
    use: { viewport: SE.viewport, userAgent: SE.userAgent, deviceScaleFactor: SE.deviceScaleFactor, isMobile: SE.isMobile, hasTouch: SE.hasTouch },
    insets: NO_INSETS,
    standalone: false,
  },
  {
    id: '15promax-home',
    // 956×440 是 16 Pro Max 那一档的屏幕（15 Pro Max 和 15 Plus 一样大）；id 沿用旧名字，截图文件名不变
    name: 'iPhone 16 Pro Max 那样更大的屏幕，从桌面打开（956×440，借用 15 Plus 的左右各 59、下 21）',
    use: { viewport: { width: 956, height: 440 } },
    insets: IPHONE_15_PLUS_INSETS,
    standalone: true,
  },
];

// ---------------- 存档 ----------------

/** 第一次出现时的提示（营业中的提示条）：「全打完」的玩家都见过了。不预先记上的话，提示条什么时候弹出来说不准，量出来时有时无 */
const HINT_IDS = [
  'hint-potHeld', 'hint-queue', 'hint-steamReady', 'hint-counterFull', 'hint-brewFull', 'hint-kettleIdle', 'hint-place',
  'hint-partServed', 'hint-notWanted', 'hint-cooled', 'hint-threeItems', 'hint-twoItems', 'hint-steam-xiaolongbao',
  'hint-steam-osmanthus', 'hint-red', 'hint-chrysanthemum', 'hint-combo', 'hint-coolIntro', 'hint-steamWarm',
  'hint-needHoney', 'hint-honeyOnCounter', 'hint-needPlain', 'hint-steamLayers', 'hint-honey',
];

/**
 * 五天都打完了（都是三颗星）的存档（src/systems/save/types.ts 的 SaveData，第 3 版）。
 * - 地图上五枚印章都有星星，老茶亭的「结尾」印章也在
 * - 钱包 330 文：小铺里有「已经用上了」「买下」「还差 N 文」「收起来」几种卡片
 * - 图鉴六页都开了，只看过绿茶、红茶两页（别的格子右上角有「新」）
 * - 开门前的小对话（story-N）没记成看过：进营业画面时会先放小对话，测试点掉它（顺便量一下）
 * - 教学（tut-N）、地图说明、第一次的提示都记成看过了
 */
export function fullSave(): Record<string, unknown> {
  const day = (bestTotal: number, plays: number) => ({ bestStars: 3, bestTotal, plays });
  return {
    version: 3,
    wallet: 330,
    days: { '1': day(205, 3), '2': day(470, 2), '3': day(560, 2), '4': day(590, 2), '5': day(715, 2) },
    settings: { relaxed: false, musicVolume: 0.6, sfxVolume: 0.8 },
    seen: ['map-intro', 'tut-1', 'tut-2', 'tut-3', 'tut-4', 'tut-5', 'dex-green', 'dex-red', ...HINT_IDS],
    owned: ['dish', 'kettle', 'lanterns'],
    off: [],
  };
}

// ---------------- 量画面 ----------------

/** 一个长方形：左、上、右、下 */
export interface Box {
  l: number;
  t: number;
  r: number;
  b: number;
}

/**
 * button：src/ui/widgets.ts 的按钮；target：别的能点的小东西（地图印章、图鉴格子）；
 * surface：大块能点的（弹窗的纸、对话框）；text：要读的字；hud：营业时左上角的纸牌、金币、星星；bubble：客人头上的气泡
 */
export type Kind = 'button' | 'target' | 'surface' | 'text' | 'hud' | 'bubble';

export interface Item {
  id: number;
  kind: Kind;
  label: string;
  /** 营业画面顶上一排（深度 70）的东西 */
  hud: boolean;
  /** 外面套着的容器（编号）：字在按钮里、按钮在弹窗里，这种不算互相叠着 */
  ancestors: number[];
  /** 最外层那个东西在场景里排第几（谁画在谁上面） */
  top: number;
  /** 游戏画面里的位置（设计单位，画面高 860） */
  game: Box;
  /** 网页上的位置（CSS px） */
  client: Box;
  /**
   * 字才有：去掉 setPadding 的留白、再去掉一行字的行框比字号高出来的那一截（上下各一半），大约是字真正画出来的那一条（设计单位）。
   * 叠没叠用它比：上下挨着排的两行字，带留白的框会叠上十来个单位，字本身并没有碰到
   */
  ink?: Box;
}

export interface Measure {
  scene: string;
  /** 可视区域（CSS px） */
  vw: number;
  vh: number;
  /** 画布在网页上的位置 */
  canvas: Box;
  /** 1 个设计单位是多少 CSS px（= pt） */
  unitPx: number;
  /** 有弹窗的暗底时，暗底在场景里排第几（-1：没有）；暗底下面的东西不量 */
  coverTop: number;
  items: Item[];
  /** settle 用：能点的东西的位置、镜头淡入淡出（量完就丢） */
  signature: string;
}

/** 只在调试版里有的按钮（营业画面的快进、打烊，地图上的加钱），正式版没有，不检查 */
export const DEBUG_LABELS = ['×1', '×4', '打烊', '+500 文', '钱包清零', '小铺清空'];

/**
 * 在网页里跑（page.evaluate）：把场景里看得见的东西量出来。函数要自己带齐所有东西（不能用外面的变量）。
 * Phaser 的私有字段用 unknown 加类型断言读。
 */
export function collectInPage(arg: { key: string; debugLabels: string[] }): Measure {
  type Rect = { x: number; y: number; width: number; height: number };
  type Pt = { x: number; y: number };
  interface Mat {
    transformPoint(x: number, y: number): Pt;
  }
  interface PObj {
    type: string;
    visible?: boolean;
    alpha?: number;
    depth?: number;
    text?: string;
    list?: PObj[];
    input?: { enabled: boolean; hitArea?: { x?: number; y?: number; width?: number; height?: number } } | null;
    displayOriginX?: number;
    displayOriginY?: number;
    width?: number;
    height?: number;
    padding?: { left: number; right: number; top: number; bottom: number };
    style?: { fontSize?: string | number; metrics?: { fontSize: number } };
    getBounds?: () => Rect;
    getWorldTransformMatrix?: () => Mat;
  }
  interface Cam {
    x: number;
    y: number;
    width: number;
    height: number;
    zoomX: number;
    zoomY: number;
    scrollX: number;
    scrollY: number;
    originX: number;
    originY: number;
    fadeEffect?: { isRunning: boolean };
  }
  interface View {
    seat: number | null;
    mode: string;
    bubble: PObj;
    bubbleLayer: PObj;
  }
  const g = (window as unknown as {
    __game: { canvas: HTMLCanvasElement; scale: { width: number; height: number }; scene: { getScene(k: string): unknown } };
  }).__game;
  const scene = g.scene.getScene(arg.key) as { children: { list: PObj[] }; cameras: { main: Cam }; views?: Map<number, View> };
  const cam = scene.cameras.main;
  const cr = g.canvas.getBoundingClientRect();
  const kx = cr.width / g.scale.width;
  const ky = cr.height / g.scale.height;

  // 游戏世界里的点 → 游戏画面里的点（镜头的缩放、卷动）
  const toGame = (x: number, y: number): Pt => ({
    x: cam.x + cam.width * cam.originX + cam.zoomX * (x - cam.scrollX - cam.width * cam.originX),
    y: cam.y + cam.height * cam.originY + cam.zoomY * (y - cam.scrollY - cam.height * cam.originY),
  });
  const boxOf = (pts: Pt[]): Box => ({
    l: Math.min(...pts.map((p) => p.x)),
    t: Math.min(...pts.map((p) => p.y)),
    r: Math.max(...pts.map((p) => p.x)),
    b: Math.max(...pts.map((p) => p.y)),
  });
  const rectToGame = (r: Rect): Box =>
    boxOf([toGame(r.x, r.y), toGame(r.x + r.width, r.y), toGame(r.x, r.y + r.height), toGame(r.x + r.width, r.y + r.height)]);
  const toClient = (b: Box): Box => ({ l: cr.left + b.l * kx, t: cr.top + b.t * ky, r: cr.left + b.r * kx, b: cr.top + b.b * ky });
  /**
   * 能点的范围的四个角（游戏画面里，按左上、右上、右下、左下的顺序）：Phaser 判断点没点中用的那个长方形，
   * hitArea 减去 displayOrigin，再按世界变换转过去；没有 hitArea 的用 getBounds 的四个角
   */
  const hitCorners = (o: PObj): Pt[] | null => {
    const ha = o.input?.hitArea;
    const m = o.getWorldTransformMatrix?.();
    if (ha && typeof ha.width === 'number' && typeof ha.height === 'number' && m) {
      const x0 = (ha.x ?? 0) - (o.displayOriginX ?? 0);
      const y0 = (ha.y ?? 0) - (o.displayOriginY ?? 0);
      return [
        [x0, y0],
        [x0 + ha.width, y0],
        [x0 + ha.width, y0 + ha.height],
        [x0, y0 + ha.height],
      ].map(([x, y]) => {
        const p = m.transformPoint(x, y);
        return toGame(p.x, p.y);
      });
    }
    const b = o.getBounds?.();
    return b ? [toGame(b.x, b.y), toGame(b.x + b.width, b.y), toGame(b.x + b.width, b.y + b.height), toGame(b.x, b.y + b.height)] : null;
  };
  /**
   * settle 用来比「停没停稳」的样子：中心、两条边多长（取整）。弹窗展开时的缩放、滑进来时的位置都会变；
   * 只是轻轻左右摇（「有新版本」按钮一直在摇）不变。用外接框比的话，摇着的按钮永远停不稳（2026-12-22 复查时碰到过）
   */
  const poseOf = (c: Pt[]): string => {
    const cx = (c[0].x + c[2].x) / 2;
    const cy = (c[0].y + c[2].y) / 2;
    const w = Math.hypot(c[1].x - c[0].x, c[1].y - c[0].y);
    const h = Math.hypot(c[3].x - c[0].x, c[3].y - c[0].y);
    return [cx, cy, w, h].map((v) => Math.round(v)).join(',');
  };
  /** 能点的东西里写的字（地图印章上的「5」「结尾」、图鉴格子下面的名字）：先找浅的，跳过星星、「？」「新」 */
  const firstText = (o: PObj): string => {
    const queue = [...(o.list ?? [])];
    while (queue.length > 0) {
      const c = queue.shift()!;
      if (c.type === 'Text' && c.text && !/^[★☆？新\s]*$/.test(c.text)) return c.text.replace(/\n/g, '⏎');
      if (c.list) queue.push(...c.list);
    }
    return '';
  };
  const isButton = (o: PObj): boolean =>
    o.type === 'Container' &&
    !!o.input?.enabled &&
    o.list?.length === 2 &&
    o.list[1].type === 'Text' &&
    (o.list[0].type === 'Container' || o.list[0].type === 'Image');

  /** 字真正画出来的那一条：去掉留白，上下再去掉行框比字号多出来的一半（Phaser 量的行高是 style.metrics.fontSize） */
  const inkOf = (o: PObj, box: Box): Box => {
    const p = o.padding ?? { left: 0, right: 0, top: 0, bottom: 0 };
    const fs = Number.parseFloat(String(o.style?.fontSize ?? 0)) || 0;
    const lineH = o.style?.metrics?.fontSize ?? fs;
    const extra = Math.max(0, (lineH - fs) / 2);
    const rx = (box.r - box.l) / Math.max(1, o.width ?? box.r - box.l);
    const ry = (box.b - box.t) / Math.max(1, o.height ?? box.b - box.t);
    return { l: box.l + p.left * rx, r: box.r - p.right * rx, t: box.t + (p.top + extra) * ry, b: box.b - (p.bottom + extra) * ry };
  };

  const items: Item[] = [];
  const covers: number[] = [];
  const idOf = new Map<PObj, number>();
  /** 能点的东西的样子（见 poseOf），只给 signature 用 */
  const poses = new Map<Item, string>();
  let nextId = 1;
  const add = (kind: Kind, label: string, o: PObj, box: Box | null, anc: number[], top: number, hud: boolean, pose?: string) => {
    if (!box || !Number.isFinite(box.l + box.t + box.r + box.b)) return;
    const item: Item = { id: idOf.get(o) ?? nextId++, kind, label, hud, ancestors: anc, top, game: box, client: toClient(box) };
    if (kind === 'text') item.ink = inkOf(o, box);
    if (pose) poses.set(item, pose);
    items.push(item);
  };
  const walk = (list: PObj[], anc: number[], top: number, alpha: number, depth: number) => {
    list.forEach((o, i) => {
      const topIdx = anc.length === 0 ? i : top;
      const id = nextId++;
      idOf.set(o, id);
      const a = alpha * (o.alpha ?? 1);
      if (o.visible === false || a <= 0.05) return;
      const d = anc.length === 0 ? (o.depth ?? 0) : depth;
      const hud = arg.key === 'Day' && d === 70;
      if (isButton(o)) {
        const label = o.list![1].text ?? '';
        // 调试版才有的按钮：连里面的字一起跳过
        if (arg.debugLabels.includes(label)) return;
        const hc = hitCorners(o);
        add('button', label, o, hc && boxOf(hc), anc, topIdx, hud, hc ? poseOf(hc) : undefined);
      } else if (o.input?.enabled) {
        const hc = hitCorners(o);
        const hb = hc && boxOf(hc);
        if (hb && anc.length === 0 && o.type === 'Rectangle' && hb.r - hb.l >= g.scale.width * 0.95 && hb.b - hb.t >= g.scale.height * 0.95) {
          // 铺满整个画面的暗底（弹窗下面那一层）、整个画面都能点的那一层（剧情翻页）：它下面的东西被盖住了
          covers.push(topIdx);
        } else if (hc && hb) {
          const big = hb.r - hb.l > 500 || hb.b - hb.t > 500;
          add(big ? 'surface' : 'target', big ? '弹窗的纸 / 对话框' : firstText(o) || '（没有字）', o, hb, anc, topIdx, hud, poseOf(hc));
        }
      } else if (o.type === 'Text' && (o.text ?? '').trim() !== '') {
        const b = o.getBounds?.();
        add('text', (o.text ?? '').replace(/\n/g, '⏎'), o, b ? rectToGame(b) : null, anc, topIdx, hud);
      } else if (hud && anc.length === 0 && (o.type === 'Container' || o.type === 'Image')) {
        const b = o.getBounds?.();
        add('hud', o.type === 'Container' ? '左上角纸牌' : '纸牌上的金币 / 星星', o, b ? rectToGame(b) : null, anc, topIdx, hud);
      }
      if (o.list) walk(o.list, [...anc, id], topIdx, a, d);
    });
  };
  const list = scene.children.list;
  walk(list, [], 0, 1, 0);

  // 客人头上的气泡（点单、说的话、门口排队的耐心条）：量里面看得见的东西（气泡底图、茶点的图、茶杯、字）合起来的范围
  if (scene.views instanceof Map) {
    for (const v of scene.views.values()) {
      const layer = v.bubbleLayer;
      const b = v.bubble;
      if (!layer || !b || layer.visible === false || b.visible === false) continue;
      if ((layer.alpha ?? 1) * (b.alpha ?? 1) <= 0.05) continue;
      const parts = (b.list ?? []).filter((c) => c.visible !== false && (c.alpha ?? 1) > 0.05 && c.getBounds).map((c) => rectToGame(c.getBounds!()));
      if (parts.length === 0) continue;
      const box: Box = {
        l: Math.min(...parts.map((p) => p.l)),
        t: Math.min(...parts.map((p) => p.t)),
        r: Math.max(...parts.map((p) => p.r)),
        b: Math.max(...parts.map((p) => p.b)),
      };
      const what = v.mode === 'order' ? '点单' : v.mode === 'speech' ? '说的话' : v.mode === 'queue' ? '耐心条' : '气泡';
      const label = v.seat === null ? `门口排队的客人的${what}` : `第 ${v.seat + 1} 张桌子客人的${what}`;
      const layerIdx = list.indexOf(layer);
      add('bubble', label, b, box, layerIdx >= 0 ? [idOf.get(layer) ?? -1] : [], layerIdx, false);
    }
  }

  const coverTop = covers.length > 0 ? Math.max(...covers) : -1;
  const shown = items.filter((it) => it.top > coverTop);
  const round = (b: Box) => [b.l, b.t, b.r, b.b].map((v) => Math.round(v)).join(',');
  const signature = JSON.stringify({
    fade: !!cam.fadeEffect?.isRunning,
    coverTop,
    taps: shown.filter((it) => it.kind === 'button' || it.kind === 'target' || it.kind === 'surface').map((it) => `${it.label}@${poses.get(it) ?? round(it.game)}`),
  });
  return {
    scene: arg.key,
    vw: window.visualViewport?.width ?? window.innerWidth,
    vh: window.visualViewport?.height ?? window.innerHeight,
    canvas: { l: cr.left, t: cr.top, r: cr.right, b: cr.bottom },
    unitPx: ky,
    coverTop,
    items: shown,
    signature,
  };
}

export async function measure(page: Page, key: string): Promise<Measure> {
  return page.evaluate(collectInPage, { key, debugLabels: DEBUG_LABELS });
}

/**
 * 等画面停稳：镜头淡入淡出放完、能点的东西（按钮、弹窗）两次量出来的中心和大小一样（弹窗展开的动画放完了）。
 * 只比能点的东西：「新」字、客人的呼吸、标题字的浮动一直在动，比它们就永远停不下来；
 * 也不比转了多少角度（见 collectInPage 的 poseOf）：「有新版本」按钮一直轻轻摇
 */
export async function settle(page: Page, key: string, timeout = 15_000): Promise<Measure> {
  let last = '';
  const got: { m?: Measure } = {};
  await expect
    .poll(
      async () => {
        const m = await measure(page, key);
        got.m = m;
        const sig = JSON.parse(m.signature) as { fade: boolean };
        const same = !sig.fade && m.signature === last;
        last = m.signature;
        return same;
      },
      { timeout, intervals: [250], message: `${key} 画面一直停不稳（还在淡入淡出或者弹窗动画没放完）` },
    )
    .toBe(true);
  return got.m!;
}

/** 画面最上面一层（没被暗底盖住）里写着这几个字的按钮；没有就是 null */
export function topButton(m: Measure, label: string | RegExp): Item | null {
  const hit = m.items.filter((it) => it.kind === 'button' && (typeof label === 'string' ? it.label.includes(label) : label.test(it.label)));
  // 同名的按钮有好几个时，取画在最上面的
  hit.sort((a, b) => b.top - a.top);
  return hit[0] ?? null;
}

/** 点最上面一层里写着这几个字的按钮（暗底下面同名的按钮不算） */
export async function tapTopButton(page: Page, key: string, label: string | RegExp): Promise<void> {
  const m = await measure(page, key);
  const b = topButton(m, label);
  expect(b, `${key} 画面最上面一层找不到按钮「${label}」`).not.toBeNull();
  await tapGame(page, (b!.game.l + b!.game.r) / 2, (b!.game.t + b!.game.b) / 2);
}

/** 等到画面最上面一层出现（或者没有）这个按钮 */
export async function waitTopButton(page: Page, key: string, label: string | RegExp, present = true): Promise<void> {
  await expect
    .poll(async () => topButton(await measure(page, key), label) !== null, {
      timeout: 15_000,
      message: `${key} 画面上${present ? '一直没出现' : '一直还有'}按钮「${label}」`,
    })
    .toBe(present);
}

/** 等到弹窗的暗底有（或者没有） */
export async function waitCover(page: Page, key: string, present: boolean): Promise<void> {
  await expect
    .poll(async () => (await measure(page, key)).coverTop >= 0, { timeout: 15_000, message: `${key} 画面上的弹窗一直${present ? '没打开' : '没关上'}` })
    .toBe(present);
}

// ---------------- 检查 ----------------

const KIND_NAME: Record<Kind, string> = { button: '按钮', target: '能点的', surface: '弹窗', text: '字', hud: 'HUD', bubble: '气泡' };

function short(s: string): string {
  return s.length > 16 ? `${s.slice(0, 16)}…` : s;
}

function nameOf(it: Item): string {
  return `${it.hud && it.kind === 'text' ? 'HUD 的字' : KIND_NAME[it.kind]}「${short(it.label)}」`;
}

/** 两个长方形叠着的宽和高（有一个 ≤ 0 就是没叠着） */
export function overlap(a: Box, b: Box): { w: number; h: number } {
  return { w: Math.min(a.r, b.r) - Math.max(a.l, b.l), h: Math.min(a.b, b.b) - Math.max(a.t, b.t) };
}

/** 按钮、印章这类能点的东西至少 48pt（设计单位 96） */
export const MIN_TAP = 96;

const f1 = (v: number) => v.toFixed(1);

/**
 * 检查量出来的画面，返回发现的问题（一条一句话）：
 * 1. 画布铺满整个可视区域（没有黑边）
 * 2. 每样东西都在屏幕里、不进刘海 / 灵动岛那一条和底部横条那一条（按真机的 insets 算，不含游戏自己多留的 16）
 * 3. 按钮、印章、图鉴格子至少 96 设计单位（从桌面打开时 48pt）
 * 4. 不互相叠着：能点的和能点的、能点的和别的字、字和字、气泡和别的东西、HUD 和能点的 / 别的字、
 *    弹窗的纸 / 对话框和不在它里面的按钮（纸盖在按钮上，按钮就点不到了）
 * 5. 弹窗、对话框里的字和按钮不出这张纸的边
 */
export function layoutProblems(m: Measure, insets: Insets): string[] {
  const out: string[] = [];
  const tol = 0.5;
  const c = m.canvas;
  if (Math.abs(c.l) > 1.5 || Math.abs(c.t) > 1.5 || Math.abs(c.r - m.vw) > 1.5 || Math.abs(c.b - m.vh) > 1.5) {
    out.push(`画布没铺满屏幕（有黑边）：画布 ${f1(c.l)},${f1(c.t)}～${f1(c.r)},${f1(c.b)}，屏幕 ${m.vw}×${m.vh}`);
  }
  for (const it of m.items) {
    const b = it.client;
    if (b.l < -tol || b.t < -tol || b.r > m.vw + tol || b.b > m.vh + tol) {
      out.push(`${nameOf(it)} 出了屏幕：${f1(b.l)},${f1(b.t)}～${f1(b.r)},${f1(b.b)}（屏幕 ${m.vw}×${m.vh}）`);
    }
    if (b.l < insets.left - tol) out.push(`${nameOf(it)} 进了左边刘海那一条：左边在 ${f1(b.l)}pt，要 ≥ ${insets.left}`);
    if (b.r > m.vw - insets.right + tol) out.push(`${nameOf(it)} 进了右边刘海那一条：右边在 ${f1(b.r)}pt，要 ≤ ${m.vw - insets.right}`);
    if (b.b > m.vh - insets.bottom + tol) out.push(`${nameOf(it)} 进了底部横条那一条：下边在 ${f1(b.b)}pt，要 ≤ ${m.vh - insets.bottom}`);
    if (b.t < insets.top - tol) out.push(`${nameOf(it)} 进了顶上那一条：上边在 ${f1(b.t)}pt，要 ≥ ${insets.top}`);
    if (it.kind === 'button' || it.kind === 'target') {
      const w = it.game.r - it.game.l;
      const h = it.game.b - it.game.t;
      if (w < MIN_TAP - tol || h < MIN_TAP - tol) out.push(`${nameOf(it)} 太小：${f1(w)}×${f1(h)} 设计单位（要 ≥ ${MIN_TAP}，也就是从桌面打开时 48pt）`);
    }
  }
  // 互相叠着：字在按钮里、按钮在弹窗里这种「套着的」不算
  const related = (a: Item, b: Item) => a.ancestors.includes(b.id) || b.ancestors.includes(a.id);
  const tap = (it: Item) => it.kind === 'button' || it.kind === 'target';
  /** 按钮右上角的「新」字小圆章本来就盖在按钮角上（src/ui/modal.ts 的 newBadge） */
  const badge = (it: Item) => it.kind === 'text' && it.label === '新';
  const items = m.items;
  // 字用真正画出来的那一条比（见 Item.ink），别的用能点的范围 / 画出来的范围
  const shape = (it: Item) => it.ink ?? it.game;
  for (let i = 0; i < items.length; i++) {
    for (let j = i + 1; j < items.length; j++) {
      const a = items[i];
      const b = items[j];
      if (related(a, b)) continue;
      const o = overlap(shape(a), shape(b));
      const amount = `${f1(Math.max(0, o.w))}×${f1(Math.max(0, o.h))} 设计单位`;
      let limit: number | null = null;
      if (a.kind === 'surface' || b.kind === 'surface') {
        // 弹窗的纸 / 对话框只和不在它里面的按钮、印章比（它里面的字和按钮本来就在纸上；HUD、柜台被暗底盖着，不量）
        const other = a.kind === 'surface' ? b : a;
        limit = other.kind !== 'surface' && tap(other) ? 2 : null;
      } else if (tap(a) && tap(b)) limit = 0.5;
      else if ((tap(a) && b.kind === 'text') || (tap(b) && a.kind === 'text')) limit = badge(a) || badge(b) ? null : 2;
      else if (a.kind === 'text' && b.kind === 'text') limit = 1;
      else if (a.kind === 'bubble' || b.kind === 'bubble') limit = 2;
      else if ((a.kind === 'hud' && (tap(b) || (b.kind === 'text' && !b.hud))) || (b.kind === 'hud' && (tap(a) || (a.kind === 'text' && !a.hud)))) limit = 2;
      if (limit !== null && o.w > limit && o.h > limit) out.push(`${nameOf(a)} 和 ${nameOf(b)} 叠在一起（${amount}）`);
    }
  }
  // 5. 弹窗、对话框里的字和按钮不出这张纸的边（出框）：字按真正画出来的那一条算
  const surfaces = new Map(items.filter((it) => it.kind === 'surface').map((it) => [it.id, it]));
  for (const it of items) {
    if (it.kind === 'surface') continue;
    for (const id of it.ancestors) {
      const s = surfaces.get(id);
      if (!s) continue;
      const b = shape(it);
      if (b.l < s.game.l - 1 || b.t < s.game.t - 1 || b.r > s.game.r + 1 || b.b > s.game.b + 1) out.push(`${nameOf(it)} 出了${nameOf(s)}的边`);
    }
  }
  return out;
}

/** 按钮实际多大（pt）：从桌面打开时设计单位 ÷ 2；Safari 里画面整体缩小，会小一点（已知、能接受，只报告） */
export function buttonSizes(m: Measure): { label: string; kind: Kind; wPt: number; hPt: number; wUnits: number; hUnits: number }[] {
  return m.items
    .filter((it) => it.kind === 'button' || it.kind === 'target')
    .map((it) => ({
      label: it.label,
      kind: it.kind,
      wPt: +(it.client.r - it.client.l).toFixed(1),
      hPt: +(it.client.b - it.client.t).toFixed(1),
      wUnits: +(it.game.r - it.game.l).toFixed(1),
      hUnits: +(it.game.b - it.game.t).toFixed(1),
    }));
}

// ---------------- 截图和记录 ----------------

export const SHOT_DIR = join(import.meta.dirname, '..', 'e2e-shots', 'screens');

/**
 * 截图存到 e2e-shots/screens/<屏幕>__<画面>.png（按 CSS 像素存，和 pt 一样大）。
 * 截图时盖一层粉色斜纹标出刘海 / 灵动岛和底部横条那一条（截完拿掉）；同名的 .json 里是量到的东西和发现的问题
 */
export async function shootAndRecord(page: Page, screen: ScreenSpec, view: string, m: Measure, problems: string[]): Promise<string> {
  mkdirSync(SHOT_DIR, { recursive: true });
  const base = join(SHOT_DIR, `${screen.id}__${view}`);
  await page.evaluate((ins) => {
    const wrap = document.createElement('div');
    wrap.id = '__e2eSafeBands';
    const stripe = 'repeating-linear-gradient(45deg, rgba(255,0,120,0.28) 0 6px, rgba(255,0,120,0.06) 6px 12px)';
    const band = (css: string) => {
      const d = document.createElement('div');
      d.style.cssText = `position:fixed;z-index:2147483647;pointer-events:none;background:${stripe};${css}`;
      wrap.appendChild(d);
    };
    if (ins.left > 0) band(`left:0;top:0;bottom:0;width:${ins.left}px;border-right:1px dashed #f06`);
    if (ins.right > 0) band(`right:0;top:0;bottom:0;width:${ins.right}px;border-left:1px dashed #f06`);
    if (ins.bottom > 0) band(`left:0;right:0;bottom:0;height:${ins.bottom}px;border-top:1px dashed #f06`);
    if (ins.top > 0) band(`left:0;right:0;top:0;height:${ins.top}px;border-bottom:1px dashed #f06`);
    document.body.appendChild(wrap);
  }, screen.insets);
  await page.screenshot({ path: `${base}.png`, scale: 'css' });
  await page.evaluate(() => document.getElementById('__e2eSafeBands')?.remove());
  const record = {
    screen: screen.name,
    view,
    scene: m.scene,
    viewport: { w: m.vw, h: m.vh },
    unitPx: m.unitPx,
    problems,
    buttons: buttonSizes(m),
    items: m.items.map((it) => ({ kind: it.kind, label: it.label, hud: it.hud, client: it.client, game: it.game, ink: it.ink })),
  };
  writeFileSync(`${base}.json`, JSON.stringify(record, null, 1));
  return `${base}.png`;
}
