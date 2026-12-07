// 加载画面的小程序（index.html 里 #boot 下面那段内联脚本）的测试。
// 做法：把那段脚本原样从 index.html 里抽出来，放进假的页面、假的时钟里跑，再看它把页面改成了什么样。
// 时间由测试来拨（advance / freeze），不真的等。

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const html = readFileSync(new URL('../../index.html', import.meta.url), 'utf8');
const inlineScripts = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi)]
  .filter(match => !/\bsrc\s*=/.test(match[1]))
  .map(match => match[2]);
const code = inlineScripts[0] ?? '';

// 画面上会出现的话（和 index.html 里写的要一字不差）
const SLOW = '网络有点慢，还在加载……\n也可以点下面的按钮重新打开';
const STUCK = '好像卡住了\n请点下面的按钮重新打开';
const OFFLINE = '手机好像还没连上网\n连上以后再点一次';
const SCRIPT_FAILED = '没加载出来，请检查一下网络';
const RELOAD = '重新打开';
const RETRY = '再试一次';

interface FakeElement {
  id: string;
  textContent: string;
  hidden: boolean;
  className: string;
  attrs: Record<string, string>;
  vars: Record<string, string>;
  style: { visibility: string; setProperty(name: string, value: string): void };
  setAttribute(name: string, value: string): void;
  onclick: (() => void) | null;
  parentNode: { removeChild(node: FakeElement): void } | null;
}

interface BootApi {
  manifest: unknown;
  set(fraction?: unknown, note?: unknown): void;
  alive(): void;
  fail(message: string, retry?: unknown): void;
  finish(): void;
}

type Listener = { on: 'window' | 'document'; type: string; fn: (event: unknown) => void; capture: boolean };
type ListenerOptions = boolean | { capture?: boolean } | null | undefined;
// addEventListener 的第三个参数：true 或者 { capture: true } 才是装在捕获阶段
const isCapture = (options: ListenerOptions) => options === true || (typeof options === 'object' && options?.capture === true);
type Timer = { at: number; fn: () => void; every?: number };

function makeWorld(start: { visibility?: string; onLine?: boolean | undefined } = {}) {
  let now = 1_700_000_000_000;
  let nextId = 0;
  const timers = new Map<number, Timer>();
  const frames = new Map<number, () => void>();
  const listeners: Listener[] = [];
  const percents: number[] = [];
  let framesOn = true;
  let removals = 0;
  let reloads = 0;

  function element(id: string): FakeElement {
    const el: FakeElement = {
      id, textContent: '', hidden: false, className: '', attrs: {}, vars: {},
      style: { visibility: '', setProperty(name, value) { el.vars[name] = value; } },
      setAttribute(name, value) { el.attrs[name] = value; },
      onclick: null,
      parentNode: null,
    };
    return el;
  }
  const els: Record<string, FakeElement> = {};
  function byId(id: string): FakeElement | null {
    // 只认 index.html 里真的有的 id：脚本里写错了 id，这里就拿到 null，测试马上报错
    if (!html.includes(`id="${id}"`)) return null;
    return (els[id] ??= element(id));
  }
  // 和 index.html 里一开始的样子一致：提示是收着的，按钮上写着「重新打开」
  byId('bootMsg')!.hidden = /<div id="bootMsg"[^>]*\shidden[\s>]/.test(html);
  byId('bootReload')!.textContent = /<button[^>]*id="bootReload"[^>]*>([^<]*)</.exec(html)?.[1] ?? '';
  const boot = byId('boot')!;
  boot.parentNode = {
    removeChild(node) {
      removals++;
      node.parentNode = null;
    },
  };

  const win: {
    __teahouseBoot?: BootApi;
    addEventListener(type: string, fn: (event: unknown) => void, options?: ListenerOptions): void;
  } = {
    addEventListener(type, fn, options) { listeners.push({ on: 'window', type, fn, capture: isCapture(options) }); },
  };
  const doc = {
    visibilityState: start.visibility ?? 'visible',
    getElementById: byId,
    addEventListener(type: string, fn: (event: unknown) => void, options?: ListenerOptions) {
      listeners.push({ on: 'document', type, fn, capture: isCapture(options) });
    },
  };
  const nav: { onLine?: boolean } = { onLine: 'onLine' in start ? start.onLine : true };
  const env = {
    window: win,
    document: doc,
    navigator: nav,
    location: { reload() { reloads++; } },
    Date: { now: () => now },
    setTimeout(fn: () => void, ms?: number) { timers.set(++nextId, { at: now + (ms ?? 0), fn }); return nextId; },
    clearTimeout(id: number) { timers.delete(id); },
    setInterval(fn: () => void, ms: number) { timers.set(++nextId, { at: now + ms, fn, every: ms }); return nextId; },
    clearInterval(id: number) { timers.delete(id); },
    requestAnimationFrame(fn: () => void) { frames.set(++nextId, fn); return nextId; },
  };
  new Function(...Object.keys(env), code)(...Object.values(env));
  const api = win.__teahouseBoot!;

  function runDueTimers() {
    const due = [...timers].filter(([, timer]) => timer.at <= now).sort((a, b) => a[1].at - b[1].at);
    for (const [id, timer] of due) {
      if (!timers.has(id)) continue;
      // 和浏览器一样：被冻住很久的计时器回来只响一次，不会把落下的次数补上
      if (timer.every) timer.at = timer.at + timer.every > now ? timer.at + timer.every : now + timer.every;
      else timers.delete(id);
      timer.fn();
    }
  }

  const world = {
    api, els, win, doc, nav,
    /** 往前走 ms 毫秒：每 16 毫秒一帧，到点的计时器和动画都会跑 */
    advance(ms: number) {
      const end = now + ms;
      while (now < end) {
        now = Math.min(end, now + 16);
        runDueTimers();
        if (framesOn) {
          const batch = [...frames.values()];
          frames.clear();
          for (const fn of batch) fn();
        }
        percents.push(parseInt(els.bootPct.textContent, 10));
      }
    },
    /** 页面被冻住 ms 毫秒：钟在走，但计时器和动画都不跑（iPhone 把页面放到后台时就是这样） */
    freeze(ms: number) { now += ms; },
    /** 关掉动画帧（页面在后台时 requestAnimationFrame 不会跑） */
    stopFrames() { framesOn = false; },
    emit(on: 'window' | 'document', type: string, event: unknown = {}) {
      // 和浏览器一样：页面元素（脚本、图片）下载失败的 error 事件不冒泡，
      // window 上只有装在捕获阶段的监听（addEventListener 的第三个参数是 true）才收得到
      const target = (event as { target?: { tagName?: unknown } } | null)?.target;
      const fromElement = on === 'window' && type === 'error' && typeof target?.tagName === 'string';
      for (const listener of [...listeners]) {
        if (listener.on !== on || listener.type !== type) continue;
        if (fromElement && !listener.capture) continue;
        listener.fn(event);
      }
    },
    /** 切到后台 / 回到前台，并发出 visibilitychange */
    setVisible(visible: boolean) {
      doc.visibilityState = visible ? 'visible' : 'hidden';
      world.emit('document', 'visibilitychange');
    },
    click() { els.bootReload.onclick!(); },
    /** 现在显示的提示；没显示就是 null */
    msg: () => (els.bootMsg.hidden ? null : els.bootMsgText.textContent),
    button: () => els.bootReload.textContent,
    labelShown: () => els.bootLabel.style.visibility !== 'hidden',
    pct: () => els.bootPct.textContent,
    stage: () => els.bootStage.textContent,
    fadedOut: () => boot.className === 'out',
    removed: () => boot.parentNode === null,
    removals: () => removals,
    reloads: () => reloads,
    pending: () => timers.size + frames.size,
    /** 一路上的百分比有没有倒退过 */
    neverWentBack: () => percents.every((value, i) => i === 0 || value >= percents[i - 1]),
  };
  return world;
}

