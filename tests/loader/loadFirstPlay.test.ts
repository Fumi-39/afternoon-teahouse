import assert from 'node:assert/strict';
import test from 'node:test';
import { setImmediate as nextTurn, setTimeout as delay } from 'node:timers/promises';
import { loadFirstPlay, LoadError } from '../../src/systems/loader/loadFirstPlay.ts';
import type { FirstPlayManifest, LoadFailure, LoadOptions, LoadProgress } from '../../src/systems/loader/types.ts';

const baseUrl = 'https://example.invalid/teahouse/';
const assetPath = 'assets/game.js';
const oneFile: FirstPlayManifest = { files: [[assetPath, 8]] };
type RetryInfo = Parameters<NonNullable<LoadOptions['onRetry']>>[0];

function options(fetchImpl: typeof fetch, overrides: Partial<LoadOptions> = {}): LoadOptions {
  return { baseUrl, fetchImpl, stallMs: 80, retryDelayMs: () => 0, ...overrides };
}

function chunks(sizes: number[], failure?: Error): Response {
  let index = 0;
  return new Response(new ReadableStream<Uint8Array>({
    pull(controller) {
      if (index < sizes.length) {
        controller.enqueue(new Uint8Array(sizes[index++]));
      } else if (failure) {
        controller.error(failure);
      } else {
        controller.close();
      }
    },
  }, { highWaterMark: 0 }));
}

function expectedError(kind: LoadFailure, path: string | null, status: number | null = null) {
  return (error: unknown) => {
    assert.ok(error instanceof LoadError);
    assert.ok(error instanceof Error);
    assert.equal(error.kind, kind);
    assert.equal(error.path, path);
    assert.equal(error.status, status);
    return true;
  };
}

function checkProgress(history: LoadProgress[], totalBytes: number, filesTotal: number) {
  let loadedBytes = 0;
  let fraction = 0;
  let filesDone = 0;
  for (const item of history) {
    assert.equal(item.totalBytes, totalBytes);
    assert.equal(item.filesTotal, filesTotal);
    assert.ok(item.loadedBytes >= loadedBytes && item.loadedBytes <= totalBytes);
    assert.ok(item.fraction >= fraction && item.fraction <= 1);
    assert.ok(item.filesDone >= filesDone && item.filesDone <= filesTotal);
    if (item.filesDone < filesTotal) assert.ok(item.fraction < 1);
    ({ loadedBytes, fraction, filesDone } = item);
  }
  assert.deepEqual(history.at(-1), {
    loadedBytes: totalBytes, totalBytes, fraction: 1, filesDone: filesTotal, filesTotal,
  });
}

test('清单为 null、undefined 或空数组时，只报一次完成', async () => {
  for (const manifest of [null, undefined, { files: [] }]) {
    const history: LoadProgress[] = [];
    let calls = 0;
    await loadFirstPlay(manifest, options(async () => {
      calls++;
      return chunks([]);
    }, { onProgress: item => history.push({ ...item }) }));
    assert.equal(calls, 0);
    assert.equal(history.length, 1);
    checkProgress(history, 0, 0);
  }
});

test('每块数据都按字节更新进度', async () => {
  const history: LoadProgress[] = [];
  await loadFirstPlay(oneFile, options(async () => chunks([1, 2, 2, 3]), {
    onProgress: item => history.push({ ...item }),
  }));
  for (const bytes of [1, 3, 5]) {
    assert.ok(history.some(item => item.loadedBytes === bytes && item.fraction === bytes / 8));
  }
  checkProgress(history, 8, 1);
});

