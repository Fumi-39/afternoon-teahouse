// 第二章的浏览器测试共用的（ch2early、ch2late、ch2map、ch2join、ch2whole 用）：两种屏、存档、从标题走到第二章、点地图上的印章、
// 从地图进一天、暂停看停没停、打到结算单、放一段插图剧情。
// 截图都放在 CH2_SHOTS（不写就是 e2e-shots/ch2/）下面，一局一个文件夹
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, type Page } from '@playwright/test';
import { BACK_TO_OLD_STREET, GO_TO_PAVILION, PAVILION_NEWS } from '../src/data/ch2/map';
import { PAVILION_DAY1, PAVILION_LABELS } from '../src/data/ch2/pavilionDays';
import { CH2_STORY } from '../src/data/ch2/story';
import { STORIES, type StoryId } from '../src/data/stories';
import type { DayPlan } from '../src/game/rules/types';
import { freezeShot, playCh2, readCh2, type Ch2DayRun, type Ch2Shot, type Ch2Snap, type PlayCh2Options } from './ch2Bot';
import { mapPins, sceneTexts } from './dayBot';
import { BACKUP_KEY, IPHONE_15_PLUS_HOME_VIEWPORT, IPHONE_15_PLUS_INSETS, SAVE_KEY, findButton, openGame, tapButton, tapGame, waitForScene, watchProblems, type Insets } from './helpers';
import { layoutProblems, measure, settle, tapTopButton, waitCover, waitTopButton, type Item, type Measure } from './screensUtil';

const SHOTS = process.env.CH2_SHOTS || join(import.meta.dirname, '..', 'e2e-shots', 'ch2');
/** CH2_NORMAL=1：整天都用正常速度（一局三四分钟） */
export const NORMAL = process.env.CH2_NORMAL === '1';

export interface Screen {
  id: string;
  name: string;
  viewport: { width: number; height: number };
  insets: Insets;
}

export const PLUS: Screen = { id: 'plus', name: 'iPhone 15 Plus', viewport: IPHONE_15_PLUS_HOME_VIEWPORT, insets: IPHONE_15_PLUS_INSETS };
/** SE 第 2、3 代横屏（画面宽约 1530） */
export const SE: Screen = { id: 'se', name: 'iPhone SE', viewport: { width: 667, height: 375 }, insets: { top: 0, right: 0, bottom: 0, left: 0 } };

export function dirFor(S: Screen, name: string): string {
  const dir = join(SHOTS, `${S.id}-${name}`);
  mkdirSync(dir, { recursive: true });
  return dir;
}

/** 报错、控制台的警告、没拿到的文件（404）都记下来 */
export function watchAll(page: Page): string[] {
  const problems = watchProblems(page);
  page.on('console', (m) => {
    if (m.type() === 'warning') problems.push(`console.warn：${m.text()}`);
  });
  page.on('response', (r) => {
    if (r.status() >= 400) problems.push(`${r.status()}：${r.url()}`);
  });
  return problems;
}

// ---------------- 存档 ----------------

export interface Ch2Save {
  version: number;
  wallet: number;
  days: Record<string, { plays: number; bestTotal: number; bestStars: number }>;
  settings: { relaxed: boolean; musicVolume: number; sfxVolume: number };
  seen: string[];
  owned: string[];
  off: string[];
}

export const CH2_DAYS = [6, 7, 8, 9, 10, 11, 12, 13];
/** 第一章五天都打过了（第二章才开） */
export const CH1_DONE: Ch2Save['days'] = Object.fromEntries([1, 2, 3, 4, 5].map((d) => [d, { bestStars: 3, bestTotal: 400 + d, plays: 1 }]));
/** 两张地图上会自己弹出来的都看过了：开头剧情、用法说明、外婆要带你去看老茶亭、添了颜色那几句、小铺的说明；八块颜色都晕开过了 */
export const QUIET = ['map-intro', 'ending-5', PAVILION_NEWS.seen, 'c2-open', 'map2-intro', 'map2-first', 'map2-known', 'map2-done', 'shop2-intro', ...CH2_DAYS.map((d) => `map2-painted-${d}`)];
export const scored = (days: readonly number[], bestStars = 2, bestTotal = 700): Ch2Save['days'] =>
  Object.fromEntries(days.map((d) => [d, { bestStars, bestTotal, plays: 1 }]));

