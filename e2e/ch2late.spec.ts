// 第二章「河边茶亭」的后四天，写法、跑法和前四天的 ch2early.spec.ts 一样（共用的在 ch2Play.ts）：
// 第 5 天等牌写出来、不等、点空牌；第 6 天续茶；第 7 天四趟船、中途换轻松模式、再玩一次；第 8 天从日落到点灯、船伯坐自己的船来、看结尾；
// 阿舟看火来回一趟、半路折回，开门前他说话时炉边没有第二个他。会自己动的每一样都暂停一次，看停没停。
import { join } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { CH2_HINTS } from '../src/data/ch2/hints';
import { fogCall } from '../src/data/ch2/lines';
import { PAVILION_DAY2, PAVILION_DAY5, PAVILION_DAY6, PAVILION_DAY7, PAVILION_DAY8, PAVILION_LABELS } from '../src/data/ch2/pavilionDays';
import { CARRIED, PAVILION_SHOP } from '../src/data/ch2/shop';
import { CH2_STORY } from '../src/data/ch2/story';
import { duskAt, duskSpan } from '../src/scenes/day/duskPlan';
import { readCh2, type Ch2Shot, type Ch2Snap } from './ch2Bot';
import {
  COMMON_SHOTS, NORMAL, PLUS, SE, backToMap, ch2Save, dirFor, enterDay, openCh2, pauseThen, pinsOn, playStory, playToEnd, setRelaxed, settleMap, shotMap,
  tapPin, textsOf, upTo, watchAll, type Play, type Screen,
} from './ch2Play';
import { expectNoProblems, tapButton, tapGame, waitForScene } from './helpers';
import { tapTopButton } from './screensUtil';

// 一份里的几条同时跑（--workers=2）：各开各的浏览器，存档不串
test.describe.configure({ mode: 'parallel' });

/** 小铺里能买的全买了 */
const ALL = [...CARRIED, ...PAVILION_SHOP.map((it) => it.id)];
const blank = (s: Ch2Snap): boolean => s.st.boat?.cards.some((c) => c.hidden) === true;
/** 船家正在雾里喊（字框看得见） */
const shouting = (s: Ch2Snap): boolean => (s.scenery.river[1] ?? 0) > 0.5;
/** 看火那天阿舟走到哪里：0 炉边，1 埠头 */
const azhouAt = (s: Ch2Snap): number => s.scenery.azhou.at(-1) ?? 0;
const onRoad = (s: Ch2Snap): boolean => azhouAt(s) > 0.15 && azhouAt(s) < 0.6;
const kindIn = (s: Ch2Snap, kind: string, ...phases: string[]): boolean => s.st.customers.some((c) => c.kind === kind && phases.includes(c.phase));

const FOG_SHOTS: Ch2Shot[] = [
  { name: '50-fog-blank', when: (s) => blank(s) && s.st.boat!.approachLeftMs < s.st.boat!.approachMs * 0.85, delay: 200 },
  { name: '51-fog-shout', when: shouting },
  { name: '52-fog-written', when: (s, p) => s.st.boat != null && !blank(s) && p != null && blank(p), delay: 900 },
];
const PAINTER_SHOTS: Ch2Shot[] = [
  { name: '53-painter-wait', when: (s) => kindIn(s, 'painter', 'waiting'), delay: 300 },
  { name: '54-painter-eat', when: (s) => kindIn(s, 'painter', 'drinking'), delay: 750 },
  { name: '55-painter-more', when: (s, p) => s.st.customers.some((c) => c.kind === 'painter' && c.phase === 'waiting' && p?.st.customers.find((x) => x.id === c.id)?.phase === 'drinking'), delay: 350 },
];

