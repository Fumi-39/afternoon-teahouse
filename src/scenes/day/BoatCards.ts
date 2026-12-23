// 船牌（第二章「挑船」，docs/rules.md 12.4）：左下角一直摆着一个两层的小木架，船来了，上下两层各立一块牌，写着两条船各要什么。
// 牌、接下以后变成的提篮、木架、小旗都是贴图（tools/ch2_art.py 的 boat_card、boat_card_basket、card_rack、flag_a / b）。
// 一块牌上：左上角小旗（和船上的一样）、要的东西、底下一条水线——小船（就是河上那条船的图，缩小了）沿着线从右划到埠头的木桩边；
// 靠岸以后线往回缩，是还剩多久。
// 哪一样装上了、谁接了、谁走了跟着事件走（DayScene 收到事件时调用）；水线每帧照规则的状态画（sync），暂停时自己就停了。
// 大雾那天有一块牌挂出来是空的（12.10）：船家喊了，牌翻过来，要的几样才写上。
// 装满和「船走了」常常是同一刻的事：每块牌自己记着还有什么没演完（busyUntil），演完才收走；要收走的牌马上就不能点了。
import Phaser from 'phaser';
import type { BoatState, ItemId } from '../../game/rules/types';
import { itemTexture } from '../../game/images';
import { COLOR, text } from '../../ui/widgets';
import type { DayLayout } from './dayLayout';

/** 层次：在柜台（30）、桌子（20）前面，比飞过去的东西（60）、提示条（80）低 */
const DEPTH = 46;
/** 木架立在柜台靠里那一边：在柜台面（30）前面，在茶盘（39）、茶罐和水壶（40）后面，水壶的提梁挡在它的脚前面 */
const RACK_DEPTH = 38.5;
/** 能点的范围比画出来的多多少：左、右、最上面、最下面（两块牌中间的缝对半分） */
const PAD = { left: 40, right: 6, top: 12, bottom: 10 };
/** 第一条船红色三角旗、第二条蓝色方旗：形状也不一样，不只靠颜色 */
const FLAG_TEX = ['flag_a', 'flag_b'];
/**
 * 水线上的小船：河上那两张图先缩好的小图（tools/ch2_art.py 的 MINI_BOAT），照原样画。直接拿大图缩到四分之一，边上会一格一格的。
 * x、y：船身正中、吃水线在图里的哪里（和 BoatView.ts 的 BOATS 一样）
 */
const MINI = [
  { key: 'boat_mini_a', x: 165.2 / 355, y: 99.4 / 124 },
  { key: 'boat_mini_b', x: 163.4 / 348, y: 97.2 / 121 },
];
/** 小图是大图的几分之几；船头、船尾（连橹）从船身正中往外露多少 */
const MINI_K = 0.25;
const MINI_BOW = 129 * MINI_K;
const MINI_STERN = 165 * MINI_K;
/** 水线左头的木桩（dock_mark，从埠头上抠下来的）画多宽 */
const DOCK_W = 23;
/** 牌的贴图多大（连描边）。提篮的图篮身一样大、贴着图的下沿，上面多出来的是提梁，所以都按下沿对齐，换图时纸面不动 */
const CARD_TEX = { w: 300, h: 108 };
/** 木架的贴图多大；左上角在（牌的左边，第一块牌的上沿 − RACK_UP），两块层板的上沿正好托着两块牌的下沿 */
const RACK_TEX = { w: 290, h: 252 };
const RACK_UP = 12;
const WATER = 0x4f9a9a;
const HURRY = 0xd2602f;
/** 靠岸后剩不到这么多：快走了，水线轻轻闪 */
const HURRY_AT = 1 / 3;
/** 装满以后「满」字印停多久再收走 */
const FULL_HOLD_MS = 750;
/** 空着的牌上那一小片雾：多宽多高、多浓、左右轻轻飘多远 */
const FOG = { w: 236, h: 66, alpha: 0.85, drift: 7 };
/** 空牌写出来：整块牌翻一下；要的几样从左到右一样一样冒出来，第一样什么时候开始、隔多久、各冒多久 */
const FLIP_MS = 260;
const POP = { from: 170, gap: 110, ms: 200 };

