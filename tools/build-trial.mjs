// 打包给 Fumi 先试的试玩版：和正式版一模一样的整个游戏，只是存档分开、没有离线缓存、标题上写着试玩第几版
// （放在正式网站的 samples/ch2/ 下面，网址里的路径两种都一样：/afternoon-teahouse/samples/ch2/）。
//
// 用法：node tools/build-trial.mjs                     给 Fumi 玩的（没有调试开关），打到 dist/samples/ch2/
//       node tools/build-trial.mjs --mode trial-debug  自动测试用（?debug=1 能用），打到 dist-trial-debug/samples/ch2/
// 平常用 npm run build:trial、npm run build:trial-debug（先查类型、打完顺便报多大）。
//
// 上线时要排在 npm run build:release 后面：那一步会先清空 dist/。这里只清、只写 samples/ch2/，不碰 dist/ 里别的东西。
// 没有离线缓存（不生成 sw.js）；图标用正式网站的。首页的改动在 vite.config.ts 的 trialPage()。
// 首次下载清单和 tools/generate-sw.mjs 是同一条规则：assets/ 里首页没直接引用的都算，assets/later/ 的不算。
import { existsSync } from 'node:fs';
import { cp, mkdir, readdir, readFile, stat, writeFile } from 'node:fs/promises';
import { join, relative, resolve, sep } from 'node:path';
import { parseArgs } from 'node:util';
import { build } from 'vite';

const PLACEHOLDER = '/*__FIRST_PLAY__*/null';
const { values: { mode } } = parseArgs({ options: { mode: { type: 'string', default: 'trial' } } });
if (mode !== 'trial' && mode !== 'trial-debug') throw new Error(`--mode 只能是 trial 或 trial-debug，现在是 ${mode}`);

const root = resolve(import.meta.dirname, '..');
const site = join(root, mode === 'trial' ? 'dist' : 'dist-trial-debug');
const out = join(site, 'samples', 'ch2');

await build({ root, configFile: join(root, 'vite.config.ts'), mode, build: { outDir: out, emptyOutDir: true } });

const entries = await readdir(out, { recursive: true, withFileTypes: true });
const files = entries
  .filter((entry) => entry.isFile())
  .map((entry) => relative(out, join(entry.parentPath, entry.name)).split(sep).join('/'))
  .sort();
// 试玩版里只该有首页和 assets/。多出别的（离线缓存、样张页、图标、清单）多半是 public/ 又混进来了
const extra = files.filter((file) => file !== 'index.html' && !/^assets\/[A-Za-z0-9._/-]+$/.test(file));
if (extra.length) throw new Error(`试玩版里不该有这些文件：${extra.join('、')}`);

// 给 Fumi 挑图的对照页（tools/ch2_pick_page.py 生成）：单独的一页，游戏不碰它，所以不进下面的首次下载清单
await cp(join(root, 'trial-pages', 'pick'), join(out, 'pick'), { recursive: true });
// 给 Fumi 复制 Suno 提示词的一页，也是单独的
await cp(join(root, 'trial-pages', 'music'), join(out, 'music'), { recursive: true });

const indexPath = join(out, 'index.html');
const html = await readFile(indexPath, 'utf8');
const sections = html.split(PLACEHOLDER);
if (sections.length !== 2) throw new Error(`首页里的占位符 ${PLACEHOLDER} 应该正好有一处，实际 ${sections.length - 1} 处`);

/** 首页自己引用了的文件（入口脚本、加载画面的图）浏览器已经在下，不用再列进清单 */
function pageReferences(path) {
  const escaped = path.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(?:^|[/\\s"'\`=(,])${escaped}(?=$|[\\s"'\`?#),<>])`).test(html);
}
const firstPlay = await Promise.all(
  files
    .filter((file) => file.startsWith('assets/') && !file.startsWith('assets/later/') && !pageReferences(file))
    .map(async (file) => [file, (await stat(join(out, file))).size]),
);
firstPlay.sort((a, b) => b[1] - a[1]);
await writeFile(indexPath, sections[0] + JSON.stringify({ files: firstPlay }) + sections[1]);

if (mode === 'trial-debug') {
  // tools/serve-dist.mjs 要文件夹最上层有一个 index.html 才肯开；直接打开最上层也转到试玩页（网址后面的参数一起带过去）
  await mkdir(site, { recursive: true });
  await writeFile(join(site, 'index.html'), `<!DOCTYPE html>
<html lang="zh-CN"><head><meta charset="UTF-8"><title>转到试玩页</title></head>
<body><script>location.replace('samples/ch2/' + location.search);</script></body></html>
`);
  // 首页的图标指到正式网站的 icons/，这个文件夹里也放一份，位置和网上一样，本机打开才不会报 404
  await cp(join(root, 'public', 'icons'), join(site, 'icons'), { recursive: true });
}

const bytes = firstPlay.reduce((sum, [, size]) => sum + size, 0);
console.log(`试玩版（${mode}）打好了：${relative(root, out).split(sep).join('/')}/，共 ${files.length} 个文件；首次下载清单 ${firstPlay.length} 个文件，${bytes} 字节。`);
if (mode === 'trial' && !existsSync(join(site, 'index.html'))) {
  console.log('提醒：dist/ 里现在没有正式的游戏。要上线的话，先 npm run build:release，再打试玩版。');
}
