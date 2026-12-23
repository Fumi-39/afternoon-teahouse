// 第二章「河边茶亭」试玩版：从试玩页开始，用手指（真的点屏幕坐标）把第 1～4 天各打一遍，再加一局「热闹」，15 Plus 和 SE 两种屏。
// 平常的 npm run e2e 不跑这一份；单独跑：npm run e2e:trial（会先打包到 dist-trial-debug/）。
//
// 几局合起来用到了：两种装船的点法、两种淋蜜的点法、出餐台满了直接从陶壶端、点牌上没有的、不接船、
// 装一样就不管让船走、轻松模式中途开关和整天开着、带四样升级、暂停再继续、小对话、结算单上接着玩下一天、上一版的旧存档。
// 每一局开头一段是正常速度，后面点「×1」变 ×4。TRIAL_NORMAL=1 时整天都用正常速度（一局三四分钟）。
// 截图存到 e2e-shots/ch2trial/（或者环境变量 TRIAL_SHOTS 写的文件夹）
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { CH2_HINTS } from '../src/data/ch2/hints';
import { PAVILION_DAY1, PAVILION_DAY2, PAVILION_DAY3, PAVILION_DAY4, PAVILION_LABELS } from '../src/data/ch2/pavilionDays';
import { CH2_STORY } from '../src/data/ch2/story';
import { BUSY, TRIAL_ROUND } from '../src/data/ch2/trialDays';
import type { DayPlan } from '../src/game/rules/types';
import { sceneTexts } from './dayBot';
import { IPHONE_15_PLUS_HOME_VIEWPORT, IPHONE_15_PLUS_INSETS, expectNoProblems, findButton, openGame, tapButton, tapGame, waitForScene, watchProblems, type Insets } from './helpers';
import { freezeShot, playCh2, readCh2, type Ch2DayRun, type Ch2Shot, type PlayCh2Options } from './ch2Bot';
import { layoutProblems, settle } from './screensUtil';

const SHOTS = process.env.TRIAL_SHOTS || join(import.meta.dirname, '..', 'e2e-shots', 'ch2trial');
const NORMAL = process.env.TRIAL_NORMAL === '1';
const TRIAL_SAVE = 'teahouse-trial-ch2-r3-save';
/** 前两版试玩用的名字 */
const OLD_TRIAL_SAVE = 'teahouse-trial-ch2-save';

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

const textsOf = async (page: Page, key: string): Promise<string[]> => (await sceneTexts(page, key)).map((t) => t.text);

/** 画面上不能漏出内部编号（第二章第 1～4 天在代码里是 6～9，热闹是 13），试玩版也没有地图 */
function expectNoInnerNumbers(texts: string[], where: string): void {
  expect(texts.filter((t) => /第\s*(6|7|8|9|13)\s*天|地图/.test(t)), `${where}：漏出了内部编号，或者说到了地图`).toEqual([]);
}

/** 试玩页停稳以后：排版没问题、没有内部编号，截图；返回上面写的字 */
async function checkTrialPage(page: Page, S: Screen, path: string): Promise<string[]> {
  const m = await settle(page, 'Trial');
  await page.screenshot({ path });
  expect(layoutProblems(m, S.insets), '试玩页的排版').toEqual([]);
  const texts = await textsOf(page, 'Trial');
  expectNoInnerNumbers(texts, '试玩页');
  expect(texts).toContain(`试玩第 ${TRIAL_ROUND} 版`);
  return texts;
}

/** 营业画面上有没有缺图（Phaser 缺图时画一个 __MISSING 的方块） */
const missingArt = (page: Page): Promise<number> => page.evaluate(() => {
  type Obj = { texture?: { key: string }; list?: Obj[] };
  const count = (list: Obj[]): number => list.reduce((n, o) => n + (o.texture?.key === '__MISSING' ? 1 : 0) + (o.list ? count(o.list) : 0), 0);
  return count((window as unknown as { __game: { scene: { getScene(k: string): { children: { list: Obj[] } } } } }).__game.scene.getScene('Day').children.list);
});

