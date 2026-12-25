// 第一次就要用的素材，和放在后台下的（later/）不能有内容一模一样的两份：Vite 只打包一份，放在哪边看文件名的先后，
// 碰巧留下 later/ 那份的话，加载画面就不会先下它（vite.config.ts 的 assetFileNames 每次只拿得到一个名字，分不出来）
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

test('第一次就要用的素材，和后台下的没有一模一样的两份', () => {
  const root = fileURLToPath(new URL('../../src/assets/', import.meta.url));
  const files = readdirSync(root, { recursive: true, encoding: 'utf8' }).map((f) => f.replaceAll('\\', '/')).filter((f) => /\.(webp|png|mp3)$/.test(f));
  const now = new Map<string, string>();
  const sum = (f: string) => createHash('sha256').update(readFileSync(root + f)).digest('hex');
  for (const f of files) if (!f.startsWith('later/')) now.set(sum(f), f);
  assert.ok(now.size > 50, `只找到 ${now.size} 个第一次要用的素材`);
  assert.deepEqual(files.filter((f) => f.startsWith('later/') && now.has(sum(f))).map((f) => `${f} 和 ${now.get(sum(f))} 一模一样`), []);
});