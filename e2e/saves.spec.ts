// 存档、离线、新版本的浏览器测试（CLAUDE.md 第 2 节「随时能停」「不惩罚」，第 6 节「存档坏了要能安全地重新开始」
// 「离线也能玩」「有新版本时，在标题画面提示『有新版本，点一下更新』」）。
// 都当作妈妈从手机桌面图标打开：standalone、iPhone 15 Plus 横屏全屏 932 × 430、左右刘海和底下横条占的位置。
// 用调试版（?debug=1）：要从 window.__game 读出按钮在哪里才点得准，营业画面上还有调试用的「打烊」按钮。
// 给人看的截图在 e2e-shots/saves/。
import { expect, test, type Page } from '@playwright/test';
import { createHash } from 'node:crypto';
import { readdir, readFile } from 'node:fs/promises';
import { createServer, type Server } from 'node:http';
import { extname, join, normalize, relative, resolve, sep } from 'node:path';
import { GO_TO_PAVILION, PAVILION_NEWS } from '../src/data/ch2/map';
import { SAVE_VERSION, type SaveData } from '../src/systems/save/types';
import {
  BACKUP_KEY,
  CORRUPT_KEY,
  IPHONE_15_PLUS_HOME_VIEWPORT,
  IPHONE_15_PLUS_INSETS,
  SAVE_KEY,
  expectNoProblems,
  findButton,
  openGame,
  tapGame,
  waitForScene,
  watchProblems,
  type OpenOptions,
} from './helpers';

const SHOTS = join(import.meta.dirname, '..', 'e2e-shots', 'saves');
/** 网站放在这个路径下（和 GitHub Pages 一样） */
const BASE = '/afternoon-teahouse/';

/**
 * 等游戏再往下画 n 帧（Phaser 的 game.loop.frame 往前走）。点完东西马上截图时，
 * 规则里已经变了、画面可能还是上一帧（机器忙的时候截到过点之前的样子），先等它画出来
 */
async function waitFrames(page: Page, n = 2): Promise<void> {
  const frame = () => page.evaluate(() => (window as unknown as { __game?: { loop: { frame: number } } }).__game?.loop.frame ?? -1);
  const start = await frame();
  if (start < 0) return;
  await expect.poll(frame, { message: '游戏画面不往下画了', intervals: [50] }).toBeGreaterThanOrEqual(start + n);
}

/**
 * 截一张给人看的图：先等换画面的淡入（标题、地图、营业画面刚打开时有 0.3 秒，整张是暗的）放完，再等画面画到最新。
 * （复查时发现：刚进地图就截的几张都是半暗的，看不清）
 */
async function shot(page: Page, name: string): Promise<void> {
  await page.waitForFunction(
    () => {
      type SceneLike = { cameras: { main: { fadeEffect: { isRunning: boolean } } } };
      const g = (window as unknown as { __game?: { scene: { getScenes(active: boolean): SceneLike[] } } }).__game;
      return !g || g.scene.getScenes(true).every((s) => !s.cameras.main.fadeEffect.isRunning);
    },
    undefined,
    { timeout: 5_000 },
  );
  await waitFrames(page);
  await page.screenshot({ path: join(SHOTS, name) });
}

test.use({ viewport: IPHONE_15_PLUS_HOME_VIEWPORT });

/** 从桌面打开（调试版）；save 见 helpers.ts 的 openGame */
const HOME: OpenOptions = { debug: true, standalone: true, insets: IPHONE_15_PLUS_INSETS };

/** 一份第 3 版的存档（没写的字段用新存档的默认值） */
function makeSave(p: Partial<SaveData>): SaveData {
  return {
    version: SAVE_VERSION,
    wallet: 0,
    days: {},
    settings: { relaxed: false, musicVolume: 0.6, sfxVolume: 0.8 },
    seen: [],
    owned: [],
    off: [],
    ...p,
  };
}

/** 开门前的小对话、地图第一次的说明都看过了（直接看到开门的牌子、地图） */
const SEEN = ['tut-1', 'story-1', 'story-2', 'map-intro'];

// ---------------- 读游戏里的东西 ----------------

/** 和 helpers.ts 一样读 window.__game；只在 page.evaluate 里面用 */
type GameObj = {
  type: string;
  visible?: boolean;
  alpha?: number;
  text?: string;
  x: number;
  y: number;
  input?: { enabled: boolean } | null;
  list?: GameObj[];
  parentContainer?: GameObj | null;
  getBounds?: () => { centerX: number; centerY: number };
};

async function readSave(page: Page): Promise<SaveData | null> {
  return page.evaluate((key) => {
    const raw = localStorage.getItem(key);
    return raw === null ? null : (JSON.parse(raw) as SaveData);
  }, SAVE_KEY);
}

async function rawItem(page: Page, key: string): Promise<string | null> {
  return page.evaluate((k) => localStorage.getItem(k), key);
}

/** 这个画面上看得见的字（所有 Text，包括按钮上的） */
async function sceneTexts(page: Page, sceneKey: string): Promise<string[]> {
  return page.evaluate((key) => {
    const g = (window as unknown as { __game: { scene: { getScene(k: string): { children: { list: GameObj[] } } } } }).__game;
    const shown = (o: GameObj): boolean => {
      for (let p: GameObj | null | undefined = o; p; p = p.parentContainer) if (p.visible === false || p.alpha === 0) return false;
      return true;
    };
    const out: string[] = [];
    const walk = (list: GameObj[]) => {
      for (const o of list) {
        if (o.type === 'Text' && shown(o) && o.text) out.push(o.text);
        if (o.list) walk(o.list);
      }
    };
    walk(g.scene.getScene(key).children.list);
    return out;
  }, sceneKey);
}

/** 画面上所有写着这几个字的按钮（helpers.ts 的 findButton 只找第一个），按从上到下排 */
async function findButtons(page: Page, sceneKey: string, label: string): Promise<{ x: number; y: number }[]> {
  return page.evaluate(
    ({ key, label }) => {
      const g = (window as unknown as { __game: { scene: { getScene(k: string): { children: { list: GameObj[] } } } } }).__game;
      const shown = (o: GameObj): boolean => {
        for (let p: GameObj | null | undefined = o; p; p = p.parentContainer) if (p.visible === false || p.alpha === 0) return false;
        return true;
      };
      const out: { x: number; y: number }[] = [];
      const walk = (list: GameObj[]) => {
        for (const o of list) {
          if (o.type === 'Container' && o.input?.enabled && shown(o) && o.list?.some((c) => c.type === 'Text' && c.text === label)) {
            const b = o.getBounds!();
            out.push({ x: b.centerX, y: b.centerY });
          }
          if (o.list) walk(o.list);
        }
      };
      walk(g.scene.getScene(key).children.list);
      return out.sort((a, b) => a.y - b.y);
    },
    { key: sceneKey, label },
  );
}

