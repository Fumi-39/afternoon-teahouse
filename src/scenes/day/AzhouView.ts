// 站在埠头边帮忙拎篮子的阿舟（第二章第 2 天起，pavilionDays.ts 的 AZHOU_FROM）：接了船拎起篮子，船走时挥手、喊一句。
// 规矩和 PavilionFx 一样：只用 sync 的毫秒推进，不能点，构造时把东西建好。喊的话在 data/ch2/lines.ts 的 AZHOU_LINES。
//
// 他和船家的话只能放在同一块地方（riverPlace.ts 的 talkArea），船上装满的钱数也正好往那里飘，所以要排队：
// 船家先说，他等船家说完；钱数飘走了他才喊「装满了」；他正说着、船家要开口了，他先收起来。
import Phaser from 'phaser';
import { AZHOU_LINES } from '../../data/ch2/lines';
import type { DayEvent } from '../../game/rules/types';
import { text } from '../../ui/widgets';
import { BASKET_K, BASKET_MS, drawShout, type BoatView } from './BoatView';
import type { DayLayout } from './dayLayout';
import { HUD_H } from './Hud';
import { AZHOU_K, azhouShoutAt, SHOUT, talkArea, type TalkArea } from './riverPlace';

/** 栏杆（5）的前面，柱子、竹帘、客人的后面；从他手里飞到船头的提篮在他前面一点；喊的话和船家的一样高 */
const DEPTH = 6.2;
const DEPTH_WORDS = 8.5;

/** 看到船来了小跳一下：多久、多高 */
const HOP_MS = 380;
const HOP_UP = 14;
const WAVE_MS = 2400;
/** 手里的提篮底边在哪里（离两脚正中，图翻成朝左以后，还没乘缩放）、是 boat_basket 的几倍大，跟着 azhou_far_basket 那张图量的；飞的时候中间拱起来多高 */
const HAND = { x: -28, y: -22, size: 0.74 };
const FLY_UP = 46;
/** 落到船头之前最后一小段由 BoatView 接着放下去（它从高 10 的地方落） */
const BOW_UP = 10;

/** 一句话说多久、淡入淡出、船家要开口时收得快一点 */
const TALK_MS = 1600;
const FADE_MS = 160;
const YIELD_MS = 110;
/** 船家正说着：最多等这么久，再久就不说了 */
const WAIT_MAX = 2500;
/** 船走了、船家先说：晚多久。没装满就走时先让「+N 文」飘走，再晚一点 */
const AFTER_BOAT = 1200;
const AFTER_PARTIAL = 1400;
/** 装满了：钱数和赏钱写在船牌上面。上面那块牌的正好盖住他说话的地方，等两行都飘走；别的低一点，靠岸以后才装满时等一小会儿 */
const AFTER_MONEY_HIGH = 2000;
const AFTER_MONEY = 1300;

type Line = keyof typeof AZHOU_LINES;
type Pose = 'far' | 'far_basket' | 'far_wave';

export class AzhouView {
  private readonly P: NonNullable<DayLayout['pavilion']>;
  /** 他画多大 */
  private readonly k: number;
  private readonly boats: Pick<BoatView, 'isTalkingNear' | 'bowOf'>;
  private readonly area: TalkArea;
  /** 有几张他的图（没画好的那张用平常站着的顶上）；一张都没有就整个不画、不喊 */
  private readonly poses: Pose[];
  private readonly body: Phaser.GameObjects.Image | null = null;
  private readonly basket: Phaser.GameObjects.Image | null = null;
  private readonly box: Phaser.GameObjects.Container | null = null;
  private readonly frame: Phaser.GameObjects.Graphics | null = null;
  private readonly words: Phaser.GameObjects.Text | null = null;

  private clock = 0;
  private hop = 0;
  private wave = 0;
  /** 提篮正飞向哪条船（第几块牌）、飞了多久；没在飞是 null */
  private fly: { card: number; age: number } | null = null;
  /** 要说还没说的那一句；正在说的那一句还剩多久 */
  private next: { key: Line; wait: number; waited: number } | null = null;
  private saying: Line | null = null;
  private talkLeft = 0;
  private talkAge = 0;
  /** 每种情况说到第几句了：轮着用 */
  private readonly turn: Partial<Record<Line, number>> = {};
  /** 这一趟有两块牌 */
  private two = false;

