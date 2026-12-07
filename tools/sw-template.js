/* CACHE_NAME 和 PRECACHE_FILES 由构建脚本写在文件开头。 */
const scope = self.registration.scope;
const indexURL = new URL('index.html', scope).href;
const assetsURL = new URL('assets/', scope).href;
const samplesURL = new URL('samples/', scope).href;
const precache = new Map(PRECACHE_FILES.map(([path, hash]) => [new URL(path, scope).href, hash]));
// Vite preview 带 Vary: Origin，模块请求与预缓存请求的请求头可能不同。
const matchOptions = { ignoreVary: true };

function matchAcrossVersions(url) {
  // 装填时清单内的文件都能跨版本复用；清单外只认 Vite 独占的 assets/ 路径。
  if (url.startsWith(assetsURL) || precache.has(url)) return caches.match(url, matchOptions);
}

async function verifiedCopy(getCandidate, expectedHash) {
  try {
    const response = await getCandidate();
    if (!response?.ok || response.status !== 200) return;
    const copy = response.clone();
    const digest = await crypto.subtle.digest('SHA-256', await response.arrayBuffer());
    if (btoa(String.fromCharCode(...new Uint8Array(digest))) === expectedHash) return copy;
  } catch {
    // 旧缓存不可读、网络中断或正文没读完时，继续尝试下一个来源。
  }
}

async function fillFile(cache, url, expectedHash) {
  if (await cache.match(url, matchOptions)) return;
  const candidates = [
    () => matchAcrossVersions(url),
    () => fetch(url),
    () => fetch(url, { cache: 'reload' }),
  ];
  for (const getCandidate of candidates) {
    const copy = await verifiedCopy(getCandidate, expectedHash);
    if (copy) {
      await cache.put(url, copy);
      return;
    }
  }
  throw new Error('无法取得与预缓存清单一致的文件：' + url);
}

async function fillRound() {
  const cache = await caches.open(CACHE_NAME);
  const files = precache.entries();
  let failure;
  async function fillNextFiles() {
    // 四路共享同一个迭代器。单个文件失败后，其余文件仍有机会装好。
    for (const [url, hash] of files) {
      try {
        await fillFile(cache, url, hash);
      } catch (error) {
        failure ??= error;
      }
    }
  }
  await Promise.all(Array.from({ length: Math.min(4, precache.size) }, fillNextFiles));
  if (failure) throw failure;
}

async function fill() {
  // 装填途中，这一版的缓存可能被整个删掉（另一版茶馆启用时清旧缓存，或者消消乐清掉别人的缓存）。
  // 手里的 Cache 对象照样能写，写进去的文件却已经不在 CacheStorage 里了。所以每一轮装完都重新打开清点：
  // 不全就再装一轮，两轮都不全才算失败。空缓存不能算装好，否则这一版启用时会删掉完整的旧版。
  for (let round = 1; round <= 2; round++) {
    await fillRound();
    const stored = await (await caches.open(CACHE_NAME)).keys();
    const storedURLs = new Set(stored.map((request) => request.url));
    if ([...precache.keys()].every((url) => storedURLs.has(url))) return;
  }
  throw new Error('本版缓存在装填途中被清掉了：' + CACHE_NAME);
}

self.addEventListener('install', (event) => {
  event.waitUntil(fill());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    const obsolete = names.filter((name) => name.startsWith('teahouse-') && name !== CACHE_NAME);
    await Promise.all(obsolete.map((name) => caches.delete(name)));
    await self.clients.claim();
  })());
});

self.addEventListener('message', (event) => {
  if (event.data?.type === 'SKIP_WAITING') event.waitUntil(self.skipWaiting());
});

let healing;
let lastHealEnd = -Infinity;
function heal() {
  if (healing) return healing;
  if (Date.now() - lastHealEnd < 60_000) return;
  healing = fill().catch(() => {
    // 弱网或站点已更新时，留下核验通过的文件，稍后再补。
  }).finally(() => {
    lastHealEnd = Date.now();
    healing = undefined;
  });
  return healing;
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;

  // 只有打开游戏首页（/afternoon-teahouse/ 或 index.html，可以带 ?debug=1 这类参数）才用缓存里的入口；
  // 同一网站下的其他网页（例如 samples/ 样张页）照常联网打开，不被换成游戏首页（小克在 ③ 加）
  const isNavigation = request.mode === 'navigate';
  const pageURL = url.href.split(/[?#]/)[0];
  if (isNavigation && pageURL !== scope && pageURL !== indexURL) return;
  // samples/ 下的图片和声音不进游戏的缓存：不占妈妈手机的空间，iPhone 播放 MP3 也不受影响（小克在 ③ 加）
  if (url.href.startsWith(samplesURL)) return;

  const key = isNavigation ? indexURL : url.href;
  if (precache.has(key)) {
    // 读缓存出错（比如存储坏了）就当作没有，交给网络：有网的玩家不能因为离线缓存反而打不开。
    const cached = caches.open(CACHE_NAME).then((cache) => cache.match(key, matchOptions)).catch(() => undefined);
    // 同步登记两个承诺。网络响应头一到就交给页面，后台补装单独保活。
    event.respondWith(cached.then((hit) => hit ?? fetch(request)));
    event.waitUntil(cached.then((hit) => hit ? undefined : heal()));
    return;
  }

  // 在所有版本的缓存里找（小克复核时加）：清单外的 assets/ 可能属于另一版，
  // 命中就直接返回；否则（包括读缓存出错时）使用原始网络请求。两个来源都不写入本版缓存。
  const otherVersion = matchAcrossVersions(url.href);
  if (otherVersion) event.respondWith(otherVersion.catch(() => undefined).then((hit) => hit ?? fetch(request)));
});
