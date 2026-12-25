import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const project = fileURLToPath(new URL('../../', import.meta.url));

function run(...args: string[]) {
  const result = spawnSync(process.execPath, args, { cwd: project, encoding: 'utf8', windowsHide: true });
  assert.ifError(result.error);
  assert.equal(result.status, 0, result.stdout + result.stderr);
  return result.stdout;
}

test('真实 Vite 构建把后台小音乐独立输出，普通素材和小图标沿用原规则', (t) => {
  const fixture = mkdtempSync(join(process.env.TEAHOUSE_C2B_FIXTURES ?? tmpdir(), 'teahouse-c2b-vite-'));
  t.after(() => rmSync(fixture, { recursive: true, force: true }));
  const assets = join(fixture, 'src', 'assets');
  const music = join(assets, 'later', 'music');
  mkdirSync(music, { recursive: true });
  mkdirSync(join(fixture, 'public'));
  writeFileSync(join(fixture, 'public', 'manifest.webmanifest'), '{}');
  writeFileSync(join(fixture, 'index.html'), [
    '<!doctype html><title>后台音乐走查</title>',
    '<script>window.firstPlay = /*__FIRST_PLAY__*/null;</script>',
    '<script type="module" src="/src/main.ts"></script>',
  ].join('\n'));
  writeFileSync(join(fixture, 'src', 'main.ts'), [
    "import song from './assets/later/music/biz_a.mp3';",
    "import picture from './assets/picture.png';",
    "import icon from './assets/icon.png';",
    "document.title = [song, picture, icon].join(' ');",
  ].join('\n'));
  // 假素材只验证构建与缓存，不经解码。相同的 PNG 后缀覆盖内联阈值的两侧。
  const song = Buffer.from('ID3-c2b');
  const picture = Buffer.alloc(5000, 42);
  const icon = Buffer.from('c2b-icon');
  writeFileSync(join(music, 'biz_a.mp3'), song);
  writeFileSync(join(assets, 'picture.png'), picture);
  writeFileSync(join(assets, 'icon.png'), icon);

  run(join(project, 'node_modules', 'vite', 'bin', 'vite.js'), 'build', fixture,
    '--config', join(project, 'vite.config.ts'), '--configLoader', 'native');
  const generated = run(join(project, 'tools', 'generate-sw.mjs'), '--root', fixture);
  const sizes = run(join(project, 'tools', 'check-size.mjs'), '--root', fixture);

  const dist = join(fixture, 'dist');
  const [songFile, ...otherSongs] = readdirSync(join(dist, 'assets', 'later'));
  assert.match(songFile, /^biz_a-[A-Za-z0-9_-]+\.mp3$/);
  assert.deepEqual(otherSongs, []);
  const songPath = 'assets/later/' + songFile;
  assert.deepEqual(readFileSync(join(dist, songPath)), song);

  const assetFiles = readdirSync(join(dist, 'assets'));
  const pictureFile = assetFiles.find(file => /^picture-[A-Za-z0-9_-]+\.png$/.test(file));
  const entryFile = assetFiles.find(file => /^index-[A-Za-z0-9_-]+\.js$/.test(file));
  assert.ok(pictureFile && entryFile);
  assert.ok(!assetFiles.some(file => file.startsWith('icon-')));
  const entry = readFileSync(join(dist, 'assets', entryFile), 'utf8');
  assert.ok(entry.includes(songPath));
  assert.ok(entry.includes('data:image/png;base64,' + icon.toString('base64')));

  const worker = readFileSync(join(dist, 'sw.js'), 'utf8');
  const match = /^const PRECACHE_FILES = (\[.*\]);\r?$/m.exec(worker);
  assert.ok(match);
  const precache = JSON.parse(match[1]) as [string, string, boolean][];
  const songEntry = precache.find(([path]) => path === songPath);
  assert.deepEqual(songEntry, [songPath, createHash('sha256').update(song).digest('base64'), true]);
  const firstPlay = JSON.stringify({ files: [['assets/' + pictureFile, picture.length]] });
  assert.ok(readFileSync(join(dist, 'index.html'), 'utf8').includes(firstPlay));

  t.diagnostic(generated.trim());
  t.diagnostic('音乐预缓存条目 ' + JSON.stringify(songEntry));
  t.diagnostic('首次可玩清单 ' + firstPlay);
  t.diagnostic(sizes.split(/\r?\n/).filter(line => /^(游戏总计|第一次能玩的下载量)/.test(line)).join('\n'));
});

