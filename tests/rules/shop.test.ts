// 小铺（docs/rules.md 第 10 节）：买东西、收起来 / 摆出来、升级怎么改一天的设定、营业规则里的满耐心倍数和装修小费
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { CATALOG } from '../../src/data/catalog.ts';
import { DAYS } from '../../src/data/days.ts';
import { DEX } from '../../src/data/dex.ts';
import { DECOR_TIP, SHOP, shopItem } from '../../src/data/shop.ts';
import { DaySim } from '../../src/game/rules/daySim.ts';
import { effectivePlan } from '../../src/game/rules/upgrades.ts';
import type { DayEvent, DayPlan } from '../../src/game/rules/types.ts';
import { activeIds, buy, buyableCount, decorCount, isActive, onSale, planWithShop, setOn, shopStatus } from '../../src/game/shop.ts';
import { dayCleared, dexOpen, playedAny } from '../../src/game/progress.ts';
import { defaultSave } from '../../src/systems/save/saveStore.ts';
import type { DayRecord, SaveData } from '../../src/systems/save/types.ts';
import { makePlan } from './fixtures.ts';
import { playDay, replayPlan } from './robot.ts';

const rec = (bestStars: DayRecord['bestStars'], plays = 1): DayRecord => ({ bestStars, bestTotal: 0, plays });
const item = (id: string) => {
  const it = shopItem(id);
  assert.ok(it, id);
  return it;
};
const withDays = (days: Record<string, DayRecord>, wallet = 0, extra: Partial<SaveData> = {}): SaveData => ({
  ...defaultSave(), days, wallet, ...extra,
});

// ---------------- 清单本身 ----------------

test('小铺的清单：编号不重复、价钱是正整数、上架的天都做好了、说明不太长', () => {
  const ids = SHOP.map((it) => it.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const it of SHOP) {
    assert.ok(Number.isInteger(it.price) && it.price > 0, it.id);
    assert.ok(DAYS[it.afterDay], `${it.id} 上架的那一天要做好了`);
    const lines = it.desc.split('\n');
    assert.ok(lines.length <= 2 && lines.every((l) => l.length <= 8), `${it.id} 的说明太长：${it.desc}`);
    assert.ok(it.name.length <= 6, it.id);
  }
});

test('小铺、地图、店堂和图鉴要用的图都在 src/assets/day/ 里（标题画面一起载入）', () => {
  // 代码里图不在就跳过不画（不出错），所以漏了图不会报错、只会悄悄少一样东西：这里补一道检查
  // 店堂里另外用的：留声机连花几、宫灯底下盖圆灯笼的两块补丁（src/scenes/day/shopDecor.ts）；
  // 小铺「双层蒸笼」的图是一笼打开的（steamer_xlb）上面叠一笼盖着的（steamer_lid）
  const need = new Set<string>(['map', 'stove', 'steamer_lid', 'steamer_xlb', 'gramophone_stand', 'lantern_patch_l', 'lantern_patch_r']);
  for (const it of SHOP) if (it.icon) need.add(it.icon);
  for (const d of DEX) need.add(d.texture);
  for (const name of need) {
    assert.ok(existsSync(new URL(`../../src/assets/day/${name}.webp`, import.meta.url)), `少了 src/assets/day/${name}.webp`);
  }
});

test('图鉴：编号不重复；每一页出的那一天都做好了；每句不超过 30 字', () => {
  const ids = DEX.map((d) => d.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const d of DEX) {
    assert.ok(DAYS[d.day], d.id);
    assert.ok(d.lines.length >= 1 && d.lines.length <= 2, d.id);
    for (const line of d.lines) assert.ok(line.length <= 30, `${d.id}：${line}（${line.length} 字）`);
  }
});

// ---------------- 买东西 ----------------

test('还没上架：拿到第 afterDay 天的星星以后才卖', () => {
  const dish = item('dish');
  assert.equal(onSale(dish, {}), false);
  assert.equal(onSale(dish, { '1': rec(0) }), false);
  assert.equal(onSale(dish, { '1': rec(1) }), true);
  assert.deepEqual(shopStatus(dish, withDays({}, 9999)), { state: 'locked' });
  assert.equal(buy(withDays({}, 9999), dish), null);
});

test('钱不够：说还差多少，不能买，钱包不会变成负的', () => {
  const kettle = item('kettle');
  const save = withDays({ '1': rec(2) }, 200);
  assert.deepEqual(shopStatus(kettle, save), { state: 'short', need: 20 });
  assert.equal(buy(save, kettle), null);
});

