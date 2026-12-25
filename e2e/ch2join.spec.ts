// 两章接起来的地方：从第一章的结尾过去、打完五天的老存档怎么知道有新的一章、没打完的看不到第二章、
// 去第二章的那道门（图慢、图没下来、一直没动静、网站刚换版、图都在）、两张地图来回走、一个钱包两边用、
// 标题上「还在下载」那两行字、手快的人（纸签刚弹出来就点、一进地图就点开小卡、小铺）。
// 营业怎么玩在 ch2early、ch2late，第二章的地图和小铺在 ch2map，共用的在 ch2Play.ts
import { join } from 'node:path';
import { expect, test, type Page, type Route } from '@playwright/test';
import { BACK_TO_OLD_STREET, GO_TO_PAVILION, MAP2_INTRO, PAVILION_NEWS } from '../src/data/ch2/map';
import { PAVILION_DAY1 } from '../src/data/ch2/pavilionDays';
import { CARRIED, PAVILION_SHOP, SHOP2_INTRO } from '../src/data/ch2/shop';
import { shopItem } from '../src/data/shop';
import {
  CH1_DONE, PLUS, QUIET, SE, ch2Save, closeCard, continueGame, dirFor, enterDay, expectNoInnerNumbers, goToOldStreet, goToPavilion, missingArt, openCh2, pinsOn,
  playStory, readSave, reopenCh2, settleMap, shotMap, starsOn, tapPin, textsOf, waitMap, waitNote, watchAll, type Ch2Save, type Screen,
} from './ch2Play';
import { cardTexts, findInCard, mapPins, readDay } from './dayBot';
import { expectNoProblems, findButton, openGame, tapButton, tapGame, waitForScene } from './helpers';
import { layoutProblems, measure, settle, tapTopButton, topButton, waitTopButton } from './screensUtil';

// 一份里的几条同时跑（--workers=2）：各开各的浏览器，存档不串
test.describe.configure({ mode: 'parallel' });

type Win = {
  __game: { scene: { isActive(k: string): boolean; getScene(k: string): unknown } };
  __gate?: boolean[];
};

// ---------------- 存档 ----------------

const rec = (bestStars: number) => ({ bestStars, bestTotal: 300, plays: 1 });

/** v0.5.1 打完五天的老存档，和 tests/rules/joinChapters.test.ts 的 OLD_SAVE 一字不差 */
const OLD_SAVE: Ch2Save = {
  version: 3, wallet: 1288,
  days: { 1: rec(3), 2: rec(3), 3: rec(2), 4: rec(3), 5: rec(1) },
  settings: { relaxed: false, musicVolume: 0.6, sfxVolume: 0.8 },
  seen: ['tut-1', 'map-intro', 'story-2', 'tut-2', 'story-3', 'tut-3', 'story-4', 'tut-4', 'story-5', 'tut-5', 'ending-5'],
  owned: ['kettle', 'dish', 'layers', 'phono', 'lantern'], off: ['lantern'],
};

/** 五天都打过、结尾没看过 */
const BEFORE_ENDING: Ch2Save = { ...OLD_SAVE, days: { ...CH1_DONE }, seen: OLD_SAVE.seen.filter((id) => id !== 'ending-5') };

/** 第二章开着、没去过，那一句也说过了：从老街的牌子过去，先过门再放开头 */
const AT_THE_SIGN: Ch2Save = { ...OLD_SAVE, seen: [...OLD_SAVE.seen, PAVILION_NEWS.seen] };

// ---------------- 地图上的小动作 ----------------

const oneLine = (texts: string[]): string[] => texts.map((t) => t.replace(/\n/g, ''));

/** 等一张说明出来，看写的是不是这一句（不点） */
async function noteSays(page: Page, say: string): Promise<void> {
  await waitNote(page);
  expect(oneLine(await textsOf(page, 'Map'))).toContain(say);
}

async function okNote(page: Page): Promise<void> {
  await tapTopButton(page, 'Map', /^好的$/);
  await waitTopButton(page, 'Map', /^好的$/, false);
}

/** 说明最晚是进来 0.9 秒以后弹：等过了，看没有弹 */
async function noNote(page: Page, why: string): Promise<void> {
  await page.waitForTimeout(1500);
  expect(await findButton(page, 'Map', /^好的$/), why).toBeNull();
}

/** 顶上那块牌子的右上角有没有「新」（图鉴、小铺的「新」在下面，不算） */
async function signIsNew(page: Page): Promise<boolean> {
  const { items } = await measure(page, 'Map');
  const sign = items.find((it) => it.kind === 'button' && it.label === GO_TO_PAVILION);
  expect(sign, `地图顶上应该有「${GO_TO_PAVILION}」`).toBeTruthy();
  return items.some((it) => it.kind === 'text' && it.label === '新' && Math.abs((it.game.l + it.game.r) / 2 - sign!.game.r) < 70 && it.game.t < sign!.game.b);
}

/** 老街上「结尾」的印章：没有小卡，点了直接进剧情 */
async function tapOldEnding(page: Page): Promise<void> {
  await settleMap(page);
  const pin = (await pinsOn(page)).find((p) => p.label === '结尾');
  expect(pin, '老街上没有「结尾」的印章').toBeTruthy();
  await tapGame(page, (pin!.game.l + pin!.game.r) / 2, (pin!.game.t + pin!.game.b) / 2);
  await waitForScene(page, 'Story');
}

const backToTitle = async (page: Page): Promise<void> => {
  await settleMap(page);
  await tapTopButton(page, 'Map', /^回到门口$/);
  await waitForScene(page, 'Title');
};

/** 一个字都没提第二章 */
const expectNoCh2Words = (texts: string[], where: string): void =>
  expect(texts.filter((t) => /第二章|河边|茶亭|老街 ?▶|去河/.test(t)), `${where}：还没开的第二章不该提起`).toEqual([]);

// ---------------- 营业画面 ----------------

const dayModal = async (page: Page): Promise<string | null | undefined> => (await readDay(page))?.modal;

