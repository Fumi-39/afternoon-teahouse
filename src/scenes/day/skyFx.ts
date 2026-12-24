// 第二章后四天的天气（data/ch2/pavilionDays.ts 的 PAVILION_WEATHER）：大雾、斜阳、雨后；傍晚另放在 duskFx.ts。由 PavilionFx 建好、每帧叫。
// 规矩看 PavilionFx.ts 开头那几条
import Phaser from 'phaser';
import type { Weather } from '../../data/ch2/pavilionDays';
import type { BoatPose } from './BoatView';
import type { DayLayout } from './dayLayout';
import { colorAt, type Gradient } from './duskPlan';
import { dripTips, type PavilionArt, type RiverLayer } from './pavilion';
import { smooth } from './riverPlace';

/** 天气要给各处染的颜色（setTint 用）；null 不染 */
export interface Shade {
  /** 河上的船、站在埠头的阿舟：离得远，跟着河一起变 */
  boats: number | null;
  /** 客人、在炉边和街上的阿舟、地上的担子 */
  people: number | null;
  /** 柜台和柜台上的炉子、茶罐；做好的吃的不染，不然凉没凉看不出来 */
  counter: number | null;
  /** 茶桌、圆凳、装修 */
  wood: number | null;
}

export const NO_SHADE: Shade = { boats: null, people: null, counter: null, wood: null };

export interface SkyFx {
  /** 开门以后每帧。ranMs：这一帧营业时间走了多少；boats：河上的船现在在哪里（雾团、船灯跟着走） */
  sync(ranMs: number, boats: readonly BoatPose[]): void;
  /** 现在该染什么颜色；没变就还给同一个对象，好比较 */
  shade(): Shade;
  /** 给浏览器测试看暂停时动没动 */
  debugState(): number[];
  /** 只有傍晚有：马上赶到天全黑（船伯的船出来时的保险） */
  finish?(): void;
}

// ---------------- 天色 ----------------

/**
 * 给河景上下染不同的颜色（天、河、街不一样）：每一层按高度切成几段，同一张贴图裁几次，不多下载，也不多铺。
 * 每一段上边、下边各用自己那个高度的颜色，交界的地方两段一样，看不出缝
 */
export class RiverTint {
  private readonly strips: { img: Phaser.GameObjects.Image; top: number; bottom: number }[] = [];

  constructor(scene: Phaser.Scene, layers: readonly RiverLayer[], cuts: readonly number[]) {
    for (const { img, crop } of layers) {
      const end = img.y + crop.h;
      const edges = [img.y, ...cuts.filter((y) => y > img.y && y < end), end];
      edges.slice(1).forEach((bottom, i) => {
        const top = edges[i];
        const strip = i === 0 ? img : scene.add.image(img.x, img.y, img.texture.key).setOrigin(0, 0).setDepth(img.depth);
        strip.setCrop(crop.x, top - img.y, crop.w, bottom - top);
        this.strips.push({ img: strip, top, bottom });
      });
    }
  }

  /** at：画面高 y 的地方是什么颜色 */
  set(at: (y: number) => number): void {
    for (const { img, top, bottom } of this.strips) img.setTint(at(top), at(top), at(bottom), at(bottom));
  }
}

/** 台基的边沿石夹在两片街面中间，要照这个高度的街面染；不染的话是突然发白的一条 */
export const EDGE_Y = 510;

/** 一整天不变的天色。柱脚的石墩也沾一点街面的颜色，往上就没有了 */
function dye(scene: Phaser.Scene, art: PavilionArt, g: Gradient, dock: number): void {
  new RiverTint(scene, art.layers, g.map(([y]) => y)).set((y) => colorAt(g, y));
  for (const img of art.dock) img.setTint(dock);
  const street = colorAt(g, EDGE_Y);
  art.edge?.setTint(street);
  for (const img of art.pillars) img.setTint(0xffffff, 0xffffff, street, street);
}

// ---------------- 船灯 ----------------

/** 挂在篷口（离船身正中、吃水线多远，乘船的大小）；灯的图（wind_lamp）缩到多大；灯肚子在挂的地方下面多远 */
const HOOD = { x: -40, y: -57 };
const LAMP_K = 0.23;
const LAMP_BELLY = 14;
/** 河水的下沿（石栏杆的底边）：灯影长到这里为止，再往下是石板街 */
const WATER_END = 400;
/** 灯影从吃水线下面多远开始、拉长几倍（乘船的大小） */
const LAMP_WATER = { down: 3, ky: 0.62 };
/** 河上最多同时有几条船（这一趟两条、上一趟还没划远的两条） */
export const MAX_BOATS = 4;

