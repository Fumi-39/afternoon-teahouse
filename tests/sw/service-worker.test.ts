import assert from 'node:assert/strict';
import test from 'node:test';
import { setImmediate as nextTurn } from 'node:timers/promises';
import { Browser, navigation, url } from './worker-environment.ts';
import type { Files } from './worker-environment.ts';

const v1 = 'teahouse-v1';
const v2 = 'teahouse-v2';
const entry = 'assets/entry-Ab12Cd34.js';
const files = {
  'index.html': `<script src="${entry}"></script>`,
  [entry]: '开始游戏',
  'fonts/tea.woff2': '茶',
};
type Worker = ReturnType<Browser['worker']>;

async function read(worker: Worker, request: Request) {
  const event = worker.fetch(request);
  assert.ok(event.response, '应该拦截此请求');
  const body = await (await event.response).text();
  await event.done();
  return body;
}

async function installed() {
  const browser = new Browser();
  browser.publish(files);
  const worker = browser.worker(v1, files);
  await worker.install();
  browser.clearLog();
  return { browser, worker };
}

async function beforeDeadline<T>(task: Promise<T>, message: string) {
  let timer: ReturnType<typeof setTimeout>;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(message)), 3000);
  });
  try {
    return await Promise.race([task, timeout]);
  } finally {
    clearTimeout(timer!);
  }
}

test('全新安装按字节验证所有文件，正文和响应头一起写入本版缓存', async () => {
  const browser = new Browser();
  browser.publish(files);
  const serve = browser.serve;
  browser.serve = async request => {
    const response = await serve(request);
    response.headers.set('x-original', 'from-network');
    return response;
  };
  await browser.worker(v1, files).install();
  assert.deepEqual(await browser.contents(v1), files);
  assert.equal(browser.caches.writes.length, Object.keys(files).length);
  for (const { response } of browser.caches.stores.get(v1)!.entries.values()) {
    assert.equal(response.headers.get('x-original'), 'from-network');
  }
  assert.deepEqual(browser.network.map(item => item.url).sort(), Object.keys(files).map(url).sort());
  assert.ok(browser.network.every(item => item.cache === 'default'));
});

test('安装同时最多有四个文件在读取正文', async () => {
  const browser = new Browser();
  const batch = Object.fromEntries(Array.from({ length: 10 }, (_, i) => [`assets/${i}.png`, 'a']));
  let active = 0;
  let peak = 0;
  browser.serve = () => new Response(new ReadableStream({
    async start(controller) {
      peak = Math.max(peak, ++active);
      await nextTurn();
      controller.enqueue(Uint8Array.of(97));
      controller.close();
      active--;
    },
  }));
  await browser.worker(v1, batch).install();
  assert.ok(peak > 0 && peak <= 4, `实际并发 ${peak}`);
  assert.deepEqual(await browser.contents(v1), batch);
});

test('安装新版只联网取有变化的文件', async () => {
  const { browser } = await installed();
  const updated = { ...files, 'index.html': '新首页' };
  browser.publish(updated);
  await browser.worker(v2, updated).install();
  assert.deepEqual(browser.network, [{ url: url('index.html'), cache: 'default' }]);
  assert.deepEqual(await browser.contents(v2), updated);
  assert.deepEqual(await browser.contents(v1), files);
});

test('默认请求的正文过期时重载，只写一次正确内容', async () => {
  const browser = new Browser();
  browser.serve = req => new Response(req.cache === 'reload' ? '新' : '旧');
  await browser.worker(v1, { 'index.html': '新' }).install();
  assert.deepEqual(browser.network, ['default', 'reload'].map(cache => ({ url: url('index.html'), cache })));
  assert.equal(browser.caches.writes.length, 1);
  assert.deepEqual(await browser.contents(v1), { 'index.html': '新' });
});

test('内容正确但状态是 206 的响应不能进入缓存', async () => {
  const browser = new Browser();
  browser.serve = () => new Response('a', { status: 206 });
  await assert.rejects(browser.worker(v1, { [entry]: 'a' }).install());
  assert.deepEqual(browser.network.map(item => item.cache), ['default', 'reload']);
  assert.deepEqual(browser.caches.writes, []);
});

test('安装过程中网站更新，两次取回的首页都不对时安装失败并丢弃错误内容', async () => {
  const browser = new Browser();
  browser.publish({ ...files, 'index.html': '下一个版本' });
  await assert.rejects(browser.worker(v1, files).install());
  assert.deepEqual(browser.network.filter(item => item.url === url('index.html')).map(item => item.cache),
    ['default', 'reload']);
  assert.ok(!browser.caches.writes.some(item => item.url === url('index.html')));
  const cached = await browser.contents(v1);
  for (const [path, body] of Object.entries(cached)) assert.equal(body, files[path]);
});