/** 一个会记下被调用了几次的再试做法 */
function counter() {
  const fn = () => { fn.calls++; };
  fn.calls = 0;
  return fn;
}

// ---------- 页面和脚本本身 ----------

test('index.html 里只有一段内联脚本，清单的占位符正好出现一次，没填时是 null', () => {
  assert.equal(inlineScripts.length, 1);
  assert.equal(html.split('/*__FIRST_PLAY__*/null').length, 2);
  assert.ok(code.includes('/*__FIRST_PLAY__*/null'));
  const w = makeWorld();
  assert.equal(w.api.manifest, null);
  assert.deepEqual(Object.keys(w.api).sort(), ['alive', 'fail', 'finish', 'manifest', 'set']);
});

/** 去掉注释，把字符串换成空字符串，免得里面的字被当成代码（脚本里没有正则字面量，所以不用管它） */
function withoutCommentsAndStrings(source: string): string {
  let out = '';
  let i = 0;
  while (i < source.length) {
    const two = source.slice(i, i + 2);
    const one = source[i];
    if (two === '/*') {
      const end = source.indexOf('*/', i + 2);
      i = end < 0 ? source.length : end + 2;
      out += ' ';
    } else if (two === '//') {
      const end = source.indexOf('\n', i);
      i = end < 0 ? source.length : end;
    } else if (one === "'" || one === '"') {
      i++;
      while (i < source.length && source[i] !== one && source[i] !== '\n') i += source[i] === '\\' ? 2 : 1;
      i++;
      out += one + one;
    } else {
      out += one;
      i++;
    }
  }
  return out;
}

