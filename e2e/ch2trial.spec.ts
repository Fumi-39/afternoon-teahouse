// 第二章「挑船」试玩版：从试玩页开始，用手指（真的点屏幕坐标）把「练手」「热闹的一天」打完，15 Plus 和 SE 两种屏。
// 平常的 npm run e2e 不跑这一份；单独跑：npm run e2e:trial（会先打包到 dist-trial-debug/）。
//
// 四局合起来用到了：两种装船的点法、两种淋蜜的点法、出餐台满了直接从陶壶端、点牌上没有的、不接船、
// 装一样就不管让船走、轻松模式中途开关和整天开着、带四样升级、暂停再继续。
// 每一局开头一段是正常速度，后面点「×1」变 ×4。TRIAL_NORMAL=1 时整天都用正常速度（一局三四分钟）。
// 截图存到 e2e-shots/ch2trial/（或者环境变量 TRIAL_SHOTS 写的文件夹）
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { BUSY, PRACTICE } from '../src/data/ch2/trialDays';
import type { DayPlan } from '../src/game/rules/types';
import { sceneTexts } from './dayBot';
import { IPHONE_15_PLUS_HOME_VIEWPORT, IPHONE_15_PLUS_INSETS, expectNoProblems, findButton, openGame, tapButton, tapGame, waitForScene, watchProblems, type Insets } from './helpers';
import { freezeShot, playCh2, readCh2, type Ch2DayRun, type Ch2Shot, type PlayCh2Options } from './ch2Bot';
import { layoutProblems, settle } from './screensUtil';

const SHOTS = process.env.TRIAL_SHOTS || join(import.meta.dirname, '..', 'e2e-shots', 'ch2trial');
const NORMAL = process.env.TRIAL_NORMAL === '1';
const TRIAL_SAVE = 'teahouse-trial-ch2-save';

interface Screen {
  id: string;
  name: string;
  viewport: { width: number; height: number };
  insets: Insets;
}

const PLUS: Screen = { id: 'plus', name: 'iPhone 15 Plus', viewport: IPHONE_15_PLUS_HOME_VIEWPORT, insets: IPHONE_15_PLUS_INSETS };
/** SE 第 2、3 代横屏（画面宽约 1530） */
const SE: Screen = { id: 'se', name: 'iPhone SE', viewport: { width: 667, height: 375 }, insets: { top: 0, right: 0, bottom: 0, left: 0 } };

/** 报错、控制台的警告、没拿到的文件（404）都记下来 */
function watchAll(page: Page): string[] {
  const problems = watchProblems(page);
  page.on('console', (m) => {
    if (m.type() === 'warning') problems.push(`console.warn：${m.text()}`);
  });
  page.on('response', (r) => {
    if (r.status() >= 400) problems.push(`${r.status()}：${r.url()}`);
  });
  return problems;
}

async function openTrial(page: Page, S: Screen): Promise<void> {
  await openGame(page, { debug: true, standalone: true, insets: S.insets });
  await waitForScene(page, 'Trial');
}

/** 试玩页上点进一天，等目标单出来，点「开门营业」 */
async function enterDay(page: Page, S: Screen, button: RegExp, shotDir: string): Promise<void> {
  await tapButton(page, 'Trial', button);
  await waitForScene(page, 'Day');
  await expect.poll(async () => (await readCh2(page))?.modal, { message: '应该出今天的目标单' }).toBe('open');
  await settle(page, 'Day');
  await freezeShot(page, '01-open', { shotDir, insets: S.insets });
  await tapButton(page, 'Day', /^开门营业$/);
  await expect.poll(async () => (await readCh2(page))?.stage).toBe('business');
}