test('买下：扣钱、记进 owned，马上就用着；再买一次不行；原来的存档不变', () => {
  const kettle = item('kettle');
  const save = withDays({ '1': rec(2) }, 220);
  const after = buy(save, kettle);
  assert.ok(after);
  assert.equal(after.wallet, 0);
  assert.deepEqual(after.owned, ['kettle']);
  assert.deepEqual(shopStatus(kettle, after), { state: 'owned', on: true });
  assert.equal(isActive(after, 'kettle'), true);
  assert.equal(buy({ ...after, wallet: 999 }, kettle), null);
  assert.deepEqual([save.wallet, save.owned], [220, []]);
});

test('收起来 / 摆出来：只对买过的有用；收起来的不算用着、不加小费', () => {
  let save = withDays({ '1': rec(3) }, 1000);
  save = buy(save, item('lanterns'))!;
  assert.equal(decorCount(save), 1);
  save = setOn(save, 'lanterns', false);
  assert.deepEqual(save.off, ['lanterns']);
  assert.deepEqual(shopStatus(item('lanterns'), save), { state: 'owned', on: false });
  assert.equal(decorCount(save), 0);
  assert.deepEqual(activeIds(save), []);
  // 收两次也只记一次
  assert.deepEqual(setOn(save, 'lanterns', false).off, ['lanterns']);
  save = setOn(save, 'lanterns', true);
  assert.deepEqual(save.off, []);
  assert.equal(decorCount(save), 1);
  // 没买过的不能收
  assert.equal(setOn(save, 'bird', false), save);
});

test('买得起的有几样（地图上「小铺」按钮的「新」字）', () => {
  assert.equal(buyableCount(withDays({ '1': rec(1) }, 0)), 0);
  // 过了第 1 天：瓜子 160、铜壶 220、宫灯 150 上架；有 200 文买得起两样
  assert.equal(buyableCount(withDays({ '1': rec(1) }, 200)), 2);
  assert.equal(buyableCount(withDays({ '1': rec(1), '2': rec(1), '3': rec(1) }, 99999)), SHOP.length);
});

test('存档里有这一版不认识的编号：不报错，也不算用着', () => {
  const save = withDays({}, 0, { owned: ['future-thing', 'dish'], off: [] });
  assert.deepEqual(activeIds(save), ['dish']);
  assert.equal(decorCount(save), 0);
});

// ---------------- 升级怎么改设定 ----------------

test('什么都没买：设定和原来一样', () => {
  for (const day of [1, 2, 3, 4, 5]) assert.deepEqual(planWithShop(DAYS[day], defaultSave()), DAYS[day]);
});

test('长嘴铜壶：泡茶 3 秒变 2 秒', () => {
  assert.equal(effectivePlan(DAYS[1], ['kettle']).brewMs, 2000);
});

test('旺火：蒸的时间 × 0.75；第 1 天没有蒸笼，什么都不变', () => {
  const base = DAYS[3];
  const p = effectivePlan(base, ['fire']);
  assert.deepEqual(p.steamers?.map((s) => s.cookMs), base.steamers?.map((s) => Math.round(s.cookMs * 0.75)));
  assert.deepEqual(effectivePlan(DAYS[1], ['fire']), DAYS[1]);
  // 原来的设定没被改
  assert.notEqual(p.steamers, base.steamers);
});

test('双层蒸笼：有蒸笼的天才叠两层', () => {
  assert.equal(effectivePlan(DAYS[2], ['layers']).steamLayers, 2);
  assert.equal(effectivePlan(DAYS[1], ['layers']).steamLayers, DAYS[1].steamLayers);
});

test('瓜子小碟：满耐心 115%；留声机：门口有排队位的天，排队时耐心减得慢四倍', () => {
  assert.equal(effectivePlan(DAYS[1], ['dish']).patiencePct, 115);
  const withQueue = Object.values(DAYS).find((d) => (d.queueSpots ?? 0) > 0);
  assert.ok(withQueue, '至少有一天门口能排队');
  assert.equal(effectivePlan(withQueue, ['phono']).queueSlowdown, 4);
  const noQueue = makePlan({ queueSpots: 0 });
  assert.equal(effectivePlan(noQueue, ['phono']).queueSlowdown, undefined);
});

