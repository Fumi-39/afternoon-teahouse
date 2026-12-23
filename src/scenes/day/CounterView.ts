// 柜台：三个茶罐、水壶、茶盘（两个泡茶的位子）、出餐托盘（三格）、（第 2 天起）蒸笼、小木桶。
// 茶盘、托盘、蒸笼上放的东西每帧照着规则的状态画（sync），这样不会和规则对不上；动画（冲水、冒热气、闪光、飞）另外加。
// 蒸笼：空着时泥炉上只有一口锅；点一下放上一笼开始蒸（盖着盖子、冒热气、小圆圈转）；蒸好了打开盖子露出点心。
// 变凉（第 2 天起，docs/rules.md 3.8）：做好的东西都冒热气；快凉了热气又淡又少；凉了不冒热气、颜色发灰发蓝，
// 再挂一个「凉」字小圆牌（不只靠颜色）。茶盘上的小圆牌就挂在打勾的小圆圈那里（点它也算点这样东西）。
// 蒸笼里的点心在炉子上一直是热的（v0.4.5 起，规则里 heat.steam 总是满的），所以蒸笼不会变灰、不挂牌；
// 下面蒸笼那段还是照热度画，规则以后再变也对得上。
// 第二章（docs/rules.md 12.2、12.3）：茶罐换成红茶、熏豆，多一只泥炉陶壶（一壶几碗，和蒸笼一样的进度圈，旁边写着还剩几碗）、
// 一块切糖藕的案板。摆哪几样由 CounterOpts 定，不写就是第一章的样子。
import Phaser from 'phaser';
import type { BoardPlan, DayState, Heat, ItemId, PotPlan, SteamerPlan, Spot, TeaId } from '../../game/rules/types';
import { isHoneyed, itemTexture, steamerTexture, teaTexture } from '../../game/images';
// 名字从第二章的菜单里拿：第一章的东西也都在里面，是同一份
import { CH2_CATALOG } from '../../data/ch2/catalog';
import { COLOR, text } from '../../ui/widgets';
import { COUNTER_TOP, SERVE_GAP, type DayLayout } from './dayLayout';

/** 第一章的三个茶罐 */
export const TEAS: TeaId[] = ['green', 'red', 'chrysanthemum'];
const TEA_LABEL: Record<TeaId, string> = { green: '绿茶', red: '红茶', chrysanthemum: '菊花', smokedBean: '熏豆' };
const CANISTER_TEX: Record<TeaId, string> = { green: 'canister_green', red: 'canister_red', chrysanthemum: 'canister_chrys', smokedBean: 'canister_bean' };

/** 拿起来的东西抬高多少 */
const LIFT = 16;
/** 进度圈：填充的颜色（青绿，和暖色的店堂分得开）、半径 */
const RING_FILL = 0x4f9a7e;
const RING_R = 24;
/** 切糖藕：隔多久落一刀（毫秒） */
const CHOP_EVERY_MS = 330;
/**
 * 切好的那一碟，盘底在案板图（lotus_board）多高的地方：盘子要落在藕前面空着的案板上，不能架在藕上，也不能压着刀。
 * 换了案板的图要重新量：python tools/ch2_art.py measure 会把建议的数打印出来（下面的 POT_AT 也是）
 */
const BOARD_PLATE_UP = 0.22;
/**
 * 蒸笼的底边坐在锅里：从泥炉底边往上泥炉高度的这么多。
 * 蒸笼图底下有 7 像素空白，所以看得见的笼底在泥炉图的第 46 行左右，比锅前沿（第 41 行）低一点，
 * 被盖在上面的锅前沿（stove_front）挡住
 */
const BASKET_SEAT = 0.58;
/**
 * 两层蒸笼（小铺的「双层蒸笼」）：上面那一笼往上挪多少（蒸笼图上的像素，乘 s）。
 * 真的蒸笼一层层叠起来，只有最上面一层有盖子，上面一层的底就坐在下面一层的口沿上（Fumi 2026-12-21 说的）。
 * 所以叠着时下面那一笼用打开的图（没有盖子），往上挪的正好是竹壁的高度：
 * 打开的蒸笼图上口沿那一圈的中心约在第 20 行、底边那一圈的中心约在第 51 行（steamer_xlb、steamer_cake 一样，2026-12-21 量的）。
 * 原来是盖着盖子的图叠上去、挪 0.55 倍图高（约 40 像素），下面那笼的盖子边露出来一条
 */
export const STEAMER_STACK_PX = 31;
/** 泥炉的炉门（烧火的口）在泥炉图上的位置：从底边往上泥炉高度的这么多（小铺的「旺火」在这里画一团火光） */
const FIRE_DOOR = 0.3;
/**
 * 泥炉陶壶是一张图（clay_pot，114×158），这几个点在图上的位置（x 从左边、up 从底边算，占宽、高的几成；2026-12-23 照 e2-23 的 2 号量的；ring 的 up 没用量出来的 .797，那样会盖住壶盖）：
 * 炉口（火画在这里：洞在 x 42～70、y 120～140）、壶嘴（热气从这里冒）、提梁那里（进度圈的圆心：圈套在提梁上，
 * 整个在柜台上，不会抢走桌子的点击）、「×3」写在壶嘴下面。换了陶壶的图（tools/ch2_art.py 的 e2-23）就跑一遍
 * python tools/ch2_art.py measure，把打印出来的那几行抄过来，再截图看一眼火在不在炉口里、热气是不是从壶嘴冒
 */
const POT_AT = {
  fire: { x: 0.496, up: 0.158 },
  spout: { x: 0.895, up: 0.677 },
  ring: { x: 0.504, up: 0.92 },
  count: { x: 0.93, up: 0.337 },
};
/** 陶壶煮到几成才开始冒热气（刚坐上去的水是凉的） */
const POT_BOIL = 0.25;

/** 小铺买的东西在柜台上的样子（docs/rules.md 第 10 节） */
export interface CounterOpts {
  /** 一只蒸笼一次蒸几笼（2：两层叠着画） */
  layers?: number;
  /** 旺火：炉门里的火光更亮、一跳一跳 */
  fire?: boolean;
  /** 水壶的图（长嘴铜壶：kettle_brass；图还没有就用原来的） */
  kettle?: string;
  /** 茶罐从左到右放哪几种茶（不写是第一章的三种；第二章是红茶、熏豆），个数要和 L.canisterX 一样 */
  teas?: TeaId[];
  /** 泥炉上的陶壶（第二章，L.potX 有数时才画） */
  pot?: PotPlan;
  /** 切糖藕的案板（第二章，L.boardX 有数时才画） */
  board?: BoardPlan;
  /** 好炭（茶亭的小铺）：陶壶炉口的火画大一点、亮一点 */
  goodCoal?: boolean;
}
/** 凉了的东西乘上去的颜色（发灰发蓝）；飞去小木桶的那一个也用 */
export const COLD_TINT = 0xa2b2c4;
/** 「凉」字小圆牌的墨色（青灰，和暖色的店堂分得开） */
const COLD_INK = 0x3e5f73;
const COLD_INK_CSS = '#3e5f73';
/** 热度剩不到这么多（docs/rules.md 3.8 的 warmth）：快凉了，热气又淡又少 */
const COOLING_SOON = 1 / 3;

export type CounterHit =
  | { type: 'canister'; tea: TeaId }
  | { type: 'kettle' }
  | { type: 'brew'; index: number }
  | { type: 'serve'; index: number }
  | { type: 'steamer'; index: number }
  | { type: 'honey' }
  | { type: 'bucket' }
  | { type: 'pot' }
  | { type: 'board' };