/** 从老街的地图进一天（小对话、教学都看过了的），点「开门营业」 */
async function openOldDay(page: Page, day: number): Promise<void> {
  await settleMap(page);
  await tapPin(page, String(day));
  await settleMap(page);
  await tapTopButton(page, 'Map', /^开门营业 ▶$/);
  await waitForScene(page, 'Day');
  await expect.poll(() => dayModal(page), { message: '应该出今天的目标单' }).toBe('open');
  await settle(page, 'Day');
  await tapTopButton(page, 'Day', /^开门营业$/);
  await expect.poll(async () => (await readDay(page))?.stage).toBe('business');
}

/** 营业到一半：「暂停」→「回到地图」 */
async function leaveHalfway(page: Page): Promise<void> {
  await page.waitForTimeout(2500);
  await tapButton(page, 'Day', /^暂停$/);
  await expect.poll(() => dayModal(page)).toBe('pause');
  await settle(page, 'Day');
  await tapTopButton(page, 'Day', /^回到地图$/);
}

/** 马上打烊（调试的按钮，一位客人都没招待：零颗星），等结算单写完 */
async function closeAtOnce(page: Page): Promise<string[]> {
  await tapButton(page, 'Day', /^打烊$/);
  await expect.poll(() => dayModal(page)).toBe('results');
  await expect.poll(() => textsOf(page, 'Day'), { message: '结算单上一直没写评语' }).toContain('再试一次吧');
  await settle(page, 'Day');
  return textsOf(page, 'Day');
}

// ---------------- 小铺 ----------------

async function openShopAt(page: Page, tab: string): Promise<void> {
  await settleMap(page);
  await tapTopButton(page, 'Map', /^小铺$/);
  await waitTopButton(page, 'Map', new RegExp(`^${tab}$`));
  await settleMap(page);
  await tapTopButton(page, 'Map', new RegExp(`^${tab}$`));
  await page.waitForTimeout(450);
}

async function buy(page: Page, id: string): Promise<void> {
  const { name } = shopItem(id)!;
  const at = await findInCard(page, 'Map', name, /^买下$/);
  expect(at, `「${name}」的卡片上没有「买下」`).not.toBeNull();
  await tapGame(page, at!.x, at!.y);
  await expect.poll(async () => (await readSave(page)).owned, { message: `点了「买下」，存档里没有「${name}」` }).toContain(id);
}

/** 关上小铺，等地图重画完（钱包、「新」字） */
async function closeShop(page: Page): Promise<void> {
  await closeCard(page);
  await page.waitForTimeout(500);
}

const USED = '✓ 已经用上了';

// ---------------- 去第二章的那道门 ----------------

const GATE = {
  walking: '正往河边走……',
  wait: '正在准备河边的画面，第一次去会久一点',
  slow: '网络有点慢。可以先回老街，等一会儿再来',
  stuck: '还没走到河边',
  lost: '有几张图没下载下来，请检查一下网络',
  retry: '再试一次',
  gone: '游戏刚更新过，请点「重新打开」',
  reopen: '重新打开',
};

/** 从现在起，每过一次门记一笔：出没出过等待的画面 */
const watchGate = (page: Page): Promise<void> => page.evaluate(() => {
  const w = window as unknown as Win;
  w.__gate = [];
  const gate = w.__game.scene.getScene('Gate') as { shown: boolean; events: { on(e: string, f: () => void): void } };
  gate.events.on('shutdown', () => w.__gate!.push(gate.shown));
});
const gateLog = (page: Page): Promise<boolean[]> => page.evaluate(() => (window as unknown as Win).__gate!);

/** 后台下的图（assets/later/）怎么给：放行几张、拖住、断掉哪几张。都在离线缓存管不到的地方，所以要配 serviceWorkers: 'block' */
class LaterNet {
  /** 还能放行几张，放完的都拖住 */
  quota = Infinity;
  /** 这几张一来就断掉（写文件名，不带后面那串字） */
  lose: string[] = [];
  /** 这几张网站上已经没有了（404） */
  gone: string[] = [];
  /** 要过哪些 */
  asked: string[] = [];
  private held: Route[] = [];

  static async on(page: Page): Promise<LaterNet> {
    const net = new LaterNet();
    await page.route(/\/assets\/later\/[^/]+\.webp$/, async (route) => {
      const name = route.request().url().split('/').pop()!.slice(0, -'-12345678.webp'.length);
      net.asked.push(name);
      if (net.lose.includes(name)) await route.abort('failed');
      else if (net.gone.includes(name)) await route.fulfill({ status: 404, body: '' });
      else if (net.quota > 0) {
        net.quota--;
        await route.continue();
      } else net.held.push(route);
    });
    return net;
  }

  /** 再放行 n 张（先放拖着的） */
  async give(n = Infinity): Promise<void> {
    const now = this.held.splice(0, n);
    this.quota = n - now.length;
    // 场景关掉以后，有的请求已经不要了
    await Promise.all(now.map((r) => r.continue().catch(() => {})));
  }

  /** 营业、地图用的图要过哪些（插图不算） */
  get askedArt(): string[] {
    return this.asked.filter((n) => !/^c\d_/.test(n)).sort();
  }
}

/** 纸上的字和按钮都在纸里面：等待画面的纸不接点击，layoutProblems 量不到它的边 */
async function outsideGatePaper(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    type Rect = { left: number; right: number; top: number; bottom: number };
    type Obj = { type: string; text?: string; list?: Obj[]; getBounds?: () => Rect };
    const scene = (window as unknown as Win).__game.scene.getScene('Gate') as { children: { list: Obj[] } };
    const box = scene.children.list.find((o) => o.type === 'Container')!;
    const [sheet, ...rest] = box.list!;
    const p = sheet.getBounds!();
    return rest.filter((o) => o.getBounds).flatMap((o) => {
      const b = o.getBounds!();
      const inside = b.left >= p.left + 20 && b.right <= p.right - 20 && b.top >= p.top + 20 && b.bottom <= p.bottom - 20;
      return inside ? [] : [o.text ?? o.list?.find((c) => c.text)?.text ?? o.type];
    });
  });
}

