// 第二章「河边茶亭」的河（src/scenes/day/riverPlace.ts）：河的三层接得上，船从桥后面出来、停在埠头，
// 阿舟和担子站得下，船家和阿舟喊的话不盖住纸牌、客人的气泡，也不出屏幕。
// 每种屏上算出来的数也钉住：图是照这些数切的，改了要重新看一遍画面
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pavilionLayoutFor, type DayLayout } from '../../src/scenes/day/dayLayout.ts';
import { azhouShoutAt, boatShoutAt, EDGE_STONE, laneAt, PASS_LANE, SHOUT, talkArea } from '../../src/scenes/day/riverPlace.ts';
import { AZHOU_LINES } from '../../src/data/ch2/lines.ts';

/**
 * place：后景、栏杆的左边，接缝，停船，阿舟，藏船，第一副担子各在哪里。抄自开工前的方案里那张表，取整到 1；
 * 阿舟 2026-12-23 换上正式图以后往右让了一点（木架的柱子头盖住了他一只脚），缩到 0.85 倍以后又让了一点
 */
const SCREENS = [
  { name: 'iPhone 15 Plus', W: 1864, safe: { top: 16, right: 134, bottom: 58, left: 134 }, place: [0, 0, 1504, 262, 453, 1784, 1466] },
  { name: 'iPhone SE', W: 1530, safe: { top: 16, right: 16, bottom: 16, left: 16 }, place: [-334, -40, 1170, 190, 346, 1450, 1267] },
  { name: '很宽的屏幕', W: 2408, safe: { top: 16, right: 16, bottom: 16, left: 16 }, place: [544, -40, 1963, 187, 343, 2328, 1808] },
  { name: '15 Plus 在 Safari 里', W: 1842, safe: { top: 16, right: 149.5, bottom: 63.5, left: 149.5 }, place: [-22, 0, 1482, 268, 471, 1762, 1436] },
  { name: '16 Pro Max（956×440）', W: 1869, safe: { top: 16, right: 131.3, bottom: 57, left: 131.3 }, place: [5, -3, 1501, 259, 450, 1789, 1474] },
  { name: '灵动岛只在左边', W: 1864, safe: { top: 16, right: 16, bottom: 58, left: 134 }, place: [0, 0, 1504, 262, 453, 1784, 1584] },
  { name: '灵动岛只在右边', W: 1864, safe: { top: 16, right: 134, bottom: 58, left: 16 }, place: [0, -40, 1464, 187, 343, 1784, 1466] },
  { name: 'iPad（接近 4:3）', W: 1147, safe: { top: 16, right: 16, bottom: 16, left: 16 }, place: [-717, -40, 712, 222, 379, 1067, 970] },
];
const WHAT = ['后景', '栏杆', '接缝', '停船', '阿舟', '藏船', '担子'];

/** Hud.ts 的 HUD_H；river_rail 的图多宽；一个字多宽（16pt = 32） */
const HUD_H = 197;
const RAIL_W = 2260;
const CHAR = 32;
/** 船身的一半、从桥后面出来时画多大；阿舟半个身子、左脚的外沿离正中多远（图里 38、37，画的时候缩到 0.85）；坐着的人半个身子 */
const HULL = 118;
const FAR_K = 0.85;
const AZHOU_HALF = 38 * 0.85;
const AZHOU_FOOT = 37 * 0.85;
const BODY_HALF = 79;
/** 船伯的缆绳（GuestBoat.ts）：船头的把手离船身正中多远；系缆桩上绕着的绳子左右两边在 river_rail 的第几列 */
const BOW = 120;
const POST = { left: 152, right: 173 };
/** 点单气泡（和 ch2Layout.test.ts 一样）：从头顶往左 38 开始 */
const BUBBLE = { left: 38, w: 320, h: 182, up: 310, tail: 6 };

