// 跑 Playwright（浏览器自动测试）的小入口。
// 浏览器装在项目里的 .pw-browsers/（不进仓库）：不占 C 盘，删掉这个文件夹就卸掉了浏览器。
// 用法：node tools/pw.mjs install webkit   装 WebKit（Safari 的内核；npm run e2e:install 就是这一句）
//       node tools/pw.mjs test …          跑 e2e/ 里的测试（平常用 npm run e2e，它会先打包）
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';

const root = join(import.meta.dirname, '..');
process.env.PLAYWRIGHT_BROWSERS_PATH ||= join(root, '.pw-browsers');
const cli = join(root, 'node_modules', '@playwright', 'test', 'cli.js');
const run = spawnSync(process.execPath, [cli, ...process.argv.slice(2)], { stdio: 'inherit', cwd: root });
process.exit(run.status ?? 1);
