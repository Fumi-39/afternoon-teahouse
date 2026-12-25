import { defineConfig, type Plugin } from 'vite';

// Vite 的内联回调收到绝对路径，Rolldown 的素材名也可能是相对路径。
function isLaterAsset(path: string) {
  return /(?:^|\/)src\/assets\/later\//.test(path.replaceAll('\\', '/'));
}

const SITE = '/afternoon-teahouse/';

/**
 * 试玩版的首页：和正式的游戏用同一个 index.html，只改这几处。
 * 试玩版不带 public/（图标用正式网站的；没有 manifest.webmanifest：留着它，「添加到主屏幕」会装成正式的游戏）。
 * index.html 改了、这几行对不上时直接报错，免得悄悄漏改
 */
function trialPage(): Plugin {
  const changes: [string, string][] = [
    ['<title>午后茶馆</title>', '<title>午后茶馆（试玩）</title>'],
    ['<meta name="apple-mobile-web-app-title" content="午后茶馆">', '<meta name="apple-mobile-web-app-title" content="茶馆试玩">'],
    ['<link rel="manifest" href="/manifest.webmanifest">\n', ''],
    ['href="/icons/icon-180.png"', `href="${SITE}icons/icon-180.png"`],
    ['href="/icons/icon-192.png"', `href="${SITE}icons/icon-192.png"`],
  ];
  return {
    name: 'teahouse-trial-page',
    transformIndexHtml: {
      order: 'pre',
      handler(html) {
        let out = html.replaceAll('\r\n', '\n');
        for (const [from, to] of changes) {
          if (out.split(from).length !== 2) throw new Error(`试玩版改首页时，index.html 里应该正好有一处：${from.trim()}`);
          out = out.replace(from, to);
        }
        return out;
      },
    },
  };
}

// 网站放在 https://fumi-39.github.io/afternoon-teahouse/ 下面，所以 base 要带上仓库名。
// mode 是 trial、trial-debug 时打的是给 Fumi 先试的试玩版（tools/build-trial.mjs），放在 samples/ch2/ 下面：
// 正式游戏的离线缓存不管 samples/，妈妈手机上的游戏不受影响
export default defineConfig(({ mode }) => {
  const trial = mode.startsWith('trial');
  return {
    base: trial ? `${SITE}samples/ch2/` : SITE,
    // 试玩版不带 public/：样张页、图标、第三方许可都在正式网站上
    ...(trial ? { publicDir: false as const } : {}),
    plugins: trial ? [trialPage()] : [],
    build: {
      target: 'es2022',
      // 即使是很小的后台素材也要有独立网址；其余素材沿用 Vite 的内联阈值。
      assetsInlineLimit: (file) => isLaterAsset(file) ? false : undefined,
      // Phaser 本身比较大，单独打成一个文件，以后更新游戏代码时手机不用重新下载 Phaser
      rolldownOptions: {
        output: {
          assetFileNames({ originalFileNames }) {
            // 内容一模一样的两个文件 Vite 只留一份，这里却只拿得到其中一个的名字，分不出另一个是不是第一次就要用的。
            // 所以素材里不能有这样的两份，由 tests/tools/sameAsset.test.ts 守着
            const later = originalFileNames.length > 0 && originalFileNames.every(isLaterAsset);
            return later ? 'assets/later/[name]-[hash].[ext]' : 'assets/[name]-[hash].[ext]';
          },
          manualChunks(id: string) {
            if (id.includes('node_modules/phaser')) return 'phaser';
            return undefined;
          },
        },
      },
      chunkSizeWarningLimit: 1500,
    },
    server: {
      host: true,
    },
  };
});