test('按清单顺序取文件，正在读正文的请求也占用并发名额', async () => {
  const files: [string, number][] = Array.from({ length: 8 }, (_, i) => [`assets/${i}.js`, 1]);
  for (const concurrency of [2, undefined]) {
    const urls: string[] = [];
    let active = 0;
    let peak = 0;
    await loadFirstPlay({ files }, options(async url => {
      urls.push(String(url));
      peak = Math.max(peak, ++active);
      return new Response(new ReadableStream<Uint8Array>({
        async pull(controller) {
          await nextTurn();
          controller.enqueue(new Uint8Array(1));
          controller.close();
          active--;
        },
      }, { highWaterMark: 0 }));
    }, { concurrency }));
    assert.ok(peak <= (concurrency ?? 3));
    assert.deepEqual(urls, files.map(([path]) => baseUrl + path));
  }
});

test('网络和 HTTP 500 错误可重试，重试编号从 1 开始', async () => {
  const retries: RetryInfo[] = [];
  const delays: number[] = [];
  let calls = 0;
  await loadFirstPlay(oneFile, options(async () => {
    calls++;
    if (calls === 1) throw new TypeError('网络中断');
    if (calls === 2) return new Response(null, { status: 500 });
    return chunks([8]);
  }, {
    onRetry: info => retries.push({ ...info }),
    retryDelayMs(attempt) {
      delays.push(attempt);
      return 0;
    },
  }));
  assert.equal(calls, 3);
  assert.deepEqual(delays, [1, 2]);
  assert.deepEqual(retries, [
    { path: assetPath, attempt: 1, reason: 'network' },
    { path: assetPath, attempt: 2, reason: 'http' },
  ]);
});

for (const status of [404, 410]) {
  test(`HTTP ${status} 马上失败，保留原始文件路径和状态码`, async () => {
    let calls = 0;
    const retries: RetryInfo[] = [];
    await assert.rejects(loadFirstPlay(oneFile, options(async () => {
      calls++;
      return new Response(null, { status });
    }, { onRetry: info => retries.push(info) })), expectedError('http', assetPath, status));
    assert.equal(calls, 1);
    assert.deepEqual(retries, []);
  });
}

for (const phase of ['响应头', '正文']) {
  test(`等不到${phase}时放弃本次请求，超出重试次数后报告 stalled`, async () => {
    const signals: AbortSignal[] = [];
    const retries: RetryInfo[] = [];
    await assert.rejects(loadFirstPlay(oneFile, options(async (_url, init) => {
      signals.push(init!.signal!);
      if (phase === '响应头') return new Promise<Response>(() => {});
      return new Response(new ReadableStream<Uint8Array>());
    }, {
      stallMs: 35, retries: 1, onRetry: info => retries.push({ ...info }),
    })), expectedError('stalled', assetPath));
    assert.deepEqual(retries, [{ path: assetPath, attempt: 1, reason: 'stalled' }]);
    assert.equal(signals.length, 2);
    assert.ok(signals.every(signal => signal.aborted));
  });
}

test('读取正文期间取消会中止请求，结束后也没有回调', async () => {
  const controller = new AbortController();
  const partial = Promise.withResolvers<void>();
  const signals: AbortSignal[] = [];
  const history: LoadProgress[] = [];
  const retries: RetryInfo[] = [];
  const loading = loadFirstPlay(oneFile, options(async (_url, init) => {
    signals.push(init!.signal!);
    return new Response(new ReadableStream<Uint8Array>({
      start(stream) { stream.enqueue(new Uint8Array(2)); },
    }));
  }, {
    signal: controller.signal,
    onProgress(item) {
      history.push({ ...item });
      if (item.loadedBytes === 2) partial.resolve();
    },
    onRetry: info => retries.push(info),
  }));
  await partial.promise;
  controller.abort();
  await assert.rejects(loading, expectedError('aborted', null));
  const count = history.length;
  await delay(100);
  assert.equal(signals.length, 1);
  assert.ok(signals[0].aborted);
  assert.equal(history.length, count);
  assert.deepEqual(retries, []);
});

