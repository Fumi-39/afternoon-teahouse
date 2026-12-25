// 第二章的几天：试玩的两天（src/data/ch2/trialDays.ts）、第 1～8 天（src/data/ch2/pavilionDays.ts）。
// 用机器人（ch2robot.ts）守住「打得完、目标够得着、挑船有得挑」。
// 数字怎么来的见 docs/rules.md 12.8；完整的表用 node tools/botplay-ch2.ts 打印。
// 机器人的钱数对几百毫秒很敏感，所以要紧的几条不只看到店表上那一局，还看到店时刻前后晃 1.5 秒的几局（shake）。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { AZHOU_FROM, CH2_FIRST_DAY, PAVILION_DAY1, PAVILION_DAY2, PAVILION_DAYS, PAVILION_LABELS, PAVILION_WEATHER, chapterDay } from '../../src/data/ch2/pavilionDays.ts';
import { BUSY, PRACTICE, TRIAL_DAYS, TRIAL_LABELS } from '../../src/data/ch2/trialDays.ts';
import { DAYS, DAY_TITLES, LAST_DAY } from '../../src/data/days.ts';
import { PAVILION_FROM_DAY } from '../../src/data/lines.ts';
import { dayInfo, nextDay } from '../../src/game/dayPlans.ts';
import { latestOpenDay } from '../../src/game/progress.ts';
import { effectivePlan } from '../../src/game/rules/upgrades.ts';
import type { DayPlan } from '../../src/game/rules/types.ts';
import type { DayRecord } from '../../src/systems/save/types.ts';
import { ch2Perfect, playCh2Day, replayPlan, shake, type BoatPick, type Ch2RobotOptions } from './ch2robot.ts';

/** 第一章小铺的四样升级都买了 */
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

// ---------------- 第 1～8 天 ----------------

/** 机器人量出来写进 docs/rules.md 12.8 的数。改了到店表、船牌、目标，这里和那张表要一起改 */
const MEASURED: Record<number, { perfect: number; best: number; answer: string }> = {
  // perfect：满分（每趟船都按贵的那块牌算）；best：手快又会安排（0.5 秒一下）真拿到的；answer：每趟船该接哪一块（a 红旗，b 蓝旗）
  6: { perfect: 568, best: 568, answer: 'a' },
  7: { perfect: 822, best: 820, answer: 'aba' },
  8: { perfect: 965, best: 961, answer: 'bab' },
  9: { perfect: 1033, best: 1033, answer: 'abb' },
  10: { perfect: 1041, best: 1041, answer: 'aba' },
  11: { perfect: 1077, best: 1077, answer: 'aab' },
  12: { perfect: 1178, best: 1176, answer: 'baab' },
  13: { perfect: 1271, best: 1271, answer: 'abba' },
};
const ALL_DAYS = Object.values(PAVILION_DAYS);
/** 数「几局里有几局」用的：比上面多晃几次 */
const MANY = Array.from({ length: 25 }, (_, i) => i);
const mean = (list: number[]) => list.reduce((x, y) => x + y, 0) / list.length;
/** 不带升级、会安排、0.8 秒一下：25 局里几局三星 */
const threeStars = (base: DayPlan) => MANY.filter((s) => playCh2Day(shake(replayPlan(base), s), { tapMs: 800, style: 'sharp' }).result.stars === 3).length;

