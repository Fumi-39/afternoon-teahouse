// 第二章「河边茶亭」的摆法（src/scenes/day/dayLayout.ts 的 pavilionLayoutFor；docs/ch2_design.md 第 3、6 节）：
// 柜台上 13 样每样都点得准、不重叠、不出安全区；左下角的船牌、三位客人的气泡、左上角的纸牌、排队的人互相不盖住。
// 还守着一件事：第一章的摆法一个数都不变。第 1、2 天在 tests/layout/dayLayout.test.ts 里钉着，第 3～5 天（两只蒸笼、蜜罐）钉在这里。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { COUNTER_TOP, layoutFor, pavilionLayoutFor, type DayLayout } from '../../src/scenes/day/dayLayout.ts';
import { isHoneyed, itemTexture, steamerTexture, teaTexture } from '../../src/game/textureNames.ts';
import { dripTips, postPlace } from '../../src/scenes/day/pavilion.ts';
import { decorSpots } from '../../src/scenes/day/pavilionDecor.ts';
import { PAVILION_DAYS } from '../../src/data/ch2/pavilionDays.ts';
import { figureOf } from '../../src/data/figures.ts';

/** 48pt、52pt 换成画面里的单位（画面高 860 = 430pt × 2） */
const BTN_H = 96;
const SEAL = 104;

const SCREENS = [
  { name: 'iPhone 15 Plus', W: 1864, safe: { top: 16, right: 134, bottom: 58, left: 134 } },
  { name: 'iPhone SE', W: 1530, safe: { top: 16, right: 16, bottom: 16, left: 16 } },
  { name: '很宽的屏幕', W: 2408, safe: { top: 16, right: 16, bottom: 16, left: 16 } },
  // 试玩版是在 Safari 里打开的（工具栏占掉一条，画面更宽）：814×380pt，左右 59、下 21，再各加 16
  { name: '15 Plus 在 Safari 里', W: 1842, safe: { top: 16, right: 149.5, bottom: 63.5, left: 149.5 } },
  { name: '16 Pro Max（956×440）', W: 1869, safe: { top: 16, right: 131.3, bottom: 57, left: 131.3 } },
  { name: '灵动岛只在左边', W: 1864, safe: { top: 16, right: 16, bottom: 58, left: 134 } },
  { name: '灵动岛只在右边', W: 1864, safe: { top: 16, right: 134, bottom: 58, left: 16 } },
];

// ---------------- 画面上别的东西有多大（那些文件要用 Phaser，单元测试里引不进来，数抄在这里） ----------------

/** 左上角纸牌的高（Hud.ts 的 HUD_H） */
const HUD_H = 197;
/** 点单气泡（CustomerView.ts）：最宽 320（点三样；点一两样是 300）、高 182，从头顶往左 38 开始，小尾巴尖在坐着的头顶（306）上面 4 */
const BUBBLE = { left: 38, w: 320, h: 182, up: 306 + 4, tail: 6 };
/** 茶桌的图（table.webp）268×125；坐着的人最宽 158 */
const TABLE = { half: 134, h: 125 };
const BODY_HALF = 79;
/** 排队的人最宽的图（worker_walk.webp）188 */
const QUEUE_HALF = 94;
/** 船（BoatView.ts）：船身 236 宽，吃水线上面 92 高；船尾连人和橹从船身正中往右露 165；刚从桥后面出来时画 0.85 大 */
const BOAT = { half: 118, up: 92, stern: 165, far: 0.85 };
/** 茶罐：熏豆罐照 canister_green.webp 画，136 高 */
const CANISTER_H = 136;

interface Box {
  l: number;
  r: number;
  t: number;
  b: number;
}

