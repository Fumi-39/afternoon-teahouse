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

/** 柜台上从左到右每一样能点的范围 */
function zones(L: DayLayout): { what: string; r: [number, number] }[] {
  const out: { what: string; r: [number, number] }[] = [];
  L.hit.canister.forEach((cx, i) => out.push({ what: `茶罐 ${i}`, r: [cx - 60 * L.s, cx + 60 * L.s] }));
  out.push({ what: '水壶', r: L.hit.kettle });
  L.hit.brew.forEach((r, i) => out.push({ what: `泡茶位 ${i}`, r }));
  L.hit.serve.forEach((r, i) => out.push({ what: `出餐台 ${i}`, r }));
  L.hit.steamer.forEach((r, i) => out.push({ what: `蒸笼 ${i}`, r }));
  out.push({ what: '小木桶', r: L.hit.bucket });
  return out;
}

for (const sc of SCREENS) {
  for (const steamers of [0, 1]) {
    test(`${sc.name}，${steamers} 只蒸笼：每样都够宽、不重叠、在安全区里`, () => {
      const L = layoutFor(sc.W, 860, sc.safe, BTN_H, SEAL, steamers);
      assert.equal(L.steamerX.length, steamers);
      assert.equal(L.hit.steamer.length, steamers);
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
      // 蒸笼在出餐托盘右边、小木桶左边
      for (const x of L.steamerX) {
        assert.ok(x > L.serveTrayX && x < L.bucketX);
      }
    });
  }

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
