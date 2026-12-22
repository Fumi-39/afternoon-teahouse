// 船牌（第二章「挑船」，docs/rules.md 12.4）：左下角立着的木架，上下挂两块牌，写着两条船各要什么。
// 一块牌上：左上角小旗（和船上的一样）、要的东西、底下一条水线——小船沿着线从右划到埠头；靠岸以后线往回缩，是还剩多久。
// 哪一样装上了、谁接了、谁走了跟着事件走（DayScene 收到事件时调用）；水线每帧照规则的状态画（sync），暂停时自己就停了。
// 装满和「船走了」常常是同一刻的事：每块牌自己记着还有什么没演完（busyUntil），演完才收走；要收走的牌马上就不能点了。
import Phaser from 'phaser';
import type { BoatState, ItemId } from '../../game/rules/types';
import { itemTexture } from '../../game/images';
import { COLOR, text } from '../../ui/widgets';
import type { DayLayout } from './dayLayout';

/** 层次：在柜台（30）、桌子（20）前面，比飞过去的东西（60）、提示条（80）低；架子在牌后面 */
const DEPTH = 46;
/** 能点的范围比画出来的多多少：左、右、最上面、最下面（两块牌中间的缝对半分） */
const PAD = { left: 40, right: 6, top: 12, bottom: 10 };
/** 第一条船红色三角旗、第二条蓝色方旗：形状也不一样，不只靠颜色 */
const FLAG_TEX = ['flag_a', 'flag_b'];
const FLAG_COLOR = [0xd2402f, 0x2f6fb0];
const WOOD = 0x8a5a34;
const WOOD_LIGHT = 0xb98352;
const WICKER = 0xc28f4e;
const WICKER_DARK = 0x8f6128;
const WATER = 0x4f9a9a;
const HURRY = 0xd2602f;
/** 靠岸后剩不到这么多：快走了，水线轻轻闪 */
const HURRY_AT = 1 / 3;
/** 装满以后「满」字印停多久再收走 */
const FULL_HOLD_MS = 750;

type Rect = { x: number; y: number; w: number; h: number };

/** 一块牌 */
class Card {
  readonly root: Phaser.GameObjects.Container;
  readonly items: ItemId[];
  /** 从这个时刻以后才能收走（东西还在飞、「满」字印还没看清） */
  busyUntil = 0;
  basket = false;
  private readonly scene: Phaser.Scene;
  private readonly frame: Phaser.GameObjects.Graphics;
  private readonly glow: Phaser.GameObjects.Graphics;
  private readonly line: Phaser.GameObjects.Graphics;
  private readonly icons: Phaser.GameObjects.Image[] = [];
  private readonly badges: Phaser.GameObjects.Container[] = [];
  private readonly checks: Phaser.GameObjects.Text[] = [];
  private readonly done: boolean[] = [];
  private pulsing: Phaser.Tweens.Tween[] = [];
  private pulseItem: ItemId | null = null;
  private held = false;

