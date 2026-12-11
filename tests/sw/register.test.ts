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

test('持续通知其他页面换版，只在自己要求的 worker 接管时刷新一次', async t => {
  const { pwa, reg, changeController, reloads } = await openPage(t);
  let notices = 0;
  pwa.onControllerChange(() => { notices++; });
  changeController(new Worker());
  assert.equal(notices, 1);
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
  assert.equal(notices, 2);
  assert.equal(reloads(), 0);
  changeController(waiting);
  assert.equal(notices, 2);
  assert.equal(reloads(), 1);
  changeController(new Worker());
  assert.equal(notices, 3);
  assert.equal(reloads(), 1);
});
