// 河上的船（第二章「挑船」，docs/rules.md 12.4）：两条篷船从桥洞里钻出来，一前一后往左划到埠头。
// 前面那条在哪里，只看规则的状态（approachLeftMs），走到 0 时正好靠岸；自己只算「让开、跟上、划走」这几段过渡，
// 用传进来的 dt 推进，暂停时跟着停。第 0 块牌是 boat_a（红色三角旗），第 1 块是 boat_b（蓝色方旗）。
import Phaser from 'phaser';
import type { BoatState, DayEvent } from '../../game/rules/types';
import { COLOR, text } from '../../ui/widgets';
import type { DayLayout } from './dayLayout';

/** 船在 4（pavilion.ts：桥洞的前面，桥右半边、埠头、栏杆的后面）；让开的那条走远一点的水道，画在后面 */
const DEPTH = 4;
const DEPTH_FAR = 3.9;
/** 船家喊的话在柱子（7）、竹帘（8）前面，在客人（凳子 9）后面 */
const DEPTH_WORDS = 8.5;

// ---- 临时图上的位置（tools/ch2_placeholder.py 的 BOAT_*；描边让图每边多出 4 像素）----
/** 船图的原点：船的正中、吃水线 */
const BOAT_ORIGIN = { x: (132 + 4) / 272, y: (112 + 4) / 144 };
/** 船家的手（橹从这里撑下去）、船头放提篮的地方（相对原点） */
const OAR = { x: 92, y: -30, lean: 21 };
const BASKET = { x: -72, y: -14 };
/** 船的一半长 */
const BOAT_HALF = 128;
/** 桥洞一半宽。船尾全过了这条线，才算整条钻出来 */
const HOLE_HALF = 76;

/** 两条船前后隔多远（中心到中心，乘 boatScale） */
const FOLLOW = 262;
/** 埠头石台的远边（river_near 图上量的）：靠岸时船往里靠，船身下半截藏在石台后面 */
const DOCK_TOP = 371;
/** 快到埠头时从多远开始往里靠 */
const DOCK_TURN = 190;
/** 让开的船往远处挪多少，免得从停着的那条身上穿过去 */
const PASS_UP = 18;
/** 后面那条跟上来最快多快、划走时最后多快（单位/毫秒） */
const CATCH_UP = 0.17;
const LEAVE_SPEED = 0.24;
const WORDS_MS = 1900;

type Way = 'full' | 'partial' | 'skipped' | 'other';
/** 走的时候说什么（other：另一块牌被接了，这条去下一个埠头） */
const WORDS: Record<Way, string> = { full: '多谢啦！', partial: '下趟再来！', skipped: '下趟再来！', other: '下回见！' };

interface Boat {
  trip: number;
  card: number;
  root: Phaser.GameObjects.Container;
  /** 跟着浪上下浮的部分（水里的影子不浮） */
  hull: Phaser.GameObjects.Container;
  oar: Phaser.GameObjects.Image;
  basket: Phaser.GameObjects.Image;
  words?: Phaser.GameObjects.Container;
  wordsLeft: number;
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

/** 0 → 1，两头慢中间快 */
const ease = (t: number): number => {
  const k = Math.max(0, Math.min(1, t));
  return k * k * (3 - 2 * k);
};

export class BoatView {
  private readonly scene: Phaser.Scene;
  private readonly L: DayLayout;
  private readonly P: NonNullable<DayLayout['pavilion']>;
  /** 还在这一趟里的、正在划走的，都在这里 */
  private boats: Boat[] = [];
  private trip = -1;
  /** 这一趟来了几条（一块牌时牌挂在下面，两块时第 0 块在上面） */
  private count = 1;
  /** 船自己的钟（只管浮动、摇橹），用 dt 加起来 */
  private clock = 0;
  /** 每块牌的船最后在哪里（划出画面以后，钱还能从那个方向冒出来） */
  private readonly last: ({ x: number; y: number } | undefined)[] = [];

