// CACHE_NAME 和 PRECACHE_FILES 由构建脚本写在文件开头。
const scope = self.registration.scope;
const indexURL = new URL('index.html', scope).href;
const assetsURL = new URL('assets/', scope).href;
const precacheURLs = new Set(PRECACHE_FILES.map((file) => {
  const path = file.split('/').map(encodeURIComponent).join('/');
  return new URL(path, scope).href;
}));

self.addEventListener('install', (event) => {
  const requests = Array.from(precacheURLs, (url) => new Request(url, { cache: 'reload' }));
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(requests)));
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

async function fetchAndCache(cache, request, options) {
  const response = await fetch(request, options);
  if (response.ok && response.status !== 206) {
    // 存储空间不足时，仍将已下载的响应交给页面。
    await cache.put(request, response.clone()).catch(() => {});
  }
  return response;
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;

  const cache = caches.open(CACHE_NAME);
  const isNavigation = request.mode === 'navigate';
  // 当前 Vite 输出格式为「文件名-八位哈希.扩展名」。
  const isHashedAsset = url.href.startsWith(assetsURL) && /-[\w-]{8}\.[^/]+$/.test(url.pathname);
  if (!isNavigation && isHashedAsset) {
    event.respondWith(cache.then(async (store) => {
      // Vite preview 带 Vary: Origin，模块请求与预缓存请求的请求头可能不同。
      // 在所有版本的缓存里找（小克复核时加）：旧版 sw 在后台把 index.html 换成新版后，
      // 新版要的带 hash 文件可能只在「已下载好、等待启用」的新版缓存里，离线时也要能找到。
      const hit = await caches.match(request, { ignoreVary: true });
      return hit ?? fetchAndCache(store, request);
    }));
    return;
  }

  // 导航始终使用同一个入口。后台请求在事件期间保活，离线失败不会影响缓存命中。
  const key = isNavigation ? indexURL : request;
  const ignoreVary = isNavigation || precacheURLs.has(url.href);
  const cached = cache.then((store) => store.match(key, { ignoreVary }));
  const refresh = cache.then((store) => fetchAndCache(store, key, { cache: 'no-cache' }));
  event.waitUntil(refresh.catch(() => {}));
  event.respondWith(cached.then((hit) => hit ?? refresh));
});
