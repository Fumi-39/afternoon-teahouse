// 第二章后四天河上新添的东西都归这里管：雾里的喊话（FogCall）、船伯和他的船（GuestBoat），还有把天气的颜色分给各处。
// DayScene 只叫三处：事件（handle）、每帧（sync）、新来的客人从哪里走进来（routeOf）。
// 规矩和 PavilionFx 一样：只用 sync 的毫秒推进，不能点，构造时把东西建好，类里不留全局的东西
import type Phaser from 'phaser';
import type { CustomerKind, DayEvent, DayPlan, DayState } from '../../game/rules/types';
import type { AzhouView } from './AzhouView';
import type { BoatCards } from './BoatCards';
import type { BoatView } from './BoatView';
import type { CounterView } from './CounterView';
import type { CustomerView } from './CustomerView';
import type { DayLayout } from './dayLayout';
import { FogCall } from './FogCall';
import { GuestBoat } from './GuestBoat';
import type { PavilionFx } from './PavilionFx';
import type { PorterLoad } from './PorterLoad';
import type { Stroll } from './stroll';

/** 要用到的别的零件，DayScene 建好以后传进来 */
export interface RiverParts {
  boats: BoatView;
  azhou: AzhouView | null;
  cards: BoatCards;
  fx: PavilionFx;
  /** 在场的客人，键是客人的编号；随时在变，每次用都现查 */
  views: ReadonlyMap<number, CustomerView>;
  counter: CounterView;
  porters: PorterLoad;
  /** 跟着天气一起染的：柜台那张大图；圆凳和茶桌；茶亭的装修（placePavilionDecor 给的 shadeable） */
  furniture: {
    counter: Phaser.GameObjects.Image;
    seats: readonly Phaser.GameObjects.Image[];
    decor: readonly Phaser.GameObjects.Image[];
  };
}

export class RiverStage {
  private readonly fog: FogCall;
  private readonly guest: GuestBoat;

  /** 空壳：颜色还没分给 parts 里的各处 */
  constructor(scene: Phaser.Scene, L: DayLayout, _plan: DayPlan, _parts: RiverParts) {
    this.fog = new FogCall(scene, L);
    this.guest = new GuestBoat(scene, L);
  }

  /** 规则发生的事（在 BoatView、AzhouView 的 handle 之后叫） */
  handle(e: DayEvent): void {
    if (e.type === 'boatRevealed') this.fog.call(e.card, e.items);
  }

  /** 每帧，在 PavilionFx、AzhouView 的 sync 之后。ranMs：这一帧营业时间走了多少，暂停是 0 */
  sync(ranMs: number, st: DayState): void {
    this.guest.sync(ranMs, st.guestBoat ?? null);
    this.fog.sync(ranMs);
  }

  /** 这位客人走哪条路进来、出去；undefined：照旧走右边的檐下。空壳：都照旧 */
  routeOf(_kind: CustomerKind, _seat: number | null): Stroll | undefined {
    return undefined;
  }

  /** 给浏览器测试看暂停时动没动：会动的东西现在的位置、透明度，排成一串数 */
  debugState(): number[] {
    return [];
  }
}