/** 等门上写着这个标题、这句话；停稳了量排版、截图，按钮正好是这几个。返回写着百分之几 */
async function checkGate(page: Page, S: Screen, path: string, title: string, say: string, buttons: string[]): Promise<number> {
  await expect.poll(() => page.evaluate(() => (window as unknown as Win).__game.scene.isActive('Gate')), { message: '应该停在去第二章的门口' }).toBe(true);
  await expect.poll(async () => oneLine(await textsOf(page, 'Gate')), { message: `门上应该写着「${title}」「${say}」`, timeout: 25_000 }).toEqual(expect.arrayContaining([title, say]));
  const m = await settle(page, 'Gate');
  await page.screenshot({ path });
  expect(layoutProblems(m, S.insets), `门的排版（${path}）`).toEqual([]);
  expect(await outsideGatePaper(page), `出了纸（${path}）`).toEqual([]);
  expect(await missingArt(page, 'Gate'), `门上缺图（${path}）`).toBe(0);
  expect(m.items.filter((it) => it.kind === 'button').map((it) => it.label).sort(), '门上的按钮').toEqual([...buttons].sort());
  const percent = (await textsOf(page, 'Gate')).map((t) => /^(\d+)%$/.exec(t)).find((x) => x);
  expect(percent, '门上应该写着百分之几').toBeTruthy();
  const n = Number(percent![1]);
  expect(n, '还没齐，不该写 100%').toBeLessThan(100);
  return n;
}

/**
 * 打开游戏之前先空转一圈。模拟的浏览器横着开时，头一次竖过来它不认（orientation 还是横的，空白的网页也这样），第二次起才认；
 * 不先转这一圈，后面 turnGate 等不到「请把手机横过来」
 */
async function turnBlank(page: Page, S: Screen): Promise<void> {
  await page.setViewportSize({ width: S.viewport.height, height: S.viewport.width });
  await page.setViewportSize(S.viewport);
}
/** 转一圈回来：竖过来（盖着「请把手机横过来」）再横回去；再换成矮一点的屏（工具栏伸出来）。每次重排完都量一遍 */
async function turnGate(page: Page, S: Screen, dir: string, name: string, title: string, say: string, buttons: string[]): Promise<void> {
  const { width, height } = S.viewport;
  await page.setViewportSize({ width: height, height: width });
  await expect(page.getByText('请把手机横过来').first()).toBeVisible();
  await page.setViewportSize(S.viewport);
  await expect(page.getByText('请把手机横过来').first()).toBeHidden();
  await checkGate(page, S, join(dir, `${name}-turned.png`), title, say, buttons);
  await page.setViewportSize({ width, height: height - 50 });
  await checkGate(page, S, join(dir, `${name}-short.png`), title, say, buttons);
  await page.setViewportSize(S.viewport);
  await checkGate(page, S, join(dir, `${name}-again.png`), title, say, buttons);
}

/** 从老街的牌子走到门口（图没齐，会停在那里） */
async function toGate(page: Page): Promise<void> {
  await settleMap(page);
  await tapTopButton(page, 'Map', GO_TO_PAVILION);
}

const backFromGate = async (page: Page): Promise<void> => {
  await tapTopButton(page, 'Gate', BACK_TO_OLD_STREET);
  await waitMap(page, 1);
};

/** 关掉离线缓存以后，Playwright 自己会打一句警告，不算 */
const own = (problems: string[]): string[] => problems.filter((p) => !/Service Worker registration blocked by Playwright/.test(p));

// ---------------- 测试 ----------------

/** 从第一章的结尾过去（两种屏都走） */
async function fromEnding(page: Page, S: Screen): Promise<void> {
  const problems = watchAll(page);
  const dir = dirFor(S, 'join-ending');
  await openGame(page, { debug: true, standalone: true, insets: S.insets, save: BEFORE_ENDING });
  await continueGame(page);
  await waitMap(page, 1);
  await noteSays(page, PAVILION_NEWS.say);
  await okNote(page);
  await tapOldEnding(page);
  await playStory(page, 'ending-5', dir, true);
  await playStory(page, 'c2-open', dir);
  await noteSays(page, MAP2_INTRO.say);
  await okNote(page);
  const texts = await shotMap(page, S, join(dir, '10-map2.png'));
  expect(texts).toEqual(expect.arrayContaining(['第二章　河边茶亭', '钱包里有 1288 文', BACK_TO_OLD_STREET]));
  const pins = await mapPins(page);
  expect(pins.map((p) => [p.label, p.locked]).sort(), '第 1 天开着，后面的一天一天开').toEqual([['1', false], ...['2', '3', '4', '5', '6', '7', '8'].map((d) => [d, true])]);
  expect((await readSave(page)).seen).toEqual(expect.arrayContaining(['ending-5', 'c2-open']));

  // 回到门口，「继续营业」；关掉再打开：都回到第二章，开头不重放
  await backToTitle(page);
  await continueGame(page);
  await waitMap(page, 2);
  await noNote(page, '用法说过了，不再说');
  await reopenCh2(page);

  // 回老街再看一遍结尾：跳过也到纸签，两个按钮都在；这次点「回到地图」，回的是老街
  await goToOldStreet(page);
  await tapOldEnding(page);
  await expect.poll(() => findButton(page, 'Story', /^跳过$/)).not.toBeNull();
  await page.waitForTimeout(900);
  await tapTopButton(page, 'Story', /^跳过$/);
  await waitTopButton(page, 'Story', /^接着看$/);
  await settle(page, 'Story');
  await tapTopButton(page, 'Story', /^跳过$/);
  await waitTopButton(page, 'Story', /^回到地图$/);
  await page.waitForTimeout(1800);
  const m = await settle(page, 'Story');
  await page.screenshot({ path: join(dir, '20-card.png') });
  expect(m.items.filter((it) => it.kind === 'button').map((it) => it.label), '纸签上的两个按钮，从左到右').toEqual(['回到地图', '去河边茶亭 ▶']);
  expect(await textsOf(page, 'Story')).toEqual(expect.arrayContaining(['第一章', '老街小茶馆', '完', '接下来：第二章「河边茶亭」']));
  expect(layoutProblems(m, S.insets), '纸签的排版').toEqual([]);
  await tapTopButton(page, 'Story', /^回到地图$/);
  await waitMap(page, 1);
  expectNoProblems(problems);
}

