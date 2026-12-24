// 一位客人的样子：人（走路、等、不耐烦、开心、生气五种图）、头上的气泡（点单 + 5 个耐心小茶杯，或者说的话）、
// 上给他的茶（摆在他的茶桌上）。
// 位置和动作跟着规则里的状态走（每帧 update），所以暂停时人也停住；说话、气泡这些跟着事件走。
// 第 2 天起座位满了：进门站在门槛上等（头上一小条五个耐心茶杯，不点单），有座位空出来再走过去坐（docs/rules.md 4.6）。
import Phaser from 'phaser';
import type { CustomerKind, CustomerState, ItemId } from '../../game/rules/types';
import { CUPS } from '../../game/rules/daySim';
import { itemTexture } from '../../game/images';
import { PAINTER_EAT } from '../../data/ch2/lines';
import { DAY_LINES, LINES, pickLine, type LineSituation } from '../../data/lines';
import { BODY_H, KIND_SIZE, SIT_H, figureOf } from '../../data/figures';
import { COLOR, breakLines, slice9, text } from '../../ui/widgets';
import type { DayLayout } from './dayLayout';
import { mix } from './duskPlan';
import type { Stroll } from './stroll';

/** 气泡：宽、点单时的高、说话时的高 */
const BUB_W = 300;
const BUB_H_ORDER = 182;
const BUB_H_SPEECH = 150;
/**
 * 点单气泡里的图标：茶放进 76×76 的框，两样隔 96。
 * 点心（一笼、一盘）的图是扁的（2026-12-19 照柜台的角度重画以后约 2:1）：框放宽到 104，不然在气泡里只有一条；
 * 有点心时两样隔 112，才不会挨在一起。
 */
const ICON = 76;
const ICON_WIDE = 104;
const ICON_GAP = 96;
const ICON_GAP_WIDE = 112;
const isWideIcon = (w: number, h: number): boolean => w > h * 1.4;
/**
 * 一次点三样（第 5 天起）：气泡放宽到 320，图标小一点（茶框 72、点心框 86），隔 90，三样才排得下。
 * 不能再宽：坐在最右边那张桌子时，气泡右边一截要给门口排队客人的耐心条让地方（showQueueTag，15 Plus 上最紧），
 * 相邻两张桌子的气泡也不能碰上（座位隔 380，气泡从头顶往左 38 开始）
 */
const BUB_W_3 = 320;
const ICON_3 = 72;
const ICON_WIDE_3 = 86;
const ICON_GAP_3 = 90;
/** 点几样的客人，点单气泡多宽 */
export const orderBubbleW = (items: number): number => (items >= 3 ? BUB_W_3 : BUB_W);
/**
 * 端上桌的东西：底边站在桌面上（茶桌图 table.webp 125 高，桌面在第 10～14 行；第 20～45 行是桌子前面的牙板）。
 * 原来是 44，站在牙板上，看起来悬在桌子前面（2026-12-19 换成照柜台角度画的点心以后很明显，帮手量出来的）
 */
const ON_TABLE_Y = 14;
/** 桌上的东西画多大（桌子远一点，比柜台上小） */
export const ON_TABLE_SCALE = 0.62;
/**
 * 桌上第几样摆在哪里（离座位中线往右多少，乘 L.ss）。第一样和第 1～3 天一样在 +30；
 * 第二样（第 4 天起一次点两样）在 −70：照柜台角度画的点心扁（约 94 宽），两样隔 100 才不叠（以前 −50 会叠十几个单位）。
 */
const TABLE_X = [30, -70];
/**
 * 点三样的客人（第 5 天起）：三样排成一排，中间、左、右，隔 82；画小一点（0.55：点心看得见的部分约 76 宽）。
 * 茶桌图 268 宽，可桌面看得见的只到中线左右约 124（复查时量的 alpha），两头的点心最宽处到 ±120，离桌沿还有约 4；
 * 中间也是点心时，和两边的还空约 6，不叠。哪一样先端上来都一样
 */
const TABLE_X_3 = [0, -82, 82];
const ON_TABLE_SCALE_3 = 0.55;
/** 气泡原图里小尾巴尖的位置（离左边、离底边） */
const TAIL_X = 52;
const TAIL_UP = 6;
/** 小尾巴的尖平常在头顶正中往右多少 */
const TAIL_AT = 14;
/**
 * 戴斗笠的船伯：斗笠尖比 KIND_SIZE 算的头顶高 35，左右偏在正中往左 25。气泡再往右挪这么多，
 * 小尾巴落在斗笠的斜边上，斗笠尖在气泡左边露着（照 boatman_sit_* 的上沿量的）。
 * 不往上抬：抬了，点单会伸到顶上的提示条下面
 */
