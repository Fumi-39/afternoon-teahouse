// 船伯自己的船（第二章第 8 天，docs/rules.md 12.12）：不挂牌，划到埠头，他上岸来喝茶，空船停在那里等他。
// 船在哪里、船上有没有人只看规则的状态（state.guestBoat），自己不计时。规矩和 PavilionFx 一样：只用 sync 的毫秒推进，不能点，构造时把东西建好
import type Phaser from 'phaser';
import type { GuestBoatState } from '../../game/rules/types';
import { boatParts, sailX, sway, type BoatParts, type BoatPose } from './BoatView';
import type { DayLayout } from './dayLayout';
import { laneAt } from './riverPlace';

/** 缆绳拴在埠头左边那根系缆桩上：绕着桩的那几圈绳子左右两边在 river_rail 的第几列、在画面里多高 */
const POST = { left: 152, right: 173, y: 348 };
/** 船头那个圆把手（离船身正中、吃水线，量自 boat_a_empty）；绳子中间往下垂多少 */
const BOW = { x: -120, y: -27 };
const SAG = 9;
/** 和桩上画着的绳子一样：深色的边、浅色的芯。只画一根深棕的，前面正是深棕的船帮，看不出来 */
const ROPE = [{ w: 5, color: 0x5a3a20 }, { w: 2.6, color: 0xd0a066 }];
/** 在船（4）的前面、栏杆（5）的后面：绳子从桩的后面绕过来，和桩上画着的那几圈接上 */
const ROPE_DEPTH = 4.5;

export class GuestBoat {
  private readonly P: NonNullable<DayLayout['pavilion']>;
  private readonly boat: BoatParts;
  private readonly rope: Phaser.GameObjects.Graphics;
  /** 船自己的钟（只管跟着浪动） */
  private clock = 0;
  /** 拴好了：他一上岸就拴，回到船上也不解 */
  private tied = false;
  private shade: number | null = null;

  constructor(scene: Phaser.Scene, L: DayLayout) {
    if (!L.pavilion) throw new Error('GuestBoat 要用第二章的排法（computePavilionLayout）');
    this.P = L.pavilion;
    this.boat = boatParts(scene, 'boat_a');
    this.boat.root.setVisible(false);
    this.rope = scene.add.graphics().setDepth(ROPE_DEPTH).setVisible(false);
  }

  /** 每帧。ranMs：这一帧营业时间走了多少，暂停是 0；g：他的船，还没来是 null。aboard：画有人摇橹的船，还是空船 */
  sync(ranMs: number, g: GuestBoatState | null): void {
    if (!g) return;
    const { root, hull, ship } = this.boat;
    this.clock += Math.max(0, ranMs);
    const { river, boatScale } = this.P;
    const x = sailX(g.phase === 'docked' ? 1 : 1 - g.leftMs / Math.max(1, g.sailMs), river);
    const lane = laneAt(x, river);
    root.setPosition(x, lane.y).setScale(boatScale * lane.k).setVisible(true);
    const { y, angle } = sway(this.clock / 1000, g.phase === 'coming');
    hull.setY(y).setAngle(angle);
    // 两张图一样大、原点一样，直接换
    const tex = g.aboard ? 'boat_a' : 'boat_a_empty';
    if (ship && ship.texture.key !== tex && ship.scene.textures.exists(tex)) ship.setTexture(tex);
    if (!g.aboard) this.tied = true;
    if (this.tied) this.drawRope();
  }

  /** 船在哪里，还没来是 null（船灯跟着它，duskFx.ts）。和第 0 块牌的船一样是红旗船，灯挂的地方也一样 */
  pose(): BoatPose | null {
    const { root } = this.boat;
    return root.visible ? { card: 0, x: root.x, y: root.y, scale: root.scaleX } : null;
  }

  /** 天气给船染的颜色；null 不染 */
  setShade(color: number | null): void {
    this.shade = color;
    for (const img of this.boat.imgs) {
      if (color === null) img.clearTint();
      else img.setTint(color);
    }
  }

  /** 给浏览器测试看暂停时动没动 */
  debugState(): number[] {
    const { root, hull } = this.boat;
    return root.visible ? [root.x, root.y, hull.y, hull.angle] : [];
  }

  /** 缆绳：一头在桩上不动，一头跟着船头浮，中间垂一点 */
  private drawRope(): void {
    const { root, hull } = this.boat;
    const a = hull.rotation;
    const bow = {
      x: root.x + (BOW.x * Math.cos(a) - BOW.y * Math.sin(a)) * root.scaleX,
      y: root.y + (BOW.x * Math.sin(a) + BOW.y * Math.cos(a) + hull.y) * root.scaleY,
    };
    // 船头朝着桩的哪一边，就接到哪一边（窄的屏上船头在桩的右边）
    const { railX } = this.P.river;
    const post = { x: Math.max(railX + POST.left, Math.min(railX + POST.right, bow.x)), y: POST.y };
    const mid = { x: (bow.x + post.x) / 2, y: Math.max(bow.y, post.y) + SAG };
    this.rope.clear().setVisible(true);
    for (const { w, color } of ROPE) {
      this.rope.lineStyle(w, times(color, this.shade ?? 0xffffff), 1).beginPath().moveTo(bow.x, bow.y);
      for (let i = 1; i <= 8; i++) {
        const t = i / 8;
        const u = 1 - t;
        this.rope.lineTo(u * u * bow.x + 2 * u * t * mid.x + t * t * post.x, u * u * bow.y + 2 * u * t * mid.y + t * t * post.y);
      }
      this.rope.strokePath();
    }
  }
}

/** 颜色乘上去，和图的 setTint 一样（Graphics 不能染） */
function times(color: number, shade: number): number {
  const ch = (shift: number) => Math.round((((color >> shift) & 255) * ((shade >> shift) & 255)) / 255) << shift;
  return ch(16) | ch(8) | ch(0);
}