  constructor(scene: Phaser.Scene, readonly r: Rect, readonly index: number, items: ItemId[]) {
    this.scene = scene;
    this.items = [...items];
    this.root = scene.add.container(r.x + r.w / 2, r.y + r.h / 2).setDepth(DEPTH);
    this.glow = scene.add.graphics().setVisible(false);
    this.frame = scene.add.graphics();
    this.line = scene.add.graphics();
    this.root.add([this.glow, this.frame, this.line]);
    this.drawGlow();
    this.drawFrame();

    // 要的东西：左边让出小旗的位置，剩下的平分
    const left = -r.w / 2 + 38;
    const right = r.w / 2 - 12;
    const pitch = (right - left) / Math.max(3, items.length);
    const boxW = pitch - 4;
    const boxH = r.h - 50;
    const y = -r.h / 2 + 11 + boxH / 2;
    const mid = (left + right) / 2;
    items.forEach((item, i) => {
      const x = mid + (i - (items.length - 1) / 2) * pitch;
      const img = scene.add.image(x, y, itemTexture(item));
      const s = Math.min(boxW / img.width, boxH / img.height);
      img.setScale(s).setData('base', s);
      this.icons.push(img);
      // 和客人气泡里的勾一样
      const check = text(scene, x + boxW / 2 - 16, y + 12, '✓', 22, { color: COLOR.red, bold: true, stroke: COLOR.cream, strokePx: 6 })
        .setOrigin(0.5)
        .setVisible(false);
      this.checks.push(check);
      this.done.push(false);
      this.root.add([img, check]);
      // 淋蜜的挂「蜜」字小圆牌（和气泡、出餐台上一样）
      if (item === 'lotusHoney' || item === 'osmanthusHoney') {
        const g = scene.add.graphics();
        g.fillStyle(0xf6d27a, 1).fillCircle(0, 0, 17).lineStyle(3, 0x8a4a12, 1).strokeCircle(0, 0, 17);
        const badge = scene.add.container(x - boxW / 2 + 12, y - boxH / 2 + 12, [g, text(scene, 0, 0, '蜜', 13, { bold: true, color: '#7a3c0e' }).setOrigin(0.5)]);
        this.badges[i] = badge;
        this.root.add(badge);
      }
    });
    this.addFlag(-r.w / 2 + 27, -r.h / 2 + 31);
  }

  private addFlag(x: number, y: number): void {
    const key = FLAG_TEX[this.index] ?? FLAG_TEX[0];
    if (this.scene.textures.exists(key)) {
      const img = this.scene.add.image(x, y, key);
      img.setScale(Math.min(29 / img.width, 42 / img.height));
      this.root.add(img);
      return;
    }
    const g = this.scene.add.graphics();
    g.lineStyle(4, COLOR.inkN, 1).lineBetween(x - 11, y - 20, x - 11, y + 20);
    this.flagShape(g, x - 9, y - 19, 24, 20);
    this.root.add(g);
  }

  /** 旗面：a 三角、b 方（x、y 是左上角） */
  private flagShape(g: Phaser.GameObjects.Graphics, x: number, y: number, w: number, h: number): void {
    g.fillStyle(FLAG_COLOR[this.index] ?? FLAG_COLOR[0], 1);
    if (this.index === 0) g.fillTriangle(x, y, x, y + h, x + w, y + h / 2);
    else g.fillRect(x, y, w * 0.9, h * 0.85);
  }

  /** 牌：木框、宣纸面。接下以后变成提篮：藤编的边、上面一道提梁 */
  private drawFrame(): void {
    const g = this.frame.clear();
    const { w, h } = this.r;
    const x = -w / 2;
    const y = -h / 2;
    if (this.basket) {
      // 提梁：从篮子两头往上弯
      const arc = (width: number, color: number) => {
        g.lineStyle(width, color, 1);
        g.beginPath();
        for (let k = 0; k <= 24; k++) {
          const a = Math.PI + (Math.PI * k) / 24;
          const px = Math.cos(a) * (w / 2 - 34);
          const py = y + 6 + Math.sin(a) * 34;
          if (k === 0) g.moveTo(px, py);
          else g.lineTo(px, py);
        }
        g.strokePath();
      };
      arc(13, WICKER_DARK);
      arc(7, WICKER);
    }
    g.fillStyle(0x2a1a0e, 0.22).fillRoundedRect(x + 3, y + 5, w, h, 14);
    g.fillStyle(this.basket ? WICKER : WOOD, 1).fillRoundedRect(x, y, w, h, 14);
    if (this.basket) {
      // 藤条：一道一道斜着压过去
      g.lineStyle(3, WICKER_DARK, 0.85);
      for (let px = x + 14; px < x + w - 18; px += 13) {
        g.lineBetween(px, y + 9, px + 7, y + 1);
        g.lineBetween(px, y + h - 1, px + 7, y + h - 9);
      }
      for (let py = y + 16; py < y + h - 20; py += 13) {
        g.lineBetween(x + 1, py + 7, x + 9, py);
        g.lineBetween(x + w - 9, py + 7, x + w - 1, py);
      }
    } else {
      g.lineStyle(2, WOOD_LIGHT, 0.9).strokeRoundedRect(x + 3, y + 3, w - 6, h - 6, 11);
    }
    g.lineStyle(3, COLOR.inkN, 0.9).strokeRoundedRect(x, y, w, h, 14);
    g.fillStyle(COLOR.creamN, 1).fillRoundedRect(x + 9, y + 9, w - 18, h - 18, 7);
    g.lineStyle(2, COLOR.inkN, 0.35).strokeRoundedRect(x + 9, y + 9, w - 18, h - 18, 7);
  }

