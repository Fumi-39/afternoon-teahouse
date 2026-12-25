import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import test, { type TestContext } from 'node:test';
import type { PwaController } from '../../src/systems/pwa/types.ts';

const source = new URL('../../src/systems/pwa/register.ts', import.meta.url);
let pageNumber = 0;
registerHooks({
  load(url, context, nextLoad) {
    if (!url.startsWith(source.href + '?')) return nextLoad(url, context);
    return {
      format: 'module-typescript',
      source: readFileSync(source, 'utf8')
        .replaceAll('import.meta.env.PROD', url.includes('dev=true') ? 'false' : 'true')
        .replaceAll('import.meta.env.BASE_URL', "'/teahouse/'"),
      shortCircuit: true,
    };
  },
});

const turn = () => new Promise<void>(resolve => setImmediate(resolve));

class Worker extends EventTarget {
  state: ServiceWorkerState = 'activated';
  postMessage(_data: unknown, _ports?: MessagePort[]) {}
}

async function openPage(t: TestContext, dev = false) {
  const reg = Object.assign(new EventTarget(), {
    active: new Worker() as Worker | null,
    installing: null as Worker | null,
    waiting: null as Worker | null,
    update: async () => {},
  });
  const container = Object.assign(new EventTarget(), {
    controller: reg.active,
    register: async (_url: string) => reg,
  });
  let reloads = 0;
  function installGlobal(key: string, value: unknown) {
    const saved = Object.getOwnPropertyDescriptor(globalThis, key);
    Object.defineProperty(globalThis, key, { value, configurable: true });
    t.after(() => {
      if (saved) Object.defineProperty(globalThis, key, saved);
      else Reflect.deleteProperty(globalThis, key);
    });
  }
  installGlobal('navigator', { serviceWorker: container });
  installGlobal('location', { protocol: 'https:', hostname: 'example.org' });
  installGlobal('document', new EventTarget());
  installGlobal('window', { location: { reload() { reloads++; } } });
  const { pwa }: { pwa: PwaController } = await import(`${source.href}?page=${++pageNumber}&dev=${dev}`);
  function changeController(worker: Worker) {
    container.controller = worker;
    container.dispatchEvent(new Event('controllerchange'));
  }
  return { pwa, reg, container, changeController, reloads: () => reloads };
}

for (const [core, later, expected] of [
  [true, true, 'ready'], [true, false, 'partial'], [false, true, 'none'], [false, false, 'none'],
] as const) {
  test(`STATUS core=${core}、later=${later} 时页面得到 ${expected}`, async t => {
    const { pwa, container } = await openPage(t);
    container.controller!.postMessage = (data, ports) => {
      assert.deepEqual(data, { type: 'STATUS' });
      ports![0].postMessage({ type: 'STATUS', core, later });
    };
    assert.equal(await pwa.offlineStatus(), expected);
  });
}

test('没有管家、发消息失败、回信来自已换掉的管家时都返回 none', async t => {
  const { pwa, container, changeController } = await openPage(t);
  const worker = container.controller!;
  container.controller = null;
  assert.equal(await pwa.offlineStatus(), 'none');
  changeController(worker);
  worker.postMessage = () => { throw new Error('消息发不出去'); };
  assert.equal(await pwa.offlineStatus(), 'none');
  worker.postMessage = (_data, ports) => {
    changeController(new Worker());
    ports![0].postMessage({ type: 'STATUS', core: true, later: true });
  };
  assert.equal(await pwa.offlineStatus(), 'none');
});

test('旧管家不回 STATUS 时，页面最多等三秒', async t => {
  const { pwa } = await openPage(t);
  t.mock.timers.enable({ apis: ['setTimeout'] });
  let settled = false;
  const status = pwa.offlineStatus().then(value => { settled = true; return value; });
  t.mock.timers.tick(2999);
  await turn();
  assert.equal(settled, false);
  t.mock.timers.tick(1);
  assert.equal(await status, 'none');
});

test('开发模式沿用旧页面的管家时仍报告 none', async t => {
  const { pwa, container } = await openPage(t, true);
  let asked = false;
  container.controller!.postMessage = (_data, ports) => {
    asked = true;
    ports![0].postMessage({ type: 'STATUS', core: true, later: true });
  };
  assert.equal(await pwa.offlineStatus(), 'none');
  assert.equal(asked, false);
});

test('登记立即返回，登记一直没结束也能继续游戏', async t => {
  const { pwa, reg, container } = await openPage(t);
  let finish!: (value: typeof reg) => void;
  container.register = () => new Promise(resolve => { finish = resolve; });
  await pwa.register();
  finish(reg);
});

