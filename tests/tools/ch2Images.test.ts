// 第二章后四天的图：大小要和场景代码里写死的一样（锚点按这个大小算），换正式的图、换候选时摆的位置才不用改。
// 图由 tools/ch2_art.py（正式的）、tools/ch2_placeholder.py（临时的）、ch2_sky.py、ch2_map.py 出；客人的高矮见 tests/rules/ch2Figures.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

/** 读 WebP 文件头里的宽和高（三种写法：VP8X、VP8L、VP8） */
function webpSize(name: string): { w: number; h: number } {
  const b = readFileSync(new URL(`../../src/assets/later/ch2/${name}.webp`, import.meta.url));
  const chunk = b.toString('ascii', 12, 16);
  if (chunk === 'VP8X') return { w: b.readUIntLE(24, 3) + 1, h: b.readUIntLE(27, 3) + 1 };
  if (chunk === 'VP8L') {
    const bits = b.readUInt32LE(21);
    return { w: (bits & 0x3fff) + 1, h: ((bits >> 14) & 0x3fff) + 1 };
  }
  if (chunk === 'VP8 ') return { w: b.readUInt16LE(26) & 0x3fff, h: b.readUInt16LE(28) & 0x3fff };
  throw new Error(`${name}.webp：认不出的 WebP 写法 ${chunk}`);
}

const MAP: [number, number] = [1774, 887];

const SIZES: Record<string, [number, number]> = {
  // 小铺买来的、亭子里的（风灯、长凳存两倍大，画一半大）
  valance: [520, 56],
  reed_urn: [120, 236],
  wind_lamp: [68, 104],
  dock_bench: [208, 80],
  warm_cover: [400, 92],
  good_charcoal: [200, 150],
  // 天气、傍晚
  fx_fog: [1024, 200],
  fx_long_shadow: [170, 100],
  river_street_wet: [2408, 100],
  fx_drop: [6, 22],
  fx_splash: [40, 22],
  fx_lamp_water: [48, 132],
  red_lantern: [28, 30],
  // 地图：彩图和线稿一样大才对得上；八块遮罩是四分之一
  map2: MAP,
  map2_line: MAP,
  ...Object.fromEntries([1, 2, 3, 4, 5, 6, 7, 8].map((n) => [`map2_zone_${n}`, [443, 221] as [number, number]])),
};

test('后四天的东西、天气、地图：每张图都在，大小和场景里写的一样', () => {
  for (const [name, [w, h]] of Object.entries(SIZES)) assert.deepEqual(webpSize(name), { w, h }, name);
});

test('空的红旗船和有船伯的一样大（同一个原点，换图时船不跳）', () => {
  assert.deepEqual(webpSize('boat_a_empty'), webpSize('boat_a'));
});

test('湿石板和后景图一样宽（盖在石板街上，石缝要对上）', () => {
  assert.equal(webpSize('river_street_wet').w, webpSize('river_back').w);
});

test('阿舟：炉边的、走路的和站着的一样高，埠头边走路的和站着的一样大', () => {
  for (const name of ['azhou_fire', 'azhou_stove', 'azhou_walk']) assert.equal(webpSize(name).h, webpSize('azhou_wait').h, name);
  assert.deepEqual(webpSize('azhou_far_walk'), webpSize('azhou_far'));
});

test('船伯做客人：站着连斗笠 350 高，坐着的四张一样大（换图时不跳）', () => {
  // 手举得比斗笠高的那张会往上长一截，人不变小
  for (const name of ['boatman_walk', 'boatman_wait', 'boatman_happy']) assert.ok(webpSize(name).h >= 350, name);
  const sit = ['sit_wait', 'sit_impatient', 'sit_happy', 'sit_sip'].map((p) => webpSize(`boatman_${p}`));
  assert.ok(Math.abs(sit[0]!.h - 349) <= 2, `坐着的 ${sit[0]!.h} 高`);
  for (const s of sit) assert.deepEqual(s, sit[0]);
});

test('剧情插图七张都在，都是 2:1（和第一章一样铺满屏幕）', () => {
  for (const page of ['bridge', 'bell', 'note', 'refill', 'know', 'bells', 'lights']) {
    const { w, h } = webpSize(`story/c2_${page}`);
    assert.ok(Math.abs(w / h - 2) < 0.01, `c2_${page} 是 ${w}×${h}`);
  }
});
