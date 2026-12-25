// 站在埠头边帮忙拎篮子的阿舟（第二章第 2 天起，pavilionDays.ts 的 AZHOU_FROM）：接了船拎起篮子，船走时挥手、喊一句。
// 买了「阿舟看火」的一天（docs/rules.md 12.11）他平常站在泥炉边，给空了的炉子续火；接了船就快步走到埠头，船走了挥完手再走回来。
// 规矩和 PavilionFx 一样：只用 sync 的毫秒推进，不能点，构造时把东西建好。喊的话在 data/ch2/lines.ts 的 AZHOU_LINES，走的路在 stroll.ts。
//
// 他和船家的话只能放在同一块地方（riverPlace.ts 的 talkArea），船上装满的钱数也正好往那里飘，所以要排队：
// 船家先说，他等船家说完；钱数飘走了他才喊「装满了」；他正说着、船家要开口了，他先收起来。
// 炉子边头上都是客人的气泡，没地方放字框，所以只在埠头说话
import Phaser from 'phaser';
import { AZHOU_LINES } from '../../data/ch2/lines';
import { PAVILION_WEATHER } from '../../data/ch2/pavilionDays';
import type { DayEvent } from '../../game/rules/types';
import { text } from '../../ui/widgets';
import { BASKET_K, BASKET_MS, drawShout, type BoatView } from './BoatView';
import type { DayLayout } from './dayLayout';
import { HUD_H } from './Hud';
import { azhouShoutAt, SHOUT, talkArea, type TalkArea } from './riverPlace';
import { AZHOU_FAR_UP, AZHOU_WALK_MS, AZHOU_WAVE_MS, azhouRoute, type Step, type Stroll } from './stroll';

/** 喊的话和船家的一样高（他自己在第几层看 stroll.ts） */
const DEPTH_WORDS = 8.5;

/** 看到船来了小跳一下：多久、多高 */
const HOP_MS = 380;
const HOP_UP = 14;
/** 手里的提篮底边在哪里（离两脚正中，图翻成朝左以后，还没乘缩放）、是 boat_basket 的几倍大，跟着 azhou_far_basket 那张图量的；飞的时候中间拱起来多高 */
const HAND = { x: -28, y: -22, size: 0.74 };
const FLY_UP = 46;
/** 落到船头之前最后一小段由 BoatView 接着放下去（它从高 10 的地方落） */
const BOW_UP = 10;

/** 续上火以后扇多久 */
const FAN_MS = 2000;
/** 大图脚底下比小图多空几行（tools/ch2_art.py 的 GROWN）：往下放这么多，换图时脚不会抬一下 */
const BIG_SINK = 3;
/** 走路一颠一颠：多快、多高（和客人走路一样高，快一点） */
const BOB_MS = 115;
const BOB_UP = 7;

/** 一句话说多久、淡入淡出、船家要开口时收得快一点 */
const TALK_MS = 1600;
const FADE_MS = 160;
const YIELD_MS = 110;
/** 船家正说着：最多等这么久，再久就不说了。还在往埠头走的多等一会儿，到了再说 */
const WAIT_MAX = 2500;
const WAIT_ROAD = 4000;
/** 走到离埠头多近才开口；说到一半走开了，走到哪里就收起来 */
const TALK_FROM = 0.85;
const TALK_KEEP = 0.6;
/** 船走了、船家先说：晚多久。没装满就走时先让「+N 文」飘走，再晚一点 */
const AFTER_BOAT = 1200;
const AFTER_PARTIAL = 1400;
/** 爷爷上岸：等他从字框底下走过去再喊，不盖住他的斗笠 */
const AFTER_ASHORE = 1200;
/** 装满了：钱数和赏钱写在船牌上面。上面那块牌的正好盖住他说话的地方，等两行都飘走；别的低一点，靠岸以后才装满时等一小会儿 */
const AFTER_MONEY_HIGH = 2000;
const AFTER_MONEY = 1300;

type Line = keyof typeof AZHOU_LINES;

/** 这一天喊的话：雨刚停那天多一句；天黑那天不说「晚上见」，「一路顺风」换成看灯的 */
function linesOf(day: number): Record<Line, string[]> {
  const { leave, rain, nightLeave, nightGrandpa } = AZHOU_LINES;
  if (PAVILION_WEATHER[day] === 'afterRain') return { ...AZHOU_LINES, leave: [...rain, ...leave] };
  if (PAVILION_WEATHER[day] === 'dusk') return { ...AZHOU_LINES, leave: [leave[0], ...nightLeave, ...leave.slice(2)], leaveGrandpa: nightGrandpa };
  return AZHOU_LINES;
}

