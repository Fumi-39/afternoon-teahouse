import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

const KB = 1000;
const MB = 1000 * KB;
const TOTAL_LIMIT = 15 * MB;
const PRECACHE_LIMIT = 3 * MB;
const dist = join(import.meta.dirname, '..', 'dist');

function checkSize() {
  const worker = readFileSync(join(dist, 'sw.js'), 'utf8');
  const manifest = worker.match(/^const PRECACHE_FILES = (\[.*\]);\r?$/m);
  if (!manifest) throw new Error('dist/sw.js 缺少预缓存清单');
  const precache = new Set(JSON.parse(manifest[1]));

  const files = readdirSync(dist, { recursive: true, withFileTypes: true })
    .filter(entry => entry.isFile())
    .map(entry => {
      const path = join(entry.parentPath, entry.name);
      const name = relative(dist, path).split(sep).join('/');
      return { name, bytes: statSync(path).size };
    })
    .sort((a, b) => b.bytes - a.bytes || a.name.localeCompare(b.name, 'en'));

  let totalBytes = 0;
  let precacheBytes = 0;
  console.log('   大小 (KB)  预缓存  文件');
  for (const { name, bytes } of files) {
    totalBytes += bytes;
    const cached = precache.delete(name);
    if (cached) precacheBytes += bytes;
    const size = (bytes / KB).toFixed(2).padStart(12);
    console.log(`${size}    ${cached ? '是' : '否'}    ${name}`);
  }
  if (precache.size) {
    throw new Error(`预缓存清单中的文件在 dist/ 中不存在：${[...precache].join('、')}`);
  }

  console.log(`dist/ 总计：${totalBytes} B / ${TOTAL_LIMIT / MB} MB`);
  console.log(`预缓存总计：${precacheBytes} B / ${PRECACHE_LIMIT / MB} MB`);
  if (totalBytes > TOTAL_LIMIT || precacheBytes > PRECACHE_LIMIT) {
    throw new Error('构建产物超过体积上限');
  }
}

try {
  checkSize();
} catch (error) {
  console.error(`体积检查失败：${error.message}`);
  process.exitCode = 1;
}
