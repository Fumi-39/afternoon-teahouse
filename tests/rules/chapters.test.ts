// 每一章有什么（src/data/chapters.ts）：两章的天不重不缺，第一章用的就是原来那几张表，内部编号不写到画面上。
// 也查按编号找天的 planOf、一章一张地图用的 newestDay
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CHAPTERS, chapterOf, dayMusic, dayNo } from '../../src/data/chapters.ts';
import { CH2_HINTS } from '../../src/data/ch2/hints.ts';
import { PAVILION_DAYS, PAVILION_LABELS } from '../../src/data/ch2/pavilionDays.ts';
import { PAVILION_SHOP, PAVILION_SHOP_WORDS, SHOP2_INTRO } from '../../src/data/ch2/shop.ts';
import { CH2_STORY } from '../../src/data/ch2/story.ts';
import { DAYS, DAY_TITLES, LAST_DAY } from '../../src/data/days.ts';
import { DEX } from '../../src/data/dex.ts';
import { ENDING_1 } from '../../src/data/ending.ts';
import { STORY } from '../../src/data/lines.ts';
import { MAP_CHAPTER, MAP_DAYS, MAP_ENDING } from '../../src/data/map.ts';
import { STORIES } from '../../src/data/stories.ts';
import { planOf } from '../../src/game/dayPlans.ts';
import { latestOpenDay, newestDay } from '../../src/game/progress.ts';
import type { DayRecord } from '../../src/systems/save/types.ts';

const rec = (bestStars: DayRecord['bestStars']): DayRecord => ({ bestStars, bestTotal: 0, plays: 1 });
const chapters = Object.values(CHAPTERS);
const daysOf = (first: number, last: number) => Array.from({ length: last - first + 1 }, (_, i) => first + i);

test('两章的天接着数，不重不缺；每一天都有设定、开门前的小对话、地图上的一处', () => {
  assert.deepEqual(chapters.map((c) => [c.id, c.first, c.last]), [[1, 1, 5], [2, 6, 13]]);
  assert.deepEqual([...Object.keys(DAYS), ...Object.keys(PAVILION_DAYS)].map(Number), daysOf(1, 13));
  for (const c of chapters) {
    const days = daysOf(c.first, c.last);
    assert.deepEqual(Object.keys(c.map.spots).map(Number), days);
    for (const day of days) {
      assert.equal(chapterOf(day), c.id);
      assert.equal(planOf(day)?.plan.day, day);
      assert.ok({ ...STORY, ...CH2_STORY }[day]?.length, `内部编号 ${day} 没有小对话`);
      const { place, note } = c.map.spots[day];
      assert.ok(place && note, `内部编号 ${day} 的日卡没有字`);
      // 日卡上一行放得下的字数（第一章最长的也是这么多）
      assert.ok([...note!].length <= 18, note);
    }
  }
});

test('第一章用的就是原来那几张表，没有抄第二份', () => {
  const c = CHAPTERS[1];
  assert.equal(c.name, MAP_CHAPTER);
  assert.equal(c.last, LAST_DAY);
  assert.equal(c.map.spots, MAP_DAYS);
  assert.equal(c.dex, DEX);
  assert.equal(c.opening, null);
  assert.equal(c.pavilion, false);
  assert.equal(c.stories.length, 1);
  assert.equal(c.stories[0].spot, MAP_ENDING);
  assert.equal(c.stories[0].after, ENDING_1.afterDay);
  assert.equal(c.stories[0].label, undefined, '第一章点结尾印章照旧直接进剧情');
  assert.equal(c.intro.seen, 'map-intro', '玩过的人看过了，不能再弹一次');
});

test('剧情印章：指的剧情都有，哪一天以后出现和剧情自己写的一样', () => {
  for (const c of chapters) {
    for (const s of c.stories) {
      assert.equal(STORIES[s.id].chapter, c.id);
      assert.equal(STORIES[s.id].afterDay, s.after);
    }
  }
  assert.deepEqual(CHAPTERS[2].stories.map((s) => s.id), Object.values(STORIES).filter((s) => s.chapter === 2).map((s) => s.id));
  assert.equal(CHAPTERS[2].opening, 'c2-open');
  // 小卡上写的「第 5 天晚上」是章内的第几天
  assert.ok(CHAPTERS[2].stories.find((s) => s.id === 'c2-note')!.label!.includes(`第 ${dayNo(10)} 天`));
});

