import type { AudioSystem, MusicId, PlaySfxOptions, SfxId, SongTrack, SoundManifest } from './types.ts';

type ContextFactory = (options?: AudioContextOptions) => AudioContext;
type Timer = (callback: () => void, ms: number) => number;

/** 测试可以分别替换浏览器的声音、网络、时钟和事件来源。 */
export interface AudioDeps {
  createAudioContext?: ContextFactory;
  createWebkitAudioContext?: ContextFactory;
  fetch?: (url: string) => Promise<Pick<Response, 'ok' | 'arrayBuffer'>>;
  setTimeout?: Timer;
  setInterval?: Timer;
  clearInterval?: (id: number) => void;
  window?: Pick<EventTarget, 'addEventListener'>;
  document?: Pick<Document, 'addEventListener' | 'hidden'>;
}

export function nextSongStart(prevStart: number, prev: SongTrack, next: SongTrack): number {
  return prevStart + prev.handoff - next.leadIn;
}

const retryDelays = [1000, 3000, 6000];
const fadeInSeconds = 0.05;

function attempt<T>(operation: () => T): T | undefined {
  try {
    return operation();
  } catch {
    // 声音设备不可用时，游戏仍可继续。
    return undefined;
  }
}

function clampVolume(value: number): number {
  return Math.max(0, Math.min(1, value)) || 0;
}

interface MusicRequest {
  id: MusicId;
  buffers?: AudioBuffer[];
}

interface Playback {
  start: number;
  gain: GainNode;
  // 值是该节点自然结束的音频时刻，循环曲为 Infinity。
  sources: Map<AudioBufferSourceNode, number>;
  interval?: number;
  fade?: { from: number; start: number; end: number };
}