export class CounterView {
  private readonly scene: Phaser.Scene;
  private readonly L: DayLayout;
  /** 茶罐里是哪几种茶，和 canisters 一一对应 */
  readonly teas: readonly TeaId[];
  readonly canisters: Phaser.GameObjects.Image[] = [];
  readonly kettle: Phaser.GameObjects.Image;
  readonly bucket: Phaser.GameObjects.Image;
  /** 蜜罐（第 3 天起；没有蜜罐的一天是 null） */
  readonly honey: Phaser.GameObjects.Image | null = null;
  private readonly brewDry: Phaser.GameObjects.Image[] = [];
  private readonly brewDone: Phaser.GameObjects.Image[] = [];
  /** 泡茶位上方的进度圈（泡着时顺时针转满一圈；泡好了变成打勾，一闪一闪等玩家点） */
  private readonly rings: Phaser.GameObjects.Graphics[] = [];
  /** 每个进度圈这一帧画在哪里（没画就是 null）：点在圈上也算点这杯茶 */
  private readonly ringPos: ({ x: number; y: number; r: number } | null)[] = [];
  private readonly serveImg: Phaser.GameObjects.Image[] = [];
  private readonly glow: Phaser.GameObjects.Image;
  /** 这一格有东西正飞过来（落地前先不画） */
  private readonly serveHiddenUntil: number[] = [];
  private readonly brewHiddenUntil: number[] = [];
  private nextSteam: number[] = [];
  readonly stoves: Phaser.GameObjects.Image[] = [];
  /** 泥炉上的那一笼（空着时藏起来） */
  private readonly baskets: Phaser.GameObjects.Image[] = [];
  private readonly steamRings: Phaser.GameObjects.Graphics[] = [];
  private readonly steamRingPos: ({ x: number; y: number; r: number } | null)[] = [];
  /** 一次蒸了不止一笼时，蒸好的还剩几笼（×2） */
  private readonly steamCount: Phaser.GameObjects.Text[] = [];
  private nextPuff: number[] = [];
  /** 一笼刚放上锅时往下落的那一小段（sync 每帧按它画；不能直接动图的 y，sync 每帧都会重新摆一次） */
  private readonly basketDrop: { y: number }[] = [];
  private readonly cookMs: number[] = [];
  /** 两层蒸笼时上面那一笼（没买就是空数组） */
  private readonly upper: Phaser.GameObjects.Image[] = [];
  /** 蒸着时多放上去的那一笼往下落、淡入的那一小段（和 basketDrop 一样由 sync 每帧照着画） */
  private readonly upperDrop: { y: number; a: number }[] = [];
  /** 这一帧最上面那一笼比只有一笼时高多少（飞出去的起点用） */
  private readonly stackUp: number[] = [];
  private readonly layers: number;
  /** 「凉」字小圆牌：茶盘每个位子、每只蒸笼、出餐台每一格各一个 */
  private readonly brewTag: Phaser.GameObjects.Container[] = [];
  private readonly steamTag: Phaser.GameObjects.Container[] = [];
  private readonly serveTag: Phaser.GameObjects.Container[] = [];
  /**
   * 出餐台上的「凉」字小圆牌这一帧挂在哪里（没挂就是 null）：点在牌子上也算点这样东西。
   * 牌子挂在东西上方，高的茶杯拿起来时会伸到柜台上沿以上，和茶桌叠在一起（v0.3.3 复查时发现点牌子上沿算成了点客人）
   */
  private readonly serveTagPos: ({ x: number; y: number; r: number } | null)[] = [];
  /** 出餐台上热的东西下一缕热气什么时候冒 */
  private readonly nextServeSteam: number[] = [];
  /** 这一格到 until 以前、放的还是 after 时，先照旧画成 item（淋蜜时蜜滴还没落到，先画原味的） */
  private readonly serveShowAs: ({ item: ItemId; after: ItemId; until: number } | null)[] = [];
  /** 出餐台每一格上的「蜜」字小圆牌（淋了蜜的桂花糕才显示） */
  private readonly serveHoney: Phaser.GameObjects.Container[] = [];
  /** 泥炉上的陶壶（炉子和壶是一张图）、切糖藕的案板（第二章；没有就是 null） */
  readonly clayPot: Phaser.GameObjects.Image | null = null;
  readonly board: Phaser.GameObjects.Image | null = null;
  private readonly potCookMs: number = 1;
  private readonly goodCoal: boolean;
  /** 炉口的火：一团光和里面的火苗 */
  private readonly potFire: { glow: Phaser.GameObjects.Image; flame: Phaser.GameObjects.Graphics } | null = null;
  private readonly potRing: Phaser.GameObjects.Graphics | null = null;
  private potRingPos: { x: number; y: number; r: number } | null = null;
  /** 壶里还剩几碗（×3） */
  private readonly potCount: Phaser.GameObjects.Text | null = null;
  private nextPotSteam = 0;
  private readonly cutMs: number = 1;
  private readonly boardRing: Phaser.GameObjects.Graphics | null = null;
  private boardRingPos: { x: number; y: number; r: number } | null = null;
  /** 案板上切好的那一碟（切好了、还没端走时才画） */
  private readonly boardPlate: Phaser.GameObjects.Image | null = null;
  /** 已经落到第几刀；「还在切时又点」晃的那一小段先不落刀 */
  private lastChop = -1;
  private chopQuietUntil = 0;
  /**
   * 从陶壶、案板直接拿在手上的那一碗、那一碟（出餐台满了的时候）：壶和案板本身不动，
   * 另外画一样在它前面、抬高一点，看得出手上拿着什么
   */
  private readonly inHand: Phaser.GameObjects.Image | null = null;
  /** 跟着天气染色的：炉子、茶罐、托盘这些家什。做好的吃的、写的字不在里面 */
  private readonly wares: Phaser.GameObjects.Image[];

  constructor(scene: Phaser.Scene, L: DayLayout, steamers: SteamerPlan[] = [], opts: CounterOpts = {}) {
    this.scene = scene;
    this.L = L;
    const s = L.s;
    const D = 40;
    this.layers = Math.max(1, Math.floor(opts.layers ?? 1));
    this.goodCoal = opts.goodCoal === true;

    this.teas = (opts.teas ?? TEAS).slice(0, L.canisterX.length);
    this.teas.forEach((tea, i) => {
      const img = scene.add.image(L.canisterX[i], L.baseY, CANISTER_TEX[tea]).setOrigin(0.5, 1).setScale(s).setDepth(D);
      this.canisters.push(img);
      // 茶罐下面写名字（不只靠颜色认）
      text(scene, L.canisterX[i], L.baseY + 2, TEA_LABEL[tea], 18, { bold: true, color: COLOR.ink, stroke: COLOR.cream, strokePx: 7 })
        .setOrigin(0.5, 0)
        .setDepth(D);
    });
    const kettleTex = opts.kettle && scene.textures.exists(opts.kettle) ? opts.kettle : 'kettle';
    this.kettle = scene.add.image(L.kettleX, L.baseY, kettleTex).setOrigin(0.5, 1).setScale(s).setDepth(D);
    const teaTray = scene.add.image(L.teaTrayX, L.baseY, 'tray_tea').setOrigin(0.5, 1).setScale(s).setDepth(D - 1);
    // 第 3 天起窄屏上托盘横着拉宽一点（dayLayout 的 serveTrayScaleX），三格才放得下
    const serveTray = scene.add.image(L.serveTrayX, L.baseY, 'tray_serve').setOrigin(0.5, 1).setScale(L.serveTrayScaleX, s).setDepth(D - 1);
    this.bucket = scene.add.image(L.bucketX, L.baseY, 'bucket').setOrigin(0.5, 1).setScale(s).setDepth(D);
    this.wares = [...this.canisters, this.kettle, teaTray, serveTray, this.bucket];
    if (L.honeyX !== null) {
      // 深度 D + 4.5：拿起来时后面那团暖光（D + 4）画在蜜罐后面，不盖住蜜罐；比出餐台上的东西（D + 5）低
      this.honey = scene.add.image(L.honeyX, L.baseY, 'honey_pot').setOrigin(0.5, 1).setScale(s).setDepth(D + 4.5);
      // 蜜罐下面也写名字（和茶罐、蒸笼一样，不只靠图认）
      this.wares.push(this.honey);
      text(scene, L.honeyX, L.baseY + 2, '桂花蜜', 18, { bold: true, color: COLOR.ink, stroke: COLOR.cream, strokePx: 7 })
        .setOrigin(0.5, 0)
        .setDepth(D);
    }

    if (opts.board && L.boardX !== null) {
      this.board = scene.add.image(L.boardX, L.baseY, 'lotus_board').setOrigin(0.5, 1).setScale(s).setDepth(D);
      this.wares.push(this.board);
      this.nameTag(L.boardX, '糖藕', D);
      this.cutMs = opts.board.cutMs ?? 1;
      this.boardPlate = scene.add.image(L.boardX, L.baseY, 'lotus').setOrigin(0.5, 1).setDepth(D + 0.5).setVisible(false);
      this.boardRing = scene.add.graphics().setDepth(D + 7);
    }
    if (opts.pot && L.potX !== null) {
      const pot = scene.add.image(L.potX, L.baseY, 'clay_pot').setOrigin(0.5, 1).setScale(s).setDepth(D);
      this.clayPot = pot;
      this.wares.push(pot);
      this.potCookMs = opts.pot.cookMs;
      this.nameTag(L.potX, CH2_CATALOG.items[opts.pot.item].name, D);
      const fire = this.potPoint('fire');
      this.potFire = {
        glow: scene.add.image(fire.x, fire.y, 'glow').setDepth(D + 0.6).setBlendMode(Phaser.BlendModes.ADD).setTint(0xff9a3c).setVisible(false),
        flame: scene.add.graphics().setPosition(fire.x, fire.y).setDepth(D + 0.5).setVisible(false),
      };
      this.potRing = scene.add.graphics().setDepth(D + 7);
      const c = this.potPoint('count');
      this.potCount = text(scene, c.x, c.y, '', 20, { bold: true, color: COLOR.red, stroke: COLOR.cream, strokePx: 7 })
        .setOrigin(0.5)
        .setDepth(D + 8)
        .setVisible(false);
    }
    if (this.clayPot || this.board) {
      this.inHand = scene.add.image(0, 0, 'tea_red').setOrigin(0.5, 1).setDepth(D + 5).setVisible(false);
    }

    // 选中时东西后面的一团暖光
    this.glow = scene.add.image(0, 0, 'glow').setDepth(D + 4).setVisible(false).setBlendMode(Phaser.BlendModes.ADD);
    scene.tweens.add({ targets: this.glow, alpha: { from: 0.55, to: 0.95 }, duration: 600, yoyo: true, repeat: -1, ease: 'Sine.inOut' });

    for (let i = 0; i < L.brewX.length; i++) {
      this.brewDry.push(scene.add.image(L.brewX[i], L.brewY, 'tea_green_dry').setOrigin(0.5, 1).setScale(s).setDepth(D + 5).setVisible(false));
      this.brewDone.push(scene.add.image(L.brewX[i], L.brewY, 'tea_green').setOrigin(0.5, 1).setScale(s).setDepth(D + 6).setVisible(false));
      this.rings.push(scene.add.graphics().setDepth(D + 7));
      this.ringPos.push(null);
      this.brewHiddenUntil.push(0);
      this.nextSteam.push(0);
      this.brewTag.push(this.makeColdTag(D + 8));
    }
    steamers.forEach((p, i) => {
      const x = L.steamerX[i];
      const stove = scene.add.image(x, L.baseY, 'stove').setOrigin(0.5, 1).setScale(s).setDepth(D);
      this.stoves.push(stove);
      // 锅的前沿和外壁（stove_front，tools/day1_art.py 从泥炉的图里切出来的）再画一层盖在蒸笼上面：
      // 笼底藏在锅沿后面，看起来是坐在锅里，不是摆在锅前面（2026-12-19）。它只留泥炉完全不透明的地方、
      // 颜色和泥炉逐像素一样，空着时叠上去看不出来（泥炉边上半透明的那一圈不会叠两遍变深）
      const front = scene.add.image(x, L.baseY, 'stove_front').setOrigin(0.5, 1).setScale(s).setDepth(D + 5.5);
      this.wares.push(stove, front);
      this.baskets.push(scene.add.image(x, this.basketBottom(), 'steamer_lid').setOrigin(0.5, 1).setScale(s).setDepth(D + 5).setVisible(false));
      // 两层：上面那一笼画在锅前沿（D + 5.5）上面，它不在锅里；它的底压在下面那一笼的口沿上（画在下面那一笼上面）
      if (this.layers >= 2) {
        this.upper.push(scene.add.image(x, this.basketBottom(), 'steamer_lid').setOrigin(0.5, 1).setScale(s).setDepth(D + 5.6).setVisible(false));
        this.upperDrop.push({ y: 0, a: 1 });
      }
      this.stackUp.push(0);
      if (opts.fire) this.makeFire(stove, D + 5.7);
      // 泥炉下面写蒸的是什么（和茶罐一样，不只靠图认）
      text(scene, x, L.baseY + 2, CH2_CATALOG.items[p.item].name, 18, { bold: true, color: COLOR.ink, stroke: COLOR.cream, strokePx: 7 })
        .setOrigin(0.5, 0)
        .setDepth(D);
      this.steamRings.push(scene.add.graphics().setDepth(D + 7));
      this.steamRingPos.push(null);
      this.steamCount.push(
        text(scene, x + 58 * s, this.basketBottom() - 20 * s, '', 20, { bold: true, color: COLOR.red, stroke: COLOR.cream, strokePx: 7 })
          .setOrigin(0.5)
          .setDepth(D + 8)
          .setVisible(false),
      );
      this.nextPuff.push(0);
      this.basketDrop.push({ y: 0 });
      this.cookMs.push(p.cookMs);
      this.steamTag.push(this.makeColdTag(D + 8));
    });
    for (let i = 0; i < L.serveX.length; i++) {
      this.serveImg.push(scene.add.image(L.serveX[i], L.serveY, 'tea_green').setOrigin(0.5, 1).setScale(s * L.serveScale).setDepth(D + 5).setVisible(false));
      this.serveHiddenUntil.push(0);
      this.nextServeSteam.push(0);
      this.serveTag.push(this.makeColdTag(D + 8));
      this.serveTagPos.push(null);
      this.serveShowAs.push(null);
      this.serveHoney.push(this.makeHoneyTag(D + 8));
    }
  }

