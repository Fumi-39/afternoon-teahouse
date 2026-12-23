// 第二章「河边茶亭」试玩版的前四天：从地图开始，用手指（真的点屏幕坐标）各打一遍，15 Plus 和 SE 两种屏。
// 后四天在 ch2late.spec.ts，地图、小铺、图鉴和旧存档在 ch2map.spec.ts，共用的在 ch2Play.ts。
// 平常的 npm run e2e 不跑这几份；单独跑：npm run e2e:trial（会先打包到 dist-trial-debug/）。
//
// 几局合起来用到了：两种装船的点法、两种淋蜜的点法、出餐台满了直接从陶壶端、点牌上没有的、不接船、
// 装一样就不管让船走、整天开着轻松模式、带四样升级、暂停再继续、半路回地图、小对话、结算单上接着玩下一天。
// 每一局开头一段是正常速度，后面点「×1」变 ×4。TRIAL_NORMAL=1 时整天都用正常速度（一局三四分钟）。
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { CH2_HINTS } from '../src/data/ch2/hints';
import { PAVILION_DAY1, PAVILION_DAY2, PAVILION_DAY3, PAVILION_DAY4, PAVILION_LABELS } from '../src/data/ch2/pavilionDays';
import { PAVILION_SHOP_WORDS } from '../src/data/ch2/shop';
import type { Ch2Shot } from './ch2Bot';
import {
  COMMON_SHOTS, NORMAL, OLD_TRIAL_SAVE, PLUS, SE, TRIAL_SAVE, backToMap, closeCard, dirFor, enterDay, openTrial, pauseThen, playToEnd,
  playStory, readSave, settleMap, shotMap, starsOn, tapPin, textsOf, trialSave, watchAll, type Play,
} from './ch2Play';
import { expectNoProblems, findButton, tapButton, waitForScene } from './helpers';
import { tapTopButton, waitTopButton } from './screensUtil';

// 一份里的几条同时跑（--workers=2）：各开各的浏览器，存档不串
test.describe.configure({ mode: 'parallel' });

/** 营业中要截的样子（每样只截一次；碰不到就不截） */
const SHOT_LIST: Ch2Shot[] = [
  ...COMMON_SHOTS,
  { name: '02-blinds-up', when: (s) => s.st.nowMs > 1600 },
  { name: '03-one-card', when: (s) => s.st.boat?.cards.length === 1 && s.st.boat.accepted === null, delay: 500 },
  { name: '04-two-cards', when: (s) => s.st.boat?.cards.length === 2 && s.st.boat.accepted === null, delay: 500 },
  { name: '05-two-cards-later', when: (s) => s.st.boat?.cards.length === 2 && s.st.boat.accepted === null && s.st.boat.approachLeftMs < s.st.boat.approachMs * 0.55 },
  { name: '06-holding-item', when: (s) => s.selected !== null && s.st.boat !== null && s.st.boat?.accepted === null, delay: 60 },
  { name: '07-holding-card', when: (s) => s.cardHeld !== null, delay: 200 },
  { name: '10-docked-hurry', when: (s) => s.st.boat?.phase === 'docked' && !s.st.boat.waits && s.st.boat.dockLeftMs < s.st.boat.dockMs * 0.3 },
  { name: '12-full-again', when: (s, p) => (p?.st.money.boatReward ?? 0) >= 10 && (s.st.money.boatReward ?? 0) > (p?.st.money.boatReward ?? 0), delay: 700 },
  { name: '16-pot-in-hand', when: (s) => s.selected?.at === 'pot', delay: 60 },
  { name: '17-honey-in-hand', when: (s) => s.honeyHeld, delay: 200 },
  { name: '21-hand-on-card', when: (s) => s.hand && /船/.test(s.toast) && s.st.boat?.cards.length === 2 && s.st.boat.accepted === null, delay: 60 },
  { name: '22-cutting', when: (s) => s.st.board?.phase === 'cutting' && s.st.board.elapsedMs > 700 },
  { name: '23-cut-ready', when: (s) => s.st.board?.phase === 'ready', delay: 200 },
  { name: '24-board-in-hand', when: (s) => s.selected?.at === 'board', delay: 60 },
  // 担子：挑着进来、放在地上、挑走
  { name: '42-porter-in', when: (s) => s.st.customers.some((c) => c.kind === 'porter' && (c.phase === 'entering' || c.phase === 'queueing') && c.phaseLeftMs < c.phaseTotalMs * 0.75) },
  { name: '43-porter-load', when: (s) => s.st.customers.some((c) => c.kind === 'porter' && c.phase === 'waiting'), delay: 200 },
  { name: '44-porter-out', when: (s) => s.st.customers.some((c) => c.kind === 'porter' && c.phase === 'leaving' && c.phaseLeftMs < c.phaseTotalMs * 0.35) },
  // 天气：第 1 天的雾散了；第 4 天的光和叶子
  { name: '45-mist-gone', when: (s) => s.day === PAVILION_DAY1.day && s.st.nowMs > 52_000 },
  { name: '46-noon', when: (s) => s.day === PAVILION_DAY4.day && s.st.nowMs > 9_000 },
];

