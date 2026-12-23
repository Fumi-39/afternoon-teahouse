// 第二章的地图（src/data/ch2/map.ts）：各种屏幕上八枚印章、三枚剧情印章都在屏幕里，两两不叠，不碰纸签和按钮；
// 回到地图时说哪一句（mapNote）。印章怎么排是 mapLayout.ts 算的，两章共用
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MAP2_DAYS, MAP2_STORIES, mapNote } from '../../src/data/ch2/map.ts';
import type { MapSpot } from '../../src/data/map.ts';
import { SEAL_R, STAR_ROW, mapLayout, pinCenter, spotAt, storyCenter, trialToggle } from '../../src/scenes/map/mapLayout.ts';
import type { DayRecord } from '../../src/systems/save/types.ts';
import { DESIGN_H as H } from '../../src/ui/layout.ts';

// 地图图片的大小，和第一章的一样是 2:1
const IMG_W = 1774;
const IMG_H = 887;

/** 六种屏：宽、左右安全区、底下安全区 */
const SCREENS: [name: string, w: number, side: number, bottom: number][] = [
  ['15 Plus（桌面图标）', 1864, 134, 58],
  ['15 Plus（Safari）', 1842, 149.5, 63.5],
  ['Pro Max', 1869, 131.3, 57],
  ['SE', 1530, 16, 16],
  ['iPad', 1147, 16, 16],
  ['很宽的窗口', 2408, 16, 16],
];

interface Pin { name: string; spot: MapSpot; below: boolean; stars: boolean }
const PINS: Pin[] = [
  ...Object.values(MAP2_DAYS).map((spot) => ({ name: spot.place, spot, below: false, stars: true })),
  ...MAP2_STORIES.map((s) => ({ name: `「${s.seal}」`, spot: s.spot, below: s.below, stars: false })),
];
const SPOTS = PINS.map((p) => p.spot);

interface Box { name: string; x0: number; y0: number; x1: number; y1: number }
const overlap = (a: Box, b: Box) => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;

/** 章名纸签多宽：钱包里四位数以内都是章名那一行最宽 */
const PLATE_W = 414;

/** 左上角的章名纸签、顶上正中的「带上 / 不带」、右上角的「试玩第 N 版」、下面四个按钮（MapScene.ts 里的算法） */
function fixed(w: number, side: number, bottom: number): Box[] {
  const bh = 104;
  const gap = 24;
  const f = Math.min(1, (w - 2 * side - 4 * gap) / (bh * 10.5));
  const wide = bh * 2.8 * f;
  const narrow = bh * 2.1 * f;
  const y1 = H - bottom - 4;
  const row = (name: string, x0: number, bw: number): Box => ({ name, x0, x1: x0 + bw, y0: y1 - bh, y1 });
  const t = trialToggle(w, side + PLATE_W, 16, bh);
  return [
    { name: '章名纸签', x0: side, y0: 16, x1: side + PLATE_W, y1: 172 },
    { name: '带上 / 不带', x0: t.x - t.w / 2, y0: t.y - t.h / 2, x1: t.x + t.w / 2, y1: t.y + t.h / 2 },
    { name: '试玩第几版', x0: w - side - 170, y0: 16, x1: w - side, y1: 66 },
    row('回到门口', side, wide),
    row('设置', side + wide + gap, narrow),
    row('小铺', w - side - wide, wide),
    row('图鉴', w - side - 2 * wide - gap, wide),
  ];
}

