// 五天连起来（第一章从头玩到结尾）：用机器人（tests/rules/robot.ts）把第 1～5 天依次打完，
// 每天照游戏的流程记存档，再存进「手机」、关掉重开读回来，看天和天之间的东西接得上：
//   - 打完一天（拿到星星）下一天才开；没拿到星星，下一天不开，赚的钱和买过的东西照样不丢（CLAUDE.md 第 2 节「不惩罚」）
//   - 钱包一路累加对；小铺的东西过了第 N 天才上架；买了钱扣对；买的东西在之后的营业里真的生效
//   - 第 5 天打完结尾才开；重玩某一天打得差，最好成绩不变少
//   - 轻松模式很慢也每天至少一星、不会卡住，一直玩得到结尾
// 单独的规则（哪一天开着、买东西、存档读写）在 tests/rules/progress.test.ts、shop.test.ts、tests/save/saveStore.test.ts 里测过，
// 这里只测把它们按游戏的顺序串起来以后对不对。
//
// 「照游戏的流程」指的是（改了这几处，这里也要跟着改）：
//   - 开门时的设定：src/scenes/day/DayScene.ts 的 create —— 先按小铺买的东西算（planWithShop），
//     教学学过了（存档里有 tut-N）的话，教学用的客人当普通客人
//   - 打烊结算：DayScene.showResults —— recordDay（applyDayOutcome：钱进钱包、记最好的星数和收入、玩过的次数 +1），
//     第 2 天起记下 tut-N（第 1 天的 tut-1 在手把手教完时记）；结算单上第三个按钮是「看结尾」「下一天」还是没有
//   - 地图上的结尾印章：src/scenes/map/MapScene.ts —— 结尾那一天拿到过星星才插
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DAYS, LAST_DAY } from '../../src/data/days.ts';
import { ENDING_AFTER_DAY } from '../../src/data/ending.ts';
import { DECOR_TIP, SHOP, shopItem } from '../../src/data/shop.ts';
import { dayCleared, dexOpen, latestOpenDay, playedAny } from '../../src/game/progress.ts';
import { buy, decorCount, isActive, onSale, planWithShop, shopStatus } from '../../src/game/shop.ts';
import { DaySim } from '../../src/game/rules/daySim.ts';
import type { DayEvent, DayPlan, DayResult } from '../../src/game/rules/types.ts';
import { applyDayOutcome, createSaveStore, markSeen } from '../../src/systems/save/saveStore.ts';
import type { SaveData, StorageLike } from '../../src/systems/save/types.ts';
import { playDay, type RobotOptions } from '../rules/robot.ts';

/** 假的手机存储（和 tests/save/saveStore.test.ts 里的一样） */
class MemoryStorage extends Map<string, string> implements StorageLike {
  getItem(key: string) { return this.get(key) ?? null; }
  setItem(key: string, value: string) { this.set(key, value); }
  removeItem(key: string) { this.delete(key); }
}

/** 一般手速（tests/rules/days.test.ts 里「一般手速」也是 1.2 秒一下） */
const NORMAL: RobotOptions = { tapMs: 1200 };

/** 存进手机，再像关掉游戏重新打开一样读回来；读回来的要和存进去的一模一样 */
function persistAndReopen(storage: StorageLike, save: SaveData): SaveData {
  assert.equal(createSaveStore(storage).save(save), true, '存档写不进去');
  const store = createSaveStore(storage);
  const loaded = store.load();
  assert.equal(store.lastLoad, 'ok');
  assert.deepEqual(loaded, save, '存进去的和读回来的不一样');
  return loaded;
}

/** 开门时这一天的设定（DayScene.create）：小铺买的东西算进去；教学学过了，教学用的客人就是普通客人 */
function planFor(save: SaveData, day: number): DayPlan {
  const base = planWithShop(DAYS[day], save);
  return save.seen.includes(`tut-${day}`) ? { ...base, customers: base.customers.map((c) => ({ ...c, tutorial: false })) } : base;
}

/** 同一天、同样的教学情况，但什么都没买时的设定（拿来和买了东西的比） */
function planWithout(save: SaveData, day: number): DayPlan {
  return planFor({ ...save, owned: [], off: [] }, day);
}

