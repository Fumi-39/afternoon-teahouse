// 第二章「河边茶亭」客人后面不动的一切：河（三层）、台基的边沿石、柱子、屋檐、小铜铃（docs/ch2_design.md 第 3 节）。
// 河的三层左右挪到哪里看 riverPlace.ts；会动的（竹帘、雾、光、叶子）在 PavilionFx.ts，船在 BoatView.ts。
// 图都按画面高 860 画，1 个像素 = 1 个单位，只左右挪、不缩放。
import Phaser from 'phaser';
import type { DayLayout } from './dayLayout';
import { EDGE_STONE } from './riverPlace';

/**
 * 从后到前（code_plan 4.1）。船（BoatView）在 4：在桥洞的前面，在楼梯、埠头、栏杆的后面。
 * 阿舟 6.2、地上的担子 6.6 在栏杆和边沿石中间；飘叶、光带 6.8～6.9；放下来的竹帘 8；都比客人（凳子 9）低。
 */
const DEPTH = { back: 0, near: 5, edge: 6.7, eave: 7, pillar: 7.5, bell: 8.2 };

/** 河的三层：上沿在画面里多高；栏杆、楼梯两层的图多宽多高（裁的时候用） */
const BACK_W = 2408;
const RAIL = { y: 318, h: 87 };
const STAIRS = { y: 158, w: 551, h: 247 };
/** 横梁的下沿：柱子从这里往下 */
const BEAM_BOTTOM = 54;
/** 台基的边沿石铺在哪里（石墩的底边在 526，正好站在它上面） */
const EDGE_Y = 500;
/**
 * 竹帘两头离柱子正中多远：柱身半边宽 16，帘子压住它的边，不漏出一条河。
 * 正式图的柱子、竹帘两边各有一两像素是透明的（2026-12-23 量的），所以多压 2 个单位：写 15 时换上正式图，左边会漏一条细缝
 */
const BLIND_GAP = 13;
/** 小铜铃：绳子从横梁下沿里面一点挂下来；左右在第一、二位客人的气泡中间（柱子边上会被气泡挡住） */
const BELL_Y = 52;
const BUBBLE_R = 267;
const BUBBLE_L = 15;
/** 小铜铃的正中离柱子正中至少多远（柱身半边 16、铃半边 13，再空一点）：很宽的屏上那里正好有一根柱子 */
const BELL_AIR = 38;

/** 画好以后交给别人接着用的 */
export interface PavilionArt {
  /** 最后面那张河景 */
  back: Phaser.GameObjects.Image;
  /** 河的三层，天气一起染色：只染后景的话，楼梯、栏杆接着的地方会有一道色差 */
  river: Phaser.GameObjects.Image[];
  /** 竹帘挂在哪里（正中、多宽），从左到右五卷；最外面两卷有一大截在屏幕外面 */
  blinds: { x: number; w: number }[];
  /** 檐下的小铜铃（没有这张图是 null）。画好就看得见，第 1 天由 DayScene 先藏起来 */
  bell: Phaser.GameObjects.Image | null;
  /** 台基的边沿石（没铺是 null）、屋檐、四根柱子；posts：柱子的正中，和 pillars 一一对应 */
  edge: Phaser.GameObjects.Image | null;
  eave: Phaser.GameObjects.Image;
  pillars: Phaser.GameObjects.Image[];
  posts: number[];
}

/** 画一次，之后不用管（场景重来时 Phaser 会一起收走） */
export function placePavilion(scene: Phaser.Scene, L: DayLayout): PavilionArt {
  const P = L.pavilion;
  if (!P) throw new Error('placePavilion 要用第二章的排法（computePavilionLayout）');
  // 图还没进来的先不画，不出现缺图的绿方块
  const put = (key: string, x: number, y: number, depth: number): Phaser.GameObjects.Image => {
    const ok = scene.textures.exists(key);
    return scene.add.image(x, y, ok ? key : '__DEFAULT').setOrigin(0, 0).setDepth(depth).setVisible(ok);
  };

  // ---------- 河 ----------
  const { river } = P;
  const back = put('river_back', L.W - BACK_W, 0, DEPTH.back);
  // 栏杆和楼梯两层都落在整数上，在同一条线上一左一右裁开，接缝不会发虚、也不会叠出一道
  const railX = Math.round(river.railX);
  const stairsX = Math.round(river.stairsX);
  const join = Math.round(river.join);
  const rail = put('river_rail', railX, RAIL.y, DEPTH.near);
  if (rail.visible) rail.setCrop(0, 0, join - railX, RAIL.h);
  const stairs = put('river_stairs', stairsX, STAIRS.y, DEPTH.near);
  if (stairs.visible && join > stairsX) stairs.setCrop(join - stairsX, 0, STAIRS.w, STAIRS.h);

  // ---------- 亭子 ----------
  const centered = (key: string, y: number, depth: number) => {
    const img = put(key, L.W / 2, y, depth).setOrigin(0.5, 0);
    // 图宽和屏幕宽一单一双时会差半格：对齐到整数，画面不发虚
    return img.setX(Math.round(L.W / 2 - img.width / 2) + img.width / 2);
  };
  const edge = EDGE_STONE ? centered('pavilion_edge', EDGE_Y, DEPTH.edge) : null;
  const eave = centered('pavilion_eave', 0, DEPTH.eave);
  // 四根柱子等距；最外面两根站在安全线外一点，不占客座的地方
  const left = Math.max(4, L.safe.left - 22);
  const right = L.W - Math.max(4, L.safe.right - 22);
  const pitch = (right - left) / 3;
  const posts = [0, 1, 2, 3].map((i) => Math.round(left + pitch * i));
  const pillars = posts.map((x) => put('pavilion_pillar', x, BEAM_BOTTOM, DEPTH.pillar).setOrigin(0.5, 0));

  // 竹帘：柱子中间三卷，最外面两根柱子的外侧各一卷。外侧不挂的话，开门前左右两头会先露出河来
  const blinds = [-1, 0, 1, 2, 3].map((i) => ({ x: left + pitch * (i + 0.5), w: pitch - BLIND_GAP * 2 }));

  // ---------- 小铜铃 ----------
  let bellX = (L.seatX[0] + BUBBLE_R * L.ss + L.seatX[1] - BUBBLE_L * L.ss) / 2;
  for (let i = 0; i < 4; i++) {
    const post = left + pitch * i;
    if (Math.abs(bellX - post) < BELL_AIR) bellX = post + (bellX > post ? BELL_AIR : -BELL_AIR);
  }
  const bell = scene.textures.exists('eave_bell') ? put('eave_bell', bellX, BELL_Y, DEPTH.bell).setOrigin(0.5, 0).setScale(L.ss) : null;
  return { back, river: [back, rail, stairs], blinds, bell, edge, eave, pillars, posts };
}