test('重试等待期间取消会阻止下一次请求', async () => {
  const controller = new AbortController();
  const retryStarted = Promise.withResolvers<void>();
  let calls = 0;
  const retries: RetryInfo[] = [];
  const loading = loadFirstPlay(oneFile, options(async () => {
    calls++;
    throw new TypeError('断开');
  }, {
    signal: controller.signal,
    retryDelayMs: () => 50,
    onRetry(info) {
      retries.push({ ...info });
      retryStarted.resolve();
    },
  }));
  await retryStarted.promise;
  controller.abort();
  await assert.rejects(loading, expectedError('aborted', null));
  await delay(75);
  assert.equal(calls, 1);
  assert.deepEqual(retries, [{ path: assetPath, attempt: 1, reason: 'network' }]);
});

test('调用前已取消时立即拒绝', async () => {
  const controller = new AbortController();
  controller.abort();
  let calls = 0;
  await assert.rejects(loadFirstPlay(oneFile, options(async () => {
    calls++;
    return chunks([8]);
  }, { signal: controller.signal })), expectedError('aborted', null));
  assert.equal(calls, 0);
});

test('已经读过的字节在重试时不会倒退或重复计入', async () => {
  const history: LoadProgress[] = [];
  const retries: RetryInfo[] = [];
  let calls = 0;
  await loadFirstPlay(oneFile, options(async () => {
    calls++;
    return calls === 1 ? chunks([5], new TypeError('流中断')) : chunks([1, 2, 3, 2]);
  }, {
    onProgress: item => history.push({ ...item }),
    onRetry: info => retries.push({ ...info }),
  }));
  assert.deepEqual(retries, [{ path: assetPath, attempt: 1, reason: 'network' }]);
  assert.equal(calls, 2);
  assert.ok(history.some(item => item.loadedBytes === 5));
  assert.ok(history.some(item => item.loadedBytes === 6 && item.fraction === 6 / 8));
  checkProgress(history, 8, 1);
});

test('没有正文流时通过 arrayBuffer 读取', async () => {
  const history: LoadProgress[] = [];
  let calls = 0;
  const response = new Response(null);
  response.arrayBuffer = async () => {
    calls++;
    return new ArrayBuffer(8);
  };
  await loadFirstPlay(oneFile, options(async () => response, {
    onProgress: item => history.push({ ...item }),
  }));
  assert.equal(calls, 1);
  checkProgress(history, 8, 1);
});

test('逐段编码中文、空格和井号，使用默认 HTTP 缓存', async () => {
  let requestedUrl = '';
  let requestOptions: RequestInit | undefined;
  await loadFirstPlay({ files: [['assets/茶 具/杯#1.png', 1]] }, options(async (url, init) => {
    requestedUrl = String(url);
    requestOptions = init;
    return chunks([1]);
  }));
  assert.equal(requestedUrl, baseUrl + 'assets/%E8%8C%B6%20%E5%85%B7/%E6%9D%AF%231.png');
  assert.equal(requestOptions?.cache, undefined);
});

test('一个文件彻底失败时取消并发请求，迟到的响应不再触发回调', async () => {
  const peerStarted = Promise.withResolvers<void>();
  const lateResponse = Promise.withResolvers<Response>();
  const peerSignals: AbortSignal[] = [];
  const urls: string[] = [];
  const history: LoadProgress[] = [];
  const retries: RetryInfo[] = [];
  await assert.rejects(loadFirstPlay({ files: [[assetPath, 4], ['assets/peer.js', 2], ['assets/next.js', 1]] },
    options(async (url, init) => {
      urls.push(String(url));
      if (String(url) === baseUrl + assetPath) {
        await peerStarted.promise;
        return new Response(null, { status: 404 });
      }
      peerSignals.push(init!.signal!);
      peerStarted.resolve();
      return lateResponse.promise;
    }, {
      concurrency: 2,
      onProgress: item => history.push({ ...item }),
      onRetry: info => retries.push(info),
    })), expectedError('http', assetPath, 404));
  const count = history.length;
  assert.ok(peerSignals[0].aborted);
  lateResponse.resolve(chunks([2]));
  await nextTurn();
  assert.deepEqual(urls, [baseUrl + assetPath, baseUrl + 'assets/peer.js']);
  assert.equal(history.length, count);
  assert.deepEqual(retries, []);
});