/** 傍晚的四个时刻：还亮着、一半、灯点了大半、全黑 */
const { from, to } = duskSpan(PAVILION_DAY8);
const DUSK_SHOTS: Ch2Shot[] = [
  { name: '60-dusk-0', when: (s) => s.st.nowMs > 9_000 },
  ...[0.4, 0.7, 1].map((t) => ({ name: `60-dusk-${t * 100}`, when: (s: Ch2Snap) => duskAt(s.st.nowMs, PAVILION_DAY8) >= t })),
  // 船伯：划过来、靠岸走上来、坐着等、喝着、走回船上
  { name: '70-guest-coming', when: (s) => s.st.guestBoat?.phase === 'coming' && s.st.guestBoat.leftMs < s.st.guestBoat.sailMs * 0.5 },
  { name: '71-guest-ashore', when: (s) => s.st.customers.some((c) => c.kind === 'boatman' && c.phase === 'entering' && c.phaseLeftMs < c.phaseTotalMs * 0.8) },
  { name: '72-guest-walking', when: (s) => s.st.customers.some((c) => c.kind === 'boatman' && c.phase === 'entering' && c.phaseLeftMs < c.phaseTotalMs * 0.35) },
  { name: '73-boatman-wait', when: (s) => kindIn(s, 'boatman', 'waiting'), delay: 700 },
  { name: '74-boatman-served', when: (s) => s.st.customers.some((c) => c.kind === 'boatman' && c.served.length === 1), delay: 500 },
  { name: '75-boatman-leaving', when: (s) => s.st.customers.some((c) => c.kind === 'boatman' && c.phase === 'leaving' && c.phaseLeftMs < c.phaseTotalMs * 0.5) },
];

/** 炉边（埠头、路上）的阿舟看得见吗：0 看不见，1 完全看得见，中间是正在淡出来；没有请他是 -1 */
const azhouSeen = (page: Page): Promise<number> => page.evaluate(() => {
  const g = (window as unknown as { __game: { scene: { getScene(k: string): unknown } } }).__game;
  const { azhou } = g.scene.getScene('Day') as { azhou: { body: { visible: boolean; alpha: number } } | null };
  return azhou ? (azhou.body.visible ? azhou.body.alpha : 0) : -1;
});

const pauseAt = (dir: string, name: string, check?: (s: Ch2Snap) => void) => async (page: Page): Promise<void> => {
  const s = await pauseThen(page, dir, name);
  check?.(s);
};

/** 第 8 天整天，然后「看结尾」、回到地图上看「结尾」的印章 */
async function lastDay(page: Page, S: Screen, name: string, owned: string[]): Promise<void> {
  const problems = watchAll(page);
  const dir = dirFor(S, name);
  await openCh2(page, S, ch2Save({ days: upTo(PAVILION_DAY8.day), owned }));
  const p: Play = {
    S, plan: PAVILION_DAY8, dir,
    options: {
      // 船伯来以前慢慢接船，让天黑透；第三趟不接，早一点到他
      trips: [{ card: 'look' }, { card: 'look' }, { card: null }, { card: 'look' }],
      fill: false, probeNotWanted: false, normalUntilMs: 6_000, shots: [...COMMON_SHOTS, ...DUSK_SHOTS],
      at: [
        { ms: from + (to - from) * 0.55, run: pauseAt(dir, '30-pause-dusk') },
        { ms: 0, when: (s) => s.st.guestBoat?.phase === 'coming', run: pauseAt(dir, '31-pause-guest', (s) => expect(s.scenery.river.length, '船伯的船应该在河上').toBeGreaterThan(2)) },
      ],
    },
  };
  const run = await playToEnd(page, p);
  expect(run.trips.length).toBe(4);
  expect(run.last.st.customers.some((c) => c.phase === 'waiting'), '都招待完了').toBe(false);
  expect(run.toasts, '船伯点了单，说一句不着急').toContain(CH2_HINTS.boatman);
  expect(run.last.st.guestBoat?.phase, '他的船停在埠头到打烊').toBe('docked');
  expect(await textsOf(page, 'Day')).toContain('接下来：第二章的结尾');
  await tapButton(page, 'Day', /^看结尾 ▶$/);
  await playStory(page, 'c2-end', dir);
  await shotMap(page, S, join(dir, '92-map-end.png'));
  expect((await pinsOn(page)).map((x) => x.label), '八天都过了，「结尾」在').toContain('结尾');
  expectNoProblems(problems);
}

