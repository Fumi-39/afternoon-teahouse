// 游戏里的图：src/assets/day/ 下的全部 webp（tools/day1_art.py 处理好放进来的），文件名就是贴图的名字
import Phaser from 'phaser';

const files = import.meta.glob('../assets/day/*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;

export const IMAGES: Record<string, string> = Object.fromEntries(
  Object.entries(files).map(([path, url]) => [path.slice(path.lastIndexOf('/') + 1, -'.webp'.length), url]),
);

/** 在场景的 preload 里调用：还没载入的图都排上队 */
export function queueImages(scene: Phaser.Scene): void {
  for (const [key, url] of Object.entries(IMAGES)) {
    if (!scene.textures.exists(key)) scene.load.image(key, url);
  }
}

/** 一种茶「只放了茶叶」和「泡好了」两张图的名字 */
export function teaTexture(tea: string, brewed: boolean): string {
  const base = tea === 'chrysanthemum' ? 'tea_chrys' : `tea_${tea}`;
  return brewed ? base : `${base}_dry`;
}
