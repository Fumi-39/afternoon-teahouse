// src/main.ts（启动流程）的测试：出错以后「再试一次」整条路通不通，再跑一遍安不安全。
// 真的 main.ts + 真的 src/ui/boot.ts + 真的加载器 + index.html 里真的内联脚本，放进假的页面、假的网络、假的时钟里一起跑。
//
// main.ts 一 import 就开始干活，而且用到只有浏览器和 Vite 才有的东西，所以这里用 node:module 的 registerHooks：
//   - 把 ./env、./ui/guides、./systems/pwa/register、./game/startGame 四个模块换成只记数的替身；
//   - 把 import.meta.env.BASE_URL 换成固定的 '/teahouse/'；
//   - src 里的 import 不写扩展名（Vite 的习惯），这里替它补上 .ts。
// 每个测试用「main.ts?run=N」重新 import 一遍，所以各有各的 main.ts，互不影响。

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { bootArt } from '../../src/ui/boot.ts';

const mainUrl = new URL('../../src/main.ts', import.meta.url).href;
const html = readFileSync(new URL('../../index.html', import.meta.url), 'utf8');
const inlineScript = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi)]
  .filter(match => !/\bsrc\s*=/.test(match[1]))[0][2];

const stubs: Record<string, string> = {
  './env': `
    export const debugAllowed = true;
    export const params = new URLSearchParams(globalThis.__flow.search);`,
  './ui/guides': `
    export function setupGuides() { globalThis.__flow.counts.setupGuides++; }`,
  './systems/pwa/register': `
    export const pwa = {
      register() { globalThis.__flow.counts.register++; return Promise.resolve(); },
      onUpdateAvailable() { globalThis.__flow.counts.onUpdateAvailable++; },
      applyUpdate() {},
    };`,
  './game/startGame': `
    const flow = globalThis.__flow;
    flow.counts.imported++;
    if (flow.importFails) throw new Error('游戏代码没取到');
    export function startGame() { flow.counts.startGame++; flow.onStartGame(); }`,
};

registerHooks({
  resolve(specifier, context, nextResolve) {
    const parent = context.parentURL ?? '';
    if (parent.startsWith(`${mainUrl}?`) && specifier in stubs) {
      return { url: `stub:${specifier}${parent.slice(mainUrl.length)}`, shortCircuit: true };
    }
    if (parent.includes('/src/') && specifier.startsWith('.') && !/\.\w+$/.test(specifier)) {
      return nextResolve(`${specifier}.ts`, context);
    }
    return nextResolve(specifier, context);
  },
  load(url, context, nextLoad) {
    if (url.startsWith('stub:')) {
      return { format: 'module', source: stubs[url.slice('stub:'.length).split('?')[0]], shortCircuit: true };
    }
    if (url.startsWith(`${mainUrl}?`)) {
      const source = readFileSync(fileURLToPath(mainUrl), 'utf8');
      assert.ok(source.includes('import.meta.env.BASE_URL'));
      return {
        format: 'module-typescript',
        source: source.replaceAll('import.meta.env.BASE_URL', "'/teahouse/'"),
        shortCircuit: true,
      };
    }
    return nextLoad(url, context);
  },
});

const FAILED = '没加载出来，请检查一下网络';
const UPDATED = '游戏刚更新过，请点下面的按钮重新打开';
const SLOW = '网络有点慢，还在加载……\n也可以点下面的按钮重新打开';
const STUCK = '好像卡住了\n请点下面的按钮重新打开';
const RELOAD = '重新打开';
const RETRY = '再试一次';
const RECONNECTING = '网络有点慢，正在重新连接……';
const CATCHING_UP = '正在接着下载……';

type Net = (url: string) => Response | Promise<Response>;
const fine: Net = () => new Response(new Uint8Array(10));
const offline: Net = () => { throw new TypeError('断网'); };
const silent: Net = () => new Promise<Response>(() => {});
const status = (code: number): Net => () => new Response(null, { status: code });

/**
 * 假的慢下载：每 everyMs 毫秒来 chunk 个字节，一共 total 个字节。
 * stopAfter：给到这么多字节就不再给了（连接没断，只是没数据）；failAfter：给到这么多字节连接就断掉。
 * 用的是测试里的假时钟，所以要在 openPage 之后（请求发出的时候）才建。
 */