type Rect = { x: number; y: number; w: number; h: number };

/** 一块牌 */
class Card {
  readonly root: Phaser.GameObjects.Container;
  /** 雾里还没写出来时是空的 */
  private items: ItemId[] = [];
  /** 从这个时刻以后才能收走（东西还在飞、「满」字印还没看清） */
  busyUntil = 0;
  private readonly scene: Phaser.Scene;
  private readonly frame: Phaser.GameObjects.Image;
  private readonly glow: Phaser.GameObjects.Graphics;
  private readonly line: Phaser.GameObjects.Graphics;
  private readonly mini: Phaser.GameObjects.Image;
  private readonly flag: Phaser.GameObjects.Image;
  private readonly icons: Phaser.GameObjects.Image[] = [];
  private readonly badges: Phaser.GameObjects.Container[] = [];
  private readonly checks: Phaser.GameObjects.Text[] = [];
  private readonly done: boolean[] = [];
  private pulsing: Phaser.Tweens.Tween[] = [];
  private pulseItem: ItemId | null = null;
  private held = false;
  /** 已经在翻下去收走了：迟到的「落到牌上」「盖印」不再动它（卡顿很久时会挤在同一帧） */
  private going = false;
  /** 还空着：正中的问号和一小片雾，写出来以后就没有了 */
  private blank: { mark: Phaser.GameObjects.Text; fog: Phaser.GameObjects.Image | null; age: number } | null = null;
  /** 正翻过来写上：翻了多久；没在翻是 null */
  private opening: number | null = null;

  constructor(scene: Phaser.Scene, readonly r: Rect, readonly index: number, items: ItemId[], hidden = false) {
    this.scene = scene;
    this.root = scene.add.container(r.x + r.w / 2, r.y + r.h / 2).setDepth(DEPTH);
    this.glow = scene.add.graphics().setVisible(false);
    // 牌的影子淡淡地落在木架和柜台上
    const shade = scene.add.graphics().fillStyle(0x2a1a0e, 0.2).fillRoundedRect(-r.w / 2 + 3, -r.h / 2 + 5, r.w, r.h, 16);
    this.frame = scene.add.image(0, r.h / 2, 'boat_card').setOrigin(0.5, 1).setScale(r.w / CARD_TEX.w, r.h / CARD_TEX.h);
    this.line = scene.add.graphics();
    // 水线画在哪里看 drawLine；木桩不动，小船每帧挪
    const dock = scene.add.image(-r.w / 2 + 12, r.h / 2 - 10, 'dock_mark').setOrigin(0, 1);
    dock.setScale(DOCK_W / dock.width);
    const mini = MINI[index] ?? MINI[0];
    this.mini = scene.add.image(0, 0, mini.key).setOrigin(mini.x, mini.y);
    this.root.add([this.glow, shade, this.frame, this.line, dock, this.mini]);
    this.drawGlow();
    if (hidden) this.leaveBlank();
    else this.fill(items);
    this.flag = scene.add.image(-r.w / 2 + 27, -r.h / 2 + 31, FLAG_TEX[index] ?? FLAG_TEX[0]);
    this.flag.setScale(Math.min(29 / this.flag.width, 42 / this.flag.height));
    this.root.add(this.flag);
  }

  /** 要的东西画在牌上哪里：左边让出小旗的位置，底下让出水线 */
  private paper(): { left: number; right: number; y: number; h: number } {
    const { w, h } = this.r;
    return { left: -w / 2 + 38, right: w / 2 - 12, y: -h / 2 + 11 + (h - 50) / 2, h: h - 50 };
  }