/**
 * 图慢：停在门口，写着百分之几；转屏重排；多来几张就往上走；回老街，再来接着等；图齐了就进去。
 * 一直没动静说网络慢（realWait：真的等满 15 秒；不然把「上一张什么时候到的」往前拨）
 */
async function slowGate(page: Page, S: Screen, realWait: boolean): Promise<void> {
  const problems = watchAll(page);
  const dir = dirFor(S, 'join-gate-slow');
  const net = await LaterNet.on(page);
  net.quota = 40;
  await turnBlank(page, S);
  await openGame(page, { debug: true, standalone: true, insets: S.insets, save: AT_THE_SIGN });
  await continueGame(page);
  await waitMap(page, 1);
  await toGate(page);
  const only = [BACK_TO_OLD_STREET];
  const first = await checkGate(page, S, join(dir, '01-wait.png'), GATE.walking, GATE.wait, only);
  expect(first, '来了 40 张，不该是 0%').toBeGreaterThan(0);
  await turnGate(page, S, dir, '02', GATE.walking, GATE.wait, only);
  let from = Date.now();
  await net.give(12);
  await expect.poll(() => checkGate(page, S, join(dir, '03-more.png'), GATE.walking, GATE.wait, only), { message: '又来了几张，百分数应该往上走' }).toBeGreaterThan(first);

  // 一直没动静
  if (realWait) {
    await page.waitForTimeout(Math.max(0, from + 12_000 - Date.now()));
    expect(await textsOf(page, 'Gate'), '还不到 15 秒，不说网络慢').toContain(GATE.wait);
  } else {
    await page.evaluate(() => {
      ((window as unknown as Win).__game.scene.getScene('Gate') as { movedAt: number }).movedAt -= 15_000;
    });
  }
  const slow = await checkGate(page, S, join(dir, '04-slow.png'), GATE.walking, GATE.slow, only);
  if (realWait) expect(Date.now() - from, '一张都没到，满 15 秒才说').toBeGreaterThanOrEqual(15_000);
  await turnGate(page, S, dir, '05-slow', GATE.walking, GATE.slow, only);
  // 又到了一张：换回原来那句
  from = Date.now();
  await net.give(1);
  await checkGate(page, S, join(dir, '06-moving.png'), GATE.walking, GATE.wait, only);

  // 回老街：牌子还在、还带「新」；再来接着等，到了的不用重下
  await backFromGate(page);
  await noNote(page, '说过的那一句不再说');
  expect(await signIsNew(page), '还没去成，牌子上还是「新」').toBe(true);
  net.asked = [];
  await toGate(page);
  const again = await checkGate(page, S, join(dir, '07-again.png'), GATE.walking, GATE.wait, only);
  expect(again, '到了的图还在，不从头来').toBeGreaterThanOrEqual(slow);
  await net.give();
  await waitForScene(page, 'Story');
  await playStory(page, 'c2-open', dir);
  await noteSays(page, MAP2_INTRO.say);
  await okNote(page);
  await shotMap(page, S, join(dir, '08-map2.png'));
  expectNoProblems(own(problems));
}

/**
 * 请求发出去就没了回音（既不成功也不报错）：引擎会一直等，门自己停下来，给「再试一次」；再试只补缺的，进得去。
 * 切到别的 App 的那一段不算在「多久没动静」里
 */
async function deadGate(page: Page, S: Screen): Promise<void> {
  const problems = watchAll(page);
  const dir = dirFor(S, 'join-gate-dead');
  const net = await LaterNet.on(page);
  net.quota = 40;
  await openGame(page, { debug: true, standalone: true, insets: S.insets, save: AT_THE_SIGN });
  await continueGame(page);
  await waitMap(page, 1);
  await toGate(page);
  const only = [BACK_TO_OLD_STREET];
  const at = await checkGate(page, S, join(dir, '01-wait.png'), GATE.walking, GATE.wait, only);
  /** 把门记着的几个时刻往前拨 */
  const back = (names: string[], ms: number) => page.evaluate(([keys, n]) => {
    const gate = (window as unknown as Win).__game.scene.getScene('Gate') as unknown as Record<string, number>;
    for (const k of keys) gate[k] -= n;
  }, [names, ms] as const);

  // 切出去一分钟再回来：上一帧也是一分钟以前，中间的不算
  await back(['tickAt', 'movedAt', 'aliveAt'], 60_000);
  await page.waitForTimeout(500);
  await checkGate(page, S, join(dir, '02-back-from-other-app.png'), GATE.walking, GATE.wait, only);
  // 离开的时候图也到了（那几个时刻是新的）：补上离开的时间，不能跑到现在的后面去，不然「再试一次」也晚出来这么久
  await back(['tickAt'], 60_000);
  await page.waitForTimeout(500);
  const ahead = await page.evaluate(() => {
    const gate = (window as unknown as Win).__game.scene.getScene('Gate') as { movedAt: number; aliveAt: number };
    return Math.max(gate.movedAt, gate.aliveAt) - performance.now();
  });
  expect(ahead, '记着的时刻跑到将来去了（毫秒）').toBeLessThanOrEqual(0);

  // 一直开着、45 秒没动静
  await back(['movedAt', 'aliveAt'], 45_000);
  const stuck = await checkGate(page, S, join(dir, '03-dead.png'), GATE.stuck, GATE.lost, [BACK_TO_OLD_STREET, GATE.retry]);
  expect(stuck, '到了的图还在').toBeGreaterThanOrEqual(at);

  const had = net.asked.slice(0, 40); // 前 40 张放行了
  net.asked = [];
  await net.give(); // 原来卡住的那些已经不要了，放开也没有用
  await tapTopButton(page, 'Gate', GATE.retry);
  await waitForScene(page, 'Story');
  expect(net.askedArt.length, '「再试一次」要重新去要').toBeGreaterThan(0);
  expect(net.askedArt.filter((n) => had.includes(n)), '只补缺的，到了的不重下').toEqual([]);
  await playStory(page, 'c2-open', dir);
  await noteSays(page, MAP2_INTRO.say);
  await okNote(page);
  await shotMap(page, S, join(dir, '04-map2.png'));
  expectNoProblems(own(problems));
}