/** 点「暂停」，看时间和船真的停住了，做一件事，再「继续营业」 */
async function pauseThen(page: Page, shotDir: string, name: string, during?: () => Promise<void>): Promise<void> {
  await tapButton(page, 'Day', /^暂停$/);
  await expect.poll(async () => (await readCh2(page))?.modal).toBe('pause');
  await page.waitForTimeout(350);
  const still = async () => {
    const s = await readCh2(page);
    return JSON.stringify([s!.st.nowMs, s!.st.boat, s!.boats.map((b) => [b.card, b.x])]);
  };
  const a = await still();
  await page.waitForTimeout(700);
  expect(await still(), '暂停时营业时间和船都不该动').toBe(a);
  await during?.();
  await page.screenshot({ path: join(shotDir, `${name}.png`) });
  await tapButton(page, 'Day', /^继续营业$/);
  await expect.poll(async () => (await readCh2(page))?.modal).toBeNull();
  // 面板收起的 0.16 秒里暗底还挡着点击（第一章也这样，免得一下点穿）：人的手没这么快，机器人等一等
  await page.waitForTimeout(300);
}

/** 暂停面板里换轻松模式 */
const setRelaxed = (page: Page, on: boolean) => async () => {
  await tapButton(page, 'Day', on ? /^关$/ : /^开 ✓$/);
  await expect.poll(async () => (await findButton(page, 'Day', on ? /^开 ✓$/ : /^关$/)) !== null).toBe(true);
};

/** 营业中要截的样子（每样只截一次；碰不到就不截） */
const SHOT_LIST: Ch2Shot[] = [
  { name: '02-start', when: (s) => s.st.customers.some((c) => c.phase === 'waiting') },
  { name: '03-one-card', when: (s) => s.st.boat?.cards.length === 1 && s.st.boat.accepted === null, delay: 500 },
  { name: '04-two-cards', when: (s) => s.st.boat?.cards.length === 2 && s.st.boat.accepted === null, delay: 500 },
  { name: '05-two-cards-later', when: (s) => s.st.boat?.cards.length === 2 && s.st.boat.accepted === null && s.st.boat.approachLeftMs < s.st.boat.approachMs * 0.55 },
  { name: '06-holding-item', when: (s) => s.selected !== null && s.st.boat !== null && s.st.boat?.accepted === null, delay: 60 },
  { name: '07-holding-card', when: (s) => s.cardHeld !== null, delay: 200 },
  { name: '08-accepted', when: (s, p) => s.st.boat?.accepted != null && p?.st.boat?.accepted === null, delay: 420 },
  { name: '09-docked', when: (s) => s.st.boat?.phase === 'docked' && !s.st.boat.waits && s.st.boat.dockLeftMs < s.st.boat.dockMs * 0.6 },
  { name: '10-docked-hurry', when: (s) => s.st.boat?.phase === 'docked' && !s.st.boat.waits && s.st.boat.dockLeftMs < s.st.boat.dockMs * 0.3 },
  { name: '11-full', when: (s, p) => (s.st.money.boatReward ?? 0) > (p?.st.money.boatReward ?? 0), delay: 420 },
  { name: '12-full-again', when: (s, p) => (p?.st.money.boatReward ?? 0) >= 10 && (s.st.money.boatReward ?? 0) > (p?.st.money.boatReward ?? 0), delay: 700 },
  { name: '13-drinking', when: (s) => s.st.customers.some((c) => c.phase === 'drinking'), delay: 750 },
  { name: '14-order-more', when: (s, p) => s.st.customers.some((c) => c.phase === 'waiting' && p?.st.customers.find((x) => x.id === c.id)?.phase === 'drinking'), delay: 350 },
  { name: '15-queue', when: (s) => s.st.customers.some((c) => c.phase === 'queued') && s.st.customers.filter((c) => c.phase === 'waiting').length === 3, delay: 350 },
  { name: '16-pot-in-hand', when: (s) => s.selected?.at === 'pot', delay: 60 },
  { name: '17-honey-in-hand', when: (s) => s.honeyHeld, delay: 200 },
  { name: '18-boat-left', when: (s, p) => p?.st.boat != null && s.st.boat === null && !p.st.boat.full, delay: 500 },
  { name: '19-boatman', when: (s) => s.st.customers.some((c) => c.kind === 'boatman' && c.phase === 'waiting'), delay: 300 },
  { name: '20-porter', when: (s) => s.st.customers.some((c) => c.kind === 'porter' && c.phase === 'waiting') && s.st.boat != null, delay: 200 },
  { name: '22-cutting', when: (s) => s.st.board?.phase === 'cutting' && s.st.board.elapsedMs > 700 },
  { name: '23-cut-ready', when: (s) => s.st.board?.phase === 'ready', delay: 200 },
  { name: '24-board-in-hand', when: (s) => s.selected?.at === 'board', delay: 60 },
  { name: '21-hand-on-card', when: (s) => s.hand && /船/.test(s.toast) && s.st.boat?.cards.length === 2 && s.st.boat.accepted === null, delay: 60 },
];

