// src/ui/boot.ts（加载画面和游戏代码之间的传话筒）的测试。
// 它用到浏览器里的 window / document，这里给它假的。

import assert from 'node:assert/strict';
import test from 'node:test';
import {
  bootAlive, bootArt, bootManifest, describeDownloads, downloadTally, markBooted, setBootProgress, showBootError,
  whenBootArtSettled,
} from '../../src/ui/boot.ts';

type Handler = () => void;

/** 假的 <img id="bootFront"> */
function fakeImage(state: { complete: boolean; naturalWidth: number }) {
  const handlers = new Map<string, Set<Handler>>();
  return {
    ...state,
    addEventListener(type: string, fn: Handler) {
      if (!handlers.has(type)) handlers.set(type, new Set());
      handlers.get(type)!.add(fn);
    },
    removeEventListener(type: string, fn: Handler) { handlers.get(type)?.delete(fn); },
    emit(type: string) { for (const fn of [...(handlers.get(type) ?? [])]) fn(); },
    listening: () => [...handlers.values()].reduce((sum, set) => sum + set.size, 0),
  };
}

const realm = globalThis as Record<string, unknown>;

/** 装上假的 window / document；测试结束时拿掉 */
function page(t: { after(fn: () => void): void }, parts: { boot?: object; elements?: Record<string, object> } = {}) {
  const elements = parts.elements ?? {};
  realm.window = { __teahouseBoot: parts.boot };
  realm.document = { getElementById: (id: string) => elements[id] ?? null };
  t.after(() => {
    delete realm.window;
    delete realm.document;
  });
}

/** 记下 Promise 有没有完成，不用 await 就能看 */
function settledFlag(promise: Promise<void>) {
  const flag = { done: false, failed: false };
  promise.then(() => { flag.done = true; }, () => { flag.failed = true; });
  return flag;
}

const turn = () => new Promise<void>(resolve => setImmediate(resolve));

// ---------- 传话 ----------

test('showBootError：把那句话和再试的做法原样传给加载画面', t => {
  const calls: unknown[][] = [];
  page(t, { boot: { fail: (...args: unknown[]) => calls.push(args) } });
  const retry = () => {};
  showBootError('没加载出来，请检查一下网络', retry);
  showBootError('游戏刚更新过，请点下面的按钮重新打开');
  assert.deepEqual(calls, [
    ['没加载出来，请检查一下网络', retry],
    ['游戏刚更新过，请点下面的按钮重新打开', undefined],
  ]);
});

test('页面里没有加载画面的小程序时，传话的几个函数都不出错', t => {
  const removed: string[] = [];
  page(t, { elements: { boot: { remove: () => removed.push('boot') } } });
  assert.equal(bootManifest(), null);
  assert.doesNotThrow(() => setBootProgress(0.5, '一句话'));
  assert.doesNotThrow(() => bootAlive());
  assert.doesNotThrow(() => showBootError('出错了', () => {}));
  markBooted();
  assert.deepEqual(removed, ['boot']); // 没有小程序就直接把加载层拿掉，不让它一直盖着游戏
});

test('bootManifest / setBootProgress / bootAlive / markBooted：照常传话', t => {
  const calls: unknown[][] = [];
  const manifest = { files: [['assets/phaser-abc.js', 100]] };
  page(t, {
    boot: {
      manifest,
      set: (...args: unknown[]) => calls.push(['set', ...args]),
      alive: (...args: unknown[]) => calls.push(['alive', ...args]),
      finish: () => calls.push(['finish']),
    },
  });
  assert.equal(bootManifest(), manifest);
  setBootProgress(0.5);
  setBootProgress(0.6, '网络有点慢，正在重新连接……');
  bootAlive();
  markBooted();
  assert.deepEqual(calls, [
    ['set', 0.5, undefined], ['set', 0.6, '网络有点慢，正在重新连接……'], ['alive'], ['finish'],
  ]);
});

// ---------- 背景图 ----------

test('bootArt：下载好了才返回那个 <img>，别的情况都是 null', t => {
  const ready = fakeImage({ complete: true, naturalWidth: 2408 });
  page(t, { elements: { bootFront: ready } });
  assert.equal(bootArt(), ready);

  for (const [name, elements] of [
    ['页面里没有这张图', {}],
    ['还在下载', { bootFront: fakeImage({ complete: false, naturalWidth: 0 }) }],
    ['下载到一半（已经知道尺寸，但还没下完）', { bootFront: fakeImage({ complete: false, naturalWidth: 2408 }) }],
    ['下载失败（complete 是 true，但没有内容）', { bootFront: fakeImage({ complete: true, naturalWidth: 0 }) }],
  ] as const) {
    page(t, { elements });
    assert.equal(bootArt(), null, name);
  }
});

test('whenBootArtSettled：图早就好了、下载失败了、或者页面里没有这张图，马上完成，不挂计时器', async t => {
  const timeouts = t.mock.method(globalThis, 'setTimeout');
  for (const elements of [
    {},
    { bootFront: fakeImage({ complete: true, naturalWidth: 2408 }) },
    { bootFront: fakeImage({ complete: true, naturalWidth: 0 }) },
  ]) {
    page(t, { elements });
    const flag = settledFlag(whenBootArtSettled(10000));
    await turn();
    assert.deepEqual(flag, { done: true, failed: false });
    const img = (elements as { bootFront?: ReturnType<typeof fakeImage> }).bootFront;
    assert.equal(img?.listening() ?? 0, 0);
  }
  assert.equal(timeouts.mock.callCount(), 0);
});

