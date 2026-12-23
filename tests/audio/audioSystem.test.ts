import assert from 'node:assert/strict';
import test from 'node:test';
import { setImmediate as nextTurn } from 'node:timers/promises';
import { createAudioSystem, nextSongStart } from '../../src/systems/audio/audioSystem.ts';
import type { AudioDeps } from '../../src/systems/audio/audioSystem.ts';
import type { SongTrack, SoundManifest } from '../../src/systems/audio/types.ts';

const a: SongTrack = { mode: 'song', url: 'A.mp3', duration: 9.4, leadIn: 1, handoff: 11 };
const c: SongTrack = { mode: 'song', url: 'C.mp3', duration: 13.1, leadIn: 2, handoff: 14 };
const title = { mode: 'loop', url: 'title.mp3', duration: 30, loopStart: 4.5, loopEnd: 29.75 } as const;
const rest = { mode: 'loop', url: 'rest.mp3', duration: 40, loopStart: 12.25, loopEnd: 39.5 } as const;
// 第二章的三首
const riverA: SongTrack = { mode: 'song', url: 'river_a.mp3', duration: 8, leadIn: 0.5, handoff: 9 };
const riverB: SongTrack = { mode: 'song', url: 'river_b.mp3', duration: 12, leadIn: 1.5, handoff: 13 };
const lanterns = { mode: 'loop', url: 'lanterns.mp3', duration: 50, loopStart: 6.5, loopEnd: 48.25 } as const;
const sfxIds = [
  'tap', 'button', 'canister', 'pour', 'ready', 'place', 'serve', 'coin', 'happy', 'angry',
  'combo', 'bucket', 'wrong', 'open', 'close', 'star', 'jingleOpen', 'jingleClear', 'jingleThree',
] as const;
const manifest: SoundManifest = {
  music: { title: [title], rest: [rest], business: [a, c], riverside: [riverA, riverB], lanterns: [lanterns] },
  sfx: Object.fromEntries(sfxIds.map(id => [id, { url: id + '.wav', volume: id === 'tap' ? 0.6 : undefined }])) as SoundManifest['sfx'],
};
const sounds = [a, c, title, rest, riverA, riverB, lanterns, ...sfxIds.map(id => ({ url: id + '.wav', duration: 2 }))];

// 正文的一个字节标识文件。解码会移交底层内存，重复使用同一份正文会失败。
function response(url: string) {
  const index = sounds.findIndex(sound => sound.url === url);
  assert.notEqual(index, -1, url);
  const bytes = Uint8Array.of(index).buffer;
  return { ok: true, arrayBuffer: async () => bytes };
}

class FakeParam {
  value = 1;
  events: Array<{ kind: string; value: number; when: number }> = [];
  record(kind: string, value: number, when: number) {
    this.value = value;
    this.events.push({ kind, value, when });
    return this;
  }
  setValueAtTime(value: number, when: number) { return this.record('set', value, when); }
  linearRampToValueAtTime(value: number, when: number) { return this.record('ramp', value, when); }
  setTargetAtTime(value: number, when: number) { return this.record('target', value, when); }
  cancelScheduledValues() { return this; }
  cancelAndHoldAtTime() { return this; }
}

class FakeNode extends EventTarget {
  output: FakeNode | null = null;
  disconnected = false;
  connect(output: FakeNode) { this.output = output; return output; }
  disconnect() { this.disconnected = true; }
}

class FakeGain extends FakeNode { gain = new FakeParam(); }
type BufferInfo = { url: string; duration: number };

class FakeSource extends FakeNode {
  buffer: BufferInfo | null = null;
  playbackRate = new FakeParam();
  loop = false;
  loopStart = 0;
  loopEnd = 0;
  started?: { url: string; when: number; offset: number };
  stops: number[] = [];
  ended = false;
  onended: (() => void) | null = null;
  ctx: FakeContext;
  constructor(ctx: FakeContext) { super(); this.ctx = ctx; }
  start(when = 0, offset = 0) {
    assert.ok(this.buffer);
    this.started = { url: this.buffer.url, when: Math.max(this.ctx.currentTime, when), offset };
  }
  stop(when = 0) { this.stops.push(Math.max(this.ctx.currentTime, when)); }
  checkEnded() {
    if (!this.started || this.ended) return;
    const naturalEnd = this.loop ? Infinity : this.started.when
      + ((this.buffer?.duration ?? Infinity) - this.started.offset) / this.playbackRate.value;
    if (this.ctx.currentTime + 1e-9 < Math.min(naturalEnd, this.stops.at(-1) ?? Infinity)) return;
    this.ended = true;
    this.onended?.();
    this.dispatchEvent(new Event('ended'));
  }
}

