// 给 Fumi 复制 Suno 提示词的一页（trial-pages/music/）：和 MUSIC_PROMPTS.md 里的原稿一字不差，不用外面的文件，也不碰游戏的存档。
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';

const at = (path: string) => new URL(`../../${path}`, import.meta.url);
const read = (path: string) => readFileSync(at(path), 'utf8');
const page = read('trial-pages/music/index.html');
const source = read('MUSIC_PROMPTS.md');
/** 原稿里 ``` 围起来的英文段，按先后：不要的东西、第一章四首、第二章三首 */
const asked = [...source.matchAll(/^```\n([\s\S]*?)\n```$/gm)].map((m) => m[1]);
const shown = [...page.matchAll(/<pre class="text"[^>]*>([\s\S]*?)<\/pre>/g)].map((m) => m[1]);
const byId = (id: string) => page.match(new RegExp(`<pre class="text[^"]*" id="${id}">([^<]*)</pre>`))?.[1];

test('页面上的每一段和原稿一字不差，一段不多、一段不少', () => {
  assert.equal(asked.length, 8);
  assert.deepEqual([...shown].sort(), [...asked].sort());
  assert.equal(byId('exclude'), asked[0]);
});

test('第二章三首：歌名和风格配得上，没有放错', () => {
  for (const n of [4, 5, 6]) {
    const part = source.split(`### M${n}`)[1].split('\n### ')[0];
    assert.ok(part.includes(`Title：\`${byId(`t${n}`)}\``), `M${n} 的歌名`);
    assert.ok(part.includes(`\`\`\`\n${byId(`s${n}`)}\n\`\`\``), `M${n} 的风格`);
  }
});

test('每个复制按钮都指着一段真的有的字；脚本没写坏', () => {
  const targets = [...page.matchAll(/data-copy="([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(targets, ['exclude', 't4', 's4', 't5', 's5', 't6', 's6']);
  for (const id of targets) assert.ok(byId(id), id);
  assert.doesNotThrow(() => new Function(page.match(/<script>([\s\S]*)<\/script>/)?.[1] ?? '('));
});

test('不用外面的文件，不碰存档；文件夹里只有这一页（整个会上线）', () => {
  assert.ok(!/https?:|["'(]\/\/|localStorage/.test(page));
  assert.deepEqual(readdirSync(at('trial-pages/music/')), ['index.html']);
});
