import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';
import { parseArgs } from 'node:util';

const KB = 1000;
const MB = 1000 * KB;
// 体积上限（Fumi 2026-12-08 定的：质量优先，总共 40MB 没问题，以后需要还可以再放宽）。
// 原来是总共 15MB、第一次能玩 3MB。「第一次能玩」留在 8MB：妈妈在大陆打开 github.io 可能比较慢，
// 第一次等太久不好；其余的素材在后台慢慢下载。
const TOTAL_LIMIT = 40 * MB;
const FIRST_PLAY_LIMIT = 8 * MB;
const PAGE_JS_LIMIT = 100 * KB;
const SITE_URL = new URL('https://fumi-39.github.io/afternoon-teahouse/');
const LATER_PREFIX = 'assets/later/';
// 样张页（samples/）只是给 Fumi 挑风格、听音乐用的，不是游戏的一部分，也不进离线缓存，
// 所以单独统计，不算进游戏的总量（小克 2026-12-07 加）
const SAMPLES_PREFIX = 'samples/';
const SAMPLES_WARN = 30 * MB;
// 第二章的试玩版也放在 samples/ 下面，由 tools/build-trial.mjs 另外打包（没有 sw.js），单独报：
//   node tools/check-size.mjs --trial                                   看 dist/samples/ch2/
//   node tools/check-size.mjs --trial --dir dist-trial-debug/samples/ch2  看别的文件夹（从项目根算起）
const TRIAL_PREFIX = 'samples/ch2/';
// 试玩版旁边那一页给 Fumi 挑图的对照页：不是游戏，单独报
const PICK_PREFIX = 'pick/';
const PICK_WARN = 20 * MB;
// 复制 Suno 提示词的一页：只有一个文件，也不是游戏
const MUSIC_PAGE = 'music/index.html';
const { values } = parseArgs({
  options: { root: { type: 'string' }, trial: { type: 'boolean' }, dir: { type: 'string' } },
});
const projectRoot = resolve(values.root ?? join(import.meta.dirname, '..'));
const dist = values.trial
  ? resolve(projectRoot, values.dir ?? join('dist', TRIAL_PREFIX))
  : resolve(projectRoot, 'dist');

