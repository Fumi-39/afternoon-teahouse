// 雾里的船家喊要什么（第二章大雾那天，docs/rules.md 12.10）：船牌上方一个小框，前面画着那条船的小旗。
// 喊的话在 data/ch2/lines.ts 的 FOG_CALLS。规矩和 PavilionFx 一样：只用 sync 的毫秒推进，不能点，构造时把东西建好
import type Phaser from 'phaser';
import { fogCall } from '../../data/ch2/lines';
import type { ItemId } from '../../game/rules/types';
import { COLOR, text } from '../../ui/widgets';
import type { DayLayout } from './dayLayout';
import { HUD_H } from './Hud';
import { FOG_FLAG, fogShoutAt, SHOUT, talkArea } from './riverPlace';

/** 和船家、阿舟喊的话一样高 */
const DEPTH = 8.5;
/** 开口以前先占住地方：阿舟正说着的话要收起来，两个框不叠在一起 */
const CUE_MS = 150;
/** 喊多久；弹出来、淡掉各多久 */
const SAY_MS = 2600;
const POP_MS = 180;
const FADE_MS = 200;
/** 和船上、船牌上的旗一样：第 0 块红色三角旗，第 1 块蓝色方旗 */
const FLAG_TEX = ['flag_a', 'flag_b'];

export class FogCall {
  private readonly L: DayLayout;
  private readonly box: Phaser.GameObjects.Container;
  private readonly frame: Phaser.GameObjects.Graphics;
  private readonly flag: Phaser.GameObjects.Image;
  private readonly words: Phaser.GameObjects.Text;
  /** 是第几块牌的船家在喊 */
  private card = 0;
  /** 从叫他开口算起过了多久；没在喊是 null */
  private age: number | null = null;

  constructor(scene: Phaser.Scene, L: DayLayout) {
    this.L = L;
    this.frame = scene.add.graphics();
    this.flag = scene.add.image(0, 0, FLAG_TEX[0]).setOrigin(0, 0.5);
    this.words = text(scene, 0, 0, '', SHOUT.pt, { bold: true }).setOrigin(0, 0.5);
    this.box = scene.add.container(0, 0, [this.frame, this.flag, this.words]).setDepth(DEPTH).setVisible(false);
  }

  /** 第 card 块牌写出来了：那条船的船家喊一声要什么 */
  call(card: number, items: readonly ItemId[]): void {
    const say = fogCall(items);
    const P = this.L.pavilion;
    if (!say || !P) return;
    this.words.setText(say);
    this.flag.setTexture(FLAG_TEX[card] ?? FLAG_TEX[0]);
    this.flag.setScale(Math.min(FOG_FLAG.w / this.flag.width, FOG_FLAG.h / this.flag.height));
    const w = this.words.width + SHOUT.pad + FOG_FLAG.w + FOG_FLAG.gap;
    // 不画小尾巴：船还在雾里，往哪边指都会指到别人身上。是谁喊的，看前面那面旗
    this.frame.clear().fillStyle(COLOR.creamN, 0.96).lineStyle(2.5, COLOR.inkN, 0.55);
    this.frame.fillRoundedRect(-w / 2, -SHOUT.h / 2, w, SHOUT.h, 14).strokeRoundedRect(-w / 2, -SHOUT.h / 2, w, SHOUT.h, 14);
    this.flag.setX((SHOUT.pad - w) / 2);
    this.words.setX((SHOUT.pad - w) / 2 + FOG_FLAG.w + FOG_FLAG.gap);
    const at = fogShoutAt(w, P.cards[0], talkArea(this.L, HUD_H));
    this.box.setPosition(at.x, at.y).setVisible(false);
    this.card = card;
    this.age = 0;
  }

  /** 接了第 card 块牌：没接的那条船掉头走了，他还没喊完的话收起来（牌也正在收走） */
  accepted(card: number): void {
    if (card !== this.card) this.hush();
  }

  /** 不喊了：喊到一半的淡掉；还没露面的就不露面了 */
  hush(): void {
    if (this.age === null) return;
    if (this.age < CUE_MS + POP_MS) {
      this.age = null;
      this.box.setVisible(false);
    } else this.age = Math.max(this.age, CUE_MS + SAY_MS - FADE_MS);
  }

  /** 正喊着（马上要开口的也算）：阿舟用的是同一块地方，要等他喊完 */
  isOn(): boolean {
    return this.age !== null;
  }

  /** 每帧。ranMs：这一帧营业时间走了多少，暂停是 0 */
  sync(ranMs: number): void {
    if (this.age === null || ranMs <= 0) return;
    this.age += ranMs;
    const said = this.age - CUE_MS;
    if (said >= SAY_MS) {
      this.age = null;
      this.box.setVisible(false);
      return;
    }
    const up = Math.max(0, Math.min(1, said / POP_MS));
    // 弹出来：先大一点点再收回去，像喊了一声
    const k = 0.7 + 0.3 * up + 0.12 * Math.sin(up * Math.PI);
    this.box.setScale(k).setAlpha(Math.min(1, up * 2, (SAY_MS - said) / FADE_MS)).setVisible(said > 0);
  }

  /** 给浏览器测试看暂停时动没动：喊了多久、现在的透明度 */
  debugState(): number[] {
    return [this.age ?? 0, this.box.visible ? this.box.alpha : 0];
  }
}
