// 茶亭小铺的三页、第二章的图鉴（docs/rules.md 12.11）：每一页上写了什么、点了以后存档怎么变；老店的两页还和原来一样。
//
// 做法：装真的 shopPanel.ts、dexPanel.ts 和真的存档，只把画画的那一层（Phaser、按钮、纸）换成假的，记下摆了哪些字、哪些按钮。
// 排得好不好看这里看不出来，要看截图。
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import test from 'node:test';
import { CH2_DEX } from '../../src/data/ch2/dex.ts';
import { CARRIED, OLD_SHOP_NOTE, PAVILION_SHOP, PAVILION_SHOP_WORDS as WORDS, SHOP2_INTRO } from '../../src/data/ch2/shop.ts';
import { DEX } from '../../src/data/dex.ts';
import { SHOP } from '../../src/data/shop.ts';
import { defaultSave } from '../../src/systems/save/saveStore.ts';
import type { SaveData } from '../../src/systems/save/types.ts';

// ---------------- 假的画面 ----------------

type Any = any; // eslint-disable-line -- 假的画面对象，什么方法都答应

let made: Any[] = [];

/** 一样东西。没写的方法（setOrigin、fillStyle……）都答应一声，返回自己 */
class Thing {
  list: Any[] = [];
  parent: Any = null;
  gone = false;
  x = 0;
  y = 0;
  width = 100;
  height = 100;
  depth = 0;
  text = '';
  /** 盖住底下、不让点的一层 */
  isCover = false;
  /** 按钮：点了做什么 */
  onTap: (() => void) | null = null;
  events = new Map<string, (...args: Any[]) => void>();
  constructor() {
    const self = new Proxy(this, {
      get: (t: Any, key) => (key in t || typeof key === 'symbol' ? t[key] : () => self),
    });
    made.push(self);
    return self;
  }
  add(what: Any): this {
    for (const o of [what].flat()) {
      o.parent = this;
      this.list.push(o);
    }
    return this;
  }
  setPosition(x: number, y = x): this { this.x = x; this.y = y; return this; }
  setY(y: number): this { this.y = y; return this; }
  setDepth(d: number): this { this.depth = d; return this; }
  setText(s: string): this { this.text = s; return this; }
  on(name: string, fn: (...args: Any[]) => void): this { this.events.set(name, fn); return this; }
  destroy(): void { this.gone = true; for (const o of this.list) o.destroy(); }
}
class Picture extends Thing {}

const thing = (x = 0, y = 0): Any => new Thing().setPosition(x, y);
const words = (_scene: Any, x: number, y: number, s: string): Any => Object.assign(thing(x, y), { text: s, width: s.length * 40, height: 44 });

let notes: { say: string; ok: () => void }[] = [];
const ui = {
  phaser: { GameObjects: { Image: Picture, Graphics: Thing, Events: { DESTROY: 'destroy' } } },
  widgets: {
    COLOR: {}, text: words, breakLines: (s: string) => s, fitText() {}, paperInset: () => 44,
    viewRect: () => ({ x: 0, y: 0, w: 1864, h: 860 }),
    blocker: () => Object.assign(thing(), { isCover: true }),
    button: (scene: Any, x: number, y: number, o: Any) => Object.assign(thing(x, y).add(words(scene, 0, 0, o.label)), { onTap: o.onTap }),
  },
  modal: {
    openModal: () => {
      let open = true;
      const panel = thing().setDepth(901);
      return { panel, isOpen: () => open, close: () => { open = false; panel.destroy(); } };
    },
    newBadge: (scene: Any) => words(scene, 0, 0, '新'),
  },
  layout: { fontPx: (pt: number) => pt * 2, unitsForPt: (pt: number) => pt * 2, safeAreaInGame: () => ({ left: 118, right: 118, top: 0, bottom: 42 }) },
  panels: {
    petals() {},
    noteDialog: (_scene: Any, say: string, onOk: () => void) => { notes.push({ say, ok: onOk }); },
  },
};
(globalThis as Any).fakeUi = ui;

const now = { ms: 0 };
const scene: Any = {
  add: { container: (x: number, y: number, list: Any[] = []) => thing(x, y).add(list), graphics: () => thing(), rectangle: () => thing(), image: (x: number, y: number) => new Picture().setPosition(x, y) },
  textures: { exists: (key: string) => !key.startsWith('dex_') },
  game: { canvas: {} },
  time: { get now() { return now.ms; } },
  tweens: { add() {} },
};

