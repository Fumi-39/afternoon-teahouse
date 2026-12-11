import { defineConfig } from 'vite';

// Vite 的内联回调收到绝对路径，Rolldown 的素材名也可能是相对路径。
function isLaterAsset(path: string) {
  return /(?:^|\/)src\/assets\/later\//.test(path.replaceAll('\\', '/'));
}

// 网站放在 https://fumi-39.github.io/afternoon-teahouse/ 下面，所以 base 要带上仓库名
export default defineConfig({
  base: '/afternoon-teahouse/',
  build: {
    target: 'es2022',
    // 即使是很小的后台素材也要有独立网址；其余素材沿用 Vite 的内联阈值。
    assetsInlineLimit: (file) => isLaterAsset(file) ? false : undefined,
    // Phaser 本身比较大，单独打成一个文件，以后更新游戏代码时手机不用重新下载 Phaser
    rolldownOptions: {
      output: {
        assetFileNames({ originalFileNames }) {
          return originalFileNames.some(isLaterAsset)
            ? 'assets/later/[name]-[hash].[ext]'
            : 'assets/[name]-[hash].[ext]';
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
});