for (const event of ['load', 'error']) {
  test(`whenBootArtSettled：还在下载时等着，${event} 一到就完成（从不报错），并收掉监听`, async t => {
    t.mock.timers.enable({ apis: ['setTimeout'] });
    const img = fakeImage({ complete: false, naturalWidth: 0 });
    page(t, { elements: { bootFront: img } });
    const flag = settledFlag(whenBootArtSettled(10000));
    t.mock.timers.tick(9999);
    await turn();
    assert.deepEqual(flag, { done: false, failed: false });
    assert.equal(img.listening(), 2);
    img.emit(event);
    await turn();
    assert.deepEqual(flag, { done: true, failed: false });
    assert.equal(img.listening(), 0);
    // 之后时间到了、事件再来，都不会出错
    t.mock.timers.tick(10000);
    img.emit('load');
    img.emit('error');
    await turn();
    assert.deepEqual(flag, { done: true, failed: false });
  });
}

test('whenBootArtSettled：一直没结果，等满时间也算完成', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const img = fakeImage({ complete: false, naturalWidth: 0 });
  page(t, { elements: { bootFront: img } });
  const flag = settledFlag(whenBootArtSettled(10000));
  t.mock.timers.tick(9999);
  await turn();
  assert.deepEqual(flag, { done: false, failed: false });
  t.mock.timers.tick(1);
  await turn();
  assert.deepEqual(flag, { done: true, failed: false });
  assert.equal(img.listening(), 0);
});

// ---------- 调试用的下载次数 ----------

test('describeDownloads：走了网络的才算下载（写出每次多大），从缓存里读的另外数', () => {
  // 一次正常的加载（在真浏览器里看到的就是这样）：
  // phaser 有两条记录：加载器下载的那一条有大小，浏览器运行它时从缓存里读的那一条是 0；front 只有 <img> 下载的一条
  assert.equal(
    describeDownloads([
      { name: 'https://example.invalid/teahouse/assets/index-AbC.js', transferSize: 9000 },
      { name: 'https://example.invalid/teahouse/assets/phaser-DS6cK7kr.js', transferSize: 322560 },
      { name: 'https://example.invalid/teahouse/assets/front-x1.webp', transferSize: 266240 },
      { name: 'https://example.invalid/teahouse/assets/phaser-DS6cK7kr.js', transferSize: 0 },
    ]),
    '下载：phaser 1 次（315KB），读缓存 1 次　front 1 次（260KB）',
  );
  // 真的下了两遍：两次都有大小
  assert.equal(
    describeDownloads([
      { name: '/teahouse/assets/phaser-a.js', transferSize: 322560 },
      { name: '/teahouse/assets/phaser-a.js', transferSize: 322560 },
      { name: '/teahouse/assets/front-b.webp', transferSize: 266240 },
      { name: '/teahouse/assets/front-b.webp', transferSize: 266240 },
    ]),
    '下载：phaser 2 次（315KB、315KB）　front 2 次（260KB、260KB）',
  );
  // 全是从缓存里读的（比如从桌面图标打开，文件由离线缓存给）
  assert.equal(
    describeDownloads([
      { name: '/teahouse/assets/phaser-a.js', transferSize: 0 },
      { name: '/teahouse/assets/phaser-a.js', transferSize: 0 },
      { name: '/teahouse/assets/front-b.webp', transferSize: 0 },
    ]),
    '下载：phaser 0 次，读缓存 2 次　front 0 次，读缓存 1 次',
  );
  // 只是问了一下服务器文件变没变（几百个字节）：算走了网络，写「不到 1KB」；拿不到大小的分不清，算下载，写「?」
  assert.equal(
    describeDownloads([
      { name: '/teahouse/assets/phaser-a.js', transferSize: 300 },
      { name: '/teahouse/assets/phaser-a.js', transferSize: 0 },
      { name: '/teahouse/assets/front-b.webp' },
      { name: '/teahouse/assets/front-b.webp', transferSize: Number.NaN },
      { name: '/teahouse/assets/front-b.webp', transferSize: 1535 },
      { name: '/teahouse/assets/front-b.webp', transferSize: 511 },
      { name: '/teahouse/assets/front-b.webp', transferSize: 512 },
    ]),
    '下载：phaser 1 次（不到 1KB），读缓存 1 次　front 5 次（?、?、1KB、不到 1KB、1KB）',
  );
  // 一条都没有（比如开发模式下文件名不带 /assets/）
  assert.equal(describeDownloads([]), '下载：phaser 0 次　front 0 次');
  assert.equal(
    describeDownloads([{ name: '/src/assets/loading/front.webp', transferSize: 1 }, { name: '/phaser-x.js', transferSize: 1 }]),
    '下载：phaser 0 次　front 0 次',
  );
});

test('downloadTally：浏览器读得到就写一行；performance 不存在或者抛错就是 null', t => {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'performance')!;
  t.after(() => Object.defineProperty(globalThis, 'performance', original));
  const use = (value: unknown) => Object.defineProperty(globalThis, 'performance', { value, configurable: true, writable: true });

  const asked: string[] = [];
  use({
    getEntriesByType(type: string) {
      asked.push(type);
      return [{ name: 'https://example.invalid/assets/phaser-a.js', transferSize: 2048 }];
    },
  });
  assert.equal(downloadTally(), '下载：phaser 1 次（2KB）　front 0 次');
  assert.deepEqual(asked, ['resource']);

  use(undefined);
  assert.equal(downloadTally(), null);
  use({});
  assert.equal(downloadTally(), null);
  use({ getEntriesByType() { throw new Error('不让读'); } });
  assert.equal(downloadTally(), null);
  use({ getEntriesByType: () => null });
  assert.equal(downloadTally(), null);
});