  /** 柜台上一样东西下面写的名字（不只靠图认） */
  private nameTag(x: number, name: string, depth: number): void {
    text(this.scene, x, this.L.baseY + 2, name, 18, { bold: true, color: COLOR.ink, stroke: COLOR.cream, strokePx: 7 })
      .setOrigin(0.5, 0)
      .setDepth(depth);
  }

  /** 陶壶图上的一个点（POT_AT）在画面里的位置 */
  private potPoint(which: keyof typeof POT_AT): { x: number; y: number } {
    const pot = this.clayPot;
    const at = POT_AT[which];
    const x = this.L.potX ?? 0;
    return pot ? { x: x + (at.x - 0.5) * pot.displayWidth, y: this.L.baseY - at.up * pot.displayHeight } : { x, y: this.L.baseY };
  }

  /**
   * 一个「蜜」字小圆牌：蜜色的圆、深茶色的边和字（比「凉」小一点）。出餐台上淋了蜜的桂花糕（和第二章的糖藕）左上角挂一个，
   * 和客人点单气泡里的一样：原味、淋蜜不只靠颜色分（CLAUDE.md 第 2 节）
   */
  private makeHoneyTag(depth: number): Phaser.GameObjects.Container {
    const r = this.tagR() * 0.8;
    const g = this.scene.add.graphics();
    g.fillStyle(0xf6d27a, 0.97);
    g.fillCircle(0, 0, r);
    g.lineStyle(Math.max(2, 3 * this.L.s), 0x8a4a12, 1);
    g.strokeCircle(0, 0, r);
    const t = text(this.scene, 0, 1, '蜜', 14, { bold: true, color: '#7a3c0e' }).setOrigin(0.5);
    return this.scene.add.container(0, 0, [g, t]).setDepth(depth).setVisible(false);
  }

  /** 「凉」字小圆牌的半径（和打勾的小圆圈一样大，挂在同一个地方） */
  private tagR(): number {
    return (RING_R + 5) * this.L.s;
  }

  /** 一个「凉」字小圆牌：宣纸色的圆、青灰的边和字（藏着，sync 里按状态显示） */
  private makeColdTag(depth: number): Phaser.GameObjects.Container {
    const r = this.tagR();
    const g = this.scene.add.graphics();
    g.fillStyle(COLOR.creamN, 0.97);
    g.fillCircle(0, 0, r);
    g.lineStyle(Math.max(2, 4 * this.L.s), COLD_INK, 1);
    g.strokeCircle(0, 0, r);
    const t = text(this.scene, 0, 1, '凉', 17, { bold: true, color: COLD_INK_CSS }).setOrigin(0.5);
    return this.scene.add.container(0, 0, [g, t]).setDepth(depth).setVisible(false);
  }

  /**
   * 热气按热度冒（docs/rules.md 3.8）：凉了不冒（null）；快凉了间隔拉长、热气小一点淡一点；
   * 不会凉的一天（第 1 天）一直是热的
   */
  private steamStyle(h: Heat | undefined): { every: number; big: number; alpha: number } | null {
    if (h?.cold) return null;
    if (h && h.warmth < COOLING_SOON) return { every: 2.2, big: 0.75, alpha: 0.45 };
    return { every: 1, big: 1, alpha: 1 };
  }