for (const base of ALL_DAYS) {
  const name = PAVILION_LABELS[base.day].short;
  const plan = replayPlan(base);
  const trips = base.boats!.trips;
  const want = MEASURED[base.day];

  test(`${name}：满分、手快又会安排拿到的钱、挑船的好答案，和 docs/rules.md 12.8 写的一样`, () => {
    assert.equal(ch2Perfect(plan), want.perfect);
    const run = playCh2Day(plan, { tapMs: 500, style: 'sharp' });
    assert.ok(run.finished);
    assert.equal(run.result.total, want.best);
    assert.equal(run.picks, want.answer);
  });

  test(`${name}：三档目标一档比一档高、都是整十，三星离满分 50～70 文`, () => {
    const [a, b, c] = base.targets;
    assert.ok(a < b && b < c);
    for (const t of base.targets) assert.equal(t % 10, 0);
    const gap = want.perfect - c;
    assert.ok(gap >= 50 && gap <= 70, `三星 ${c} 离满分 ${gap} 文`);
  });

  test(`${name}：不买东西也拿得到三星（会安排，0.7、0.8 秒一下；0.8 秒前后晃，25 局里至少 15 局）`, () => {
    for (const tapMs of [700, 800]) {
      const { total, stars } = playCh2Day(plan, { tapMs, style: 'sharp' }).result;
      assert.equal(stars, 3, `${tapMs} 毫秒一下只有 ${total} 文`);
    }
    const n = threeStars(base);
    assert.ok(n >= 15, `只有 ${n} 局`);
  });

  test(`${name}：一般手速（1.2、1.5 秒一下）照常玩、看着挑船：没人生气走，船都来过，至少两星，拿不到三星（第 1 天晃得巧可以）`, () => {
    for (const tapMs of [1200, 1500]) {
      for (const s of SEEDS) {
        const run = playCh2Day(shake(plan, s), { tapMs });
        const say = `${tapMs} 毫秒一下、晃法 ${s}：${run.result.total} 文，走了 ${run.result.angryCount} 位`;
        assert.ok(run.finished, say);
        assert.equal(run.result.angryCount, 0, say);
        assert.equal(run.result.servedCount, base.customers.length, say);
        assert.equal(run.result.boats?.trips, trips.length, say);
        assert.ok(run.result.stars >= 2, say);
        if (base.day !== PAVILION_DAY1.day) assert.equal(run.result.stars, 2, say);
      }
    }
  });

  test(`${name}：很慢（2～3 秒一下）照常玩也有一星；2 秒一下最多走一位（第 1～3 天一位都不走，第 6 天姑娘占座久，最多两位）`, () => {
    for (const tapMs of [2000, 2250, 2500, 2750, 3000]) {
      for (const pick of PICKS) {
        for (const s of SEEDS) {
          const run = playCh2Day(shake(plan, s), { tapMs, pick });
          assert.ok(run.finished);
          assert.ok(run.result.stars >= 1, `${tapMs} 毫秒一下、${pick}、晃法 ${s} 只挣了 ${run.result.total} 文`);
          if (tapMs === 2000 && pick === 'look') assert.ok(run.result.angryCount <= (base.day === 11 ? 2 : base.board ? 1 : 0), `走了 ${run.result.angryCount} 位`);
        }
      }
    }
  });

  test(`${name}：轻松模式、非常慢（6 秒一下）也打得完，没人走，至少一星（一条船都不接也一样）`, () => {
    for (const pick of [...PICKS, 'none']) {
      const run = playCh2Day(plan, { tapMs: 6000, relaxed: true, pick, limitMs: 1_800_000 });
      assert.ok(run.finished, `${pick} 到了最长时间还没打完`);
      assert.equal(run.result.servedCount, base.customers.length);
      assert.equal(run.result.angryCount, 0);
      assert.ok(run.result.stars >= 1, `${pick} 只挣了 ${run.result.total} 文`);
    }
  });

  // 后四天客人、船多一些，放宽到 3 分钟、3 分 50
  test(`${name}：一天多长：会安排 0.7 秒一下 2 分 20～2 分 45，照常 1.2 秒一下不超过 3 分 25`, () => {
    const [most, slow] = chapterDay(base.day) <= 6 ? [165, 205] : [180, 230];
    for (const s of SEEDS) {
      const quick = playCh2Day(shake(plan, s), { tapMs: 700, style: 'sharp' }).ms / 1000;
      assert.ok(quick >= 140 && quick <= most, `会安排 ${quick.toFixed(0)} 秒`);
      const usual = playCh2Day(shake(plan, s), { tapMs: 1200 }).ms / 1000;
      assert.ok(usual <= slow, `照常 ${usual.toFixed(0)} 秒`);
    }
  });

  test(`${name}：到店表：头一位教学客人点单不掉耐心，后面按时间排；挂牌看的客人都在表上，一趟一趟往后排`, () => {
    base.customers.forEach((c, i) => {
      assert.equal(c.tutorial ?? false, i === 0);
      if (i > 0) assert.ok(c.atMs > base.customers[i - 1].atMs);
    });
    trips.forEach((t, i) => {
      assert.ok(t.afterGuest >= 1 && t.afterGuest <= base.customers.length);
      if (i > 0) assert.ok(t.afterGuest > trips[i - 1].afterGuest);
    });
  });

  // 陶壶一壶三碗，大叔一次要两碗。他来之前客人要走的碗数除以 3 余 2 的话，壶里只剩一碗，他一定掉茶杯、断连击
  test(`${name}：要两碗姜枣茶的大叔来的时候，壶里不会只剩一碗`, () => {
    const bowls = base.pot!.bowls;
    let poured = 0;
    for (const c of base.customers) {
      const n = c.order.filter((x) => x === 'gingerTea').length;
      if (n === 2) assert.notEqual(poured % bowls, bowls - 1, `${c.atMs} 毫秒来的那位`);
      poured += n;
    }
  });

  if (trips.length > 1) {
    test(`${name}：看着挑船比总接红旗、总接蓝旗、一条都不接都多（0.6～1.0 秒一下平均）`, () => {
      const avg = (pick: BoatPick) => mean([600, 700, 800, 900, 1000].flatMap((tapMs) => totals(plan, { tapMs, style: 'sharp', pick })));
      const look = avg('look');
      for (const pick of ['first', 'last', 'none']) {
        const more = look - avg(pick);
        assert.ok(more >= 20, `只比 ${pick} 多 ${more.toFixed(0)} 文`);
      }
    });
  }
}