  /** 拿起来时外面一圈亮边（两层：外面淡、里面实） */
  private drawGlow(): void {
    const { w, h } = this.r;
    this.glow.lineStyle(20, 0xffd978, 0.45).strokeRoundedRect(-w / 2 - 5, -h / 2 - 5, w + 10, h + 10, 18);
    this.glow.lineStyle(9, 0xffe9a8, 1).strokeRoundedRect(-w / 2 - 3, -h / 2 - 3, w + 6, h + 6, 16);
  }

  /** 牌上第 slot 样在画面里的位置（东西飞到这里） */
  slotPos(slot: number): { x: number; y: number } {
    const icon = this.icons[slot];
    return { x: this.r.x + this.r.w / 2 + (icon?.x ?? 0), y: this.r.y + this.r.h / 2 + (icon?.y ?? 0) };
  }

  slotScale(slot: number): number {
    return (this.icons[slot]?.getData('base') as number | undefined) ?? 0.5;
  }

  // ---------------- 动作 ----------------

  /** 挂出来：从下往上翻开 */
  appear(delay: number): void {
    const y = this.root.y;
    this.root.setY(y + 34).setAlpha(0).setScale(1, 0.25);
    this.scene.tweens.add({ targets: this.root, y, alpha: 1, scaleY: 1, delay, duration: 280, ease: 'Back.out' });
  }

  /** 出场、晃动、弹跳没演完就来了新的动作：先摆正 */
  private settle(): void {
    this.scene.tweens.killTweensOf(this.root);
    this.root.setPosition(this.r.x + this.r.w / 2, this.r.y + this.r.h / 2).setAlpha(1).setScale(this.restScale()).setAngle(0);
  }

  private restScale(): number {
    return this.held ? 1.04 : 1;
  }