  /** 雾里看不清要什么：纸上只有一个大问号，蒙着一小片雾 */
  private leaveBlank(): void {
    const { scene } = this;
    const { left, right, y } = this.paper();
    const x = (left + right) / 2;
    const fog = scene.textures.exists('fx_fog') ? scene.add.image(x, y, 'fx_fog').setDisplaySize(FOG.w, FOG.h).setAlpha(FOG.alpha) : null;
    const mark = text(scene, x, y, '？', 32, { bold: true, color: COLOR.dim }).setOrigin(0.5);
    if (fog) this.root.add(fog);
    this.root.add(mark);
    this.blank = { mark, fog, age: 0 };
  }

  /** 写上要的几样 */
  private fill(items: ItemId[]): void {
    const { scene } = this;
    this.items = [...items];
    const { left, right, y, h: boxH } = this.paper();
    const pitch = (right - left) / Math.max(3, items.length);
    const boxW = pitch - 4;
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
  }

  /** 船家喊了：牌翻过来，写上要的几样（翻、冒出来都在 tick 里推进）。这时就能装了，位置先算好 */
  reveal(items: ItemId[]): void {
    if (!this.blank) return;
    this.settle();
    this.fill(items);
    this.root.bringToTop(this.flag);
    this.opening = 0;
    this.showItems(0);
  }

  /** 每帧：空牌上的雾轻轻飘；牌翻过来、东西冒出来。要在 tween 之后叫（翻的时候高矮由这里说了算） */
  tick(ran: number): void {
    const b = this.blank;
    if (b) {
      b.age += ran;
      b.fog?.setX(b.mark.x + FOG.drift * Math.sin(b.age / 900));
    }
    if (this.opening === null || ran <= 0) return;
    const flipping = this.opening < FLIP_MS;
    this.opening += ran;
    const t = Math.min(1, this.opening / FLIP_MS);
    // 前一半翻过去（还是空的那一面），后一半翻过来
    if (b && t >= 0.5) {
      b.fog?.destroy();
      b.mark.destroy();
      this.blank = null;
    }
    if (flipping) this.root.scaleY = this.root.scaleX * Math.max(0.06, Math.abs(1 - 2 * t));
    this.showItems(this.opening);
    if (this.opening >= POP.from + POP.gap * (this.items.length - 1) + POP.ms) {
      this.opening = null;
      // 手上正拿着牌上要的东西：现在才开始跳
      this.applyPulse();
    }
  }

