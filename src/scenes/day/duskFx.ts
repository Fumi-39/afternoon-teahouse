// 第二章第 8 天的傍晚：天一点点暗下来，对岸的窗、红灯笼、河上的船灯、檐下的风灯一盏盏亮。
// 天黑到几成、什么颜色、哪盏灯什么时候亮在 duskPlan.ts；规矩看 PavilionFx.ts 开头那几条
import Phaser from 'phaser';
import type { DayPlan } from '../../game/rules/types';
import { boatParts, type BoatPose } from './BoatView';
import { DUSK_CUTS, duskAt, duskColor, LAMP_FROM, lampAlpha, mix, NIGHT_TONE } from './duskPlan';
import type { PavilionArt } from './pavilion';
import { BoatLamp, EDGE_Y, isBehind, MAX_BOATS, NO_SHADE, RiverTint, type Shade, type SkyFx } from './skyFx';

/** 后景图（river_back）左边多出来的一截：下面的 x 都从平常屏幕看得见的那 1864 宽的左边算起，加上它就是图里的第几列 */
const SPARE = 544;
type Box = readonly [left: number, top: number, right: number, bottom: number];
/** 对岸一户一户的窗、茶馆的门、桥洞里远处人家的窗（2026-12-24 照后景图量的，换了图要重新量） */
const WINDOWS: readonly Box[] = [
  [13, 102, 71, 151], [216, 122, 257, 153], [426, 122, 464, 154], [630, 114, 677, 149], [862, 122, 899, 153],
  [940, 114, 989, 152], [1146, 114, 1193, 152], [1248, 122, 1285, 153], [1839, 77, 1853, 104],
];
const DOOR: Box = [1028, 122, 1108, 176];
const FAR_HOMES: readonly Box[] = [[1618, 149, 1630, 161], [1642, 149, 1648, 161], [1655, 149, 1660, 160]];
/** 茶馆门口的两只红灯笼（red_lantern 的正中） */
const LANTERNS = [1005, 1128];
const LANTERN_Y = 113;
/** 对岸歇着的小船：船身正中、吃水线、多大、船头朝不朝右 */
const FAR_BOATS = [
  { x: 478, y: 271, scale: 0.46, flip: false },
  { x: 742, y: 276, scale: 0.5, flip: true },
  { x: 1098, y: 272, scale: 0.46, flip: false },
  { x: 1346, y: 280, scale: 0.52, flip: true },
];
/** 河水从这里往下；这一列往右是桥，窗子底下没有水 */
const WATER_TOP = 258;
const WATER_RIGHT = 1540;

/** 从后到前：亮的窗贴在后景（0）上，光晕、水里的灯影在它前面，对岸的船再前面，来往的船在 4；风灯的光在灯（8.15）前面 */
const DEPTH = { window: 0.1, halo: 0.2, water: 1.2, farBoat: 1.6, farLamp: 1.7, boatLamp: 4.02, behindLamp: 3.92, windLamp: 8.16 };
/** 檐下风灯的光：正中离灯顶多远；一大团淡的，加纸罩子上一小团亮的 */
const WIND_LAMP = { belly: 29, halo: 150, core: 44 };
/** 船伯的船出来时天还没黑透：这么久里赶完 */
const RUSH_MS = 6000;
/** 天每黑这么多才重新染一次（大约一秒一次，一次只差一两格，看不出跳） */
const STEP = 1 / 120;

/** 一样会亮的东西：天黑到 from 开始亮，亮满是 full；wave 大于 0 的跟着水晃 */
interface Light {
  img: Phaser.GameObjects.Image;
  from: number;
  full: number;
  wave: number;
}

export class DuskFx implements SkyFx {
  private readonly plan: DayPlan;
  private readonly art: PavilionArt;
  private readonly sky: RiverTint;
  private readonly lights: Light[] = [];
  private readonly windLamps: readonly Phaser.GameObjects.Image[];
  private readonly farBoats: { imgs: Phaser.GameObjects.Image[]; lamp: BoatLamp; at: (typeof FAR_BOATS)[number] }[];
  private readonly boatLamps: BoatLamp[];
  private ms = 0;
  /** 天黑到几成；船伯的船出来以后按 rush 赶（每毫秒黑多少） */
  private t = 0;
  private rush = 0;
  /** 上一次染色时是几成 */
  private dyed = -1;
  private tones: Shade = NO_SHADE;

