// 河上的船（第二章「挑船」，docs/rules.md 12.4）：两条篷船从桥洞里钻出来，一前一后往左划到埠头。
// 前面那条在哪里，只看规则的状态（approachLeftMs），走到 0 时正好靠岸；自己只算「让开、跟上、划走」这几段过渡，
// 用传进来的 dt 推进，暂停时跟着停。船在河上多高、多大看 riverPlace.ts 的 laneAt。
// 第 0 块牌是 boat_a（红色三角旗），第 1 块是 boat_b（蓝色方旗）。
import Phaser from 'phaser';
import type { BoatState, DayEvent } from '../../game/rules/types';
import { COLOR, text } from '../../ui/widgets';
import type { DayLayout } from './dayLayout';
import { HUD_H } from './Hud';
import { BOATMAN, boatShoutAt, laneAt, PASS_LANE, SHOUT, smooth, talkArea, type RiverPlace, type TalkArea } from './riverPlace';

/** 船在 4（pavilion.ts：桥洞的前面，楼梯、埠头、栏杆的后面）；让开的那条走远一点的水道，画在后面 */
const DEPTH = 4;
const DEPTH_FAR = 3.9;
/** 船家喊的话在柱子（7.5）、竹帘（8）、铜铃（8.2）前面，在客人（凳子 9）后面 */
const DEPTH_WORDS = 8.5;

type Pt = { x: number; y: number };
/** boat_a_empty：船伯上岸以后的空船，和 boat_a 一样大、原点一样 */
type BoatTex = 'boat_a' | 'boat_b' | 'boat_a_empty';

/**
 * 两条船的图（tools/ch2_art.py）。origin：船身正中、吃水线在图里的哪里（0～1）；
 * water：船底下的倒影、暗影、水纹那张图；basket：船头放提篮的地方（离船身正中、吃水线多远）
 */
const BOATS: { key: BoatTex; origin: Pt; water: string; basket: Pt }[] = [
  { key: 'boat_a', origin: { x: 165.2 / 355, y: 99.4 / 124 }, water: 'boat_water_a', basket: { x: -70, y: -15 } },
  { key: 'boat_b', origin: { x: 163.4 / 348, y: 97.2 / 121 }, water: 'boat_water_b', basket: { x: -62, y: -12 } },
];
/** 船底下那张图里，船身正中、吃水线在哪里（tools/ch2_river.py 的 WATER_ORIGIN：376×60 里的 188、12） */
const WATER_ORIGIN = { x: 188 / 376, y: 12 / 60 };
/** 提篮在船头画多大；船要走了，过多久落到船头（阿舟手里那只正好飞过来，AzhouView）；从多高落下来 */
export const BASKET_K = 0.63;
export const BASKET_MS = 280;
const BASKET_DROP = 10;
const BASKET_DROP_MS = 90;
/** 船头那边（左）、船尾那边（右，连人和橹）从船身正中往外露多少 */
const BOW = 129;
const STERN = 165;

/** 两条船前后隔多远（中心到中心，乘 boatScale）：一条连橹长 291 */
const FOLLOW = 300;
/** 后面那条跟上来最快多快、划走时一开始多快、每毫秒快多少、最后多快（单位/毫秒） */
const CATCH_UP = 0.17;
const LEAVE_FROM = 0.05;
const LEAVE_ACC = 0.00016;
const LEAVE_SPEED = 0.24;

/** 一句话最多说多久；船家划到字框左边外面以后也至少说这么久；开口前先打个招呼（阿舟正说着的话收起来）；淡掉 */
const WORDS_MS = 1900;
const WORDS_MIN = 1000;
/** 后面那条等着开口（手快的人一靠岸就装满了）：先走的那条的「下回见」说够这么久就收 */
const BYE_MIN = 500;
const CUE_MS = 150;
const FADE_MS = 200;
/** 接了一条、另一条在河中间时：阿舟这时候正喊「就接它」，等他说完再开口 */
const OTHER_WAIT_MS = 1700;
/** 还有这么远就划到能开口的地方了：先占着，阿舟别这时候开口 */
const SOON = 320;

