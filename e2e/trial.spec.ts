// 给 Fumi 先试的试玩版（samples/ch2/）：和正式版是同一个游戏，这里只查不一样的那几处——
// 存档用自己的名字、没有离线缓存、标题上写着试玩第几版、第一次来可以「跳过第一章」。游戏本身由别的几份测试守着。
// 测的是 npm run build:trial-debug 打的包（?debug=1 能用），平常不跑：npm run e2e:trial。
// 截图放在 CH2_SHOTS（不写就是 e2e-shots/ch2/）下面的 plus-trial、se-trial 两个文件夹。
import { expect, test, type Page } from '@playwright/test';
import { join } from 'node:path';
import { GO_TO_PAVILION, PAVILION_NEWS } from '../src/data/ch2/map';
import { TRIAL_ROUND } from '../src/data/ch2/trialDays';
import { DAYS } from '../src/data/days';
import { CHAPTERS } from '../src/data/chapters';
import { TRIAL_NAMES } from '../src/systems/save/names';
import { PLUS, SE, continueGame, dirFor, missingArt, playStory, settleMap, shotMap, starsOn, textsOf, waitMap, waitNote, watchAll, type Ch2Save, type Screen } from './ch2Play';
import { readDay } from './dayBot';
import { BACKUP_KEY, SAVE_KEY, expectNoProblems, openGame, waitForScene } from './helpers';
import { layoutProblems, settle, tapTopButton, topButton, waitTopButton } from './screensUtil';

const SKIP = /^跳过第一章$/;
const TITLE_SAYS = `试玩第 ${TRIAL_ROUND} 版`;

/**
 * 手机里本来就有的东西：妈妈的正式存档（和它的备份）、第 4 版试玩的存档。
 * 故意写得和游戏自己存的格式不一样（多了空格、换行、不认得的字段）：谁读了再写回去，就不是原来的字了
 */
const ALREADY_THERE: Record<string, string> = {
  [SAVE_KEY]: `{ "version": 3, "wallet": 812,
    "days": { "1": { "bestStars": 3, "bestTotal": 205, "plays": 4 }, "2": { "bestStars": 2, "bestTotal": 380, "plays": 1 } },
    "settings": { "relaxed": true, "musicVolume": 0.35, "sfxVolume": 0.9 }, "seen": ["tut-1", "map-intro"], "owned": ["kettle"], "off": [], "note": "妈妈的" }`,
  [BACKUP_KEY]: '{ "version": 3, "wallet": 700, "days": {}, "seen": [], "owned": [], "off": [] }',
  'teahouse-trial-ch2-r4-save': `{ "version": 3, "wallet": 1941, "days": { "6": { "bestStars": 3, "bestTotal": 640, "plays": 2 } },
    "settings": { "relaxed": false, "musicVolume": 0.6, "sfxVolume": 0.8 }, "seen": ["c2-open", "map2-intro"], "owned": ["dish"], "off": [] }`,
  'teahouse-trial-ch2-r4-save-backup': '{ "version": 3, "wallet": 1700 }',
};

/** 手机里先放好那几份存档，再打开试玩版（只在头一次打开时放，刷新不会盖回去） */
async function openTrial(page: Page, S: Screen): Promise<void> {
  await page.addInitScript((items) => {
    if (sessionStorage.getItem('__trialSeeded')) return;
    sessionStorage.setItem('__trialSeeded', '1');
    for (const [k, v] of Object.entries(items)) localStorage.setItem(k, v);
  }, ALREADY_THERE);
  await openGame(page, { debug: true, standalone: true, insets: S.insets });
  await waitForScene(page, 'Title');
}

const allKept = (page: Page): Promise<Record<string, string>> => page.evaluate(() => Object.fromEntries(Object.keys(localStorage).map((k) => [k, localStorage.getItem(k)!])));

/** 试玩版自己的存档；还没存过是 null */
const trialSave = (page: Page): Promise<Ch2Save | null> => page.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? 'null') as Ch2Save | null, TRIAL_NAMES.save);

