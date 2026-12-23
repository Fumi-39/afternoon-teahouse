// 小铺里给茶亭买的东西摆在哪里（第二章，docs/rules.md 12.11）：蓝印花布帘、陶瓮插芦花、檐下风灯、埠头长凳、棉罩子。
// 老店的在 shopDecor.ts
import type Phaser from 'phaser';
import type { DayLayout } from './dayLayout';
import type { PavilionArt } from './pavilion';

export interface PavilionDecor {
  /** 檐下的风灯，傍晚由 DuskFx 点亮 */
  lamps: Phaser.GameObjects.Image[];
  /** 跟着天气一起染的（交给 RiverStage） */
  shadeable: Phaser.GameObjects.Image[];
}

/** 画一次，之后不用管。has：这一样现在用着吗（买了、没收起来）。空壳：一样都不摆 */
export function placePavilionDecor(_scene: Phaser.Scene, _L: DayLayout, _art: PavilionArt, _has: (id: string) => boolean): PavilionDecor {
  return { lamps: [], shadeable: [] };
}