  /**
   * boats：河上的船。有船家正在这附近说话，阿舟等他说完再开口；提篮往船头飞，船头在哪里也问它。
   * _opts.day：第几天（有几天说的话不一样）；_opts.tend：今天他看火（小铺的「阿舟看火」），平常站在炉边（空壳：都还不认）
   */
  constructor(scene: Phaser.Scene, L: DayLayout, boats: Pick<BoatView, 'isTalkingNear' | 'bowOf'>, _opts: { day?: number; tend?: boolean } = {}) {
    if (!L.pavilion) throw new Error('AzhouView 要用第二章的排法（computePavilionLayout）');
    this.P = L.pavilion;
    this.k = L.pavilion.boatScale * AZHOU_K;
    this.boats = boats;
    this.area = talkArea(L, HUD_H);
    const has = (key: string) => scene.textures.exists(key);
    this.poses = (['far', 'far_basket', 'far_wave'] as const).filter((p) => has(`azhou_${p}`));
    if (!this.poses.includes('far')) return;
    const { azhou } = this.P.river;
    // 原图朝右；他看着左边的埠头，所以翻过来
    this.body = scene.add.image(azhou.x, azhou.y, 'azhou_far').setOrigin(0.5, 1).setFlipX(true).setScale(this.k).setDepth(DEPTH);
    if (has('boat_basket')) this.basket = scene.add.image(0, 0, 'boat_basket').setOrigin(0.5, 1).setDepth(DEPTH + 0.05).setVisible(false);
    this.frame = scene.add.graphics();
    this.words = text(scene, 0, 0, '', SHOUT.pt, { bold: true }).setOrigin(0.5);
    this.box = scene.add.container(0, 0, [this.frame, this.words]).setDepth(DEPTH_WORDS).setVisible(false);
  }

  /** 规则发生的事（要在 BoatView.handle 之后叫：船家先开口） */
  handle(e: DayEvent): void {
    if (!this.body) return;
    switch (e.type) {
      case 'boatsShown':
        this.two = e.cards.length > 1;
        this.hop = HOP_MS;
        break;
      case 'boatAccepted':
        this.wave = 0;
        this.show('far_basket');
        this.plan('accept', 0);
        break;
      case 'boatPaid':
        this.plan('full', this.two && e.card === 0 ? AFTER_MONEY_HIGH : e.early ? 0 : AFTER_MONEY);
        break;
      case 'boatsLeft':
        if (e.how === 'skipped') {
          this.plan('missed', AFTER_BOAT);
          break;
        }
        this.fly = this.basket ? { card: e.card ?? 0, age: 0 } : null;
        this.wave = WAVE_MS;
        this.show('far_wave');
        if (e.how === 'partial') this.plan('partial', AFTER_PARTIAL);
        // 正说着「装满了」：只挥手，不再多喊一句。
        // 靠岸以后才装满的，付钱和开船是同一刻：「齐啦，我拎去」还没轮到说，船已经走了，换成送船的那一句（钱数飘走才说，还照原来等的时间）
        else if (this.saying !== 'full') {
          const moneyWait = this.next?.key === 'full' ? this.next.wait : 0;
          this.plan(e.card === 0 ? 'leaveGrandpa' : 'leave', Math.max(AFTER_BOAT, moneyWait));
        }
        break;
      default:
        break;
    }
  }

  /** 每帧，在 BoatView.sync 之后。ranMs：这一帧营业时间走了多少，暂停是 0 */
  sync(ranMs: number): void {
    if (!this.body || ranMs <= 0) return;
    this.clock += ranMs;
    this.move(this.body, ranMs);
    if (this.fly && this.basket) this.throwBasket(this.basket, this.fly, ranMs);
    this.talk(ranMs);
  }

  /** 天气给他染的颜色；null 不染。空壳：不染 */
  setShade(_color: number | null): void {}

  /** 给浏览器测试看暂停时动没动：会动的东西现在的位置、透明度，排成一串数 */
  debugState(): number[] {
    if (!this.body || !this.box) return [];
    return [this.body.y, this.body.scaleY, this.body.angle, this.basket?.x ?? 0, this.basket?.y ?? 0, this.box.visible ? this.box.alpha : 0, this.talkLeft];
  }