/** 等按钮出现、弹出来的动画停稳（隔 120 毫秒量两次位置一样），再点 */
async function tapSteady(page: Page, sceneKey: string, label: string | RegExp): Promise<void> {
  const seen: { at: { x: number; y: number } | null } = { at: null };
  await expect
    .poll(
      async () => {
        const now = await findButton(page, sceneKey, label);
        const last = seen.at;
        seen.at = now;
        return !!now && !!last && Math.abs(now.x - last.x) < 0.5 && Math.abs(now.y - last.y) < 0.5;
      },
      { message: `${sceneKey} 画面上等不到按钮「${label}」`, intervals: [120], timeout: 15_000 },
    )
    .toBe(true);
  await tapGame(page, seen.at!.x, seen.at!.y);
}

/** 等画面上正好有 n 个写着这几个字的按钮、弹出来的动画停稳（隔 120 毫秒量两次一样），返回它们（从上到下） */
async function steadyButtons(page: Page, sceneKey: string, label: string, n: number): Promise<{ x: number; y: number }[]> {
  const seen: { at: { x: number; y: number }[] } = { at: [] };
  await expect
    .poll(
      async () => {
        const now = await findButtons(page, sceneKey, label);
        const last = seen.at;
        seen.at = now;
        return now.length === n && last.length === n && now.every((p, i) => Math.abs(p.x - last[i].x) < 0.5 && Math.abs(p.y - last[i].y) < 0.5);
      },
      { message: `${sceneKey} 画面上等不到 ${n} 个「${label}」按钮`, intervals: [120], timeout: 15_000 },
    )
    .toBe(true);
  return seen.at;
}

/** 设置面板点「好了」，等它收起来（收起来的动画放完之前，暗底还盖着，点别的按钮会点在暗底上） */
async function closeSettings(page: Page, sceneKey: string): Promise<void> {
  await tapSteady(page, sceneKey, '好了');
  await expect.poll(() => findButton(page, sceneKey, '好了'), { message: '设置面板收不起来' }).toBeNull();
}

/** 营业画面现在的样子（DayScene 的私有字段，和规则 DaySim 的状态） */
interface DayView {
  stage: string;
  modal: string | null;
  tut: string | null;
  nowMs: number;
  customers: { id: number; phase: string; tutorial: boolean }[];
  brew: string[];
  steam: string[];
}

async function dayView(page: Page): Promise<DayView> {
  return page.evaluate(() => {
    type Sim = {
      state: {
        nowMs: number;
        customers: { id: number; phase: string; tutorial: boolean }[];
        brew: { phase: string }[];
        steam: { phase: string }[];
      };
    };
    const g = (window as unknown as { __game: { scene: { getScene(k: string): unknown } } }).__game;
    const s = g.scene.getScene('Day') as { stage: string; modal: string | null; tut: string | null; sim: Sim };
    const st = s.sim.state;
    return {
      stage: s.stage,
      modal: s.modal,
      tut: s.tut,
      nowMs: st.nowMs,
      customers: st.customers.map((c) => ({ id: c.id, phase: c.phase, tutorial: c.tutorial })),
      brew: st.brew.map((b) => b.phase),
      steam: st.steam.map((m) => m.phase),
    };
  });
}

/** 点柜台上的一样东西（茶罐、水壶、蒸笼）：在它那一列、柜台台面上方一点 */
async function tapCounter(page: Page, what: 'canister' | 'kettle' | 'steamer', index = 0): Promise<void> {
  const p = await page.evaluate(
    ([w, i]) => {
      type L = { baseY: number; canisterX: number[]; hit: { kettle: [number, number]; steamer: [number, number][] } };
      const g = (window as unknown as { __game: { scene: { getScene(k: string): unknown } } }).__game;
      const L = (g.scene.getScene('Day') as { L: L }).L;
      const y = L.baseY - 40;
      if (w === 'canister') return { x: L.canisterX[i], y };
      const r = w === 'kettle' ? L.hit.kettle : L.hit.steamer[i];
      return { x: (r[0] + r[1]) / 2, y };
    },
    [what, index] as const,
  );
  await tapGame(page, p.x, p.y);
}

/** 地图上第 day 天的印章在哪里（能点的那个容器的中心；印章里写着天数） */
async function pinAt(page: Page, day: number): Promise<{ x: number; y: number } | null> {
  return page.evaluate((d) => {
    const g = (window as unknown as { __game: { scene: { getScene(k: string): { children: { list: GameObj[] } } } } }).__game;
    const sealSays = (o: GameObj): boolean => !!o.list?.some((c) => c.type === 'Text' && c.text === String(d));
    for (const o of g.scene.getScene('Map').children.list) {
      if (o.type === 'Container' && o.input?.enabled && o.list?.some((c) => c.type === 'Container' && sealSays(c))) return { x: o.x, y: o.y };
    }
    return null;
  }, day);
}

/** 标题「继续营业」→ 地图 → 点第 day 天的印章 → 日卡「开门营业 ▶」→ 营业画面，停在开门的牌子上 */
async function enterDayFromTitle(page: Page, day: number): Promise<void> {
  await tapSteady(page, 'Title', '继续营业');
  await waitForScene(page, 'Map');
  await expect.poll(() => pinAt(page, day), { message: `地图上找不到第 ${day} 天的印章` }).not.toBeNull();
  const pin = (await pinAt(page, day))!;
  await tapGame(page, pin.x, pin.y);
  await tapSteady(page, 'Map', '开门营业');
  await waitForScene(page, 'Day');
  await expect.poll(async () => (await dayView(page)).modal, { message: '营业画面没停在开门的牌子上' }).toBe('open');
}

/** 开门前的小对话：一直点，直到换成开门的牌子 */
async function readThroughStory(page: Page): Promise<void> {
  const center = await page.evaluate(() => {
    const g = (window as unknown as { __game: { scale: { width: number; height: number } } }).__game;
    return { x: g.scale.width / 2, y: g.scale.height / 2 };
  });
  await expect
    .poll(
      async () => {
        const v = await dayView(page);
        if (v.modal === 'story') await tapGame(page, center.x, center.y);
        return v.modal;
      },
      { message: '开门前的小对话点不完', intervals: [200], timeout: 30_000 },
    )
    .toBe('open');
}

/** 在开门的牌子上点「开门营业」，等营业开始 */
async function openShop(page: Page): Promise<void> {
  await tapSteady(page, 'Day', '开门营业');
  await expect.poll(async () => (await dayView(page)).stage).toBe('business');
}

