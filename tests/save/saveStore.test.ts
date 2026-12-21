import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import test from 'node:test';
import { applyDayOutcome, createSaveStore, defaultSave, markSeen } from '../../src/systems/save/saveStore.ts';
import { BACKUP_KEY, CORRUPT_KEY, SAVE_KEY, SAVE_VERSION } from '../../src/systems/save/types.ts';
import type { Migrations, SaveData, StorageLike } from '../../src/systems/save/types.ts';

class MemoryStorage extends Map<string, string> implements StorageLike {
  getItem(key: string) { return this.get(key) ?? null; }
  setItem(key: string, value: string) { this.set(key, value); }
  removeItem(key: string) { this.delete(key); }
}

const defaults: SaveData = {
  version: SAVE_VERSION,
  wallet: 0,
  days: {},
  settings: { relaxed: false, musicVolume: 0.6, sfxVolume: 0.8 },
  seen: [],
  owned: [],
  off: [],
};

function storedWallet(wallet: number) {
  return JSON.stringify({ version: SAVE_VERSION, wallet });
}

test('新存档的每个对象和数组都是独立的', () => {
  const first = defaultSave();
  const second = defaultSave();
  first.wallet = 5;
  first.days['1'] = { bestStars: 0, bestTotal: 5, plays: 1 };
  first.settings.relaxed = true;
  first.seen.push('开门');
  assert.deepEqual(second, defaults);
});

test('空存储读出默认值，保存后重新打开能读回完整内容', () => {
  const storage = new MemoryStorage();
  const store = createSaveStore(storage);
  assert.equal(store.lastLoad, 'fresh');
  assert.deepEqual(store.load(), defaults);
  assert.equal(store.lastLoad, 'fresh');
  assert.equal(storage.size, 0);
  const data: SaveData = {
    version: SAVE_VERSION,
    wallet: 35,
    days: { '2': { bestStars: 2, bestTotal: 35, plays: 1 } },
    settings: { relaxed: true, musicVolume: 0, sfxVolume: 1 },
    seen: ['开门', '泡茶'],
    owned: ['dish', 'lanterns'],
    off: ['lanterns'],
  };
  assert.equal(store.save(data), true);
  const reopened = createSaveStore(storage);
  assert.deepEqual(reopened.load(), data);
  assert.equal(reopened.lastLoad, 'ok');
});

test('主存档缺失时也能从备份恢复', () => {
  const storage = new MemoryStorage([[BACKUP_KEY, storedWallet(17)]]);
  const store = createSaveStore(storage);
  assert.deepEqual(store.load(), { ...defaults, wallet: 17 });
  assert.equal(store.lastLoad, 'recovered');
  assert.equal(storage.has(CORRUPT_KEY), false);
});

for (const [label, raw] of [
  ['乱码', '{茶馆'],
  ['数组', '[]'],
  ['空值', 'null'],
  ['缺版本号', '{}'],
  ['零版本', '{"version":0}'],
  ['负数版本', '{"version":-1}'],
  ['小数版本', '{"version":1.5}'],
  ['字符串版本', '{"version":"1"}'],
]) {
  test(`主存档是${label}时保留原文，优先恢复可读备份`, () => {
    for (const [backup, recovered] of [[null, false], ['坏备份', false], [storedWallet(23), true]] as const) {
      const storage = new MemoryStorage([[SAVE_KEY, raw]]);
      if (backup !== null) storage.set(BACKUP_KEY, backup);
      const store = createSaveStore(storage);
      assert.deepEqual(store.load(), { ...defaults, wallet: recovered ? 23 : 0 });
      assert.equal(store.lastLoad, recovered ? 'recovered' : 'corrupt');
      assert.equal(storage.get(CORRUPT_KEY), raw);
    }
  });
}