for (const [name, w, side, bottom] of SCREENS) {
  test(`${name}：印章都在屏幕里，两两不叠，不碰纸签和按钮`, () => {
    const safe = { left: side, right: side, top: 16, bottom };
    const L = mapLayout(w, H, IMG_W, IMG_H, safe, SPOTS);
    const r = SEAL_R * L.k;
    const pins = PINS.map((p) => {
      const c = p.stars ? pinCenter(L, p.spot, w, safe, p.below) : storyCenter(L, p.spot, w, H, safe, p.below);
      const tip = spotAt(L, p.spot);
      assert.ok(tip.x >= 0 && tip.x <= w, `${p.name}指的地方在屏幕外`);
      assert.ok(c.x - r >= side - 0.5 && c.x + r <= w - side + 0.5, `${p.name}出了安全区`);
      assert.ok(c.y + r <= H - bottom, `${p.name}压到底下的横杠`);
      return { ...p, x: c.x, y: c.y };
    });
    for (const p of pins) {
      const box: Box = { name: p.name, x0: p.x - r, x1: p.x + r, y0: p.y - r - (p.stars ? STAR_ROW * L.k : 0), y1: p.y + r };
      assert.ok(box.y0 >= 0 && box.y1 <= H, `${p.name}上下出界`);
      for (const b of fixed(w, side, bottom)) assert.ok(!overlap(box, b), `${p.name}压到${b.name}`);
    }
    for (const [i, a] of pins.entries()) {
      for (const b of pins.slice(i + 1)) {
        const gap = Math.hypot(a.x - b.x, a.y - b.y) - 2 * r;
        assert.ok(gap >= 4, `${a.name}和${b.name}叠在一起（隔 ${Math.round(gap)}）`);
        // 印章上面那一排星星也不压到别人
        for (const [p, q] of [[a, b], [b, a]]) {
          if (!p.stars) continue;
          const stars: Box = { name: '', x0: p.x - r, x1: p.x + r, y0: p.y - r - STAR_ROW * L.k, y1: p.y - r };
          assert.ok(!overlap(stars, { name: '', x0: q.x - r, x1: q.x + r, y0: q.y - r, y1: q.y + r }), `${p.name}的星星压到${q.name}`);
        }
      }
    }
  });
}

test('顶上的字和按钮互相不碰：章名纸签、「带上 / 不带」、试玩第几版', () => {
  for (const [name, w, side, bottom] of SCREENS) {
    const top = fixed(w, side, bottom).slice(0, 3);
    for (const [i, a] of top.entries()) for (const b of top.slice(i + 1)) assert.ok(!overlap(a, b), `${name}：${a.name}碰到${b.name}`);
  }
});

// ---------------- 回到地图时说的话 ----------------

const rec = (bestStars: DayRecord['bestStars']): DayRecord => ({ bestStars, bestTotal: 0, plays: 1 });
const cleared = (...days: number[]) => Object.fromEntries(days.map((d) => [d, rec(1)]));

/** 一次一次回到地图，每次都点「好的」，听到的先后 */
function heard(days: Record<string, DayRecord>, seen: string[] = []): string[] {
  const out: string[] = [];
  for (let note = mapNote(days, seen); note; note = mapNote(days, seen)) {
    out.push(note.seen);
    seen = [...seen, note.seen];
    assert.ok(out.length < 10, '停不下来');
  }
  return out;
}

test('地图说明：头一回说怎么用；过了一天说添了颜色；第 6 天过了说是谁画的；八天都过了说画完了', () => {
  assert.deepEqual(heard({}), ['map2-intro']);
  assert.deepEqual(heard({ 6: rec(0) }), ['map2-intro'], '没拿到星，画上没有添颜色');
  assert.deepEqual(heard(cleared(6)), ['map2-intro', 'map2-first']);
  assert.deepEqual(heard(cleared(6, 7, 8, 9, 10, 11)), ['map2-intro', 'map2-first', 'map2-known']);
  assert.deepEqual(heard(cleared(6, 7, 8, 9, 10, 11, 12, 13)), ['map2-intro', 'map2-first', 'map2-known', 'map2-done']);
});

test('地图说明：Fumi 的存档一进来四块已经过了，也是一次只说一句；第 8 天先过了、画没画完，不说画完了', () => {
  assert.deepEqual(heard(cleared(6, 7, 8, 9)), ['map2-intro', 'map2-first']);
  assert.deepEqual(heard(cleared(13)), ['map2-intro', 'map2-first']);
  assert.equal(mapNote(cleared(6), ['map2-intro', 'map2-first']), null);
  assert.equal(mapNote({}, ['map-intro'])?.seen, 'map2-intro', '玩过第一章的人也要看这一章的说明');
});