test('装修：摆出来一件，每位付钱的客人多给 1 文', () => {
  let save = withDays({ '1': rec(1), '2': rec(1), '3': rec(1) }, 9999);
  for (const id of ['lanterns', 'scroll', 'bird']) save = buy(save, item(id))!;
  assert.equal(planWithShop(DAYS[1], save).tipBonus, 3 * DECOR_TIP);
  save = setOn(save, 'scroll', false);
  assert.equal(planWithShop(DAYS[1], save).tipBonus, 2 * DECOR_TIP);
});

// ---------------- 营业规则里的两个新设定 ----------------

/** 一位不是教学的小哥坐下以后没人理：第几毫秒生气 */
function angryAt(plan: Partial<DayPlan>): number {
  const sim = new DaySim(
    makePlan({ seats: 1, seatPreference: [0], seatDepth: [1], customers: [{ kind: 'worker', atMs: 0, order: ['green'] }], ...plan }),
    { relaxed: false, catalog: CATALOG },
  );
  for (let t = 0; t < 200000; t += 50) {
    const ev: DayEvent[] = sim.tick(50);
    if (ev.some((e) => e.type === 'angry')) return t + 50;
  }
  return -1;
}

test('满耐心 115%：没人理的小哥多等 7.5 秒才生气（50 秒 × 15%）', () => {
  const normal = angryAt({});
  const dish = angryAt({ patiencePct: 115 });
  assert.ok(normal > 0 && dish > 0);
  assert.ok(Math.abs(dish - normal - 7500) <= 50, `多等了 ${dish - normal} 毫秒`);
  // 写错了的值当 100
  assert.equal(angryAt({ patiencePct: -5 }), normal);
  assert.equal(angryAt({ patiencePct: Number.NaN }), normal);
});

/** 一位小哥坐着、第二位在门口排队，都没人理：每一位第几毫秒生气 */
function queueAngry(plan: Partial<DayPlan>, relaxed = false, total = 300000): Map<number, number> {
  const sim = new DaySim(
    makePlan({
      seats: 1, seatPreference: [0], seatDepth: [1], queueSpots: 1,
      customers: [{ kind: 'worker', atMs: 0, order: ['green'] }, { kind: 'worker', atMs: 1000, order: ['green'] }],
      ...plan,
    }),
    { relaxed, catalog: CATALOG },
  );
  const out = new Map<number, number>();
  for (let t = 0; t < total; t += 10) for (const e of sim.tick(10)) if (e.type === 'angry') out.set(e.id, t + 10);
  return out;
}

test('门口排队的客人也按满耐心 115% 算：第二位晚生气的时间正好对得上（docs/rules.md 4.5、4.6）', () => {
  for (const slow of [2, 4] as const) {
    const a = queueAngry({ queueSlowdown: slow });
    const b = queueAngry({ queueSlowdown: slow, patiencePct: 115 });
    // 第一位一直坐着：多等 50 秒 × 15% = 7500 毫秒
    assert.ok(Math.abs(b.get(1)! - a.get(1)! - 7500) <= 10, `第一位多等了 ${b.get(1)! - a.get(1)!}`);
    // 第二位：座位晚空出 7500 毫秒（这段在门口，按慢 slow 倍减，用掉 7500 ÷ slow），满耐心又多 7500
    const want = 7500 + 7500 - 7500 / slow;
    assert.ok(Math.abs(b.get(2)! - a.get(2)! - want) <= 10, `门口慢 ${slow} 倍：第二位多等了 ${b.get(2)! - a.get(2)!}，应该是 ${want}`);
  }
});

test('轻松模式加满耐心 115% 和留声机：没人理也永远不生气，最少剩 1 杯', () => {
  const sim = new DaySim(
    makePlan({
      seats: 1, seatPreference: [0], seatDepth: [1], queueSpots: 1, queueSlowdown: 4, patiencePct: 115,
      customers: [{ kind: 'worker', atMs: 0, order: ['green'] }, { kind: 'worker', atMs: 1000, order: ['green'] }],
    }),
    { relaxed: true, catalog: CATALOG },
  );
  let minCups = 5;
  for (let t = 0; t < 600000; t += 33) {
    for (const e of sim.tick(33)) {
      assert.notEqual(e.type, 'angry');
      if (e.type === 'patience') minCups = Math.min(minCups, e.cups);
    }
  }
  assert.equal(minCups, 1);
});

