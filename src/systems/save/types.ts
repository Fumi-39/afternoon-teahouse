// 存档的接口（小克定，Astra 实现；实现时不许改这里的签名，要改先报告小克）
// 存在手机浏览器的 localStorage 里。键名都用 teahouse- 开头：网站和《午后消消乐》在同一个域名下，localStorage 是共用的。

/**
 * 现在的存档格式版本。格式变了就 +1，并在 migrations 里写怎么从旧版升上来。
 * 第 3 版（2026-12-21 v0.4.3）：加了小铺买的东西（owned）和收起来不用的（off）
 */
export const SAVE_VERSION = 3;

/** 存档用的键 */
export const SAVE_KEY = 'teahouse-save';
/** 上一份能读的存档（每次写之前，把原来那份能读的挪到这里） */
export const BACKUP_KEY = 'teahouse-save-backup';
/** 读不出来的存档原样留一份在这里，方便以后查（只留最近一份） */
export const CORRUPT_KEY = 'teahouse-save-corrupt';

export interface DayRecord {
  /** 这一天拿到过的最多星数（0～3） */
  bestStars: 0 | 1 | 2 | 3;
  /** 这一天最高的收入（文） */
  bestTotal: number;
  /** 玩过几次（打烊结算过的才算） */
  plays: number;
}

export interface Settings {
  /** 轻松模式，默认关（2026-12-12 Fumi 定的：妈妈是这类游戏的高手；玩家可以在暂停/设置里打开） */
  relaxed: boolean;
  /** 音乐音量 0～1，默认 0.6 */
  musicVolume: number;
  /** 音效音量 0～1，默认 0.8 */
  sfxVolume: number;
}

export interface SaveData {
  version: number;
  /** 钱包里的钱（文），整数，≥ 0 */
  wallet: number;
  /** 每一天的记录，键是天数（'1'、'2'……） */
  days: Record<string, DayRecord>;
  settings: Settings;
  /** 看过的教学提示和对话的编号（只在第一次出现时提示用），不重复，最多留 500 个 */
  seen: string[];
  /**
   * 小铺里买过的东西（升级、装修的编号，src/data/shop.ts），不重复，最多 50 个。
   * 读的时候不按现在的清单删：以后的版本加的东西，这一版读到也原样留着
   */
  owned: string[];
  /** 买了但收起来、这几天不用的（装修可以收起来；以后的升级也可以「请他歇着」），不重复，最多 50 个 */
  off: string[];
}

/** 上一次读存档时是什么情况（给调试画面看） */
export type LoadOutcome =
  | 'fresh' // 没有存档，用默认值
  | 'ok' // 正常读到
  | 'migrated' // 读到旧版，升级成了新版
  | 'recovered' // 主存档坏了，用备份恢复
  | 'corrupt' // 主存档和备份都读不出来，用默认值（坏的那份原样留在 CORRUPT_KEY）
  | 'unavailable' // 浏览器不让用 localStorage（比如无痕模式），这次只存在内存里
  // 存档是更新的版本写的（比如手机上还开着旧版的页面、离线缓存还没换新）：照样读出认得的部分来玩，
  // 但这一次不往手机里写（save 返回 false），免得旧版把新版存档里认不得的东西冲掉。2026-12-19 v0.3.4 加的
  | 'newer';

/** 一天打烊后，要记进存档的东西 */
export interface DayOutcome {
  day: number;
  total: number;
  stars: 0 | 1 | 2 | 3;
}

export interface SaveStore {
  /** 读存档。任何情况下都不抛错，返回一份能用、字段齐全、数值合法的存档 */
  load(): SaveData;
  /** 写存档。任何情况下都不抛错；写成功返回 true，写不进去（存储满了、不让用）返回 false */
  save(data: SaveData): boolean;
  /** 清空，回到默认值（主存档、备份都清掉；坏存档那份留着），返回默认值 */
  reset(): SaveData;
  /** 上一次 load 是什么情况；还没 load 过是 'fresh' */
  readonly lastLoad: LoadOutcome;
}

/** 只用到 localStorage 的这几个方法；测试时可以换成假的 */
export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

/** 旧版存档升级：键是旧版本号，函数把那一版的数据变成下一版 */
export type Migrations = Record<number, (old: Record<string, unknown>) => Record<string, unknown>>;