for (const succeedOn of [2, 3, Infinity]) {
  const outcome = Number.isFinite(succeedOn) ? `第 ${succeedOn} 次成功后停止` : '三次都失败后停止';
  test(`登记失败后等 30 秒、再等 2 分钟，${outcome}`, async t => {
    const { pwa, reg, container } = await openPage(t);
    t.mock.timers.enable({ apis: ['setTimeout'] });
    let calls = 0;
    container.register = url => {
      assert.equal(url, '/teahouse/sw.js');
      if (++calls === succeedOn) return Promise.resolve(reg);
      if (calls === 1) throw new Error('登记抛错');
      return Promise.reject(new TypeError('网络中断'));
    };
    await pwa.register();
    await pwa.register();
    t.mock.timers.tick(29_999);
    assert.equal(calls, 1);
    t.mock.timers.tick(1);
    await turn();
    assert.equal(calls, 2);
    t.mock.timers.tick(119_999);
    assert.equal(calls, 2);
    t.mock.timers.tick(1);
    await turn();
    t.mock.timers.tick(600_000);
    assert.equal(calls, Math.min(3, succeedOn));
  });
}

test('登记已返回但 install 失败，重新登记同一地址后确实再检查更新', async t => {
  const { pwa, reg, container } = await openPage(t);
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const worker = new Worker();
  worker.state = 'installing';
  reg.installing = worker;
  let calls = 0;
  let updates = 0;
  container.register = async () => { calls++; return reg; };
  reg.update = async () => { updates++; };
  await pwa.register();
  await turn();
  reg.installing = null;
  worker.state = 'redundant';
  worker.dispatchEvent(new Event('statechange'));
  await turn();
  t.mock.timers.tick(30_000);
  await turn();
  assert.equal(calls, 2);
  assert.equal(updates, 1);
  t.mock.timers.tick(600_000);
  assert.equal(calls, 2);
});

test('登记只返回旧版，之后发现新版反复安装失败，依然只重试两次', async t => {
  const { pwa, reg, container } = await openPage(t);
  t.mock.timers.enable({ apis: ['setTimeout'] });
  Object.defineProperty(document, 'visibilityState', { value: 'visible' });
  let registrations = 0;
  let updates = 0;
  container.register = async () => { registrations++; return reg; };
  reg.update = async () => { updates++; };

  function failInstall() {
    const worker = new Worker();
    worker.state = 'installing';
    reg.installing = worker;
    reg.dispatchEvent(new Event('updatefound'));
    reg.installing = null;
    worker.state = 'redundant';
    worker.dispatchEvent(new Event('statechange'));
  }
  await pwa.register();
  await turn();
  failInstall();
  document.dispatchEvent(new Event('visibilitychange'));
  assert.equal(updates, 0, '回到前台也应遵守这次退避');
  for (const [delay, expected] of [[30_000, 1], [120_000, 2]]) {
    t.mock.timers.tick(delay - 1);
    assert.equal(registrations, expected);
    t.mock.timers.tick(1);
    await turn();
    assert.equal(registrations, expected + 1);
    assert.equal(updates, expected);
    failInstall();
  }
  t.mock.timers.tick(600_000);
  assert.equal(registrations, 3);
  assert.equal(updates, 2);
});

test('初装失败后拿到新的登记，回到前台只让当前登记检查一次', async t => {
  const { pwa, reg, container } = await openPage(t);
  t.mock.timers.enable({ apis: ['setTimeout'] });
  Object.defineProperty(document, 'visibilityState', { value: 'visible' });
  const second = Object.assign(new EventTarget(), {
    active: new Worker(), installing: null, waiting: null, update: async () => { updates.push('当前'); },
  });
  const updates: string[] = [];
  let registrations = 0;
  reg.active = null;
  reg.update = async () => { updates.push('以前'); };
  container.register = async () => ++registrations === 1 ? reg : second;
  await pwa.register();
  await turn();
  t.mock.timers.tick(30_000);
  await turn();
  assert.equal(registrations, 2);
  document.dispatchEvent(new Event('visibilitychange'));
  assert.deepEqual(updates, ['当前']);
});

test('持续通知换版；自己要求的 worker 接管时也通知（标记 requested），刷不刷新交给订阅的画面', async t => {
  // v0.5.0 起（Astra 审查 D7 第 7 条）：有画面订阅时，自己要的那一版也不在这里直接刷新，
  // 由 swap.ts 决定（停在标题、地图上马上刷，营业到一半等回去再刷）
  const { pwa, reg, changeController, reloads } = await openPage(t);
  const notices: boolean[] = [];
  pwa.onControllerChange(requested => { notices.push(requested); });
  changeController(new Worker());
  assert.deepEqual(notices, [false]);
  const waiting = new Worker();
  reg.waiting = waiting;
  const messages: unknown[] = [];
  waiting.postMessage = data => messages.push(data);
  await pwa.register();
  await turn();
  pwa.applyUpdate();
  pwa.applyUpdate();
  assert.deepEqual(messages, [{ type: 'SKIP_WAITING' }]);
  changeController(new Worker());
  assert.deepEqual(notices, [false, false]);
  changeController(waiting);
  assert.deepEqual(notices, [false, false, true]);
  changeController(new Worker());
  assert.deepEqual(notices, [false, false, true, false]);
  assert.equal(reloads(), 0);
});

