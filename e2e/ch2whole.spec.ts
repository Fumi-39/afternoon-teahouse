// 从空存档的标题一直打到第二章的结尾：两章十三天一天不落，只靠手指点（page.touchscreen.tap），中途不往存档里塞东西、不加钱、不点「打烊」。
// 平常不跑（量过约 14 分钟，电脑忙的时候再久一点），要跑先设 WHOLE=1。普通打包（npm run build）以后：
//   $env:WHOLE='1'; node tools/pw.mjs test --project=ch2 e2e/ch2whole.spec.ts --workers=1
//
// 路上：两章都有从结算单「下一天」接着打的，也都有回地图、逛小铺、再从印章进去的；第一章结尾从纸签「去河边茶亭 ▶」过去；
// 两章各刷新一次；第二章第 5 天打完看「纸条」，第 8 天打完看结尾，回到写生地图，再回老街、回门口、「继续营业」又到第二章。
// 小铺只花自己赚的钱：升级先买，买得起就买，买了的第二天看是不是真的用上了。
// 每一章的机器人是现成的（dayBot.ts、ch2Bot.ts），营业里的细处由 fullgame、ch2early、ch2late 守着，这里看的是十三天连得起来、钱和星一路对得上。
// 每天的成绩边打边写进截图文件夹的 plus-whole/summary.txt（中途停了也看得到前面几天的）
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { CHAPTERS, chapterOf, dayNo, type ChapterId } from '../src/data/chapters';
import { CARRIED, SHOP2_INTRO } from '../src/data/ch2/shop';
import type { ShopItem } from '../src/data/shop';
import { planOf } from '../src/game/dayPlans';
import { buyableCount, planWithShop, shopList, shopStatus } from '../src/game/shop';
import type { SaveData } from '../src/systems/save/types';
import {
  PLUS, closeCard, continueGame, dirFor, expectNoInnerNumbers, goToOldStreet, pinsOn, playStory, playToEnd, readSave, settleMap, shotMap, starsOn,
  tapPin, textsOf, waitMap, waitNote, watchAll,
} from './ch2Play';
import { cardTexts, findInCard, playDay, readDay, starsFor } from './dayBot';
import { BACKUP_KEY, SAVE_KEY, expectNoProblems, findButton, openGame, tapGame, waitForScene } from './helpers';
import { settle, tapTopButton, waitCover, waitTopButton } from './screensUtil';

const S = PLUS;
/** 结算单上星星亮完以后写的那一句 */
const VERDICT = ['再试一次吧', '一颗星，开张大吉！', '两颗星，真不错！', '三颗星！太厉害了！'];
/** 小铺里先买哪样：升级在前（老四样、留声机，再是茶亭的四样），装修在后；轮到的买不起就看后面有没有买得起的 */
const WISH = [
  'kettle', 'dish', 'fire', 'layers', 'phono', 'charcoal', 'bench', 'cover', 'helper',
  'lanterns', 'scroll', 'bird', 'curtain', 'urn', 'windlamps',
];

interface Row {
  day: number;
  total: number;
  stars: number;
  targets: readonly number[];
  served: number;
  angry: number;
  customers: number;
  combo: number;
  taps: number;
  /** 营业了多久（游戏里的，毫秒）；从进门到结算单出来（真实的，毫秒） */
  gameMs: number;
  realMs: number;
  /** 船：每一趟怎么走的、赏钱一共多少（第一章没有） */
  trips: string[];
  reward: number;
  /** 这一天用着的东西 */
  using: string[];
  wallet: number;
}

/** 一路记的账：每天的成绩、买了什么、钱包里该有多少 */
interface Book {
  rows: Row[];
  bought: string[];
  notes: string[];
  wallet: number;
  dir: string;
}

const saved = async (page: Page): Promise<SaveData> => (await readSave(page)) as unknown as SaveData;
const nameOf = (id: string): string => [...shopList(false), ...shopList(true)].find((it) => it.id === id)?.name ?? id;
const label = (day: number): string => `第${chapterOf(day) === 1 ? '一' : '二'}章第 ${dayNo(day)} 天`;

