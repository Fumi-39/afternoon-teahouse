// 前两版试玩的存档第一次进这一版：设置和升级搬过来，成绩和看过的提示不带；第 3 版的都搬过来，
// 只拿掉和第 8 天撞了编号的旧「热闹」成绩、重写过的第 1 天小对话（src/game/trialSave.ts）。
// 接进 services.ts 以后只搬一次、旧网页盖不到新成绩、不碰妈妈的存档，在 trialIsolation.test.ts 里查
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CARRIED, PAVILION_SHOP } from '../../src/data/ch2/shop.ts';
import { dropOldBusy, fromOldTrial, fromTrial3 } from '../../src/game/trialSave.ts';
import { TRIAL_NAMES } from '../../src/systems/save/names.ts';
import { createSaveStore, defaultSave } from '../../src/systems/save/saveStore.ts';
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

// ---------------- 第 3 版的存档：第 13 天以前是「热闹」，现在是第 8 天 ----------------

/** Fumi 打完第 3 版的四天：全是三星，有钱，提示看过，老四样都带着 */
const fumi = (): SaveData => ({
  ...defaultSave(),
  wallet: 5320,
  days: Object.fromEntries([6, 7, 8, 9].map((d) => [d, { bestStars: 3, bestTotal: 800 + d, plays: 2 }])),
  settings: { relaxed: false, musicVolume: 0.4, sfxVolume: 0.7 },
  seen: ['story-6', 'tut-6', 'story-7', 'tut-7', 'story-8', 'tut-8', 'story-9', 'tut-9', 'ch2-pot', 'ch2-boatFirst', 'hint-steamWarm'],
  owned: ['dish', 'kettle', 'fire', 'layers'],
});

test('Fumi 的存档（四天三星）：没有要改的，原样还回同一份', () => {
  const save = fumi();
  assert.equal(dropOldBusy(save), save);
  assert.deepEqual(save, fumi());
});

test('里面有旧「热闹」的成绩：只拿掉它和它的教学记录，别的一样不动；再来一次没有变化', () => {
  const save: SaveData = {
    ...fumi(),
    days: { ...fumi().days, 13: { bestStars: 3, bestTotal: 1252, plays: 3 } },
    seen: ['tut-13', ...fumi().seen],
  };
  const before = structuredClone(save);
  const after = dropOldBusy(save);
  assert.deepEqual(after, fumi());
  assert.deepEqual(save, before, '传进来的那一份没被改掉');
  assert.equal(dropOldBusy(after), after);
});

test('新的第 8 天真的打过（开门前的小对话看过了）：成绩留着', () => {
  const save: SaveData = {
    ...fumi(),
    days: { ...fumi().days, 13: { bestStars: 1, bestTotal: 1100, plays: 1 } },
    seen: [...fumi().seen, 'story-13', 'tut-13'],
  };
  assert.equal(dropOldBusy(save), save);
});

test('第 3 版的存档搬到这一版：第 1 天的小对话重写过，当成没看过；旧「热闹」也拿掉；别的一样不少', () => {
  const save: SaveData = { ...fumi(), days: { ...fumi().days, 13: { bestStars: 3, bestTotal: 1252, plays: 3 } }, seen: ['tut-13', ...fumi().seen] };
  const before = structuredClone(save);
  assert.deepEqual(fromTrial3(save), { ...fumi(), seen: fumi().seen.filter((id) => id !== 'story-6') });
  assert.deepEqual(save, before, '传进来的那一份没被改掉');
});

test('茶亭新的七样买了、收起来，存进去再读回来都在（存档格式没变）', () => {
  const ids = PAVILION_SHOP.map((it) => it.id).filter((id) => !CARRIED.includes(id));
  assert.equal(ids.length, 7);
  const data = new Map<string, string>();
  const storage = { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v), removeItem: (k: string) => void data.delete(k) };
  const save: SaveData = { ...fumi(), owned: [...fumi().owned, ...ids], off: ['helper'] };
  assert.equal(createSaveStore(storage, undefined, TRIAL_NAMES).save(save), true);
  assert.deepEqual(createSaveStore(storage, undefined, TRIAL_NAMES).load(), save);
});