test('写之前备份可读主档的原文，坏主档保留已有的好备份', () => {
  const old = `  { "version": ${SAVE_VERSION}, "wallet": 12, "备注": "原样保留" }  `;
  const storage = new MemoryStorage([[SAVE_KEY, old], [BACKUP_KEY, storedWallet(7)]]);
  const store = createSaveStore(storage);
  assert.equal(store.save({ ...defaults, wallet: 25 }), true);
  assert.equal(storage.get(BACKUP_KEY), old);
  assert.equal(JSON.parse(storage.get(SAVE_KEY)!).wallet, 25);
  storage.set(SAVE_KEY, '{"version":0}');
  assert.equal(store.save({ ...defaults, wallet: 40 }), true);
  assert.equal(storage.get(BACKUP_KEY), old);
  assert.equal(JSON.parse(storage.get(SAVE_KEY)!).wallet, 40);
});

test('写备份或写主档时空间不足，返回失败并保留旧主档', () => {
  for (const failingKey of [BACKUP_KEY, SAVE_KEY]) {
    const old = storedWallet(9);
    const storage = new MemoryStorage([[SAVE_KEY, old], [BACKUP_KEY, storedWallet(1)]]);
    storage.setItem = (key, value) => {
      if (key === failingKey) throw new Error('存储已满');
      storage.set(key, value);
    };
    assert.equal(createSaveStore(storage).save(defaults), false);
    assert.equal(storage.get(SAVE_KEY), old);
    assert.equal(storage.get(BACKUP_KEY), failingKey === BACKUP_KEY ? storedWallet(1) : old);
  }
});

test('坏档原文写不进去时仍能从备份恢复', () => {
  const storage = new MemoryStorage([[SAVE_KEY, '{坏'], [BACKUP_KEY, storedWallet(18)]]);
  storage.setItem = () => { throw new Error('存储已满'); };
  const store = createSaveStore(storage);
  assert.deepEqual(store.load(), { ...defaults, wallet: 18 });
  assert.equal(store.lastLoad, 'recovered');
});

test('读取被拒绝后返回默认值，本实例之后也无法写入', t => {
  const storage = new MemoryStorage();
  const denied = t.mock.method(storage, 'getItem', () => { throw new Error('拒绝读取'); });
  const store = createSaveStore(storage);
  assert.deepEqual(store.load(), defaults);
  assert.equal(store.lastLoad, 'unavailable');
  denied.mock.restore();
  assert.equal(store.save(defaults), false);
  assert.equal(storage.size, 0);
});

test('显式禁用存储时可以读默认值和重置，写入返回失败', () => {
  const store = createSaveStore(null);
  assert.equal(store.lastLoad, 'fresh');
  assert.deepEqual(store.load(), defaults);
  assert.equal(store.lastLoad, 'unavailable');
  assert.equal(store.save(defaults), false);
  assert.deepEqual(store.reset(), defaults);
});

test('省略存储参数时读取浏览器存储，属性访问被拒绝时也能继续', t => {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'window');
  t.after(() => {
    if (original) Object.defineProperty(globalThis, 'window', original);
    else Reflect.deleteProperty(globalThis, 'window');
  });
  const storage = new MemoryStorage([[SAVE_KEY, storedWallet(8)]]);
  let blocked = false;
  Object.defineProperty(globalThis, 'window', {
    configurable: true,
    value: {
      get localStorage() {
        if (blocked) throw new Error('无权获取存储');
        return storage;
      },
    },
  });
  assert.equal(createSaveStore().load().wallet, 8);
  blocked = true;
  const store = createSaveStore();
  assert.deepEqual(store.load(), defaults);
  assert.equal(store.lastLoad, 'unavailable');
  assert.equal(store.save(defaults), false);
});

