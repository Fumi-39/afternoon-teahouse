// 第二章的客人（2026-12-23）：图和 src/data/figures.ts 里写的大小对得上，换姿势时整张图不跳；换装看 figureOf。
// 图在 src/assets/later/ch2/，由 tools/ch2_art.py 处理（还没挑中的是同样大小的临时图）。做法和 figures.test.ts 一样。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { CH2_DAY_LINES } from '../../src/data/ch2/lines.ts';
import { PAVILION_WEATHER } from '../../src/data/ch2/pavilionDays.ts';
import { BODY_H, KIND_SIZE, figureOf } from '../../src/data/figures.ts';
import type { CustomerKind } from '../../src/game/rules/types.ts';

/** 坐姿图连凳子的高度（奶奶、小哥的） */
const SIT_IMG_H = 313;

const fileOf = (name: string): URL => new URL(`../../src/assets/later/ch2/${name}.webp`, import.meta.url);

/** 读 WebP 文件头里的宽和高（三种写法：VP8X、VP8L、VP8） */
function webpSize(name: string): { w: number; h: number } {
  const b = readFileSync(fileOf(name));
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

const FIGURES: { figure: string; kind: CustomerKind }[] = [
  { figure: 'porter', kind: 'porter' },
  { figure: 'student_sweater', kind: 'student' },
  { figure: 'student_coat', kind: 'student' },
  { figure: 'painter', kind: 'painter' },
];

for (const { figure, kind } of FIGURES) {
  test(`${figure}：站着、坐着的图的高度和 KIND_SIZE 对得上（差不到 3%）`, () => {
    const stand = webpSize(`${figure}_wait`).h / BODY_H;
    const sit = webpSize(`${figure}_sit_wait`).h / SIT_IMG_H;
    assert.ok(Math.abs(stand - KIND_SIZE[kind]) < 0.03, `站着的图是 ${(stand * 100).toFixed(1)}%，应该是 ${KIND_SIZE[kind] * 100}%`);
    assert.ok(Math.abs(sit - KIND_SIZE[kind]) < 0.03, `坐着的图是 ${(sit * 100).toFixed(1)}%，应该是 ${KIND_SIZE[kind] * 100}%`);
  });

  test(`${figure}：站着的几种样子一样高，坐着的三种一样大（换图时整张图的位置不跳）`, () => {
    const stand = ['walk', 'wait', 'impatient', 'angry'].map((p) => webpSize(`${figure}_${p}`).h);
    assert.equal(new Set(stand).size, 1, `站着的高度不一样：${stand.join('、')}`);
    const sit = ['wait', 'impatient', 'happy'].map((p) => webpSize(`${figure}_sit_${p}`));
    assert.equal(new Set(sit.map((s) => `${s.w}x${s.h}`)).size, 1, `坐着的大小不一样：${sit.map((s) => `${s.w}×${s.h}`).join('、')}`);
  });
}

test('大叔挑着担子的那张和空着手走的一样高（放下、挑起担子时人不会忽大忽小）', () => {
  assert.equal(webpSize('porter_carry').h, webpSize('porter_walk').h);
});

test('埠头边的阿舟：三张一样大（换图时人不跳）', () => {
  const sizes = ['azhou_far', 'azhou_far_basket', 'azhou_far_wave'].map((n) => webpSize(n));
  assert.equal(new Set(sizes.map((s) => `${s.w}x${s.h}`)).size, 1, sizes.map((s) => `${s.w}×${s.h}`).join('、'));
});

test('换装：第一章照旧，第二章起学生妹妹穿毛衣，冷的那三天穿大衣，别人不变', () => {
  for (const day of [1, 2, 3, 4, 5]) assert.equal(figureOf('student', day), 'student');
  for (const day of [6, 7, 8, 9, 11]) assert.equal(figureOf('student', day), 'student_sweater');
  for (const day of [10, 12, 13]) assert.equal(figureOf('student', day), 'student_coat');
  // 就是大雾、雨刚停、晚上那三天：天气换了哪天，衣服也要跟着想一想
  const cold = Object.entries(PAVILION_WEATHER).filter(([, w]) => ['fog', 'afterRain', 'dusk'].includes(w));
  assert.deepEqual(cold.map(([day]) => Number(day)), [10, 12, 13]);
  for (const kind of ['grandma', 'worker', 'porter', 'painter', 'boatman'] as const) {
    for (const day of [1, 6, 10, 13]) assert.equal(figureOf(kind, day), kind);
  }
});

test('学生妹妹说「看我新围巾」「看我新大衣」的那两天，身上真的是毛衣配围巾、大衣', () => {
  const says = (day: number, words: string) => CH2_DAY_LINES[day]!.student!.enter!.some((s) => s.includes(words));
  assert.ok(says(9, '新围巾'));
  assert.equal(figureOf('student', 9), 'student_sweater');
  assert.ok(says(10, '新大衣'));
  assert.equal(figureOf('student', 10), 'student_coat');
});

for (const figure of ['student_sweater', 'student_coat', 'painter']) {
  test(`${figure}：每一种姿势都有图`, () => {
    for (const p of ['walk', 'wait', 'impatient', 'happy', 'angry', 'sit_wait', 'sit_impatient', 'sit_happy']) {
      assert.ok(existsSync(fileOf(`${figure}_${p}`)), `少了 ${figure}_${p}.webp`);
    }
  });
}

/**
 * 船伯的 KIND_SIZE 是说斗笠下面的人，图要高出一顶斗笠：CustomerView 的气泡照 KIND_SIZE 放，小尾巴挪到斗笠的斜边上（HAT_RIGHT）。
 * 他坐下以前就走路这一种站着的样子，不会生气走（staysCalm），所以没有生气的图
 */
test('船伯：走路、坐着的图都在，连斗笠比 KIND_SIZE 高 35～45，换姿势不跳', () => {
  const sit = ['wait', 'impatient', 'happy', 'sip'].map((p) => webpSize(`boatman_sit_${p}`));
  assert.equal(new Set(sit.map((s) => `${s.w}x${s.h}`)).size, 1, `坐着的大小不一样：${sit.map((s) => `${s.w}×${s.h}`).join('、')}`);
  for (const [what, hat] of [['站着', webpSize('boatman_walk').h - BODY_H * KIND_SIZE.boatman], ['坐着', sit[0].h - SIT_IMG_H * KIND_SIZE.boatman]] as const) {
    assert.ok(hat >= 35 && hat <= 45, `${what}的图比人高 ${hat}`);
  }
});
