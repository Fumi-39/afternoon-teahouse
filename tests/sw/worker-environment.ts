import { createHash, webcrypto } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const template = readFileSync(new URL('../../tools/sw-template.js', import.meta.url), 'utf8');
export const scope = 'https://example.invalid/afternoon-teahouse/';
export const url = (path: string) => new URL(path, scope).href;
export type Files = Record<string, string>;
type RequestKey = Request | URL | string;
type MatchOptions = { ignoreVary?: boolean; cacheName?: string };

function requestFor(key: RequestKey, init?: RequestInit) {
  if (key instanceof Request && !init) return key;
  return new Request(key instanceof Request ? key : url(String(key)), init);
}

function cacheKey(request: Request) {
  const key = new URL(request.url);
  key.hash = '';
  return key.href;
}

export function navigation(path: string) {
  const request = new Request(url(path));
  // Node 只允许浏览器创建 navigate 模式，保留原生 Request 的其他行为。
  return Object.defineProperty(request, 'mode', { value: 'navigate' });
}

type Entry = { request: Request; response: Response };
type Write = { cache: string; url: string };

class MemoryCache {
  entries = new Map<string, Entry>();
  name: string;
  writes: Write[];

  constructor(name: string, writes: Write[]) {
    this.name = name;
    this.writes = writes;
  }

  async match(key: RequestKey, options: MatchOptions = {}) {
    const request = requestFor(key);
    const hit = this.entries.get(cacheKey(request));
    if (!hit) return undefined;
    const vary = hit.response.headers.get('vary')?.split(',') ?? [];
    if (!options.ignoreVary && vary.some(value => {
      const name = value.trim();
      return name === '*' || hit.request.headers.get(name) !== request.headers.get(name);
    })) return undefined;
    return hit.response.clone();
  }

  async put(key: RequestKey, response: Response) {
    const request = requestFor(key);
    const href = cacheKey(request);
    this.writes.push({ cache: this.name, url: href });
    const stored = response.clone();
    // 真正的 Cache.put 要等正文读完才完成。保留这一步才能测出加载器的流式回归。
    await response.arrayBuffer();
    this.entries.set(href, { request, response: stored });
  }

  // 只列出请求，不读正文。装填结束后的清点用它。
  async keys() {
    return [...this.entries.values()].map(entry => entry.request);
  }
}

class MemoryStorage {
  stores = new Map<string, MemoryCache>();
  writes: Write[] = [];

  async open(name: string) {
    let cache = this.stores.get(name);
    if (!cache) {
      cache = new MemoryCache(name, this.writes);
      this.stores.set(name, cache);
    }
    return cache;
  }

  async keys() { return [...this.stores.keys()]; }
  // 和浏览器一样：删掉以后，已经拿在手里的 Cache 对象照样能读写，但不再属于这里；再 open 同名的是一个新的空缓存。
  async delete(name: string) { return this.stores.delete(name); }

  async match(key: RequestKey, options: MatchOptions = {}) {
    for (const [name, cache] of this.stores) {
      if (options.cacheName !== undefined && options.cacheName !== name) continue;
      const hit = await cache.match(key, options);
      if (hit) return hit;
    }
    return undefined;
  }
}

type Listener = (event: object) => void;
type EventFields = { request?: Request; data?: unknown; ports?: MessagePort[] };

function dispatch(listener: Listener | undefined, fields: EventFields) {
  let dispatching = true;
  let active = 0;
  let response: Promise<Response> | undefined;
  const lifetime: Promise<unknown>[] = [];
  function waitUntil(task: Promise<unknown>) {
    if (!dispatching && !active) throw new Error('事件已结束，不能再保活');
    active++;
    const handle = Promise.resolve(task).finally(() => { active--; });
    // 在测试读取安装失败的原因之前，先接住异步拒绝。
    handle.catch(() => {});
    lifetime.push(handle);
  }
  listener?.({
    ...fields,
    waitUntil,
    respondWith(task: Response | Promise<Response>) {
      if (!dispatching || response) throw new Error('respondWith 必须在派发时调用一次');
      response = Promise.resolve(task);
      waitUntil(response);
    },
  });
  dispatching = false;
  return {
    response,
    async done() {
      // 事件仍然存活时，worker 可以继续把补装加入 waitUntil。
      for (let start = 0; start < lifetime.length;) {
        const batch = lifetime.slice(start);
        start += batch.length;
        await Promise.all(batch);
      }
    },
  };
}

export class Browser {
  caches = new MemoryStorage();
  network: { url: string; cache: RequestCache }[] = [];
  serve: (request: Request) => Response | Promise<Response> = () => { throw new Error('断网'); };
  now = Date.UTC(2026, 11, 8);
  claims = 0;
  skips = 0;
  private timerId = 0;
  private timers = new Map<number, { at: number; callback: () => void }>();

  private setTimeout = (callback: () => void, delay: number) => {
    const id = ++this.timerId;
    this.timers.set(id, { at: this.now + delay, callback });
    return id;
  };

  // 时钟只影响 worker。测试自己等事件的上限仍用真实时间，卡住的用例也会报错。
  advance(ms: number) {
    this.now += ms;
    const due = [...this.timers].filter(([, timer]) => timer.at <= this.now);
    for (const [id, timer] of due.sort((a, b) => a[1].at - b[1].at)) {
      if (this.timers.delete(id)) timer.callback();
    }
  }

  clearLog() {
    this.network.length = 0;
    this.caches.writes.length = 0;
  }

  publish(files: Files) {
    this.serve = request => {
      const key = new URL(request.url).pathname.slice(new URL(scope).pathname.length) || 'index.html';
      return Object.hasOwn(files, key) ? new Response(files[key]) : new Response(null, { status: 404 });
    };
  }

  async contents(name: string) {
    const files: Files = {};
    for (const [href, { response }] of this.caches.stores.get(name)?.entries ?? []) {
      files[href.slice(scope.length)] = await response.clone().text();
    }
    return files;
  }

  worker(name: string, files: Files) {
    const manifest = Object.keys(files).sort().map(path => [
      path, createHash('sha256').update(files[path]).digest('base64'), path.startsWith('assets/later/'),
    ]);
    const listeners = new Map<string, Listener>();
    const clients = { claim: async () => { this.claims++; } };
    const self = {
      registration: { scope }, location: new URL('sw.js', scope), clients,
      skipWaiting: async () => { this.skips++; }, crypto: webcrypto, caches: this.caches,
      addEventListener: (name: string, listener: Listener) => listeners.set(name, listener),
    };
    const fetch = async (input: RequestKey, init?: RequestInit) => {
      const request = requestFor(input, init);
      this.network.push({ url: request.url, cache: request.cache });
      return this.serve(request);
    };
    const now = () => this.now;
    const header = `const CACHE_NAME = ${JSON.stringify(name)};\nconst PRECACHE_FILES = ${JSON.stringify(manifest)};\n`;
    runInNewContext(header + template, {
      self, clients, caches: this.caches, fetch, crypto: webcrypto, Request, Response, Headers, URL,
      btoa, atob, console, AbortController,
      Date: class extends Date { static now = now; }, performance: { now },
      setTimeout: this.setTimeout, clearTimeout: (id: number) => this.timers.delete(id),
    }, { filename: 'sw.js' });
    return {
      install: () => dispatch(listeners.get('install'), {}).done(),
      activate: () => dispatch(listeners.get('activate'), {}).done(),
      message: (data: unknown, ports: MessagePort[] = []) => dispatch(listeners.get('message'), { data, ports }).done(),
      fetch: (request: Request) => dispatch(listeners.get('fetch'), { request }),
    };
  }
}