test('第 1～8 天：满分和三星一天比一天高；前七天低于热闹的一天，第 8 天不超过它太多；三星都比热闹那天好拿', () => {
  assert.ok(ch2Perfect(ALL_DAYS[7]) - ch2Perfect(BUSY) <= 30);
  for (const base of ALL_DAYS.slice(0, 7)) assert.ok(ch2Perfect(base) < ch2Perfect(BUSY));
  const days = ALL_DAYS;
  for (let i = 1; i < days.length; i++) {
    assert.ok(ch2Perfect(days[i]) > ch2Perfect(days[i - 1]), `第 ${i} 天和下一天`);
    assert.ok(days[i].targets[2] > days[i - 1].targets[2], `第 ${i} 天和下一天`);
  }
  const busy = threeStars(BUSY);
  for (const base of ALL_DAYS) assert.ok(threeStars(base) > busy, `${PAVILION_LABELS[base.day].short}不比热闹那天（25 局里 ${busy} 局三星）好拿`);
});

test('第 1～3 天没有案板和蜜罐，没有人、没有船牌要糖藕；第 4 天起才有，一碟切 2 秒；续点第 6 天起，船伯只有第 8 天最后一位', () => {
  for (const base of ALL_DAYS) {
    const items = [...base.customers.flatMap((c) => c.order), ...base.boats!.trips.flatMap((t) => t.cards.flat())];
    const lotus = items.some((x) => x === 'lotus' || x === 'lotusHoney');
    const fourth = chapterDay(base.day) >= 4;
    assert.equal(lotus, fourth);
    assert.deepEqual(base.board, fourth ? { item: 'lotus', cutMs: 2000 } : undefined);
    assert.equal(base.honey ?? false, fourth);
    base.customers.forEach((c, i) => {
      // 画画姑娘才续点，续的总是红茶（玩家学得会、可以先泡）
      assert.deepEqual(c.then, c.kind === 'painter' ? ['red'] : undefined);
      if (c.kind === 'painter') assert.ok(chapterDay(base.day) >= 6);
      const last = chapterDay(base.day) === 8 && i === base.customers.length - 1;
      assert.equal(c.kind === 'boatman', last);
      assert.equal(c.staysCalm ?? false, last);
      assert.deepEqual(c.byBoat, last ? { sailMs: 10000, restMs: 4000 } : undefined);
      if (last) assert.ok(c.order.includes('gingerTea'));
    });
    if (chapterDay(base.day) === 6) assert.ok(base.customers[0].kind === 'painter' && base.customers[0].tutorial);
  }
});

test('只有第 1 天是教学船（一块牌、一直等着）；别的天每趟两块牌，红旗船总要姜枣茶', () => {
  for (const base of ALL_DAYS) {
    for (const t of base.boats!.trips) {
      const teach = base === PAVILION_DAY1;
      assert.equal(t.waits ?? false, teach);
      assert.equal(t.cards.length, teach ? 1 : 2);
      // 红旗船是船伯的，他喊过「姜多放些」；第 1 天的教学船也是他的（第 2 天阿舟说的）
      assert.ok(t.cards[0].includes('gingerTea'));
      if (!teach) assert.deepEqual(t.cards[0], ['gingerTea', 'gingerTea', 'gingerTea']);
    }
  }
});

