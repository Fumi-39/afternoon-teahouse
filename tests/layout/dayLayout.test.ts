// 营业画面柜台上的摆法（src/scenes/day/dayLayout.ts）：每样东西能点的范围够宽（至少 48pt）、互相不重叠、都在安全区里。
// 第 1 天（没有蒸笼）和第 2 天（一只蒸笼）各在三种屏幕上查：妈妈的 iPhone 15 Plus、最窄的横屏 iPhone（SE，16:9）、最宽的画面（2.8:1）。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { layoutFor, type DayLayout } from '../../src/scenes/day/dayLayout.ts';

/** 48pt、52pt 换成画面里的单位（画面高 860 = 430pt × 2） */
const BTN_H = 96;
const SEAL = 104;

const SCREENS = [
  // 932×430pt 横过来：灵动岛那边 59pt、底部横条 21pt，再各加 16 的边
  { name: 'iPhone 15 Plus', W: 1864, safe: { top: 16, right: 134, bottom: 58, left: 134 } },
  // 667×375pt：没有刘海
  { name: 'iPhone SE', W: 1530, safe: { top: 16, right: 16, bottom: 16, left: 16 } },
  // 很宽的屏幕（2.8:1，画面最宽）：多出来的地方分给空隙
  { name: '很宽的屏幕', W: 2408, safe: { top: 16, right: 16, bottom: 16, left: 16 } },
];

/** v0.2.3 的第 1 天摆法（小克 2026-12-18 用 v0.2.3 的 dayLayout.ts 算的） */
const DAY1_V023: Record<string, unknown> = {
  'iPhone 15 Plus': { s: 1, canisterX: [202, 322, 442], kettleX: 632, brewX: [826, 970], serveX: [1218, 1330, 1442], serveTrayX: 1330, bucketX: 1660, seatX: [534, 912, 1290] },
  'iPhone SE': { s: 1, canisterX: [84, 204, 324], kettleX: 489.5, brewX: [659, 803], serveX: [1026.5, 1138.5, 1250.5], serveTrayX: 1138.5, bucketX: 1444, seatX: [416, 686, 956] },
  '很宽的屏幕': { s: 1, canisterX: [390, 510, 630], kettleX: 862, brewX: [1098, 1242], serveX: [1532, 1644, 1756], serveTrayX: 1644, bucketX: 2016, seatX: [416, 836, 1256] },
};

/** v0.3.4 以前的第 2 天摆法（小克 2026-12-19 改第 3 天的排法之前用 v0.3.3 的 dayLayout.ts 算的） */
const DAY2_V033: Record<string, unknown> = {
  'iPhone 15 Plus': { s: 0.94, canisterX: [198.16, 310.48, 422.81], kettleX: 574.44, brewX: [729.82, 864.61], serveX: [1070.53, 1175.36, 1280.2], serveTrayX: 1175.36, steamerX: [1488.93], bucketX: 1663.97, hit: { kettle: [489.26, 656.81], brew: [[656.81, 797.21], [797.21, 937.62]], serve: [[968.8, 1122.95], [1122.95, 1227.78], [1227.78, 1381.93]], steamer: [[1400.01, 1577.85]], bucket: [1585.93, 1742] } },
  'iPhone SE': { s: 0.88, canisterX: [76.68, 182.03, 287.39], kettleX: 429.62, brewX: [575.36, 701.79], serveX: [894.94, 993.27, 1091.6], serveTrayX: 993.27, steamerX: [1287.39], bucketX: 1451.57, hit: { kettle: [349.72, 506.88], brew: [[506.88, 638.57], [638.57, 770.27]], serve: [[798.9, 944.1], [944.1, 1042.44], [1042.44, 1187.64]], steamer: [[1203.98, 1370.79]], bucket: [1377.13, 1526] } },
  '很宽的屏幕': { s: 1, canisterX: [245, 365, 485], kettleX: 717, brewX: [953, 1097], serveX: [1387, 1499, 1611], serveTrayX: 1499, steamerX: [1904], bucketX: 2161, hit: { kettle: [626, 808], brew: [[875, 1025], [1025, 1175]], serve: [[1279, 1443], [1443, 1555], [1555, 1719]], steamer: [[1809, 1999]], bucket: [2079, 2243] } },
};

/** 柜台上从左到右每一样能点的范围 */
function zones(L: DayLayout): { what: string; r: [number, number] }[] {
  const out: { what: string; r: [number, number] }[] = [];
  L.hit.canister.forEach((cx, i) => out.push({ what: `茶罐 ${i}`, r: [cx - L.hit.canisterHalf, cx + L.hit.canisterHalf] }));
  out.push({ what: '水壶', r: L.hit.kettle });
  L.hit.brew.forEach((r, i) => out.push({ what: `泡茶位 ${i}`, r }));
  if (L.hit.honey) out.push({ what: '蜜罐', r: L.hit.honey });
  L.hit.serve.forEach((r, i) => out.push({ what: `出餐台 ${i}`, r }));
  L.hit.steamer.forEach((r, i) => out.push({ what: `蒸笼 ${i}`, r }));
  out.push({ what: '小木桶', r: L.hit.bucket });
  return out;
}

