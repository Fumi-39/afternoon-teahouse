// 前两版试玩的存档第一次进这一版：设置和升级搬过来，成绩和看过的提示不带（src/game/trialSave.ts）。
// 接进 services.ts 以后只搬一次、旧网页盖不到新成绩、不碰妈妈的存档，在 trialIsolation.test.ts 里查
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fromOldTrial } from '../../src/game/trialSave.ts';
import { defaultSave } from '../../src/systems/save/saveStore.ts';
import type { SaveData } from '../../src/systems/save/types.ts';

/** Fumi 打过第 1、2 版：练手（7）、热闹（13）都是满分，提示看过一大批，四样升级开着，改过音量 */
const old = (): SaveData => ({
  ...defaultSave(),
  wallet: 1941,
  days: { 7: { bestStars: 3, bestTotal: 689, plays: 2 }, 13: { bestStars: 3, bestTotal: 1252, plays: 3 } },
  settings: { relaxed: true, musicVolume: 0.3, sfxVolume: 0.5 },
  seen: ['tut-7', 'hint-steamWarm', 'ch2-pot', 'ch2-boatFirst', 'ch2-cut'],
  owned: ['dish', 'kettle', 'fire', 'layers'],
  off: ['kettle'],
});

test('旧存档：成绩、看过的提示、收起来的清掉，设置、升级、钱包都还在', () => {
  const save = old();
  const after = fromOldTrial(save);
  assert.deepEqual(after, { ...defaultSave(), wallet: 1941, settings: save.settings, owned: save.owned });
  assert.deepEqual(save, old(), '传进来的那一份没被改掉');
});

test('第一次来的人（空存档）：还是空的', () => {
  assert.deepEqual(fromOldTrial(defaultSave()), defaultSave());
});
