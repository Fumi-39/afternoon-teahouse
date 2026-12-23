// 第二章「河边茶亭」的河怎么摆：河的三层图、船的水道、阿舟、担子、河上的人喊话的字框各在哪里。
// 只算数，不碰画面，单元测试直接用（tests/rules/ch2River.test.ts）。
// 数是在正式的河（art_inbox/e1-3_river_empty_v1.png 切成的三层，tools/ch2_art.py）上量的，单位都是画面单位。
//
// 三层能分开左右挪：后景（river_back，天空、对岸、河水、整座桥、石板街）和楼梯（river_stairs）跟着屏幕右边走，
// 埠头和一长排栏杆（river_rail）跟着左边走；栏杆的横栏处处一样高，挪开以后在 join 那里接得上。
import type { DayLayout } from './dayLayout.ts';

/** 担子放的一个地方：x、y 是筐底正中，k 是大小 */
export interface LoadSpot {
  x: number;
  y: number;
  k: number;
}

export interface RiverPlace {
  /** 河的三层图左边放在哪里；栏杆和楼梯在 join 接上（左边用 river_rail，右边用 river_stairs） */
  backX: number;
  railX: number;
  stairsX: number;
  join: number;
  /** 船停好时船身正中 */
  dockX: number;
  /** 船从这条线后面出来（楼梯的斜栏杆） */
  bridgeX: number;
  /** 整条藏好时的中心 */
  hiddenX: number;
  /** 从这里起是原大、中间的水道 */
  turnX: number;
  /** 停好时的吃水线 */
  dockY: number;
  /** 阿舟的脚 */
  azhou: { x: number; y: number };
  /** 担子放的地方，最多三副 */
  loads: LoadSpot[];
}

/** 画在原图 1864 宽的格子里的东西：楼梯那层的左边、船从哪里出来、整条藏好、划到哪里起是原大 */
const REF_W = 1864;
const STAIRS_IN = 1313;
const BRIDGE_IN = 1622;
const HIDDEN_IN = 1784;
const TURN_IN = 1450;
/** river_rail 上每根望柱的中心在第几列；埠头正中（船靠在它后面）、埠头右边那根望柱的右沿 */
const POSTS = [101, 340, 542, 782, 1030, 1281, 1534, 1782, 2033];
const DOCK_IN = 262;
const DOCK_POST_R = 359;
/** river_stairs 自带的那根望柱（1864 格子里），两层在它左边 30 接 */
const STAIRS_POST = 1534;
const JOIN_BACK = 30;
/** 船身的一半（不算橹）：船头正好停在安全线上 */
const HULL_HALF = 118;
/** 坐着的客人半个身子、茶桌半张、排队的人半个身子（都乘 ss） */
const GUEST_HALF = 79;
const TABLE_HALF = 134;
const QUEUE_HALF = 94;
/** 阿舟画多大（再乘 boatScale）：和船上的爷爷只隔一道栏杆，照原图大小画，爷爷只有他四成高，像个小玩偶 */
export const AZHOU_K = 0.85;
/** 阿舟半个身子多宽、脚站在哪里（栏杆的底边在 400，再高就踩在石头上了）。他身上的数都是原图大小，用的时候乘 AZHOU_K */
const AZHOU_HALF = 38;
const AZHOU_Y = 404;
/** 他两只脚从正中往左露多少，再空一点：船牌的木架立在前面，柱子头正好在他脚的高度，挨着的话会盖住一只脚 */
const AZHOU_FOOT = 34;
/** 船的三条吃水线：河中间、靠岸（埠头台面的远边在 365）、刚从桥后面出来（远一点、小一点） */
const MID_Y = 334;
const DOCK_Y = 360;
const FAR_Y = 300;
const FAR_K = 0.85;
/** 停着的船的船身在吃水线下面还有一点，离船牌至少这么远 */
const CARD_AIR = 22;
/** 快到埠头时从多远开始往里靠 */
const DOCK_TURN = 190;

/**
 * 亭子台基的边沿石（pavilion_edge，E2-11）接不接上：true 时横着铺一条，柱子站在它上面，担子跟着往外放一点（−11）。
 * 小克 2026-12-23：先接上，拼进去看了再定；不要的话改成 false 就行
 */
export const EDGE_STONE = true;
const LOAD_Y = EDGE_STONE ? 494 : 505;

const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));

/** 0 → 1，两头慢中间快（先夹到 0～1） */
export const smooth = (t: number): number => {
  const k = clamp(t, 0, 1);
  return k * k * (3 - 2 * k);
};

