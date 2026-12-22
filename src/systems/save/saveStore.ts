import { RELEASE_NAMES, type SaveNames } from './names.ts';
import { SAVE_VERSION } from './types.ts';
import type {
  DayOutcome, DayRecord, LoadOutcome, Migrations, SaveData, SaveStore, StorageLike,
} from './types.ts';

export const MIGRATIONS: Migrations = {
  // 第 1 版 → 第 2 版（2026-12-12）：轻松模式从「默认开」改成「默认关」。第 1 版的存档都是按默认开建的，
  // 升级时关一次；想开的玩家可以在暂停/设置里再打开（打开后存成第 2 版，不会再被关掉）
  1: (old) => ({ ...old, settings: { ...(isRecord(old.settings) ? old.settings : {}), relaxed: false } }),
  // 第 2 版 → 第 3 版（2026-12-21 v0.4.3）：小铺开张，买过的、收起来的都是空的。钱包、星星、看过的提示原样留着
  2: (old) => ({ ...old, owned: [], off: [] }),
};
const MAX_SEEN = 500;
/** 小铺的东西最多记几个（现在一共 8 样；多留些给以后的章节） */
const MAX_OWNED = 50;

export function defaultSave(): SaveData {
  return {
    version: SAVE_VERSION,
    wallet: 0,
    days: {},
    settings: { relaxed: false, musicVolume: 0.6, sfxVolume: 0.8 },
    seen: [],
    owned: [],
    off: [],
  };
}

/** 一串编号：只留字符串、去掉重复、最多 max 个（留最后的）。不按现在的清单删 */
function idList(value: unknown, max: number): string[] {
  if (!Array.isArray(value)) return [];
  const ids = value.filter((id): id is string => typeof id === 'string' && id.length > 0 && id.length <= 40);
  return [...new Set(ids)].slice(-max);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function wholeAmount(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) ? Math.max(0, Math.trunc(value)) : 0;
}

function volume(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : fallback;
}

function isNonnegativeInteger(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0;
}

function isStarCount(value: unknown): value is DayRecord['bestStars'] {
  return isNonnegativeInteger(value) && value <= 3;
}

function sanitize(value: unknown): SaveData {
  const clean = defaultSave();
  if (!isRecord(value)) return clean;

  clean.wallet = wholeAmount(value.wallet);
  if (isRecord(value.days)) {
    for (const [day, record] of Object.entries(value.days)) {
      if (!/^[1-9]\d*$/.test(day) || !isRecord(record)) continue;
      const { bestStars, bestTotal, plays } = record;
      if (isStarCount(bestStars) && isNonnegativeInteger(bestTotal) && isNonnegativeInteger(plays)) {
        clean.days[day] = { bestStars, bestTotal, plays };
      }
    }
  }
  if (isRecord(value.settings)) {
    const { relaxed, musicVolume, sfxVolume } = value.settings;
    if (typeof relaxed === 'boolean') clean.settings.relaxed = relaxed;
    clean.settings.musicVolume = volume(musicVolume, clean.settings.musicVolume);
    clean.settings.sfxVolume = volume(sfxVolume, clean.settings.sfxVolume);
  }
  if (Array.isArray(value.seen)) {
    const ids = value.seen.filter((id): id is string => typeof id === 'string');
    clean.seen = [...new Set(ids)].slice(-MAX_SEEN);
  }
  clean.owned = idList(value.owned, MAX_OWNED);
  clean.off = idList(value.off, MAX_OWNED);
  return clean;
}

function decode(raw: string, migrations: Migrations): { data: SaveData; status: 'ok' | 'migrated' | 'newer' } | null {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed)) return null;
    const version = parsed.version;
    if (!isNonnegativeInteger(version) || version === 0) return null;

    let record = parsed;
    for (let from = version; from < SAVE_VERSION; from++) {
      const migrate = migrations[from];
      if (typeof migrate !== 'function') return null;
      const next = migrate(record);
      if (!isRecord(next)) return null;
      record = { ...next, version: from + 1 };
    }
    const status = version < SAVE_VERSION ? 'migrated' : version > SAVE_VERSION ? 'newer' : 'ok';
    return { data: sanitize(record), status };
  } catch {
    return null;
  }
}

