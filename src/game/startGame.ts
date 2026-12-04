// 创建游戏，并让画面跟着屏幕大小、横竖方向、Safari 工具栏的伸缩变化
import Phaser from 'phaser';
import { DESIGN_H, computeGameWidth } from '../ui/layout';
import { ComingSoonScene } from '../scenes/ComingSoonScene';

export function startGame(): Phaser.Game {
  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent: 'game',
    backgroundColor: '#3b2618',
    scale: {
      mode: Phaser.Scale.FIT,
      autoCenter: Phaser.Scale.CENTER_BOTH,
      width: computeGameWidth(),
      height: DESIGN_H,
    },
    render: { antialias: true },
    // ② 还没有声音；声音底层（48kHz 等）在卡 C3 里做
    audio: { noAudio: true },
    banner: false,
    scene: [ComingSoonScene],
  });

  const fit = () => {
    // 先让 Phaser 重新量一次容器大小，否则高度变了、宽度没变时会按旧尺寸缩放（Astra 审查第 1 条）
    game.scale.getParentBounds();
    const w = computeGameWidth();
    // setGameSize 自己会刷新，不用再 refresh 一次
    if (w !== game.scale.width) game.scale.setGameSize(w, DESIGN_H);
    else game.scale.refresh();
  };
  window.addEventListener('resize', fit);
  // iPhone 转屏后，窗口尺寸有时要等一会儿才更新
  window.addEventListener('orientationchange', () => window.setTimeout(fit, 350));

  return game;
}
