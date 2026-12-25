// 正式版（npm run build:release，和线上一模一样）的浏览器测试：测「妈妈真正会用到的那一份」。
//
// 正式版没有 window.__game，读不到游戏里面的东西，只能从页面（DOM）、网络请求和截图来判断：
//   1. 调试开关都关掉了：?debug=1、?slow=、?guide= 都不起作用，游戏代码里也没有留下调试入口
//   2. 引导页（微信、别的 App、iOS 上的 Chrome、放到桌面、iPad）横竖都能完整看到，按钮点得到、点了能关
//   3. 竖着拿时盖上「请把手机横过来」，横过来以后提示消失、画布铺满
//   4. 离线缓存装好以后，断网刷新照样能玩
//   5. 第一次能开始玩时的下载量 ≤ 8MB
//   6. manifest 和图标、版本号；全程没有脚本报错
//   7. 断网也去得了第二章；从老版本更新上来（要环境变量 OLD_DIST，见 4c）存档不丢、第二章也进得去
// 给人看的截图存在 e2e-shots/release/（不进仓库，每次跑覆盖）。

import {
  devices,
  expect,
  test,
  type Browser,
  type BrowserContext,
  type BrowserContextOptions,
  type Page,
  type Request,
} from '@playwright/test';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { createServer } from 'node:http';
import { join, resolve } from 'node:path';
import { inflateSync } from 'node:zlib';
import { CHAPTERS } from '../src/data/chapters';
import { chapterSign, mapLayout, pinCenter } from '../src/scenes/map/mapLayout';
import { IPHONE_15_PLUS_HOME_VIEWPORT, IPHONE_15_PLUS_INSETS, SAVE_KEY, expectNoProblems, openGame, watchProblems } from './helpers';

const ROOT = join(import.meta.dirname, '..');
const SHOTS = join(ROOT, 'e2e-shots', 'release');
const PACKAGE_VERSION = (JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8')) as { version: string }).version;

/** 第一次能开始玩时最多下载这么多（和 tools/check-size.mjs 一样按 1MB = 1000×1000 字节算） */
const FIRST_PLAY_LIMIT = 8 * 1000 * 1000;

// ---------------------------------------------------------------- 设备和浏览器

/** Playwright 的设备设定，去掉 newContext 用不上的那一项 */
function device(name: string, extra: BrowserContextOptions = {}): BrowserContextOptions {
  const { defaultBrowserType: _unused, ...options } = devices[name];
  return { ...options, ...extra };
}

/** 妈妈的 iOS 版本（iOS 18.3.2）下各种浏览器的 UA */
const IOS_HEAD = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_3_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko)';
const UA = {
  safari: `${IOS_HEAD} Version/18.3 Mobile/15E148 Safari/604.1`,
  // 微信的内置浏览器：没有 Version/、Safari/，有 MicroMessenger
  wechat: `${IOS_HEAD} Mobile/15E148 MicroMessenger/8.0.56(0x18003831) NetType/WIFI Language/zh_CN`,
  // 别的 App（这里用微博）的内置浏览器：没有 Safari/
  otherApp: `${IOS_HEAD} Mobile/15E148 Weibo (iPhone15,5__weibo__15.1.2__iphone__os18.3.2)`,
  // iOS 上的 Chrome：有 Safari/，但也有 CriOS
  chrome: `${IOS_HEAD} CriOS/131.0.6778.134 Mobile/15E148 Safari/604.1`,
  ipad: 'Mozilla/5.0 (iPad; CPU OS 18_3_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.3 Mobile/15E148 Safari/604.1',
};

/** 竖着拿、横着拿的几种屏幕（网页像素） */
const VIEWS = {
  portrait: { label: 'iPhone 15 Plus 竖着拿', options: device('iPhone 15 Plus') },
  landscape: { label: 'iPhone 15 Plus 横着拿', options: device('iPhone 15 Plus landscape') },
  sePortrait: { label: 'iPhone SE 竖着拿', options: device('iPhone SE') },
  seLandscape: { label: 'iPhone SE 横着拿', options: device('iPhone SE landscape') },
  ipadPortrait: { label: 'iPad 竖着拿', options: device('iPad (gen 7)') },
  ipadLandscape: { label: 'iPad 横着拿', options: device('iPad (gen 7) landscape') },
} as const;
type ViewKey = keyof typeof VIEWS;

/** 从桌面图标打开时是全屏的（没有 Safari 的工具栏） */
const HOME_PORTRAIT = { width: IPHONE_15_PLUS_HOME_VIEWPORT.height, height: IPHONE_15_PLUS_HOME_VIEWPORT.width };

// ---------------------------------------------------------------- 开一个页面

interface Session {
  page: Page;
  context: BrowserContext;
  problems: string[];
}

/**
 * 新开一个浏览器（全新的缓存、存储），跑完关掉。
 * 结束时检查页面上一个报错都没有；出错时留一张当时的截图（在 E2E_OUT 文件夹里）。
 */
async function withPage(
  browser: Browser,
  baseURL: string | undefined,
  options: BrowserContextOptions,
  body: (session: Session) => Promise<void>,
): Promise<void> {
  if (!baseURL) throw new Error('playwright.config.ts 里没有 baseURL');
  // 系统设置里关了动画效果时，WebKit 会报 prefers-reduced-motion，手机转动的小动画就不动了：测试里固定成「不减少」
  const context = await browser.newContext({ reducedMotion: 'no-preference', ...options, baseURL });
  const page = await context.newPage();
  const problems = watchProblems(page);
  try {
    await body({ page, context, problems });
    expectNoProblems(problems);
  } catch (error) {
    await page.screenshot({ path: test.info().outputPath(`failure-${Date.now()}.png`) }).catch(() => undefined);
    throw error;
  } finally {
    await context.close();
  }
}

/**
 * 等游戏起来：加载画面 #boot 已经撤掉、#game 里有画布。返回撤掉时页面打开了多少毫秒。
 * 等不到时把加载画面上的提示写进报错里，好知道卡在哪。
 */
async function waitForBoot(page: Page, timeout = 60_000): Promise<number> {
  try {
    const handle = await page.waitForFunction(
      () => (!document.getElementById('boot') && document.querySelector('#game canvas') ? performance.now() : 0),
      undefined,
      { timeout },
    );
    return Number(await handle.jsonValue());
  } catch (error) {
    const state = await page
      .evaluate(() => {
        const boot = document.getElementById('boot');
        const msg = document.getElementById('bootMsg');
        return boot
          ? `加载画面还在，进度 ${boot.getAttribute('aria-valuenow')}%，提示：${msg && !msg.hidden ? msg.textContent : '（没有）'}`
          : '加载画面撤了，但 #game 里没有画布';
      })
      .catch(() => '（页面读不到）');
    throw new Error(`游戏没有起来：${state}\n${String(error)}`);
  }
}

/** 等入口脚本（main.ts）跑过：引导页该开的已经开了。加载画面的进度到了 5% 就说明它跑过了 */
async function waitForMainScript(page: Page): Promise<void> {
  await page.waitForFunction(() => {
    const boot = document.getElementById('boot');
    if (!boot) return document.querySelector('#game canvas') !== null;
    return Number(boot.getAttribute('aria-valuenow')) >= 5;
  });
}

/**
 * 画布铺满可视区域：位置和大小都对上（不留黑边、不被裁），没有被拉伸变形，
 * 屏幕正中和四个角最上面的都是画布（没有东西盖着）。返回 'ok' 或者哪里不对。
 */
async function canvasFit(page: Page): Promise<string> {
  return page.evaluate(() => {
    const canvas = document.querySelector<HTMLCanvasElement>('#game canvas');
    if (!canvas) return '#game 里没有画布';
    const r = canvas.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const issues: string[] = [];
    const near = (a: number, b: number) => Math.abs(a - b) <= 1;
    if (!near(r.left, 0) || !near(r.top, 0) || !near(r.width, vw) || !near(r.height, vh)) {
      issues.push(`画布在 (${r.left.toFixed(1)}, ${r.top.toFixed(1)})，${r.width.toFixed(1)}×${r.height.toFixed(1)}；可视区域 ${vw}×${vh}`);
    }
    const stretch = r.width / r.height / (canvas.width / canvas.height);
    if (Math.abs(stretch - 1) > 0.01) issues.push(`画布被拉伸：内部 ${canvas.width}×${canvas.height}，显示 ${r.width.toFixed(1)}×${r.height.toFixed(1)}`);
    const points: Array<[string, number, number]> = [
      ['正中', vw / 2, vh / 2],
      ['左上角', 3, 3],
      ['右上角', vw - 3, 3],
      ['左下角', 3, vh - 3],
      ['右下角', vw - 3, vh - 3],
    ];
    for (const [where, x, y] of points) {
      const hit = document.elementFromPoint(x, y);
      if (hit !== canvas) issues.push(`${where}最上面的是 ${hit ? `${hit.tagName.toLowerCase()}#${hit.id}.${hit.className}` : '（没有）'}，不是游戏画布`);
    }
    return issues.length ? issues.join('；') : 'ok';
  });
}

async function expectCanvasFillsViewport(page: Page): Promise<void> {
  await expect.poll(() => canvasFit(page), { timeout: 10_000, message: '游戏画布应该铺满可视区域、上面没有东西盖着' }).toBe('ok');
}

// ---------------------------------------------------------------- 截图和像素

interface Rgba {
  width: number;
  height: number;
  /** 每个点 4 个字节：红、绿、蓝、不透明度 */
  data: Uint8Array;
}

/** 解开 Playwright 截的 PNG（8 位、不隔行，RGB 或 RGBA），不用另外装东西 */
function decodePng(buf: Buffer): Rgba {
  let pos = 8;
  let width = 0;
  let height = 0;
  let bitDepth = 0;
  let colorType = 0;
  let interlace = 0;
  const idat: Buffer[] = [];
  while (pos < buf.length) {
    const len = buf.readUInt32BE(pos);
    const type = buf.toString('ascii', pos + 4, pos + 8);
    const chunk = buf.subarray(pos + 8, pos + 8 + len);
    if (type === 'IHDR') {
      width = chunk.readUInt32BE(0);
      height = chunk.readUInt32BE(4);
      bitDepth = chunk[8];
      colorType = chunk[9];
      interlace = chunk[12];
    } else if (type === 'IDAT') {
      idat.push(chunk);
    } else if (type === 'IEND') {
      break;
    }
    pos += 12 + len;
  }
  if (bitDepth !== 8 || interlace !== 0 || (colorType !== 2 && colorType !== 6)) {
    throw new Error(`截图的 PNG 格式没见过：位深 ${bitDepth}，颜色类型 ${colorType}，隔行 ${interlace}`);
  }
  const bpp = colorType === 6 ? 4 : 3;
  const raw = inflateSync(Buffer.concat(idat));
  const stride = width * bpp;
  const out = new Uint8Array(width * height * 4);
  let prev = new Uint8Array(stride);
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)];
    const line = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1));
    const cur = new Uint8Array(stride);
    for (let i = 0; i < stride; i++) {
      const a = i >= bpp ? cur[i - bpp] : 0;
      const b = prev[i];
      const c = i >= bpp ? prev[i - bpp] : 0;
      let v = line[i];
      if (filter === 1) v += a;
      else if (filter === 2) v += b;
      else if (filter === 3) v += (a + b) >> 1;
      else if (filter === 4) {
        const p = a + b - c;
        const pa = Math.abs(p - a);
        const pb = Math.abs(p - b);
        const pc = Math.abs(p - c);
        v += pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
      } else if (filter !== 0) throw new Error(`PNG 第 ${y} 行的过滤方式 ${filter} 不认识`);
      cur[i] = v & 255;
    }
    for (let x = 0; x < width; x++) {
      const o = (y * width + x) * 4;
      out[o] = cur[x * bpp];
      out[o + 1] = cur[x * bpp + 1];
      out[o + 2] = cur[x * bpp + 2];
      out[o + 3] = bpp === 4 ? cur[x * bpp + 3] : 255;
    }
    prev = cur;
  }
  return { width, height, data: out };
}

/** 截一张图（name 给了就存到 e2e-shots/release/），解成像素 */
async function grab(page: Page, name?: string, scale: 'css' | 'device' = 'css'): Promise<Rgba> {
  const buf = await page.screenshot({ scale, path: name ? join(SHOTS, `${name}.png`) : undefined });
  return decodePng(buf);
}