test('第二章的图、插图、音乐：正式版、试玩版都带着，都在后台下，不进第一次的下载；一模一样的两张只打包一份', (t) => {
  const fixture = mkdtempSync(join(process.env.TEAHOUSE_C2B_FIXTURES ?? tmpdir(), 'teahouse-ch2-vite-'));
  t.after(() => rmSync(fixture, { recursive: true, force: true }));
  const later = join(fixture, 'src', 'assets', 'later');
  for (const folder of ['story', 'ch2/story', 'ch2/music']) mkdirSync(join(later, folder), { recursive: true });
  mkdirSync(join(fixture, 'public'));
  writeFileSync(join(later, 'story', 'scene.webp'), 'ch1-story');
  writeFileSync(join(later, 'ch2', 'river.webp'), 'ch2-image');
  // 内容一样的两张，Vite 只打包一份，放哪边看文件名的先后（这里是第一次要用的那边）。真的素材里不许有这样的两份，见 sameAsset.test.ts
  mkdirSync(join(fixture, 'src', 'assets', 'day'));
  writeFileSync(join(fixture, 'src', 'assets', 'day', 'bowl.webp'), 'same-bowl'.repeat(1000));
  writeFileSync(join(later, 'ch2', 'bowl_again.webp'), 'same-bowl'.repeat(1000));
  writeFileSync(join(later, 'ch2', 'story', 'c2_bridge.webp'), 'ch2-story');
  writeFileSync(join(later, 'ch2', 'music', 'river_a.mp3'), 'ch2-music');
  // 试玩版的首页要改这几处（vite.config.ts 的 trialPage）
  writeFileSync(join(fixture, 'index.html'), [
    '<!doctype html><html><head>',
    '<title>午后茶馆</title>',
    '<meta name="apple-mobile-web-app-title" content="午后茶馆">',
    '<link rel="manifest" href="/manifest.webmanifest">',
    '<link rel="apple-touch-icon" href="/icons/icon-180.png">',
    '<link rel="icon" href="/icons/icon-192.png">',
    '</head><body><script type="module" src="/src/main.ts"></script></body></html>',
  ].join('\n'));
  writeFileSync(join(fixture, 'public', 'manifest.webmanifest'), '{}');
  mkdirSync(join(fixture, 'public', 'icons'));
  for (const size of [180, 192]) writeFileSync(join(fixture, 'public', 'icons', `icon-${size}.png`), 'icon');
  // 和真的一样的几个 glob（src/game/images.ts、sound.ts）
  const glob = (pattern: string) => `import.meta.glob('./assets/${pattern}', { eager: true, query: '?url', import: 'default' })`;
  writeFileSync(join(fixture, 'src', 'main.ts'), [
    `const all = { ...${glob('day/*.webp')}, ...${glob('later/story/*.webp')}, ...${glob('later/ch2/*.webp')},`,
    `  ...${glob('later/ch2/story/c2_*.webp')}, ...${glob('later/ch2/music/*.mp3')} };`,
    'document.title = JSON.stringify(all);',
  ].join('\n'));

  const built = (mode: string) => {
    run(join(project, 'node_modules', 'vite', 'bin', 'vite.js'), 'build', fixture, '--mode', mode, '--outDir', `dist-${mode}`,
      '--config', join(project, 'vite.config.ts'), '--configLoader', 'native');
    const names = readdirSync(join(fixture, `dist-${mode}`, 'assets'), { recursive: true, encoding: 'utf8' })
      .map((name) => name.replaceAll('\\', '/').replace(/-[A-Za-z0-9_-]{8}(?=\.\w+$)/, ''));
    return names.filter((name) => /\.(webp|mp3)$/.test(name)).sort();
  };
  for (const mode of ['release', 'trial']) {
    const files = built(mode);
    const bowl = files.filter((name) => /bowl/.test(name));
    assert.equal(bowl.length, 1, mode);
    assert.ok(!bowl[0].startsWith('later/'), `${mode}：${bowl[0]} 第一次就要用，不能算后台的`);
    assert.deepEqual(files.filter((name) => !bowl.includes(name)), ['later/c2_bridge.webp', 'later/river.webp', 'later/river_a.mp3', 'later/scene.webp'], mode);
  }
});
