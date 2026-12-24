// 第二章试玩版里营业以外的画面：开头的剧情、地图（八枚印章、三枚剧情印章、颜色晕开）、日卡、小铺三页、图鉴、设置、
// 「四样升级：带上 / 不带」、开着面板转屏、几种旧存档。共用的在 ch2Play.ts；怎么跑见 ch2trial.spec.ts
import { join } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { CH2_DEX } from '../src/data/ch2/dex';
import { MAP2_DAYS, MAP2_INTRO, MAP2_STORIES, STORY_AGAIN, STORY_FIRST } from '../src/data/ch2/map';
import { PAVILION_DAYS, PAVILION_LABELS } from '../src/data/ch2/pavilionDays';
import { CARRIED, OLD_SHOP_NOTE, PAVILION_SHOP, PAVILION_SHOP_WORDS as WORDS, SHOP2_INTRO } from '../src/data/ch2/shop';
import { TRIAL_ROUND } from '../src/data/ch2/trialDays';
import {
  CH2_DAYS, PLUS, QUIET, SE, TRIAL3_SAVE, closeCard, dirFor, expectNoInnerNumbers, mapTakesTaps, openTrial, pinsOn, playStory, readSave, scored, settleMap, shotMap, starsOn, tapPin,
  textsOf, trialSave, waitNote, watchAll, type Screen,
} from './ch2Play';
import { cardTexts, findInCard } from './dayBot';
import { expectNoProblems, findButton, tapButton, tapGame, waitForScene } from './helpers';
import { settle, tapTopButton, waitCover, waitTopButton } from './screensUtil';

// 一份里的几条同时跑（--workers=2）：各开各的浏览器，存档不串
test.describe.configure({ mode: 'parallel' });

const labels = async (page: Page): Promise<string[]> => (await pinsOn(page)).map((p) => p.label).sort();
const EIGHT = ['1', '2', '3', '4', '5', '6', '7', '8'];

/** 地图里要停住的两个钟 */
interface HeldMap { since: number; time: { paused: boolean }; events: { once(e: string, f: () => void): void } }

