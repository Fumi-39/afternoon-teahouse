// 第二章里营业以外的画面：从老街的地图走过去、开头的剧情、地图（八枚印章一天一天开、三枚剧情印章、颜色晕开）、日卡、小铺三页、
// 图鉴、设置、两章的地图来回换、开着面板转屏。共用的在 ch2Play.ts；单独跑：node tools/pw.mjs test --project=ch2 e2e/ch2map.spec.ts（先 npm run build）
import { join } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { CHAPTERS } from '../src/data/chapters';
import { CH2_DEX } from '../src/data/ch2/dex';
import { BACK_TO_OLD_STREET, GO_TO_PAVILION, MAP2_DAYS, MAP2_INTRO, MAP2_STORIES, PAVILION_NEWS, STORY_AGAIN, STORY_FIRST } from '../src/data/ch2/map';
import { PAVILION_DAYS, PAVILION_LABELS, chapterDay } from '../src/data/ch2/pavilionDays';
import { CARRIED, OLD_SHOP_NOTE, PAVILION_SHOP, PAVILION_SHOP_WORDS as WORDS, SHOP2_INTRO } from '../src/data/ch2/shop';
import { SHOP } from '../src/data/shop';
import {
  CH2_DAYS, PLUS, QUIET, SE, ch2Save, closeCard, continueGame, dirFor, expectNoInnerNumbers, goToOldStreet, goToPavilion, mapTakesTaps, missingArt, openCh2, pinsOn, playStory, readSave,
  reopenCh2, scored, settleMap, shotMap, starsOn, tapPin, textsOf, upTo, waitMap, waitNote, watchAll, type Ch2Save, type Screen,
} from './ch2Play';
import { cardTexts, findInCard, mapPins } from './dayBot';
import { expectNoProblems, findButton, openGame, tapButton, tapGame, waitForScene } from './helpers';
import { layoutProblems, measure, settle, tapTopButton, topButton, waitCover, waitTopButton } from './screensUtil';

// 一份里的几条同时跑（--workers=2）：各开各的浏览器，存档不串
test.describe.configure({ mode: 'parallel' });

const labels = async (page: Page): Promise<string[]> => (await pinsOn(page)).map((p) => p.label).sort();
const EIGHT = ['1', '2', '3', '4', '5', '6', '7', '8'];
/** 第一章刚打完、看过结尾，还没去过河边 */
const NEVER_BEEN = ['map-intro', 'ending-5'];

/**
 * SE 上老街第 5 天和「结尾」两枚印章，能点的方框在画出来的圆外面叠着一小条（约 7×51 设计单位）：第一章就有的，
 * screens.spec.ts 里有一条专门盯着。只放过这两枚、这么小的
 */
const oldSeSeals = (problem: string): boolean => {
  const m = /^能点的「5」 和 能点的「结尾」 叠在一起（([\d.]+)×([\d.]+) /.exec(problem);
  return m !== null && Number(m[1]) <= 12 && Number(m[2]) <= 60;
};

/** 地图里要停住的两个钟，和测试要看的几样 */
interface HeldMap {
  since: number;
  leaving: boolean;
  time: { paused: boolean };
  events: { once(e: string, f: () => void): void };
  hintBar?: { active: boolean; name: string; list: { type: string; text?: string }[] };
}

/** 等一张说明出来，看写的是不是这一句，点「好的」 */
async function readNote(page: Page, say: string): Promise<void> {
  await waitNote(page);
  expect((await textsOf(page, 'Map')).map((t) => t.replace(/\n/g, ''))).toContain(say);
  await tapTopButton(page, 'Map', /^好的$/);
  await waitTopButton(page, 'Map', /^好的$/, false);
}

/** 过一会儿也没有说明弹出来（该弹的话，进来 0.45 秒就弹了） */
async function noNote(page: Page): Promise<void> {
  await page.waitForTimeout(1200);
  expect(await findButton(page, 'Map', /^好的$/), '说过的话不该再说').toBeNull();
}