/** 画面上有多少种颜色（每个颜色分量取前 4 位），最多的那种颜色占了多大一块 */
function colorVariety(img: Rgba): { distinct: number; topShare: number } {
  const counts = new Map<number, number>();
  for (let i = 0; i < img.data.length; i += 4) {
    const key = ((img.data[i] >> 4) << 8) | ((img.data[i + 1] >> 4) << 4) | (img.data[i + 2] >> 4);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  const top = Math.max(...counts.values());
  return { distinct: counts.size, topShare: top / (img.width * img.height) };
}

/** 画面上真的画了东西（不是一片纯色、不是全黑） */
function expectPicture(img: Rgba, what: string): void {
  const v = colorVariety(img);
  expect(v.distinct, `${what}：颜色太少（${v.distinct} 种），像是一片纯色`).toBeGreaterThanOrEqual(100);
  expect(v.topShare, `${what}：一种颜色占了 ${(v.topShare * 100).toFixed(0)}%`).toBeLessThan(0.5);
}

/** 两张同样大的图里，明显不一样的点占多少（每个分量差 40 以上算明显） */
function changedShare(a: Rgba, b: Rgba): number {
  if (a.width !== b.width || a.height !== b.height) return 1;
  let changed = 0;
  for (let i = 0; i < a.data.length; i += 4) {
    if (Math.abs(a.data[i] - b.data[i]) > 40 || Math.abs(a.data[i + 1] - b.data[i + 1]) > 40 || Math.abs(a.data[i + 2] - b.data[i + 2]) > 40) changed++;
  }
  return changed / (a.width * a.height);
}

/** 从图里剪下一块（x、y、宽、高都按图里的点算，超出的部分自动去掉） */
function crop(img: Rgba, x: number, y: number, w: number, h: number): Rgba {
  const x0 = Math.max(0, Math.round(x));
  const y0 = Math.max(0, Math.round(y));
  const x1 = Math.min(img.width, Math.round(x + w));
  const y1 = Math.min(img.height, Math.round(y + h));
  const out = new Uint8Array(Math.max(0, x1 - x0) * Math.max(0, y1 - y0) * 4);
  for (let yy = y0; yy < y1; yy++) {
    out.set(img.data.subarray((yy * img.width + x0) * 4, (yy * img.width + x1) * 4), (yy - y0) * (x1 - x0) * 4);
  }
  return { width: x1 - x0, height: y1 - y0, data: out };
}

/**
 * 画面四条边上有没有黑边：每条边最外面一窄条（宽高的 1%，至少 3 个点）里，很暗的点（红绿蓝都低于 80，
 * 页面底色 #3b2618 和纯黑都算）占多少。标题画面的门脸铺满整个画布，四条边都是亮的（天、柳树、墙、石板路），
 * 画布没铺满、游戏只画了中间一块时，露出来的底色会把某条边占满。
 */
function darkEdgeShare(img: Rgba): { left: number; right: number; top: number; bottom: number } {
  const dark = (x: number, y: number) => {
    const o = (y * img.width + x) * 4;
    return img.data[o] < 80 && img.data[o + 1] < 80 && img.data[o + 2] < 80;
  };
  const share = (x0: number, y0: number, x1: number, y1: number) => {
    let n = 0;
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) if (dark(x, y)) n++;
    return n / Math.max(1, (x1 - x0) * (y1 - y0));
  };
  const bw = Math.max(3, Math.round(img.width * 0.01));
  const bh = Math.max(3, Math.round(img.height * 0.01));
  return {
    left: share(0, 0, bw, img.height),
    right: share(img.width - bw, 0, img.width, img.height),
    top: share(0, 0, img.width, bh),
    bottom: share(0, img.height - bh, img.width, img.height),
  };
}

/** 标题画面四条边都没有黑边 */
function expectNoDarkEdges(img: Rgba, what: string): void {
  const s = darkEdgeShare(img);
  const worst = Math.max(s.left, s.right, s.top, s.bottom);
  expect(worst, `${what}：边上有一条黑边（暗色占比 左 ${s.left.toFixed(2)}、右 ${s.right.toFixed(2)}、上 ${s.top.toFixed(2)}、下 ${s.bottom.toFixed(2)}）`).toBeLessThan(0.5);
}

/**
 * 调试版标题画面上的安全区域红框（颜色 0xff3355、不透明度 0.9，src/scenes/TitleScene.ts）。
 * 在画面四条边附近一列一列、一行一行地找：这一列（行）中间那一段里，红框颜色的点占多少。
 * 调试版的红框那一列接近 100%；正式版没有红框，应该很少（门脸上零星的红灯笼不会占满一整列）。
 */
function redFrameShare(img: Rgba): { left: number; right: number; top: number; bottom: number } {
  const red = (x: number, y: number) => {
    const o = (y * img.width + x) * 4;
    return img.data[o] >= 200 && img.data[o + 1] <= 110 && img.data[o + 2] <= 140;
  };
  const column = (x: number) => {
    const y0 = Math.round(img.height * 0.25);
    const y1 = Math.round(img.height * 0.75);
    let n = 0;
    for (let y = y0; y < y1; y++) if (red(x, y)) n++;
    return n / (y1 - y0);
  };
  const row = (y: number) => {
    const x0 = Math.round(img.width * 0.25);
    const x1 = Math.round(img.width * 0.75);
    let n = 0;
    for (let x = x0; x < x1; x++) if (red(x, y)) n++;
    return n / (x1 - x0);
  };
  const bandW = Math.round(img.width * 0.12);
  const bandH = Math.round(img.height * 0.2);
  const best = (from: number, to: number, f: (i: number) => number) => {
    let m = 0;
    for (let i = from; i < to; i++) m = Math.max(m, f(i));
    return m;
  };
  return {
    left: best(0, bandW, column),
    right: best(img.width - bandW, img.width, column),
    top: best(0, bandH, row),
    bottom: best(img.height - bandH, img.height, row),
  };
}

/** PNG 文件头里写的宽高 */
function pngSize(buf: Buffer): { width: number; height: number } | null {
  if (buf.length < 24 || buf.readUInt32BE(0) !== 0x89504e47 || buf.toString('ascii', 12, 16) !== 'IHDR') return null;
  return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
}

// ---------------------------------------------------------------- 引导页

/**
 * 引导页能完整看到：卡片整个在屏幕里、横向没有被挤出去的字；
 * 卡片里的每一块（标题、说明、每一步、按钮）滚到跟前以后，都完整地在卡片和屏幕里面，而且没有别的东西盖着；
 * 字不小于 16px，按钮至少 48×48（CLAUDE.md 第 2 节）。返回卡片是不是要滚动才能看全。
 */
async function expectGuideReadable(page: Page, overlay: string): Promise<{ needsScroll: boolean }> {
  const card = page.locator(`${overlay} .card`);
  await expect(card).toBeVisible();
  const vp = page.viewportSize();
  if (!vp) throw new Error('读不到可视区域大小');
  const box = await card.boundingBox();
  expect(box, `${overlay} 的卡片没有位置`).not.toBeNull();
  const b = box!;
  expect(
    b.x >= -0.5 && b.y >= -0.5 && b.x + b.width <= vp.width + 0.5 && b.y + b.height <= vp.height + 0.5,
    `${overlay} 的卡片超出屏幕：(${b.x}, ${b.y}) ${b.width}×${b.height}，屏幕 ${vp.width}×${vp.height}`,
  ).toBe(true);
  const scroll = await card.evaluate((el) => ({ sw: el.scrollWidth, cw: el.clientWidth, sh: el.scrollHeight, ch: el.clientHeight }));
  expect(scroll.sw, `${overlay} 的卡片横向有被挤出去的内容`).toBeLessThanOrEqual(scroll.cw + 1);

  // 字号：卡片里每个直接写着字的元素
  const smallText = await card.evaluate((el) => {
    const small: string[] = [];
    for (const node of [el, ...Array.from(el.querySelectorAll('*'))]) {
      const own = Array.from(node.childNodes).some((c) => c.nodeType === Node.TEXT_NODE && (c.textContent ?? '').trim() !== '');
      if (!own) continue;
      const size = Number.parseFloat(getComputedStyle(node).fontSize);
      if (size < 16) small.push(`「${(node.textContent ?? '').trim().slice(0, 12)}」${size}px`);
    }
    return small;
  });
  expect(smallText, `${overlay} 里有小于 16px 的字`).toEqual([]);

  const parts = card.locator('h2, p, li, .note, button');
  const count = await parts.count();
  expect(count).toBeGreaterThan(3);
  for (let i = 0; i < count; i++) {
    const part = parts.nth(i);
    await part.scrollIntoViewIfNeeded();
    const where = await part.evaluate((node) => {
      const cardEl = node.closest('.card');
      if (!cardEl) return { ok: false, why: '不在卡片里', text: '' };
      const c = cardEl.getBoundingClientRect();
      const cs = getComputedStyle(cardEl);
      const inner = {
        top: c.top + Number.parseFloat(cs.borderTopWidth),
        bottom: c.bottom - Number.parseFloat(cs.borderBottomWidth),
        left: c.left + Number.parseFloat(cs.borderLeftWidth),
        right: c.right - Number.parseFloat(cs.borderRightWidth),
      };
      const r = node.getBoundingClientRect();
      const text = (node.textContent ?? '').trim().slice(0, 16);
      const tol = 0.5;
      if (r.top < inner.top - tol || r.bottom > inner.bottom + tol || r.left < inner.left - tol || r.right > inner.right + tol) {
        return { ok: false, why: `滚到跟前也露不全（${r.top.toFixed(0)}～${r.bottom.toFixed(0)}，卡片能看到的是 ${inner.top.toFixed(0)}～${inner.bottom.toFixed(0)}）`, text };
      }
      if (r.top < -tol || r.left < -tol || r.bottom > window.innerHeight + tol || r.right > window.innerWidth + tol) {
        return { ok: false, why: '在屏幕外面', text };
      }
      const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      if (!hit || !(hit === node || node.contains(hit))) {
        return { ok: false, why: `被 ${hit ? `${hit.tagName.toLowerCase()}.${String(hit.getAttribute('class') ?? '')}` : '（没有）'} 盖住了`, text };
      }
      return { ok: true, why: '', text };
    });
    expect(where.ok, `${overlay} 里的「${where.text}」：${where.why}`).toBe(true);
  }

  // 按钮至少 48×48
  for (const btn of await card.locator('button').all()) {
    const bb = await btn.boundingBox();
    expect(bb, '按钮没有位置').not.toBeNull();
    expect(Math.min(bb!.width, bb!.height), `按钮「${await btn.textContent()}」小于 48px`).toBeGreaterThanOrEqual(48);
  }
  return { needsScroll: scroll.sh > scroll.ch + 1 };
}

/** 像手指一样点一下这个按钮（先滚到跟前），点到的必须是它自己 */
async function tapDomButton(page: Page, selector: string): Promise<void> {
  const btn = page.locator(selector);
  await btn.scrollIntoViewIfNeeded();
  const box = await btn.boundingBox();
  expect(box, `${selector} 没有位置`).not.toBeNull();
  const x = box!.x + box!.width / 2;
  const y = box!.y + box!.height / 2;
  const hitSelf = await page.evaluate(
    ([sel, px, py]) => {
      const el = document.querySelector(sel as string);
      const hit = document.elementFromPoint(px as number, py as number);
      return !!el && !!hit && (el === hit || el.contains(hit));
    },
    [selector, x, y] as const,
  );
  expect(hitSelf, `${selector} 的正中被别的东西盖住了，点不到`).toBe(true);
  await page.touchscreen.tap(x, y);
}

/** 关掉引导页以后：竖着拿要看到「请横过来」，横着拿要看到游戏 */
async function expectAfterGuideClosed(page: Page): Promise<void> {
  await expect(page.locator('body')).not.toHaveClass(/guide-open/);
  const vp = page.viewportSize()!;
  if (vp.height > vp.width) {
    await expect(page.locator('#ovRotate'), '竖着拿、引导页关掉以后应该提示横过来').toBeVisible();
  } else {
    await expect(page.locator('#ovRotate')).toBeHidden();
    await waitForBoot(page);
    await expectCanvasFillsViewport(page);
  }
}

interface GuideCase {
  key: string;
  name: string;
  userAgent: string;
  overlay: '#ovWx' | '#ovHome';
  /** 「用 Safari 打开」的通用说法（不是微信）：没有指向右上角的箭头 */
  generic?: boolean;
  /** [选择器, 要包含的字] */
  texts: Array<[string, string]>;
  steps: number;
  button: string;
  views: ViewKey[];
}

