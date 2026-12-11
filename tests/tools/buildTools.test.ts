import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, truncateSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import test, { type TestContext } from 'node:test';
import { fileURLToPath } from 'node:url';

const tools = fileURLToPath(new URL('../../tools/', import.meta.url));
const placeholder = '/*__FIRST_PLAY__*/null';
const gamePath = 'assets/game.js';
const game = '游戏代码';
const gameEntry: [string, number] = [gamePath, Buffer.byteLength(game)];
const html = [
  '<!doctype html>',
  '<script type="module" src="/afternoon-teahouse/assets/entry.js?rev=1"></script>',
  "<LINK HREF='./assets/preload.js#x' REL='modulepreload' crossorigin>",
  '<link rel="modulepreload" href="./assets/entry.js">',
  '<script>window.firstPlay = ' + placeholder + ';</script>',
].join('\n');

function put(root: string, path: string, contents: string | Buffer) {
  const file = join(root, 'dist', path);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, contents);
}

function project(t: TestContext) {
  const root = mkdtempSync(join(tmpdir(), 'teahouse-c3-tools-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  mkdirSync(join(root, 'public'));
  for (const [path, contents] of Object.entries({
    'index.html': html,
    'manifest.webmanifest': '{}',
    'assets/entry.js': 'entry',
    'assets/preload.js': 'preload',
    [gamePath]: game,
    'assets/later/extra.jpg': 'later',
    'fonts/title.woff2': 'font',
    'fonts/.hidden': 'hidden',
    '.nojekyll': '',
    'samples/demo @1.txt': 'sample',
  })) put(root, path, contents);
  return root;
}

function run(root: string, script: 'generate-sw' | 'check-size', failure?: string | RegExp) {
  const result = spawnSync(process.execPath, [join(tools, script + '.mjs'), '--root', root], {
    encoding: 'utf8', windowsHide: true,
  });
  assert.ifError(result.error);
  const output = result.stdout + result.stderr;
  if (failure === undefined) {
    assert.equal(result.status, 0, output);
  } else {
    assert.equal(result.status, 1, output);
    if (typeof failure === 'string') assert.ok(output.includes(failure), output);
    else assert.match(output, failure);
  }
  return output;
}

function worker(root: string) {
  const bytes = readFileSync(join(root, 'dist', 'sw.js'));
  const [nameLine, filesLine] = bytes.toString().split(/\r?\n/);
  const name = /^const CACHE_NAME = "(teahouse-[0-9a-f]{16})";$/.exec(nameLine);
  const files = /^const PRECACHE_FILES = (\[.*\]);$/.exec(filesLine);
  assert.ok(name && files, 'sw.js 的开头应为两行独立的缓存名和 JSON 清单');
  return { bytes, name: name[1], files: JSON.parse(files[1]) as [string, string, boolean][] };
}

function digest(contents: Buffer) {
  return createHash('sha256').update(contents).digest('base64');
}

function changeFirstPlay(root: string, files: [string, number][]) {
  const page = html.replace(placeholder, JSON.stringify({ files }));
  put(root, 'index.html', page);
  // 同步首页的预缓存哈希，让失败原因只可能来自被改动的首次清单。
  const sw = worker(root);
  const entries = sw.files.map(([path, hash, later]) => [
    path, path === 'index.html' ? digest(Buffer.from(page)) : hash, later,
  ]);
  put(root, 'sw.js', sw.bytes.toString().replace(JSON.stringify(sw.files), JSON.stringify(entries)));
}

test('相同的构建输入生成逐字节相同的 sw；所有文件按路径排序并使用最终内容的 SHA-256', (t) => {
  const root = project(t);
  run(root, 'generate-sw');
  const first = worker(root);
  const paths = [
    'assets/entry.js', gamePath, 'assets/later/extra.jpg', 'assets/preload.js',
    'fonts/title.woff2', 'index.html', 'manifest.webmanifest',
  ];
  assert.deepEqual(first.files, paths.map(path => [
    path, digest(readFileSync(join(root, 'dist', path))), path.startsWith('assets/later/'),
  ]));
  const template = readFileSync(join(tools, 'sw-template.js'), 'utf8');
  const version = createHash('sha256').update(JSON.stringify(first.files) + '\n' + template).digest('hex').slice(0, 16);
  assert.equal(first.name, 'teahouse-' + version);
  const page = readFileSync(join(root, 'dist', 'index.html'), 'utf8');
  assert.ok(page.includes(JSON.stringify({ files: [gameEntry] })));

  // 模拟 Vite 两次输出相同的原始首页，每次生成器都接手带占位符的页面。
  put(root, 'index.html', html);
  run(root, 'generate-sw');
  assert.deepEqual(worker(root).bytes, first.bytes);

  put(root, 'index.html', html);
  put(root, 'fonts/title.woff2', 'FONT');
  run(root, 'generate-sw');
  assert.notEqual(worker(root).name, first.name);
});

for (const name of ['bad@2x.png', 'bad name.png', '中文.png']) {
  test('生成器点名拒绝文件 ' + name, (t) => {
    const root = project(t);
    put(root, 'icons/' + name, '');
    const output = run(root, 'generate-sw', 'icons/' + name);
    assert.match(output, /改名|重命名/);
  });
}

test('生成器拒绝空的 public/assets/ 目录', (t) => {
  const root = project(t);
  mkdirSync(join(root, 'public', 'assets'));
  run(root, 'generate-sw', 'public/assets');
});

for (const count of [0, 2]) {
  test('首次加载占位符出现 ' + count + ' 次时生成失败', (t) => {
    const root = project(t);
    put(root, 'index.html', html.replace(placeholder, placeholder.repeat(count)));
    run(root, 'generate-sw', /占位符/);
  });
}

for (const name of ['index.html', 'manifest.webmanifest']) {
  test('缺少必需的 ' + name + ' 时生成失败', (t) => {
    const root = project(t);
    rmSync(join(root, 'dist', name));
    run(root, 'generate-sw', name);
  });
}

test('正常构建通过体积检查，样张的 30 MB 提醒使用十进制', (t) => {
  const root = project(t);
  run(root, 'generate-sw');
  const sample = join(root, 'dist/samples/demo @1.txt');
  truncateSync(sample, 30_000_000);
  assert.doesNotMatch(run(root, 'check-size'), /提醒：/);
  truncateSync(sample, 30_000_001);
  assert.match(run(root, 'check-size'), /提醒：样张页超过 30 MB/);
});

test('后台音乐进入预缓存和总量，首次可玩清单与下载量都排除音乐', (t) => {
  const root = project(t);
  const song = 'assets/later/biz_a-Ab12Cd34.mp3';
  put(root, song, Buffer.alloc(8_400_000));
  run(root, 'generate-sw');
  assert.equal(worker(root).files.find(([name]) => name === song)?.[2], true);
  const page = readFileSync(join(root, 'dist', 'index.html'), 'utf8');
  assert.ok(page.includes(JSON.stringify({ files: [gameEntry] })));
  assert.ok(!page.includes(song));
  const sizes = run(root, 'check-size');
  assert.match(sizes, /8400\.00\s+是\s+否\s+assets\/later\/biz_a-Ab12Cd34\.mp3/);
  const total = /游戏总计（不含样张页）：(\d+) B/.exec(sizes);
  const firstPlay = /第一次能玩的下载量：(\d+) B/.exec(sizes);
  assert.ok(total && firstPlay);
  assert.ok(Number(total[1]) >= 8_400_000);
  assert.ok(Number(firstPlay[1]) < 8_000_000);
});

for (const [kind, reference] of [
  ['预加载链接', '<link rel="preload" as="image" href="/afternoon-teahouse/assets/later/extra.jpg?rev=1">'],
  ['同源根路径', '<img src="/assets/later/extra.jpg">'],
  ['百分号路径', '<img src="/afternoon-teahouse/%61ssets/later/%65xtra.jpg">'],
  ['媒体文件', '<audio><source src="./assets/later/extra.jpg"></audio>'],
  ['响应式图片', '<source srcset="small.jpg 1x, ./assets/later/extra.jpg 2x">'],
  ['内联样式表', '<style>.cover { background: url("./assets/unused/../later/extra.jpg") }</style>'],
  ['样式属性', '<div style="background-image:url(assets/later/extra.jpg)"></div>'],
  ['相对基址', '<base href="./assets/later/"><img src="extra.jpg">'],
]) {
  test('首页的' + kind + '直接引用后台素材时检查报出文件名', (t) => {
    const root = project(t);
    put(root, 'index.html', html + reference);
    run(root, 'generate-sw');
    run(root, 'check-size', /index\.html.*后台素材.*assets\/later\/extra\.jpg/);
  });
}

test('HTML 与 CSS 注释、说明文字和跨站同名文件均不会触发后台素材检查', (t) => {
  const root = project(t);
  put(root, 'index.html', html + [
    '<!-- <img src="./assets/later/extra.jpg"> -->',
    '<p>例如 ./assets/later/extra.jpg </p>',
    '<a href="./assets/later/extra.jpg">试听</a>',
    '<template><img src="./assets/later/extra.jpg"></template>',
    '<noscript><img src="./assets/later/extra.jpg"></noscript>',
    '<script type="module">window.openLater = () => import("./assets/later/extra.jpg");</script>',
    '<style>/* background: url(./assets/later/extra.jpg) */</style>',
    '<script>const example = \'<img src="./assets/later/extra.jpg">\';</script>',
    '<img src="https://elsewhere.invalid/afternoon-teahouse/assets/later/extra.jpg">',
  ].join('\n'));
  run(root, 'generate-sw');
  run(root, 'check-size');
});

test('体积检查拒绝与目录不符的 later 标记', (t) => {
  const root = project(t);
  run(root, 'generate-sw');
  const sw = worker(root);
  const entries = sw.files.map(([name, hash, later]) => [name, hash, name === gamePath || later]);
  put(root, 'sw.js', sw.bytes.toString().replace(JSON.stringify(sw.files), JSON.stringify(entries)));
  run(root, 'check-size', /later 标记.*assets\/game\.js/);
});

test('首次清单为空且有未被首页引用的游戏脚本时不通过', (t) => {
  const root = project(t);
  run(root, 'generate-sw');
  changeFirstPlay(root, []);
  run(root, 'check-size', /首次加载清单.*assets\/game\.js/);
});

test('首次清单存在重复路径时不通过', (t) => {
  const root = project(t);
  run(root, 'generate-sw');
  changeFirstPlay(root, [gameEntry, gameEntry]);
  run(root, 'check-size', /重复.*assets\/game\.js/);
});

test('dist 后加的文件未列入预缓存时不通过', (t) => {
  const root = project(t);
  run(root, 'generate-sw');
  put(root, 'fonts/new.woff2', 'new');
  run(root, 'check-size', /预缓存.*fonts\/new\.woff2/);
});

test('隐藏文件夹里的文件不进预缓存清单和首次清单，体积检查也不要求它们在清单里', (t) => {
  const root = project(t);
  // 部署时隐藏文件和隐藏文件夹不会上传。收进清单的话线上是 404，每个玩家的安装都会一直失败。
  put(root, '.vite/manifest.json', '{}');
  put(root, '.well-known/assetlinks.json', '[]');
  put(root, 'fonts/.cache/deep/title.woff2', 'font');
  run(root, 'generate-sw');
  assert.deepEqual(worker(root).files.map(([path]) => path), [
    'assets/entry.js', gamePath, 'assets/later/extra.jpg', 'assets/preload.js',
    'fonts/title.woff2', 'index.html', 'manifest.webmanifest',
  ]);
  assert.ok(readFileSync(join(root, 'dist', 'index.html'), 'utf8').includes(JSON.stringify({ files: [gameEntry] })));
  run(root, 'check-size');
});

test('预缓存清单里混进隐藏文件夹里的文件时不通过', (t) => {
  const root = project(t);
  run(root, 'generate-sw');
  const hidden = '.vite/manifest.json';
  put(root, hidden, '{}');
  // 哈希是对的，所以失败原因只可能是「隐藏文件进了清单」。
  const sw = worker(root);
  const entries = [[hidden, digest(Buffer.from('{}')), false], ...sw.files];
  put(root, 'sw.js', sw.bytes.toString().replace(JSON.stringify(sw.files), JSON.stringify(entries)));
  run(root, 'check-size', /隐藏.*\.vite\/manifest\.json/);
});

test('资源大小相同而内容哈希与预缓存不同时不通过', (t) => {
  const root = project(t);
  run(root, 'generate-sw');
  put(root, 'fonts/title.woff2', 'FONT');
  run(root, 'check-size', /SHA-256.*fonts\/title\.woff2/);
});

test('首页入口与 modulepreload 的 JS 合计限额为 100 KB，重复引用只计一次', (t) => {
  const root = project(t);
  put(root, 'assets/entry.js', Buffer.alloc(60_000));
  put(root, 'assets/preload.js', Buffer.alloc(40_000));
  // 这份更大的 JS 只在加载器的清单中出现。
  put(root, gamePath, Buffer.alloc(120_000));
  run(root, 'generate-sw');
  run(root, 'check-size');

  put(root, 'index.html', html);
  put(root, 'assets/preload.js', Buffer.alloc(40_001));
  run(root, 'generate-sw');
  run(root, 'check-size', /100001 B.*100 KB/);
});

for (const [label, reference] of [
  ['完整站点网址', '<script src="https://fumi-39.github.io/afternoon-teahouse/assets/game.js?rev=1"></script>'],
  ['省略协议的网址', '<link rel="modulepreload" href="//fumi-39.github.io/afternoon-teahouse/assets/game.js">'],
  ['内联模块的静态导入', '<script type="module">import game from "./assets/game.js";</script>'],
  ['内联模块的转发导出', '<script type="module">export * from "./assets/game.js";</script>'],
]) {
  test('首页直接引用的 JS 上限计入' + label, (t) => {
    const root = project(t);
    put(root, 'index.html', html + reference);
    put(root, gamePath, Buffer.alloc(100_001));
    run(root, 'generate-sw');
    run(root, 'check-size', /100 KB.*assets\/game\.js/);
  });
}

test('跨站同名文件、普通链接、脚本注释与按需导入不计入首页直接加载的 JS', (t) => {
  const root = project(t);
  put(root, gamePath, Buffer.alloc(100_001));
  const references = [
    '<script src="https://elsewhere.invalid/afternoon-teahouse/assets/game.js"></script>',
    '<a href="./assets/game.js">源码</a>',
    '<script type="module">',
    '// import "./assets/game.js";',
    'const example = \'import "./assets/game.js";\';',
    'window.openGame = () => import("./assets/game.js");',
    '</script>',
  ];
  put(root, 'index.html', html + references.join('\n'));
  run(root, 'generate-sw');
  run(root, 'check-size');
});