  /** 每帧：照着规则的状态画茶盘和托盘；selected 是玩家拿起来的那一样；potHeld：拿着的是蜜罐（selected 是 null） */
  sync(state: DayState, brewMs: number, selected: Spot | null, potHeld = false): void {
    const now = this.scene.time.now;
    const L = this.L;
    let glowAt: { x: number; y: number; w: number; h: number } | null = null;
    // 拿起来的蜜罐后面也有一团暖光（蜜罐的高度由 setPotHeld 的动画管，这里只跟着它画光）
    const pot = this.honey;
    if (potHeld && pot) glowAt = { x: pot.x, y: pot.y - pot.displayHeight / 2, w: pot.displayWidth, h: pot.displayHeight };

    state.brew.forEach((slot, i) => {
      const dry = this.brewDry[i];
      const done = this.brewDone[i];
      const isSel = selected?.at === 'brew' && selected.index === i;
      const y = L.brewY - (isSel ? LIFT : 0);
      const ring = this.rings[i];
      ring.clear();
      this.ringPos[i] = null;
      const tag = this.brewTag[i];
      tag.setVisible(false);
      if (slot.phase === 'empty' || !slot.tea || now < this.brewHiddenUntil[i]) {
        dry.setVisible(false);
        done.setVisible(false);
        return;
      }
      const heat = slot.phase === 'ready' ? state.heat.brew[i] : undefined;
      const cold = heat?.cold === true;
      dry.setTexture(teaTexture(slot.tea, false)).setVisible(slot.phase !== 'ready').setY(y);
      done.setTexture(teaTexture(slot.tea, true)).setY(y);
      if (cold) done.setTint(COLD_TINT);
      else done.clearTint();
      if (slot.phase === 'leaves') done.setVisible(false);
      else if (slot.phase === 'brewing') done.setVisible(true).setAlpha(Math.min(1, slot.elapsedMs / Math.max(1, brewMs)));
      else done.setVisible(true).setAlpha(1);
      // 泡着、泡好了都冒热气（快凉了又淡又少，凉了不冒）
      const st = this.steamStyle(heat);
      if ((slot.phase === 'brewing' || slot.phase === 'ready') && st && now >= this.nextSteam[i]) {
        this.nextSteam[i] = now + 520 * st.every;
        this.steam(L.brewX[i], y - done.displayHeight * 0.85, st.big, st.alpha);
      }
      if (isSel) glowAt = { x: L.brewX[i], y: y - done.displayHeight / 2, w: done.displayWidth, h: done.displayHeight };
      // 拿在手上的也照样画（泡好了打勾），不然看不出泡好了没有；凉了：打勾的小圆圈换成「凉」字小圆牌
      const top = y - done.displayHeight;
      if (slot.phase === 'brewing') this.ringPos[i] = this.drawRing(ring, L.brewX[i], top, slot.elapsedMs / Math.max(1, brewMs), false, now);
      else if (cold) this.ringPos[i] = this.showTag(tag, L.brewX[i], this.ringY(top));
      else if (slot.phase === 'ready') this.ringPos[i] = this.drawRing(ring, L.brewX[i], top, 1, true, now);
    });

    state.steam.forEach((slot, i) => {
      const basket = this.baskets[i];
      if (!basket) return;
      const ring = this.steamRings[i];
      ring.clear();
      this.steamRingPos[i] = null;
      const isSel = selected?.at === 'steam' && selected.index === i;
      const tag = this.steamTag[i];
      tag.setVisible(false);
      const upper = this.upper[i];
      if (slot.phase === 'idle') {
        basket.setVisible(false);
        upper?.setVisible(false);
        this.stackUp[i] = 0;
        this.steamCount[i].setVisible(false);
        return;
      }
      const heat = slot.phase === 'ready' ? state.heat.steam[i] : undefined;
      const cold = heat?.cold === true;
      const x = L.steamerX[i];
      // 两层蒸笼：蒸着几笼、蒸好了还剩几笼就画几笼（蒸着时再点一下多放的那一笼叠在上面；端走上面那一笼，下面那一笼露出来）
      const stacked = !!upper && slot.count >= 2;
      const drop = this.basketDrop[i]?.y ?? 0;
      let y: number;
      let topImg = basket;
      if (stacked) {
        // 下面那一笼坐在锅里，没有盖子（盖子在最上面那一笼上），口沿被上面那一笼的底压着；拿起来的是上面那一笼，
        // 拿起来时露出下面那一笼里的点心（蒸好了才拿得起来，所以画打开的图正好）。
        // 上面那一笼刚放上去、还在淡入时，下面那一笼先照旧盖着盖子（不然淡入的那一下会透出里面），淡入完（0.16 秒）就换成打开的图（这时上面那笼已经落下来盖住口沿了）
        const lowY = this.basketBottom() + drop;
        const ud = this.upperDrop[i];
        basket.setTexture(ud.a >= 1 ? steamerTexture(slot.item, true) : 'steamer_lid').setVisible(true).setY(lowY);
        this.stackUp[i] = STEAMER_STACK_PX * L.s;
        y = lowY - this.stackUp[i] - (isSel ? LIFT : 0) + ud.y;
        upper.setTexture(steamerTexture(slot.item, slot.phase === 'ready')).setVisible(true).setY(y).setAlpha(basket.alpha * ud.a);
        topImg = upper;
      } else {
        upper?.setVisible(false);
        this.stackUp[i] = 0;
        y = this.basketBottom() - (isSel ? LIFT : 0) + drop;
        basket.setTexture(steamerTexture(slot.item, slot.phase === 'ready')).setVisible(true).setY(y);
      }
      for (const b of stacked ? [basket, upper] : [basket]) {
        if (cold) b.setTint(COLD_TINT);
        else b.clearTint();
      }
      const top = y - topImg.displayHeight;
      // 在蒸：热气一阵一阵往上冒（比泡茶的大、密）；蒸好了：慢慢冒（在炉子上一直是热的，v0.4.5 起）
      const st = this.steamStyle(heat);
      if (st && now >= this.nextPuff[i]) {
        this.nextPuff[i] = now + (slot.phase === 'steaming' ? 300 : 650 * st.every);
        this.steam(x + Phaser.Math.Between(-36, 36) * L.s, top + 18 * L.s, (slot.phase === 'steaming' ? 1.25 : 0.9) * st.big, st.alpha);
      }
      const cook = this.cookMs[i] ?? 1;
      if (slot.phase === 'steaming') this.steamRingPos[i] = this.drawRing(ring, x, top, slot.elapsedMs / Math.max(1, cook), false, now);
      else if (cold) this.steamRingPos[i] = this.showTag(tag, x, this.ringY(top));
      else this.steamRingPos[i] = this.drawRing(ring, x, top, 1, true, now);
      const n = slot.phase === 'ready' ? slot.count : 0;
      this.steamCount[i].setVisible(n > 1).setText(`×${n}`).setY(y - 20 * L.s);
      if (isSel) glowAt = { x, y: y - topImg.displayHeight / 2, w: topImg.displayWidth, h: topImg.displayHeight };
    });

    state.serve.forEach((item, i) => {
      const img = this.serveImg[i];
      const isSel = selected?.at === 'serve' && selected.index === i;
      const tag = this.serveTag[i];
      tag.setVisible(false);
      this.serveTagPos[i] = null;
      const honeyTag = this.serveHoney[i];
      honeyTag.setVisible(false);
      if (!item || now < this.serveHiddenUntil[i]) {
        img.setVisible(false);
        return;
      }
      const heat = state.heat.serve[i];
      const y = L.serveY - (isSel ? LIFT : 0);
      // 淋蜜时蜜滴还没落到：先照旧画原味的
      const as = this.serveShowAs[i];
      const shown = as && now < as.until && as.after === item ? as.item : item;
      img.setTexture(itemTexture(shown)).setScale(this.serveItemScale(shown)).setVisible(true).setY(y);
      if (heat?.cold) {
        img.setTint(COLD_TINT);
        // 出餐台上没有小圆圈：小圆牌挂在这样东西的正上方，下半个圆压着东西的上沿
        this.serveTagPos[i] = this.showTag(tag, L.serveX[i], y - img.displayHeight - this.tagR() * 0.35);
      } else {
        img.clearTint();
        // 淋了蜜的（蜜滴落到以后）：左上角挂「蜜」字小圆牌（凉了就只挂「凉」：反正只能倒掉）
        if (isHoneyed(shown)) {
          const r = this.tagR() * 0.8;
          honeyTag.setPosition(L.serveX[i] - img.displayWidth / 2 + r * 0.6, y - img.displayHeight + r * 0.1).setVisible(true);
        }
      }
      // 出餐台上热的东西也冒一小缕热气（快凉了又淡又少）；糖藕本来就是凉吃的，不冒
      const st = CH2_CATALOG.items[item].neverCools ? null : this.steamStyle(heat);
      if (st && now >= this.nextServeSteam[i]) {
        this.nextServeSteam[i] = now + 800 * st.every;
        this.steam(L.serveX[i], y - img.displayHeight * 0.8, 0.7 * st.big, st.alpha);
      }
      if (isSel) glowAt = { x: L.serveX[i], y: y - img.displayHeight / 2, w: img.displayWidth, h: img.displayHeight };
    });

    this.syncPot(state, now);
    this.syncBoard(state, now, selected);
    const hand = this.syncInHand(state, selected);
    if (hand) glowAt = hand;

    const g = glowAt as { x: number; y: number; w: number; h: number } | null;
    if (g) {
      // 光圈按高度算；扁的东西（照柜台角度画的蒸笼、小笼包，约 2:1）再按宽度保底，左右也露得出光。
      // 茶杯的宽高比都不超过 1.27（=1.9/1.5；最宽的菊花茶 120×99 是 1.21），按高度那个大，光圈和以前一样
      // （2026-12-19 复查时发现扁的东西光圈比东西还窄）。换茶的图时留意这个比例
      const d = Math.max(g.h * 1.9, g.w * 1.5);
      this.glow.setVisible(true).setPosition(g.x, g.y).setDisplaySize(d, d);
    } else {
      this.glow.setVisible(false);
    }
  }