test('安装中遇到 500 保留装好的文件，重试只补缺项', async () => {
  const browser = new Browser();
  // 坏文件排在最后，并发上限为四。访问坏文件之前必定已经装好至少一个文件。
  const failed = 'z-music.mp3';
  const batch = { ...files, 'icons/tea.png': '图标', [failed]: '音乐' };
  browser.publish(batch);
  const healthy = browser.serve;
  browser.serve = request => request.url === url(failed) ? new Response('暂不可用', { status: 500 }) : healthy(request);
  const worker = browser.worker(v1, batch);
  await assert.rejects(worker.install());
  const saved = await browser.contents(v1);
  assert.ok(Object.keys(saved).length > 0);
  assert.ok(!Object.hasOwn(saved, failed));
  const missing = Object.keys(batch).filter(path => !Object.hasOwn(saved, path)).map(url);
  browser.clearLog();
  browser.serve = healthy;
  await worker.install();
  assert.deepEqual(browser.network.map(call => call.url).sort(), missing.sort());
  assert.deepEqual(await browser.contents(v1), batch);
});

test('启用时只清掉茶馆的旧缓存并接管页面，收到 SKIP_WAITING 才跳过等待', async () => {
  const browser = new Browser();
  for (const name of ['xxl-v1', v1, v2]) await browser.caches.open(name);
  const worker = browser.worker(v2, files);
  await worker.activate();
  assert.deepEqual((await browser.caches.keys()).sort(), [v2, 'xxl-v1'].sort());
  assert.equal(browser.claims, 1);
  await worker.message({ type: 'other' });
  assert.equal(browser.skips, 0);
  await worker.message({ type: 'SKIP_WAITING' });
  assert.equal(browser.skips, 1);
});

test('网站根和 index.html 的导航都命中本版首页，查询参数和片段不触发刷新', async () => {
  const { browser, worker } = await installed();
  for (const path of ['', 'index.html', '?debug=1', 'index.html?slow=12#x']) {
    assert.equal(await read(worker, navigation(path)), files['index.html']);
  }
  assert.deepEqual(browser.network, []);
  assert.deepEqual(browser.caches.writes, []);
});

test('样张、其他同源资源、非首页导航、POST 和跨域请求由浏览器处理', async () => {
  const { browser, worker } = await installed();
  const requests = [
    navigation('samples/index.html'), new Request(url('samples/music.mp3')), navigation('help.html'),
    navigation(entry), new Request(url('help.json')), new Request(url('index.html'), { method: 'POST' }),
    new Request('https://elsewhere.invalid/afternoon-teahouse/' + entry),
  ];
  for (const request of requests) {
    const event = worker.fetch(request);
    assert.equal(event.response, undefined, request.url);
    await event.done();
  }
  assert.deepEqual(browser.network, []);
  assert.deepEqual(browser.caches.writes, []);
});

test('assets/ 的清单外文件跨版本查找并忽略 Vary，找不到时直接交给网络', async () => {
  const { browser, worker } = await installed();
  const future = url('assets/future.js');
  const stored = new Request(future, { headers: { Origin: 'https://example.invalid' } });
  await (await browser.caches.open(v2)).put(stored, new Response('等待启用', { headers: { Vary: 'Origin' } }));
  browser.clearLog();
  assert.equal(await read(worker, new Request(future)), '等待启用');
  const missing = url('assets/future-audio.mp3');
  browser.serve = () => new Response('线上文件');
  assert.equal(await read(worker, new Request(missing)), '线上文件');
  assert.deepEqual(browser.network, [{ url: missing, cache: 'default' }]);
  assert.deepEqual(browser.caches.writes, []);
});