function drip(total: number, chunk: number, everyMs: number, extra: { stopAfter?: number; failAfter?: number } = {}): Response {
  let sent = 0;
  let timer: ReturnType<typeof setInterval> | undefined;
  return new Response(new ReadableStream<Uint8Array>({
    start(controller) {
      timer = setInterval(() => {
        if (extra.stopAfter !== undefined && sent >= extra.stopAfter) return;
        sent += chunk;
        controller.enqueue(new Uint8Array(chunk));
        if (extra.failAfter !== undefined && sent >= extra.failAfter) {
          clearInterval(timer);
          controller.error(new TypeError('连接断了'));
        } else if (sent >= total) {
          clearInterval(timer);
          controller.close();
        }
      }, everyMs);
    },
    cancel() { clearInterval(timer); },
  }));
}

interface Setup {
  /** 网址后面的参数，例如 '?slow=8' */
  search?: string;
  net?: Net;
  /** 加载画面的背景图：已经下载好（默认）、还在下载 */
  art?: 'ready' | 'loading';
  importFails?: boolean;
  startThrows?: boolean;
  /** 游戏启动以后第一个画面画不画得出来（默认画得出来，加载画面收场）；false：一直没画出来 */
  draws?: boolean;
}

interface TestLike {
  mock: { timers: { enable(options: object): void; tick(ms: number): void } };
  after(fn: () => void): void;
}

let runs = 0;
const realm = globalThis as Record<string, unknown>;
const turn = () => new Promise<void>(resolve => setImmediate(resolve));

/** 打开一次页面：先跑 index.html 的内联脚本，再 import main.ts */
async function openPage(t: TestLike, setup: Setup = {}) {
  const startedAt = 1_700_000_000_000;
  t.mock.timers.enable({ apis: ['setTimeout', 'setInterval', 'Date'], now: startedAt });

  const els: Record<string, any> = {};
  const el = (id: string) => (els[id] ??= {
    textContent: '', hidden: false, className: '', attrs: {} as Record<string, string>,
    style: { visibility: '', setProperty() {} },
    setAttribute(name: string, value: string) { els[id].attrs[name] = value; },
    onclick: null, parentNode: null,
  });
  const listeners: Array<{ on: string; type: string; fn: (event: unknown) => void }> = [];
  const imgHandlers = new Map<string, Set<() => void>>();
  const img = {
    complete: setup.art !== 'loading',
    naturalWidth: setup.art === 'loading' ? 0 : 2408,
    addEventListener(type: string, fn: () => void) {
      if (!imgHandlers.has(type)) imgHandlers.set(type, new Set());
      imgHandlers.get(type)!.add(fn);
    },
    removeEventListener(type: string, fn: () => void) { imgHandlers.get(type)?.delete(fn); },
  };
  let removed = false;
  let reloads = 0;
  const win: any = {
    addEventListener(type: string, fn: (event: unknown) => void) { listeners.push({ on: 'window', type, fn }); },
    setInterval: (fn: () => void, ms: number) => setInterval(fn, ms),
    clearInterval: (id: any) => clearInterval(id),
  };
  const doc = {
    visibilityState: 'visible',
    body: { classList: { contains: () => false } },
    getElementById: (id: string) => (id === 'bootFront' ? img : html.includes(`id="${id}"`) ? el(id) : null),
    addEventListener(type: string, fn: (event: unknown) => void) { listeners.push({ on: 'document', type, fn }); },
  };
  el('bootMsg').hidden = true;
  el('bootReload').textContent = RELOAD;
  el('boot').parentNode = { removeChild() { removed = true; } };

  const flow = {
    search: setup.search ?? '',
    counts: { setupGuides: 0, register: 0, onUpdateAvailable: 0, imported: 0, startGame: 0 },
    importFails: setup.importFails ?? false,
    /** startGame 被调用时，背景图是不是已经能直接拿来用 */
    artAtStart: [] as boolean[],
    /** startGame 被调用的时刻（从打开页面算起的毫秒数） */
    startedAfter: [] as number[],
    onStartGame() {
      flow.artAtStart.push(bootArt() !== null);
      flow.startedAfter.push(Date.now() - startedAt);
      if (setup.startThrows) throw new Error('启动时出错');
      if (setup.draws === false) return;
      win.__teahouseBoot.finish(); // 第一个画面画好了（真的游戏里是 TitleScene 调 markBooted）
    },
  };
  const page = {
    flow,
    net: setup.net ?? fine,
    requests: [] as string[],
    percents: [] as number[],
    retryGiven: [] as Array<(() => void) | undefined>,
    /** 页面已经回到前台，但 visibilitychange 还没轮到 */
    becomeVisibleQuietly() { doc.visibilityState = 'visible'; },
    /** 往前走 ms 毫秒（每 20 毫秒停一下，让排着队的 Promise 跑完） */
    async pass(ms: number) {
      for (let done = 0; done < ms; done += 20) {
        t.mock.timers.tick(Math.min(20, ms - done));
        await turn();
        await turn();
        page.percents.push(parseInt(els.bootPct.textContent, 10));
      }
    },
    emit(on: 'window' | 'document', type: string) {
      for (const listener of [...listeners]) if (listener.on === on && listener.type === type) listener.fn({});
    },
    setVisible(visible: boolean) {
      doc.visibilityState = visible ? 'visible' : 'hidden';
      page.emit('document', 'visibilitychange');
    },
    artLoaded() {
      img.complete = true;
      img.naturalWidth = 2408;
      for (const fn of [...(imgHandlers.get('load') ?? [])]) fn();
    },
    click: () => els.bootReload.onclick(),
    msg: () => (els.bootMsg.hidden ? null : els.bootMsgText.textContent),
    button: () => els.bootReload.textContent,
    stage: () => els.bootStage.textContent,
    pct: () => els.bootPct.textContent,
    removed: () => removed,
    reloads: () => reloads,
    neverWentBack: () => page.percents.every((value, i) => i === 0 || value >= page.percents[i - 1]),
  };

  const saved = { fetch: realm.fetch, flow: realm.__flow };
  realm.__flow = flow;
  realm.window = win;
  realm.document = doc;
  realm.fetch = async (url: unknown) => {
    page.requests.push(String(url));
    return page.net(String(url));
  };
  t.after(() => {
    delete realm.window;
    delete realm.document;
    realm.fetch = saved.fetch;
    realm.__flow = saved.flow;
  });

  new Function('window', 'document', 'navigator', 'location', 'requestAnimationFrame', inlineScript)(
    win, doc, { onLine: true }, { reload() { reloads++; } }, (fn: () => void) => setTimeout(fn, 16),
  );
  win.__teahouseBoot.manifest = { files: [['assets/phaser-x.js', 1000], ['assets/a.png', 500]] };
  // 记下 main.ts 每次报失败时给的再试做法（没给就是 undefined）
  const fail = win.__teahouseBoot.fail;
  win.__teahouseBoot.fail = (message: string, retry?: () => void) => {
    page.retryGiven.push(retry);
    fail(message, retry);
  };
  await import(`${mainUrl}?run=${++runs}`);
  return page;
}