test('船的规则和台面，八天和试玩的两天一样（两个文件各抄了一份）；只有第 5 天雾大，船多划 6 秒', () => {
  assert.deepEqual(PAVILION_DAY2.boats!.rules, PRACTICE.boats!.rules);
  const table = ({ seats, seatPreference, seatDepth, brewSpots, serveSlots, brewMs, steamers, pot, queueSpots, coolMs }: DayPlan) =>
    ({ seats, seatPreference, seatDepth, brewSpots, serveSlots, brewMs, steamers, pot, queueSpots, coolMs });
  for (const base of ALL_DAYS) {
    const slow = chapterDay(base.day) === 5 ? { approachMs: 24000 } : {};
    assert.deepEqual(base.boats!.rules, { ...PRACTICE.boats!.rules, ...slow });
    assert.deepEqual(table(base), table(PRACTICE));
  }
});

test('名字、天气：每一天都有，写的是章内的第几天，不漏内部编号', () => {
  assert.deepEqual(Object.keys(PAVILION_DAYS).map(Number), [6, 7, 8, 9, 10, 11, 12, 13]);
  assert.equal(CH2_FIRST_DAY, LAST_DAY + 1);
  assert.equal(PAVILION_FROM_DAY, CH2_FIRST_DAY);
  assert.equal(chapterDay(AZHOU_FROM), 2);
  assert.deepEqual(Object.values(PAVILION_LABELS).map((l) => l.title), ['掸灰开张', '桥洞里来船', '歇脚的挑担人', '甜藕切片', '雾里认船灯', '画里的茶亭', '雨停了', '满河船灯']);
  for (const [key, plan] of Object.entries(PAVILION_DAYS)) {
    assert.equal(plan.day, Number(key));
    assert.equal(PAVILION_LABELS[plan.day].short, `第 ${chapterDay(plan.day)} 天`);
    assert.ok(PAVILION_WEATHER[plan.day]);
    // 第二章的天不进第一章的表：不然 LAST_DAY 变了，第一章的地图、结算跟着变
    assert.equal(DAYS[plan.day], undefined);
  }
});

test('打开哪一天：两章的天都查得到；热闹、练手打不开，乱写的给第 1 天', () => {
  for (const plan of Object.values(DAYS)) assert.deepEqual(dayInfo(plan.day), { plan, label: `第 ${plan.day} 天`, title: DAY_TITLES[plan.day] });
  for (const plan of ALL_DAYS) assert.deepEqual(dayInfo(plan.day), { plan, label: `第 ${chapterDay(plan.day)} 天`, title: PAVILION_LABELS[plan.day].title });
  for (const odd of [undefined, 0, 14, BUSY.day, 99, -1, 6.5, NaN]) assert.equal(dayInfo(odd).plan, DAYS[1], String(odd));
});

test('打完接着玩哪一天：拿到过星才有下一天；每一章的最后一天打完没有（去下一章要先看结尾）；第一章的算法没变', () => {
  const rec = (bestStars: DayRecord['bestStars']): DayRecord => ({ bestStars, bestTotal: 100, plays: 1 });
  /** 第二章打过了 day 以前的每一天 */
  const upTo = (day: number) => Object.fromEntries(ALL_DAYS.filter((p) => p.day < day).map((p) => [p.day, rec(1)]));
  for (const day of [6, 7, 8, 9, 10, 11, 12]) {
    assert.equal(nextDay(day, upTo(day)), null);
    assert.equal(nextDay(day, { ...upTo(day), [day]: rec(0) }), null, '没拿到星');
    assert.equal(nextDay(day, { ...upTo(day), [day]: rec(1) }), day + 1);
    // 后面的也打过了，回头再玩这一天
    assert.equal(nextDay(day, { ...upTo(14), [day]: rec(3) }), day + 1);
  }
  assert.equal(nextDay(13, { ...upTo(13), 13: rec(3) }), null);

  // DayScene 原来写在结算单里的那一行
  const before = (day: number, days: Record<string, DayRecord>) => (latestOpenDay(days, LAST_DAY) > day && DAYS[day + 1] ? day + 1 : null);
  const saves: Record<string, DayRecord>[] = [{}, { 1: rec(0) }, { 1: rec(1) }, { 1: rec(3), 2: rec(2) }, { 1: rec(1), 2: rec(1), 3: rec(1), 4: rec(1), 5: rec(3) }, { 3: rec(3) }];
  for (const days of saves) for (let day = 1; day <= LAST_DAY; day++) assert.equal(nextDay(day, days), before(day, days));
  assert.equal(nextDay(1, { 1: rec(1) }), 2);
  assert.equal(nextDay(LAST_DAY, saves[4]), null, '第 5 天打完不直接跳进第二章');
});