test('缓存缺失时页面在流关闭前拿到原请求的响应，前台读取不会写缓存', async () => {
  const browser = new Browser();
  const request = new Request(url(entry), { headers: { 'x-loader': '1' }, cache: 'no-store' });
  let stream!: ReadableStreamDefaultController<Uint8Array>;
  const chunk = Uint8Array.of(65);
  browser.serve = incoming => {
    // 补装的候选与该版本不符，因而这里能够单独观察前台有没有写缓存。
    if (incoming.headers.get('x-loader') !== '1') return new Response('新版本');
    assert.equal(incoming.cache, request.cache);
    return new Response(new ReadableStream({ start(controller) {
      stream = controller;
      controller.enqueue(chunk);
    } }));
  };
  const event = browser.worker(v1, { [entry]: 'A' }).fetch(request);
  assert.ok(event.response);
  try {
    const response = await beforeDeadline(event.response, '响应头一直等到正文读完');
    const reader = response.body!.getReader();
    assert.deepEqual(await beforeDeadline(reader.read(), '正文没有流式交付'), { done: false, value: chunk });
  } finally {
    stream?.close();
  }
  await event.done();
  assert.deepEqual(browser.caches.writes, []);
});

test('旧版在新版尚未装完时联网打开，再断网仍能加载相配的首页和入口脚本', async () => {
  const { browser, worker } = await installed();
  const newEntry = 'assets/entry-New12345.js';
  const updated = { 'index.html': `<script src="${newEntry}"></script>`, [newEntry]: '新游戏' };
  browser.publish(updated);
  const online = browser.serve;
  const downloading = Promise.withResolvers<void>();
  const disconnect = Promise.withResolvers<void>();
  browser.serve = async request => {
    if (request.url !== url(newEntry)) return online(request);
    downloading.resolve();
    await disconnect.promise;
    throw new Error('更新过程中断网');
  };
  const updating = browser.worker(v2, updated).install();
  try {
    await beforeDeadline(downloading.promise, '新版没有开始安装入口');
    assert.equal(await read(worker, navigation('')), files['index.html']);
    browser.serve = () => { throw new Error('断网'); };
    const offlinePage = await read(worker, navigation(''));
    const source = /src="([^"]+)"/.exec(offlinePage)?.[1];
    assert.equal(source, entry);
    assert.equal(await read(worker, new Request(url(source))), files[entry]);
  } finally {
    disconnect.resolve();
    await assert.rejects(updating);
  }
});

test('缓存被清空时在线打开首页，把网络响应交给页面并保活补装，补回后断网可用', async () => {
  const { browser, worker } = await installed();
  for (const name of await browser.caches.keys()) await browser.caches.delete(name);
  const online = browser.serve;
  const started = Promise.withResolvers<void>();
  const release = Promise.withResolvers<void>();
  let backgroundDownloads = 0;
  browser.serve = async request => {
    if (request.url === url(entry) && !request.headers.has('x-loader')) {
      backgroundDownloads++;
      started.resolve();
      await release.promise;
    }
    return online(request);
  };
  const home = navigation('?debug=1');
  const event = worker.fetch(home);
  assert.ok(event.response);
  let ended = false;
  const lifetime = event.done().then(() => { ended = true; });
  try {
    assert.equal(await beforeDeadline(event.response.then(r => r.text()), '首页被补装阻塞'), files['index.html']);
    assert.ok(browser.network.some(call => call.url === home.url));
    await beforeDeadline(started.promise, '后台没有补装缺失文件');
    const second = worker.fetch(new Request(url(entry), { headers: { 'x-loader': '1' } }));
    assert.ok(second.response);
    await beforeDeadline(second.response, '并发请求被补装阻塞');
    await nextTurn();
    assert.equal(ended, false, '首页的 fetch 事件必须保持到补装结束');
    assert.equal(backgroundDownloads, 1, '多个请求应共用同一次补装');
  } finally {
    release.resolve();
  }
  await lifetime;
  assert.deepEqual(await browser.contents(v1), files);
  browser.serve = () => { throw new Error('断网'); };
  browser.clearLog();
  assert.equal(await read(worker, navigation('index.html')), files['index.html']);
  for (const path of [entry, 'fonts/tea.woff2']) assert.equal(await read(worker, new Request(url(path))), files[path]);
  assert.deepEqual(browser.network, []);
  assert.deepEqual(browser.caches.writes, []);
});

