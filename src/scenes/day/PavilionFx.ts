// 第二章「河边茶亭」会动的景：开门时卷起来的竹帘、早上的雾、中午的光带、飘叶；大雾、斜阳、雨后在 skyFx.ts，傍晚在 duskFx.ts。
// 三个新效果（这里、AzhouView、PorterLoad）守同一套规矩：
// - 只用 sync 传进来的毫秒推进，不用 tween、不用 time.delayedCall：暂停时那些不会停；
// - 不 setInteractive：DayScene.onPointer 看到手指下面有能点的对象就不处理了；
// - 构造时把东西全建好，之后只改位置、透明度、显不显示，不边玩边 new；
// - 场景重来时显示对象由 Phaser 收走：类里不留全局的东西，不加监听。
// 还有一条：这些加起来不超过半个画面的面积，不加铺满全屏的半透明层（冷暖用 setTint，不花钱）。手机上真卡，先关近处的雾，再关光带。
import Phaser from 'phaser';
import type { Weather } from '../../data/ch2/pavilionDays';
import type { DayPlan } from '../../game/rules/types';
import { slice9 } from '../../ui/widgets';
import type { BoatPose } from './BoatView';
import type { DayLayout } from './dayLayout';
import { DuskFx } from './duskFx';
import type { PavilionArt } from './pavilion';
import { smooth } from './riverPlace';
import { NO_SHADE, skyFx, type Shade, type SkyFx } from './skyFx';

/** 从后到前：远处的雾在船后面，近处的雾在栏杆前面；叶子、光带在柱子（7.5）后面；竹帘盖住外面的一切，在客人后面 */
const DEPTH = { mistFar: 1, mistNear: 5.5, leaf: 6.8, beam: 6.9, blind: 8 };

// ---- 竹帘 ----
/** 卷好时那一卷的正中、放到底时那一卷的正中；帘子的上沿 */
const ROLL_TOP = 80;
const ROLL_LOW = 500;
const BLIND_TOP = 62;
/** 放下来的那张图多宽多高（只横着拉） */
const DOWN = { w: 620, h: 438 };
/** 那一卷的图：多高，两头连着绳圈的一截多长（不变形，只拉中间） */
const ROLL = { h: 36, cap: 90 };
/** 刚开始卷时有多粗（卷得越多越粗） */
const THIN = 0.55;
/** 一卷卷多久；中间那卷先走，往两边每卷晚多久 */
const ROLL_MS = 900;
const ROLL_LAG = 120;

// ---- 雾 ----
/** 上下从哪里到哪里、多浓 */
const MIST_FAR = { top: 150, bottom: 330, alpha: 0.55 };
const MIST_NEAR = { top: 270, bottom: 400, alpha: 0.4 };
const MIST_DRIFT = 40;
/** 开门以后先不动，再慢慢散，到第 50 秒散完 */
const MIST_HOLD_MS = 8000;
const MIST_GONE_MS = 50000;
/** 有雾时河景偏冷、暗一点；中午偏暖 */
const COLD = 0xc9d6dc;
const WARM = 0xfff6e0;

// ---- 中午 ----
/** 河景本来就亮，光带淡于 0.3 就看不出来 */
const BEAM = { top: 60, bottom: 360, low: 0.32, high: 0.46 };
const LEAVES = 6;
const LEAF_FROM = 60;
/** 落在街上哪里（栏杆外沿 400、台基边沿石 500 中间） */
const LEAF_LAND = [440, 482];
const LEAF_EVERY = [1600, 3200];
const LEAF_FALL_MS = [6200, 8600];
/** 落地以后躺多久、再淡掉 */
const LEAF_REST_MS = 1600;
const LEAF_FADE_MS = 600;

interface Blind {
  roll: Phaser.GameObjects.Container;
  down: Phaser.GameObjects.Image;
  /** 开门以后过多久才轮到它 */
  wait: number;
}

interface Mist {
  img: Phaser.GameObjects.Image;
  alpha: number;
  /** 往哪边先漂 */
  dir: number;
}

interface Leaf {
  img: Phaser.GameObjects.Image;
  /** 飘了多久；没在飘是 null */
  age: number | null;
  fall: number;
  x: number;
  land: number;
  /** 一路往左吹多远、左右摆多远、从哪里摆起、转多少 */
  drift: number;
  sway: number;
  phase: number;
  spin: number;
}

const between = ([lo, hi]: readonly number[]): number => lo + Math.random() * (hi - lo);

