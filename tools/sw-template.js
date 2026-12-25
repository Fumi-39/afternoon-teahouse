/* CACHE_NAME 和 PRECACHE_FILES 由构建脚本写在文件开头。 */
const scope = self.registration.scope;
const indexURL = new URL('index.html', scope).href;
const assetsURL = new URL('assets/', scope).href;
const samplesURL = new URL('samples/', scope).href;
const retryCache = CACHE_NAME + '-retry';
const retryURL = new URL('?teahouse-cache-retry', scope).href;
const coreFiles = new Map();
const laterFiles = new Map();
for (const [path, hash, later] of PRECACHE_FILES) {
  (later ? laterFiles : coreFiles).set(new URL(path, scope).href, hash);
}
// Vite preview 带 Vary: Origin，模块请求与预缓存请求的请求头可能不同。
const matchOptions = { ignoreVary: true };

function matchAcrossVersions(url) {
  // 装填时清单内的文件都能跨版本复用；清单外只认 Vite 独占的 assets/ 路径。
  if (url.startsWith(assetsURL) || coreFiles.has(url)) return caches.match(url, matchOptions);
}

async function readDownload(response, progress) {
  if (!response.body) return response.arrayBuffer();
  const reader = response.body.getReader();
  const chunks = [];
  let size = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value.byteLength) {
        progress();
        chunks.push(value);
        size += value.byteLength;
      }
    }
  } finally {
    reader.releaseLock();
  }
  // Web Crypto 的摘要接口需要完整的字节序列。
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return bytes;
}

async function verifiedCopy(response, expectedHash, readBody = (candidate) => candidate.arrayBuffer()) {
  if (response?.status !== 200) return;
  const copy = response.clone();
  // 只读取用于算摘要的流，写缓存的副本保留原始响应头和网址。
  const digest = await crypto.subtle.digest('SHA-256', await readBody(response));
  if (btoa(String.fromCharCode(...new Uint8Array(digest))) === expectedHash) return copy;
}

async function download(url, hash, cache) {
  const controller = new AbortController();
  let timer;
  let expire;
  const timeout = new Promise((_, reject) => {
    expire = () => {
      controller.abort();
      reject(new Error('预缓存下载卡住了：' + url));
    };
  });
  function watch() {
    clearTimeout(timer);
    if (!controller.signal.aborted) timer = setTimeout(expire, 20_000);
  }
  async function read() {
    watch();
    const response = await fetch(url, { cache, signal: controller.signal });
    if (response.status !== 200) {
      controller.abort();
      return;
    }
    watch();
    return verifiedCopy(response, hash, async (candidate) => {
      const bytes = await readDownload(candidate, watch);
      clearTimeout(timer);
      return bytes;
    });
  }
  try {
    return await Promise.race([read(), timeout]);
  } finally {
    clearTimeout(timer);
  }
}

async function fillFile(cache, url, expectedHash, allowReload) {
  if (await cache.match(url, matchOptions)) return;
  const candidates = [
    async () => verifiedCopy(await matchAcrossVersions(url), expectedHash),
    () => download(url, expectedHash, 'default'),
  ];
  if (allowReload) candidates.push(() => download(url, expectedHash, 'reload'));
  for (const getCandidate of candidates) {
    let copy;
    try {
      copy = await getCandidate();
    } catch {
      // 旧缓存不可读、网络中断或下载超时时，继续尝试下一个来源。
    }
    if (copy) {
      await cache.put(url, copy);
      return;
    }
  }
  throw new Error('无法取得与预缓存清单一致的文件：' + url);
}

async function fillRound(group, concurrency = 4, allowReload = true) {
  if (!group.size) return;
  const cache = await caches.open(CACHE_NAME);
  const files = group.entries();
  let failure;
  async function fillNextFiles() {
    // 并发任务共享同一个迭代器。单个文件失败后，其余文件仍有机会装好。
    for (const [url, hash] of files) {
      try {
        await fillFile(cache, url, hash, allowReload);
      } catch (error) {
        failure ??= error;
      }
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, group.size) }, fillNextFiles));
  if (failure) throw failure;
}

