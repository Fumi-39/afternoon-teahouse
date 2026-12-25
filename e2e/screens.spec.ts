// 排版检查（CLAUDE.md 第 2、6 节）：横屏两种方向下，刘海 / 灵动岛和底部横条那一条里不能放按钮和要读的字；
// 主要按钮至少 48×48pt（设计单位 96）；宽一点、窄一点的屏幕都要铺满、不出屏幕、不互相挡住。
//
// 在六种屏幕上（e2e/screensUtil.ts 的 SCREENS）把每个画面都打开一遍，量出能点的东西和要读的字，
// 换成网页上的位置和真机的安全区域比，再截图存到 e2e-shots/screens/（同名 .json 里是量到的东西和问题）。
// 这一组测排版，不测流程：进营业画面用 __game 直接跳过去（调试版 ?debug=1），营业时调成 ×4 快进等客人坐满。
import { test, expect, type Page } from '@playwright/test';
import { GO_TO_PAVILION, PAVILION_NEWS } from '../src/data/ch2/map';
import { expectNoProblems, openGame, tapButton, tapGame, waitForScene, watchProblems } from './helpers';
import {
  SCREENS,
  fullSave,
  layoutProblems,
  measure,
  overlap,
  settle,
  shootAndRecord,
  tapTopButton,
  topButton,
  waitCover,
  waitTopButton,
  type Item,
  type Measure,
  type ScreenSpec,
} from './screensUtil';

type SceneKey = 'Title' | 'Map' | 'Day' | 'Story';

/** 读场景（Phaser 的私有字段用 unknown 加类型断言） */
type GameWin = { __game: { scene: { getScene(k: string): unknown; isActive(k: string): boolean; pause(k: string): void; resume(k: string): void } } };

/**
 * 量一个画面：等它停稳，检查排版，截图记下来。问题用 expect.soft 记（不停下，后面的画面接着量）。
 * mustHave：这个画面上一定要有的按钮（量不到说明没进到这个画面，检查就白做了）
 * known：已知的游戏问题（每一条都另有一条 test.fail 的测试盯着），量到了照样写进截图旁边的 .json，只是这里不算失败
 */
async function checkView(
  page: Page,
  S: ScreenSpec,
  key: SceneKey,
  view: string,
  mustHave: string[] = [],
  known?: (problem: string) => boolean,
): Promise<Measure> {
  const m = await settle(page, key);
  const all = layoutProblems(m, S.insets);
  const problems = known ? all.filter((p) => !known(p)) : all;
  await shootAndRecord(page, S, view, m, all);
  for (const label of mustHave) {
    expect(topButton(m, label), `${S.name}，${view}：画面上应该有按钮「${label}」`).not.toBeNull();
  }
  const taps = m.items.filter((it) => it.kind === 'button' || it.kind === 'target');
  const minPt = taps.length > 0 ? `${Math.min(...taps.map((it) => Math.min(it.client.r - it.client.l, it.client.b - it.client.t))).toFixed(1)}pt` : '（没有）';
  const knownNote = all.length > problems.length ? `（另有已知问题 ${all.length - problems.length} 条，不算失败）` : '';
  console.log(`[screens] ${S.id} ${view}：量了 ${m.items.length} 样，能点的最小 ${minPt}，问题 ${problems.length} 条${knownNote}`);
  expect.soft(problems, `${S.name}，${view}：\n${problems.join('\n')}`).toEqual([]);
  return m;
}

/**
 * 已知的游戏问题（2026-12-22 screens 量到、复查确认）：iPhone SE（568×320）的地图上，第 5 天的印章和「结尾」的印章
 * 能点的范围（印章外面再加 12 的一圈，是方的）在两枚印章之间叠了约 7×51 设计单位（约 2.6×19pt），
 * 这一小条在两枚印章画出来的圆外面。只放过这么大的：叠得更多、换了别的印章，照样算失败。
 * 下面 SE 那一条 test.fail 的测试专门盯着它，游戏修好以后那条会变红，到时候把这个和那条测试一起删掉
 */
