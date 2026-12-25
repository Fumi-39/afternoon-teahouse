// 从标题一直玩到第 5 天的剧情结束，再从最后的纸签去第二章（初版完成标准第一条：「没有卡住，也没有报错」）。
// WebKit、iPhone 15 Plus 横屏、当作从桌面图标打开、存档清空、?debug=1；只靠手指点（page.touchscreen.tap）推进：
// 营业画面由 e2e/dayBot.ts 的机器人看状态决定点哪里；对话、按钮、地图、小铺、图鉴、结尾剧情都是点画面上的东西。
// 调试版只用了「×1」快进（切到 ×4），没有点「打烊」、没有加钱。
// 中间：第 2 天后回地图逛小铺（买一样，第 3 天营业时马上用上）、翻图鉴；第 4 天后刷新页面（退出再打开），存档还在。
// 截图存到 e2e-shots/fullgame/（每天营业中一张、结算一张、结尾剧情两张、第二章的开头和地图），每次跑覆盖。
import { expect, test, type Page } from '@playwright/test';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  IPHONE_15_PLUS_HOME_VIEWPORT,
  IPHONE_15_PLUS_INSETS,
  expectNoProblems,
  findButton,
  openGame,
  tapGame,
  waitForScene,
  watchProblems,
} from './helpers';
import { cardTexts, findInCard, mapPins, playDay, readDay, readSave, sceneTexts, type DayRun, type MapPin } from './dayBot';
import { playStory, waitMap, waitNote } from './ch2Play';
import { BACK_TO_OLD_STREET } from '../src/data/ch2/map';
import { SHOP } from '../src/data/shop';
import { DEX } from '../src/data/dex';
import { DAYS } from '../src/data/days';

const SHOTS = join(import.meta.dirname, '..', 'e2e-shots', 'fullgame');
const shot = (name: string) => join(SHOTS, name);

test.use({ viewport: IPHONE_15_PLUS_HOME_VIEWPORT });

/** 结算单上星星亮完以后写的那一句（src/scenes/day/panels.ts 的 resultsPanel） */
const VERDICT = ['再试一次吧', '一颗星，开张大吉！', '两颗星，真不错！', '三颗星！太厉害了！'];

/** 等到写着这几个字的按钮出现（弹窗弹出来要一会儿），再像手指一样点下去 */
async function tapWhenShown(page: Page, sceneKey: string, label: RegExp): Promise<void> {
  let at: { x: number; y: number } | null = null;
  await expect
    .poll(async () => (at = await findButton(page, sceneKey, label)), { message: `${sceneKey} 画面上等不到按钮 ${label}`, timeout: 15_000 })
    .not.toBeNull();
  // 弹窗展开的动画（0.26 秒）放完再点，免得点在正在变大的按钮边上
  await page.waitForTimeout(300);
  at = await findButton(page, sceneKey, label);
  expect(at, `${sceneKey} 画面上的按钮 ${label} 又不见了`).not.toBeNull();
  await tapGame(page, at!.x, at!.y);
}

/** 等画面的淡入淡出放完（截图前：不然截到的是半黑的画面） */
async function waitCamera(page: Page, sceneKey: string): Promise<void> {
  await page.waitForFunction((k) => {
    const g = (window as unknown as { __game: { scene: { getScene(k: string): unknown } } }).__game;
    const s = g.scene.getScene(k) as { cameras: { main: { fadeEffect: { isRunning: boolean } } } };
    return !s.cameras.main.fadeEffect.isRunning;
  }, sceneKey);
}

/** 等到营业画面换成第 day 天、刚打开（还没开门） */
async function waitDay(page: Page, day: number): Promise<void> {
  await page.waitForFunction(
    (d) => {
      const g = (window as unknown as { __game?: { scene: { isActive(k: string): boolean; getScene(k: string): unknown } } }).__game;
      if (!g?.scene.isActive('Day')) return false;
      const s = g.scene.getScene('Day') as { plan?: { day: number }; stage?: string; modal?: string | null };
      return s.plan?.day === d && s.stage === 'intro' && s.modal !== 'leaving';
    },
    day,
    { timeout: 20_000 },
  );
}