/**
 * 旧版缓存里已经有的音乐、插图，先抄进本版，不联网。和新文件混在一起排队的话，新版一启用旧缓存就删了，
 * 还没轮到的那几个得重新下（v0.6.0：第二章的一百多张新图排在标题曲前面）。抄不成也不要紧，后台会照样去下。
 */
async function copyLater() {
  const cache = await caches.open(CACHE_NAME);
  const stored = new Set((await cache.keys()).map((request) => request.url));
  for (const [url, hash] of laterFiles) {
    if (stored.has(url)) continue;
    try {
      const copy = await verifiedCopy(await matchAcrossVersions(url), hash);
      if (copy) await cache.put(url, copy);
    } catch {
      // 这一个读不出来或写不进去，接着抄下一个。
    }
  }
}

async function cacheStatus() {
  const stored = await (await caches.open(CACHE_NAME)).keys();
  const urls = new Set(stored.map((request) => request.url));
  return {
    core: [...coreFiles.keys()].every((url) => urls.has(url)),
    later: [...laterFiles.keys()].every((url) => urls.has(url)),
  };
}

let installingLater;
async function fillCore() {
  // 装填途中，这一版的缓存可能被整个删掉（另一版茶馆启用时清旧缓存，或者消消乐清掉别人的缓存）。
  // 手里的 Cache 对象照样能写，写进去的文件却已经不在 CacheStorage 里了。所以每一轮装完都重新打开清点：
  // 不全就再装一轮，两轮都不全才算失败。空缓存不能算装好，否则这一版启用时会删掉完整的旧版。
  for (let round = 1; round <= 2; round++) {
    await fillRound(coreFiles, installingLater ? 2 : 4);
    if ((await cacheStatus()).core) return;
  }
  throw new Error('本版缓存在装填途中被清掉了：' + CACHE_NAME);
}

async function fillInstall() {
  await fillCore();
  await copyLater().catch(() => {});
  // 抄的这一会儿里，本版的缓存也可能被另一版启用时清掉：再清点一次，不全就重装。
  if (!(await cacheStatus()).core) await fillCore();
}

self.addEventListener('install', (event) => {
  event.waitUntil(fillInstall().then(() => {
    // 核心装齐、旧的抄完就允许启用。音乐最多占两路，留两路给必要的核心修复。
    // 即使慢速音乐一直有数据，本次安装也不用等它；启用后沿用同一批任务。
    if (laterFiles.size && !installingLater) {
      installingLater = fillRound(laterFiles, 2, false).catch(() => {})
        .finally(() => { installingLater = undefined; });
    }
  }));
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    const obsolete = names.filter((name) => name.startsWith('teahouse-') && name !== CACHE_NAME && name !== retryCache);
    try {
      if (!(await cacheStatus()).core) await fillCore();
    } catch {
      // 等待启用期间本版可能被清掉。缺件又补不齐，保留旧缓存，也不调用 clients.claim()。
      // 注意：已经在用这个登记的页面，在新版启用的那一刻照样会换成新版来管（和调不调 claim 无关）；
      // 这里只是不去接管原来没人管的页面（Astra 审查 D7 第 6 条的旁带发现，v0.5.0 只改了这行注释）。
      await restoreRetry();
      if (Date.now() >= nextHealAt) await scheduleRetry();
      return;
    }
    // 装好以后、启用以前，旧版可能又下好了几首：删掉旧缓存之前再抄一遍（已经有的跳过，很快）。
    if (obsolete.length) await copyLater().catch(() => {});
    await Promise.all(obsolete.map((name) => caches.delete(name)));
    await self.clients.claim();
    // 等音乐会延迟启用以及首个受控请求。先开始补装，后续游戏请求可以为它保活。
    heal(true);
  })());
});

self.addEventListener('message', (event) => {
  if (event.data?.type === 'SKIP_WAITING') event.waitUntil(self.skipWaiting());
  if (event.data?.type === 'STATUS' && event.ports?.[0]) {
    event.waitUntil(cacheStatus().catch(() => ({ core: false, later: false })).then((status) => {
      event.ports[0].postMessage({ type: 'STATUS', ...status });
      // 停在标题画面上时没有别的请求。后台的下载要是被系统打断了，就借这一问接着下（照样守着重试的间隔）。
      if (!status.core || !status.later) return heal(true);
    }));
  }
});