export function riverPlace(o: { W: number; safeLeft: number; seatX: readonly number[]; ss: number; boatScale: number; queueX: number; cardTop: number; cardRight: number }): RiverPlace {
  const { W, safeLeft, seatX, ss, boatScale, queueX, cardTop, cardRight } = o;
  const backX = W - REF_W;
  const railX = clamp(safeLeft - 134, -40, 0);
  // 两层栏杆在楼梯那根望柱左边接；river_rail 正好有一根望柱挤在旁边时，往左让到那根的外面，免得两根柱子挨在一起
  const postR = backX + STAIRS_POST;
  const crowd = POSTS.map((c) => railX + c).find((p) => p >= postR - 90 && p < postR - 5);
  const join = (crowd ?? postR) - JOIN_BACK;
  // 阿舟站在埠头右边那根望柱和第一位客人的正中间；木架的柱子头会盖住他的脚时往右让一点，但不碰到客人
  const guestL = seatX[0] - GUEST_HALF * ss;
  const azhouK = boatScale * AZHOU_K;
  const azhouX = Math.max((railX + DOCK_POST_R + guestL) / 2, Math.min(cardRight + AZHOU_FOOT * azhouK, guestL - AZHOU_HALF * azhouK));
  // 船停在埠头后面；船尾摇橹的人不被阿舟挡住，船头也不伸出安全线
  const half = HULL_HALF * boatScale;
  const dockX = Math.max(safeLeft + half, Math.min(railX + DOCK_IN, azhouX - AZHOU_HALF - half));
  // 担子：第三张桌子和排队的人中间，一副在前、两副在后
  const loadX = (seatX[2] + TABLE_HALF * ss + queueX - QUEUE_HALF * ss) / 2;
  return {
    backX,
    railX,
    stairsX: backX + STAIRS_IN,
    join,
    dockX,
    bridgeX: backX + BRIDGE_IN,
    hiddenX: backX + HIDDEN_IN,
    turnX: backX + TURN_IN,
    // 停着的船整个露在船牌上面（宽屏上船牌往上让了一点，水线也跟着让）
    dockY: Math.min(DOCK_Y, cardTop - CARD_AIR),
    azhou: { x: azhouX, y: AZHOU_Y },
    loads: [
      { x: loadX, y: LOAD_Y, k: ss },
      { x: loadX + 34 * ss, y: LOAD_Y - 30, k: 0.92 * ss },
      { x: loadX - 34 * ss, y: LOAD_Y - 30, k: 0.92 * ss },
    ],
  };
}

/** 亭子四根柱子的正中，从左到右（和 pavilion.ts 画柱子是同一个式子）：最外面两根站在安全线外一点，中间等距 */
export function postsX(L: Pick<DayLayout, 'W' | 'safe'>): number[] {
  const left = Math.max(4, L.safe.left - 22);
  const right = L.W - Math.max(4, L.safe.right - 22);
  return [0, 1, 2, 3].map((i) => Math.round(left + ((right - left) / 3) * i));
}

/** 看火那天担子的底边：坐着的大叔的（沿街走的阿舟脚在 436，从它后面过）、后面那两副再往上多少、排队那位的 */
const TEND_LOAD_Y = 462;
const TEND_LOAD_BACK = 26;
const TEND_QUEUE_Y = 474;
/** 第二位客人右边、第三位客人左边（画画姑娘背着画板，最宽）要让开多少，乘 ss；柱身半边加一点空 */
const LOAD_CLEAR_L = 70;
const LOAD_CLEAR_R = 92;
const POST_CLEAR = 20;
/** 一副担子连两边的空占多宽（原大） */
const LOAD_ROOM = 243;

/**
 * 阿舟看火的一天（小铺的「阿舟看火」）担子放哪里：原来的地方要给他站。
 * seated：坐着的大叔的，放在第二、三位客人中间的街上；queue：在檐下排队的那一位的，放在他身后
 */
export function tendLoads(L: Pick<DayLayout, 'W' | 'safe' | 'seatX' | 'ss' | 'door'>): { seated: LoadSpot[]; queue: LoadSpot } {
  const { ss, seatX } = L;
  let lo = seatX[1] + LOAD_CLEAR_L * ss;
  let hi = seatX[2] - LOAD_CLEAR_R * ss;
  for (const post of postsX(L)) {
    const mid = (lo + hi) / 2;
    if (post > lo - POST_CLEAR && post < mid) lo = Math.max(lo, post + POST_CLEAR);
    else if (post >= mid && post < hi + POST_CLEAR) hi = Math.min(hi, post - POST_CLEAR);
  }
  // 太窄的屏（iPad）中间放不下：缩到刚好不碰柱子为止，压在客人身后一点
  const k = Math.max(0.55 * ss, Math.min(0.82 * ss, (hi - lo) / LOAD_ROOM));
  const x = (lo + hi) / 2;
  const back = { y: TEND_LOAD_Y - TEND_LOAD_BACK, k: 0.92 * k };
  return {
    seated: [{ x, y: TEND_LOAD_Y, k }, { x: x + 34 * k, ...back }, { x: x - 34 * k, ...back }],
    queue: { x: L.door.queueX + 14 * ss, y: TEND_QUEUE_Y, k: 0.86 * ss },
  };
}