/** 开门前的小对话：一句一句点过去，每一句都要出来过、说话的人有图；说完等目标单 */
async function passStory(page: Page, day: number, shotDir: string): Promise<void> {
  const story = CH2_STORY[day];
  await expect.poll(async () => (await readCh2(page))?.modal, { message: '第一次进来应该先有小对话' }).toBe('story');
  // 第 1 天：小铜铃等小对话说完才挂上去
  if (day === PAVILION_DAY1.day) expect((await readCh2(page))!.bell, '小对话还没说完，小铜铃不该在').not.toBe(true);
  const whole = (i: number) => async () => (await textsOf(page, 'Day')).some((t) => t.replace(/\n/g, '') === story[i].text);
  for (let i = 0; i < story.length; i++) {
    // 字是一个一个出来的，等它出完再点（没出完就点是整句显示：短的句子正好在这中间出完的话，那一下就翻过去了）
    await expect.poll(whole(i), { message: `小对话第 ${i + 1} 句：${story[i].text}` }).toBe(true);
    expect(await textsOf(page, 'Day'), `第 ${i + 1} 句应该写着是谁说的`).toContain(story[i].who);
    expect(await missingArt(page), `小对话第 ${i + 1} 句（${story[i].who}）缺图`).toBe(0);
    if (i === 0 || story[i].who !== story[i - 1].who) {
      await page.waitForTimeout(320);
      await page.screenshot({ path: join(shotDir, `00-story-${i + 1}.png`) });
    }
    await tapGame(page, 400, 200);
  }
}

interface EnterOptions {
  S: Screen;
  plan: DayPlan;
  dir: string;
  /** 怎么从试玩页进去；不写就点那一天的按钮 */
  enter?: () => Promise<void>;
  /** 小对话看过了、或者这一天没有 */
  noStory?: boolean;
}

/** 从试玩页（或者上一天的结算单）进一天：小对话 → 目标单 → 「开门营业」，竹帘这时候才卷上去 */
async function enterDay(page: Page, o: EnterOptions): Promise<void> {
  const label = PAVILION_LABELS[o.plan.day];
  if (o.enter) await o.enter();
  else await tapButton(page, 'Trial', new RegExp(`^${label.short}$`));
  await waitForScene(page, 'Day');
  await expect.poll(async () => (await readCh2(page))?.day, { message: '进的应该是这一天' }).toBe(o.plan.day);
  if (!o.noStory) await passStory(page, o.plan.day, o.dir);
  await expect.poll(async () => (await readCh2(page))?.modal, { message: '应该出今天的目标单' }).toBe('open');
  await settle(page, 'Day');
  const texts = await textsOf(page, 'Day');
  if (label) expect(texts, '目标单上写的').toContain(`${label.short} · ${label.title}`);
  expectNoInnerNumbers(texts, '目标单');
  expect(await missingArt(page), '目标单出来时缺图').toBe(0);
  await freezeShot(page, '01-open', { shotDir: o.dir, insets: o.S.insets });
  const down = (await readCh2(page))!;
  expect(down.scenery.fx.length, '竹帘应该已经画好、放着').toBeGreaterThan(0);
  expect(down.bell, '目标单出来时，小铜铃应该挂着（没有图的时候是 null）').not.toBe(false);
  await page.waitForTimeout(300);
  expect((await readCh2(page))!.scenery.fx, '还没开门，竹帘不该动').toEqual(down.scenery.fx);
  await tapButton(page, 'Day', /^开门营业$/);
  await expect.poll(async () => (await readCh2(page))?.stage).toBe('business');
  await expect.poll(async () => JSON.stringify((await readCh2(page))?.scenery.fx), { message: '开门以后竹帘应该卷上去' }).not.toBe(JSON.stringify(down.scenery.fx));
}