/** 点小铺（图鉴）一张卡片上的按钮；卡片上的字变了才算点到 */
async function tapCard(page: Page, name: string, label: RegExp): Promise<void> {
  // 买下、收起来以后的 350 毫秒按钮不接（防连点）
  await page.waitForTimeout(450);
  const before = (await cardTexts(page, 'Map', name))?.join();
  const at = await findInCard(page, 'Map', name, label);
  expect(at, `「${name}」的卡片上没有「${label}」`).not.toBeNull();
  await tapGame(page, at!.x, at!.y);
  await expect.poll(async () => (await cardTexts(page, 'Map', name))?.join(), { message: `点了「${name}」的「${label}」没反应` }).not.toBe(before);
}

/** 小铺三页各截一张 */
async function threeTabs(page: Page, S: Screen, dir: string, name: string): Promise<void> {
  for (const [i, tab] of ['升级', '装修', '老四样'].entries()) {
    await waitTopButton(page, 'Map', new RegExp(`^${tab}$`));
    await tapTopButton(page, 'Map', new RegExp(`^${tab}$`));
    await page.waitForTimeout(200);
    const texts = await shotMap(page, S, join(dir, `${name}-${i + 1}.png`));
    expect(texts, `${tab}页最下面那句话`).toContain(OLD_SHOP_NOTE);
  }
}

/** 点开一天的印章，看日卡上写的一个字不差：第几天、说明、最好成绩（没玩过的写「还没玩过」）、三档目标；再关上 */
async function checkDayCard(page: Page, S: Screen, path: string, day: number, rec?: Ch2Save['days'][string]): Promise<void> {
  const { short, title } = PAVILION_LABELS[day];
  const [one, two, three] = PAVILION_DAYS[day].targets;
  await tapPin(page, String(chapterDay(day)));
  await shotMap(page, S, path);
  const heading = `${short}「${title}」`;
  const stars = rec?.bestStars ?? 0;
  expect((await cardTexts(page, 'Map', heading))?.sort(), `${short}的日卡`).toEqual([
    heading, MAP2_DAYS[day].note, '★'.repeat(stars) + '☆'.repeat(3 - stars), rec ? `最好的一次赚了 ${rec.bestTotal} 文` : '还没玩过',
    `目标　一星 ${one} 文　二星 ${two} 文　三星 ${three} 文`, '关上', '开门营业 ▶',
  ].sort());
  await closeCard(page);
}

/** 马上截一张，不等停稳、不量排版（小字、晕到一半这些会过去的）。调试才有的按钮和红十字藏起来，不然正好盖住那行小字 */
async function snap(page: Page, path: string): Promise<void> {
  const debug = (on: boolean) => page.evaluate((v) => {
    type Obj = { depth: number; setVisible(v: boolean): void };
    const { list } = (window as unknown as { __game: { scene: { getScene(k: string): { children: { list: Obj[] } } } } }).__game.scene.getScene('Map').children;
    for (const o of list) if (o.depth === 69 || o.depth === 70) o.setVisible(v);
  }, on);
  await debug(false);
  await page.waitForTimeout(60);
  await page.screenshot({ path });
  await debug(true);
}

/** 点一枚灰的、带锁的印章：上面出一行小字说怎么才开，日卡不弹 */
async function tapLocked(page: Page, no: string, say: string): Promise<void> {
  const pin = (await pinsOn(page)).find((p) => p.label === no);
  expect(pin, `地图上没有「${no}」的印章`).toBeTruthy();
  // 上一枚的小字要两秒才淡掉，常常说的是同一句：先记下它，等的是新出来的那一行
  await page.evaluate(() => {
    const { hintBar } = (window as unknown as { __game: { scene: { getScene(k: string): HeldMap } } }).__game.scene.getScene('Map');
    if (hintBar) hintBar.name = 'old';
  });
  await tapGame(page, (pin!.game.l + pin!.game.r) / 2, (pin!.game.t + pin!.game.b) / 2);
  await expect.poll(() => page.evaluate(() => {
    const { hintBar } = (window as unknown as { __game: { scene: { getScene(k: string): HeldMap } } }).__game.scene.getScene('Map');
    return hintBar?.active && hintBar.name !== 'old' ? hintBar.list.find((o) => o.type === 'Text')?.text ?? '' : '';
  }), { message: `点了灰的「${no}」，该说怎么才开` }).toBe(say);
  expect((await textsOf(page, 'Map')).filter((t) => /拿到一颗星/.test(t)), '小字只留一行').toEqual([say]);
  await page.waitForTimeout(300);
  expect((await measure(page, 'Map')).coverTop, `第 ${no} 天还没开，不该弹出日卡`).toBe(-1);
}