// ④ 起入口不再订阅「有新版本」（不自动换版），改由标题画面订阅、显示「有新版本，点一下更新」
const once = { setupGuides: 1, register: 1, onUpdateAvailable: 0, imported: 1, startGame: 1 };

test('正常：下载清单里的文件，启动游戏，加载画面收场', async t => {
  const page = await openPage(t);
  await page.pass(3000);
  assert.deepEqual(page.requests, ['/teahouse/assets/phaser-x.js', '/teahouse/assets/a.png']);
  assert.deepEqual(page.flow.counts, once);
  assert.deepEqual(page.flow.artAtStart, [true]);
  assert.equal(page.msg(), null);
  assert.equal(page.pct(), '100%');
  assert.ok(page.removed());
  assert.ok(page.neverWentBack());
});

for (const [name, net, seconds] of [
  ['断网', offline, 10.1], // 每个文件试 4 次，中间等 1、3、6 秒
  ['服务器一时出错（HTTP 500）', status(500), 10.1],
  // 只有 404 / 410 才是「文件已经不在了」；别的状态码都是一时的毛病，原地再试就行
  ['服务器一时拒绝（HTTP 403）', status(403), 10.1],
  ['服务器一时忙不过来（HTTP 503）', status(503), 10.1],
  ['一直收不到数据（卡住）', silent, 90.1], // 4 次各等 20 秒，中间等 1、3、6 秒
] as const) {
  test(`${name}：试满以后给「再试一次」，点了不刷新页面、原地再来一遍`, async t => {
    const page = await openPage(t, { net });
    await page.pass(seconds * 1000 - 200);
    assert.notEqual(page.msg(), FAILED, '还没试满，不该报失败');
    await page.pass(200);
    assert.equal(page.msg(), FAILED);
    assert.equal(page.button(), RETRY);
    assert.equal(page.requests.length, 8);
    assert.equal(page.flow.counts.imported, 0);

    // 失败以后这一遍已经停干净：不会自己再去下载
    await page.pass(30000);
    assert.equal(page.requests.length, 8);
    assert.equal(page.msg(), FAILED);

    page.net = fine;
    page.click();
    assert.equal(page.msg(), null);
    assert.notEqual(page.stage(), '网络有点慢，正在重新连接……');
    await page.pass(3000);
    assert.equal(page.reloads(), 0);
    assert.equal(page.requests.length, 10);
    // 只该做一次的事没有重复做；游戏只启动了一次
    assert.deepEqual(page.flow.counts, once);
    assert.ok(page.removed());
    assert.ok(page.neverWentBack());
  });
}