function writeSummary(book: Book): string {
  const lines = book.rows.map((r) => {
    const speed = (r.gameMs / 1000 / Math.max(1, r.taps)).toFixed(1);
    const boats = r.trips.length > 0 ? `；船 ${r.trips.join('、')}，赏钱 ${r.reward}` : '';
    return `${label(r.day)}「${planOf(r.day)!.title}」：${r.total} 文 ${'★'.repeat(r.stars)}${'☆'.repeat(3 - r.stars)}（目标 ${r.targets.join(' / ')}）`
      + `；招待 ${r.served}/${r.customers}，生气走 ${r.angry}，最多连击 ${r.combo}${boats}`
      + `；营业 ${Math.round(r.gameMs / 1000)} 秒（真实 ${Math.round(r.realMs / 1000)} 秒），点 ${r.taps} 下，平均 ${speed} 秒一下`
      + `；用着：${r.using.map(nameOf).join('、') || '什么都没买'}；打完钱包 ${r.wallet} 文`;
  });
  const text = [...lines, '', '小铺：', ...book.bought, '', '别的：', ...book.notes].join('\n');
  writeFileSync(join(book.dir, 'summary.txt'), text);
  return text;
}

/** 地图上弹出来的一句：写的是这一句，点「好的」，记成看过了 */
async function hear(page: Page, note: { seen: string; say: string }): Promise<void> {
  await waitNote(page);
  expect((await textsOf(page, 'Map')).map((t) => t.replace(/\n/g, '')), '弹出来的说明').toContain(note.say);
  await tapTopButton(page, 'Map', /^好的$/);
  await waitTopButton(page, 'Map', /^好的$/, false);
  await expect.poll(async () => (await saved(page)).seen).toContain(note.seen);
}

/** 到了一章的地图：该说的话听完（用法说明、画上添了颜色……），钱包、每一天的星、哪几天开着都和一路打下来的一样；截一张 */
async function arrive(page: Page, book: Book, chapter: ChapterId, shot: string): Promise<void> {
  const ch = CHAPTERS[chapter];
  await waitMap(page, chapter);
  if (!(await saved(page)).seen.includes(ch.intro.seen)) await hear(page, ch.intro);
  const { days, seen } = await saved(page);
  const note = ch.note(days, seen);
  if (note) await hear(page, note);
  const texts = await shotMap(page, S, join(book.dir, `${shot}.png`));
  expect(texts, '地图上的钱包').toContain(`钱包里有 ${book.wallet} 文`);
  const done = book.rows.filter((r) => chapterOf(r.day) === chapter);
  for (const r of done) expect(await starsOn(page, dayNo(r.day)), `${label(r.day)}的星`).toBe(r.stars);
  // 后面的一天一天开：紧接着的那天开着、还没有星，再后面的锁着
  const next = ch.first + done.length;
  if (next <= ch.last) expect(await starsOn(page, dayNo(next)), `${label(next)}该开了`).toBe(0);
  if (next < ch.last) expect(await starsOn(page, dayNo(next + 1)), `${label(next + 1)}该锁着`).toBeNull();
}

/** 逛一次小铺：买得起的照 WISH 的次序都买下，扣的钱、卡片上的字、存档都对；关上以后地图上的钱包跟着变 */
async function goShopping(page: Page, book: Book, chapter: ChapterId): Promise<void> {
  const list = shopList(chapter === 2);
  const wish = WISH.map((id) => list.find((it) => it.id === id)).filter((it): it is ShopItem => it !== undefined);
  const when = book.rows.length > 0 ? `${label(book.rows.at(-1)!.day)}打完` : '开头';
  await settleMap(page);
  await tapTopButton(page, 'Map', /^小铺$/);
  await waitCover(page, 'Map', true);
  if (chapter === 2 && !(await saved(page)).seen.includes(SHOP2_INTRO.seen)) await hear(page, SHOP2_INTRO);
  // 暗底先出来，纸后弹出来：等纸停稳了再点
  await waitTopButton(page, 'Map', /^关上$/);
  await settleMap(page);
  const got: string[] = [];
  for (;;) {
    const save = await saved(page);
    expect(save.wallet, '存档里的钱').toBe(book.wallet);
    const it = wish.find((x) => shopStatus(x, save).state === 'buyable');
    if (!it) break;
    const tab = chapter === 2 && CARRIED.includes(it.id) ? '老四样' : it.kind === 'decor' ? '装修' : '升级';
    await tapTopButton(page, 'Map', new RegExp(`^${tab}$`));
    // 买下以后的 350 毫秒按钮不接（防连点）
    await page.waitForTimeout(450);
    const at = await findInCard(page, 'Map', it.name, /^买下$/);
    expect(at, `${when}：小铺里「${it.name}」该有「买下」（钱包 ${save.wallet} 文，要 ${it.price} 文）`).not.toBeNull();
    await tapGame(page, at!.x, at!.y);
    await expect.poll(async () => (await saved(page)).owned, { message: `点了「买下」，存档里没有「${it.name}」` }).toContain(it.id);
    book.wallet -= it.price;
    expect((await saved(page)).wallet, `买「${it.name}」扣的钱`).toBe(book.wallet);
    await expect.poll(() => cardTexts(page, 'Map', it.name), { message: `「${it.name}」买过了，卡片上不该还有「买下」` }).not.toContain('买下');
    got.push(`${it.name} ${it.price}`);
  }
  await settleMap(page);
  await page.screenshot({ path: join(book.dir, `shop-${chapter}-${book.rows.length}.png`) });
  const save = await saved(page);
  const short = wish.flatMap((it) => {
    const st = shopStatus(it, save);
    return st.state === 'short' ? [`${it.name}还差 ${st.need}`] : [];
  });
  book.bought.push(`${when}：买了 ${got.join('、') || '（没有）'}；剩 ${book.wallet} 文${short.length > 0 ? `；上架了买不起的：${short.join('、')}` : ''}`);
  await closeCard(page);
  await expect.poll(() => textsOf(page, 'Map'), { message: '小铺关上以后，地图上的钱包该跟着变' }).toContain(`钱包里有 ${book.wallet} 文`);
}