interface Play {
  S: Screen;
  plan: DayPlan;
  button: RegExp;
  dir: string;
  options: Omit<PlayCh2Options, 'shots' | 'shotDir' | 'insets' | 'normalUntilMs'> & { normalUntilMs: number };
}

async function playToEnd(page: Page, p: Play): Promise<Ch2DayRun> {
  await enterDay(page, p.S, p.button, p.dir);
  const run = await playCh2(page, { ...p.options, normalUntilMs: NORMAL ? Infinity : p.options.normalUntilMs, tapGapMs: 350, shots: [...SHOT_LIST], shotDir: p.dir, insets: p.S.insets, limitMs: NORMAL ? 480_000 : 240_000 });
  // 金币最后一枚飞到、结算的动画放完
  await page.waitForTimeout(2600);
  await page.screenshot({ path: join(p.dir, '90-results.png') });
  const m = await settle(page, 'Day');
  run.layout.push(...layoutProblems(m, p.S.insets).map((x) => `90-results：${x}`));
  writeFileSync(join(p.dir, 'log.txt'), [
    `钱 ${JSON.stringify(run.last.st.money)}，招待 ${run.last.st.servedCount}，生气 ${run.last.st.angryCount}，最多连击 ${run.last.st.bestCombo}，营业 ${(run.last.st.nowMs / 1000).toFixed(0)} 秒，正常速度到 ${(run.normalMs / 1000).toFixed(0)} 秒`,
    `点了 ${run.taps} 下；船：${run.trips.join('、')}；玩法：${JSON.stringify(run.tags)}`,
    `没反应 ${run.dead.length}：`, ...run.dead, `来不及 ${run.late.length}：`, ...run.late, `船和牌对不上 ${run.mismatch.length}：`, ...run.mismatch,
    `排版 ${run.layout.length}：`, ...run.layout, '----', ...run.log,
  ].join('\n'));

  expect(run.dead, `没反应的点击：\n${run.dead.join('\n')}`).toEqual([]);
  expect(run.mismatch, `船和牌对不上：\n${run.mismatch.join('\n')}`).toEqual([]);
  expect(run.last.st.servedCount + run.last.st.angryCount, '每位客人都招待完或者走了').toBe(p.plan.customers.length);
  // 左上角的钱是金币一枚枚飞到了加上去的：最后要和规则算的一样
  expect((await readCh2(page))!.hudMoney, '左上角的钱数').toBe(String(run.last.st.money.total));
  const texts = (await sceneTexts(page, 'Day')).map((t) => t.text);
  for (const want of ['渡船赏钱', `来了 ${run.trips.length} 趟船，装满了 ${run.trips.filter((t) => t === '装满').length} 趟`]) expect(texts, '结算单上的字').toContain(want);
  expect(texts.some((t) => /地图|下一天|第 \d+ 天/.test(t)), `试玩版的结算单上不该说到地图、第几天：${texts.join('｜')}`).toBe(false);
  return run;
}

