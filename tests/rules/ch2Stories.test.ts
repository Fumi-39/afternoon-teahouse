// 整幅插图的剧情（src/data/stories.ts）：第一章的结尾就是 ending.ts 那一份；第二章的三段守字数、句数、谁会说话。
// 插图在不在、说话的人有没有头像由画面那边的测试查
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GO_TO_PAVILION } from '../../src/data/ch2/map.ts';
import { PAVILION_DAYS } from '../../src/data/ch2/pavilionDays.ts';
import { DAYS } from '../../src/data/days.ts';
import { ENDING_1, endingSeenId } from '../../src/data/ending.ts';
import { STORIES, storyAfter } from '../../src/data/stories.ts';

const CH2 = Object.values(STORIES).filter((s) => s.chapter === 2);

test('第一章的结尾没有抄第二份：插图和字是同一张表，存档里记的名字也没变（妈妈已经看过了）', () => {
  const s = STORIES['ending-5'];
  assert.equal(s.pages, ENDING_1.pages);
  assert.equal(s.id, endingSeenId(ENDING_1));
  assert.equal(s.afterDay, ENDING_1.afterDay);
  assert.equal(s.music, 'title');
  assert.deepEqual(s.card, { chapter: '第一章', title: '老街小茶馆', note: ENDING_1.note, next: GO_TO_PAVILION });
});

test('每一段的名字和表里的键一样；第几天以后看，那一天真的有', () => {
  for (const [id, s] of Object.entries(STORIES)) {
    assert.equal(s.id, id);
    if (s.afterDay !== null) assert.ok((s.chapter === 1 ? DAYS : PAVILION_DAYS)[s.afterDay], id);
  }
});

test('第二章的三段：每句不超过 24 个字，一页 3～7 句，说话的人都认得，旁白一段不超过 3 句', () => {
  assert.equal(CH2.length, 3);
  for (const s of CH2) {
    for (const p of s.pages) {
      assert.match(p.image, /^story_c2_[a-z]+$/);
      assert.ok(p.lines.length >= 3 && p.lines.length <= 7, `${p.image}：${p.lines.length} 句`);
      for (const l of p.lines) {
        assert.ok(['小满', '外婆', '旁白', '船伯', '阿舟'].includes(l.who), l.who);
        assert.ok(l.text.length > 0 && [...l.text].length <= 24, `「${l.text}」${[...l.text].length} 个字`);
      }
    }
    assert.ok(s.pages.flatMap((p) => p.lines).filter((l) => l.who === '旁白').length <= 3, s.id);
  }
  // 一张图只用一次
  const images = Object.values(STORIES).flatMap((s) => s.pages.map((p) => p.image));
  assert.equal(new Set(images).size, images.length);
});

test('打完哪一天有剧情：第 5 天是纸条，最后一天是结尾；开头不跟着哪一天', () => {
  assert.equal(storyAfter(5)?.id, 'ending-5');
  assert.equal(storyAfter(10)?.id, 'c2-note');
  assert.equal(storyAfter(13)?.id, 'c2-end');
  for (const day of [1, 4, 6, 9, 11, 12]) assert.equal(storyAfter(day), null, `内部编号 ${day}`);
  assert.equal(STORIES['c2-open'].afterDay, null);
});

test('「完」的纸签只有两章的结尾出；第二章的写着下一章叫什么', () => {
  assert.deepEqual(Object.values(STORIES).filter((s) => s.card).map((s) => s.id), ['ending-5', 'c2-end']);
  assert.match(STORIES['c2-end'].card!.note, /古镇庙会/);
});

test('铃是谁的，结尾才说破：开头和纸条里没有人说出来', () => {
  const says = (id: 'c2-open' | 'c2-note' | 'c2-end') => STORIES[id].pages.flatMap((p) => p.lines).map((l) => l.text).join('');
  assert.ok(says('c2-open').includes('铜铃'));
  for (const id of ['c2-open', 'c2-note'] as const) assert.doesNotMatch(says(id), /小船娃|船伯/);
  assert.match(says('c2-end'), /小船娃/);
});