/** 存档里和营业进度有关的部分（看过的提示营业时会随时记，不算进度） */
function progressOf(s: SaveData | null) {
  return s && { version: s.version, wallet: s.wallet, days: s.days, owned: s.owned, off: s.off, settings: s.settings };
}

/** 打开页面前，往 localStorage 里原样放几段字（只在这一页第一次打开时放；之后刷新不再放） */
async function seedRaw(page: Page, items: Record<string, string>): Promise<void> {
  await page.addInitScript((entries) => {
    if (sessionStorage.getItem('__e2eRawSeeded')) return;
    sessionStorage.setItem('__e2eRawSeeded', '1');
    for (const [k, v] of Object.entries(entries)) localStorage.setItem(k, v);
  }, items);
}

// ---------------- 1. 中途退出 ----------------

test('中途退出：第 2 天营业到一半刷新页面，回到标题「继续营业」，钱和第 2 天的记录都没变（没有半天的存档），再进第 2 天从开门那一步重来', async ({ page }) => {
  const problems = watchProblems(page);
  const preset = makeSave({ wallet: 180, days: { '1': { bestStars: 2, bestTotal: 180, plays: 1 } }, seen: SEEN });
  await openGame(page, { ...HOME, save: preset });
  await waitForScene(page, 'Title');
  await enterDayFromTitle(page, 2);
  await openShop(page);

  // 等客人进门坐下点了单；放绿茶叶、冲水、蒸上一笼小笼包
  await expect.poll(async () => (await dayView(page)).customers.some((c) => c.phase === 'waiting'), { timeout: 30_000 }).toBe(true);
  await tapCounter(page, 'canister', 0);
  await expect.poll(async () => (await dayView(page)).brew[0], { message: '点茶罐没放上茶叶' }).toBe('leaves');
  await tapCounter(page, 'kettle');
  await expect.poll(async () => (await dayView(page)).brew[0], { message: '点水壶没冲上水' }).not.toBe('leaves');
  await tapCounter(page, 'steamer', 0);
  await expect.poll(async () => (await dayView(page)).steam[0], { message: '点蒸笼没蒸上' }).not.toBe('idle');
  const mid = await dayView(page);
  expect(mid.stage).toBe('business');
  expect(mid.nowMs).toBeGreaterThan(2000);
  expect(mid.customers.length).toBeGreaterThan(0);
  // 规则里点完马上就变了，画面上茶杯、蒸笼还要飞一会儿才到位：等它们落下再截图（只为截图看得清楚）
  await page.waitForTimeout(1200);
  await shot(page, '1-营业到一半.png');
  // 营业中只记「看过的提示」，钱、每天的记录、小铺、设置都不动
  expect(progressOf(await readSave(page))).toEqual(progressOf(preset));

  await page.reload();
  await waitForScene(page, 'Title');
  expect(await findButton(page, 'Title', '继续营业')).not.toBeNull();
  expect(await sceneTexts(page, 'Title')).toContain('钱包里有 180 文');
  const after = await readSave(page);
  expect(progressOf(after)).toEqual(progressOf(preset));
  expect(after?.days['2']).toBeUndefined();

  // 再进第 2 天：从开门的牌子开始，营业时间是 0，店里没人，茶盘、蒸笼都是空的
  await enterDayFromTitle(page, 2);
  const fresh = await dayView(page);
  expect(fresh).toMatchObject({ stage: 'intro', modal: 'open', nowMs: 0, customers: [] });
  expect(fresh.brew.every((p) => p === 'empty')).toBe(true);
  expect(fresh.steam.every((p) => p === 'idle')).toBe(true);
  // 开门的牌子是弹出来的（一开始是透明的），等它出来
  await expect.poll(() => findButton(page, 'Day', '开门营业')).not.toBeNull();
  await shot(page, '1-再进第2天.png');
  expectNoProblems(problems);
});

// ---------------- 2. 一天结束自动存档、不惩罚 ----------------

test('不惩罚：第 2 天原来两星，这次一开门就打烊（零星）——结算单是「再试一次」，钱包、买过的东西一样不少，玩过次数 +1、最好星数还是两星，刷新后还是这样', async ({ page }) => {
  const problems = watchProblems(page);
  const preset = makeSave({
    wallet: 777,
    days: { '1': { bestStars: 3, bestTotal: 200, plays: 2 }, '2': { bestStars: 2, bestTotal: 330, plays: 1 } },
    seen: [...SEEN, 'tut-2'],
    owned: ['dish', 'lanterns'],
  });
  await openGame(page, { ...HOME, save: preset });
  await waitForScene(page, 'Title');
  await enterDayFromTitle(page, 2);
  await openShop(page);

  // 调试版的「打烊」：马上结算（一位客人都没招待，零文）
  await tapSteady(page, 'Day', '打烊');
  await expect.poll(async () => (await dayView(page)).stage).toBe('results');
  // 结算单是弹出来的（一开始是透明的），等它出来
  await expect.poll(() => sceneTexts(page, 'Day'), { message: '结算单没出来' }).toContain('差一点点！');
  const texts = await sceneTexts(page, 'Day');
  expect(texts).not.toContain('打烊啦！今天辛苦了');
  // 按钮上的字一字不差地比（结算单的纸本身也能点，上面「再试一次吧」那句会被 findButton 当成按钮）
  expect(await findButtons(page, 'Day', '再试一次')).toHaveLength(1);
  expect(await findButtons(page, 'Day', '再玩一次')).toHaveLength(0);
  // 第 1、2 天都拿到过星星：零星这次也照样有「下一天」（按最好的成绩算）
  expect(await findButtons(page, 'Day', '下一天 ▶')).toHaveLength(1);
  // 星星亮完以后，右边写「再试一次吧」（零星的评语；不是「一颗星，开张大吉！」那几句）
  await expect.poll(() => sceneTexts(page, 'Day'), { message: '结算单上等不到零星的评语「再试一次吧」' }).toContain('再试一次吧');
  await shot(page, '2-零星结算单.png');

  const expected = {
    ...progressOf(preset),
    days: { ...preset.days, '2': { bestStars: 2, bestTotal: 330, plays: 2 } },
  };
  expect(progressOf(await readSave(page))).toEqual(expected);

  await page.reload();
  await waitForScene(page, 'Title');
  expect(progressOf(await readSave(page))).toEqual(expected);
  expect(await sceneTexts(page, 'Title')).toContain('钱包里有 777 文');
  // 地图上：钱包还是 777 文；第 2 天的印章上还是两颗星（★★☆），第 1 天三颗
  await tapSteady(page, 'Title', '继续营业');
  await waitForScene(page, 'Map');
  const mapTexts = await sceneTexts(page, 'Map');
  expect(mapTexts).toContain('钱包里有 777 文');
  expect(mapTexts).toContain('★★☆');
  expect(mapTexts).toContain('★★★');
  await shot(page, '2-刷新后的地图.png');
  expectNoProblems(problems);
});

