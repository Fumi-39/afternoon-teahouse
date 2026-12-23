// 第二章第 8 天的傍晚（src/scenes/day/duskPlan.ts）：天什么时候黑透、每一段染什么颜色、灯按什么顺序亮。
// 守着一件事：船伯的船出来以前，天已经黑透、灯全亮了（docs/ch2_design.md 第 8 天：天黑了他才来）
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { colorAt, DUSK_CUTS, duskAt, duskColor, duskSpan, LAMP_FADE, LAMP_FROM, lampAlpha, mix, NIGHT_TONE } from '../../src/scenes/day/duskPlan.ts';
import { PAVILION_DAYS, PAVILION_WEATHER } from '../../src/data/ch2/pavilionDays.ts';
import type { DayPlan } from '../../src/game/rules/types.ts';

const dusks = Object.values(PAVILION_DAYS).filter((p) => PAVILION_WEATHER[p.day] === 'dusk');
const lamps = [LAMP_FROM.lantern, LAMP_FROM.windLamp, LAMP_FROM.door, LAMP_FROM.boat, ...LAMP_FROM.windows, LAMP_FROM.farHomes, ...LAMP_FROM.farBoats];
/** 亮度（粗算，三个颜色平均） */
const light = (c: number): number => (((c >> 16) & 255) + ((c >> 8) & 255) + (c & 255)) / 3;

test('只有一天是傍晚，船伯就是那天坐船来', () => {
  assert.equal(dusks.length, 1);
  assert.ok(dusks[0].customers.some((c) => c.byBoat));
});

test('开门后先亮 20 秒，再一点点暗下去，不倒回去；船伯的船照计划最早出来以前 15 秒黑透，之后一直黑着', () => {
  const plan = dusks[0];
  const guest = plan.customers.find((c) => c.byBoat);
  assert.ok(guest?.byBoat);
  const sails = guest.atMs - guest.byBoat.sailMs;
  assert.equal(duskAt(0, plan), 0);
  assert.equal(duskAt(20000, plan), 0);
  assert.ok(duskAt(21000, plan) > 0);
  assert.ok(duskAt(sails - 16000, plan) < 1);
  assert.equal(duskAt(sails - 15000, plan), 1);
  assert.equal(duskAt(sails + 600000, plan), 1);
  let before = 0;
  for (let ms = 0; ms <= sails; ms += 500) {
    const t = duskAt(ms, plan);
    // 半秒最多黑千分之七：慢慢变，看不出跳
    assert.ok(t >= before && t - before < 0.007, `${ms} 毫秒时一下子黑了 ${t - before}`);
    before = t;
  }
});

test('时间跟着到店表走：最后一位提早了，天也早黑；没有坐船来的，按最后一位进门算；很短的一天也不出错', () => {
  const day = (customers: DayPlan['customers']) => ({ customers });
  assert.deepEqual(duskSpan(day([{ kind: 'boatman', atMs: 100000, order: ['red'], byBoat: { sailMs: 10000, restMs: 4000 } }])), { from: 20000, to: 75000 });
  assert.deepEqual(duskSpan(day([{ kind: 'grandma', atMs: 0, order: ['red'] }, { kind: 'worker', atMs: 90000, order: ['red'] }])), { from: 20000, to: 75000 });
  for (const plan of [day([]), day([{ kind: 'grandma', atMs: 5000, order: ['red'] }])]) {
    assert.equal(duskAt(0, plan), 0);
    assert.equal(duskAt(60000, plan), 1);
  }
});

test('天黑透以前每一盏灯都亮满；茶馆门口的红灯笼最先亮，对岸歇着的船最晚', () => {
  for (const from of lamps) {
    assert.equal(lampAlpha(from, from), 0);
    assert.equal(lampAlpha(from, 0), 0);
    assert.ok(from + LAMP_FADE <= 1, `从 ${from} 开始亮的那盏，天黑透了还没亮满`);
    assert.equal(lampAlpha(from, 1), 1);
  }
  assert.equal(Math.min(...lamps), LAMP_FROM.lantern);
  assert.equal(Math.max(...lamps), Math.max(...LAMP_FROM.farBoats));
  assert.ok(Math.abs(lampAlpha(0.3, 0.3 + LAMP_FADE / 2) - 0.5) < 1e-9);
});

test('天色：日落是橘粉，黑透是蓝紫；越来越暗；夜里街上比河上亮，人看得清', () => {
  assert.equal(duskColor(0, 0), 0xffe2c4);
  assert.equal(duskColor(609, 0), 0xf6d4be);
  assert.equal(duskColor(0, 1), 0x7c74ac);
  assert.equal(duskColor(400, 1), 0x6c6c9a);
  // 比表里还高、还低的，用最边上的颜色；天黑到几成也夹在 0～1
  assert.equal(duskColor(-50, 1), duskColor(0, 1));
  assert.equal(duskColor(900, 1), duskColor(609, 1));
  assert.equal(duskColor(300, 2), duskColor(300, 1));
  for (const y of [...DUSK_CUTS, 75, 330, 520]) {
    for (let t = 0; t < 1; t += 0.05) assert.ok(light(duskColor(y, t + 0.05)) < light(duskColor(y, t)), `高 ${y} 的地方，${t.toFixed(2)} 以后反而亮了`);
  }
  assert.ok(light(duskColor(560, 1)) - light(duskColor(330, 1)) > 25);
  // 在灯下面的人和柜台比外面的船亮
  const { counter, people, frame, boats } = NIGHT_TONE;
  assert.ok(light(counter) >= light(people) && light(people) > light(frame) && light(frame) > light(boats));
});

test('配色的小工具：两头是原来的颜色，中间匀着过渡，三个颜色各算各的', () => {
  assert.equal(mix(0x123456, 0xfedcba, 0), 0x123456);
  assert.equal(mix(0x123456, 0xfedcba, 1), 0xfedcba);
  assert.equal(mix(0x000000, 0xff8040, 0.5), 0x804020);
  const g = [[0, 0x000000], [100, 0x646464]] as const;
  assert.deepEqual([-10, 0, 50, 100, 200].map((y) => colorAt(g, y)), [0x000000, 0x000000, 0x323232, 0x646464, 0x646464]);
});
