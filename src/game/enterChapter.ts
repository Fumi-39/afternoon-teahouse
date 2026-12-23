// 从别处去第二章都走这一个门：没看过开头的先放开头剧情（放完回到第二章的地图），看过了直接去地图。
import type Phaser from 'phaser';
import { CHAPTERS } from '../data/chapters';
import { hasSeen } from './services';

/** 第二章的图要先等齐（scenes/imageGate.ts）。没看过开头就放，已经打过几天的存档也一样 */
export function enterChapter2(scene: Phaser.Scene): void {
  const { id, opening } = CHAPTERS[2];
  if (opening && !hasSeen(opening)) scene.scene.start('Story', { story: opening });
  else scene.scene.start('Map', { chapter: id });
}