const HAT_RIGHT: Partial<Record<CustomerKind, number>> = { boatman: 36 };
/** 说一句话显示多久 */
const SPEECH_MS = 2300;
/** 点单出来时还在打招呼：再说多久就换成点单。船伯坐下才开口，多给他一点，不然一句话只露面不到一秒 */
const GREET_TAIL_MS = 250;
const GREET_TAIL_SEATED_MS = 900;
/** 画画姑娘头几样上齐：开心多久才接着画；第几毫秒喊一声要续茶（docs/rules.md 12.5 的 drinkMs 是 6 秒） */
const GLAD_MS = 2000;
const MORE_AT_MS = 4000;
/** 船伯端起第一碗喝多久 */
const SIP_MS = 2000;
/** 他最后那一碗：上齐以后只坐 1.4 秒就起身，喝短一点，放下空碗还来得及笑一笑 */
const SIP_LAST_MS = 700;
/** 喝空了的碗（只有船伯用：他的碗留在桌上不收，还是满的就不像喝过） */
const EMPTY_BOWL = 'ginger_tea_empty';
/** 上岸、下船那一下慢慢显出来、慢慢淡掉：占那一趟路的几成（船上的小人和岸上的大小不一样，一下子换掉像跳了一下） */
const LAND_FADE = 0.07;
/** 客人说的话（按两行断开）最长一行有几个字：门口的耐心条要躲开这么宽的气泡 */
const MAX_SPEECH_CHARS = Math.max(
  ...[LINES, ...Object.values(DAY_LINES)]
    .flatMap((byKind) => Object.values(byKind ?? {}).flatMap((bySituation) => Object.values(bySituation ?? {}).flat()))
    .flatMap((s) => breakLines(s as string, 2).split('\n').map((l) => l.length)),
);
/** 在门外时人缩小到多少（远一点） */
const DOOR_SHRINK = 0.86;
/** 挑着担子走路的大叔：整个人连担子画在一张图里（第二章） */
const CARRY_TEX = 'porter_carry';
/** 门口等着时头上那一条耐心茶杯：茶杯多大、隔多远 */
const TAG_CUP = 36;
const TAG_GAP = 40;

/** sip：只有船伯有，端着碗喝 */
type Pose = 'walk' | 'wait' | 'impatient' | 'happy' | 'angry' | 'sip';

export class CustomerView {
  readonly id: number;
  readonly kind: CustomerState['kind'];
  /** 坐哪个座位；在门口等着时是 null */
  seat: number | null;
  /** 是从门口走过去坐的（走的路从门槛开始） */
  private fromQueue = false;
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
  /** 正在走路（进门、出门、去檐下排队） */
  private walking = true;
  /** 正挑着担子（PorterLoad.ts 说了算，DayScene 每帧传过来） */
  private carrying = false;
  private leftAngry = false;
  private mode: 'none' | 'think' | 'order' | 'speech' | 'queue' = 'none';
  /** 气泡里正在说话（不耐烦时只盖住点单那一行，茶杯还看得到） */
  private speechInOrder = false;
  private readonly onTable: Phaser.GameObjects.Image[] = [];
  /** 贴图名的前半截（换装看 src/data/figures.ts 的 figureOf） */
  private readonly figure: string;
  /** 这种客人的图有多大（学生妹妹小一号，src/data/figures.ts）：气泡、头顶跟着人的高矮走 */
  private readonly size: number;
  /** 下一样端上来的摆在桌上第几个位置：端出去那一刻就订好（以前落地才算，连着端两样会飞到同一个地方再跳开） */
  private tableNext = 0;
  /** 续点以前桌上已经摆了几样（画画姑娘，docs/rules.md 12.5）：续点的接着往后摆；不续点的客人一直是 0 */
  private tableBase = 0;
  private pulseTweens: Phaser.Tweens.Tween[] = [];
  /** 玩家现在拿着的东西（气泡重画以后还要接着跳） */
  private pulseItem: ItemId | null = null;
  private shakeX = 0;
  /** 现在用的是坐姿图 */
  private seatedPose = false;
  /** 现在气泡有多宽（话长的时候会比 BUB_W 宽） */
  private bubW = BUB_W;
  /** 现在气泡的底图（点在它上面算点这位客人） */
  private bubbleBg?: Phaser.GameObjects.Container;
  /** 门口耐心条上的茶杯画多大（地方不够时会缩小） */
  private tagCup = TAG_CUP;
  /** 门口耐心条在气泡里占的地方（还没乘缩放，左右以头顶为 0，上下以气泡的底为 0）：点在条上也算点他 */
  private tagRect?: { left: number; right: number; top: number };
  private readonly breath: Phaser.Tweens.Tween;
  /** 这个座位空着时摆的小圆凳（人坐下时藏起来：坐姿图里自己带着凳子） */
  private stool?: Phaser.GameObjects.Image;
  /** 进门的招呼说过了（走进门以后才说） */
  private greeted = false;
  /** 气泡在人的左边（往门口走、左边有地方的时候：右边是门和屏幕边，放不下） */
  private bubbleLeft = false;
  /** 现在气泡里说的那句话（换边时照原话重画） */
  private speechLine = '';