  /** 翻开以后过了 age：每一样冒出来多少 */
  private showItems(age: number): void {
    this.icons.forEach((icon, i) => {
      const t = Math.max(0, Math.min(1, (age - POP.from - POP.gap * i) / POP.ms));
      const k = t < 1 ? t * (1 + 0.6 * (1 - t)) : 1;
      icon.setVisible(t > 0).setScale((icon.getData('base') as number) * k);
      this.badges[i]?.setVisible(t > 0).setScale(k);
    });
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

  /** 接下了：木牌换成提篮（同一个缩放、按下沿对齐，纸面和上面的东西都不动；提梁往上多出来一截） */
  toBasket(): void {
    this.frame.setTexture('boat_card_basket');
  }

  /** 第 slot 样装上了：ms 毫秒以后落到牌上，打勾、整块牌往下一沉再弹回来 */
  load(slot: number, ms: number): void {
    this.done[slot] = true;
    this.busyUntil = Math.max(this.busyUntil, this.scene.time.now + ms + 260);
    this.applyPulse();
    this.scene.time.delayedCall(ms, () => {
      if (!this.root.active || this.going) return;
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
      if (!this.root.active || this.going) return;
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
      this.going = true;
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
    // 还没冒完：图多大由 showItems 管，冒完了再跳
    if (this.opening !== null) return;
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
    const y = h / 2 - 16;
    // 左头是埠头的木桩（12～35），小船靠在它右边
    const from = -w / 2 + 34;
    const x1 = w / 2 - 16;
    const dockX = from + MINI_BOW;
    if (b.phase === 'coming') {
      const t = b.approachMs > 0 ? Math.max(0, Math.min(1, b.approachLeftMs / b.approachMs)) : 0;
      g.lineStyle(4, WATER, 0.75).lineBetween(from, y, x1, y);
      this.mini.setPosition(dockX + (x1 - MINI_STERN - dockX) * t, y + Math.sin(now / 260) * 1.2);
      return;
    }
    // 靠岸了：线变粗，往埠头这边缩；一直等着的船（轻松模式、教学）不缩
    const f = b.waits || b.dockMs <= 0 ? 1 : Math.max(0, Math.min(1, b.dockLeftMs / b.dockMs));
    const hurry = !b.waits && f < HURRY_AT;
    const barX = dockX + MINI_STERN + 6;
    g.fillStyle(COLOR.inkN, 0.16).fillRoundedRect(barX, y - 6, x1 - barX, 10, 5);
    const len = (x1 - barX) * f;
    if (len > 2) {
      g.fillStyle(hurry ? HURRY : WATER, hurry ? 0.68 + 0.32 * Math.sin(now / 130) : 1);
      g.fillRoundedRect(barX, y - 6, Math.max(10, len), 10, 5);
    }
    this.mini.setPosition(dockX, y + Math.sin(now / 420) * 1.2);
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
  private held: number | null = null;

  constructor(scene: Phaser.Scene, L: DayLayout) {
    this.scene = scene;
    this.L = L;
    this.addRack();
  }

  /** 小木架：一开门就摆在那里，一直都在，不跟着船来去（牌立在层板上，提篮坐在层板上，都不悬空） */
  private addRack(): void {
    const slots = this.L.pavilion?.cards ?? [];
    if (slots.length === 0) return;
    const { x, y, w } = slots[0];
    const low = slots[slots.length - 1];
    const top = y - RACK_UP;
    // 高度跟着下面那块牌的下沿走：它在贴图上是第 236 行（图高 − 16）
    const scaleY = (low.y + low.h - top) / (RACK_TEX.h - 16);
    const bottom = top + RACK_TEX.h * scaleY;
    // 两只脚下面的影子
    const shade = this.scene.add.graphics().setDepth(RACK_DEPTH - 0.1).fillStyle(0x2a1a0e, 0.2);
    for (const px of [x + 10, x + w - 10]) shade.fillEllipse(px + 3, bottom - 1, 40, 9);
    this.scene.add.image(x, top, 'card_rack').setOrigin(0, 0).setScale(w / RACK_TEX.w, scaleY).setDepth(RACK_DEPTH);
  }

  /**
   * 挂出这一趟的牌。只有一块时放在下面那一块的位置（离手近）。
   * hidden：雾里还没写出来的是第几块，那一块的 cards 是空的
   */
  show(cards: ItemId[][], hidden?: number): void {
    const slots = this.L.pavilion?.cards ?? [];
    if (slots.length === 0) return;
    this.clear();
    this.held = null;
    this.cards = cards.map((items, i) => {
      const slot = slots[cards.length === 1 ? slots.length - 1 : i] ?? slots[slots.length - 1];
      const c = new Card(this.scene, slot, i, items, i === hidden);
      c.appear(i * 90);
      return c;
    });
  }

  /** 雾里那块牌写出来了：翻过来，要的几样冒出来 */
  reveal(card: number, items: ItemId[]): void {
    this.cards[card]?.reveal(items);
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
    c.leave(() => this.leaving.delete(c));
  }

  /** 拿起 / 放下船牌 */
  setHeld(card: number | null): void {
    this.held = card;
    this.cards.forEach((c, i) => c?.setHeld(i === card));
  }

  pulse(item: ItemId | null): void {
    for (const c of this.cards) c?.pulse(item);
  }

  /**
   * 每帧：照规则的状态画水线。收走途中的牌不再动（停在最后的样子）。
   * ranMs：这一帧营业时间走了多少，暂停是 0（空牌翻过来照它推进，不用 tween：暂停时要停住）
   */
  sync(boat: BoatState | null, ranMs = 0): void {
    if (!boat) return;
    for (const c of this.cards) {
      c?.tick(ranMs);
      c?.drawLine(boat, this.scene.time.now);
    }
  }
}