/** 打烊结算（DayScene.showResults）：记存档；第 2 天起记下教学学过了（第 1 天在手把手教完时就记了，效果一样） */
function closeDay(save: SaveData, r: DayResult): SaveData {
  return markSeen(applyDayOutcome(save, { day: r.day, total: r.total, stars: r.stars }), `tut-${r.day}`);
}

/** 结算单上第三个按钮（DayScene.showResults）：'ending' 看结尾，数字是「下一天」去第几天，null 是没有这个按钮 */
function nextButton(save: SaveData, day: number): 'ending' | number | null {
  if (ENDING_AFTER_DAY[day] && dayCleared(save.days, day)) return 'ending';
  return latestOpenDay(save.days, LAST_DAY) > day && DAYS[day + 1] ? day + 1 : null;
}

/** 地图上插着结尾印章的有哪几天（MapScene.build） */
function endingPins(save: SaveData): number[] {
  return Object.values(ENDING_AFTER_DAY).filter((e) => dayCleared(save.days, e.afterDay)).map((e) => e.afterDay);
}

// ---------------- 买的东西在营业里真的生效（直接开一个 DaySim 看） ----------------

/** 开门就放绿茶叶、冲水：过 ms 毫秒正好泡好（早 1 毫秒还没好） */
function teaReadyExactlyAfter(plan: DayPlan, ms: number): boolean {
  const sim = new DaySim(plan, { relaxed: false });
  sim.tick(0);
  sim.tapCanister('green');
  sim.tapKettle();
  const early = sim.tick(ms - 1).some((e) => e.type === 'teaReady');
  const now = sim.tick(1).some((e) => e.type === 'teaReady');
  return !early && now;
}

/** 开门就把第一只蒸笼蒸上：过 ms 毫秒正好蒸好 */
function steamReadyExactlyAfter(plan: DayPlan, ms: number): boolean {
  const sim = new DaySim(plan, { relaxed: false });
  sim.tick(0);
  sim.tapSteamer(0);
  const early = sim.tick(ms - 1).some((e) => e.type === 'steamReady');
  const now = sim.tick(1).some((e) => e.type === 'steamReady');
  return !early && now;
}

/** 第一只蒸笼蒸着的时候再点一下：多放一笼（双层蒸笼）还是摇一摇（只有一层） */
function secondTapOnSteamer(plan: DayPlan): DayEvent['type'] | undefined {
  const sim = new DaySim(plan, { relaxed: false });
  sim.tick(0);
  sim.tapSteamer(0);
  sim.tick(500);
  return sim.tapSteamer(0).events.find((e) => e.type === 'steamAddLayer' || e.type === 'steamBusy')?.type;
}

/**
 * 两份设定一样开门、谁都不招待，过 ms 毫秒以后，同一位（不是教学用的）客人还剩多少耐心。
 * phase 是 'waiting'：坐着等的；'queued'：在门口排队的。返回 [客人编号, a 的耐心, b 的耐心] 的列表
 */
function patienceSideBySide(a: DayPlan, b: DayPlan, ms: number, phase: 'waiting' | 'queued'): [number, number, number][] {
  const simA = new DaySim(a, { relaxed: false });
  const simB = new DaySim(b, { relaxed: false });
  simA.tick(ms);
  simB.tick(ms);
  const out: [number, number, number][] = [];
  for (const ca of simA.state.customers) {
    const cb = simB.state.customers.find((c) => c.id === ca.id);
    if (cb && !ca.tutorial && ca.phase === phase && cb.phase === phase) out.push([ca.id, ca.patience, cb.patience]);
  }
  return out;
}

/**
 * 这一天开门时，存档里买的、摆出来的东西都真的生效，没买的（或收起来的）都不生效。
 * 返回这一天真的验到了哪几样在生效（装修的小费另外在营业结果里验）
 */