/** 点结算单上的按钮 */
async function leaveResults(page: Page, button: RegExp): Promise<void> {
  await waitTopButton(page, 'Day', button);
  await settle(page, 'Day');
  await tapTopButton(page, 'Day', button);
}

/** 点地图上那一天的印章，日卡上「开门营业」 */
async function fromMap(page: Page, day: number): Promise<void> {
  await settleMap(page);
  await tapPin(page, String(dayNo(day)));
  await settleMap(page);
  expect(await textsOf(page, 'Map'), '日卡上写的').toContain(`${planOf(day)!.label}「${planOf(day)!.title}」`);
  await tapTopButton(page, 'Map', /^开门营业 ▶$/);
}

/**
 * 打一天，从 enter（印章、「下一天」、标题的「开张营业」）到结算单停稳。至少一颗星；
 * 结算单、存档、钱包对得上，买的东西真的算进了这一天的设定
 */
async function playOne(page: Page, book: Book, day: number, enter: () => Promise<void>): Promise<void> {
  const { plan, title } = planOf(day)!;
  const pavilion = chapterOf(day) === 2;
  const dir = dirFor(S, join('whole', `day-${String(day).padStart(2, '0')}`));
  const before = await saved(page).catch(() => null);
  const t0 = Date.now();
  let row: Omit<Row, 'day' | 'stars' | 'targets' | 'customers' | 'realMs' | 'using' | 'wallet'>;
  if (pavilion) {
    const run = await playToEnd(page, {
      S, plan, dir, enter,
      options: {
        // 稳的打法：每一趟都看手边有什么再挑，不故意点错、不放满
        trips: [], fill: false, probeNotWanted: false, normalUntilMs: 2_000,
        shots: [
          { name: '50-busy', when: (s) => s.st.nowMs > 60_000 },
          { name: '60-late', when: (s) => s.st.nowMs > 125_000 },
        ],
      },
    });
    const { money, servedCount, angryCount, bestCombo, nowMs } = run.last.st;
    row = { total: money.total, served: servedCount, angry: angryCount, combo: bestCombo, taps: run.taps, gameMs: nowMs, trips: run.trips, reward: money.boatReward ?? 0 };
  } else {
    await enter();
    await expect.poll(async () => {
      const s = await readDay(page);
      return s?.plan.day === day && s.stage === 'intro' && s.modal !== 'leaving';
    }, { message: `应该进${label(day)}`, timeout: 20_000 }).toBe(true);
    const run = await playDay(page, day, { fast: true, businessShot: join(dir, '50-busy.png') });
    book.notes.push(...run.notes.map((n) => `${label(day)}：${n}`));
    row = { total: run.total, served: run.servedCount, angry: run.angryCount, combo: run.bestCombo, taps: run.taps, gameMs: run.gameMs, trips: [], reward: 0 };
  }
  const realMs = Date.now() - t0;
  const stars = starsFor(row.total, plan.targets);
  const save = await saved(page);
  book.wallet += row.total;
  book.rows.push({ ...row, day, stars, targets: plan.targets, customers: plan.customers.length, realMs, using: [...(before?.owned ?? [])], wallet: book.wallet });
  writeSummary(book);
  console.log(`${label(day)}「${title}」：${row.total} 文、${stars} 星，招待 ${row.served}/${plan.customers.length}，${Math.round(realMs / 1000)} 秒`);

  expect(stars, `${label(day)}一颗星都没有（${row.total} 文，要 ${plan.targets[0]} 文）`).toBeGreaterThanOrEqual(1);
  expect(row.served + row.angry, '每位客人都招待完或者走了').toBe(plan.customers.length);
  expect(row.served, '招待了大半的客人').toBeGreaterThanOrEqual(Math.ceil(plan.customers.length / 2));
  await expect.poll(() => textsOf(page, 'Day'), { message: `结算单上等不到「${VERDICT[stars]}」` }).toContain(VERDICT[stars]);
  const texts = await textsOf(page, 'Day');
  expect(texts, '结算单上的合计').toContain(`${row.total} 文`);
  expectNoInnerNumbers(texts, '结算单');
  const n = buyableCount(save, pavilion);
  expect(texts.filter((t) => t.startsWith('小铺里有')), '结算单上说小铺里有几样买得起').toEqual(n > 0 ? [`小铺里有 ${n} 样东西买得起了`] : []);
  await page.screenshot({ path: join(dir, '90-results.png') });

  expect(save.days[String(day)], '这一天记进了存档').toEqual({ bestStars: stars, bestTotal: row.total, plays: 1 });
  expect(Object.keys(save.days).map(Number), '存档里正好是打过的这几天').toEqual(book.rows.map((r) => r.day));
  expect(save.wallet, '钱包：一路赚的减去花的').toBe(book.wallet);
  // 小铺里买的都算进了今天的设定（客人那一份不比：教学的客人学过以后会换成普通的）
  const running = await page.evaluate(() => {
    const g = (window as unknown as { __game: { scene: { getScene(k: string): { plan: object } } } }).__game;
    return JSON.parse(JSON.stringify({ ...g.scene.getScene('Day').plan, customers: null })) as object;
  });
  expect(running, `今天的设定要算上买过的 ${save.owned.map(nameOf).join('、')}`).toEqual(JSON.parse(JSON.stringify({ ...planWithShop(plan, save), customers: null })));
}