/** 换成假的那几个文件 */
const FAKES: Record<string, string> = {
  'ui/widgets.ts': 'export const { COLOR, text, breakLines, fitText, paperInset, viewRect, blocker, button } = globalThis.fakeUi.widgets;',
  'ui/modal.ts': 'export const { openModal, newBadge } = globalThis.fakeUi.modal;',
  'ui/layout.ts': 'export const { fontPx, unitsForPt, safeAreaInGame } = globalThis.fakeUi.layout;',
  'scenes/day/panels.ts': 'export const { petals, noteDialog } = globalThis.fakeUi.panels;',
  'scenes/day/CounterView.ts': 'export const STEAMER_STACK_PX = 30;',
  'game/sound.ts': 'export const SOUND_MANIFEST = { music: {}, sfx: {} };',
  'systems/audio/audioSystem.ts': 'export const createAudioSystem = () => { throw new Error("这里用不到"); };',
  'env.ts': 'export const isTrial = false, ch2Open = true;',
};
const TAG = '?panels';
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (!context.parentURL?.endsWith(TAG)) return nextResolve(specifier, context);
    if (specifier === 'phaser') return { url: `fake:phaser${TAG}`, shortCircuit: true };
    const file = new URL(/\.\w+$/.test(specifier) ? specifier : `${specifier}.ts`, context.parentURL).href;
    return { url: file + TAG, shortCircuit: true };
  },
  load(url, context, nextLoad) {
    if (!url.endsWith(TAG)) return nextLoad(url, context);
    if (url.startsWith('fake:')) return { format: 'module', source: 'export default globalThis.fakeUi.phaser;', shortCircuit: true };
    const file = url.slice(0, -TAG.length);
    const fake = FAKES[file.split('/src/')[1]];
    if (fake) return { format: 'module', source: fake, shortCircuit: true };
    return { format: 'module-typescript', source: readFileSync(new URL(file), 'utf8'), shortCircuit: true };
  },
});
const load = (name: string): Promise<Any> => import(new URL(`../../src/${name}`, import.meta.url).href + TAG);
const { openShop, shopStartTab } = await load('scenes/map/shopPanel.ts');
const { openDex, dexNewCount } = await load('scenes/map/dexPanel.ts');
const { services } = await load('game/services.ts');

// ---------------- 看画面、点按钮 ----------------

const rootOf = (o: Any): Any => (o.parent ? rootOf(o.parent) : o);
const alive = () => made.filter((o) => !o.gone);
/** 画面上的字，换行去掉 */
const shown = (): string[] => alive().map((o) => o.text.replaceAll('\n', '')).filter(Boolean);
const has = (s: string) => shown().includes(s);
const buttons = () => alive().filter((o) => o.onTap);
const labels = (): string[] => buttons().map((b) => b.list[0].text);

/** 点一下写着 label 的按钮（第 i 个）。上面盖着一层的话点不到，返回 false */
function tap(label: string, i = 0): boolean {
  const b = buttons().filter((o) => o.list[0].text === label)[i];
  assert.ok(b, `画面上没有「${label}」这个按钮`);
  const covers = alive().filter((o) => o.isCover && o.depth >= rootOf(b).depth && made.indexOf(o) > made.indexOf(rootOf(b)));
  if (covers.length > 0) return false;
  b.onTap();
  return true;
}

const star = { bestStars: 1, bestTotal: 500, plays: 1 };
const cleared = (...days: number[]): SaveData['days'] => Object.fromEntries(days.map((d) => [d, star]));
const CH1_DAYS = cleared(1, 2, 3, 4, 5);

/** 清空画面，换一份存档 */
function fresh(patch: Partial<SaveData>): void {
  made = [];
  notes = [];
  now.ms = 0;
  services.save = { ...defaultSave(), seen: [SHOP2_INTRO.seen], ...patch };
}
function shop(tab: string, pavilion: boolean, patch: Partial<SaveData>): Any {
  fresh(patch);
  return openShop(scene, () => {}, tab, false, pavilion);
}
/** 这一页上有哪几样 */
const goods = () => [...SHOP, ...PAVILION_SHOP].filter((it) => has(it.name)).map((it) => it.id);

// ---------------- 小铺 ----------------

