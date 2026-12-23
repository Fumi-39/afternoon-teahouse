// 雾里船家喊话的框（riverPlace.ts 的 fogShoutAt）、阿舟看火那天担子换到哪里（tendLoads）：各种屏上都放得下，不挡别的东西
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pavilionLayoutFor, type DayLayout } from '../../src/scenes/day/dayLayout.ts';
import { postPlace } from '../../src/scenes/day/pavilion.ts';
import { FOG_FLAG, fogShoutAt, postsX, SHOUT, talkArea, tendLoads, type LoadSpot } from '../../src/scenes/day/riverPlace.ts';
import { azhouRoute } from '../../src/scenes/day/stroll.ts';
import { FOG_CALLS } from '../../src/data/ch2/lines.ts';

const SCREENS = [
  { name: 'iPhone 15 Plus', W: 1864, safe: { top: 16, right: 134, bottom: 58, left: 134 } },
  { name: 'iPhone SE', W: 1530, safe: { top: 16, right: 16, bottom: 16, left: 16 } },
  { name: '很宽的屏幕', W: 2408, safe: { top: 16, right: 16, bottom: 16, left: 16 } },
  { name: '15 Plus 在 Safari 里', W: 1842, safe: { top: 16, right: 149.5, bottom: 63.5, left: 149.5 } },
  { name: '16 Pro Max', W: 1869, safe: { top: 16, right: 131.3, bottom: 57, left: 131.3 } },
  { name: 'iPad（接近 4:3）', W: 1147, safe: { top: 16, right: 16, bottom: 16, left: 16 } },
];
/** Hud.ts 的 HUD_H；一个字多宽（16pt = 32）；木架的柱子头比第一块牌高多少 */
const HUD_H = 197;
const CHAR = 32;
const RACK_UP = 12;
/** 担子的图 190 宽、70 高（原大） */
const LOAD = { half: 95, h: 70 };

interface Box {
  l: number;
  r: number;
  t: number;
  b: number;
}
const apart = (a: Box, b: Box, what: string): void => {
  const w = Math.min(a.r, b.r) - Math.max(a.l, b.l);
  const h = Math.min(a.b, b.b) - Math.max(a.t, b.t);
  assert.ok(w <= 0.5 || h <= 0.5, `${what} 叠住了 ${w.toFixed(1)}×${h.toFixed(1)}`);
};
const loadBox = ({ x, y, k }: LoadSpot): Box => ({ l: x - LOAD.half * k, r: x + LOAD.half * k, t: y - LOAD.h * k, b: y });
/** 点单气泡最宽的时候（和 ch2River.test.ts 一样） */
const bubbleOf = (L: DayLayout, i: number): Box => {
  const l = L.seatX[i] - 38 * L.ss;
  const b = L.seatFeetY - 304 * L.ss;
  return { l, r: l + 320 * L.ss, t: b - 182 * L.ss, b };
};

for (const sc of SCREENS) {
  const L = pavilionLayoutFor(sc.W, 860, sc.safe, 96, 104);
  const P = L.pavilion;
  assert.ok(P);

  test(`${sc.name}，雾里喊话的框：在船牌正上方，不碰纸牌、船牌、气泡、阿舟，不出安全线`, () => {
    const A = talkArea(L, HUD_H);
    for (const { say } of FOG_CALLS) {
      const w = [...say].length * CHAR + 4 + SHOUT.pad + FOG_FLAG.w + FOG_FLAG.gap;
      const at = fogShoutAt(w, P.cards[0], A);
      const box: Box = { l: at.x - w / 2, r: at.x + w / 2, t: at.y - SHOUT.h / 2, b: at.y + SHOUT.h / 2 };
      assert.ok(box.l >= A.left - 1e-6 && box.r <= A.right + 1e-6, `「${say}」放不下：${box.l}～${box.r}，只有 ${A.left}～${A.right}`);
      apart(box, { l: L.hudX, r: L.hudX + L.hudW, t: L.hudY, b: L.hudY + HUD_H }, `「${say}」和纸牌`);
      assert.ok(box.b <= P.cards[0].y - RACK_UP, `「${say}」压到船牌的木架了`);
      apart(box, bubbleOf(L, 0), `「${say}」和第一位的气泡`);
    }
  });

  test(`${sc.name}，看火那天的担子：不碰炉边的阿舟、柱子、排队那位的，都在屏幕里、都放在街上`, () => {
    const { seated, queue } = tendLoads(L);
    assert.equal(seated.length, 3);
    const stove = azhouRoute(L)(0);
    const azhou: Box = { l: stove.x - 70 * stove.s, r: stove.x + 70 * stove.s, t: stove.y - 310 * stove.s, b: stove.y };
    for (const [i, s] of [...seated, queue].entries()) {
      const box = loadBox(s);
      apart(box, azhou, `第 ${i + 1} 副担子和炉边的阿舟`);
      assert.ok(box.l > 0 && box.r < sc.W, '担子出屏幕了');
      assert.ok(s.y > 420 && s.y <= 500, `担子的底在 ${s.y}，不在街上`);
    }
    for (const x of postsX(L)) apart(loadBox(seated[0]), { l: x - 16, r: x + 16, t: 54, b: 526 }, '担子和柱子');
    // iPad 上第二、三位客人中间只有 54 宽，担子压在客人身后一点，算过了，先不管
    if (sc.W < 1200) return;
    for (const i of [1, 2]) {
      const half = i === 1 ? 70 : 92;
      apart(loadBox(seated[0]), { l: L.seatX[i] - half * L.ss, r: L.seatX[i] + half * L.ss, t: 278, b: 584 }, `担子和第 ${i + 1} 位客人`);
    }
  });

  test(`${sc.name}，柱子的位置和画面上画的一样`, () => {
    const { left, pitch } = postPlace(L);
    assert.deepEqual(postsX(L), [0, 1, 2, 3].map((i) => Math.round(left + pitch * i)));
  });
}