/** 两种颜色中间 t（0～1）的颜色 */
function mix(a: number, b: number, t: number): number {
  const ch = (shift: number) => Math.round(((a >> shift) & 255) + (((b >> shift) & 255) - ((a >> shift) & 255)) * t) << shift;
  return ch(16) | ch(8) | ch(0);
}

export class PavilionFx {
  private readonly W: number;
  private readonly river: Phaser.GameObjects.Image[];
  private blinds: Blind[] = [];
  private mists: Mist[] = [];
  /** 雾还没散完（河景还染着冷色） */
  private misty = false;
  private beam: Phaser.GameObjects.Image | null = null;
  private leaves: Leaf[] = [];
  /** 后四天的天气 */
  private readonly sky: SkyFx | null;
  /** 开门了没有；开门以后走了多久（营业时间，暂停不算） */
  private opened = false;
  private ms = 0;
  private nextLeaf = 700;
  private leafN = 0;

  /** opts 只有傍晚用：天黑多快照计划表算（plan），檐下买了的风灯跟着点亮（lamps） */
  constructor(scene: Phaser.Scene, L: DayLayout, art: PavilionArt, weather: Weather, opts: { plan?: DayPlan; lamps?: readonly Phaser.GameObjects.Image[] } = {}) {
    this.W = L.W;
    this.river = art.river;
    // 图还没进来的先不画，不报错
    const has = (key: string) => scene.textures.exists(key);

    if (has('pavilion_blind') && has('pavilion_blind_down')) {
      const mid = (art.blinds.length - 1) / 2;
      this.blinds = art.blinds.map(({ x, w }, i) => ({
        down: scene.add.image(x, BLIND_TOP, 'pavilion_blind_down').setOrigin(0.5, 0).setScale(w / DOWN.w, 1).setDepth(DEPTH.blind),
        roll: slice9(scene, 'pavilion_blind', w, ROLL.h, ROLL.cap, ROLL.cap, 0, 0).setX(x).setDepth(DEPTH.blind),
        wait: Math.abs(i - mid) * ROLL_LAG,
      }));
      for (const b of this.blinds) this.setBlind(b, 0);
    }

    if (weather === 'mist') {
      this.misty = true;
      this.tint(COLD);
      if (has('fx_mist')) {
        // 图的四边是淡掉的：比屏幕宽四成，两头淡的地方留在屏幕外面。只算露在画面里的，一共约 0.36 个画面
        const strip = (m: typeof MIST_FAR, depth: number, dir: number): Mist => ({
          img: scene.add.image(L.W / 2, (m.top + m.bottom) / 2, 'fx_mist').setDisplaySize(L.W * 1.4, m.bottom - m.top).setAlpha(m.alpha).setDepth(depth).setFlipX(dir < 0),
          alpha: m.alpha,
          dir,
        });
        this.mists = [strip(MIST_FAR, DEPTH.mistFar, 1), strip(MIST_NEAR, DEPTH.mistNear, -1)];
      }
    } else if (weather === 'noon') {
      this.tint(WARM);
      if (has('fx_noon')) {
        this.beam = scene.add.image(L.W / 2, BEAM.top, 'fx_noon').setOrigin(0.5, 0).setDisplaySize(L.W, BEAM.bottom - BEAM.top).setBlendMode(Phaser.BlendModes.ADD).setDepth(DEPTH.beam);
        this.beam.setAlpha((BEAM.low + BEAM.high) / 2);
      }
      const keys = ['leaf_1', 'leaf_2', 'leaf_3'].filter(has);
      if (keys.length > 0) {
        this.leaves = Array.from({ length: LEAVES }, (_, i) => ({
          img: scene.add.image(0, 0, keys[i % keys.length]).setDepth(DEPTH.leaf).setVisible(false),
          age: null, fall: 1, x: 0, land: 0, drift: 0, sway: 0, phase: 0, spin: 0,
        }));
      }
    }
    this.sky = weather === 'dusk' && opts.plan ? new DuskFx(scene, L, art, opts.plan, opts.lamps ?? []) : skyFx(scene, L, art, weather);
  }

  /** 点了「开门营业」：竹帘开始往上卷。叫第二次不算 */
  open(): void {
    this.opened = true;
  }

  /** 每帧，在 BoatView.sync 之后。ranMs：这一帧营业时间走了多少，暂停是 0；boats：河上的船现在在哪里 */
  sync(ranMs: number, boats: readonly BoatPose[] = []): void {
    if (!this.opened || ranMs <= 0) return;
    this.ms += ranMs;
    this.rollBlinds();
    this.clearMist();
    if (this.beam) this.beam.setAlpha((BEAM.low + BEAM.high) / 2 + ((BEAM.high - BEAM.low) / 2) * Math.sin(this.ms / 2300));
    this.dropLeaves(ranMs);
    this.sky?.sync(ranMs, boats);
  }

