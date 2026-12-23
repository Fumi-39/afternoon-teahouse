// 创建游戏，并让画面跟着屏幕大小、横竖方向、Safari 工具栏的伸缩变化
import Phaser from 'phaser';
import { DESIGN_H, computeGameWidth } from '../ui/layout';
import { TitleScene } from '../scenes/TitleScene';
import { DayScene } from '../scenes/day/DayScene';
import { StoryScene } from '../scenes/StoryScene';
import { MapScene } from '../scenes/map/MapScene';
import { TrialScene } from '../scenes/trial/TrialScene';
import { initServices } from './services';
import { isDebug, isTrial } from '../env';

export function startGame(): Phaser.Game {
  // 存档、声音先准备好（声音要等第一次点屏幕才响，见 audioSystem）
  initServices();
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
    // 只接画布上的点击。Phaser 默认连整个窗口的点击也收，点在「请横过来」「放到手机桌面」这些网页层上，
    // 会点到压在下面的游戏按钮（比如横着点「知道了」顺带开了门）（Astra 审查 D7 第 2 条）。
    // 这个游戏只点不拖，手指从画布上按下、滑出去再松开，松开照样算在画布上，不会丢
    input: { windowEvents: false },
    // 声音不用 Phaser 的，用自己的 audioSystem（指定 48kHz、iPhone 解锁、营业曲 A/C 轮流接）
    audio: { noAudio: true },
    banner: false,
    // 第二章的试玩版没有标题画面，从试玩页进来（docs/ch2_design.md 第 13 节）
    scene: isTrial ? [TrialScene, MapScene, DayScene, StoryScene] : [TitleScene, MapScene, DayScene, StoryScene],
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
  // ?debug=1 时把游戏挂到 window 上，方便自动测试读状态（正式版没有）
  if (isDebug) (window as unknown as { __game: Phaser.Game }).__game = game;
  // iPhone 转屏后，窗口尺寸有时要等一会儿才更新
  window.addEventListener('orientationchange', () => window.setTimeout(fit, 350));

  return game;
}
