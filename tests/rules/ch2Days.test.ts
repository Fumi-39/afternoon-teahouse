// 第二章试玩的两天（src/data/ch2/trialDays.ts）：用机器人（ch2robot.ts）守住「打得完、目标够得着、挑船有得挑」。
// 数字怎么来的见 docs/rules.md 12.8；完整的表用 node tools/botplay-ch2.ts 打印。
// 机器人的钱数对几百毫秒很敏感，所以要紧的几条不只看到店表上那一局，还看到店时刻前后晃 1.5 秒的几局（shake）。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BUSY, PRACTICE, TRIAL_DAYS, TRIAL_LABELS } from '../../src/data/ch2/trialDays.ts';
import { effectivePlan } from '../../src/game/rules/upgrades.ts';
import type { DayPlan } from '../../src/game/rules/types.ts';
import { ch2Perfect, playCh2Day, replayPlan, shake, type BoatPick, type Ch2RobotOptions } from './ch2robot.ts';

/** 试玩页上「小铺的四样升级：带上」 */
const FOUR = ['dish', 'kettle', 'fire', 'layers'];
const SEEDS = [0, 1, 2, 3, 4, 5, 6, 7];
const PICKS: BoatPick[] = ['look', 'first', 'last'];

const totals = (plan: DayPlan, opt: Ch2RobotOptions) => SEEDS.map((s) => playCh2Day(shake(plan, s), opt).result.total);

for (const base of Object.values(TRIAL_DAYS)) {
  const name = TRIAL_LABELS[base.day]?.short ?? `第 ${base.day} 天`;
  const plan = replayPlan(base);
  const trips = base.boats!.trips;

  test(`${name}：有名字；挂牌看的那位客人都在到店表上，一趟一趟往后排`, () => {
    assert.ok(TRIAL_LABELS[base.day]);
    trips.forEach((t, i) => {
      assert.ok(t.afterGuest >= 1 && t.afterGuest <= base.customers.length);
      if (i > 0) assert.ok(t.afterGuest > trips[i - 1].afterGuest);
    });
  });

  test(`${name}：手快又会安排（0.5 秒一下）、不买东西能拿满分`, () => {
    const run = playCh2Day(plan, { tapMs: 500, style: 'sharp' });
    assert.ok(run.finished);
    assert.equal(run.result.total, ch2Perfect(plan));
    assert.equal(run.result.stars, 3);
  });

  test(`${name}：三档目标一档比一档高，三星离满分 45～60 文（热闹那天 75～90 文；都容得下断一次连击）`, () => {
    const [a, b, c] = base.targets;
    assert.ok(a < b && b < c);
    const gap = ch2Perfect(plan) - c;
    const [min, max] = plan.day === BUSY.day ? [75, 90] : [45, 60];
    assert.ok(gap >= min && gap <= max, `三星 ${c} 离满分 ${gap} 文`);
  });

  test(`${name}：一般手速（1.2 秒一下）照常玩、看着挑船：没人生气走，船都来过，稳拿两星，拿不到三星`, () => {
    for (const s of SEEDS) {
      const run = playCh2Day(shake(plan, s), { tapMs: 1200 });
      assert.ok(run.finished);
      assert.equal(run.result.servedCount, base.customers.length);
      assert.equal(run.result.angryCount, 0);
      assert.equal(run.result.boats?.trips, trips.length);
      assert.equal(run.result.stars, 2, `晃法 ${s}：${run.result.total} 文`);
    }
  });

  test(`${name}：带上四样升级，一般手速照常玩也拿不到三星；手快（0.8 秒）又会安排的拿得到`, () => {
    const shop = effectivePlan(plan, FOUR);
    for (const pick of PICKS) {
      for (const t of totals(shop, { tapMs: 1200, pick })) assert.ok(t < base.targets[2], `${pick} ${t} 文就三星了`);
    }
    const run = playCh2Day(shop, { tapMs: 800, style: 'sharp' });
    assert.equal(run.result.stars, 3, `只有 ${run.result.total} 文`);
  });

  // 机器人的钱在慢的时候跳得厉害，只量一档守不住，几档都要够
  test(`${name}：普通模式、很慢（2～3 秒一下）照常玩也拿得到一星`, () => {
    for (const tapMs of [2000, 2250, 2500, 2750, 3000]) {
      for (const pick of PICKS) {
        const run = playCh2Day(plan, { tapMs, pick });
        assert.ok(run.finished);
        assert.ok(run.result.stars >= 1, `${tapMs} 毫秒一下、${pick} 只挣了 ${run.result.total} 文`);
      }
    }
  });

  test(`${name}：轻松模式、非常慢（6 秒一下）也打得完，所有人都上齐，挣到的钱够一星（不接船也一样）`, () => {
    for (const pick of [...PICKS, 'none']) {
      const run = playCh2Day(plan, { tapMs: 6000, relaxed: true, pick, limitMs: 1_800_000 });
      assert.ok(run.finished, `${pick} 到了最长时间还没打完`);
      assert.equal(run.result.servedCount, base.customers.length);
      assert.equal(run.result.angryCount, 0);
      assert.ok(run.result.total >= base.targets[0], `${pick} 只挣了 ${run.result.total} 文`);
    }
  });

  test(`${name}：挑船的答案不是每趟都一样（会挑的，两种牌都接过）`, () => {
    const { picks } = playCh2Day(plan, { tapMs: 800, style: 'sharp' });
    assert.equal(picks.length, trips.length);
    // 教学船只有一块牌，不算
    const two = [...picks].filter((_, i) => trips[i].cards.length === 2);
    assert.ok(two.includes('a') && two.includes('b'), `接的是 ${picks}`);
  });
}

test('练手要宽一点：1.5 秒一下照常玩，不管怎么挑船都有两星', () => {
  for (const pick of PICKS) {
    for (const t of totals(replayPlan(PRACTICE), { tapMs: 1500, pick })) assert.ok(t >= PRACTICE.targets[1], `${pick} 只有 ${t} 文`);
  }
});

test('热闹：会挑的比总接一种平均多 50 文以上（0.6～1.0 秒一下，没升级、带升级都是）', () => {
  for (const plan of [replayPlan(BUSY), effectivePlan(replayPlan(BUSY), FOUR)]) {
    const mean = (pick: BoatPick) => {
      const all = [600, 700, 800, 900, 1000].flatMap((tapMs) => totals(plan, { tapMs, style: 'sharp', pick }));
      return all.reduce((x, y) => x + y, 0) / all.length;
    };
    const look = mean('look');
    for (const pick of ['first', 'last']) {
      const more = look - mean(pick);
      assert.ok(more >= 50, `只比 ${pick} 多 ${more.toFixed(0)} 文`);
    }
  }
});

test('热闹：一条船都不接，一般手速拿不到两星，手再快也拿不到三星', () => {
  const plan = replayPlan(BUSY);
  for (const t of totals(plan, { tapMs: 1200, pick: 'none' })) assert.ok(t < BUSY.targets[1], `${t} 文`);
  for (const t of totals(plan, { tapMs: 500, style: 'sharp', pick: 'none' })) assert.ok(t < BUSY.targets[2], `${t} 文`);
});