function pageReferences(html, path) {
  // 与生成脚本一样，按完整路径匹配，允许站点目录前缀以及查询串。
  const escaped = path.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(?:^|[/\\s"'\`=(,])${escaped}(?=$|[\\s"'\`?#),<>])`).test(html);
}

async function checkPageResources(html, sizes) {
  const scripts = new Set();
  let base;
  function checkURL(source, script = false) {
    if (!source) return;
    const url = URL.parse(source, base ?? SITE_URL);
    if (!url || url.origin !== SITE_URL.origin) return;
    // URL 中未保留字符的百分号写法与原字符等价；转义的斜杠等分隔符保持原样。
    const pathname = url.pathname.replace(/%[\da-f]{2}/gi, encoded => {
      const char = String.fromCharCode(parseInt(encoded.slice(1), 16));
      return /[A-Za-z0-9._~-]/.test(char) ? char : encoded;
    });
    const path = pathname.slice(pathname.startsWith(SITE_URL.pathname) ? SITE_URL.pathname.length : 1);
    if (path.startsWith(LATER_PREFIX)) throw new Error(`dist/index.html 不应直接引用后台素材：${path}`);
    if (script && path.endsWith('.js') && sizes.has(path)) scripts.add(path);
  }
  function checkCSS(css) {
    // 跳过注释与普通字符串，读取内联样式真正引用的 url() 和 @import。
    const urls = /\/\*[\s\S]*?\*\/|\burl\(\s*(?:"([^"]*)"|'([^']*)'|([^\s)'"]+))\s*\)|@import\s+["']([^"']+)["']|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'/gi;
    for (const [, double, single, bare, imported] of css.matchAll(urls)) {
      checkURL(double ?? single ?? bare ?? imported);
    }
  }
  function checkSrcset(candidates = '') {
    for (const candidate of candidates.split(',')) checkURL(candidate.trim().split(/\s+/, 1)[0]);
  }
  // 游戏启用了脚本。成对读取脚本、样式和惰性片段，跳过注释与普通文字。
  const tags = /<!--[\s\S]*?-->|<(script|style|template|noscript|textarea|title)\b((?:"[^"]*"|'[^']*'|[^'">])*)>([\s\S]*?)<\/\1\s*>|<([a-z][\w:-]*)\b((?:"[^"]*"|'[^']*'|[^'">])*)>/gi;
  for (const [, container, containerAttrs, body, element, elementAttrs] of html.matchAll(tags)) {
    if (!container && !element) continue;
    const tag = (container ?? element).toLowerCase();
    const attributes = new Map();
    const pattern = /([^\s"'=<>/]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>]+)))?/g;
    for (const [, name, double, single, unquoted] of (containerAttrs ?? elementAttrs).matchAll(pattern)) {
      attributes.set(name.toLowerCase(), double ?? single ?? unquoted ?? '');
    }
    if (tag === 'base' && !base && attributes.has('href')) base = URL.parse(attributes.get('href'), SITE_URL);
    if (attributes.has('style')) checkCSS(attributes.get('style'));
    if (tag === 'style' && body) checkCSS(body);
    if (tag === 'link') {
      const rel = (attributes.get('rel') ?? '').toLowerCase().split(/\s+/);
      const preload = rel.includes('modulepreload') || rel.includes('preload');
      if (preload || rel.some(value => ['stylesheet', 'icon', 'apple-touch-icon', 'manifest', 'prefetch'].includes(value))) {
        checkURL(attributes.get('href'), preload);
      }
      if (preload) checkSrcset(attributes.get('imagesrcset'));
    }
    if (['img', 'source', 'audio', 'video', 'track', 'iframe', 'embed'].includes(tag) ||
        (tag === 'input' && attributes.get('type')?.toLowerCase() === 'image')) checkURL(attributes.get('src'));
    if (tag === 'video') checkURL(attributes.get('poster'));
    if (tag === 'object') checkURL(attributes.get('data'));
    if (tag === 'image' || tag === 'use') checkURL(attributes.get('href') ?? attributes.get('xlink:href'));
    if (tag === 'img' || tag === 'source') checkSrcset(attributes.get('srcset'));
    if (tag !== 'script') continue;
    const type = (attributes.get('type') ?? '').toLowerCase().trim();
    if (type && type !== 'module' && !/^(text|application)\/(java|ecma)script$/.test(type)) continue;
    if (attributes.has('src')) {
      checkURL(attributes.get('src'), true);
    } else if (type === 'module') {
      // 只有内联模块才需要 Vite 解析器。顶层静态导入与转发导出会立刻下载，动态导入按需下载。
      const { parseSync } = await import('vite');
      const { program } = parseSync('inline.mjs', body);
      for (const statement of program.body) {
        if (statement.source) checkURL(statement.source.value, true);
      }
    }
  }
  let bytes = 0;
  for (const path of scripts) bytes += sizes.get(path);
  if (bytes > PAGE_JS_LIMIT) {
    throw new Error(`dist/index.html 直接引用的 JS 共 ${bytes} B，超过 ${PAGE_JS_LIMIT / KB} KB：${[...scripts].join('、')}`);
  }
}

/** 文件夹里的全部文件，大的在前 */
function listFiles() {
  return readdirSync(dist, { recursive: true, withFileTypes: true })
    .filter(entry => entry.isFile())
    .map(entry => {
      const path = join(entry.parentPath, entry.name);
      const name = relative(dist, path).split(sep).join('/');
      return { name, bytes: statSync(path).size };
    })
    .sort((a, b) => b.bytes - a.bytes || a.name.localeCompare(b.name, 'en'));
}

/** precache 传 null：没有离线缓存的试玩版，不查「列没列入预缓存」和首页直接引用了多少 JS。返回清单里的文件名 */
async function checkFirstPlayManifest(files, precache) {
  const html = readFileSync(join(dist, 'index.html'), 'utf8');
  if (html.includes('/*__FIRST_PLAY__*/null')) {
    throw new Error('dist/index.html 仍有未替换的首次加载清单占位符');
  }

  // 占位符可以放在任一内联脚本里。把 JSON 字符串整体匹配，避免文件名内的括号截断清单。
  const pattern = /\{\s*"files"\s*:\s*\[(?:"(?:[^"\\]|\\.)*"|[^"{}])*\]\s*\}/g;
  const manifests = [];
  for (const [, script] of html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script\s*>/gi)) {
    manifests.push(...script.matchAll(pattern));
  }
  if (manifests.length !== 1) {
    throw new Error(`dist/index.html 应包含一份首次加载清单，实际找到 ${manifests.length} 份`);
  }

  const { files: entries } = JSON.parse(manifests[0][0]);
  const sizes = new Map(files.map(({ name, bytes }) => [name, bytes]));
  const firstPlay = new Set();
  for (const entry of entries) {
    if (!Array.isArray(entry) || entry.length !== 2 || typeof entry[0] !== 'string') {
      throw new Error(`首次加载清单中的文件条目格式错误：${JSON.stringify(entry)}`);
    }
    const [name, bytes] = entry;
    if (firstPlay.has(name)) throw new Error(`首次加载清单中的文件重复：${name}`);
    firstPlay.add(name);
    if (name.startsWith(SAMPLES_PREFIX) || name.startsWith(LATER_PREFIX)) {
      throw new Error(`首次加载清单不应包含 ${name}`);
    }
    const actualBytes = sizes.get(name);
    if (actualBytes === undefined) throw new Error(`首次加载清单中的文件不存在：${name}`);
    if (bytes !== actualBytes) {
      throw new Error(`首次加载清单字节数不符：${name}，清单 ${bytes} B，实际 ${actualBytes} B`);
    }
    if (precache && !precache.has(name)) throw new Error(`首次加载清单中的文件未列入预缓存：${name}`);
  }
  const page = html.replaceAll(manifests[0][0], 'null');
  for (const name of sizes.keys()) {
    if (name.startsWith('assets/') && !name.startsWith(LATER_PREFIX) &&
        !firstPlay.has(name) && !pageReferences(page, name)) {
      throw new Error(`文件未列入首次加载清单，首页也未引用：${name}`);
    }
  }
  if (precache) await checkPageResources(page, sizes);
  return firstPlay;
}