// ---------------- 3. 设置记得住 ----------------

test('设置记得住：标题画面的设置里调小音乐、调大音效、打开轻松模式，刷新以后还是这样', async ({ page }) => {
  const problems = watchProblems(page);
  await openGame(page, { ...HOME, save: null });
  await waitForScene(page, 'Title');
  await tapSteady(page, 'Title', '设置');
  await steadyButtons(page, 'Title', '－', 2);
  const settings = async () => (await readSave(page))?.settings;

  // 音乐 0.6 → 0.4 → 0.2（五格里亮一格）；音效 0.8 → 1（五格全亮）；轻松模式 关 → 开
  for (const want of [0.4, 0.2]) {
    const [musicMinus] = await steadyButtons(page, 'Title', '－', 2);
    await tapGame(page, musicMinus.x, musicMinus.y);
    await expect.poll(async () => (await settings())?.musicVolume).toBe(want);
  }
  const [, sfxPlus] = await steadyButtons(page, 'Title', '＋', 2);
  await tapGame(page, sfxPlus.x, sfxPlus.y);
  await expect.poll(async () => (await settings())?.sfxVolume).toBe(1);
  await tapSteady(page, 'Title', /^关$/);
  await expect.poll(async () => (await settings())?.relaxed).toBe(true);
  await expect.poll(() => findButton(page, 'Title', '开 ✓')).not.toBeNull();
  await closeSettings(page, 'Title');
  expect(await settings()).toEqual({ relaxed: true, musicVolume: 0.2, sfxVolume: 1 });

  await page.reload();
  await waitForScene(page, 'Title');
  expect(await settings()).toEqual({ relaxed: true, musicVolume: 0.2, sfxVolume: 1 });
  await tapSteady(page, 'Title', '设置');
  // 打开设置：轻松模式写着「开 ✓」
  await expect.poll(() => findButton(page, 'Title', '开 ✓')).not.toBeNull();
  expect(await sceneTexts(page, 'Title')).toContain('客人不会生气走掉，耐心掉得慢一半');
  await shot(page, '3-刷新后的设置.png');
  // 音量从记住的那一格接着调：音乐 0.2 再加一格是 0.4（没记住的话是从 0.6 加到 0.8）；音效 1 再减一格是 0.8
  const [musicPlus] = await steadyButtons(page, 'Title', '＋', 2);
  await tapGame(page, musicPlus.x, musicPlus.y);
  await expect.poll(async () => (await settings())?.musicVolume).toBe(0.4);
  const [, sfxMinus] = await steadyButtons(page, 'Title', '－', 2);
  await tapGame(page, sfxMinus.x, sfxMinus.y);
  await expect.poll(async () => (await settings())?.sfxVolume).toBe(0.8);
  expect((await settings())?.relaxed).toBe(true);
  expectNoProblems(problems);
});

// ---------------- 4. 存档坏了 ----------------

test('存档坏了（一段乱码）：照常从新存档开始（「开张营业」），没有脚本错误，坏的那份原样留着；点「开张营业」照样能玩', async ({ page }) => {
  const problems = watchProblems(page);
  const garbage = '{"version":3,"wallet":5 这里断了%%%';
  await seedRaw(page, { [SAVE_KEY]: garbage });
  await openGame(page, HOME);
  await waitForScene(page, 'Title');
  expect(await findButton(page, 'Title', '开张营业')).not.toBeNull();
  expect((await sceneTexts(page, 'Title')).some((t) => t.includes('钱包里有'))).toBe(false);
  expect(await rawItem(page, CORRUPT_KEY)).toBe(garbage);
  await shot(page, '4-乱码存档的标题.png');

  // 照样能玩：进第 1 天，看完开门前的小对话（看过的会马上记进存档：存成一份新的好存档）
  await tapSteady(page, 'Title', '开张营业');
  await waitForScene(page, 'Day');
  await readThroughStory(page);
  const fresh = await readSave(page);
  expect(progressOf(fresh)).toEqual(progressOf(makeSave({})));
  expect(fresh?.seen).toContain('story-1');
  // 坏的那份不当备份（读不出来的不备份），还原样留在 teahouse-save-corrupt
  expect(await rawItem(page, BACKUP_KEY)).toBeNull();
  expect(await rawItem(page, CORRUPT_KEY)).toBe(garbage);
  expectNoProblems(problems);
});

test('主存档坏了、备份是好的：用备份（钱包、星星都在），坏的主存档原样留着', async ({ page }) => {
  const problems = watchProblems(page);
  const backup = makeSave({
    wallet: 345,
    days: { '1': { bestStars: 3, bestTotal: 210, plays: 1 }, '2': { bestStars: 1, bestTotal: 230, plays: 3 } },
    seen: SEEN,
    owned: ['kettle'],
  });
  await seedRaw(page, { [SAVE_KEY]: '{坏了', [BACKUP_KEY]: JSON.stringify(backup) });
  await openGame(page, HOME);
  await waitForScene(page, 'Title');
  expect(await findButton(page, 'Title', '继续营业')).not.toBeNull();
  expect(await sceneTexts(page, 'Title')).toContain('钱包里有 345 文');
  expect(await rawItem(page, CORRUPT_KEY)).toBe('{坏了');
  await tapSteady(page, 'Title', '继续营业');
  await waitForScene(page, 'Map');
  const mapTexts = await sceneTexts(page, 'Map');
  expect(mapTexts).toContain('★★★');
  expect(mapTexts).toContain('★☆☆');
  await shot(page, '4-用备份的地图.png');
  expectNoProblems(problems);
});