/** 这份存档原文是不是更新的版本写的（读得出版本号、而且比现在的大） */
function isNewer(raw: string | null): boolean {
  if (raw === null) return false;
  try {
    const parsed: unknown = JSON.parse(raw);
    return isRecord(parsed) && isNonnegativeInteger(parsed.version) && parsed.version > SAVE_VERSION;
  } catch {
    return false;
  }
}

function browserStorage(): StorageLike | null {
  try {
    return globalThis.window?.localStorage ?? null;
  } catch {
    return null;
  }
}

function keepCorrupt(storage: StorageLike, name: string, raw: string): void {
  try {
    storage.setItem(name, raw);
  } catch {
    // 即使没有空间保留坏档，也要继续尝试备份。
  }
}

/** names：存在浏览器里用的名字；不传就是正式的游戏那一套，试玩版要传自己的（src/systems/save/names.ts） */
export function createSaveStore(
  storage: StorageLike | null = browserStorage(),
  migrations: Migrations = MIGRATIONS,
  names: SaveNames = RELEASE_NAMES,
): SaveStore {
  let lastLoad: LoadOutcome = 'fresh';
  return {
    get lastLoad() { return lastLoad; },

    load() {
      if (!storage || lastLoad === 'unavailable') {
        lastLoad = 'unavailable';
        return defaultSave();
      }
      try {
        const main = storage.getItem(names.save);
        if (main !== null) {
          const decoded = decode(main, migrations);
          if (decoded) {
            lastLoad = decoded.status;
            return decoded.data;
          }
          keepCorrupt(storage, names.corrupt, main);
        }

        const backup = storage.getItem(names.backup);
        if (backup !== null) {
          const decoded = decode(backup, migrations);
          if (decoded) {
            lastLoad = decoded.status === 'newer' ? 'newer' : 'recovered';
            return decoded.data;
          }
          if (main === null) keepCorrupt(storage, names.corrupt, backup);
        }
        lastLoad = main === null && backup === null ? 'fresh' : 'corrupt';
      } catch {
        lastLoad = 'unavailable';
      }
      return defaultSave();
    },

    save(data) {
      // 不降级：读到的是新版的存档，或者手机里现在的主存档（比如另一个页面刚写的）是新版的，就不写，主存档和备份都不动
      if (!storage || lastLoad === 'unavailable' || lastLoad === 'newer') return false;
      try {
        const raw = JSON.stringify(sanitize(data));
        const previous = storage.getItem(names.save);
        if (isNewer(previous)) return false;
        if (previous !== null && decode(previous, migrations)) {
          storage.setItem(names.backup, previous);
        }
        storage.setItem(names.save, raw);
        return true;
      } catch {
        return false;
      }
    },

    reset() {
      for (const key of [names.save, names.backup]) {
        try {
          storage?.removeItem(key);
        } catch {
          // 主档和备份分别删除，其中一个失败时仍尝试另一个。
        }
      }
      return defaultSave();
    },
  };
}

export function applyDayOutcome(data: SaveData, outcome: DayOutcome): SaveData {
  const total = wholeAmount(outcome.total);
  const day = String(outcome.day);
  const previous = data.days[day];
  return {
    ...data,
    wallet: Math.min(Number.MAX_VALUE, data.wallet + total),
    days: {
      ...data.days,
      [day]: {
        bestStars: previous && previous.bestStars > outcome.stars ? previous.bestStars : outcome.stars,
        bestTotal: Math.max(previous?.bestTotal ?? 0, total),
        plays: (previous?.plays ?? 0) + 1,
      },
    },
  };
}

export function markSeen(data: SaveData, id: string): SaveData {
  const seen = data.seen.includes(id) ? data.seen : [...data.seen, id];
  return { ...data, seen: seen.slice(-MAX_SEEN) };
}