let healing;
let needsCheck = true;
let nextHealAt = 0;
let failures = 0;
let retryTimer;
let restoring;
const retryDelays = [30_000, 120_000, 600_000];

function armRetry() {
  clearTimeout(retryTimer);
  if (failures <= retryDelays.length) {
    retryTimer = setTimeout(() => heal(), Math.max(0, nextHealAt - Date.now()));
  }
}

function restoreRetry() {
  // 只在本次 worker 第一次补装时读；从来没有失败时，读取不会创建辅助缓存。
  restoring ??= (async () => {
    const saved = await caches.match(retryURL, { cacheName: retryCache });
    if (!saved) return;
    const state = await saved.json();
    if (!Number.isInteger(state.failures) || state.failures < 1 || state.failures > retryDelays.length + 1
      || !Number.isSafeInteger(state.nextHealAt)) return;
    failures = state.failures;
    nextHealAt = state.nextHealAt;
    if (nextHealAt > Date.now()) armRetry();
  })().catch(() => {});
  return restoring;
}

async function scheduleRetry() {
  needsCheck = true;
  failures = Math.min(failures + 1, retryDelays.length + 1);
  const delay = retryDelays[Math.min(failures, retryDelays.length) - 1];
  nextHealAt = Date.now() + delay;
  try {
    const cache = await caches.open(retryCache);
    await cache.put(retryURL, new Response(JSON.stringify({ failures, nextHealAt })));
  } catch {
    // 存储不可写时，当前 worker 仍照常退避。
  }
  armRetry();
}

async function repair() {
  const status = await cacheStatus();
  if (status.core && status.later) return;
  if (!status.core) {
    // 即使某个核心文件已经换版，仍可下载内容没变的音乐；最后统一以本版清点为准。
    await fillCore().catch(() => {});
  }
  // 若首次尝试仍在下载，先等它结束，再按缓存缺项补装。
  await installingLater;
  await fillRound(laterFiles);
  const after = await cacheStatus();
  if (!after.core || !after.later) throw new Error('本版缓存仍有缺项');
}

function heal(missing = false) {
  if (healing) return healing;
  if (!needsCheck && !missing) return;
  healing = (async () => {
    await restoreRetry();
    if (Date.now() < nextHealAt) return;
    clearTimeout(retryTimer);
    try {
      await repair();
    } catch {
      await scheduleRetry();
      return;
    }
    needsCheck = false;
    if (failures) {
      failures = 0;
      nextHealAt = 0;
      await caches.delete(retryCache).catch(() => {});
    }
  })().finally(() => { healing = undefined; });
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
  const later = laterFiles.has(key);
  if (later || coreFiles.has(key)) {
    // 读缓存出错（比如存储坏了）就当作没有，交给网络：有网的玩家不能因为离线缓存反而打不开。
    const cached = caches.open(CACHE_NAME).then((cache) => cache.match(key, matchOptions)).catch(() => undefined);
    // 同步登记两个承诺。网络响应头一到就交给页面，后台补装单独保活。
    event.respondWith(cached.then(async (hit) => {
      if (hit) return hit;
      if (later) {
        // 音乐网址带内容指纹，别的版本也可能已经有完整副本。
        const previous = await matchAcrossVersions(key).catch(() => undefined);
        if (previous) return previous;
      }
      return fetch(request);
    }));
    // 即使这一项命中了，也可在退避到期、或 Safari 重启 worker 后接续先前的后台任务。
    event.waitUntil(cached.then((hit) => heal(!hit)));
    return;
  }

  // 在所有版本的缓存里找（小克复核时加）：清单外的 assets/ 可能属于另一版，
  // 命中就直接返回；否则（包括读缓存出错时）使用原始网络请求。两个来源都不写入本版缓存。
  const otherVersion = matchAcrossVersions(url.href);
  if (otherVersion) event.respondWith(otherVersion.catch(() => undefined).then((hit) => hit ?? fetch(request)));
});