test('再试一次还是不行：可以一直再试，每一遍都是完整的一遍', async t => {
  const page = await openPage(t, { net: offline });
  for (let round = 1; round <= 3; round++) {
    await page.pass(10100);
    assert.equal(page.msg(), FAILED);
    assert.equal(page.button(), RETRY);
    assert.equal(page.requests.length, 8 * round);
    page.click();
  }
  page.net = fine;
  await page.pass(10100 + 3000);
  assert.deepEqual(page.flow.counts, once);
  assert.equal(page.reloads(), 0);
  assert.ok(page.removed());
});

test('再试的做法被连着调两次，也只跑一遍', async t => {
  const page = await openPage(t, { net: offline });
  await page.pass(10100);
  assert.equal(page.retryGiven.length, 1);
  const retry = page.retryGiven[0]!;
  page.net = silent;
  page.click(); // 加载画面调了一次
  retry(); // 万一别处又调了一次
  retry();
  await page.pass(1000);
  assert.equal(page.requests.length, 8 + 2, '同一时间只该有一遍在下载');
  assert.equal(page.flow.counts.setupGuides, 1);
});

test('游戏已经启动以后，再试的做法再被调用也不会再启动一次', async t => {
  const page = await openPage(t, { net: offline });
  await page.pass(10100);
  const retry = page.retryGiven[0]!;
  page.net = fine;
  page.click();
  await page.pass(3000);
  assert.deepEqual(page.flow.counts, once);
  retry();
  await page.pass(3000);
  assert.equal(page.requests.length, 8 + 2);
  assert.deepEqual(page.flow.counts, once);
});

test('以前来过（离线缓存已经在管这个页面）：一开始就登记，再试一次时不重复登记', async t => {
  Object.defineProperty(navigator, 'serviceWorker', { value: { controller: {} }, configurable: true });
  t.after(() => { delete (navigator as unknown as Record<string, unknown>).serviceWorker; });
  const page = await openPage(t, { net: offline });
  assert.equal(page.flow.counts.register, 1);
  await page.pass(10100);
  assert.equal(page.msg(), FAILED);
  page.net = fine;
  page.click();
  await page.pass(3000);
  assert.deepEqual(page.flow.counts, once);
  assert.ok(page.removed());
});

test('网络恢复（online）时自动再试一次；这一遍还不行就等人来点', async t => {
  const page = await openPage(t, { net: offline });
  await page.pass(10100);
  page.emit('window', 'online');
  assert.equal(page.msg(), null);
  await page.pass(10100);
  assert.equal(page.msg(), FAILED);
  assert.equal(page.requests.length, 16);
  page.emit('window', 'online');
  await page.pass(5000);
  assert.equal(page.msg(), FAILED);
  assert.equal(page.requests.length, 16);
  page.net = fine;
  page.click();
  await page.pass(3000);
  assert.deepEqual(page.flow.counts, once);
  assert.ok(page.removed());
});

for (const code of [404, 410]) {
  test(`文件已经不在了（HTTP ${code}）：提示游戏刚更新过，按钮是「重新打开」（整页刷新）`, async t => {
    const page = await openPage(t, { net: status(code) });
    await page.pass(500);
    assert.equal(page.msg(), UPDATED);
    assert.equal(page.button(), RELOAD);
    const requests = page.requests.length;
    page.emit('window', 'online');
    page.click();
    await page.pass(3000);
    assert.equal(page.reloads(), 1);
    assert.equal(page.requests.length, requests, '不该原地再下载');
    assert.equal(page.flow.counts.imported, 0);
  });
}