const WX_TEXTS: Array<[string, string]> = [
  ['#ovWx h2', '请用 Safari 打开'],
  ['#wxWhy', '在微信里不能放到手机桌面，也不能没网玩'],
  ['#wxStep1', '右上角'],
  ['#wxStep1', '「···」'],
  ['#wxStep2', '在默认浏览器中打开'],
  ['#wxStep2', '在 Safari 中打开'],
  ['#btnWxStay', '先在微信里看看'],
];
const GENERIC_TEXTS: Array<[string, string]> = [
  ['#ovWx h2', '请用 Safari 打开'],
  ['#wxWhy', '在这里不能放到桌面，也不能没网玩'],
  ['#wxStep1', '「···」'],
  ['#wxStep1', '分享'],
  ['#wxStep2', '在 Safari 中打开'],
  ['#wxStep2', '复制这个网页的链接'],
  ['#btnWxStay', '先在这里看看'],
];
const HOME_TEXTS: Array<[string, string]> = [
  ['#ovHome h2', '放到手机桌面'],
  ['#ovHome .card > p', '以后从桌面点开，没网也能玩'],
  ['#ovHome .steps li:nth-child(1)', '分享'],
  ['#ovHome .steps li:nth-child(2)', '添加到主屏幕'],
  ['#ovHome .steps li:nth-child(3)', '添加'],
  ['#ovHome .steps li:nth-child(4)', '午后茶馆'],
  ['#ovHome .note', '以后都从桌面的图标打开玩'],
  ['#btnHomeOk', '知道了'],
];
const IPHONE_SHARE_HINT = '竖着拿在屏幕最下面，横着拿在最上面';
const IPAD_SHARE_HINT = '在 Safari 窗口的右上方';

const GUIDE_CASES: GuideCase[] = [
  {
    key: 'wechat',
    name: '微信里打开：「用 Safari 打开」，有指向右上角的箭头',
    userAgent: UA.wechat,
    overlay: '#ovWx',
    texts: WX_TEXTS,
    steps: 2,
    button: '#btnWxStay',
    views: ['portrait', 'landscape', 'sePortrait', 'seLandscape'],
  },
  {
    key: 'other-app',
    name: '别的 App 里打开：「用 Safari 打开」的通用说法，没有箭头',
    userAgent: UA.otherApp,
    overlay: '#ovWx',
    generic: true,
    texts: GENERIC_TEXTS,
    steps: 2,
    button: '#btnWxStay',
    views: ['portrait', 'landscape', 'sePortrait'],
  },
  {
    key: 'chrome',
    name: 'iPhone 上的 Chrome 里打开：「用 Safari 打开」的通用说法，没有箭头',
    userAgent: UA.chrome,
    overlay: '#ovWx',
    generic: true,
    texts: GENERIC_TEXTS,
    steps: 2,
    button: '#btnWxStay',
    views: ['portrait', 'landscape'],
  },
  {
    key: 'home-se',
    name: 'Safari 里、还没放到桌面：「放到手机桌面」四步',
    userAgent: UA.safari,
    overlay: '#ovHome',
    texts: [...HOME_TEXTS, ['#homeShareHint', IPHONE_SHARE_HINT]],
    steps: 4,
    button: '#btnHomeOk',
    views: ['sePortrait', 'seLandscape'],
  },
  {
    key: 'ipad',
    name: 'iPad 的 Safari：「放到手机桌面」，分享按钮在窗口右上方',
    userAgent: UA.ipad,
    overlay: '#ovHome',
    texts: [...HOME_TEXTS, ['#homeShareHint', IPAD_SHARE_HINT]],
    steps: 4,
    button: '#btnHomeOk',
    views: ['ipadPortrait', 'ipadLandscape'],
  },
];

/** 卡片要滚动才能看全时记一笔（不算错：能滑到就行，但汇报时要让人知道） */
function noteScroll(where: string, needsScroll: boolean): void {
  if (!needsScroll) return;
  test.info().annotations.push({ type: '要滚动', description: `${where}：卡片要往上滑才能看到最下面的按钮` });
  console.log(`[release] 要滚动：${where} 的卡片要往上滑才能看到最下面的按钮`);
}

/** 打开以后检查这个引导页：显示出来了、字都对、能完整看到、别的引导和「请横过来」没有一起出来 */
async function expectGuideShown(page: Page, c: GuideCase, shotName: string): Promise<{ needsScroll: boolean }> {
  const ov = page.locator(c.overlay);
  await expect(ov, `${c.overlay} 应该显示出来`).toBeVisible();
  await expect(page.locator('body')).toHaveClass(/guide-open/);
  const other = c.overlay === '#ovWx' ? '#ovHome' : '#ovWx';
  await expect(page.locator(other), `${other} 不该同时出来`).toBeHidden();
  await expect(page.locator('#ovRotate'), '引导页开着时不该盖「请横过来」').toBeHidden();
  for (const [sel, text] of c.texts) await expect(page.locator(sel)).toContainText(text);
  await expect(ov.locator('.steps li')).toHaveCount(c.steps);
  if (c.overlay === '#ovWx') {
    const arrow = page.locator('#ovWx .wxArrow');
    if (c.generic) {
      await expect(ov).toHaveClass(/\bgeneric\b/);
      await expect(arrow, '通用说法里不该有指向右上角的箭头').toBeHidden();
    } else {
      await expect(ov).not.toHaveClass(/\bgeneric\b/);
      await expect(arrow).toBeVisible();
      const vp = page.viewportSize()!;
      const a = (await arrow.boundingBox())!;
      expect(a.x + a.width, '箭头应该在屏幕右边').toBeGreaterThan(vp.width * 0.85);
      expect(a.y, '箭头应该在屏幕最上面').toBeLessThan(20);
      // 箭头不能挡住卡片上的字
      const overText = await page.evaluate(() => {
        const ar = document.querySelector('#ovWx .wxArrow')!.getBoundingClientRect();
        const hit: string[] = [];
        for (const el of Array.from(document.querySelectorAll('#ovWx .card h2, #ovWx .card p, #ovWx .card li, #ovWx .card button'))) {
          const r = el.getBoundingClientRect();
          if (r.left < ar.right && r.right > ar.left && r.top < ar.bottom && r.bottom > ar.top) hit.push((el.textContent ?? '').trim().slice(0, 12));
        }
        return hit;
      });
      expect(overText, '箭头挡住了这些字').toEqual([]);
    }
  }
  // 截图在检查之前：检查时会把卡片滚到底，截下来的就不是刚打开时看到的样子了。
  // 要滚动的话，截的是刚打开时的样子（卡片下面一截在屏幕外，要往上滑）
  await page.screenshot({ path: join(SHOTS, `${shotName}.png`), scale: 'css' });
  return expectGuideReadable(page, c.overlay);
}

// ================================================================ 1. 调试开关

