// 船伯自己的船（第二章第 8 天，docs/rules.md 12.12）：不挂牌，划到埠头，他上岸来喝茶，空船停在那里等他。
// 船在哪里、船上有没有人只看规则的状态（state.guestBoat），自己不计时。规矩和 PavilionFx 一样：只用 sync 的毫秒推进，不能点，构造时把东西建好
import type Phaser from 'phaser';
import type { GuestBoatState } from '../../game/rules/types';
import type { DayLayout } from './dayLayout';

export class GuestBoat {
  /** 空壳：什么都不画 */
  constructor(_scene: Phaser.Scene, _L: DayLayout) {}

  /** 每帧。ranMs：这一帧营业时间走了多少，暂停是 0；g：规则里他的船，还没来是 null */
  sync(_ranMs: number, _g: GuestBoatState | null): void {}

  /** 天气给船染的颜色；null 不染 */
  setShade(_color: number | null): void {}
}
