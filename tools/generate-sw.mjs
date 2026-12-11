import { createHash } from 'node:crypto';
import { statSync } from 'node:fs';
import { readdir, readFile, stat, writeFile } from 'node:fs/promises';
import { join, relative, resolve, sep } from 'node:path';
import { parseArgs } from 'node:util';

const { values: { root } } = parseArgs({ options: { root: { type: 'string' } } });
const projectRoot = root === undefined ? resolve(import.meta.dirname, '..') : resolve(root);
const dist = join(projectRoot, 'dist');
const laterPrefix = 'assets/later/';
if (statSync(join(projectRoot, 'public', 'assets'), { throwIfNoEntry: false })?.isDirectory()) {
  throw new Error('请将 public/assets/ 目录改名或移走，dist/assets/ 只放 Vite 生成的带 hash 的文件');
}
const entries = await readdir(dist, { recursive: true, withFileTypes: true });
const files = entries
  .filter((entry) => entry.isFile())
  .map((entry) => relative(dist, join(entry.parentPath, entry.name)).split(sep).join('/'))
  // 路径里任何一段以点开头都不收（.nojekyll、.vite/manifest.json 这类）：部署时隐藏文件和隐藏文件夹不会上传，
  // 收进清单的话线上是 404，每个玩家的安装都会一直失败。check-size.mjs 用的是同一条规则。
  .filter((file) => file !== 'sw.js' && !file.startsWith('samples/') && !/(^|\/)\./.test(file))
  .sort();

for (const file of files) {
  if (!/^[A-Za-z0-9._/-]+$/.test(file)) {
    throw new Error(`预缓存文件路径不合规：dist/${file}，请改名，只使用英文字母、数字、点、下划线和短横线`);
  }
}
for (const file of ['index.html', 'manifest.webmanifest']) {
  if (!files.includes(file)) throw new Error(`缺少预缓存文件 dist/${file}`);
}

const indexPath = join(dist, 'index.html');
const html = await readFile(indexPath, 'utf8');
const placeholder = '/*__FIRST_PLAY__*/null';
const sections = html.split(placeholder);
if (sections.length !== 2) {
  throw new Error(`dist/index.html 中的占位符 ${placeholder} 必须正好出现一次，实际出现 ${sections.length - 1} 次`);
}

// 页面直接引用的文件已经由浏览器下载，清单只列加载器接下来要下载的部分。
function pageReferences(path) {
  // 匹配完整路径，避免把封面图的缩略图或其他后缀相似的文件也排除掉。
  const escaped = path.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(?:^|[/\\s"'\`=(,])${escaped}(?=$|[\\s"'\`?#),<>])`).test(html);
}

const firstPlayPaths = files.filter((file) => {
  if (!file.startsWith('assets/') || file.startsWith(laterPrefix)) return false;
  return !pageReferences(file);
});
const firstPlayFiles = await Promise.all(firstPlayPaths.map(async (file) => [
  file, (await stat(join(dist, file))).size,
]));
firstPlayFiles.sort((a, b) => b[1] - a[1]);
const manifest = JSON.stringify({ files: firstPlayFiles });
await writeFile(indexPath, sections[0] + manifest + sections[1]);

// 首页也按最终交给浏览器的内容计算摘要，包含刚写入的首次加载清单。
const precacheFiles = [];
for (const file of files) {
  const content = await readFile(join(dist, file));
  precacheFiles.push([file, createHash('sha256').update(content).digest('base64'), file.startsWith(laterPrefix)]);
}
const precacheJSON = JSON.stringify(precacheFiles);
const template = await readFile(new URL('./sw-template.js', import.meta.url), 'utf8');
const version = createHash('sha256').update(precacheJSON + '\n' + template).digest('hex').slice(0, 16);
// 体积脚本从成品读取这一行 JSON，与安装时使用完全相同的清单。
const header = `const CACHE_NAME = ${JSON.stringify('teahouse-' + version)};
const PRECACHE_FILES = ${precacheJSON};
`;
await writeFile(join(dist, 'sw.js'), header + template);
const firstPlayBytes = firstPlayFiles.reduce((sum, [, bytes]) => sum + bytes, 0);
console.log(`已生成 dist/sw.js，版本 ${version}，预缓存 ${files.length} 个文件，第一次能玩的清单 ${firstPlayFiles.length} 个文件，共 ${firstPlayBytes} 字节。`);