test.describe('正式版的调试开关都关掉了', () => {
  test('?debug=1 没用：没有 window.__game，标题画面上没有调试用的安全区域红框', async ({ browser, baseURL }) => {
    await withPage(browser, baseURL, VIEWS.landscape.options, async ({ page }) => {
      await openGame(page, { debug: true });
      await waitForBoot(page);
      // 用 soft：这一条不对时，下面的红框也接着查，一次看全
      expect.soft(await page.evaluate(() => '__game' in window), '正式版不该把游戏挂在 window.__game 上').toBe(false);
      // 标题画面淡入（300 毫秒）走完再看
      await page.waitForTimeout(600);
      // 先确认标题画面真的画出来了：一片空白（或者全黑）的画面上当然找不到红框，那样「没有红框」就不算数
      const title = await grab(page, 'title-debug1');
      expectPicture(title, '加 ?debug=1 打开的标题画面');
      expectNoDarkEdges(title, '加 ?debug=1 打开的标题画面');
      const share = redFrameShare(await grab(page, undefined, 'device'));
      const worst = Math.max(share.left, share.right, share.top, share.bottom);
      test.info().annotations.push({ type: '四条边上红框颜色最多的一列（行）', description: `左 ${share.left.toFixed(2)}、右 ${share.right.toFixed(2)}、上 ${share.top.toFixed(2)}、下 ${share.bottom.toFixed(2)}（调试版是 1.00）` });
      expect(worst, `标题画面边上找到了一圈红框（左 ${share.left.toFixed(2)}、右 ${share.right.toFixed(2)}、上 ${share.top.toFixed(2)}、下 ${share.bottom.toFixed(2)}）`).toBeLessThan(0.3);
    });
  });

  test('?slow=12 没用：加载画面不会慢慢走，几秒内就撤掉', async ({ browser, baseURL }) => {
    let normal = 0;
    let slow = 0;
    await withPage(browser, baseURL, VIEWS.landscape.options, async ({ page }) => {
      await openGame(page, { standalone: true });
      normal = await waitForBoot(page);
    });
    await withPage(browser, baseURL, VIEWS.landscape.options, async ({ page }) => {
      await openGame(page, { standalone: true, query: 'slow=12' });
      slow = await waitForBoot(page);
    });
    test.info().annotations.push({ type: '加载画面撤掉的时间', description: `平常 ${(normal / 1000).toFixed(1)} 秒，加 ?slow=12 ${(slow / 1000).toFixed(1)} 秒` });
    console.log(`[release] 加载画面撤掉：平常 ${(normal / 1000).toFixed(1)} 秒，?slow=12 ${(slow / 1000).toFixed(1)} 秒`);
    // 调试版加 ?slow=12，加载画面至少走 12 秒（再加上走到 100% 和淡出）
    expect(slow, '?slow=12 让加载画面慢下来了').toBeLessThan(12_000);
  });

  test('?guide=… 没用：Safari 里照常只显示「放到手机桌面」，从桌面打开时什么引导都不出', async ({ browser, baseURL }) => {
    await withPage(browser, baseURL, VIEWS.landscape.options, async ({ context }) => {
      // 调试版里要 debug=1 加 guide=… 才会强制弹，所以两种写法都试
      for (const query of ['guide=wx', 'debug=1&guide=wx', 'debug=1&guide=other', 'debug=1&guide=ipad']) {
        const page = await context.newPage();
        const problems = watchProblems(page);
        await openGame(page, { showHomeGuide: true, query });
        await waitForMainScript(page);
        await expect(page.locator('#ovWx'), `?${query}：Safari 里不该弹「用 Safari 打开」`).toBeHidden();
        await expect(page.locator('#ovWx')).not.toHaveClass(/generic/);
        await expect(page.locator('#ovHome'), `?${query}：Safari 里照常该有「放到手机桌面」`).toBeVisible();
        await expect(page.locator('#homeShareHint'), `?${query}：iPhone 上不该换成 iPad 的说法`).toContainText(IPHONE_SHARE_HINT);
        expectNoProblems(problems);
        await page.close();
      }
      // 从桌面打开时，强制「放到手机桌面」也不该出来
      const page = await context.newPage();
      const problems = watchProblems(page);
      await openGame(page, { standalone: true, showHomeGuide: true, query: 'debug=1&guide=home' });
      await waitForMainScript(page);
      await expect(page.locator('#ovHome')).toBeHidden();
      await expect(page.locator('#ovWx')).toBeHidden();
      expectNoProblems(problems);
      await page.close();
    });
  });

  test('游戏代码里没有留下调试入口，版本号和 package.json 一致', async ({ browser, baseURL }) => {
    await withPage(browser, baseURL, VIEWS.landscape.options, async ({ page }) => {
      const scripts = new Set<string>();
      page.on('response', (r) => {
        const url = new URL(r.url());
        if (url.pathname.endsWith('.js') && url.pathname.includes('/assets/')) scripts.add(url.href);
      });
      await openGame(page, { debug: true });
      await waitForBoot(page);
      const own = [...scripts].filter((u) => !/\/phaser-[^/]+\.js$/.test(u));
      expect(own.length, '应该读到游戏自己的脚本（入口和 startGame）').toBeGreaterThanOrEqual(2);
      expect(own.some((u) => /\/startGame-[^/]+\.js$/.test(u)), '游戏主体脚本 startGame-*.js 没有被下载').toBe(true);
      // 调试版里这些都有：把游戏挂到 window 上、调用画调试按钮的函数、读 ?debug / ?slow / ?guide
      const DEBUG_TRACES: Array<[string, RegExp]> = [
        ['把游戏挂到 window.__game', /__game/g],
        ['调用营业画面的调试按钮', /\.debugButtons\(\)/g],
        ['调用地图上的调试工具', /\.debugTools\(/g],
        ['读调试用的网址参数', /\.get\(\s*[`'"](?:debug|slow|guide)[`'"]\s*\)/g],
      ];
      const found: string[] = [];
      const versions = new Set<string>();
      for (const url of own) {
        const body = await (await page.request.get(url)).text();
        const name = url.slice(url.lastIndexOf('/') + 1);
        for (const [what, re] of DEBUG_TRACES) {
          for (const m of body.matchAll(re)) found.push(`${name}：${what}（…${body.slice(Math.max(0, m.index - 30), m.index + m[0].length + 10)}…）`);
        }
        for (const m of body.matchAll(/[`'"](\d+\.\d+\.\d+)[`'"]/g)) versions.add(m[1]);
      }
      expect(found, '正式版的游戏代码里还有调试入口').toEqual([]);
      test.info().annotations.push({ type: '游戏脚本里的版本号', description: [...versions].join('、') });
      expect([...versions], `游戏脚本里的版本号应该只有 package.json 的 ${PACKAGE_VERSION}`).toEqual([PACKAGE_VERSION]);
    });
  });
});

// ================================================================ 2. 引导页

test.describe('引导页横竖都能完整看到、按钮点得到', () => {
  for (const c of GUIDE_CASES) {
    for (const view of c.views) {
      test(`${c.name}（${VIEWS[view].label}）`, async ({ browser, baseURL }) => {
        await withPage(browser, baseURL, { ...VIEWS[view].options, userAgent: c.userAgent }, async ({ page }) => {
          await openGame(page, { showHomeGuide: true });
          const { needsScroll } = await expectGuideShown(page, c, `guide-${c.key}-${view}`);
          noteScroll(`${c.overlay}（${VIEWS[view].label}）`, needsScroll);
          await tapDomButton(page, c.button);
          await expect(page.locator(c.overlay), `点了 ${c.button} 应该关掉`).toBeHidden();
          await expectAfterGuideClosed(page);
        });
      });
    }
  }

  for (const view of ['portrait', 'landscape'] as const) {
    test(`Safari 里、还没放到桌面：「放到手机桌面」四步；点「知道了」关掉，刷新不再出现，新开一次又出现（${VIEWS[view].label}）`, async ({
      browser,
      baseURL,
    }) => {
      const c: GuideCase = {
        key: 'home',
        name: '放到手机桌面',
        userAgent: UA.safari,
        overlay: '#ovHome',
        texts: [...HOME_TEXTS, ['#homeShareHint', IPHONE_SHARE_HINT]],
        steps: 4,
        button: '#btnHomeOk',
        views: [view],
      };
      const options = { ...VIEWS[view].options, userAgent: UA.safari };
      await withPage(browser, baseURL, options, async ({ page }) => {
        await openGame(page, { showHomeGuide: true });
        const { needsScroll } = await expectGuideShown(page, c, `guide-home-${view}`);
        noteScroll(`#ovHome（${VIEWS[view].label}）`, needsScroll);
        await tapDomButton(page, '#btnHomeOk');
        await expect(page.locator('#ovHome')).toBeHidden();
        await expectAfterGuideClosed(page);
        // 同一次访问里刷新：不再出现
        await page.reload();
        await waitForMainScript(page);
        await expect(page.locator('#ovHome'), '同一次访问里关掉过，刷新后不该再出现').toBeHidden();
        await expect(page.locator('body')).not.toHaveClass(/guide-open/);
      });
      // 新开一次（新的浏览器）：又出现
      await withPage(browser, baseURL, options, async ({ page }) => {
        await openGame(page, { showHomeGuide: true });
        await expect(page.locator('#ovHome'), '新开一次应该又提醒放到桌面').toBeVisible();
      });
    });
  }

  for (const view of ['portrait', 'landscape'] as const) {
    test(`从桌面打开：哪个引导都不出现（${VIEWS[view].label}）`, async ({ browser, baseURL }) => {
      const viewport = view === 'portrait' ? HOME_PORTRAIT : IPHONE_15_PLUS_HOME_VIEWPORT;
      await withPage(browser, baseURL, { ...VIEWS[view].options, viewport, userAgent: UA.safari }, async ({ page }) => {
        await openGame(page, { standalone: true, showHomeGuide: true });
        await waitForMainScript(page);
        await expect(page.locator('#ovWx')).toBeHidden();
        await expect(page.locator('#ovHome')).toBeHidden();
        await expect(page.locator('body')).not.toHaveClass(/guide-open/);
        await waitForBoot(page);
        await expect(page.locator('.guide.show')).toHaveCount(0);
        if (view === 'landscape') await expectCanvasFillsViewport(page);
        else await expect(page.locator('#ovRotate')).toBeVisible();
      });
    });
  }
});

// ================================================================ 3. 竖着拿

/** 手机图标在转：CSS 动画 turn 在跑，2 秒里角度变了好几次 */
async function expectPhoneTurning(page: Page): Promise<void> {
  const info = await page.evaluate(async () => {
    const el = document.querySelector('#ovRotate .phone .body');
    if (!el) return { found: false, running: [] as string[], angles: 0 };
    const running = el
      .getAnimations()
      .filter((a) => a.playState === 'running')
      .map((a) => (a as CSSAnimation).animationName);
    const seen = new Set<string>();
    for (let i = 0; i < 21; i++) {
      seen.add(getComputedStyle(el).transform);
      await new Promise((r) => setTimeout(r, 100));
    }
    return { found: true, running, angles: seen.size };
  });
  expect(info.found, '找不到手机图标').toBe(true);
  expect(info.running, '手机图标的转动动画没在跑').toContain('turn');
  expect(info.angles, '2 秒里手机图标的角度应该在变').toBeGreaterThanOrEqual(3);
}

/** 「请横过来」整个盖住屏幕：取一圈点，最上面的都是它；里面的字都在屏幕里 */
async function expectRotateCovers(page: Page): Promise<void> {
  const issues = await page.evaluate(() => {
    const ov = document.getElementById('ovRotate');
    if (!ov) return ['页面里没有 #ovRotate'];
    const out: string[] = [];
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    for (const fx of [0.02, 0.25, 0.5, 0.75, 0.98]) {
      for (const fy of [0.02, 0.25, 0.5, 0.75, 0.98]) {
        const hit = document.elementFromPoint(fx * vw, fy * vh);
        if (!hit || !ov.contains(hit)) out.push(`(${Math.round(fx * vw)}, ${Math.round(fy * vh)}) 露出了 ${hit ? hit.tagName.toLowerCase() + '#' + hit.id : '（没有）'}`);
      }
    }
    const bg = getComputedStyle(ov).backgroundImage;
    if (!bg || bg === 'none') out.push('#ovRotate 没有不透明的底色');
    for (const el of Array.from(ov.querySelectorAll('h2, p, svg'))) {
      const r = el.getBoundingClientRect();
      if (r.top < -0.5 || r.left < -0.5 || r.bottom > vh + 0.5 || r.right > vw + 0.5) out.push(`「${(el.textContent ?? el.tagName).trim().slice(0, 10)}」超出屏幕`);
    }
    return out;
  });
  expect(issues, '「请横过来」应该把游戏整个盖住，里面的东西都在屏幕里').toEqual([]);
}

test.describe('竖着拿：请把手机横过来', () => {
  test('从桌面打开、竖着拿：盖上「请把手机横过来」，手机图标在转，有关掉竖排方向锁定的说明；横过来以后提示消失、画布铺满', async ({
    browser,
    baseURL,
  }) => {
    await withPage(browser, baseURL, { ...VIEWS.portrait.options, viewport: HOME_PORTRAIT }, async ({ page }) => {
      await openGame(page, { standalone: true, showHomeGuide: true });
      const rotate = page.locator('#ovRotate');
      await expect(rotate).toBeVisible();
      await expect(rotate.locator('h2')).toHaveText('请把手机横过来');
      const lock = rotate.locator('.lockTip');
      for (const words of ['右上角往下滑', '控制中心', '带锁的圆圈图标', '竖排方向锁定']) await expect(lock).toContainText(words);
      await expect(lock.locator('svg'), '锁的图标').toBeVisible();
      await expectPhoneTurning(page);
      // 游戏在下面照样加载，但被整个盖住
      await waitForBoot(page);
      await expectRotateCovers(page);
      await page.screenshot({ path: join(SHOTS, 'rotate-portrait.png'), scale: 'css' });

      // 横过来
      await page.setViewportSize(IPHONE_15_PLUS_HOME_VIEWPORT);
      await expect(rotate, '横过来以后提示应该消失').toBeHidden();
      await expectCanvasFillsViewport(page);
      await page.waitForTimeout(500);
      const turned = await grab(page, 'rotate-landscape');
      expectPicture(turned, '横过来以后的标题画面');
      // 画布铺满了还不够：游戏要是只在画布中间画了一块，四周会露出底色（黑边）
      expectNoDarkEdges(turned, '横过来以后的标题画面');

      // 再竖回去、再横过来：每次都对
      await page.setViewportSize(HOME_PORTRAIT);
      await expect(rotate).toBeVisible();
      await expectRotateCovers(page);
      await page.setViewportSize(IPHONE_15_PLUS_HOME_VIEWPORT);
      await expect(rotate).toBeHidden();
      await expectCanvasFillsViewport(page);
      await page.waitForTimeout(500);
      const turnedAgain = await grab(page);
      expectPicture(turnedAgain, '第二次横过来以后的标题画面');
      expectNoDarkEdges(turnedAgain, '第二次横过来以后的标题画面');
    });
  });

  test('iPhone SE 竖着拿：「请把手机横过来」的字都在屏幕里', async ({ browser, baseURL }) => {
    await withPage(browser, baseURL, VIEWS.sePortrait.options, async ({ page }) => {
      await openGame(page, { standalone: true });
      await expect(page.locator('#ovRotate')).toBeVisible();
      await waitForMainScript(page);
      await expectRotateCovers(page);
      await page.screenshot({ path: join(SHOTS, 'rotate-se-portrait.png'), scale: 'css' });
    });
  });
});

// ================================================================ 照着坐标玩、认出画面是哪一张图

/**
 * 正式版读不到按钮在哪里，照源码里的排法算（设计单位，画面高 860；从桌面打开的 15 Plus 上 2 个单位 = 1 个网页像素）。
 * 有几个按钮的高低跟着字的高度走，算不出来，写的是在调试版里量到的数：按钮高 104，字体差一点也点得中
 */
const UNIT = 860 / IPHONE_15_PLUS_HOME_VIEWPORT.height;
const GAME = { w: Math.round(IPHONE_15_PLUS_HOME_VIEWPORT.width * UNIT), h: 860 };
/** src/ui/layout.ts 的 safeAreaInGame：刘海、横条占掉的位置再加 16 */
const SAFE = {
  left: IPHONE_15_PLUS_INSETS.left * UNIT + 16,
  right: IPHONE_15_PLUS_INSETS.right * UNIT + 16,
  top: IPHONE_15_PLUS_INSETS.top * UNIT + 16,
  bottom: IPHONE_15_PLUS_INSETS.bottom * UNIT + 16,
};
/** 弹窗的正中 */
const MID = { x: (SAFE.left + GAME.w - SAFE.right) / 2, y: (SAFE.top + GAME.h - SAFE.bottom) / 2 };
const SIGN = chapterSign(GAME.w, 0, SAFE.top, 104);

interface Spot {
  x: number;
  y: number;
}
const AT: Record<'play' | 'update' | 'noteOk' | 'sign' | 'dayGo' | 'openShop' | 'skip' | 'skipYes' | 'gateBack' | 'gateRetry', Spot> = {
  /** 标题「继续营业」 */
  play: { x: GAME.w / 2, y: GAME.h - SAFE.bottom - 56 - 6 },
  /** 标题「有新版本 点一下更新」 */
  update: { x: SAFE.left + 359 / 2, y: GAME.h * 0.47 },
  /** 地图上弹出来的说明「好的」（量的） */
  noteOk: { x: MID.x, y: 383 },
  /** 地图顶上去另一章的牌子 */
  sign: { x: SIGN.x, y: SIGN.y },
  /** 日卡「开门营业 ▶」：卡高 600，按钮 104 高、333 宽 */
  dayGo: { x: MID.x + 333 / 2 + 20, y: MID.y + 300 - 44 - 52 - 4 },
  /** 今天的目标单「开门营业」；有小对话的，这里正好在对话的纸上，点一下翻一句 */
  openShop: { x: GAME.w / 2, y: 430 + 310 - 56 - 44 - 10 },
  /** 插图剧情右上角「跳过」；问「跳过剩下的剧情吗？」时的「跳过」（量的） */
  skip: { x: GAME.w - SAFE.right - 96 * 1.1 - 8, y: SAFE.top + 48 + 8 },
  skipYes: { x: MID.x + 171, y: 457 },
  /** 去第二章的门上、图没下载下来时的两个按钮：「◀ 回老街」「再试一次」（高低是量的） */
  gateBack: { x: MID.x - 333 / 2 - 20, y: 524 },
  gateRetry: { x: MID.x + 333 / 2 + 20, y: 524 },
};

async function tapAt(page: Page, at: Spot): Promise<void> {
  await page.touchscreen.tap(at.x / UNIT, at.y / UNIT);
}

/** 游戏打包在哪个文件夹（和 playwright.config.ts 的 webServer 放的是同一个） */
const DIST = resolve(ROOT, process.env.E2E_DIST || 'dist');

type Place = 'title' | 'gate' | 'oldStreet' | 'riverMap' | 'bridge' | 'teahouse' | 'pavilion';
const PLACE_NAME: Record<Place, string> = {
  title: '标题', gate: '去第二章的门', oldStreet: '老街的地图', riverMap: '第二章的地图', bridge: '第二章开头的插图', teahouse: '第一章的店里', pavilion: '第二章的茶亭',
};

/** 一格一格的亮度（8×8 个网页像素一格）；没有画到的格是 NaN */
type Cells = number[];
const CELL = 8;
const COLS = Math.floor(IPHONE_15_PLUS_HOME_VIEWPORT.width / CELL);
const ROWS = Math.floor(IPHONE_15_PLUS_HOME_VIEWPORT.height / CELL);

function cellsOf(img: Rgba): Cells {
  const out: Cells = [];
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      let sum = 0;
      let solid = true;
      for (let y = r * CELL; y < (r + 1) * CELL; y++) {
        for (let x = c * CELL; x < (c + 1) * CELL; x++) {
          const o = (y * img.width + x) * 4;
          sum += img.data[o] * 0.3 + img.data[o + 1] * 0.59 + img.data[o + 2] * 0.11;
          if (img.data[o + 3] < 255) solid = false;
        }
      }
      out.push(solid ? sum / (CELL * CELL) : Number.NaN);
    }
  }
  return out;
}

/** 一小块是 6×6 格 */
const TILE = 6;

const middleOf = (list: number[]): number => [...list].sort((a, b) => a - b)[Math.floor(list.length / 2)] ?? 0;

/**
 * 两幅画面像不像（1 是一样，毫不相干的在 0 上下）：一小块一小块地比明暗的花纹（相关系数），取排在中间的那个数，
 * 印章、按钮、说明纸挡住了一部分也不影响；再乘上亮度差多少（压暗的、淡入到一半的不算一样）
 */
function alike(shot: Cells, ref: Cells): number {
  const same: number[] = [];
  const light: number[] = [];
  for (let r0 = 0; r0 + TILE <= ROWS; r0 += TILE) {
    for (let c0 = 0; c0 + TILE <= COLS; c0 += TILE) {
      const at = Array.from({ length: TILE * TILE }, (_, i) => (r0 + Math.floor(i / TILE)) * COLS + c0 + (i % TILE));
      if (at.some((i) => Number.isNaN(ref[i]))) continue;
      const ma = at.reduce((s, i) => s + shot[i], 0) / at.length;
      const mb = at.reduce((s, i) => s + ref[i], 0) / at.length;
      let ab = 0;
      let aa = 0;
      let bb = 0;
      for (const i of at) {
        ab += (shot[i] - ma) * (ref[i] - mb);
        aa += (shot[i] - ma) ** 2;
        bb += (ref[i] - mb) ** 2;
      }
      light.push(Math.min(ma, mb) / Math.max(1, ma, mb));
      // 图上本来就平平的一块（天、纸）没有花纹可比
      if (bb / at.length > 4) same.push(ab / Math.max(1e-6, Math.sqrt(aa * bb)));
    }
  }
  return middleOf(same) * middleOf(light);
}
interface Gallery {
  cells: Record<Place, Cells>;
  /** 两章第 1 天的印章在哪里 */
  pins: Record<1 | 2, Spot>;
}

/** 找打包里的一张图：文件名后面带 8 个字的指纹 */
function artFile(name: string): string {
  for (const dir of ['assets', 'assets/later']) {
    const file = readdirSync(join(DIST, dir)).find((f: string) => f.startsWith(`${name}-`) && f.length === name.length + '-12345678.webp'.length && f.endsWith('.webp'));
    if (file) return join(DIST, dir, file);
  }
  throw new Error(`${DIST} 里找不到 ${name}-*.webp`);
}

/**
 * 把每个地方的大图照游戏里的排法摆好、缩成格子，拿截图来比：截图和哪一张最像，现在就在哪里。
 * 只摆大图，不摆印章、按钮：那些占的地方小，不影响认
 */
async function loadGallery(browser: Browser): Promise<Gallery> {
  const context = await browser.newContext({ viewport: IPHONE_15_PLUS_HOME_VIEWPORT });
  const page = await context.newPage();
  type Fit = (w: number, h: number) => { x: number; y: number; w: number; h: number };
  /** only：只比画面上这一块（左、上、右、下） */
  const draw = async (name: string, fit: Fit, only = [0, 0, GAME.w, GAME.h], shade = 0) => {
    const src = `data:image/webp;base64,${readFileSync(artFile(name)).toString('base64')}`;
    const size = await page.evaluate(async (s) => {
      const img = new Image();
      img.src = s;
      await img.decode();
      return { w: img.naturalWidth, h: img.naturalHeight };
    }, src);
    const png = await page.evaluate(async ({ s, box, clip, dim, view, unit }) => {
      const img = new Image();
      img.src = s;
      await img.decode();
      const canvas = document.createElement('canvas');
      canvas.width = view.width;
      canvas.height = view.height;
      const pen = canvas.getContext('2d')!;
      pen.scale(1 / unit, 1 / unit);
      pen.beginPath();
      pen.rect(clip[0], clip[1], clip[2] - clip[0], clip[3] - clip[1]);
      pen.clip();
      pen.drawImage(img, box.x, box.y, box.w, box.h);
      pen.fillStyle = `rgba(59, 38, 24, ${dim})`;
      pen.fillRect(box.x, box.y, box.w, box.h);
      return canvas.toDataURL('image/png').split(',')[1];
    }, { s: src, box: fit(size.w, size.h), clip: only, dim: shade, view: IPHONE_15_PLUS_HOME_VIEWPORT, unit: UNIT });
    return { size, cells: cellsOf(decodePng(Buffer.from(png, 'base64'))) };
  };
  const cover = (fy: number): Fit => (w, h) => {
    const s = Math.max(GAME.w / w, GAME.h / h);
    return { x: (GAME.w - w * s) / 2, y: (GAME.h - h * s) * fy, w: w * s, h: h * s };
  };
  const mapOf = (id: 1 | 2) => {
    const { map, stories } = CHAPTERS[id];
    return (w: number, h: number) => mapLayout(GAME.w, GAME.h, w, h, SAFE, [...Object.values(map.spots), ...stories.map((s) => s.spot)]);
  };
  try {
    // 标题：门脸原大、放正中；门：同一张图铺满、压暗（src/scenes/ChapterGate.ts）
    const title = await draw('front', (w, h) => ({ x: (GAME.w - w) / 2, y: (GAME.h - h) / 2, w, h }));
    const gate = await draw('front', cover(0.5), undefined, 0.45);
    const oldStreet = await draw('map', (w, h) => mapOf(1)(w, h).rect);
    // 第二章一天都没过：地图是整张线稿
    const riverMap = await draw('map2_line', (w, h) => mapOf(2)(w, h).rect);
    const bridge = await draw('c2_bridge', cover(0.4));
    // 店里、茶亭只比正中间、柜台上面那一块：目标单还挡着、竹帘还没卷上去，都不算进来了
    const middle = [480, 150, 1380, 540];
    const teahouse = await draw('room', (w, h) => ({ x: Math.min(0, Math.max(GAME.w - 2580, GAME.w - 2340)), y: 0, w, h }), middle);
    const pavilion = await draw('river_back', (w, h) => ({ x: GAME.w - w, y: 0, w, h }), middle);
    const pin = (id: 1 | 2, size: { w: number; h: number }) => {
      const { map, first } = CHAPTERS[id];
      const p = pinCenter(mapOf(id)(size.w, size.h), map.spots[first], GAME.w, SAFE);
      return { x: p.x, y: p.y };
    };
    return {
      cells: {
        title: title.cells, gate: gate.cells, oldStreet: oldStreet.cells, riverMap: riverMap.cells, bridge: bridge.cells, teahouse: teahouse.cells, pavilion: pavilion.cells,
      },
      pins: { 1: pin(1, oldStreet.size), 2: pin(2, riverMap.size) },
    };
  } finally {
    await context.close();
  }
}

/**
 * 截图最像哪一个地方；都不太像就说「认不出来」，把分数写上。
 * 对的在 0.55 以上（弹着说明、后面压暗的时候最低），毫不相干的不到 0.35；标题和门是同一张图，差在明暗，看哪个更像
 */
function placeOf(gallery: Gallery, img: Rgba): string {
  const shot = cellsOf(img);
  const scores = (Object.keys(gallery.cells) as Place[]).map((place) => ({ place, score: alike(shot, gallery.cells[place]) })).sort((a, b) => b.score - a.score);
  return scores[0].score >= 0.45 ? PLACE_NAME[scores[0].place] : `认不出来（最像${PLACE_NAME[scores[0].place]}，${scores[0].score.toFixed(2)}）`;
}

/** 等画面到了这个地方（淡入放完），截一张 */
async function expectPlace(page: Page, gallery: Gallery, place: Place, shotName: string, timeout = 30_000): Promise<void> {
  await expect.poll(async () => placeOf(gallery, await grab(page, shotName)), { timeout, intervals: [300], message: `应该到了：${PLACE_NAME[place]}` }).toBe(PLACE_NAME[place]);
  // 淡入的最后一点、弹出来的说明、地图刚进来 0.75 秒不接点击：都等过去再截、再点
  await page.waitForTimeout(1300);
  expect(placeOf(gallery, await grab(page, shotName)), `没有停在${PLACE_NAME[place]}`).toBe(PLACE_NAME[place]);
}

/** 门上「再试一次」那块木牌出来了没有（下载中只有正中一张纸签）：木头的颜色红得多、蓝得少，纸和压暗的门脸都不是 */
function retryShown(img: Rgba): boolean {
  const plank = crop(img, (AT.gateRetry.x - 130) / UNIT, (AT.gateRetry.y - 36) / UNIT, 260 / UNIT, 10 / UNIT);
  let red = 0;
  let blue = 0;
  for (let i = 0; i < plank.data.length; i += 4) {
    red += plank.data[i];
    blue += plank.data[i + 2];
  }
  return red > blue * 1.8;
}

interface Save {
  version: number;
  wallet: number;
  days: Record<string, { bestStars: number; bestTotal: number; plays: number }>;
  settings: { relaxed: boolean; musicVolume: number; sfxVolume: number };
  seen: string[];
  owned: string[];
  off: string[];
}

/** 打完第一章五天的存档：v0.5.1 存下来的样子（没有第二章的任何东西） */
const FIVE_DAYS: Save = {
  version: 3,
  wallet: 1288,
  days: {
    '1': { bestStars: 3, bestTotal: 205, plays: 3 },
    '2': { bestStars: 3, bestTotal: 470, plays: 2 },
    '3': { bestStars: 2, bestTotal: 431, plays: 1 },
    '4': { bestStars: 3, bestTotal: 590, plays: 2 },
    '5': { bestStars: 3, bestTotal: 715, plays: 2 },
  },
  settings: { relaxed: false, musicVolume: 0.45, sfxVolume: 0.7 },
  seen: ['story-1', 'tut-1', 'map-intro', 'dex-green', 'story-2', 'story-3', 'story-4', 'story-5', 'ending-5'],
  owned: ['kettle', 'dish', 'lanterns'],
  off: ['lanterns'],
};

const rawSave = (page: Page): Promise<string | null> => page.evaluate((k) => localStorage.getItem(k), SAVE_KEY);
const readSave = async (page: Page): Promise<Save> => JSON.parse((await rawSave(page)) ?? 'null') as Save;

/** 点一下，存档里就该记上「看过了」：正式版里靠它知道真的点到了 */
async function tapAndRemember(page: Page, at: Spot, seen: string): Promise<void> {
  expect((await readSave(page)).seen, '点之前还没看过').not.toContain(seen);
  await tapAt(page, at);
  await expect.poll(async () => (await readSave(page)).seen, { message: `点了以后存档里应该记上看过「${seen}」` }).toContain(seen);
}

/** 从地图进第 1 天，一直点到开了门（小对话一句一句翻过去，目标单上点「开门营业」） */
async function openDay1(page: Page, gallery: Gallery, chapter: 1 | 2, shotName: string): Promise<void> {
  await tapAt(page, gallery.pins[chapter]);
  await page.waitForTimeout(900);
  await grab(page, `${shotName}-card`);
  await tapAt(page, AT.dayGo);
  await page.waitForTimeout(1500);
  const place = chapter === 1 ? 'teahouse' : 'pavilion';
  await expect
    .poll(async () => {
      const now = placeOf(gallery, await grab(page, shotName));
      if (now !== PLACE_NAME[place]) await tapAt(page, AT.openShop);
      return now;
    }, { timeout: 40_000, intervals: [700], message: `点印章、「开门营业」以后应该到${PLACE_NAME[place]}` })
    .toBe(PLACE_NAME[place]);
  // 客人走进来
  await page.waitForTimeout(3000);
  expect(placeOf(gallery, await grab(page, shotName)), '应该停在店里').toBe(PLACE_NAME[place]);
}

/** 老街的地图 → 牌子 → 开头的插图（跳过）→ 第二章的地图 → 第 1 天开门。存档里还没去过第二章的 */
async function visitPavilion(page: Page, gallery: Gallery, shotName: string): Promise<void> {
  await expectPlace(page, gallery, 'bridge', `${shotName}-bridge`);
  await tapAt(page, AT.skip);
  await page.waitForTimeout(700);
  await tapAndRemember(page, AT.skipYes, 'c2-open');
  await expectPlace(page, gallery, 'riverMap', `${shotName}-map-note`);
  await tapAndRemember(page, AT.noteOk, 'map2-intro');
  await expectPlace(page, gallery, 'riverMap', `${shotName}-map`);
  await openDay1(page, gallery, 2, `${shotName}-day1`);
}

// ================================================================ 4. 离线

interface PrecacheList {
  cacheName: string;
  urls: string[];
  /** 其中核心装好以后才在后台慢慢下的（音乐、插图、第二章） */
  later: string[];
}

/** 读网站上的 sw.js：这一版离线缓存的名字和清单（构建脚本写在文件开头） */
async function readPrecache(page: Page, baseURL: string): Promise<PrecacheList> {
  const res = await page.request.get(new URL('sw.js', baseURL).href);
  expect(res.status(), 'sw.js 取不到').toBe(200);
  const text = await res.text();
  const name = /const CACHE_NAME = ("[^"]+");/.exec(text);
  const files = /const PRECACHE_FILES = (\[.*?\]);\n/s.exec(text);
  if (!name || !files) throw new Error('sw.js 开头的 CACHE_NAME / PRECACHE_FILES 格式变了，测试要跟着改');
  const list = JSON.parse(files[1]) as Array<[string, string, boolean]>;
  const urlOf = ([path]: [string, string, boolean]) => new URL(path, baseURL).href;
  return { cacheName: JSON.parse(name[1]) as string, urls: list.map(urlOf), later: list.filter(([, , later]) => later).map(urlOf) };
}

async function cacheState(page: Page, { cacheName, urls }: PrecacheList) {
  return page.evaluate(async ({ cacheName, urls }) => {
    const reg = await navigator.serviceWorker.getRegistration();
    const stored = (await caches.has(cacheName)) ? (await (await caches.open(cacheName)).keys()).map((r) => r.url) : [];
    const have = new Set(stored);
    const want = new Set(urls);
    return {
      active: reg?.active?.state ?? '没有',
      controlled: navigator.serviceWorker.controller !== null,
      count: stored.length,
      missing: urls.filter((u) => !have.has(u)).length,
      extra: stored.filter((u) => !want.has(u)),
    };
  }, { cacheName, urls });
}

test.describe('离线', () => {
  test('从桌面打开一次、离线缓存装满以后，断网刷新照样能玩（还能进第 1 天）', async ({ browser, baseURL }) => {
    test.setTimeout(240_000);
    const options = { ...VIEWS.landscape.options, viewport: IPHONE_15_PLUS_HOME_VIEWPORT };
    await withPage(browser, baseURL, options, async ({ page, context }) => {
      await openGame(page, { standalone: true });
      await waitForBoot(page);
      const pre = await readPrecache(page, baseURL!);
      expect(pre.urls.length).toBeGreaterThan(50);
      // 离线缓存装满：启用了、在管这个页面、缓存里的文件和 sw.js 清单一模一样
      await expect
        .poll(() => cacheState(page, pre), { timeout: 180_000, intervals: [1000, 2000, 3000], message: '离线缓存没有装满' })
        .toEqual({ active: 'activated', controlled: true, count: pre.urls.length, missing: 0, extra: [] });
      test.info().annotations.push({ type: '离线缓存', description: `${pre.cacheName}：${pre.urls.length} 个文件` });

      await context.setOffline(true);
      expect(await page.evaluate(() => navigator.onLine), '断网没生效').toBe(false);
      // 断网以后这个网站上所有没拿到的请求（不只是清单里的）：清单本身漏了游戏要用的文件时，
      // 缓存和清单照样「一模一样」，只有这里能发现（音乐、插图缺了，画面不一定看得出来）
      const failed: string[] = [];
      page.on('requestfailed', (r) => failed.push(r.url()));
      await page.reload();
      await waitForBoot(page);
      expect(await page.evaluate(() => navigator.serviceWorker.controller !== null), '断网刷新后页面应该由离线缓存管着').toBe(true);
      await expectCanvasFillsViewport(page);
      await page.waitForTimeout(600);
      const title = await grab(page, 'offline-title');
      expectPicture(title, '断网刷新后的标题画面');
      expectNoDarkEdges(title, '断网刷新后的标题画面');

      // 断网时点「开张营业」（标题画面下方正中，src/scenes/TitleScene.ts：y = 860 - 16 - 56 - 6 = 782 设计单位）
      const vp = page.viewportSize()!;
      await page.touchscreen.tap(vp.width / 2, (782 * vp.height) / 860);
      // 还要等画面停稳（前后两次截图几乎一样）：转场到一半（变暗、开门对话还没出来）的那一帧不算，截下来给人看的也是停稳以后的
      let previous: Rgba | undefined;
      await expect
        .poll(
          async () => {
            const now = await grab(page);
            const v = colorVariety(now);
            const settled = previous !== undefined && changedShare(previous, now) < 0.05;
            previous = now;
            return changedShare(title, now) > 0.4 && v.distinct >= 100 && v.topShare < 0.5 && settled;
          },
          { timeout: 15_000, message: '断网时点「开张营业」应该进到第 1 天（画面整个换掉、有内容、停稳）' },
        )
        .toBe(true);
      await page.waitForTimeout(800);
      await grab(page, 'offline-day1');
      const origin = new URL(baseURL!).origin;
      const missed = failed.filter((u) => u.startsWith(`${origin}/`)).map((u) => `${u}${pre.urls.includes(u.split(/[?#]/)[0]) ? '' : '（不在离线缓存清单里）'}`);
      expect(missed, '断网后这些文件没拿到（游戏要用，离线缓存里却没有）').toEqual([]);
    });
  });

  test('离线缓存装满以后断网，第二章也去得了：「继续营业」→ 过门 → 第二章的地图 → 第 1 天开门，没有一个文件拿不到', async ({ browser, baseURL }) => {
    test.setTimeout(300_000);
    const gallery = await loadGallery(browser);
    const options = { ...VIEWS.landscape.options, viewport: IPHONE_15_PLUS_HOME_VIEWPORT };
    await withPage(browser, baseURL, options, async ({ page, context }) => {
      // 打完五天、去过第二章、那几句说明都看过了
      const save = { ...FIVE_DAYS, seen: [...FIVE_DAYS.seen, 'map-pavilion', 'c2-open', 'map2-intro'] };
      await openGame(page, { standalone: true, insets: IPHONE_15_PLUS_INSETS, save });
      await waitForBoot(page);
      const pre = await readPrecache(page, baseURL!);
      expect(pre.later.filter((u) => /\/(map2_line|river_back|c2_bridge)-/.test(u)), '第二章的图应该在后台下的那一份里').toHaveLength(3);
      await expect
        .poll(() => cacheState(page, pre), { timeout: 180_000, intervals: [1000, 2000, 3000], message: '离线缓存没有装满' })
        .toEqual({ active: 'activated', controlled: true, count: pre.urls.length, missing: 0, extra: [] });

      await context.setOffline(true);
      const failed: string[] = [];
      page.on('requestfailed', (r) => failed.push(r.url()));
      await page.reload();
      await waitForBoot(page);
      expect(await page.evaluate(() => navigator.onLine), '断网没生效').toBe(false);
      await expectPlace(page, gallery, 'title', 'ch2-offline-1-title');
      await tapAt(page, AT.play);
      await expectPlace(page, gallery, 'riverMap', 'ch2-offline-2-map');
      await openDay1(page, gallery, 2, 'ch2-offline-3-day1');
      expect(failed, '断网后这些文件没拿到').toEqual([]);
      const now = await readSave(page);
      expect({ ...now, seen: [] }, '只是去看看，成绩、钱、买的东西都不该变').toEqual({ ...save, seen: [] });
    });
  });
});

// ================================================================ 4b. 第一次打开时不该说「有新版本」

/**
 * 游戏刚启动时页面很忙（Phaser 在建贴图、画第一个画面），离线缓存正好在这时装好、接管页面。
 * 这里模拟这种情况：页面一登记离线缓存，就一段一段地忙（每段 40 毫秒，中间让一下），
 * 一直忙到页面被离线缓存接管以后再过 1 秒；忙完把 window.__busyDone 设成 true。
 */
async function busyWhileWorkerInstalls(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const container = navigator.serviceWorker;
    const register = container.register.bind(container);
    container.register = (...args: Parameters<ServiceWorkerContainer['register']>) => {
      const result = register(...args);
      // 竞态有没有发生：送来 installed 那一下，页面是不是已经有人管了（修之前就是这时候误报的；v0.5.0 复查时加）
      void result.then((reg) => {
        const worker = reg.installing;
        worker?.addEventListener('statechange', () => {
          if (worker.state === 'installed' && container.controller) (window as unknown as { __raced: boolean }).__raced = true;
        });
      }).catch(() => {});
      let stopAt = Number.POSITIVE_INFINITY;
      const chunk = () => {
        if (container.controller && stopAt === Number.POSITIVE_INFINITY) stopAt = performance.now() + 1000;
        if (performance.now() > stopAt) {
          (window as unknown as { __busyDone: boolean }).__busyDone = true;
          return;
        }
        const end = performance.now() + 40;
        while (performance.now() < end) {
          // 故意占着主线程
        }
        setTimeout(chunk, 0);
      };
      setTimeout(chunk, 0);
      return result;
    };
  });
}

/**
 * 标题画面上「有新版本，点一下更新」那块纸签的里面一圈（设计单位，画面高 860；src/scenes/TitleScene.ts 的 showUpdate：
 * 高 52pt×2×1.5 = 156、宽 156×2.3 ≈ 359，左边贴着安全区域 16，正中在画面高度的 47%）。四周各让出一点，不怕它轻轻摇摆。
 */
const UPDATE_BUTTON_INNER = { x: 16 + 20, y: 0.47 * 860 - 156 / 2 + 15, w: 359 - 40, h: 156 - 30 };

test.describe('第一次打开时不该说「有新版本」', () => {
  test('第一次打开、离线缓存装好时页面正忙：标题上也不该冒出「有新版本，点一下更新」', async ({ browser, baseURL }) => {
    // 复查员 2026-12-22 找到、v0.5.0 修好的游戏问题：src/systems/pwa/register.ts 原来把「worker 变成 installed 时
    // 页面已经有 controller」当成有新版本。第一次装的时候，sw.js 启用时会 clients.claim()，WebKit 有时先把
    // navigator.serviceWorker.controller 设成这个刚装好的 worker，再把 installed 的 statechange 交给页面；
    // 页面正忙（游戏刚启动）时就会这样，于是第一次打开就冒出「有新版本，点一下更新」，点了以后一直停在「正在更新…」。
    // 现在只有「另一个（旧的）worker 管着页面」时才算新版本。这条守着它别再回来（原来标着 test.fail）。
    const options = { ...VIEWS.landscape.options, viewport: IPHONE_15_PLUS_HOME_VIEWPORT };
    await withPage(browser, baseURL, options, async ({ page }) => {
      await busyWhileWorkerInstalls(page);
      await openGame(page, { standalone: true });
      await waitForBoot(page);
      await page.waitForFunction(
        () => navigator.serviceWorker.controller?.state === 'activated' && (window as unknown as { __busyDone?: boolean }).__busyDone === true,
        undefined,
        { timeout: 60_000 },
      );
      await page.waitForTimeout(800);
      // 修好以后看不到误报是应该的；这一次有没有真的碰上竞态，记下来（没碰上就是这一条这次没测到东西，
      // 打一行提醒、不算失败：硬性把关在 e2e/saves.spec.ts「第一次打开、手机正忙」那一条，最多试 4 次）
      const raced = await page.evaluate(() => (window as unknown as { __raced?: boolean }).__raced === true);
      test.info().annotations.push({ type: '第一次打开碰上了「先接管、后 installed」', description: String(raced) });
      console.log(`[release] 第一次打开${raced ? '碰上了' : '这次没碰上（这一条这次没测到东西）'}「先接管、后送来 installed」`);
      const first = await grab(page, 'update-first-visit');
      expectPicture(first, '第一次打开的标题画面');

      // 对照：刷新一次。这时页面一打开就由离线缓存管着，没有新装的 worker，标题上肯定没有「有新版本」
      await page.reload();
      await waitForBoot(page);
      await page.waitForFunction(() => (window as unknown as { __busyDone?: boolean }).__busyDone === true, undefined, { timeout: 30_000 });
      await page.waitForTimeout(800);
      const again = await grab(page, 'update-after-reload');
      expectPicture(again, '刷新以后的标题画面');

      const vp = page.viewportSize()!;
      const k = vp.height / 860;
      const r = UPDATE_BUTTON_INNER;
      const share = changedShare(crop(first, r.x * k, r.y * k, r.w * k, r.h * k), crop(again, r.x * k, r.y * k, r.w * k, r.h * k));
      test.info().annotations.push({ type: '「有新版本」那块和刷新以后比，变了的点', description: share.toFixed(2) });
      console.log(`[release] 第一次打开的标题画面，「有新版本」那块和刷新以后比，${(share * 100).toFixed(0)}% 的点不一样`);
      expect(share, `第一次打开的标题画面左边多出了「有新版本，点一下更新」（那一块和刷新以后比，${(share * 100).toFixed(0)}% 的点不一样）`).toBeLessThan(0.2);
    });
  });
});

// ================================================================ 4c. 从老版本更新上来

/**
 * 老版本的打包（文件夹，最上层有 index.html、sw.js），比如现在线上的那一份：从它更新到正在测的这一份。
 * 老版本不在仓库里，没给就不测这一组。PowerShell 里：$env:OLD_DIST='F:/…/dist'
 */
const OLD_DIST = process.env.OLD_DIST ? resolve(ROOT, process.env.OLD_DIST) : '';

/** 自己放网站的小服务器用的端口：playwright.config.ts 的端口 +15（+14 是 e2e/saves.spec.ts「有新版本」用的） */
const SITE_PORT = (Number(process.env.E2E_PORT) || 4200) + 15;
const SITE_BASE = '/afternoon-teahouse/';
const SITE_TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.mp3': 'audio/mpeg',
  '.txt': 'text/plain; charset=utf-8',
};

/** 用到的那几样（项目里没装 node 的类型） */
interface Req {
  url?: string;
  socket: { destroy(): void };
}
interface Res {
  writeHead(status: number, headers?: Record<string, string | number>): Res;
  end(body?: Uint8Array): void;
  on(event: 'finish', fn: () => void): void;
}

interface Site {
  url: string;
  /** 现在放的是哪一份打包。换一个文件夹，就是发布了新版：老文件跟着没了，和 GitHub Pages 一样 */
  dir: string;
  /** 后台下的文件还能给几个；给完了，后面来要的就一直没有回音（网络很慢） */
  laterLeft: number;
  /** 发完了的文件，按先后 */
  sent: Array<{ path: string; bytes: number }>;
  /** 断网：连着的都断开，再来的也不理 */
  setDown(down: boolean): void;
  close(): Promise<void>;
}

async function startSite(dir: string): Promise<Site> {
  let down = false;
  const server = createServer((req: Req, res: Res) => {
    if (down) return req.socket.destroy();
    const path = decodeURIComponent(new URL(req.url ?? '/', 'http://localhost').pathname);
    let rel = path.startsWith(SITE_BASE) ? path.slice(SITE_BASE.length) : '..';
    if (rel === '' || rel.endsWith('/')) rel += 'index.html';
    const file = join(site.dir, rel);
    if (rel.includes('..') || !existsSync(file)) return res.writeHead(404).end();
    if (rel.startsWith('assets/later/') && site.laterLeft-- <= 0) return;
    const body = readFileSync(file);
    const type = SITE_TYPES[rel.slice(rel.lastIndexOf('.'))] ?? 'application/octet-stream';
    res.on('finish', () => site.sent.push({ path: rel, bytes: body.length }));
    res.writeHead(200, { 'Content-Type': type, 'Content-Length': body.length, 'Cache-Control': 'max-age=600' }).end(body);
  });
  const site: Site = {
    url: `http://localhost:${SITE_PORT}${SITE_BASE}`,
    dir,
    laterLeft: Number.POSITIVE_INFINITY,
    sent: [],
    setDown(value) {
      down = value;
      if (down) server.closeAllConnections();
    },
    close: () => new Promise((done) => {
      server.close(() => done());
      server.closeAllConnections();
    }),
  };
  await new Promise<void>((done, fail) => {
    server.once('error', fail);
    server.listen(SITE_PORT, done);
  });
  return site;
}

/** 正在跑的是哪一版：找这一页载入的游戏主体脚本，到打包文件夹里读它写的版本号 */
async function runningVersion(page: Page, dir: string): Promise<string> {
  const script = await page.evaluate(() => performance.getEntriesByType('resource').map((e) => e.name).find((n) => /\/startGame-[^/]+\.js$/.test(n)) ?? '');
  const file = join(dir, 'assets', script.slice(script.lastIndexOf('/') + 1));
  if (!script || !existsSync(file)) return `${dir} 里没有这一页用的脚本 ${script || '（没找到）'}`;
  return [...new Set([...readFileSync(file, 'utf8').matchAll(/[`'"](\d+\.\d+\.\d+)[`'"]/g)].map((m) => m[1]))].join('、');
}

/** 标题上「有新版本」那一块（量过安全区域的画面上） */
const updateCorner = (img: Rgba): Rgba => {
  const r = UPDATE_BUTTON_INNER;
  return crop(img, (r.x + SAFE.left - 16) / UNIT, r.y / UNIT, r.w / UNIT, r.h / UNIT);
};

const mb = (n: number): string => (n / 1000 / 1000).toFixed(2);

/**
 * 装着老版本、打完了五天 → 网站换成新版 → 标题上出「有新版本」→ 点 → 刷新成新版，存档一个字都没变。
 * later：换上新版以后，后台的文件还能下几个（不写就是都下得到）
 */
async function updateFromOld(page: Page, site: Site, gallery: Gallery, shotName: string, later = Number.POSITIVE_INFINITY): Promise<PrecacheList> {
  await openGame(page, { standalone: true, insets: IPHONE_15_PLUS_INSETS, save: FIVE_DAYS });
  await waitForBoot(page);
  const old = await readPrecache(page, site.url);
  await expect
    .poll(() => cacheState(page, old), { timeout: 120_000, intervals: [1000], message: '老版本的离线缓存没有装满' })
    .toEqual({ active: 'activated', controlled: true, count: old.urls.length, missing: 0, extra: [] });
  const oldVersion = await runningVersion(page, site.dir);
  expect(oldVersion).toMatch(/^\d+\.\d+\.\d+$/);
  expect(oldVersion, 'OLD_DIST 应该是老版本').not.toBe(PACKAGE_VERSION);
  const saved = await rawSave(page);
  expect(JSON.parse(saved!)).toEqual(FIVE_DAYS);

  // 还没有新版时的标题。要趁网站换版以前拍：换了以后，电脑忙的时候可能还没拍，「有新版本」就已经出来了
  await expectPlace(page, gallery, 'title', `${shotName}-0-before`);
  const before = await grab(page);

  // 网站发布了新版。下次打开还是老版本（离线缓存给的），回到前台时去问有没有新的
  site.dir = DIST;
  site.sent = [];
  site.laterLeft = later;
  const pre = await readPrecache(page, site.url);
  expect(pre.cacheName).not.toBe(old.cacheName);
  await page.reload();
  await waitForBoot(page);
  await expectPlace(page, gallery, 'title', `${shotName}-1-old-title`);
  await expect
    .poll(async () => {
      await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
      return page.evaluate(async () => (await navigator.serviceWorker.getRegistration())?.waiting != null);
    }, { timeout: 60_000, intervals: [500], message: '新版一直没有装好、等着换上' })
    .toBe(true);
  await expect
    .poll(async () => changedShare(updateCorner(before), updateCorner(await grab(page, `${shotName}-2-update`))), { message: '标题上应该冒出「有新版本，点一下更新」' })
    .toBeGreaterThan(0.2);
  expect(await runningVersion(page, OLD_DIST), '还没点，跑着的还是老版本').toBe(oldVersion);

  const reloaded = page.waitForEvent('load', { timeout: 60_000 });
  await tapAt(page, AT.update);
  await reloaded;
  await waitForBoot(page);
  await expectPlace(page, gallery, 'title', `${shotName}-3-new-title`);
  expect(await runningVersion(page, DIST), '刷新以后应该是新版').toBe(PACKAGE_VERSION);
  await expect
    .poll(() => page.evaluate(async () => (await caches.keys()).filter((n) => !n.endsWith('-retry'))), { message: '老版本的缓存应该清掉，只剩新版的' })
    .toEqual([pre.cacheName]);
  expect(await rawSave(page), '更新以后存档应该一个字都没变').toBe(saved);
  return pre;
}

test.describe('从老版本更新上来', () => {
  test.skip(!OLD_DIST, '要一份老版本的打包：环境变量 OLD_DIST 写它的文件夹（仓库里没有，没给就不测）');
  let site: Site;
  test.beforeEach(async () => {
    if (!existsSync(join(OLD_DIST, 'sw.js'))) throw new Error(`OLD_DIST 里没有打包好的游戏：${OLD_DIST}`);
    site = await startSite(OLD_DIST);
  });
  test.afterEach(() => site.close());
  const options = { ...VIEWS.landscape.options, viewport: IPHONE_15_PLUS_HOME_VIEWPORT };

  test('点「有新版本」换上新版，五天的存档一样不少；后台下完以后断网，也能从老街去第二章、开第 1 天的门', async ({ browser }) => {
    test.setTimeout(400_000);
    const gallery = await loadGallery(browser);
    await withPage(browser, site.url, options, async ({ page, context }) => {
      const pre = await updateFromOld(page, site, gallery, 'update');
      const full = { controlled: true, count: pre.urls.length, missing: 0, extra: [] };
      await expect
        .poll(() => cacheState(page, pre), { timeout: 180_000, intervals: [1000], message: '换上新版以后，后台一直没下完' })
        .toMatchObject(full);
      // 刚换版的这一页上，见过一次状态三分钟都停在「正在启用」（activating），那时文件已经装齐、
      // 标题上也写着「已经可以没网玩了」（新版自己答的）。所以是不是真的启用了，到下面断网刷新以后再查
      const { active } = await cacheState(page, pre);
      if (active !== 'activated') console.log(`[release] 换版以后，这一页上看到的新版状态停在 ${active}`);
      const bytes = (list: Site['sent']) => mb(list.reduce((s, f) => s + f.bytes, 0));
      const later = site.sent.filter((f) => f.path.startsWith('assets/later/'));
      const note = `一共 ${bytes(site.sent)}MB（${site.sent.length} 个文件），其中后台慢慢下的 ${bytes(later)}MB（${later.length} 个）`;
      test.info().annotations.push({ type: '从老版本更新要下载', description: note });
      console.log(`[release] 从老版本更新要下载：${note}`);

      site.setDown(true);
      await context.setOffline(true);
      const failed: string[] = [];
      page.on('requestfailed', (r) => failed.push(r.url()));
      await page.reload();
      await waitForBoot(page);
      await expectPlace(page, gallery, 'title', 'update-4-offline-title');
      await expect.poll(() => cacheState(page, pre), { timeout: 20_000, message: '断网刷新以后，新版应该启用了、文件一个不缺' }).toEqual({ active: 'activated', ...full });
      await tapAt(page, AT.play);
      await expectPlace(page, gallery, 'oldStreet', 'update-5-news');
      await tapAndRemember(page, AT.noteOk, 'map-pavilion');
      await expectPlace(page, gallery, 'oldStreet', 'update-6-old-street');
      await tapAt(page, AT.sign);
      await visitPavilion(page, gallery, 'update-7');
      expect(failed, '断网后这些文件没拿到').toEqual([]);
      const now = await readSave(page);
      expect({ ...now, seen: [] }, '成绩、钱、买的东西、设置都不该变').toEqual({ ...FIVE_DAYS, seen: [] });
      expect(now.seen, '看过的还是看过').toEqual(expect.arrayContaining(FIVE_DAYS.seen));
    });
  });

  test('换上新版、后台还没下完就断网：第一章照样能玩；去第二章停在门上，「回老街」回得来；联网以后「再试一次」进得去', async ({ browser }) => {
    test.setTimeout(400_000);
    const gallery = await loadGallery(browser);
    await withPage(browser, site.url, options, async ({ page, context, problems }) => {
      const pre = await updateFromOld(page, site, gallery, 'cut', 20);
      expect((await cacheState(page, pre)).missing, '这时候后台应该还没下完').toBeGreaterThan(0);
      const oldFile = (u: string) => join(OLD_DIST, u.slice(site.url.length));
      const lost = await page.evaluate(async ({ name, urls }) => {
        const stored = new Set((await (await caches.open(name)).keys()).map((r) => r.url));
        return urls.filter((u) => !stored.has(u));
      }, { name: pre.cacheName, urls: pre.later.filter((u) => existsSync(oldFile(u))) });
      expect(lost.map((u) => u.slice(u.lastIndexOf('/') + 1)), '老版本里已经有的音乐、插图，换版时要抄过来，不该重新下').toEqual([]);

      site.setDown(true);
      await context.setOffline(true);
      const failed: string[] = [];
      page.on('requestfailed', (r) => failed.push(r.url()));
      await page.reload();
      await waitForBoot(page);
      await expectPlace(page, gallery, 'title', 'cut-4-offline-title');
      await tapAt(page, AT.play);
      await expectPlace(page, gallery, 'oldStreet', 'cut-5-news');
      await tapAndRemember(page, AT.noteOk, 'map-pavilion');
      await openDay1(page, gallery, 1, 'cut-6-day1');

      // 关掉再打开，去第二章：停在门上
      await page.reload();
      await waitForBoot(page);
      await expectPlace(page, gallery, 'title', 'cut-7-title');
      const toGate = async (shotName: string) => {
        await tapAt(page, AT.sign);
        await expect.poll(async () => retryShown(await grab(page)), { timeout: 60_000, message: '图下载不下来，门上应该有「再试一次」' }).toBe(true);
        await expectPlace(page, gallery, 'gate', shotName);
      };
      await tapAt(page, AT.play);
      await expectPlace(page, gallery, 'oldStreet', 'cut-8-old-street');
      await toGate('cut-9-gate');
      await tapAt(page, AT.gateBack);
      await expectPlace(page, gallery, 'oldStreet', 'cut-10-back');
      // 断着网拿不到的，只该是后台那一份里的（音乐、插图、第二章）
      const origin = new URL(site.url).origin;
      expect(failed.filter((u) => u.startsWith(origin) && !pre.later.includes(u)), '第一章要用的文件断网时没拿到').toEqual([]);
      expect({ ...(await readSave(page)), seen: [] }, '成绩、钱、买的东西、设置都不该变').toEqual({ ...FIVE_DAYS, seen: [] });

      // 再去一次，这回网络来了
      await toGate('cut-11-gate-again');
      // 断网时浏览器会替每个拿不到的文件打一条报错：后台那一份里的不算，别的都算
      const noise = problems.splice(0).filter((p) => !pre.later.includes(/ cannot load (\S+)\.$/.exec(p)?.[1] ?? ''));
      expect(noise, '断网时除了后台的文件拿不到，不该有别的报错').toEqual([]);
      site.laterLeft = Number.POSITIVE_INFINITY;
      site.setDown(false);
      await context.setOffline(false);
      await tapAt(page, AT.gateRetry);
      await visitPavilion(page, gallery, 'cut-12');
    });
  });
});

// ================================================================ 5. 第一次的下载量

test.describe('第一次打开的下载量', () => {
  // 怎么数：从打开到加载画面撤掉，页面发出的每个请求，按「响应内容 + 响应头」的字节数加起来。
  // 注意：Playwright 的 WebKit（Windows 版）没有 HTTP 缓存——同一个文件页面要两次（加载器先 fetch 下来，
  // 浏览器运行脚本、贴图时再要一次）就真的从服务器下载两次（小克的帮手 2026-12-22 用服务器日志核对过）。
  // iPhone 的 Safari 有缓存（GitHub Pages 和测试服务器都带 max-age=600），第二次是读缓存，不花流量。
  // 所以判断用「每个网址只算一次」的数；「每次都算」的数一起写进报告，当作最坏的情况看。
  test('第一次打开到加载画面撤掉（能开始玩）时，下载量不超过 8MB', async ({ browser, baseURL }) => {
    await withPage(browser, baseURL, VIEWS.landscape.options, async ({ page }) => {
      const started: Request[] = [];
      let counting = true;
      page.on('request', (r) => {
        if (counting && /^https?:/.test(r.url())) started.push(r);
      });
      await openGame(page, { standalone: true });
      await waitForBoot(page);
      counting = false;
      const rows = await Promise.all(
        started.map(async (r) => {
          const res = await r.response();
          if (res) await res.finished().catch(() => null);
          const sizes = await r.sizes().catch(() => null);
          return {
            url: r.url(),
            status: res?.status() ?? 0,
            bytes: (sizes?.responseBodySize ?? 0) + (sizes?.responseHeadersSize ?? 0),
          };
        }),
      );
      const bad = rows.filter((r) => r.status >= 400 || r.status === 0).map((r) => `${r.status} ${r.url}`);
      expect(bad, '加载时有文件没取到').toEqual([]);

      // 每个网址只算一次（取最大的那次）
      const perUrl = new Map<string, number>();
      for (const r of rows) perUrl.set(r.url, Math.max(perUrl.get(r.url) ?? 0, r.bytes));
      const unique = [...perUrl.values()].reduce((s, n) => s + n, 0);
      const everyTime = rows.reduce((s, r) => s + r.bytes, 0);

      // 加载画面答应要下载的那些文件（index.html 里的清单）都数到了：说明这个数没有漏掉加载器的下载
      const planned = await page.evaluate(() => {
        const boot = (window as unknown as { __teahouseBoot?: { manifest: { files: Array<[string, number]> } | null } }).__teahouseBoot;
        return boot?.manifest?.files ?? [];
      });
      expect(planned.length, 'index.html 里没有第一次要下载的文件清单').toBeGreaterThan(10);
      const notSeen = planned.map(([path]) => new URL(path, baseURL).href).filter((u) => !perUrl.has(u));
      expect(notSeen, '清单里的这些文件没有在请求里看到，数的下载量不可信').toEqual([]);
      // 看到了还不够，字节也要数对：request.sizes() 读不出来时上面记的是 0，总数会悄悄变少。
      // 测试服务器（tools/serve-dist.mjs）不压缩，所以每个文件数到的字节（内容 + 响应头）不会比清单里写的文件大小还少
      const undercounted = planned
        .map(([path, size]) => ({ url: new URL(path, baseURL).href, size, got: perUrl.get(new URL(path, baseURL).href) ?? 0 }))
        .filter((f) => f.got < f.size)
        .map((f) => `${f.url.slice(f.url.lastIndexOf('/') + 1)}：数到 ${f.got} 字节，文件有 ${f.size} 字节`);
      expect(undercounted, '这些文件的字节数少数了，数的下载量不可信').toEqual([]);

      // 第二章的图、结尾的插图不能赶在这时候下：放在后台，才不会让第一次等更久
      expect([...perUrl.keys()].filter((u) => /\/assets\/later\/.*\.webp$/.test(u)), '还没开始玩就下了后台的图').toEqual([]);

      const top = [...perUrl.entries()]
        .sort((a, b) => b[1] - a[1])
        .slice(0, 4)
        .map(([u, n]) => `${u.slice(u.lastIndexOf('/') + 1)} ${(n / 1000).toFixed(0)}KB`)
        .join('、');
      const note =
        `每个文件算一次 ${mb(unique)}MB（${perUrl.size} 个文件）；` +
        `测试浏览器没有缓存、每次请求都算 ${mb(everyTime)}MB（${rows.length} 个请求）；最大的：${top}`;
      test.info().annotations.push({ type: '第一次能开始玩时的下载量', description: note });
      console.log(`[release] 第一次能开始玩时的下载量：${note}`);
      expect(unique, `第一次能开始玩时下载了 ${mb(unique)}MB`).toBeLessThanOrEqual(FIRST_PLAY_LIMIT);
    });
  });
});

// ================================================================ 6. manifest、图标

interface WebManifest {
  orientation?: string;
  display?: string;
  start_url?: string;
  scope?: string;
  icons?: Array<{ src: string; sizes?: string; type?: string; purpose?: string }>;
}

test.describe('放到桌面用的 manifest 和图标', () => {
  test('manifest 里是横屏，图标都取得到、大小和写的一样；苹果桌面图标也在；全程没有报错', async ({ browser, baseURL }) => {
    await withPage(browser, baseURL, VIEWS.landscape.options, async ({ page }) => {
      await openGame(page);
      await waitForBoot(page);
      const href = await page.locator('link[rel="manifest"]').getAttribute('href');
      expect(href, 'index.html 里没有链接 manifest').toBeTruthy();
      const manifestUrl = new URL(href!, page.url());
      const res = await page.request.get(manifestUrl.href);
      expect(res.status(), `${manifestUrl.pathname} 取不到`).toBe(200);
      const m = (await res.json()) as WebManifest;
      expect(m.orientation).toBe('landscape');
      expect(m.display).toBe('standalone');
      expect(new URL(m.start_url ?? '', manifestUrl).href, 'start_url 应该是游戏首页').toBe(baseURL);
      expect(new URL(m.scope ?? '', manifestUrl).href, 'scope 应该是游戏所在的文件夹').toBe(baseURL);
      expect(m.icons?.length ?? 0, 'manifest 里没有图标').toBeGreaterThanOrEqual(2);

      const checkIcon = async (src: string, sizes: string | undefined, from: URL) => {
        const url = new URL(src, from).href;
        const r = await page.request.get(url);
        expect(r.status(), `图标 ${url} 取不到`).toBe(200);
        expect(r.headers()['content-type'] ?? '', `图标 ${url} 不是 PNG`).toContain('image/png');
        const size = pngSize(await r.body());
        expect(size, `图标 ${url} 不是有效的 PNG`).not.toBeNull();
        if (sizes) expect(`${size!.width}x${size!.height}`, `图标 ${url} 的实际大小和写的不一样`).toBe(sizes);
      };
      for (const icon of m.icons ?? []) await checkIcon(icon.src, icon.sizes, manifestUrl);

      // iPhone 放到桌面用的是 apple-touch-icon（180×180），网页标签用的是 icon
      const apple = await page.locator('link[rel="apple-touch-icon"]').getAttribute('href');
      expect(apple, 'index.html 里没有 apple-touch-icon').toBeTruthy();
      await checkIcon(apple!, '180x180', new URL(page.url()));
      const favicon = await page.locator('link[rel="icon"]').getAttribute('href');
      if (favicon) await checkIcon(favicon, undefined, new URL(page.url()));
      // 桌面上显示的名字
      await expect(page.locator('meta[name="apple-mobile-web-app-title"]')).toHaveAttribute('content', '午后茶馆');
    });
  });
});
