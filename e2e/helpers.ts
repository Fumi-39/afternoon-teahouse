// 浏览器自动测试的共用小工具（Playwright + WebKit 模拟 iPhone 15 Plus）
//
// 怎么「点」游戏：调试版（npm run build）里加 ?debug=1，游戏挂在 window.__game 上；
// 测试先从里面读出要点的东西在游戏画面里的坐标（设计高度 860 的单位），换算成网页上的位置，
// 再用 page.touchscreen.tap 像手指一样点下去。正式版（build:release）没有 __game，只能看、不能这样点。
import { expect, type Page } from '@playwright/test';

/** 存档的键（和 src/systems/save/types.ts 一致） */
export const SAVE_KEY = 'teahouse-save';
export const BACKUP_KEY = 'teahouse-save-backup';
export const CORRUPT_KEY = 'teahouse-save-corrupt';
/** 「放到手机桌面」引导这一次关掉过（src/ui/guides.ts） */
const HOME_DISMISSED_KEY = 'teahouse-home-guide-dismissed';

export interface Insets {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

/**
 * iPhone 15 Plus 横屏时的安全区域（网页像素）。iOS 横屏时左右两边一样宽（不管灵动岛在哪一边），底下有横条。
 * 模拟器里 env(safe-area-inset-*) 都是 0，所以测试用 insets 选项把这些数塞给游戏量安全区域的那个元素。
 */
export const IPHONE_15_PLUS_INSETS: Insets = { top: 0, right: 59, bottom: 21, left: 59 };
/** 从桌面图标打开时，iPhone 15 Plus 横屏的可视区域（网页像素）；在 Safari 里有工具栏，是 814 × 380 */
export const IPHONE_15_PLUS_HOME_VIEWPORT = { width: 932, height: 430 };

export interface OpenOptions {
  /** 加 ?debug=1（只在调试版里有用）：window.__game 可以读 */
  debug?: boolean;
  /** 当作从桌面图标打开（navigator.standalone = true），这时不显示「放到手机桌面」引导 */
  standalone?: boolean;
  /** 不当作从桌面打开时，默认先把「放到手机桌面」引导当成关过了；要看引导时设成 true */
  showHomeGuide?: boolean;
  /** 模拟刘海、横条占掉的位置（网页像素） */
  insets?: Partial<Insets>;
  /** 另外加的网址参数，比如 'guide=wx' */
  query?: string;
  /**
   * 打开前先放进去的存档（整份 SaveData 对象）；null 表示清空存档。不写就保持原样。
   * 只在这一页第一次打开时放一次，之后刷新页面不会再覆盖（好测「退出再进来」）
   */
  save?: unknown | null;
}

/** 打开游戏（不等加载完；要等就接着调 waitForScene） */
export async function openGame(page: Page, opts: OpenOptions = {}): Promise<void> {
  await page.addInitScript(
    ({ standalone, showHomeGuide, insets, save, hasSave, keys }) => {
      if (standalone) Object.defineProperty(Navigator.prototype, 'standalone', { get: () => true, configurable: true });
      if (!showHomeGuide) {
        try {
          sessionStorage.setItem(keys.home, '1');
        } catch {
          // 存不了就算了
        }
      }
      if (hasSave && !sessionStorage.getItem('__e2eSeeded')) {
        sessionStorage.setItem('__e2eSeeded', '1');
        if (save === null) {
          localStorage.removeItem(keys.save);
          localStorage.removeItem(keys.backup);
        } else {
          localStorage.setItem(keys.save, JSON.stringify(save));
        }
      }
      if (insets) {
        const css = `#safe-probe{padding:${insets.top}px ${insets.right}px ${insets.bottom}px ${insets.left}px !important}`;
        const add = () => {
          const style = document.createElement('style');
          style.textContent = css;
          document.head.appendChild(style);
        };
        if (document.head) add();
        else document.addEventListener('DOMContentLoaded', add, { once: true });
      }
    },
    {
      standalone: !!opts.standalone,
      showHomeGuide: !!opts.showHomeGuide,
      insets: opts.insets ? { top: 0, right: 0, bottom: 0, left: 0, ...opts.insets } : null,
      save: opts.save ?? null,
      hasSave: opts.save !== undefined,
      keys: { save: SAVE_KEY, backup: BACKUP_KEY, home: HOME_DISMISSED_KEY },
    },
  );
  const params = new URLSearchParams(opts.query ?? '');
  if (opts.debug) params.set('debug', '1');
  const q = params.toString();
  await page.goto(q ? `?${q}` : './');
}

/** 等到某个画面（'Title' | 'Map' | 'Day' | 'Story'）开着、加载画面已经撤掉 */
export async function waitForScene(page: Page, key: string, timeout = 60_000): Promise<void> {
  await page.waitForFunction(
    (k) => {
      const g = (window as unknown as { __game?: { scene: { isActive(k: string): boolean } } }).__game;
      return !!g?.scene.isActive(k) && !document.getElementById('boot');
    },
    key,
    { timeout },
  );
}

/** 游戏画面里的坐标（设计单位）换成网页上的位置 */
export async function toClient(page: Page, x: number, y: number): Promise<{ x: number; y: number }> {
  return page.evaluate(
    ([gx, gy]) => {
      const g = (window as unknown as { __game: { canvas: HTMLCanvasElement; scale: { width: number; height: number } } }).__game;
      const r = g.canvas.getBoundingClientRect();
      return { x: r.left + (gx * r.width) / g.scale.width, y: r.top + (gy * r.height) / g.scale.height };
    },
    [x, y] as const,
  );
}

/** 像手指一样点一下游戏画面里的这个位置（设计单位） */
export async function tapGame(page: Page, x: number, y: number): Promise<void> {
  const p = await toClient(page, x, y);
  await page.touchscreen.tap(p.x, p.y);
}

/**
 * 找画面上写着这几个字的按钮（src/ui/widgets.ts 的 button：一个能点的 Container，里面有一行字），
 * 返回它中心在游戏画面里的坐标；找不到返回 null。只找看得见、能点的。
 */
export async function findButton(page: Page, sceneKey: string, label: string | RegExp): Promise<{ x: number; y: number } | null> {
  const source = typeof label === 'string' ? { str: label } : { re: label.source, flags: label.flags };
  return page.evaluate(
    ({ key, source }) => {
      type Obj = {
        type: string;
        visible?: boolean;
        alpha?: number;
        active?: boolean;
        text?: string;
        input?: { enabled: boolean } | null;
        list?: Obj[];
        parentContainer?: Obj | null;
        getBounds?: () => { centerX: number; centerY: number };
      };
      const g = (window as unknown as { __game: { scene: { getScene(k: string): { children: { list: Obj[] } } } } }).__game;
      const scene = g.scene.getScene(key);
      const match = (s: string) => (source.str !== undefined ? s.includes(source.str) : new RegExp(source.re!, source.flags).test(s));
      const shown = (o: Obj): boolean => {
        for (let p: Obj | null | undefined = o; p; p = p.parentContainer) if (p.visible === false || p.alpha === 0) return false;
        return true;
      };
      const walk = (list: Obj[]): { x: number; y: number } | null => {
        for (const o of list) {
          if (o.type === 'Container' && o.input?.enabled && shown(o) && o.list?.some((c) => c.type === 'Text' && match(c.text ?? ''))) {
            const b = o.getBounds!();
            return { x: b.centerX, y: b.centerY };
          }
          if (o.list) {
            const hit = walk(o.list);
            if (hit) return hit;
          }
        }
        return null;
      };
      return walk(scene.children.list);
    },
    { key: sceneKey, source },
  );
}

/** 点画面上写着这几个字的按钮；找不到就让测试失败 */
export async function tapButton(page: Page, sceneKey: string, label: string | RegExp): Promise<void> {
  const at = await findButton(page, sceneKey, label);
  expect(at, `${sceneKey} 画面上找不到按钮「${label}」`).not.toBeNull();
  await tapGame(page, at!.x, at!.y);
}

/**
 * 记下页面上的报错（脚本出错、console.error），测试结束时用 expectNoProblems 检查一个都没有。
 * 网络断开时浏览器自己打的「加载失败」不算（离线测试会故意断网）。
 */
export function watchProblems(page: Page): string[] {
  const problems: string[] = [];
  page.on('pageerror', (e) => problems.push(`脚本出错：${e.message}`));
  page.on('console', (m) => {
    if (m.type() === 'error' && !/Failed to load resource|net::ERR|NetworkError|Load failed/i.test(m.text())) {
      problems.push(`console.error：${m.text()}`);
    }
  });
  return problems;
}

export function expectNoProblems(problems: string[]): void {
  expect(problems, problems.join('\n')).toEqual([]);
}
