// 上线以后核对：线上的文件和这次打包出来的是不是同一份。
// 用法：npm run build:release 之后（线上用的是正式版打包，v0.5.0 起）、推送并等自动上线完成，再跑  node tools/verify-live.mjs
// 做三件事：
//   1. 线上的 sw.js 和本机 dist/sw.js 逐字节相同（不同多半是还没上线完，或者线上是别的版本）
//   2. 线上 sw.js 清单里的每个文件都取得到，SHA-256 和清单里写的一致
//      （离线缓存安装是「全有或全无」：线上少一个文件，所有人都装不上，而且页面上看不出来）
//   3. 样张页 samples/ 下面的文件（不在清单里）和本机 dist/samples/ 一致
// 只读线上公开的网页，不改任何东西。
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { parseArgs } from 'node:util';

const { values } = parseArgs({
  options: {
    site: { type: 'string', default: 'https://fumi-39.github.io/afternoon-teahouse/' },
    root: { type: 'string' },
  },
});
const site = new URL(values.site.endsWith('/') ? values.site : values.site + '/');
const dist = join(values.root ?? join(import.meta.dirname, '..'), 'dist');

const sha256 = (bytes) => createHash('sha256').update(bytes).digest('base64');

async function get(path) {
  // 路径只有字母、数字和 . _ / -（打包脚本检查过），不用再转义
  const response = await fetch(new URL(path, site), { cache: 'no-store' });
  if (response.status !== 200) throw new Error(`HTTP ${response.status}`);
  return Buffer.from(await response.arrayBuffer());
}

const problems = [];
let checked = 0;

async function compare(path, expectedHash, what) {
  try {
    const bytes = await get(path);
    checked++;
    if (sha256(bytes) !== expectedHash) problems.push(`${path}：线上的内容和${what}不一样（线上 ${bytes.length} B）`);
  } catch (error) {
    problems.push(`${path}：线上取不到（${error.message}）`);
  }
}

async function inBatches(items, size, work) {
  for (let i = 0; i < items.length; i += size) {
    await Promise.all(items.slice(i, i + size).map(work));
  }
}

try {
  const localWorker = readFileSync(join(dist, 'sw.js'));
  let liveWorker;
  try {
    liveWorker = await get('sw.js');
  } catch (error) {
    throw new Error(`线上的 sw.js 取不到（${error.message}）`);
  }
  const manifest = liveWorker.toString('utf8').match(/^const PRECACHE_FILES = (\[.*\]);\r?$/m);
  if (!manifest) throw new Error('线上的 sw.js 里没有预缓存清单（线上可能还是很旧的版本）');
  if (!liveWorker.equals(localWorker)) {
    problems.push('sw.js：线上的和本机 dist/sw.js 不一样（可能还没上线完，等一两分钟再跑；也可能本机打包以后又改过东西）');
  }

  // 清单里的文件：以线上 sw.js 自己写的哈希为准
  const precache = JSON.parse(manifest[1]);
  await inBatches(precache, 4, ([path, hash]) => compare(path, hash, '线上 sw.js 的清单'));

  // 样张页：和本机 dist/samples/ 比
  const samplesDir = join(dist, 'samples');
  let samples = [];
  try {
    samples = readdirSync(samplesDir, { recursive: true, withFileTypes: true })
      .filter((entry) => entry.isFile())
      .map((entry) => relative(dist, join(entry.parentPath, entry.name)).split(sep).join('/'));
  } catch {
    // 没有样张页就不查
  }
  await inBatches(samples, 4, (path) => compare(path, sha256(readFileSync(join(dist, path))), '本机 dist/'));

  console.log(`核对了 ${checked} 个线上文件（清单 ${precache.length} 个，样张页 ${samples.length} 个）`);
  if (problems.length) throw new Error(`有 ${problems.length} 处对不上：\n  ${problems.join('\n  ')}`);
  console.log('线上和本机打包的结果一致');
} catch (error) {
  console.error(`上线核对失败：${error.message}`);
  process.exitCode = 1;
}