type Way = 'full' | 'partial' | 'skipped' | 'other';
/** 走的时候说什么（other：另一块牌被接了，这条去下一个埠头） */
const WORDS: Record<Way, string> = { full: '多谢啦！', partial: '下趟再来！', skipped: '下趟再来！', other: '下回见！' };

/** 船家要说的一句。wait：还没轮到（要等一会儿，或者还没划到放得下字框的地方）；cue：马上开口；on：正说着 */
interface Shout {
  box: Phaser.GameObjects.Container;
  frame: Phaser.GameObjects.Graphics;
  w: number;
  /** 小尾巴现在从哪里伸出去（离框的正中） */
  tail: number;
  state: 'wait' | 'cue' | 'on';
  /** 这一段还剩多久 */
  left: number;
  said: number;
  /** 是「下回见」：别的船也要说话时让给它 */
  bye: boolean;
}

interface Boat extends BoatParts {
  trip: number;
  card: number;
  basket: Phaser.GameObjects.Image | null;
  /** 提篮还有多久落到船头；还没要走是 null */
  basketIn: number | null;
  shout: Shout | null;
  /** 比最前面那条晚多远；接了这一条以后慢慢变成 0（跟上来） */
  behind: number;
  /** 装上一样东西时往下沉一沉（1 → 0） */
  dip: number;
  /** 钱数正好写在船上面（靠岸以后、或者快靠岸时才装满的；两块牌里上面那块没装满就走的）：走的时候不喊话，字会叠在一起 */
  quiet: boolean;
  /** 正在划走 */
  leaving: boolean;
  speed: number;
  /** 往远处让了多少（0～1） */
  aside: number;
  goAside: boolean;
  /** 挥手（船身晃一晃）还剩多久 */
  wave: number;
}

/** 河上的一条船现在在哪里：第几块牌的、船身正中和吃水线、画多大。雾团、船灯跟着它走（skyFx.ts、duskFx.ts） */
export interface BoatPose {
  card: number;
  x: number;
  y: number;
  scale: number;
}

/** 一条船的几个零件：root 是船身正中和吃水线（位置、大小都动它），hull 是跟着浪浮的船身，水里的影子不浮 */
export interface BoatParts {
  root: Phaser.GameObjects.Container;
  hull: Phaser.GameObjects.Container;
  /** 船的图；还没进来是 null */
  ship: Phaser.GameObjects.Image | null;
  /** 船、影子、提篮的图，天气一起染 */
  imgs: Phaser.GameObjects.Image[];
}

/** 搭一条船。船伯的船（GuestBoat.ts）也用它。图还没进来的不画，不出现缺图的绿方块 */
export function boatParts(scene: Phaser.Scene, tex: BoatTex): BoatParts {
  const art = BOATS[tex === 'boat_b' ? 1 : 0];
  const put = (key: string, origin: Pt) => (scene.textures.exists(key) ? scene.add.image(0, 0, key).setOrigin(origin.x, origin.y) : null);
  const ship = put(tex, art.origin);
  const water = put(art.water, WATER_ORIGIN);
  const hull = scene.add.container(0, 0, ship ? [ship] : []);
  const root = scene.add.container(0, 0, water ? [water, hull] : [hull]).setDepth(DEPTH);
  return { root, hull, ship, imgs: [ship, water].filter((img) => img !== null) };
}

/** 从桥后面划到埠头，路走了 t（0～1）时在哪里：刚挂牌时整条藏在楼梯后面，靠岸那一刻正好在 dockX；快到时慢一点 */
export const sailX = (t: number, { hiddenX, dockX }: RiverPlace): number => hiddenX + (dockX - hiddenX) * (1.2 * t - 0.2 * t * t);

/** 船身跟着浪上下浮、左右晃；划着的时候多一点前后点头（橹画在船的图里，不单独摇）。sec：船自己的钟，几秒 */
export const sway = (sec: number, rowing: boolean): { y: number; angle: number } => ({
  y: Math.sin(sec * 1.9) * 1.6 + 0.6,
  angle: Math.sin(sec * 1.3) * 0.8 + (rowing ? Math.sin(sec * 4.2) * 0.5 : 0),
});