test.describe(PLUS.name, () => {
  test.use({ viewport: PLUS.viewport });
  test.setTimeout(NORMAL ? 600_000 : 300_000);

  test('第 1 天：小对话说完才挂小铜铃；竹帘卷到一半、雾散到一半各暂停一次；教学船；结算单上接着玩第 2 天', async ({ page }) => {
    const problems = watchAll(page);
    const S = PLUS;
    const dir = dirFor(S, 'day1');
    await openTrial(page, S, { save: trialSave() });
    const run = await playToEnd(page, {
      S, plan: PAVILION_DAY1, dir,
      options: {
        trips: [{ card: 0 }], fill: false, probeNotWanted: false, normalUntilMs: 60_000, shots: SHOT_LIST,
        at: [
          { ms: 200, run: async (p) => void (await pauseThen(p, dir, '30-pause-blinds')) },
          { ms: 24_000, run: async (p) => void (await pauseThen(p, dir, '31-pause-mist')) },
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

  test('第 4 天：两种淋蜜、牌上没有的、放满出餐台从陶壶端、一趟不接；阿舟拎篮、挥手；学生妹妹穿毛衣；后面接着第 5 天', async ({ page }) => {
    const problems = watchAll(page);
    const S = PLUS;
    const dir = dirFor(S, 'day4');
    await openTrial(page, S, { save: trialSave() });
    const p: Play = {
      S, plan: PAVILION_DAY4, dir,
      options: {
        trips: [{ card: 'look' }, { card: null }, { card: 'look' }],
        fill: true, probeNotWanted: true, normalUntilMs: 85_000, shots: SHOT_LIST,
        at: [{ ms: 66_000, run: async (p2) => void (await pauseThen(p2, dir, '30-pause')) }],
      },
    };
    const run = await playToEnd(page, p);
    expect(run.trips.length).toBe(3);
    expect(run.trips[1]).toBe('没接');
    for (const tag of ['装船：先东西后牌', '牌上没有的点牌', '出餐台满了拿陶壶', '淋蜜：先蜜罐后糖藕', '淋蜜：先糖藕后蜜罐']) expect(run.tags[tag] ?? 0, `应该用到「${tag}」`).toBeGreaterThan(0);
    expect(run.looks.some((k) => k.startsWith('student_sweater_')), `学生妹妹第二章穿毛衣：${run.looks.join('、')}`).toBe(true);
    expect(run.looks.filter((k) => /^student_(?!sweater_)/.test(k)), '不该又换回第一章的衣服').toEqual([]);
    expect(run.toasts, '第一碟糖藕放到出餐台，说一句它不怕凉').toContain(CH2_HINTS.lotusKeep);
    expect(await textsOf(page, 'Day'), '后四天做好了，能接着玩').toContain('下一天：第 5 天「雾里认船灯」');
    expect(await findButton(page, 'Day', /^下一天 ▶$/)).not.toBeNull();
    await backToMap(page, p, run);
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
    // 开头的剧情没看过：先放一遍，再到地图
    await openTrial(page, S, { save: old, key: OLD_TRIAL_SAVE, to: 'Story' });
    await playStory(page, 'c2-open', dir);
    await waitTopButton(page, 'Map', /^好的$/);
    await tapTopButton(page, 'Map', /^好的$/);
    await waitTopButton(page, 'Map', /^好的$/, false);
    const texts = await shotMap(page, S, join(dir, '00-map.png'));
    for (let no = 1; no <= 8; no++) expect(await starsOn(page, no), `第 ${no} 天还没有星`).toBe(0);
    expect(texts, '升级还带着').toContain(PAVILION_SHOP_WORDS.trialWith);
    const save = await readSave(page);
    expect(save.days, '旧成绩清掉').toEqual({});
    expect(save.settings, '设置留着').toEqual(old.settings);
    expect(save.owned, '升级留着').toEqual(old.owned);
    expect(save.seen.filter((id) => old.seen.includes(id)), '看过的提示清掉').toEqual([]);
    // 打过一天，这时候没关的旧网页又往旧名字里存了一次：再打开，不能又从旧的那份搬一遍
    await page.evaluate(({ key, oldKey }) => {
      const s = JSON.parse(localStorage.getItem(key)!);
      s.days['6'] = { bestStars: 1, bestTotal: 300, plays: 1 };
      s.seen.push('map2-painted-6', 'map2-first');
      localStorage.setItem(key, JSON.stringify(s));
      const o = JSON.parse(localStorage.getItem(oldKey)!);
      localStorage.setItem(oldKey, JSON.stringify({ ...o, wallet: 1, owned: [] }));
    }, { key: TRIAL_SAVE, oldKey: OLD_TRIAL_SAVE });
    await page.reload();
    await waitForScene(page, 'Map');
    await shotMap(page, S, join(dir, '01-map-reload.png'));
    expect(await starsOn(page, 1), '新的成绩还在').toBe(1);
    await tapPin(page, '1');
    await settleMap(page);
    expect(await textsOf(page, 'Map')).toContain('最好的一次赚了 300 文');
    await closeCard(page);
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
    await openTrial(page, S, { save: trialSave() });
    await settleMap(page);
    await tapButton(page, 'Map', /^设置$/);
    await settleMap(page);
    await tapTopButton(page, 'Map', /^关$/);
    await page.waitForTimeout(200);
    await shotMap(page, S, join(dir, '00-settings.png'));
    await tapTopButton(page, 'Map', /^好了$/);
    const p: Play = {
      S, plan: PAVILION_DAY2, dir,
      options: { trips: [{ card: 0 }, { card: 'look' }, { card: 'look' }], fill: false, probeNotWanted: true, normalUntilMs: 45_000, shots: SHOT_LIST },
    };
    const run = await playToEnd(page, p);
    expect(run.trips).toEqual(['装满', '装满', '装满']);
    expect(run.last.st.angryCount, '轻松模式没有人生气走').toBe(0);
    expect(run.toasts, '轻松模式里船不会自己开走，不该说「牌上的线缩完，船就开走」').not.toContain(CH2_HINTS.boatDock);
    await backToMap(page, p, run);
    expectNoProblems(problems);
  });

  test('第 3 天，带上四样升级：中途暂停回地图，再进来从头打完；大叔挑着担子来、放下、再挑走；头一趟只装一样', async ({ page }) => {
    const problems = watchAll(page);
    const S = SE;
    const dir = dirFor(S, 'day3');
    await openTrial(page, S, { save: trialSave() });
    await tapButton(page, 'Map', PAVILION_SHOP_WORDS.trialWithout);
    await expect.poll(() => textsOf(page, 'Map'), { message: '升级应该带上了' }).toContain(PAVILION_SHOP_WORDS.trialWith);
    await shotMap(page, S, join(dir, '00-map-upgrades.png'));
    // 先进去一下，从暂停面板回来
    await enterDay(page, { S, plan: PAVILION_DAY3, dir });
    await page.waitForTimeout(1500);
    await tapButton(page, 'Day', /^暂停$/);
    await page.waitForTimeout(500);
    await tapButton(page, 'Day', /^回到地图$/);
    await waitForScene(page, 'Map');
    const p: Play = {
      // 小对话刚才看过了，第二次进来直接是目标单
      S, plan: PAVILION_DAY3, dir, noStory: true,
      options: {
        // 正常速度要过了头一趟船靠岸（约 71 秒）：×4 的话前面几句船的提示还没说完，船就走了
        trips: [{ card: 'look', stopAfter: 1 }, { card: 'look' }, { card: 'look' }], fill: false, probeNotWanted: false, normalUntilMs: 80_000, shots: SHOT_LIST,
        at: [{ ms: 1_500, run: async (p2) => void (await pauseThen(p2, dir, '30-pause-porter')) }],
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
    await backToMap(page, p, run);
    expectNoProblems(problems);
  });
});

test('竖着拿时盖着「请把手机横过来」，横过来以后地图正常、能进第 1 天', async ({ page }) => {
  await page.setViewportSize({ width: 430, height: 932 });
  const problems = watchAll(page);
  // 安全区域从头到尾只有一套，所以用横过来以后的：竖着时只有一层提示，不受影响
  await openTrial(page, PLUS, { save: trialSave() });
  await expect(page.getByText('请把手机横过来').first()).toBeVisible();
  await page.setViewportSize(PLUS.viewport);
  await expect(page.getByText('请把手机横过来').first()).toBeHidden();
  await settleMap(page);
  await tapPin(page, '1');
  await settleMap(page);
  await tapTopButton(page, 'Map', /^开门营业 ▶$/);
  await waitForScene(page, 'Day');
  expectNoProblems(problems);
});