function checkShopEffects(save: SaveData, day: number): string[] {
  const plan = planFor(save, day);
  const bare = planWithout(save, day);
  const exercised: string[] = [];
  const label = `第 ${day} 天`;

  // 长嘴铜壶：泡茶 3 秒变 2 秒
  const brewMs = isActive(save, 'kettle') ? 2000 : bare.brewMs;
  assert.equal(plan.brewMs, brewMs, `${label}：泡茶时间`);
  assert.ok(teaReadyExactlyAfter(plan, brewMs), `${label}：茶不是正好 ${brewMs} 毫秒泡好`);
  if (isActive(save, 'kettle')) exercised.push('kettle');

  const steamers = bare.steamers ?? [];
  if (steamers.length > 0) {
    // 旺火：蒸的时间少四分之一
    const cookMs = isActive(save, 'fire') ? Math.round(steamers[0].cookMs * 0.75) : steamers[0].cookMs;
    assert.ok(steamReadyExactlyAfter(plan, cookMs), `${label}：第一只蒸笼不是正好 ${cookMs} 毫秒蒸好`);
    if (isActive(save, 'fire')) exercised.push('fire');
    // 双层蒸笼：蒸着时再点一下多放一笼；没买是摇一摇
    assert.equal(secondTapOnSteamer(plan), isActive(save, 'layers') ? 'steamAddLayer' : 'steamBusy', `${label}：蒸着时再点蒸笼`);
    if (isActive(save, 'layers')) exercised.push('layers');
  }

  // 瓜子小碟：坐着等的客人耐心掉得慢（满耐心 115%）
  const seated = patienceSideBySide(plan, bare, 15000, 'waiting');
  assert.ok(seated.length > 0, `${label}：开门 15 秒还没有坐下等着的客人`);
  for (const [id, mine, without] of seated) {
    if (isActive(save, 'dish')) assert.ok(mine > without, `${label}：买了瓜子小碟，第 ${id} 位客人的耐心 ${mine} 没比没买时（${without}）多`);
    else assert.equal(mine, without, `${label}：第 ${id} 位客人的耐心`);
  }
  if (isActive(save, 'dish')) exercised.push('dish');

  // 留声机：门口排队的客人耐心掉得慢（只看坐着的客人耐心一样的情况：不和瓜子小碟混在一起）
  if ((bare.queueSpots ?? 0) > 0 && !isActive(save, 'dish')) {
    const queued = patienceSideBySide(plan, bare, 40000, 'queued');
    assert.ok(queued.length > 0, `${label}：开门 40 秒、谁都不招待，门口还没有人排队`);
    for (const [id, mine, without] of queued) {
      if (isActive(save, 'phono')) assert.ok(mine > without, `${label}：买了留声机，门口第 ${id} 位客人的耐心 ${mine} 没比没买时（${without}）多`);
      else assert.equal(mine, without, `${label}：门口第 ${id} 位客人的耐心`);
    }
    if (isActive(save, 'phono')) exercised.push('phono');
  }

  // 装修：每摆出来一件，每位付钱的客人多给 1 文（营业结果里另外验）
  assert.equal(plan.tipBonus ?? 0, decorCount(save) * DECOR_TIP, `${label}：装修的小费`);
  return exercised;
}

/** 打一天：照存档开门、用机器人打完、装修的小费对得上 */
function playOneDay(save: SaveData, day: number, opt: RobotOptions): DayResult {
  const plan = planFor(save, day);
  const run = playDay(plan, opt);
  assert.ok(run.finished, `第 ${day} 天打不完（${run.ms} 毫秒）`);
  // 装修小费只加在小费上、不改变营业的过程：同样的打法不摆装修，差的正好是「件数 × 每位付钱的客人」
  const decor = decorCount(save);
  if (decor > 0) {
    const plain = playDay({ ...plan, tipBonus: 0 }, opt);
    assert.equal(plain.result.servedCount, run.result.servedCount);
    assert.equal(run.result.tips - plain.result.tips, decor * DECOR_TIP * run.result.servedCount, `第 ${day} 天：装修多给的小费`);
  }
  return run.result;
}

/** 一般手速连打五天（每天打完照清单的顺序把买得起的都买了），返回最后的存档、存储和每一天的结果 */
function normalCampaign(): { save: SaveData; storage: MemoryStorage; results: DayResult[] } {
  const storage = new MemoryStorage();
  let save = createSaveStore(storage).load();
  const results: DayResult[] = [];
  for (let day = 1; day <= LAST_DAY; day++) {
    const r = playOneDay(save, day, NORMAL);
    results.push(r);
    save = persistAndReopen(storage, closeDay(save, r));
    for (const it of SHOP) if (shopStatus(it, save).state === 'buyable') save = persistAndReopen(storage, buy(save, it)!);
  }
  return { save, storage, results };
}