/** 河上的人喊的话：宣纸色的小框。tail：小尾巴从哪里伸出去、尖在哪里（离框的正中） */
export function drawShout(g: Phaser.GameObjects.Graphics, w: number, tail: 'down' | 'right', tailX = 0): void {
  const { h } = SHOUT;
  g.clear();
  g.fillStyle(COLOR.creamN, 0.96).lineStyle(2.5, COLOR.inkN, 0.55);
  g.fillRoundedRect(-w / 2, -h / 2, w, h, 14).strokeRoundedRect(-w / 2, -h / 2, w, h, 14);
  g.fillStyle(COLOR.creamN, 1);
  // 尾巴的根盖住框的那一小段边线，看起来是连着的；外面两条边再描一下
  const [a, b, tip] =
    tail === 'down'
      ? [{ x: tailX - 11, y: h / 2 - 2 }, { x: tailX + 11, y: h / 2 - 2 }, { x: tailX + (tailX < 0 ? -7 : 7), y: h / 2 + SHOUT.tail }]
      : [{ x: w / 2 - 2, y: 0 }, { x: w / 2 - 2, y: 15 }, { x: w / 2 + SHOUT.tail, y: 19 }];
  g.fillTriangle(a.x, a.y, b.x, b.y, tip.x, tip.y);
  g.lineBetween(a.x, a.y, tip.x, tip.y).lineBetween(b.x, b.y, tip.x, tip.y);
}

/** 小尾巴最多往右伸到哪里（离框的正中） */
const tailMax = (w: number): number => Math.min(w / 2 - 26, 52);

export class BoatView {
  private readonly scene: Phaser.Scene;
  private readonly P: NonNullable<DayLayout['pavilion']>;
  /** 船家的话能放在哪一块 */
  private readonly area: TalkArea;
  /** 还在这一趟里的、正在划走的，都在这里 */
  private boats: Boat[] = [];
  private trip = -1;
  /** 这一趟来了几条（一块牌时牌挂在下面，两块时第 0 块在上面） */
  private count = 1;
  /** 船自己的钟（只管浮动、划船），用 dt 加起来 */
  private clock = 0;
  /** 每块牌的船最后在哪里（划出画面以后，钱还能从那个方向冒出来） */
  private readonly last: ({ x: number; y: number } | undefined)[] = [];
  /** 天气给船染的颜色 */
  private shade: number | null = null;
  /** 河上不归这里管的两样（RiverStage 接上） */
  private others: { talking(): boolean; pose(): BoatPose | null } | null = null;

  constructor(scene: Phaser.Scene, L: DayLayout) {
    if (!L.pavilion) throw new Error('BoatView 要用第二章的排法（computePavilionLayout）');
    this.scene = scene;
    this.P = L.pavilion;
    this.area = talkArea(L, HUD_H);
  }

  /** 每帧一次。boat：sim.state.boat；dtMs：营业时间走了多少（暂停时 0） */
  sync(boat: BoatState | null, dtMs: number): void {
    const dt = Math.max(0, dtMs);
    this.clock += dt;
    if (boat && boat.trip !== this.trip) {
      this.dismiss('skipped');
      this.trip = boat.trip;
      this.count = boat.cards.length;
      boat.cards.forEach((_, i) => this.boats.push(this.make(boat.trip, i)));
    }
    if (!boat) this.dismiss('skipped');
    else if (boat.accepted !== null) this.dismiss('other', boat.accepted);

    // 最前面那条在哪里
    const start = this.P.river.hiddenX;
    const t = !boat || boat.phase === 'docked' ? 1 : 1 - boat.approachLeftMs / Math.max(1, boat.approachMs);
    const lead = sailX(t, this.P.river);

    for (const b of [...this.boats]) {
      if (b.leaving) {
        this.moveOut(b, dt);
        if (!b.root.active) continue;
      } else {
        const want = boat?.accepted === b.card ? 0 : b.card * FOLLOW * this.P.boatScale;
        const step = Math.min(CATCH_UP * dt, Math.abs(want - b.behind));
        b.behind += Math.sign(want - b.behind) * step;
        // 前面那条正划走：隔着一条船的距离跟，不压到它身上
        b.behind = Math.max(b.behind, this.tailOf(b) - lead);
        // 后面那条在楼梯后面等着，前面的划开了才出来（那里只藏得住一条船）
        this.place(b, Math.min(start, lead + b.behind));
      }
      this.animate(b, dt, b.leaving || boat?.phase === 'coming' || b.behind > 1);
    }
  }