/** 第二章 day（内部编号）以前的每一天都打过了：这一天正好开着 */
export const upTo = (day: number, bestStars = 2, bestTotal = 700): Ch2Save['days'] => scored(CH2_DAYS.filter((d) => d < day), bestStars, bestTotal);

/** 去过第二章的存档。days 只写第二章的，第一章的五天自己添上 */
export const ch2Save = (o: Partial<Ch2Save> = {}): Ch2Save => ({
  version: 3, wallet: 0, settings: { relaxed: false, musicVolume: 0.6, sfxVolume: 0.8 }, seen: QUIET, owned: [], off: [], ...o, days: { ...CH1_DONE, ...o.days },
});

export const readSave = (page: Page): Promise<Ch2Save> => page.evaluate((k) => JSON.parse(localStorage.getItem(k)!) as Ch2Save, SAVE_KEY);

/** 等到了第几章的地图 */
export async function waitMap(page: Page, chapter: 1 | 2): Promise<void> {
  await waitForScene(page, 'Map');
  await expect.poll(() => page.evaluate(() => {
    const g = (window as unknown as { __game: { scene: { isActive(k: string): boolean; getScene(k: string): { ch: { id: number } } } } }).__game;
    return g.scene.isActive('Map') ? g.scene.getScene('Map').ch.id : 0;
  }), { message: `应该是第 ${chapter} 章的地图` }).toBe(chapter);
}

/** 标题上点「继续营业」 */
export async function continueGame(page: Page): Promise<void> {
  await waitForScene(page, 'Title');
  await waitTopButton(page, 'Title', /^继续营业$/);
  await tapTopButton(page, 'Title', /^继续营业$/);
}

/** 老街的地图上点「去河边茶亭 ▶」（没说过那一句的，先点「好的」）；过了门到开头剧情，看过的直接到第二章的地图 */
export async function goToPavilion(page: Page): Promise<void> {
  const save = await readSave(page);
  if (!save.seen.includes(PAVILION_NEWS.seen) && !save.seen.includes('c2-open')) {
    await waitNote(page);
    await tapTopButton(page, 'Map', /^好的$/);
    await waitTopButton(page, 'Map', /^好的$/, false);
  }
  await settleMap(page);
  await tapTopButton(page, 'Map', GO_TO_PAVILION);
  if (save.seen.includes('c2-open')) await waitMap(page, 2);
  else await waitForScene(page, 'Story');
}

/** 第二章的地图上点「◀ 回老街」 */
export async function goToOldStreet(page: Page): Promise<void> {
  await settleMap(page);
  await tapTopButton(page, 'Map', BACK_TO_OLD_STREET);
  await waitMap(page, 1);
}

/**
 * 打开游戏，从标题走到第二章：去过的（seen 里有 c2-open）「继续营业」直接到第二章的地图；没去过的走老街地图上的牌子，停在开头剧情。
 * save 只在头一次打开时放，刷新不会盖回去
 */
export async function openCh2(page: Page, S: Screen, save: Ch2Save): Promise<void> {
  await openGame(page, { debug: true, standalone: true, insets: S.insets, save });
  await continueGame(page);
  if (save.seen.includes('c2-open')) await waitMap(page, 2);
  else {
    await waitMap(page, 1);
    await goToPavilion(page);
  }
}

/** 关掉再打开（刷新），去过第二章的回到第二章的地图 */
export async function reopenCh2(page: Page): Promise<void> {
  await page.reload();
  await continueGame(page);
  await waitMap(page, 2);
}

// ---------------- 画面上的字 ----------------

export const textsOf = async (page: Page, key: string): Promise<string[]> => (await sceneTexts(page, key)).map((t) => t.text);

/** 第二章只有 8 天：写着「第 9 天」以后的就是漏出了内部编号（6～13）。6、7、8 本来就有，要看上下文，由各处自己对着名字查 */
export function expectNoInnerNumbers(texts: string[], where: string): void {
  expect(texts.filter((t) => /第\s*(9|1\d)\s*天/.test(t)), `${where}：漏出了内部编号`).toEqual([]);
}