  // ---------------- 里面的 ----------------

  private show(pose: Pose): void {
    this.body?.setTexture(`azhou_${this.poses.includes(pose) ? pose : 'far'}`);
  }

  /** 呼吸、小跳、挥手（脚不动，身子左右轻轻摆） */
  private move(body: Phaser.GameObjects.Image, ran: number): void {
    const { k } = this;
    this.hop = Math.max(0, this.hop - ran);
    if (this.wave > 0) {
      this.wave = Math.max(0, this.wave - ran);
      if (this.wave === 0) this.show('far');
    }
    body.setY(this.P.river.azhou.y - HOP_UP * k * Math.sin((this.hop / HOP_MS) * Math.PI));
    body.setScale(k, k * (1 + 0.012 * Math.sin(this.clock / 480)));
    body.setAngle(this.wave > 0 ? 2.6 * Math.sin(this.wave / 95) * Math.min(1, this.wave / 300) : 0);
  }

  /** 提篮从他手边飞到船头：船正在起步，后面那条还可能离埠头有一段，所以每帧朝着船头现在的位置飞。落到以后 BoatView 接着画船头那只 */
  private throwBasket(img: Phaser.GameObjects.Image, f: { card: number; age: number }, ran: number): void {
    f.age += ran;
    const bow = this.boats.bowOf(f.card);
    if (!bow || f.age >= BASKET_MS) {
      img.setVisible(false);
      this.fly = null;
      return;
    }
    const k = this.P.boatScale;
    const { azhou } = this.P.river;
    const t = f.age / BASKET_MS;
    const from = { x: azhou.x + HAND.x * this.k, y: azhou.y + HAND.y * this.k };
    const to = { x: bow.x, y: bow.y - BOW_UP * k };
    img.setPosition(from.x + (to.x - from.x) * t, from.y + (to.y - from.y) * t - FLY_UP * k * 4 * t * (1 - t));
    const small = this.k * HAND.size;
    // 船头那只多大由 BoatView 定；船比他远，所以 BASKET_K 不能比手里的（AZHOU_K × HAND.size）大
    img.setScale(small + (BASKET_K * k - small) * t).setVisible(true);
  }

  /** 排上一句（后来的顶掉还没说的） */
  private plan(key: Line, wait: number): void {
    if (AZHOU_LINES[key].length > 0) this.next = { key, wait, waited: 0 };
  }

  private talk(ran: number): void {
    const { box } = this;
    if (!box) return;
    const busy = this.boats.isTalkingNear(this.P.river.azhou.x);
    if (this.talkLeft > 0) {
      this.talkAge += ran;
      // 船家要开口了：这一句先收起来，两个框不叠在一起
      this.talkLeft = Math.max(0, (busy ? Math.min(this.talkLeft, YIELD_MS) : this.talkLeft) - ran);
      box.setAlpha(Math.min(1, this.talkAge / FADE_MS, this.talkLeft / (busy ? YIELD_MS : FADE_MS)));
      if (this.talkLeft > 0) return;
      box.setVisible(false);
      this.saying = null;
    }
    const n = this.next;
    if (!n) return;
    n.wait -= ran;
    if (n.wait > 0) return;
    if (busy) {
      n.waited += ran;
      if (n.waited > WAIT_MAX) this.next = null;
      return;
    }
    this.next = null;
    this.say(box, n.key);
  }

  private say(box: Phaser.GameObjects.Container, key: Line): void {
    const { words, frame } = this;
    if (!words || !frame) return;
    const i = this.turn[key] ?? 0;
    this.turn[key] = i + 1;
    words.setText(AZHOU_LINES[key][i % AZHOU_LINES[key].length]);
    const w = words.width + SHOUT.pad;
    drawShout(frame, w, 'right');
    const at = azhouShoutAt(w, this.P.boatScale, this.P.river, this.area);
    box.setPosition(at.x, at.y).setAlpha(0).setVisible(true);
    this.saying = key;
    this.talkLeft = TALK_MS;
    this.talkAge = 0;
  }
}
