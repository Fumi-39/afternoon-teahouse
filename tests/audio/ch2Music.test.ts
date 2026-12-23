// 第二章的三首音乐（src/game/ch2Music.ts）：没到齐的不放进清单；文件放进来了、秒数忘了填，在这里拦住
import assert from 'node:assert/strict';
import { existsSync, readdirSync } from 'node:fs';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { CH2_MUSIC, ch2Tracks, type Ch2Track } from '../../src/game/ch2Music.ts';

const pair: Ch2Track[] = [
  { file: 'river_a', mode: 'song', duration: 100, leadIn: 0.5, handoff: 101 },
  { file: 'river_b', mode: 'song', duration: 120, leadIn: 1.5, handoff: 122 },
];
const loop: Ch2Track[] = [{ file: 'lanterns', mode: 'loop', duration: 90, loopStart: 10, loopEnd: 88 }];

test('到齐了：按表里的顺序配上网址，别的数原样带上', () => {
  assert.deepEqual(ch2Tracks(pair, { river_b: 'b.mp3', river_a: 'a.mp3', other: 'x.mp3' }), [
    { mode: 'song', url: 'a.mp3', duration: 100, leadIn: 0.5, handoff: 101 },
    { mode: 'song', url: 'b.mp3', duration: 120, leadIn: 1.5, handoff: 122 },
  ]);
  assert.deepEqual(ch2Tracks(loop, { lanterns: 'l.mp3' }), [{ mode: 'loop', url: 'l.mp3', duration: 90, loopStart: 10, loopEnd: 88 }]);
});

test('少一首、或者秒数还没填：整个名字算没到，游戏里放老店的曲子', () => {
  assert.equal(ch2Tracks(pair, { river_a: 'a.mp3' }), null);
  assert.equal(ch2Tracks(pair, {}), null);
  assert.equal(ch2Tracks([pair[0], { ...pair[1], duration: 0 }], { river_a: 'a.mp3', river_b: 'b.mp3' }), null);
  assert.equal(ch2Tracks([{ file: 'lanterns', mode: 'loop', duration: 90, loopStart: 0, loopEnd: 0 }], { lanterns: 'l.mp3' }), null);
});

test('文件夹里已经有的曲子：名字在表里，秒数都填好了，而且说得通', () => {
  const dir = fileURLToPath(new URL('../../src/assets/later/ch2/music/', import.meta.url));
  const files = existsSync(dir) ? readdirSync(dir).filter((name) => name.endsWith('.mp3')).map((name) => name.slice(0, -4)) : [];
  const tracks = Object.values(CH2_MUSIC).flat();
  for (const file of files) {
    const track = tracks.find((item) => item.file === file);
    assert.ok(track, `${file}.mp3 不在 ch2Music.ts 的表里`);
    assert.ok(track.duration > 0, `${file}：没填时长`);
    if (track.mode === 'song') assert.ok(track.leadIn >= 0 && track.leadIn < track.duration && track.handoff > track.leadIn, `${file}：leadIn、handoff 不对`);
    else assert.ok(track.loopStart >= 0 && track.loopStart < track.loopEnd && track.loopEnd <= track.duration, `${file}：循环点不对`);
  }
});