test('旧版存档（第 2 版，没有小铺的 owned/off）：升到第 3 版，原来的星星、钱、设置都在，旧的那份留作备份', async ({ page }) => {
  const problems = watchProblems(page);
  const v2 = {
    version: 2,
    wallet: 260,
    days: { '1': { bestStars: 2, bestTotal: 150, plays: 2 }, '2': { bestStars: 3, bestTotal: 420, plays: 1 } },
    settings: { relaxed: true, musicVolume: 0.4, sfxVolume: 0.6 },
    seen: SEEN,
  };
  const raw = JSON.stringify(v2);
  await seedRaw(page, { [SAVE_KEY]: raw });
  await openGame(page, HOME);
  await waitForScene(page, 'Title');
  expect(await findButton(page, 'Title', '继续营业')).not.toBeNull();
  expect(await sceneTexts(page, 'Title')).toContain('钱包里有 260 文');
  // 读的时候不写；在设置里把音乐调大一格，让游戏写一次存档
  expect(await rawItem(page, SAVE_KEY)).toBe(raw);
  await tapSteady(page, 'Title', '设置');
  const [musicPlus] = await steadyButtons(page, 'Title', '＋', 2);
  await tapGame(page, musicPlus.x, musicPlus.y);
  await expect.poll(async () => (await readSave(page))?.settings.musicVolume).toBe(0.6);
  // 写进去的是第 3 版：小铺是空的，钱包、星星、设置（轻松模式还开着）、看过的提示原样
  expect(await readSave(page)).toEqual({ ...v2, version: 3, settings: { ...v2.settings, musicVolume: 0.6 }, owned: [], off: [] });
  // 原来那份第 2 版的存档原样挪进备份
  expect(await rawItem(page, BACKUP_KEY)).toBe(raw);
  // 再调回去：只有音量变了
  const [musicMinus] = await steadyButtons(page, 'Title', '－', 2);
  await tapGame(page, musicMinus.x, musicMinus.y);
  await expect.poll(async () => (await readSave(page))?.settings.musicVolume).toBe(0.4);
  expect(await readSave(page)).toEqual({ ...v2, version: 3, owned: [], off: [] });
  await closeSettings(page, 'Title');
  await tapSteady(page, 'Title', '继续营业');
  await waitForScene(page, 'Map');
  const mapTexts = await sceneTexts(page, 'Map');
  expect(mapTexts).toContain('★★☆');
  expect(mapTexts).toContain('★★★');
  expect(mapTexts).toContain('钱包里有 260 文');
  await shot(page, '4-旧版存档的地图.png');
  expectNoProblems(problems);
});

test('localStorage 不能用（读写都抛错）：游戏照样能玩，这一次只存在内存里，刷新后从头开始', async ({ page }) => {
  const problems = watchProblems(page);
  // 只让 localStorage 抛错（sessionStorage 照常：helpers.ts 的 openGame 要用）
  await page.addInitScript(() => {
    const ls = window.localStorage;
    for (const name of ['getItem', 'setItem', 'removeItem'] as const) {
      const orig = Storage.prototype[name] as (this: Storage, ...args: unknown[]) => unknown;
      Object.defineProperty(Storage.prototype, name, {
        configurable: true,
        writable: true,
        value(this: Storage, ...args: unknown[]) {
          if (this === ls) throw new DOMException('测试：localStorage 不能用', 'SecurityError');
          return orig.apply(this, args);
        },
      });
    }
  });
  await openGame(page, HOME);
  await waitForScene(page, 'Title');
  expect(await page.evaluate(() => {
    try {
      localStorage.getItem('x');
      return 'ok';
    } catch {
      return 'throws';
    }
  })).toBe('throws');
  expect(await findButton(page, 'Title', '开张营业')).not.toBeNull();

  // 第 1 天：看完开门前的小对话、开门，手把手教学的第一位客人来了，照着放茶叶、冲水
  await tapSteady(page, 'Title', '开张营业');
  await waitForScene(page, 'Day');
  await readThroughStory(page);
  await openShop(page);
  await expect.poll(async () => (await dayView(page)).tut, { timeout: 30_000, message: '教学没走到「点茶罐」那一步' }).toBe('canister');
  await tapCounter(page, 'canister', 0);
  await expect.poll(async () => (await dayView(page)).brew[0]).toBe('leaves');
  await tapCounter(page, 'kettle');
  await expect.poll(async () => (await dayView(page)).brew[0]).not.toBe('leaves');

  // 暂停 → 回到地图；地图上加钱（调试按钮），钱包跟着变（内存里的存档照常用）
  await tapSteady(page, 'Day', '暂停');
  await tapSteady(page, 'Day', '回到地图');
  await waitForScene(page, 'Map');
  // 第一次来地图：先弹一句怎么用（记「看过了」也只记在内存里），点「好的」
  await tapSteady(page, 'Map', '好的');
  expect(await sceneTexts(page, 'Map')).toContain('钱包里有 0 文');
  await tapSteady(page, 'Map', '+500 文');
  await expect.poll(() => sceneTexts(page, 'Map')).toContain('钱包里有 500 文');
  await shot(page, '4-不能存档时的地图.png');

  // 刷新：什么都没记住，又是第一次打开的样子
  await page.reload();
  await waitForScene(page, 'Title');
  expect(await findButton(page, 'Title', '开张营业')).not.toBeNull();
  expect((await sceneTexts(page, 'Title')).some((t) => t.includes('钱包里有'))).toBe(false);
  expectNoProblems(problems);
});

// ---------------- 5. 离线从桌面打开 ----------------

/** 页面上 CacheStorage 里所有缓存：名字 → 里面的网址 */
async function cacheContents(page: Page): Promise<Record<string, string[]>> {
  return page.evaluate(async () => {
    const out: Record<string, string[]> = {};
    for (const name of await caches.keys()) out[name] = (await (await caches.open(name)).keys()).map((r) => r.url);
    return out;
  });
}

/**
 * 测试网站（playwright.config.ts 的 webServer，放的是 E2E_DIST 文件夹，默认 dist/）上游戏要用的文件，相对网站根的路径。
 * 和 tools/generate-sw.mjs 装离线缓存的规则一样：除了 sw.js 自己、samples/（给 Fumi 看的样张）、点开头的文件，都是游戏的
 */
async function servedGameFiles(): Promise<string[]> {
  // 和 tools/serve-dist.mjs 一样用 resolve：E2E_DIST 写绝对路径、结尾带斜杠都行
  const dir = resolve(import.meta.dirname, '..', process.env.E2E_DIST || 'dist');
  const entries = await readdir(dir, { recursive: true, withFileTypes: true });
  return entries
    .filter((e) => e.isFile())
    .map((e) => relative(dir, join(e.parentPath, e.name)).split(sep).join('/'))
    .filter((f) => f !== 'sw.js' && !f.startsWith('samples/') && !/(^|\/)\./.test(f));
}

/** 营业画面里用了「找不到的图」（Phaser 的 __MISSING 绿框）的东西有几个 */
async function missingTextures(page: Page): Promise<number> {
  return page.evaluate(() => {
    type Obj = { texture?: { key: string }; list?: Obj[] };
    const g = (window as unknown as { __game: { scene: { getScene(k: string): { children: { list: Obj[] } } } } }).__game;
    let n = 0;
    const walk = (list: Obj[]) => {
      for (const o of list) {
        if (o.texture?.key === '__MISSING') n++;
        if (o.list) walk(o.list);
      }
    };
    walk(g.scene.getScene('Day').children.list);
    return n;
  });
}