/** 两种颜色中间的：t 是 0 就是 a，1 就是 b；null 是不染（白的） */
function blend(a: number | null, b: number | null, t: number): number | null {
  if (a === b) return a;
  const at = (shift: number) => {
    const [p, q] = [((a ?? 0xffffff) >> shift) & 255, ((b ?? 0xffffff) >> shift) & 255];
    return Math.round(p + (q - p) * t) << shift;
  };
  return at(16) | at(8) | at(0);
}

export class AzhouView {
  private readonly L: DayLayout;
  private readonly P: NonNullable<DayLayout['pavilion']>;
  private readonly boats: Pick<BoatView, 'isTalkingNear' | 'bowOf'>;
  private readonly area: TalkArea;
  private readonly lines: Record<Line, string[]>;
  /** 有没有这张图（没画好的用平常站着的顶上） */
  private readonly has: (key: string) => boolean;
  /** 一张图都没有就整个不画、不喊 */
  private readonly body: Phaser.GameObjects.Image | null = null;
  private readonly basket: Phaser.GameObjects.Image | null = null;
  private readonly box: Phaser.GameObjects.Container | null = null;
  private readonly frame: Phaser.GameObjects.Graphics | null = null;
  private readonly words: Phaser.GameObjects.Text | null = null;

  /** 今天他看火：平常在炉边 */
  private readonly tend: boolean;
  private readonly route: Stroll;
  /** 走到哪里了（0 炉边，1 埠头）、正要去哪一头、走多快（1 是正好 AZHOU_WALK_MS 走完全程） */
  private p: number;
  private goal: number;
  private pace = 1;
  /** 还要扇多久的火；续的是左边那只炉子 */
  private fan = 0;
  private fanLeft = false;
  /** 正拎着提篮（接了船，还没走） */
  private carrying = false;
  /** 爷爷的船来了：在埠头一直待到打烊 */
  private stay = false;
  /** 爷爷是哪位客人 */
  private grandpa: number | null = null;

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
  /** 天气的颜色：在炉边时的、在埠头时的；现在染着的 */
  private shade: { near: number | null; dock: number | null } = { near: null, dock: null };
  private dyed: number | null = null;

  /**
   * boats：河上的船。有船家正在这附近说话，阿舟等他说完再开口；提篮往船头飞，船头在哪里也问它。
   * opts.day：第几天（内部编号，有几天说的话不一样）；opts.tend：今天他看火（小铺的「阿舟看火」），平常站在炉边
   */
  constructor(scene: Phaser.Scene, L: DayLayout, boats: Pick<BoatView, 'isTalkingNear' | 'bowOf'>, opts: { day: number; tend: boolean }) {
    if (!L.pavilion) throw new Error('AzhouView 要用第二章的排法（computePavilionLayout）');
    this.L = L;
    this.P = L.pavilion;
    this.boats = boats;
    this.area = talkArea(L, HUD_H);
    this.lines = linesOf(opts.day);
    this.has = (key) => scene.textures.exists(key);
    this.tend = opts.tend;
    this.route = azhouRoute(L);
    this.p = this.goal = opts.tend ? 0 : 1;
    if (!this.has('azhou_far')) return;
    this.body = scene.add.image(0, 0, 'azhou_far').setOrigin(0.5, 1);
    if (this.has('boat_basket')) this.basket = scene.add.image(0, 0, 'boat_basket').setOrigin(0.5, 1).setVisible(false);
    this.frame = scene.add.graphics();
    this.words = text(scene, 0, 0, '', SHOUT.pt, { bold: true }).setOrigin(0.5);
    this.box = scene.add.container(0, 0, [this.frame, this.words]).setDepth(DEPTH_WORDS).setVisible(false);
    this.draw(this.body);
  }