function knownSeSealOverlap(problem: string): boolean {
  const m = /^能点的「(5|结尾)」 和 能点的「(5|结尾)」 叠在一起（([\d.]+)×([\d.]+) 设计单位）$/.exec(problem);
  return !!m && m[1] !== m[2] && Number(m[3]) <= 12 && Number(m[4]) <= 60;
}

/** 「全打完」的存档，老街上「外婆要带你去看老茶亭」那一句也说过了（不然进地图 0.9 秒后会弹出来，盖住要量的东西） */
function toldSave(): Record<string, unknown> {
  const save = fullSave();
  return { ...save, seen: [...(save.seen as string[]), PAVILION_NEWS.seen] };
}

function texts(m: Measure): Item[] {
  return m.items.filter((it) => it.kind === 'text');
}

/** 从当前画面跳到另一个画面（用当前场景自己的 scene.start：当前场景会关掉，不会两个叠着跑） */
async function jump(page: Page, from: SceneKey, to: SceneKey, data: object): Promise<void> {
  await page.evaluate(
    ({ from, to, data }) => {
      const s = (window as unknown as GameWin).__game.scene.getScene(from) as { scene: { start(k: string, d: object): void } };
      s.scene.start(to, data);
    },
    { from, to, data },
  );
  await waitForScene(page, to);
}

// ---------------- 营业画面 ----------------

interface DayInfo {
  stage: string;
  modal: string | null;
  width: number;
}

async function dayInfo(page: Page): Promise<DayInfo> {
  return page.evaluate(() => {
    const g = (window as unknown as GameWin).__game;
    const s = g.scene.getScene('Day') as { stage: string; modal: string | null; scale: { width: number } };
    return { stage: s.stage, modal: s.modal, width: s.scale.width };
  });
}

/** 等开门前的小对话这一句一个字一个字出完（storyDialog 把整句记在那行字的 data 'full' 里） */
async function waitDialogLineTyped(page: Page): Promise<void> {
  await page.waitForFunction(() => {
    type O = { type: string; text?: string; visible?: boolean; list?: O[]; data?: { get(k: string): unknown } | null };
    const s = (window as unknown as GameWin).__game.scene.getScene('Day') as { modal: string | null; children: { list: O[] } };
    if (s.modal !== 'story') return false;
    const typed = (list: O[]): boolean =>
      list.some((o) => {
        const full = o.data?.get('full');
        return (o.type === 'Text' && typeof full === 'string' && full.length > 0 && full === o.text) || (!!o.list && typed(o.list));
      });
    return typed(s.children.list);
  }, undefined, { timeout: 30_000 });
}

/** 一下一下点掉开门前的小对话（点在暗底上：字没出完就先出完，出完了就下一句），直到出现今天的目标单 */
async function tapThroughDialog(page: Page): Promise<void> {
  for (let i = 0; i < 60; i++) {
    const info = await dayInfo(page);
    if (info.modal !== 'story') break;
    await tapGame(page, info.width / 2, 120);
    await page.waitForTimeout(150);
  }
  await expect.poll(async () => (await dayInfo(page)).modal, { message: '小对话点完以后应该是今天的目标单' }).toBe('open');
}

interface WaitReq {
  /** 至少几个座位上的客人已经坐好、点单气泡弹完 */
  seats: number;
  /** 至少有一位点了这么多样（0：不管） */
  orderLen: number;
  /** 门口要有人排队（耐心条弹完） */
  queue: boolean;
}

/**
 * 等营业画面到了要量的样子，然后马上把场景停住（Phaser 的 scene.pause：不走时间、照样画），量和截图时画面不会变。
 * 有人正在走路（进门、出门、走到门口）时不停：等他站定
 */