class FakeContext extends EventTarget {
  state: 'running' | 'suspended' | 'interrupted' = 'suspended';
  sampleRate = 48000;
  currentTime = 0;
  destination = new FakeNode();
  gains: FakeGain[] = [];
  sources: FakeSource[] = [];
  decodes: string[] = [];
  silentLengths: number[] = [];
  decodeMode: 'promise' | 'callback' = 'promise';
  resumes = 0;
  suspends = 0;
  rejectResume = false;
  onstatechange: (() => void) | null = null;
  change(state: typeof this.state) {
    this.state = state;
    this.onstatechange?.();
    this.dispatchEvent(new Event('statechange'));
  }
  async resume() {
    this.resumes++;
    if (this.rejectResume) throw new Error('需要再点一次');
    this.change('running');
  }
  async suspend() { this.suspends++; this.change('suspended'); }
  createGain() { const node = new FakeGain(); this.gains.push(node); return node; }
  createBufferSource() { const node = new FakeSource(this); this.sources.push(node); return node; }
  createBuffer(_channels: number, length: number, rate: number) {
    this.silentLengths.push(length);
    return { url: '静音', duration: length / rate };
  }
  decodeAudioData(bytes: ArrayBuffer, success?: (buffer: BufferInfo) => void) {
    const transferred = structuredClone(bytes, { transfer: [bytes] });
    const sound = sounds[new Uint8Array(transferred)[0]];
    this.decodes.push(sound.url);
    const buffer = { url: sound.url, duration: sound.duration };
    if (this.decodeMode === 'promise') return Promise.resolve(buffer);
    queueMicrotask(() => success?.(buffer));
  }
  played(url?: string) {
    return this.sources.filter(node => node.started && (url ? node.started.url === url : node.started.url !== '静音'));
  }
  move(seconds: number) {
    if (this.state !== 'running') return;
    this.currentTime += seconds;
    for (const node of this.sources) node.checkEnded();
  }
}

// 正常走钟时执行每个到期回调。单独拨音频时钟就能重现网页定时器被冻结的情况。
class FakeTimers {
  now = 0;
  nextId = 1;
  jobs = new Map<number, { callback: () => void; due: number; repeat: number }>();
  ctx: FakeContext;
  constructor(ctx: FakeContext) { this.ctx = ctx; }
  add(callback: () => void, ms: number, repeat: number) {
    const id = this.nextId++;
    this.jobs.set(id, { callback, due: this.now + ms, repeat });
    return id;
  }
  setTimeout = (callback: () => void, ms: number) => this.add(callback, ms, 0);
  setInterval = (callback: () => void, ms: number) => this.add(callback, ms, ms);
  clear = (id: number) => { this.jobs.delete(id); };
  async pass(ms: number) {
    const end = this.now + ms;
    while (true) {
      const first = [...this.jobs.entries()].sort((x, y) => x[1].due - y[1].due)[0];
      if (!first || first[1].due > end) break;
      const [id, job] = first;
      this.ctx.move((job.due - this.now) / 1000);
      this.now = job.due;
      if (job.repeat) job.due += job.repeat;
      else this.clear(id);
      job.callback();
      await nextTurn();
    }
    this.ctx.move((end - this.now) / 1000);
    this.now = end;
    await nextTurn();
  }
}

class FakePage extends EventTarget {
  hidden = false;
  registrations: Array<{ event: string; options?: boolean | AddEventListenerOptions }> = [];
  addEventListener(event: string, listener: EventListenerOrEventListenerObject | null, options?: boolean | AddEventListenerOptions) {
    this.registrations.push({ event, options });
    super.addEventListener(event, listener, options);
  }
  fire(event: string) { this.dispatchEvent(new Event(event)); }
}