const overlap = (a: Box, b: Box): { w: number; h: number } => ({
  w: Math.max(0, Math.min(a.r, b.r) - Math.max(a.l, b.l)),
  h: Math.max(0, Math.min(a.b, b.b) - Math.max(a.t, b.t)),
});
const apart = (a: Box, b: Box, what: string): void => {
  const o = overlap(a, b);
  assert.ok(o.w === 0 || o.h === 0, `${what} 叠住了 ${o.w.toFixed(1)}×${o.h.toFixed(1)}`);
};
const bubbleOf = (L: DayLayout, i: number): Box => {
  const l = L.seatX[i] - BUBBLE.left * L.ss;
  const tip = L.seatFeetY - (BUBBLE.up - BUBBLE.tail) * L.ss;
  return { l, r: l + BUBBLE.w * L.ss, t: tip - BUBBLE.h * L.ss, b: tip };
};
const tableOf = (L: DayLayout, i: number): Box => ({
  l: L.seatX[i] - TABLE.half * L.ss, r: L.seatX[i] + TABLE.half * L.ss, t: L.tableBottom - TABLE.h * L.ss, b: L.tableBottom,
});
const hudOf = (L: DayLayout): Box => ({ l: L.hudX, r: L.hudX + L.hudW, t: L.hudY, b: L.hudY + HUD_H });
const cardsOf = (L: DayLayout): Box[] => (L.pavilion?.cards ?? []).map((c) => ({ l: c.x, r: c.x + c.w, t: c.y, b: c.y + c.h }));

/** 柜台上从左到右每一样能点的范围（docs/ch2_design.md 第 6 节的顺序） */
function zones(L: DayLayout): { what: string; r: [number, number] }[] {
  const { hit } = L;
  assert.ok(hit.board && hit.honey && hit.pot);
  const can = (i: number): [number, number] => [hit.canister[i] - hit.canisterHalf, hit.canister[i] + hit.canisterHalf];
  return [
    { what: '红茶罐', r: can(0) },
    { what: '熏豆罐', r: can(1) },
    { what: '水壶', r: hit.kettle },
    { what: '泡茶位 0', r: hit.brew[0] },
    { what: '泡茶位 1', r: hit.brew[1] },
    { what: '案板', r: hit.board },
    { what: '蜜罐', r: hit.honey },
    { what: '出餐台 0', r: hit.serve[0] },
    { what: '出餐台 1', r: hit.serve[1] },
    { what: '出餐台 2', r: hit.serve[2] },
    { what: '陶壶', r: hit.pot },
    { what: '蒸笼', r: hit.steamer[0] },
    { what: '小木桶', r: hit.bucket },
  ];
}

