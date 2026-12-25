// 第二章接在第一章后面（docs/ch2_design.md 第 11 节）：什么时候开、「继续营业」去哪、老街的地图上说的那一句、
// 两张地图顶上换章的牌子不碰印章和按钮。都照存档里已经有的东西算，不另存「开没开」，所以老存档直接能用
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CHAPTERS, chapterOpen, homeChapter, visited } from '../../src/data/chapters.ts';
import { BACK_TO_OLD_STREET, GO_TO_PAVILION, PAVILION_NEWS } from '../../src/data/ch2/map.ts';
import { LAST_DAY } from '../../src/data/days.ts';
import { ENDING_1 } from '../../src/data/ending.ts';
import { MAP_DAYS, MAP_ENDING } from '../../src/data/map.ts';
import { STORIES } from '../../src/data/stories.ts';
import { nextDay } from '../../src/game/dayPlans.ts';
import { newestDay } from '../../src/game/progress.ts';
import { SEAL_R, STAR_ROW, chapterSign, mapLayout, pinCenter } from '../../src/scenes/map/mapLayout.ts';
import { createSaveStore } from '../../src/systems/save/saveStore.ts';
import type { DayRecord, SaveData } from '../../src/systems/save/types.ts';
import { DESIGN_H as H } from '../../src/ui/layout.ts';

const rec = (bestStars: DayRecord['bestStars']): DayRecord => ({ bestStars, bestTotal: 300, plays: 1 });
const days = (n: number, stars: DayRecord['bestStars'] = 1) => Object.fromEntries(Array.from({ length: n }, (_, i) => [i + 1, rec(stars)]));

/** v0.5.1 打完五天的老存档，原样的一串字：钱、星星、升级、看过的提示 */
const OLD_SAVE = JSON.stringify({
  version: 3, wallet: 1288,
  days: { 1: rec(3), 2: rec(3), 3: rec(2), 4: rec(3), 5: rec(1) },
  settings: { relaxed: false, musicVolume: 0.6, sfxVolume: 0.8 },
  seen: ['tut-1', 'map-intro', 'story-2', 'tut-2', 'story-3', 'tut-3', 'story-4', 'tut-4', 'story-5', 'tut-5', 'ending-5'],
  owned: ['kettle', 'dish', 'layers', 'phono', 'lantern'], off: ['lantern'],
});
function loadOld(raw = OLD_SAVE): SaveData {
  const data = new Map([['teahouse-save', raw]]);
  return createSaveStore({ getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v), removeItem: (k) => void data.delete(k) }).load();
}

test('第 5 天拿到过一颗星，第二章就开；第 5 天打过没拿到星、只打到第 4 天，都不开', () => {
  assert.equal(chapterOpen(1, {}), true);
  assert.equal(chapterOpen(2, {}), false);
  assert.equal(chapterOpen(2, days(4, 3)), false);
  assert.equal(chapterOpen(2, { ...days(4), 5: rec(0) }), false);
  assert.equal(chapterOpen(2, days(5)), true);
});

test('v0.5.1 打完五天的老存档：第二章开着，头一天等着打；星星、钱、升级一样不少', () => {
  const save = loadOld();
  assert.deepEqual(save, JSON.parse(OLD_SAVE));
  assert.equal(chapterOpen(2, save.days), true);
  assert.equal(newestDay(save.days, CHAPTERS[2].first, CHAPTERS[2].last), CHAPTERS[2].first);
  assert.equal(nextDay(LAST_DAY, save.days), null, '第 5 天的结算单还是「看结尾」');
});

test('「继续营业」：没去过第二章照旧去老街；看过开头（或者跳过）以后去第二章；存档怪了也不会进没开的一章', () => {
  assert.equal(homeChapter({}, []), 1);
  assert.equal(homeChapter(days(5), ['ending-5']), 1);
  assert.equal(homeChapter(days(5), ['ending-5', 'c2-open']), 2);
  assert.equal(homeChapter(days(4), ['c2-open']), 1);
  assert.equal(visited(1, []), true);
  assert.equal(visited(2, []), false);
});