test('第一次安装时新 worker 先接管页面、才送来 installed，不算新版本；旧版管着时装好的才算', async t => {
  // v0.5.0：三组浏览器测试都抓到，页面一忙，WebKit 会先 clients.claim() 让刚装好的接管，
  // 再送 'installed'，原来只看「有没有 controller」，第一次打开就冒出点了没用的「有新版本」
  const { pwa, reg, container } = await openPage(t);
  container.controller = null;
  reg.active = null;
  const first = new Worker();
  first.state = 'installing';
  reg.installing = first;
  let notices = 0;
  const onUpdate = () => { notices++; };
  pwa.onUpdateAvailable(onUpdate);
  await pwa.register();
  await turn();
  container.controller = first;
  first.state = 'installed';
  first.dispatchEvent(new Event('statechange'));
  assert.equal(notices, 0, '第一次安装不是新版本');
  assert.equal(pwa.applyUpdate(), false, '没有等着的新版本，applyUpdate 告诉画面换不了');

  // 没人管着的页面（直接从网上打开的）看到等着的 worker，也不提示
  container.controller = null;
  reg.waiting = new Worker();
  pwa.onUpdateAvailable(onUpdate);
  assert.equal(notices, 0);

  // 旧版管着页面时装好的新版才提示，applyUpdate 真的去换
  container.controller = first;
  const second = new Worker();
  second.state = 'installing';
  reg.installing = second;
  reg.dispatchEvent(new Event('updatefound'));
  second.state = 'installed';
  reg.installing = null;
  reg.waiting = second;
  second.dispatchEvent(new Event('statechange'));
  assert.equal(notices, 1);
  const messages: unknown[] = [];
  second.postMessage = data => messages.push(data);
  assert.equal(pwa.applyUpdate(), true);
  assert.equal(pwa.applyUpdate(), true, '已经在换了也算');
  assert.deepEqual(messages, [{ type: 'SKIP_WAITING' }]);
});

test('等着的新版本收不到消息（postMessage 出错）时，applyUpdate 返回 false，再点一次还会重试', async t => {
  // 标题画面靠这个 false 把「有新版本」收起来，不会一直停在「正在更新…」（v0.5.0 复查时补的）
  const { pwa, reg } = await openPage(t);
  await pwa.register();
  await turn();
  const waiting = new Worker();
  reg.waiting = waiting;
  let tries = 0;
  waiting.postMessage = () => { tries++; throw new Error('消息发不出去'); };
  assert.equal(pwa.applyUpdate(), false);
  const messages: unknown[] = [];
  waiting.postMessage = data => { tries++; messages.push(data); };
  assert.equal(pwa.applyUpdate(), true, '上一次没发出去，不算「已经在换了」');
  assert.equal(tries, 2);
  assert.deepEqual(messages, [{ type: 'SKIP_WAITING' }]);
});

test('checkUpdate：现在就去问，新版装好才算有；没有新版、断网、装不成、没登记都是没有', async t => {
  const { pwa, reg } = await openPage(t);
  assert.equal(await pwa.checkUpdate(), false, '还没登记离线缓存');
  await pwa.register();
  await turn();
  let asked = 0;
  reg.update = async () => { asked++; };
  assert.equal(await pwa.checkUpdate(), false, '网站上还是这一版');
  assert.equal(asked, 1);
  reg.update = async () => { throw new TypeError('断网'); };
  assert.equal(await pwa.checkUpdate(), false, '断网');

  // 问到了新版：要等它装完
  const found = (last: ServiceWorkerState) => {
    const worker = new Worker();
    worker.state = 'installing';
    reg.update = async () => { reg.installing = worker; };
    return () => {
      worker.state = last;
      reg.installing = null;
      reg.waiting = last === 'installed' ? worker : null;
      worker.dispatchEvent(new Event('statechange'));
    };
  };
  const broken = found('redundant');
  const failed = pwa.checkUpdate();
  await turn();
  broken();
  assert.equal(await failed, false, '没装成');

  const finish = found('installed');
  let answer: boolean | undefined;
  const ready = pwa.checkUpdate().then(value => { answer = value; });
  await turn();
  assert.equal(answer, undefined, '还没装完，不能说有');
  finish();
  await ready;
  assert.equal(answer, true);
  assert.equal(pwa.applyUpdate(), true);

  reg.update = async () => { throw new Error('已经有等着的了，不用再问'); };
  assert.equal(await pwa.checkUpdate(), true);
});

test('没有画面订阅时，自己要求的 worker 接管就直接刷新一次', async t => {
  const { pwa, reg, changeController, reloads } = await openPage(t);
  const waiting = new Worker();
  reg.waiting = waiting;
  await pwa.register();
  await turn();
  pwa.applyUpdate();
  changeController(new Worker());
  assert.equal(reloads(), 0);
  changeController(waiting);
  assert.equal(reloads(), 1);
  changeController(new Worker());
  assert.equal(reloads(), 1);
});