async function waitAndFreeze(page: Page, req: WaitReq): Promise<void> {
  await page.waitForFunction(
    (r) => {
      type V = { seat: number | null; phase: string; mode: string; order: string[]; bubble: { visible: boolean; scaleX: number; alpha: number } };
      const g = (window as unknown as GameWin).__game;
      const s = g.scene.getScene('Day') as { stage: string; modal: string | null; views: Map<number, V> };
      if (s.stage !== 'business' || s.modal) return false;
      const vs = [...s.views.values()];
      const popped = (v: V) => v.bubble.visible && Math.abs(v.bubble.scaleX - 1) < 1e-3 && v.bubble.alpha > 0.99;
      if (vs.some((v) => v.phase === 'entering' || v.phase === 'leaving' || v.phase === 'queueing')) return false;
      const seated = vs.filter((v) => v.seat !== null && v.phase === 'waiting' && v.mode === 'order' && popped(v));
      if (new Set(seated.map((v) => v.seat)).size < r.seats) return false;
      if (r.orderLen > 0 && !seated.some((v) => v.order.length >= r.orderLen)) return false;
      if (r.queue && !vs.some((v) => v.seat === null && v.phase === 'queued' && v.mode === 'queue' && popped(v))) return false;
      g.scene.pause('Day');
      return true;
    },
    req,
    { timeout: 60_000 },
  );
}

async function unfreeze(page: Page): Promise<void> {
  await page.evaluate(() => (window as unknown as GameWin).__game.scene.resume('Day'));
}

/** 从标题画面跳到第 day 天：量开门对话和目标单（measureIntro 为 true 时），点掉它们，开门营业，调成 ×4 快进 */
async function openDay(page: Page, S: ScreenSpec, day: number, measureIntro: boolean): Promise<void> {
  await jump(page, 'Title', 'Day', { day });
  await waitDialogLineTyped(page);
  if (measureIntro) {
    const m = await checkView(page, S, 'Day', `day${day}-dialog`);
    expect(m.items.some((it) => it.kind === 'surface'), '开门对话的纸应该量到了').toBe(true);
    expect(texts(m).some((it) => it.label.includes('点一下继续')), '开门对话上应该有「点一下继续」').toBe(true);
  }
  await tapThroughDialog(page);
  await waitTopButton(page, 'Day', '开门营业');
  if (measureIntro) await checkView(page, S, 'Day', `day${day}-goal`, ['开门营业']);
  else await settle(page, 'Day');
  await tapTopButton(page, 'Day', '开门营业');
  await expect.poll(async () => dayInfo(page), { message: '点「开门营业」以后应该开始营业' }).toMatchObject({ stage: 'business', modal: null });
  await page.evaluate(() => {
    ((window as unknown as GameWin).__game.scene.getScene('Day') as { speed: number }).speed = 4;
  });
}

/** 营业中量到的东西：HUD 的字、暂停按钮、客人的气泡都要在（不然检查是白做的） */
function expectBusinessParts(m: Measure, day: number, bubbles: number): void {
  expect(topButton(m, '暂停'), '营业中应该有「暂停」').not.toBeNull();
  const hudTexts = texts(m).filter((it) => it.hud);
  expect(hudTexts.some((it) => it.label === `第 ${day} 天`), `HUD 上应该有「第 ${day} 天」`).toBe(true);
  expect(hudTexts.some((it) => /还有 \d+ 位客人|快打烊啦/.test(it.label)), 'HUD 上应该有「还有 N 位客人」').toBe(true);
  // 赚了多少钱一个数，三颗星下面各写一个目标：至少 4 个数
  expect(hudTexts.filter((it) => /^\d+$/.test(it.label)).length, 'HUD 上应该有钱数和三颗星的目标').toBeGreaterThanOrEqual(4);
  expect(m.items.filter((it) => it.kind === 'hud').length, 'HUD 的纸牌、金币、三颗星应该都量到了').toBeGreaterThanOrEqual(5);
  expect(m.items.filter((it) => it.kind === 'bubble').length, `应该量到至少 ${bubbles} 个客人的气泡`).toBeGreaterThanOrEqual(bubbles);
  expect(texts(m).some((it) => it.label === '绿茶'), '柜台上茶罐的名字应该量到了').toBe(true);
}

// ---------------- 测试 ----------------

