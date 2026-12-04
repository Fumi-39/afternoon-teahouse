// 入口：先把引导页准备好（不依赖游戏引擎，网慢时也能马上看到），再去下载并启动游戏

import { setupGuides } from './ui/guides';
import { showBootError } from './ui/boot';
import { pwa } from './systems/pwa/register';

setupGuides();

void pwa.register();
pwa.onUpdateAvailable(() => {
  // ④ 起改成在标题画面显示「有新版本，点一下更新」。
  // 在那之前游戏里还没有进度可丢，有新版本就直接换上并刷新：
  // 这样旧版离线外壳把 samples/ 样张页错换成游戏首页时，刷新一次就能看到样张页（小克在 ③ 加）
  pwa.applyUpdate();
});

import('./game/startGame')
  .then((m) => m.startGame())
  .catch(() => showBootError('没加载出来，请检查一下网络'));