/** 网站刚换了新版，旧图已经没有了（404）：再试多少次都没用，说清楚，给「重新打开」 */
async function goneGate(page: Page, S: Screen): Promise<void> {
  const dir = dirFor(S, 'join-gate-gone');
  const net = await LaterNet.on(page);
  net.gone = ['boat_a', 'map2', 'river_back'];
  await openGame(page, { debug: true, standalone: true, insets: S.insets, save: AT_THE_SIGN });
  await continueGame(page);
  await waitMap(page, 1);
  await toGate(page);
  await checkGate(page, S, join(dir, '01-gone.png'), GATE.stuck, GATE.gone, [BACK_TO_OLD_STREET, GATE.reopen]);
  // 能回老街；再来还是这一句
  await backFromGate(page);
  await toGate(page);
  await checkGate(page, S, join(dir, '02-again.png'), GATE.stuck, GATE.gone, [BACK_TO_OLD_STREET, GATE.reopen]);
  net.gone = [];
  await page.evaluate(() => { (window as unknown as { __before: boolean }).__before = true; });
  await tapTopButton(page, 'Gate', GATE.reopen);
  await expect.poll(() => page.evaluate(() => (window as unknown as { __before?: boolean }).__before ?? false).catch(() => true), { message: '整页应该重新打开' }).toBe(false);
  await waitForScene(page, 'Title');
  await continueGame(page);
  await waitMap(page, 1);
  await toGate(page);
  await waitForScene(page, 'Story');
}

// ---------------- 手快的人 ----------------

/** 地图一建好就把计时停住：0.45 秒里手快的人点得到，机器人不一定 */
const holdMap = (page: Page, on: boolean): Promise<void> => page.evaluate((v) => {
  const map = (window as unknown as Win).__game.scene.getScene('Map') as { time: { paused: boolean }; events: { once(e: string, f: () => void): void } };
  if (v) map.events.once('create', () => { map.time.paused = true; });
  else map.time.paused = false;
}, on);

/** 从现在起，数说明的那张纸（「好的」）弹出来几次 */
const countNotes = (page: Page): Promise<void> => page.evaluate(() => {
  type Obj = { text?: string; list?: Obj[] };
  const map = (window as unknown as Win).__game.scene.getScene('Map') as { children: { list: Obj[] }; events: { on(e: string, f: () => void): void } };
  const has = (o: Obj): boolean => o.text === '好的' || !!o.list?.some(has);
  const w = window as unknown as { __notes: number };
  w.__notes = 0;
  let was = false;
  map.events.on('postupdate', () => {
    const now = map.children.list.some(has);
    if (now && !was) w.__notes++;
    was = now;
  });
});

/** 有几张没下来：说清楚、能再试；还是不行就还在门口，能回老街；网好了只补缺的几张，进得去 */
async function brokenGate(page: Page, S: Screen): Promise<void> {
  const problems = watchAll(page);
  const dir = dirFor(S, 'join-gate-broken');
  const net = await LaterNet.on(page);
  net.lose = ['boat_a', 'map2', 'river_back'];
  await turnBlank(page, S);
  await openGame(page, { debug: true, standalone: true, insets: S.insets, save: AT_THE_SIGN });
  await continueGame(page);
  await waitMap(page, 1);
  await toGate(page);
  const both = [BACK_TO_OLD_STREET, GATE.retry];
  const at = await checkGate(page, S, join(dir, '01-broken.png'), GATE.stuck, GATE.lost, both);
  expect(at, '只缺三张').toBeGreaterThan(90);
  await turnGate(page, S, dir, '02', GATE.stuck, GATE.lost, both);

  // 网还没好：再试也一样，还停在门口
  net.asked = [];
  await tapTopButton(page, 'Gate', GATE.retry);
  await expect.poll(() => new Set(net.askedArt).size, { message: '「再试一次」应该又去要了' }).toBe(net.lose.length);
  await checkGate(page, S, join(dir, '03-still.png'), GATE.stuck, GATE.lost, both);
  // 回老街，再来
  await backFromGate(page);
  await toGate(page);
  await checkGate(page, S, join(dir, '04-back-again.png'), GATE.stuck, GATE.lost, both);

  // 网好了，但是慢：只要缺的三张，等的时候没有「再试一次」；到齐就进去
  const lost = net.lose;
  net.lose = [];
  net.quota = 0;
  net.asked = [];
  await tapTopButton(page, 'Gate', GATE.retry);
  await checkGate(page, S, join(dir, '05-retry.png'), GATE.walking, GATE.wait, [BACK_TO_OLD_STREET]);
  expect(net.askedArt, '只补缺的那几张').toEqual(lost);
  await net.give();
  await waitForScene(page, 'Story');
  await playStory(page, 'c2-open', dir);
  await noteSays(page, MAP2_INTRO.say);
  await okNote(page);
  await shotMap(page, S, join(dir, '06-map2.png'));
  expectNoProblems(own(problems));
}