/** 刷新（关掉再打开）：标题是「继续营业」，存档一个字都没变 */
async function reopen(page: Page, book: Book): Promise<void> {
  const before = await saved(page);
  await page.reload();
  await waitForScene(page, 'Title');
  await waitTopButton(page, 'Title', /^继续营业$/);
  expect(await findButton(page, 'Title', /^开张营业$/), '玩过以后标题上不该再是「开张营业」').toBeNull();
  expect(await saved(page), '刷新以后存档还是那一份').toEqual(before);
  book.notes.push(`${label(book.rows.at(-1)!.day)}打完刷新了一次，存档没变`);
  await continueGame(page);
}

test.use({ viewport: S.viewport });
test.skip(process.env.WHOLE !== '1', '两章从头打到尾要一刻钟左右，平常不跑；要跑设 WHOLE=1');

test('两章十三天从头打到尾：空存档 → 老街五天 → 去河边茶亭 → 茶亭八天 → 结尾 → 回老街 → 继续营业又到茶亭；钱、星、升级一路对得上', async ({ page }, testInfo) => {
  test.setTimeout(40 * 60_000);
  const problems = watchAll(page);
  const dir = dirFor(S, 'whole');
  const book: Book = { rows: [], bought: [], notes: [], wallet: 0, dir };
  const next = () => leaveResults(page, /^下一天 ▶$/);
  const home = () => leaveResults(page, /^回到地图$/);

  // ---------------- 第一章 ----------------
  await test.step('标题「开张营业」→ 第 1 天 → 「下一天」→ 第 2 天', async () => {
    await openGame(page, { debug: true, standalone: true, insets: S.insets, save: null });
    await waitForScene(page, 'Title');
    await waitTopButton(page, 'Title', /^开张营业$/);
    expect(await findButton(page, 'Title', /^继续营业$/), '存档是空的').toBeNull();
    await playOne(page, book, 1, () => tapTopButton(page, 'Title', /^开张营业$/));
    await playOne(page, book, 2, next);
  });

  await test.step('回地图、逛小铺，从印章进第 3 天；打完刷新一次，再买，第 4 天', async () => {
    await home();
    await arrive(page, book, 1, 'map-1-after-2');
    await goShopping(page, book, 1);
    await playOne(page, book, 3, () => fromMap(page, 3));
    await home();
    await arrive(page, book, 1, 'map-1-after-3');
    await reopen(page, book);
    await arrive(page, book, 1, 'map-1-reopened');
    await goShopping(page, book, 1);
    await playOne(page, book, 4, () => fromMap(page, 4));
  });

  await test.step('「下一天」→ 第 5 天 → 看结尾 → 纸签「去河边茶亭 ▶」→ 第二章的开头 → 写生地图', async () => {
    await playOne(page, book, 5, next);
    await leaveResults(page, /^看结尾 ▶$/);
    await playStory(page, 'ending-5', dir, true);
    await playStory(page, 'c2-open', dir);
    book.notes.push(`到第二章时钱包里有 ${book.wallet} 文，带着：${(await saved(page)).owned.map(nameOf).join('、')}`);
    await arrive(page, book, 2, 'map-2-first');
    expect((await saved(page)).seen, '两段剧情都记成看过了').toEqual(expect.arrayContaining(['ending-5', 'c2-open']));
  });

  // ---------------- 第二章 ----------------
  await test.step('先逛茶亭的小铺，从印章进第 1 天 → 「下一天」→ 第 2 天', async () => {
    await goShopping(page, book, 2);
    await playOne(page, book, 6, () => fromMap(page, 6));
    await playOne(page, book, 7, next);
  });

  await test.step('回地图买东西，第 3 天；「下一天」→ 第 4 天；刷新一次，「继续营业」直接到第二章的地图', async () => {
    await home();
    await arrive(page, book, 2, 'map-2-after-2');
    await goShopping(page, book, 2);
    await playOne(page, book, 8, () => fromMap(page, 8));
    await playOne(page, book, 9, next);
    await home();
    await arrive(page, book, 2, 'map-2-after-4');
    await reopen(page, book);
    await arrive(page, book, 2, 'map-2-reopened');
    await goShopping(page, book, 2);
  });

  await test.step('第 5 天 → 「去看看」纸条 → 地图上多了「纸条」→ 第 6 天', async () => {
    await playOne(page, book, 10, () => fromMap(page, 10));
    await leaveResults(page, /^去看看 ▶$/);
    await playStory(page, 'c2-note', dir);
    await arrive(page, book, 2, 'map-2-after-5');
    expect((await pinsOn(page)).map((p) => p.label)).toContain('纸条');
    await goShopping(page, book, 2);
    await playOne(page, book, 11, () => fromMap(page, 11));
  });

  await test.step('回地图买东西，第 7 天 → 「下一天」→ 第 8 天 → 看结尾 → 「完」→ 写生画完了', async () => {
    await home();
    await arrive(page, book, 2, 'map-2-after-6');
    await goShopping(page, book, 2);
    await playOne(page, book, 12, () => fromMap(page, 12));
    await playOne(page, book, 13, next);
    await leaveResults(page, /^看结尾 ▶$/);
    await playStory(page, 'c2-end', dir);
    await arrive(page, book, 2, 'map-2-end');
    expect((await pinsOn(page)).map((p) => p.label).sort(), '八天、三段剧情的印章都在').toEqual(['1', '2', '3', '4', '5', '6', '7', '8', '开头', '纸条', '结尾'].sort());
    await goShopping(page, book, 2);
  });

  await test.step('回老街：五天的星还在；回门口，「继续营业」又到第二章；十三天的成绩都在', async () => {
    await goToOldStreet(page);
    await arrive(page, book, 1, 'map-1-end');
    expect((await pinsOn(page)).map((p) => p.label)).toContain('结尾');
    await tapTopButton(page, 'Map', /^回到门口$/);
    await continueGame(page);
    await arrive(page, book, 2, 'map-2-again');
    const save = await saved(page);
    expect(save.days).toEqual(Object.fromEntries(book.rows.map((r) => [r.day, { bestStars: r.stars, bestTotal: r.total, plays: 1 }])));
    expect(Object.keys(save.days).length).toBe(13);
    const keys = await page.evaluate(() => Object.keys(localStorage));
    expect(keys.filter((k) => k !== SAVE_KEY && k !== BACKUP_KEY), '存档只有主的和备份两份').toEqual([]);
  });

  await testInfo.attach('每天的成绩', { body: writeSummary(book), contentType: 'text/plain' });
  expectNoProblems(problems);
});