test('网站已经换版时补装不写错误文件，从补装结束起 60 秒以内不重试', async () => {
  const { browser, worker } = await installed();
  await browser.caches.delete(v1);
  const started = Promise.withResolvers<void>();
  const release = Promise.withResolvers<void>();
  browser.serve = async request => {
    if (request.url === url('index.html') && request.cache === 'reload') {
      started.resolve();
      await release.promise;
    }
    return new Response('所有文件都已更新');
  };
  const home = navigation('?slow=12');
  const first = worker.fetch(home);
  assert.ok(first.response);
  try {
    assert.equal(await (await first.response).text(), '所有文件都已更新');
    await beforeDeadline(started.promise, '旧版本未发起补装');
    browser.now += 70_000;
  } finally {
    release.resolve();
  }
  await first.done();
  assert.deepEqual(await browser.contents(v1), {});
  assert.deepEqual(browser.caches.writes, []);
  browser.clearLog();
  browser.now += 59_999;
  assert.equal(await read(worker, home), '所有文件都已更新');
  assert.deepEqual(browser.network, [{ url: home.url, cache: 'default' }]);
  browser.now += 2;
  browser.clearLog();
  await read(worker, home);
  assert.ok(browser.network.some(call => call.url === url('index.html') && call.cache === 'reload'));
  assert.deepEqual(browser.caches.writes, []);
});

test('升级自日期加 Git 哈希的线上版本时，按网址复用 Vary: Origin 的旧响应', async () => {
  const browser = new Browser();
  const legacy = await browser.caches.open('teahouse-2026-12-07T12-34-56-000Z-17f28c6');
  // 直接按旧 worker 的 URL 键预填，不用当前模板模拟旧版安装。
  const legacyFiles: Files = { ...files, 'index.html': '旧首页' };
  for (const [path, body] of Object.entries(legacyFiles)) {
    await legacy.put(new Request(url(path), { headers: { Origin: 'https://example.invalid' } }),
      new Response(body, { headers: { Vary: 'Origin' } }));
  }
  browser.publish(files);
  browser.clearLog();
  await browser.worker(v2, files).install();
  assert.deepEqual(browser.network, [{ url: url('index.html'), cache: 'default' }]);
  assert.deepEqual(await browser.contents(v2), files);
});

// ━━━ 以下是复查（2026-12-08）之后补的用例 ━━━

const v3 = 'teahouse-v3';
const entryB = 'assets/entry-Bb22Cc33.js';
const entryC = 'assets/entry-Cc33Dd44.js';
// 乙、丙两版：首页和入口脚本换了，字体没变。
const filesB: Files = { 'index.html': `<script src="${entryB}"></script>`, [entryB]: '乙的游戏', 'fonts/tea.woff2': '茶' };
const filesC: Files = { 'index.html': `<script src="${entryC}"></script>`, [entryC]: '丙的游戏', 'fonts/tea.woff2': '茶' };
const offline = () => { throw new Error('断网'); };
const broken = () => Promise.reject(new Error('存储坏了'));

test('别的版本的缓存排在前面、里面有另一版的首页时，首页仍然只从本版缓存取', async () => {
  const browser = new Browser();
  // 乙的缓存先建（比如乙装到一半失败留下的）：在所有缓存里找的话，会先找到乙的首页。
  await (await browser.caches.open(v2)).put(url('index.html'), new Response(filesB['index.html']));
  browser.publish(files);
  const worker = browser.worker(v1, files);
  await worker.install();
  assert.deepEqual(await browser.caches.keys(), [v2, v1]);
  browser.serve = offline;
  assert.equal(await read(worker, navigation('')), files['index.html']);
  assert.equal(await read(worker, new Request(url('index.html'))), files['index.html']);
});

test('本版缓存里没有首页时交给网络，不拿别的版本缓存里的首页顶替', async () => {
  const browser = new Browser();
  await (await browser.caches.open(v2)).put(url('index.html'), new Response(filesB['index.html']));
  const worker = browser.worker(v1, files);
  browser.serve = () => new Response('网络上的首页');
  assert.equal(await read(worker, navigation('')), '网络上的首页');
});

test('排在最前面的文件一直取不到时，其余文件照样装好', async () => {
  const browser = new Browser();
  const batch = Object.fromEntries(Array.from({ length: 12 }, (_, i) => [`assets/f${String(i).padStart(2, '0')}.png`, '图' + i]));
  const failed = 'assets/f00.png';
  browser.publish(batch);
  const healthy = browser.serve;
  browser.serve = request => request.url === url(failed) ? new Response('坏了', { status: 500 }) : healthy(request);
  await assert.rejects(browser.worker(v1, batch).install());
  const saved = Object.keys(await browser.contents(v1)).sort();
  assert.deepEqual(saved, Object.keys(batch).filter(path => path !== failed).sort());
});

test('安装不会自己跳过等待，要等页面发 SKIP_WAITING', async () => {
  const browser = new Browser();
  browser.publish(files);
  await browser.worker(v1, files).install();
  assert.equal(browser.skips, 0);
});

