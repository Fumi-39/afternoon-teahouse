// 一位客人的样子：人（走路、等、不耐烦、开心、生气五种图）、头上的气泡（点单 + 5 个耐心小茶杯，或者说的话）、
// 上给他的茶（摆在他的茶桌上）。
// 位置和动作跟着规则里的状态走（每帧 update），所以暂停时人也停住；说话、气泡这些跟着事件走。
import Phaser from 'phaser';
import type { CustomerState, ItemId } from '../../game/rules/types';
import { CUPS } from '../../game/rules/daySim';
import { teaTexture } from '../../game/images';
import { pickLine, type LineSituation } from '../../data/lines';
import { COLOR, breakLines, slice9, text } from '../../ui/widgets';
import type { DayLayout } from './dayLayout';

/** 人物图的高度：站着的、坐着的（坐姿图 313 高，头顶在 306 左右） */
const BODY_H = 310;
const SIT_H = 306;
/** 气泡：宽、点单时的高、说话时的高 */
const BUB_W = 300;
const BUB_H_ORDER = 182;
const BUB_H_SPEECH = 150;
/** 气泡原图里小尾巴尖的位置（离左边、离底边） */
const TAIL_X = 52;
const TAIL_UP = 6;
/** 说一句话显示多久 */
const SPEECH_MS = 2300;
/** 在门外时人缩小到多少（远一点） */
const DOOR_SHRINK = 0.86;

type Pose = 'walk' | 'wait' | 'impatient' | 'happy' | 'angry';

export class CustomerView {
  readonly id: number;
  readonly kind: CustomerState['kind'];
  readonly seat: number;
  readonly root: Phaser.GameObjects.Container;
  private readonly scene: Phaser.Scene;
  private readonly L: DayLayout;
  private readonly body: Phaser.GameObjects.Image;
  private readonly bubble: Phaser.GameObjects.Container;
  /**
   * 气泡单独放一层（每帧跟着人走），层次比门板高：人走到门口被门板挡住时，说的话还看得到；
   * 层次比茶桌低（气泡在头顶上，碰不到茶桌）
   */
  private readonly bubbleLayer: Phaser.GameObjects.Container;
  private readonly icons: Phaser.GameObjects.Image[] = [];
  private readonly checks: Phaser.GameObjects.Text[] = [];
  private readonly cups: Phaser.GameObjects.Image[] = [];
  private speech?: Phaser.GameObjects.Text;
  private speechUntil = 0;
  private order: ItemId[] = [];
  /** 点单里每一样上过没有 */
  private servedFlags: boolean[] = [];
  private phase: CustomerState['phase'] = 'entering';
  private shownCups = CUPS;
  private dip = 0;
  private pose: Pose = 'walk';
  private leftAngry = false;
  private mode: 'none' | 'think' | 'order' | 'speech' = 'none';
  /** 气泡里正在说话（不耐烦时只盖住点单那一行，茶杯还看得到） */
  private speechInOrder = false;
  private readonly onTable: Phaser.GameObjects.Image[] = [];
  private pulseTweens: Phaser.Tweens.Tween[] = [];
  /** 玩家现在拿着的东西（气泡重画以后还要接着跳） */
  private pulseItem: ItemId | null = null;
  private shakeX = 0;
  /** 现在用的是坐姿图 */
  private seatedPose = false;
  /** 现在气泡有多宽（话长的时候会比 BUB_W 宽） */
  private bubW = BUB_W;
  private readonly breath: Phaser.Tweens.Tween;
  /** 这个座位空着时摆的小圆凳（人坐下时藏起来：坐姿图里自己带着凳子） */
  private readonly stool?: Phaser.GameObjects.Image;
  /** 进门的招呼说过了（走进门以后才说） */
  private greeted = false;
  /** 气泡在人的左边（往门口走、左边有地方的时候：右边是门和屏幕边，放不下） */
  private bubbleLeft = false;
  /** 现在气泡里说的那句话（换边时照原话重画） */
  private speechLine = '';