test('进度回调和重试回调抛错不妨碍完成', async () => {
  let calls = 0;
  let retryCalls = 0;
  const history: LoadProgress[] = [];
  await loadFirstPlay(oneFile, options(async () => {
    if (++calls === 1) throw new TypeError('离线');
    return chunks([4, 4]);
  }, {
    onRetry() {
      retryCalls++;
      throw new Error('重试提示出错');
    },
    onProgress(item) {
      history.push({ ...item });
      throw new Error('绘制进度出错');
    },
  }));
  assert.equal(retryCalls, 1);
  checkProgress(history, 8, 1);
});

test('实际文件偏小在读完时补满，偏大按清单封顶', async () => {
  const history: LoadProgress[] = [];
  const files: [string, number][] = [['assets/long.js', 2], ['assets/short.js', 6], ['assets/tail.js', 2]];
  await loadFirstPlay({ files }, options(async url => {
    return String(url).endsWith('/long.js') ? chunks([1, 9]) : chunks([2]);
  }, { concurrency: 1, onProgress: item => history.push({ ...item }) }));
  assert.ok(history.filter(item => item.filesDone === 0).every(item => item.loadedBytes <= 2));
  assert.ok(history.some(item => item.filesDone === 1 && item.loadedBytes === 4 && item.fraction === 4 / 10));
  assert.ok(history.some(item => item.filesDone === 2 && item.loadedBytes === 8 && item.fraction === 8 / 10));
  checkProgress(history, 10, 3);
});

test('清单全是零字节文件时，读完所有文件才报完成', async () => {
  const history: LoadProgress[] = [];
  await loadFirstPlay({ files: [['assets/a', 0], ['assets/b', 0]] }, options(async () => chunks([]), {
    concurrency: 1, onProgress: item => history.push({ ...item }),
  }));
  checkProgress(history, 0, 2);
});

// ---------- onActivity：每来一块数据说一声（重新下载时进度不动，画面靠它知道没有卡住）----------

test('每收到一块数据都调用 onActivity：重新下载时进度不动也照样调用，排在这块数据的 onProgress 后面', async () => {
  const events: string[] = [];
  let calls = 0;
  await loadFirstPlay(oneFile, options(async () => {
    calls++;
    return calls === 1 ? chunks([5], new TypeError('流中断')) : chunks([2, 2, 2, 2]);
  }, {
    onProgress: item => events.push(`进度 ${item.loadedBytes}`),
    onRetry: () => events.push('重试'),
    onActivity: () => events.push('数据'),
  }));
  assert.deepEqual(events, [
    '进度 0',
    '进度 5', '数据',
    '重试',
    '数据', '数据', // 第二次下载的前 4 个字节：没超过上次下到的 5 个字节，进度不动，但数据在来
    '进度 6', '数据',
    '进度 8', '数据',
    '进度 8', // 文件读完
  ]);
});

test('onActivity 抛错不妨碍完成；没有数据的时候（等响应头、等重试）不调用', async () => {
  let activity = 0;
  let calls = 0;
  const history: LoadProgress[] = [];
  await loadFirstPlay(oneFile, options(async () => {
    if (++calls === 1) throw new TypeError('离线');
    if (calls === 2) return new Response(null, { status: 500 });
    return chunks([4, 4]);
  }, {
    onProgress: item => history.push({ ...item }),
    onActivity() {
      activity++;
      throw new Error('画面出错');
    },
  }));
  assert.equal(calls, 3);
  assert.equal(activity, 2);
  checkProgress(history, 8, 1);
});

