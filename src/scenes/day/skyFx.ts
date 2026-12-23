// 第二章后四天的天气（data/ch2/pavilionDays.ts 的 PAVILION_WEATHER）：大雾、斜阳、雨后；傍晚另放在 duskFx.ts。由 PavilionFx 建好、每帧叫。
// 规矩看 PavilionFx.ts 开头那几条
import type Phaser from 'phaser';
import type { Weather } from '../../data/ch2/pavilionDays';
import type { BoatPose } from './BoatView';
import type { DayLayout } from './dayLayout';
import type { PavilionArt } from './pavilion';

/** 天气要给各处染的颜色（setTint 用）；null 不染 */
export interface Shade {
  /** 河上的船 */
  boats: number | null;
  /** 客人、阿舟、地上的担子 */
  people: number | null;
  /** 柜台和柜台上的炉子、茶罐；做好的吃的不染，不然凉没凉看不出来 */
  counter: number | null;
  /** 茶桌、圆凳、装修 */
  wood: number | null;
}

export const NO_SHADE: Shade = { boats: null, people: null, counter: null, wood: null };

export interface SkyFx {
  /** 开门以后每帧。ranMs：这一帧营业时间走了多少；boats：河上的船现在在哪里（雾团、船灯跟着走） */
  sync(ranMs: number, boats: readonly BoatPose[]): void;
  /** 现在该染什么颜色；没变就还给同一个对象，好比较 */
  shade(): Shade;
  /** 给浏览器测试看暂停时动没动 */
  debugState(): number[];
  /** 只有傍晚有：马上赶到天全黑（船伯的船出来时的保险） */
  finish?(): void;
}

/** 这种天气有没有要演的；没有是 null。空壳：都没有 */
export function skyFx(_scene: Phaser.Scene, _L: DayLayout, _art: PavilionArt, _weather: Weather): SkyFx | null {
  return null;
}