  /** lamps：檐下的风灯（买了、挂着才有，placePavilionDecor 给的），天暗了点亮 */
  constructor(scene: Phaser.Scene, art: PavilionArt, plan: DayPlan, lamps: readonly Phaser.GameObjects.Image[]) {
    this.plan = plan;
    this.art = art;
    this.windLamps = lamps;
    this.sky = new RiverTint(scene, art.layers, DUSK_CUTS);
    const has = (key: string) => scene.textures.exists(key);
    const left = art.back.x + SPARE;

    const add = (img: Phaser.GameObjects.Image, from: number, full: number, wave = 0) => this.lights.push({ img: img.setAlpha(0).setVisible(false), from, full, wave });
    const halo = (x: number, y: number, w: number, h: number, color: number, from: number, full: number, depth = DEPTH.halo) =>
      add(scene.add.image(x, y, 'glow').setDisplaySize(w, h).setTint(color).setBlendMode(Phaser.BlendModes.ADD).setDepth(depth), from, full);
    const inWater = (x: number, wide: number, from: number, full: number) => {
      if (has('fx_lamp_water')) add(scene.add.image(x, WATER_TOP, 'fx_lamp_water').setOrigin(0.5, 0).setScale(wide, 1).setTint(0xffd08a).setBlendMode(Phaser.BlendModes.ADD).setDepth(DEPTH.water), from, full, 1);
    };
    // 亮的窗就是后景图自己那一小块，不染色，盖回原来的地方
    const pane = ([x0, y0, x1, y1]: Box, from: number) => {
      if (art.back.visible) add(scene.add.image(art.back.x, art.back.y, 'river_back').setOrigin(0, 0).setCrop(SPARE + x0, y0, x1 - x0, y1 - y0).setDepth(DEPTH.window), from, 1);
    };

    // 宽屏左边那一截是照着右边翻出来的，窗也翻一份
    const mirrored = left > 0 ? WINDOWS.map(([x0, y0, x1, y1]): Box => [-x1, y0, -x0, y1]) : [];
    [WINDOWS, mirrored].forEach((side) =>
      side.forEach((box, i) => {
        const [x0, y0, x1, y1] = box;
        const x = left + (x0 + x1) / 2;
        const w = x1 - x0;
        if (x + w < 0) return;
        const from = LAMP_FROM.windows[i];
        pane(box, from);
        halo(x, (y0 + y1) / 2, w * 2.1, (y1 - y0) * 2.3, 0xffa850, from, 0.4);
        if (x1 < WATER_RIGHT) inWater(x, (0.8 * w) / 44, from, 0.34);
      }),
    );
    const doorX = left + (DOOR[0] + DOOR[2]) / 2;
    pane(DOOR, LAMP_FROM.door);
    halo(doorX, 150, 180, 130, 0xffa04a, LAMP_FROM.door, 0.42);
    // 门里的光照到门前的石板上
    halo(doorX, 196, 210, 46, 0xffa850, LAMP_FROM.door, 0.5);
    inWater(doorX, 1.7, LAMP_FROM.door, 0.55);
    for (const at of LANTERNS) {
      const x = left + at;
      if (has('red_lantern')) add(scene.add.image(x, LANTERN_Y, 'red_lantern').setDepth(DEPTH.window), LAMP_FROM.lantern, 1);
      halo(x, LANTERN_Y, 88, 88, 0xff5a30, LAMP_FROM.lantern, 0.42);
      inWater(x, 0.8, LAMP_FROM.lantern, 0.5);
    }
    for (const box of FAR_HOMES) {
      pane(box, LAMP_FROM.farHomes);
      halo(left + (box[0] + box[2]) / 2, 155, 40, 34, 0xffb060, LAMP_FROM.farHomes, 0.6);
    }

    const boatHalo = { size: 84, color: 0xffb060 };
    this.farBoats = FAR_BOATS.map((b, i) => {
      const at = { ...b, x: left + b.x };
      const { root, imgs } = boatParts(scene, 'boat_a_empty');
      root.setPosition(at.x, at.y).setScale(at.flip ? -at.scale : at.scale, at.scale).setDepth(DEPTH.farBoat + i * 0.01);
      return { imgs, lamp: new BoatLamp(scene, boatHalo, true), at };
    });
    this.boatLamps = Array.from({ length: MAX_BOATS }, () => new BoatLamp(scene, boatHalo, true));

    for (const lamp of lamps) {
      const y = lamp.y + WIND_LAMP.belly;
      halo(lamp.x, y, WIND_LAMP.halo, WIND_LAMP.halo, 0xffb060, LAMP_FROM.windLamp, 0.6, DEPTH.windLamp);
      halo(lamp.x, y, WIND_LAMP.core, WIND_LAMP.core, 0xffc070, LAMP_FROM.windLamp, 0.55, DEPTH.windLamp);
    }
    this.draw([]);
  }

