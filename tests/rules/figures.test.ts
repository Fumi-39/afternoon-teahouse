// 客人的图和 src/data/figures.ts 里写的大小对得上（小克 2026-12-20）：学生妹妹小一号（KIND_SIZE 0.9），
// 她的图要真的是小一号处理的（tools/day1_art.py 的 "child" 框），不然气泡会飘在头顶上面很远，或者盖住头。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { BODY_H, KIND_SIZE } from '../../src/data/figures.ts';
import { CATALOG } from '../../src/data/catalog.ts';
import type { CustomerKind } from '../../src/game/rules/types.ts';

/** 坐姿图连凳子的高度（奶奶、小哥的） */
const SIT_IMG_H = 313;

/** 读 WebP 文件头里的宽和高（三种写法：VP8X、VP8L、VP8） */
function webpSize(name: string): { w: number; h: number } {
  const b = readFileSync(new URL(`../../src/assets/day/${name}.webp`, import.meta.url));
  assert.equal(b.toString('ascii', 0, 4), 'RIFF');
  assert.equal(b.toString('ascii', 8, 12), 'WEBP');
  const chunk = b.toString('ascii', 12, 16);
  if (chunk === 'VP8X') return { w: b.readUIntLE(24, 3) + 1, h: b.readUIntLE(27, 3) + 1 };
  if (chunk === 'VP8L') {
    const bits = b.readUInt32LE(21);
    return { w: (bits & 0x3fff) + 1, h: ((bits >> 14) & 0x3fff) + 1 };
  }
  if (chunk === 'VP8 ') return { w: b.readUInt16LE(26) & 0x3fff, h: b.readUInt16LE(28) & 0x3fff };
  throw new Error(`${name}.webp：认不出的 WebP 写法 ${chunk}`);
}

const kinds = Object.keys(CATALOG.kinds) as CustomerKind[];

test('每种客人都写了大小', () => {
  for (const k of kinds) assert.ok(KIND_SIZE[k] > 0.5 && KIND_SIZE[k] <= 1, `${k} 的大小 ${KIND_SIZE[k]}`);
});

for (const k of kinds) {
  test(`${k}：站着、坐着的图的高度和 KIND_SIZE 对得上（差不到 3%）`, () => {
    const stand = webpSize(`${k}_wait`).h / BODY_H;
    const sit = webpSize(`${k}_sit_wait`).h / SIT_IMG_H;
    assert.ok(Math.abs(stand - KIND_SIZE[k]) < 0.03, `站着的图是 ${(stand * 100).toFixed(1)}%，应该是 ${KIND_SIZE[k] * 100}%`);
    assert.ok(Math.abs(sit - KIND_SIZE[k]) < 0.03, `坐着的图是 ${(sit * 100).toFixed(1)}%，应该是 ${KIND_SIZE[k] * 100}%`);
  });

  test(`${k}：站着的几种样子一样高，坐着的三种一样大（换图时整张图的位置不跳）`, () => {
    const stand = ['walk', 'wait', 'impatient', 'angry'].map((p) => webpSize(`${k}_${p}`).h);
    assert.equal(new Set(stand).size, 1, `站着的高度不一样：${stand.join('、')}`);
    const sit = ['wait', 'impatient', 'happy'].map((p) => webpSize(`${k}_sit_${p}`));
    assert.equal(new Set(sit.map((s) => `${s.w}x${s.h}`)).size, 1, `坐着的大小不一样：${sit.map((s) => `${s.w}×${s.h}`).join('、')}`);
  });
}
