// 试玩版和正式的游戏在同一个网站（github.io 同一个域名）下面，localStorage、sessionStorage、离线缓存都是共用的。
// 这里守着最要紧的一条：试玩版一个字节都不能读、不能写正式游戏存在手机里的东西（主存档、备份、坏存档、引导页的记录、离线缓存）。
//
// 做法：把真的 env.ts、services.ts、guides.ts、register.ts 按「试玩版」和「正式版」各装一遍，放进假的手机里，
// 会存东西的事全做一遍，记下它们碰过的每一个名字。正式版那一遍是对照：说明这套假手机真的看得见它们在碰什么。
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { join, relative, sep } from 'node:path';
import test, { type TestContext } from 'node:test';
import { fileURLToPath } from 'node:url';
import { RELEASE_NAMES, TRIAL_NAMES, storageNames } from '../../src/systems/save/names.ts';
import { BACKUP_KEY, CORRUPT_KEY, SAVE_KEY, SAVE_VERSION } from '../../src/systems/save/types.ts';

const src = new URL('../../src/', import.meta.url);
type Mode = 'release' | 'trial' | 'trial-debug';
/** 前四版试玩用过的主存档的名字（Fumi 的手机、电脑里还有） */
const OLD_TRIALS = ['teahouse-trial-ch2-save', 'teahouse-trial-ch2-r3-save', 'teahouse-trial-ch2-r4-save'];

// ---------------- 名字 ----------------

test('两套名字没有一个一样，自己那一套里也不重复', () => {
  const release = Object.values(RELEASE_NAMES);
  const trial = Object.values(TRIAL_NAMES);
  assert.deepEqual(Object.keys(TRIAL_NAMES).sort(), Object.keys(RELEASE_NAMES).sort());
  assert.equal(new Set([...release, ...trial]).size, release.length + trial.length);
  for (const name of trial) assert.match(name, /^teahouse-trial-ch2-/);
  // 前四版试玩的存档只有第二章、天天都开着，接不上了：名字不能和现在的撞上
  for (const name of [...release, ...trial]) assert.ok(!OLD_TRIALS.includes(name), name);
  assert.equal(storageNames(true), TRIAL_NAMES);
  assert.equal(storageNames(false), RELEASE_NAMES);
});

test('正式游戏的名字没有变（变了的话，妈妈手机上的存档就读不到了）', () => {
  assert.deepEqual(RELEASE_NAMES, {
    save: 'teahouse-save', backup: 'teahouse-save-backup', corrupt: 'teahouse-save-corrupt', homeGuide: 'teahouse-home-guide-dismissed',
  });
  assert.deepEqual([SAVE_KEY, BACKUP_KEY, CORRUPT_KEY], [RELEASE_NAMES.save, RELEASE_NAMES.backup, RELEASE_NAMES.corrupt]);
});

