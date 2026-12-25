// 每一章有什么：地图、印章、剧情、图鉴、从第几天到第几天。地图、图鉴、小铺、剧情这几个画面都照这张表画，不各自认章。
// 第一章的全部从原来的表里引（map.ts、dex.ts、ending.ts、days.ts），第二章的不放进那几张表：
// LAST_DAY、第一章的地图和图鉴都是数那几张表得来的，放进去就跟着变了。
import { dayCleared } from '../game/progress.ts';
import type { MusicId } from '../systems/audio/types.ts';
import type { DayRecord } from '../systems/save/types.ts';
import { CH2_DEX } from './ch2/dex.ts';
import { MAP2_CHAPTER, MAP2_DAYS, MAP2_INTRO, MAP2_STORIES, PAVILION_NEWS, mapNote } from './ch2/map.ts';
import { CH2_FIRST_DAY, PAVILION_DAYS, chapterDay } from './ch2/pavilionDays.ts';
import { LAST_DAY } from './days.ts';
import { DEX, type DexEntry } from './dex.ts';
import { ENDING_1 } from './ending.ts';
import { MAP_CHAPTER, MAP_DAYS, MAP_ENDING, type MapSpot } from './map.ts';
import type { StoryId } from './stories.ts';

export type ChapterId = 1 | 2;

/** 地图上能重看剧情的印章 */
export interface StorySpot {
  id: StoryId;
  /** 印章上写的字 */
  seal: '开头' | '纸条' | '结尾';
  spot: MapSpot;
  /** true：印章挂在那一处下面、小尖朝上（第一章的结尾就是） */
  below: boolean;
  /** 哪一天拿到过星才出现（内部编号）；null：看过一次以后就在 */
  after: number | null;
  /** 点开的小卡上写什么；不写就不出小卡，直接进剧情（第一章照旧） */
  label?: string;
}

export interface Chapter {
  id: ChapterId;
  /** 地图左上角写的 */
  name: string;
  /** 从第几天到第几天（内部编号） */
  first: number;
  last: number;
  map: {
    texture: 'map' | 'map2';
    /** 过一天、上一块颜色的（第二章）：底是线稿，要先拼好再画 */
    painted: boolean;
    /** 键是内部编号 */
    spots: Record<number, MapSpot>;
  };
  stories: StorySpot[];
  /** 第一次进这张地图以前先放哪一段 */
  opening: StoryId | null;
  /** 第一次打开这张地图时的用法说明；seen 是存档里记「看过了」的名字 */
  intro: { seen: string; say: string };
  /** 用法说明看过以后，回到这张地图还有没有要说的一句（一次只说一句）；没有是 null */
  note: (days: Record<string, DayRecord>, seen: readonly string[]) => { seen: string; say: string } | null;
  dex: readonly DexEntry[];
  /** 茶亭那一套小铺：传给 shopList、activeIds、decorCount、buyableCount 的第二个参数 */
  pavilion: boolean;
}

export const CHAPTERS: Record<ChapterId, Chapter> = {
  1: {
    id: 1,
    name: MAP_CHAPTER,
    first: 1,
    last: LAST_DAY,
    map: { texture: 'map', painted: false, spots: MAP_DAYS },
    stories: [{ id: 'ending-5', seal: '结尾', spot: MAP_ENDING, below: true, after: ENDING_1.afterDay }],
    opening: null,
    intro: { seen: 'map-intro', say: '这是老街的地图：点一下印章，再点「开门营业」，就去那一天营业' },
    // 第二章开了、还没去过：说一次怎么去（打完第一章的老存档靠这一句知道有新的一章）
    note: (days, seen) => (chapterOpen(2, days) && !visited(2, seen) && !seen.includes(PAVILION_NEWS.seen) ? PAVILION_NEWS : null),
    dex: DEX,
    pavilion: false,
  },
  2: {
    id: 2,
    name: MAP2_CHAPTER,
    first: CH2_FIRST_DAY,
    last: Math.max(...Object.keys(PAVILION_DAYS).map(Number)),
    map: { texture: 'map2', painted: true, spots: MAP2_DAYS },
    stories: MAP2_STORIES,
    opening: 'c2-open',
    intro: MAP2_INTRO,
    note: mapNote,
    dex: CH2_DEX,
    pavilion: true,
  },
};

/** 内部编号 day 是哪一章的 */
export const chapterOf = (day: number): ChapterId => (day >= CH2_FIRST_DAY ? 2 : 1);

/** 画面上写第几天：第一章就是 day，第二章从 1 重新数。内部编号不能写到画面上 */
export const dayNo = (day: number): number => (chapterOf(day) === 2 ? chapterDay(day) : day);

/** 这一天营业时放哪一首（第二章的曲子还没到时换哪一首，见 src/game/sound.ts 的 musicFor） */
export function dayMusic(day: number): MusicId {
  if (chapterOf(day) === 1) return 'business';
  return day === CHAPTERS[2].last ? 'lanterns' : 'riverside';
}

/** 这一章开了没有：第一章一直开着；后一章要前一章的最后一天拿到过一颗星（docs/rules.md 第 7 节） */
export const chapterOpen = (id: ChapterId, days: Record<string, DayRecord>): boolean => id === 1 || dayCleared(days, CHAPTERS[1].last);

/** 去过这一章没有：看完（或者跳过）了它的开头剧情。没有开头剧情的（第一章）一直算去过 */
export function visited(id: ChapterId, seen: readonly string[]): boolean {
  const { opening } = CHAPTERS[id];
  return opening === null || seen.includes(opening);
}

/** 标题上点「继续营业」去哪一章的地图：去过第二章就是第二章 */
export const homeChapter = (days: Record<string, DayRecord>, seen: readonly string[]): ChapterId => (chapterOpen(2, days) && visited(2, seen) ? 2 : 1);