test('离线：第一次从桌面打开，等标题上写「已经可以没网玩了」（音乐也存好了），断网再打开，标题 → 第 1 天营业都正常，没有失败的请求', async ({ page, context }) => {
  test.setTimeout(240_000);
  const problems = watchProblems(page);
  await openGame(page, { ...HOME, save: null });
  await waitForScene(page, 'Title');
  await expect
    .poll(() => sceneTexts(page, 'Title'), { message: '标题上等不到「已经可以没网玩了」', timeout: 120_000, intervals: [1000] })
    .toContain('✓ 已经可以没网玩了');
  // 后台慢慢下的音乐（assets/later/ 下的 mp3，标题、营业 A/C、休息四首）也都在缓存里
  const cached = Object.values(await cacheContents(page)).flat();
  const music = cached.filter((u) => /\/assets\/later\/[^/]+\.mp3$/.test(u));
  expect(music, `缓存里的音乐：${music.join('、')}`).toHaveLength(4);
  expect(cached.some((u) => /\/afternoon-teahouse\/index\.html$/.test(u))).toBe(true);
  // 网站上游戏要用的每一个文件（图、音效、程序、后台的音乐和结尾插图、图标……）都在缓存里，一个不少：
  // 断网时只玩了第 1 天的开头，第 2～5 天、结尾剧情才用到的文件缺了，上面那几条查不出来（复查时加的）
  const cachedPaths = new Set(cached.map((u) => decodeURIComponent(new URL(u).pathname).slice(BASE.length)));
  const gameFiles = await servedGameFiles();
  expect(gameFiles.length, '打包文件夹里没找到几个游戏文件，是不是找错了文件夹').toBeGreaterThan(50);
  const notCached = gameFiles.filter((f) => !cachedPaths.has(f));
  expect(notCached, `说「已经可以没网玩了」，可这些文件不在缓存里：\n${notCached.join('\n')}`).toEqual([]);
  await shot(page, '5-可以没网玩了.png');

  // 断网，重新打开
  const failed: string[] = [];
  page.on('requestfailed', (r) => failed.push(`${r.url()}（${r.failure()?.errorText ?? '?'}）`));
  await context.setOffline(true);
  await page.reload();
  await waitForScene(page, 'Title');
  expect(await page.evaluate(() => navigator.onLine)).toBe(false);
  // 这一页是离线缓存（service worker）给的，不是浏览器自己的缓存碰巧留着（复查时加的）
  expect(await page.evaluate(() => navigator.serviceWorker.controller !== null), '断网打开的这一页没有离线缓存在管').toBe(true);
  await expect.poll(() => sceneTexts(page, 'Title'), { timeout: 15_000 }).toContain('✓ 已经可以没网玩了');
  await tapSteady(page, 'Title', '开张营业');
  await waitForScene(page, 'Day');
  await readThroughStory(page);
  await openShop(page);
  await expect.poll(async () => (await dayView(page)).tut, { timeout: 30_000, message: '断网时教学没走到「点茶罐」那一步' }).toBe('canister');
  await tapCounter(page, 'canister', 0);
  await expect.poll(async () => (await dayView(page)).brew[0]).toBe('leaves');
  await page.waitForTimeout(1000); // 让营业音乐、音效都去取一遍
  expect(await missingTextures(page)).toBe(0);
  await shot(page, '5-断网营业.png');
  expect(failed, `断网时失败的请求：\n${failed.join('\n')}`).toEqual([]);
  expectNoProblems(problems);
});

// ---------------- 6. 有新版本 ----------------

/**
 * 自己放打包文件夹的小服务器（地址和 GitHub Pages 一样带 /afternoon-teahouse/），sw.js 可以换成「新版本」。
 * 端口和文件夹跟着 E2E_PORT、E2E_DIST 走（和 playwright.config.ts 一样），几组测试同时跑时不抢端口、不测错打包
 * （前提：各组的 E2E_PORT 不要正好差 14；也别让 E2E_PORT + 14 落在 4190，WebKit 不让连）。
 */
const UPDATE_PORT = (Number(process.env.E2E_PORT) || 4200) + 14;
const DIST = join(resolve(import.meta.dirname, '..', process.env.E2E_DIST || 'dist'), sep);
const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.mp3': 'audio/mpeg',
  '.txt': 'text/plain; charset=utf-8',
};

interface UpdateServer {
  server: Server;
  /** 现在放出去的 sw.js 是哪一版 */
  version: 1 | 2;
  /** 放出去过几次第 2 版的 sw.js */
  v2Served: number;
  /**
   * 第 2 版里改了名的图：[第 1 版的文件名, 第 2 版的文件名]，平常是空的。
   * 第 1 版上它们一直下不下来（500），换成第 2 版以后旧名字就没有了（404）
   */
  moved: Array<[string, string]>;
  oldCache: string;
  newCache: string;
}

async function startUpdateServer(): Promise<UpdateServer> {
  const sw1 = await readFile(join(DIST, 'sw.js'), 'utf8');
  const m = /const CACHE_NAME = "(teahouse-[^"]+)";/.exec(sw1);
  if (!m) throw new Error('dist/sw.js 开头找不到 CACHE_NAME');
  const oldCache = m[1];
  const newCache = `${oldCache}-e2e`;
  // 「新版本」：缓存名换了（像真的发布了新版一样），末尾多一行注释
  const sw2 = `${sw1.replace(m[0], `const CACHE_NAME = "${newCache}";`)}\n// e2e：假装发布了新版本\n`;
  const state: UpdateServer = { server: undefined as unknown as Server, version: 1, v2Served: 0, moved: [], oldCache, newCache };
  /** 换成第 2 版的文件名 */
  const rename = (text: string): string => state.moved.reduce((t, [from, to]) => t.replaceAll(from, to), text);
  const sum = (data: string | Buffer): string => createHash('sha256').update(data).digest('base64');
  /** 第 2 版的 sw.js：清单里的文件名换掉，写着这些文件名的脚本内容也变了，摘要跟着换 */
  const secondSw = async (): Promise<string> => {
    let text = rename(sw2);
    if (state.moved.length === 0) return text;
    for (const name of (await readdir(join(DIST, 'assets'))).filter((n) => n.endsWith('.js'))) {
      const js = await readFile(join(DIST, 'assets', name), 'utf8');
      if (rename(js) !== js) text = text.replace(sum(js), sum(rename(js)));
    }
    return text;
  };
  state.server = createServer((req, res) => {
    void (async () => {
      const path = decodeURIComponent(new URL(req.url ?? '/', 'http://localhost').pathname);
      if (path === BASE.slice(0, -1)) return void res.writeHead(301, { Location: BASE }).end();
      if (!path.startsWith(BASE)) return void res.writeHead(404).end();
      let rel = path.slice(BASE.length);
      if (rel === '' || rel.endsWith('/')) rel += 'index.html';
      if (rel === 'sw.js') {
        if (state.version === 2) state.v2Served++;
        return void res
          .writeHead(200, { 'Content-Type': TYPES['.js'], 'Cache-Control': 'no-cache' })
          .end(state.version === 2 ? await secondSw() : sw1);
      }
      const name = rel.slice(rel.lastIndexOf('/') + 1);
      if (state.moved.some(([from]) => from === name)) return void res.writeHead(state.version === 1 ? 500 : 404).end();
      const real = state.moved.find(([, to]) => to === name);
      if (real) rel = rel.replace(real[1], real[0]);
      const file = normalize(join(DIST, rel));
      if (!file.startsWith(DIST)) return void res.writeHead(403).end();
      try {
        let body = await readFile(file);
        if (state.version === 2 && state.moved.length > 0 && file.endsWith('.js')) body = Buffer.from(rename(body.toString('utf8')));
        res.writeHead(200, { 'Content-Type': TYPES[extname(file).toLowerCase()] ?? 'application/octet-stream', 'Cache-Control': 'max-age=600' }).end(body);
      } catch {
        res.writeHead(404).end();
      }
    })().catch(() => res.destroy());
  });
  await new Promise<void>((resolve, reject) => {
    state.server.once('error', reject);
    state.server.listen(UPDATE_PORT, resolve);
  });
  return state;
}