interface Box {
  l: number;
  r: number;
  t: number;
  b: number;
}
const apart = (a: Box, b: Box, what: string): void => {
  const w = Math.min(a.r, b.r) - Math.max(a.l, b.l);
  const h = Math.min(a.b, b.b) - Math.max(a.t, b.t);
  assert.ok(w <= 0 || h <= 0, `${what} 叠住了 ${w.toFixed(1)}×${h.toFixed(1)}`);
};
const hudOf = (L: DayLayout): Box => ({ l: L.hudX, r: L.hudX + L.hudW, t: L.hudY, b: L.hudY + HUD_H });
const bubbleOf = (L: DayLayout, i: number): Box => {
  const l = L.seatX[i] - BUBBLE.left * L.ss;
  const tip = L.seatFeetY - (BUBBLE.up - BUBBLE.tail) * L.ss;
  return { l, r: l + BUBBLE.w * L.ss, t: tip - BUBBLE.h * L.ss, b: tip };
};

for (const sc of SCREENS) {
  const layout = () => {
    const L = pavilionLayoutFor(sc.W, 860, sc.safe, 96, 104);
    assert.ok(L.pavilion);
    return { L, bs: L.pavilion.boatScale, R: L.pavilion.river, cards: L.pavilion.cards };
  };

  test(`${sc.name}，河的三层：摆的位置和量好的表一样，栏杆够长，左右都铺满`, () => {
    const { R } = layout();
    const got = [R.backX, R.railX, R.join, R.dockX, R.azhou.x, R.hiddenX, R.loads[0].x];
    got.forEach((v, i) => assert.ok(Math.abs(v - sc.place[i]) <= 0.6, `${WHAT[i]} 算出来 ${v.toFixed(2)}，表里是 ${sc.place[i]}`));
    assert.ok(R.railX <= 0 && R.railX + RAIL_W >= R.join, '左边的栏杆接不到楼梯');
    // 楼梯那层从 stairsX 开始，接缝要落在它里面；后景的右边贴着屏幕右边
    assert.ok(R.join >= R.stairsX && R.join < sc.W, '接缝不在楼梯那层里');
    assert.equal(R.backX + 1864, sc.W);
  });

  test(`${sc.name}，船和阿舟：船头在安全区里，不被阿舟、第一位客人挡住；阿舟不碰第一位的气泡`, () => {
    const { L, R, bs, cards } = layout();
    assert.ok(R.dockX - HULL * bs >= sc.safe.left - 1e-6, '船头伸出安全区了');
    assert.ok(R.dockX + HULL * bs <= L.seatX[0] - BODY_HALF * L.ss, '船被第一位客人挡住了');
    assert.ok(R.dockX + HULL * bs <= R.azhou.x, '船身伸到阿舟后面了');
    assert.ok(R.azhou.x + AZHOU_HALF * bs <= bubbleOf(L, 0).l, '阿舟碰到第一位的气泡了');
    // 木架图宽 290，右边那根柱子到第 285 列。阿舟缩小以后每种屏都让得开
    const post = cards[0].x + (cards[0].w * 285) / 290;
    assert.ok(post - (R.azhou.x - AZHOU_FOOT * bs) <= 0, `木架的柱子头盖住阿舟的脚了：${(post - (R.azhou.x - AZHOU_FOOT * bs)).toFixed(1)}`);
    assert.ok(R.azhou.y >= 400 && R.azhou.y <= 410, `阿舟的脚在 ${R.azhou.y}，不在埠头的石板上`);
    assert.ok(R.dockY >= 355 && R.dockY <= 365, `船停的高低不对：${R.dockY}`);
    assert.ok(R.dockY + 22 <= cards[0].y + 1e-6, '停着的船碰到船牌了');
    assert.ok(R.hiddenX - HULL * FAR_K * bs >= R.bridgeX - 1e-6, '船还没出来，船头就露在楼梯外面了');
  });

  test(`${sc.name}，船伯的缆绳：船头就在系缆桩旁边，绳子不用拉很长`, () => {
    const { R, bs } = layout();
    const bow = R.dockX - BOW * bs - R.railX;
    const long = Math.max(POST.left - bow, bow - POST.right, 0);
    assert.ok(long <= 45, `绳子要拉 ${long.toFixed(0)}`);
  });

  test(`${sc.name}，担子：在第三张桌子和排队的人中间，三副都放在街上、都在屏幕里`, () => {
    const { L, R } = layout();
    assert.equal(R.loads.length, 3);
    assert.ok(R.loads[0].x > L.seatX[2] + 134 * L.ss && R.loads[0].x < L.door.queueX - 94 * L.ss, '担子压在桌子、排队的人身上了');
    for (const p of R.loads) {
      assert.ok(p.x - 95 * p.k > 0 && p.x + 95 * p.k < sc.W, '担子出屏幕了');
      // 栏杆的底边在 400，边沿石的上沿在 500；不接边沿石时可以再往下一点
      assert.ok(p.y > 420 && p.y <= (EDGE_STONE ? 500 : 510), `担子的底在 ${p.y}`);
    }
  });

  test(`${sc.name}，水道：从桥后面到埠头一路连着、不跳；刚出来时小一点，停下来是原大`, () => {
    const { R, bs } = layout();
    assert.ok(R.dockX < R.turnX && R.turnX < R.hiddenX);
    const from = laneAt(R.hiddenX, R);
    assert.deepEqual([Math.round(from.y), Math.round(from.k * 100)], [300, 85]);
    const to = laneAt(R.dockX, R);
    assert.ok(Math.abs(to.y - R.dockY) < 1e-6 && to.k === 1);
    let last = from;
    for (let x = R.hiddenX; x >= -200 * bs; x -= 2) {
      const at = laneAt(x, R);
      assert.ok(Math.abs(at.y - last.y) < 1 && Math.abs(at.k - last.k) < 0.01, `x=${x.toFixed(0)} 那里跳了一下`);
      last = at;
    }
    // 让路的那条：比刚出来的近、比河中间的远
    assert.ok(PASS_LANE.y > from.y && PASS_LANE.y < laneAt(R.turnX, R).y && PASS_LANE.k > from.k && PASS_LANE.k < 1);
  });

  test(`${sc.name}，船家和阿舟喊的话：不碰纸牌、客人的气泡、船牌，不出安全区`, () => {
    const { L, R, bs, cards } = layout();
    const A = talkArea(L, HUD_H);
    const check = (at: { x: number; y: number }, w: number, who: string): void => {
      const box: Box = { l: at.x - w / 2, r: at.x + w / 2, t: at.y - SHOUT.h / 2, b: at.y + SHOUT.h / 2 };
      assert.ok(box.l >= sc.safe.left - 1e-6 && box.r <= sc.W - sc.safe.right, `${who}的字框出安全区了`);
      apart(box, hudOf(L), `${who}的字框和纸牌`);
      for (const i of [0, 1, 2]) apart(box, bubbleOf(L, i), `${who}的字框和第 ${i + 1} 位的气泡`);
      for (const c of cards) apart(box, { l: c.x, r: c.x + c.w, t: c.y, b: c.y + c.h }, `${who}的字框和船牌`);
      // 不压在阿舟身上：连小尾巴的尖也不过他的正中
      assert.ok(box.r + SHOUT.tail <= R.azhou.x + 1e-6, `${who}的字框压到阿舟了`);
    };
    const wide = (n: number): number => n * CHAR + 4 + SHOUT.pad;
    // 阿舟一句最多 7 个字，船家最多 5 个
    for (let n = 1; n <= 7; n++) check(azhouShoutAt(wide(n), bs, R, A), wide(n), '阿舟');
    const docked = boatShoutAt(R.dockX, R.dockY, wide(5), bs, A);
    assert.ok(docked, '船停好了，船家的话却没地方放');
    // 船停着时，谁的字框都不盖住船家的头：斗笠尖在吃水线上面 85（量自 boat_a、boat_b）。iPad 上船缩小了、上面又挤，让不开
    if (bs === 1) {
      for (const [who, at] of [['船家', docked], ['阿舟', azhouShoutAt(wide(7), bs, R, A)]] as const) {
        assert.ok(at.y + SHOUT.h / 2 <= R.dockY - 85, `${who}的字框盖住船家的斗笠了`);
      }
    }
    for (let x = R.hiddenX; x >= -200; x -= 3) {
      const at = boatShoutAt(x, laneAt(x, R).y, wide(5), bs, A);
      if (at) check(at, wide(5), '船家');
    }
  });
}

test('阿舟喊的每一句都不超过 7 个字（字框就是按这个算的）', () => {
  for (const [key, lines] of Object.entries(AZHOU_LINES)) for (const line of lines) assert.ok([...line].length <= 7, `${key}：${line}`);
});