// 第 1 天：没有蒸笼；第 2 天：一只蒸笼；第 3 天：两只蒸笼、蜜罐（挤一挤的排法）
const DAY_SHAPES = [
  { name: '第 1 天', steamers: 0, honey: false },
  { name: '第 2 天', steamers: 1, honey: false },
  { name: '第 3 天', steamers: 2, honey: true },
];

// 比所有 iPhone 都窄的屏（iPad 那样接近 4:3；v0.3.4 复查发现第 3 天的一排会伸出屏幕）：
// 这里不要求 48pt（iPad 上 1 单位不到 1pt，而且不是妈妈的手机），只要求整排在安全区里、不重叠、东西在自己的范围里
for (const W of [1480, 1430, 1400, 1238, 1147, 900]) {
  test(`宽 ${W} 的窄屏，第 3 天：整排在安全区里、不重叠`, () => {
    const safe = { top: 16, right: 16, bottom: 16, left: 16 };
    const L = layoutFor(W, 860, safe, BTN_H, SEAL, 2, true);
    const z = zones(L);
    for (let i = 1; i < z.length; i++) assert.ok(z[i].r[0] >= z[i - 1].r[1] - 0.001, `${z[i - 1].what} 和 ${z[i].what} 的范围重叠了`);
    // 能点的范围在屏幕里（小木桶右边多出的 20 本来就会伸进安全区的边，iPhone 上也一样）
    assert.ok(z[0].r[0] >= 0 && z[z.length - 1].r[1] <= W, '能点的范围伸出屏幕了');
    assert.ok(L.canisterX[0] - 60 * L.s >= safe.left, '最左边的茶罐跑出安全区了');
    assert.ok(L.bucketX + 62 * L.s <= W - safe.right, '小木桶跑出安全区了');
    L.serveX.forEach((x, i) => assert.ok(x >= L.hit.serve[i][0] && x <= L.hit.serve[i][1]));
    L.steamerX.forEach((x, i) => assert.ok(x >= L.hit.steamer[i][0] && x <= L.hit.steamer[i][1]));
    assert.ok(L.honeyX !== null && L.hit.honey && L.honeyX >= L.hit.honey[0] && L.honeyX <= L.hit.honey[1]);
    const pitch = L.serveX[1] - L.serveX[0];
    assert.ok(pitch + 56 * L.s <= 170 * L.serveTrayScaleX + 0.001, '出餐台两头的东西伸到盘沿上了');
    // 托盘横着拉宽最多 15%（和 iPhone 上一样）
    assert.ok(L.serveTrayScaleX / L.s <= 1.15 + 1e-9, `托盘横着拉宽了 ${((L.serveTrayScaleX / L.s - 1) * 100).toFixed(0)}%`);
  });
}