test('老店还是两页：升级五样、装修三样，没有茶亭的字，也不说茶亭的开场那句', () => {
  shop('upgrade', false, { days: CH1_DAYS, wallet: 9999, seen: [] });
  assert.deepEqual(labels().filter((s) => s !== '买下'), ['关上', '升级', '装修']);
  assert.deepEqual(goods(), ['dish', 'kettle', 'fire', 'layers', 'phono']);
  assert.ok(has('买下以后一直都在，用得上的日子里自己就用上了'));
  assert.ok(!has(OLD_SHOP_NOTE));
  assert.equal(notes.length, 0);
  tap('装修');
  assert.deepEqual(goods(), SHOP.filter((it) => it.kind === 'decor').map((it) => it.id));
  assert.ok(has('摆出来的每一件装修，让每位付钱的客人多给 1 文小费；买过的可以收起来'));
  assert.ok(!has(OLD_SHOP_NOTE));
});

test('茶亭三页：升级、装修、老四样，每一页最下面都说留在老店的那四件', () => {
  const panel = shop('upgrade', true, { days: cleared(6) });
  const pages = {
    升级: ['charcoal', 'bench', 'cover', 'helper'],
    装修: ['curtain', 'urn', 'windlamps'],
    老四样: [...CARRIED],
  };
  for (const [label, ids] of Object.entries(pages)) {
    tap(label);
    assert.deepEqual(goods(), ids, label);
    assert.equal(shown().filter((s) => s === OLD_SHOP_NOTE).length, 1, label);
    // 这份存档没打过第一章，老四样没带来：那一页说去哪里带
    assert.ok(has({ 升级: WORDS.upgradeTab, 装修: WORDS.decorTab, 老四样: WORDS.oldHow }[label]!), label);
  }
  assert.equal(panel.tab(), 'carried');
  // 带来了：就不说去哪里带了
  shop('carried', true, { days: cleared(6), owned: [...CARRIED] });
  assert.ok(has(WORDS.upgradeTab) && !has(WORDS.oldHow));
});

test('还没上架的写章内第几天，画面上不出现内部编号', () => {
  for (const tab of ['upgrade', 'decor']) {
    shop(tab, true, { days: {} });
    const items = PAVILION_SHOP.filter((it) => it.kind === tab);
    assert.deepEqual(shown().filter((s) => s.startsWith('过了第')), items.map((it) => `过了第 ${it.afterDay - 5} 天上架`));
  }
  // 老店的照旧
  shop('upgrade', false, { days: {} });
  assert.deepEqual(shown().filter((s) => s.startsWith('过了第')), SHOP.filter((it) => it.kind === 'upgrade').map((it) => `过了第 ${it.afterDay} 天上架`));
});

test('老四样没带来（只有试玩版会这样）：只写一句，不写价钱、不写第几天、没有按钮；第一章打过了就照样能买', () => {
  shop('carried', true, { days: cleared(6), wallet: 9999 });
  assert.equal(shown().filter((s) => s === WORDS.oldLocked).length, 4);
  assert.ok(!shown().some((s) => /^\d+ 文$|上架/.test(s)));
  assert.deepEqual(labels(), ['关上', '升级', '装修', '老四样']);
  shop('carried', true, { days: { ...CH1_DAYS, ...cleared(6) }, wallet: 9999, owned: ['dish'] });
  assert.equal(labels().filter((s) => s === '买下').length, 3);
  assert.ok(has('✓ 已经用上了'));
});

test('阿舟看火：买过以后能让他歇着、再请他来；别的升级买过了没有开关', () => {
  const owned = ['charcoal', 'bench', 'cover', 'helper'];
  shop('upgrade', true, { days: cleared(6, 7, 8, 9), owned });
  assert.equal(shown().filter((s) => s === '✓ 已经用上了').length, 3);
  assert.ok(has(WORDS.helperOn));
  assert.deepEqual(labels(), ['关上', '升级', '装修', '老四样', WORDS.helperStop]);
  tap(WORDS.helperStop);
  assert.deepEqual(services.save.off, ['helper']);
  assert.ok(has(WORDS.helperOff) && !has(WORDS.helperOn));
  // 按钮换了字，正好在手指底下：马上再点一下不算
  tap(WORDS.helperStart);
  assert.deepEqual(services.save.off, ['helper']);
  now.ms += 1000;
  tap(WORDS.helperStart);
  assert.deepEqual(services.save.off, []);
  assert.deepEqual(services.save.owned, owned);
});

test('买下：扣一次钱、钱包那行跟着变；钱不够的写还差多少', () => {
  shop('upgrade', true, { days: cleared(6, 7), wallet: 900 });
  assert.equal(labels().filter((s) => s === '买下').length, 2);
  tap('买下');
  // 连点的第二下落在长凳上也不算
  assert.deepEqual([services.save.wallet, services.save.owned], [500, ['charcoal']]);
  assert.ok(has('钱包里有 500 文'));
  assert.ok(has('还差 100 文'));
  assert.ok(!labels().includes('买下'));
});