  /** 规则发生的事（船在哪里不靠它，漏了也不会错位） */
  handle(e: DayEvent): void {
    switch (e.type) {
      case 'boatAccepted':
        this.dismiss('other', e.card);
        break;
      case 'boatLoaded': {
        const b = this.staying(e.card);
        if (b) b.dip = 1;
        break;
      }
      case 'boatPaid': {
        const b = this.staying(e.card);
        if (!b) break;
        // 上面那块牌的钱数和船家的话差不多高：离埠头两条船身以内装满，船划过来字就压上去了
        b.quiet = !e.early || (e.card === 0 && this.count > 1 && b.root.x < this.P.dockX + BOW + STERN);
        break;
      }
      case 'boatsLeft': {
        const b = e.how === 'partial' && e.card === 0 && this.count > 1 ? this.staying(0) : undefined;
        if (b) b.quiet = true;
        this.dismiss(e.how);
        break;
      }
      default:
        break;
    }
  }

  /** 第 card 块牌的船在画面里的位置（篷的中间）：东西飞过去、钱冒出来的地方。还藏着时给它钻出来的那条线 */
  posOf(card: number): { x: number; y: number } {
    const { dockX, dockY, bridgeX } = this.P.river;
    const b = [...this.boats].reverse().find((x) => x.card === card);
    const p = b ? { x: b.root.x, y: b.root.y } : (this.last[card] ?? { x: dockX, y: dockY });
    return { x: Math.min(p.x, bridgeX), y: p.y - 40 * this.P.boatScale };
  }

  /** 第 card 块牌的船，船头放提篮的地方这一刻在哪里（阿舟的提篮飞过去，AzhouView）；船已经划出画面了是 null */
  bowOf(card: number): { x: number; y: number } | null {
    const b = [...this.boats].reverse().find((o) => o.card === card);
    if (!b) return null;
    const { basket } = BOATS[card] ?? BOATS[0];
    return { x: b.root.x + basket.x * b.root.scaleX, y: b.root.y + basket.y * b.root.scaleY };
  }

  /** 河上看得见的船（正在划走的也算）现在在哪里；船伯自己那条也在里面，他的船灯一样要亮 */
  poses(): BoatPose[] {
    const guest = this.others?.pose();
    return [...this.boats.map(({ card, root }) => ({ card, x: root.x, y: root.y, scale: root.scaleX })), ...(guest ? [guest] : [])];
  }

  /** 接上河上不归这里管的两样。talking：雾里正有船家在喊（阿舟要等他喊完）；pose：船伯自己的船在哪里，还没来是 null */
  join(others: { talking(): boolean; pose(): BoatPose | null }): void {
    this.others = others;
  }

  /** 天气给船染的颜色；null 不染。后来才出来的船也照这个染 */
  setShade(color: number | null): void {
    this.shade = color;
    for (const b of this.boats) this.dye(b);
  }

  /**
   * 有船家正在 x 左右 320 以内说话（马上就要开口的也算）：阿舟看这个，等船家说完再说。
   * 看字框在哪里，不看船：船先划出去了，字还留在安全线里面
   */
  isTalkingNear(x: number): boolean {
    if (this.others?.talking()) return true;
    return this.boats.some(({ root, shout: s }) => {
      if (!s) return false;
      if (s.state === 'wait') return s.left <= 0 && root.x + s.w / 2 - this.area.right <= SOON && x <= this.area.right + SOON;
      return Math.abs(s.box.x - x) <= SOON;
    });
  }

