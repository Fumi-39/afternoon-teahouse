// 雾里的船家喊要什么（第二章大雾那天，docs/rules.md 12.10）：船牌上方一个小框，前面画着那条船的小旗。
// 喊的话在 data/ch2/lines.ts 的 FOG_CALLS。规矩和 PavilionFx 一样：只用 sync 的毫秒推进，不能点，构造时把东西建好
import type Phaser from 'phaser';
import type { ItemId } from '../../game/rules/types';
import type { DayLayout } from './dayLayout';

export class FogCall {
  /** 空壳：什么都不画 */
  constructor(_scene: Phaser.Scene, _L: DayLayout) {}

  /** 第 card 块牌写出来了：那条船的船家喊一声要什么 */
  call(_card: number, _items: readonly ItemId[]): void {}

  /** 正喊着：阿舟和他用的是同一块地方，要等他喊完再开口 */
  isOn(): boolean {
    return false;
  }

  /** 每帧。ranMs：这一帧营业时间走了多少，暂停是 0 */
  sync(_ranMs: number): void {}
}