for (const [name, setup, startGame] of [
  ['游戏代码没取到（import 失败）', { importFails: true }, 0],
  ['游戏启动时出错', { startThrows: true }, 1],
] as const) {
  test(`${name}：按钮是「重新打开」（整页刷新），不会原地再试`, async t => {
    const page = await openPage(t, setup);
    await page.pass(1000);
    assert.equal(page.msg(), FAILED);
    assert.equal(page.button(), RELOAD);
    page.emit('window', 'online');
    page.click();
    await page.pass(3000);
    assert.equal(page.reloads(), 1);
    assert.equal(page.requests.length, 2);
    assert.equal(page.flow.counts.startGame, startGame);
    assert.equal(page.flow.counts.imported, 1);
  });
}

test('背景图还在下载：文件下完以后等它，它一好就启动，游戏直接拿它用', async t => {
  const page = await openPage(t, { art: 'loading' });
  await page.pass(3000);
  assert.equal(page.flow.counts.imported, 0);
  assert.equal(page.pct(), '90%');
  page.artLoaded();
  await page.pass(2000);
  assert.deepEqual(page.flow.counts, once);
  assert.deepEqual(page.flow.artAtStart, [true]);
  assert.ok(page.removed());
});

test('背景图一直不来：最多等 10 秒就启动，游戏自己再去拿', async t => {
  const page = await openPage(t, { art: 'loading' });
  await page.pass(9900);
  assert.equal(page.flow.counts.imported, 0);
  await page.pass(200);
  assert.deepEqual(page.flow.counts, once);
  assert.deepEqual(page.flow.artAtStart, [false]);
});

test('背景图早就好了：不多等', async t => {
  const page = await openPage(t);
  await page.pass(100);
  assert.equal(page.flow.startedAfter.length, 1);
  assert.ok(page.flow.startedAfter[0] <= 100, `文件一下完就该启动，实际是第 ${page.flow.startedAfter[0]} 毫秒`);
});

test('背景图只等一轮：再试一次时不会重新等 10 秒', async t => {
  const page = await openPage(t, { art: 'loading', net: offline });
  await page.pass(10100);
  assert.equal(page.msg(), FAILED);
  page.net = fine;
  page.click();
  await page.pass(100);
  assert.deepEqual(page.flow.counts, once);
  assert.deepEqual(page.flow.artAtStart, [false]);
});

test('?slow 的演示：再试一次时不从头再演', async t => {
  // 演示 30 秒；第 10.1 秒下载失败，马上点再试，这一遍很快下完：应该在第 30 秒（演示演完）启动，而不是第 40 秒
  const page = await openPage(t, { search: '?slow=30', net: offline });
  await page.pass(10100);
  assert.equal(page.msg(), FAILED);
  page.net = fine;
  page.click();
  await page.pass(19800); // 第 29.9 秒：文件早就下完了，演示还差一点
  assert.equal(page.flow.counts.imported, 0);
  await page.pass(200);
  assert.deepEqual(page.flow.counts, once);
  assert.deepEqual(page.flow.startedAfter, [30000]);
  assert.ok(page.neverWentBack());
});

test('?slow 的演示：文件早就下完了，进度也跟着演示慢慢走，演完才启动', async t => {
  const page = await openPage(t, { search: '?slow=10' });
  await page.pass(5000);
  assert.equal(page.requests.length, 2);
  // 演示演到一半：5% + 85% × 一半 ≈ 47%（文件其实一开始就下完了）
  const half = parseInt(page.pct(), 10);
  assert.ok(half >= 40 && half <= 50, `演示演到一半时应该在 47% 上下，实际是 ${half}%`);
  assert.equal(page.flow.counts.imported, 0);
  await page.pass(5200);
  assert.deepEqual(page.flow.counts, once);
  assert.ok(page.neverWentBack());
});

test('游戏代码取到以后进度走到 95%，第一个画面画出来才到 100%', async t => {
  const page = await openPage(t, { draws: false });
  await page.pass(3000);
  assert.equal(page.flow.counts.startGame, 1);
  assert.equal(page.pct(), '95%');
  assert.equal(page.removed(), false);
});