function setup(overrides: AudioDeps = {}) {
  const ctx = new FakeContext();
  const timers = new FakeTimers(ctx);
  const win = new FakePage();
  const doc = new FakePage();
  const requests: string[] = [];
  const system = createAudioSystem(manifest, {
    createAudioContext: () => ctx as unknown as AudioContext,
    window: win, document: doc,
    setTimeout: timers.setTimeout, setInterval: timers.setInterval, clearInterval: timers.clear,
    fetch: async url => { requests.push(url); return response(url); },
    ...overrides,
  });
  system.init();
  async function unlock() { win.fire('pointerdown'); await nextTurn(); }
  return { ctx, timers, win, doc, requests, system, unlock };
}

function gainOf(node: FakeNode) {
  assert.ok(node.output instanceof FakeGain);
  return node.output;
}

function near(actual: number, expected: number) {
  assert.ok(Math.abs(actual - expected) < 1e-7, `实际为 ${actual}，应为 ${expected}`);
}

test('下一首的起点取上一首起点加交接时刻再减下一首前奏', () => {
  near(nextSongStart(10.25, a, c), 19.25);
  near(nextSongStart(19.25, c, a), 32.25);
});

test('初始化只执行一次，先试 48000，再试默认采样率，必要时使用 webkit', () => {
  for (const mode of ['48000', '默认', 'webkit']) {
    const ctx = new FakeContext();
    const calls: Array<[string, number | undefined]> = [];
    const { system } = setup({
      createAudioContext(options) {
        calls.push(['标准', options?.sampleRate]);
        if (mode === 'webkit' || (mode === '默认' && options)) throw new Error('不支持');
        return ctx as unknown as AudioContext;
      },
      createWebkitAudioContext(options) {
        calls.push(['webkit', options?.sampleRate]);
        return ctx as unknown as AudioContext;
      },
    });
    system.init();
    const expected: Array<[string, number | undefined]> = [['标准', 48000]];
    if (mode !== '48000') expected.push(['标准', undefined]);
    if (mode === 'webkit') expected.push(['webkit', 48000]);
    assert.deepEqual(calls, expected);
    assert.equal(system.context, ctx);
    assert.equal(ctx.gains.filter(gain => gain.output === ctx.destination).length, 2);
  }
});

test('上下文都建不起来时，所有方法都可调用，点击和预载也没有副作用', async () => {
  function unavailable(): never { throw new Error('无声音设备'); }
  const { system, ctx, requests, timers, win, doc } = setup({
    createAudioContext: unavailable, createWebkitAudioContext: unavailable,
  });
  system.init();
  system.preload(['business'], ['tap']);
  system.playMusic('title');
  system.playSfx('tap');
  system.setMusicVolume(0.5);
  system.setSfxVolume(0.4);
  system.setDucked(true);
  system.stopMusic();
  win.fire('pointerdown');
  doc.fire('visibilitychange');
  await nextTurn();
  assert.equal(system.context, null);
  assert.equal(system.unlocked, false);
  assert.deepEqual(requests, []);
  assert.deepEqual(ctx.sources, []);
  assert.equal(timers.jobs.size, 0);
});

test('第一次点击前音乐等待，点击时播一个采样的静音，切后台暂停，回来继续', async () => {
  const { system, ctx, win, doc, unlock } = setup();
  const gestures = ['pointerdown', 'touchend', 'mousedown', 'keydown'];
  for (const event of gestures) {
    const registration = win.registrations.find(item => item.event === event);
    assert.ok(registration && typeof registration.options === 'object');
    assert.equal(registration.options.capture, true);
    assert.equal(registration.options.passive, true);
  }
  system.playMusic('title');
  await nextTurn();
  assert.equal(system.unlocked, false);
  assert.equal(ctx.played().length, 0);
  await unlock();
  assert.equal(system.unlocked, true);
  assert.equal(ctx.resumes, 1);
  assert.deepEqual(ctx.silentLengths, [1]);
  assert.equal(ctx.played('静音').length, 1);
  assert.equal(ctx.played(title.url).length, 1);
  doc.hidden = true;
  doc.fire('visibilitychange');
  await nextTurn();
  assert.equal(ctx.state, 'suspended');
  assert.equal(ctx.suspends, 1);
  doc.hidden = false;
  doc.fire('visibilitychange');
  await nextTurn();
  assert.equal(ctx.state, 'running');
  assert.equal(ctx.played(title.url).length, 1);
});