test.describe(PLUS.name, () => {
  test.use({ viewport: PLUS.viewport });
  test.setTimeout(240_000);

  test('第一章的结尾看完，纸签上「去河边茶亭 ▶」：第二章的开头 → 第二章的地图；回标题、关掉再开，「继续营业」都回第二章', ({ page }) => fromEnding(page, PLUS));

  test('v0.5.1 打完五天的老存档：老街上说一次「外婆要带你去看老茶亭」（没点「好的」就再说），牌子带「新」；过去以后钱、星星、升级一样不少', async ({ page }) => {
    const problems = watchAll(page);
    const S = PLUS;
    const dir = dirFor(S, 'join-old-save');
    const stars = async () => [await starsOn(page, 1), await starsOn(page, 2), await starsOn(page, 3), await starsOn(page, 4), await starsOn(page, 5)];
    await openGame(page, { debug: true, standalone: true, insets: S.insets, save: OLD_SAVE });
    await continueGame(page);
    await waitMap(page, 1);
    await noteSays(page, PAVILION_NEWS.say);
    await shotMap(page, S, join(dir, '01-news.png'));
    expect(await readSave(page), '光是打开、看地图，存档一个字都不改').toEqual(OLD_SAVE);
    // 没点「好的」就关掉了：下次再说
    await page.reload();
    await continueGame(page);
    await waitMap(page, 1);
    await noteSays(page, PAVILION_NEWS.say);
    await okNote(page);
    expect(await shotMap(page, S, join(dir, '02-sign.png'))).toContain('钱包里有 1288 文');
    expect(await stars()).toEqual([3, 3, 2, 3, 1]);
    expect(await signIsNew(page), '没去过，牌子带「新」').toBe(true);
    // 点过了：不再说
    await page.reload();
    await continueGame(page);
    await waitMap(page, 1);
    await noNote(page, '点过「好的」，不该再说');
    expect(await signIsNew(page), '还没去，还带「新」').toBe(true);

    await goToPavilion(page);
    await playStory(page, 'c2-open', dir);
    await noteSays(page, MAP2_INTRO.say);
    await okNote(page);
    expect(await shotMap(page, S, join(dir, '03-map2.png'))).toContain('钱包里有 1288 文');
    await tapTopButton(page, 'Map', /^小铺$/);
    await noteSays(page, SHOP2_INTRO.say);
    await okNote(page);
    await tapTopButton(page, 'Map', /^老四样$/);
    await page.waitForTimeout(450);
    await shotMap(page, S, join(dir, '04-carried.png'));
    for (const id of CARRIED) {
      const card = await cardTexts(page, 'Map', shopItem(id)!.name);
      if (OLD_SAVE.owned.includes(id)) expect(card, `「${id}」老店买过，这边也用上了`).toContain(USED);
      else expect(card, `「${id}」没买过，这边也能买`).toContain('买下');
    }
    await closeShop(page);

    // 回老街：去过了，牌子上没有「新」，那一句也不说
    await goToOldStreet(page);
    await noNote(page, '去过了，不用再说怎么去');
    expect(await signIsNew(page), '去过了，牌子上不带「新」').toBe(false);
    expect(await shotMap(page, S, join(dir, '05-old-street.png'))).toContain('钱包里有 1288 文');
    expect(await stars()).toEqual([3, 3, 2, 3, 1]);
    const { seen, ...now } = await readSave(page);
    const { seen: before, ...then } = OLD_SAVE;
    expect(now, '钱、星星、设置、升级、收起来的东西一样不少').toEqual(then);
    expect(seen.slice(0, before.length), '看过的提示都还记着').toEqual(before);
    expectNoProblems(problems);
  });

  test('只打到第 4 天：老街上没有牌子、没有那句话；第 5 天零颗星也一样，结算单上没有「看结尾」，哪里都不提第二章', async ({ page }) => {
    const problems = watchAll(page);
    const S = PLUS;
    const dir = dirFor(S, 'join-not-open');
    const { 5: _, ...four } = OLD_SAVE.days;
    await openGame(page, { debug: true, standalone: true, insets: S.insets, save: { ...OLD_SAVE, days: four, seen: OLD_SAVE.seen.filter((id) => id !== 'ending-5') } });
    await waitForScene(page, 'Title');
    expectNoCh2Words(await textsOf(page, 'Title'), '标题');
    const plain = async (name: string) => {
      await waitMap(page, 1);
      await noNote(page, '第二章没开，老街上什么都不说');
      expectNoCh2Words(await shotMap(page, S, join(dir, `${name}.png`)), '老街的地图');
      const { items } = await measure(page, 'Map');
      expect(items.filter((it) => it.kind === 'button').map((it) => it.label).sort(), '地图上只有下面一排四个按钮').toEqual(['图鉴', '回到门口', '小铺', '设置'].sort());
      expect((await mapPins(page)).map((p) => [p.label, p.locked])).toEqual([1, 2, 3, 4, 5].map((d) => [String(d), false]));
    };
    await continueGame(page);
    await plain('01-day4-done');

    await openOldDay(page, 5);
    const results = await closeAtOnce(page);
    await page.screenshot({ path: join(dir, '02-results.png') });
    expectNoCh2Words(results, '结算单');
    expect((await measure(page, 'Day')).items.filter((it) => it.kind === 'button').map((it) => it.label).sort(), '没拿到星：没有「看结尾」，也没有「下一天」').toEqual(['回到地图', '再试一次'].sort());
    await tapTopButton(page, 'Day', /^回到地图$/);
    await plain('03-day5-no-star');
    expect((await readSave(page)).days['5'], '第 5 天打过了，零颗星').toMatchObject({ bestStars: 0, plays: 1 });
    // 「继续营业」照旧是老街
    await page.reload();
    await continueGame(page);
    await plain('04-reopened');
    expectNoProblems(problems);
  });

  test('图都在的时候，过门不出等待的画面；第二章打到一半、打完都回第二章的地图，老街的一天回老街', async ({ page }) => {
    const problems = watchAll(page);
    const S = PLUS;
    const dir = dirFor(S, 'join-days');
    await openCh2(page, S, ch2Save({ seen: [...QUIET, 'story-6', 'tut-1', 'story-1'] }));
    await enterDay(page, { S, plan: PAVILION_DAY1, dir, noStory: true });
    await leaveHalfway(page);
    await waitMap(page, 2);
    expect((await readSave(page)).days['6'], '半路回来的不记成绩').toBeUndefined();

    await enterDay(page, { S, plan: PAVILION_DAY1, dir, noStory: true });
    expectNoInnerNumbers(await closeAtOnce(page), '结算单');
    await page.screenshot({ path: join(dir, '10-results.png') });
    await tapTopButton(page, 'Day', /^回到地图$/);
    await waitMap(page, 2);
    expect((await readSave(page)).days['6']).toMatchObject({ bestStars: 0, plays: 1 });

    await goToOldStreet(page);
    await openOldDay(page, 1);
    await leaveHalfway(page);
    await waitMap(page, 1);
    expect((await readSave(page)).days['1'], '老街的成绩没动').toEqual(CH1_DONE['1']);

    // 图都载入过了：从牌子、从标题过门，都是一闪而过
    await watchGate(page);
    await goToPavilion(page);
    await backToTitle(page);
    await continueGame(page);
    await waitMap(page, 2);
    expect(await gateLog(page), '过了两次门，都没出等待的画面').toEqual([false, false]);
    expectNoProblems(problems);
  });

  test('一个钱包、四样老升级两边通用：第二章买的，老街写着买过了；老街买的，第二章也用上了', async ({ page }) => {
    const problems = watchAll(page);
    const S = PLUS;
    const dir = dirFor(S, 'join-shop');
    const [here, there] = ['fire', 'dish'].map((id) => shopItem(id)!);
    await openCh2(page, S, ch2Save({ wallet: 1000 }));
    await openShopAt(page, '老四样');
    await buy(page, here.id);
    expect(await cardTexts(page, 'Map', here.name)).toContain(USED);
    await closeShop(page);
    let wallet = 1000 - here.price;
    expect(await shotMap(page, S, join(dir, '01-map2.png'))).toContain(`钱包里有 ${wallet} 文`);

    await goToOldStreet(page);
    expect(await shotMap(page, S, join(dir, '02-old-street.png')), '同一个钱包').toContain(`钱包里有 ${wallet} 文`);
    await openShopAt(page, '升级');
    await shotMap(page, S, join(dir, '03-old-shop.png'));
    const card = await cardTexts(page, 'Map', here.name);
    expect(card, `「${here.name}」在第二章买过了`).toContain(USED);
    expect(card).not.toContain('买下');
    for (const it of PAVILION_SHOP) expect(await cardTexts(page, 'Map', it.name), `「${it.name}」只在茶亭卖`).toBeNull();
    await buy(page, there.id);
    await closeShop(page);
    wallet -= there.price;

    await goToPavilion(page);
    await openShopAt(page, '老四样');
    expect(await shotMap(page, S, join(dir, '04-shop2.png')), '同一个钱包').toContain(`钱包里有 ${wallet} 文`);
    for (const id of CARRIED) {
      const texts = await cardTexts(page, 'Map', shopItem(id)!.name);
      if (id === here.id || id === there.id) expect(texts, `「${id}」买过了`).toContain(USED);
      else expect(texts, `「${id}」没买过`).not.toContain(USED);
    }
    const save = await readSave(page);
    expect(save.wallet).toBe(wallet);
    expect([...save.owned].sort()).toEqual([here.id, there.id].sort());
    expectNoProblems(problems);
  });
});