for (const sc of SCREENS) {
  const layout = () => pavilionLayoutFor(sc.W, 860, sc.safe, BTN_H, SEAL);

  test(`${sc.name}，茶亭的柜台：13 样每样至少 48pt、不重叠、在安全区里`, () => {
    const L = layout();
    assert.equal(L.canisterX.length, 2);
    assert.equal(L.steamerX.length, 1);
    assert.equal(L.brewX.length, 2);
    assert.equal(L.serveX.length, 3);
    const z = zones(L);
    assert.equal(z.length, 13);
    // 1e-6：左右相减时小数点后很多位的误差，不算
    for (const { what, r } of z) assert.ok(r[1] - r[0] >= 96 - 1e-6, `${what} 能点的宽度 ${(r[1] - r[0]).toFixed(1)} 不到 96（48pt）`);
    for (let i = 1; i < z.length; i++) assert.ok(z[i].r[0] >= z[i - 1].r[1] - 1e-6, `${z[i - 1].what} 和 ${z[i].what} 的范围重叠了`);
    // 东西的中心都在自己的范围里
    const mids = [...L.canisterX, L.kettleX, ...L.brewX, L.boardX ?? NaN, L.honeyX ?? NaN, ...L.serveX, L.potX ?? NaN, L.steamerX[0], L.bucketX];
    mids.forEach((x, i) => assert.ok(x >= z[i].r[0] && x <= z[i].r[1], `${z[i].what} 画在 ${x.toFixed(0)}，不在它能点的范围里`));
    // 在安全区里：最左边从茶罐的范围算；最右边从木桶的图算（能点的范围故意往外多 20，第一章也一样），但不出屏幕
    assert.ok(z[0].r[0] >= sc.safe.left, '红茶罐跑出安全区了');
    assert.ok(L.bucketX + 62 * L.s <= sc.W - sc.safe.right, '小木桶跑出安全区了');
    assert.ok(z[12].r[1] <= sc.W, '小木桶能点的范围伸出屏幕了');
    // 出餐托盘横着最多拉宽 15%，两头的东西不伸到盘沿上（和第一章一样）
    const pitch = L.serveX[1] - L.serveX[0];
    assert.ok(L.serveTrayScaleX / L.s <= 1.15);
    assert.ok(pitch >= 112 * L.s - 1e-6 && pitch + 56 * L.s <= 170 * L.serveTrayScaleX + 1e-6);
  });

  test(`${sc.name}，船牌：够大，不盖纸牌、第一位客人（人、气泡、桌子）、下面的茶罐`, () => {
    const L = layout();
    const cards = cardsOf(L);
    assert.equal(cards.length, 2);
    apart(cards[0], cards[1], '两块船牌');
    assert.ok(cards[0].b < cards[1].t, 'cards[0] 要在上面');
    for (const c of cards) {
      assert.ok(c.b - c.t >= 96 && c.r - c.l >= 280, `船牌只有 ${(c.r - c.l).toFixed(0)}×${(c.b - c.t).toFixed(0)}`);
      assert.ok(c.l >= sc.safe.left, '船牌跑出安全区了');
      apart(c, hudOf(L), '船牌和左上角的纸牌');
      apart(c, bubbleOf(L, 0), '船牌和第一位客人的气泡');
      // 桌腿也一点都不盖：右边离桌子还有 6
      apart(c, tableOf(L, 0), '船牌和第一张桌子');
      assert.ok(tableOf(L, 0).l - c.r >= 6 - 1e-6);
      apart(c, { l: L.seatX[0] - BODY_HALF * L.ss, r: L.seatX[0] + BODY_HALF * L.ss, t: 0, b: L.tableBottom }, '船牌和第一位客人');
    }
    // 下面一块盖住柜台后沿一截（像立在那里），可不碰到茶罐的图
    assert.ok(cards[1].b > COUNTER_TOP && cards[1].b <= L.baseY - CANISTER_H * L.s, `船牌的底 ${cards[1].b} 碰到茶罐了`);
  });

  test(`${sc.name}，客座区：三个气泡互不重叠，不碰纸牌、不出安全区；排队的人不挡第三位的点单`, () => {
    const L = layout();
    assert.equal(L.seatX.length, 3);
    const b = [0, 1, 2].map((i) => bubbleOf(L, i));
    apart(b[0], b[1], '第一、二位的气泡');
    apart(b[1], b[2], '第二、三位的气泡');
    apart(b[0], hudOf(L), '第一位的气泡和纸牌');
    apart(tableOf(L, 0), tableOf(L, 1), '第一、二张桌子');
    apart(tableOf(L, 1), tableOf(L, 2), '第二、三张桌子');
    assert.ok(b[2].r <= sc.W - sc.safe.right, '第三位的气泡跑出安全区了');
    // 排队的人站在第三位的气泡（点一两样的，300 宽）右边、安全区里
    const q = { l: L.door.queueX - QUEUE_HALF * L.ss, r: L.door.queueX + QUEUE_HALF * L.ss };
    assert.ok(q.l >= L.seatX[2] + (300 - BUBBLE.left) * L.ss, '排队的人和第三位的气泡叠在一起了');
    assert.ok(q.r <= sc.W - sc.safe.right, '排队的人跑出安全区了');
    // 没有门：从屏幕右边外面走进来，什么都不盖住他
    assert.ok(L.door.outX - QUEUE_HALF * 0.86 * L.ss > sc.W, '客人还没进来就看得到了');
    assert.ok(L.door.coverX > sc.W && L.door.inX === L.door.queueX);
  });

  test(`${sc.name}，船：停在船牌上面、纸牌下面看得见；一开始整条藏在楼梯后面；从左边出画面`, () => {
    const L = layout();
    const p = L.pavilion;
    assert.ok(p);
    const boat: Box = {
      l: p.dockX - BOAT.half * p.boatScale, r: p.dockX + BOAT.half * p.boatScale, t: p.waterY - BOAT.up * p.boatScale, b: p.waterY,
    };
    apart(boat, hudOf(L), '停着的船和纸牌');
    for (const c of cardsOf(L)) apart(boat, c, '停着的船和船牌');
    assert.ok(boat.l >= sc.safe.left && boat.r <= L.seatX[0] - BODY_HALF * L.ss, '停着的船被第一位客人挡住了');
    // 藏好时连船头都在楼梯的斜栏杆（bridgeX）右边；出来以后先划到 turnX（原大、河中间），再到埠头
    const { hiddenX, turnX, dockX, dockY } = p.river;
    assert.ok(hiddenX - BOAT.half * BOAT.far * p.boatScale >= p.bridgeX - 1e-6, '船还没出来，船头就露在楼梯外面了');
    assert.ok(dockX < turnX && turnX < hiddenX);
    assert.deepEqual([p.dockX, p.waterY], [dockX, dockY]);
    assert.ok(p.exitX + BOAT.stern * p.boatScale < 0, '船划走以后还看得到');
  });

  // 第二章前三天还没有藕案板、蜜罐：只是少了这两样，别的东西一个都不挪（第 4 天摆出来时，手已经记住的位置不变）
  test(`${sc.name}，还没有藕案板的几天：别的东西的位置一个数都不差，案板和蜜罐是空的`, () => {
    const full = layout();
    const bare = pavilionLayoutFor(sc.W, 860, sc.safe, BTN_H, SEAL, { lotus: false });
    assert.deepEqual([bare.boardX, bare.honeyX, bare.hit.board, bare.hit.honey], [null, null, null, null]);
    assert.deepEqual(bare, { ...full, boardX: null, honeyX: null, hit: { ...full.hit, board: null, honey: null } });
  });
}

