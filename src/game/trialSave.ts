// 试玩版的存档：换了一版以后，第一次进来时从旧的那份搬一次。纯函数，不碰手机里的存档，单元测试可以直接用。
import type { SaveData } from '../systems/save/types.ts';

/**
 * 前两版试玩的存档搬到这一版：设置、钱包、升级开关留着，成绩和看过的提示不带。
 * 带过来的话，新的第 2 天（内部编号 7）会显示旧的「练手」的成绩，教学和提示也不出来。
 * 试玩页上只有「带 / 不带」，没有「收起来」，所以 off 也清掉，免得开关亮着、营业时却没带上
 */
export function fromOldTrial(old: SaveData): SaveData {
  return { ...old, days: {}, seen: [], off: [] };
}
