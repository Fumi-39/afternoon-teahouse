// 进第二章以前，把第一章、第二章的图都等齐。这时加载画面（index.html 的 #boot）还盖着，进度、「再试一次」都用它的。
import type Phaser from 'phaser';
import frontUrl from '../assets/loading/front.webp';
import { CH2_IMAGES, IMAGES, queueCh2Images, queueImages } from '../game/images';
import { bootAlive, bootArt, setBootProgress, showBootError } from '../ui/boot';

/** 进到这里时加载画面走到 95%（src/main.ts），剩下的一小段给载入图片用 */
const BOOT_FROM = 0.95;
const BOOT_TO = 0.99;

/** 在场景的 create 里叫一次：图都在就马上叫 onReady，不在就载齐了再叫（载入途中场景关了就不叫了） */
export function imageGate(scene: Phaser.Scene, onReady: () => void): void {
  // 背景和加载画面是同一张图，它已经下载好了就直接拿来用
  if (!scene.textures.exists('front')) {
    const img = bootArt();
    if (img) scene.textures.addImage('front', img);
  }
  /** 还没载进来的图 */
  const missing = () => [...Object.keys(IMAGES), ...Object.keys(CH2_IMAGES)].filter((key) => !scene.textures.exists(key));

  const onProgress = (value: number) => {
    // 有图到了就不算卡住（加载画面 15 秒没动静会说「网络有点慢」）
    bootAlive();
    setBootProgress(BOOT_FROM + (BOOT_TO - BOOT_FROM) * value);
  };
  const onLoaded = () => {
    // 背景图没有也能用（只是没有背景），别的缺一张都不行：少了图，营业画面上会出现黑块
    if (missing().length > 0) showBootError('有几张图没下载下来，请检查一下网络', load);
    else onReady();
  };
  const load = () => {
    if (missing().length === 0) {
      onReady();
      return;
    }
    queueImages(scene);
    queueCh2Images(scene);
    if (!scene.textures.exists('front')) scene.load.image('front', frontUrl);
    scene.load.once('complete', onLoaded);
    scene.load.start();
  };

  scene.load.on('progress', onProgress);
  scene.events.once('shutdown', () => {
    scene.load.off('progress', onProgress);
    scene.load.off('complete', onLoaded);
  });
  load();
}