/** 哪几枚印章是灰的、带锁的 */
const lockedPins = async (page: Page): Promise<string[]> => (await mapPins(page)).filter((p) => p.locked).map((p) => p.label).sort();

/** 去河边的牌子上有没有「新」字（「图鉴」「小铺」上也会有，只看牌子上的） */
async function newOnSign(page: Page): Promise<boolean> {
  const m = await measure(page, 'Map');
  const sign = topButton(m, GO_TO_PAVILION);
  expect(sign, '老街的地图上应该有去河边的牌子').not.toBeNull();
  const { l, t, r, b } = sign!.game;
  return m.items.some(({ kind, label, game }) => {
    const x = (game.l + game.r) / 2;
    const y = (game.t + game.b) / 2;
    return kind === 'text' && label === '新' && x > l && x < r && y > t && y < b;
  });
}

/**
 * 下一次进地图时，地图一建好就把「多久以后接点击」「多久以后弹说明」两个钟都停住，点完再 releaseMap 放开：
 * 电脑忙的时候 0.75 秒一下就过了，多点的那一下就不是在这中间点的了
 */
const freezeNextMap = (page: Page): Promise<void> => page.evaluate(() => {
  const map = (window as unknown as { __game: { scene: { getScene(k: string): HeldMap } } }).__game.scene.getScene('Map');
  map.events.once('create', () => {
    map.since = Infinity;
    map.time.paused = true;
  });
});
const releaseMap = (page: Page): Promise<void> => page.evaluate(() => {
  const map = (window as unknown as { __game: { scene: { getScene(k: string): HeldMap } } }).__game.scene.getScene('Map');
  map.since = performance.now();
  map.time.paused = false;
});
const mapLeaving = (page: Page): Promise<boolean> =>
  page.evaluate(() => (window as unknown as { __game: { scene: { getScene(k: string): HeldMap } } }).__game.scene.getScene('Map').leaving);

