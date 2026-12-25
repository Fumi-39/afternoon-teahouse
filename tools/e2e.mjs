// 浏览器自动测试（Playwright + WebKit 模拟 iPhone 15 Plus）：分两轮跑
//   1. 普通打包（npm run build，调试开关能用）：测试用 ?debug=1 读出画面上东西的位置，再像手指一样点下去。先第一章和各个画面，再第二章
//   2. 正式版打包（npm run build:release，和线上一模一样）：只跑 e2e/release.spec.ts
//      （调试开关确实关掉了、离线能玩、引导页和「请横过来」）
// 跑完 dist/ 里留下的是正式版，接着跑 check:size、verify:live 核对的就是要上线的那一份。
//
// 用法：npm run e2e                 两轮都跑
//       npm run e2e -- --grep 竖屏   参数原样交给 Playwright（这里是只跑名字里有「竖屏」的）
//       npm run e2e:trial            只跑试玩版的（打包到 dist-trial-debug/，不碰 dist/）
// 平常不跑的两样，上线前要跑（用环境变量打开）：
//       OLD_DIST=<放着老版本打包结果的文件夹>  从老版本更新上来，存档和离线缓存在不在
//       WHOLE=1                                两章十三天从头打到尾（约 14 分钟）
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';

const root = join(import.meta.dirname, '..');
const trial = process.argv.includes('--trial');
const extra = process.argv.slice(2).filter((a) => a !== '--trial');
const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';

function step(label, cmd, args) {
  console.log(`\n=== ${label} ===`);
  // Windows 上 npm.cmd 要经过 shell 才能启动
  const run = spawnSync(cmd, args, { stdio: 'inherit', cwd: root, shell: cmd === npm });
  if (run.status !== 0) {
    console.error(`\n${label}：没有通过（退出码 ${run.status}）`);
    process.exit(run.status ?? 1);
  }
}

// 只有带了 --grep 这类筛选参数时，才允许某一轮一条都没选中（例如只跑竖屏，正式版那一轮就没有）；
// 不带参数时一条都没找到（文件改名、testMatch 写坏）要算失败，不能照样说「全部通过」（v0.5.0 复查时改）
const filtered = extra.some((a) => /^(-g|--grep|--grep-invert)(=|$)/.test(a) || /\.spec\.ts(:\d+)*$/.test(a));
const pw = (project) => [join(root, 'tools', 'pw.mjs'), 'test', `--project=${project}`, ...(filtered ? ['--pass-with-no-tests'] : []), ...extra];

if (trial) {
  step('试玩版打包（调试版）', npm, ['run', 'build:trial-debug']);
  // playwright.config.ts 从这里读网站放在哪个文件夹
  process.env.E2E_DIST = 'dist-trial-debug';
  step('浏览器测试（试玩版）', process.execPath, pw('trial'));
  console.log('\n试玩版的浏览器测试通过。');
  process.exit(0);
}

step('普通打包', npm, ['run', 'build']);
step('浏览器测试（调试版）', process.execPath, pw('game'));
step('浏览器测试（第二章）', process.execPath, pw('ch2'));
step('正式版打包', npm, ['run', 'build:release']);
step('浏览器测试（正式版）', process.execPath, pw('release'));
if (!filtered) {
  // Playwright 只写「skipped」，容易看漏：没跑的说清楚是哪几条
  if (!process.env.OLD_DIST) console.log('\n没跑：从老版本更新上来（2 条）。上线前要设 OLD_DIST 再跑，用法在 tools/e2e.mjs 开头。');
  if (process.env.WHOLE !== '1') console.log('\n没跑：两章十三天从头打到尾（1 条）。上线前要设 WHOLE=1 再跑。');
}
console.log(filtered ? '\n选中的浏览器测试都通过了（只跑了一部分）；dist/ 里现在是正式版。' : '\n浏览器测试全部通过；dist/ 里现在是正式版。');
