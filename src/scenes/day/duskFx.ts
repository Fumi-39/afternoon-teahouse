// 第二章第 8 天的傍晚：天一点点暗下来，对岸的窗、红灯笼、河上的船灯、檐下的风灯一盏盏亮。
// 天黑到几成、什么颜色在 duskPlan.ts；规矩看 PavilionFx.ts 开头那几条
import type Phaser from 'phaser';
import type { DayPlan } from '../../game/rules/types';
import type { BoatPose } from './BoatView';
import type { DayLayout } from './dayLayout';
import type { PavilionArt } from './pavilion';
import { NO_SHADE, type Shade, type SkyFx } from './skyFx';

export class DuskFx implements SkyFx {
  /** lamps：檐下的风灯（买了、挂着才有，placePavilionDecor 给的），天暗了点亮。空壳：天不暗 */
  constructor(_scene: Phaser.Scene, _L: DayLayout, _art: PavilionArt, _plan: DayPlan, _lamps: readonly Phaser.GameObjects.Image[]) {}

  sync(_ranMs: number, _boats: readonly BoatPose[]): void {}

  shade(): Shade {
    return NO_SHADE;
  }

  debugState(): number[] {
    return [];
  }

  finish(): void {}
}