// iPad 那样接近 4:3 的屏放不下 48pt（1 单位不到 1pt，也不是妈妈的手机）：只要求整排在屏幕里、不重叠
for (const W of [1400, 1238, 1147]) {
  test(`宽 ${W} 的窄屏，茶亭：柜台不出屏幕、不重叠，船牌不盖纸牌和桌子`, () => {
    const safe = { top: 16, right: 16, bottom: 16, left: 16 };
    const L = pavilionLayoutFor(W, 860, safe, BTN_H, SEAL);
    const z = zones(L);
    for (let i = 1; i < z.length; i++) assert.ok(z[i].r[0] >= z[i - 1].r[1] - 1e-6, `${z[i - 1].what} 和 ${z[i].what} 的范围重叠了`);
    assert.ok(z[0].r[0] >= 0 && z[12].r[1] <= W);
    for (const c of cardsOf(L)) {
      apart(c, hudOf(L), '船牌和纸牌');
      apart(c, tableOf(L, 0), '船牌和第一张桌子');
      apart(c, bubbleOf(L, 0), '船牌和第一位客人的气泡');
    }
    apart(bubbleOf(L, 0), bubbleOf(L, 1), '第一、二位的气泡');
    apart(bubbleOf(L, 1), bubbleOf(L, 2), '第二、三位的气泡');
  });
}

// ---------------- 小铺里买的摆出来、雨后的滴水（后四天） ----------------

/** 装修的图多大（src/assets/later/ch2/）：陶瓮、长凳、棉罩子；风灯画一半大，半边宽；陶壶半边宽 */
const URN = { w: 120, h: 236 };
const BENCH = { w: 208, h: 80 };
const COVER = { w: 400, h: 92 };
const LAMP_HALF = 17;
const POT_HALF = 57;
/** 「还有 N 位客人」那行字（Hud.ts）：右边在印章正中往左 66，最长 226 */
const COUNT = { right: 66, w: 226 };

const DECOR_SCREENS = [...SCREENS, ...[1400, 1238, 1147].map((W) => ({ name: `宽 ${W} 的窄屏`, W, safe: { top: 16, right: 16, bottom: 16, left: 16 } }))];