  /** 每帧：陶壶（docs/rules.md 12.2）。空着：没有火、不冒气；在煮：火旺、进度圈、水开了冒气；煮好了：小火温着、打勾、写着还剩几碗 */
  private syncPot(state: DayState, now: number): void {
    const { potFire: fire, potRing: ring, potCount: count } = this;
    const pot = state.pot;
    this.potRingPos = null;
    if (!pot || !fire || !ring || !count) return;
    const s = this.L.s;
    ring.clear();
    const on = pot.phase !== 'idle';
    fire.glow.setVisible(on);
    fire.flame.setVisible(on).clear();
    count.setVisible(pot.phase === 'ready');
    if (!on) return;

    // 火苗跟着时间一跳一跳（两个快慢不一样的摆动叠起来，不像钟摆）
    const cooking = pot.phase === 'cooking';
    // 好炭：火大一圈、光亮一截，芯子发白；再大就烧到炉口外面去了
    const coal = this.goodCoal ? { size: 1.22, glow: 1.3, bright: 1.3 } : { size: 1, glow: 1, bright: 1 };
    const big = (cooking ? 1 : 0.68) * coal.size;
    const flick = 0.9 + 0.07 * Math.sin(now / 83) + 0.05 * Math.sin(now / 47);
    // 光只照亮炉口那一圈，再大整只炉子都会发橙
    const w = (cooking ? 88 : 66) * coal.glow * s * flick;
    fire.glow.setDisplaySize(w, w * 0.85).setAlpha((cooking ? 0.75 : 0.5) * coal.bright * flick);
    this.drawFlame(fire.flame, 12 * s * big, 20 * s * big * flick, 0xf07a24, 2 * s * Math.sin(now / 131));
    this.drawFlame(fire.flame, 7 * s * big, 12 * s * big * flick, 0xffd76a, 1.2 * s * Math.sin(now / 97));
    if (this.goodCoal) this.drawFlame(fire.flame, 4 * s * big, 7 * s * big * flick, 0xfff3c4, 0.6 * s * Math.sin(now / 97));

    const frac = cooking ? Math.min(1, pot.elapsedMs / Math.max(1, this.potCookMs)) : 1;
    if (frac >= POT_BOIL && now >= this.nextPotSteam) {
      this.nextPotSteam = now + (cooking ? 330 : 700);
      const spout = this.potPoint('spout');
      this.steam(spout.x, spout.y, cooking ? 0.7 + 0.4 * frac : 0.7);
    }
    // 进度圈的圆心正好在提梁顶上（drawRing 是按「东西的顶」往上摆的，所以倒着算回去）
    const at = this.potPoint('ring');
    this.potRingPos = this.drawRing(ring, at.x, at.y + (at.y - this.ringY(at.y)), frac, !cooking, now);
    count.setText(`×${pot.bowls}`);
  }

  /**
   * 每帧：案板（docs/rules.md 12.3）。在切：案板一下一下轻轻震、上面转进度圈；切好了：案板上放着一碟、打勾。
   * 圈的位置按放着一碟的时候算，切着、切好了都在同一个地方，不跳
   */
  private syncBoard(state: DayState, now: number, selected: Spot | null): void {
    const { boardRing: ring, boardPlate: plate } = this;
    const board = state.board;
    this.boardRingPos = null;
    if (!board || !ring || !plate) return;
    ring.clear();
    const ready = board.phase === 'ready';
    // 拿在手上的那一碟由 syncInHand 画
    plate.setVisible(ready && selected?.at !== 'board');
    if (board.phase === 'idle') return;
    const p = this.spotPos({ at: 'board', index: 0 }, board.item);
    const scale = this.serveItemScale(board.item);
    const h = (this.scene.textures.get(itemTexture(board.item)).getSourceImage().height as number) * scale;
    plate.setTexture(itemTexture(board.item)).setScale(scale).setPosition(p.x, p.y + h / 2);
    // 跟着切了多久落刀，不看画面的钟：暂停、打烊时规则的时间停了，刀也停
    const chop = Math.floor(board.elapsedMs / CHOP_EVERY_MS);
    if (!ready && chop !== this.lastChop) {
      this.lastChop = chop;
      if (now >= this.chopQuietUntil) this.squash(this.board, 0.94);
    }
    const up = ready && selected?.at === 'board' ? LIFT : 0;
    this.boardRingPos = this.drawRing(ring, p.x, p.y - h / 2 - up, board.elapsedMs / Math.max(1, this.cutMs), ready, now);
  }

  /** 一朵火苗：下面圆、上面尖，尖头往旁边歪 lean；底在 (0, 0) 附近 */
  private drawFlame(g: Phaser.GameObjects.Graphics, r: number, h: number, color: number, lean: number): void {
    const n = 14;
    const pts: Phaser.Types.Math.Vector2Like[] = [];
    // 从底边中间往右绕一圈：越往上越窄，尖头收在 (lean, −h)
    for (let i = 0; i <= n; i++) {
      const t = (i / n) * Math.PI;
      const up = (1 - Math.cos(t)) / 2;
      pts.push({ x: Math.sin(t) * r * (1 - 0.45 * up) + lean * up * up, y: r * 0.5 - (h + r * 0.5) * up });
    }
    for (let i = n - 1; i > 0; i--) {
      const t = (i / n) * Math.PI;
      const up = (1 - Math.cos(t)) / 2;
      pts.push({ x: -Math.sin(t) * r * (1 - 0.45 * up) + lean * up * up, y: r * 0.5 - (h + r * 0.5) * up });
    }
    g.fillStyle(color, 1).fillPoints(pts, true);
  }

  /** 每帧：从陶壶、案板直接拿在手上的那一样（拿着才画）；返回它的范围，后面垫一团暖光 */
  private syncInHand(state: DayState, selected: Spot | null): { x: number; y: number; w: number; h: number } | null {
    const img = this.inHand;
    if (!img) return null;
    const item: ItemId | null =
      selected?.at === 'pot' && state.pot?.phase === 'ready' ? state.pot.item : selected?.at === 'board' && this.board && (!state.board || state.board.phase === 'ready') ? 'lotus' : null;
    if (!item || !selected) {
      img.setVisible(false);
      return null;
    }
    const p = this.spotPos(selected, item, true);
    img.setTexture(itemTexture(item)).setScale(this.serveItemScale(item)).setVisible(true);
    img.setPosition(p.x, p.y + img.displayHeight / 2);
    return { x: p.x, y: p.y, w: img.displayWidth, h: img.displayHeight };
  }

  /**
   * 画进度圈：cx、top 是茶杯顶上的中点。frac 是泡了几成（从 12 点钟方向顺时针填）；
   * done 为 true 时画满一圈再打个勾（不只靠颜色：形状也不一样），一闪一闪。返回圈的圆心和外半径。
   */
  private drawRing(g: Phaser.GameObjects.Graphics, cx: number, top: number, frac: number, done: boolean, now: number): { x: number; y: number; r: number } {
    const s = this.L.s;
    const r = RING_R * s;
    const cy = this.ringY(top);
    const f = Math.max(0, Math.min(1, frac));
    g.setAlpha(done ? 0.8 + 0.2 * Math.sin(now / 220) : 1);
    // 宣纸色的底、深茶色的边
    g.fillStyle(COLOR.creamN, 0.95);
    g.fillCircle(cx, cy, r + 5 * s);
    if (f > 0) {
      g.fillStyle(RING_FILL, 1);
      if (f >= 1) g.fillCircle(cx, cy, r);
      else {
        g.slice(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + f * Math.PI * 2, false);
        g.fillPath();
      }
    }
    g.lineStyle(Math.max(2, 4 * s), COLOR.inkN, 0.9);
    g.strokeCircle(cx, cy, r + 5 * s);
    if (done) {
      g.lineStyle(Math.max(3, 6 * s), COLOR.creamN, 1);
      g.beginPath();
      g.moveTo(cx - r * 0.48, cy + r * 0.02);
      g.lineTo(cx - r * 0.12, cy + r * 0.38);
      g.lineTo(cx + r * 0.5, cy - r * 0.34);
      g.strokePath();
    }
    return { x: cx, y: cy, r: r + 5 * s };
  }

  /** 进度圈（和「凉」字小圆牌）的圆心高度：top 是东西顶上 */
  private ringY(top: number): number {
    return top - RING_R * this.L.s - 14 * this.L.s;
  }

  /** 把「凉」字小圆牌摆到 (x, y)（圆心）显示出来；返回圆心和半径（点在牌子上也算点这样东西） */
  private showTag(tag: Phaser.GameObjects.Container, x: number, y: number): { x: number; y: number; r: number } {
    tag.setPosition(x, y).setVisible(true);
    return { x, y, r: this.tagR() };
  }

