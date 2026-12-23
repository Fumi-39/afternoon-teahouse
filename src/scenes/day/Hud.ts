// 营业时屏幕上方：左上一块纸牌（第几天、赚了多少钱、三颗星和各自的目标），右上「暂停」印章和「还有几位客人」。
import Phaser from 'phaser';
import type { DayPlan } from '../../game/rules/types';
import { services } from '../../game/services';
import { COLOR, button, paper, paperInset, text } from '../../ui/widgets';
import type { DayLayout } from './dayLayout';

/** 左上纸牌四边（红线）的缩放：小纸牌用细一点的边，里面放得下更多 */
const HUD_CAP = 0.6;
/** 字离纸边多远（躲开红线） */
const PAD = paperInset(HUD_CAP);
/** 三行的位置（离纸牌上边）：第几天和钱数、星星、星星下面的目标 */
const ROW1 = PAD + 26;
const ROW_STARS = ROW1 + 54;
const ROW_TARGETS = ROW_STARS + 23;
/** 左上纸牌的高度：最下面一行字（14pt，字框约 40 高）再留出红线的位置 */
export const HUD_H = ROW_TARGETS + 40 + PAD;

export class Hud {
  private readonly scene: Phaser.Scene;
  private readonly plan: DayPlan;
  private readonly money: Phaser.GameObjects.Text;
  private readonly coin: Phaser.GameObjects.Image;
  private readonly stars: Phaser.GameObjects.Image[] = [];
  private readonly remaining: Phaser.GameObjects.Text;
  readonly pauseBtn: Phaser.GameObjects.Container;
  private shown = 0;
  private moneyMaxW = 100;
  private lit = 0;

  /** label：第几天（不写是「第 N 天」；第二章写章内的第几天，不写内部编号） */
  constructor(scene: Phaser.Scene, L: DayLayout, plan: DayPlan, onPause: () => void, label = `第 ${plan.day} 天`) {
    this.scene = scene;
    this.plan = plan;
    const D = 70;
    const w = L.hudW;
    const h = HUD_H;
    paper(scene, w, h, HUD_CAP).setPosition(L.hudX + w / 2, L.hudY + h / 2).setDepth(D);
    const left = L.hudX + PAD + 8;
    const y1 = L.hudY + ROW1;
    const day = text(scene, left, y1, label, 18, { bold: true }).setOrigin(0, 0.5).setDepth(D);
    this.coin = scene.add.image(day.x + day.width + 28, y1, 'coin').setDisplaySize(40, 40).setDepth(D);
    this.money = text(scene, this.coin.x + 26, y1, '0', 22, { bold: true, color: COLOR.red }).setOrigin(0, 0.5).setDepth(D);
    this.moneyMaxW = L.hudX + w - PAD - 4 - this.money.x;
    // 三颗星：空心 / 实心两种图（形状不同，不只靠颜色），下面写目标
    plan.targets.forEach((target, i) => {
      const x = left + 30 + i * 88;
      const star = scene.add.image(x, L.hudY + ROW_STARS, 'star_empty').setDisplaySize(46, 43).setDepth(D);
      this.stars.push(star);
      text(scene, x, L.hudY + ROW_TARGETS, `${target}`, 14, { color: COLOR.dim }).setOrigin(0.5, 0).setDepth(D);
    });

    this.pauseBtn = button(scene, L.sealX, L.sealY, { kind: 'seal', label: '暂停', w: L.seal, h: L.seal, pt: 18, onTap: onPause });
    this.pauseBtn.setDepth(D);
    this.remaining = text(scene, L.sealX - L.seal / 2 - 14, L.sealY, '', 18, { bold: true, stroke: COLOR.cream, strokePx: 7 })
      .setOrigin(1, 0.5)
      .setDepth(D);
  }

  /** 金币飞到哪里 */
  coinPos(): { x: number; y: number } {
    return { x: this.coin.x, y: this.coin.y };
  }

  /** 钱加上去（金币落地时调用）：数字跳一下，到了目标就亮一颗星 */
  addMoney(n: number): void {
    this.shown += n;
    this.money.setText(`${this.shown}`);
    this.scene.tweens.killTweensOf(this.money);
    // 数字太长就缩小一点，不超出纸牌
    const base = Math.min(1, this.moneyMaxW / Math.max(1, this.money.width));
    this.money.setScale(base);
    this.scene.tweens.add({ targets: this.money, scale: base * 1.2, duration: 110, yoyo: true, ease: 'Quad.out' });
    this.scene.tweens.add({ targets: this.coin, angle: { from: -15, to: 0 }, duration: 260, ease: 'Back.out' });
    while (this.lit < 3 && this.shown >= this.plan.targets[this.lit]) {
      const star = this.stars[this.lit];
      star.setTexture('star_full').setDisplaySize(46, 43);
      const sx = star.scaleX;
      const sy = star.scaleY;
      this.scene.tweens.add({ targets: star, scaleX: sx * 1.6, scaleY: sy * 1.6, duration: 200, yoyo: true, ease: 'Back.out' });
      services.audio.playSfx('star', { rate: 1 + this.lit * 0.12 });
      this.lit++;
    }
  }

  /** 「还有 N 位客人」最宽的时候（两位数）左边在哪里：提示条不能盖过这里 */
  remainingLeft(): number {
    const probe = text(this.scene, 0, 0, '还有 10 位客人', 18, { bold: true, stroke: COLOR.cream, strokePx: 7 });
    const left = this.remaining.x - probe.width;
    probe.destroy();
    return left;
  }

  setRemaining(n: number): void {
    this.remaining.setText(n > 0 ? `还有 ${n} 位客人` : '快打烊啦');
  }
}