for (const sc of SCREENS) {
  for (const { name, steamers, honey } of DAY_SHAPES) {
    test(`${sc.name}，${name}（${steamers} 只蒸笼${honey ? '、蜜罐' : ''}）：每样都够宽、不重叠、在安全区里`, () => {
      const L = layoutFor(sc.W, 860, sc.safe, BTN_H, SEAL, steamers, honey);
      assert.equal(L.steamerX.length, steamers);
      assert.equal(L.hit.steamer.length, steamers);
      assert.equal(L.honeyX !== null, honey);
      assert.equal(L.hit.honey !== null, honey);
      const z = zones(L);
      for (const { what, r } of z) {
        assert.ok(r[1] - r[0] >= 96, `${what} 能点的宽度 ${(r[1] - r[0]).toFixed(1)} 不到 96（48pt）`);
      }
      for (let i = 1; i < z.length; i++) {
        assert.ok(z[i].r[0] >= z[i - 1].r[1] - 0.001, `${z[i - 1].what} 和 ${z[i].what} 的范围重叠了`);
      }
      // 东西本身（不算点偏一点也算的那一圈）在安全区里
      assert.ok(L.canisterX[0] - 60 * L.s >= sc.safe.left, '最左边的茶罐跑出安全区了');
      assert.ok(L.bucketX + 62 * L.s <= sc.W - sc.safe.right, '小木桶跑出安全区了');
      // 蒸笼在出餐托盘右边、小木桶左边；蜜罐在茶盘和出餐托盘中间
      for (const x of L.steamerX) {
        assert.ok(x > L.serveTrayX && x < L.bucketX);
      }
      if (L.honeyX !== null) assert.ok(L.honeyX > L.teaTrayX && L.honeyX < L.serveTrayX);
      // 每样东西在它自己能点的范围里（中心）
      L.canisterX.forEach((x, i) => assert.ok(x >= z[i].r[0] && x <= z[i].r[1]));
      L.serveX.forEach((x, i) => assert.ok(x >= L.hit.serve[i][0] && x <= L.hit.serve[i][1], `出餐台第 ${i} 格的东西不在它能点的范围里`));
      L.steamerX.forEach((x, i) => assert.ok(x >= L.hit.steamer[i][0] && x <= L.hit.steamer[i][1]));
      if (L.honeyX !== null && L.hit.honey) assert.ok(L.honeyX >= L.hit.honey[0] && L.honeyX <= L.hit.honey[1]);
      // 出餐台上挨着的两样不叠在一起（东西最宽是一格宽 SERVE_GAP × s），两头的东西在红色盘面里（中心左右各 170 × 托盘横着的缩放）
      const pitch = L.serveX[1] - L.serveX[0];
      assert.ok(pitch >= 112 * L.s - 0.001, '出餐台上挨着的两样叠在一起了');
      assert.ok(pitch + 56 * L.s <= 170 * L.serveTrayScaleX + 0.001, '出餐台两头的东西伸到盘沿上了');
    });
  }

  test(`${sc.name}：第 2 天（一只蒸笼）的摆法和 v0.3.3 一模一样`, () => {
    const a = layoutFor(sc.W, 860, sc.safe, BTN_H, SEAL, 1);
    const r = (x: number) => Math.round(x * 100) / 100;
    const got = {
      s: r(a.s), canisterX: a.canisterX.map(r), kettleX: r(a.kettleX), brewX: a.brewX.map(r), serveX: a.serveX.map(r), serveTrayX: r(a.serveTrayX),
      steamerX: a.steamerX.map(r), bucketX: r(a.bucketX),
      hit: { kettle: a.hit.kettle.map(r), brew: a.hit.brew.map((z) => z.map(r)), serve: a.hit.serve.map((z) => z.map(r)), steamer: a.hit.steamer.map((z) => z.map(r)), bucket: a.hit.bucket.map(r) },
    };
    assert.deepEqual(got, DAY2_V033[sc.name]);
    assert.equal(a.hit.canisterHalf, 60 * a.s);
    assert.equal(a.serveTrayScaleX, a.s);
    assert.equal(a.honeyX, null);
  });

  test(`${sc.name}：第 3 天出餐台中间那一格、茶罐至少 48pt，蜜罐和左右的东西差不多大`, () => {
    const L = layoutFor(sc.W, 860, sc.safe, BTN_H, SEAL, 2, true);
    assert.ok(L.hit.serve[1][1] - L.hit.serve[1][0] >= 96);
    assert.ok(L.hit.canisterHalf * 2 >= 96);
    // 宽屏上不缩、不拉
    if (sc.name === '很宽的屏幕') {
      assert.equal(L.s, 1);
      assert.equal(L.serveTrayScaleX, 1);
    }
    // 托盘横着拉宽最多 15%（窄屏上三格要放得下）
    assert.ok(L.serveTrayScaleX / L.s <= 1.15, `托盘横着拉宽了 ${((L.serveTrayScaleX / L.s - 1) * 100).toFixed(0)}%`);
  });

  test(`${sc.name}：没有蒸笼的一天（第 1 天）横向的摆法和 v0.2.3 一模一样`, () => {
    const a = layoutFor(sc.W, 860, sc.safe, BTN_H, SEAL);
    const b = layoutFor(sc.W, 860, sc.safe, BTN_H, SEAL, 0);
    assert.deepEqual(a, b);
    // 下面的数是 v0.2.3（还没有蒸笼的版本）在这三种屏幕上算出来的，钉在这里：以后改摆法不能动到第 1 天的横向位置。
    // 纵向的有意改过：v0.3.1 出餐托盘照茶盘的角度重画、矮了（112 → 93 高），托盘上东西的底边 serveY 从 baseY − 40s 改成 33s；
    // v0.3.2 换成 Fumi 选的托盘 2 号（99 高），改成 baseY − 31s
    const r = (x: number) => Math.round(x * 100) / 100;
    const got = {
      s: r(a.s), canisterX: a.canisterX.map(r), kettleX: r(a.kettleX), brewX: a.brewX.map(r),
      serveX: a.serveX.map(r), serveTrayX: r(a.serveTrayX), bucketX: r(a.bucketX), seatX: a.seatX.map(r),
    };
    assert.deepEqual(got, DAY1_V023[sc.name]);
    assert.equal(r(a.serveY), r(a.baseY - 31 * a.s));
  });

  test(`${sc.name}：门口排队的位子在门槛上，最右边那张桌子的右边`, () => {
    const L = layoutFor(sc.W, 860, sc.safe, BTN_H, SEAL, 1);
    assert.equal(L.door.queueX, L.door.inX);
    assert.ok(L.door.queueX > L.seatX[2]);
    assert.ok(L.door.queueX < L.door.coverX, '排队的位子不能在右门板后面');
  });
}