  // ---------------- 里面的 ----------------

  /** 把船放到 x：吃水线多高、画多大照水道来；正在让路的走远一点的那条 */
  private place(b: Boat, x: number): void {
    const lane = laneAt(x, this.P.river);
    const a = smooth(b.aside);
    b.root.setPosition(x, lane.y + (PASS_LANE.y - lane.y) * a).setScale(this.P.boatScale * (lane.k + (PASS_LANE.k - lane.k) * a));
  }

  /** 这一趟里还没走的那条 */
  private staying(card: number): Boat | undefined {
    return this.boats.find((b) => b.card === card && !b.leaving);
  }

  /** 前面有船正从同一条水道划走时，b 最多能跟到哪里；没有就是负无穷 */
  private tailOf(b: Boat): number {
    const ahead = this.boats.filter((o) => o.leaving && !o.goAside && o.root.x < b.root.x).map((o) => o.root.x);
    return Math.max(...ahead) + FOLLOW * this.P.boatScale;
  }

  /** 让船划走；except：留下的那一块 */
  private dismiss(way: Way, except = -1): void {
    for (const b of this.boats) {
      if (b.leaving || b.card === except) continue;
      b.leaving = true;
      b.wave = way === 'full' ? 0 : 1500;
      // 买了东西的船：提篮这时候才放上船头（装的时候船还在河中间，篮子在岸上）
      if (way === 'full' || way === 'partial') b.basketIn = BASKET_MS;
      // 前面有船停着（或者要停）：从它后面的水道绕过去。前面没有就照直走
      const stay = except >= 0 ? this.staying(except) : undefined;
      b.goAside = !!stay && stay.root.x < b.root.x;
      if (b.goAside) b.root.setDepth(DEPTH_FAR);
      // 两条一起走时只要一条说话；还藏着没露面的不说。从停着的船后面绕过去的也不说：
      // 那条水道高，字框抬不上去，会盖住船家的头；人划走了，字框又正好在停着的那条船上面，像是它说的
      if (b.root.x < this.P.bridgeX && !b.quiet && !b.goAside && !(way === 'skipped' && b.card > 0)) this.say(b, WORDS[way], way === 'other');
    }
  }

  private moveOut(b: Boat, dt: number): void {
    b.speed = Math.min(LEAVE_SPEED, b.speed + LEAVE_ACC * dt);
    if (b.goAside) b.aside = Math.min(1, b.aside + dt / 900);
    this.place(b, b.root.x - b.speed * dt);
    this.last[b.card] = { x: b.root.x, y: b.root.y };
    if (b.root.x <= this.P.exitX - 10) {
      b.root.destroy();
      b.shout?.box.destroy();
      b.shout = null;
      this.boats = this.boats.filter((x) => x !== b);
    }
  }

  /** 浮动、划船、下沉、挥手、提篮落到船头、说的话 */
  private animate(b: Boat, dt: number, rowing: boolean): void {
    const { y, angle } = sway(this.clock / 1000 + b.card * 1.7, rowing);
    b.dip = Math.max(0, b.dip - dt / 420);
    b.wave = Math.max(0, b.wave - dt);
    b.hull.y = y + Math.sin(b.dip * Math.PI) * 6;
    b.hull.angle = angle + (b.wave > 0 ? Math.sin(b.wave / 85) * 2 : 0);
    if (b.basket && b.basketIn !== null) {
      const before = b.basketIn;
      b.basketIn = Math.max(-BASKET_DROP_MS, before - dt);
      if (b.basketIn <= 0) {
        // 落下来的那一下，船头跟着沉一沉
        if (!b.basket.visible) b.dip = Math.max(b.dip, 0.7);
        const { basket } = BOATS[b.card] ?? BOATS[0];
        b.basket.setVisible(true).setY(basket.y - BASKET_DROP * (1 - smooth(-b.basketIn / BASKET_DROP_MS)));
      }
    }
    if (b.shout) this.talk(b, b.shout, dt);
  }

