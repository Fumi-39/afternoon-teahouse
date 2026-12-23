// 第二章试玩版的入口（只有试玩版有，见 src/env.ts 的 isTrial）：加载画面还盖着的时候把图等齐（imageGate.ts），
// 图到了就进第二章。没有标题画面，也没有自己的页面：挑哪一天、设置都在第二章的地图上，试玩专用的两样见 trialBar.ts。
import Phaser from 'phaser';
import { CHAPTERS } from '../../data/chapters';
import { STORIES } from '../../data/stories';
import { enterChapter2 } from '../../game/enterChapter';
import { warmStoryImages } from '../../game/images';
import { hasSeen } from '../../game/services';
import { markBooted } from '../../ui/boot';
import { imageGate } from '../imageGate';

export class TrialScene extends Phaser.Scene {
  constructor() {
    super('Trial');
  }

  create(): void {
    // 一进去就放开头的剧情：插图不在第一次下载的清单里，趁等图的时候先下，进去就不用再等
    const { opening } = CHAPTERS[2];
    if (opening && !hasSeen(opening)) warmStoryImages(STORIES[opening].pages.map((p) => p.image));
    imageGate(this, () => {
      markBooted();
      enterChapter2(this);
    });
  }
}