for (const sc of DECOR_SCREENS) {
  test(`${sc.name}，茶亭的装修：不挡船牌、气泡、纸牌、右上角的字，不伸进桌子和柜台`, () => {
    const L = pavilionLayoutFor(sc.W, 860, sc.safe, BTN_H, SEAL);
    const { left, pitch, blinds } = postPlace(L);
    const at = decorSpots(L, blinds);

    // 风灯：挂在纸牌右边、那行字左边，不藏在柱子后面
    assert.ok(at.lamps.length >= 2, `只挂得下 ${at.lamps.length} 盏风灯`);
    for (const { x } of at.lamps) {
      assert.ok(x - LAMP_HALF > L.hudX + L.hudW, '风灯被左上角的纸牌挡住了');
      assert.ok(x + LAMP_HALF < L.sealX - COUNT.right - COUNT.w, '风灯和「还有 N 位客人」叠住了');
      for (const i of [0, 1, 2, 3]) assert.ok(Math.abs(x - left - pitch * i) > LAMP_HALF + 15, '风灯挂到柱子上了');
    }

    // 陶瓮：站在第一、二张桌子中间的台基上，比桌脚靠里；最多有一点点边藏在桌子后面
    const urn = { l: at.urn.x - (URN.w / 2) * L.ss, r: at.urn.x + (URN.w / 2) * L.ss, t: at.urn.y - URN.h * L.ss, b: at.urn.y };
    for (const c of cardsOf(L)) apart(urn, c, '陶瓮和船牌');
    for (const i of [0, 1, 2]) apart(urn, bubbleOf(L, i), `陶瓮和第 ${i + 1} 位的气泡`);
    for (const i of [0, 1]) assert.ok(overlap(urn, tableOf(L, i)).w < URN.w * L.ss * 0.25, `陶瓮被第 ${i + 1} 张桌子挡住太多了`);
    assert.ok(urn.b < L.tableBottom && urn.b > 526, '陶瓮没站在台基上');

    // 长凳：在埠头的木板上（river_rail 的第 101～340 列），船牌的上面
    const bench = { l: at.bench.x - (BENCH.w / 2) * at.bench.k, r: at.bench.x + (BENCH.w / 2) * at.bench.k, t: at.bench.y - BENCH.h * at.bench.k, b: at.bench.y };
    for (const c of cardsOf(L)) apart(bench, c, '长凳和船牌');
    assert.ok(L.pavilion);
    const { railX } = L.pavilion.river;
    assert.ok(bench.l >= railX + 101 && bench.r <= railX + 340, '长凳伸到埠头外面了');

    // 棉罩子：立在柜台上，不顶到桌脚；不比托盘宽，不碰旁边的陶壶
    const cover = { l: at.cover.x - (COVER.w / 2) * at.cover.kx, r: at.cover.x + (COVER.w / 2) * at.cover.kx, t: at.cover.y - COVER.h * at.cover.ky, b: at.cover.y };
    assert.ok(cover.t >= L.tableBottom + 6 - 1e-6, `棉罩子的上沿 ${cover.t.toFixed(0)} 顶到桌脚了`);
    assert.ok(at.cover.ky > 0.8 * L.s, `棉罩子压得太扁了（${(at.cover.ky / L.s).toFixed(2)}）`);
    assert.ok(cover.b < L.baseY && cover.r - cover.l <= L.serveTrayW + 1e-6);
    assert.ok(cover.r <= (L.potX ?? NaN) - POT_HALF * L.s, '棉罩子碰到陶壶了');
  });

  test(`${sc.name}，雨后檐口的滴水：够多，让开客人、船牌和柱子；空处够的屏连气泡也让开`, () => {
    const L = pavilionLayoutFor(sc.W, 860, sc.safe, BTN_H, SEAL);
    const { left, pitch } = postPlace(L);
    const tips = dripTips(L);
    assert.ok(tips.length >= 6, `只有 ${tips.length} 处滴水`);
    for (const x of tips) {
      const drop = { l: x - 4, r: x + 4, t: 78, b: 498 };
      for (const i of [0, 1, 2]) {
        // 窄的屏三个气泡挨着，避不开：水滴画在气泡后面（7.2 < 16），只要不落在人身后
        if (sc.W > 1800) apart(drop, bubbleOf(L, i), `滴水和第 ${i + 1} 位的气泡`);
        else assert.ok(Math.abs(x - L.seatX[i]) >= BODY_HALF * L.ss + 4, `滴水落在第 ${i + 1} 位客人身后`);
      }
      for (const c of cardsOf(L)) apart(drop, c, '滴水和船牌');
      for (const i of [0, 1, 2, 3]) assert.ok(Math.abs(x - left - pitch * i) >= 20, '滴水藏在柱子后面了');
    }
  });
}

// ---------------- 第一章不变 ----------------