  /** 这一天点单最多的那位点了几样：门口的耐心条按那么宽的点单气泡来躲（第 5 天起有三样的，气泡宽一些） */
  private readonly widestOrder: number;
  /** 第几天（有的天客人说的话换一套，src/data/lines.ts 的 DAY_LINES） */
  private readonly day: number;
  /** 不从右边进来的客人走的路；别人没有 */
  private readonly route?: Stroll;
  /** 天气给人染的颜色：坐着的、在埠头那么远的；照 route 走的人走近了几成（1 是坐着），颜色跟着慢慢变 */
  private shade: { near: number | null; far: number | null } = { near: null, far: null };
  private nearness = 1;
  /** 营业时间走到哪里了（update 给的，暂停时不走）；船伯正端着哪一碗、喝到什么时候 */
  private nowMs = 0;
  private sipCup?: Phaser.GameObjects.Image;
  private sipUntil = 0;
  /** 画画姑娘已经喊过要续茶了 */
  private askedMore = false;

  /** route：不从右边进来的客人（船伯）坐下以前走哪条路，走的时候倒着走回去 */
  constructor(
    scene: Phaser.Scene,
    L: DayLayout,
    c: { id: number; kind: CustomerState['kind']; seat: number | null },
    stool?: Phaser.GameObjects.Image,
    widestOrder = 1,
    day = 0,
    route?: Stroll,
  ) {
    this.scene = scene;
    this.stool = stool;
    this.widestOrder = widestOrder;
    this.day = day;
    this.route = route;
    this.L = L;
    this.id = c.id;
    this.kind = c.kind;
    this.size = KIND_SIZE[c.kind];
    this.figure = figureOf(c.kind, day);
    this.seat = c.seat;
    // 从门外（被右门板挡住的地方）走进来
    // 门口等着的客人站在最右边那张桌子的客人前面一点（层次）
    const order = c.seat ?? 3.5;
    this.root = scene.add.container(L.door.outX, L.door.outY).setDepth(10 + order * 0.1).setScale(L.ss * DOOR_SHRINK);
    this.body = scene.add.image(0, 0, `${this.figure}_walk`).setOrigin(0.5, 1);
    this.root.add(this.body);
    // 待着时轻轻地呼吸
    this.breath = scene.tweens.add({ targets: this.body, scaleY: 1.015, duration: 1500, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    // 气泡的原点就是小尾巴的尖：在头顶偏右一点
    this.bubble = scene.add.container(TAIL_AT, -BODY_H * this.size - 4);
    this.bubble.setVisible(false);
    // 门口等着的客人：气泡层放到坐着的客人下面（15.9），他的耐心条、说的话不会盖住坐着的客人的点单和茶杯
    this.bubbleLayer = scene.add.container(L.door.outX, L.door.outY).setDepth(c.seat === null ? 15.9 : 16 + order * 0.1).setScale(L.ss * DOOR_SHRINK);
    this.bubbleLayer.add(this.bubble);
  }

  // ---------------- 每帧：位置和动作 ----------------

  update(c: CustomerState, nowMs: number): void {
    const L = this.L;
    this.nowMs = nowMs;
    const seatX = this.seatX();
    const p = c.phaseTotalMs > 0 ? 1 - c.phaseLeftMs / c.phaseTotalMs : 1;
    let x = seatX;
    let feet = L.feetY;
    let k = 1;
    let walking = false;
    // 照自己那条路走的：这一刻走到哪里了
    const on = this.route && (c.phase === 'entering' || c.phase === 'leaving') ? this.route(c.phase === 'entering' ? p : 1 - p) : null;
    if (this.route) this.root.setAlpha(on ? Math.min(1, (c.phase === 'entering' ? p : 1 - p) / LAND_FADE) : 1);
    if (on) {
      x = on.x;
      feet = on.y;
      k = on.s / L.ss;
      walking = true;
      this.root.setDepth(on.depth);
    } else if (c.phase === 'queueing') {
      // 门外 → 门槛（站到门口等）
      const pos = this.doorAt(p);
      x = pos.x;
      feet = pos.feet;
      k = pos.k;
      walking = true;
    } else if (this.seat === null && c.phase === 'leaving') {
      // 在门口等得生气了：从门槛走出去
      const pos = this.doorAt(1 - p);
      x = pos.x;
      feet = pos.feet;
      k = pos.k;
      walking = true;
      if (x > L.door.quietX && this.mode === 'speech' && !this.speechInOrder) this.endSpeech();
    } else if (c.phase === 'entering' || c.phase === 'leaving') {
      // 走的路：门外 → 门槛 → 座位（出门倒过来），一样快；门外那一段人稍微小一点、高一点（远一些）。
      // 从门口走过去坐的：只走门槛 → 座位那一段（走出去还是整段）
      const pos =
        c.phase === 'entering' && this.fromQueue
          ? { x: L.door.queueX + (seatX - L.door.queueX) * p, feet: L.feetY, k: 1 }
          : this.walkAt(c.phase === 'entering' ? p : 1 - p, seatX);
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
    // 坐着：用坐姿图（连凳子），脚底落在凳脚那一排；生气站起来、走路、在门口站着等：站着的图。跟着时间平滑地变
    const seated = !walking && c.phase !== 'angry' && this.seat !== null && c.phase !== 'queued';
    const wantDip = seated ? (L.seatFeetY - L.feetY) / L.ss : 0;
    this.dip += (wantDip - this.dip) * 0.25;
    // 坐下、站起来换图的那一帧，人的高低也一下子到位（不然图里的凳子会慢慢滑一下）
    if (seated !== this.seatedPose) this.dip = wantDip;
    const bob = walking ? -Math.abs(Math.sin(nowMs / 140)) * 7 * k : 0;
    this.root.setScale(L.ss * k);
    this.root.setPosition(x + this.shakeX, feet + this.dip * L.ss + bob);
    this.bubbleLayer.setPosition(this.root.x, this.root.y).setScale(this.root.scaleX);
    if (on && this.route) {
      // 往埠头走，人越走越小：说的话不跟着变小（还要看得清），小尾巴照样在头顶上；也不钻到左上角的纸牌下面
      const { x: right, y: up } = this.bubble;
      const left = L.hudX + L.hudW + 8 - (right - TAIL_X + 14) * L.ss;
      this.bubbleLayer.setPosition(Math.max(this.root.x, left), this.root.y + up * (this.root.scaleY - L.ss)).setScale(L.ss);
      const dock = this.route(0).s;
      this.nearness = Phaser.Math.Clamp((on.s - dock) / (L.ss - dock), 0, 1);
      this.dye();
    }
    // 坐着吃了多久（只有要续点的画画姑娘有这一段）
    const ate = c.phase === 'drinking' ? c.phaseTotalMs - c.phaseLeftMs : 0;
    const sipping = this.sipCup !== undefined && (c.phase === 'waiting' || c.phase === 'happy') && nowMs < this.sipUntil;

    let pose: Pose;
    if (c.phase === 'entering' || c.phase === 'queueing') pose = 'walk';
    else if (c.phase === 'leaving') pose = this.leftAngry ? 'angry' : 'walk';
    else if (sipping) pose = 'sip';
    // 头几样上齐：先开心一下，再边吃边画
    else if (c.phase === 'happy' || (c.phase === 'drinking' && ate < GLAD_MS)) pose = 'happy';
    else if (c.phase === 'angry') pose = 'angry';
    else if ((c.phase === 'waiting' || c.phase === 'queued') && c.cups <= 2 && !c.tutorial) pose = 'impatient';
    else pose = 'wait';
    this.walking = walking;
    if (pose !== this.pose || seated !== this.seatedPose) {
      this.pose = pose;
      // 坐下了：和从右边来的客人站在同一层（路上的层次跟着走到哪里变）
      if (seated && this.route) {
        this.root.setDepth(10 + (this.seat ?? 0) * 0.1);
        this.nearness = 1;
        this.dye();
      }
      this.seatedPose = seated;
      this.bubble.setY(-(seated ? SIT_H : BODY_H) * this.size - 4);
      this.stool?.setVisible(!seated);
    }
    this.dress();
    if (!sipping) this.putDownBowl();
    if (ate >= MORE_AT_MS && !this.askedMore) {
      this.askedMore = true;
      this.eatLine('more');
    }
    // 进门时往左走（脸朝左），出门往右走；原图人是朝右的。在门口等着时看着店里（朝左）。照自己那条路走的看路往哪边去
    if (on) this.body.setFlipX(on.left !== (c.phase === 'leaving'));
    else this.body.setFlipX(c.phase === 'entering' || c.phase === 'queueing' || c.phase === 'queued' || (this.seat === null && c.phase === 'angry'));
    // 人都画全身：坐着时桌子底下看得到腿和凳子，生气站起来时看得到站着的腿（2026-12-11 Fumi 想看到下半身）

    this.phase = c.phase;
    // 说的话到时间了：换回点单
    if (this.speech && this.scene.time.now > this.speechUntil) this.endSpeech();
  }

  /** 现在该用哪张图，和正用着的不一样才换：姿势变了，或者挑起、放下了担子 */
  private dress(): void {
    const carry = this.carrying && this.walking && this.scene.textures.exists(CARRY_TEX);
    const tex = carry ? CARRY_TEX : `${this.figure}_${this.seatedPose ? 'sit_' : ''}${this.pose}`;
    if (tex !== this.body.texture.key) this.body.setTexture(tex);
  }

  /**
   * 进门打招呼最早在哪里说：气泡（在人右边）整个在屏幕里才说，不被屏幕边切掉（多留 28：弹出来时会大一点点）。
   * 最晚走到座位上就说（座位上放得下点单气泡，就放得下这句话）。
   */
  private greetMaxX(): number {
    const L = this.L;
    const reach = (this.bubbleReach() + 28) * L.ss;
    return Math.max(this.seatX(), Math.min(L.door.quietX, L.W - L.safe.right - 8 - reach));
  }

  /** 座位的横坐标；还在门口等着时是门槛 */
  private seatX(): number {
    return this.seat === null ? this.L.door.queueX : this.L.seatX[this.seat];
  }

  /** 门外 → 门槛这一段：t 从 0（门外）到 1（站在门槛上） */
  private doorAt(t: number): { x: number; feet: number; k: number } {
    const d = this.L.door;
    return { x: d.outX + (d.queueX - d.outX) * t, feet: d.outY + (this.L.feetY - d.outY) * t, k: DOOR_SHRINK + (1 - DOOR_SHRINK) * t };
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

  /** 走到门口站好了：头上一小条耐心茶杯（还没点单） */
  queued(): void {
    this.phase = 'queued';
    this.showQueueTag();
  }

  /** 有座位空出来了：从门口走过去坐 */
  goSit(seat: number, stool?: Phaser.GameObjects.Image): void {
    this.seat = seat;
    this.stool = stool;
    this.fromQueue = true;
    this.phase = 'entering';
    this.root.setDepth(10 + seat * 0.1);
    this.bubbleLayer.setDepth(16 + seat * 0.1);
    if (this.mode === 'queue') this.hideBubble();
  }

  /**
   * 门口等着时头上的一条：宣纸色的小条，五个耐心茶杯，尽量正对着头顶。
   * 右边是门和屏幕边（留 8），左边是最右边那张桌子客人的点单气泡（也留 8，不盖住他的茶杯）：
   * 一排放不下就排成两排（上三下二）；两排还放不下就整条缩小。
   */
  private showQueueTag(): void {
    const L = this.L;
    this.clearPulse();
    this.bubble.removeAll(true);
    this.speech = undefined;
    this.icons.length = 0;
    this.checks.length = 0;
    this.cups.length = 0;
    this.mode = 'queue';
    const k = this.root.scaleX || L.ss;
    // 能放的左右边界（还没乘缩放，以头顶为 0）。root.x 用站好的门槛位置算（站好的那一刻人可能还差一点没到）
    // 左边要躲开的是最右边那张桌子客人的气泡：点单（这一天最宽的点单气泡，点三样的 BUB_W_3），或者他说话时更宽的气泡
    // （最长一行的字，气泡图右边有约 10 的透明边）。他的气泡画在这条上面，躲不开就会盖住最后剩下的那个茶杯
    const lastSeat = L.seatX[L.seatX.length - 1];
    const speechW = MAX_SPEECH_CHARS * 2 * this.speechPt() + 4 + 48 - 10;
    const minX = (lastSeat + (Math.max(orderBubbleW(this.widestOrder), speechW) - TAIL_X + 14) * L.ss + 8 - L.door.queueX) / k;
    const maxX = (L.W - L.safe.right - 8 - L.door.queueX) / k;
    const room = maxX - minX;
    const oneRow = CUPS * TAG_GAP + 24;
    const perRow = Math.ceil(CUPS / 2);
    const twoRows = perRow * TAG_GAP + 24;
    const rows = room >= oneRow ? 1 : 2;
    const f = rows === 1 ? 1 : Math.max(0.6, Math.min(1, room / twoRows));
    this.tagCup = TAG_CUP * f;
    const gap = TAG_GAP * f;
    const w = (rows === 1 ? oneRow : twoRows) * f;
    const rowH = this.tagCup + 6 * f;
    const h = rows * rowH + 16 * f;
    // 中心尽量在头顶正上方；左右挪到边界以内（两边都顶到时，以右边为准：不出屏幕）
    const cx = Math.min(maxX - w / 2, Math.max(minX + w / 2, 0));
    this.tagRect = { left: cx - w / 2, right: cx + w / 2, top: -h - 12 };
    this.bubble.setPosition(0, -BODY_H * this.size - 4);
    const g = this.scene.add.graphics();
    g.fillStyle(COLOR.creamN, 0.95);
    g.fillRoundedRect(cx - w / 2, -h, w, h, 14 * f);
    g.lineStyle(3, COLOR.inkN, 0.55);
    g.strokeRoundedRect(cx - w / 2, -h, w, h, 14 * f);
    // 小尖角指着头顶（条挪开了也还在条的范围里）
    const tipX = Math.max(cx - w / 2 + 16, Math.min(cx + w / 2 - 16, 0));
    g.fillStyle(COLOR.creamN, 0.95);
    g.fillTriangle(tipX - 12, -1, tipX + 12, -1, tipX, 12);
    this.bubble.add(g);
    for (let i = 0; i < CUPS; i++) {
      const row = rows === 1 ? 0 : i < perRow ? 0 : 1;
      const inRow = rows === 1 ? CUPS : row === 0 ? perRow : CUPS - perRow;
      const col = rows === 1 || row === 0 ? i : i - perRow;
      const x = cx + (col - (inRow - 1) / 2) * gap;
      const y = -h + 8 * f + rowH * row + rowH / 2;
      const cup = this.scene.add.image(x, y, 'cup_full').setDisplaySize(this.tagCup, this.tagCup * 0.95);
      this.cups.push(cup);
      this.bubble.add(cup);
    }
    this.setCups(this.shownCups, false);
    this.popBubble();
  }

  /**
   * 点在这位站着的客人身上了吗：门口排队的（连头上的耐心条）、门口等得生气要走的、正在进门出门走路的。
   * 坐在桌边的不算（点桌子那一列另有判定）。返回 'queue'：门口排队等座位的；'walk'：别的；不在他身上：null
   */
  standingHit(x: number, y: number): 'queue' | 'walk' | null {
    const atDoor = this.seat === null;
    const walking = this.phase === 'entering' || this.phase === 'leaving';
    if (this.phase === 'gone' || (!atDoor && !walking)) return null;
    const queue = atDoor && (this.phase === 'queueing' || this.phase === 'queued');
    // 头上的耐心条（排两行时比人高、也比人往右）：点在条上也算点他
    const t = this.tagRect;
    if (queue && this.mode === 'queue' && t) {
      const s = this.bubbleLayer.scaleX;
      const by = this.bubbleLayer.y + this.bubble.y * s;
      if (x >= this.root.x + t.left * s && x <= this.root.x + t.right * s && y >= by + t.top * s && y <= by) return 'queue';
    }
    // 人的图：右门板（coverX 往右）后面的那一截看不见，不算
    const b = this.body.getBounds();
    const right = Math.min(b.right, this.L.door.coverX);
    const top = b.top - (queue ? 10 * this.root.scaleY : 0);
    if (x < b.left || x > right || y < top || y > b.bottom) return null;
    return queue ? 'queue' : 'walk';
  }

  /** 这一帧站在哪里：root 的位置、scaleX、depth（挑担大叔的担子跟着他，PorterLoad.ts） */
  stand(): { x: number; y: number; k: number; depth: number } {
    return { x: this.root.x, y: this.root.y, k: this.root.scaleX, depth: this.root.depth };
  }

  /** 挑着担子：走路时用 porter_carry（没有这张图、站着坐着时都不管）。马上换图，和地上那副担子的显隐同一帧 */
  setCarrying(on: boolean): void {
    if (on === this.carrying) return;
    this.carrying = on;
    this.dress();
  }

  /** 天气给人染的颜色；null 不染。气泡、桌上的东西不染。far：在埠头那么远的地方用的（只有照 route 走的人用得到） */
  setShade(near: number | null, far = near): void {
    this.shade = { near, far };
    this.dye();
  }

  private dye(): void {
    const { near, far } = this.shade;
    if (near === null && far === null) this.body.clearTint();
    else this.body.setTint(mix(far ?? 0xffffff, near ?? 0xffffff, this.nearness));
  }

  /** 坐下了，想一想点什么 */
  seated(): void {
    this.phase = 'ordering';
    // 从埠头走来的坐下才打招呼：在那头人太小，字看不清
    if (this.route) {
      this.say('enter');
      return;
    }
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
      this.speechUntil = Math.min(this.speechUntil, this.scene.time.now + (this.route ? GREET_TAIL_SEATED_MS : GREET_TAIL_MS));
      return;
    }
    this.showOrder();
  }

  /**
   * 头几样上齐了，坐着边吃边画，等会儿续点（docs/rules.md 12.5）：点单收起来，换成一句话
   * （不收光：看得出她不是付钱要走了）。已经喊过要续茶、已经续点了就不换
   */
  drinking(): void {
    if (this.phase === 'drinking' && !this.askedMore) this.eatLine('sip');
  }

  /** 画画姑娘吃着的时候说的，一直说到换下一句、续点出来 */
  private eatLine(which: keyof typeof PAINTER_EAT): void {
    const lines = PAINTER_EAT[which];
    const line = lines[this.id % lines.length];
    // 六个字以内一行就放得下；断成两行的话「……」会从中间拆开
    this.showSpeech(breakLines(line, line.length > 6 ? 2 : 1), true);
    this.speechUntil = Infinity;
  }

  /** 喝完了，续点这几样：冒出新的点单；桌上原来的留着，加起来三样以上就往两边挪一挪，给新的让出位置 */
  orderMore(order: ItemId[]): void {
    this.order = [...order];
    this.servedFlags = order.map(() => false);
    this.phase = 'waiting';
    this.tableBase = this.tableNext;
    this.onTable.forEach((img, i) => {
      this.scene.tweens.add({ targets: img, x: this.tableX(i), scale: this.tableScale(), duration: 260, ease: 'Sine.inOut' });
    });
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
    this.buildBubble(h, Math.max(orderBubbleW(order.length), (speech?.width ?? 0) + 48));
    this.mode = 'order';
    this.speechInOrder = speech !== undefined;
    const cx = this.innerX();
    const top = -h + TAIL_UP;
    const iconY = top + 28 + rowH / 2;
    const anyWide = order.some((item) => {
      const src = this.scene.textures.get(itemTexture(item)).getSourceImage() as { width: number; height: number };
      return isWideIcon(src.width, src.height);
    });
    // 三样的小一号（BUB_W_3 那里说了为什么）
    const three = order.length >= 3;
    const iconBox = three ? ICON_3 : ICON;
    const wideBox = three ? ICON_WIDE_3 : ICON_WIDE;
    const gap = three ? ICON_GAP_3 : anyWide ? ICON_GAP_WIDE : ICON_GAP;
    order.forEach((item, i) => {
      const x = cx + (i - (order.length - 1) / 2) * gap;
      const img = this.scene.add.image(x, iconY, itemTexture(item));
      const wide = isWideIcon(img.width, img.height);
      const box = wide ? wideBox : iconBox;
      const s = Math.min(box / img.width, iconBox / img.height);
      img.setScale(s);
      img.setData('base', s);
      this.icons.push(img);
      // 上过了的打一个勾（不只靠颜色变淡），在图的右下角：框的右边往里 12
      const check = text(this.scene, x + box / 2 - 12, iconY + 18, '✓', 22, { color: COLOR.red, bold: true, stroke: COLOR.cream, strokePx: 6 }).setOrigin(0.5);
      const done = this.servedFlags[i] === true;
      check.setVisible(done && !speech);
      img.setVisible(!speech);
      if (done) img.setAlpha(0.35);
      this.checks.push(check);
      this.bubble.add([img, check]);
      // 淋蜜的桂花糕、糖藕：左上角挂一个「蜜」字小圆牌（原味、淋蜜不只靠颜色分，CLAUDE.md 第 2 节）
      if (item === 'osmanthusHoney' || item === 'lotusHoney') {
        const bx = x - box / 2 + 6;
        const by = iconY - 24;
        const g = this.scene.add.graphics();
        g.fillStyle(0xf6d27a, 1).fillCircle(bx, by, 20).lineStyle(3, 0x8a4a12, 1).strokeCircle(bx, by, 20);
        const t = text(this.scene, bx, by, '蜜', 15, { bold: true, color: '#7a3c0e' }).setOrigin(0.5);
        g.setVisible(!speech);
        t.setVisible(!speech);
        if (done) {
          g.setAlpha(0.35);
          t.setAlpha(0.35);
        }
        this.bubble.add([g, t]);
        img.setData('badge', [g, t]);
      }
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
    const size = this.mode === 'queue' ? this.tagCup : 42;
    this.cups.forEach((cup, i) => {
      cup.setTexture(i < n ? 'cup_full' : 'cup_empty').setDisplaySize(size, size * 0.95);
    });
    // 掉了一个：那个茶杯抖一下
    if (animate && n < before && this.cups[n]) {
      this.scene.tweens.add({ targets: this.cups[n], angle: { from: -18, to: 0 }, duration: 380, ease: 'Back.out' });
    }
  }

  /** 端出去那一刻订好桌上的位置（tableSpot、served 都用这个号） */
  reserveTableSlot(): number {
    return this.tableNext++;
  }

  /** 上了一样东西（没上齐也会来）；slot 是端出去时 reserveTableSlot 订的位置 */
  served(item: ItemId, slot: number): void {
    const i = this.order.findIndex((it, idx) => it === item && !this.servedFlags[idx]);
    if (i >= 0) {
      this.servedFlags[i] = true;
      if (!this.speechInOrder) {
        this.icons[i]?.setAlpha(0.35);
        for (const b of (this.icons[i]?.getData('badge') ?? []) as Phaser.GameObjects.Components.Alpha[]) b.setAlpha(0.35);
        this.checks[i]?.setVisible(true);
      }
    }
    // 茶、点心摆到他的茶桌上
    const L = this.L;
    const cup = this.scene.add.image(this.tableX(slot), L.tableTop + ON_TABLE_Y * L.ss, itemTexture(item)).setOrigin(0.5, 1).setDepth(25);
    cup.setScale(this.tableScale());
    this.onTable.push(cup);
    // 船伯：一上桌就端起来喝，桌上那一碗先收起来（在他手里）。前一碗还没喝完的，先放下
    if (this.scene.textures.exists(`${this.figure}_sit_sip`)) {
      this.putDownBowl();
      this.sipCup = cup.setVisible(false);
      this.sipUntil = this.nowMs + (this.servedFlags.every(Boolean) ? SIP_LAST_MS : SIP_MS);
    }
  }

  /** 端着的那一碗喝完了，放回桌上：是空的 */
  private putDownBowl(): void {
    if (!this.sipCup) return;
    this.emptyBowl(this.sipCup);
    this.sipCup.setVisible(true);
    this.sipCup = undefined;
  }

  /** 桌上这一碗喝空了：换成空碗（两张图的碗一样大、底边一样高，原地换） */
  private emptyBowl(cup: Phaser.GameObjects.Image): void {
    if (cup.texture.key === itemTexture('gingerTea') && this.scene.textures.exists(EMPTY_BOWL)) cup.setTexture(EMPTY_BOWL);
  }

  /** 桌上的东西在屏幕上画多大（点三样的客人小一点，三样才摆得下）：摆好的、飞过去的终点都用这个，落下来不跳 */
  tableScale(): number {
    return (this.tableBase + this.order.length >= 3 ? ON_TABLE_SCALE_3 : ON_TABLE_SCALE) * this.L.ss;
  }

  /** 桌上第 slot 个位置的横坐标 */
  private tableX(slot: number): number {
    const xs = this.tableBase + this.order.length >= 3 ? TABLE_X_3 : TABLE_X;
    return this.seatX() + xs[Math.min(slot, xs.length - 1)] * this.L.ss;
  }

  /** 桌上那一样的中心（上菜飞过去的终点，落下来和摆好的位置一样，不跳） */
  tableSpot(item: ItemId, slot: number): { x: number; y: number } {
    const L = this.L;
    const h = (this.scene.textures.get(itemTexture(item)).getSourceImage().height as number) * this.tableScale();
    return { x: this.tableX(slot), y: L.tableTop + ON_TABLE_Y * L.ss - h / 2 };
  }

  /** 头顶（金币从这里飞出去） */
  headPos(): { x: number; y: number } {
    return { x: this.root.x, y: this.root.y - BODY_H * this.size * 0.8 * this.L.ss };
  }

  impatient(): void {
    // 在门口等着：不说话（气泡会挡住最右边那张桌子客人的点单），换成不耐烦的样子就够了
    if (this.mode === 'queue') return;
    this.say('impatient');
  }

  happy(): void {
    this.clearPulse();
    this.say('happy');
  }

  angry(): void {
    this.clearPulse();
    this.leftAngry = true;
    // 在门口等得生气了：不说话，只换成生气的样子（声音照样有）。说话的气泡没地方放：右边是门和屏幕边，
    // 左边是最右边那张桌子客人的点单（他的气泡画在上面，这句话会被挡住大半）
    if (this.seat === null) {
      this.hideBubble();
      return;
    }
    this.say('angry');
  }

  leave(angry: boolean): void {
    this.leftAngry = angry;
    // 往门口走：左边有地方（不碰到左上角的纸牌），气泡就换到人的左边（右边是门和屏幕边，放不下）；
    // 第一张桌子离纸牌太近，留在右边，走到快碰到屏幕右边时收起来（update 里）。正在说的话（生气那句）照原话换过去
    const L = this.L;
    // 往左边埠头走的反过来，气泡留在右边
    this.bubbleLeft = !this.route && this.root.x - this.bubbleReach() * this.root.scaleX > L.hudX + L.hudW + 8;
    // 要走的客人的气泡放到别人的气泡下面：从邻座头上经过时，不挡住邻座的点单和茶杯（还是在门板上面）
    this.bubbleLayer.setDepth(15.5 + (this.seat ?? 3.5) * 0.01);
    if (!angry) this.say('bye');
    else if (this.bubbleLeft && this.mode === 'speech' && this.speech && !this.speechInOrder) this.showSpeech(this.speechLine, false);
    this.putDownBowl();
    // 桌上的茶慢慢收走。船伯说「碗别收，回头还要喝」：他的碗留在桌上（他是最后一位，后面没有人要坐）
    for (const cup of this.onTable) {
      if (this.route) this.emptyBowl(cup);
      else this.scene.tweens.add({ targets: cup, alpha: 0, duration: 600, delay: 400, onComplete: () => cup.destroy() });
    }
    this.onTable.length = 0;
    this.tableNext = 0;
    this.tableBase = 0;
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
    const line = breakLines(pickLine(this.kind, situation, this.day), 2);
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
    this.bubble.setX(side * (TAIL_AT + (HAT_RIGHT[this.kind] ?? 0)));
    this.bubble.add(bg);
    this.bubbleBg = bg;
  }

  /**
   * 点在这位坐着的客人的气泡上了吗（返回他的座位）。气泡比桌子那一列宽：最右边那张桌子的气泡右边一截
   * 不在任何一列里，以前点那一截没反应（v0.3.4 改）
   */
  bubbleSeat(x: number, y: number): number | null {
    // 只算坐着等上菜的：正在走（进门、付了钱出门）的客人说话的气泡会盖到别人的点单上，点到那里要算点那位坐着的
    // 喝着、马上要续点的（画画姑娘）也算：不然点在气泡伸到邻桌的那一截，东西会送给邻桌
    if (this.seat === null || (this.phase !== 'waiting' && this.phase !== 'drinking') || !this.bubble.visible || !this.bubbleBg?.active) return null;
    return this.bubbleBg.getBounds().contains(x, y) ? this.seat : null;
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
