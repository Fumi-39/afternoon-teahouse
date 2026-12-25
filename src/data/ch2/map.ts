// 第二章的地图：对岸的写生（贴图 'map2'，线稿是 'map2_line'），每一天在画上的哪一处、三枚剧情印章、回到地图时说的话。
// 数是场景稿量的（六种屏算过：印章两两不叠，不碰纸签和按钮，tests/layout/ch2Map.test.ts 守着）。正式的画回来以后跟着画重新量。
// fx、fy、sx 是什么意思见 src/data/map.ts 的 MapSpot
import type { DayRecord } from '../../systems/save/types.ts';
import { dayCleared } from '../../game/progress.ts';
import type { StorySpot } from '../chapters.ts';
import type { MapSpot } from '../map.ts';

/** 地图左上角写的章名 */
export const MAP2_CHAPTER = '第二章　河边茶亭';

/** 键是内部编号（6 是第 1 天）。日卡的话不提前说破：第 6 天不说地图是谁画的，第 8 天不说船伯会上岸 */
export const MAP2_DAYS: Record<number, MapSpot> = {
  6: { fx: 0.345, fy: 0.385, place: '老茶亭', note: '茶亭开张，煮姜枣茶，蒸定胜糕' },
  7: { fx: 0.437, fy: 0.62, place: '埠头', note: '桥洞里划出两条船，挑一条来接' },
  8: { fx: 0.492, fy: 0.42, place: '歇脚石阶', note: '挑担的大叔来歇脚，一次要两碗' },
  9: { fx: 0.585, fy: 0.645, place: '荷塘边', note: '荷塘挖了新藕，来碟桂花糖藕' },
  10: { fx: 0.692, fy: 0.285, place: '雾里河湾', note: '大雾天，听船家喊，才知道要什么' },
  11: { fx: 0.735, fy: 0.615, place: '红叶乌桕', note: '姑娘来写生，吃完再添一杯热茶' },
  12: { fx: 0.86, fy: 0.36, sx: -0.005, place: '廊棚下', note: '雨停了，过路的人一拨一拨来' },
  13: { fx: 0.885, fy: 0.625, sx: -0.01, place: '船灯河面', note: '天黑了，满河船灯，来四趟船' },
};

/** 三枚剧情印章。「纸条」挂在埠头下面，往右挪一点，和「结尾」、第 2 天的错开 */
export const MAP2_STORIES: StorySpot[] = [
  { id: 'c2-open', seal: '开头', spot: { fx: 0.125, fy: 0.475, place: '石拱桥' }, below: false, after: null, label: '开头：过桥看茶亭' },
  { id: 'c2-note', seal: '纸条', spot: { fx: 0.48, fy: 0.725, sx: 0.02, place: '埠头边' }, below: true, after: 10, label: '第 5 天晚上：篮底的纸条' },
  { id: 'c2-end', seal: '结尾', spot: { fx: 0.325, fy: 0.575, place: '茶亭台基' }, below: true, after: 13, label: '结尾：两只铜铃' },
];

/** 剧情印章点开的小卡上，进去看的那个按钮：看过了的；还没看过的（结算单上点了「回到地图」，没去看） */
export const STORY_AGAIN = '再看一遍 ▶';
export const STORY_FIRST = '去看看 ▶';

/** 第一次打开这张地图时的用法说明。编号和第一章的 map-intro 分开，玩过第一章的人也看得到 */
export const MAP2_INTRO = { seen: 'map2-intro', say: '茶亭里有张没画完的画：点一下印章，再点「开门营业」，就去那一天' };

/** 两张地图顶上正中的牌子，点了去另一章 */
export const GO_TO_PAVILION = '去河边茶亭 ▶';
export const BACK_TO_OLD_STREET = '◀ 回老街';

/** 第二章开了、还没去过：回到老街的地图时说一次（写在这里，因为说的是这一章） */
export const PAVILION_NEWS = { seen: 'map-pavilion', say: '庙会过了，外婆要带你去看老茶亭！点上面的「去河边茶亭」，就过桥去' };

/** 是谁画的，第 6 天才说破 */
const KNOWN_AFTER = 11;

/**
 * 这次回到地图要说哪一句；没有是 null。一次只说一句，按先后：用法说明 → 画上添了颜色 → 是谁画的 → 画完了。
 * 说「画完了」要八天都过了
 */
export function mapNote(days: Record<string, DayRecord>, seen: readonly string[]): { seen: string; say: string } | null {
  const all = Object.keys(MAP2_DAYS).map(Number);
  const notes = [
    { ...MAP2_INTRO, when: true },
    { seen: 'map2-first', say: '咦，画上添了颜色！', when: all.some((d) => dayCleared(days, d)) },
    { seen: 'map2-known', say: '原来是画画的姑娘，每天一早来添几笔。', when: dayCleared(days, KNOWN_AFTER) },
    { seen: 'map2-done', say: '八块都上了颜色，这张画画完啦！', when: all.every((d) => dayCleared(days, d)) },
  ];
  const next = notes.find((n) => n.when && !seen.includes(n.seen));
  return next ? { seen: next.seen, say: next.say } : null;
}
