// 浏览器自动测试的设置（Playwright）。平常用 npm run e2e 跑（tools/e2e.mjs：先打包，再分两轮测）。
// 用 WebKit（Safari 的内核）模拟妈妈的 iPhone 15 Plus 横屏；网站由 tools/serve-dist.mjs 按 GitHub Pages 的样子放出来。
import { defineConfig, devices } from '@playwright/test';
import { join } from 'node:path';

// 浏览器装在项目里的 .pw-browsers/（不进仓库，不占 C 盘），和 tools/pw.mjs 一致
process.env.PLAYWRIGHT_BROWSERS_PATH ||= join(import.meta.dirname, '.pw-browsers');

// 不能用 4190：WebKit 把它当成邮件服务的端口，不让网页连。
// 也避开 .claude/launch.json 里自带浏览器面板用的 4181～4186、4191～4193（开着面板也能跑测试；v0.5.0 复查时改，原来是 4182）。
// e2e/saves.spec.ts「有新版本」自己的小服务器用这个端口 +14。
// E2E_PORT、E2E_DIST 是给几个测试同时跑的时候用的（各用各的端口；正式版放在另一个文件夹），平常不用管
const PORT = Number(process.env.E2E_PORT) || 4200;
const DIST = process.env.E2E_DIST || 'dist';
// 每跑一次，Playwright 会先清空这个文件夹（失败时的截图、录像放在这里）；几个测试同时跑时各用各的
const OUT = process.env.E2E_OUT || 'test-results';

export default defineConfig({
  testDir: 'e2e',
  outputDir: OUT,
  // 一整天营业要三分钟左右（快进以后），所以单条测试的时限放宽
  timeout: 120_000,
  expect: { timeout: 15_000 },
  workers: 2,
  reporter: [['list']],
  use: {
    ...devices['iPhone 15 Plus landscape'],
    baseURL: `http://localhost:${PORT}/afternoon-teahouse/`,
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
  },
  projects: [
    // 第一轮：普通打包（调试开关能用）
    { name: 'game', testIgnore: /(release|trial|ch2\w+)\.spec\.ts$/ },
    // 第二章（ch2early 前四天、ch2late 后四天、ch2map 地图和小铺、ch2join 从第一章接过去）：也是普通打包。一局一局地打，跑得久，单独一组；
    // 几份可以同时跑：各设各的 E2E_PORT、E2E_OUT，后面写上是哪一份（node tools/pw.mjs test --project=ch2 e2e/ch2map.spec.ts）。
    // 不录 trace：一局几百次读画面，录起来又慢又大；每一下点了什么在截图文件夹的 log.txt 里
    { name: 'ch2', testMatch: /ch2\w+\.spec\.ts$/, use: { trace: 'off' } },
    // 第二轮：正式版打包（和线上一样）
    { name: 'release', testMatch: /release\.spec\.ts$/ },
    // 给 Fumi 先试的试玩版：和正式版是同一个游戏，这里只查不一样的那几处（存档分开、没有离线缓存、「跳过第一章」）。
    // 平常不跑，单独用 npm run e2e:trial（先打包到 dist-trial-debug/）
    { name: 'trial', testMatch: /trial\.spec\.ts$/, use: { baseURL: `http://localhost:${PORT}/afternoon-teahouse/samples/ch2/` } },
  ],
  webServer: {
    command: `node tools/serve-dist.mjs ${PORT} "--dir=${DIST}"`,
    url: `http://localhost:${PORT}/afternoon-teahouse/`,
    reuseExistingServer: false,
    stdout: 'ignore',
  },
});