test.describe(PLUS.name, () => {
  test.use({ viewport: PLUS.viewport });
  test.setTimeout(240_000);

  test('第一次来：老街的牌子 → 开头的剧情 → 地图，说一句怎么用；只有第 1 天开着；图鉴、小铺、设置；回老街、回门口、关掉再来都不重放', async ({ page }) => {
    const problems = watchAll(page);
    const S = PLUS;
    const dir = dirFor(S, 'map-first');
    await openGame(page, { debug: true, standalone: true, insets: S.insets, save: ch2Save({ wallet: 1288, seen: NEVER_BEEN }) });
    await continueGame(page);
    await waitMap(page, 1);
    await readNote(page, PAVILION_NEWS.say);
    expect(await shotMap(page, S, join(dir, '00-old-street.png'))).toEqual(expect.arrayContaining([CHAPTERS[1].name, '钱包里有 1288 文']));
    expect(await newOnSign(page), '还没去过，牌子上有「新」字').toBe(true);
    await goToPavilion(page);
    await playStory(page, 'c2-open', dir);
    await readNote(page, MAP2_INTRO.say);
    const texts = await shotMap(page, S, join(dir, '01-map.png'));
    expect(texts).toEqual(expect.arrayContaining([CHAPTERS[2].name, '钱包里有 1288 文']));
    expect(await labels(page), '八天，加看过的「开头」').toEqual([...EIGHT, '开头'].sort());
    expect(await lockedPins(page), '只有第 1 天开着').toEqual(EIGHT.slice(1));
    expect(await starsOn(page, 1), '第 1 天还没有星').toBe(0);
    await tapLocked(page, '2', '第 1 天拿到一颗星，这一天就开了');
    await snap(page, join(dir, '02-locked-2.png'));
    for (const no of EIGHT.slice(2)) await tapLocked(page, no, '一天一天往下玩：先在第 1 天拿到一颗星');
    await snap(page, join(dir, '02-locked-8.png'));
    await checkDayCard(page, S, join(dir, '02-card-1.png'), 6);
    // 剧情印章：先是小卡，「关上」不放，「再看一遍」才放；放完又回到这张地图
    await tapPin(page, '开头');
    const opening = await shotMap(page, S, join(dir, '03-card-open.png'));
    expect(opening).toEqual(expect.arrayContaining([MAP2_STORIES[0].label, STORY_AGAIN]));
    await closeCard(page);
    await tapPin(page, '开头');
    await settleMap(page);
    await tapTopButton(page, 'Map', STORY_AGAIN);
    await waitForScene(page, 'Story');
    await expect.poll(async () => (await findButton(page, 'Story', /^跳过$/)) !== null).toBe(true);
    await page.waitForTimeout(800);
    await tapTopButton(page, 'Story', /^跳过$/);
    await waitTopButton(page, 'Story', /^接着看$/);
    await settle(page, 'Story');
    await page.screenshot({ path: join(dir, '04-skip.png') });
    await tapTopButton(page, 'Story', /^跳过$/);
    await waitMap(page, 2);
    await settleMap(page);
    // 图鉴：只有第二章的四样，都还没开
    await tapButton(page, 'Map', /^图鉴$/);
    expect(await shotMap(page, S, join(dir, '05-dex.png'))).toContain(`收集了 0 / ${CH2_DEX.length} 样`);
    await closeCard(page);
    // 小铺：第一次说一句；新的七样都还没上架，写章内的第几天；老四样都上架了，买得起
    await tapButton(page, 'Map', /^小铺$/);
    await readNote(page, SHOP2_INTRO.say);
    await threeTabs(page, S, dir, '06-shop');
    for (const [tab, kind] of [['升级', 'upgrade'], ['装修', 'decor']] as const) {
      await tapTopButton(page, 'Map', new RegExp(`^${tab}$`));
      for (const it of PAVILION_SHOP.filter((x) => x.kind === kind)) {
        const card = (await cardTexts(page, 'Map', it.name))?.map((t) => t.replace(/\n/g, ''));
        expect(card, `「${it.name}」还没上架`).toContain(`过了第 ${chapterDay(it.afterDay)} 天上架`);
      }
    }
    await tapTopButton(page, 'Map', /^老四样$/);
    expect((await textsOf(page, 'Map')).filter((t) => t === '买下').length, '老四样都能买').toBe(CARRIED.length);
    const old = SHOP.filter((it) => CARRIED.includes(it.id));
    for (const it of old) await tapCard(page, it.name, /^买下$/);
    expect((await textsOf(page, 'Map')).filter((t) => t === '✓ 已经用上了').length).toBe(CARRIED.length);
    await shotMap(page, S, join(dir, '06-shop-bought.png'));
    const left = 1288 - old.reduce((n, it) => n + it.price, 0);
    const save = await readSave(page);
    expect(save.owned.sort()).toEqual([...CARRIED].sort());
    expect(save.wallet).toBe(left);
    await closeCard(page);
    await page.waitForTimeout(500);
    expect(await textsOf(page, 'Map')).toContain(`钱包里有 ${left} 文`);
    await tapButton(page, 'Map', /^设置$/);
    await shotMap(page, S, join(dir, '07-settings.png'));
    await tapTopButton(page, 'Map', /^好了$/);
    await waitCover(page, 'Map', false);
    // 回老街：去过了，牌子上没有「新」字；老街的小铺里那四样也用上了。再点牌子直接回来，不重放开头
    await goToOldStreet(page);
    expect(await shotMap(page, S, join(dir, '08-old-street-again.png'))).toEqual(expect.arrayContaining([CHAPTERS[1].name, `钱包里有 ${left} 文`]));
    expect(await newOnSign(page), '去过了，牌子上不该再有「新」字').toBe(false);
    await noNote(page);
    await tapButton(page, 'Map', /^小铺$/);
    await settleMap(page);
    await tapTopButton(page, 'Map', /^升级$/);
    for (const it of old) expect(await cardTexts(page, 'Map', it.name), `老街的小铺里「${it.name}」`).toContain('✓ 已经用上了');
    await closeCard(page);
    await goToPavilion(page);
    await noNote(page);
    // 回到门口：「继续营业」直接回第二章的地图，不重放开头，也不再说怎么用
    await settleMap(page);
    await tapButton(page, 'Map', /^回到门口$/);
    await continueGame(page);
    await waitMap(page, 2);
    await noNote(page);
    // 关掉再打开也一样
    await reopenCh2(page);
    await noNote(page);
    expect(await lockedPins(page)).toEqual(EIGHT.slice(1));
    expectNoProblems(problems);
  });

  test('过了第 1～3 天：第 4 天开着，第 5～8 天锁着；「纸条」「结尾」还没有', async ({ page }) => {
    const problems = watchAll(page);
    const S = PLUS;
    const dir = dirFor(S, 'map-unlock');
    await openCh2(page, S, ch2Save({ wallet: 900, days: upTo(9) }));
    await shotMap(page, S, join(dir, '01-map.png'));
    expect(await labels(page)).toEqual([...EIGHT, '开头'].sort());
    expect(await lockedPins(page)).toEqual(['5', '6', '7', '8']);
    for (const no of [1, 2, 3]) expect(await starsOn(page, no), `第 ${no} 天的星`).toBe(2);
    expect(await starsOn(page, 4), '第 4 天开着，还没有星').toBe(0);
    await checkDayCard(page, S, join(dir, '02-card-4.png'), 9);
    await tapLocked(page, '5', '第 4 天拿到一颗星，这一天就开了');
    await snap(page, join(dir, '03-locked-5.png'));
    for (const no of ['6', '7', '8']) await tapLocked(page, no, '一天一天往下玩：先在第 4 天拿到一颗星');
    expectNoProblems(problems);
  });

  test('八天都过了：八张日卡各写自己的说明、成绩、三档目标', async ({ page }) => {
    const problems = watchAll(page);
    const S = PLUS;
    const dir = dirFor(S, 'map-cards');
    // 每一天的星和钱都不一样，写错了哪一天的就看得出来
    const days = Object.fromEntries(CH2_DAYS.map((d) => [d, { bestStars: 1 + (d % 3), bestTotal: 100 * d + d, plays: d }]));
    await openCh2(page, S, ch2Save({ days, seen: [...QUIET, 'c2-note', 'c2-end'] }));
    await settleMap(page);
    expect(await lockedPins(page), '八天都开着').toEqual([]);
    for (const day of CH2_DAYS) {
      const no = chapterDay(day);
      expect(await starsOn(page, no), `第 ${no} 天印章上的星`).toBe(days[day].bestStars);
      await checkDayCard(page, S, join(dir, `card-${no}.png`), day, days[day]);
    }
    expectNoProblems(problems);
  });

  test('刚过了第 1、2 天：两块颜色慢慢晕开，说一句「添了颜色」；晕到一半转屏接着晕；再来不重晕', async ({ page }) => {
    const problems = watchAll(page);
    const S = PLUS;
    const dir = dirFor(S, 'map-bloom');
    await openCh2(page, S, ch2Save({ days: scored([6, 7], 1, 400), seen: [...NEVER_BEEN, 'c2-open', 'map2-intro', 'shop2-intro'] }));
    const painting = () => page.evaluate(() => {
      const g = (window as unknown as { __game: { scene: { getScene(k: string): { children: { list: { texture?: { key: string } }[] } } } } }).__game;
      return g.scene.getScene('Map').children.list.some((o) => o.texture?.key === 'map2_fresh');
    });
    await expect.poll(painting, { intervals: [50], message: '应该有颜色正在晕开' }).toBe(true);
    await page.waitForTimeout(900);
    await snap(page, join(dir, '01-half.png'));
    await page.setViewportSize({ width: 844, height: 390 });
    await page.waitForTimeout(400);
    await page.setViewportSize(S.viewport);
    await readNote(page, '咦，画上添了颜色！');
    await shotMap(page, S, join(dir, '02-done.png'));
    expect((await readSave(page)).seen).toEqual(expect.arrayContaining(['map2-painted-6', 'map2-painted-7', 'map2-first']));
    await reopenCh2(page);
    await page.waitForTimeout(1500);
    expect(await painting(), '晕过的不再晕').toBe(false);
    expect(await findButton(page, 'Map', /^好的$/)).toBeNull();
    expectNoProblems(problems);
  });

  test('八天都过了、有钱：三枚剧情印章；买下、收起来、让阿舟歇着；开着每一种面板转屏，还在；图鉴四样', async ({ page }) => {
    const problems = watchAll(page);
    const S = PLUS;
    const dir = dirFor(S, 'map-full');
    // 篮底的纸条还没看过：小卡上写「去看看」，不是「再看一遍」
    await openCh2(page, S, ch2Save({ wallet: 8000, days: scored(CH2_DAYS, 3, 1200), seen: [...QUIET, 'story-13', 'c2-end'] }));
    await shotMap(page, S, join(dir, '01-map.png'));
    expect(await labels(page)).toEqual([...EIGHT, '开头', '纸条', '结尾'].sort());
    for (const no of EIGHT) expect(await starsOn(page, Number(no)), `第 ${no} 天三颗星`).toBe(3);
    for (const s of MAP2_STORIES) {
      await tapPin(page, s.seal);
      const card = await shotMap(page, S, join(dir, `02-card-${s.id}.png`));
      expect(card).toEqual(expect.arrayContaining([s.label, s.id === 'c2-note' ? STORY_FIRST : STORY_AGAIN]));
      await closeCard(page);
    }

    await tapButton(page, 'Map', /^小铺$/);
    await threeTabs(page, S, dir, '03-shop');
    await tapTopButton(page, 'Map', /^升级$/);
    await tapCard(page, '阿舟看火', /^买下$/);
    expect(await cardTexts(page, 'Map', '阿舟看火')).toEqual(expect.arrayContaining([WORDS.helperOn, WORDS.helperStop]));
    await tapCard(page, '阿舟看火', new RegExp(`^${WORDS.helperStop}$`));
    expect(await cardTexts(page, 'Map', '阿舟看火')).toEqual(expect.arrayContaining([WORDS.helperOff, WORDS.helperStart]));
    expect((await readSave(page)).off).toEqual(['helper']);
    await tapCard(page, '阿舟看火', new RegExp(`^${WORDS.helperStart}$`));
    await tapCard(page, '好炭', /^买下$/);
    await tapTopButton(page, 'Map', /^装修$/);
    await tapCard(page, '蓝花布帘', /^买下$/);
    expect(await cardTexts(page, 'Map', '蓝花布帘'), '茶亭的装修不写「摆在店里」').toContain(WORDS.decorOn);
    await tapCard(page, '蓝花布帘', /^收起来$/);
    const cost = ['helper', 'charcoal', 'curtain'].reduce((n, id) => n + PAVILION_SHOP.find((it) => it.id === id)!.price, 0);
    let save = await readSave(page);
    expect(save.wallet).toBe(8000 - cost);
    expect(save.off).toEqual(['curtain']);
    await shotMap(page, S, join(dir, '04-shop-bought.png'));
    // 开着小铺转屏：还开着、还在这一页
    await page.setViewportSize({ width: 844, height: 390 });
    await settleMap(page);
    expect(await cardTexts(page, 'Map', '蓝花布帘'), '转屏以后小铺还在装修那一页').toContain('收起来了');
    await page.setViewportSize(S.viewport);
    await settleMap(page);
    await closeCard(page);
    await page.waitForTimeout(500);
    expect(await textsOf(page, 'Map')).toContain(`钱包里有 ${8000 - cost} 文`);

    await tapButton(page, 'Map', /^图鉴$/);
    await settleMap(page);
    expect(await textsOf(page, 'Map')).toContain(`收集了 ${CH2_DEX.length} / ${CH2_DEX.length} 样`);
    for (const [i, e] of CH2_DEX.entries()) {
      const at = await findInCard(page, 'Map', e.name, null);
      expect(at, `图鉴里没有「${e.name}」`).not.toBeNull();
      await tapGame(page, at!.x, at!.y);
      await page.waitForTimeout(200);
      await shotMap(page, S, join(dir, `05-dex-${i + 1}.png`));
    }
    await page.setViewportSize({ width: 844, height: 390 });
    await settleMap(page);
    expect(await textsOf(page, 'Map'), '转屏以后图鉴还开着').toContain(`收集了 ${CH2_DEX.length} / ${CH2_DEX.length} 样`);
    await page.setViewportSize(S.viewport);
    await settleMap(page);
    await closeCard(page);
    await page.waitForTimeout(500);

    // 日卡、剧情小卡、设置也一样
    for (const [open, mark] of [
      [() => tapPin(page, '8'), `${PAVILION_LABELS[13].short}「${PAVILION_LABELS[13].title}」`],
      [() => tapPin(page, '结尾'), MAP2_STORIES[2].label!],
      [() => tapButton(page, 'Map', /^设置$/), '轻松模式'],
    ] as [() => Promise<void>, string][]) {
      await settleMap(page);
      await open();
      await page.setViewportSize({ width: 844, height: 390 });
      await settleMap(page);
      expect(await textsOf(page, 'Map'), `转屏以后「${mark}」还开着`).toContain(mark);
      await page.setViewportSize(S.viewport);
      await settleMap(page);
      await tapTopButton(page, 'Map', /^(关上|好了)$/);
      await waitCover(page, 'Map', false);
    }
    // 从印章看「纸条」：放完回到这张地图
    await tapPin(page, '纸条');
    await settleMap(page);
    await tapTopButton(page, 'Map', STORY_FIRST);
    await playStory(page, 'c2-note', dir);
    save = await readSave(page);
    expect(save.seen).toContain('c2-note');
    expectNoProblems(problems);
  });

  test('开头说完多点的那一下，不会点开小铺，说明照样出来；存档里别的都没动', async ({ page }) => {
    const problems = watchAll(page);
    const S = PLUS;
    const before = ch2Save({
      wallet: 3210, settings: { relaxed: false, musicVolume: 0.4, sfxVolume: 0.9 }, seen: [...NEVER_BEEN, PAVILION_NEWS.seen], owned: [...CARRIED, 'lanterns'], off: ['lanterns'],
    });
    await openCh2(page, S, before);
    // 一下一下点着看的人，说完最后一句多点的那一下：地图上那个地方正好是「小铺」
    await freezeNextMap(page);
    await playStory(page, 'c2-open', dirFor(S, 'map-guard'));
    const shop = await findButton(page, 'Map', /^小铺$/);
    expect(await mapTakesTaps(page), '刚到地图，还不接点击').toBe(false);
    await tapGame(page, shop!.x, shop!.y);
    await page.waitForTimeout(400);
    await waitCover(page, 'Map', false);
    expect(await textsOf(page, 'Map'), '小铺没有被点开').not.toContain(OLD_SHOP_NOTE);
    await releaseMap(page);
    await readNote(page, MAP2_INTRO.say);
    // 放开以后小铺照样点得开（第一次打开说一句）
    await settleMap(page);
    await tapButton(page, 'Map', /^小铺$/);
    await readNote(page, SHOP2_INTRO.say);
    expect(await readSave(page), '钱、成绩、买的东西、设置都和来以前一样，只多了三笔「看过了」').toEqual({
      ...before, seen: [...before.seen, 'c2-open', MAP2_INTRO.seen, SHOP2_INTRO.seen],
    });
    expectNoProblems(problems);
  });

  test('两章的牌子在同一个地方：连点两下，多点的那一下不会又换回去', async ({ page }) => {
    const problems = watchAll(page);
    const S = PLUS;
    await openCh2(page, S, ch2Save({ wallet: 900, days: upTo(8) }));
    for (const [to, sign, back] of [[1, BACK_TO_OLD_STREET, GO_TO_PAVILION], [2, GO_TO_PAVILION, BACK_TO_OLD_STREET]] as const) {
      await settleMap(page);
      const at = topButton(await measure(page, 'Map'), sign)!.game;
      const x = (at.l + at.r) / 2;
      const y = (at.t + at.b) / 2;
      await freezeNextMap(page);
      await tapGame(page, x, y);
      await waitMap(page, to);
      const there = topButton(await measure(page, 'Map'), back);
      expect(there, `第 ${to} 章的地图上应该有「${back}」`).not.toBeNull();
      const { l, t, r, b } = there!.game;
      expect(x > l && x < r && y > t && y < b, '两块牌子在同一个地方，第二下正好点在上面').toBe(true);
      expect(await mapTakesTaps(page), '刚换过来，还不接点击').toBe(false);
      await tapGame(page, x, y);
      await page.waitForTimeout(400);
      expect(await mapLeaving(page), `点「${sign}」多点的那一下，又换回去了`).toBe(false);
      await waitMap(page, to);
      await releaseMap(page);
    }
    // 放开以后牌子照样能点
    await goToOldStreet(page);
    expectNoProblems(problems);
  });
});