/** 结算单：等星星亮完那一句出来，核对星数、合计、存档，截一张图 */
async function checkResults(page: Page, run: DayRun): Promise<void> {
  const verdict = VERDICT[run.stars];
  await expect
    .poll(async () => (await sceneTexts(page, 'Day')).some((t) => t.text === verdict), { message: `第 ${run.day} 天结算单上等不到「${verdict}」`, timeout: 15_000 })
    .toBe(true);
  const all = await sceneTexts(page, 'Day');
  const texts = all.map((t) => t.text);
  // 账单每一行：左边写名字，右边同一高度写「N 文」。合计的数字滚完以后是这一天赚的钱
  // （打开结算单 0.3 秒后滚 0.9 秒，星星那一句出来时早滚完了）。一行一行对（名字右边同一高度的那个数）：
  // 只看画面上有没有「N 文」这几个字的话，合计写错了、但别的行正好是这个数时也会过
  const row = (label: string): string[] | null => {
    const l = all.find((t) => t.text === label);
    return l ? all.filter((t) => t !== l && t.x > l.x && t.x - l.x < 600 && Math.abs(t.y - l.y) < 6 && / 文$/.test(t.text)).map((t) => t.text) : null;
  };
  expect(run.income + run.tips + run.comboBonus, '规则算的茶钱 + 小费 + 连击奖励应该等于合计').toBe(run.total);
  expect(row('茶钱'), '结算单上「茶钱」那一行').toEqual([`${run.income} 文`]);
  expect(row('小费'), '结算单上「小费」那一行').toEqual([`${run.tips} 文`]);
  expect(row('连击奖励'), '结算单上「连击奖励」那一行').toEqual([`${run.comboBonus} 文`]);
  expect(row('合计'), `结算单上的合计应该是 ${run.total} 文`).toEqual([`${run.total} 文`]);
  expect(texts).toContain(`招待了 ${run.servedCount} 位客人　最多连击 ${run.bestCombo} 位`);
  const save = await readSave(page);
  expect(save?.days[String(run.day)]?.bestStars, `存档里第 ${run.day} 天的星星`).toBe(run.stars);
  expect(save?.days[String(run.day)]?.bestTotal).toBe(run.total);
  await page.screenshot({ path: shot(`day${run.day}-results.png`) });
}

/** 读地图画面的状态（只读：面板开没开、是不是正在重画） */
async function mapState(page: Page): Promise<{ shop: boolean; dex: boolean; dexCurrent: string | null; card: boolean; busy: boolean }> {
  return page.evaluate(() => {
    type Panel = { isOpen(): boolean; current?: () => string | null } | undefined;
    const g = (window as unknown as { __game: { scene: { getScene(k: string): unknown } } }).__game;
    const m = g.scene.getScene('Map') as { shop?: Panel; dex?: Panel; card?: Panel; dirty?: boolean; redrawQueued?: boolean; leaving?: boolean };
    return {
      shop: m.shop?.isOpen() ?? false,
      dex: m.dex?.isOpen() ?? false,
      dexCurrent: m.dex?.isOpen() ? (m.dex.current?.() ?? null) : null,
      card: m.card?.isOpen() ?? false,
      // 买了东西、看了图鉴以后，面板关上 0.2 秒后整页重画：这中间别点
      busy: m.dirty === true || m.redrawQueued === true || m.leaving === true,
    };
  });
}

async function waitMapIdle(page: Page): Promise<void> {
  await expect
    .poll(async () => {
      const m = await mapState(page);
      return !m.shop && !m.dex && !m.card && !m.busy;
    }, { message: '地图上的面板关不上、或者一直在重画', timeout: 10_000 })
    .toBe(true);
}

/** 地图上的印章（等它画好） */
async function pinsOnMap(page: Page): Promise<MapPin[]> {
  await expect.poll(async () => (await mapPins(page)).length, { message: '地图上一枚印章都没有' }).toBeGreaterThan(0);
  return mapPins(page);
}

/** 点地图上第 day 天的印章，在日卡上点「开门营业 ▶」 */
async function enterDayFromMap(page: Page, day: number): Promise<void> {
  const pin = (await pinsOnMap(page)).find((p) => p.label === String(day));
  expect(pin, `地图上没有第 ${day} 天的印章`).toBeTruthy();
  expect(pin!.locked, `第 ${day} 天的印章还锁着`).toBe(false);
  await tapGame(page, pin!.x, pin!.y);
  await expect.poll(async () => (await mapState(page)).card, { message: `点了第 ${day} 天的印章，日卡没弹出来` }).toBe(true);
  await expect
    .poll(async () => (await sceneTexts(page, 'Map')).some((t) => t.text.startsWith(`第 ${day} 天「`)), { message: `日卡上应该写着第 ${day} 天` })
    .toBe(true);
  await tapWhenShown(page, 'Map', /^开门营业 ▶$/);
  await waitDay(page, day);
}