// ---------- 重新下载时：数据在来就不算卡住 ----------
// 加载器重新下载一个文件时，没超过以前下到的地方之前不报进度（画面上的数字不动）。
// 这时候数据明明在来，加载画面不该提示「网络有点慢」「好像卡住了，请重新打开」。
// 清单是 phaser-x.js 1000 字节 + a.png 500 字节。

test('第一遍正常地慢慢下（每块数据都让进度往前走）：纸签一直是平常的话，不会写「正在接着下载……」', async t => {
  // phaser 每 4 秒来 100 个字节，40 秒下完
  const page = await openPage(t, { net: url => (url.includes('phaser') ? drip(1000, 100, 4000) : fine(url)) });
  for (let second = 1; second <= 39; second++) {
    await page.pass(1000);
    assert.equal(page.msg(), null, `第 ${second} 秒不该弹提示`);
    assert.ok(['正在烧水……', '正在摆茶具……', '就快好了……'].includes(page.stage()), `第 ${second} 秒纸签上是「${page.stage()}」`);
  }
  await page.pass(4000);
  assert.deepEqual(page.flow.counts, once);
  assert.equal(page.requests.length, 2);
  assert.ok(page.removed());
});

test('某个文件卡住后自动重新下载：数据在来就不弹提示，纸签写「正在接着下载……」；追上以后照常往前走', async t => {
  let phaserRequests = 0;
  const page = await openPage(t, {
    net: url => {
      if (!url.includes('phaser')) return fine(url);
      // 第一次：0.8 秒下到 800 字节，然后一个字节都不来了；第二次：从头下，每秒只来 20 个字节
      return ++phaserRequests === 1 ? drip(1000, 100, 100, { stopAfter: 800 }) : drip(1000, 20, 1000);
    },
  });
  await page.pass(3000);
  assert.equal(page.pct(), '78%');
  await page.pass(13500); // 第 16.5 秒：这 15 秒真的没有数据，照常提示
  assert.equal(page.msg(), SLOW);
  await page.pass(5000); // 第 21.5 秒：第 20.8 秒加载器判定卡住，1 秒后重新下载
  assert.equal(page.stage(), RECONNECTING);
  await page.pass(2000); // 第 23.5 秒：第 22.8 秒来了重新下载的第一块数据
  assert.equal(page.requests.length, 3);
  assert.equal(page.msg(), null, '数据来了，「网络有点慢」的提示应该收起');
  assert.equal(page.stage(), CATCHING_UP);
  // 接下来 38 秒数据一直在来，但还没超过原来下到的 800 字节：数字不动，也不该弹任何提示
  //（没有这一条的话，第 46 秒会弹「好像卡住了，请点下面的按钮重新打开」）
  for (let second = 0; second < 38; second++) {
    await page.pass(1000);
    assert.equal(page.msg(), null, `第 ${24.5 + second} 秒不该弹提示`);
    assert.equal(page.stage(), CATCHING_UP);
    assert.equal(page.pct(), '78%');
  }
  await page.pass(2000); // 第 63.5 秒：第 62.8 秒超过了 800 字节，进度接着往前走，纸签换回平常的话
  assert.equal(page.stage(), '正在摆茶具……');
  assert.equal(page.pct(), '79%');
  await page.pass(12000); // 第 71.8 秒下完
  assert.deepEqual(page.flow.counts, once);
  assert.equal(page.requests.length, 3);
  assert.equal(page.reloads(), 0);
  assert.ok(page.removed());
  assert.ok(page.neverWentBack());
});

test('连接断了、马上又连上：数据一来，纸签就从「正在重新连接」换成「正在接着下载……」', async t => {
  let phaserRequests = 0;
  const page = await openPage(t, {
    net: url => {
      if (!url.includes('phaser')) return fine(url);
      // 第一次：0.7 秒下到 700 字节时连接断了；1 秒后重新连上，每 0.1 秒来 10 个字节
      return ++phaserRequests === 1 ? drip(1000, 100, 100, { failAfter: 700 }) : drip(1000, 10, 100);
    },
  });
  await page.pass(1500); // 第 1.5 秒：连接断了，还在等着重连
  assert.equal(page.stage(), RECONNECTING);
  await page.pass(500); // 第 2 秒：第 1.7 秒重新连上，第 1.8 秒数据就来了
  assert.equal(page.stage(), CATCHING_UP);
  await page.pass(6000); // 第 8 秒：还没追上原来下到的 700 字节
  assert.equal(page.stage(), CATCHING_UP);
  assert.equal(page.msg(), null);
  await page.pass(1500); // 第 9.5 秒：第 8.8 秒追上了
  assert.equal(page.stage(), '正在摆茶具……');
  await page.pass(5000); // 第 11.7 秒下完
  assert.deepEqual(page.flow.counts, once);
  assert.equal(page.requests.length, 3);
  assert.ok(page.neverWentBack());
});