/** 船篷口挂的一盏小灯：灯、光晕，傍晚还有水里的一条灯影。跟着船走；图还没进来的不画 */
export class BoatLamp {
  private readonly lamp: Phaser.GameObjects.Image | null;
  private readonly halo: Phaser.GameObjects.Image;
  private readonly water: Phaser.GameObjects.Image | null;
  private readonly size: number;

  /** halo：光晕多宽、什么颜色、最亮多亮 */
  constructor(scene: Phaser.Scene, halo: { size: number; color: number }, inWater: boolean) {
    const has = (key: string) => scene.textures.exists(key);
    this.size = halo.size;
    this.lamp = has('wind_lamp') ? scene.add.image(0, 0, 'wind_lamp').setOrigin(0.5, 0).setVisible(false) : null;
    this.halo = scene.add.image(0, 0, 'glow').setTint(halo.color).setBlendMode(Phaser.BlendModes.ADD).setVisible(false);
    this.water = inWater && has('fx_lamp_water') ? scene.add.image(0, 0, 'fx_lamp_water').setOrigin(0.5, 0).setTint(0xffd08a).setBlendMode(Phaser.BlendModes.ADD).setVisible(false) : null;
  }

  /**
   * at：船身正中、吃水线、多大，flip 是船头朝右；lit：亮几成；color：灯还没亮时跟着天色染的；
   * depth：画在哪一层（灯影在它下面一点）
   */
  place(at: { x: number; y: number; scale: number; flip?: boolean }, lit: number, color: number, depth: number): void {
    const k = at.scale;
    const x = at.x + HOOD.x * k * (at.flip ? -1 : 1);
    const y = at.y + HOOD.y * k;
    this.lamp?.setPosition(x, y).setScale(LAMP_K * k).setTint(color).setDepth(depth).setVisible(true);
    this.halo.setPosition(x, y + LAMP_BELLY * k).setDisplaySize(this.size * k, this.size * k).setAlpha(lit).setDepth(depth + 0.01).setVisible(lit > 0);
    if (!this.water) return;
    const top = at.y + LAMP_WATER.down * k;
    this.water.setPosition(x, top).setScale(0.8 * k, LAMP_WATER.ky * k).setAlpha(0.65 * lit).setDepth(depth - 0.01).setVisible(lit > 0);
    this.water.setCrop(0, 0, this.water.width, Math.max(0, (WATER_END - top) / (LAMP_WATER.ky * k)));
  }

  hide(): void {
    this.lamp?.setVisible(false);
    this.halo.setVisible(false);
    this.water?.setVisible(false);
  }
}

/** 有没有别的船靠在它前面（那条的水道近一点、低一点）：有的话它的灯、雾团要画在那条船后面，不然会浮在人家的船身上 */
export function isBehind(p: BoatPose, boats: readonly BoatPose[]): boolean {
  return boats.some((o) => o.y > p.y + 4 && Math.abs(o.x - p.x) < 260 * p.scale);
}

// ---------------- 第 5 天：大雾，一整天不散 ----------------

const FOG = {
  sky: [[0, 0xc4d0d8], [255, 0xc8d4dc], [400, 0xd6e0e4], [609, 0xe2e8e8]] as Gradient,
  boats: 0xe2e6ea,
  /** 远处的雾盖住对岸和河的上半边，近处的在栏杆前面。合起来不到半个画面：这一天别再加早雾、光带 */
  far: { top: 96, bottom: 332, alpha: 0.92, depth: 1 },
  near: { top: 290, bottom: 392, alpha: 0.5, depth: 5.5 },
  /** 左右漂多远、浓淡差多少、多久一个来回 */
  drift: 40,
  breathe: 0.06,
  periodMs: 60000,
  /** 每条船自己带的一团：多大、正中离船多远、靠岸时和刚从桥洞出来时多浓 */
  puff: { w: 380, h: 132, x: 10, y: -30, min: 0.15, max: 1 },
};