  /** 规则发生的事（要在 BoatView.handle 之后叫：船家先开口） */
  handle(e: DayEvent): void {
    if (!this.body) return;
    switch (e.type) {
      case 'boatsShown':
        this.two = e.cards.length > 1;
        if (this.p === 1) this.hop = HOP_MS;
        // 雾里只看得见船灯，还看不清要什么
        if (e.hidden !== undefined) this.plan('fogBoat', 0);
        break;
      case 'boatAccepted':
        this.wave = 0;
        this.carrying = true;
        this.goTo(1);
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
        // 还没走过一半路船就走了：离船头太远，不扔，船头那只直接出现
        this.fly = this.basket && this.p >= 0.5 ? { card: e.card ?? 0, age: 0 } : null;
        this.wave = AZHOU_WAVE_MS;
        this.carrying = false;
        // 挥完手再走回炉边。还没走到埠头船就走了的，从半路折回来：走慢一点；再慢就像慢动作了，
        // 剩下的时间多望一会儿船。回到炉边正好是规则说他有空的时刻
        if (this.tend && !this.stay) {
          const pace = Math.max(0.5, this.p);
          this.wave += AZHOU_WALK_MS * (1 - this.p / pace);
          this.goTo(0, pace);
        }
        if (e.how === 'partial') this.plan('partial', AFTER_PARTIAL);
        // 正说着「装满了」：只挥手，不再多喊一句。
        // 靠岸以后才装满的，付钱和开船是同一刻：「齐啦，我拎去」还没轮到说，船已经走了，换成送船的那一句（钱数飘走才说，还照原来等的时间）
        else if (this.saying !== 'full') {
          const moneyWait = this.next?.key === 'full' ? this.next.wait : 0;
          this.plan(e.card === 0 ? 'leaveGrandpa' : 'leave', Math.max(AFTER_BOAT, moneyWait));
        }
        break;
      case 'steamStart':
      case 'steamAddLayer':
        if (e.auto) this.stoke(this.L.steamerX[e.steamer]);
        break;
      case 'potStart':
        if (e.auto) this.stoke(this.L.potX);
        break;
      case 'guestBoatComing':
        this.stay = true;
        this.goTo(1);
        if (this.p === 1) this.hop = HOP_MS;
        break;
      case 'customerArrive':
        if (e.kind !== 'boatman') break;
        this.grandpa = e.id;
        this.plan('grandpaAshore', AFTER_ASHORE);
        break;
      case 'customerSeated':
        if (e.id === this.grandpa) this.plan('grandpaAshore', 0);
        break;
      default:
        return;
    }
    this.draw(this.body);
  }

  /** 每帧，在 BoatView.sync 之后。ranMs：这一帧营业时间走了多少，暂停是 0 */
  sync(ranMs: number): void {
    if (!this.body || ranMs <= 0) return;
    this.clock += ranMs;
    this.hop = Math.max(0, this.hop - ranMs);
    this.fan = Math.max(0, this.fan - ranMs);
    // 挥完手才走：这一帧里挥手剩下的时间接着走，回到炉边的时刻和规则对得上
    const waving = Math.min(this.wave, ranMs);
    this.wave -= waving;
    const step = ((ranMs - waving) / AZHOU_WALK_MS) * this.pace;
    this.p = this.goal > this.p ? Math.min(this.goal, this.p + step) : Math.max(this.goal, this.p - step);
    this.draw(this.body);
    if (this.fly && this.basket) this.throwBasket(this.basket, this.fly, ranMs);
    this.talk(ranMs);
  }

  /** 开门前他自己来说话：他就站在对话框旁边，炉子边上的先不画。说完了再淡出来 */
  setAway(away: boolean): void {
    if (!this.body) return;
    this.body.setVisible(!away);
    if (!away) this.body.scene.tweens.add({ targets: this.body, alpha: { from: 0, to: 1 }, duration: 250 });
  }

  /** 天气给他染的颜色；null 不染。near：在炉边，和客人一样；dock：在埠头，和船一样（不写就都用 near） */
  setShade(near: number | null, dock = near): void {
    this.shade = { near, dock };
    if (this.body) this.dye(this.body, this.route(this.p));
  }

  /** 给浏览器测试看暂停时动没动：会动的东西现在的位置、透明度，排成一串数 */
  debugState(): number[] {
    if (!this.body || !this.box) return [];
    return [this.body.y, this.body.scaleY, this.body.angle, this.basket?.x ?? 0, this.basket?.y ?? 0, this.box.visible ? this.box.alpha : 0, this.talkLeft, this.p];
  }

  // ---------------- 里面的 ----------------

  private goTo(goal: number, pace = 1): void {
    this.goal = goal;
    this.pace = pace;
  }

  /** 给 x 那里的炉子续上了火：朝着它扇一会儿 */
  private stoke(x: number | null): void {
    this.fan = FAN_MS;
    this.fanLeft = x !== null && x < this.route(0).x;
  }

  /** 现在是哪张图；big：近处那套大图 */
  private pose(far: boolean): { tex: string; big: boolean } {
    const pick = (small: string, large: string) => (far ? { tex: this.has(small) ? small : 'azhou_far', big: false } : { tex: large, big: true });
    // 刚离开炉边船就走了（手很快的时候）：没有挥手的大图，站着就好
    if (this.wave > 0) return pick('azhou_far_wave', 'azhou_wait');
    if (this.p === 1) return pick(this.carrying ? 'azhou_far_basket' : 'azhou_far', 'azhou_wait');
    if (this.p === 0) return { tex: this.fan > 0 ? 'azhou_fire' : 'azhou_stove', big: true };
    return pick('azhou_far_walk', 'azhou_walk');
  }

