// 第二章后四天河上新添的东西都归这里管：雾里的喊话（FogCall）、船伯和他的船（GuestBoat），还有把天气的颜色分给各处。
// DayScene 只叫三处：事件（handle）、每帧（sync）、新来的客人从哪里走进来（routeOf）。
// 规矩和 PavilionFx 一样：只用 sync 的毫秒推进，不能点，构造时把东西建好，类里不留全局的东西
import type Phaser from 'phaser';
import type { CustomerKind, DayEvent, DayPlan, DayState, GuestBoatState } from '../../game/rules/types';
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
import { NO_SHADE, type Shade } from './skyFx';
import { boatmanRoute, type Stroll } from './stroll';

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

function tint(img: Phaser.GameObjects.Image, color: number | null): void {
  if (color === null) img.clearTint();
  else img.setTint(color);
}

export class RiverStage {
  private readonly L: DayLayout;
  private readonly parts: RiverParts;
  private readonly fog: FogCall;
  private readonly guest: GuestBoat;
  /** 坐自己的船来的是哪种客人；这一天没有就是 undefined */
  private readonly sailor: CustomerKind | undefined;
  /** 现在分出去的颜色；已经染过的客人（后来进门的要补染） */
  private shade: Shade = NO_SHADE;
  private readonly dyed = new Set<number>();

  constructor(scene: Phaser.Scene, L: DayLayout, plan: DayPlan, parts: RiverParts) {
    this.L = L;
    this.parts = parts;
    this.fog = new FogCall(scene, L);
    this.guest = new GuestBoat(scene, L);
    this.sailor = plan.customers.find((c) => c.byBoat)?.kind;
    parts.boats.join({ talking: () => this.fog.isOn(), pose: () => this.guest.pose() });
  }

  /** 规则发生的事（在 BoatView、AzhouView 的 handle 之后叫） */
  handle(e: DayEvent): void {
    if (e.type === 'boatRevealed') this.fog.call(e.card, e.items);
    else if (e.type === 'boatAccepted') this.fog.accepted(e.card);
    // 刚喊完就装满了：钱数、连击正好写在同一块地方，话先收起来
    else if (e.type === 'boatPaid') this.fog.hush();
    else if (e.type === 'guestBoatComing') this.parts.fx.finish();
  }

  /** 每帧，在 PavilionFx、AzhouView 的 sync 之后。ranMs：这一帧营业时间走了多少，暂停是 0 */
  sync(ranMs: number, st: DayState): void {
    this.guest.sync(ranMs, this.guestBoat(st));
    this.fog.sync(ranMs);
    this.dye();
  }

  /** 这位客人走哪条路进来、出去；undefined：照旧走右边的檐下 */
  routeOf(kind: CustomerKind, seat: number | null): Stroll | undefined {
    return seat !== null && kind === this.sailor ? boatmanRoute(this.L, seat) : undefined;
  }

  /** 给浏览器测试看暂停时动没动：会动的东西现在的位置，排成一串数 */
  debugState(): number[] {
    return [...this.fog.debugState(), ...this.guest.debugState()];
  }

  /** 规则里他一上岸就不在船上了；画面上他喝完走回埠头，人从街上没了，就又回到船里，等到打烊 */
  private guestBoat(st: DayState): GuestBoatState | null {
    const g = st.guestBoat ?? null;
    return g && { ...g, aboard: g.aboard || !st.customers.some((c) => c.kind === this.sailor) };
  }

  /** 天气的颜色变了就分给各处；气泡、船牌、纸牌、字、做好的吃的都不染 */
  private dye(): void {
    const { boats, azhou, fx, views, counter, porters, furniture } = this.parts;
    const now = fx.shade();
    const changed = now !== this.shade;
    this.shade = now;
    for (const [id, v] of views) {
      if (!changed && this.dyed.has(id)) continue;
      this.dyed.add(id);
      v.setShade(now.people, now.boats);
    }
    if (!changed) return;
    boats.setShade(now.boats);
    this.guest.setShade(now.boats);
    azhou?.setShade(now.people, now.boats);
    porters.setShade(now.people);
    counter.setShade(now.counter);
    tint(furniture.counter, now.counter);
    for (const img of [...furniture.seats, ...furniture.decor]) tint(img, now.wood);
  }
}