/** 点「暂停」，看时间、船、竹帘和雾、阿舟、担子真的都停住了，做一件事，再「继续营业」 */
async function pauseThen(page: Page, shotDir: string, name: string, during?: () => Promise<void>): Promise<void> {
  await tapButton(page, 'Day', /^暂停$/);
  await expect.poll(async () => (await readCh2(page))?.modal).toBe('pause');
  await page.waitForTimeout(350);
  const still = async () => {
    const s = (await readCh2(page))!;
    return { ms: s.st.nowMs, boat: s.st.boat ?? null, boats: s.boats.map((b) => [b.card, b.x]), ...s.scenery };
  };
  const a = await still();
  await page.waitForTimeout(700);
  expect(await still(), '暂停时营业时间、船、竹帘和雾、阿舟、担子都不该动').toEqual(a);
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
  { name: '02-blinds-up', when: (s) => s.st.nowMs > 1600 },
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
  { name: '21-hand-on-card', when: (s) => s.hand && /船/.test(s.toast) && s.st.boat?.cards.length === 2 && s.st.boat.accepted === null, delay: 60 },
  { name: '22-cutting', when: (s) => s.st.board?.phase === 'cutting' && s.st.board.elapsedMs > 700 },
  { name: '23-cut-ready', when: (s) => s.st.board?.phase === 'ready', delay: 200 },
  { name: '24-board-in-hand', when: (s) => s.selected?.at === 'board', delay: 60 },
  // 阿舟（第 2 天起）：接了船拎着篮子；装满的船走了，挥手
  { name: '40-azhou-basket', when: (s) => s.scenery.azhou.length > 0 && s.st.boat?.accepted != null && s.st.boat.phase === 'coming' && s.st.boat.approachLeftMs < s.st.boat.approachMs * 0.5 },
  { name: '41-azhou-wave', when: (s, p) => s.scenery.azhou.length > 0 && p?.st.boat != null && s.st.boat === null && p.st.boat.accepted !== null && (p.st.boat.full || (s.st.money.boatReward ?? 0) > (p.st.money.boatReward ?? 0)), delay: 450 },
  // 担子：挑着进来、放在地上、挑走
  { name: '42-porter-in', when: (s) => s.st.customers.some((c) => c.kind === 'porter' && (c.phase === 'entering' || c.phase === 'queueing') && c.phaseLeftMs < c.phaseTotalMs * 0.75) },
  { name: '43-porter-load', when: (s) => s.st.customers.some((c) => c.kind === 'porter' && c.phase === 'waiting'), delay: 200 },
  { name: '44-porter-out', when: (s) => s.st.customers.some((c) => c.kind === 'porter' && c.phase === 'leaving' && c.phaseLeftMs < c.phaseTotalMs * 0.35) },
  // 天气：第 1 天的雾散了；第 4 天的光和叶子
  { name: '45-mist-gone', when: (s) => s.day === PAVILION_DAY1.day && s.st.nowMs > 52_000 },
  { name: '46-noon', when: (s) => s.day === PAVILION_DAY4.day && s.st.nowMs > 9_000 },
];

interface Play extends EnterOptions {
  options: Omit<PlayCh2Options, 'shots' | 'shotDir' | 'insets' | 'normalUntilMs'> & { normalUntilMs: number };
}