/** 别人的存档一个字都没变；多出来的只有试玩版自己的那两份 */
async function expectOthersUntouched(page: Page): Promise<void> {
  const now = await allKept(page);
  for (const [k, v] of Object.entries(ALREADY_THERE)) expect(now[k], `${k} 不该动`).toBe(v);
  const own = [TRIAL_NAMES.save, TRIAL_NAMES.backup];
  expect(Object.keys(now).filter((k) => !(k in ALREADY_THERE) && !own.includes(k)), '多存了认不得的东西').toEqual([]);
}

/** 没有离线缓存：没登记、没人管着这一页、没有存下来的文件 */
async function expectNoWorker(page: Page): Promise<void> {
  expect(await page.evaluate(async () => ({
    workers: (await navigator.serviceWorker.getRegistrations()).length,
    controlled: navigator.serviceWorker.controller !== null,
    caches: await caches.keys(),
  }))).toEqual({ workers: 0, controlled: false, caches: [] });
}

/** 标题画面停稳以后截图、量排版（右上角比正式版多一行字、一个按钮），返回上面写的字 */
async function shotTitle(page: Page, S: Screen, path: string): Promise<string[]> {
  const m = await settle(page, 'Title');
  await page.screenshot({ path });
  expect(layoutProblems(m, S.insets), `标题的排版（${path}）`).toEqual([]);
  return textsOf(page, 'Title');
}

/**
 * 老街的地图上一处已知的小毛病，只放过这么大的，叠得更多、换了别的照样算失败：
 * iPhone SE 上第 5 天和「结尾」两枚印章能点的范围叠了一小条（见 e2e/screens.spec.ts 的 knownSeSealOverlap）
 */
function knownOnOldStreet(problem: string): boolean {
  const m = /^(.+) 叠在一起（([\d.]+)×([\d.]+) 设计单位）$/.exec(problem);
  return m !== null && m[1] === '能点的「5」 和 能点的「结尾」' && Number(m[2]) <= 12 && Number(m[3]) <= 60;
}