test('老街的地图：第二章开了、还没去过，说一次怎么去；去过了、说过了、还没开，都不说', () => {
  const { note, intro } = CHAPTERS[1];
  const { days: done, seen } = loadOld();
  assert.deepEqual(note(done, seen), PAVILION_NEWS);
  assert.equal(note(done, [...seen, PAVILION_NEWS.seen]), null);
  assert.equal(note(done, [...seen, 'c2-open']), null, '从结尾的纸签直接过去的人，回来不用再说');
  assert.equal(note(days(4), []), null);
  assert.notEqual(PAVILION_NEWS.seen, intro.seen);
  // 说的「上面的牌子」就是牌子上写的那几个字
  assert.ok(PAVILION_NEWS.say.includes(`「${GO_TO_PAVILION.replace(' ▶', '')}」`));
  assert.ok(!/\s/.test(PAVILION_NEWS.say));
});

test('第一章结尾的纸签：能直接去河边茶亭，不再写「准备中」；第二章的后面还没有下一章，不给按钮', () => {
  assert.equal(STORIES['ending-5'].card?.next, GO_TO_PAVILION);
  assert.ok(!ENDING_1.note.includes('准备中'));
  assert.ok(ENDING_1.note.includes('河边茶亭'));
  assert.equal(STORIES['c2-end'].card?.next, undefined);
  assert.ok(STORIES['c2-end'].card?.note.includes('准备中'));
  assert.ok(BACK_TO_OLD_STREET.includes('老街'));
});

// ---------------- 老街地图顶上的牌子（第二章地图的在 tests/layout/ch2Map.test.ts） ----------------

/** 六种屏：宽、左右安全区、底下安全区（和 ch2Map.test.ts 一样） */
const SCREENS: [name: string, w: number, side: number, bottom: number][] = [
  ['15 Plus（桌面图标）', 1864, 134, 58],
  ['15 Plus（Safari）', 1842, 149.5, 63.5],
  ['Pro Max', 1869, 131.3, 57],
  ['SE', 1530, 16, 16],
  ['iPad', 1147, 16, 16],
  ['很宽的窗口', 2408, 16, 16],
];
/** 「第一章　老街小茶馆」比「第二章　河边茶亭」多一个字，纸签宽 40 */
const PLATE_W = 454;

for (const [name, w, side, bottom] of SCREENS) {
  test(`${name}：老街地图顶上的牌子在屏幕里，不碰章名纸签，不压印章和它上面的星星`, () => {
    const safe = { left: side, right: side, top: 16, bottom };
    const spots = [...Object.values(MAP_DAYS), MAP_ENDING];
    const L = mapLayout(w, H, 1774, 887, safe, spots);
    const at = chapterSign(w, side + PLATE_W, safe.top, 104);
    const sign = { x0: at.x - at.w / 2, x1: at.x + at.w / 2, y0: at.y - at.h / 2, y1: at.y + at.h / 2 };
    assert.ok(sign.x0 >= side + PLATE_W + 10, '碰到章名纸签');
    assert.ok(sign.x1 <= w - side, '出了安全区');
    const r = SEAL_R * L.k;
    for (const spot of spots) {
      const ending = spot === MAP_ENDING;
      const c = pinCenter(L, spot, w, safe, ending);
      const pin = { x0: c.x - r, x1: c.x + r, y0: c.y - r - (ending ? 0 : STAR_ROW * L.k), y1: c.y + r };
      const apart = pin.x1 <= sign.x0 || sign.x1 <= pin.x0 || pin.y1 <= sign.y0 || sign.y1 <= pin.y0;
      assert.ok(apart, `压到${spot.place}的印章`);
    }
  });
}