  constructor(scene: Phaser.Scene, L: DayLayout, c: { id: number; kind: CustomerState['kind']; seat: number }, stool?: Phaser.GameObjects.Image) {
    this.scene = scene;
    this.stool = stool;
    this.L = L;
    this.id = c.id;
    this.kind = c.kind;
    this.seat = c.seat;
    // 从门外（被右门板挡住的地方）走进来
    this.root = scene.add.container(L.door.outX, L.door.outY).setDepth(10 + c.seat * 0.1).setScale(L.ss * DOOR_SHRINK);
    this.body = scene.add.image(0, 0, `${c.kind}_walk`).setOrigin(0.5, 1);
    this.root.add(this.body);
    // 待着时轻轻地呼吸
    this.breath = scene.tweens.add({ targets: this.body, scaleY: 1.015, duration: 1500, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    // 气泡的原点就是小尾巴的尖：在头顶偏右一点
    this.bubble = scene.add.container(14, -BODY_H - 4);
    this.bubble.setVisible(false);
    this.bubbleLayer = scene.add.container(L.door.outX, L.door.outY).setDepth(16 + c.seat * 0.1).setScale(L.ss * DOOR_SHRINK);
    this.bubbleLayer.add(this.bubble);
  }

  // ---------------- 每帧：位置和动作 ----------------

  update(c: CustomerState, nowMs: number): void {
    const L = this.L;
    const seatX = L.seatX[this.seat];
    const p = c.phaseTotalMs > 0 ? 1 - c.phaseLeftMs / c.phaseTotalMs : 1;
    let x = seatX;
    let feet = L.feetY;
    let k = 1;
    let walking = false;
    if (c.phase === 'entering' || c.phase === 'leaving') {
      // 走的路：门外 → 门槛 → 座位（出门倒过来），一样快；门外那一段人稍微小一点、高一点（远一些）
      const pos = this.walkAt(c.phase === 'entering' ? p : 1 - p, seatX);
      x = pos.x;
      feet = pos.feet;
      k = pos.k;
      walking = true;
      // 走到门口、人钻到门板后面了就不说话了；气泡在右边、快碰到屏幕右边了也先收起来（第一张桌子的客人）；进了门再打招呼
      // （多留 80：收起的缩小动画要 0.16 秒，这段时间人还在往右走，Safari 里小哥走得快）
      const bubbleOut = !this.bubbleLeft && x + (this.bubbleReach() + 80) * L.ss * k > L.W - L.safe.right - 8;
      if (x > L.door.quietX || (c.phase === 'leaving' && bubbleOut)) {
        if (this.mode === 'speech' && !this.speechInOrder) this.endSpeech();
      } else if (c.phase === 'entering' && !this.greeted && x <= this.greetMaxX()) {
        this.greeted = true;
        this.say('enter');
      }
    }
    // 坐着：用坐姿图（连凳子），脚底落在凳脚那一排；生气站起来、走路：站着的图。跟着时间平滑地变
    const seated = !walking && c.phase !== 'angry';
    const wantDip = seated ? (L.seatFeetY - L.feetY) / L.ss : 0;
    this.dip += (wantDip - this.dip) * 0.25;
    // 坐下、站起来换图的那一帧，人的高低也一下子到位（不然图里的凳子会慢慢滑一下）
    if (seated !== this.seatedPose) this.dip = wantDip;
    const bob = walking ? -Math.abs(Math.sin(nowMs / 140)) * 7 * k : 0;
    this.root.setScale(L.ss * k);
    this.root.setPosition(x + this.shakeX, feet + this.dip * L.ss + bob);
    this.bubbleLayer.setPosition(this.root.x, this.root.y).setScale(this.root.scaleX);

    let pose: Pose;
    if (c.phase === 'entering') pose = 'walk';
    else if (c.phase === 'leaving') pose = this.leftAngry ? 'angry' : 'walk';
    else if (c.phase === 'happy') pose = 'happy';
    else if (c.phase === 'angry') pose = 'angry';
    else if (c.phase === 'waiting' && c.cups <= 2 && !c.tutorial) pose = 'impatient';
    else pose = 'wait';
    const tex = seated ? `${this.kind}_sit_${pose}` : `${this.kind}_${pose}`;
    if (pose !== this.pose || seated !== this.seatedPose) {
      this.pose = pose;
      this.seatedPose = seated;
      this.body.setTexture(tex);
      this.bubble.setY(-(seated ? SIT_H : BODY_H) - 4);
      this.stool?.setVisible(!seated);
    }
    // 进门时往左走（脸朝左），出门往右走；原图人是朝右的
    this.body.setFlipX(c.phase === 'entering');
    // 人都画全身：坐着时桌子底下看得到腿和凳子，生气站起来时看得到站着的腿（2026-12-11 Fumi 想看到下半身）

    this.phase = c.phase;
    // 说的话到时间了：换回点单
    if (this.speech && this.scene.time.now > this.speechUntil) this.endSpeech();
  }

  /**
   * 进门打招呼最早在哪里说：气泡（在人右边）整个在屏幕里才说，不被屏幕边切掉（多留 28：弹出来时会大一点点）。
   * 最晚走到座位上就说（座位上放得下点单气泡，就放得下这句话）。
   */
  private greetMaxX(): number {
    const L = this.L;
    const reach = (this.bubbleReach() + 28) * L.ss;
    return Math.max(L.seatX[this.seat], Math.min(L.door.quietX, L.W - L.safe.right - 8 - reach));
  }

  /** 气泡从人（小尾巴尖）往外伸多远（还没乘缩放）：说话的字会跟着人缩小放大，气泡也会变宽 */
  private bubbleReach(): number {
    const w = this.mode === 'none' ? Math.max(BUB_W, 6 * 2 * this.speechPt() + 48) : this.bubW;
    return w - TAIL_X + 14;
  }

  /**
   * 走路的位置：t 从 0（门外）到 1（座位）。路分两段：门外 → 门槛、门槛 → 座位，按路的长短分时间，
   * 所以整段一样快。k 是人的大小（门外 DOOR_SHRINK，进门以后 1）。
   */
  private walkAt(t: number, seatX: number): { x: number; feet: number; k: number } {
    const d = this.L.door;
    const a = Math.abs(d.outX - d.inX);
    const b = Math.abs(d.inX - seatX);
    const split = a / Math.max(1, a + b);
    if (t < split) {
      const u = t / Math.max(1e-6, split);
      return { x: d.outX + (d.inX - d.outX) * u, feet: d.outY + (this.L.feetY - d.outY) * u, k: DOOR_SHRINK + (1 - DOOR_SHRINK) * u };
    }
    const u = (t - split) / Math.max(1e-6, 1 - split);
    return { x: d.inX + (seatX - d.inX) * u, feet: this.L.feetY, k: 1 };
  }

  // ---------------- 事件 ----------------

  /** 坐下了，想一想点什么 */
  seated(): void {
    this.phase = 'ordering';
    if (this.mode === 'speech' && !this.speechInOrder) return; // 进门的话还没说完，说完再说
    this.showThink();
  }

  private showThink(): void {
    this.mode = 'think';
    this.buildBubble(BUB_H_SPEECH * 0.8);
    const t = text(this.scene, this.innerX(), this.innerY(BUB_H_SPEECH * 0.8), '……', 22, { bold: true }).setOrigin(0.5);
    this.bubble.add(t);
    this.popBubble();
  }

  /** 点单出来了（规则的 orderShown）：正在说进门的话，就先记下，说完再显示 */
  queueOrder(order: ItemId[]): void {
    this.order = [...order];
    this.servedFlags = order.map(() => false);
    this.phase = 'waiting';
    if (this.mode === 'speech' && !this.speechInOrder && this.speech) {
      // 进门的话还没说完：再说一小会儿就换成点单（点单出来，耐心就开始掉了，不能让它藏着）
      this.speechUntil = Math.min(this.speechUntil, this.scene.time.now + 250);
      return;
    }
    this.showOrder();
  }

  /**
   * 画出点单（上过的打勾）。
   * speechLine：等久了说的那句话，放在点单那一行的位置（茶杯照样看得到）；气泡跟着字的大小变高变宽，字不缩小。
   */
  private showOrder(speechLine?: string, pop = true): void {
    const order = this.order;
    const speech = speechLine
      ? text(this.scene, 0, 0, speechLine, this.speechPt(), { bold: true, lineSpacing: 2 }).setOrigin(0.5)
      : undefined;
    const rowH = Math.max(76, (speech?.height ?? 0) + 8);
    const h = BUB_H_ORDER + rowH - 76;
    this.buildBubble(h, Math.max(BUB_W, (speech?.width ?? 0) + 48));
    this.mode = 'order';
    this.speechInOrder = speech !== undefined;
    const cx = this.innerX();
    const top = -h + TAIL_UP;
    const iconY = top + 28 + rowH / 2;
    const gap = 96;
    order.forEach((item, i) => {
      const x = cx + (i - (order.length - 1) / 2) * gap;
      const img = this.scene.add.image(x, iconY, teaTexture(item, true));
      const s = Math.min(76 / img.width, 76 / img.height);
      img.setScale(s);
      img.setData('base', s);
      this.icons.push(img);
      // 上过了的打一个勾（不只靠颜色变淡）
      const check = text(this.scene, x + 26, iconY + 18, '✓', 22, { color: COLOR.red, bold: true, stroke: COLOR.cream, strokePx: 6 }).setOrigin(0.5);
      const done = this.servedFlags[i] === true;
      check.setVisible(done && !speech);
      img.setVisible(!speech);
      if (done) img.setAlpha(0.35);
      this.checks.push(check);
      this.bubble.add([img, check]);
    });
    const cupY = top + 28 + rowH + 28;
    for (let i = 0; i < CUPS; i++) {
      const x = cx + (i - (CUPS - 1) / 2) * 46;
      const cup = this.scene.add.image(x, cupY, 'cup_full').setDisplaySize(42, 40);
      this.cups.push(cup);
      this.bubble.add(cup);
    }
    if (speech) {
      speech.setPosition(cx, iconY);
      this.bubble.add(speech);
      this.speech = speech;
    }
    this.setCups(this.shownCups, false);
    if (pop) this.popBubble();
    if (!speech) this.applyPulse();
  }
  setCups(n: number, animate = true): void {
    const before = this.shownCups;
    this.shownCups = n;
    this.cups.forEach((cup, i) => {
      cup.setTexture(i < n ? 'cup_full' : 'cup_empty').setDisplaySize(42, 40);
    });
    // 掉了一个：那个茶杯抖一下
    if (animate && n < before && this.cups[n]) {
      this.scene.tweens.add({ targets: this.cups[n], angle: { from: -18, to: 0 }, duration: 380, ease: 'Back.out' });
    }
  }

  /** 上了一样东西（没上齐也会来） */
  served(item: ItemId): void {
    const i = this.order.findIndex((it, idx) => it === item && !this.servedFlags[idx]);
    if (i >= 0) {
      this.servedFlags[i] = true;
      if (!this.speechInOrder) {
        this.icons[i]?.setAlpha(0.35);
        this.checks[i]?.setVisible(true);
      }
    }
    // 茶摆到他的茶桌上
    const L = this.L;
    const n = this.onTable.length;
    const x = L.seatX[this.seat] + (n === 0 ? 30 : -50) * L.ss;
    const cup = this.scene.add.image(x, L.tableTop + 44 * L.ss, teaTexture(item, true)).setOrigin(0.5, 1).setDepth(25);
    cup.setScale(0.62 * L.ss);
    this.onTable.push(cup);
  }

  /** 桌上的茶的位置（上菜飞过去的终点） */
  tableSpot(): { x: number; y: number } {
    const L = this.L;
    const n = this.onTable.length;
    return { x: L.seatX[this.seat] + (n === 0 ? 30 : -50) * L.ss, y: L.tableTop + 10 * L.ss };
  }

  /** 头顶（金币从这里飞出去） */
  headPos(): { x: number; y: number } {
    return { x: this.root.x, y: this.root.y - (BODY_H * 0.8) * this.L.ss };
  }

  impatient(): void {
    this.say('impatient');
  }

  happy(): void {
    this.clearPulse();
    this.say('happy');
  }

  angry(): void {
    this.clearPulse();
    this.leftAngry = true;
    this.say('angry');
  }

  leave(angry: boolean): void {
    this.leftAngry = angry;
    // 往门口走：左边有地方（不碰到左上角的纸牌），气泡就换到人的左边（右边是门和屏幕边，放不下）；
    // 第一张桌子离纸牌太近，留在右边，走到快碰到屏幕右边时收起来（update 里）。正在说的话（生气那句）照原话换过去
    const L = this.L;
    this.bubbleLeft = this.root.x - this.bubbleReach() * this.root.scaleX > L.hudX + L.hudW + 8;
    // 要走的客人的气泡放到别人的气泡下面：从邻座头上经过时，不挡住邻座的点单和茶杯（还是在门板上面）
    this.bubbleLayer.setDepth(15.5 + this.seat * 0.01);
    if (!angry) this.say('bye');
    else if (this.bubbleLeft && this.mode === 'speech' && this.speech && !this.speechInOrder) this.showSpeech(this.speechLine, false);
    // 桌上的茶慢慢收走
    for (const cup of this.onTable) {
      this.scene.tweens.add({ targets: cup, alpha: 0, duration: 600, delay: 400, onComplete: () => cup.destroy() });
    }
    this.onTable.length = 0;
  }

  /** 点错了：摇摇头 */
  shake(): void {
    this.scene.tweens.addCounter({
      from: 0,
      to: 1,
      duration: 420,
      onUpdate: (tw) => {
        const v = tw.getValue() ?? 0;
        this.shakeX = Math.sin(v * Math.PI * 6) * 10 * (1 - v);
      },
      onComplete: () => {
        this.shakeX = 0;
      },
    });
  }

  /** 玩家拿着 item：气泡里对应的图一跳一跳的（null：停） */
  pulse(item: ItemId | null): void {
    this.pulseItem = item;
    this.clearPulse();
    this.applyPulse();
  }

  private applyPulse(): void {
    const item = this.pulseItem;
    if (!item || this.mode !== 'order' || this.phase !== 'waiting') return;
    this.order.forEach((it, i) => {
      const icon = this.icons[i];
      if (it !== item || !icon || this.servedFlags[i]) return;
      const base = (icon.getData('base') as number) ?? 1;
      this.pulseTweens.push(
        this.scene.tweens.add({ targets: icon, scale: base * 1.22, duration: 420, yoyo: true, repeat: -1, ease: 'Sine.inOut' }),
      );
    });
  }

  private clearPulse(): void {
    for (const tw of this.pulseTweens) tw.stop();
    this.pulseTweens = [];
    this.icons.forEach((icon) => {
      if (icon.active) icon.setScale((icon.getData('base') as number) ?? 1);
    });
  }

  destroy(): void {
    this.stool?.setVisible(true);
    this.clearPulse();
    // 一直循环的动画要停掉（不然会一直作用在已经拿掉的图上）
    this.breath.remove();
    this.scene.tweens.killTweensOf(this.bubble);
    this.bubbleLayer.destroy();
    for (const cup of this.onTable) cup.destroy();
    this.root.destroy();
  }

  // ---------------- 气泡 ----------------

  /** 说一句话（随机挑，不和上一次一样） */
  say(situation: LineSituation): void {
    const line = breakLines(pickLine(this.kind, situation), 2);
    if (situation === 'impatient' && this.mode === 'order') {
      // 不耐烦：只换掉点单那一行，茶杯照样看得到
      this.showOrder(line, false);
    } else {
      this.showSpeech(line, true);
    }
    this.speechUntil = this.scene.time.now + SPEECH_MS;
  }

  /** 气泡里说一句话：先量字有多大，再按它做气泡（字不缩小）。pop：弹出来（换边重画时不弹） */
  private showSpeech(line: string, pop: boolean): void {
    this.mode = 'speech';
    this.speechInOrder = false;
    this.speechLine = line;
    const speech = text(this.scene, 0, 0, line, this.speechPt(), { bold: true, lineSpacing: 4 }).setOrigin(0.5);
    const h = Math.max(BUB_H_SPEECH, speech.height + 64);
    this.buildBubble(h, Math.max(BUB_W, speech.width + 48));
    speech.setPosition(this.innerX(), this.innerY(h));
    this.bubble.add(speech);
    this.speech = speech;
    if (pop) this.popBubble();
  }

  /** 说话的字号：客人整个人缩小了多少，字就放大多少（从桌面打开时屏幕上还是 17pt） */
  private speechPt(): number {
    return 17 / Math.min(1, this.L.ss);
  }
  /** 话说完了：还在等就回到点单（点单还没出来就先「想一想」）；开心、生气、要走了就收起气泡 */
  private endSpeech(): void {
    this.speech = undefined;
    if (this.speechInOrder) {
      // 等久了的话说完了：回到原来大小的点单气泡
      this.showOrder(undefined, false);
      return;
    }
    if (this.phase === 'happy' || this.phase === 'angry' || this.phase === 'leaving') this.hideBubble();
    else if (this.order.length > 0) this.showOrder();
    else if (this.phase === 'ordering' || this.phase === 'waiting') this.showThink();
    else this.hideBubble();
  }

  private hideBubble(): void {
    this.mode = 'none';
    this.scene.tweens.killTweensOf(this.bubble);
    this.scene.tweens.add({
      targets: this.bubble, scale: 0.6, alpha: 0, duration: 160, ease: 'Quad.in',
      onComplete: () => this.bubble.setVisible(false),
    });
  }

  private buildBubble(h: number, w = BUB_W): void {
    this.clearPulse();
    this.bubble.removeAll(true);
    this.speech = undefined;
    this.icons.length = 0;
    this.checks.length = 0;
    this.cups.length = 0;
    this.bubW = w;
    // 小尾巴尖在原点：背景中心往右上挪。气泡在人左边时用小尾巴在右下的那张（bubble_r：只翻了底下一条，
    // 左上角的阳光高光还在左上角），背景中心往左上挪
    const side = this.bubbleLeft ? -1 : 1;
    const bg = this.bubbleLeft
      ? slice9(this.scene, 'bubble_r', w, h, 40, 80, 36, 48, 1)
      : slice9(this.scene, 'bubble', w, h, 80, 40, 36, 48, 1);
    bg.setPosition(side * (w / 2 - TAIL_X), -h / 2 + TAIL_UP);
    this.bubble.setX(side * 14);
    this.bubble.add(bg);
  }

  private popBubble(): void {
    this.scene.tweens.killTweensOf(this.bubble);
    this.bubble.setVisible(true).setAlpha(1).setScale(0.6);
    this.scene.tweens.add({ targets: this.bubble, scale: 1, duration: 240, ease: 'Back.out' });
  }

  /** 气泡里面的中心（横向） */
  private innerX(): number {
    return (this.bubbleLeft ? -1 : 1) * (this.bubW / 2 - TAIL_X);
  }

  /** 气泡里面的中心（纵向），h 是气泡的高 */
  private innerY(h: number): number {
    // 气泡下面 36 像素是小尾巴，上面 16 像素是边
    return -h + TAIL_UP + (16 + (h - 36)) / 2;
  }
}