// ---------------- 测试 ----------------

test('一般手速从第 1 天打到第 5 天：一天打完下一天才开，结算单的「下一天」接得上，第 5 天打完才有结尾', () => {
  const storage = new MemoryStorage();
  let save = createSaveStore(storage).load();
  assert.equal(playedAny(save.days), false, '新存档：标题画面应该是「开张营业」');
  for (let day = 1; day <= LAST_DAY; day++) {
    // 开着的最后一天正好是今天：今天以后的还锁着
    assert.equal(latestOpenDay(save.days, LAST_DAY), day, `打第 ${day} 天之前`);
    assert.deepEqual(endingPins(save), [], `打完第 ${day} 天之前不该有结尾印章`);
    assert.equal(dexOpen(save.days, day), false, `第 ${day} 天的图鉴页打烊结算以前不该开`);
    const r = playOneDay(save, day, NORMAL);
    assert.ok(r.stars >= 1, `第 ${day} 天一般手速只拿到 ${r.stars} 颗星（${r.total} 文）`);
    const before = save;
    save = persistAndReopen(storage, closeDay(save, r));
    assert.equal(playedAny(save.days), true);
    assert.deepEqual(save.days[String(day)], { bestStars: r.stars, bestTotal: r.total, plays: 1 });
    // 别的天的记录一点没动
    for (const [d, rec] of Object.entries(before.days)) assert.deepEqual(save.days[d], rec, `打第 ${day} 天时第 ${d} 天的记录变了`);
    assert.equal(dexOpen(save.days, day), true, `第 ${day} 天的图鉴页打烊后该开了`);
    // 结算单：前四天是「下一天」，第 5 天是「看结尾」
    assert.equal(nextButton(save, day), day < LAST_DAY ? day + 1 : 'ending', `第 ${day} 天的结算单`);
    assert.equal(latestOpenDay(save.days, LAST_DAY), Math.min(day + 1, LAST_DAY));
  }
  assert.deepEqual(endingPins(save), [LAST_DAY], '第 5 天打完地图上该插上结尾印章');
  // 打完以后回头玩前面的哪一天，结算单上都有「下一天」（按最好的成绩算）
  for (let day = 1; day < LAST_DAY; day++) assert.equal(nextButton(save, day), day + 1);
});

test('一般手速连打五天、买得起就买：钱包一路累加、买了扣钱都对，东西过了第 N 天才上架，买的东西之后真的生效', () => {
  const storage = new MemoryStorage();
  let save = createSaveStore(storage).load();
  let wallet = 0;
  const exercised = new Set<string>();
  const boughtAfter: Record<string, number> = {};
  for (let day = 1; day <= LAST_DAY; day++) {
    // 上架：第 afterDay 天拿到过星星才卖；还没上架的，钱再多也买不了
    for (const it of SHOP) {
      assert.equal(onSale(it, save.days), it.afterDay < day, `打第 ${day} 天之前，${it.name}（第 ${it.afterDay} 天以后上架）`);
      if (it.afterDay >= day) {
        assert.deepEqual(shopStatus(it, { ...save, wallet: 99999 }), { state: 'locked' });
        assert.equal(buy({ ...save, wallet: 99999 }, it), null, `${it.name} 还没上架就能买`);
      }
    }
    // 今天开门：买过的都生效、没买的都不生效
    for (const id of checkShopEffects(save, day)) exercised.add(id);
    const r = playOneDay(save, day, NORMAL);
    save = persistAndReopen(storage, closeDay(save, r));
    wallet += r.total;
    assert.equal(save.wallet, wallet, `第 ${day} 天赚了 ${r.total} 文，钱包该是 ${wallet} 文`);
    // 小铺：照清单的顺序，买得起就买；每买一样扣掉它的价钱，钱包不会变成负的
    for (const it of SHOP) {
      const status = shopStatus(it, save);
      if (status.state === 'short') assert.equal(status.need, it.price - save.wallet);
      if (status.state !== 'buyable') continue;
      const after = buy(save, it);
      if (!after) throw new Error(`${it.name} 买得起却买不了`);
      assert.equal(after.wallet, save.wallet - it.price);
      assert.ok(after.wallet >= 0);
      assert.deepEqual(after.owned, [...save.owned, it.id]);
      save = persistAndReopen(storage, after);
      wallet -= it.price;
      boughtAfter[it.id] = day;
    }
    if (decorCount(save) > 0 && day < LAST_DAY) exercised.add('decor');
  }
  // 这一路上真的验到了几样东西在营业里生效（机器人一般手速每天能赚多少，决定了第几天买得起什么）
  const missed = ['dish', 'kettle', 'fire', 'layers', 'decor'].filter((id) => !exercised.has(id));
  assert.deepEqual(missed, [], `一般手速连打五天，这几样一直没在营业里验到：${missed.join('、')}（买的时间：${JSON.stringify(boughtAfter)}）`);
});