/** 有没有缺图（Phaser 缺图时画一个 __MISSING 的方块） */
export const missingArt = (page: Page, key: string): Promise<number> => page.evaluate((k) => {
  type Obj = { texture?: { key: string }; list?: Obj[] };
  const count = (list: Obj[]): number => list.reduce((n, o) => n + (o.texture?.key === '__MISSING' ? 1 : 0) + (o.list ? count(o.list) : 0), 0);
  return count((window as unknown as { __game: { scene: { getScene(k: string): { children: { list: Obj[] } } } } }).__game.scene.getScene(k).children.list);
}, key);

// ---------------- 地图 ----------------

/**
 * SE 上第 2 天印章的那排星星，伸进第 3 天印章能点的方框一个小角（约 21×11 设计单位）：那个角在画出来的圆外面，看不出叠着
 * （圆和星星叠没叠由 tests/layout/ch2Map.test.ts 守着）。只放过这么小的
 */
const starCorner = (problem: string): boolean => {
  const m = /^字「★*☆*」 和 能点的「\d」 叠在一起（([\d.]+)×([\d.]+) /.exec(problem);
  return m !== null && Number(m[1]) * Number(m[2]) < 300;
};

/** 地图接不接点击：刚进来的 0.75 秒不接（MapScene 的 TAP_GUARD_MS） */
export const mapTakesTaps = (page: Page): Promise<boolean> => page.evaluate(() => (window as unknown as { __game: { scene: { getScene(k: string): { input: { enabled: boolean } } } } }).__game.scene.getScene('Map').input.enabled);

/** 地图上弹出来的说明（「好的」）：等它出来，也等地图开始接点击。说明 0.45 秒就弹了，机器人马上点会点空 */
export async function waitNote(page: Page): Promise<void> {
  await waitTopButton(page, 'Map', /^好的$/);
  await expect.poll(() => mapTakesTaps(page), { message: '地图一直不接点击' }).toBe(true);
}

/**
 * 等地图停稳：和 settle 一样，只是不看八天的印章（最新开的那一天的一直轻轻上下浮，照 settle 比就要碰运气）。
 * 也等到它开始接点击
 */
export async function settleMap(page: Page): Promise<Measure> {
  let last = '';
  let m = await measure(page, 'Map');
  await expect.poll(async () => {
    m = await measure(page, 'Map');
    const sig = JSON.parse(m.signature) as { fade: boolean; coverTop: number; taps: string[] };
    const now = JSON.stringify([sig.coverTop, sig.taps.filter((t) => !/^\d@/.test(t))]);
    const open = await mapTakesTaps(page);
    const same = open && !sig.fade && now === last;
    last = now;
    return same;
  }, { timeout: 15_000, intervals: [250], message: '地图一直停不稳（还在淡入淡出，或者弹窗动画没放完）' }).toBe(true);
  return m;
}

/** 停稳以后截图、量排版。调试才有的按钮和红十字藏起来（妈妈看不到它们）；返回上面写的字 */
export async function shotMap(page: Page, S: Screen, path: string): Promise<string[]> {
  const m = await settleMap(page);
  const debug = (on: boolean) => page.evaluate((v) => {
    type Obj = { depth: number; setVisible(v: boolean): void };
    const list = (window as unknown as { __game: { scene: { getScene(k: string): { children: { list: Obj[] } } } } }).__game.scene.getScene('Map').children.list;
    for (const o of list) if (o.depth === 69 || o.depth === 70) o.setVisible(v);
  }, on);
  await debug(false);
  await page.waitForTimeout(60);
  await page.screenshot({ path });
  await debug(true);
  expect(layoutProblems(m, S.insets).filter((p) => !starCorner(p)), `地图的排版（${path}）`).toEqual([]);
  expect(await missingArt(page, 'Map'), `地图上缺图（${path}）`).toBe(0);
  const texts = await textsOf(page, 'Map');
  expectNoInnerNumbers(texts, '地图');
  return texts;
}

/** 地图上能点的印章：八天的是「1」～「8」，剧情的是「开头」「纸条」「结尾」 */
export async function pinsOn(page: Page): Promise<Item[]> {
  return (await measure(page, 'Map')).items.filter((it) => it.kind === 'target' && /^(\d|开头|纸条|结尾)$/.test(it.label));
}