test('重新下载到一半数据又不来了：从最后一块数据算起 15 秒「网络有点慢」；加载器还在重连时不说「好像卡住了」，试满以后给「再试一次」', async t => {
  let phaserRequests = 0;
  const page = await openPage(t, {
    net: url => {
      if (!url.includes('phaser')) return fine(url);
      phaserRequests++;
      if (phaserRequests === 1) return drip(1000, 100, 100, { stopAfter: 800 });
      // 第二次：来了 5 块数据（第 22.8 ～ 26.8 秒）就不来了；之后的请求都没有回音
      return phaserRequests === 2 ? drip(1000, 20, 1000, { stopAfter: 100 }) : silent(url);
    },
  });
  await page.pass(27500);
  assert.equal(page.msg(), null);
  assert.equal(page.stage(), CATCHING_UP);
  await page.pass(14000); // 第 41.5 秒：最后一块数据是第 26.8 秒来的，还不满 15 秒
  assert.equal(page.msg(), null);
  await page.pass(1000); // 第 42.5 秒
  assert.equal(page.msg(), SLOW);
  assert.equal(page.button(), RELOAD);
  await page.pass(5000); // 第 47.5 秒：第 46.8 秒加载器判定这一次卡住、准备重新连接。它还在管事，提示收起
  assert.equal(page.msg(), null);
  assert.equal(page.stage(), RECONNECTING);
  // 之后每一次请求都没有回音：「网络有点慢」会再出来，但加载器试满之前不说「好像卡住了，请重新打开」
  let slowAgain = false;
  for (let second = 0; second < 48; second++) {
    await page.pass(1000); // 第 48.5 ～ 95.5 秒
    assert.notEqual(page.msg(), STUCK, `第 ${48.5 + second} 秒不该说「好像卡住了」`);
    if (page.msg() === SLOW) slowAgain = true;
  }
  assert.ok(slowAgain, '15 秒没有动静时，「网络有点慢」应该再出来');
  await page.pass(1000); // 第 96.5 秒：第 95.8 秒试满了
  assert.equal(page.msg(), FAILED);
  assert.equal(page.button(), RETRY);
  assert.equal(page.reloads(), 0);
});

test('点了「再试一次」以后从头下、网很慢：数据在来就不弹提示，纸签写「正在接着下载……」，不刷新页面', async t => {
  let again = false;
  let phaserRequests = 0;
  const page = await openPage(t, {
    net: url => {
      if (!url.includes('phaser')) return fine(url);
      // 再试的这一遍：每秒只来 10 个字节，要 70 多秒才追上第一遍下到的地方
      if (again) return drip(1000, 10, 1000);
      // 第一遍：0.7 秒下到 700 字节时连接断了，之后一直连不上
      if (++phaserRequests === 1) return drip(1000, 100, 100, { failAfter: 700 });
      throw new TypeError('断网');
    },
  });
  await page.pass(12000);
  assert.equal(page.msg(), FAILED);
  assert.equal(page.button(), RETRY);
  assert.equal(page.pct(), '73%');
  assert.equal(page.requests.length, 5);

  again = true;
  page.click(); // 第 12 秒
  await page.pass(1500);
  assert.equal(page.stage(), CATCHING_UP);
  //（没有这一条的话，第 27 秒会弹「网络有点慢」，第 57 秒会弹「好像卡住了，请点下面的按钮重新打开」）
  for (let second = 0; second < 60; second++) {
    await page.pass(1000);
    assert.equal(page.msg(), null, `第 ${14.5 + second} 秒不该弹提示`);
    assert.equal(page.stage(), CATCHING_UP);
    assert.equal(page.pct(), '73%');
  }
  assert.equal(page.requests.length, 7, '这一遍数据一直在来，不该有重试');
  await page.pass(11000); // 第 84.5 秒：第 83 秒超过了第一遍下到的 700 字节，纸签换回平常的话
  assert.equal(page.msg(), null);
  assert.equal(page.stage(), '正在摆茶具……');
  await page.pass(30000); // 第 112 秒下完
  assert.deepEqual(page.flow.counts, once);
  assert.equal(page.requests.length, 7);
  assert.equal(page.reloads(), 0);
  assert.ok(page.removed());
  assert.ok(page.neverWentBack());
});

