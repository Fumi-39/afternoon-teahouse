// 试玩版在第二章地图上多出来的两样（只有试玩版有，见 src/env.ts 的 isTrial）：顶上正中「四样升级：带上 / 不带」，右上角试玩第几版。
import type Phaser from 'phaser';

/** 画在地图最上面。onChange：换了「带上 / 不带」以后，地图要重画（小铺按钮上的「新」字会变）。空壳：什么都不画 */
export function trialBar(_scene: Phaser.Scene, _onChange: () => void): void {}