async function playToEnd(page: Page, p: Play): Promise<Ch2DayRun> {
  await enterDay(page, p);
  const run = await playCh2(page, { ...p.options, normalUntilMs: NORMAL ? Infinity : p.options.normalUntilMs, tapGapMs: 350, shots: [...SHOT_LIST], shotDir: p.dir, insets: p.S.insets, limitMs: NORMAL ? 480_000 : 240_000 });
  // 金币最后一枚飞到、结算的动画放完
  await page.waitForTimeout(2600);
  await page.screenshot({ path: join(p.dir, '90-results.png') });
  const m = await settle(page, 'Day');
  run.layout.push(...layoutProblems(m, p.S.insets).map((x) => `90-results：${x}`));
  writeFileSync(join(p.dir, 'log.txt'), [
    `钱 ${JSON.stringify(run.last.st.money)}，招待 ${run.last.st.servedCount}，生气 ${run.last.st.angryCount}，最多连击 ${run.last.st.bestCombo}，营业 ${(run.last.st.nowMs / 1000).toFixed(0)} 秒，正常速度到 ${(run.normalMs / 1000).toFixed(0)} 秒`,
    `点了 ${run.taps} 下；船：${run.trips.join('、')}；玩法：${JSON.stringify(run.tags)}`,
    `客人用过的图：${run.looks.join('、')}`,
    `没反应 ${run.dead.length}：`, ...run.dead, `来不及 ${run.late.length}：`, ...run.late, `船和牌对不上 ${run.mismatch.length}：`, ...run.mismatch,
    `排版 ${run.layout.length}：`, ...run.layout, '----', ...run.log,
  ].join('\n'));

  expect(run.dead, `没反应的点击：\n${run.dead.join('\n')}`).toEqual([]);
  expect(run.mismatch, `船和牌对不上：\n${run.mismatch.join('\n')}`).toEqual([]);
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

/** 「回到试玩页」，看成绩写上了；正式版的存档一个字都没碰 */
async function backToTrial(page: Page, p: Play, run: Ch2DayRun): Promise<void> {
  await tapButton(page, 'Day', /^回到试玩页$/);
  await waitForScene(page, 'Trial');
  const texts = await checkTrialPage(page, p.S, join(p.dir, '91-trial-after.png'));
  expect(texts).toContain(`最好 ${run.last.st.money.total} 文`);
  const keys = await page.evaluate(() => Object.keys(localStorage));
  expect(keys.filter((k) => !k.startsWith('teahouse-trial-ch2-')), '不该写到正式版的存档里').toEqual([]);
  const save = await readSave(page);
  expect(save.days[String(p.plan.day)]).toMatchObject({ plays: 1, bestTotal: run.last.st.money.total });
}

interface TrialSave {
  days: Record<string, { plays: number; bestTotal: number; bestStars: number }>;
  settings: { relaxed: boolean; musicVolume: number; sfxVolume: number };
  seen: string[];
  owned: string[];
}
const readSave = (page: Page): Promise<TrialSave> => page.evaluate((k) => JSON.parse(localStorage.getItem(k)!) as TrialSave, TRIAL_SAVE);

function dirFor(S: Screen, day: string): string {
  const dir = join(SHOTS, `${S.id}-${day}`);
  mkdirSync(dir, { recursive: true });
  return dir;
}

test.describe(PLUS.name, () => {
  test.use({ viewport: PLUS.viewport });
  test.setTimeout(NORMAL ? 600_000 : 300_000);

  test('第 1 天：小对话说完才挂小铜铃；竹帘卷到一半、雾散到一半各暂停一次；教学船；结算单上接着玩第 2 天', async ({ page }) => {
    const problems = watchAll(page);
    const S = PLUS;
    const dir = dirFor(S, 'day1');
    await openTrial(page, S);
    const first = await checkTrialPage(page, S, join(dir, '00-trial.png'));
    expect(first.filter((t) => t === '还没玩过').length, '四天都还没玩过').toBe(4);
    for (const l of Object.values(PAVILION_LABELS)) expect(first, '试玩页上四天都在').toEqual(expect.arrayContaining([l.short, l.title]));
    const run = await playToEnd(page, {
      S, plan: PAVILION_DAY1, dir,
      options: {
        trips: [{ card: 0 }], fill: false, probeNotWanted: false, normalUntilMs: 60_000,
        at: [
          { ms: 200, run: () => pauseThen(page, dir, '30-pause-blinds') },
          { ms: 24_000, run: () => pauseThen(page, dir, '31-pause-mist') },
        ],
      },
    });
    expect(run.trips).toEqual(['装满']);
    // 接着玩下一天：结算单上写着第 2 天叫什么，点了先是第 2 天的小对话，目标单写「第 2 天」（enterDay 里查）。
    // 按钮要写全：那行小字也是「下一天」开头，只认开头会点到纸中间
    const next = PAVILION_LABELS[PAVILION_DAY2.day];
    expect(await textsOf(page, 'Day'), '结算单上写着下一天').toContain(`下一天：${next.short}「${next.title}」`);
    const dir2 = dirFor(S, 'day1-next');
    await enterDay(page, { S, plan: PAVILION_DAY2, dir: dir2, enter: () => tapButton(page, 'Day', /^下一天 ▶$/) });
    expectNoProblems(problems);
  });

  test('第 4 天：两种淋蜜、牌上没有的、放满出餐台从陶壶端、一趟不接；阿舟拎篮、挥手；学生妹妹穿毛衣；打完是最后一天', async ({ page }) => {
    const problems = watchAll(page);
    const S = PLUS;
    const dir = dirFor(S, 'day4');
    await openTrial(page, S);
    const p: Play = {
      S, plan: PAVILION_DAY4, dir,
      options: {
        trips: [{ card: 'look' }, { card: null }, { card: 'look' }],
        fill: true, probeNotWanted: true, normalUntilMs: 85_000,
        at: [{ ms: 66_000, run: () => pauseThen(page, dir, '30-pause') }],
      },
    };
    const run = await playToEnd(page, p);
    expect(run.trips.length).toBe(3);
    expect(run.trips[1]).toBe('没接');
    for (const tag of ['装船：先东西后牌', '牌上没有的点牌', '出餐台满了拿陶壶', '淋蜜：先蜜罐后糖藕', '淋蜜：先糖藕后蜜罐']) expect(run.tags[tag] ?? 0, `应该用到「${tag}」`).toBeGreaterThan(0);
    expect(run.looks.some((k) => k.startsWith('student_sweater_')), `学生妹妹第二章穿毛衣：${run.looks.join('、')}`).toBe(true);
    expect(run.looks.filter((k) => /^student_(?!sweater_)/.test(k)), '不该又换回第一章的衣服').toEqual([]);
    expect(run.toasts, '第一碟糖藕放到出餐台，说一句它不怕凉').toContain(CH2_HINTS.lotusKeep);
    expect(await findButton(page, 'Day', /^下一天 ▶$/), '第 4 天后面还没做好，没有「下一天」').toBeNull();
    expect(await textsOf(page, 'Day')).toContain('后四天还在做，做好了再来玩');
    await backToTrial(page, p, run);
    expectNoProblems(problems);
  });

  test('热闹（下一步的第 8 天，试玩页上没有，直接打开）：一趟不接、一趟只装一样；中途开轻松模式再关掉；打完再玩一次能重新开门', async ({ page }) => {
    const problems = watchAll(page);
    const S = PLUS;
    const dir = dirFor(S, 'busy');
    await openTrial(page, S);
    const run = await playToEnd(page, {
      S, plan: BUSY, dir, noStory: true,
      enter: () => page.evaluate((day) => {
        type G = { __game: { scene: { getScene(k: string): { scene: { start(k: string, data: object): void } } } } };
        (window as unknown as G).__game.scene.getScene('Trial').scene.start('Day', { day });
      }, BUSY.day),
      options: {
        trips: [{ card: 'look' }, { card: null }, { card: 'look' }, { card: 'look', stopAfter: 1 }],
        fill: true, probeNotWanted: false, normalUntilMs: 20_000,
        at: [
          { ms: 92_000, run: () => pauseThen(page, dir, '31-relaxed-on', setRelaxed(page, true)) },
          { ms: 112_000, run: () => pauseThen(page, dir, '32-relaxed-off', setRelaxed(page, false)) },
        ],
      },
    });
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

  test('前两版试玩的旧存档：设置和升级搬过来，成绩和看过的提示不带；旧网页又存了一次，刷新以后新的成绩还在', async ({ page }) => {
    const problems = watchAll(page);
    const S = PLUS;
    const dir = dirFor(S, 'old-save');
    // 第 1 版的样子：练手的内部编号也是 7，直接带过来的话新的第 2 天会写着 689 文
    const old = {
      version: 3,
      wallet: 1757,
      days: { '7': { bestStars: 3, bestTotal: 689, plays: 2 }, '13': { bestStars: 2, bestTotal: 1068, plays: 1 } },
      settings: { relaxed: true, musicVolume: 0.3, sfxVolume: 0.5 },
      seen: ['tut-7', 'tut-13', 'ch2-boatFirst', 'ch2-boatTwo', 'ch2-pot', 'hint-coolIntro', 'hint-twoItems'],
      owned: ['kettle', 'fire', 'layers', 'dish'],
      off: [],
    };
    // 只放一次：下面刷新页面时不能再盖回去
    await page.addInitScript(({ key, save }) => {
      if (sessionStorage.getItem('__e2eOldSave')) return;
      sessionStorage.setItem('__e2eOldSave', '1');
      localStorage.setItem(key, JSON.stringify(save));
    }, { key: OLD_TRIAL_SAVE, save: old });
    await openTrial(page, S);
    const texts = await checkTrialPage(page, S, join(dir, '00-trial.png'));
    expect(texts.filter((t) => t === '还没玩过').length, '四天都写「还没玩过」').toBe(4);
    expect(await findButton(page, 'Trial', /^带上 ✓$/), '升级还带着').not.toBeNull();
    const save = await readSave(page);
    expect(save.days, '旧成绩清掉').toEqual({});
    expect(save.settings, '设置留着').toEqual(old.settings);
    expect(save.owned, '升级留着').toEqual(old.owned);
    expect(save.seen.filter((id) => old.seen.includes(id)), '看过的提示清掉').toEqual([]);
    // 打过一天，这时候没关的旧网页又往旧名字里存了一次：再打开，不能又从旧的那份搬一遍
    await page.evaluate(({ key, oldKey }) => {
      const s = JSON.parse(localStorage.getItem(key)!);
      s.days['6'] = { bestStars: 1, bestTotal: 300, plays: 1 };
      localStorage.setItem(key, JSON.stringify(s));
      const o = JSON.parse(localStorage.getItem(oldKey)!);
      localStorage.setItem(oldKey, JSON.stringify({ ...o, wallet: 1, owned: [] }));
    }, { key: TRIAL_SAVE, oldKey: OLD_TRIAL_SAVE });
    await page.reload();
    await waitForScene(page, 'Trial');
    const later = await checkTrialPage(page, S, join(dir, '01-trial-reload.png'));
    expect(later, '新的成绩还在').toContain('最好 300 文');
    expect(later.filter((t) => t === '还没玩过').length).toBe(3);
    expect((await readSave(page)).owned, '升级没被旧网页改掉').toEqual(old.owned);
    expectNoProblems(problems);
  });
});

test.describe(SE.name, () => {
  test.use({ viewport: SE.viewport });
  test.setTimeout(NORMAL ? 600_000 : 300_000);

  test('第 2 天，整天开着轻松模式：船一直等着，三趟都装满，没人生气走', async ({ page }) => {
    const problems = watchAll(page);
    const S = SE;
    const dir = dirFor(S, 'day2');
    await openTrial(page, S);
    await checkTrialPage(page, S, join(dir, '00-trial.png'));
    await tapButton(page, 'Trial', /^设置$/);
    await page.waitForTimeout(400);
    await tapButton(page, 'Trial', /^关$/);
    await page.waitForTimeout(200);
    await page.screenshot({ path: join(dir, '00-settings.png') });
    await tapButton(page, 'Trial', /^好了$/);
    await page.waitForTimeout(400);
    const p: Play = {
      S, plan: PAVILION_DAY2, dir,
      options: { trips: [{ card: 0 }, { card: 'look' }, { card: 'look' }], fill: false, probeNotWanted: true, normalUntilMs: 45_000 },
    };
    const run = await playToEnd(page, p);
    expect(run.trips).toEqual(['装满', '装满', '装满']);
    expect(run.last.st.angryCount, '轻松模式没有人生气走').toBe(0);
    expect(run.toasts, '轻松模式里船不会自己开走，不该说「牌上的线缩完，船就开走」').not.toContain(CH2_HINTS.boatDock);
    await backToTrial(page, p, run);
    expectNoProblems(problems);
  });

  test('第 3 天，带上四样升级：中途暂停回试玩页，再进来从头打完；大叔挑着担子来、放下、再挑走；头一趟只装一样', async ({ page }) => {
    const problems = watchAll(page);
    const S = SE;
    const dir = dirFor(S, 'day3');
    await openTrial(page, S);
    await tapButton(page, 'Trial', /^不带$/);
    await page.waitForTimeout(300);
    expect(await findButton(page, 'Trial', /^带上 ✓$/), '升级应该带上了').not.toBeNull();
    await page.screenshot({ path: join(dir, '00-trial-upgrades.png') });
    // 先进去一下，从暂停面板回来
    await enterDay(page, { S, plan: PAVILION_DAY3, dir });
    await page.waitForTimeout(1500);
    await tapButton(page, 'Day', /^暂停$/);
    await page.waitForTimeout(500);
    expect(await findButton(page, 'Day', /地图/), '试玩版的暂停面板上不该有「回到地图」').toBeNull();
    await tapButton(page, 'Day', /^回到试玩页$/);
    await waitForScene(page, 'Trial');
    await settle(page, 'Trial');
    const p: Play = {
      // 小对话刚才看过了，第二次进来直接是目标单
      S, plan: PAVILION_DAY3, dir, noStory: true,
      options: {
        // 正常速度要过了头一趟船靠岸（约 71 秒）：×4 的话前面几句船的提示还没说完，船就走了
        trips: [{ card: 'look', stopAfter: 1 }, { card: 'look' }, { card: 'look' }], fill: false, probeNotWanted: false, normalUntilMs: 80_000,
        at: [{ ms: 1_500, run: () => pauseThen(page, dir, '30-pause-porter') }],
      },
    };
    const run = await playToEnd(page, p);
    expect(run.last.layers, '带了双层蒸笼').toBe(2);
    expect(run.trips.length).toBe(3);
    expect(run.trips[0]).toBe('装了 1 样');
    expect(run.looks, '大叔在路上挑着担子').toContain('porter_carry');
    expect(run.looks.some((k) => k.startsWith('porter_sit_')), '坐下来就不挑了').toBe(true);
    expect(run.toasts, '头一位大叔要两份一样的').toContain(CH2_HINTS.twoSame);
    expect(run.toasts, '头一趟船靠岸时没装满，要说牌上的线').toContain(CH2_HINTS.boatDock);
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
  const b = await findButton(page, 'Trial', /^第 1 天$/);
  expect(b).not.toBeNull();
  await tapGame(page, b!.x, b!.y);
  await waitForScene(page, 'Day');
  expectNoProblems(problems);
});