test('内联脚本仍然是纯 ES5（粗查）', () => {
  assert.equal(code.includes('`'), false, '不能有反引号（模板字符串）');
  const bare = withoutCommentsAndStrings(code);
  // 粗查自己要靠得住：去掉注释和字符串以后，剩下的不该再有引号和中文
  assert.equal(/['"一-鿿]/.test(bare.replace(/''|""/g, '')), false);
  assert.equal(withoutCommentsAndStrings('var a = "x=>y"; /* let b */ var c = \'`\'; // const d\nvar e;'), 'var a = "";   var c = \'\'; \nvar e;');
  const banned: Array<[string, RegExp]> = [
    ['箭头函数', /=>/], ['let', /\blet\b/], ['const', /\bconst\b/], ['Promise', /\bPromise\b/],
    ['class', /\bclass\b/], ['async', /\basync\b/], ['await', /\bawait\b/], ['?.', /\?\./], ['??', /\?\?/],
    ['展开 ...', /\.\.\./], ['for…of', /\bof\b/], ['解构', /\bvar\s*[[{]/], ['默认参数', /function\s*\w*\s*\([^)]*=/],
  ];
  assert.deepEqual(banned.filter(([, pattern]) => pattern.test(bare)).map(([name]) => name), []);
});

test('一开始：0%，「正在开门……」，提示收着，纸签显示着', () => {
  const w = makeWorld();
  assert.equal(w.pct(), '0%');
  assert.equal(w.stage(), '正在开门……');
  assert.equal(w.msg(), null);
  assert.equal(w.button(), RELOAD);
  assert.ok(w.labelShown());
});

// ---------- set ----------

test('set：百分比、进度条和纸签上的字跟着进度走', () => {
  const w = makeWorld();
  for (const [fraction, pct, stage, x] of [
    [0.1, '10%', '正在开门……', '13.50%'],
    [0.3, '30%', '正在烧水……', '31.75%'],
    [0.6, '60%', '正在摆茶具……', '59.13%'],
    [0.9, '90%', '就快好了……', '86.50%'],
  ] as const) {
    w.api.set(fraction);
    w.advance(3000);
    assert.equal(w.pct(), pct);
    assert.equal(w.stage(), stage);
    assert.equal(w.els.boot.attrs['aria-valuenow'], String(parseInt(pct, 10)));
    assert.equal(w.els.bootBar.vars['--x'], x);
  }
  assert.ok(w.neverWentBack());
});

test('set：进度只增不减', () => {
  const w = makeWorld();
  w.api.set(0.5);
  w.advance(3000);
  assert.equal(w.pct(), '50%');
  w.api.set(0.2);
  w.api.set(0);
  w.advance(3000);
  assert.equal(w.pct(), '50%');
  w.api.set(0.7);
  w.advance(3000);
  assert.equal(w.pct(), '70%');
  assert.ok(w.neverWentBack());
});

test('set：note 临时换掉纸签上的字，不传就换回来；不改百分比', () => {
  const w = makeWorld();
  w.api.set(0.3);
  w.advance(3000);
  w.api.set(0.3, '网络有点慢，正在重新连接……');
  assert.equal(w.stage(), '网络有点慢，正在重新连接……');
  assert.equal(w.pct(), '30%');
  w.advance(3000);
  assert.equal(w.stage(), '网络有点慢，正在重新连接……');
  w.api.set(0.3);
  assert.equal(w.stage(), '正在烧水……');
  assert.equal(w.pct(), '30%');
});

test('set：乱七八糟的参数不会出错，也不会让进度倒退或超过 100%', () => {
  const w = makeWorld();
  w.api.set(0.4);
  w.advance(3000);
  w.api.set(Number.NaN);
  w.api.set(-3);
  w.api.set(undefined, 123);
  w.api.set();
  w.advance(3000);
  assert.equal(w.pct(), '40%');
  w.api.set('0.6');
  w.advance(3000);
  assert.equal(w.pct(), '60%');
  w.api.set(7);
  w.advance(3000);
  assert.equal(w.pct(), '100%');
  assert.equal(w.els.bootBar.vars['--x'], '95.63%');
  assert.ok(w.neverWentBack());
});

// ---------- finish ----------

test('finish：走到 100%，淡出，然后把加载层拿掉', () => {
  const w = makeWorld();
  w.api.set(0.95);
  w.advance(1000);
  w.api.finish();
  w.advance(300);
  assert.equal(w.removed(), false);
  w.advance(1700);
  assert.equal(w.pct(), '100%');
  assert.ok(w.fadedOut());
  assert.ok(w.removed());
  w.advance(1000); // 过了 2.5 秒的保险：不会再拿第二次
  assert.equal(w.removals(), 1);
  assert.equal(w.pending(), 0, '收场以后不该还留着计时器');
  assert.ok(w.neverWentBack());
});

test('set：每一个整数百分比都能走到（数字不会比实际少 1）', () => {
  // 加载画面一出来自己就先走到 3%，所以从 4% 试起
  const idle = makeWorld();
  idle.advance(3000);
  assert.equal(idle.pct(), '3%');
  for (let percent = 4; percent <= 100; percent++) {
    const w = makeWorld();
    w.api.set(percent / 100);
    w.advance(3000);
    assert.equal(w.pct(), `${percent}%`);
  }
});

test('finish：之后的 set 和 fail 都无效', () => {
  const w = makeWorld();
  w.api.set(0.5);
  w.advance(500);
  w.api.finish();
  const retry = counter();
  w.api.fail('出错了', retry);
  w.api.set(0.2, '后来的字');
  assert.equal(w.msg(), null);
  assert.notEqual(w.stage(), '后来的字');
  w.advance(5000);
  assert.equal(w.msg(), null);
  assert.ok(w.labelShown());
  assert.equal(w.pct(), '100%');
  assert.ok(w.removed());
  w.emit('window', 'online');
  w.click();
  assert.equal(retry.calls, 0);
  assert.equal(w.reloads(), 0);
});

test('finish：连调几次只走一遍', () => {
  const once = makeWorld();
  once.api.set(0.95);
  once.advance(200);
  once.api.finish();
  const thrice = makeWorld();
  thrice.api.set(0.95);
  thrice.advance(200);
  thrice.api.finish();
  thrice.api.finish();
  assert.equal(thrice.pending(), once.pending(), '多调的那次不该多挂计时器');
  thrice.advance(300);
  thrice.api.finish();
  thrice.advance(5000);
  thrice.api.finish();
  thrice.advance(5000);
  assert.equal(thrice.removals(), 1);
  assert.equal(thrice.pending(), 0);
});

test('finish：页面在后台、动画不走时，2.5 秒的保险也会把加载层拿掉', () => {
  const w = makeWorld();
  w.api.set(0.95);
  w.advance(200);
  w.stopFrames();
  w.api.finish();
  w.advance(2400);
  assert.equal(w.fadedOut(), false);
  assert.equal(w.removed(), false);
  w.advance(200);
  assert.ok(w.fadedOut());
  assert.equal(w.pct(), '100%');
  w.advance(700);
  assert.ok(w.removed());
  assert.equal(w.removals(), 1);
});

// ---------- fail ----------

test('fail：显示提示，纸签收起，进度不再动', () => {
  const w = makeWorld();
  w.api.set(0.4, '网络有点慢，正在重新连接……');
  w.advance(1000);
  w.api.fail('没加载出来，请检查一下网络');
  assert.equal(w.msg(), '没加载出来，请检查一下网络');
  assert.equal(w.labelShown(), false);
  w.api.set(0.9, '后来的字');
  w.advance(3000);
  assert.equal(w.pct(), '40%');
  assert.equal(w.msg(), '没加载出来，请检查一下网络');
});

test('fail：连着失败两次，保留第一句话和第一个按钮', () => {
  const w = makeWorld();
  const first = counter();
  const second = counter();
  w.api.fail('第一句', first);
  w.api.fail('第二句');
  assert.equal(w.msg(), '第一句');
  assert.equal(w.button(), RETRY);
  w.api.fail('第三句', second);
  w.click();
  assert.equal(first.calls, 1);
  assert.equal(second.calls, 0);
});

test('fail：之后 finish 还能正常收场', () => {
  const w = makeWorld();
  w.api.set(0.5);
  w.advance(500);
  w.api.fail('出错了', counter());
  w.api.finish();
  assert.equal(w.msg(), null);
  w.advance(5000);
  assert.ok(w.fadedOut());
  assert.ok(w.removed());
  assert.equal(w.pct(), '100%');
  assert.equal(w.pending(), 0);
});

// ---------- 有 retry 的 fail：原地再试 ----------

test('有 retry 的 fail：按钮是「再试一次」，点了回到加载状态，retry 只调用一次', () => {
  const w = makeWorld();
  const retry = counter();
  w.api.set(0.4, '网络有点慢，正在重新连接……');
  w.advance(1000);
  w.api.fail('没加载出来，请检查一下网络', retry);
  assert.equal(w.button(), RETRY);
  assert.equal(w.labelShown(), false);
  assert.equal(retry.calls, 0);

  w.click();
  assert.equal(retry.calls, 1);
  assert.equal(w.reloads(), 0, '再试一次不刷新页面');
  assert.equal(w.msg(), null);
  assert.ok(w.labelShown());
  assert.equal(w.stage(), '正在烧水……', '纸签上不该还留着上一遍的「正在重新连接」');
  assert.equal(w.pct(), '40%');

  // 回到了加载状态：set 能继续往前走
  w.api.set(0.7);
  w.advance(3000);
  assert.equal(w.pct(), '70%');
  assert.ok(w.neverWentBack());

  // 提示已经收起了，再点按钮的位置（或者再来一次 online）不会把 retry 再调一遍
  w.emit('window', 'online');
  assert.equal(retry.calls, 1);
});

test('有 retry 的 fail：再试以后还可以再失败、再试', () => {
  const w = makeWorld();
  const first = counter();
  const second = counter();
  w.api.fail('第一次没成', first);
  w.click();
  w.api.fail('第二次没成', second);
  assert.equal(w.msg(), '第二次没成');
  assert.equal(w.button(), RETRY);
  assert.equal(w.labelShown(), false);
  w.click();
  assert.deepEqual([first.calls, second.calls], [1, 1]);
  assert.equal(w.msg(), null);
  // 再失败一次、这回没给 retry：按钮换回「重新打开」
  w.api.fail('第三次没成');
  assert.equal(w.button(), RELOAD);
  w.click();
  assert.deepEqual([first.calls, second.calls, w.reloads()], [1, 1, 1]);
});

test('有 retry 的 fail：retry 里面马上又失败也行（不会丢、不会套娃）', () => {
  const w = makeWorld();
  let calls = 0;
  const retry = () => {
    calls++;
    w.api.fail(`第 ${calls + 1} 次没成`, retry);
  };
  w.api.fail('第 1 次没成', retry);
  w.click();
  assert.equal(calls, 1);
  assert.equal(w.msg(), '第 2 次没成');
  assert.equal(w.button(), RETRY);
  assert.equal(w.labelShown(), false);
  w.click();
  assert.equal(calls, 2);
  assert.equal(w.msg(), '第 3 次没成');
});

test('有 retry 的 fail：retry 自己抛错，按没有 retry 的失败处理', () => {
  const w = makeWorld();
  let calls = 0;
  w.api.fail('没加载出来，请检查一下网络', () => {
    calls++;
    throw new Error('再试的时候出错了');
  });
  assert.doesNotThrow(() => w.click());
  assert.equal(calls, 1);
  assert.equal(w.msg(), '没加载出来，请检查一下网络');
  assert.equal(w.button(), RELOAD);
  assert.equal(w.labelShown(), false);
  // 现在是「重新打开」：点了整页刷新，不会再调 retry
  w.click();
  assert.equal(calls, 1);
  assert.equal(w.reloads(), 1);
  // 也不会因为网络恢复自动再试
  w.emit('window', 'online');
  assert.equal(calls, 1);
});

test('有 retry 的 fail：retry 先让游戏开始收场、然后才抛错，不会再弹出失败提示', () => {
  const w = makeWorld();
  w.api.set(0.5);
  w.advance(500);
  w.api.fail('没加载出来，请检查一下网络', () => {
    w.api.finish();
    throw new Error('收场以后才出的错');
  });
  assert.doesNotThrow(() => w.click());
  assert.equal(w.msg(), null);
  assert.ok(w.labelShown());
  w.advance(5000);
  assert.equal(w.msg(), null);
  assert.equal(w.pct(), '100%');
  assert.ok(w.removed());
  assert.equal(w.pending(), 0);
});

test('retry 不是函数时当作没给', () => {
  const w = makeWorld();
  w.api.fail('出错了', '不是函数');
  assert.equal(w.button(), RELOAD);
  assert.doesNotThrow(() => w.click());
  assert.equal(w.reloads(), 1);
});

// ---------- 没有 retry 的 fail：重新打开 ----------

test('没有 retry 的 fail：按钮是「重新打开」；没连上网时点了不刷新、提示换字，连上以后点了才刷新', () => {
  const w = makeWorld({ onLine: false });
  w.api.fail('游戏刚更新过，请点下面的按钮重新打开');
  assert.equal(w.button(), RELOAD);
  w.click();
  assert.equal(w.reloads(), 0);
  assert.equal(w.msg(), OFFLINE);
  assert.equal(w.button(), RELOAD);
  assert.equal(w.labelShown(), false);
  w.click();
  assert.equal(w.reloads(), 0);
  assert.equal(w.msg(), OFFLINE);
  // 网络恢复本身不会自动刷新（没有 retry 就等人来点）
  w.nav.onLine = true;
  w.emit('window', 'online');
  assert.equal(w.reloads(), 0);
  w.click();
  assert.equal(w.reloads(), 1);
});

test('没有 retry 的 fail：连着网（或者浏览器说不清有没有网）时点了就刷新', () => {
  for (const onLine of [true, undefined]) {
    const w = makeWorld({ onLine });
    w.api.fail('出错了');
    w.click();
    assert.equal(w.reloads(), 1);
    assert.equal(w.msg(), '出错了');
  }
});

// ---------- online 事件 ----------

test('online：失败且有 retry 时自动再试一次；自动试过又失败，就等人来点', () => {
  const w = makeWorld();
  const retry = counter();
  w.api.set(0.4);
  w.api.fail('没加载出来，请检查一下网络', retry);
  w.emit('window', 'online');
  assert.equal(retry.calls, 1);
  assert.equal(w.msg(), null);
  assert.ok(w.labelShown());

  // 自动试的这一遍没有任何进展就又失败了：再来 online 不再自动试
  w.api.fail('没加载出来，请检查一下网络', retry);
  w.emit('window', 'online');
  w.emit('window', 'online');
  assert.equal(retry.calls, 1);
  assert.equal(w.msg(), '没加载出来，请检查一下网络');
  assert.equal(w.button(), RETRY);

  // 人点了以后照常再试；这之后的失败又可以自动试一次
  w.click();
  assert.equal(retry.calls, 2);
  w.api.fail('没加载出来，请检查一下网络', retry);
  w.emit('window', 'online');
  assert.equal(retry.calls, 3);
  w.api.fail('没加载出来，请检查一下网络', retry);
  w.emit('window', 'online');
  assert.equal(retry.calls, 3);
});

test('online：自动再试以后进度往前走过，下一次失败还能再自动试一次', () => {
  const w = makeWorld();
  const retry = counter();
  w.api.set(0.4);
  w.api.fail('没加载出来', retry);
  w.emit('window', 'online');
  assert.equal(retry.calls, 1);
  w.api.set(0.4); // 同样的进度不算往前走
  w.api.set(0.6);
  w.api.fail('没加载出来', retry);
  w.emit('window', 'online');
  assert.equal(retry.calls, 2);
});

test('online：正在加载、已经收场、或者没有 retry 时什么也不做', () => {
  const loading = makeWorld();
  loading.api.set(0.3);
  loading.emit('window', 'online');
  assert.equal(loading.msg(), null);
  assert.equal(loading.reloads(), 0);

  const failed = makeWorld();
  failed.api.fail('出错了');
  failed.emit('window', 'online');
  assert.equal(failed.msg(), '出错了');
  assert.equal(failed.reloads(), 0);

  const done = makeWorld();
  const retry = counter();
  done.api.fail('出错了', retry);
  done.api.finish();
  done.emit('window', 'online');
  assert.equal(retry.calls, 0);
});

// ---------- 看门狗 ----------

test('看门狗：进度停满 15 秒说「网络有点慢」，停满 45 秒说「好像卡住了」', () => {
  const w = makeWorld();
  w.api.set(0.3);
  w.advance(14500);
  assert.equal(w.msg(), null);
  w.advance(1500); // 16 秒
  assert.equal(w.msg(), SLOW);
  assert.equal(w.button(), RELOAD);
  assert.ok(w.labelShown(), '只是慢，纸签不收');
  w.advance(28500); // 44.5 秒
  assert.equal(w.msg(), SLOW);
  w.advance(1500); // 46 秒
  assert.equal(w.msg(), STUCK);
  assert.equal(w.button(), RELOAD);
  w.advance(600000);
  assert.equal(w.msg(), STUCK);
});

test('看门狗：游戏代码一直没来报进度（入口脚本运行出错）也会提示', () => {
  const w = makeWorld();
  w.advance(16000);
  assert.equal(w.msg(), SLOW);
  w.advance(30000);
  assert.equal(w.msg(), STUCK);
});

test('看门狗：页面上出过没人接住的错误，停满 15 秒直接说「好像卡住了」', () => {
  const cases: Array<(w: ReturnType<typeof makeWorld>) => void> = [
    w => w.emit('window', 'error', { target: w.win }), // 脚本运行时抛错：error 事件的 target 是 window
    w => w.emit('window', 'error', {}), // 没有 target 的 error 事件
    w => w.emit('window', 'unhandledrejection', { reason: new Error('没人接住') }),
  ];
  for (const raise of cases) {
    const w = makeWorld();
    w.api.set(0.95);
    w.advance(2000);
    raise(w);
    // 不马上判失败：不相干的报错不该打断加载
    assert.equal(w.msg(), null);
    assert.ok(w.labelShown());
    w.advance(12000); // 进度停了 14 秒
    assert.equal(w.msg(), null);
    w.api.set(0.95, '同样的进度'); // 还能照常 set，说明没有被判成失败
    assert.equal(w.stage(), '同样的进度');
    w.advance(2000); // 16 秒
    assert.equal(w.msg(), STUCK);
    assert.equal(w.button(), RELOAD);
  }
});

test('看门狗：图片这类页面元素下载失败不算那一笔', () => {
  const w = makeWorld();
  w.api.set(0.3);
  w.emit('window', 'error', { target: { tagName: 'IMG' } });
  w.emit('window', 'error', { target: { tagName: 'LINK' } });
  w.advance(16000);
  assert.equal(w.msg(), SLOW);
});

test('看门狗：进度往前走了，提示收回，记的那一笔错误也清掉', () => {
  const w = makeWorld();
  w.api.set(0.3);
  w.emit('window', 'error', { target: w.win });
  w.advance(16000);
  assert.equal(w.msg(), STUCK);
  w.api.set(0.3, '同样的进度不算');
  w.advance(100);
  assert.equal(w.msg(), STUCK);
  w.api.set(0.31);
  assert.equal(w.msg(), null);
  w.advance(14500);
  assert.equal(w.msg(), null);
  w.advance(1500); // 又停了 16 秒：那一笔已经清掉，所以是第一句
  assert.equal(w.msg(), SLOW);
  w.api.set(0.5);
  assert.equal(w.msg(), null);
  w.advance(44500);
  assert.equal(w.msg(), SLOW);
  w.advance(1500);
  assert.equal(w.msg(), STUCK);
});

test('看门狗：finish 或 fail 之后不再弹', () => {
  const finished = makeWorld();
  finished.api.set(0.95);
  finished.advance(14000);
  finished.api.finish();
  finished.advance(60000);
  assert.equal(finished.msg(), null);

  const failed = makeWorld();
  failed.api.set(0.4);
  failed.advance(17000);
  assert.equal(failed.msg(), SLOW);
  failed.api.fail('没加载出来，请检查一下网络');
  failed.emit('window', 'error', { target: failed.win });
  failed.advance(60000);
  assert.equal(failed.msg(), '没加载出来，请检查一下网络');
  assert.equal(failed.pending(), 0, '失败以后看门狗的计时器应该停掉');

  const late = makeWorld();
  late.api.set(0.95);
  late.advance(17000);
  assert.equal(late.msg(), SLOW);
  late.api.finish();
  assert.equal(late.msg(), null);
  late.advance(5000);
  assert.ok(late.removed());
});

test('看门狗的按钮是「重新打开」：没连上网时点了不刷新、提示换字，连上以后点了才刷新', () => {
  const w = makeWorld({ onLine: false });
  w.api.set(0.3);
  w.advance(16000);
  assert.equal(w.msg(), SLOW);
  w.click();
  assert.equal(w.reloads(), 0);
  assert.equal(w.msg(), OFFLINE);
  assert.equal(w.button(), RELOAD);
  // 「还没连上网」不会被下一秒的看门狗马上盖回去
  w.advance(5000);
  assert.equal(w.msg(), OFFLINE);
  // 还在加载状态：进度往前走了，提示照样收回
  w.api.set(0.5);
  assert.equal(w.msg(), null);
  w.advance(16000);
  assert.equal(w.msg(), SLOW);
  w.nav.onLine = true;
  w.click();
  assert.equal(w.reloads(), 1);
});

test('看门狗：再试一次以后重新计时，之前记的错误也不带过去', () => {
  const w = makeWorld();
  const retry = counter();
  w.api.set(0.4);
  w.emit('window', 'error', { target: w.win });
  w.advance(10000);
  w.api.fail('没加载出来，请检查一下网络', retry);
  w.advance(30000); // 失败的提示挂了 30 秒
  assert.equal(w.msg(), '没加载出来，请检查一下网络');
  w.click();
  w.advance(14500);
  assert.equal(w.msg(), null);
  w.advance(1500);
  assert.equal(w.msg(), SLOW);
  assert.equal(w.button(), RELOAD);
  w.advance(30000);
  assert.equal(w.msg(), STUCK);
});

// ---------- alive：数据还在来，只是进度没动（重新下载一个文件时）----------

test('alive：数据一直在来，进度没动也不弹提示；数据停了，照样 15 秒 / 45 秒弹', () => {
  const w = makeWorld();
  w.api.set(0.6);
  w.advance(3000);
  // 重新下载了 2 分钟，每 5 秒来一块数据，进度一直没超过原来的 60%
  for (let i = 0; i < 24; i++) {
    w.advance(5000);
    assert.equal(w.msg(), null, `第 ${(i + 1) * 5} 秒不该弹提示`);
    w.api.alive();
  }
  // alive 只管看门狗：进度、纸签都不动
  assert.equal(w.pct(), '60%');
  assert.equal(w.stage(), '正在摆茶具……');
  assert.ok(w.labelShown());
  // 数据真的停了：从最后一块数据算起，15 秒第一句，45 秒第二句
  w.advance(14500);
  assert.equal(w.msg(), null);
  w.advance(1500);
  assert.equal(w.msg(), SLOW);
  w.advance(28500);
  assert.equal(w.msg(), SLOW);
  w.advance(1500);
  assert.equal(w.msg(), STUCK);
  assert.ok(w.neverWentBack());
});

test('alive：看门狗的提示正显示着时数据来了，提示收起，重新计时', () => {
  const w = makeWorld();
  w.api.set(0.6);
  w.advance(16000);
  assert.equal(w.msg(), SLOW);
  w.api.alive();
  assert.equal(w.msg(), null);
  w.advance(14500);
  assert.equal(w.msg(), null);
  w.advance(1500);
  assert.equal(w.msg(), SLOW);
  w.advance(30000);
  assert.equal(w.msg(), STUCK);
  w.api.alive();
  assert.equal(w.msg(), null);
});

test('alive：数据在来说明页面没有卡死，之前记的那一笔错误也清掉', () => {
  const w = makeWorld();
  w.api.set(0.6);
  w.emit('window', 'error', { target: w.win });
  w.advance(10000);
  w.api.alive();
  w.advance(16000);
  assert.equal(w.msg(), SLOW, '那一笔已经清掉，所以是第一句');
});

test('alive：「手机好像还没连上网」的提示，数据来了也收起', () => {
  const w = makeWorld({ onLine: false });
  w.api.set(0.3);
  w.advance(16000);
  w.click();
  assert.equal(w.msg(), OFFLINE);
  w.api.alive();
  assert.equal(w.msg(), null);
});

test('alive：失败以后、收场以后都无效', () => {
  const failed = makeWorld();
  const retry = counter();
  failed.api.set(0.4);
  failed.api.fail('没加载出来，请检查一下网络', retry);
  failed.api.alive();
  assert.equal(failed.msg(), '没加载出来，请检查一下网络');
  assert.equal(failed.button(), RETRY);
  assert.equal(failed.labelShown(), false);
  assert.equal(retry.calls, 0);
  failed.advance(60000);
  assert.equal(failed.msg(), '没加载出来，请检查一下网络');
  assert.equal(failed.pending(), 0, 'alive 不该把看门狗重新开起来');

  const done = makeWorld();
  done.api.set(0.95);
  done.api.finish();
  done.api.alive();
  done.advance(5000);
  assert.equal(done.msg(), null);
  assert.ok(done.removed());
  assert.equal(done.pending(), 0);
});

test('alive：不算「进度往前走了」，网络恢复时的自动再试还是每次失败只有一次', () => {
  const w = makeWorld();
  const retry = counter();
  w.api.set(0.4);
  w.api.fail('没加载出来', retry);
  w.emit('window', 'online');
  assert.equal(retry.calls, 1);
  w.api.alive(); // 自动再试的这一遍来过数据，但没追上原来的进度就又失败了
  w.api.fail('没加载出来', retry);
  w.emit('window', 'online');
  assert.equal(retry.calls, 1);
  assert.equal(w.button(), RETRY);
});

// ---------- 切到别的 App 或锁屏再回来 ----------

test('切走 30 秒再回来：不弹提示；回来以后要再过 15 秒才弹', () => {
  const w = makeWorld();
  w.api.set(0.4);
  w.advance(2000);
  w.setVisible(false);
  w.freeze(30000); // 页面被冻住：钟走了 30 秒，计时器一下都没响
  w.setVisible(true);
  w.advance(1100); // 回来以后，冻住的计时器马上响
  assert.equal(w.msg(), null);
  w.advance(13400); // 回来 14.5 秒
  assert.equal(w.msg(), null);
  w.advance(1500); // 回来 16 秒
  assert.equal(w.msg(), SLOW);
});

test('切走再回来：计时器比 visibilitychange 先响，也不弹提示', () => {
  const w = makeWorld();
  w.api.set(0.4);
  w.advance(2000);
  w.setVisible(false);
  w.freeze(60000);
  w.doc.visibilityState = 'visible'; // 页面已经回到前台，但事件还没轮到
  w.advance(1100); // 看门狗先响了
  assert.equal(w.msg(), null);
  w.emit('document', 'visibilitychange'); // 事件这才到
  w.advance(14500);
  assert.equal(w.msg(), null);
  w.advance(1500);
  assert.equal(w.msg(), SLOW);
});

test('切走再回来：visibilitychange 一直没来，看门狗自己也能发现已经回来了', () => {
  const w = makeWorld();
  w.api.set(0.4);
  w.advance(2000);
  w.setVisible(false);
  w.freeze(60000);
  w.doc.visibilityState = 'visible';
  w.advance(14500);
  assert.equal(w.msg(), null);
  w.advance(2500); // 回来 17 秒（看门狗在回来后第 1 秒才发现，所以多留 1 秒）
  assert.equal(w.msg(), SLOW);
});

test('页面在后台时计时器照走（电脑浏览器的后台标签页）：不弹，回来以后重新数', () => {
  const w = makeWorld();
  w.api.set(0.4);
  w.setVisible(false);
  w.advance(60000);
  assert.equal(w.msg(), null);
  w.setVisible(true);
  w.advance(14500);
  assert.equal(w.msg(), null);
  w.advance(1500);
  assert.equal(w.msg(), SLOW);
});

test('一打开就在后台（后台标签页）：回到前台以后才开始数', () => {
  const w = makeWorld({ visibility: 'hidden' });
  w.advance(40000);
  assert.equal(w.msg(), null);
  w.setVisible(true);
  w.advance(14500);
  assert.equal(w.msg(), null);
  w.advance(1500);
  assert.equal(w.msg(), SLOW);
});

test('看门狗的提示正显示着时切走再回来：提示收起，重新数', () => {
  const w = makeWorld();
  w.api.set(0.4);
  w.emit('window', 'error', { target: w.win });
  w.advance(16000);
  assert.equal(w.msg(), STUCK);
  w.setVisible(false);
  w.freeze(5000);
  w.setVisible(true);
  assert.equal(w.msg(), null);
  w.advance(14500);
  assert.equal(w.msg(), null);
  w.advance(1500); // 出过错的那一笔还记着，所以还是第二句
  assert.equal(w.msg(), STUCK);
});

test('失败的提示不会因为切走再回来而收起；回来也不会自动再试', () => {
  const w = makeWorld();
  const retry = counter();
  w.api.fail('没加载出来，请检查一下网络', retry);
  w.setVisible(false);
  w.freeze(30000);
  w.setVisible(true);
  w.advance(20000);
  assert.equal(w.msg(), '没加载出来，请检查一下网络');
  assert.equal(w.button(), RETRY);
  assert.equal(w.labelShown(), false);
  assert.equal(retry.calls, 0);
});

// ---------- 入口脚本下载失败 ----------

test('入口脚本（SCRIPT 元素）下载失败：马上显示失败提示和「重新打开」', () => {
  const w = makeWorld();
  // 先确认假页面学得像：这种 error 不冒泡，没装在捕获阶段的监听收不到（脚本里的监听少了第三个参数 true，这条测试就会红）
  const heard: string[] = [];
  w.win.addEventListener('error', () => heard.push('冒泡'));
  w.win.addEventListener('error', () => heard.push('捕获'), true);
  w.emit('window', 'error', { target: { tagName: 'SCRIPT' } });
  assert.deepEqual(heard, ['捕获']);
  assert.equal(w.msg(), SCRIPT_FAILED);
  assert.equal(w.button(), RELOAD);
  assert.equal(w.labelShown(), false);
  // 已经是失败状态：后来的 fail 不会换掉这句话
  w.api.fail('第二句', counter());
  assert.equal(w.msg(), SCRIPT_FAILED);
  assert.equal(w.button(), RELOAD);
  w.advance(60000);
  assert.equal(w.msg(), SCRIPT_FAILED);
  w.click();
  assert.equal(w.reloads(), 1);
});

test('入口脚本下载失败时手机没连上网：点「重新打开」不刷新，提醒先连网', () => {
  const w = makeWorld({ onLine: false });
  w.emit('window', 'error', { target: { tagName: 'SCRIPT' } });
  w.click();
  assert.equal(w.reloads(), 0);
  assert.equal(w.msg(), OFFLINE);
});