// 第 1 版之前没有合法版本。只给这份独立加载的模块提高版本号，实际存档代码照常执行。
async function loadFutureStore() {
  const storeUrl = new URL('../../src/systems/save/saveStore.ts?future', import.meta.url).href;
  const typesUrl = new URL('../../src/systems/save/types.ts', import.meta.url).href;
  const constants = `export * from ${JSON.stringify(typesUrl)}; export const SAVE_VERSION = ${SAVE_VERSION + 2};`;
  const hook = registerHooks({
    resolve(specifier, context, nextResolve) {
      if (context.parentURL === storeUrl && specifier === './types.ts') {
        return { url: `data:text/javascript,${encodeURIComponent(constants)}`, shortCircuit: true };
      }
      return nextResolve(specifier, context);
    },
  });
  try {
    const future: typeof import('../../src/systems/save/saveStore.ts') = await import(storeUrl);
    return future.createSaveStore;
  } finally {
    hook.deregister();
  }
}

test('依次升级两个版本，缺少中间步骤或升级函数抛错时按坏档恢复', async () => {
  const futureStore = await loadFutureStore();
  const middle = SAVE_VERSION + 1;
  const target = SAVE_VERSION + 2;
  const raw = JSON.stringify({ version: SAVE_VERSION, money: 39 });
  const storage = new MemoryStorage([[SAVE_KEY, raw]]);
  const calls: number[] = [];
  const migrations: Migrations = {
    [SAVE_VERSION]: old => {
      calls.push(SAVE_VERSION);
      return { version: middle, earnings: old.money };
    },
    [middle]: old => {
      calls.push(middle);
      return { version: target, wallet: old.earnings };
    },
  };
  const store = futureStore(storage, migrations);
  assert.deepEqual(store.load(), { ...defaults, version: target, wallet: 39 });
  assert.equal(store.lastLoad, 'migrated');
  assert.deepEqual(calls, [SAVE_VERSION, middle]);
  const missing = { [SAVE_VERSION]: migrations[SAVE_VERSION] };
  const throws = { ...migrations, [middle]: () => { throw new Error('升级失败'); } };
  for (const steps of [missing, throws]) {
    const broken = new MemoryStorage([[SAVE_KEY, raw]]);
    const reader = futureStore(broken, steps);
    assert.deepEqual(reader.load(), { ...defaults, version: target });
    assert.equal(reader.lastLoad, 'corrupt');
    assert.equal(broken.get(CORRUPT_KEY), raw);
    broken.set(BACKUP_KEY, JSON.stringify({ version: target, wallet: 6 }));
    assert.equal(reader.load().wallet, 6);
    assert.equal(reader.lastLoad, 'recovered');
  }
});

test('未来版本只读已知字段，缺失字段补默认值', () => {
  const storage = new MemoryStorage([[SAVE_KEY, JSON.stringify({
    version: SAVE_VERSION + 5, wallet: 34.9, unknown: true,
    days: { '7': { bestStars: 2, bestTotal: 29, plays: 1, bonus: 9 } },
    settings: { relaxed: true, extra: '茶' },
  })]]);
  const store = createSaveStore(storage);
  assert.deepEqual(store.load(), {
    ...defaults, wallet: 34,
    days: { '7': { bestStars: 2, bestTotal: 29, plays: 1 } },
    settings: { ...defaults.settings, relaxed: true },
  });
  // v0.3.4 起：新版写的存档读出来照样能玩，但记成 newer（不往里写，见下面几条）
  assert.equal(store.lastLoad, 'newer');
});

test('不降级：读到新版的主存档，照样能玩，但不写，主存档和备份原文都不动', () => {
  const newer = JSON.stringify({ version: SAVE_VERSION + 1, wallet: 80, newThing: { a: 1 } });
  const backup = storedWallet(5);
  const storage = new MemoryStorage([[SAVE_KEY, newer], [BACKUP_KEY, backup]]);
  const store = createSaveStore(storage);
  const data = store.load();
  assert.equal(data.wallet, 80);
  assert.equal(store.lastLoad, 'newer');
  assert.equal(store.save({ ...data, wallet: 99 }), false);
  assert.equal(storage.get(SAVE_KEY), newer);
  assert.equal(storage.get(BACKUP_KEY), backup);
});