test('上下文本来就已运行仍等第一次手势，中断后前台恢复失败可再点屏幕恢复', async () => {
  const { system, ctx, win, doc, unlock } = setup();
  ctx.change('running');
  system.playMusic('rest');
  await nextTurn();
  assert.equal(ctx.played().length, 0);
  assert.equal(system.unlocked, false);
  await unlock();
  assert.equal(ctx.played(rest.url).length, 1);
  ctx.change('interrupted');
  ctx.rejectResume = true;
  doc.fire('visibilitychange');
  await nextTurn();
  assert.equal(ctx.state, 'interrupted');
  ctx.rejectResume = false;
  win.fire('touchend');
  await nextTurn();
  assert.equal(ctx.state, 'running');
  assert.equal(ctx.played(rest.url).length, 1);
});

test('营业曲总是提前排一首，连续四首的开始时刻按 A、C 各自的参数计算', async () => {
  const { system, ctx, timers, unlock } = setup();
  await unlock();
  system.playMusic('business');
  await nextTurn();
  const opening = ctx.played();
  assert.deepEqual(opening.map(node => node.started!.url), [a.url, c.url]);
  const origin = opening[0].started!.when;
  near(opening[1].started!.when, origin + 9);
  await timers.pass(10_000);
  assert.equal(ctx.played().length, 3);
  await timers.pass(13_000);
  const sequence = ctx.played().map(node => node.started!);
  assert.deepEqual(sequence.map(item => item.url), [a.url, c.url, a.url, c.url]);
  [0, 9, 22, 31].forEach((delta, i) => {
    near(sequence[i].when, origin + delta);
    assert.equal(sequence[i].offset, 0);
  });
  assert.equal(opening[0].disconnected, true);
  system.stopMusic(0);
  await timers.pass(35_000);
  assert.equal(ctx.played().length, 4);
  assert.equal(timers.jobs.size, 0);
});

test('网页冻结多轮后跳过整首过期曲目，从正确偏移处接播并保持下一首的原交接时刻', async () => {
  const { system, ctx, timers, unlock } = setup();
  await unlock();
  system.playMusic('business');
  await nextTurn();
  const opening = ctx.played();
  const origin = opening[0].started!.when;
  // 9 + 13 = 22 秒一轮。跳过三轮，此刻应在第四遍 A 的开头之后。
  ctx.move(origin + 68);
  await timers.pass(600);
  const resumed = ctx.played().slice(opening.length).map(node => node.started!);
  assert.deepEqual(resumed.map(item => item.url), [a.url, c.url]);
  assert.ok(resumed[0].when >= origin + 68 && resumed[0].when < origin + 69);
  near(resumed[0].offset, resumed[0].when - (origin + 66));
  near(resumed[1].when, origin + 75);
  assert.equal(resumed[1].offset, 0);
  assert.ok(opening.every(node => node.disconnected));
});

test('标题曲和休息曲从头循环，正在播放同一首时不重来，切歌先淡出再淡入', async () => {
  const { system, ctx, timers, unlock } = setup();
  await unlock();
  system.preload(['title', 'rest'], []);
  system.playMusic('title');
  await nextTurn();
  const old = ctx.played(title.url)[0];
  assert.deepEqual([old.loop, old.loopStart, old.loopEnd, old.started!.offset], [true, title.loopStart, title.loopEnd, 0]);
  await timers.pass(1500);
  system.playMusic('title');
  await nextTurn();
  assert.equal(ctx.played(title.url).length, 1);
  const transition = ctx.currentTime;
  system.playMusic('rest');
  await nextTurn();
  const oldGain = gainOf(old);
  const fade = oldGain.gain.events.find(event => event.kind === 'ramp' && event.value === 0);
  assert.ok(fade);
  near(fade.when, transition + 0.8);
  assert.equal(old.disconnected, false);
  await timers.pass(1100);
  assert.ok(old.stops.length > 0);
  near(old.stops[0], transition + 0.8);
  assert.equal(old.disconnected, true);
  assert.equal(oldGain.disconnected, true);
  const fresh = ctx.played(rest.url)[0];
  assert.deepEqual([fresh.loop, fresh.loopStart, fresh.loopEnd, fresh.started!.offset], [true, rest.loopStart, rest.loopEnd, 0]);
  assert.ok(fresh.started!.when >= fade.when);
  const freshGain = gainOf(fresh);
  assert.notEqual(freshGain, oldGain);
  assert.ok(freshGain.gain.events.some(event => event.kind === 'set' && event.value === 0));
  const fadeIn = freshGain.gain.events.find(event => event.kind === 'ramp' && event.value === 1);
  assert.ok(fadeIn);
  near(fadeIn.when, fresh.started!.when + 0.05);
  system.stopMusic(250);
  await timers.pass(280);
  near(fresh.stops[0], transition + 1.1 + 0.25);
  assert.equal(fresh.disconnected, true);
});