test('先开哪一页：头一个有买得起的；都没有就开升级页（老店和原来的规矩一样）', () => {
  const start = (pavilion: boolean, patch: Partial<SaveData>) => {
    fresh(patch);
    return shopStartTab(pavilion);
  };
  const upgrades = SHOP.filter((it) => it.kind === 'upgrade').map((it) => it.id);
  assert.equal(start(false, { days: CH1_DAYS, wallet: 9999 }), 'upgrade');
  assert.equal(start(false, { days: CH1_DAYS, wallet: 9999, owned: upgrades }), 'decor');
  assert.equal(start(false, { days: CH1_DAYS, wallet: 0 }), 'upgrade');
  const all = PAVILION_SHOP.map((it) => it.id);
  assert.equal(start(true, { days: cleared(6), wallet: 9999 }), 'upgrade');
  assert.equal(start(true, { days: cleared(6), wallet: 9999, owned: ['charcoal'] }), 'decor');
  assert.equal(start(true, { days: { ...CH1_DAYS, ...cleared(6) }, wallet: 9999, owned: all }), 'carried');
  assert.equal(start(true, { days: { ...CH1_DAYS, ...cleared(6) }, wallet: 0 }), 'upgrade');
});

test('第一次打开茶亭的小铺说一句：点了「好的」才记下来，说明还在的时候点不到底下的「买下」', () => {
  const save = { days: cleared(6), wallet: 1000, seen: [] };
  shop('upgrade', true, save);
  assert.deepEqual(notes.map((n) => n.say), [SHOP2_INTRO.say]);
  assert.equal(tap('买下'), false);
  assert.equal(tap('关上'), false);
  assert.equal(services.save.wallet, 1000);
  assert.deepEqual(services.save.seen, []);
  notes[0].ok();
  assert.deepEqual(services.save.seen, [SHOP2_INTRO.seen]);
  assert.equal(tap('买下'), true);
  assert.equal(services.save.wallet, 600);
  // 看过了就不再说
  shop('upgrade', true, { ...save, seen: [SHOP2_INTRO.seen] });
  assert.equal(notes.length, 0);
});

// ---------------- 图鉴 ----------------

/** 图鉴的格子（能点的方块），从上到下、从左到右 */
const tiles = () => alive().filter((o) => o.events.has('pointerup'));
const grid = () => [new Set(tiles().map((o) => Math.round(o.x))).size, new Set(tiles().map((o) => Math.round(o.y))).size];

test('图鉴：第二章四样摆成 2 × 2，老店六样还是 3 × 2；没开的写章内第几天', () => {
  fresh({ days: cleared(6, 7) });
  openDex(scene, () => {}, null, false, CH2_DEX);
  assert.deepEqual([tiles().length, grid()], [4, [2, 2]]);
  assert.ok(has('收集了 3 / 4 样'));
  assert.ok(has('第 4 天') && !has('桂花糖藕'));
  assert.ok(has('第 1 天的菜单上有它'));
  assert.ok(!shown().some((s) => /第 ([6-9]|1\d) 天/.test(s)));
  fresh({ days: CH1_DAYS });
  openDex(scene, () => {}, null, false);
  assert.deepEqual([tiles().length, grid()], [DEX.length, [3, 2]]);
});

test('图鉴：点开一页「新」就没了；没开的点了不翻页', () => {
  fresh({ days: cleared(6, 7) });
  assert.equal(dexNewCount(CH2_DEX), 3);
  let changed = 0;
  const panel = openDex(scene, () => { changed++; }, null, false, CH2_DEX);
  assert.deepEqual([panel.current(), dexNewCount(CH2_DEX), shown().filter((s) => s === '新').length], ['smokedBean', 2, 2]);
  const press = (i: number) => tiles()[i].events.get('pointerup')!({ wasCanceled: false });
  press(2);
  assert.equal(panel.current(), 'dingsheng');
  assert.ok(has(CH2_DEX[2].lines[0]));
  assert.deepEqual([dexNewCount(CH2_DEX), changed], [1, 2]);
  press(3);
  assert.equal(panel.current(), 'dingsheng');
  assert.deepEqual(services.save.seen, [SHOP2_INTRO.seen, 'dex-smokedBean', 'dex-dingsheng']);
});