test.describe('有新版本', () => {
  test.use({ baseURL: `http://localhost:${UPDATE_PORT}${BASE}` });
  let srv: UpdateServer;
  test.beforeAll(async () => {
    srv = await startUpdateServer();
  });
  test.afterAll(async () => {
    await new Promise<void>((resolve) => srv.server.close(() => resolve()));
  });
  test.beforeEach(() => {
    // 每一条都从「网站上还是旧版」开始
    srv.version = 1;
    srv.v2Served = 0;
    srv.moved = [];
  });

  // v0.5.0 修好的问题（帮手找到的）：第一次打开、手机正忙的时候，离线缓存第一次装好、接管页面，
  // src/systems/pwa/register.ts 原来把它当成了「新版本装好了」：WebKit 里 'installed' 那一下 statechange
  // 送到页面时，navigator.serviceWorker.controller 已经是它自己了（sw.js 启用时 clients.claim()），
  // 于是标题上冒出「有新版本 点一下更新」，可其实没有新版本，点了也没反应。
  // 用「主线程很忙」模拟手机第一次加载图片、音乐的时候，修之前 6 次里 5 次能看到。这条守着它别再回来。
  // 修好以后看不到误报是应该的，所以还要确认「先接管、后送来 installed」这件事真的发生过，不然等于没测
  // （v0.5.0 复查时加）：最多换 4 台「新手机」，碰上一次就够；4 次都没碰上就算失败（修之前大多数时候都能看到误报，
  // v0.5.0 整套重跑时第 1 次就碰上了；万一以后常常碰不上，先量一下比例再调次数）。
  test('第一次打开、手机正忙：没有新版本，标题上不该冒出「有新版本」', async ({ page }) => {
    test.setTimeout(480_000);
    const problems = watchProblems(page);
    await page.addInitScript(() => {
      // 模拟手机正忙：每次打开页面的前 30 秒，主线程每 100 毫秒卡 70 毫秒
      const t0 = Date.now();
      const id = setInterval(() => {
        if (Date.now() - t0 > 30_000) return clearInterval(id);
        const until = performance.now() + 70;
        while (performance.now() < until) {
          // 忙
        }
      }, 100);
      // 记下游戏登记离线缓存那一刻的样子：确认这一次真的是第一次装（有正在装的、还没有在用的）
      const w = window as unknown as { __firstReg?: { installing: boolean; active: boolean }; __raced?: boolean };
      const register = ServiceWorkerContainer.prototype.register;
      ServiceWorkerContainer.prototype.register = function (this: ServiceWorkerContainer, ...args: Parameters<ServiceWorkerContainer['register']>) {
        return register.apply(this, args).then((reg) => {
          w.__firstReg = { installing: !!reg.installing, active: !!reg.active };
          // 竞态有没有发生：送来 installed 那一下，页面是不是已经有人管了（修之前就是这时候误报的）
          const worker = reg.installing;
          worker?.addEventListener('statechange', () => {
            if (worker.state === 'installed' && navigator.serviceWorker.controller) w.__raced = true;
          });
          return reg;
        });
      };
    });
    await openGame(page, { ...HOME, save: makeSave({ wallet: 520, seen: SEEN }) });
    const wrong: number[] = [];
    const raced: number[] = [];
    // 最多换 4 台「新手机」第一次打开：碰上一次竞态、或者看到一次误报，就够了
    for (let round = 1; round <= 4 && wrong.length === 0 && raced.length === 0; round++) {
      if (round > 1) {
        // 当作换了一台手机第一次打开：注销离线缓存、清掉缓存，再打开
        await page.evaluate(async () => {
          for (const r of await navigator.serviceWorker.getRegistrations()) await r.unregister();
          for (const k of await caches.keys()) await caches.delete(k);
        });
        await page.reload();
      }
      await waitForScene(page, 'Title');
      await expect
        .poll(() => sceneTexts(page, 'Title'), { message: `第 ${round} 次：标题上等不到「已经可以没网玩了」`, timeout: 100_000, intervals: [1000] })
        .toContain('✓ 已经可以没网玩了');
      expect(
        await page.evaluate(() => (window as unknown as { __firstReg?: unknown }).__firstReg ?? null),
        `第 ${round} 次打开不是第一次装离线缓存`,
      ).toEqual({ installing: true, active: false });
      expect(srv.v2Served, '网站上一直是旧版').toBe(0);
      if (await page.evaluate(() => !!(window as unknown as { __raced?: boolean }).__raced)) raced.push(round);
      if (await findButton(page, 'Title', '有新版本')) {
        wrong.push(round);
        await shot(page, '6-第一次打开却说有新版本.png');
      }
    }
    console.log(`  有新版本（第一次打开）：第 ${raced.join('、') || '—'} 次碰上了「先接管、后 installed」`);
    expectNoProblems(problems);
    // 这一条放在最后：前面的检查都过了，才查「误报」这件事本身
    expect(wrong,`第 ${wrong.join('、')} 次第一次打开，网站上没有新版本，标题上却冒出了「有新版本」`).toEqual([]);
    expect(raced.length, '4 次第一次打开都没碰上「先接管、后送来 installed」，这一条等于没测到东西').toBeGreaterThan(0);
  });

  test('网站发布了新版本：标题上出现「有新版本 点一下更新」，点了以后页面换成新版本（离线缓存换成新的），存档不丢', async ({ page }) => {
    test.setTimeout(240_000);
    const problems = watchProblems(page);
    const preset = makeSave({ wallet: 520, days: { '1': { bestStars: 3, bestTotal: 205, plays: 1 } }, seen: SEEN, owned: ['dish'] });
    await openGame(page, { ...HOME, save: preset });
    await waitForScene(page, 'Title');
    // 先等离线缓存装好（标题上写「已经可以没网玩了」）
    await expect
      .poll(() => sceneTexts(page, 'Title'), { message: '标题上等不到「已经可以没网玩了」', timeout: 120_000, intervals: [1000] })
      .toContain('✓ 已经可以没网玩了');
    expect(Object.keys(await cacheContents(page))).toContain(srv.oldCache);
    // 第二天再打开（网站上还是旧版）：离线缓存一打开就在管页面，回到前台查过一次，也没有「有新版本」。
    // （第一次打开不会再误报「有新版本」，v0.5.0 修好了，上面那一条守着；这里从第二次打开开始看）
    await page.reload();
    await waitForScene(page, 'Title');
    expect(await page.evaluate(() => navigator.serviceWorker.controller !== null)).toBe(true);
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    await expect.poll(() => sceneTexts(page, 'Title'), { message: '第二次打开等不到「已经可以没网玩了」', timeout: 30_000 }).toContain('✓ 已经可以没网玩了');
    // 等网站上的 sw.js 真的比对过一遍（还是旧版，没有装新的）再看标题，不是趁检查还没回来就看（复查时加的）
    expect(
      await page.evaluate(async () => {
        const reg = await navigator.serviceWorker.getRegistration();
        await reg?.update();
        return { installing: !!reg?.installing, waiting: !!reg?.waiting };
      }),
    ).toEqual({ installing: false, waiting: false });
    expect(srv.v2Served).toBe(0);
    expect(await findButton(page, 'Title', '有新版本')).toBeNull();

    // 网站上换成新版本；妈妈第三天再打开（刷新），游戏回到前台时会去问有没有新版本（register.ts 的 checkOnVisible）
    srv.version = 2;
    await page.reload();
    await waitForScene(page, 'Title');
    await expect
      .poll(
        async () => {
          // 当作从别的 App 切回来（visibilitychange）：register.ts 这时候去检查新版本（同一个页面 30 分钟只查一次）
          await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
          return findButton(page, 'Title', '有新版本');
        },
        { message: '标题上等不到「有新版本 点一下更新」', timeout: 60_000, intervals: [1000] },
      )
      .not.toBeNull();
    expect(srv.v2Served).toBeGreaterThan(0);
    await shot(page, '6-有新版本.png');

    // 点一下更新：换上新版本，页面自己刷新
    await page.evaluate(() => {
      (window as unknown as { __beforeUpdate?: boolean }).__beforeUpdate = true;
    });
    const reloaded = page.waitForEvent('load', { timeout: 60_000 });
    await tapSteady(page, 'Title', '有新版本');
    await reloaded;
    await waitForScene(page, 'Title');
    expect(await page.evaluate(() => (window as unknown as { __beforeUpdate?: boolean }).__beforeUpdate)).toBeUndefined();
    // 管页面的是新版本：只剩新版本的缓存（新版本启用时把旧的清掉），没有再等着的版本
    await expect.poll(async () => Object.keys(await cacheContents(page)).filter((n) => !n.endsWith('-retry'))).toEqual([srv.newCache]);
    expect(
      await page.evaluate(async () => {
        const reg = await navigator.serviceWorker.getRegistration();
        return { controlled: !!navigator.serviceWorker.controller, waiting: !!reg?.waiting, installing: !!reg?.installing };
      }),
    ).toEqual({ controlled: true, waiting: false, installing: false });
    expect(await findButton(page, 'Title', '有新版本')).toBeNull();
    // 存档一点没丢
    expect(await readSave(page)).toEqual(preset);
    expect(await findButton(page, 'Title', '继续营业')).not.toBeNull();
    expect(await sceneTexts(page, 'Title')).toContain('钱包里有 520 文');
    // 新版本的缓存也装齐了：照样能没网玩
    await expect
      .poll(() => sceneTexts(page, 'Title'), { message: '换了新版本以后等不到「已经可以没网玩了」', timeout: 60_000, intervals: [1000] })
      .toContain('✓ 已经可以没网玩了');
    await shot(page, '6-换成新版本以后.png');
    expectNoProblems(problems);
  });

  test('第二章的图还没下完，网站换了新版、旧图没有了：去第二章说「游戏刚更新过」，点一下「重新打开」就换成新版，进得去，存档不丢', async ({ page }) => {
    test.setTimeout(240_000);
    const later = await readdir(join(DIST, 'assets', 'later'));
    srv.moved = ['boat_a', 'map2', 'river_back'].map((n) => {
      const from = later.find((f) => f.startsWith(`${n}-`) && f.length === `${n}-12345678.webp`.length);
      if (!from) throw new Error(`打包文件夹里没有 ${n}`);
      return [from, `${n}-E2eMoved.webp`];
    });
    const done = { bestStars: 3, bestTotal: 300, plays: 1 } as const;
    const preset = makeSave({
      wallet: 520, days: { '1': done, '2': done, '3': done, '4': done, '5': done }, seen: [...SEEN, 'ending-5', PAVILION_NEWS.seen],
    });
    await openGame(page, { ...HOME, save: preset });
    await waitForScene(page, 'Title');
    await expect
      .poll(() => sceneTexts(page, 'Title'), { message: '有三张图下不下来，标题上应该说还在下', timeout: 120_000, intervals: [1000] })
      .toContain('音乐和第二章还在下载\n没网先玩第一章');

    // 游戏一直开着，网站换了新版
    srv.version = 2;
    const toGate = async (): Promise<void> => {
      await tapSteady(page, 'Title', '继续营业');
      await waitForScene(page, 'Map');
      await tapSteady(page, 'Map', GO_TO_PAVILION);
    };
    await toGate();
    await expect
      .poll(() => sceneTexts(page, 'Gate'), { message: '门上应该说游戏刚更新过', timeout: 60_000 })
      .toContain('游戏刚更新过，请点「重新打开」');
    await shot(page, '6-旧图没有了.png');
    const reloaded = page.waitForEvent('load', { timeout: 60_000 });
    await tapSteady(page, 'Gate', '重新打开');
    await reloaded;
    await waitForScene(page, 'Title');
    // 点一次就是新版了：不是又打开老版本、再停在门口
    await expect.poll(async () => Object.keys(await cacheContents(page)).filter((n) => !n.endsWith('-retry')), { message: '应该换成新版的离线缓存' }).toEqual([srv.newCache]);
    expect(await findButton(page, 'Title', '有新版本')).toBeNull();
    expect(await readSave(page)).toEqual(preset);
    await toGate();
    await waitForScene(page, 'Story');
  });
});
