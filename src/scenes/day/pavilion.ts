// 第二章「河边茶亭」客人后面不动的一切：河（三层）、台基的边沿石、柱子、屋檐、小铜铃（docs/ch2_design.md 第 3 节）。
// 河的三层左右挪到哪里看 riverPlace.ts；会动的（竹帘、雾、光、叶子）在 PavilionFx.ts，船在 BoatView.ts。
// 图都按画面高 860 画，1 个像素 = 1 个单位，只左右挪、不缩放。
import type Phaser from 'phaser';
import type { DayLayout } from './dayLayout.ts';
import { EDGE_STONE } from './riverPlace.ts';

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

/** 河的一层：图，和露出来的是图里的哪一块 */
export interface RiverLayer {
  img: Phaser.GameObjects.Image;
  crop: { x: number; y: number; w: number; h: number };
}

/** 画好以后交给别人接着用的 */
export interface PavilionArt {
  /** 最后面那张河景 */
  back: Phaser.GameObjects.Image;
  /** 河的三层，天气一起染色：只染后景的话，楼梯、栏杆接着的地方会有一道色差 */
  river: Phaser.GameObjects.Image[];
  /** 同样是那三层，多了露出来的是哪一块：后四天的天色上下不一样，要再裁开（skyFx.ts 的 RiverTint）。没有图的那层不在里面 */
  layers: RiverLayer[];
  /** 竹帘挂在哪里（正中、多宽），从左到右五卷；最外面两卷有一大截在屏幕外面 */
  blinds: { x: number; w: number }[];
  /** 檐下的小铜铃（没有这张图是 null）。画好就看得见，第 1 天由 DayScene 先藏起来 */
  bell: Phaser.GameObjects.Image | null;
  /** 台基的边沿石（没铺是 null）、屋檐、四根柱子；posts：柱子的正中，和 pillars 一一对应 */
  edge: Phaser.GameObjects.Image | null;
  eave: Phaser.GameObjects.Image;
  pillars: Phaser.GameObjects.Image[];
  posts: number[];
  /**
   * 傍晚要跟着暗的：frame 是亭子（屋檐、柱子、铜铃）和挂在亭子上的，dock 是摆在埠头上、和船一个颜色的。
   * 小铺买的布帘、长凳由 placePavilionDecor 加进来
   */
  frame: Phaser.GameObjects.Image[];
  dock: Phaser.GameObjects.Image[];
}

/**
 * 柱子和帘子在哪里：四根柱子等距（left 是最左边那根的正中，pitch 是柱距），最外面两根站在安全线外一点，不占客座的地方。
 * 帘子在柱子中间挂三卷，最外面两根柱子的外侧各一卷：外侧不挂的话，开门前左右两头会先露出河来
 */
export function postPlace(L: Pick<DayLayout, 'W' | 'safe'>): { left: number; pitch: number; blinds: { x: number; w: number }[] } {
  const left = Math.max(4, L.safe.left - 22);
  const pitch = (L.W - Math.max(4, L.safe.right - 22) - left) / 3;
  return { left, pitch, blinds: [-1, 0, 1, 2, 3].map((i) => ({ x: left + pitch * (i + 0.5), w: pitch - BLIND_GAP * 2 })) };
}

/** 屋檐那张图（2560 宽，正中对着屏幕正中）上一排滴水瓦的尖：离图的左边多远起、隔多远、几个 */
const TIPS = { w: 2560, from: 22, gap: 27.9, n: 91 };
/** 点单气泡（CustomerView.ts，最宽 320）从客人正中往左、往右多远；坐着的人、排队的人半个身子；柱子半边。都再空一点 */
const KEEP_OFF = { bubbleL: 44, bubbleR: 290, body: 100, queue: 100, pillar: 22 };
/** 至少要有几处滴水：再少就像屋顶漏了一个洞，不像雨刚停 */
const MIN_TIPS = 6;

/**
 * 雨刚停时（第 7 天）檐口哪些瓦尖滴水：不从气泡、船牌、排队的人和他的耐心条背后落下来（看不全，还分心），也不藏在柱子后面。
 * SE 和更窄的屏三个气泡一个挨一个，剩不下几处：那就只让开客人，从气泡右半边的后面落（水滴画在气泡后面，挡不着字），
 * 在两位客人中间露出来。位置是画面里的 x
 */
export function dripTips(L: Pick<DayLayout, 'W' | 'safe' | 'ss' | 'seatX' | 'door' | 'pavilion'>): number[] {
  const { left, pitch } = postPlace(L);
  const card = L.pavilion?.cards[0];
  const others: (readonly [number, number])[] = [
    ...[0, 1, 2, 3].map((i) => [left + pitch * i - KEEP_OFF.pillar, left + pitch * i + KEEP_OFF.pillar] as const),
    [L.door.queueX - KEEP_OFF.queue * L.ss, L.door.queueX + KEEP_OFF.queue * L.ss],
    ...(card ? [[card.x - 6, card.x + card.w + 6] as const] : []),
  ];
  const all = Array.from({ length: TIPS.n }, (_, i) => L.W / 2 - TIPS.w / 2 + TIPS.from + TIPS.gap * i).filter((x) => x > 6 && x < L.W - 6);
  /** 每位客人左边、右边各让开这么多以后还剩哪些 */
  const free = (toLeft: number, toRight: number): number[] => {
    const off = [...L.seatX.map((x) => [x - toLeft * L.ss, x + toRight * L.ss] as const), ...others];
    return all.filter((x) => !off.some(([a, b]) => x > a && x < b));
  };
  const clear = free(KEEP_OFF.bubbleL, KEEP_OFF.bubbleR);
  return clear.length >= MIN_TIPS ? clear : free(KEEP_OFF.body, KEEP_OFF.body);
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
  const { left, pitch, blinds } = postPlace(L);
  const posts = [0, 1, 2, 3].map((i) => Math.round(left + pitch * i));
  const pillars = posts.map((x) => put('pavilion_pillar', x, BEAM_BOTTOM, DEPTH.pillar).setOrigin(0.5, 0));

  // ---------- 小铜铃 ----------
  let bellX = (L.seatX[0] + BUBBLE_R * L.ss + L.seatX[1] - BUBBLE_L * L.ss) / 2;
  for (let i = 0; i < 4; i++) {
    const post = left + pitch * i;
    if (Math.abs(bellX - post) < BELL_AIR) bellX = post + (bellX > post ? BELL_AIR : -BELL_AIR);
  }
  const bell = scene.textures.exists('eave_bell') ? put('eave_bell', bellX, BELL_Y, DEPTH.bell).setOrigin(0.5, 0).setScale(L.ss) : null;
  const cut = Math.max(0, join - stairsX);
  const layers: RiverLayer[] = [
    { img: back, crop: { x: 0, y: 0, w: back.width, h: back.height } },
    { img: rail, crop: { x: 0, y: 0, w: join - railX, h: RAIL.h } },
    { img: stairs, crop: { x: cut, y: 0, w: STAIRS.w - cut, h: STAIRS.h } },
  ];
  return {
    back, river: [back, rail, stairs], layers: layers.filter((l) => l.img.visible), blinds, bell, edge, eave, pillars, posts,
    frame: [eave, ...pillars, ...(bell ? [bell] : [])],
    dock: [],
  };
}