test.describe(PLUS.name, () => {
  test.use({ viewport: PLUS.viewport });
  test.setTimeout(NORMAL ? 720_000 : 420_000);

  test('第 5 天大雾：空着的牌点不了、写出来再挑；第二趟不等；喊话时暂停；打完看纸条，回到地图有「纸条」', async ({ page }) => {
    const problems = watchAll(page);
    const S = PLUS;
    const dir = dirFor(S, 'day5');
    await openCh2(page, S, ch2Save({ days: upTo(PAVILION_DAY5.day) }));
    const run = await playToEnd(page, {
      S, plan: PAVILION_DAY5, dir,
      options: {
        // 正常速度要过了头一趟船喊话（第 6 位客人点单以后十来秒）
        trips: [{ card: 'look' }, { card: 'look', early: true }, { card: 'look' }], fill: false, probeNotWanted: false, probeFog: true, normalUntilMs: 85_000,
        shots: [...COMMON_SHOTS, ...FOG_SHOTS],
        at: [
          { ms: 0, when: (s) => (s.scenery.river[0] ?? 0) > 200 && (s.scenery.river[0] ?? 0) < 1500, run: pauseAt(dir, '30-pause-shout', (s) => expect(s.scenery.river[0], '正喊着').toBeGreaterThan(200)) },
        ],
      },
    });
    expect(run.trips.length).toBe(3);
    for (const tag of ['拿着东西点空牌', '空着手点空牌']) expect(run.tags[tag] ?? 0, `应该用到「${tag}」`).toBeGreaterThan(0);
    for (const said of [CH2_HINTS.fogCard, CH2_HINTS.fogShown, CH2_HINTS.fogNotYet]) expect(run.toasts).toContain(said);
    expect(run.toasts, '说了雾里那一句，就不说「来了两条船」').not.toContain(CH2_HINTS.boatTwo);
    for (const t of PAVILION_DAY5.boats!.trips) for (const items of t.cards) expect(fogCall(items), `船家要会喊 ${items.join('、')}`).toBeTruthy();
    // 打完先看阿舟提着空篮子回来那一段，不是直接下一天
    expect(await textsOf(page, 'Day')).toContain('接下来：阿舟提着空篮子回来了');
    await tapButton(page, 'Day', /^去看看 ▶$/);
    await playStory(page, 'c2-note', dir);
    await shotMap(page, S, join(dir, '92-map-note.png'));
    expect((await pinsOn(page)).map((x) => x.label)).toContain('纸条');
    expectNoProblems(problems);
  });

  test('第 7 天雨停了，带四样升级：四趟船，一趟不接、一趟只装一样；中途开轻松模式再关掉；打完再玩一次能重新开门', async ({ page }) => {
    const problems = watchAll(page);
    const S = PLUS;
    const dir = dirFor(S, 'day7');
    await openCh2(page, S, ch2Save({ days: upTo(PAVILION_DAY7.day), owned: [...CARRIED] }));
    const run = await playToEnd(page, {
      S, plan: PAVILION_DAY7, dir,
      options: {
        trips: [{ card: 'look' }, { card: null }, { card: 'look' }, { card: 'look', stopAfter: 1 }],
        fill: true, probeNotWanted: false, normalUntilMs: 20_000,
        shots: [...COMMON_SHOTS, ...PAINTER_SHOTS, { name: '56-after-rain', when: (s) => s.st.nowMs > 14_000 }],
        at: [
          { ms: 12_000, run: pauseAt(dir, '30-pause-rain') },
          { ms: 92_000, run: async (p) => void (await pauseThen(p, dir, '31-relaxed-on', setRelaxed(p, true))) },
          { ms: 112_000, run: async (p) => void (await pauseThen(p, dir, '32-relaxed-off', setRelaxed(p, false))) },
        ],
      },
    });
    expect(run.trips.length).toBe(4);
    expect(run.trips[1]).toBe('没接');
    expect(run.trips[3]).toBe('装了 1 样');
    for (const tag of ['装船：先东西后牌', '装船：先牌后东西']) expect(run.tags[tag] ?? 0, `应该用到「${tag}」`).toBeGreaterThan(0);
    await tapButton(page, 'Day', /^再(玩|试)一次$/);
    await expect.poll(async () => (await readCh2(page))?.modal, { timeout: 20_000 }).toBe('open');
    const again = (await readCh2(page))!;
    expect(again.boats.length + again.cards.length, '再玩一次时上一局的船和牌都该没了').toBe(0);
    expectNoProblems(problems);
  });

  test('第 8 天满河船灯：日落到点灯四个时刻；船伯坐自己的船来，空船停着；看结尾，回到地图有「结尾」', async ({ page }) => {
    await lastDay(page, PLUS, 'day8', []);
  });

  test('买了「阿舟看火」：开门前他在说话时，炉边没有第二个他；说完他就在炉边', async ({ page }) => {
    const problems = watchAll(page);
    const dir = dirFor(PLUS, 'azhou-talks');
    const { day } = PAVILION_DAY2;
    expect(CH2_STORY[day].some((l) => l.who === '阿舟'), '这一天开门前要有阿舟说话，不然等于没测').toBe(true);
    await openCh2(page, PLUS, ch2Save({ days: upTo(day), owned: ['helper'] }));
    await settleMap(page);
    await tapPin(page, PAVILION_LABELS[day].short.replace(/\D/g, ''));
    await settleMap(page);
    await tapTopButton(page, 'Map', /^开门营业 ▶$/);
    await waitForScene(page, 'Day');
    await expect.poll(async () => (await readCh2(page))?.modal).toBe('story');
    expect(await azhouSeen(page), '他正说着话，炉边不该还站着一个').toBe(0);
    await page.screenshot({ path: join(dir, '01-talking.png') });
    for (const line of CH2_STORY[day]) {
      await expect.poll(async () => (await textsOf(page, 'Day')).some((t) => t.replace(/\n/g, '') === line.text)).toBe(true);
      await tapGame(page, 400, 200);
    }
    await expect.poll(async () => (await readCh2(page))?.modal).toBe('open');
    await expect.poll(() => azhouSeen(page), { message: '说完话，他应该在炉边' }).toBe(1);
    await page.screenshot({ path: join(dir, '02-back.png') });
    expectNoProblems(problems);
  });

  test('买了「阿舟看火」的第 2 天：他在炉边续火，接了船走去埠头，船走了再走回来；路上暂停停得住', async ({ page }) => {
    const problems = watchAll(page);
    const S = PLUS;
    const dir = dirFor(S, 'helper');
    await openCh2(page, S, ch2Save({ days: upTo(PAVILION_DAY2.day), owned: ['helper'] }));
    const p: Play = {
      S, plan: PAVILION_DAY2, dir,
      options: {
        // 炉子空了先不点，留给阿舟续；头一趟的来回用正常速度
        trips: [], fill: false, probeNotWanted: false, stoveWaitMs: 5000, normalUntilMs: 80_000,
        shots: [
          ...COMMON_SHOTS,
          { name: '45-azhou-stove', when: (s) => s.st.nowMs > 6_000 && azhouAt(s) === 0 },
          { name: '46-azhou-going', when: (s, q) => onRoad(s) && q !== null && azhouAt(q) < azhouAt(s) },
          { name: '47-azhou-back', when: (s, q) => onRoad(s) && q !== null && azhouAt(q) > azhouAt(s) },
        ],
        at: [{ ms: 0, when: onRoad, run: pauseAt(dir, '30-pause-road', (s) => expect(azhouAt(s) > 0 && azhouAt(s) < 1, '停在半路上').toBe(true)) }],
      },
    };
    const run = await playToEnd(page, p);
    expect(run.azhou.slice(0, 5)).toEqual(['炉边', '路上', '埠头', '路上', '炉边']);
    expect(run.toasts, '头一回自动续上，说一句').toContain(CH2_HINTS.tendOn);
    await backToMap(page, p, run);
    expectNoProblems(problems);
  });
});

