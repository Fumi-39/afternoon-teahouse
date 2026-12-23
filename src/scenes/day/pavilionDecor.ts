// 小铺里给茶亭买的东西摆在哪里（第二章，docs/rules.md 12.11）：蓝印花布帘、陶瓮插芦花、檐下风灯、埠头长凳、棉罩子。
// 老店的在 shopDecor.ts；好炭的火画在 CounterView，阿舟看火在 AzhouView
import type Phaser from 'phaser';
import type { DayLayout } from './dayLayout.ts';
import type { PavilionArt } from './pavilion.ts';

/**
 * 从后到前：长凳在栏杆（5）前面、阿舟（6.2）后面；布帘盖住卷好的竹帘（8），铜铃（8.2）在它前面，风灯在两样中间；
 * 陶瓮在亭子里、凳子（9）后面，走路的客人从它前面过；棉罩子立在出餐托盘（39）后面
 */
const DEPTH = { bench: 5.2, curtain: 8.1, lamp: 8.15, urn: 8.9, cover: 38.8 };

/** 布帘、风灯的上沿：贴着横梁的下沿（54）挂，杆子压在梁上 */
const CURTAIN = { top: 50, w: 520 };
/** 风灯每格三盏，离格子正中多远（占帘子宽的几成）；图是两倍大的 */
const LAMP = { top: 54, at: [-0.33, 0, 0.33], k: 0.5 };
/** 风灯只挂在左上角纸牌右边、「还有 N 位客人」那行字左边：字从印章正中往左 66 起、最长 226，两头都再空 26 */
const LAMP_AIR = 26;
const COUNT_W = 66 + 226;
/** 陶瓮底：在台基上，比桌脚（592）靠里 */
const URN_BOTTOM = 566;
/** 长凳摆在埠头的木板上：river_rail 上两根系缆桩的正中（第 221 列）；凳脚藏在船牌的架子后面一点点；图是两倍大的 */
const BENCH = { x: 221, up: 5, k: 0.5 };
/** 棉罩子掀开、立在托盘后面：底边在托盘图（99 高）从下往上八成的地方，挡住接缝；图多高；上沿离桌脚至少多远（很宽的屏上柜台的东西画得大，会顶到） */
const COVER = { up: 0.8 * 99, h: 92, air: 6 };

export interface DecorSpots {
  curtains: { x: number; w: number }[];
  curtainTop: number;
  lamps: { x: number; y: number }[];
  urn: { x: number; y: number };
  bench: { x: number; y: number; k: number };
  cover: { x: number; y: number; kx: number; ky: number };
}

/** 每一样放在哪里；只算数，单元测试直接用（tests/rules/ch2Layout.test.ts 查它们挡不挡船牌、气泡、纸牌）。blinds：postPlace 给的 */
export function decorSpots(L: DayLayout, blinds: PavilionArt['blinds']): DecorSpots {
  const P = L.pavilion;
  if (!P) throw new Error('decorSpots 要用第二章的排法（pavilionLayoutFor）');
  const [from, to] = [L.hudX + L.hudW + LAMP_AIR, L.sealX - COUNT_W - LAMP_AIR];
  const coverY = L.baseY - COVER.up * L.s;
  return {
    curtains: blinds,
    curtainTop: CURTAIN.top,
    lamps: blinds.flatMap(({ x, w }) => LAMP.at.map((at) => ({ x: x + w * at, y: LAMP.top }))).filter(({ x }) => x > from && x < to),
    urn: { x: (L.seatX[0] + L.seatX[1]) / 2, y: URN_BOTTOM },
    bench: { x: P.river.railX + BENCH.x, y: P.cards[0].y - BENCH.up, k: BENCH.k * P.boatScale },
    cover: { x: L.serveTrayX, y: coverY, kx: L.serveTrayScaleX, ky: Math.min(L.s, (coverY - L.tableBottom - COVER.air) / COVER.h) },
  };
}

export interface PavilionDecor {
  /** 檐下的风灯，傍晚由 DuskFx 点亮 */
  lamps: Phaser.GameObjects.Image[];
  /** 跟着天气一起染的（交给 RiverStage）。布帘跟着亭子、长凳跟着埠头染，已经放进 art 了，不在这里 */
  shadeable: Phaser.GameObjects.Image[];
}

/** 画一次，之后不用管。has：这一样现在用着吗（买了、没收起来） */
export function placePavilionDecor(scene: Phaser.Scene, L: DayLayout, art: PavilionArt, has: (id: string) => boolean): PavilionDecor {
  const at = decorSpots(L, art.blinds);
  // 图还没进来的先不画，不出现缺图的绿方块
  const show = (id: string, key: string) => has(id) && scene.textures.exists(key);
  const put = (key: string, x: number, y: number, originY: number, depth: number) => scene.add.image(x, y, key).setOrigin(0.5, originY).setDepth(depth);
  const lamps: Phaser.GameObjects.Image[] = [];
  const shadeable: Phaser.GameObjects.Image[] = [];

  if (show('curtain', 'valance')) {
    for (const { x, w } of at.curtains) art.frame.push(put('valance', x, at.curtainTop, 0, DEPTH.curtain).setScale(w / CURTAIN.w, 1));
  }
  if (show('windlamps', 'wind_lamp')) for (const { x, y } of at.lamps) lamps.push(put('wind_lamp', x, y, 0, DEPTH.lamp).setScale(LAMP.k));
  if (show('urn', 'reed_urn')) shadeable.push(put('reed_urn', at.urn.x, at.urn.y, 1, DEPTH.urn).setScale(L.ss));
  if (show('bench', 'dock_bench')) art.dock.push(put('dock_bench', at.bench.x, at.bench.y, 1, DEPTH.bench).setScale(at.bench.k));
  if (show('cover', 'warm_cover')) shadeable.push(put('warm_cover', at.cover.x, at.cover.y, 1, DEPTH.cover).setScale(at.cover.kx, at.cover.ky));
  return { lamps, shadeable };
}