test('取消以后不再调用 onActivity', async () => {
  const controller = new AbortController();
  const first = Promise.withResolvers<void>();
  let body!: ReadableStreamDefaultController<Uint8Array>;
  let activity = 0;
  const loading = loadFirstPlay(oneFile, options(async () => new Response(new ReadableStream<Uint8Array>({
    start(stream) {
      body = stream;
      stream.enqueue(new Uint8Array(2));
    },
  })), {
    signal: controller.signal,
    onActivity() {
      activity++;
      first.resolve();
    },
  }));
  await first.promise;
  controller.abort();
  await assert.rejects(loading, expectedError('aborted', null));
  try {
    body.enqueue(new Uint8Array(2));
  } catch {
    // 流已经被取消，塞不进去也算对
  }
  await delay(30);
  assert.equal(activity, 1);
});

// ---------- 下面几条用假时钟（node:test 的 mock.timers）：时间由测试来拨，不真的等 ----------
// 假时钟只换掉 setTimeout / clearTimeout / Date；nextTurn（setImmediate）还是真的，用来让排着队的 Promise 先跑完。

type Clock = { enable(options: { apis: string[]; now: number }): void; tick(ms: number): void };
const clockStart = 1_700_000_000_000;

function fakeClock(t: { mock: { timers: Clock } }) {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: clockStart });
  return {
    /** 从测试开始到现在过了多少毫秒 */
    at: () => Date.now() - clockStart,
    /** 往前拨 ms 毫秒，再让排着队的 Promise 跑完 */
    async pass(ms: number) {
      t.mock.timers.tick(ms);
      for (let i = 0; i < 3; i++) await nextTurn();
    },
  };
}

// 永远等不到响应头的请求
const noAnswer: typeof fetch = () => new Promise<Response>(() => {});

// 记下加载器最后的结果，不用 await 就能随时看
function outcomeOf(loading: Promise<void>) {
  const outcome = { state: 'pending' };
  loading.then(
    () => { outcome.state = 'done'; },
    error => { outcome.state = error instanceof LoadError ? error.kind : 'other'; },
  );
  return outcome;
}

for (const [name, lastResumeAt] of [
  ['没有 lastResumeAt', undefined],
  ['lastResumeAt 返回 0（从没切出去过）', () => 0],
  ['lastResumeAt 自己抛错', () => { throw new Error('读不到'); }],
  ['lastResumeAt 返回 NaN', () => Number.NaN],
] as const) {
  test(`${name}：和原来一样，满 stallMs 就算卡住`, async t => {
    const clock = fakeClock(t);
    const retries: number[] = [];
    const outcome = outcomeOf(loadFirstPlay(oneFile, options(noAnswer, {
      retries: 1, lastResumeAt, onRetry: () => retries.push(clock.at()),
    })));
    await clock.pass(79);
    assert.deepEqual(retries, []);
    await clock.pass(1);
    assert.deepEqual(retries, [80]);
    for (let i = 0; i < 20 && outcome.state === 'pending'; i++) await clock.pass(10);
    assert.equal(outcome.state, 'stalled');
    assert.equal(retries.length, 1);
  });
}

test('刚从后台回到前台不算卡住：回来以后满 stallMs 才重试', async t => {
  const clock = fakeClock(t);
  let resumedAt = 0;
  const signals: AbortSignal[] = [];
  const retries: number[] = [];
  const outcome = outcomeOf(loadFirstPlay(oneFile, options(async (_url, init) => {
    signals.push(init!.signal!);
    return new Promise<Response>(() => {});
  }, {
    retries: 1, lastResumeAt: () => resumedAt, onRetry: () => retries.push(clock.at()),
  })));
  await clock.pass(50);
  resumedAt = Date.now(); // 第 50 毫秒：页面回到前台
  await clock.pass(30); // 第 80 毫秒：计时到点，但回到前台才 30 毫秒
  assert.deepEqual(retries, []);
  assert.equal(signals[0].aborted, false);
  await clock.pass(49); // 第 129 毫秒
  assert.deepEqual(retries, []);
  await clock.pass(1); // 第 130 毫秒：回到前台满 80 毫秒，还是没数据，这才算卡住
  assert.deepEqual(retries, [130]);
  assert.ok(signals[0].aborted);
  // 之后没有再切出去：下一次照常满 80 毫秒就算卡住，重试次数用完后报 stalled
  for (let i = 0; i < 20 && outcome.state === 'pending'; i++) await clock.pass(10);
  assert.equal(outcome.state, 'stalled');
  assert.equal(signals.length, 2);
  assert.ok(clock.at() <= 230);
});