test.describe(SE.name, () => {
  test.use({ viewport: SE.viewport });
  test.setTimeout(NORMAL ? 720_000 : 420_000);

  test('第 6 天午后：画画姑娘来三回，吃完续一杯红茶，一起付钱', async ({ page }) => {
    const problems = watchAll(page);
    const S = SE;
    const dir = dirFor(S, 'day6');
    await openCh2(page, S, ch2Save({ days: upTo(PAVILION_DAY6.day) }));
    const p: Play = {
      S, plan: PAVILION_DAY6, dir,
      options: {
        trips: [], fill: false, probeNotWanted: false, normalUntilMs: 40_000,
        shots: [...COMMON_SHOTS, ...PAINTER_SHOTS],
        at: [{ ms: 15_000, run: pauseAt(dir, '30-pause-afternoon') }],
      },
    };
    const run = await playToEnd(page, p);
    expect(run.toasts, '她头一回续茶，要说一句').toContain(CH2_HINTS.moreNow);
    expect(run.looks.some((k) => k.startsWith('painter_sit_')), run.looks.join('、')).toBe(true);
    expect(await textsOf(page, 'Day')).toContain('下一天：第 7 天「雨停了」');
    await backToMap(page, p, run);
    expectNoProblems(problems);
  });

  test('第 8 天，小铺里的都买了：风灯亮起来，阿舟看火，船伯来；看结尾', async ({ page }) => {
    await lastDay(page, SE, 'day8-all', ALL);
  });
});