test('一个字节都不来：15 秒「网络有点慢」；加载器一次次重连期间不说「好像卡住了」；试满（90 秒）以后给「再试一次」', async t => {
  const page = await openPage(t, { net: silent });
  await page.pass(14500);
  assert.equal(page.msg(), null);
  await page.pass(1500); // 第 16 秒
  assert.equal(page.msg(), SLOW);
  assert.equal(page.button(), RELOAD);
  await page.pass(5000); // 第 21 秒：第 20 秒加载器判定卡住、准备重新连接。它还在管事，提示收起，纸签写「正在重新连接」
  assert.equal(page.stage(), RECONNECTING);
  assert.equal(page.msg(), null);
  await page.pass(15000); // 第 36 秒：又 15 秒没有动静
  assert.equal(page.msg(), SLOW);
  assert.equal(page.button(), RELOAD);
  // 加载器在第 41、64 秒各重连一次，第 90 秒试满。这期间不说「好像卡住了，请重新打开」（那是整页刷新），
  // 等加载器自己给出「再试一次」（不刷新页面）
  for (let second = 37; second <= 89; second++) {
    await page.pass(1000);
    assert.notEqual(page.msg(), STUCK, `第 ${second} 秒不该说「好像卡住了」`);
  }
  await page.pass(1200); // 第 90.2 秒
  assert.equal(page.msg(), FAILED);
  assert.equal(page.button(), RETRY);
  assert.equal(page.reloads(), 0);
});

test('加载器已经交了差、游戏代码一直没动静：45 秒以后还是会说「好像卡住了」', async t => {
  // 文件都下完了，但第一个画面一直没画出来（没有人再报进度）
  const page = await openPage(t, { draws: false });
  await page.pass(3000);
  assert.equal(page.pct(), '95%');
  await page.pass(13000); // 第 16 秒
  assert.equal(page.msg(), SLOW);
  await page.pass(30000); // 第 46 秒
  assert.equal(page.msg(), STUCK);
  assert.equal(page.button(), RELOAD);
});

test('切到后台的时间不算卡住：回到前台满 20 秒还没数据，才放弃这一次、重新下载', async t => {
  const page = await openPage(t, { net: silent });
  await page.pass(14000);
  page.setVisible(false);
  await page.pass(60000); // 在后台待了 60 秒（这里计时器照走；真手机上是冻住的，回来一起响，结果一样）
  assert.equal(page.requests.length, 2, '在后台时不该把正在下的文件当成卡住');
  assert.equal(page.msg(), null);
  page.setVisible(true);
  await page.pass(14000);
  assert.equal(page.requests.length, 2);
  assert.equal(page.msg(), null, '回来不满 15 秒，加载画面不该弹「网络有点慢」');
  await page.pass(5900); // 回来 19.9 秒
  assert.equal(page.requests.length, 2);
  assert.notEqual(page.stage(), '网络有点慢，正在重新连接……');
  await page.pass(200); // 回来 20.1 秒：这才算卡住
  assert.equal(page.stage(), '网络有点慢，正在重新连接……');
  await page.pass(1000); // 等 1 秒后重新下载
  assert.equal(page.requests.length, 4);
});

test('回到前台了但 visibilitychange 还没轮到（加载器的计时器先响）：也不算卡住', async t => {
  const page = await openPage(t, { net: silent });
  await page.pass(14000);
  page.setVisible(false);
  await page.pass(60000); // 第 74 秒。加载器的计时在第 20、40、60 秒各看过一次，下一次是第 80 秒
  page.becomeVisibleQuietly();
  await page.pass(7500); // 第 81.5 秒：第 80 秒那次看的时候才发现已经回来了，从那一刻起重新数 20 秒
  assert.equal(page.requests.length, 2);
  assert.notEqual(page.stage(), '网络有点慢，正在重新连接……');
  await page.pass(18400); // 第 99.9 秒
  assert.equal(page.requests.length, 2);
  await page.pass(1200); // 第 101.1 秒：第 100 秒算卡住，等 1 秒后重新下载
  assert.equal(page.requests.length, 4);
});