for (const S of [PLUS, SE]) {
  test.describe(S.name, () => {
    test.use({ viewport: S.viewport });

    test('第一次来：标题写着试玩第几版，从头开始；「跳过第一章」点了以后五天各一颗星、钱包 2000 文、按钮没了；「继续营业」→ 老街的地图 → 牌子 → 第二章', async ({ page }) => {
      test.setTimeout(180_000);
      const problems = watchAll(page);
      const asked: string[] = [];
      page.on('request', (r) => asked.push(new URL(r.url()).pathname));
      const dir = dirFor(S, 'trial');
      await openTrial(page, S);

      // 正式版、第 4 版试玩的存档都在手机里，这里还是当作第一次来
      const first = await shotTitle(page, S, join(dir, '1-title-first.png'));
      expect(first).toEqual(expect.arrayContaining([TITLE_SAYS, '跳过第一章', '开张营业']));
      expect(first.filter((t) => /^v\d|钱包里有|没网/.test(t)), '不该写正式版的版本号、别人的钱、没网也能玩').toEqual([]);
      expect(await trialSave(page), '还没玩，不该有存档').toBeNull();

      await tapTopButton(page, 'Title', SKIP);
      await waitTopButton(page, 'Title', SKIP, false);
      const skipped = await shotTitle(page, S, join(dir, '2-title-skipped.png'));
      expect(skipped).toEqual(expect.arrayContaining([TITLE_SAYS, '钱包里有 2000 文', '继续营业']));
      expect(skipped).not.toContain('开张营业');
      const one = { bestStars: 1, bestTotal: 0, plays: 1 };
      expect(await trialSave(page)).toMatchObject({ wallet: 2000, days: { 1: one, 2: one, 3: one, 4: one, 5: one }, seen: [], owned: [], off: [] });
      expect(Object.keys((await trialSave(page))!.days), '只记第一章的五天').toHaveLength(5);

      // 老街的地图：先说怎么用，再说外婆要带你去看老茶亭
      await continueGame(page);
      await waitMap(page, 1);
      for (const say of [CHAPTERS[1].intro.say, PAVILION_NEWS.say]) {
        await expect.poll(async () => (await textsOf(page, 'Map')).map((t) => t.replace(/\n/g, '')), { message: `地图上应该说：${say}` }).toContain(say);
        await waitNote(page);
        await tapTopButton(page, 'Map', /^好的$/);
        await waitTopButton(page, 'Map', /^好的$/, false);
      }
      for (const day of [1, 2, 3, 4, 5]) expect(await starsOn(page, day), `第 ${day} 天的印章上`).toBe(1);
      const street = await settleMap(page);
      await page.screenshot({ path: join(dir, '3-old-street.png') });
      expect(layoutProblems(street, S.insets).filter((p) => !knownOnOldStreet(p)), '老街地图的排版').toEqual([]);
      expect(await missingArt(page, 'Map'), '老街的地图上缺图').toBe(0);
      expect((await textsOf(page, 'Map')).filter((s) => s === '新'), '牌子（还没去过）、图鉴、小铺上各有一个「新」').toHaveLength(3);
      await tapTopButton(page, 'Map', GO_TO_PAVILION);
      await playStory(page, 'c2-open', dir);
      await waitMap(page, 2);
      await waitNote(page);
      await tapTopButton(page, 'Map', /^好的$/);
      await waitTopButton(page, 'Map', /^好的$/, false);
      await shotMap(page, S, join(dir, '4-pavilion.png'));

      // 关掉再打开：接着自己的存档，直接回第二章，也不再给跳
      await page.reload();
      await waitForScene(page, 'Title');
      const again = await shotTitle(page, S, join(dir, '5-title-again.png'));
      expect(again).toEqual(expect.arrayContaining([TITLE_SAYS, '钱包里有 2000 文', '继续营业']));
      expect(topButton(await settle(page, 'Title'), SKIP), '跳过以后就没有这个按钮了').toBeNull();
      await continueGame(page);
      await waitMap(page, 2);
      await settleMap(page);

      await expectOthersUntouched(page);
      await expectNoWorker(page);
      expect(asked.filter((p) => /sw\.js$|manifest/.test(p)), '试玩版不该去要离线缓存的脚本、正式版的 manifest').toEqual([]);
      expectNoProblems(problems);
    });
  });
}

test.describe('不跳过', () => {
  test.use({ viewport: PLUS.viewport });

  test('「开张营业」直接进第 1 天；开门以后也没碰别人的存档；刷新回来还能「跳过第一章」', async ({ page }) => {
    const problems = watchAll(page);
    const dir = dirFor(PLUS, 'trial');
    await openTrial(page, PLUS);
    await waitTopButton(page, 'Title', SKIP);
    await tapTopButton(page, 'Title', /^开张营业$/);
    await waitForScene(page, 'Day');
    await expect.poll(async () => (await readDay(page))?.plan.day, { message: '进的应该是第 1 天' }).toBe(1);
    expect((await readDay(page))!.plan.targets).toEqual(DAYS[1].targets);
    // 第一次来：先是小对话，一句一句点过去，再到今天的目标单
    await expect.poll(async () => {
      const modal = (await readDay(page))?.modal;
      if (modal === 'story') await page.touchscreen.tap(200, 100);
      return modal;
    }, { intervals: [300], timeout: 30_000, message: '小对话说完应该出今天的目标单' }).toBe('open');
    await settle(page, 'Day');
    await page.screenshot({ path: join(dir, '6-day1.png') });
    await tapTopButton(page, 'Day', /^开门营业$/);
    await expect.poll(async () => (await readDay(page))?.stage).toBe('business');

    // 半路退出：这一天没打完，不算玩过
    await page.reload();
    await waitForScene(page, 'Title');
    const title = await textsOf(page, 'Title');
    expect(title).toEqual(expect.arrayContaining([TITLE_SAYS, '开张营业', '跳过第一章']));
    await expectOthersUntouched(page);
    await expectNoWorker(page);
    expectNoProblems(problems);
  });
});
