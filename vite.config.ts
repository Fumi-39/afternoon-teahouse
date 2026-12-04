import { defineConfig } from 'vite';

// 网站放在 https://fumi-39.github.io/afternoon-teahouse/ 下面，所以 base 要带上仓库名
export default defineConfig({
  base: '/afternoon-teahouse/',
  build: {
    target: 'es2022',
    // Phaser 本身比较大，单独打成一个文件，以后更新游戏代码时手机不用重新下载 Phaser
    rollupOptions: {
      output: {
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