test('已经装全的缓存再装一次，不联网也不重写', async () => {
  const { browser, worker } = await installed();
  await worker.install();
  assert.deepEqual(browser.network, []);
  assert.deepEqual(browser.caches.writes, []);
});

test('装填途中本版缓存被整个删掉时再装一轮，装完的缓存是齐全的', async () => {
  const browser = new Browser();
  browser.publish(files);
  const online = browser.serve;
  let entryDownloads = 0;
  browser.serve = async request => {
    // 第一次取入口脚本时，别人把所有缓存都删了（比如消消乐启用）。这时别的文件正装到一半。
    if (request.url === url(entry) && entryDownloads++ === 0) {
      for (const name of await browser.caches.keys()) await browser.caches.delete(name);
    }
    return online(request);
  };
  const worker = browser.worker(v1, files);
  await worker.install();
  assert.equal(entryDownloads, 2, '应该正好装了两轮');
  assert.deepEqual(await browser.contents(v1), files);
  browser.serve = offline;
  assert.equal(await read(worker, navigation('')), files['index.html']);
  assert.equal(await read(worker, new Request(url(entry))), files[entry]);
});

test('清点要看每一个文件：重新打开的缓存里只有一部分文件时，也要再装一轮', async () => {
  const browser = new Browser();
  browser.publish(files);
  const online = browser.serve;
  let wiped = false;
  browser.serve = async request => {
    if (request.url === url(entry) && !wiped) {
      wiped = true;
      await browser.caches.delete(v1);
      // 同名的新缓存里已经有一个对的文件，但不是全部。
      await (await browser.caches.open(v1)).put(url('fonts/tea.woff2'), new Response(files['fonts/tea.woff2']));
    }
    return online(request);
  };
  await browser.worker(v1, files).install();
  assert.deepEqual(await browser.contents(v1), files);
});

test('乙装好在等待、丙正在安装时乙被启用：丙装完仍然齐全，轮到丙启用后断网能玩', async () => {
  const { browser } = await installed();
  browser.publish(filesB);
  const waiting = browser.worker(v2, filesB);
  await waiting.install();
  browser.publish(filesC);
  const online = browser.serve;
  let activated = false;
  browser.serve = async request => {
    // 丙装到一半，页面给乙发了 SKIP_WAITING：乙启用，把别的 teahouse- 缓存（包括丙装到一半的）都清掉。
    if (request.url === url(entryC) && !activated) {
      activated = true;
      await waiting.activate();
    }
    return online(request);
  };
  const latest = browser.worker(v3, filesC);
  await latest.install();
  assert.equal(activated, true);
  assert.deepEqual(await browser.contents(v2), filesB);
  assert.deepEqual(await browser.contents(v3), filesC);
  // 之后轮到丙启用，乙的缓存被清掉，只剩丙自己的。
  await latest.activate();
  assert.deepEqual(await browser.caches.keys(), [v3]);
  browser.serve = offline;
  assert.equal(await read(latest, navigation('')), filesC['index.html']);
  for (const path of [entryC, 'fonts/tea.woff2']) assert.equal(await read(latest, new Request(url(path))), filesC[path]);
});

test('两轮装填都被清掉时安装失败，不把空缓存当成装好，也不装第三轮', async () => {
  const browser = new Browser();
  browser.publish(files);
  const online = browser.serve;
  let rounds = 0;
  browser.serve = async request => {
    if (request.url === url(entry)) {
      rounds++;
      await browser.caches.delete(v1);
    }
    return online(request);
  };
  await assert.rejects(browser.worker(v1, files).install(), /清掉/);
  assert.equal(rounds, 2);
});

test('读本版缓存出错时当作没有：首页和清单里的文件都交给网络', async () => {
  const { browser, worker } = await installed();
  browser.serve = request => new Response('网络：' + request.url.slice(url('').length));
  // 先是 cache.match 出错，再是 caches.open 出错。
  browser.caches.stores.get(v1)!.match = broken;
  assert.equal(await read(worker, navigation('?debug=1')), '网络：?debug=1');
  browser.caches.open = broken;
  assert.equal(await read(worker, new Request(url(entry))), '网络：' + entry);
  assert.deepEqual(browser.caches.writes, []);
});

test('跨版本查找出错时，清单外的 assets/ 文件照样交给网络', async () => {
  const { browser, worker } = await installed();
  browser.caches.match = broken;
  browser.serve = () => new Response('线上文件');
  assert.equal(await read(worker, new Request(url('assets/future.js'))), '线上文件');
  assert.deepEqual(browser.caches.writes, []);
});
