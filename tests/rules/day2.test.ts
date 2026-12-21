import test from 'node:test';
import assert from 'node:assert/strict';
import { CATALOG } from '../../src/data/catalog.ts';
import { DAY1, DAY2, DAYS } from '../../src/data/days.ts';

test('第二天沿用第一天的座位和茶台，按 8.2 增加一只单层蒸笼、一个排队位、做好 15 秒后凉并换三档目标', () => {
  // 3.1、3.6 允许显式关掉小伙计、指定单层。8.2 要求省略 queueSlowdown，沿用 4.6 的默认值 2。
  // coolMs 是规则说明 v3（2026-12-19）加的（3.8、8.2），小克照说明补进期望值。目标是 v9（v0.4.6）提高的（8.6）。
  const { customers, steamLayers = 1, autoToCounter = false, ...settings } = DAY2;
  assert.equal(customers.length, 17);
  assert.equal(steamLayers, 1);
  assert.equal(autoToCounter, false);
  assert.deepEqual(settings, {
    day: 2, seats: 3, seatPreference: [1, 0, 2], seatDepth: [1, 0.75, 0.5],
    brewSpots: 2, serveSlots: 3, brewMs: 3000, targets: [200, 315, 455],
    steamers: [{ item: 'xiaolongbao', cookMs: 6000 }], queueSpots: 1, coolMs: 15000,
  });
});

test('第二天三阵共十七笔到店记录的顺序、毫秒、种类、整份点单和教学标记与 8.2 一致', () => {
  assert.deepEqual(DAY2.customers.map(({ atMs, kind, order, tutorial }) => [atMs, kind, order, tutorial ?? false]), [
    [0, 'grandma', ['xiaolongbao'], true],
    [4000, 'worker', ['green'], false],
    [9000, 'grandma', ['red'], false],
    [14000, 'worker', ['xiaolongbao'], false],
    [18000, 'grandma', ['chrysanthemum'], false],

    [24000, 'worker', ['xiaolongbao'], false],
    [27000, 'worker', ['red'], false],
    [30000, 'grandma', ['xiaolongbao'], false],
    [33000, 'worker', ['green'], false],
    [36000, 'worker', ['xiaolongbao'], false],
    [39000, 'grandma', ['chrysanthemum'], false],

    [55000, 'worker', ['red'], false],
    [58000, 'grandma', ['xiaolongbao'], false],
    [61000, 'worker', ['green'], false],
    [64000, 'worker', ['xiaolongbao'], false],
    [70000, 'grandma', ['red'], false],
    [76000, 'worker', ['xiaolongbao'], false],
  ]);
});

test('按第 5、6 节逐单核算，第二天十七位都满杯上齐合计 505 文', () => {
  let buns = 0;
  let tea = 0;
  let tips = 0;
  let comboBonus = 0;
  for (const [index, customer] of DAY2.customers.entries()) {
    for (const item of customer.order) {
      if (item === 'xiaolongbao') buns += CATALOG.items[item].price;
      else tea += CATALOG.items[item].price;
    }
    tips += 5 * CATALOG.kinds[customer.kind].tipPerCup;
    const combo = index + 1;
    comboBonus += Math.min(2 * (combo - 1), 10);
  }
  assert.equal(buns, 128);
  assert.equal(tea, 102);
  assert.equal(buns + tea, 230);
  assert.equal(tips, 135);
  assert.equal(comboBonus, 140);
  assert.equal(buns + tea + tips + comboBonus, 505);
});

test('DAYS 收录第一、二天，第一天仍省略蒸笼和排队的全部新字段', () => {
  assert.deepEqual(DAYS[1], DAY1);
  assert.deepEqual(DAYS[2], DAY2);
  for (const key of ['steamers', 'steamLayers', 'queueSpots', 'queueSlowdown']) {
    assert.equal(key in DAY1, false, `第一天不应写 ${key}`);
  }
});