  /** 刚凉的那一刻：小圆牌「噗」地弹出来（sync 只管位置和显不显示，不碰大小） */
  coldPop(spot: Spot): void {
    // 陶壶里的一直是热的、案板上的糖藕不会凉，都没有「凉」字小圆牌
    if (spot.at === 'pot' || spot.at === 'board') return;
    const tag = spot.at === 'brew' ? this.brewTag[spot.index] : spot.at === 'steam' ? this.steamTag[spot.index] : this.serveTag[spot.index];
    if (!tag) return;
    this.scene.tweens.killTweensOf(tag);
    tag.setScale(0.3);
    this.scene.tweens.add({ targets: tag, scale: 1, duration: 320, ease: 'Back.out' });
  }

  /**
   * 点在哪个泡茶位、蒸笼的进度圈（或「凉」字小圆牌）上，或者出餐台上的「凉」字小圆牌上
   * （圈外再宽 14，手指点偏一点也算）；没有就是 null。
   * 手上拿着东西时，柜台上沿以上只认画出来的圈：端着茶去点中间那张桌子的桌腿，不被圈抢走。
   */
  ringAt(x: number, y: number, holding = false): CounterHit | null {
    const pad = holding && y < COUNTER_TOP ? 2 : 14;
    const on = (p: { x: number; y: number; r: number } | null) => p !== null && Math.hypot(x - p.x, y - p.y) <= p.r + pad;
    for (let i = 0; i < this.ringPos.length; i++) {
      if (on(this.ringPos[i])) return { type: 'brew', index: i };
    }
    for (let i = 0; i < this.steamRingPos.length; i++) {
      if (on(this.steamRingPos[i])) return { type: 'steamer', index: i };
    }
    if (on(this.potRingPos)) return { type: 'pot' };
    if (on(this.boardRingPos)) return { type: 'board' };
    for (let i = 0; i < this.serveTagPos.length; i++) {
      if (on(this.serveTagPos[i])) return { type: 'serve', index: i };
    }
    return null;
  }

  /** 蒸笼的底边（坐在泥炉的锅里） */
  private basketBottom(): number {
    const stoveH = (this.scene.textures.get('stove').getSourceImage().height as number) * this.L.s;
    return this.L.baseY - stoveH * BASKET_SEAT;
  }

  /** 蒸笼上那一笼的中心（飞出去的起点）；lifted：拿在手上的画得高一点 */
  steamerPos(index: number, lifted = false): { x: number; y: number } {
    const h = (this.scene.textures.get('steamer_lid').getSourceImage().height as number) * this.L.s;
    return { x: this.L.steamerX[index], y: this.basketBottom() - h / 2 - (lifted ? LIFT : 0) - (this.stackUp[index] ?? 0) };
  }

  /** 旺火（小铺）：泥炉的炉门里一团火光一跳一跳，偶尔蹦出一点火星 */
  private makeFire(stove: Phaser.GameObjects.Image, depth: number): void {
    const scene = this.scene;
    const x = stove.x;
    const y = stove.y - stove.displayHeight * FIRE_DOOR;
    const w = stove.displayWidth * 0.34;
    const glow = scene.add.image(x, y, 'glow').setDepth(depth).setBlendMode(Phaser.BlendModes.ADD).setTint(0xff9a3c);
    glow.setDisplaySize(w, w * 0.8);
    const sx = glow.scaleX;
    const sy = glow.scaleY;
    scene.tweens.add({
      targets: glow, alpha: { from: 0.65, to: 1 }, scaleX: { from: sx * 0.9, to: sx * 1.08 }, scaleY: { from: sy * 0.85, to: sy * 1.1 },
      duration: 260, yoyo: true, repeat: -1, ease: 'Sine.inOut',
    });
    // 火星：每隔一会儿从炉门往上蹦一颗小亮点
    scene.time.addEvent({
      delay: 700,
      loop: true,
      callback: () => {
        if (!glow.active) return;
        const spark = scene.add.image(x + Phaser.Math.Between(-12, 12) * this.L.s, y - 6 * this.L.s, 'sparkle')
          .setDepth(depth).setScale(0.25 * this.L.s).setTint(0xffc066).setBlendMode(Phaser.BlendModes.ADD);
        scene.tweens.add({
          targets: spark, y: spark.y - 34 * this.L.s, alpha: { from: 1, to: 0 }, duration: 520, ease: 'Quad.out',
          onComplete: () => spark.destroy(),
        });
      },
    });
  }

  /**
   * 出餐台上一样东西画多大：一般是 s × serveScale。点心（一笼小笼包、一盘桂花糕）的图比一杯茶宽
   * （2026-12-19 照柜台的角度重画以后约 2:1），再缩到一格宽（SERVE_GAP），挨着的两样才不会叠在一起。
   * 茶的图都不比一格宽，大小和以前一样。
   */
  serveItemScale(item: ItemId): number {
    const w = this.scene.textures.get(itemTexture(item)).getSourceImage().width as number;
    return this.L.s * Math.min(this.L.serveScale, SERVE_GAP / Math.max(1, w));
  }

  /** 蒸笼上那一笼画多大（换成点心的图飞出去时，从这个大小开始缩） */
  steamerItemScale(item: ItemId): number {
    const basketW = (this.scene.textures.get('steamer_lid').getSourceImage().width as number) * this.L.s;
    const itemW = this.scene.textures.get(itemTexture(item)).getSourceImage().width as number;
    return basketW / Math.max(1, itemW);
  }

  /**
   * 从 spot 飞出去的那一样，起飞时画多大：蒸笼上的那一笼大一点，茶盘上是原大，
   * 出餐台上、从陶壶倒的、从案板切的都和摆在出餐台上一样大（落到出餐台时大小不跳）
   */
  itemScaleAt(spot: Spot, item: ItemId): number {
    if (spot.at === 'steam') return this.steamerItemScale(item);
    return spot.at === 'brew' ? this.L.s : this.serveItemScale(item);
  }

  /**
   * 一样东西（茶盘或托盘上，还有从陶壶、案板直接拿的）的中心位置：item 给了，就按这杯茶的图有多高算；
   * lifted：拿在手上的那一样画得高一点（LIFT），从它起飞、落到它那里时也要抬高（飞起来、落下去时不跳）
   */
  spotPos(spot: Spot, item?: ItemId, lifted = false): { x: number; y: number } {
    const L = this.L;
    const scale = spot.at === 'brew' ? L.s : item ? this.serveItemScale(item) : L.s * L.serveScale;
    if (spot.at === 'steam') return this.steamerPos(spot.index, lifted);
    const h = item ? (this.scene.textures.get(itemTexture(item)).getSourceImage().height as number) * scale : 100 * L.s;
    const up = lifted ? LIFT : 0;
    if (spot.at === 'brew') return { x: L.brewX[spot.index], y: L.brewY - h / 2 - up };
    // 倒出来的一碗放在炉子跟前；切好的一碟放在藕前面、案板的前沿上（盘底在案板图高的 BOARD_PLATE_UP 处；
    // 按图的原始高度算，案板一下一下被压扁时，圈和碟子不跟着跳）
    if (spot.at === 'pot') return { x: L.potX ?? 0, y: L.baseY - h / 2 - up };
    if (spot.at === 'board') {
      const boardH = (this.scene.textures.get('lotus_board').getSourceImage().height as number) * L.s;
      return { x: L.boardX ?? 0, y: L.baseY - boardH * BOARD_PLATE_UP - h / 2 - up };
    }
    return { x: L.serveX[spot.index], y: L.serveY - h / 2 - up };
  }

  /** 这一格先别画（东西正在飞过来），ms 后再画 */
  hideServe(index: number, ms: number): void {
    this.serveHiddenUntil[index] = this.scene.time.now + ms;
  }

  hideBrew(index: number, ms: number): void {
    this.brewHiddenUntil[index] = this.scene.time.now + ms;
  }

  /** 点到了柜台上的哪一样（每样都是一整条竖着的范围，点偏一点也算） */
  hitTest(x: number, y: number): CounterHit | null {
    const L = this.L;
    if (y < COUNTER_TOP - 70) return null;
    const half = L.hit.canisterHalf;
    for (let i = 0; i < this.teas.length; i++) {
      if (Math.abs(x - L.canisterX[i]) <= half) return { type: 'canister', tea: this.teas[i] };
    }
    const inR = (r: [number, number]) => x >= r[0] && x <= r[1];
    if (inR(L.hit.kettle)) return { type: 'kettle' };
    for (let i = 0; i < L.hit.brew.length; i++) if (inR(L.hit.brew[i])) return { type: 'brew', index: i };
    if (this.board && L.hit.board && inR(L.hit.board)) return { type: 'board' };
    if (L.hit.honey && inR(L.hit.honey)) return { type: 'honey' };
    for (let i = 0; i < L.hit.serve.length; i++) if (inR(L.hit.serve[i])) return { type: 'serve', index: i };
    for (let i = 0; i < L.hit.steamer.length; i++) if (inR(L.hit.steamer[i])) return { type: 'steamer', index: i };
    if (this.clayPot && L.hit.pot && inR(L.hit.pot)) return { type: 'pot' };
    if (inR(L.hit.bucket)) return { type: 'bucket' };
    return null;
  }

  // ---------------- 动画 ----------------