test.describe(`${PLUS.name}，图还没下好`, () => {
  test.use({ viewport: PLUS.viewport, serviceWorkers: 'block' });
  test.setTimeout(240_000);
  test('图来得慢：停在「正往河边走……」，转屏不坏，满 15 秒没动静说网络慢；回老街再来接着等，齐了就进去', ({ page }) => slowGate(page, PLUS, true));
  test('几张图没下来：「还没走到河边」，能再试、能回老街；网好了只补缺的几张，进得去', ({ page }) => brokenGate(page, PLUS));
  test('请求没了回音：45 秒没动静就停下来给「再试一次」，切到别的 App 的时间不算；再试只补缺的，进得去', ({ page }) => deadGate(page, PLUS));
  test('网站刚换了新版，旧图没有了：说「游戏刚更新过」，点「重新打开」以后进得去', ({ page }) => goneGate(page, PLUS));
});

test.describe('手快的人', () => {
  test.use({ viewport: PLUS.viewport });
  test.setTimeout(240_000);

  /** 打完五天、老街的用法看过了、河边那一句还没说过 */
  const TO_TELL = ch2Save({ wallet: 1000, owned: [], seen: ['map-intro', 'ending-5'] });
  const toMapHeld = async (page: Page): Promise<void> => {
    await openGame(page, { debug: true, standalone: true, insets: PLUS.insets, save: TO_TELL });
    await waitForScene(page, 'Title');
    await holdMap(page, true);
    await continueGame(page);
    await waitMap(page, 1);
    await settleMap(page);
  };

  test('一进老街就点开了日卡：那一句不盖上来，关上日卡再说；日卡开着时屏幕变了，也不漏掉', async ({ page }) => {
    const problems = watchAll(page);
    await toMapHeld(page);
    await tapPin(page, '1');
    await settleMap(page);
    await holdMap(page, false);
    await page.waitForTimeout(1500);
    expect(await findButton(page, 'Map', /^好的$/), '日卡开着，说明不该盖上来').toBeNull();
    const { width, height } = PLUS.viewport;
    await page.setViewportSize({ width, height: height - 50 });
    await settleMap(page);
    await page.waitForTimeout(1500);
    expect(await findButton(page, 'Map', /^好的$/), '重排以后日卡还开着，说明不该盖上来').toBeNull();
    // 不用 closeCard：它要等暗底没了，可是日卡一关说明就来，又带着一层暗底
    await tapTopButton(page, 'Map', /^关上$/);
    await noteSays(page, PAVILION_NEWS.say);
    await expect.poll(() => findButton(page, 'Map', /^关上$/), { message: '日卡应该关上了' }).toBeNull();
    expectNoProblems(problems);
  });

  test('一进老街就点开小铺买了一样：关上以后那一句只弹一次，不闪', async ({ page }) => {
    const problems = watchAll(page);
    await toMapHeld(page);
    await tapTopButton(page, 'Map', /^小铺$/);
    await waitTopButton(page, 'Map', /^升级$/);
    await settleMap(page);
    await buy(page, 'dish');
    await countNotes(page);
    // 关上的那一刻，说话的计时正好到点
    await page.evaluate(() => {
      const map = (window as unknown as Win).__game.scene.getScene('Map') as { isPanelOpen(): boolean; sayNote(): void; events: { on(e: string, f: () => void): void }; __said?: boolean };
      map.events.on('update', () => {
        if (map.__said || map.isPanelOpen()) return;
        map.__said = true;
        map.sayNote();
      });
    });
    await holdMap(page, false);
    await closeCard(page);
    await noteSays(page, PAVILION_NEWS.say);
    await page.waitForTimeout(1500);
    expect(await page.evaluate(() => (window as unknown as { __notes: number }).__notes), '那张纸弹出来几次').toBe(1);
    expectNoProblems(problems);
  });

  test('第一章结尾的纸签刚弹出来就点到两个按钮的都不算；过一会儿再点「去河边茶亭 ▶」才走', async ({ page }) => {
    const problems = watchAll(page);
    await openGame(page, { debug: true, standalone: true, insets: PLUS.insets, save: ch2Save({ seen: ch2Save().seen }) });
    await waitForScene(page, 'Title');
    // 直接放第一章的结尾，不走地图：这里只看纸签
    await page.evaluate(() => {
      const g = (window as unknown as Win).__game as unknown as { scene: { stop(k: string): void; start(k: string, d: object): void } };
      g.scene.stop('Title');
      g.scene.start('Story', { story: 'ending-5' });
    });
    await waitForScene(page, 'Story');
    await waitTopButton(page, 'Story', /^跳过$/);
    await page.waitForTimeout(900);
    await tapTopButton(page, 'Story', /^跳过$/);
    await waitTopButton(page, 'Story', /^接着看$/);
    await settle(page, 'Story');
    // 先停住纸签的钟，免得电脑忙的时候 0.75 秒一下就过了：把「什么时候弹出来的」一直按成现在
    type Ending = { events: { on(e: string, f: () => void): void }; time: { now: number }; endOpenedAt: number; leaving: boolean; __hold: boolean };
    await page.evaluate(() => {
      const s = (window as unknown as Win).__game.scene.getScene('Story') as Ending;
      s.__hold = true;
      s.events.on('update', () => {
        if (s.__hold) s.endOpenedAt = s.time.now;
      });
    });
    await tapTopButton(page, 'Story', /^跳过$/);
    await waitTopButton(page, 'Story', /^去河边茶亭 ▶$/);
    await settle(page, 'Story');
    const leaving = () => page.evaluate(() => ((window as unknown as Win).__game.scene.getScene('Story') as Ending).leaving);
    for (const label of [/^去河边茶亭 ▶$/, /^回到地图$/]) {
      const b = topButton(await measure(page, 'Story'), label);
      expect(b, `纸签上应该有 ${label}`).not.toBeNull();
      await tapGame(page, (b!.game.l + b!.game.r) / 2, (b!.game.t + b!.game.b) / 2);
      await page.waitForTimeout(900);
      expect(await leaving(), `刚弹出来时多点到 ${label} 的那一下不该算`).toBe(false);
    }
    await page.evaluate(() => {
      ((window as unknown as Win).__game.scene.getScene('Story') as Ending).__hold = false;
    });
    await page.waitForTimeout(900);
    await tapTopButton(page, 'Story', /^去河边茶亭 ▶$/);
    await waitMap(page, 2);
    expectNoProblems(problems);
  });
});