/** v0.5.1 的第 3～5 天整份摆法（小克 2026-12-23 加茶亭的排法之前用 v0.5.1 的 dayLayout.ts 算的） */
const DAY3_V051: Record<string, unknown> = {
  'iPhone 15 Plus': { s: 0.79, canisterX: [190, 286, 382], kettleX: 500.72, teaTrayX: 687.74, serveTrayX: 1105.86, serveTrayW: 345.89, serveTrayScaleX: 0.82, serveX: [1009.86, 1105.86, 1201.86], bucketX: 1673.28, steamerX: [1369.17, 1534.19], honeyX: 869.26, hit: { canister: [190, 286, 382], canisterHalf: 48, kettle: [430, 566.73], brew: [[566.73, 687.74], [687.74, 811.9]], honey: [811.9, 926.63], serve: [[926.63, 1057.86], [1057.86, 1153.86], [1153.86, 1286.67]], steamer: [[1286.67, 1451.68], [1451.68, 1616.7]], bucket: [1616.7, 1742] }, baseY: 752, teaTrayW: 235.74, brewX: [631.17, 744.32], brewY: 731.57, serveY: 727.64, serveScale: 0.92, seatX: [534, 912, 1290], ss: 0.99, feetY: 578, seatFeetY: 584, tableBottom: 592, tableTop: 467.66, roomLeft: -476, door: { inX: 1619, outX: 1860, outY: 554, coverX: 1750, quietX: 1710, queueX: 1619 }, seal: 104, sealX: 1678, sealY: 68, hudX: 134, hudY: 16, hudW: 340, btnH: 96 },
  'iPhone SE': { s: 0.7, canisterX: [72, 168, 264], kettleX: 375.25, teaTrayX: 542.5, serveTrayX: 933.6, serveTrayW: 334.4, serveTrayScaleX: 0.8, serveX: [837.6, 933.6, 1029.6], bucketX: 1458, steamerX: [1181.61, 1329.19], honeyX: 707.15, hit: { canister: [72, 168, 264], canisterHalf: 48, kettle: [312, 434.28], brew: [[434.28, 542.5], [542.5, 653.53]], honey: [653.53, 760.77], serve: [[760.77, 885.6], [885.6, 981.6], [981.6, 1107.82]], steamer: [[1107.82, 1255.4], [1255.4, 1402.97]], bucket: [1402.97, 1526] }, baseY: 752, teaTrayW: 210.82, brewX: [491.9, 593.09], brewY: 733.73, serveY: 730.22, serveScale: 0.92, seatX: [416, 686, 956], ss: 0.71, feetY: 578, seatFeetY: 584, tableBottom: 592, tableTop: 503.18, roomLeft: -810, door: { inX: 1285, outX: 1526, outY: 554, coverX: 1416, quietX: 1376, queueX: 1285 }, seal: 104, sealX: 1462, sealY: 68, hudX: 16, hudY: 16, hudW: 340, btnH: 96 },
  '很宽的屏幕': { s: 1, canisterX: [84, 204, 324], kettleX: 527.71, teaTrayX: 819.43, serveTrayX: 1448.86, serveTrayW: 420, serveTrayScaleX: 1, serveX: [1336.86, 1448.86, 1560.86], bucketX: 2322, steamerX: [1827.57, 2091.29], honeyX: 1104.14, hit: { canister: [84, 204, 324], canisterHalf: 60, kettle: [384, 638.57], brew: [[638.57, 819.43], [819.43, 1004.29]], honey: [1004.29, 1204], serve: [[1204, 1392.86], [1392.86, 1504.86], [1504.86, 1695.71]], steamer: [[1695.71, 1959.43], [1959.43, 2223.14]], bucket: [2223.14, 2404] }, baseY: 752, teaTrayW: 300, brewX: [747.43, 891.43], brewY: 726, serveY: 721, serveScale: 0.92, seatX: [416, 836, 1256], ss: 1, feetY: 578, seatFeetY: 584, tableBottom: 592, tableTop: 467, roomLeft: 0, door: { inX: 2095, outX: 2336, outY: 554, coverX: 2226, quietX: 2186, queueX: 2095 }, seal: 104, sealX: 2340, sealY: 68, hudX: 16, hudY: 16, hudW: 340, btnH: 96 },
};

/** 所有的数四舍五入到两位小数 */
function round2(x: unknown): unknown {
  if (typeof x === 'number') return Math.round(x * 100) / 100;
  if (Array.isArray(x)) return x.map(round2);
  if (x && typeof x === 'object') return Object.fromEntries(Object.entries(x).map(([k, v]) => [k, round2(v)]));
  return x;
}

for (const sc of SCREENS.slice(0, 3)) {
  test(`${sc.name}：第一章第 3～5 天的摆法和 v0.5.1 一模一样，第二章的字段都是 null`, () => {
    for (const [steamers, honey] of [[0, false], [1, false], [2, true]] as const) {
      const L = layoutFor(sc.W, 860, sc.safe, BTN_H, SEAL, steamers, honey);
      assert.deepEqual([L.potX, L.boardX, L.hit.pot, L.hit.board, L.pavilion], [null, null, null, null, null]);
    }
    const { W: _w, H: _h, safe: _s, potX: _p, boardX: _b, pavilion: _v, hit, ...rest } = layoutFor(sc.W, 860, sc.safe, BTN_H, SEAL, 2, true);
    const { pot: _hp, board: _hb, ...hitRest } = hit;
    assert.deepEqual(round2({ ...rest, hit: hitRest }), DAY3_V051[sc.name]);
  });
}

