// 试玩版的存档：换了一版以后，第一次进来时从旧的那份搬一次；和新的天撞了编号的旧成绩拿掉。
// 纯函数，不碰手机里的存档，单元测试可以直接用。
import type { SaveData } from '../systems/save/types.ts';

/**
 * 前两版试玩的存档搬到这一版：设置、钱包、升级开关留着，成绩和看过的提示不带。
 * 带过来的话，新的第 2 天（内部编号 7）会显示旧的「练手」的成绩，教学和提示也不出来。
 * 试玩页上只有「带 / 不带」，没有「收起来」，所以 off 也清掉，免得开关亮着、营业时却没带上
 */
export function fromOldTrial(old: SaveData): SaveData {
  return { ...old, days: {}, seen: [], off: [] };
}

/**
 * 第 3 版试玩的存档搬到这一版：成绩、钱、设置、升级、看过的提示都留着，旧「热闹」的成绩拿掉。
 * 第 1 天开门前的小对话（story-6）这一版重写了，接着新的开头说，说完才挂小铜铃：当成没看过，再打第 1 天时放一遍
 */
export function fromTrial3(old: SaveData): SaveData {
  const save = dropOldBusy(old);
  return { ...save, seen: save.seen.filter((id) => id !== 'story-6') };
}

/**
 * 13 现在是第 8 天，以前是「热闹」。有成绩、却没看过 story-13 的就是旧的：
 * 新的第 8 天开门前一定先放小对话，会记下这一条；「热闹」没有小对话，从来不会有。
 * 旧成绩和教学记录（tut-13）拿掉，别的一样不动；没有要改的就把原来那一份还回去
 */
export function dropOldBusy(save: SaveData): SaveData {
  if (!save.days['13'] || save.seen.includes('story-13')) return save;
  const { 13: _busy, ...days } = save.days;
  return { ...save, days, seen: save.seen.filter((id) => id !== 'tut-13') };
}