/** 「回到试玩页」，看成绩写上了；正式版的存档一个字都没碰 */
async function backToTrial(page: Page, p: Play, run: Ch2DayRun): Promise<void> {
  await tapButton(page, 'Day', /^回到试玩页$/);
  await waitForScene(page, 'Trial');
  await settle(page, 'Trial');
  await page.screenshot({ path: join(p.dir, '91-trial-after.png') });
  const texts = (await sceneTexts(page, 'Trial')).map((t) => t.text);
  expect(texts).toContain(`最好的一次赚了 ${run.last.st.money.total} 文`);
  const keys = await page.evaluate(() => Object.keys(localStorage));
  expect(keys.filter((k) => !k.startsWith('teahouse-trial-ch2-')), '不该写到正式版的存档里').toEqual([]);
  const save = await page.evaluate((k) => JSON.parse(localStorage.getItem(k)!) as { days: Record<string, { plays: number; bestTotal: number }> }, TRIAL_SAVE);
  expect(save.days[String(p.plan.day)]).toMatchObject({ plays: 1, bestTotal: run.last.st.money.total });
}

function dirFor(S: Screen, day: string): string {
  const dir = join(SHOTS, `${S.id}-${day}`);
  mkdirSync(dir, { recursive: true });
  return dir;
}

test.describe(PLUS.name, () => {
  test.use({ viewport: PLUS.viewport });
  test.setTimeout(NORMAL ? 600_000 : 300_000);

  test('练手：前一分钟正常速度；教学船、先牌后东西、点牌上没有的、装一样就让船走、放满出餐台从陶壶端、暂停再继续', async ({ page }) => {
    const problems = watchAll(page);
    const S = PLUS;
    const dir = dirFor(S, 'practice');
    await openTrial(page, S);
    await settle(page, 'Trial');
    await page.screenshot({ path: join(dir, '00-trial.png') });
    const p: Play = {
      S, plan: PRACTICE, button: /^先练手/, dir,
      options: {
        trips: [{ card: 0 }, { card: 'look' }, { card: 0, stopAfter: 1 }],
        fill: true, probeNotWanted: true, normalUntilMs: 60_000,
        at: [{ ms: 24_000, run: () => pauseThen(page, dir, '30-pause') }],
      },
    };
    const run = await playToEnd(page, p);
    expect(run.trips).toEqual(['装满', '装满', '装了 1 样']);
    for (const tag of ['装船：先东西后牌', '装船：先牌后东西', '牌上没有的点牌', '出餐台满了拿陶壶']) expect(run.tags[tag] ?? 0, `应该用到「${tag}」`).toBeGreaterThan(0);
    await backToTrial(page, p, run);
    expectNoProblems(problems);
  });

  test('热闹的一天：一趟不接、一趟只装一样；中途开轻松模式再关掉；打完再玩一次能重新开门', async ({ page }) => {
    const problems = watchAll(page);
    const S = PLUS;
    const dir = dirFor(S, 'busy');
    await openTrial(page, S);
    const p: Play = {
      S, plan: BUSY, button: /^热闹的一天/, dir,
      options: {
        trips: [{ card: 'look' }, { card: null }, { card: 'look' }, { card: 'look', stopAfter: 1 }],
        fill: true, probeNotWanted: false, normalUntilMs: 20_000,
        at: [
          { ms: 92_000, run: () => pauseThen(page, dir, '31-relaxed-on', setRelaxed(page, true)) },
          { ms: 112_000, run: () => pauseThen(page, dir, '32-relaxed-off', setRelaxed(page, false)) },
        ],
      },
    };
    const run = await playToEnd(page, p);
    expect(run.trips.length).toBe(4);
    expect(run.trips[1]).toBe('没接');
    expect(run.trips[3]).toBe('装了 1 样');
    for (const tag of ['装船：先东西后牌', '装船：先牌后东西', '淋蜜：先蜜罐后糖藕']) expect(run.tags[tag] ?? 0, `应该用到「${tag}」`).toBeGreaterThan(0);
    await tapButton(page, 'Day', /^再(玩|试)一次$/);
    await expect.poll(async () => (await readCh2(page))?.modal, { timeout: 20_000 }).toBe('open');
    const again = await readCh2(page);
    expect(again!.boats.length + again!.cards.length, '再玩一次时上一局的船和牌都该没了').toBe(0);
    expectNoProblems(problems);
  });
});