test.describe(SE.name, () => {
  test.use({ viewport: SE.viewport });
  test.setTimeout(180_000);

  test('地图、日卡、小铺三页、图鉴、设置、开头的剧情、老街地图上的牌子，小屏上都排得下', async ({ page }) => {
    const problems = watchAll(page);
    const S = SE;
    const dir = dirFor(S, 'map');
    await openCh2(page, S, ch2Save({ wallet: 98765, days: scored(CH2_DAYS, 3, 1200), seen: [...QUIET, 'story-13', 'c2-note', 'c2-end'] }));
    expectNoInnerNumbers(await shotMap(page, S, join(dir, '01-map.png')), '地图');
    expect(await labels(page)).toEqual([...EIGHT, '开头', '纸条', '结尾'].sort());
    for (const no of ['1', '8', '结尾']) {
      await tapPin(page, no);
      await shotMap(page, S, join(dir, `02-card-${no === '结尾' ? 'end' : no}.png`));
      await closeCard(page);
    }
    await tapButton(page, 'Map', /^小铺$/);
    await threeTabs(page, S, dir, '03-shop');
    await closeCard(page);
    await tapButton(page, 'Map', /^图鉴$/);
    await shotMap(page, S, join(dir, '04-dex.png'));
    await closeCard(page);
    await tapButton(page, 'Map', /^设置$/);
    await shotMap(page, S, join(dir, '05-settings.png'));
    await tapTopButton(page, 'Map', /^好了$/);
    await waitCover(page, 'Map', false);
    await tapPin(page, '开头');
    await settleMap(page);
    await tapTopButton(page, 'Map', STORY_AGAIN);
    await playStory(page, 'c2-open', dir);
    await goToOldStreet(page);
    const street = await settleMap(page);
    await snap(page, join(dir, '06-old-street.png'));
    expect(layoutProblems(street, S.insets).filter((p) => !oldSeSeals(p)), '老街地图的排版').toEqual([]);
    expect(await missingArt(page, 'Map'), '老街地图上缺图').toBe(0);
    expect(await newOnSign(page), '去过了，牌子上没有「新」字').toBe(false);
    expectNoProblems(problems);
  });
});
