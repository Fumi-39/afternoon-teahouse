// 地图画面的排法（src/scenes/map/mapLayout.ts）：各种屏幕比例下，每一处都在屏幕里，印章不叠在一起
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MAP_DAYS, MAP_ENDING } from '../../src/data/map.ts';
import { SEAL_R, STAR_ROW, mapLayout, pinCenter, spotAt } from '../../src/scenes/map/mapLayout.ts';
import { DESIGN_H, MAX_ASPECT, MIN_ASPECT } from '../../src/ui/layout.ts';

// 地图图片的大小（src/assets/day/map.webp）
const IMG_W = 1774;
const IMG_H = 887;
const spots = [...Object.values(MAP_DAYS), MAP_ENDING];

/** 从 4:3（iPad）到最宽的 2.8:1，中间有 SE（约 1.78）和 15 Plus（932 × 430） */
const ASPECTS = [MIN_ASPECT, 1.5, 1.6, 1.7, 1.78, 1.9, 2.0, 932 / 430, 2.4, MAX_ASPECT];
/** 安全区：四边 16；刘海在左边时左边 60 */
const SAFES = [
  { left: 16, right: 16, top: 16, bottom: 16 },
  { left: 60, right: 16, top: 16, bottom: 24 },
];

/** 一枚印章占的方框：每一天的印章上面还有一排星星 */
function box(c: { x: number; y: number }, r: number, k: number, stars: boolean) {
  return { x0: c.x - r, x1: c.x + r, y0: c.y - r - (stars ? STAR_ROW * k : 0), y1: c.y + r };
}

test('各种屏幕比例下：每一处都在屏幕里，印章都在安全区里、互相不叠', () => {
  for (const aspect of ASPECTS) {
    const w = Math.round(DESIGN_H * aspect);
    const h = DESIGN_H;
    for (const safe of SAFES) {
      const L = mapLayout(w, h, IMG_W, IMG_H, safe, spots);
      const tag = `${aspect.toFixed(2)}:1，左边安全区 ${safe.left}`;
      assert.ok(L.k > 0.6 && L.k <= 1, `${tag}：印章缩到 ${L.k}`);
      const r = SEAL_R * L.k;
      const boxes = spots.map((spot) => {
        const tip = spotAt(L, spot);
        assert.ok(tip.x >= 0 && tip.x <= w && tip.y >= 0 && tip.y <= h, `${tag}：${spot.place}的地方在屏幕外 (${tip.x}, ${tip.y})`);
        const ending = spot === MAP_ENDING;
        const c = pinCenter(L, spot, w, safe, ending);
        assert.ok(c.x - r >= safe.left - 0.5 && c.x + r <= w - safe.right + 0.5, `${tag}：${spot.place}的印章出了安全区`);
        assert.ok(c.y - r >= 0 && c.y + r <= h, `${tag}：${spot.place}的印章上下出界`);
        return { place: spot.place, ...box(c, r, L.k, !ending) };
      });
      for (let i = 0; i < boxes.length; i++) {
        for (let j = i + 1; j < boxes.length; j++) {
          const a = boxes[i];
          const b = boxes[j];
          const apart = a.x1 <= b.x0 || b.x1 <= a.x0 || a.y1 <= b.y0 || b.y1 <= a.y0;
          assert.ok(apart, `${tag}：${a.place}和${b.place}的印章叠在一起`);
        }
      }
    }
  }
});

test('iPhone 的屏幕（比 1.75:1 宽）：地图铺满、印章原大，和以前一样', () => {
  for (const aspect of [1.78, 932 / 430, 2.4]) {
    const w = Math.round(DESIGN_H * aspect);
    const L = mapLayout(w, DESIGN_H, IMG_W, IMG_H, SAFES[0], spots);
    assert.equal(L.k, 1);
    assert.ok(L.rect.x <= 0 && L.rect.x + L.rect.w >= w, '左右铺满');
    assert.equal(L.rect.y, 0);
    assert.ok(L.rect.h >= DESIGN_H, '上下铺满');
  }
});