test('页面还在后台时一直不算卡住，回到前台后满 stallMs 才算', async t => {
  const clock = fakeClock(t);
  let hidden = true;
  let resumedAt = 0;
  const outcome = outcomeOf(loadFirstPlay(oneFile, options(noAnswer, {
    retries: 0,
    // main.ts 的做法：页面还在后台时，就当成「刚刚回来」
    lastResumeAt: () => (hidden ? Date.now() : resumedAt),
  })));
  await clock.pass(400); // 在后台待了 400 毫秒（5 个 stallMs）
  assert.equal(outcome.state, 'pending');
  hidden = false;
  resumedAt = Date.now(); // 第 400 毫秒回到前台
  await clock.pass(79);
  assert.equal(outcome.state, 'pending');
  await clock.pass(1); // 第 480 毫秒：回到前台满 80 毫秒
  assert.equal(outcome.state, 'stalled');
});

test('回到前台后收到数据照常重新计时，之后再卡住也是等满 stallMs', async t => {
  const clock = fakeClock(t);
  let resumedAt = 0;
  let body!: ReadableStreamDefaultController<Uint8Array>;
  const history: LoadProgress[] = [];
  const outcome = outcomeOf(loadFirstPlay(oneFile, options(async () => new Response(
    new ReadableStream<Uint8Array>({ start(controller) { body = controller; } }),
  ), {
    retries: 0, lastResumeAt: () => resumedAt, onProgress: item => history.push({ ...item }),
  })));
  await clock.pass(60);
  body.enqueue(new Uint8Array(3)); // 第 60 毫秒来了 3 个字节：计时重新开始，下次到点是第 140 毫秒
  await clock.pass(40);
  assert.equal(history.at(-1)?.loadedBytes, 3);
  resumedAt = Date.now(); // 第 100 毫秒回到前台
  await clock.pass(40); // 第 140 毫秒：到点了，但回到前台才 40 毫秒
  assert.equal(outcome.state, 'pending');
  await clock.pass(39); // 第 179 毫秒
  assert.equal(outcome.state, 'pending');
  await clock.pass(1); // 第 180 毫秒：回到前台满 80 毫秒
  assert.equal(outcome.state, 'stalled');
});

test('回到前台后改期的那次计时，数据一来就作废：后面不会被它误判成卡住', async t => {
  const clock = fakeClock(t);
  let resumedAt = 0;
  let body!: ReadableStreamDefaultController<Uint8Array>;
  const history: LoadProgress[] = [];
  const retries: number[] = [];
  const outcome = outcomeOf(loadFirstPlay(oneFile, options(async () => new Response(
    new ReadableStream<Uint8Array>({ start(controller) { body = controller; } }),
  ), {
    retries: 1, lastResumeAt: () => resumedAt,
    onProgress: item => history.push({ ...item }),
    onRetry: () => retries.push(clock.at()),
  })));
  await clock.pass(0); // 响应头在第 0 毫秒到：计时从这里开始，第 80 毫秒到点
  await clock.pass(50);
  resumedAt = Date.now(); // 第 50 毫秒回到前台
  await clock.pass(30); // 第 80 毫秒：到点了，但回到前台才 30 毫秒 → 改到第 130 毫秒再看
  assert.deepEqual(retries, []);
  await clock.pass(20);
  body.enqueue(new Uint8Array(3)); // 第 100 毫秒来了数据
  await clock.pass(0); // 让加载器把这块数据读走：计时重新开始（第 180 毫秒到点），第 130 毫秒那次应该作废
  assert.equal(history.at(-1)?.loadedBytes, 3);
  await clock.pass(30); // 第 130 毫秒
  assert.deepEqual(retries, [], '数据刚来过 30 毫秒，不该算卡住');
  assert.equal(outcome.state, 'pending');
  await clock.pass(40); // 第 170 毫秒
  body.enqueue(new Uint8Array(5));
  body.close();
  await clock.pass(0);
  assert.equal(outcome.state, 'done');
  assert.deepEqual(retries, []);
  checkProgress(history, 8, 1);
});