class Fog implements SkyFx {
  private readonly bands: { img: Phaser.GameObjects.Image; alpha: number; dir: number }[] = [];
  private readonly boats: { puff: Phaser.GameObjects.Image | null; lamp: BoatLamp }[];
  private readonly mid: number;
  private readonly river: NonNullable<DayLayout['pavilion']>['river'];
  private readonly tones: Shade = { ...NO_SHADE, boats: FOG.boats };
  private ms = 0;

  constructor(scene: Phaser.Scene, L: DayLayout, river: NonNullable<DayLayout['pavilion']>['river'], art: PavilionArt) {
    this.mid = L.W / 2;
    this.river = river;
    dye(scene, art, FOG.sky, FOG.boats);
    const has = scene.textures.exists('fx_fog');
    if (has) {
      // 图的左右两头是淡掉的：比屏幕宽四成，淡的地方留在屏幕外面
      this.bands = [FOG.far, FOG.near].map((b, i) => ({
        img: scene.add.image(this.mid, (b.top + b.bottom) / 2, 'fx_fog').setDisplaySize(L.W * 1.4, b.bottom - b.top).setFlipX(i > 0).setDepth(b.depth),
        alpha: b.alpha,
        dir: i > 0 ? -1 : 1,
      }));
    }
    this.boats = Array.from({ length: MAX_BOATS }, () => ({
      puff: has ? scene.add.image(0, 0, 'fx_fog').setVisible(false) : null,
      lamp: new BoatLamp(scene, { size: 118, color: 0xffa850 }, false),
    }));
    this.sway();
  }

  sync(ranMs: number, boats: readonly BoatPose[]): void {
    this.ms += ranMs;
    this.sway();
    const { dockX, bridgeX } = this.river;
    this.boats.forEach(({ puff, lamp }, i) => {
      const p = boats[i];
      if (!p) {
        puff?.setVisible(false);
        lamp.hide();
        return;
      }
      // 越远越浓，划近了散开；划走的也慢慢隐进雾里。灯画在雾的前面：先看见灯，再看见船
      const far = Math.min(1, Math.abs(p.x - dockX) / (bridgeX - dockX));
      const depth = isBehind(p, boats) ? 3.95 : 4.1;
      const { w, h, x, y, min, max } = FOG.puff;
      puff?.setPosition(p.x + x * p.scale, p.y + y * p.scale).setDisplaySize(w * p.scale, h * p.scale).setAlpha(min + (max - min) * far).setDepth(depth).setVisible(true);
      lamp.place(p, 0.88 + 0.07 * Math.sin(this.ms / 410 + i * 2), 0xffffff, depth + 0.02);
    });
  }

  shade(): Shade {
    return this.tones;
  }

  debugState(): number[] {
    return this.bands.flatMap(({ img }) => [img.x, img.alpha]);
  }

  private sway(): void {
    const s = Math.sin((this.ms / FOG.periodMs) * Math.PI * 2);
    for (const { img, alpha, dir } of this.bands) img.setX(this.mid + dir * FOG.drift * s).setAlpha(alpha - FOG.breathe / 2 + (FOG.breathe / 2) * Math.cos(this.ms / 5300 + dir));
  }
}

// ---------------- 第 6 天：午后斜阳 ----------------

/** 望柱（river_rail、river_stairs 上）的正中，从那两张图的左边算；影子从柱脚往右下拖。和 riverPlace.ts 的 POSTS 是同一排 */
const RAIL_POSTS = [101, 340, 542, 782, 1030, 1281, 1534, 1782, 2033];
const STAIRS_POST = 221;

const SUN = {
  sky: [[0, 0xffe8c4], [255, 0xffe2ba], [400, 0xffdaac], [609, 0xffd4a0]] as Gradient,
  boats: 0xffe2be,
  /** 斜着照进来的光：借中午那张，横着拉长就斜了 */
  beam: { top: 60, h: 270, wide: 1.45, alpha: 0.5, breathe: 0.05, color: 0xffb868, depth: 6.9 },
  /** 亭子的柱子落在台基上的影子、望柱落在街上的影子：柱脚往左多少、多高、多大、多浓 */
  pillar: { dx: -8, y: 526, kx: 1, ky: 0.62, alpha: 0.42, depth: 6.75 },
  post: { dx: -10, y: 401, kx: 0.9, ky: 0.9, alpha: 0.34, depth: 5.05 },
  /** 水面上一闪一闪的光 */
  glints: { n: 12, top: 268, bottom: 322, depth: 1.5 },
};