test('同曲等待期间不重复请求，换曲和停止后迟到的下载不会开播', async () => {
  for (const action of ['换曲', '停止']) {
    const waiting = Promise.withResolvers<ReturnType<typeof response>>();
    const requests: string[] = [];
    const { system, ctx, unlock } = setup({
      async fetch(url) {
        requests.push(url);
        return url === title.url ? waiting.promise : response(url);
      },
    });
    await unlock();
    system.playMusic('title');
    system.playMusic('title');
    await nextTurn();
    assert.deepEqual(requests, [title.url]);
    if (action === '换曲') system.playMusic('rest', 0);
    else system.stopMusic(0);
    waiting.resolve(response(title.url));
    await nextTurn();
    assert.deepEqual(ctx.played().map(node => node.started!.url), action === '换曲' ? [rest.url] : []);
  }
});

test('换曲淡出期间立即停止，旧曲立即断开，已排好或仍在下载的新曲都不会响', async () => {
  for (const delayed of [false, true]) {
    const waiting = Promise.withResolvers<ReturnType<typeof response>>();
    const { system, ctx, timers, unlock } = setup({
      async fetch(url) { return delayed && url === rest.url ? waiting.promise : response(url); },
    });
    await unlock();
    system.playMusic('title');
    await nextTurn();
    await timers.pass(1000);
    const old = ctx.played(title.url)[0];
    system.playMusic('rest', 800);
    await nextTurn();
    await timers.pass(100);
    assert.equal(old.disconnected, false);
    system.stopMusic(0);
    await timers.pass(0);
    near(old.stops.at(-1)!, ctx.currentTime);
    assert.equal(old.disconnected, true);
    assert.equal(gainOf(old).disconnected, true);
    waiting.resolve(response(rest.url));
    await timers.pass(2000);
    for (const future of ctx.played(rest.url)) {
      assert.ok(future.stops.at(-1)! <= future.started!.when);
      assert.equal(future.disconnected, true);
    }
  }
});

test('标题曲解码未结束时连续切到营业曲和休息曲，长曲依次解码，最后只播放休息曲', async () => {
  const { system, ctx, timers, unlock } = setup();
  await unlock();
  system.preload(['title', 'business', 'rest'], []);
  await nextTurn();
  const pending = Promise.withResolvers<BufferInfo>();
  const decode = ctx.decodeAudioData.bind(ctx);
  ctx.decodeAudioData = (bytes, success) => {
    if (sounds[new Uint8Array(bytes)[0]].url === title.url) {
      ctx.decodes.push(title.url);
      return pending.promise;
    }
    return decode(bytes, success);
  };
  system.playMusic('title');
  await nextTurn();
  assert.deepEqual(ctx.decodes, [title.url]);
  system.playMusic('business');
  await nextTurn();
  system.playMusic('rest', 0);
  await nextTurn();
  assert.deepEqual(ctx.decodes, [title.url]);
  assert.equal(ctx.played().length, 0);
  pending.resolve({ url: title.url, duration: title.duration });
  await nextTurn();
  assert.deepEqual(ctx.decodes, [title.url, rest.url]);
  assert.deepEqual(ctx.played().map(node => node.started!.url), [rest.url]);
  assert.equal(timers.jobs.size, 0);
});

