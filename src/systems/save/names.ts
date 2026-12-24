// 在浏览器里存东西用的名字：正式的游戏一套，第二章的试玩版另一套。
// 试玩版放在同一个网站下面（/afternoon-teahouse/samples/ch2/），localStorage、sessionStorage 和正式的游戏是同一份，
// 只靠名字分开：名字撞了，妈妈的存档就会被试玩版改掉。所以全部名字都写在这一个文件里，
// tests/save/trialIsolation.test.ts 守着「两套没有一个一样」。以后要存新的东西，名字也加在这里，两套都写。
import { BACKUP_KEY, CORRUPT_KEY, SAVE_KEY } from './types.ts';

/** 存档模块用的三个名字（localStorage） */
export interface SaveNames {
  save: string;
  backup: string;
  corrupt: string;
}

export interface StorageNames extends SaveNames {
  /** 「放到手机桌面」这一次打开里已经点过「知道了」（sessionStorage） */
  homeGuide: string;
}

export const RELEASE_NAMES: StorageNames = {
  save: SAVE_KEY,
  backup: BACKUP_KEY,
  corrupt: CORRUPT_KEY,
  homeGuide: 'teahouse-home-guide-dismissed',
};

/**
 * r4：第 4 版试玩起换的名字。旧版的网页要是还开着没关，它只会写旧名字，盖不到新的成绩、新买的东西
 * （第 3 版的「带上 / 不带」会把 owned 整个重写，茶亭里花钱买的就没了）。
 * 不跟着 TRIAL_ROUND 变：只换图、改字的更新接着用；存档里多了旧网页不认得的东西，才换下一个
 */
export const TRIAL_NAMES: StorageNames = {
  save: 'teahouse-trial-ch2-r4-save',
  backup: 'teahouse-trial-ch2-r4-save-backup',
  corrupt: 'teahouse-trial-ch2-r4-save-corrupt',
  homeGuide: 'teahouse-trial-ch2-home-guide-dismissed',
};

/** 第 3 版试玩的存档：第一次进这一版时读一次，成绩、钱、设置都搬过来（src/game/trialSave.ts） */
export const TRIAL3_NAMES: SaveNames = {
  save: 'teahouse-trial-ch2-r3-save',
  backup: 'teahouse-trial-ch2-r3-save-backup',
  corrupt: 'teahouse-trial-ch2-r3-save-corrupt',
};

/** 前两版试玩的存档：没有第 3 版的才读它，只搬设置和升级 */
export const OLD_TRIAL_NAMES: SaveNames = {
  save: 'teahouse-trial-ch2-save',
  backup: 'teahouse-trial-ch2-save-backup',
  corrupt: 'teahouse-trial-ch2-save-corrupt',
};

export function storageNames(trial: boolean): StorageNames {
  return trial ? TRIAL_NAMES : RELEASE_NAMES;
}
