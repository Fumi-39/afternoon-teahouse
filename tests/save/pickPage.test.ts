// 第二章给 Fumi 挑图的对照页（trial-pages/pick/，tools/ch2_pick_page.py 生成）：
// 红框一定要是游戏里真的在用的那张，图一张不缺，也不碰游戏的存档。
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { test } from 'node:test';

const at = (path: string) => new URL(`../../${path}`, import.meta.url);
const read = (path: string) => readFileSync(at(path), 'utf8');
const page = read('trial-pages/pick/index.html');
const picks = new Map([...read('tools/ch2_art.py').matchAll(/^ {4}"(e[23]-\d+[ab]?)": (\d+),/gm)].map((m) => [m[1], m[2]]));
const items = [...page.matchAll(/<section class="item" id="(e[23]-\d+[ab]?)" data-no="(e[23]-\d+[ab]?)" data-name="([^"]+)" data-now="(\d+)">([\s\S]*?)<\/section>/g)]
  .map(([, id, no, name, now, body]) => ({ id, no, name, now, body }));
/** 最新的一批：放在最上面 */
const NEW = ['e3-25', 'e3-60', 'e3-66'];
/** Fumi 自己换过号的：说明里不能还写「小克挑」 */
const FUMI = ['e3-25', 'e3-26', 'e3-27'];

test('红框是游戏里用的号，每样正好一个；说明里写的也是这个号', () => {
  assert.equal(items.length, page.split('<section class="item"').length - 1, '有的没认出来');
  for (const { id, no, name, now, body } of items) {
    assert.equal(id, no);
    assert.equal(now, picks.get(no), `${name}：换了 PICKS 以后要重跑 tools/ch2_pick_page.py`);
    const framed = [...body.matchAll(/<figure class="cand now"><a href="img\/(e[23]-\d+[ab]?)_(\d+)\.webp">/g)];
    assert.deepEqual(framed.map((m) => [m[1], m[2]]), [[no, now]], name);
    assert.ok(body.includes(`<strong>${FUMI.includes(no) ? 'Fumi 挑的' : '小克挑'} ${now} 号</strong>`), name);
    // 按钮的号和上面那张图是同一张
    for (const [figure] of body.matchAll(/<figure[\s\S]*?<\/figure>/g)) {
      const v = figure.match(/data-v="(\d+)"/)?.[1];
      assert.ok(figure.includes(`href="img/${no}_${v}.webp"`) && figure.includes(`src="img/${no}_${v}.webp"`), `${name} ${v} 号的图和按钮对不上`);
      assert.ok(!figure.includes('real_') || figure.includes(`src="img/real_${no}_${v}.webp"`), `${name} ${v} 号的小图不对`);
      // 放进营业画面里的那一小块也是；分几种画法摆的（页面里有 h4），每张都要有
      assert.equal(figure.includes(`src="img/scene_${no}_${v}.webp"`), body.includes('<h4>'), `${name} ${v} 号的营业画面不对`);
      assert.equal(figure.split('src="img/scene_').length - 1, body.includes('<h4>') ? 1 : 0, `${name} ${v} 号的营业画面不对`);
      // Fumi 看得到的字也是这个号
      const label = figure.match(/<button[^>]*>([\s\S]*?)<\/button>/)?.[1];
      assert.equal(label, v === now ? `${v} 号<small>现在用的</small>` : `换成 ${v} 号`, name);
    }
    for (const [, v] of body.matchAll(/没挑的 (\d+) 号/g)) assert.ok(v !== now && body.includes(`data-v="${v}"`), `${name}：没挑的写成了 ${v} 号`);
  }
});

test('分几种画法摆的：每张在自己那种的标题底下，和当初要的画法一样（ART_PROMPTS.md 写的文件名）', () => {
  const asked = [...read('ART_PROMPTS.md').matchAll(/^\*\*E2-53[甲乙丙]　(.+)\*\*\n- 文件名：`art_inbox\/e2-53_azhou_basket_v(\d+)\.png`、`_v(\d+)\.png`$/gm)].map((m) => [m[1], m[2], m[3]]);
  assert.equal(asked.length, 3);
  const body = items.find((i) => i.no === 'e2-53')?.body ?? '';
  const shown = body.split('<h4>').slice(1).map((part) => [part.split('</h4>')[0], ...[...part.matchAll(/<figure[\s\S]*?data-v="(\d+)"/g)].map((m) => m[1])]);
  assert.deepEqual(shown, asked);
  assert.equal(items.filter((i) => i.body.includes('<h4>')).length, 1, '又有别的分了组：这里也要核对');
});

test('「手机上大约这么大」的小图，现在用的那张就是游戏里的成品', () => {
  const tex = new Map([...read('tools/ch2_pick_page.py').matchAll(/Item\("(e[23]-\d+[ab]?)"[\s\S]*?\),\n(?= {4}\]| {8}Item)/g)].map(([text, no]) => [no, text.match(/tex="([a-z0-9_]+)"/)?.[1]]));
  assert.equal(tex.size, items.length);
  for (const { no, name, now } of items) {
    const real = `trial-pages/pick/img/real_${no}_${now}.webp`;
    assert.equal(existsSync(at(real)), tex.get(no) !== undefined, name);
    if (tex.get(no)) assert.deepEqual(readFileSync(at(real)), readFileSync(at(`src/assets/later/ch2/${tex.get(no)}.webp`)), `${name}：成品换过了，要重跑 tools/ch2_pick_page.py --tex`);
  }
});