test('第 2 天第一次没拿到星星：下一天不开、结算单没有「下一天」，赚到的钱照样进钱包、买过的东西都在；再打一次拿到星星就开了', () => {
  const storage = new MemoryStorage();
  let save = createSaveStore(storage).load();
  save = persistAndReopen(storage, closeDay(save, playOneDay(save, 1, NORMAL)));
  // 第 1 天打完买一样：瓜子小碟上架了
  const dish = shopItem('dish')!;
  assert.equal(shopStatus(dish, save).state, 'buyable', `第 1 天打完钱包有 ${save.wallet} 文，买不起瓜子小碟`);
  save = persistAndReopen(storage, buy(save, dish)!);
  const before = save;

  // 普通模式、很慢（10 秒一下）：好几位客人等急了走掉，零星
  const bad = playOneDay(save, 2, { tapMs: 10000 });
  assert.equal(bad.stars, 0, `10 秒一下拿到了 ${bad.stars} 颗星（${bad.total} 文），这一条测不到零星`);
  assert.ok(bad.total > 0);
  save = persistAndReopen(storage, closeDay(save, bad));
  assert.equal(save.wallet, before.wallet + bad.total, '零星也要把赚到的钱放进钱包');
  assert.deepEqual(save.owned, before.owned, '买过的东西不能丢');
  assert.deepEqual(save.days['1'], before.days['1']);
  assert.deepEqual(save.days['2'], { bestStars: 0, bestTotal: bad.total, plays: 1 });
  assert.equal(latestOpenDay(save.days, LAST_DAY), 2, '第 2 天零星，第 3 天不该开');
  assert.equal(nextButton(save, 2), null, '零星的结算单上不该有「下一天」');
  assert.equal(dexOpen(save.days, 2), true, '打烊结算过，第 2 天的图鉴页就开了（拿没拿到星星都算）');
  // 第 2 天以后才上架的东西还买不了
  for (const it of SHOP.filter((x) => x.afterDay === 2)) assert.equal(shopStatus(it, { ...save, wallet: 99999 }).state, 'locked');

  // 再打一次（教学学过了，教学用的那位客人这次也会等急），一般手速拿到星星：第 3 天开了
  assert.ok(planFor(save, 2).customers.every((c) => !c.tutorial));
  const good = playOneDay(save, 2, NORMAL);
  assert.ok(good.stars >= 1);
  save = persistAndReopen(storage, closeDay(save, good));
  assert.deepEqual(save.days['2'], { bestStars: good.stars, bestTotal: Math.max(bad.total, good.total), plays: 2 });
  assert.equal(save.wallet, before.wallet + bad.total + good.total);
  assert.equal(latestOpenDay(save.days, LAST_DAY), 3);
  assert.equal(nextButton(save, 2), 3);
});