/** 船在 x 时的吃水线和大小（1 = 原大，不含 boatScale）：刚出来时远一点、小一点，划到河中间是原大，快到埠头往里靠 */
export function laneAt(x: number, R: RiverPlace): { y: number; k: number } {
  const e = smooth((x - R.turnX) / (R.hiddenX - R.turnX));
  const d = smooth(1 - (x - R.dockX) / DOCK_TURN);
  return { y: MID_Y - (MID_Y - FAR_Y) * e + (R.dockY - MID_Y) * d, k: 1 - (1 - FAR_K) * e };
}

/**
 * 给前面停着的船让路、从它后面绕过去的那条走的水道：一路都远一点、小一点，不往埠头靠。
 * 大小和远近的关系跟上面一样（吃水线高 34 → 小 0.15）
 */
export const PASS_LANE = { y: 312, k: 0.9 };

// ---------------- 河上的人喊话的字框（船家、阿舟） ----------------

/** 字框：字多大（pt）、框多高、字的左右一共空多少、小尾巴多长 */
export const SHOUT = { pt: 16, h: 48, pad: 22, tail: 12 };
/** 字框正中比吃水线高多少（船家的斗笠尖上面）、比阿舟的脚高多少（底边也在停着的船家的斗笠尖上面）；都乘 boatScale */
const BOAT_SHOUT_UP = 112;
const AZHOU_SHOUT_UP = 156;
/** 字框离阿舟身子的正中多远（挥手时举起来的手在正中往左 42，字框不盖住它），原图大小 */
const AZHOU_SHOUT_GAP = 44;
/** 船家站在船身正中往右多远（乘 boatScale 和水道的大小）：字框的小尾巴指着他 */
export const BOATMAN = 97;

/**
 * 能放字框的那一块：左上角纸牌的下面、安全线和阿舟的中间，正好在停着的船上面。
 * 河的别处都没有空：客人的气泡一个挨一个，底边比船家的斗笠还低，所以船家要划到这里才开口。
 * 船家和阿舟用的是同一块地方，两个人不能同时说（BoatView.isTalkingNear）
 */
export interface TalkArea {
  left: number;
  right: number;
  /** 字框的上沿不能比这里高 */
  top: number;
}

/** hudH：左上角纸牌多高（Hud.ts 的 HUD_H；那个文件要用 Phaser，单元测试里引不进来，所以传进来） */
export function talkArea(L: Pick<DayLayout, 'safe' | 'hudY' | 'pavilion'>, hudH: number): TalkArea {
  const P = L.pavilion;
  if (!P) throw new Error('talkArea 要用第二章的排法（pavilionLayoutFor）');
  return { left: L.safe.left, right: P.river.azhou.x - AZHOU_SHOUT_GAP * AZHOU_K * P.boatScale, top: L.hudY + hudH + 6 };
}

/** 船在 x（吃水线 y）时，w 宽的字框正中放在哪里；船还没划到放得下的地方是 null */
export function boatShoutAt(x: number, y: number, w: number, boatScale: number, A: TalkArea): { x: number; y: number } | null {
  if (x + w / 2 > A.right) return null;
  // 船头已经划出安全线了，字框留在安全线里面
  return { x: Math.max(x, A.left + w / 2), y: Math.max(y - BOAT_SHOUT_UP * boatScale, A.top + SHOUT.h / 2) };
}

/** 雾里喊话的框里，前面那面小旗多宽、多高、和字隔多远 */
export const FOG_FLAG = { w: 26, h: 36, gap: 6 };
/** 雾里喊话的框离第一块船牌多远：木架的柱子头比牌高 12，再空一点 */
const FOG_CARD_AIR = 22;

/** 雾里船家的字框：正在船牌上面，字一出来，底下那块牌也写上了，眼睛不用来回找。那时还没有船靠岸，这里是空的 */
export function fogShoutAt(w: number, card: { x: number; y: number; w: number }, A: TalkArea): { x: number; y: number } {
  const x = Math.max(A.left + w / 2, Math.min(card.x + card.w / 2, A.right - w / 2));
  return { x, y: Math.max(card.y - FOG_CARD_AIR - SHOUT.h / 2, A.top + SHOUT.h / 2) };
}

/** 阿舟的字框：在他左边，右边贴着他，左边不出安全线 */
export function azhouShoutAt(w: number, boatScale: number, R: RiverPlace, A: TalkArea): { x: number; y: number } {
  return { x: Math.max(A.right - w / 2, A.left + w / 2), y: Math.max(R.azhou.y - AZHOU_SHOUT_UP * boatScale, A.top + SHOUT.h / 2) };
}