test.describe('检查本身', () => {
  const S = SCREENS[0];
  test.use(S.use);

  test('排版检查能报出：进了刘海和横条、出了屏幕、按钮太小、按钮叠着、字叠着、气泡盖住 HUD、弹窗的纸盖住别的按钮、字出了纸', () => {
    const box = (l: number, t: number, r: number, b: number) => ({ l, t, r, b });
    let id = 1;
    const item = (kind: Item['kind'], label: string, client: { l: number; t: number; r: number; b: number }, extra: Partial<Item> = {}): Item => ({
      id: id++,
      kind,
      label,
      hud: false,
      ancestors: [],
      top: 1,
      // 这里 1 个设计单位 = 0.5pt（从桌面打开时）
      game: box(client.l * 2, client.t * 2, client.r * 2, client.b * 2),
      client,
      ...extra,
    });
    const m: Measure = {
      scene: 'Title', vw: 932, vh: 430, canvas: box(0, 0, 932, 430), unitPx: 0.5, coverTop: -1, signature: '',
      items: [
        item('button', '进了左边', box(30, 100, 130, 150)),
        item('button', '进了横条', box(300, 360, 400, 425)),
        item('button', '出了右边', box(880, 100, 940, 150)),
        item('button', '太小', box(500, 100, 540, 130)),
        item('button', '叠着甲', box(600, 200, 700, 250)),
        item('button', '叠着乙', box(650, 220, 750, 270)),
        item('text', '字甲', box(100, 300, 200, 330), { ink: box(210, 610, 390, 650) }),
        item('text', '字乙', box(150, 310, 250, 340), { ink: box(310, 630, 490, 670) }),
        item('hud', '左上角纸牌', box(70, 10, 240, 100), { hud: true }),
        item('bubble', '第 1 张桌子客人的点单', box(200, 50, 350, 140)),
      ],
    };
    // 弹窗的纸：盖住不在它里面的按钮要报；它里面的按钮、和它叠着的字不报；它里面的字伸出纸的边要报
    const paperItem = item('surface', '弹窗的纸 / 对话框', box(420, 280, 760, 345));
    m.items.push(
      paperItem,
      item('button', '纸里的按钮', box(430, 285, 530, 340), { ancestors: [paperItem.id] }),
      item('text', '纸上的字', box(560, 300, 640, 330)),
      item('button', '被纸盖住', box(700, 285, 800, 340)),
      item('text', '出了纸', box(600, 335, 700, 360), { ancestors: [paperItem.id] }),
    );
    const p = layoutProblems(m, { top: 0, right: 59, bottom: 21, left: 59 }).join('\n');
    expect(p).toContain('按钮「进了左边」 进了左边刘海那一条');
    expect(p).toContain('按钮「进了横条」 进了底部横条那一条');
    expect(p).toContain('按钮「出了右边」 出了屏幕');
    expect(p).toContain('按钮「出了右边」 进了右边刘海那一条');
    expect(p).toContain('按钮「太小」 太小');
    expect(p).toContain('按钮「叠着甲」 和 按钮「叠着乙」 叠在一起');
    expect(p).toContain('字「字甲」 和 字「字乙」 叠在一起');
    expect(p).toContain('HUD「左上角纸牌」 和 气泡「第 1 张桌子客人的点单」 叠在一起');
    expect(p).toContain('弹窗「弹窗的纸 / 对话框」 和 按钮「被纸盖住」 叠在一起');
    expect(p).toContain('字「出了纸」 出了弹窗「弹窗的纸 / 对话框」的边');
    // 没问题的不报：只有上面这些（「出了右边」一样东西报两条）
    expect(p.split('\n')).toHaveLength(10);
  });

  test('在真的画面上把「设置」挪进左边刘海、缩小，量出来的位置和按钮中心对得上，检查能报出来', async ({ page }) => {
    const problems = watchProblems(page);
    await openGame(page, { debug: true, standalone: S.standalone, insets: S.insets, save: null });
    await waitForScene(page, 'Title');
    const before = await settle(page, 'Title');
    expect(layoutProblems(before, S.insets)).toEqual([]);
    // 量出来的按钮范围和 helpers.findButton 找到的中心一致（换算没有错）
    const set = topButton(before, '设置')!;
    const center = await page.evaluate(() => {
      type O = { type: string; text?: string; list?: O[]; input?: { enabled: boolean } | null; getBounds(): { centerX: number; centerY: number } };
      const s = (window as unknown as GameWin).__game.scene.getScene('Title') as { children: { list: O[] } };
      const btn = s.children.list.find((o) => o.type === 'Container' && o.input?.enabled && o.list?.some((c) => c.text === '设置'));
      return btn ? { x: btn.getBounds().centerX, y: btn.getBounds().centerY } : null;
    });
    expect(center).not.toBeNull();
    expect(Math.abs((set.game.l + set.game.r) / 2 - center!.x)).toBeLessThan(1);
    expect(Math.abs((set.game.t + set.game.b) / 2 - center!.y)).toBeLessThan(1);
    // 让它像「有新版本」按钮那样一直左右轻轻摇：settle 照样要停得下来（以前按外接框比，摇着的按钮永远停不稳，测试会超时）
    await page.evaluate(() => {
      type O = { type: string; text?: string; list?: O[]; input?: { enabled: boolean } | null };
      const s = (window as unknown as GameWin).__game.scene.getScene('Title') as { children: { list: O[] }; tweens: { add(cfg: object): unknown } };
      const btn = s.children.list.find((o) => o.type === 'Container' && o.input?.enabled && o.list?.some((c) => c.text === '设置'));
      s.tweens.add({ targets: btn, angle: { from: -1.5, to: 1.5 }, duration: 600, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    });
    await settle(page, 'Title', 5_000);
    // 挪到画面最左边（左边刘海里）、缩成一半
    await page.evaluate(() => {
      type O = { type: string; text?: string; list?: O[]; input?: { enabled: boolean } | null; setPosition(x: number, y: number): void; setScale(s: number): void };
      const s = (window as unknown as GameWin).__game.scene.getScene('Title') as { children: { list: O[] } };
      const btn = s.children.list.find((o) => o.type === 'Container' && o.input?.enabled && o.list?.some((c) => c.text === '设置'));
      btn?.setPosition(80, 400);
      btn?.setScale(0.5);
    });
    const after = layoutProblems(await measure(page, 'Title'), S.insets).join('\n');
    expect(after).toContain('按钮「设置」 进了左边刘海那一条');
    expect(after).toContain('按钮「设置」 太小');
    expectNoProblems(problems);
  });
});

for (const S of SCREENS) {
  test.describe(S.name, () => {
    test.use(S.use);

    test('新存档的标题画面：「开张营业」「设置」和版本号都在安全区域里，不出屏幕、不重叠，按钮够大', async ({ page }) => {
      const problems = watchProblems(page);
      await openGame(page, { debug: true, standalone: S.standalone, insets: S.insets, save: null });
      await waitForScene(page, 'Title');
      const m = await checkView(page, S, 'Title', 'title-new', ['开张营业', '设置']);
      // 版本号也要量到（不然它跑出画面、看不见了，上面的检查也发现不了）
      expect(texts(m).some((it) => /^v\d+\.\d+\.\d+$/.test(it.label)), '标题画面右上角应该有版本号').toBe(true);
      expectNoProblems(problems);
    });

    test('老存档的标题画面「继续营业」和设置面板（轻松模式、两排音量），都不碰刘海和横条、不重叠', async ({ page }) => {
      const problems = watchProblems(page);
      await openGame(page, { debug: true, standalone: S.standalone, insets: S.insets, save: fullSave() });
      await waitForScene(page, 'Title');
      const cont = await checkView(page, S, 'Title', 'title-continue', ['继续营业', '设置']);
      expect(texts(cont).some((it) => it.label.includes('钱包里有 330 文')), '老存档的标题画面左下角应该写着钱包里有多少钱').toBe(true);

      // 设置面板（不在营业中：只有一个「好了」）
      await tapTopButton(page, 'Title', '设置');
      await waitTopButton(page, 'Title', '好了');
      const set = await checkView(page, S, 'Title', 'title-settings', ['好了', '－', '＋', '关']);
      expect(set.items.filter((it) => it.kind === 'button' && (it.label === '－' || it.label === '＋')).length, '音乐、音效各有一对「－」「＋」').toBe(4);
      await tapTopButton(page, 'Title', '好了');
      await waitCover(page, 'Title', false);
      expectNoProblems(problems);
    });

    test('地图（五天都有三颗星、老茶亭上「结尾」的印章、顶上「去河边茶亭」的牌子）：头一次来说的那一句、印章、牌子和下面一排按钮都在安全区域里、能点的范围不互相叠着', async ({ page }) => {
      const problems = watchProblems(page);
      await openGame(page, { debug: true, standalone: S.standalone, insets: S.insets, save: fullSave() });
      await waitForScene(page, 'Title');
      await jump(page, 'Title', 'Map', {});
      // 五天都过了，第二章开了：头一次回到老街说一句怎么去
      await waitTopButton(page, 'Map', '好的');
      const news = await checkView(page, S, 'Map', 'map-news', ['好的']);
      expect(texts(news).map((it) => it.label.replace(/⏎/g, '')), '说的是怎么去河边茶亭').toContain(PAVILION_NEWS.say);
      await tapTopButton(page, 'Map', '好的');
      await waitCover(page, 'Map', false);
      // SE 上第 5 天和「结尾」两枚印章的那一小条是已知的游戏问题（见 knownSeSealOverlap），由下面单独那条 test.fail 盯着；
      // 这里别的照样都查（以前整条标成 test.fail，SE 地图上别的问题也会一起被放过）
      const map = await checkView(page, S, 'Map', 'map', ['回到门口', '设置', '图鉴', '小铺', GO_TO_PAVILION], S.id === 'se' ? knownSeSealOverlap : undefined);
      const seals = map.items.filter((it) => it.kind === 'target');
      expect(seals.map((it) => it.label).sort(), '地图上应该有 5 天的印章和「结尾」一共 6 枚').toEqual(['1', '2', '3', '4', '5', '结尾']);
      expect(texts(map).filter((it) => it.label === '★★★').length, '五枚印章上面都是三颗星').toBe(5);
      expect(texts(map).filter((it) => it.label === '新').length, '牌子（还没去过）、图鉴、小铺上各有一个「新」').toBe(3);
      expectNoProblems(problems);
    });

    if (S.id === 'se') {
      test('（已知的游戏问题）地图上第 5 天和「结尾」两枚印章能点的范围不叠在一起', async ({ page }) => {
        // 见 knownSeSealOverlap：现在是叠着的，所以标 test.fail（这条失败才算对）。
        // 游戏修好以后这条会「意外通过」变红：把 test.fail、knownSeSealOverlap 和地图测试里用它的地方一起去掉
        test.fail(true, 'SE 上第 5 天和「结尾」两枚印章能点的范围叠了约 7×51 设计单位');
        await openGame(page, { debug: true, standalone: S.standalone, insets: S.insets, save: toldSave() });
        await waitForScene(page, 'Title');
        await jump(page, 'Title', 'Map', {});
        const m = await settle(page, 'Map');
        const five = m.items.find((it) => it.kind === 'target' && it.label === '5');
        const end = m.items.find((it) => it.kind === 'target' && it.label === '结尾');
        expect(five, '地图上应该有第 5 天的印章').toBeDefined();
        expect(end, '地图上应该有「结尾」的印章').toBeDefined();
        const o = overlap(five!.game, end!.game);
        expect(o.w > 0.5 && o.h > 0.5, `第 5 天和「结尾」能点的范围叠了 ${o.w.toFixed(1)}×${o.h.toFixed(1)} 设计单位`).toBe(false);
      });
    }

    test('地图上的小铺（升级、装修两页）和图鉴（六页一页一页翻过去），都不碰刘海和横条、不重叠', async ({ page }) => {
      test.setTimeout(180_000);
      const problems = watchProblems(page);
      await openGame(page, { debug: true, standalone: S.standalone, insets: S.insets, save: toldSave() });
      await waitForScene(page, 'Title');
      await jump(page, 'Title', 'Map', {});
      await settle(page, 'Map');

      // 小铺：升级页、装修页
      await tapTopButton(page, 'Map', '小铺');
      await waitTopButton(page, 'Map', '关上');
      const up = await checkView(page, S, 'Map', 'shop-upgrade', ['关上', '升级', '装修', '买下', '还差']);
      expect(texts(up).some((it) => it.label.includes('已经用上了')), '升级页上应该有买过的「✓ 已经用上了」').toBe(true);
      await tapTopButton(page, 'Map', '装修');
      await expect
        .poll(async () => texts(await measure(page, 'Map')).some((it) => it.label.includes('摆出来的每一件装修')), { message: '点「装修」以后应该换到装修页' })
        .toBe(true);
      await checkView(page, S, 'Map', 'shop-decor', ['关上', '收起来', '买下']);
      await tapTopButton(page, 'Map', '关上');
      await waitCover(page, 'Map', false);

      // 图鉴：一开始那一页，再把别的五页一格一格点开（每一页的介绍长短不一样，最长的是小笼包那页）。
      // 一开始右边就是「新」的第一页（菊花茶）：以前点的第 3 格正是这一页，点了不换页，dex-2 和 dex-1 一模一样（复查时发现的）
      await tapTopButton(page, 'Map', '图鉴');
      await waitTopButton(page, 'Map', '关上');
      const dex = await checkView(page, S, 'Map', 'dex-1', ['关上']);
      const tiles = dex.items.filter((it) => it.kind === 'target').sort((a, b) => a.game.t - b.game.t || a.game.l - b.game.l);
      // 每一格下面写的名字：格子里排在最前面的那行字（「新」字的小圆章排在它后面）
      const names = tiles.map((tile) => texts(dex).find((t) => t.ancestors.includes(tile.id))?.label ?? '');
      expect(names, '全打完的存档：图鉴六格都开了，格子下面写着名字').toEqual(['绿茶', '红茶', '菊花茶', '小笼包', '桂花糕', '桂花蜜']);
      // 右边那一页是哪一样：这个名字出现两次（格子下面一次，右边大字一次），别的只出现一次
      const pageOf = (m: Measure) => names.filter((n) => texts(m).filter((t) => t.label === n).length === 2);
      let current = pageOf(dex);
      expect(current, '图鉴一打开，右边应该正好是一样东西的那一页').toHaveLength(1);
      const seen = new Set(current);
      for (let i = 0; i < tiles.length; i++) {
        if (seen.has(names[i])) continue;
        const tile = tiles[i];
        await tapGame(page, (tile.game.l + tile.game.r) / 2, (tile.game.t + tile.game.b) / 2);
        await expect
          .poll(async () => pageOf(await measure(page, 'Map')), { message: `点「${names[i]}」那一格以后，右边应该从「${current[0]}」换成「${names[i]}」那一页` })
          .toEqual([names[i]]);
        current = [names[i]];
        seen.add(names[i]);
        await checkView(page, S, 'Map', `dex-${seen.size}`, ['关上']);
      }
      expect(seen.size, '六页都翻到了').toBe(6);
      await tapTopButton(page, 'Map', '关上');
      await waitCover(page, 'Map', false);
      expectNoProblems(problems);
    });

    test('第 1 天：开门对话、目标单、营业中（三位客人的点单气泡）、暂停面板，都不碰刘海和横条、不重叠', async ({ page }) => {
      test.setTimeout(180_000);
      const problems = watchProblems(page);
      await openGame(page, { debug: true, standalone: S.standalone, insets: S.insets, save: fullSave() });
      await waitForScene(page, 'Title');
      await openDay(page, S, 1, true);

      await waitAndFreeze(page, { seats: 3, orderLen: 0, queue: false });
      const m = await checkView(page, S, 'Day', 'day1-business', ['暂停']);
      expectBusinessParts(m, 1, 3);
      await unfreeze(page);

      // 暂停面板（营业中：「继续营业」「重新开始这一天」「回到地图」）
      await tapTopButton(page, 'Day', '暂停');
      await expect.poll(async () => (await dayInfo(page)).modal, { message: '点「暂停」以后应该弹出「休息一下」' }).toBe('pause');
      await checkView(page, S, 'Day', 'pause', ['继续营业', '重新开始这一天', '回到地图', '－', '＋']);
      await tapTopButton(page, 'Day', '继续营业');
      await expect.poll(async () => (await dayInfo(page)).modal, { message: '点「继续营业」以后应该接着营业' }).toBeNull();
      expectNoProblems(problems);
    });

    test('第 3 天营业中：柜台「挤一挤」的摆法（两只蒸笼、蜜罐），名字、气泡、HUD 都在安全区域里、不重叠', async ({ page }) => {
      test.setTimeout(180_000);
      const problems = watchProblems(page);
      await openGame(page, { debug: true, standalone: S.standalone, insets: S.insets, save: fullSave() });
      await waitForScene(page, 'Title');
      await openDay(page, S, 3, false);
      await waitAndFreeze(page, { seats: 3, orderLen: 0, queue: false });
      const m = await checkView(page, S, 'Day', 'day3-business', ['暂停']);
      expectBusinessParts(m, 3, 3);
      for (const label of ['桂花蜜', '小笼包', '桂花糕']) {
        expect(texts(m).some((it) => it.label === label), `柜台上应该写着「${label}」`).toBe(true);
      }
      await unfreeze(page);
      expectNoProblems(problems);
    });

    test('第 5 天营业中（门口有人排队、点三样的气泡）、结算单、结尾剧情的一页、跳过的确认、最后的纸签，都不碰刘海和横条', async ({ page }) => {
      test.setTimeout(180_000);
      const problems = watchProblems(page);
      await openGame(page, { debug: true, standalone: S.standalone, insets: S.insets, save: fullSave() });
      await waitForScene(page, 'Title');
      await openDay(page, S, 5, false);
      await waitAndFreeze(page, { seats: 3, orderLen: 3, queue: true });
      const m = await checkView(page, S, 'Day', 'day5-business', ['暂停']);
      expectBusinessParts(m, 5, 4);
      expect(m.items.some((it) => it.kind === 'bubble' && it.label.startsWith('门口排队')), '应该量到门口排队的客人头上的耐心条').toBe(true);
      await unfreeze(page);

      // 结算单：用调试版的「打烊」直接打烊（这一组不测怎么玩）。第 5 天拿到过星星：三个按钮，最右边是「看结尾 ▶」
      await tapButton(page, 'Day', '打烊');
      await expect.poll(async () => (await dayInfo(page)).modal, { message: '打烊以后应该弹出结算单' }).toBe('results');
      await expect
        .poll(async () => texts(await measure(page, 'Day')).some((it) => /颗星|再试一次吧/.test(it.label)), { message: '结算单上的星星一颗一颗亮完，应该写一句评语' })
        .toBe(true);
      await checkView(page, S, 'Day', 'results', ['回到地图', '再', '看结尾']);

      // 结尾剧情：第一页（一句话一个字一个字出完）
      await tapTopButton(page, 'Day', '看结尾');
      await waitForScene(page, 'Story');
      await page.waitForFunction(
        () => {
          const s = (window as unknown as GameWin).__game.scene.getScene('Story') as { started: boolean; fading: boolean; full: string; lineText?: { text: string } };
          return s.started && !s.fading && !!s.lineText && s.full.length > 0 && s.lineText.text === s.full;
        },
        undefined,
        { timeout: 30_000 },
      );
      const story = await checkView(page, S, 'Story', 'story-page', ['跳过']);
      expect(story.items.some((it) => it.kind === 'surface'), '下面的对话纸应该量到了').toBe(true);

      // 跳过的确认框，再跳到最后的纸签
      await tapTopButton(page, 'Story', '跳过');
      await waitTopButton(page, 'Story', '接着看');
      await checkView(page, S, 'Story', 'story-skip', ['接着看', '跳过']);
      await tapTopButton(page, 'Story', /^跳过$/);
      // 纸签上两个按钮：左边「回到地图」，右边直接去第二章
      await waitTopButton(page, 'Story', '回到地图');
      await checkView(page, S, 'Story', 'story-end', ['回到地图', GO_TO_PAVILION]);
      expectNoProblems(problems);
    });
  });
}
