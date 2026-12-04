// 入口：先把引导页准备好（不依赖游戏引擎，网慢时也能马上看到），再去下载并启动游戏

import { setupGuides } from './ui/guides';
import { pwa } from './systems/pwa/register';

setupGuides();

void pwa.register();
pwa.onUpdateAvailable(() => {
  // ② 先不做界面；④ 起在标题画面显示「有新版本，点一下更新」
});

import('./game/startGame')
  .then((m) => m.startGame())
  .catch(() => {
    const boot = document.getElementById('boot');
    if (boot) boot.textContent = '没加载出来，请检查一下网络，再重新打开';
  });