for (const S of [PLUS, SE]) {
  test.describe(`${S.name}，后台还没下完`, () => {
    test.use({ viewport: S.viewport });
    test.setTimeout(120_000);

    test('标题左下角写着还在下载、没网先玩第一章，排得下，不碰别的字和按钮', async ({ page }) => {
      const problems = watchAll(page);
      // 离线缓存被问「装到哪一步了」时，一直答「第一章齐了，后台的还没有」
      await page.addInitScript(() => {
        const post = ServiceWorker.prototype.postMessage;
        ServiceWorker.prototype.postMessage = function (this: ServiceWorker, msg: unknown, rest?: unknown) {
          const port = Array.isArray(rest) ? (rest[0] as MessagePort | undefined) : undefined;
          if ((msg as { type?: string } | null)?.type === 'STATUS' && port) port.postMessage({ type: 'STATUS', core: true, later: false });
          else post.call(this, msg, rest as never);
        } as typeof post;
      });
      await openGame(page, { debug: true, standalone: true, insets: S.insets, save: ch2Save({ wallet: 1288 }) });
      await waitForScene(page, 'Title');
      await expect.poll(() => textsOf(page, 'Title'), { timeout: 60_000, message: '标题上应该说后台还在下' }).toContain('音乐和第二章还在下载\n没网先玩第一章');
      const m = await settle(page, 'Title');
      await page.screenshot({ path: join(dirFor(S, 'join-title-partial'), '01-title.png') });
      expect(layoutProblems(m, S.insets), '标题的排版').toEqual([]);
      expectNoProblems(problems);
    });
  });
}

test.describe(SE.name, () => {
  test.use({ viewport: SE.viewport });
  test.setTimeout(240_000);
  test('小屏上：第一章的结尾 → 纸签两个按钮 → 第二章的开头 → 第二章的地图', ({ page }) => fromEnding(page, SE));
});

test.describe(`${SE.name}，图还没下好`, () => {
  test.use({ viewport: SE.viewport, serviceWorkers: 'block' });
  test.setTimeout(240_000);
  test('小屏上图来得慢：等待的几种画面都排得下，转屏不坏，齐了就进去', ({ page }) => slowGate(page, SE, false));
  test('小屏上几张图没下来：两个按钮都排得下，再试一次进得去', ({ page }) => brokenGate(page, SE));
});