for (const S of [PLUS, SE]) {
  test(`${S.name}：阿舟还没走到埠头船就走了，从半路折回炉边，不跳；折回时暂停停得住`, async ({ page }) => {
    await page.setViewportSize(S.viewport);
    const problems = watchAll(page);
    const dir = dirFor(S, 'turn-back');
    await openCh2(page, S, ch2Save({ days: upTo(PAVILION_DAY2.day), owned: ['helper'], seen: [...ch2Save().seen, `story-${PAVILION_DAY2.day}`] }));
    await enterDay(page, { S, plan: PAVILION_DAY2, dir, noStory: true });
    // 真的打要两秒半里把三样都装上，机器人凑不准：这里只演阿舟那一份，把「接了船」「船走了」两件事直接告诉他，规则不动
    const tell = (e: object) => page.evaluate((ev) => {
      const g = (window as unknown as { __game: { scene: { getScene(k: string): unknown } } }).__game;
      (g.scene.getScene('Day') as { azhou: { handle(e: object): void } }).azhou.handle(ev);
    }, e);
    // 每一帧记下他在哪里
    await page.evaluate(() => {
      const w = window as unknown as { __game: { scene: { getScene(k: string): unknown } }; __walk: number[][] };
      w.__walk = [];
      const s = w.__game.scene.getScene('Day') as { sim: { state: { nowMs: number } }; azhou: { p: number; body: { x: number; y: number; scaleX: number } } };
      const log = () => {
        const { body, p } = s.azhou;
        w.__walk.push([s.sim.state.nowMs, p, body.x, body.y]);
        requestAnimationFrame(log);
      };
      log();
    });
    const at = async () => azhouAt((await readCh2(page))!);
    expect(await at(), '先在炉边').toBe(0);
    await tell({ type: 'boatAccepted', trip: 0, card: 0 });
    await expect.poll(at, { intervals: [30] }).toBeGreaterThan(0.35);
    await tell({ type: 'boatsLeft', trip: 0, card: 0, how: 'full' });
    await page.waitForTimeout(250);
    await page.screenshot({ path: join(dir, '10-half-way.png') });
    const s = await pauseThen(page, dir, '30-pause-turning');
    expect(azhouAt(s) > 0 && azhouAt(s) < 1, '停在半路上').toBe(true);
    await expect.poll(at, { message: '走回炉边' }).toBe(0);
    const walk = await page.evaluate(() => (window as unknown as { __walk: number[][] }).__walk);
    const top = Math.max(...walk.map((x) => x[1]));
    expect(top, '没走到埠头').toBeLessThan(1);
    // 一帧里走得不比该走的远：路一直连着，没有跳（一颠一颠的几个单位算在里面）
    const jumps = walk.slice(1).flatMap((b, i) => {
      const a = walk[i];
      const ms = Math.max(16, b[0] - a[0]);
      return Math.hypot(b[2] - a[2], b[3] - a[3]) > 12 + ms * 0.6 ? [`${a.map(Math.round)} → ${b.map(Math.round)}`] : [];
    });
    expect(jumps, '半路跳了一下').toEqual([]);
    await waitForScene(page, 'Day');
    expectNoProblems(problems);
  });
}