export async function tapPin(page: Page, label: string): Promise<void> {
  const pin = (await pinsOn(page)).find((p) => p.label === label);
  expect(pin, `地图上没有「${label}」的印章`).toBeTruthy();
  await tapGame(page, (pin!.game.l + pin!.game.r) / 2, (pin!.game.t + pin!.game.b) / 2);
  await waitCover(page, 'Map', true);
}

/** 这一天的印章上亮着几颗星 */
export const starsOn = async (page: Page, no: number): Promise<number | null | undefined> => (await mapPins(page)).find((p) => p.label === String(no))?.stars;

/** 关上最上面那张（日卡、小卡、图鉴、小铺都写「关上」），等暗底没了 */
export async function closeCard(page: Page): Promise<void> {
  await tapTopButton(page, 'Map', /^关上$/);
  await waitCover(page, 'Map', false);
}

// ---------------- 打一天 ----------------

/** 开门前的小对话：一句一句点过去，每一句都要出来过、说话的人有图；说完等目标单 */
async function passTalk(page: Page, day: number, shotDir: string): Promise<void> {
  const story = CH2_STORY[day];
  await expect.poll(async () => (await readCh2(page))?.modal, { message: '第一次进来应该先有小对话' }).toBe('story');
  // 第 1 天：小铜铃等小对话说完才挂上去
  if (day === PAVILION_DAY1.day) expect((await readCh2(page))!.bell, '小对话还没说完，小铜铃不该在').not.toBe(true);
  const whole = (i: number) => async () => (await textsOf(page, 'Day')).some((t) => t.replace(/\n/g, '') === story[i].text);
  for (let i = 0; i < story.length; i++) {
    // 字是一个一个出来的，等它出完再点（没出完就点是整句显示：短的句子正好在这中间出完的话，那一下就翻过去了）
    await expect.poll(whole(i), { message: `小对话第 ${i + 1} 句：${story[i].text}` }).toBe(true);
    expect(await textsOf(page, 'Day'), `第 ${i + 1} 句应该写着是谁说的`).toContain(story[i].who);
    expect(await missingArt(page, 'Day'), `小对话第 ${i + 1} 句（${story[i].who}）缺图`).toBe(0);
    if (i === 0 || story[i].who !== story[i - 1].who) {
      await page.waitForTimeout(320);
      await page.screenshot({ path: join(shotDir, `00-story-${i + 1}.png`) });
    }
    await tapGame(page, 400, 200);
  }
}

export interface EnterOptions {
  S: Screen;
  plan: DayPlan;
  dir: string;
  /** 怎么进去；不写就是点地图上那一天的印章、「开门营业」 */
  enter?: () => Promise<void>;
  /** 小对话看过了 */
  noStory?: boolean;
}

/** 进一天：地图上的印章 → 日卡 → 小对话 → 目标单 → 「开门营业」，竹帘这时候才卷上去 */
export async function enterDay(page: Page, o: EnterOptions): Promise<void> {
  const label = PAVILION_LABELS[o.plan.day];
  if (o.enter) await o.enter();
  else {
    await settleMap(page);
    await tapPin(page, label.short.replace(/\D/g, ''));
    await settleMap(page);
    expect(await textsOf(page, 'Map'), '日卡上写的').toContain(`${label.short}「${label.title}」`);
    await tapTopButton(page, 'Map', /^开门营业 ▶$/);
  }
  await waitForScene(page, 'Day');
  await expect.poll(async () => (await readCh2(page))?.day, { message: '进的应该是这一天' }).toBe(o.plan.day);
  if (!o.noStory) await passTalk(page, o.plan.day, o.dir);
  await expect.poll(async () => (await readCh2(page))?.modal, { message: '应该出今天的目标单' }).toBe('open');
  await settle(page, 'Day');
  const texts = await textsOf(page, 'Day');
  expect(texts, '目标单上写的').toContain(`${label.short} · ${label.title}`);
  expectNoInnerNumbers(texts, '目标单');
  expect(await missingArt(page, 'Day'), '目标单出来时缺图').toBe(0);
  await freezeShot(page, '01-open', { shotDir: o.dir, insets: o.S.insets });
  const down = (await readCh2(page))!;
  expect(down.scenery.fx.length, '竹帘应该已经画好、放着').toBeGreaterThan(0);
  expect(down.bell, '目标单出来时，小铜铃应该挂着').toBe(true);
  await page.waitForTimeout(300);
  expect((await readCh2(page))!.scenery, '还没开门，竹帘、天气都不该动').toEqual(down.scenery);
  await tapButton(page, 'Day', /^开门营业$/);
  await expect.poll(async () => (await readCh2(page))?.stage).toBe('business');
  await expect.poll(async () => JSON.stringify((await readCh2(page))?.scenery.fx), { message: '开门以后竹帘应该卷上去' }).not.toBe(JSON.stringify(down.scenery.fx));
}