test.describe(SE.name, () => {
  test.use({ viewport: SE.viewport });
  test.setTimeout(NORMAL ? 600_000 : 300_000);

  test('练手，整天开着轻松模式：船一直等着，三趟都装满', async ({ page }) => {
    const problems = watchAll(page);
    const S = SE;
    const dir = dirFor(S, 'practice');
    await openTrial(page, S);
    await settle(page, 'Trial');
    await page.screenshot({ path: join(dir, '00-trial.png') });
    await tapButton(page, 'Trial', /^设置$/);
    await page.waitForTimeout(400);
    await tapButton(page, 'Trial', /^关$/);
    await page.waitForTimeout(200);
    await page.screenshot({ path: join(dir, '00-settings.png') });
    await tapButton(page, 'Trial', /^好了$/);
    await page.waitForTimeout(400);
    const p: Play = {
      S, plan: PRACTICE, button: /^先练手/, dir,
      options: { trips: [{ card: 0 }, { card: 'look' }, { card: 'look' }], fill: false, probeNotWanted: true, normalUntilMs: 40_000 },
    };
    const run = await playToEnd(page, p);
    expect(run.trips).toEqual(['装满', '装满', '装满']);
    expect(run.last.st.angryCount, '轻松模式没有人生气走').toBe(0);
    await backToTrial(page, p, run);
    expectNoProblems(problems);
  });

  test('热闹的一天，带上四样升级：每趟都看着挑；中途暂停回试玩页，再进来从头打完', async ({ page }) => {
    const problems = watchAll(page);
    const S = SE;
    const dir = dirFor(S, 'busy');
    await openTrial(page, S);
    await tapButton(page, 'Trial', /^不带$/);
    await page.waitForTimeout(300);
    expect(await findButton(page, 'Trial', /^带上 ✓$/), '升级应该带上了').not.toBeNull();
    await page.screenshot({ path: join(dir, '00-trial-upgrades.png') });
    // 先进去一下，从暂停面板回来
    await enterDay(page, S, /^热闹的一天/, dir);
    await page.waitForTimeout(1500);
    await tapButton(page, 'Day', /^暂停$/);
    await page.waitForTimeout(500);
    expect(await findButton(page, 'Day', /地图/), '试玩版的暂停面板上不该有「回到地图」').toBeNull();
    await tapButton(page, 'Day', /^回到试玩页$/);
    await waitForScene(page, 'Trial');
    await settle(page, 'Trial');
    const p: Play = {
      S, plan: BUSY, button: /^热闹的一天/, dir,
      options: { trips: [{ card: 'look' }, { card: 'look' }, { card: 'look' }, { card: 'look' }], fill: true, probeNotWanted: false, normalUntilMs: 20_000 },
    };
    const run = await playToEnd(page, p);
    expect(run.last.layers, '带了双层蒸笼').toBe(2);
    expect(run.trips.length).toBe(4);
    await backToTrial(page, p, run);
    expectNoProblems(problems);
  });
});

test('竖着拿时盖着「请把手机横过来」，横过来以后试玩页正常', async ({ page }) => {
  await page.setViewportSize({ width: 430, height: 932 });
  const problems = watchAll(page);
  await openTrial(page, { ...PLUS, insets: { top: 59, right: 0, bottom: 34, left: 0 } });
  await expect(page.getByText('请把手机横过来').first()).toBeVisible();
  await page.setViewportSize(PLUS.viewport);
  await expect(page.getByText('请把手机横过来').first()).toBeHidden();
  await settle(page, 'Trial');
  const b = await findButton(page, 'Trial', /^先练手/);
  expect(b).not.toBeNull();
  await tapGame(page, b!.x, b!.y);
  await waitForScene(page, 'Day');
  expectNoProblems(problems);
});
