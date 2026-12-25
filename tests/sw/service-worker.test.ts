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

function assertNoAssetWrites(browser: Browser) {
  // 弱网补装失败会单独保存退避时间，这些请求不会写入该版的游戏文件缓存。
  assert.deepEqual(browser.caches.writes.filter(write => write.cache !== v1 + '-retry'), []);
}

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

async function status(worker: Worker) {
  const { port1, port2 } = new MessageChannel();
  try {
    const reply = new Promise<unknown>(resolve => { port1.onmessage = event => resolve(event.data); });
    // 只等回信：缺文件的时候，这个消息还会接着补装，不能等它
    worker.message({ type: 'STATUS' }, [port2]).catch(() => {});
    return await beforeDeadline(reply, 'STATUS 没有收到回复');
  } finally {
    port1.close();
    port2.close();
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
  browser.publish(files);
  const worker = browser.worker(v2, files);
  await worker.install();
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
  assertNoAssetWrites(browser);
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

test('网站已经换版时补装不写错误文件，从补装结束起 30 秒以内不重试', async () => {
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
    browser.advance(15_000);
  } finally {
    release.resolve();
  }
  await first.done();
  assert.deepEqual(await browser.contents(v1), {});
  assertNoAssetWrites(browser);
  browser.clearLog();
  browser.advance(29_999);
  assert.equal(await read(worker, home), '所有文件都已更新');
  assert.deepEqual(browser.network, [{ url: home.url, cache: 'default' }]);
  browser.clearLog();
  browser.advance(1);
  await read(worker, home);
  assert.ok(browser.network.some(call => call.url === url('index.html') && call.cache === 'reload'));
  assertNoAssetWrites(browser);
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
  assert.deepEqual(await status(worker), { type: 'STATUS', core: true, later: true }, '没有后台素材时也算装全');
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
  assertNoAssetWrites(browser);
});

test('跨版本查找出错时，清单外的 assets/ 文件照样交给网络', async () => {
  const { browser, worker } = await installed();
  browser.caches.match = broken;
  browser.serve = () => new Response('线上文件');
  assert.equal(await read(worker, new Request(url('assets/future.js'))), '线上文件');
  assert.deepEqual(browser.caches.writes, []);
});

const song = 'assets/later/biz_a-Ab12Cd34.mp3';
const withMusic = { ...files, [song]: '音乐' };

function restart(browser: Browser) {
  // 保留磁盘缓存和墙钟；旧 worker 的定时器、联网记录和变量随实例一起丢弃。
  const next = new Browser();
  next.caches = browser.caches;
  next.now = browser.now;
  return next;
}

test('安装时音乐摘要不符仍能装全核心；启用后后台补回音乐，STATUS 随本版缓存变化', async () => {
  const browser = new Browser();
  const worker = browser.worker(v1, withMusic);
  browser.publish({ ...withMusic, [song]: '错误的音乐' });
  const firstServe = browser.serve;
  const firstSong = Promise.withResolvers<void>();
  browser.serve = request => {
    if (request.url === url(song)) firstSong.resolve();
    return firstServe(request);
  };
  await worker.install();
  await beforeDeadline(firstSong.promise, '安装时没有尝试音乐');
  assert.deepEqual(browser.network.filter(call => call.url === url(song)),
    [{ url: url(song), cache: 'default' }], '安装时音乐只联网试一次');
  assert.deepEqual(await browser.contents(v1), files);
  browser.clearLog();
  browser.publish(withMusic);
  const serve = browser.serve;
  const started = Promise.withResolvers<void>();
  const release = Promise.withResolvers<void>();
  browser.serve = async request => {
    if (request.url === url(song)) {
      started.resolve();
      await release.promise;
    }
    return serve(request);
  };
  await worker.activate();
  try {
    await beforeDeadline(started.promise, '启用后没有开始补装音乐');
    assert.deepEqual(await status(worker), { type: 'STATUS', core: true, later: false }, '还没补完');
  } finally {
    release.resolve();
  }
  await read(worker, navigation(''));
  assert.deepEqual(browser.network, [{ url: url(song), cache: 'default' }]);
  assert.deepEqual(await browser.contents(v1), withMusic);
  assert.deepEqual(await status(worker), { type: 'STATUS', core: true, later: true });
  await browser.caches.delete(v1);
  assert.deepEqual(await status(worker), { type: 'STATUS', core: false, later: false });
});

test('核心安装完成后缓存被清掉，启用时重新补齐核心', async () => {
  const browser = new Browser();
  const worker = browser.worker(v1, withMusic);
  browser.publish(files);
  const serve = browser.serve;
  const wipe = Promise.withResolvers<void>();
  const wiped = Promise.withResolvers<void>();
  let wipedOnce = false;
  browser.serve = async request => {
    if (request.url === url(song) && !wipedOnce) {
      wipedOnce = true;
      await wipe.promise;
      await browser.caches.delete(v1);
      wiped.resolve();
    }
    return serve(request);
  };
  try {
    await beforeDeadline(worker.install(), '音乐还在下载，核心应该已经装好');
  } finally {
    wipe.resolve();
  }
  await beforeDeadline(wiped.promise, '安装时没有开始下载音乐');
  assert.deepEqual(await status(worker), { type: 'STATUS', core: false, later: false });
  await worker.activate();
  await read(worker, navigation(''));
  assert.deepEqual(await status(worker), { type: 'STATUS', core: true, later: false });
  assert.deepEqual(await browser.contents(v1), files);
});

test('持续缓慢的音乐可以跨过安装、启用和首页补装，只下载一份', async () => {
  const browser = new Browser();
  const batch = { ...files, [song]: 'ABC' };
  const worker = browser.worker(v1, batch);
  browser.publish(batch);
  const serve = browser.serve;
  const started = Promise.withResolvers<ReadableStreamDefaultController<Uint8Array>>();
  browser.serve = request => {
    if (request.url !== url(song)) return serve(request);
    return new Response(new ReadableStream<Uint8Array>({ start(stream) {
      stream.enqueue(Uint8Array.of(65));
      started.resolve(stream);
    } }));
  };
  const installing = worker.install();
  const stream = await beforeDeadline(started.promise, '安装时没有顺手取音乐');
  let page: ReturnType<Worker['fetch']>;
  try {
    for (const byte of [66, 67]) {
      await nextTurn();
      browser.advance(15_000);
      stream.enqueue(Uint8Array.of(byte));
    }
    await beforeDeadline(installing, '30 秒持续有进度的音乐挡住了安装');
    await beforeDeadline(worker.activate(), '音乐未结束，核心应该已经能启用');
    assert.equal(browser.claims, 1);
    page = worker.fetch(navigation(''));
    assert.ok(page.response);
    assert.equal(await beforeDeadline(page.response.then(r => r.text()), '首页在等音乐'), files['index.html']);
    assert.deepEqual(await status(worker), { type: 'STATUS', core: true, later: false });
    assert.equal(browser.network.filter(call => call.url === url(song)).length, 1, '各阶段应共用在途音乐');
  } finally {
    stream.close();
  }
  await beforeDeadline(page.done(), '音乐收完后补装没有完成');
  assert.deepEqual(await browser.contents(v1), batch);
  assert.deepEqual(await status(worker), { type: 'STATUS', core: true, later: true });
  assert.equal(browser.network.filter(call => call.url === url(song)).length, 1);
});

test('等待启用期间核心缺失且补不回时，完整旧版保留；STATUS 只清点本版', async () => {
  const { browser } = await installed();
  browser.publish({ ...filesB, [song]: '音乐' });
  const next = browser.worker(v2, { ...filesB, [song]: '音乐' });
  await next.install();
  await read(next, navigation(''));
  assert.deepEqual(await status(next), { type: 'STATUS', core: true, later: true });
  const store = browser.caches.stores.get(v2)!;
  store.entries.delete(url('index.html'));
  store.entries.delete(url(song));
  browser.clearLog();
  browser.serve = offline;
  await next.activate();
  assert.ok(browser.network.some(call => call.url === url('index.html')), '清点缺项后应该先补');
  assert.deepEqual(await browser.contents(v1), files);
  assert.deepEqual(await status(next), { type: 'STATUS', core: false, later: false });
});

test('启用时能从旧版补回缺少的核心文件，补回后才清掉旧版', async () => {
  const { browser } = await installed();
  browser.publish(filesB);
  const next = browser.worker(v2, filesB);
  await next.install();
  browser.caches.stores.get(v2)!.entries.delete(url('fonts/tea.woff2'));
  browser.clearLog();
  browser.serve = offline;
  await next.activate();
  assert.deepEqual(await browser.contents(v2), filesB);
  assert.deepEqual(await browser.caches.keys(), [v2]);
  assert.deepEqual(browser.network, []);
});

// 新图的名字排在老曲子前面，后台两个两个地下：新图卡住的话，老曲子一直轮不到
const newArt = Object.fromEntries(Array.from({ length: 6 }, (_, i) => [`assets/later/a${i}-New12345.webp`, `新图 ${i}`]));

/** 装着老版本（带一首曲子），网站换成多了几张新图的新版，新图一直下不完 */
async function updateWithStuckArt(oldSong = '音乐') {
  const browser = new Browser();
  browser.publish({ ...files, [song]: '音乐' });
  const old = await browser.caches.open(v1);
  for (const [path, body] of Object.entries(files)) await old.put(url(path), new Response(body));
  if (oldSong) await old.put(url(song), new Response(oldSong));
  const updated = { ...withMusic, ...newArt };
  browser.publish(updated);
  const serve = browser.serve;
  browser.serve = request => Object.keys(newArt).some(path => request.url === url(path))
    ? new Promise<Response>(() => {}) : serve(request);
  browser.clearLog();
  return { browser, old, next: browser.worker(v2, updated) };
}

test('新图还没下完就启用：老版本里已有的音乐先抄过来，不重新下，断网照样有', async () => {
  const { browser, next } = await updateWithStuckArt();
  await beforeDeadline(next.install(), '抄旧文件不该等新图下完');
  assert.deepEqual(await browser.contents(v2), withMusic, '装好的时候曲子就在本版缓存里了');
  await beforeDeadline(next.activate(), '启用不该等新图下完');
  assert.deepEqual(await browser.caches.keys(), [v2]);
  assert.deepEqual(await browser.contents(v2), withMusic);
  browser.serve = offline;
  const event = next.fetch(new Request(url(song)));
  assert.equal(await (await event.response!).text(), '音乐');
  assert.deepEqual(browser.network.filter(call => call.url === url(song)), []);
});

test('装好以后、启用以前老版本才下好的音乐，也在删掉旧缓存之前抄过来；内容不对的不抄', async () => {
  const late = await updateWithStuckArt('');
  await late.next.install();
  assert.deepEqual(await late.browser.contents(v2), files);
  await late.old.put(url(song), new Response('音乐'));
  await late.next.activate();
  assert.deepEqual(await late.browser.caches.keys(), [v2]);
  assert.deepEqual(await late.browser.contents(v2), withMusic);

  const wrong = await updateWithStuckArt('放坏了的音乐');
  await wrong.next.install();
  await wrong.next.activate();
  assert.deepEqual(await wrong.browser.contents(v2), files);
});

/** 装着老版本（带两首曲子），新版的缓存里有几样写不进去（手机存满了）。网站上取不到曲子，新版里有的就只能是抄来的 */
const secondSong = 'assets/later/z-last-Ab12Cd34.mp3';
async function storageFull(refuses: (key: string) => boolean) {
  const browser = new Browser();
  const updated = { ...withMusic, [secondSong]: '第二首' };
  browser.publish(files);
  const old = await browser.caches.open(v1);
  for (const [path, body] of Object.entries(updated)) await old.put(url(path), new Response(body));
  const store = await browser.caches.open(v2);
  const put = store.put.bind(store);
  store.put = async (key, response) => {
    if (refuses(String(key))) throw new DOMException('存不下了', 'QuotaExceededError');
    return put(key, response);
  };
  return { browser, next: browser.worker(v2, updated) };
}

test('手机存不下，后台的素材一样都写不进去：照样装得上、启用得了，核心一个不缺', async () => {
  const { browser, next } = await storageFull(key => key.includes('/assets/later/'));
  await next.install();
  assert.deepEqual(await browser.contents(v2), files);
  await next.activate();
  assert.deepEqual(await browser.caches.keys(), [v2]);
});

test('旧音乐里有一首写不进去：别的照样抄过来', async () => {
  const { browser, next } = await storageFull(key => key === url(song));
  await next.install();
  assert.deepEqual(await browser.contents(v2), { ...files, [secondSong]: '第二首' });
});

test('装的时候写得进、启用时写不进：照样启用，接管页面', async () => {
  let full = false;
  const { browser, next } = await storageFull(key => full && key.includes('/assets/later/'));
  await next.install();
  browser.caches.stores.get(v2)!.entries.delete(url(song));
  full = true;
  await next.activate();
  assert.equal(browser.claims, 1);
  assert.deepEqual(await browser.caches.keys(), [v2]);
});

test('抄旧音乐的那一会儿里本版缓存被清掉：重新装齐才算装好，不把空缓存当成装好', async () => {
  const { browser, next } = await updateWithStuckArt();
  const match = browser.caches.match.bind(browser.caches);
  let wiped = false;
  browser.caches.match = async (key, options) => {
    const hit = await match(key, options);
    // 正在抄曲子（核心已经装齐、清点过了）：另一版这时候启用，把这一版的缓存整个删掉
    if (!wiped && String(key) === url(song)) {
      wiped = true;
      await browser.caches.delete(v2);
    }
    return hit;
  };
  await beforeDeadline(next.install(), '安装没有结束');
  assert.ok(wiped, '应该抄过曲子');
  const got = await browser.contents(v2);
  for (const [path, body] of Object.entries(files)) assert.equal(got[path], body, `少了 ${path}`);
});

test('停在标题上问 STATUS：缺音乐就接着补，补的时候再问也只下一份；刚失败过的守着间隔', async () => {
  let browser = new Browser();
  browser.publish(withMusic);
  const first = browser.worker(v1, withMusic);
  await first.install();
  await first.activate();
  await read(first, navigation(''));
  browser.caches.stores.get(v1)!.entries.delete(url(song));

  // worker 被系统关掉、再叫起来时，标题只会问 STATUS，没有别的请求；这时候断着网
  browser = restart(browser);
  browser.serve = offline;
  const worker = browser.worker(v1, withMusic);
  assert.deepEqual(await status(worker), { type: 'STATUS', core: true, later: false });
  await worker.message({ type: 'STATUS' }, [new MessageChannel().port2]);
  assert.deepEqual(browser.network.map(call => call.url), [url(song), url(song)], '试一次（平常取、重新取）');

  browser.publish(withMusic);
  browser.clearLog();
  await worker.message({ type: 'STATUS' }, [new MessageChannel().port2]);
  assert.deepEqual(browser.network, [], '还没到 30 秒，不联网');
  browser.now += 30_000;
  const ask = () => worker.message({ type: 'STATUS' }, [new MessageChannel().port2]);
  await Promise.all([ask(), ask(), ask()]);
  assert.deepEqual(browser.network, [{ url: url(song), cache: 'default' }]);
  assert.deepEqual(await status(worker), { type: 'STATUS', core: true, later: true });
});

test('音乐请求优先用本版，再跨版本查找，其他版本的音乐不计入本版 STATUS', async () => {
  const browser = new Browser();
  const old = await browser.caches.open(v1);
  browser.publish(withMusic);
  const worker = browser.worker(v2, withMusic);
  await worker.install();
  await read(worker, navigation(''));
  assert.deepEqual(await status(worker), { type: 'STATUS', core: true, later: true });
  await old.put(new Request(url(song), { headers: { Origin: 'https://example.invalid' } }),
    new Response(withMusic[song], { headers: { Vary: 'Origin', 'x-from': 'old' } }));
  browser.clearLog();
  browser.serve = offline;
  const local = worker.fetch(new Request(url(song)));
  assert.ok(local.response);
  assert.equal((await local.response).headers.get('x-from'), null);
  await local.done();
  browser.caches.stores.get(v2)!.entries.delete(url(song));
  assert.deepEqual(await status(worker), { type: 'STATUS', core: true, later: false });
  const fallback = worker.fetch(new Request(url(song)));
  assert.ok(fallback.response);
  assert.equal((await fallback.response).headers.get('x-from'), 'old');
  await fallback.done();
  assert.deepEqual(browser.network, []);
});

test('各版都缺音乐时立刻把网络响应给页面，同时在后台核验并补入本版', async () => {
  const browser = new Browser();
  const worker = browser.worker(v1, withMusic);
  browser.publish(files);
  await worker.install();
  const release = Promise.withResolvers<void>();
  browser.serve = async request => {
    assert.equal(request.url, url(song));
    if (request.headers.has('x-player')) return new Response('播放请求的响应');
    await release.promise;
    return new Response(withMusic[song]);
  };
  const event = worker.fetch(new Request(url(song), { headers: { 'x-player': '1' } }));
  assert.ok(event.response);
  try {
    assert.equal(await beforeDeadline(event.response.then(r => r.text()), '播放在等待后台补装'), '播放请求的响应');
    assert.deepEqual(await status(worker), { type: 'STATUS', core: true, later: false });
  } finally {
    release.resolve();
  }
  await event.done();
  assert.deepEqual(await status(worker), { type: 'STATUS', core: true, later: true });
  assert.deepEqual(await browser.contents(v1), withMusic);
});

test('上次补装成功后音乐被清掉，worker 冷启时命中首页也会重新清点', async () => {
  const browser = new Browser();
  browser.publish(withMusic);
  const first = browser.worker(v1, withMusic);
  await first.install();
  await first.activate();
  await read(first, navigation(''));
  assert.deepEqual(await status(first), { type: 'STATUS', core: true, later: true });
  browser.caches.stores.get(v1)!.entries.delete(url(song));
  const next = restart(browser);
  next.publish(withMusic);
  const restarted = next.worker(v1, withMusic);
  assert.equal(await read(restarted, navigation('')), files['index.html']);
  assert.deepEqual(next.network, [{ url: url(song), cache: 'default' }]);
  assert.deepEqual(await status(restarted), { type: 'STATUS', core: true, later: true });
});

test('各轮退避都能跨过 worker 重启，达到 10 分钟上限后并发首页只补一次', async () => {
  let browser = new Browser();
  browser.publish(files);
  const first = browser.worker(v1, withMusic);
  await first.install();
  await first.activate();
  await read(first, navigation(''));
  for (const [index, delay] of [30_000, 120_000, 600_000, 600_000].entries()) {
    browser = restart(browser);
    const restored = index === 3;
    browser.publish(restored ? withMusic : files);
    const worker = browser.worker(v1, withMusic);
    browser.advance(delay - 1);
    await Promise.all([read(worker, navigation('')), read(worker, navigation('index.html'))]);
    assert.deepEqual(browser.network, [], '重启后应遵守上一轮已经排好的重试时间');
    browser.advance(1);
    await Promise.all([read(worker, navigation('')), read(worker, navigation('index.html'))]);
    assert.deepEqual(browser.network.map(call => call.cache), restored ? ['default'] : ['default', 'reload']);
    assert.deepEqual(await status(worker), { type: 'STATUS', core: true, later: restored });
  }
});

for (const phase of ['响应头', '正文']) {
  test(`核心下载的${phase}卡住满 20 秒时中止请求并重试`, async () => {
    const browser = new Browser();
    const started = Promise.withResolvers<AbortSignal>();
    let stream!: ReadableStreamDefaultController<Uint8Array>;
    browser.serve = request => {
      if (request.cache === 'reload') return new Response('完整正文');
      const signal = request.signal;
      started.resolve(signal);
      if (phase === '响应头') {
        return new Promise<Response>((_resolve, reject) => {
          signal.addEventListener('abort', () => reject(signal.reason), { once: true });
        });
      }
      return new Response(new ReadableStream<Uint8Array>({ start(controller) {
        stream = controller;
        signal.addEventListener('abort', () => stream.error(signal.reason), { once: true });
      } }));
    };
    const installing = browser.worker(v1, { [entry]: '完整正文' }).install();
    const signal = await beforeDeadline(started.promise, '没有开始下载');
    await nextTurn();
    if (phase === '正文') {
      // 正文总时长已经超过 20 秒，但每 15 秒都来一段，超时应从最后一段开始算。
      for (let i = 0; i < 2; i++) {
        browser.advance(15_000);
        stream.enqueue(Uint8Array.of(65));
        await nextTurn();
      }
    }
    browser.advance(19_999);
    assert.equal(signal.aborted, false);
    browser.advance(1);
    assert.equal(signal.aborted, true);
    await beforeDeadline(installing, '卡住后没有重新下载');
    assert.deepEqual(browser.network.map(call => call.cache), ['default', 'reload']);
    assert.deepEqual(await browser.contents(v1), { [entry]: '完整正文' });
  });
}

test('补装失败隔 30 秒、2 分钟、10 分钟自动重试，之后由页面请求每 10 分钟至多触发一次', async () => {
  const browser = new Browser();
  browser.publish(files);
  const worker = browser.worker(v1, withMusic);
  await worker.install();
  await worker.activate();
  await read(worker, navigation(''));
  browser.clearLog();
  for (const delay of [30_000, 120_000, 600_000]) {
    browser.advance(delay - 1);
    for (let i = 0; i < 2; i++) await read(worker, navigation(''));
    assert.deepEqual(browser.network, [], '没到下一次补装时间，多次打开首页也不能重试');
    browser.advance(1);
    await nextTurn();
    assert.ok(browser.network.some(call => call.url === url(song)), '到时间后没有自己补装');
    await read(worker, navigation(''));
    browser.clearLog();
  }
  browser.advance(599_999);
  await read(worker, navigation(''));
  assert.deepEqual(browser.network, []);
  browser.advance(1);
  await nextTurn();
  assert.deepEqual(browser.network, [], '三次自动重试用完以后应该等页面请求');
  await read(worker, navigation(''));
  assert.ok(browser.network.some(call => call.url === url(song)));
  browser.clearLog();
  await read(worker, navigation(''));
  assert.deepEqual(browser.network, []);
  browser.publish(withMusic);
  browser.advance(600_000);
  await read(worker, navigation(''));
  assert.deepEqual(await status(worker), { type: 'STATUS', core: true, later: true });
});