/** 等一张说明出来，看写的是不是这一句，点「好的」 */
async function readNote(page: Page, say: string): Promise<void> {
  await waitNote(page);
  expect((await textsOf(page, 'Map')).map((t) => t.replace(/\n/g, ''))).toContain(say);
  await tapTopButton(page, 'Map', /^好的$/);
  await waitTopButton(page, 'Map', /^好的$/, false);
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

test.describe(PLUS.name, () => {
  test.use({ viewport: PLUS.viewport });
  test.setTimeout(240_000);

  test('第一次来：开头的剧情放完到地图，说一句怎么用；八枚印章都开着，日卡写对；图鉴、小铺、设置都打得开；半路关掉再来不重放', async ({ page }) => {
    const problems = watchAll(page);
    const S = PLUS;
    const dir = dirFor(S, 'map-first');
    await openTrial(page, S, { to: 'Story' });
    await playStory(page, 'c2-open', dir);
    await readNote(page, MAP2_INTRO.say);
    const texts = await shotMap(page, S, join(dir, '01-map.png'));
    expect(texts).toEqual(expect.arrayContaining([`试玩第 ${TRIAL_ROUND} 版`, WORDS.trialWithout, '钱包里有 0 文']));
    expect(await findButton(page, 'Map', /回到门口/), '试玩版没有标题画面，回不去').toBeNull();
    expect(await labels(page), '八天，加看过的「开头」').toEqual([...EIGHT, '开头'].sort());
    for (const day of CH2_DAYS) {
      const { short, title } = PAVILION_LABELS[day];
      const [one, two, three] = PAVILION_DAYS[day].targets;
      await tapPin(page, short.replace(/\D/g, ''));
      const card = await shotMap(page, S, join(dir, `02-card-${short.replace(/\D/g, '')}.png`));
      expect(card).toEqual(expect.arrayContaining([`${short}「${title}」`, MAP2_DAYS[day].note, '还没玩过', `目标　一星 ${one} 文　二星 ${two} 文　三星 ${three} 文`]));
      await closeCard(page);
    }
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
    await waitForScene(page, 'Map');
    await settleMap(page);
    // 图鉴：只有第二章的四样，都还没开
    await tapButton(page, 'Map', /^图鉴$/);
    expect(await shotMap(page, S, join(dir, '05-dex.png'))).toContain(`收集了 0 / ${CH2_DEX.length} 样`);
    await closeCard(page);
    // 小铺：第一次说一句；老四样写「这次没带来」，不写第几天上架
    await tapButton(page, 'Map', /^小铺$/);
    await readNote(page, SHOP2_INTRO.say);
    await threeTabs(page, S, dir, '06-shop');
    expect((await textsOf(page, 'Map')).filter((t) => t === WORDS.oldLocked).length).toBe(CARRIED.length);
    await closeCard(page);
    // 「不带」→「带上」：小铺里跟着变；再点一次又放下
    await tapButton(page, 'Map', WORDS.trialWithout);
    await expect.poll(() => textsOf(page, 'Map')).toContain(WORDS.trialWith);
    expect((await readSave(page)).owned.sort()).toEqual([...CARRIED].sort());
    await page.waitForTimeout(500);
    await tapButton(page, 'Map', /^小铺$/);
    await settleMap(page);
    await tapTopButton(page, 'Map', /^老四样$/);
    expect((await textsOf(page, 'Map')).filter((t) => t === '✓ 已经用上了').length).toBe(CARRIED.length);
    await closeCard(page);
    await tapButton(page, 'Map', WORDS.trialWith);
    await expect.poll(() => textsOf(page, 'Map')).toContain(WORDS.trialWithout);
    expect((await readSave(page)).owned).toEqual([]);
    await page.waitForTimeout(500);
    await tapButton(page, 'Map', /^设置$/);
    await shotMap(page, S, join(dir, '07-settings.png'));
    await tapTopButton(page, 'Map', /^好了$/);
    await waitCover(page, 'Map', false);
    // 看过开头了：再打开直接是地图，也不再说怎么用
    await page.reload();
    await waitForScene(page, 'Map');
    await page.waitForTimeout(1200);
    expect(await findButton(page, 'Map', /^好的$/)).toBeNull();
    expectNoProblems(problems);
  });

  test('刚过了第 1、2 天：两块颜色慢慢晕开，说一句「添了颜色」；晕到一半转屏接着晕；再来不重晕', async ({ page }) => {
    const problems = watchAll(page);
    const S = PLUS;
    const dir = dirFor(S, 'map-bloom');
    await openTrial(page, S, { save: trialSave({ days: scored([6, 7], 1, 400), seen: ['c2-open', 'map2-intro', 'shop2-intro'] }) });
    const painting = () => page.evaluate(() => {
      const g = (window as unknown as { __game: { scene: { getScene(k: string): { children: { list: { texture?: { key: string } }[] } } } } }).__game;
      return g.scene.getScene('Map').children.list.some((o) => o.texture?.key === 'map2_fresh');
    });
    await expect.poll(painting, { intervals: [50], message: '应该有颜色正在晕开' }).toBe(true);
    await page.waitForTimeout(900);
    await page.screenshot({ path: join(dir, '01-half.png') });
    await page.setViewportSize({ width: 844, height: 390 });
    await page.waitForTimeout(400);
    await page.setViewportSize(S.viewport);
    await readNote(page, '咦，画上添了颜色！');
    await shotMap(page, S, join(dir, '02-done.png'));
    expect((await readSave(page)).seen).toEqual(expect.arrayContaining(['map2-painted-6', 'map2-painted-7', 'map2-first']));
    await page.reload();
    await waitForScene(page, 'Map');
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
    await openTrial(page, S, { save: trialSave({ wallet: 8000, days: scored(CH2_DAYS, 3, 1200), seen: [...QUIET, 'story-13', 'c2-end'] }) });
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

  test('Fumi 那样的旧存档（第 3 版试玩的）：前四天的成绩、钱、设置都在；「热闹」的旧成绩不会变成第 8 天的；开头的剧情补放一遍', async ({ page }) => {
    const problems = watchAll(page);
    const S = PLUS;
    const dir = dirFor(S, 'map-fumi');
    const old = trialSave({
      wallet: 3210, days: { ...scored([6, 7, 8, 9], 2, 640), 13: { bestStars: 3, bestTotal: 1180, plays: 2 } },
      settings: { relaxed: false, musicVolume: 0.4, sfxVolume: 0.9 },
      seen: ['story-6', 'story-7', 'story-8', 'story-9', 'tut-6', 'tut-7', 'tut-8', 'tut-9', 'tut-13', 'ch2-boatFirst', 'ch2-boatTwo'], owned: [...CARRIED],
    });
    await openTrial(page, S, { save: old, key: TRIAL3_SAVE, to: 'Story' });
    // 一下一下点着看的人，说完最后一句多点的那一下：地图上那个地方正好是「小铺」，不该点开，说明要照样出来。
    // 电脑忙的时候 0.75 秒一下就过了：地图一建好就把「多久以后接点击」「多久以后弹说明」两个钟都停住，点完再放开
    await page.evaluate(() => {
      const map = (window as unknown as { __game: { scene: { getScene(k: string): HeldMap } } }).__game.scene.getScene('Map');
      map.events.once('create', () => {
        map.since = Infinity;
        map.time.paused = true;
      });
    });
    await playStory(page, 'c2-open', dir);
    const shop = await findButton(page, 'Map', /^小铺$/);
    expect(await mapTakesTaps(page), '刚到地图，还不接点击').toBe(false);
    await tapGame(page, shop!.x, shop!.y);
    await page.waitForTimeout(400);
    await waitCover(page, 'Map', false);
    expect(await textsOf(page, 'Map'), '小铺没有被点开').not.toContain(OLD_SHOP_NOTE);
    await page.evaluate(() => {
      const map = (window as unknown as { __game: { scene: { getScene(k: string): HeldMap } } }).__game.scene.getScene('Map');
      map.since = performance.now();
      map.time.paused = false;
    });
    await readNote(page, MAP2_INTRO.say);
    await readNote(page, '咦，画上添了颜色！');
    const texts = await shotMap(page, S, join(dir, '01-map.png'));
    expect(texts).toEqual(expect.arrayContaining(['钱包里有 3210 文', WORDS.trialWith]));
    for (const no of [1, 2, 3, 4]) expect(await starsOn(page, no), `第 ${no} 天的星`).toBe(2);
    for (const no of [5, 6, 7, 8]) expect(await starsOn(page, no), `第 ${no} 天还没玩`).toBe(0);
    expect(await labels(page), '第 8 天没过，不该有「结尾」').not.toContain('结尾');
    await tapPin(page, '8');
    await settleMap(page);
    expect(await textsOf(page, 'Map')).toContain('还没玩过');
    await closeCard(page);
    const save = await readSave(page);
    expect(Object.keys(save.days)).toEqual(['6', '7', '8', '9']);
    expect(save.settings).toEqual(old.settings);
    expect(save.owned).toEqual(old.owned);
    expect(save.seen, '「热闹」的教学记录也拿掉').not.toContain('tut-13');
    expect(save.seen, '第 1 天的小对话重写过，再打时放一遍').not.toContain('story-6');
    expectNoProblems(problems);
  });

  test('只玩过「热闹」的旧存档：八天都还没玩过，不报错', async ({ page }) => {
    const problems = watchAll(page);
    const S = PLUS;
    await openTrial(page, S, { key: TRIAL3_SAVE, save: trialSave({ wallet: 900, days: { 13: { bestStars: 2, bestTotal: 1068, plays: 1 } }, seen: [...QUIET, 'tut-13'] }) });
    const texts = await shotMap(page, S, join(dirFor(S, 'map-busy'), '01-map.png'));
    expect(texts).toContain('钱包里有 900 文');
    for (const no of EIGHT) expect(await starsOn(page, Number(no))).toBe(0);
    expect(await labels(page)).toEqual([...EIGHT, '开头'].sort());
    expectNoProblems(problems);
  });
});

test.describe(SE.name, () => {
  test.use({ viewport: SE.viewport });
  test.setTimeout(180_000);

  test('地图、日卡、小铺三页、图鉴、设置、开头的剧情，小屏上都排得下', async ({ page }) => {
    const problems = watchAll(page);
    const S = SE;
    const dir = dirFor(S, 'map');
    await openTrial(page, S, { save: trialSave({ wallet: 98765, days: scored(CH2_DAYS, 3, 1200), seen: [...QUIET, 'story-13', 'c2-note', 'c2-end'] }) });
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
    expectNoProblems(problems);
  });
});
