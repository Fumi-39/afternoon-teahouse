// 第二章的东西存进手机再读回来，都在；存档格式没变，还是第 3 版
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CARRIED, PAVILION_SHOP } from '../../src/data/ch2/shop.ts';
import { createSaveStore, defaultSave } from '../../src/systems/save/saveStore.ts';
import { SAVE_VERSION, type SaveData } from '../../src/systems/save/types.ts';

/** 两章都打过的存档 */
const both = (): SaveData => ({
  ...defaultSave(),
  wallet: 5320,
  days: Object.fromEntries([1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) => [d, { bestStars: 3, bestTotal: 800 + d, plays: 2 }])),
  settings: { relaxed: false, musicVolume: 0.4, sfxVolume: 0.7 },
  seen: ['tut-1', 'map-intro', 'ending-5', 'c2-open', 'story-6', 'tut-6', 'ch2-pot'],
  owned: ['dish', 'kettle', 'fire', 'layers', 'phono', 'lantern'],
});

test('茶亭新的七样买了、收起来，两章的成绩都在：存进去再读回来一样不少（存档格式没变）', () => {
  assert.equal(SAVE_VERSION, 3);
  const ids = PAVILION_SHOP.map((it) => it.id).filter((id) => !CARRIED.includes(id));
  assert.equal(ids.length, 7);
  const data = new Map<string, string>();
  const storage = { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v), removeItem: (k: string) => void data.delete(k) };
  const save: SaveData = { ...both(), owned: [...both().owned, ...ids], off: ['helper'] };
  assert.equal(createSaveStore(storage, undefined).save(save), true);
  assert.deepEqual(createSaveStore(storage, undefined).load(), save);
});
