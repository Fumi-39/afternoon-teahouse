// 阿舟、船伯在茶亭外面走的路（src/scenes/day/stroll.ts）：两头落在说好的地方，中间不跳、不掉进水里、不从栏杆和桌子里穿过去，
// 换前后层次、换大小两套图都只换一次，换的那一刻不和别的东西叠着
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pavilionLayoutFor } from '../../src/scenes/day/dayLayout.ts';
import { AZHOU_K } from '../../src/scenes/day/riverPlace.ts';
import { AZHOU_FAR_UP, AZHOU_WALK_MS, AZHOU_WAVE_MS, azhouRoute, boatmanRoute, type Step, type Stroll } from '../../src/scenes/day/stroll.ts';
import { TEND_BACK_MS } from '../../src/game/rules/upgrades.ts';

const SCREENS = [
  { name: 'iPhone 15 Plus', W: 1864, safe: { top: 16, right: 134, bottom: 58, left: 134 } },
  { name: 'iPhone SE', W: 1530, safe: { top: 16, right: 16, bottom: 16, left: 16 } },
  { name: '很宽的屏幕', W: 2408, safe: { top: 16, right: 16, bottom: 16, left: 16 } },
  { name: '15 Plus 在 Safari 里', W: 1842, safe: { top: 16, right: 149.5, bottom: 63.5, left: 149.5 } },
  { name: '16 Pro Max', W: 1869, safe: { top: 16, right: 131.3, bottom: 57, left: 131.3 } },
  { name: 'iPad（接近 4:3）', W: 1147, safe: { top: 16, right: 16, bottom: 16, left: 16 } },
];
/** 台基的外沿；river_rail 上埠头右边那根望柱从第几列起、栏杆的底边；阿舟半个身子（大图，原大）；茶桌半张、排队的人半个身子（乘 ss） */
const EDGE_Y = 500;
const POST_L = 321;
const RAIL_BOTTOM = 402;
const HALF = 66;
const TABLE_HALF = 124;
const QUEUE_HALF = 75;

/** 每 10 毫秒看一眼 */
const N = AZHOU_WALK_MS / 10;
const steps = (r: Stroll): Step[] => Array.from({ length: N + 1 }, (_, i) => r(i / N));
/** 某一样前后变了几次 */
const changes = (list: Step[], of: (s: Step) => unknown): number[] => list.flatMap((s, i) => (i > 0 && of(s) !== of(list[i - 1]) ? [i] : []));
const near = (a: number, b: number, what: string, by = 1e-6): void => assert.ok(Math.abs(a - b) <= by, `${what}：${a}，应该是 ${b}`);

function smoothWalk(list: Step[], who: string): void {
  list.forEach((s, i) => {
    if (i === 0) return;
    const b = list[i - 1];
    assert.ok(Math.hypot(s.x - b.x, s.y - b.y) < 9, `${who}在 ${i / N} 那里跳了一下`);
    assert.ok(Math.abs(s.s - b.s) < 0.015, `${who}在 ${i / N} 那里忽然变大变小`);
  });
}

for (const sc of SCREENS) {
  const layout = () => {
    const L = pavilionLayoutFor(sc.W, 860, sc.safe, 96, 104);
    assert.ok(L.pavilion);
    return { L, P: L.pavilion, R: L.pavilion.river };
  };

  test(`${sc.name}，阿舟：一头在炉边，一头正是他在埠头平常站的地方、平常那么大`, () => {
    const { L, P, R } = layout();
    const r = azhouRoute(L);
    const [stove, dock] = [r(0), r(1)];
    near(stove.x, R.loads[0].x, '炉边的 x');
    near(stove.s, L.ss, '炉边多大');
    assert.ok(stove.y > 585 && stove.y < 600 && !stove.far && stove.depth > 10.35 && stove.depth < 20, '炉边：鞋尖在柜台后面，在排队的人前面、桌子后面');
    assert.ok(stove.x - 70 * L.ss >= L.seatX[2] + TABLE_HALF * L.ss - 1 && stove.x + 70 * L.ss <= L.door.queueX - 94 * L.ss + 8, '炉边站不下');
    near(dock.x, R.azhou.x, '埠头的 x');
    near(dock.y, R.azhou.y, '埠头的 y');
    near(dock.s * AZHOU_FAR_UP, AZHOU_K * P.boatScale, '埠头多大');
    assert.ok(dock.far && dock.depth === 6.2);
    assert.deepEqual([r(-1), r(2)], [stove, dock], '走过头了还停在两头');
  });

  test(`${sc.name}，阿舟：一路连着，层次、大小两套图各换一次，换层次时人在桌子和排队的人中间的空当里`, () => {
    const { L } = layout();
    const list = steps(azhouRoute(L));
    smoothWalk(list, '阿舟');
    const [layer, ...more] = changes(list, (s) => s.depth);
    assert.equal(more.length, 0);
    assert.ok(list[layer - 1].y >= EDGE_Y && list[layer].y < EDGE_Y, '脚没过台基的外沿就换了层次');
    const at = list[layer];
    assert.ok(at.x - HALF * at.s > L.seatX[2] + TABLE_HALF * L.ss - 6 && at.x + HALF * at.s < L.door.queueX - QUEUE_HALF * L.ss, '换层次那一刻和桌子、排队的人叠着');
    const swap = changes(list, (s) => s.far);
    assert.equal(swap.length, 1);
    assert.ok(swap[0] >= layer, '还在台基上就换成了远处的小图');
    // 街上的石板从 405 到 500，不走到水里、栏杆上去
    for (const s of list) assert.ok(s.y >= 404 && s.left, `走到了 ${s.y}`);
  });

  for (const seat of [0, 1, 2]) {
    test(`${sc.name}，船伯去坐第 ${seat + 1} 张桌子：从埠头的木板上来，绕过望柱，到凳子边正好是坐下那么大`, () => {
      const { L, R } = layout();
      const list = steps(boatmanRoute(L, seat));
      smoothWalk(list, '船伯');
      const [from, to] = [list[0], list[N]];
      // 埠头的木板：远边在 365，左边那根系缆桩在第 277 列
      assert.ok(from.y > 370 && from.y < 400 && from.x > R.railX + 285 && from.x < R.railX + POST_L, `在 ${from.x}、${from.y} 上岸，不在木板上`);
      near(to.x, L.seatX[seat], '凳子的 x');
      near(to.y, L.feetY, '凳子边的脚');
      near(to.s, L.ss, '坐下时多大');
      near(to.depth, 10 + seat * 0.1, '坐下时的层次');
      for (const s of list) if (s.y < RAIL_BOTTOM) assert.ok(s.x + 14 <= R.railX + POST_L, `还没走到街上就穿过了望柱：${s.x}`);
      const layers = changes(list, (s) => s.depth);
      assert.equal(layers.length, 1);
      assert.ok(list[layers[0]].y >= EDGE_Y && list[layers[0] - 1].y < EDGE_Y);
      assert.ok(list.every((s) => !s.left && !s.far));
    });
  }
}

test('挥手加走回来，正好是规则里阿舟顾不上炉子的那一段', () => {
  assert.equal(AZHOU_WAVE_MS + AZHOU_WALK_MS, TEND_BACK_MS);
});