/** 点「暂停」，看时间、船、天气、阿舟、担子、雾里的喊话、船伯的船真的都停住了，做一件事，再「继续营业」。返回停住时的样子 */
export async function pauseThen(page: Page, shotDir: string, name: string, during?: () => Promise<void>): Promise<Ch2Snap> {
  await tapButton(page, 'Day', /^暂停$/);
  await expect.poll(async () => (await readCh2(page))?.modal).toBe('pause');
  await page.waitForTimeout(350);
  const read = async () => (await readCh2(page))!;
  const still = (s: Ch2Snap) => ({ ms: s.st.nowMs, boat: s.st.boat ?? null, guest: s.st.guestBoat ?? null, boats: s.boats.map((b) => [b.card, b.x]), ...s.scenery });
  const a = await read();
  await page.waitForTimeout(700);
  expect(still(await read()), '暂停时营业时间、船、天气、阿舟、担子、喊的话都不该动').toEqual(still(a));
  await during?.();
  await page.screenshot({ path: join(shotDir, `${name}.png`) });
  await tapButton(page, 'Day', /^继续营业$/);
  await expect.poll(async () => (await readCh2(page))?.modal).toBeNull();
  // 面板收起的 0.16 秒里暗底还挡着点击（第一章也这样，免得一下点穿）：人的手没这么快，机器人等一等
  await page.waitForTimeout(300);
  return a;
}

/** 暂停面板里换轻松模式 */
export const setRelaxed = (page: Page, on: boolean) => async (): Promise<void> => {
  await tapButton(page, 'Day', on ? /^关$/ : /^开 ✓$/);
  await expect.poll(async () => (await findButton(page, 'Day', on ? /^开 ✓$/ : /^关$/)) !== null).toBe(true);
};

export interface Play extends EnterOptions {
  options: Omit<PlayCh2Options, 'shotDir' | 'insets'>;
}

/**
 * 从地图打到结算单，记下来的东西写进 log.txt；没反应的点击、船和牌对不上、没碰上的 at 都算错。
 * 营业中的排版问题只记下来（飘的字、走动的客人头上的话，本来就会碰到一起）；结算单停稳以后的算错
 */
