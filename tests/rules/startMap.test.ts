// 去地图的每一处都要写明是哪一章的地图。Phaser 的 start 不带数据时会沿用上一次的：
// 从第二章的地图回到门口，再点「继续营业」，不写就又进了第二章的地图。
// 画面的代码引不进单元测试（要用 Phaser），所以查源码：start(…)、go(…) 的括号里有 'Map' 就得有 chapter
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

/** 源码里 .start(…)、.go(…) 的括号里都写了什么（括号可以套着括号） */
function calls(source: string): string[] {
  const code = source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/.*$/gm, '$1');
  return [...code.matchAll(/\.(?:start|go)\(/g)].map((m) => {
    const from = m.index + m[0].length;
    let depth = 1;
    let i = from;
    for (; i < code.length && depth > 0; i++) depth += code[i] === '(' ? 1 : code[i] === ')' ? -1 : 0;
    return code.slice(from, i - 1);
  });
}
const toMap = (source: string) => calls(source).filter((args) => /['"`]Map['"`]/.test(args));
const noChapter = (source: string) => toMap(source).filter((args) => !/\bchapter\b/.test(args));

test('查得出漏写的', () => {
  assert.equal(noChapter(`this.scene.start('Map');`).length, 1);
  assert.equal(noChapter(`onTap: () => (fresh ? this.go('Day', { day: 1 }) : this.go('Map')),`).length, 1);
  assert.equal(noChapter(`this.scene.start(isTrial ? 'Trial' : 'Map');`).length, 1);
  assert.deepEqual(noChapter(`this.scene.start('Map', { chapter: chapterOf(this.plan.day) }); this.go('Title');`), []);
});

test('每一处去地图的都写明了第几章', () => {
  const root = fileURLToPath(new URL('../../src/', import.meta.url));
  const files = readdirSync(root, { recursive: true, encoding: 'utf8' }).filter((name) => name.endsWith('.ts'));
  const found = files.flatMap((name) => toMap(readFileSync(root + name, 'utf8')).map(() => name.replaceAll('\\', '/')));
  // 标题、剧情、营业、进第二章的那个门：一处都没查到的话，是上面的查法不管用了
  for (const name of ['scenes/TitleScene.ts', 'scenes/StoryScene.ts', 'scenes/day/DayScene.ts', 'game/enterChapter.ts']) assert.ok(found.includes(name), name);
  for (const name of files) assert.deepEqual(noChapter(readFileSync(root + name, 'utf8')), [], name);
});