test('不降级：读的时候是同版本，后来别的页面写进了新版的存档，这一边就不再写', () => {
  const storage = new MemoryStorage([[SAVE_KEY, storedWallet(10)]]);
  const store = createSaveStore(storage);
  assert.equal(store.load().wallet, 10);
  assert.equal(store.lastLoad, 'ok');
  assert.equal(store.save({ ...defaults, wallet: 20 }), true);
  const newer = JSON.stringify({ version: SAVE_VERSION + 1, wallet: 300 });
  storage.setItem(SAVE_KEY, newer);
  const backupBefore = storage.get(BACKUP_KEY);
  assert.equal(store.save({ ...defaults, wallet: 21 }), false);
  assert.equal(storage.get(SAVE_KEY), newer);
  assert.equal(storage.get(BACKUP_KEY), backupBefore);
});

test('不降级：主存档坏了、备份是新版的，也记成 newer、不写', () => {
  const newer = JSON.stringify({ version: SAVE_VERSION + 2, wallet: 7 });
  const storage = new MemoryStorage([[SAVE_KEY, '{坏'], [BACKUP_KEY, newer]]);
  const store = createSaveStore(storage);
  assert.equal(store.load().wallet, 7);
  assert.equal(store.lastLoad, 'newer');
  assert.equal(store.save({ ...defaults, wallet: 8 }), false);
  assert.equal(storage.get(SAVE_KEY), '{坏');
  assert.equal(storage.get(BACKUP_KEY), newer);
  assert.equal(storage.get(CORRUPT_KEY), '{坏');
});

test('不降级只挡新版：主存档是坏的、旧版的、同版本的，都照常写', () => {
  for (const previous of ['{坏', JSON.stringify({ version: 1, wallet: 3 }), storedWallet(4), JSON.stringify({ version: 'x' })]) {
    const storage = new MemoryStorage([[SAVE_KEY, previous]]);
    const store = createSaveStore(storage);
    store.load();
    assert.notEqual(store.lastLoad, 'newer');
    assert.equal(store.save({ ...defaults, wallet: 12 }), true, previous);
    assert.equal(JSON.parse(storage.get(SAVE_KEY) as string).wallet, 12);
  }
});

test('读和写都清洗钱包、音量、模式、提示和非法日期记录', () => {
  const record = { bestStars: 0, bestTotal: 0, plays: 0 };
  const dirty = {
    version: SAVE_VERSION, wallet: -9.3, unknown: '忽略',
    days: {
      '1': { ...record, extra: true }, abc: record, '0': record, '-2': record,
      '2': { ...record, bestStars: 7 }, '3': { ...record, bestTotal: -1 },
      '4': { ...record, plays: 2.5 }, '5': { ...record, bestStars: 1.5 },
      '6': null, '7': { bestStars: 3, plays: 1 },
    },
    settings: { relaxed: 'yes', musicVolume: 1.7, sfxVolume: -3, extra: '忽略' },
    seen: [9, '开门', '泡茶', '开门', null],
  };
  const expected = {
    ...defaults, days: { '1': record }, seen: ['开门', '泡茶'],
    settings: { relaxed: false, musicVolume: 1, sfxVolume: 0 },
  };
  const storage = new MemoryStorage([[SAVE_KEY, JSON.stringify(dirty)]]);
  const store = createSaveStore(storage);
  assert.deepEqual(store.load(), expected);
  assert.equal(store.save(dirty as unknown as SaveData), true);
  assert.deepEqual(JSON.parse(storage.get(SAVE_KEY)!), expected);
});