  /** 点茶罐：罐子跳一下，一小撮茶叶飞到茶盘上 */
  canisterHop(tea: TeaId, toSlot: number | null): void {
    const can = this.canisters[this.teas.indexOf(tea)];
    if (!can) return;
    this.scene.tweens.killTweensOf(can);
    can.setY(this.L.baseY);
    this.scene.tweens.add({ targets: can, y: this.L.baseY - 14, duration: 110, yoyo: true, ease: 'Quad.out' });
    if (toSlot === null) return;
    const from = { x: can.x, y: this.L.baseY - can.displayHeight * 0.8 };
    const to = { x: this.L.brewX[toSlot], y: this.L.brewY - 40 * this.L.s };
    this.hideBrew(toSlot, 300);
    this.fly(teaTexture(tea, false), from, to, 300, 0.45 * this.L.s, this.L.s, () => {
      const img = this.brewDry[toSlot];
      img.setScale(this.L.s * 0.7);
      this.scene.tweens.add({ targets: img, scale: this.L.s, duration: 200, ease: 'Back.out' });
    });
  }

  /** 水壶歪一下倒水 */
  pour(slots: number[]): void {
    const k = this.kettle;
    this.scene.tweens.killTweensOf(k);
    k.setAngle(0);
    this.scene.tweens.add({ targets: k, angle: 22, duration: 220, yoyo: true, hold: 380, ease: 'Quad.out' });
    // 水花：几颗小亮点落进茶里
    for (const i of slots) {
      for (let n = 0; n < 4; n++) {
        this.scene.time.delayedCall(140 + n * 70, () => this.sparkle(this.L.brewX[i] + (n - 1.5) * 10, this.L.brewY - 70 * this.L.s, 0.45));
      }
    }
  }

  /** 点了水壶但没有茶叶：水壶摇一摇 */
  nudge(target: Phaser.GameObjects.Image): void {
    this.scene.tweens.killTweensOf(target);
    target.setAngle(0);
    this.scene.tweens.add({ targets: target, angle: { from: -8, to: 8 }, duration: 70, yoyo: true, repeat: 2, onComplete: () => target.setAngle(0) });
  }

  /**
   * 淋蜜（docs/rules.md 3.7、12.3）：蜜罐轻轻一提、一歪，一串金色的蜜滴从罐口抛到出餐台那一格的桂花糕（第二章是糖藕）上，再闪一下。
   * 出餐台上的图（原味 → 淋蜜）由 sync 照规则的状态换；蜜滴落到以前先照旧画原味的（serveShowAs）。
   * before：淋蜜以前是什么（osmanthus、lotus）；after：淋好了是什么（osmanthusHoney、lotusHoney）
   */
  drizzleFx(slot: number, before: ItemId, after: ItemId): void {
    const pot = this.honey;
    if (!pot) return;
    const s = this.L.s;
    const LAND_MS = 420;
    const baseY = this.L.baseY;
    this.scene.tweens.killTweensOf(pot);
    // 从蜜罐现在的样子接着动（先点蜜罐拿起来再点糕的，蜜罐本来就提着、歪着），淋完放回柜台上
    this.scene.tweens.chain({
      targets: pot,
      tweens: [
        { y: baseY - Math.max(10, LIFT), angle: 8, duration: 140, ease: 'Quad.out' },
        { y: baseY, angle: 0, duration: 140, delay: 200, ease: 'Quad.in' },
      ],
    });
    // 拿在手上的这一块（抬高画的）的上沿
    const target = this.spotPos({ at: 'serve', index: slot }, after, true);
    const h = (this.scene.textures.get(itemTexture(after)).getSourceImage().height as number) * this.serveItemScale(after);
    const landY = target.y - h * 0.25;
    const from = { x: pot.x + pot.displayWidth * 0.1, y: baseY - Math.max(10, LIFT) - pot.displayHeight * 0.85 };
    this.serveShowAs[slot] = { item: before, after, until: this.scene.time.now + LAND_MS };
    for (let n = 0; n < 5; n++) {
      this.scene.time.delayedCall(40 + n * 45, () => {
        // 一滴蜜：琥珀色的小圆点，深茶色的边（不用新图）
        const drop = this.scene.add.graphics().setDepth(62);
        const r = (7 - Math.abs(n - 2)) * s;
        drop.fillStyle(0xe39a2d, 1).fillCircle(0, 0, r).lineStyle(Math.max(1.5, 2 * s), 0x8a4a12, 0.9).strokeCircle(0, 0, r);
        drop.fillStyle(0xfff1c4, 0.9).fillCircle(-r * 0.35, -r * 0.35, r * 0.3);
        const tx = target.x + (n - 2) * 10 * s;
        drop.setPosition(from.x, from.y);
        // 沿一道弧抛过去（和东西飞过去一样）
        this.scene.tweens.addCounter({
          from: 0,
          to: 1,
          duration: 260,
          ease: 'Sine.inOut',
          onUpdate: (tw) => {
            const t = tw.getValue() ?? 0;
            drop.setPosition(from.x + (tx - from.x) * t, from.y + (landY - from.y) * t - Math.sin(Math.PI * t) * 70 * s);
          },
          onComplete: () => drop.destroy(),
        });
      });
    }
    this.scene.time.delayedCall(LAND_MS - 20, () => {
      this.sparkle(target.x - 22 * s, landY, 0.6);
      this.sparkle(target.x + 24 * s, landY - 10 * s, 0.5);
    });
  }

  /** 点了蜜罐但淋不了：蜜罐摇一摇 */
  honeyNudge(): void {
    if (!this.honey) return;
    // 刚淋完蜜、蜜罐还提在半空时又点了一下：摇之前先放回柜台上（nudge 会停掉提起来的动画，不放回去就一直悬着）
    this.honey.setY(this.L.baseY);
    this.nudge(this.honey);
  }

  /**
   * 拿起 / 放下蜜罐（先点蜜罐、再点出餐台上的桂花糕那种淋法）：拿起来是提高一点、朝出餐托盘那边歪一点（像要倒），
   * 放下是回到柜台上。光圈在 sync 里跟着画
   */
  setPotHeld(on: boolean): void {
    const pot = this.honey;
    if (!pot) return;
    this.scene.tweens.killTweensOf(pot);
    this.scene.tweens.add({
      targets: pot,
      y: this.L.baseY - (on ? LIFT : 0),
      angle: on ? 5 : 0,
      duration: on ? 120 : 100,
      ease: on ? 'Back.out' : 'Quad.out',
    });
  }

  bucketHop(): void {
    const b = this.bucket;
    this.scene.tweens.killTweensOf(b);
    b.setScale(this.L.s);
    this.scene.tweens.add({ targets: b, scaleX: this.L.s * 1.12, scaleY: this.L.s * 0.9, duration: 120, yoyo: true, ease: 'Quad.out' });
  }

  /** 点蒸笼开始蒸：一笼落到锅上，冒一大团热气 */
  steamStart(index: number): void {
    const b = this.baskets[index];
    if (!b) return;
    const y = this.basketBottom();
    const drop = this.basketDrop[index];
    this.scene.tweens.killTweensOf(b);
    this.scene.tweens.killTweensOf(drop);
    b.setVisible(true).setY(y - 36).setAlpha(0).setAngle(0);
    drop.y = -36;
    this.scene.tweens.add({ targets: drop, y: 0, duration: 220, ease: 'Back.out' });
    this.scene.tweens.add({ targets: b, alpha: 1, duration: 160, ease: 'Quad.out' });
    const top = y - b.displayHeight;
    for (let n = 0; n < 3; n++) {
      this.scene.time.delayedCall(180 + n * 90, () => this.steam(this.L.steamerX[index] + (n - 1) * 34 * this.L.s, top + 20 * this.L.s, 1.3));
    }
  }

  /**
   * 双层蒸笼蒸着时又点了一下（docs/rules.md 3.6）：上面那一笼落下来叠上、冒一团热气。
   * 落和淡入的那一段放在 upperDrop 里，sync 每帧照着画
   */
  steamAddLayer(index: number): void {
    const ud = this.upperDrop[index];
    const b = this.baskets[index];
    if (!ud || !b) return;
    this.scene.tweens.killTweensOf(ud);
    ud.y = -36;
    ud.a = 0;
    this.scene.tweens.add({ targets: ud, y: 0, duration: 220, ease: 'Back.out' });
    this.scene.tweens.add({ targets: ud, a: 1, duration: 160, ease: 'Quad.out' });
    // 热气从上面那一笼的顶上冒（两笼叠着：往上挪的那一段，再加上面一笼的高）
    const top = this.basketBottom() - b.displayHeight - STEAMER_STACK_PX * this.L.s;
    for (let n = 0; n < 3; n++) {
      this.scene.time.delayedCall(180 + n * 90, () => this.steam(this.L.steamerX[index] + (n - 1) * 34 * this.L.s, top + 20 * this.L.s, 1.1));
    }
  }

