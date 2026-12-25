// 画布是不是正好铺在容器里（src/ui/layout.ts 的 canvasFits）：转屏以后画布缩在中间，就是靠它看出来、马上重算的
import assert from 'node:assert/strict';
import test from 'node:test';
import { DESIGN_H, canvasFits, computeGameWidth } from '../../src/ui/layout.ts';

const box = (left: number, top: number, width: number, height: number) => ({ left, top, width, height });
/** 引擎算对时画布在哪里：等比缩到放得下，左右、上下取整居中 */
function placed(host: { left: number; top: number; width: number; height: number }) {
  const gameW = computeGameWidth(host);
  const k = Math.min(host.width / gameW, host.height / DESIGN_H);
  const w = gameW * k;
  const h = DESIGN_H * k;
  return { gameW, canvas: box(host.left + Math.floor((host.width - w) / 2), host.top + Math.floor((host.height - h) / 2), w, h) };
}

test('横着、竖着、Safari 工具栏伸出来、很宽、很方的屏幕：引擎算对的都认', () => {
  const sizes = [[667, 375], [375, 667], [568, 320], [932, 430], [430, 932], [814, 370], [956, 440], [932, 380], [1024, 768], [1600, 400], [390.5, 844.25]];
  for (const [w, h] of sizes) {
    const host = box(0, 0, w, h);
    const { gameW, canvas } = placed(host);
    assert.equal(canvasFits(host, canvas, gameW), true, `${w}×${h}`);
  }
});

test('转屏时引擎算错的那种（按竖着的宽度定大小、按横着的居中）看得出来', () => {
  const host = box(0, 0, 667, 375);
  assert.equal(canvasFits(host, box(146, 82, 375, 210.8), computeGameWidth(host)), false);
});

test('大小对、位置偏了，或者游戏的宽度还是上一个屏幕的，也看得出来', () => {
  const host = box(0, 0, 932, 430);
  const { gameW, canvas } = placed(host);
  assert.equal(canvasFits(host, { ...canvas, left: canvas.left - 40 }, gameW), false);
  assert.equal(canvasFits(host, { ...canvas, top: canvas.top + 20 }, gameW), false);
  assert.equal(canvasFits(host, canvas, gameW - 100), false);
});