  /** 天气现在要给船、人、柜台、桌凳染什么颜色（RiverStage 去分）；河景、亭子自己染，不在这里 */
  shade(): Shade {
    return this.sky?.shade() ?? NO_SHADE;
  }

  /** 船伯的船出来了：傍晚马上赶到天全黑 */
  finish(): void {
    this.sky?.finish?.();
  }

  /** 给浏览器测试看暂停时动没动：会动的东西现在的位置、透明度，排成一串数 */
  debugState(): number[] {
    return [
      ...this.blinds.flatMap((b) => [b.roll.y, b.roll.scaleY]),
      ...this.mists.flatMap((m) => [m.img.x, m.img.alpha]),
      ...(this.beam ? [this.beam.alpha] : []),
      ...this.leaves.flatMap((l) => (l.age === null ? [] : [l.img.x, l.img.y, l.img.angle, l.img.alpha])),
      ...(this.sky?.debugState() ?? []),
    ];
  }

  // ---------------- 里面的 ----------------

  private tint(color: number): void {
    for (const img of this.river) img.setTint(color);
  }

  /** 一卷帘子卷到几成（0 放到底，1 卷好了） */
  private setBlind(b: Blind, t: number): void {
    const k = smooth(t);
    const y = ROLL_LOW - (ROLL_LOW - ROLL_TOP) * k;
    b.roll.setY(y).setScale(1, THIN + (1 - THIN) * k);
    // 帘子只画那一卷上面的部分：看起来就是一圈一圈卷上去的
    b.down.setCrop(0, 0, DOWN.w, Math.min(DOWN.h, Math.max(0, y - BLIND_TOP))).setVisible(t < 1);
  }

  private rollBlinds(): void {
    for (const b of this.blinds) if (b.down.visible) this.setBlind(b, (this.ms - b.wait) / ROLL_MS);
  }

  private clearMist(): void {
    if (!this.misty) return;
    const gone = smooth((this.ms - MIST_HOLD_MS) / (MIST_GONE_MS - MIST_HOLD_MS));
    for (const m of this.mists) m.img.setX(this.W / 2 + m.dir * MIST_DRIFT * Math.sin(this.ms / 6500)).setAlpha(m.alpha * (1 - gone));
    this.tint(mix(COLD, 0xffffff, gone));
    if (gone < 1) return;
    // 散完了：不留透明的大图在画面上，也不用再算
    for (const m of this.mists) m.img.setVisible(false);
    for (const img of this.river) img.clearTint();
    this.misty = false;
  }

  private dropLeaves(ran: number): void {
    if (this.leaves.length === 0) return;
    this.nextLeaf -= ran;
    if (this.nextLeaf <= 0) {
      this.nextLeaf = between(LEAF_EVERY);
      // 三种叶子轮着来；六片都还在就等下一次
      const l = Array.from({ length: LEAVES }, (_, i) => this.leaves[(this.leafN + i) % LEAVES]).find((x) => x.age === null);
      if (l) {
        this.leafN = this.leaves.indexOf(l) + 1;
        Object.assign(l, {
          age: 0, fall: between(LEAF_FALL_MS), x: between([60, this.W + 60]), land: between(LEAF_LAND),
          drift: between([60, 160]), sway: between([18, 34]), phase: between([0, 6]), spin: between([-200, 200]),
        });
      }
    }
    for (const l of this.leaves) {
      if (l.age === null) continue;
      l.age += ran;
      const t = Math.min(1, l.age / l.fall);
      const swing = l.phase + (Math.min(l.age, l.fall) / 1000) * 2.1;
      l.img.setPosition(l.x - l.drift * t + l.sway * Math.sin(swing), LEAF_FROM + (l.land - LEAF_FROM) * t - Math.abs(Math.cos(swing)) * 8 * (1 - t));
      l.img.setAngle(l.spin * t + 28 * Math.cos(swing)).setVisible(true);
      const rest = l.age - l.fall - LEAF_REST_MS;
      l.img.setAlpha(rest <= 0 ? 1 : Math.max(0, 1 - rest / LEAF_FADE_MS));
      if (rest >= LEAF_FADE_MS) {
        l.img.setVisible(false);
        l.age = null;
      }
    }
  }
}