/** 结算单出来以后（结算单的按钮）：「下一天 ▶」 */
async function nextDay(page: Page, day: number): Promise<void> {
  await tapWhenShown(page, 'Day', /^下一天 ▶$/);
  await waitDay(page, day + 1);
}

function describeRun(r: DayRun): string {
  return (
    `第 ${r.day} 天：${r.total} 文、${r.stars} 星（目标 ${DAYS[r.day].targets.join(' / ')}），招待 ${r.servedCount}/${r.customers} 位、` +
    `生气走了 ${r.angryCount} 位、最多连击 ${r.bestCombo}；营业 ${Math.round(r.gameMs / 1000)} 秒（游戏里），真实用时 ${Math.round(r.realMs / 1000)} 秒，` +
    `点了 ${r.taps} 下${r.notes.length ? `；注意：${r.notes.join('；')}` : ''}`
  );
}

test('从标题一直玩到第 5 天的结尾剧情，再去第二章的地图、回老街：只靠手指点，不卡住、不报错，每天至少一星，存档、小铺、图鉴、刷新都正常', async ({ page }, testInfo) => {
  // 量过：×4 快进下一天真实时间约 30～40 秒，整条跑完约 3.5 分钟（地图、小铺、刷新、结尾剧情都算上）；留足余量
  test.setTimeout(10 * 60_000);
  rmSync(SHOTS, { recursive: true, force: true });
  mkdirSync(SHOTS, { recursive: true });
  const problems = watchProblems(page);
  const runs: DayRun[] = [];
  const play = async (day: number) => {
    // 第 1 天手把手教学时顺便试：教学没指着的东西点了没反应
    const run = await playDay(page, day, { fast: true, businessShot: shot(`day${day}-business.png`), probeTutorial: day === 1 });
    runs.push(run);
    console.log(describeRun(run));
    // 真的在玩：每天都招待了大半的客人（不是挂机等关门）
    expect(run.servedCount, `第 ${day} 天只招待了 ${run.servedCount} 位`).toBeGreaterThanOrEqual(Math.ceil(run.customers / 2));
    expect(run.stars, `第 ${day} 天没拿到星星（${run.total} 文，一星要 ${DAYS[day].targets[0]} 文）`).toBeGreaterThanOrEqual(1);
    await checkResults(page, run);
    return run;
  };

  await test.step('标题「开张营业」→ 第 1 天：开门对话、手把手教学、营业，一星以上', async () => {
    await openGame(page, { debug: true, standalone: true, insets: IPHONE_15_PLUS_INSETS, save: null });
    await waitForScene(page, 'Title');
    // 存档清空了：标题上是「开张营业」，没有「继续营业」
    expect(await findButton(page, 'Title', /^继续营业$/)).toBeNull();
    await tapWhenShown(page, 'Title', /^开张营业$/);
    await waitDay(page, 1);
    const run = await play(1);
    // 教学时点了教学没指着的东西（菊花罐、小木桶）都没反应：两样都真的试过了（试的时候不对，playDay 当场报错）
    expect(run.tutProbes, '第 1 天手把手教学：「只能点教学指着的东西」没试到').toEqual(['canister', 'give']);
    // 教学走完了（教完三段说明、点「开门迎客」才记成学过）
    expect(run.modals, '第 1 天应该有教学说明').toContain('tut');
    expect((await readSave(page))?.seen).toContain('tut-1');
  });

  await test.step('结算单「下一天」→ 第 2 天（蒸笼、门口排队），一星以上', async () => {
    await nextDay(page, 1);
    await play(2);
  });

  let bought: (typeof SHOP)[number] | undefined;
  await test.step('回地图：小铺买一样、翻图鉴，再从地图进第 3 天', async () => {
    await tapWhenShown(page, 'Day', /^回到地图$/);
    await waitForScene(page, 'Map');
    // 第一次来地图：一句怎么用，点「好的」
    await tapWhenShown(page, 'Map', /^好的$/);
    await expect.poll(async () => (await readSave(page))?.seen.includes('map-intro')).toBe(true);
    await waitMapIdle(page);
    const pins = await pinsOnMap(page);
    const byLabel = (l: string) => pins.find((p) => p.label === l);
    expect(byLabel('1')?.stars, '地图上第 1 天的星星').toBe(runs[0].stars);
    expect(byLabel('2')?.stars, '地图上第 2 天的星星').toBe(runs[1].stars);
    expect(byLabel('3')?.locked, '第 3 天应该开了').toBe(false);
    expect(byLabel('4')?.locked, '第 4 天应该还锁着').toBe(true);
    expect(byLabel('5')?.locked, '第 5 天应该还锁着').toBe(true);
    expect(byLabel('结尾'), '还没打完第 5 天，不该有结尾的印章').toBeUndefined();

    // ---- 小铺：买一样买得起的升级（先挑长嘴铜壶：柜台上的水壶会换成铜壶），钱不够就挑便宜的 ----
    const before = (await readSave(page))!;
    const order = ['kettle', 'dish', 'lanterns'];
    bought = order.map((id) => SHOP.find((it) => it.id === id)!).find((it) => it.price <= before.wallet);
    expect(bought, `钱包里只有 ${before.wallet} 文，小铺里一样都买不起`).toBeTruthy();
    await tapWhenShown(page, 'Map', /^小铺$/);
    await expect.poll(async () => (await mapState(page)).shop, { message: '小铺没打开' }).toBe(true);
    if (bought!.kind === 'decor') await tapWhenShown(page, 'Map', /^装修$/);
    await expect
      .poll(() => findInCard(page, 'Map', bought!.name, /^买下$/), { message: `小铺里找不到「${bought!.name}」的「买下」` })
      .not.toBeNull();
    await page.waitForTimeout(300);
    const buyAt = (await findInCard(page, 'Map', bought!.name, /^买下$/))!;
    await tapGame(page, buyAt.x, buyAt.y);
    await expect.poll(async () => (await readSave(page))?.owned, { message: `点了「买下」，存档里没有「${bought!.name}」` }).toContain(bought!.id);
    const after = (await readSave(page))!;
    expect(after.wallet, '买东西扣的钱').toBe(before.wallet - bought!.price);
    // 买的那一张卡片改成买过了（看这一张卡片里的字：别的卡片上有这几个字不算），「买下」没有了
    const ownedText = bought!.kind === 'upgrade' ? '✓ 已经用上了' : '✓ 摆在店里';
    await expect
      .poll(() => cardTexts(page, 'Map', bought!.name), { message: `「${bought!.name}」的卡片上应该写着「${ownedText}」` })
      .toEqual(expect.arrayContaining([ownedText]));
    expect(await cardTexts(page, 'Map', bought!.name), `买过的「${bought!.name}」卡片上不该还有「买下」`).not.toContain('买下');
    await expect.poll(async () => (await sceneTexts(page, 'Map')).some((t) => t.text === `钱包里有 ${after.wallet} 文`)).toBe(true);
    await page.screenshot({ path: shot('map-shop.png') });
    await tapWhenShown(page, 'Map', /^关上$/);
    await waitMapIdle(page);
    // 地图左上角的钱包也跟着变了（面板关上以后重画）
    await expect.poll(async () => (await sceneTexts(page, 'Map')).some((t) => t.text === `钱包里有 ${after.wallet} 文`)).toBe(true);

    // ---- 图鉴：打开、点另一格翻一页、关上 ----
    await tapWhenShown(page, 'Map', /^图鉴$/);
    await expect.poll(async () => (await mapState(page)).dex, { message: '图鉴没打开' }).toBe(true);
    const first = (await mapState(page)).dexCurrent;
    expect(first, '图鉴打开时应该翻在开了的一页上').not.toBeNull();
    const firstEntry = DEX.find((e) => e.id === first)!;
    // 第 1、2 天打过了：这两天的茶点都开了。挑一格和现在这一页不是同一天的（一开始是绿茶，挑第 2 天的小笼包）：
    // 详情上「第 N 天的菜单上有它」翻过去以后会变，才看得出右边真的换了一页（同是第 1 天的红茶，这一行翻没翻都一样）
    const other = DEX.find((e) => e.day <= 2 && e.day !== firstEntry.day)!;
    await page.waitForTimeout(300);
    const tile = await findInCard(page, 'Map', other.name, null);
    expect(tile, `图鉴里找不到「${other.name}」那一格`).not.toBeNull();
    await tapGame(page, tile!.x, tile!.y);
    await expect.poll(async () => (await mapState(page)).dexCurrent, { message: `点了「${other.name}」，图鉴没翻过去` }).toBe(other.id);
    // 右边的详情换成了这一页：名字有两处（格子上一处、详情上一处）、写着第几天，上一页的那一天不见了
    await expect
      .poll(async () => {
        const t = (await sceneTexts(page, 'Map')).map((x) => x.text);
        return { name: t.filter((x) => x === other.name).length, day: t.includes(`第 ${other.day} 天的菜单上有它`), oldDay: t.includes(`第 ${firstEntry.day} 天的菜单上有它`) };
      }, { message: `图鉴右边的详情没换成「${other.name}」` })
      .toEqual({ name: 2, day: true, oldDay: false });
    await page.screenshot({ path: shot('map-dex.png') });
    await tapWhenShown(page, 'Map', /^关上$/);
    await waitMapIdle(page);
    expect((await readSave(page))?.seen).toEqual(expect.arrayContaining([`dex-${first}`, `dex-${other.id}`]));

    await enterDayFromMap(page, 3);
  });

  await test.step('第 3 天（蜜罐淋蜜）：小铺买的东西马上用上，一星以上', async () => {
    const s = (await readDay(page))!;
    if (bought!.id === 'kettle') {
      // 长嘴铜壶：柜台上换成铜壶，泡一杯 2 秒
      expect(s.kettleTexture).toBe('kettle_brass');
      expect(s.plan.brewMs).toBe(2000);
    } else if (bought!.id === 'dish') {
      expect(s.plan.patiencePct).toBe(115);
    } else {
      expect(s.plan.tipBonus).toBe(1);
    }
    await play(3);
  });

  await test.step('「下一天」→ 第 4 天（学生妹妹一次两样），一星以上', async () => {
    await nextDay(page, 3);
    await play(4);
  });

  await test.step('刷新页面（退出再打开）：标题是「继续营业」，地图上前几天的星星还在，从地图进第 5 天', async () => {
    await page.reload();
    await waitForScene(page, 'Title');
    expect(await findButton(page, 'Title', /^开张营业$/), '玩过以后标题上不该再是「开张营业」').toBeNull();
    await tapWhenShown(page, 'Title', /^继续营业$/);
    await waitForScene(page, 'Map');
    await waitMapIdle(page);
    const pins = await pinsOnMap(page);
    for (const r of runs) {
      expect(pins.find((p) => p.label === String(r.day))?.stars, `刷新以后地图上第 ${r.day} 天的星星`).toBe(r.stars);
    }
    expect(pins.find((p) => p.label === '5')?.locked, '第 5 天应该开了').toBe(false);
    // 地图上的钱包：四天赚的钱减去买东西花的
    const wallet = runs.reduce((a, r) => a + r.total, 0) - bought!.price;
    expect((await sceneTexts(page, 'Map')).map((t) => t.text)).toContain(`钱包里有 ${wallet} 文`);
    await enterDayFromMap(page, 5);
    // 刷新以后小铺买的东西还在用
    if (bought!.id === 'kettle') expect((await readDay(page))!.kettleTexture).toBe('kettle_brass');
  });

  await test.step('第 5 天（庙会前夜，一次三样），一星以上', async () => {
    await play(5);
  });

  await test.step('「看结尾 ▶」：结尾剧情一句一句点完，到「完」，纸签上两个按钮', async () => {
    expect(await findButton(page, 'Day', /^下一天 ▶$/), '第 5 天是最后一天，不该有「下一天」').toBeNull();
    await tapWhenShown(page, 'Day', /^看结尾 ▶$/);
    await waitForScene(page, 'Story');
    const seen = new Set<string>();
    let total = 0;
    let shots = 0;
    const t0 = Date.now();
    for (;;) {
      expect(Date.now() - t0, '结尾剧情点了两分钟还没完').toBeLessThan(120_000);
      const s = await page.evaluate(() => {
        const g = (window as unknown as { __game: { scene: { getScene(k: string): unknown } } }).__game;
        const st = g.scene.getScene('Story') as {
          started: boolean; fading: boolean; atEnd: boolean; page: number; line: number; full: string;
          lineText?: { text: string }; ending: { pages: { lines: unknown[] }[] };
        };
        return {
          started: st.started, fading: st.fading, atEnd: st.atEnd, page: st.page, line: st.line,
          full: st.full, shown: st.lineText?.text ?? '', counts: st.ending.pages.map((p) => p.lines.length),
        };
      });
      total = s.counts.reduce((a, b) => a + b, 0);
      if (s.atEnd) break;
      if (!s.started || s.fading) {
        await page.waitForTimeout(150);
        continue;
      }
      seen.add(`${s.page}:${s.line}`);
      // 第一张插图的第一句、最后一张插图的第一句，整句出来以后各截一张
      const last = s.counts.length - 1;
      const shotLine = s.line === 0 && ((s.page === 0 && shots === 0) || (s.page === last && shots === 1));
      if (shotLine && s.shown !== s.full) {
        // 要截图的这一句：等字自己出完，不点（读完状态到点下去之间字正好出完的话，这一下就翻到下一句了，截不到，
        // 后面 shots 是 2 的检查会时好时坏）
        await page.waitForTimeout(100);
        continue;
      }
      if (shotLine) {
        shots++;
        await waitCamera(page, 'Story');
        await page.screenshot({ path: shot(`ending-${shots}.png`) });
      }
      // 点画面中间翻页（右上角是「跳过」，不点它）
      const vp = page.viewportSize()!;
      await page.touchscreen.tap(vp.width / 2, vp.height / 2);
      await page.waitForTimeout(200);
    }
    expect(shots).toBe(2);
    expect(seen.size, '结尾剧情应该每一句都看到').toBe(total);
    await expect.poll(async () => (await sceneTexts(page, 'Story')).some((t) => t.text === '完'), { message: '最后的纸签上没有「完」' }).toBe(true);
    await page.screenshot({ path: shot('ending-end.png') });
    expect((await readSave(page))?.seen).toContain('ending-5');
    expect(await findButton(page, 'Story', /^回到地图$/), '纸签上应该有「回到地图」').not.toBeNull();
    // 纸签弹出来 0.75 秒内点按钮不算（防连点）：等一下再点
    await page.waitForTimeout(900);
    await tapWhenShown(page, 'Story', /^去河边茶亭 ▶$/);
  });

  await test.step('「去河边茶亭 ▶」：第二章的开头剧情 → 第二章的地图，第 1 天开着；「◀ 回老街」，地图上有「结尾」', async () => {
    // 上一段剧情还没淡完：等换成第二章的开头
    await expect.poll(() => page.evaluate(() => {
      const g = (window as unknown as { __game: { scene: { isActive(k: string): boolean; getScene(k: string): { ending: { id: string } } } } }).__game;
      return g.scene.isActive('Story') ? g.scene.getScene('Story').ending.id : '';
    }), { message: '点了「去河边茶亭」，第二章的开头没放出来', timeout: 30_000 }).toBe('c2-open');
    await playStory(page, 'c2-open', SHOTS);
    await waitNote(page);
    await tapWhenShown(page, 'Map', /^好的$/);
    await waitMapIdle(page);
    const river = await pinsOnMap(page);
    expect(river.map((p) => p.label).sort(), '第二章的地图上八天').toEqual(['1', '2', '3', '4', '5', '6', '7', '8']);
    for (const p of river) expect(p.locked, `第二章第 ${p.label} 天：只有第 1 天开着`).toBe(p.label !== '1');
    // 同一个钱包带过来：五天赚的钱减去买东西花的
    const wallet = runs.reduce((a, r) => a + r.total, 0) - bought!.price;
    expect((await sceneTexts(page, 'Map')).map((t) => t.text)).toEqual(expect.arrayContaining(['第二章　河边茶亭', `钱包里有 ${wallet} 文`]));
    await waitCamera(page, 'Map');
    await page.screenshot({ path: shot('map2.png') });
    await tapWhenShown(page, 'Map', new RegExp(`^${BACK_TO_OLD_STREET}$`));
    await waitMap(page, 1);
    await waitMapIdle(page);
    const pins = await pinsOnMap(page);
    expect(pins.find((p) => p.label === '结尾'), '地图上应该出现「结尾」的印章').toBeTruthy();
    for (const r of runs) expect(pins.find((p) => p.label === String(r.day))?.stars, `去过第二章回来，老街第 ${r.day} 天的星星`).toBe(r.stars);
    await waitCamera(page, 'Map');
    await page.screenshot({ path: shot('map-ending.png') });
  });

  const summary = runs.map(describeRun);
  writeFileSync(join(SHOTS, 'summary.json'), JSON.stringify({ runs, bought: bought?.id, problems }, null, 2));
  await testInfo.attach('每天的成绩', { body: summary.join('\n'), contentType: 'text/plain' });
  expectNoProblems(problems);
});