/** 试玩版：第一次能玩要下多少、一共多少。太大只提醒，不算失败；文件对不上（首页引用的、清单里的取不到）才算失败 */
async function checkTrial() {
  const all = listFiles();
  const pick = all.filter(({ name }) => name.startsWith(PICK_PREFIX));
  const files = all.filter(({ name }) => !name.startsWith(PICK_PREFIX) && name !== MUSIC_PAGE);
  // 对照页里只该有这一页和它的图：别的东西放进去会跟着上线到公开的网站
  const odd = pick.filter(({ name }) => name !== `${PICK_PREFIX}index.html` && !/^pick\/img\/[a-z0-9_-]+\.webp$/.test(name)).map(({ name }) => name);
  if (odd.length) throw new Error(`对照页里只该有 index.html 和 img/ 里的 .webp，多了：${odd.join('、')}`);
  const stray = files.filter(({ name }) => name !== 'index.html' && !name.startsWith('assets/')).map(({ name }) => name);
  if (stray.length) throw new Error(`试玩版里只该有 index.html 和 assets/，多了：${stray.join('、')}`);
  await checkFirstPlayManifest(files, null);
  // 首页里写到的素材（入口脚本、加载画面的图）都要在，不然打开就是 404
  const html = readFileSync(join(dist, 'index.html'), 'utf8');
  const names = new Set(files.map(({ name }) => name));
  for (const [path] of html.matchAll(/(?<![\w/-])\/afternoon-teahouse\/samples\/ch2\/[^\s"'`()<>?#]+/g)) {
    const name = path.slice('/afternoon-teahouse/samples/ch2/'.length);
    if (!names.has(name)) throw new Error(`首页引用的文件不存在：${name}`);
  }
  let first = 0;
  let later = 0;
  console.log('   大小 (KB)  第一次能玩  文件');
  for (const { name, bytes } of files) {
    const background = name.startsWith(LATER_PREFIX);
    if (background) later += bytes;
    else first += bytes;
    console.log(`${(bytes / KB).toFixed(2).padStart(12)}      ${background ? '否' : '是'}      ${name}`);
  }
  console.log(`试玩版第一次能玩的下载量：${first} B（提醒线 ${FIRST_PLAY_LIMIT / MB} MB）`);
  console.log(`试玩版后台再下的（音乐等）：${later} B`);
  console.log(`试玩版总计：${first + later} B，${files.length} 个文件（不算进正式游戏的总数）`);
  const pickBytes = pick.reduce((sum, { bytes }) => sum + bytes, 0);
  if (pick.length) console.log(`挑图的对照页 ${PICK_PREFIX}：${pickBytes} B，${pick.length} 个文件（玩游戏不会下载）`);
  if (pickBytes > PICK_WARN) console.warn(`提醒：对照页超过 ${PICK_WARN / MB} MB 了，看看是不是放进了不该放的大文件`);
  if (first > FIRST_PLAY_LIMIT) console.warn(`提醒：试玩版第一次要下的超过 ${FIRST_PLAY_LIMIT / MB} MB 了`);
}

async function checkSize() {
  const worker = readFileSync(join(dist, 'sw.js'), 'utf8');
  const manifest = worker.match(/^const PRECACHE_FILES = (\[.*\]);\r?$/m);
  if (!manifest) throw new Error('dist/sw.js 缺少预缓存清单');
  const precache = new Map();
  for (const entry of JSON.parse(manifest[1])) {
    if (!Array.isArray(entry) || entry.length !== 3 || typeof entry[0] !== 'string' ||
        typeof entry[1] !== 'string' || typeof entry[2] !== 'boolean') {
      throw new Error(`预缓存清单中的文件条目格式错误：${JSON.stringify(entry)}`);
    }
    const [name, digest, later] = entry;
    if (later !== name.startsWith(LATER_PREFIX)) throw new Error(`预缓存清单的 later 标记与路径不符：${name}`);
    if (precache.has(name)) throw new Error(`预缓存清单中的文件重复：${name}`);
    precache.set(name, digest);
  }

  const files = listFiles();

  await checkFirstPlayManifest(files, precache);

  let totalBytes = 0;
  let firstPlayBytes = 0;
  let samplesBytes = 0;
  let trialBytes = 0;
  console.log('   大小 (KB)  预缓存  第一次能玩  文件');
  for (const { name, bytes } of files) {
    const digest = precache.get(name);
    const cached = precache.delete(name);
    // 和 generate-sw.mjs 同一条规则：路径里任何一段以点开头，都算隐藏文件（部署时不会上传）。
    const hidden = /(^|\/)\./.test(name);
    if (cached) {
      if (hidden) throw new Error(`隐藏文件或隐藏文件夹里的文件不应该进预缓存清单：${name}`);
      const actualDigest = createHash('sha256').update(readFileSync(join(dist, name))).digest('base64');
      if (digest !== actualDigest) throw new Error(`预缓存 SHA-256 与 dist/ 文件内容不符：${name}`);
    } else if (name !== 'sw.js' && !name.startsWith(SAMPLES_PREFIX) && !hidden) {
      throw new Error(`dist/ 文件未列入预缓存清单：${name}`);
    }
    const firstPlay = cached && !name.startsWith(LATER_PREFIX);
    if (name.startsWith(SAMPLES_PREFIX)) {
      if (cached) throw new Error(`样张页的文件不应该进预缓存清单：${name}`);
      if (name.startsWith(TRIAL_PREFIX)) trialBytes += bytes;
      else samplesBytes += bytes;
    } else {
      totalBytes += bytes;
    }
    if (firstPlay) firstPlayBytes += bytes;
    const size = (bytes / KB).toFixed(2).padStart(12);
    console.log(`${size}    ${cached ? '是' : '否'}      ${firstPlay ? '是' : '否'}      ${name}`);
  }
  if (precache.size) {
    throw new Error(`预缓存清单中的文件在 dist/ 中不存在：${[...precache.keys()].join('、')}`);
  }

  console.log(`游戏总计（不含样张页）：${totalBytes} B / ${TOTAL_LIMIT / MB} MB`);
  console.log(`样张页 samples/：${samplesBytes} B（不计入上面的总数）`);
  if (trialBytes) console.log(`第二章试玩版 ${TRIAL_PREFIX}：${trialBytes} B（也不计入；细看用 --trial）`);
  // 样张页没有硬上限，但太大多半是误放了文件，提醒一声（不算失败）
  if (samplesBytes > SAMPLES_WARN) {
    console.warn(`提醒：样张页超过 ${SAMPLES_WARN / MB} MB 了，看看是不是放进了不该放的大文件`);
  }
  console.log(`第一次能玩的下载量：${firstPlayBytes} B / ${FIRST_PLAY_LIMIT / MB} MB`);
  if (totalBytes > TOTAL_LIMIT || firstPlayBytes > FIRST_PLAY_LIMIT) {
    throw new Error('构建产物超过体积上限');
  }
}

try {
  await (values.trial ? checkTrial() : checkSize());
} catch (error) {
  console.error(`体积检查失败：${error.message}`);
  process.exitCode = 1;
}