test('预载按传入顺序下载，同时至多读两份正文，只有音效立即解码', async () => {
  const order = [a.url, c.url, rest.url, title.url, 'button.wav', 'tap.wav'];
  const gates = new Map(order.map(url => [url, Promise.withResolvers<void>()]));
  const requests: string[] = [];
  let active = 0;
  let peak = 0;
  const { ctx, system } = setup({
    async fetch(url) {
      requests.push(url);
      peak = Math.max(peak, ++active);
      return {
        ok: true,
        async arrayBuffer() {
          await gates.get(url)!.promise;
          active--;
          return response(url).arrayBuffer();
        },
      };
    },
  });
  system.preload(['business', 'rest', 'title'], ['button', 'tap']);
  await nextTurn();
  assert.deepEqual(requests, order.slice(0, 2));
  // 第二个请求先完成，第三个能立即用空出的名额，不必等第一个。
  for (const url of [c.url, a.url, rest.url, title.url, 'button.wav', 'tap.wav']) {
    gates.get(url)!.resolve();
    await nextTurn();
    if (url === c.url) assert.deepEqual(requests, order.slice(0, 3));
  }
  assert.equal(peak, 2);
  assert.deepEqual(requests, order);
  assert.deepEqual(ctx.decodes.sort(), ['button.wav', 'tap.wav']);
  system.preload(['business', 'title'], ['tap']);
  await nextTurn();
  assert.deepEqual(requests, order);
});

for (const mode of ['promise', 'callback'] as const) {
  test(`${mode === 'promise' ? '仅返回 Promise 的解码器' : '仅通过回调返回结果的解码器'}可以播放，换回旧曲用压缩副本重新解码`, async () => {
    const { system, ctx, requests, timers, unlock } = setup();
    ctx.decodeMode = mode;
    await unlock();
    system.preload(['title', 'rest'], ['tap']);
    await nextTurn();
    assert.deepEqual(ctx.decodes, ['tap.wav']);
    system.playSfx('tap');
    for (const id of ['title', 'rest', 'title'] as const) {
      system.playMusic(id, 0);
      await nextTurn();
      await timers.pass(600);
    }
    assert.deepEqual(requests, [title.url, rest.url, 'tap.wav']);
    const expected = ['tap.wav', title.url, rest.url, title.url];
    assert.deepEqual(ctx.played().map(node => node.started!.url), expected);
    assert.deepEqual(ctx.decodes, expected);
  });
}

test('失败后在第 1、4、10 秒重试，四次全败可放弃，后来再次请求还能成功', async () => {
  const attempts: number[] = [];
  const { system, ctx, timers, unlock } = setup({
    async fetch(url) {
      attempts.push(timers.now);
      if (attempts.length === 2) return { ...response(url), ok: false };
      if (attempts.length <= 4) throw new Error('离线');
      return response(url);
    },
  });
  await unlock();
  system.playMusic('title');
  await nextTurn();
  await timers.pass(999);
  assert.deepEqual(attempts, [0]);
  await timers.pass(3000);
  assert.deepEqual(attempts, [0, 1000]);
  await timers.pass(6000);
  assert.deepEqual(attempts, [0, 1000, 4000]);
  await timers.pass(10_001);
  assert.deepEqual(attempts, [0, 1000, 4000, 10000]);
  assert.equal(ctx.played().length, 0);
  system.playMusic('title');
  await nextTurn();
  assert.deepEqual(attempts, [0, 1000, 4000, 10000, 20000]);
  assert.equal(ctx.played(title.url).length, 1);
});

test('没解锁、未下载或被中断时音效直接跳过，之后不补播', async () => {
  const { ctx, system, unlock } = setup();
  system.preload([], ['tap']);
  await nextTurn();
  system.playSfx('tap');
  await unlock();
  system.playSfx('button');
  ctx.change('interrupted');
  system.playSfx('tap');
  await unlock();
  system.preload([], ['button']);
  await nextTurn();
  assert.equal(ctx.played().length, 0);
  system.playSfx('tap');
  assert.equal(ctx.played('tap.wav').length, 1);
});

test('第一次解锁失败后保留待播曲，下一次按键恢复时只开播一次', async () => {
  const { ctx, system, win, unlock } = setup();
  ctx.rejectResume = true;
  system.playMusic('title');
  await unlock();
  assert.equal(system.unlocked, false);
  assert.equal(ctx.played().length, 0);
  ctx.rejectResume = false;
  win.fire('keydown');
  await nextTurn();
  assert.equal(system.unlocked, true);
  assert.equal(ctx.played(title.url).length, 1);
  win.fire('mousedown');
  await nextTurn();
  assert.equal(ctx.played(title.url).length, 1);
});