  constructor(scene: Phaser.Scene, L: DayLayout) {
    if (!L.pavilion) throw new Error('BoatView 要用第二章的排法（computePavilionLayout）');
    this.scene = scene;
    this.L = L;
    this.P = L.pavilion;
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

    // 最前面那条在哪里：刚挂牌时船头正好在桥洞口，靠岸那一刻正好在 dockX；快到时慢一点
    const start = this.hiddenX();
    const t = !boat || boat.phase === 'docked' ? 1 : 1 - boat.approachLeftMs / Math.max(1, boat.approachMs);
    const lead = start + (this.P.dockX - start) * (1.2 * t - 0.2 * t * t);

    for (const b of [...this.boats]) {
      if (b.leaving) this.moveOut(b, dt);
      else {
        const want = boat?.accepted === b.card ? 0 : b.card * FOLLOW * this.P.boatScale;
        const step = Math.min(CATCH_UP * dt, Math.abs(want - b.behind));
        b.behind += Math.sign(want - b.behind) * step;
        // 前面那条正划走：隔着一条船的距离跟，不压到它身上
        b.behind = Math.max(b.behind, this.tailOf(b) - lead);
        // 后面那条在桥洞里等着，前面的划开了才出来（桥的右半边只挡得住一条船）
        b.root.x = Math.min(start, lead + b.behind);
        b.basket.setVisible(boat?.full === true && boat.accepted === b.card);
        b.root.y = this.waterAt(b.root.x);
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
        b.basket.setVisible(true);
        // 上面那块牌的钱数和船家的话差不多高：离埠头两条船身以内装满，船划过来字就压上去了
        b.quiet = !e.early || (e.card === 0 && this.count > 1 && b.root.x < this.P.dockX + BOAT_HALF * 2);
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

  /** 第 card 块牌的船在画面里的位置（篷的中间）：东西飞过去、钱冒出来的地方。还在桥洞里时给桥洞口 */
  posOf(card: number): { x: number; y: number } {
    const b = [...this.boats].reverse().find((x) => x.card === card);
    const p = b ? { x: b.root.x, y: b.root.y } : (this.last[card] ?? { x: this.P.dockX, y: this.waterAt(this.P.dockX) });
    return { x: Math.min(p.x, this.P.bridgeX), y: p.y - 40 * this.P.boatScale };
  }

  // ---------------- 里面的 ----------------

  /** 整条船藏在桥右半边后面时的中心 */
  private hiddenX(): number {
    return this.P.bridgeX + HOLE_HALF + BOAT_HALF * this.P.boatScale;
  }

  /** 这个横坐标上船的吃水线：平时在 waterY，快到埠头时往里靠到石台的远边，再往左一直贴着石台后面 */
  private waterAt(x: number): number {
    const moor = Math.min(this.P.waterY, DOCK_TOP - 3);
    return this.P.waterY + (moor - this.P.waterY) * ease(1 - (x - this.P.dockX) / DOCK_TURN);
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
      if (way === 'full') b.basket.setVisible(true);
      // 前面有船停着（或者要停）：从它后面的水道绕过去。前面没有就照直走
      const stay = except >= 0 ? this.staying(except) : undefined;
      b.goAside = !!stay && stay.root.x < b.root.x;
      if (b.goAside) b.root.setDepth(DEPTH_FAR);
      // 两条一起走时只要一条说话；还在桥洞里没露面的不说
      if (b.root.x < this.P.bridgeX && !b.quiet && !(way === 'skipped' && b.card > 0)) this.say(b, WORDS[way]);
    }
  }

  private moveOut(b: Boat, dt: number): void {
    b.speed = Math.min(LEAVE_SPEED, b.speed + 0.00016 * dt);
    if (b.goAside) b.aside = Math.min(1, b.aside + dt / 900);
    b.root.x -= b.speed * dt;
    b.root.y = this.waterAt(b.root.x) - PASS_UP * ease(b.aside);
    this.last[b.card] = { x: b.root.x, y: b.root.y };
    if (b.root.x <= this.P.exitX - 10) {
      b.root.destroy();
      b.words?.destroy();
      this.boats = this.boats.filter((x) => x !== b);
    }
  }

  /** 浮动、摇橹、下沉、挥手、说的话 */
  private animate(b: Boat, dt: number, rowing: boolean): void {
    const k = this.clock / 1000 + b.card * 1.7;
    b.dip = Math.max(0, b.dip - dt / 420);
    b.wave = Math.max(0, b.wave - dt);
    b.hull.y = Math.sin(k * 1.9) * 2.2 + Math.sin(b.dip * Math.PI) * 6;
    b.hull.angle = Math.sin(k * 1.3) * 0.8 + (b.wave > 0 ? Math.sin(b.wave / 85) * 2 : 0);
    // 靠岸以后橹停在水里，只跟着船轻轻晃
    b.oar.angle = OAR.lean + (rowing ? Math.sin(k * 4.2) * 9 : Math.sin(k * 1.3) * 1.5);
    if (b.words) {
      b.wordsLeft -= dt;
      b.words.setPosition(b.root.x, b.root.y - 112 * this.P.boatScale).setAlpha(Math.min(1, Math.max(0, b.wordsLeft) / 250));
      // 说着说着划到安全线外面了就收起来，不让字缺一半
      if (b.wordsLeft <= 0 || b.root.x - b.words.width / 2 < this.L.safe.left - 20) {
        b.words.destroy();
        b.words = undefined;
      }
    }
  }

  private make(trip: number, card: number): Boat {
    const { scene } = this;
    const key = card === 0 ? 'boat_a' : 'boat_b';
    const shadow = scene.add.ellipse(0, 13, 238, 15, 0x3f6f73, 0.38);
    const body = scene.add.image(0, 0, key).setOrigin(BOAT_ORIGIN.x, BOAT_ORIGIN.y);
    const oar = scene.add.image(OAR.x, OAR.y, 'boat_oar').setAngle(OAR.lean);
    const basket = scene.add.image(BASKET.x, BASKET.y, 'boat_basket').setOrigin(0.5, 1).setScale(0.86).setVisible(false);
    const hull = scene.add.container(0, 0, [body, oar, basket]);
    const x = this.hiddenX();
    const root = scene.add.container(x, this.waterAt(x), [shadow, hull]).setDepth(DEPTH).setScale(this.P.boatScale);
    return {
      trip, card, root, hull, oar, basket, wordsLeft: 0, behind: card * FOLLOW * this.P.boatScale,
      dip: 0, quiet: false, leaving: false, speed: 0.05, aside: 0, goAside: false, wave: 0,
    };
  }

  /** 船家喊一句（小气泡，跟着船走） */
  private say(b: Boat, line: string): void {
    b.words?.destroy();
    const { scene } = this;
    const t = text(scene, 0, 0, line, 16, { bold: true }).setOrigin(0.5);
    const w = t.width + 26;
    const h = t.height + 4;
    const g = scene.add.graphics();
    g.fillStyle(COLOR.creamN, 0.96).lineStyle(2.5, COLOR.inkN, 0.55);
    g.fillRoundedRect(-w / 2, -h / 2, w, h, 14).strokeRoundedRect(-w / 2, -h / 2, w, h, 14);
    g.fillStyle(COLOR.creamN, 1).fillTriangle(16, h / 2 - 2, 38, h / 2 - 2, 34, h / 2 + 12);
    b.words = scene.add.container(b.root.x, b.root.y - 112 * this.P.boatScale, [g, t]).setDepth(DEPTH_WORDS).setSize(w, h);
    b.wordsLeft = WORDS_MS;
  }
}
