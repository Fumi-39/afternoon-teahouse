// 在浏览器里存东西用的名字：正式的游戏一套，试玩版另一套。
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
 * r5：第 5 版试玩（两章连起来的整个游戏）起换的名字，从头开始。前四版只有第二章，天天都开着，成绩接不上。
 * 不跟着 TRIAL_ROUND 变：只换图、改字的更新接着用；以前的存档接不上了，才换下一个
 */
export const TRIAL_NAMES: StorageNames = {
  save: 'teahouse-trial-ch2-r5-save',
  backup: 'teahouse-trial-ch2-r5-save-backup',
  corrupt: 'teahouse-trial-ch2-r5-save-corrupt',
  homeGuide: 'teahouse-trial-ch2-home-guide-dismissed',
};

export function storageNames(trial: boolean): StorageNames {
  return trial ? TRIAL_NAMES : RELEASE_NAMES;
}