test('每种音效最多四个，超限停最早的同种音效，增益乘两级音量并应用播放速度', async () => {
  const { ctx, system, unlock } = setup();
  await unlock();
  system.preload([], ['tap', 'button']);
  await nextTurn();
  system.playSfx('button');
  for (let i = 0; i < 4; i++) system.playSfx('tap', { volume: 0.5, rate: 1.25 });
  const firstFour = ctx.played('tap.wav');
  assert.equal(firstFour.length, 4);
  for (const node of firstFour) {
    assert.equal(node.playbackRate.value, 1.25);
    near(gainOf(node).gain.value, 0.3);
    assert.deepEqual(node.stops, []);
  }
  system.playSfx('tap');
  const all = ctx.played('tap.wav');
  assert.equal(all.length, 5);
  assert.equal(all[0].stops.length, 1);
  assert.ok(all.slice(1).every(node => !node.stops.length));
  const button = ctx.played('button.wav')[0];
  assert.deepEqual(button.stops, []);
  assert.equal(button.playbackRate.value, 1);
  assert.equal(gainOf(button).gain.value, 1);
  assert.equal(all[4].playbackRate.value, 1);
  near(gainOf(all[4]).gain.value, 0.6);
});

test('音乐和音效的总增益独立平滑且夹到零至一，压低期间改音量也会生效', async () => {
  const { ctx, system, unlock } = setup();
  await unlock();
  system.playMusic('title');
  system.preload([], ['tap']);
  await nextTurn();
  system.playSfx('tap');
  const musicBus = gainOf(gainOf(ctx.played(title.url)[0]));
  const sfxBus = gainOf(gainOf(ctx.played('tap.wav')[0]));
  assert.equal(musicBus.output, ctx.destination);
  assert.equal(sfxBus.output, ctx.destination);
  assert.notEqual(musicBus, sfxBus);
  for (const [input, clipped] of [[5, 1], [-2, 0], [0.7, 0.7]]) {
    system.setMusicVolume(input);
    system.setSfxVolume(input);
    for (const bus of [musicBus, sfxBus]) {
      assert.ok(['ramp', 'target'].includes(bus.gain.events.at(-1)!.kind));
      near(bus.gain.value, clipped);
    }
  }
  system.setDucked(true);
  near(musicBus.gain.value, 0.28);
  system.setMusicVolume(0.25);
  near(musicBus.gain.value, 0.1);
  system.setDucked(false);
  near(musicBus.gain.value, 0.25);
  near(sfxBus.gain.value, 0.7);
});

test('河边的营业曲也是两首轮流放，用它们自己的参数；和老店的营业曲来回换，各放各的', async () => {
  const { system, ctx, timers, unlock } = setup();
  await unlock();
  system.playMusic('riverside');
  await nextTurn();
  const origin = ctx.played()[0].started!.when;
  await timers.pass(22_000);
  const sequence = ctx.played().map(node => node.started!);
  assert.deepEqual(sequence.map(item => item.url), [riverA.url, riverB.url, riverA.url, riverB.url]);
  // 9 − 1.5 = 7.5 接 B，再过 13 − 0.5 = 12.5 接 A
  [0, 7.5, 20, 27.5].forEach((delta, i) => near(sequence[i].when, origin + delta));
  system.playMusic('business');
  await nextTurn();
  assert.deepEqual(ctx.played().slice(4).map(node => node.started!.url), [a.url, c.url]);
});

test('满河船灯是一首循环的曲子，放到循环终点跳回循环起点', async () => {
  const { system, ctx, timers, unlock } = setup();
  await unlock();
  system.playMusic('lanterns');
  await nextTurn();
  await timers.pass(120_000);
  const [node, ...others] = ctx.played();
  assert.deepEqual(others, []);
  assert.deepEqual([node.started!.url, node.loop, node.loopStart, node.loopEnd], [lanterns.url, true, 6.5, 48.25]);
  assert.equal(node.ended, false);
});