  /** 还在蒸时又点了（放不下更多了）：蒸笼摇一摇 */
  steamBusy(index: number): void {
    const b = this.baskets[index];
    if (!b) return;
    const up = this.upper[index];
    if (up?.visible) {
      // 两笼叠着：两笼一起左右晃（各自绕自己的底边转的话，接缝会张开）。x 只有这里会动，sync 不管
      const x = this.L.steamerX[index];
      for (const t of [b, up]) {
        this.scene.tweens.killTweensOf(t);
        t.setAngle(0).setX(x);
      }
      b.setAlpha(1);
      this.scene.tweens.add({
        targets: [b, up],
        x: { from: x - 5 * this.L.s, to: x + 5 * this.L.s },
        duration: 60,
        yoyo: true,
        repeat: 2,
        onComplete: () => {
          b.setX(x);
          up.setX(x);
        },
      });
      return;
    }
    // 摇一摇会停掉蒸笼身上的动画：刚放上去、还在淡入时连点两下，也要整个显出来
    this.nudge(b);
    b.setAlpha(1);
  }

  /** 蒸好了：盖子打开（换图在 sync 里），闪几下 */
  steamReadyFlash(index: number): void {
    const p = this.steamerPos(index);
    this.sparkle(p.x - 40, p.y - 30, 0.9);
    this.scene.time.delayedCall(120, () => this.sparkle(p.x + 38, p.y - 44, 0.75));
    this.scene.time.delayedCall(240, () => this.sparkle(p.x, p.y + 4, 0.65));
  }

  // ---- 第二章：陶壶、案板（docs/rules.md 12.2、12.3）----

  /** 开始煮一壶：炉子和壶轻轻一沉一弹，炉口蹦出几颗火星（火苗在 sync 里画） */
  potStart(): void {
    this.squash(this.clayPot, 0.95);
    if (!this.clayPot) return;
    const p = this.potPoint('fire');
    const s = this.L.s;
    for (let n = 0; n < 4; n++) {
      this.scene.time.delayedCall(60 + n * 70, () => {
        const spark = this.scene.add.image(p.x + (n - 1.5) * 9 * s, p.y - 4 * s, 'sparkle').setDepth(46).setScale(0.3 * s).setTint(0xffc066).setBlendMode(Phaser.BlendModes.ADD);
        this.scene.tweens.add({ targets: spark, y: spark.y - 34 * s, alpha: { from: 1, to: 0 }, duration: 480, ease: 'Quad.out', onComplete: () => spark.destroy() });
      });
    }
  }

  /** 还在煮时又点了：左右晃一晃（炉子和壶是一张图，不能像蒸笼那样歪） */
  potBusy(): void {
    const pot = this.clayPot;
    if (!pot || this.L.potX === null) return;
    this.shake(pot, this.L.potX);
  }

  /** 一样东西左右晃一晃，停在 x */
  private shake(img: Phaser.GameObjects.Image, x: number): void {
    this.scene.tweens.killTweensOf(img);
    img.setScale(this.L.s);
    this.scene.tweens.add({
      targets: img, x: { from: x - 4 * this.L.s, to: x + 4 * this.L.s }, duration: 60, yoyo: true, repeat: 2, onComplete: () => img.setX(x),
    });
  }

  /** 煮好了：壶上闪几下，冒一大团热气 */
  potReadyFlash(): void {
    if (!this.clayPot) return;
    const p = this.potPoint('ring');
    const y = p.y + 34 * this.L.s;
    this.sparkle(p.x - 36, y, 0.9);
    this.scene.time.delayedCall(120, () => this.sparkle(p.x + 34, y - 12, 0.75));
    this.scene.time.delayedCall(240, () => this.sparkle(p.x, y + 16, 0.65));
    const spout = this.potPoint('spout');
    for (let n = 0; n < 3; n++) this.scene.time.delayedCall(n * 90, () => this.steam(spout.x - n * 8 * this.L.s, spout.y, 1.1));
  }

  /** 倒了一碗：壶轻轻一沉，碗口的热气跟着冒一下（碗飞去出餐台由场景用 fly 画，起点是 spotPos） */
  potPour(): void {
    this.squash(this.clayPot, 0.96);
    if (this.clayPot) this.steam(this.L.potX ?? 0, this.L.baseY - 60 * this.L.s, 0.8);
  }

  /** 开始切：马上落第一刀（后面几刀在 sync 里一下一下来） */
  boardStart(): void {
    this.lastChop = -1;
    this.chopQuietUntil = 0;
  }

  /** 还在切时又点了：左右晃一晃 */
  boardBusy(): void {
    const x = this.L.boardX;
    if (!this.board || x === null) return;
    // 晃完再落下一刀，不然晃到一半就被打断
    this.chopQuietUntil = this.scene.time.now + 400;
    this.shake(this.board, x);
  }

  /** 切好了：案板上闪几下 */
  boardReadyFlash(): void {
    if (!this.board) return;
    const p = this.spotPos({ at: 'board', index: 0 }, 'lotus');
    const s = this.L.s;
    this.sparkle(p.x - 36 * s, p.y, 0.8);
    this.scene.time.delayedCall(120, () => this.sparkle(p.x + 34 * s, p.y - 14 * s, 0.7));
  }

  /** 端走一碟糖藕：案板轻轻一沉 */
  boardTaken(): void {
    this.squash(this.board, 0.96);
  }

  /** 一样东西（底边不动）往下一沉再弹回来；again：再来几下 */
  private squash(img: Phaser.GameObjects.Image | null, to: number, again = 0): void {
    if (!img) return;
    this.scene.tweens.killTweensOf(img);
    const s = this.L.s;
    // 左右晃到一半被打断的，先回到原位
    img.setScale(s).setX((img === this.clayPot ? this.L.potX : this.L.boardX) ?? img.x);
    this.scene.tweens.add({ targets: img, scaleY: s * to, scaleX: s * (2 - to) ** 0.5, duration: 80, yoyo: true, repeat: again, ease: 'Quad.out', onComplete: () => img.setScale(s) });
  }

  /** 泡好了：闪一下 */
  readyFlash(slot: number): void {
    const p = { x: this.L.brewX[slot], y: this.L.brewY - 60 * this.L.s };
    this.sparkle(p.x - 30, p.y - 20, 0.9);
    this.scene.time.delayedCall(120, () => this.sparkle(p.x + 28, p.y - 36, 0.7));
    this.scene.time.delayedCall(240, () => this.sparkle(p.x, p.y + 6, 0.6));
  }

  /** 一样东西沿着弧线飞过去 */
  fly(
    tex: string,
    from: { x: number; y: number },
    to: { x: number; y: number },
    ms: number,
    scaleFrom: number,
    scaleTo: number,
    onLand?: () => void,
    arc = 90,
  ): Phaser.GameObjects.Image {
    const img = this.scene.add.image(from.x, from.y, tex).setDepth(60).setScale(scaleFrom);
    this.scene.tweens.addCounter({
      from: 0,
      to: 1,
      duration: ms,
      ease: 'Sine.inOut',
      onUpdate: (tw) => {
        const t = tw.getValue() ?? 0;
        img.setPosition(from.x + (to.x - from.x) * t, from.y + (to.y - from.y) * t - Math.sin(Math.PI * t) * arc);
        img.setScale(scaleFrom + (scaleTo - scaleFrom) * t);
      },
      onComplete: () => {
        img.destroy();
        onLand?.();
      },
    });
    return img;
  }

  /**
   * 天气给柜台上的家什染的颜色；null 不染。只染炉子、茶罐、托盘这些，做好的吃的不染：
   * 凉了的已经用 COLD_TINT 染过，再乘一层就看不出凉没凉了
   */
  setShade(color: number | null): void {
    for (const img of this.wares) {
      if (color === null) img.clearTint();
      else img.setTint(color);
    }
  }

  /** 一缕热气往上飘；big：大小（蒸笼的热气大一点）；alpha：浓淡（快凉了淡一点） */
  steam(x: number, y: number, big = 1, alpha = 1): void {
    const img = this.scene.add.image(x + Phaser.Math.Between(-10, 10), y, 'steam').setDepth(47).setAlpha(0).setScale(0.7 * this.L.s * big);
    this.scene.tweens.add({
      targets: img,
      y: y - 50 * big,
      alpha: { from: 0.85 * alpha, to: 0 },
      scale: 1.0 * this.L.s * big,
      duration: 1500,
      ease: 'Sine.out',
      onComplete: () => img.destroy(),
    });
  }

  sparkle(x: number, y: number, scale: number): void {
    const img = this.scene.add.image(x, y, 'sparkle').setDepth(62).setScale(0).setAngle(Phaser.Math.Between(-20, 20));
    this.scene.tweens.add({
      targets: img,
      scale: { from: 0, to: scale },
      alpha: { from: 1, to: 0 },
      angle: '+=60',
      duration: 520,
      ease: 'Quad.out',
      onComplete: () => img.destroy(),
    });
  }
}