export async function playToEnd(page: Page, p: Play): Promise<Ch2DayRun> {
  await enterDay(page, p);
  const run = await playCh2(page, { ...p.options, normalUntilMs: NORMAL ? Infinity : p.options.normalUntilMs, tapGapMs: 350, shotDir: p.dir, insets: p.S.insets, limitMs: NORMAL ? 480_000 : 240_000 });
  // 金币最后一枚飞到、结算的动画放完：一行一行数上去，数完才写「三颗星！太厉害了！」（摆了装修会多一行，数得久一点）
  await page.waitForTimeout(2600);
  await expect.poll(async () => (await textsOf(page, 'Day')).some((t) => /^(三颗星|两颗星|一颗星|再试一次吧)/.test(t)), { message: '结算单上一直没写得了几颗星' }).toBe(true);
  const m = await settle(page, 'Day');
  await page.screenshot({ path: join(p.dir, '90-results.png') });
  const onResults = layoutProblems(m, p.S.insets).map((x) => `90-results：${x}`);
  run.layout.push(...onResults);
  writeFileSync(join(p.dir, 'log.txt'), [
    `钱 ${JSON.stringify(run.last.st.money)}，招待 ${run.last.st.servedCount}，生气 ${run.last.st.angryCount}，最多连击 ${run.last.st.bestCombo}，营业 ${(run.last.st.nowMs / 1000).toFixed(0)} 秒，正常速度到 ${(run.normalMs / 1000).toFixed(0)} 秒`,
    `点了 ${run.taps} 下；船：${run.trips.join('、')}；玩法：${JSON.stringify(run.tags)}`,
    `客人用过的图：${run.looks.join('、')}`,
    `阿舟：${run.azhou.join('、')}`,
    `没反应 ${run.dead.length}：`, ...run.dead, `来不及 ${run.late.length}：`, ...run.late, `船和牌对不上 ${run.mismatch.length}：`, ...run.mismatch,
    `排版 ${run.layout.length}：`, ...run.layout, '----', ...run.log,
  ].join('\n'));

  expect(onResults, '结算单的排版').toEqual([]);
  expect(run.dead, `没反应的点击：\n${run.dead.join('\n')}`).toEqual([]);
  expect(run.mismatch, `船和牌对不上：\n${run.mismatch.join('\n')}`).toEqual([]);
  expect(run.missed, '安排好要做的事（暂停这些）有的到打烊都没碰上，写的是第几件').toEqual([]);
  expect(run.looks, '客人的图都要有').not.toContain('__MISSING');
  expect(run.last.st.servedCount + run.last.st.angryCount, '每位客人都招待完或者走了').toBe(p.plan.customers.length);
  // 左上角的钱是金币一枚枚飞到了加上去的：最后要和规则算的一样
  expect((await readCh2(page))!.hudMoney, '左上角的钱数').toBe(String(run.last.st.money.total));
  const texts = await textsOf(page, 'Day');
  for (const want of ['船家赏钱', `来了 ${run.trips.length} 趟船，装满了 ${run.trips.filter((t) => t === '装满').length} 趟`]) expect(texts, '结算单上的字').toContain(want);
  expectNoInnerNumbers(texts, '结算单');
  expect(run.last.st.money.total, '机器人照常打，至少该拿到一颗星').toBeGreaterThanOrEqual(p.plan.targets[0]);
  return run;
}

/** 「回到地图」，看成绩写上了；第一章的成绩没被碰 */
export async function backToMap(page: Page, p: Play, run: Ch2DayRun): Promise<void> {
  await tapButton(page, 'Day', /^回到地图$/);
  await waitMap(page, 2);
  await shotMap(page, p.S, join(p.dir, '91-map-after.png'));
  const { short, title } = PAVILION_LABELS[p.plan.day];
  const { total } = run.last.st.money;
  const no = Number(short.replace(/\D/g, ''));
  expect(await starsOn(page, no), '印章上的星星').toBe(p.plan.targets.filter((t) => total >= t).length);
  await tapPin(page, String(no));
  await settleMap(page);
  const card = await textsOf(page, 'Map');
  expect(card).toEqual(expect.arrayContaining([`${short}「${title}」`, `最好的一次赚了 ${total} 文`]));
  await closeCard(page);
  const keys = await page.evaluate(() => Object.keys(localStorage));
  expect(keys.filter((k) => k !== SAVE_KEY && k !== BACKUP_KEY), '存档只有主的和备份两份').toEqual([]);
  const { days } = await readSave(page);
  expect(days[String(p.plan.day)]).toMatchObject({ plays: 1, bestTotal: total });
  for (const [d, r] of Object.entries(CH1_DONE)) expect(days[d], `第一章第 ${d} 天的成绩`).toEqual(r);
}

/** 两种屏、哪一天都截的样子（每样只截一次；碰不到就不截） */
export const COMMON_SHOTS: Ch2Shot[] = [
  { name: '02-start', when: (s) => s.st.customers.some((c) => c.phase === 'waiting') },
  { name: '08-accepted', when: (s, p) => s.st.boat?.accepted != null && p?.st.boat?.accepted === null, delay: 420 },
  { name: '09-docked', when: (s) => s.st.boat?.phase === 'docked' && !s.st.boat.waits && s.st.boat.dockLeftMs < s.st.boat.dockMs * 0.6 },
  { name: '11-full', when: (s, p) => (s.st.money.boatReward ?? 0) > (p?.st.money.boatReward ?? 0), delay: 420 },
  { name: '15-queue', when: (s) => s.st.customers.some((c) => c.phase === 'queued') && s.st.customers.filter((c) => c.phase === 'waiting').length === 3, delay: 350 },
  { name: '18-boat-left', when: (s, p) => p?.st.boat != null && s.st.boat === null && !p.st.boat.full, delay: 500 },
  { name: '20-porter', when: (s) => s.st.customers.some((c) => c.kind === 'porter' && c.phase === 'waiting') && s.st.boat != null, delay: 200 },
  // 阿舟（第 2 天起）：接了船拎着篮子；装满的船走了，挥手
  { name: '40-azhou-basket', when: (s) => s.scenery.azhou.length > 0 && s.st.boat?.accepted != null && s.st.boat.phase === 'coming' && s.st.boat.approachLeftMs < s.st.boat.approachMs * 0.5 },
  { name: '41-azhou-wave', when: (s, p) => s.scenery.azhou.length > 0 && p?.st.boat != null && s.st.boat === null && p.st.boat.accepted !== null && (p.st.boat.full || (s.st.money.boatReward ?? 0) > (p.st.money.boatReward ?? 0)), delay: 450 },
];

