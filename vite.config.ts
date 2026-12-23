import { defineConfig, type Plugin } from 'vite';

// Vite 的内联回调收到绝对路径，Rolldown 的素材名也可能是相对路径。
function isLaterAsset(path: string) {
  return /(?:^|\/)src\/assets\/later\//.test(path.replaceAll('\\', '/'));
}

/** 第二章的图、插图和音乐（later/ch2/ 下面全部） */
function isCh2Asset(path: string) {
  return /(?:^|\/)src\/assets\/later\/ch2\//.test(path.replaceAll('\\', '/'));
}

/** 第二章里营业、地图要用的图：只有 later/ch2/ 这一层。子文件夹 story/（插图）、music/ 不算，试玩版里也在后台下 */
function isCh2FirstAsset(path: string) {
  return /(?:^|\/)src\/assets\/later\/ch2\/[^/]+$/.test(path.replaceAll('\\', '/'));
}

const SITE = '/afternoon-teahouse/';

/**
 * 第二章试玩版的首页：和正式的游戏用同一个 index.html，只改这几处。
 * 试玩版不带 public/（图标用正式网站的；没有 manifest.webmanifest：留着它，「添加到主屏幕」会装成正式的游戏）。
 * index.html 改了、这几行对不上时直接报错，免得悄悄漏改
 */
function trialPage(): Plugin {
  const changes: [string, string][] = [
    ['<title>午后茶馆</title>', '<title>第二章试玩</title>'],
    ['<meta name="apple-mobile-web-app-title" content="午后茶馆">', '<meta name="apple-mobile-web-app-title" content="第二章试玩">'],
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

/**
 * 没有代码用到的第二章的图和音乐，不放进打包结果。
 * src/game/images.ts、sound.ts 里只要写了那几个 glob，Vite 就会把文件都带上，不管用没用到；正式的游戏现在不用它们
 * （src/env.ts 的 ch2Open 是 false，那几行打包时就去掉了），带上的话会进离线缓存，把临时图也下到妈妈手机上。
 * 以后第二章进了正式的游戏，代码里用到了，就自然会带上，这里不用改
 */
function dropUnusedCh2(): Plugin {
  return {
    name: 'teahouse-drop-unused-ch2',
    generateBundle: {
      order: 'post',
      handler(_options, bundle) {
        const code = Object.values(bundle).map((item) => (item.type === 'chunk' ? item.code : '')).join('\n');
        for (const [file, item] of Object.entries(bundle)) {
          if (item.type !== 'asset' || !item.originalFileNames.some(isCh2Asset)) continue;
          if (!item.originalFileNames.every(isCh2Asset)) {
            // 内容一模一样的两张图 Vite 只留一份，第一章的那张可能因此跑到 later/ 里（第一次能玩的清单就少了它）
            this.warn(`第二章的图和第一章的一模一样，只打包了一份：${item.originalFileNames.join('、')}`);
          } else if (!code.includes(file)) delete bundle[file];
        }
      },
    },
  };
}

// 网站放在 https://fumi-39.github.io/afternoon-teahouse/ 下面，所以 base 要带上仓库名。
// mode 是 trial、trial-debug 时打的是第二章的试玩版（tools/build-trial.mjs），放在 samples/ch2/ 下面：
// 正式游戏的离线缓存不管 samples/，妈妈手机上的游戏不受影响
export default defineConfig(({ mode }) => {
  const trial = mode.startsWith('trial');
  return {
    base: trial ? `${SITE}samples/ch2/` : SITE,
    // 试玩版不带 public/：样张页、图标、第三方许可都在正式网站上
    ...(trial ? { publicDir: false as const } : {}),
    plugins: trial ? [trialPage()] : [dropUnusedCh2()],
    build: {
      target: 'es2022',
      // 即使是很小的后台素材也要有独立网址；其余素材沿用 Vite 的内联阈值。
      assetsInlineLimit: (file) => isLaterAsset(file) ? false : undefined,
      // Phaser 本身比较大，单独打成一个文件，以后更新游戏代码时手机不用重新下载 Phaser
      rolldownOptions: {
        output: {
          assetFileNames({ originalFileNames }) {
            // 试玩版一打开就要用第二章的图：不放进 later/，加载画面才会把它们一起下好、算进百分比。
            // 插图和音乐不在此列（isCh2FirstAsset），和正式的游戏一样在后台慢慢下
            const later = originalFileNames.some((name) => isLaterAsset(name) && !(trial && isCh2FirstAsset(name)));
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