test('重试的那一次下载也一样：刚回到前台不算卡住', async t => {
  const clock = fakeClock(t);
  let resumedAt = 0;
  const calls: number[] = [];
  const retries: Array<[number, LoadFailure]> = [];
  void outcomeOf(loadFirstPlay(oneFile, options(async () => {
    calls.push(clock.at());
    // 第一次马上断开；重试的那一次一直等不到响应
    if (calls.length === 1) throw new TypeError('断开');
    return new Promise<Response>(() => {});
  }, {
    retries: 2, lastResumeAt: () => resumedAt,
    onRetry: info => retries.push([clock.at(), info.reason]),
  })));
  await clock.pass(0); // 第一次失败，准备重试
  await clock.pass(0); // 重试等待（0 毫秒）到点，第二次请求在第 0 毫秒发出：第 80 毫秒到点
  assert.deepEqual(calls, [0, 0]);
  await clock.pass(50);
  resumedAt = Date.now(); // 第 50 毫秒回到前台
  await clock.pass(30); // 第 80 毫秒：到点了，但回到前台才 30 毫秒
  assert.deepEqual(retries, [[0, 'network']]);
  await clock.pass(49); // 第 129 毫秒
  assert.deepEqual(retries, [[0, 'network']]);
  await clock.pass(1); // 第 130 毫秒：回到前台满 80 毫秒，还是没数据，这才算卡住
  assert.deepEqual(retries, [[0, 'network'], [130, 'stalled']]);
});

test('默认的重试节奏：隔 1 秒、3 秒、6 秒各再试一次，试满 4 次才报错', async t => {
  const clock = fakeClock(t);
  const calls: number[] = [];
  const retries: RetryInfo[] = [];
  // 不用 options()：这里要的就是默认的 retries、retryDelayMs 和 stallMs
  const loading = loadFirstPlay(oneFile, {
    baseUrl,
    fetchImpl: async () => {
      calls.push(clock.at());
      throw new TypeError('断网');
    },
    onRetry: info => retries.push({ ...info }),
  });
  const outcome = outcomeOf(loading);
  await clock.pass(0);
  assert.deepEqual(calls, [0]);
  await clock.pass(999);
  assert.deepEqual(calls, [0]);
  await clock.pass(1);
  assert.deepEqual(calls, [0, 1000]);
  await clock.pass(2999);
  assert.deepEqual(calls, [0, 1000]);
  await clock.pass(1);
  assert.deepEqual(calls, [0, 1000, 4000]);
  await clock.pass(5999);
  assert.deepEqual(calls, [0, 1000, 4000]);
  assert.equal(outcome.state, 'pending');
  await clock.pass(1);
  assert.deepEqual(calls, [0, 1000, 4000, 10000]);
  assert.equal(outcome.state, 'network');
  assert.deepEqual(retries, [1, 2, 3].map(attempt => ({ path: assetPath, attempt, reason: 'network' })));
  await assert.rejects(loading, expectedError('network', assetPath));
});

test('默认 20 秒没有数据才算卡住', async t => {
  const clock = fakeClock(t);
  const retries: number[] = [];
  void outcomeOf(loadFirstPlay(oneFile, {
    baseUrl, fetchImpl: noAnswer, onRetry: () => retries.push(clock.at()),
  }));
  await clock.pass(19999);
  assert.deepEqual(retries, []);
  await clock.pass(1);
  assert.deepEqual(retries, [20000]);
});
