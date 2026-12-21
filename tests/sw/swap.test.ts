// src/systems/pwa/swap.ts：换了新版本以后，只在「安全的停顿点」（标题画面、地图）刷新页面。
// v0.5.0 起自己点「有新版本」的那一次也走这里（Astra 审查 D7 第 7 条）：营业到一半不刷新，回到标题、地图再刷。
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import test, { type TestContext } from 'node:test';

const source = new URL('../../src/systems/pwa/swap.ts', import.meta.url);
let pageNumber = 0;
registerHooks({
  load(url, context, nextLoad) {
    if (!url.startsWith(source.href + '?')) return nextLoad(url, context);
    // 换掉对 register.ts 的引用：测试里自己发「换了管家」的通知
    const code = readFileSync(source, 'utf8').replace(
      "import { pwa } from './register';",
      'const pwa = (globalThis as any).__fakePwa;',
    );
    return { format: 'module-typescript', source: code, shortCircuit: true };
  },
});

type Swap = { enterSafeStop(): boolean; leaveSafeStop(): void };

async function openPage(t: TestContext, controlled: boolean) {
  let reloads = 0;
  let notify: (requested: boolean) => void = () => {};
  const container = { controller: controlled ? {} : null as object | null };
  function installGlobal(key: string, value: unknown) {
    const saved = Object.getOwnPropertyDescriptor(globalThis, key);
    Object.defineProperty(globalThis, key, { value, configurable: true });
    t.after(() => {
      if (saved) Object.defineProperty(globalThis, key, saved);
      else Reflect.deleteProperty(globalThis, key);
    });
  }
  installGlobal('navigator', { serviceWorker: container });
  installGlobal('window', { location: { reload() { reloads++; } } });
  installGlobal('__fakePwa', { onControllerChange(cb: (requested: boolean) => void) { notify = cb; } });
  const swap: Swap = await import(`${source.href}?page=${++pageNumber}`);
  function change(requested: boolean) {
    container.controller = {};
    notify(requested);
  }
  return { swap, change, reloads: () => reloads };
}

test('第一次接管（原来没人管、也不是自己点的更新）：不刷新', async t => {
  const { swap, change, reloads } = await openPage(t, false);
  assert.equal(swap.enterSafeStop(), false);
  change(false);
  assert.equal(reloads(), 0);
  swap.leaveSafeStop();
  assert.equal(swap.enterSafeStop(), false);
  assert.equal(reloads(), 0);
});

test('停在标题上点了更新：新版一接管就刷新', async t => {
  const { swap, change, reloads } = await openPage(t, true);
  assert.equal(swap.enterSafeStop(), false);
  change(true);
  assert.equal(reloads(), 1);
});

test('点了更新马上去营业、新版这时才接管：营业中不刷新，回到地图时才刷新', async t => {
  const { swap, change, reloads } = await openPage(t, true);
  swap.enterSafeStop(); // 标题
  swap.leaveSafeStop(); // 去营业
  change(true);
  assert.equal(reloads(), 0);
  assert.equal(swap.enterSafeStop(), true); // 打完回到地图
  assert.equal(reloads(), 1);
});

test('原来没人管的页面，自己点了更新：也要换上新版（回到安全的地方刷新）', async t => {
  const { swap, change, reloads } = await openPage(t, false);
  change(true);
  assert.equal(reloads(), 0);
  assert.equal(swap.enterSafeStop(), true);
  assert.equal(reloads(), 1);
});

test('别的页面换了版本：营业中不刷新，回到标题时刷新', async t => {
  const { swap, change, reloads } = await openPage(t, true);
  change(false);
  assert.equal(reloads(), 0);
  assert.equal(swap.enterSafeStop(), true);
  assert.equal(reloads(), 1);
});