test('五天都打完以后重玩：打得差（手慢、一开门就打烊）最好成绩不变少、开着的天不变少，赚的钱照样进钱包；全买齐后每样都生效', () => {
  const { save: done, storage, results } = normalCampaign();
  let save = done;
  const best = (day: number) => results[day - 1];
  for (const day of [3, LAST_DAY]) {
    // 手慢（4 秒一下，普通模式）：这一次比第一次打得差
    const worse = playOneDay(save, day, { tapMs: 4000 });
    assert.ok(worse.total < best(day).total, `第 ${day} 天 4 秒一下赚了 ${worse.total} 文，不比第一次（${best(day).total} 文）少，这一条测不到`);
    const before = save;
    save = persistAndReopen(storage, closeDay(save, worse));
    assert.deepEqual(save.days[String(day)], { bestStars: before.days[String(day)].bestStars, bestTotal: before.days[String(day)].bestTotal, plays: 2 }, `第 ${day} 天重玩打得差`);
    assert.equal(save.wallet, before.wallet + worse.total);
    assert.deepEqual(save.owned, before.owned);
    assert.equal(latestOpenDay(save.days, LAST_DAY), LAST_DAY);
    assert.deepEqual(endingPins(save), [LAST_DAY]);
    assert.equal(nextButton(save, day), day < LAST_DAY ? day + 1 : 'ending');
  }
  // 一开门就打烊（调试版的「打烊」、或者一位都没招待）：零文、零星，也不抹掉以前的成绩
  const before = save;
  save = persistAndReopen(storage, closeDay(save, { ...best(2), total: 0, income: 0, tips: 0, comboBonus: 0, stars: 0, servedCount: 0 }));
  assert.deepEqual(save.days['2'], { ...before.days['2'], plays: before.days['2'].plays + 1 });
  assert.equal(save.wallet, before.wallet);
  assert.equal(latestOpenDay(save.days, LAST_DAY), LAST_DAY);
  assert.equal(nextButton(save, 2), 3);

  // 小铺全买齐（钱不够的话当作又玩了几天，把钱补上）：重玩第 5 天，每一样都生效
  save = { ...save, wallet: save.wallet + SHOP.reduce((s, it) => s + it.price, 0) };
  for (const it of SHOP) if (!save.owned.includes(it.id)) save = buy(save, it)!;
  save = persistAndReopen(storage, save);
  assert.equal(decorCount(save), 3);
  const all = checkShopEffects(save, LAST_DAY);
  assert.deepEqual(all.sort(), ['dish', 'fire', 'kettle', 'layers'].sort());
  // 留声机：checkShopEffects 在买了瓜子小碟时不单独看门口（两样都让耐心变多，分不开），这里不放瓜子小碟单看
  const noDish = { ...save, owned: save.owned.filter((id) => id !== 'dish') };
  assert.deepEqual(checkShopEffects(noDish, LAST_DAY).sort(), ['fire', 'kettle', 'layers', 'phono'].sort());
  const r = playOneDay(save, LAST_DAY, NORMAL);
  assert.ok(r.stars >= 1);
});

test('轻松模式、很慢（10 秒一下）：五天每天都打得完、没人生气走掉、至少一星，一直玩得到结尾', () => {
  const storage = new MemoryStorage();
  let save = createSaveStore(storage).load();
  save = persistAndReopen(storage, { ...save, settings: { ...save.settings, relaxed: true } });
  for (let day = 1; day <= LAST_DAY; day++) {
    assert.equal(latestOpenDay(save.days, LAST_DAY), day);
    const plan = planFor(save, day);
    // 轻松模式没人走，总能打完；只是很慢，所以营业时间上限放宽到两小时（机器人默认 15 分钟）
    const r = playOneDay(save, day, { tapMs: 10000, relaxed: save.settings.relaxed, limitMs: 2 * 60 * 60 * 1000 });
    assert.equal(r.relaxed, true);
    assert.equal(r.angryCount, 0, `第 ${day} 天轻松模式有人生气走了`);
    assert.equal(r.servedCount, plan.customers.length, `第 ${day} 天没招待完`);
    assert.ok(r.stars >= 1, `第 ${day} 天轻松模式零星`);
    save = persistAndReopen(storage, closeDay(save, r));
    assert.equal(save.settings.relaxed, true, '打烊记存档时轻松模式不能被关掉');
    assert.equal(nextButton(save, day), day < LAST_DAY ? day + 1 : 'ending');
  }
  assert.deepEqual(endingPins(save), [LAST_DAY]);
});