test('写入时小数钱取整，非有限钱包和音量使用默认值', () => {
  const storage = new MemoryStorage();
  const store = createSaveStore(storage);
  for (const [wallet, expected] of [[13.8, 13], [NaN, 0], [Infinity, 0]]) {
    assert.equal(store.save({
      ...defaults, wallet, settings: { relaxed: false, musicVolume: NaN, sfxVolume: Infinity },
    }), true);
    assert.deepEqual(JSON.parse(storage.get(SAVE_KEY)!), { ...defaults, wallet: expected });
  }
});

test('六百个不同提示只保留最后五百个', () => {
  const seen = Array.from({ length: 600 }, (_, i) => `提示${i}`);
  const storage = new MemoryStorage([[SAVE_KEY, JSON.stringify({ version: SAVE_VERSION, seen })]]);
  assert.deepEqual(createSaveStore(storage).load().seen, seen.slice(100));
});

test('读写、坏档恢复和重置只使用茶馆键，重置保留坏档原文', () => {
  const storage = new MemoryStorage([['xiaoxiaole-save', '消消乐进度']]);
  const store = createSaveStore(storage);
  store.load();
  assert.equal(store.save(defaults), true);
  assert.equal(store.save({ ...defaults, wallet: 42 }), true);
  storage.set(SAVE_KEY, '坏主档');
  store.load();
  assert.equal(store.lastLoad, 'recovered');
  assert.deepEqual(store.reset(), defaults);
  assert.deepEqual([...storage], [['xiaoxiaole-save', '消消乐进度'], [CORRUPT_KEY, '坏主档']]);
  assert.deepEqual(store.load(), defaults);
  assert.equal(store.lastLoad, 'fresh');
});

test('删除存档被拒绝时重置仍返回默认值', () => {
  const storage = new MemoryStorage([[SAVE_KEY, storedWallet(2)]]);
  storage.removeItem = () => { throw new Error('拒绝删除'); };
  assert.deepEqual(createSaveStore(storage).reset(), defaults);
});

test('打烊时零星也入账，独立更新最高星数和收入并累计次数', () => {
  const initial = { ...defaultSave(), wallet: 5 };
  const first = applyDayOutcome(initial, { day: 1, total: 30.7, stars: 0 });
  assert.equal(first.wallet, 35);
  assert.deepEqual(first.days, { '1': { bestStars: 0, bestTotal: 30, plays: 1 } });
  assert.deepEqual(initial, { ...defaults, wallet: 5 });
  const second = applyDayOutcome(first, { day: 1, total: 20, stars: 3 });
  assert.equal(second.wallet, 55);
  assert.deepEqual(second.days['1'], { bestStars: 3, bestTotal: 30, plays: 2 });
  const third = applyDayOutcome(second, { day: 1, total: 40, stars: 1 });
  assert.equal(third.wallet, 95);
  assert.deepEqual(third.days['1'], { bestStars: 3, bestTotal: 40, plays: 3 });
  assert.deepEqual(second.days['1'], { bestStars: 3, bestTotal: 30, plays: 2 });
  const nextDay = applyDayOutcome(third, { day: 2, total: -6, stars: 1 });
  assert.equal(nextDay.wallet, 95);
  assert.deepEqual(nextDay.days, { ...third.days, '2': { bestStars: 1, bestTotal: 0, plays: 1 } });
});

test('提示重复时顺序不变，新增第 501 个提示时移除最早的一个', () => {
  const seen = Array.from({ length: 500 }, (_, i) => `提示${i}`);
  const original = { ...defaultSave(), seen: [...seen] };
  const repeated = markSeen(original, seen[0]);
  assert.notEqual(repeated, original);
  assert.deepEqual(repeated.seen, seen);
  const updated = markSeen(original, '新提示');
  assert.deepEqual(updated.seen, [...seen.slice(1), '新提示']);
  assert.deepEqual(original.seen, seen);
});