class Afternoon implements SkyFx {
  private readonly beam: Phaser.GameObjects.Image | null;
  private readonly glints: Phaser.GameObjects.Image[];
  /** 水面从左边到桥脚有多宽 */
  private readonly waterW: number;
  private readonly tones: Shade = { ...NO_SHADE, boats: SUN.boats };
  private ms = 0;

  constructor(scene: Phaser.Scene, L: DayLayout, river: NonNullable<DayLayout['pavilion']>['river'], art: PavilionArt) {
    dye(scene, art, SUN.sky, SUN.boats);
    const { beam, pillar, post, glints } = SUN;
    this.beam = scene.textures.exists('fx_noon')
      ? scene.add.image(L.W / 2, beam.top, 'fx_noon').setOrigin(0.5, 0).setDisplaySize(L.W * beam.wide, beam.h).setTint(beam.color).setAlpha(beam.alpha).setBlendMode(Phaser.BlendModes.ADD).setDepth(beam.depth)
      : null;
    if (scene.textures.exists('fx_long_shadow')) {
      const cast = (x: number, s: typeof pillar) => scene.add.image(x + s.dx, s.y, 'fx_long_shadow').setOrigin(0, 0).setScale(s.kx, s.ky).setAlpha(s.alpha).setDepth(s.depth);
      for (const x of art.posts) cast(x, pillar);
      for (const x of RAIL_POSTS.map((c) => river.railX + c).filter((c) => c < river.join)) cast(x, post);
      cast(river.stairsX + STAIRS_POST, post);
    }
    this.waterW = river.bridgeX - 60;
    this.glints = Array.from({ length: glints.n }, () => scene.add.image(0, 0, 'glow').setBlendMode(Phaser.BlendModes.ADD).setDepth(glints.depth));
    this.twinkle();
  }

  sync(ranMs: number): void {
    this.ms += ranMs;
    this.beam?.setAlpha(SUN.beam.alpha + SUN.beam.breathe * Math.sin(this.ms / 2900));
    this.twinkle();
  }

  shade(): Shade {
    return this.tones;
  }

  debugState(): number[] {
    return [...(this.beam ? [this.beam.alpha] : []), ...this.glints.map((g) => g.alpha)];
  }

  /** 每一点亮一下、暗下去，再换个地方亮：第几次亮就定了在哪里，不用另外记 */
  private twinkle(): void {
    const { top, bottom } = SUN.glints;
    this.glints.forEach((g, i) => {
      const at = this.ms / (1500 + 130 * i) + i * 0.37;
      const n = Math.floor(at) + i * 31;
      const frac = (k: number) => (n * k) % 1;
      const far = frac(0.7549);
      g.setPosition(30 + frac(0.618) * (this.waterW - 30), top + (bottom - top) * far)
        // 远处的短、近处的长；都压得扁扁的，像水面的一道亮纹
        .setDisplaySize(24 + 32 * far, 5)
        .setAlpha(Math.sin((at % 1) * Math.PI) ** 2);
    });
  }
}

// ---------------- 第 7 天：雨刚停 ----------------
// 只有湿石板、檐口滴水，没有雨丝：这一天的小对话、客人和阿舟说的都是「雨停了」

const WET = {
  sky: [[0, 0xdee4e8], [255, 0xdce2e8], [400, 0xdee4ea], [609, 0xe2e2e4]] as Gradient,
  boats: 0xe4e4e8,
  street: { y: 402, w: 2408, depth: 0.5 },
  /** 栏杆在湿石板上的倒影：栏杆那张图上下翻过来，从街沿往下，越往下越淡 */
  mirror: { y: 400, alpha: 0.42, color: 0xd2d6dc, depth: 0.6 },
  /** 水滴从瓦尖落到台基的边沿石上；在柱子后面、客人前面的桌凳后面 */
  drop: { top: 78, land: 498, ms: 550, k: 1.25, depth: 7.2, max: 9 },
  splash: { y: 503, ms: 250, max: 6 },
  /** 隔多久落一滴：雨刚停时密，两分钟里慢慢稀下去 */
  every: [80, 260],
  slowMs: 120000,
};