test('往手机里存东西的只有这几个文件，名字只写在 names.ts、types.ts 里（新加的要在这里登记，试玩版也要有自己的名字）', () => {
  const root = fileURLToPath(src);
  const stores: string[] = [];
  const workers: string[] = [];
  const named: string[] = [];
  for (const entry of readdirSync(root, { recursive: true, withFileTypes: true })) {
    if (!entry.isFile() || !entry.name.endsWith('.ts')) continue;
    const path = join(entry.parentPath, entry.name);
    const name = relative(root, path).split(sep).join('/');
    // 注释里提到的不算
    const code = readFileSync(path, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/.*$/gm, '$1');
    if (/\b(localStorage|sessionStorage|indexedDB|caches|cookie|cookieStore|BroadcastChannel)\b|navigator\.(storage|locks)/.test(code)) stores.push(name);
    if (/\bserviceWorker\b/.test(code)) workers.push(name);
    if (/['"`]teahouse-/.test(code)) named.push(name);
  }
  assert.deepEqual(stores.sort(), ['systems/save/saveStore.ts', 'ui/guides.ts']);
  // main.ts、swap.ts 只看一眼「有没有离线缓存在管」，登记和发消息都在 register.ts
  assert.deepEqual(workers.sort(), ['main.ts', 'systems/pwa/register.ts', 'systems/pwa/swap.ts']);
  assert.deepEqual(named.sort(), ['systems/save/names.ts', 'systems/save/types.ts']);
});

// ---------------- 假的手机 ----------------

registerHooks({
  resolve(specifier, context, nextResolve) {
    const query = /\/src\/[^?]*(\?mode=[a-z-]+)$/.exec(context.parentURL ?? '')?.[1];
    if (!query || !specifier.startsWith('.')) return nextResolve(specifier, context);
    // src 里的 import 不写扩展名（Vite 的习惯），补上；「哪一种打包」跟着传下去，两种各装各的，互不影响
    const file = new URL(/\.\w+$/.test(specifier) ? specifier : `${specifier}.ts`, context.parentURL).href;
    return { url: file + query, shortCircuit: true };
  },
  load(url, context, nextLoad) {
    const found = /^(file:.*\/src\/([^?]*))\?mode=([a-z-]+)$/.exec(url);
    if (!found) return nextLoad(url, context);
    const [, file, name, mode] = found;
    // 声音和这里要查的没有关系（要用到 mp3 和 AudioContext），换成什么都不做的
    if (name === 'game/sound.ts') return { format: 'module', source: 'export const SOUND_MANIFEST = { music: {}, sfx: {} };', shortCircuit: true };
    if (name === 'systems/audio/audioSystem.ts') {
      return { format: 'module', source: 'export const createAudioSystem = () => new Proxy({}, { get: () => () => {} });', shortCircuit: true };
    }
    const base = mode === 'release' ? '/afternoon-teahouse/' : '/afternoon-teahouse/samples/ch2/';
    return {
      format: 'module-typescript',
      source: readFileSync(new URL(file), 'utf8').replaceAll('import.meta.env', `(${JSON.stringify({ MODE: mode, PROD: true, BASE_URL: base })})`),
      shortCircuit: true,
    };
  },
});

/** 记下碰过哪些名字的假存储 */
class WatchedStorage {
  readonly data = new Map<string, string>();
  readonly touched = new Set<string>();
  getItem(key: string) { this.touched.add(key); return this.data.get(key) ?? null; }
  setItem(key: string, value: string) { this.touched.add(key); this.data.set(key, String(value)); }
  removeItem(key: string) { this.touched.add(key); this.data.delete(key); }
  clear() { throw new Error('不许整个清空：别的游戏的存档也在里面'); }
  key() { throw new Error('不许一个一个翻：会翻到正式游戏的存档'); }
  get length(): number { throw new Error('不许一个一个翻：会翻到正式游戏的存档'); }
}

const SAFARI = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_3 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.3 Mobile/15E148 Safari/604.1';

/** 妈妈手机上已经有的东西：打过几天的存档、备份、一份坏存档、引导页的记录 */
const MOM_LOCAL = {
  [RELEASE_NAMES.save]: JSON.stringify({ version: SAVE_VERSION, wallet: 812, days: { 1: { bestStars: 3, bestTotal: 130, plays: 2 } }, seen: ['tut-1'], owned: ['kettle'], off: [] }),
  [RELEASE_NAMES.backup]: JSON.stringify({ version: SAVE_VERSION, wallet: 700 }),
  [RELEASE_NAMES.corrupt]: '坏的',
};
const MOM_SESSION = { [RELEASE_NAMES.homeGuide]: '1' };

function phone(t: TestContext) {
  const local = new WatchedStorage();
  const session = new WatchedStorage();
  for (const [k, v] of Object.entries(MOM_LOCAL)) local.data.set(k, v);
  for (const [k, v] of Object.entries(MOM_SESSION)) session.data.set(k, v);

  /** 对离线缓存做了什么 */
  const worker: string[] = [];
  const watchedWorker = (what: string) => Object.assign(new EventTarget(), {
    state: 'activated',
    postMessage(data: { type: string }) { worker.push(`${what} ← ${data.type}`); },
  });
  // 手机上装过正式的游戏：它的离线缓存也管着试玩页（网址在它下面），而且正好有一个新版本等着
  const registration = Object.assign(new EventTarget(), {
    active: watchedWorker('正在用的'), waiting: watchedWorker('等着的'), installing: null, update: async () => { worker.push('update'); },
  });
  const container = Object.assign(new EventTarget(), {
    controller: registration.active,
    register: async (url: string) => { worker.push(`register ${url}`); return registration; },
  });
  const forbidden = (what: string) => new Proxy({}, { get(_target, key) { throw new Error(`不许碰 ${what}.${String(key)}`); } });

  const els = new Map<string, { classes: Set<string>; click: () => void }>();
  const el = (id: string) => {
    const classes = new Set<string>();
    const listeners: (() => void)[] = [];
    const node = {
      classes, textContent: '', innerHTML: '',
      classList: { add: (c: string) => classes.add(c), remove: (c: string) => classes.delete(c) },
      addEventListener: (_type: string, fn: () => void) => { listeners.push(fn); },
      click: () => { for (const fn of listeners) fn(); },
    };
    els.set(id, node);
    return node;
  };
  const document = Object.assign(new EventTarget(), {
    visibilityState: 'visible',
    getElementById: (id: string) => els.get(id) ?? el(id),
    querySelector: () => null,
    body: { classList: { toggle() {} } },
  });
  const location = { search: '', protocol: 'https:', hostname: 'fumi-39.github.io', reload() { worker.push('reload'); } };
  const globals: Record<string, unknown> = {
    localStorage: local, sessionStorage: session, caches: forbidden('caches'), indexedDB: forbidden('indexedDB'),
    navigator: { userAgent: SAFARI, platform: 'iPhone', maxTouchPoints: 5, serviceWorker: container },
    matchMedia: () => ({ matches: false }), document, location,
    window: { localStorage: local, sessionStorage: session, location },
  };
  for (const [key, value] of Object.entries(globals)) {
    const saved = Object.getOwnPropertyDescriptor(globalThis, key);
    Object.defineProperty(globalThis, key, { value, configurable: true, writable: true });
    t.after(() => {
      if (saved) Object.defineProperty(globalThis, key, saved);
      else Reflect.deleteProperty(globalThis, key);
    });
  }
  return { local, session, worker, el: (id: string) => els.get(id) };
}

const open = (path: string, mode: Mode) => import(`${new URL(path, src).href}?mode=${mode}`);

/** 会往手机里存东西、会碰离线缓存的事，全做一遍 */
async function playEverything(mode: Mode, p: ReturnType<typeof phone>) {
  const { services, ...s } = await open('game/services.ts', mode);
  s.initServices();
  const loaded = structuredClone(services.save);
  s.setSettings({ relaxed: true, musicVolume: 0.2 });
  s.rememberSeen('ch2-pot');
  s.recordDay({ day: 7, total: 480, stars: 3 });
  s.skipChapter1();
  const skippable = s.canSkipChapter1() as boolean;
  s.addWallet(5000);
  const { SHOP } = await open('data/shop.ts', mode);
  s.shopBuy(SHOP.find((it: { id: string }) => it.id === 'kettle'));
  s.shopSetOn('kettle', false);
  const played = structuredClone(services.save);
  // 关掉重开：存进去的读得回来
  s.initServices();
  const reopened = structuredClone(services.save);
  s.shopReset();
  // 主存档坏了：原样留一份、从备份恢复；再整个清空
  const names = storageNames(mode !== 'release');
  p.local.data.set(names.save, '{坏');
  s.initServices();
  services.store.reset();

  const { setupGuides } = await open('ui/guides.ts', mode);
  setupGuides();
  const homeGuide = p.el('ovHome')?.classes.has('show') ?? false;
  p.el('btnHomeOk')!.click();

  const { pwa } = await open('systems/pwa/register.ts', mode);
  let notices = 0;
  await pwa.register();
  pwa.onUpdateAvailable(() => { notices++; });
  pwa.onControllerChange(() => { notices++; });
  const applied = pwa.applyUpdate();
  navigator.serviceWorker.dispatchEvent(new Event('controllerchange'));
  return { loaded, skippable, played, reopened, homeGuide, notices, applied, offline: mode === 'release' ? null : await pwa.offlineStatus() };
}

for (const mode of ['trial', 'trial-debug'] as const) {
  test(`${mode}：全做一遍，正式游戏存的东西一样都没读过、没动过，离线缓存也没碰`, async (t) => {
    const p = phone(t);
    const r = await playEverything(mode, p);

    // 读过、写过、删过的名字，全是试玩版自己的（前四版试玩的也不碰）
    assert.deepEqual([...p.local.touched].sort(), [TRIAL_NAMES.save, TRIAL_NAMES.backup, TRIAL_NAMES.corrupt].sort());
    assert.deepEqual([...p.session.touched], [TRIAL_NAMES.homeGuide]);
    // 妈妈的东西原样都在
    for (const [k, v] of Object.entries(MOM_LOCAL)) assert.equal(p.local.data.get(k), v, k);
    for (const [k, v] of Object.entries(MOM_SESSION)) assert.equal(p.session.data.get(k), v, k);

    // 从头开始，不是接着妈妈的存档；自己的存得住
    assert.equal(r.loaded.wallet, 0);
    assert.deepEqual(r.loaded.owned, []);
    assert.deepEqual(r.played.owned, ['kettle']);
    // 「跳过第一章」：五天各记一颗星，给 2000 文；跳过以后就不再给跳了
    const one = { bestStars: 1, bestTotal: 0, plays: 1 };
    assert.deepEqual(r.played.days, { 1: one, 2: one, 3: one, 4: one, 5: one, 7: { bestStars: 3, bestTotal: 480, plays: 1 } });
    assert.equal(r.played.wallet, 480 + 2000 + 5000 - 220);
    assert.equal(r.skippable, false);
    assert.deepEqual(r.reopened, r.played);

    // 不登记，不向正式游戏的离线缓存问话，也不叫它换版
    assert.deepEqual(p.worker, []);
    assert.equal(r.applied, false);
    assert.equal(r.notices, 0);
    assert.equal(r.offline, 'none');
    // 不弹「放到手机桌面」
    assert.equal(r.homeGuide, false);
  });
}

test('「跳过第一章」：已经拿到过星的天，成绩、次数都不动；没拿到星的只补一颗；第 5 天过了就不给跳，再点也没有变化', async (t) => {
  const p = phone(t);
  const days = { 1: { bestStars: 3, bestTotal: 130, plays: 2 }, 2: { bestStars: 0, bestTotal: 90, plays: 4 } };
  p.local.data.set(TRIAL_NAMES.save, JSON.stringify({ version: SAVE_VERSION, wallet: 30, days, seen: ['tut-1'], owned: [], off: [] }));
  const { services, ...s } = await open('game/services.ts', 'trial');
  s.initServices();
  assert.equal(s.canSkipChapter1(), true);
  s.skipChapter1();
  const one = { bestStars: 1, bestTotal: 0, plays: 1 };
  const after = { 1: days[1], 2: { bestStars: 1, bestTotal: 90, plays: 4 }, 3: one, 4: one, 5: one };
  assert.deepEqual(services.save.days, after);
  assert.equal(services.save.wallet, 2030);
  assert.deepEqual(services.save.seen, ['tut-1']);
  assert.equal(s.canSkipChapter1(), false);
  s.skipChapter1();
  assert.equal(services.save.wallet, 2030, '不能一直点着拿钱');
  s.initServices();
  assert.deepEqual(services.save.days, after, '存进手机了');
});

test('对照：正式的游戏照旧用原来的名字、照旧登记离线缓存，试玩版的名字一个都不碰', async (t) => {
  const p = phone(t);
  p.session.data.clear(); // 这一次打开还没点过「知道了」
  const r = await playEverything('release', p);
  assert.deepEqual([...p.local.touched].sort(), [RELEASE_NAMES.save, RELEASE_NAMES.backup, RELEASE_NAMES.corrupt].sort());
  assert.deepEqual([...p.session.touched], [RELEASE_NAMES.homeGuide]);
  assert.equal(r.loaded.wallet, 812);
  assert.deepEqual(r.played.owned, ['kettle']);
  // 「跳过第一章」在正式的游戏里什么都不做
  assert.equal(r.skippable, false);
  assert.deepEqual(r.played.days, { 1: { bestStars: 3, bestTotal: 130, plays: 2 }, 7: { bestStars: 3, bestTotal: 480, plays: 1 } });
  assert.equal(r.played.wallet, 812 + 480 + 5000);
  assert.equal(r.homeGuide, true);
  assert.equal(p.worker[0], 'register /afternoon-teahouse/sw.js');
  assert.ok(p.worker.includes('等着的 ← SKIP_WAITING'));
});

test('对照：试玩过、第一次打开正式的游戏：从头开始，不把试玩的钱和升级搬过来，旧试玩的存档碰都不碰', async (t) => {
  const p = phone(t);
  p.local.data.clear();
  const old = JSON.stringify({
    version: SAVE_VERSION, wallet: 1941, days: {}, settings: { relaxed: true, musicVolume: 0.3, sfxVolume: 0.5 }, seen: [], owned: ['kettle'], off: [],
  });
  for (const name of OLD_TRIALS) p.local.data.set(name, old);
  p.local.touched.clear();
  const { services, ...s } = await open('game/services.ts', 'release');
  s.initServices();
  assert.equal(services.save.wallet, 0);
  assert.deepEqual(services.save.owned, []);
  assert.deepEqual([...p.local.touched].filter((k) => k.startsWith('teahouse-trial-')), []);
  for (const name of OLD_TRIALS) assert.equal(p.local.data.get(name), old);
});

// ---------------- 打包 ----------------

test('试玩版打在 samples/ 下面（正式游戏的离线缓存不管那里），不带 public/；正式版的设置没变', async () => {
  const { default: config } = await import('../../vite.config.ts');
  const of = (mode: Mode) => (config as unknown as (env: { mode: Mode; command: 'build' }) => Record<string, any>)({ mode, command: 'build' });
  assert.equal(of('release').base, '/afternoon-teahouse/');
  assert.equal('publicDir' in of('release'), false);
  for (const mode of ['trial', 'trial-debug'] as const) {
    assert.equal(of(mode).base, '/afternoon-teahouse/samples/ch2/');
    assert.equal(of(mode).publicDir, false);
  }
  const worker = readFileSync(new URL('../../tools/sw-template.js', import.meta.url), 'utf8');
  assert.ok(worker.includes('if (url.href.startsWith(samplesURL)) return;'), '正式游戏的离线缓存不再放过 samples/ 了，试玩版的位置要重新想');
});

test('试玩版的首页：不连正式游戏的 manifest（不然「添加到主屏幕」会装成正式的），图标用正式网站的，名字不一样', async () => {
  const { default: config } = await import('../../vite.config.ts');
  const { plugins } = (config as unknown as (env: { mode: Mode; command: 'build' }) => { plugins: any[] })({ mode: 'trial', command: 'build' });
  const page: string = plugins.find((x) => x.name === 'teahouse-trial-page').transformIndexHtml.handler(
    readFileSync(new URL('../../index.html', import.meta.url), 'utf8'),
  );
  assert.ok(!page.includes('rel="manifest"'));
  assert.ok(page.includes('<title>午后茶馆（试玩）</title>'));
  assert.ok(page.includes('name="apple-mobile-web-app-title" content="茶馆试玩"'));
  assert.equal(page.match(/href="\/afternoon-teahouse\/icons\/icon-\d+\.png"/g)?.length, 2);
  assert.ok(page.includes('/*__FIRST_PLAY__*/null'));
});