test('第 1 版存档升到第 2 版：轻松模式关一次，别的照旧；关掉的还是关', () => {
  const v1 = {
    version: 1, wallet: 52,
    days: { '1': { bestStars: 2, bestTotal: 52, plays: 3 } },
    settings: { relaxed: true, musicVolume: 0.3, sfxVolume: 0.5 },
    seen: ['tut-1', 'hint-red'],
  };
  const storage = new MemoryStorage([[SAVE_KEY, JSON.stringify(v1)]]);
  const store = createSaveStore(storage);
  assert.deepEqual(store.load(), { ...v1, version: SAVE_VERSION, settings: { ...v1.settings, relaxed: false }, owned: [], off: [] });
  assert.equal(store.lastLoad, 'migrated');
  // 升级以后玩家自己打开，存成第 2 版，再读还是开着
  const turnedOn = { ...store.load(), settings: { ...v1.settings, relaxed: true } };
  assert.equal(store.save(turnedOn), true);
  const again = createSaveStore(storage);
  assert.equal(again.load().settings.relaxed, true);
  assert.equal(again.lastLoad, 'ok');
  // 第 1 版里本来就关着的，升级后也关着；没有 settings 的旧档也能升
  for (const old of [{ ...v1, settings: { ...v1.settings, relaxed: false } }, { version: 1, wallet: 4 }]) {
    const s = createSaveStore(new MemoryStorage([[SAVE_KEY, JSON.stringify(old)]]));
    assert.equal(s.load().settings.relaxed, false);
    assert.equal(s.lastLoad, 'migrated');
  }
});

test('第 2 版存档升到第 3 版：小铺是空的，钱包、星星、设置、看过的提示都原样留着', () => {
  const v2 = {
    version: 2, wallet: 830,
    days: { '1': { bestStars: 3, bestTotal: 257, plays: 2 }, '2': { bestStars: 2, bestTotal: 400, plays: 1 } },
    settings: { relaxed: true, musicVolume: 0.4, sfxVolume: 0.9 },
    seen: ['tut-1', 'story-2'],
  };
  const storage = new MemoryStorage([[SAVE_KEY, JSON.stringify(v2)]]);
  const store = createSaveStore(storage);
  assert.deepEqual(store.load(), { ...v2, version: SAVE_VERSION, owned: [], off: [] });
  assert.equal(store.lastLoad, 'migrated');
  // 写回去就是第 3 版
  assert.equal(store.save(store.load()), true);
  assert.equal(JSON.parse(storage.get(SAVE_KEY)!).version, 3);
});

test('小铺的编号：只留字符串、去重、最多 50 个；不认识的编号（以后版本的东西）原样留着', () => {
  const many = Array.from({ length: 60 }, (_, i) => `x${i}`);
  const dirty = {
    version: SAVE_VERSION,
    owned: ['dish', 7, 'dish', null, 'future-thing', '', 'a'.repeat(41)],
    off: 'lanterns',
  };
  const loaded = createSaveStore(new MemoryStorage([[SAVE_KEY, JSON.stringify(dirty)]])).load();
  assert.deepEqual(loaded.owned, ['dish', 'future-thing']);
  assert.deepEqual(loaded.off, []);
  const big = createSaveStore(new MemoryStorage([[SAVE_KEY, JSON.stringify({ version: SAVE_VERSION, owned: many, off: many })]])).load();
  assert.deepEqual(big.owned, many.slice(10));
  assert.deepEqual(big.off, many.slice(10));
});

test('第 1 版存档一路升到第 3 版', () => {
  const v1 = { version: 1, wallet: 9, settings: { relaxed: true }, seen: ['tut-1'] };
  const s = createSaveStore(new MemoryStorage([[SAVE_KEY, JSON.stringify(v1)]]));
  const data = s.load();
  assert.equal(s.lastLoad, 'migrated');
  assert.equal(data.settings.relaxed, false);
  assert.deepEqual([data.wallet, data.owned, data.off, data.seen], [9, [], [], ['tut-1']]);
});