  setHeld(on: boolean): void {
    if (this.held === on) return;
    this.held = on;
    this.settle();
    this.scene.tweens.killTweensOf(this.glow);
    this.glow.setVisible(on).setAlpha(1);
    if (on) this.scene.tweens.add({ targets: this.glow, alpha: 0.55, duration: 520, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    this.root.setScale(on ? 0.97 : 1.05);
    this.scene.tweens.add({ targets: this.root, scale: this.restScale(), duration: 160, ease: 'Back.out' });
  }

  /** 不要这个、凉了：左右晃 */
  shake(): void {
    this.settle();
    const x = this.root.x;
    this.scene.tweens.addCounter({
      from: 0,
      to: 1,
      duration: 380,
      onUpdate: (tw) => {
        const v = tw.getValue() ?? 0;
        if (this.root.active) this.root.x = x + Math.sin(v * Math.PI * 6) * 11 * (1 - v);
      },
    });
  }

  toBasket(): void {
    this.basket = true;
    this.drawFrame();
  }

  /** 第 slot 样装上了：ms 毫秒以后落到牌上，打勾、整块牌往下一沉再弹回来 */
  load(slot: number, ms: number): void {
    this.done[slot] = true;
    this.busyUntil = Math.max(this.busyUntil, this.scene.time.now + ms + 260);
    this.applyPulse();
    this.scene.time.delayedCall(ms, () => {
      if (!this.root.active) return;
      this.icons[slot]?.setAlpha(0.35);
      this.badges[slot]?.setAlpha(0.35);
      const check = this.checks[slot];
      check?.setVisible(true).setScale(0.2);
      if (check) this.scene.tweens.add({ targets: check, scale: 1, duration: 260, ease: 'Back.out' });
      this.settle();
      const y = this.root.y;
      const k = this.restScale();
      this.root.setY(y + 9).setScale(k * 1.05, k * 0.93);
      this.scene.tweens.add({ targets: this.root, y, scaleX: k, scaleY: k, duration: 300, ease: 'Back.out', easeParams: [3] });
    });
  }

  /** 装满了：最后一样落下以后，盖一个「满」字印 */
  stampFull(ms: number): void {
    this.busyUntil = Math.max(this.busyUntil, this.scene.time.now + ms + FULL_HOLD_MS);
    this.scene.time.delayedCall(ms, () => {
      if (!this.root.active) return;
      const g = this.scene.add.graphics();
      g.fillStyle(COLOR.redN, 0.94).fillRoundedRect(-36, -36, 72, 72, 12);
      g.lineStyle(4, COLOR.creamN, 0.95).strokeRoundedRect(-29, -29, 58, 58, 8);
      const t = text(this.scene, 0, 0, '满', 23, { bold: true, color: COLOR.cream }).setOrigin(0.5);
      const stamp = this.scene.add.container(16, -8, [g, t]).setAngle(-10).setScale(1.9).setAlpha(0);
      this.root.add(stamp);
      this.scene.tweens.add({ targets: stamp, scale: 1, alpha: 1, duration: 200, ease: 'Quad.in' });
    });
  }

  /** 翻下去收走（还有没演完的就等它演完） */
  leave(onGone: () => void): void {
    this.setHeld(false);
    this.pulse(null);
    const wait = Math.max(0, this.busyUntil - this.scene.time.now);
    this.scene.time.delayedCall(wait, () => {
      if (!this.root.active) return;
      this.settle();
      this.scene.tweens.add({
        targets: this.root, y: this.root.y + 46, scaleY: 0.1, alpha: 0, duration: 240, ease: 'Quad.in',
        onComplete: () => {
          this.destroy();
          onGone();
        },
      });
    });
  }

  /** 手上拿着 item：牌上还缺的那几样一跳一跳（和客人的气泡一样） */
  pulse(item: ItemId | null): void {
    this.pulseItem = item;
    this.applyPulse();
  }

  private applyPulse(): void {
    for (const tw of this.pulsing) tw.stop();
    this.pulsing = [];
    this.icons.forEach((icon, i) => {
      if (!icon.active) return;
      const base = icon.getData('base') as number;
      icon.setScale(base);
      if (this.pulseItem === null || this.items[i] !== this.pulseItem || this.done[i]) return;
      this.pulsing.push(this.scene.tweens.add({ targets: icon, scale: base * 1.18, duration: 420, yoyo: true, repeat: -1, ease: 'Sine.inOut' }));
    });
  }

  // ---------------- 水线（每帧） ----------------

  drawLine(b: BoatState, now: number): void {
    const g = this.line.clear();
    const { w, h } = this.r;
    const y = h / 2 - 20;
    const x0 = -w / 2 + 22;
    const x1 = w / 2 - 22;
    // 左头是埠头：一小截石阶
    g.fillStyle(0xa8977c, 1).fillRect(x0 - 7, y - 9, 13, 14);
    g.fillStyle(0x857558, 1).fillRect(x0 - 7, y + 1, 13, 4);
    const from = x0 + 12;
    if (b.phase === 'coming') {
      const t = b.approachMs > 0 ? Math.max(0, Math.min(1, b.approachLeftMs / b.approachMs)) : 0;
      g.lineStyle(4, WATER, 0.75).lineBetween(from, y + 4, x1, y + 4);
      this.boatMark(g, from + 16 + (x1 - from - 34) * t, y + Math.sin(now / 260) * 1.2);
      return;
    }
    // 靠岸了：线变粗，往埠头这边缩；一直等着的船（轻松模式、教学）不缩
    const f = b.waits || b.dockMs <= 0 ? 1 : Math.max(0, Math.min(1, b.dockLeftMs / b.dockMs));
    const hurry = !b.waits && f < HURRY_AT;
    const barX = from + 34;
    g.fillStyle(COLOR.inkN, 0.16).fillRoundedRect(barX, y - 3, x1 - barX, 10, 5);
    const len = (x1 - barX) * f;
    if (len > 2) {
      g.fillStyle(hurry ? HURRY : WATER, hurry ? 0.68 + 0.32 * Math.sin(now / 130) : 1);
      g.fillRoundedRect(barX, y - 3, Math.max(10, len), 10, 5);
    }
    this.boatMark(g, from + 14, y + Math.sin(now / 420) * 1.2);
  }

  /** 水线上的小船（x 是船中间，y 是吃水的地方），插着同样的旗 */
  private boatMark(g: Phaser.GameObjects.Graphics, x: number, y: number): void {
    g.fillStyle(0x6b4022, 1);
    g.fillPoints([new Phaser.Geom.Point(x - 17, y - 5), new Phaser.Geom.Point(x + 17, y - 5), new Phaser.Geom.Point(x + 11, y + 6), new Phaser.Geom.Point(x - 11, y + 6)], true);
    // 桅杆矮一点：旗不碰到上面那一排图（姜枣茶的碗底最低）
    g.lineStyle(2.5, COLOR.inkN, 1).lineBetween(x, y - 5, x, y - 19);
    this.flagShape(g, x + 1, y - 19, 14, 11);
  }

  destroy(): void {
    for (const tw of this.pulsing) tw.stop();
    this.pulsing = [];
    this.scene.tweens.killTweensOf([this.root, this.glow, ...this.icons, ...this.checks]);
    this.root.destroy();
  }
}

export class BoatCards {
  private readonly scene: Phaser.Scene;
  private readonly L: DayLayout;
  /** 能点的牌：下标就是规则里的第几块；收走了的是 null */
  private cards: (Card | null)[] = [];
  /** 正在收走、还看得见的 */
  private readonly leaving = new Set<Card>();
  private readonly stand: Phaser.GameObjects.Graphics;
  private held: number | null = null;

  constructor(scene: Phaser.Scene, L: DayLayout) {
    this.scene = scene;
    this.L = L;
    this.stand = scene.add.graphics().setDepth(DEPTH - 0.5);
  }

  /** 挂出这一趟的牌。只有一块时放在下面那一块的位置（离手近） */
  show(cards: ItemId[][]): void {
    const slots = this.L.pavilion?.cards ?? [];
    if (slots.length === 0) return;
    this.clear();
    this.held = null;
    this.cards = cards.map((items, i) => {
      const slot = slots[cards.length === 1 ? slots.length - 1 : i] ?? slots[slots.length - 1];
      const c = new Card(this.scene, slot, i, items);
      c.appear(i * 90);
      return c;
    });
    this.drawStand();
  }

  /** 牌挂在一副木架上：两根立柱站在柜台上，从最上面那块牌一直到柜台面（牌不会悬空） */
  private drawStand(): void {
    const g = this.stand.clear();
    const slots = this.L.pavilion?.cards ?? [];
    const shown = [...this.cards.filter((c): c is Card => c !== null), ...this.leaving];
    if (shown.length === 0 || slots.length === 0) return;
    const top = Math.min(...shown.map((c) => c.r.y)) - 12;
    const low = slots[slots.length - 1];
    const bottom = low.y + low.h + 14;
    for (const x of [low.x + 26, low.x + low.w - 26]) {
      g.fillStyle(WOOD, 1).fillRoundedRect(x - 7, top, 14, bottom - top, 4);
      g.lineStyle(2, COLOR.inkN, 0.8).strokeRoundedRect(x - 7, top, 14, bottom - top, 4);
      g.fillStyle(0x2a1a0e, 0.2).fillEllipse(x + 3, bottom + 1, 34, 8);
    }
  }

  /** 点在哪块牌上（整块都算，包括盖在柜台上的那一截）；没有就是 null */
  cardAt(x: number, y: number): number | null {
    const live = this.cards.map((c, i) => ({ c, i })).filter((v): v is { c: Card; i: number } => v.c !== null).sort((a, b) => a.c.r.y - b.c.r.y);
    for (let k = 0; k < live.length; k++) {
      const { r } = live[k].c;
      const above = live[k - 1]?.c.r;
      const below = live[k + 1]?.c.r;
      const top = above ? (above.y + above.h + r.y) / 2 : r.y - PAD.top;
      const bottom = below ? (r.y + r.h + below.y) / 2 : r.y + r.h + PAD.bottom;
      if (x >= r.x - PAD.left && x <= r.x + r.w + PAD.right && y >= top && y < bottom) return live[k].i;
    }
    return null;
  }

  /** 点在一块正在收走、还看得见的牌上（范围和 cardAt 一样）：这一下不算，免得点到牌底下的茶罐、水壶 */
  leavingAt(x: number, y: number): boolean {
    return [...this.leaving].some(({ r }) => x >= r.x - PAD.left && x <= r.x + r.w + PAD.right && y >= r.y - PAD.top && y < r.y + r.h + PAD.bottom);
  }

  /** 牌的上沿正中（小手从上往下指这里）；没有这块牌是 null */
  topOf(card: number): { x: number; y: number } | null {
    const r = this.cards[card]?.r;
    return r ? { x: r.x + r.w / 2, y: r.y } : null;
  }

  /** 东西飞到牌上第几样：位置和画多大（落下来正好叠在图上，不跳） */
  slotAt(card: number, slot: number): { x: number; y: number; scale: number } | null {
    const c = this.cards[card];
    return c ? { ...c.slotPos(slot), scale: c.slotScale(slot) } : null;
  }

  /** 接下了这一块：变成提篮，另一块翻下去收走 */
  accept(card: number): void {
    this.cards.forEach((c, i) => {
      if (!c) return;
      if (i === card) c.toBasket();
      else this.retire(i);
    });
  }

  load(card: number, slot: number, ms: number): void {
    this.cards[card]?.load(slot, ms);
  }

  full(card: number, ms: number): void {
    this.cards[card]?.stampFull(ms);
  }

  shake(card: number): void {
    this.cards[card]?.shake();
  }

  /** 这一趟走了：剩下的牌都收走 */
  clear(): void {
    this.cards.forEach((_, i) => this.retire(i));
  }

  private retire(i: number): void {
    const c = this.cards[i];
    if (!c) return;
    this.cards[i] = null;
    if (this.held === i) this.held = null;
    this.leaving.add(c);
    c.leave(() => {
      this.leaving.delete(c);
      this.drawStand();
    });
  }

  /** 拿起 / 放下船牌 */
  setHeld(card: number | null): void {
    this.held = card;
    this.cards.forEach((c, i) => c?.setHeld(i === card));
  }

  pulse(item: ItemId | null): void {
    for (const c of this.cards) c?.pulse(item);
  }

  /** 每帧：照规则的状态画水线。收走途中的牌不再动（停在最后的样子） */
  sync(boat: BoatState | null): void {
    if (!boat) return;
    for (const c of this.cards) c?.drawLine(boat, this.scene.time.now);
  }
}