test('图鉴：两章加起来不重样，出它的那一天是这一章的', () => {
  const ids = chapters.flatMap((c) => c.dex.map((e) => e.id));
  assert.equal(new Set(ids).size, ids.length);
  for (const c of chapters) for (const e of c.dex) assert.equal(chapterOf(e.day), c.id, e.name);
  // 第二章的四样，都是写着的那一天菜单上头一回有
  for (const e of CHAPTERS[2].dex) {
    const has = (day: number) => {
      const plan = PAVILION_DAYS[day];
      const items = [...plan.customers.flatMap((x) => [...x.order, ...(x.then ?? [])]), ...(plan.boats?.trips ?? []).flatMap((t) => t.cards.flat())];
      return items.some((i) => i === e.id || i === `${e.id}Honey`);
    };
    assert.equal(daysOf(6, 13).find(has), e.day, e.name);
  }
});

test('画面上写第几天：第一章不变，第二章从 1 重新数，和日卡、目标单上写的一样', () => {
  for (const day of daysOf(1, 5)) assert.equal(dayNo(day), day);
  assert.deepEqual(daysOf(6, 13).map(dayNo), [1, 2, 3, 4, 5, 6, 7, 8]);
  for (const day of daysOf(1, 13)) assert.equal(planOf(day)!.label, `第 ${dayNo(day)} 天`);
});

test('第二章画面上的字里没有内部编号', () => {
  const texts = JSON.stringify([
    CHAPTERS[2].map.spots, CHAPTERS[2].stories.map((s) => [s.seal, s.label]), CHAPTERS[2].intro.say, CHAPTERS[2].dex.map((e) => [e.name, e.lines]),
    CH2_STORY, CH2_HINTS, PAVILION_LABELS, PAVILION_SHOP.map((it) => [it.name, it.desc]), PAVILION_SHOP_WORDS, SHOP2_INTRO.say,
    Object.values(STORIES).map((s) => [s.pages.map((p) => p.lines), s.card]),
  ]);
  for (const [, n] of texts.matchAll(/第 ?(\d+) ?天/g)) assert.ok(Number(n) <= 8, `画面上写了「第 ${n} 天」`);
});

test('按编号找一天：两章都查得到，没有的是 null，不拿别的天顶替', () => {
  assert.equal(planOf(3)?.plan, DAYS[3]);
  assert.equal(planOf(3)?.title, DAY_TITLES[3]);
  assert.equal(planOf(13)?.plan, PAVILION_DAYS[13]);
  assert.equal(planOf(13)?.title, PAVILION_LABELS[13].title);
  for (const day of [0, 14, 90]) assert.equal(planOf(day), null);
});

test('一章一张地图：第二章从自己的第 1 天数起；从第 1 天数起时和 latestOpenDay 一样', () => {
  assert.equal(newestDay({}, 6, 13), 6);
  assert.equal(newestDay({ 5: rec(3) }, 6, 13), 6, '第一章的成绩不算');
  assert.equal(newestDay({ 6: rec(1), 7: rec(2) }, 6, 13), 8);
  assert.equal(newestDay({ 6: rec(1), 7: rec(0), 8: rec(3) }, 6, 13), 7, '停在没过的那一天');
  assert.equal(newestDay(Object.fromEntries(daysOf(6, 13).map((d) => [d, rec(1)])), 6, 13), 13);
  for (const days of [{}, { 1: rec(1) }, { 1: rec(1), 2: rec(0), 3: rec(3) }, Object.fromEntries(daysOf(1, 5).map((d) => [d, rec(2)]))]) {
    assert.equal(newestDay(days, 1, LAST_DAY), latestOpenDay(days, LAST_DAY));
  }
});

test('营业时放哪一首：第一章照旧，第二章河边的，最后一天船灯的', () => {
  for (const day of daysOf(1, 5)) assert.equal(dayMusic(day), 'business');
  for (const day of daysOf(6, 12)) assert.equal(dayMusic(day), 'riverside');
  assert.equal(dayMusic(13), 'lanterns');
});