export function createAudioSystem(manifest: SoundManifest, deps: AudioDeps = {}): AudioSystem {
  const doc = deps.document ?? globalThis.document;
  const win = deps.window ?? globalThis.window;
  const delay = deps.setTimeout ?? ((fn, ms) => window.setTimeout(fn, ms));
  const every = deps.setInterval ?? ((fn, ms) => window.setInterval(fn, ms));
  const cancelInterval = deps.clearInterval ?? (id => window.clearInterval(id));
  const fetchFile = deps.fetch ?? (url => fetch(url));
  let ctx: AudioContext | null = null;
  let initialized = false;
  let hadGesture = false;
  let unlocked = false;
  let musicBus: GainNode | undefined;
  let sfxBus: GainNode | undefined;
  let musicVolume = 1;
  let sfxVolume = 1;
  let ducked = false;
  let wanted: MusicRequest | undefined;
  let playing: Playback | undefined;
  let fading: Playback | undefined;
  let musicDecoding = Promise.resolve();
  const voices = new Map<SfxId, Map<AudioBufferSourceNode, GainNode>>();

  // 正在读取响应正文也占下载名额，重试等待期间则让给队列中的下一个文件。
  let downloads = 0;
  const waiting: Array<() => void> = [];
  async function download(url: string): Promise<ArrayBuffer> {
    if (downloads === 2) await new Promise<void>(resolve => waiting.push(resolve));
    else downloads++;
    try {
      const response = await fetchFile(url);
      if (!response.ok) throw new Error('声音下载失败');
      return await response.arrayBuffer();
    } finally {
      const next = waiting.shift();
      if (next) next();
      else downloads--;
    }
  }

  function decode(bytes: ArrayBuffer): Promise<AudioBuffer> {
    return new Promise((resolve, reject) => {
      // 老 Safari 只回调，另一些实现只返回 Promise；两者都触发时也只结算一次。
      ctx!.decodeAudioData(bytes, resolve, reject)?.then(resolve, reject);
    });
  }

  function assetCache<T>(prepare: (bytes: ArrayBuffer) => T | Promise<T>) {
    const ready = new Map<string, T>();
    const pending = new Map<string, Promise<T>>();
    async function fetchWithRetry(url: string): Promise<T> {
      for (let i = 0; ; i++) {
        try {
          return await prepare(await download(url));
        } catch (error) {
          if (i === retryDelays.length) throw error;
          await new Promise<void>(resolve => delay(resolve, retryDelays[i]));
        }
      }
    }
    function load(url: string): Promise<T> {
      const value = ready.get(url);
      if (value !== undefined) return Promise.resolve(value);
      let task = pending.get(url);
      if (!task) {
        task = fetchWithRetry(url).then(result => {
          ready.set(url, result);
          return result;
        }).finally(() => pending.delete(url));
        pending.set(url, task);
      }
      return task;
    }
    return { ready, load };
  }

  const musicFiles = assetCache(bytes => bytes);
  const sounds = assetCache(decode);

  function preload(music: MusicId[], sfx: SfxId[]): void {
    if (!ctx) return;
    for (const id of music) {
      for (const track of manifest.music[id]) void musicFiles.load(track.url).catch(() => {});
    }
    for (const id of sfx) void sounds.load(manifest.sfx[id].url).catch(() => {});
  }

  function releaseGain(session: Playback): void {
    attempt(() => session.gain.disconnect());
    if (fading === session) fading = undefined;
  }

  function detach(session: Playback, node: AudioBufferSourceNode): void {
    if (!session.sources.delete(node)) return;
    node.onended = null;
    attempt(() => node.disconnect());
    if (session.fade && !session.sources.size) releaseGain(session);
  }

  function fadeSession(session: Playback, now: number, end: number): void {
    const previous = session.fade;
    if (previous && previous.end <= end) return;
    // 淡入或淡出中途再次换曲时，从这一刻实际应有的音量继续。
    const from = previous
      ? previous.from * clampVolume((previous.end - now) / (previous.end - previous.start))
      : clampVolume((now - session.start) / fadeInSeconds);
    session.fade = { from, start: now, end };
    if (end > now) fading = session;
    attempt(() => {
      const gain = session.gain.gain;
      gain.cancelScheduledValues(now);
      gain.setValueAtTime(from, now);
      gain.linearRampToValueAtTime(0, end);
    });
    if (!session.sources.size) releaseGain(session);
    for (const node of session.sources.keys()) {
      const stopped = attempt(() => { node.stop(end); return true; });
      if (!stopped || end <= now) detach(session, node);
    }
  }

  function fadeOut(fadeMs: number): void {
    if (!ctx) return;
    const now = ctx.currentTime;
    const end = now + (Number.isFinite(fadeMs) ? Math.max(0, fadeMs) / 1000 : 0);
    // 下一首尚在下载或还没响时，stopMusic(0) 也能立刻截断上一首的尾音。
    if (fading) fadeSession(fading, now, end);
    const session = playing;
    if (!session) return;
    playing = undefined;
    if (session.interval !== undefined) attempt(() => cancelInterval(session.interval!));
    fadeSession(session, now, now < session.start ? now : end);
  }

  function musicSource(session: Playback, buffer: AudioBuffer, end: number): AudioBufferSourceNode {
    const node = ctx!.createBufferSource();
    session.sources.set(node, end);
    node.onended = () => detach(session, node);
    node.buffer = buffer;
    node.connect(session.gain);
    return node;
  }

  function startInTurns(session: Playback, tracks: SongTrack[], buffers: AudioBuffer[]): void {
    const [a, c] = tracks;
    const stepA = nextSongStart(0, a, c);
    const stepC = nextSongStart(0, c, a);
    if (!(stepA > 0 && stepC > 0)) throw new Error('营业曲的换歌时刻必须向前推进');
    const cycle = stepA + stepC;
    const longest = Math.max(a.duration, c.duration);
    let index = 0;
    let virtualStart = session.start;

    function scheduleSong(): void {
      const when = Math.max(ctx!.currentTime + 0.05, virtualStart);
      const offset = when - virtualStart;
      const duration = tracks[index].duration;
      if (offset < duration - 0.05) {
        musicSource(session, buffers[index], virtualStart + duration).start(when, offset);
      }
    }
    function queueNext(): void {
      const next = 1 - index;
      virtualStart = nextSongStart(virtualStart, tracks[index], tracks[next]);
      index = next;
      scheduleSong();
    }
    function tick(): void {
      if (playing !== session || ctx!.state !== 'running') return;
      const now = ctx!.currentTime;
      // 长时间冻结后，整轮都已播完的 A、C 可以直接跳过。仍可能有尾音的一轮照常排。
      const elapsedCycles = Math.floor((now - virtualStart - longest) / cycle);
      if (elapsedCycles > 0) virtualStart += elapsedCycles * cycle;
      while (virtualStart <= now) queueNext();
      for (const [node, end] of session.sources) {
        if (end + 1 < now) detach(session, node);
      }
    }
    scheduleSong();
    queueNext();
    session.interval = every(() => {
      try {
        tick();
      } catch {
        if (playing === session) stopMusic(0);
      }
    }, 500);
  }

  function startPrepared(): void {
    const request = wanted;
    const buffers = request?.buffers;
    if (!ctx || !unlocked || ctx.state !== 'running' || doc?.hidden || !buffers || !request || playing) return;
    try {
      const tracks = manifest.music[request.id];
      const start = Math.max(ctx.currentTime + 0.2, fading?.fade?.end ?? 0);
      const gain = ctx.createGain();
      const session: Playback = { start, gain, sources: new Map() };
      playing = session;
      // 此后只有正在播放的节点和营业曲排程持有解码结果。
      request.buffers = undefined;
      gain.connect(musicBus!);
      gain.gain.setValueAtTime(0, ctx.currentTime);
      gain.gain.setValueAtTime(0, start);
      gain.gain.linearRampToValueAtTime(1, start + fadeInSeconds);
      // 看清单里有什么，不看名字：老店和河边的营业曲都是两首轮流放
      const [first, second] = tracks;
      if (tracks.length === 2 && first.mode === 'song' && second.mode === 'song') {
        startInTurns(session, [first, second], buffers);
      } else if (tracks.length === 1 && first.mode === 'loop') {
        const node = musicSource(session, buffers[0], Infinity);
        node.loop = true;
        node.loopStart = first.loopStart;
        node.loopEnd = first.loopEnd;
        node.start(start, 0);
      } else {
        throw new Error('背景音乐要么是两首单曲（轮流放），要么是一首循环的');
      }
    } catch {
      stopMusic(0);
    }
  }

  async function decodeSelected(request: MusicRequest, files: ArrayBuffer[]): Promise<void> {
    const buffers: AudioBuffer[] = [];
    for (const [index, file] of files.entries()) {
      if (wanted !== request) return;
      // decodeAudioData 会转移输入缓冲区；缓存里的 MP3 原件要留给下一次切歌。
      try {
        buffers.push(await decode(file.slice(0)));
      } catch (error) {
        const url = manifest.music[request.id][index].url;
        if (musicFiles.ready.get(url) === file) musicFiles.ready.delete(url);
        throw error;
      }
    }
    if (wanted !== request) return;
    request.buffers = buffers;
    startPrepared();
  }

  async function prepareMusic(request: MusicRequest): Promise<void> {
    try {
      const files = await Promise.all(manifest.music[request.id].map(track => musicFiles.load(track.url)));
      if (wanted !== request) return;
      // 已经交给系统的解码不能取消。快速切换时最多解码一首长曲，轮到过期请求就跳过。
      const job = musicDecoding.then(() => decodeSelected(request, files));
      musicDecoding = job.catch(() => {});
      await job;
    } catch {
      if (wanted === request) wanted = undefined;
    }
  }

  function playMusic(id: MusicId, fadeMs = 800): void {
    if (!ctx || wanted?.id === id) return;
    fadeOut(fadeMs);
    wanted = { id };
    void prepareMusic(wanted);
  }

  function stopMusic(fadeMs = 800): void {
    wanted = undefined;
    fadeOut(fadeMs);
  }

  function playSfx(id: SfxId, options: PlaySfxOptions = {}): void {
    if (!ctx || !unlocked || ctx.state !== 'running' || doc?.hidden) return;
    const sound = manifest.sfx[id];
    // 清单里没有这个音效（文件还没做出来）就不放
    if (!sound) return;
    const buffer = sounds.ready.get(sound.url);
    if (!buffer) return;
    let active = voices.get(id);
    if (!active) voices.set(id, active = new Map());
    const group = active;
    function release(node: AudioBufferSourceNode): void {
      const gain = group.get(node);
      if (!gain) return;
      group.delete(node);
      node.onended = null;
      attempt(() => node.disconnect());
      attempt(() => gain.disconnect());
    }
    const node = ctx.createBufferSource();
    const gain = ctx.createGain();
    group.set(node, gain);
    try {
      node.onended = () => release(node);
      gain.gain.value = (sound.volume ?? 1) * (options.volume ?? 1);
      node.playbackRate.value = options.rate ?? 1;
      node.buffer = buffer;
      node.connect(gain);
      gain.connect(sfxBus!);
      if (group.size > 4) {
        const oldest = group.keys().next().value!;
        attempt(() => oldest.stop());
        release(oldest);
      }
      node.start();
    } catch {
      release(node);
    }
  }

  function updateVolume(bus: GainNode | undefined, value: number): void {
    if (ctx && bus) attempt(() => bus.gain.setTargetAtTime(value, ctx!.currentTime, 0.015));
  }
  function updateMusicVolume(): void {
    updateVolume(musicBus, musicVolume * (ducked ? 0.4 : 1));
  }

  function checkRunning(): void {
    if (hadGesture && ctx?.state === 'running') {
      unlocked = true;
      startPrepared();
    }
  }
  function resume(): void {
    attempt(() => { void ctx!.resume().then(checkRunning).catch(() => {}); });
  }
  function gesture(): void {
    hadGesture = true;
    if (ctx!.state !== 'running') {
      resume();
      // 在手势的同步调用栈里启动一个采样的静音，兼容老 iPhone。
      attempt(() => {
        const node = ctx!.createBufferSource();
        node.onended = () => attempt(() => node.disconnect());
        node.buffer = ctx!.createBuffer(1, 1, ctx!.sampleRate);
        node.connect(ctx!.destination);
        node.start();
      });
    }
    checkRunning();
  }

  function init(): void {
    if (initialized) return;
    initialized = true;
    const standard = deps.createAudioContext ?? (options =>
      options ? new AudioContext(options) : new AudioContext());
    const webkit = deps.createWebkitAudioContext ?? (options => {
      const LegacyContext = (globalThis.window as Window & { webkitAudioContext?: typeof AudioContext })?.webkitAudioContext;
      if (!LegacyContext) throw new Error('浏览器没有旧版声音接口');
      return options ? new LegacyContext(options) : new LegacyContext();
    });
    for (const create of [standard, webkit]) {
      ctx = attempt(() => create({ sampleRate: 48000 })) ?? attempt(() => create()) ?? null;
      if (ctx) break;
    }
    if (!ctx) return;
    try {
      musicBus = ctx.createGain();
      sfxBus = ctx.createGain();
      musicBus.gain.value = musicVolume * (ducked ? 0.4 : 1);
      sfxBus.gain.value = sfxVolume;
      musicBus.connect(ctx.destination);
      sfxBus.connect(ctx.destination);
    } catch {
      attempt(() => musicBus?.disconnect());
      attempt(() => sfxBus?.disconnect());
      attempt(() => { void ctx!.close().catch(() => {}); });
      ctx = null;
      return;
    }
    for (const event of ['pointerdown', 'touchend', 'mousedown', 'keydown']) {
      win?.addEventListener(event, gesture, { capture: true, passive: true });
    }
    attempt(() => ctx!.addEventListener('statechange', checkRunning));
    doc?.addEventListener('visibilitychange', () => {
      if (doc.hidden) attempt(() => { void ctx!.suspend().catch(() => {}); });
      else resume();
    });
  }

  return {
    init: () => { attempt(init); },
    get context() { return ctx; },
    get unlocked() { return unlocked; },
    preload: (music, sfx) => { attempt(() => preload(music, sfx)); },
    playMusic: (id, fadeMs) => { attempt(() => playMusic(id, fadeMs)); },
    stopMusic: fadeMs => { attempt(() => stopMusic(fadeMs)); },
    playSfx: (id, options) => { attempt(() => playSfx(id, options)); },
    setMusicVolume(value) { musicVolume = clampVolume(value); updateMusicVolume(); },
    setSfxVolume(value) { sfxVolume = clampVolume(value); updateVolume(sfxBus, sfxVolume); },
    setDucked(value) { ducked = value; updateMusicVolume(); },
  };
}