  sync(ranMs: number, boats: readonly BoatPose[]): void {
    this.ms += ranMs;
    this.t = this.rush > 0 ? Math.min(1, this.t + this.rush * ranMs) : duskAt(this.ms, this.plan);
    this.draw(boats);
  }

  shade(): Shade {
    return this.tones;
  }

  debugState(): number[] {
    return [this.t, ...this.lights.filter((l) => l.wave > 0).map((l) => l.img.alpha)];
  }

  /** 船伯的船出来了，天还没黑透就在 6 秒里赶完。叫第二次不算 */
  finish(): void {
    if (this.rush === 0 && this.t < 1) this.rush = (1 - this.t) / RUSH_MS;
  }

  // ---------------- 里面的 ----------------

  private draw(boats: readonly BoatPose[]): void {
    const { t } = this;
    // 第一次、刚好黑透的那一次一定要染，中间的攒够一格再染
    if (this.dyed < 0 || (t === 1 && this.dyed !== 1) || t - this.dyed >= STEP) this.dye();

    this.lights.forEach(({ img, from, full, wave }, i) => {
      const a = lampAlpha(from, t);
      // 水里的灯影一明一暗，各晃各的
      const w = wave > 0 ? 1 - 0.14 * (1 + Math.sin(this.ms / 620 + i * 1.9)) : 1;
      img.setAlpha(a * full * w).setVisible(a > 0);
    });

    // 灯还没亮时和船一个颜色，亮了就不染
    const lit = lampAlpha(LAMP_FROM.boat, t);
    const color = mix(this.tones.boats ?? 0xffffff, 0xffffff, lit);
    this.boatLamps.forEach((lamp, i) => {
      const p = boats[i];
      if (p) lamp.place(p, 0.9 * lit * this.flicker(i), color, isBehind(p, boats) ? DEPTH.behindLamp : DEPTH.boatLamp);
      else lamp.hide();
    });
    const far = duskColor(300, t);
    this.farBoats.forEach(({ lamp, at }, i) => {
      const on = lampAlpha(LAMP_FROM.farBoats[i], t);
      lamp.place(at, 0.9 * on * this.flicker(i + MAX_BOATS), mix(far, 0xffffff, on), DEPTH.farLamp);
    });
  }

  /** 灯火轻轻地跳 */
  private flicker(i: number): number {
    return 0.95 + 0.05 * Math.sin(this.ms / 370 + i * 2.3);
  }

  /** 照现在天黑到几成重新染一遍；船、人、柜台的颜色放进 tones，RiverStage 看它换了就去分 */
  private dye(): void {
    const { t, art } = this;
    this.dyed = t;
    this.sky.set((y) => duskColor(y, t));
    art.edge?.setTint(duskColor(EDGE_Y, t));
    const tone = (night: number) => mix(0xffffff, night, t);
    for (const img of art.frame) img.setTint(tone(NIGHT_TONE.frame));
    for (const img of art.dock) img.setTint(tone(NIGHT_TONE.boats));
    const lit = lampAlpha(LAMP_FROM.windLamp, t);
    for (const img of this.windLamps) img.setTint(mix(tone(NIGHT_TONE.frame), 0xffffff, lit));
    const far = duskColor(300, t);
    for (const b of this.farBoats) for (const img of b.imgs) img.setTint(far);
    this.tones = t === 0 ? NO_SHADE : { boats: tone(NIGHT_TONE.boats), people: tone(NIGHT_TONE.people), counter: tone(NIGHT_TONE.counter), wood: tone(NIGHT_TONE.wood) };
  }
}