// ---------------- 贴图的名字 ----------------

test('第二章的贴图名：熏豆茶、姜枣茶、定胜糕、糖藕（第一章的不变）', () => {
  assert.equal(teaTexture('smokedBean', true), 'tea_bean');
  assert.equal(teaTexture('smokedBean', false), 'tea_bean_dry');
  assert.equal(itemTexture('smokedBean'), 'tea_bean');
  assert.equal(itemTexture('gingerTea'), 'ginger_tea');
  assert.equal(itemTexture('dingsheng'), 'dingsheng');
  assert.equal(itemTexture('lotus'), 'lotus');
  assert.equal(itemTexture('lotusHoney'), 'lotus_honey');
  assert.equal(steamerTexture('dingsheng', true), 'steamer_dingsheng');
  assert.equal(steamerTexture('dingsheng', false), 'steamer_lid');
  assert.equal(steamerTexture('osmanthus', true), 'steamer_cake');
  assert.equal(steamerTexture('xiaolongbao', true), 'steamer_xlb');
  assert.deepEqual(['osmanthusHoney', 'lotusHoney', 'lotus', 'red'].map(isHoneyed), [true, true, false, false]);
});

/** src/assets/day/、src/assets/later/ch2/ 里都没有的图 */
const missing = (names: Iterable<string>): string[] =>
  [...names].filter((n) => !['day', 'later/ch2'].some((dir) => existsSync(new URL(`../../src/assets/${dir}/${n}.webp`, import.meta.url))));

test('第二章八天用到的图都在（src/assets/day/ 或 src/assets/later/ch2/）', () => {
  const names = new Set([
    'canister_red', 'canister_bean', 'lotus_board', 'clay_pot', 'honey_pot', 'stove', 'stove_front', 'boat_a', 'boat_b', 'boat_mini_a', 'boat_mini_b', 'flag_a', 'flag_b', 'dock_mark',
    // 亭子、河边的人和东西（pavilion.ts、PavilionFx.ts、BoatView.ts、AzhouView.ts、PorterLoad.ts）
    'pavilion_eave', 'pavilion_pillar', 'pavilion_blind', 'pavilion_blind_down', 'pavilion_edge', 'eave_bell', 'leaf_1', 'leaf_2', 'leaf_3',
    'boat_basket', 'azhou_far', 'azhou_far_basket', 'azhou_far_wave', 'porter_carry', 'porter_load',
    // 船牌和木架（BoatCards.ts）、开门前的小对话里站着的人（panels.ts）
    'boat_card', 'boat_card_basket', 'card_rack', 'waipo', 'azhou_wait', 'boatman_wait',
  ]);
  for (const tea of ['red', 'smokedBean']) for (const brewed of [false, true]) names.add(teaTexture(tea, brewed));
  for (const plan of Object.values(PAVILION_DAYS)) {
    for (const s of plan.steamers ?? []) for (const open of [false, true]) names.add(steamerTexture(s.item, open));
    for (const c of plan.customers) {
      for (const item of [...c.order, ...(c.then ?? [])]) names.add(itemTexture(item));
      for (const pose of ['walk', 'wait', 'impatient', 'angry', 'sit_wait', 'sit_impatient', 'sit_happy']) names.add(`${figureOf(c.kind, plan.day)}_${pose}`);
    }
    for (const t of plan.boats?.trips ?? []) for (const item of t.cards.flat()) names.add(itemTexture(item));
  }
  assert.deepEqual(missing(names), []);
});

test('第二章的河、船底的倒影、雾和光、后四天的天气、小铺里买的图都在', () => {
  assert.deepEqual(missing(['river_back', 'river_rail', 'river_stairs', 'boat_water_a', 'boat_water_b', 'fx_mist', 'fx_noon']), []);
  assert.deepEqual(missing(['fx_fog', 'fx_long_shadow', 'river_street_wet', 'fx_drop', 'fx_splash', 'fx_lamp_water', 'red_lantern', 'boat_a_empty']), []);
  assert.deepEqual(missing(['valance', 'reed_urn', 'wind_lamp', 'dock_bench', 'warm_cover']), []);
});
