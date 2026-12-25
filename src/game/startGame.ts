// 创建游戏，并让画面跟着屏幕大小、横竖方向、Safari 工具栏的伸缩变化
import Phaser from 'phaser';
import { DESIGN_H, canvasFits, computeGameWidth, hostRect } from '../ui/layout';
import { TitleScene } from '../scenes/TitleScene';
import { DayScene } from '../scenes/day/DayScene';
import { StoryScene } from '../scenes/StoryScene';
import { MapScene } from '../scenes/map/MapScene';
import { ChapterGateScene } from '../scenes/ChapterGate';
import { initServices } from './services';
import { isDebug } from '../env';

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
    scene: [TitleScene, MapScene, ChapterGateScene, DayScene, StoryScene],
  });

  const fits = () => canvasFits(hostRect(), game.canvas.getBoundingClientRect(), game.scale.width);
  const hostSize = () => `${hostRect().width}×${hostRect().height}`;
  /** 这个尺寸试过三遍还是铺不好：别再试了，不然每秒都要重排一次 */
  let gaveUp = '';
  const fit = () => {
    // 转屏时引擎会算错一回：先按旧的尺寸定画布多大，定完再量，按新的尺寸居中，画布就缩在中间；
    // 它还以为量过了，自己不会再来。所以算完当场看一眼，没铺满就再算
    for (let i = 0; i < 3; i++) {
      // 先让 Phaser 重新量一次容器大小，否则高度变了、宽度没变时会按旧尺寸缩放（Astra 审查第 1 条）
      game.scale.getParentBounds();
      const w = computeGameWidth();
      // setGameSize 自己会刷新，不用再 refresh 一次
      if (w !== game.scale.width) game.scale.setGameSize(w, DESIGN_H);
      else game.scale.refresh();
      if (fits()) {
        gaveUp = '';
        return;
      }
    }
    gaveUp = hostSize();
  };
  window.addEventListener('resize', fit);
  const mend = () => {
    if (!fits() && hostSize() !== gaveUp) fit();
  };
  // 引擎每半秒自己也量一次容器，会在通知来之前、之后插进来算错：它算完也看一眼
  game.scale.on(Phaser.Scale.Events.RESIZE, () => window.setTimeout(mend, 0));
  // 保险：屏幕变了却没有通知的，一秒以内补上
  window.setInterval(mend, 1000);
  // ?debug=1 时把游戏挂到 window 上，方便自动测试读状态（正式版没有）
  if (isDebug) (window as unknown as { __game: Phaser.Game }).__game = game;
  // iPhone 转屏后，窗口尺寸有时要等一会儿才更新
  window.addEventListener('orientationchange', () => window.setTimeout(fit, 350));

  return game;
}