test('全买了（升级加装修）：一次走 30 秒和每次走 16 毫秒，事件、状态一模一样（docs/rules.md 第 9 节）', () => {
  let save = withDays({ '1': rec(1), '2': rec(1), '3': rec(1) }, 99999);
  for (const it of SHOP) save = buy(save, it)!;
  for (const day of [2, 3, 5]) {
    const plan = planWithShop(DAYS[day], save);
    const run = (step: number) => {
      const sim = new DaySim(plan, { relaxed: false, catalog: CATALOG });
      // 开门先把蒸笼都蒸上，再多放一笼（双层蒸笼）
      const events: DayEvent[] = [];
      for (let i = 0; i < (plan.steamers ?? []).length; i++) events.push(...sim.tapSteamer(i).events, ...sim.tapSteamer(i).events);
      for (let t = 0; t < 30000; t += step) events.push(...sim.tick(step));
      return { events, state: sim.state };
    };
    const big = run(30000);
    assert.ok(big.events.some((e) => e.type === 'steamAddLayer'));
    assert.deepEqual(run(16), big, `第 ${day} 天`);
  }
});

test('每样升级单买，平均不吃亏：第 1～5 天、0.6～2.5 秒一下（每 0.1 秒一档）加起来，买了不比不买少', () => {
  // 不要求每一档都不少：机器人的数会跳几文（docs/rules.md 3.8），东西做得快、客人从门口早坐下，耐心反而掉得快一点。
  // 守住的是「买了一样东西，整体上吃亏」这种错（v0.4.3 复查时发现原来的双层蒸笼就是这样）
  for (const it of SHOP.filter((x) => x.kind === 'upgrade')) {
    let diff = 0;
    for (const day of [1, 2, 3, 4, 5]) {
      const plan = replayPlan(DAYS[day]);
      for (let tapMs = 600; tapMs <= 2500; tapMs += 100) {
        diff += playDay(effectivePlan(plan, [it.id]), { tapMs }).result.total - playDay(plan, { tapMs }).result.total;
      }
    }
    assert.ok(diff >= 0, `${it.name}：买了一共少 ${-diff} 文`);
  }
});

test('双层蒸笼不吃亏（v0.4.3 复查时改成蒸着时再点一下多放一笼）：三种手速、第 2～5 天，单买不比不买少，全买不比「除了它都买」少', () => {
  const ups = SHOP.filter((x) => x.kind === 'upgrade').map((x) => x.id);
  const noLayers = ups.filter((id) => id !== 'layers');
  for (const tapMs of [700, 1200, 2000]) {
    for (const day of [2, 3, 4, 5]) {
      const plan = replayPlan(DAYS[day]);
      const total = (owned: string[]) => playDay(effectivePlan(plan, owned), { tapMs }).result.total;
      assert.ok(total(['layers']) >= total([]), `${tapMs} 毫秒一下，第 ${day} 天：单买`);
      assert.ok(total(ups) >= total(noLayers), `${tapMs} 毫秒一下，第 ${day} 天：全买`);
    }
  }
});

test('装修小费：每位付钱的客人小费 + tipBonus，生气走掉的不给', () => {
  const plan = DAYS[1];
  const plain = playDay(plan, { tapMs: 1200 });
  const decor = playDay({ ...plan, tipBonus: 2 }, { tapMs: 1200 });
  assert.equal(decor.result.servedCount, plain.result.servedCount);
  assert.equal(decor.result.tips - plain.result.tips, 2 * plain.result.servedCount);
  assert.equal(playDay({ ...plan, tipBonus: -3 }, { tapMs: 1200 }).result.tips, plain.result.tips);
});

test('全买了：第 1～5 天机器人照样打得完，一般手速每天都不比没买时少', () => {
  let save = withDays({ '1': rec(1), '2': rec(1), '3': rec(1) }, 99999);
  for (const it of SHOP) save = buy(save, it)!;
  for (const day of [1, 2, 3, 4, 5]) {
    const base = playDay(DAYS[day], { tapMs: 1200 });
    const all = playDay(planWithShop(DAYS[day], save), { tapMs: 1200 });
    assert.ok(all.finished, `第 ${day} 天打不完`);
    assert.ok(all.result.total >= base.result.total, `第 ${day} 天：全买 ${all.result.total}，没买 ${base.result.total}`);
  }
});

// ---------------- 天和天之间 ----------------

test('拿到过星星、打烊结算过、玩过没有', () => {
  assert.equal(dayCleared({ '2': rec(0) }, 2), false);
  assert.equal(dayCleared({ '2': rec(1) }, 2), true);
  assert.equal(dexOpen({}, 1), false);
  assert.equal(dexOpen({ '1': rec(0) }, 1), true);
  assert.equal(dexOpen({ '1': rec(0, 0) }, 1), false);
  assert.equal(playedAny({}), false);
  assert.equal(playedAny({ '1': rec(0) }), true);
});
