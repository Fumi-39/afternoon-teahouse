// 进第二章：没看过开头的先放开头剧情（放完回到第二章的地图），看过了直接去地图。
// 从别处去第二章不直接叫它，都去 'Gate' 那个场景（scenes/ChapterGate.ts）：图等齐了由它来叫
import type Phaser from 'phaser';
import { CHAPTERS } from '../data/chapters';
import { hasSeen } from './services';

/** 第二章的图要先等齐。没看过开头就放，已经打过几天的存档也一样 */
export function enterChapter2(scene: Phaser.Scene): void {
  const { id, opening } = CHAPTERS[2];
  if (opening && !hasSeen(opening)) scene.scene.start('Story', { story: opening });
  else scene.scene.start('Map', { chapter: id });
}
