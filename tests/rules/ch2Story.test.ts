// 第二章开门前的小对话（src/data/ch2/story.ts）、阿舟在埠头边喊的话（src/data/ch2/lines.ts）：
// 每天都有、不超过画面放得下的字数、说话的人对得上那一天。整幅插图的几段剧情在 ch2Stories.test.ts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { AZHOU_LINES } from '../../src/data/ch2/lines.ts';
import { AZHOU_FROM, PAVILION_DAYS } from '../../src/data/ch2/pavilionDays.ts';
import { CH2_STORY } from '../../src/data/ch2/story.ts';
import { STORY } from '../../src/data/lines.ts';
import type { CustomerKind } from '../../src/game/rules/types.ts';

const length = (s: string) => [...s].length;

test('八天都有小对话，不多不少；和第一章的天不重', () => {
  assert.deepEqual(Object.keys(CH2_STORY), Object.keys(PAVILION_DAYS));
  // DayScene 先查第一章的 STORY，再查这里：同一天两边都写了，这里的就看不到
  for (const day of Object.keys(CH2_STORY)) assert.equal(STORY[Number(day)], undefined);
});

for (const [day, lines] of Object.entries(CH2_STORY)) {
  test(`内部编号 ${day} 的小对话：4～7 句，每句不超过 24 个字，不带空格、换行和数字`, () => {
    assert.ok(lines.length >= 4 && lines.length <= 7, `${lines.length} 句`);
    for (const { text } of lines) {
      assert.ok(length(text) > 0 && length(text) <= 24, `「${text}」${length(text)} 个字`);
      // 数字会把内部编号漏出来；半角标点看着不整齐
      assert.doesNotMatch(text, /[\s\d,.!?:;]/, text);
    }
    // 最后一句说完就开门
    assert.ok(/[！？。]$/.test(lines.at(-1)!.text));
  });
}

test('来喝茶吃点心的人（奶奶、大叔、学生妹妹、画画姑娘）在对话里说了话，这一天就真的会来', () => {
  const guest: Record<string, CustomerKind> = { 奶奶: 'grandma', 挑担大叔: 'porter', 学生妹妹: 'student', 画画姑娘: 'painter' };
  for (const [day, lines] of Object.entries(CH2_STORY)) {
    const plan = PAVILION_DAYS[Number(day)];
    for (const { who } of lines) if (guest[who]) assert.ok(plan.customers.some((c) => c.kind === guest[who]), `${day} 没有${who}`);
  }
  // 第 3 天对话里大叔说「来两碗热的」：头一位客人就是他，要两碗姜枣茶
  const first = PAVILION_DAYS[8].customers[0];
  assert.equal(first.kind, 'porter');
  assert.deepEqual(first.order, ['gingerTea', 'gingerTea']);
});

test('后四天对话里说好的事，这一天真的是那样', () => {
  const says = (day: number, words: string) => CH2_STORY[day].some((l) => l.text.includes(words));
  // 第 5 天「看不清的，等近了听他喊」：每一趟都有一块牌先空着，别的天没有
  assert.ok(says(10, '等近了听他喊'));
  for (const plan of Object.values(PAVILION_DAYS)) {
    for (const trip of plan.boats!.trips) assert.equal(trip.fog !== undefined, plan.day === 10, `内部编号 ${plan.day}`);
  }
  // 第 6 天：画画姑娘头一位就来
  assert.equal(PAVILION_DAYS[11].customers[0].kind, 'painter');
  // 第 7 天「今天船也多，来四趟」
  assert.ok(says(12, '来四趟'));
  assert.equal(PAVILION_DAYS[12].boats!.trips.length, 4);
  // 第 8 天「等他来」：船伯是最后一位，要的是姜枣茶
  assert.ok(says(13, '等他来'));
  const last = PAVILION_DAYS[13].customers.at(-1)!;
  assert.equal(last.kind, 'boatman');
  assert.ok(last.order.every((item) => item === 'gingerTea'));
});

test('铃是谁的，第 7 天小满才猜到：以前几天没有哪一句同时说到铃和小船娃', () => {
  for (const day of [6, 7, 8, 9, 10, 11]) assert.ok(CH2_STORY[day].every((l) => !(l.text.includes('铃') && l.text.includes('船娃'))));
  assert.ok(CH2_STORY[12].some((l) => l.who === '小满' && l.text.includes('猜到是谁的')));
});

test('阿舟第 2 天才来：第 1 天的小对话里没有他', () => {
  for (const [day, lines] of Object.entries(CH2_STORY)) {
    if (Number(day) < AZHOU_FROM) assert.ok(lines.every((l) => l.who !== '阿舟' && !l.text.includes('阿舟')));
  }
  assert.ok(CH2_STORY[AZHOU_FROM].some((l) => l.who === '阿舟' && l.text.includes('我叫阿舟')));
});

test('阿舟喊的话：每种情况都有，每句不超过 7 个字，没有重复的', () => {
  const all: string[] = [];
  for (const [when, list] of Object.entries(AZHOU_LINES)) {
    assert.ok(list.length >= 1, `${when} 没有话`);
    for (const s of list) assert.ok(length(s) > 0 && length(s) <= 7, `「${s}」${length(s)} 个字`);
    all.push(...list);
  }
  assert.equal(new Set(all).size, all.length);
  // 第 8 天顶替的那几句：天已经黑了，不能再说「晚上见」
  assert.ok(AZHOU_LINES.leaveGrandpa.some((s) => s.includes('晚上见')));
  for (const s of [...AZHOU_LINES.nightGrandpa, ...AZHOU_LINES.nightLeave]) assert.doesNotMatch(s, /晚上见/);
});