  private talk(b: Boat, s: Shout, dt: number): void {
    const at = boatShoutAt(b.root.x, b.root.y, s.w, this.P.boatScale, this.area);
    s.left -= dt;
    if (s.state === 'wait') {
      if (s.left > 0 || !at) return;
      // 两条船的话不叠在一起：别的船家正说着，「下回见」就不说了；别的话等他的「下回见」收掉再开口
      const other = this.boats.find((o) => o !== b && o.shout && o.shout.state !== 'wait')?.shout;
      if (other && s.bye) {
        s.box.destroy();
        b.shout = null;
        return;
      }
      if (other) {
        if (other.bye && other.said >= BYE_MIN) other.left = Math.min(other.left, FADE_MS);
        return;
      }
      s.state = 'cue';
      s.left = CUE_MS;
    }
    if (at) s.box.setPosition(at.x, at.y);
    // 字框留在安全线里、船接着划：小尾巴跟着船家往左挪，不指到别的船上去
    const man = b.root.x + BOATMAN * b.root.scaleX - s.box.x;
    const tail = Math.max(26 - s.w / 2, Math.min(man, tailMax(s.w)));
    if (Math.abs(tail - s.tail) > 0.5) {
      s.tail = tail;
      drawShout(s.frame, s.w, 'down', tail);
    }
    if (s.state === 'cue') {
      if (s.left > 0) return;
      s.state = 'on';
      s.left = WORDS_MS;
      s.box.setVisible(true);
    }
    s.said += dt;
    // 船家划到字框左边外面了，话也说够久了：收起来，后面轮到阿舟
    if (s.said >= WORDS_MIN && man < -s.w / 2) s.left = Math.min(s.left, FADE_MS);
    if (s.left <= 0) {
      s.box.destroy();
      b.shout = null;
      return;
    }
    s.box.setAlpha(Math.min(1, s.left / FADE_MS));
  }

  private make(trip: number, card: number): Boat {
    const { scene } = this;
    const art = BOATS[card] ?? BOATS[0];
    const parts = boatParts(scene, art.key);
    const basket = scene.textures.exists('boat_basket') ? scene.add.image(art.basket.x, art.basket.y, 'boat_basket').setOrigin(0.5, 1).setScale(BASKET_K).setVisible(false) : null;
    if (basket) {
      parts.hull.add(basket);
      parts.imgs.push(basket);
    }
    const b: Boat = {
      ...parts, trip, card, basket, basketIn: null, shout: null, behind: card * FOLLOW * this.P.boatScale,
      dip: 0, quiet: false, leaving: false, speed: LEAVE_FROM, aside: 0, goAside: false, wave: 0,
    };
    this.place(b, this.P.river.hiddenX);
    this.dye(b);
    return b;
  }

  private dye(b: Boat): void {
    for (const img of b.imgs) {
      if (this.shade === null) img.clearTint();
      else img.setTint(this.shade);
    }
  }

  /**
   * 船家喊一句（小框，跟着船走）。放得下字框的只有埠头上面那一块（riverPlace.ts 的 talkArea）：
   * 船还在河中间就等划到那里再说
   */
  private say(b: Boat, line: string, other: boolean): void {
    b.shout?.box.destroy();
    const { scene } = this;
    const t = text(scene, 0, 0, line, SHOUT.pt, { bold: true }).setOrigin(0.5);
    const w = t.width + SHOUT.pad;
    const frame = scene.add.graphics();
    // 尾巴指着船尾的船家
    const tail = tailMax(w);
    drawShout(frame, w, 'down', tail);
    const box = scene.add.container(b.root.x, b.root.y, [frame, t]).setDepth(DEPTH_WORDS).setVisible(false);
    const here = boatShoutAt(b.root.x, b.root.y, w, this.P.boatScale, this.area) !== null;
    b.shout = { box, frame, w, tail, state: 'wait', left: other && !here ? OTHER_WAIT_MS : 0, said: 0, bye: other };
  }
}