// ---------------- 整幅插图的剧情 ----------------

/**
 * 从头点到尾：每一句都出来过、每一页用的是自己的插图；每一页头一句截一张。没有纸签的说完直接回到地图；
 * 有「完」的纸签的点「回到地图」，next：点另一个按钮（第一章结尾的「去河边茶亭 ▶」），停在下一段剧情
 */
export async function playStory(page: Page, id: StoryId, dir: string, next = false): Promise<void> {
  const script = STORIES[id];
  await waitForScene(page, 'Story');
  const read = () => page.evaluate(() => {
    const g = (window as unknown as { __game: { scene: { isActive(k: string): boolean; getScene(k: string): unknown } } }).__game;
    if (!g.scene.isActive('Story')) return null;
    const s = g.scene.getScene('Story') as {
      started: boolean; fading: boolean; atEnd: boolean; leaving: boolean; page: number; line: number; full: string;
      lineText?: { text: string }; bg?: { texture: { key: string } }; ending: { id: string };
    };
    return { id: s.ending.id, ready: s.started && !s.fading, atEnd: s.atEnd, leaving: s.leaving, page: s.page, line: s.line, full: s.full, shown: s.lineText?.text ?? '', image: s.bg?.texture.key ?? '' };
  });
  const seen: string[] = [];
  await expect.poll(async () => {
    const s = await read();
    if (!s || s.leaving || s.atEnd) return true;
    if (!s.ready || s.shown !== s.full || s.full === '') return false;
    expect(s.id).toBe(id);
    const at = `${s.page}:${s.line}`;
    if (!seen.includes(at)) {
      seen.push(at);
      expect(s.full).toBe(script.pages[s.page].lines[s.line].text);
      expect(s.image, '该是这一页自己的插图，不是顶替的门脸图').toBe(script.pages[s.page].image);
      if (s.line === 0) {
        await page.waitForTimeout(700);
        await page.screenshot({ path: join(dir, `story-${id}-${s.page + 1}.png`) });
      }
    }
    // 点画面中间翻页（右上角是「跳过」）
    const vp = page.viewportSize()!;
    await page.touchscreen.tap(vp.width / 2, vp.height * 0.4);
    return false;
  }, { timeout: 120_000, intervals: [120], message: `「${id}」一直没放完` }).toBe(true);
  expect(seen.length, '每一句都看到').toBe(script.pages.reduce((n, p) => n + p.lines.length, 0));
  if (!script.card) {
    await waitMap(page, script.chapter);
    return;
  }
  // 印章盖下来、花瓣飘完；纸签弹出来 0.75 秒内点「回到地图」不算（防连点）
  await page.waitForTimeout(1800);
  await page.screenshot({ path: join(dir, `story-${id}-card.png`) });
  expect(await textsOf(page, 'Story')).toEqual(expect.arrayContaining(['完', script.card.chapter, script.card.title, script.card.note]));
  if (next) {
    await tapTopButton(page, 'Story', script.card.next!);
    await page.waitForFunction((was) => {
      const g = (window as unknown as { __game: { scene: { isActive(k: string): boolean; getScene(k: string): { ending: { id: string } } } } }).__game;
      return g.scene.isActive('Story') && g.scene.getScene('Story').ending.id !== was;
    }, id);
    return;
  }
  await tapTopButton(page, 'Story', /^回到地图$/);
  await waitMap(page, script.chapter);
}