  /** 站、走、小跳、挥手（脚不动，身子左右轻轻摆）、扇火 */
  private draw(body: Phaser.GameObjects.Image): void {
    const at = this.route(this.p);
    const { tex, big } = this.pose(at.far);
    if (tex !== body.texture.key) body.setTexture(tex);
    const k = big ? at.s : at.s * AZHOU_FAR_UP;
    const walking = this.wave <= 0 && this.p > 0 && this.p < 1;
    const up = walking ? BOB_UP * at.s * Math.abs(Math.sin(this.clock / BOB_MS)) : HOP_UP * k * Math.sin((this.hop / HOP_MS) * Math.PI);
    body.setPosition(at.x, at.y + (big ? BIG_SINK * k : 0) - up).setDepth(at.depth);
    body.setScale(k, k * (1 + (walking ? 0 : 0.012 * Math.sin(this.clock / 480))));
    // 原图朝右。在埠头看着左边的船；往回走时朝右；在炉边朝着正续火的那只炉子
    body.setFlipX(this.p === 0 ? this.fanLeft : at.left === (this.goal === 1 || this.wave > 0));
    if (this.wave > 0) body.setAngle(2.6 * Math.sin(this.wave / 95) * Math.min(1, this.wave / 300));
    else if (this.p === 0 && this.fan > 0) body.setAngle(1.3 * Math.sin(this.fan / 80) * Math.min(1, this.fan / 300));
    else body.setAngle(0);
    this.dye(body, at);
  }

  /** 走得越近越像客人的颜色，越远越像船的颜色 */
  private dye(body: Phaser.GameObjects.Image, at: Step): void {
    const [a, b] = [this.route(1).s, this.route(0).s];
    const color = blend(this.shade.dock, this.shade.near, (at.s - a) / (b - a));
    if (color === this.dyed) return;
    this.dyed = color;
    for (const img of [body, this.basket]) {
      if (color === null) img?.clearTint();
      else img?.setTint(color);
    }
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
    const at = this.route(this.p);
    const mine = at.s * AZHOU_FAR_UP;
    const t = f.age / BASKET_MS;
    const from = { x: at.x + HAND.x * mine, y: at.y + HAND.y * mine };
    const to = { x: bow.x, y: bow.y - BOW_UP * k };
    img.setPosition(from.x + (to.x - from.x) * t, from.y + (to.y - from.y) * t - FLY_UP * k * 4 * t * (1 - t)).setDepth(at.depth + 0.05);
    const small = mine * HAND.size;
    // 船头那只多大由 BoatView 定；船比他远，所以 BASKET_K 不能比手里的（AZHOU_K × HAND.size）大
    img.setScale(small + (BASKET_K * k - small) * t).setVisible(true);
  }

  /** 排上一句（后来的顶掉还没说的） */
  private plan(key: Line, wait: number): void {
    if (this.lines[key].length > 0) this.next = { key, wait, waited: 0 };
  }

  private talk(ran: number): void {
    const { box } = this;
    if (!box) return;
    const busy = this.boats.isTalkingNear(this.P.river.azhou.x);
    if (this.talkLeft > 0) {
      this.talkAge += ran;
      // 船家要开口了（或者他自己走远了）：这一句先收起来，两个框不叠在一起
      const cut = busy || this.p < TALK_KEEP;
      this.talkLeft = Math.max(0, (cut ? Math.min(this.talkLeft, YIELD_MS) : this.talkLeft) - ran);
      box.setAlpha(Math.min(1, this.talkAge / FADE_MS, this.talkLeft / (cut ? YIELD_MS : FADE_MS)));
      if (this.talkLeft > 0) return;
      box.setVisible(false);
      this.saying = null;
    }
    const n = this.next;
    if (!n) return;
    n.wait -= ran;
    if (n.wait > 0) return;
    const here = this.p >= TALK_FROM;
    if (busy || !here) {
      n.waited += ran;
      // 不往埠头去的（在炉边、正往回走）：不说了
      if (n.waited > (here ? WAIT_MAX : this.goal === 1 ? WAIT_ROAD : 0)) this.next = null;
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
    words.setText(this.lines[key][i % this.lines[key].length]);
    const w = words.width + SHOUT.pad;
    drawShout(frame, w, 'right');
    const at = azhouShoutAt(w, this.P.boatScale, this.P.river, this.area);
    box.setPosition(at.x, at.y).setAlpha(0).setVisible(true);
    this.saying = key;
    this.talkLeft = TALK_MS;
    this.talkAge = 0;
  }
}
