import { spawnSync } from 'node:child_process';
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const projectRoot = fileURLToPath(new URL('../', import.meta.url));
const dist = join(projectRoot, 'dist');
const entries = await readdir(dist, { recursive: true, withFileTypes: true });
const files = entries
  .filter((entry) => entry.isFile())
  .map((entry) => relative(dist, join(entry.parentPath, entry.name)).split(sep).join('/'))
  .filter((file) => file !== 'sw.js' && (
    file === 'index.html' || file === 'manifest.webmanifest' ||
    file.startsWith('icons/') || /\.(?:[cm]?js|css)$/i.test(file)
  ))
  .sort();

for (const file of ['index.html', 'manifest.webmanifest']) {
  if (!files.includes(file)) throw new Error(`缺少预缓存文件 dist/${file}`);
}

const git = spawnSync('git', ['rev-parse', '--short', 'HEAD'], {
  cwd: projectRoot,
  encoding: 'utf8',
  windowsHide: true,
});
const timestamp = new Date().toISOString();
const version = git.status === 0 ? `${timestamp}-${git.stdout.trim()}` : timestamp;
const template = await readFile(new URL('./sw-template.js', import.meta.url), 'utf8');
// 体积脚本从成品读取这一行 JSON，与安装时使用完全相同的清单。
const header = `const CACHE_NAME = ${JSON.stringify('teahouse-' + version)};
const PRECACHE_FILES = ${JSON.stringify(files)};
`;
await writeFile(join(dist, 'sw.js'), header + template);
console.log(`已生成 dist/sw.js，版本 ${version}，预缓存 ${files.length} 个文件。`);
