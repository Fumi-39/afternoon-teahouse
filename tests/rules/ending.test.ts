// 章末剧情（src/data/ending.ts）守规矩：每句不超过 24 个字、说话的人只有小满、外婆、旁白，
// 旁白最多 3 句，一共 10～16 句；插图 3～4 张，图都在（缺了图，剧情里会换成茶馆门脸，看不出是哪一页）。
// 打完哪一天看结尾：那一天要有（小克 2026-12-21，第 5 天）
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { ENDING_AFTER_DAY } from '../../src/data/ending.ts';
import { DAYS, LAST_DAY } from '../../src/data/days.ts';

const storyPath = (key: string) => new URL(`../../src/assets/later/story/${key.replace(/^story_/, '')}.webp`, import.meta.url);

// 下面的测试按每一段结尾各跑一遍，结尾被拿掉时一条都不跑（v0.4.0 复查时发现），所以单独管一下：
// 这一章的最后一天打完要有结尾（CLAUDE.md 3.6：第 5 天结尾有一段剧情）
test(`这一章最后一天（第 ${LAST_DAY} 天）打完有结尾剧情`, () => {
  assert.ok(ENDING_AFTER_DAY[LAST_DAY], `第 ${LAST_DAY} 天打完没有结尾`);
});

for (const e of Object.values(ENDING_AFTER_DAY)) {
  test(`${e.chapter}的结尾：每句不超过 24 个字，说话的人对，旁白不超过 3 句，一共 10～16 句`, () => {
    const lines = e.pages.flatMap((p) => p.lines);
    assert.ok(lines.length >= 10 && lines.length <= 16, `一共 ${lines.length} 句`);
    for (const l of lines) {
      assert.ok(['小满', '外婆', '旁白'].includes(l.who), `说话的人「${l.who}」`);
      assert.ok([...l.text].length <= 24, `「${l.text}」超过 24 个字`);
      assert.ok(l.text.length > 0);
    }
    assert.ok(lines.filter((l) => l.who === '旁白').length <= 3);
    for (const p of e.pages) assert.ok(p.lines.length > 0, `${p.image} 这一页没有话`);
  });

  test(`${e.chapter}的结尾：插图 3～4 张，名字以 story_ 开头，图都在`, () => {
    assert.ok(e.pages.length >= 3 && e.pages.length <= 4);
    for (const p of e.pages) assert.ok(p.image.startsWith('story_'), p.image);
    const missing = e.pages.map((p) => p.image).filter((k) => !existsSync(storyPath(k)));
    assert.deepEqual(missing, []);
  });

  test(`${e.chapter}的结尾：打完第 ${e.afterDay} 天看，那一天有`, () => {
    assert.ok(DAYS[e.afterDay], `没有第 ${e.afterDay} 天`);
  });
}