class AfterRain implements SkyFx {
  private readonly tips: number[];
  private readonly drops: { img: Phaser.GameObjects.Image; age: number | null }[];
  private readonly splashes: { img: Phaser.GameObjects.Image; age: number | null }[];
  private readonly tones: Shade = { ...NO_SHADE, boats: WET.boats };
  private ms = 0;
  private next = 0;
  /** 上一滴从哪个瓦尖落的：不连着两滴落在同一处 */
  private lastTip = -1;

  constructor(scene: Phaser.Scene, L: DayLayout, river: NonNullable<DayLayout['pavilion']>['river'], art: PavilionArt) {
    dye(scene, art, WET.sky, WET.boats);
    const has = (key: string) => scene.textures.exists(key);
    const { street, mirror } = WET;
    if (has('river_street_wet')) scene.add.image(L.W - street.w, street.y, 'river_street_wet').setOrigin(0, 0).setDepth(street.depth);
    if (has('river_rail')) {
      const railX = Math.round(river.railX);
      const img = scene.add.image(railX, mirror.y, 'river_rail').setOrigin(0, 0).setFlipY(true).setTint(mirror.color).setDepth(mirror.depth);
      // 图翻过来了：四个角的透明度照原图写，原图的下沿在画面里是上沿
      img.setCrop(0, 0, Math.round(river.join) - railX, img.height).setAlpha(0, 0, mirror.alpha, mirror.alpha);
    }
    this.tips = dripTips(L);
    const pool = (key: string, n: number, oy: number, k: number) =>
      Array.from({ length: has(key) && this.tips.length > 0 ? n : 0 }, () => ({ img: scene.add.image(0, 0, key).setOrigin(0.5, oy).setScale(k).setDepth(WET.drop.depth).setVisible(false), age: null as number | null }));
    this.drops = pool('fx_drop', WET.drop.max, 0.5, WET.drop.k);
    this.splashes = pool('fx_splash', WET.splash.max, 0.8, 1);
  }

  sync(ranMs: number): void {
    this.ms += ranMs;
    this.next -= ranMs;
    if (this.next <= 0) {
      const [quick, slow] = WET.every;
      this.next = (quick + (slow - quick) * Math.min(1, this.ms / WET.slowMs)) * (0.5 + Math.random());
      const d = this.drops.find((o) => o.age === null);
      if (d) {
        let tip = Math.floor(Math.random() * this.tips.length);
        if (tip === this.lastTip) tip = (tip + 1) % this.tips.length;
        this.lastTip = tip;
        d.age = 0;
        d.img.setX(this.tips[tip]).setVisible(true);
      }
    }
    const { top, land, ms, k } = WET.drop;
    for (const d of this.drops) {
      if (d.age === null) continue;
      d.age += ranMs;
      const t = d.age / ms;
      if (t >= 1) {
        d.age = null;
        d.img.setVisible(false);
        this.splash(d.img.x);
        continue;
      }
      // 越落越快，跟着拉长
      d.img.setY(top + (land - top) * t * t).setScale(k, 1 + 0.9 * t);
    }
    for (const s of this.splashes) {
      if (s.age === null) continue;
      s.age += ranMs;
      const t = s.age / WET.splash.ms;
      if (t >= 1) s.age = null;
      s.img.setVisible(t < 1).setScale(0.5 + 0.5 * smooth(t)).setAlpha(1 - t * t);
    }
  }

  shade(): Shade {
    return this.tones;
  }

  debugState(): number[] {
    return [...this.drops, ...this.splashes].flatMap(({ img, age }) => (age === null ? [] : [img.x, img.y, img.alpha]));
  }

  private splash(x: number): void {
    const s = this.splashes.find((o) => o.age === null);
    if (!s) return;
    s.age = 0;
    s.img.setPosition(x, WET.splash.y);
  }
}

/** 这种天气有没有要演的；没有是 null */
export function skyFx(scene: Phaser.Scene, L: DayLayout, art: PavilionArt, weather: Weather): SkyFx | null {
  const river = L.pavilion?.river;
  if (!river) return null;
  switch (weather) {
    case 'fog':
      return new Fog(scene, L, river, art);
    case 'afternoon':
      return new Afternoon(scene, L, river, art);
    case 'afterRain':
      return new AfterRain(scene, L, river, art);
    default:
      return null;
  }
}