test('游戏里的成品是用现在这些号做的，做好以后没被换过：只改了 PICKS、忘了重跑 tools/ch2_art.py 会查出来', () => {
  const made = JSON.parse(read('tools/ch2_made.json')) as Record<string, { from: Record<string, number>; sha: string }>;
  for (const [name, { from, sha }] of Object.entries(made)) {
    for (const [no, n] of Object.entries(from)) assert.equal(String(n), picks.get(no), `${name} 是用 ${no} 的 ${n} 号做的：换了号要重跑 tools/ch2_art.py ${name}`);
    const file = readFileSync(at(`src/assets/later/ch2/${name}.webp`));
    assert.equal(createHash('sha256').update(file).digest('hex').slice(0, 16), sha, `${name}：游戏里的图不是 tools/ch2_art.py 最后做的那张`);
  }
  // 每个号都查得到自己做出来的成品，一个不漏（地图、剧情插图、空船没有小图，只有这里查得到）
  const recorded = new Set(Object.values(made).flatMap((m) => Object.keys(m.from)));
  assert.deepEqual([...recorded].sort(), [...picks.keys()].sort());
});

test('已经定了的三位新人物，红框也是游戏里用的号', () => {
  for (const [i, no] of [[0, 'e2-41'], [1, 'e2-40'], [2, 'e2-42']] as const) {
    const framed = [...page.matchAll(new RegExp(`<figure class="cand now"><a href="img/done${i}_(\\d+)\\.webp">`, 'g'))].map((m) => m[1]);
    assert.deepEqual(framed, [picks.get(no)], no);
  }
});

test('最新重画的放在外面，后四天别的、前四天的各自收在折起来的那一段里，没有放错', () => {
  const [late, before, done] = ['late', 'before', 'done'].map((id) => page.indexOf(`<h2 id="${id}">`));
  assert.ok(late > 0 && late < before && before < done);
  // 每一段从标题到下一个标题，正好一个折起来的框，东西都在框里
  for (const [from, to] of [[late, before], [before, done]]) {
    const part = page.slice(from, to);
    assert.equal(part.split('<details>').length, 2);
    assert.ok(part.indexOf('<details>') < part.indexOf('<section') && part.lastIndexOf('</section>') < part.indexOf('</details>'));
  }
  const found: Record<string, string[]> = { 最上面: [], 后四天: [], 前四天: [] };
  for (const { no, name } of items) {
    const i = page.indexOf(`<section class="item" id="${no}"`);
    assert.ok(i < done, name);
    found[i < late ? '最上面' : i < before ? '后四天' : '前四天'].push(no);
  }
  assert.deepEqual(found['最上面'], NEW);
  assert.ok(found['后四天'].every((no) => no.startsWith('e3-')) && found['前四天'].every((no) => no.startsWith('e2-')));
  // 说了有几样，就是几样
  assert.ok(page.includes(`重新画的，一共 ${NEW.length} 样`));
  assert.ok(page.includes(`后四天的另外 ${found['后四天'].length} 样，Fumi 都定了`));
  assert.ok(page.includes(`前四天的 ${found['前四天'].length} 样，Fumi 都定了`));
});

test('目录里每一条都点得到；Suno 提示词那一页真的在', () => {
  const nav = page.match(/<nav>([\s\S]*?)<\/nav>/)?.[1] ?? '';
  const links = [...nav.matchAll(/href="([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(links, [...NEW.map((no) => `#${no}`), '#late', '#before', '#done', '../music/']);
  for (const id of links.filter((l) => l.startsWith('#'))) assert.equal(page.split(`id="${id.slice(1)}"`).length, 2, id);
  assert.ok(existsSync(at('trial-pages/music/index.html')));
});

test('八天的图一样不漏：能挑的加上已经定了的三位新人物，正好是全部', () => {
  const settled = ['e2-40', 'e2-41', 'e2-42'];
  assert.deepEqual([...items.map((i) => i.no), ...settled].sort(), [...picks.keys()].sort());
  assert.equal(new Set(items.map((i) => i.name)).size, items.length, '名字重了，Fumi 说「某某换 1 号」会分不清');
});

test('图都在，没有多余的；不用外面的文件，也不碰游戏的存档', () => {
  const used = new Set([...page.matchAll(/(?:src|href)="img\/([^"]+)"/g)].map((m) => m[1]));
  assert.deepEqual([...used].sort(), readdirSync(at('trial-pages/pick/img/')).sort());
  for (const name of used) assert.ok(statSync(at(`trial-pages/pick/img/${name}`)).size > 100, `${name} 是空的`);
  assert.deepEqual(readdirSync(at('trial-pages/pick/')).sort(), ['img', 'index.html'], '这个文件夹整个会上线，别放别的');
  assert.ok(!/https?:|["'(]\/\//.test(page), '不用外面的文件');
});

test('页面的脚本：没写坏；和游戏同一个网址，只许动自己那一个名字，不能清掉游戏的存档', () => {
  const script = page.match(/<script>([\s\S]*)<\/script>/)?.[1] ?? '';
  assert.doesNotThrow(() => new Function(script));
  assert.deepEqual([...script.matchAll(/localStorage\.(\w+)\(([^,)]*)/g)].map((m) => `${m[1]} ${m[2]}`), ['getItem KEY', 'setItem KEY']);
  // 数整页：写在按钮上、另一段脚本里的也算
  assert.equal(page.split('localStorage').length - 1, 2);
  assert.ok(script.includes("const KEY = 'ch2-pick-page-v1';"));
  assert.ok(!page.includes('teahouse-'));
});
