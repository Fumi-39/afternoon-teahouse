// 营业画面的摆法：上半部分是店堂（客人坐在小茶桌后面），下半部分是一整条柜台，
// 柜台上从左到右：三个茶罐、水壶、茶盘（泡茶）、出餐托盘、（第 2 天起）蒸笼、小木桶。
// 画面高度固定 860，宽度跟着屏幕变；全部位置都从这里算，屏幕大小变了就重新算一遍。
// 第一章的老街茶馆是 computeLayout / layoutFor；第二章的河边茶亭是 computePavilionLayout / pavilionLayoutFor（最下面）：
// 柜台那一排共用「挤一挤」的排法，客座区不一样（没有门，左下角多两块船牌）。
import { safeAreaInGame, unitsForPt, type Insets } from '../../ui/layout.ts';
import { riverPlace, type RiverPlace } from './riverPlace.ts';

export const COUNTER_TOP = 585;
/** 客人脚底的高度（站在茶桌后面，桌子挡住腿） */
const FEET_Y = 578;
/** 茶桌的底边（比柜台上沿低一点点，桌脚藏在柜台后面） */
const TABLE_BOTTOM = 592;

/**
 * 店堂背景图 room.webp 是 2580×860。门在图的右边，量过（图里的横坐标）：
 * 左门板 1930～2025、门洞 2020～2230、右门板 2226～2325，门槛在 550～600 高。
 */
export const ROOM_W = 2580;
const DOOR_PANEL_L = 1930;
/** 客人从门槛这里跨出去 */
const DOOR_IN = 2095;
/** 右门板的左边：从这里往右的一条（门板和墙）盖在客人上面，客人走出门就被它挡住 */
export const DOOR_COVER = 2226;
/** 屏幕右边对着图里的这里：右门板整个露出来 */
const ROOM_SHOW_R = 2340;
/** 茶桌（table.webp）一半的宽 */
const TABLE_HALF = 134;

/** 柜台上一整排东西的「自然宽度」（不缩放时） */
const ROW = {
  canisterSlot: 120,
  gap1: 22,
  kettle: 160,
  gap2: 8,
  teaTray: 300,
  gap3: 44,
  serveTray: 420,
  gap4: 30,
  bucket: 124,
};
// 茶罐有三个，canisterSlot 要算三次
const ROW_W = Object.values(ROW).reduce((a, b) => a + b, 0) + ROW.canisterSlot * 2;
/** 出餐托盘上三格的间距（不缩放时）；一样东西画得比这个宽，挨着的两样就叠在一起了（CounterView.serveItemScale） */
export const SERVE_GAP = 112;
/** 一只蒸笼（泥炉）占多宽、和左边隔多远：放在出餐托盘和小木桶中间，一只一只往右排 */
const STEAMER_W = 190;
const STEAMER_GAP = 30;

// ---------- 第 3 天起（柜台上有蜜罐）的「挤一挤」排法 ----------
// 第 3 天多了第二只蒸笼和蜜罐，照上面的排法整排一起缩，15 Plus 上要缩到 0.77，茶罐、出餐台中间那一格就点不到 48pt 了。
// 所以第 3 天起换一种排法：每一样能点的范围「至少 48pt」，东西本身照样按同一个缩放画；
// 空隙也收窄一点；出餐台上三格的间距至少 48pt（不够就把托盘横着拉宽一点）。第 1、2 天还是上面的排法，一点不变。
/** 能点的范围至少这么宽（48pt） */
const MIN_HIT = 96;
/**
 * 挤一挤的排法里东西最小缩到多大（SE 上约 0.70）：再窄的屏（iPad）东西不再缩，改成让能点的范围小一点。
 * 0.69：出餐台三格至少 48pt 时托盘要横着拉宽 (96 + 56s) / 170s 倍，s 再小就超过 15%（v0.3.4 第二轮复查算的）
 */
const PACKED_MIN_S = 0.69;
/** 蜜罐占多宽（不缩放时；图 128 宽） */
const HONEY_W = 130;
/** 挤一挤的排法里，每一样和左边隔多远（不缩放时） */
const PACKED_GAP = { kettle: 10, teaTray: 8, board: 16, honey: 16, serveTray: 16, pot: 16, steamer: 20, bucket: 20 };
/** 第二章：切糖藕的案板、泥炉上的陶壶各占多宽（不缩放时） */
const BOARD_W = 150;
const POT_W = 150;
/**
 * 出餐托盘图（408 宽）的红色盘面：中心左右各约 170（图里的像素）。两头的东西不能伸到盘沿上；
 * 东西最宽是一格宽（SERVE_GAP，CounterView.serveItemScale），一半就是 56
 */
const SERVE_SURFACE_HALF = 170;
const SERVE_ITEM_HALF = SERVE_GAP / 2;

// ---------- 第二章「河边茶亭」的客座区（2026-12-23，数是照示意图 mock_v2 定的）----------
/** 第一位客人离左边安全线多远：左上角纸牌（340）右边再空一点，气泡（从头顶往左 38）不碰纸牌；下面正好放得下船牌 */
const PAV_SEAT0 = 430;
/** 相邻两位客人至少隔多远（乘 ss）：点单气泡最宽 320（点三样），再空 20 */
const PAV_PITCH = 340;
/** 宽屏上最多隔多远（和第一章一样，免得第三位离第一位太远） */
const PAV_PITCH_MAX = 420;
/** 点单气泡的右边离客人多远（CustomerView：宽 300，从头顶往左 38 开始） */
const PAV_BUBBLE_R = 262;
/** 排队的人最宽的图一半多宽 */
const PAV_QUEUE_HALF = 94;
/** 人和气泡、人和安全线之间空多少 */
const PAV_AIR = 8;
/** 船牌：每块多高、两块隔多远、最下面到哪里（盖住柜台后沿一截，像立在那里）、离第一张桌子和下面的茶罐多远 */
const CARD_H = 108;
const CARD_GAP = 8;
const CARD_BOTTOM = 622;
const CARD_AIR = 6;
/** 船牌下面最高的茶罐（熏豆罐，照 canister_green 的大小）多高（不缩放时） */
const CANISTER_TALL = 136;
/** 船的正中往右（船尾、摇橹的人和橹）最远伸出多少：往左划走时，这一头最后离开画面 */
const BOAT_STERN = 165;

export interface DayLayout {
  W: number;
  H: number;
  safe: Insets;
  /** 柜台上一排东西的缩放（窄屏才小于 1） */
  s: number;
  /** 柜台上东西的底边 */
  baseY: number;
  canisterX: number[];
  kettleX: number;
  teaTrayX: number;
  teaTrayW: number;
  brewX: number[];
  brewY: number;
  serveTrayX: number;
  serveTrayW: number;
  /** 出餐托盘横着画多大（一般就是 s；第 3 天起窄屏上横着拉宽一点，三格才放得下） */
  serveTrayScaleX: number;
  serveX: number[];
  serveY: number;
  bucketX: number;
  /** 每只蒸笼（泥炉）的中心；没有蒸笼的一天是空的 */
  steamerX: number[];
  /** 蜜罐的中心（第 3 天起，在茶盘和出餐托盘中间）；没有蜜罐的一天是 null */
  honeyX: number | null;
  /** 泥炉上的陶壶、切糖藕的案板的中心（第二章）；第一章都是 null */
  potX: number | null;
  boardX: number | null;
  /** 每个站点能点的范围（左右） */
  hit: {
    /** 茶罐的中心；能点的范围是中心左右各 canisterHalf */
    canister: number[];
    canisterHalf: number;
    kettle: [number, number];
    brew: [number, number][];
    honey: [number, number] | null;
    serve: [number, number][];
    steamer: [number, number][];
    bucket: [number, number];
    pot: [number, number] | null;
    board: [number, number] | null;
  };
  /** 第二章的茶亭才有（第一章是 null）：船牌、船 */
  pavilion: null | {
    /** 船牌：两块上下叠着（cards[0] 在上）；只有一块牌时放 cards[1] 的位置。x、y 是左上角 */
    cards: { x: number; y: number; w: number; h: number }[];
    /** 船停好时的吃水线、画多大（在河上别处看 riverPlace.ts 的 laneAt） */
    waterY: number;
    boatScale: number;
    /** 船停在哪里（中心）、从哪里钻出来（楼梯的斜栏杆）、赶去下一个埠头时划到哪里就出画面了（中心） */
    dockX: number;
    bridgeX: number;
    exitX: number;
    /** 河、船的水道、阿舟、担子各在哪里（riverPlace.ts）；上面的 waterY、dockX、bridgeX 也是用它的 */
    river: RiverPlace;
  };
  /** 出餐托盘上的茶缩放多少（三杯挨着放，比原图小一点才放得下） */
  serveScale: number;
  /** 客人 */
  seatX: number[];
  /** 客人、茶桌、气泡的缩放 */
  ss: number;
  feetY: number;
  /** 坐着的客人（坐姿图连凳子）脚底在哪里：凳脚落在茶桌脚稍后面一点 */
  seatFeetY: number;
  tableBottom: number;
  tableTop: number;
  /** 店堂背景图的左边在画面里的位置（让门整个露出来，不是居中） */
  roomLeft: number;
  /**
   * 门（画面里的坐标）：inX 门槛（客人在这里跨出去 / 跨进来）；outX、outY 门外（被右门板挡住的地方）；
   * coverX 从这里往右盖一条门板；quietX 走到这里往右就不说话了（人已经一半钻到门板后面）。
   * 第二章没有门：out 是屏幕右边外面，in 和 queue 都是右檐下排队的地方，coverX 比屏幕还右（什么都不盖）
   */
  door: { inX: number; outX: number; outY: number; coverX: number; quietX: number; queueX: number };
  /** 顶上一排（日子、钱、星星；暂停） */
  seal: number;
  sealX: number;
  sealY: number;
  hudX: number;
  hudY: number;
  hudW: number;
  /** 一个按钮至少多高（从桌面打开时 48pt） */
  btnH: number;
}

/** steamers：这一天有几只蒸笼（第 1 天没有，排法和以前一模一样）；honey：有没有蜜罐（第 3 天起，换挤一挤的排法） */
export function computeLayout(W: number, H: number, canvas: HTMLCanvasElement, steamers = 0, honey = false): DayLayout {
  return layoutFor(W, H, safeAreaInGame(canvas), unitsForPt(48, canvas), unitsForPt(52, canvas), steamers, honey);
}

/** 柜台上一排东西的位置和能点的范围（两种排法算出来的都是这些） */
type CounterRow = Pick<
  DayLayout,
  | 's' | 'canisterX' | 'kettleX' | 'teaTrayX' | 'serveTrayX' | 'serveTrayW' | 'serveTrayScaleX' | 'serveX' | 'bucketX' | 'steamerX' | 'honeyX'
  | 'potX' | 'boardX' | 'hit'
>;

/** 第 1、2 天的排法：整排一起缩放，窄屏上只缩不挤 */
function plainRow(avail: number, center: number, steamers: number): CounterRow {
  const rowW = ROW_W + steamers * (STEAMER_GAP + STEAMER_W);
  const s = Math.min(1, avail / rowW);
  // 宽屏多出来的地方分给每个空隙（四个，每只蒸笼再多一个），每个最多多 70
  const gaps = 4 + steamers;
  const extra = s < 1 ? 0 : Math.min((avail - rowW) / gaps, 70);
  const total = rowW * s + extra * gaps;
  let x = center - total / 2;
  const take = (w: number) => {
    const mid = x + (w * s) / 2;
    x += w * s;
    return mid;
  };
  const canisterX = [take(ROW.canisterSlot), take(ROW.canisterSlot), take(ROW.canisterSlot)];
  x += ROW.gap1 * s + extra;
  const kettleX = take(ROW.kettle);
  x += ROW.gap2 * s + extra;
  const teaTrayLeft = x;
  const teaTrayX = take(ROW.teaTray);
  const teaTrayRight = x;
  x += ROW.gap3 * s + extra;
  const serveLeft = x;
  const serveTrayX = take(ROW.serveTray);
  const serveRight = x;
  const steamerX: number[] = [];
  const steamerHit: [number, number][] = [];
  for (let i = 0; i < steamers; i++) {
    x += STEAMER_GAP * s + extra;
    const left = x;
    steamerX.push(take(STEAMER_W));
    steamerHit.push([left, x]);
  }
  x += ROW.gap4 * s + extra;
  const bucketX = take(ROW.bucket);

  // 托盘红色的盘面大约是中心左右各 170：三杯往中间收（原来 128，最左边那杯放到盘沿上了，看起来歪）
  const serveGap = SERVE_GAP;
  const serveX = [serveTrayX - serveGap * s, serveTrayX, serveTrayX + serveGap * s];
  const half = (cx: number, w: number): [number, number] => [cx - w / 2, cx + w / 2];
  return {
    s,
    canisterX,
    kettleX,
    teaTrayX,
    serveTrayX,
    serveTrayW: ROW.serveTray * s,
    serveTrayScaleX: s,
    serveX,
    bucketX,
    steamerX,
    honeyX: null,
    potX: null,
    boardX: null,
    hit: {
      canister: canisterX,
      canisterHalf: 60 * s,
      // 右边不伸进茶盘（缩小了的一排里空隙没有多出来的地方，以前会重叠 3 左右）
      kettle: [kettleX - ((ROW.kettle + ROW.gap1) * s) / 2, Math.min(kettleX + ((ROW.kettle + ROW.gap1) * s) / 2, teaTrayLeft)],
      brew: [
        [teaTrayLeft, teaTrayX],
        [teaTrayX, teaTrayRight],
      ],
      honey: null,
      serve: [
        [serveLeft - 10, serveX[0] + (serveGap / 2) * s],
        [serveX[0] + (serveGap / 2) * s, serveX[1] + (serveGap / 2) * s],
        [serveX[1] + (serveGap / 2) * s, serveRight + 10],
      ],
      steamer: steamerHit,
      bucket: half(bucketX, ROW.bucket * s + 40),
      pot: null,
      board: null,
    },
  };
}

/**
 * 第 3 天起（有蜜罐）的排法：从左到右三个茶罐、水壶、茶盘、蜜罐、出餐托盘、蒸笼（一只一只）、小木桶。
 * 每一样占「max(48pt, 东西的宽 × s)」，找最大的 s 让整排放得下；能点的范围接到两边空隙的中间，互相挨着、不重叠。
 * pavilion（第二章）：两个茶罐、水壶、茶盘、案板、蜜罐、出餐托盘、泥炉陶壶、蒸笼、小木桶
 */
function packedRow(avail: number, center: number, steamers: number, pavilion = false): CounterRow {
  /** 每一样至少占多宽：48pt；比 iPhone 还窄的屏上放不下时才会小一点（见下面） */
  let minHit = MIN_HIT;
  /** 出餐台上三格的间距（画面里）：至少 48pt，宽的时候和第 1、2 天一样 */
  const pitchOf = (s: number) => Math.max(SERVE_GAP * s, minHit);
  /** 托盘横着画多大：两头的东西要在红色盘面里面 */
  const trayScaleOf = (s: number) => Math.max(s, (pitchOf(s) + SERVE_ITEM_HALF * s) / SERVE_SURFACE_HALF);
  // 每一段：占多宽（缩放 s 时）、和左边隔多远（不缩放时）
  const pieces = (s: number) => [
    ...Array.from({ length: pavilion ? 2 : 3 }, () => ({ id: 'canister', w: Math.max(minHit, ROW.canisterSlot * s), gap: 0 })),
    { id: 'kettle', w: Math.max(minHit, ROW.kettle * s), gap: PACKED_GAP.kettle },
    { id: 'teaTray', w: Math.max(minHit * 2, ROW.teaTray * s), gap: PACKED_GAP.teaTray },
    ...(pavilion ? [{ id: 'board', w: Math.max(minHit, BOARD_W * s), gap: PACKED_GAP.board }] : []),
    { id: 'honey', w: Math.max(minHit, HONEY_W * s), gap: PACKED_GAP.honey },
    { id: 'serveTray', w: ROW.serveTray * trayScaleOf(s), gap: PACKED_GAP.serveTray },
    ...(pavilion ? [{ id: 'pot', w: Math.max(minHit, POT_W * s), gap: PACKED_GAP.pot }] : []),
    ...Array.from({ length: steamers }, () => ({ id: 'steamer', w: Math.max(minHit, STEAMER_W * s), gap: PACKED_GAP.steamer })),
    { id: 'bucket', w: Math.max(minHit, ROW.bucket * s), gap: PACKED_GAP.bucket },
  ];
  const widthAt = (s: number) => pieces(s).reduce((a, p) => a + p.w + p.gap * s, 0);
  // 找放得下的最大的 s（整排的宽随 s 变大而变大，对半找就行）。lo 起点放得下时才找，不然返回 lo
  const fitS = (lo: number): number => {
    if (widthAt(1) <= avail) return 1;
    let hi = 1;
    for (let i = 0; i < 40; i++) {
      const mid = (lo + hi) / 2;
      if (widthAt(mid) <= avail) lo = mid;
      else hi = mid;
    }
    return lo;
  };
  let s = fitS(PACKED_MIN_S);
  if (widthAt(s) > avail) {
    // 比所有 iPhone 都窄的屏（iPad 那样接近 4:3）：按 48pt 的底、东西缩到 PACKED_MIN_S 也放不下。
    // 东西就停在 PACKED_MIN_S 这么大，改成把「至少 48pt」放小到正好放得下（整排不出屏幕、不出安全区）；
    // 底放到 0 还不行（比 iPad 还窄），东西再接着缩。iPhone 上碰不到（最窄的 SE 也是 s ≈ 0.70）
    s = PACKED_MIN_S;
    minHit = 0;
    if (widthAt(s) <= avail) {
      let lo = 0;
      let hi = MIN_HIT;
      for (let i = 0; i < 40; i++) {
        minHit = (lo + hi) / 2;
        if (widthAt(s) <= avail) lo = minHit;
        else hi = minHit;
      }
      minHit = lo;
    } else {
      s = fitS(0.05);
    }
  }
  const row = pieces(s);
  // 宽屏多出来的地方分给每个空隙（茶罐之间没有空隙），每个最多多 70
  const nGaps = row.filter((p) => p.gap > 0).length;
  const extra = s < 1 ? 0 : Math.min((avail - widthAt(1)) / nGaps, 70);
  const total = widthAt(s) + extra * nGaps;
  // 每一段的左右边、和左右两边空隙的一半
  let x = center - total / 2;
  const placed = row.map((p) => {
    const g = p.gap > 0 ? p.gap * s + extra : 0;
    x += g;
    const left = x;
    x += p.w;
    return { id: p.id, left, right: x, mid: (left + x) / 2, gapL: g };
  });
  placed.forEach((p, i) => Object.assign(p, { gapR: placed[i + 1]?.gapL ?? 0 }));
  const all = placed as (typeof placed[number] & { gapR: number })[];
  const of = (id: string) => all.filter((p) => p.id === id);
  const [kettle] = of('kettle');
  const [tea] = of('teaTray');
  const [honey] = of('honey');
  const [serve] = of('serveTray');
  const [bucket] = of('bucket');
  const pot = of('pot').at(0);
  const board = of('board').at(0);
  const cans = of('canister');
  const steams = of('steamer');
  const zone = (p: { left: number; right: number; gapL: number; gapR: number }): [number, number] => [p.left - p.gapL / 2, p.right + p.gapR / 2];

  const pitch = pitchOf(s);
  const serveX = [serve.mid - pitch, serve.mid, serve.mid + pitch];
  return {
    s,
    canisterX: cans.map((p) => p.mid),
    kettleX: kettle.mid,
    teaTrayX: tea.mid,
    serveTrayX: serve.mid,
    serveTrayW: serve.right - serve.left,
    serveTrayScaleX: trayScaleOf(s),
    serveX,
    bucketX: bucket.mid,
    steamerX: steams.map((p) => p.mid),
    honeyX: honey.mid,
    potX: pot?.mid ?? null,
    boardX: board?.mid ?? null,
    hit: {
      canister: cans.map((p) => p.mid),
      canisterHalf: (cans[0].right - cans[0].left) / 2,
      // 水壶左边接着最后一个茶罐（中间的空隙都算水壶的）
      kettle: [cans[cans.length - 1].right, kettle.right + kettle.gapR / 2],
      brew: [
        [tea.left - tea.gapL / 2, tea.mid],
        [tea.mid, tea.right + tea.gapR / 2],
      ],
      honey: zone(honey),
      serve: [
        [serve.left - serve.gapL / 2, serve.mid - pitch / 2],
        [serve.mid - pitch / 2, serve.mid + pitch / 2],
        [serve.mid + pitch / 2, serve.right + serve.gapR / 2],
      ],
      steamer: steams.map(zone),
      // 最右边：多出 20，点偏一点也算
      bucket: [bucket.left - bucket.gapL / 2, bucket.right + 20],
      pot: pot ? zone(pot) : null,
      board: board ? zone(board) : null,
    },
  };
}

/** 柜台上的一排放在多宽的地方（两边躲开安全区）、正中间在哪里 */
const counterSpan = (W: number, safe: Insets) => ({ avail: W - safe.left - safe.right - 16, center: (safe.left + W - safe.right) / 2 });

/** 左上角纸牌的宽 */
const HUD_W = 340;

/** 两章共用的：柜台上东西的高低、客人站的地面、顶上一排（row、ss 算好了传进来） */
function sharedParts(W: number, H: number, safe: Insets, btnH: number, seal: number, row: CounterRow, ss: number) {
  const { s, teaTrayX } = row;
  // 柜台上东西的底边：下面还要放茶罐的名字，并且躲开 iPhone 底部的横条
  const baseY = Math.min(752, H - safe.bottom - 50);
  return {
    W,
    H,
    safe,
    ...row,
    baseY,
    teaTrayW: ROW.teaTray * s,
    brewX: [teaTrayX - 72 * s, teaTrayX + 72 * s],
    brewY: baseY - 26 * s,
    // 出餐托盘上东西的底边：站在红色盘面靠前、前沿上面一点（和茶盘上的茶一样）。
    // 托盘 2026-12-19 照茶盘的角度重画后矮了（112 → 99 高，Fumi 选的 d6-4 2 号），从 40 改成 31：
    // 托盘图（408×99）的红色盘面在第 24～68 行，第 69 行起是前沿，东西底边放在第 68 行
    serveY: baseY - 31 * s,
    serveScale: 0.92,
    ss,
    feetY: FEET_Y,
    seatFeetY: TABLE_BOTTOM - 8,
    tableBottom: TABLE_BOTTOM,
    tableTop: TABLE_BOTTOM - 125 * ss,
    seal,
    sealX: W - safe.right - seal / 2,
    sealY: safe.top + seal / 2,
    hudX: safe.left,
    hudY: safe.top,
    hudW: HUD_W,
    btnH,
  };
}

/** 不碰画面的部分（单元测试直接用）：btnH、seal 是 48pt、52pt 换成画面里的单位 */
export function layoutFor(W: number, H: number, safe: Insets, btnH: number, seal: number, steamers = 0, honey = false): DayLayout {
  // ---------- 柜台上的一排 ----------
  const { avail, center } = counterSpan(W, safe);
  const row = honey ? packedRow(avail, center, steamers) : plainRow(avail, center, steamers);

  // ---------- 店堂和门 ----------
  // 背景图靠右放，右门板整个露出来（客人从门口进出）；屏幕再窄，左边多裁掉一点
  const roomLeft = Math.min(0, Math.max(W - ROOM_W, W - ROOM_SHOW_R));

  // ---------- 客人的座位 ----------
  // 2026-12-11 Fumi：三张桌子往左挪，最右边那张别挨着门（门口以后还要留给排队的客人）。
  // 第一张紧挨着左上角的纸牌（气泡在客人右上方，不会碰到纸牌），往右等距排开，最右边的桌子停在左门板前面。
  const x0 = safe.left + HUD_W + 60;
  const lastMax = roomLeft + DOOR_PANEL_L - 30 - TABLE_HALF;
  let span = (lastMax - x0) / 2;
  // 很窄的屏幕（4:3 之类）：门前放不下三张桌子，就照旧排到右边去，
  // 但最右边那张桌子不能挡在门槛前面（客人要从门槛走到座位上）：桌子跟着变小一点
  if (span < 250) {
    span = Math.max(span, (W - safe.right - 200 - x0) / 2);
    const inX = roomLeft + DOOR_IN;
    span = Math.min(span, (inX - 10 - x0) / (2 + TABLE_HALF / 380));
  }
  const seatGap = Math.min(span, 420);
  const ss = Math.max(0.55, Math.min(1, seatGap / 380));
  const seatX = [0, 1, 2].map((i) => x0 + seatGap * i);

  return {
    ...sharedParts(W, H, safe, btnH, seal, row, ss),
    seatX,
    roomLeft,
    door: {
      inX: roomLeft + DOOR_IN,
      outX: roomLeft + DOOR_COVER + 110,
      outY: FEET_Y - 24,
      coverX: roomLeft + DOOR_COVER,
      quietX: roomLeft + DOOR_COVER - 40,
      // 门口排队的客人站在门槛上（门洞中间），等有座位空出来
      queueX: roomLeft + DOOR_IN,
    },
    pavilion: null,
  };
}

/**
 * 第二章「河边茶亭」（docs/ch2_design.md 第 3、6 节）：三张桌子、右檐下排队一位、左下角两块船牌、一只蒸笼。
 * lotus：这一天有没有案板和蜜罐，不写就是有（第 1～3 天还没有）
 */
export function computePavilionLayout(W: number, H: number, canvas: HTMLCanvasElement, opts?: { lotus?: boolean }): DayLayout {
  return pavilionLayoutFor(W, H, safeAreaInGame(canvas), unitsForPt(48, canvas), unitsForPt(52, canvas), opts);
}

/** 茶亭的排法里不碰画面的部分（单元测试直接用） */
export function pavilionLayoutFor(W: number, H: number, safe: Insets, btnH: number, seal: number, opts?: { lotus?: boolean }): DayLayout {
  const { avail, center } = counterSpan(W, safe);
  const row = packedRow(avail, center, 1, true);
  if (opts?.lotus === false) {
    // 案板和蜜罐还没来：那一块空着，别的东西照样在第 4 天的位置，手记住的地方一直有用
    row.boardX = row.honeyX = row.hit.board = row.hit.honey = null;
  }
  const right = W - safe.right;

  // ---------- 客座区：从左到右是 第一位（下面左边是船牌）、第二位、第三位和他的气泡、排队的人 ----------
  // 人按这一排放得下的大小画：15 Plus 上是 1，SE 上约 0.93。第一位离左边多远不跟着缩：左边的纸牌、船牌不缩
  const tail = PAV_BUBBLE_R + 2 * PAV_QUEUE_HALF;
  const room = right - safe.left - PAV_SEAT0 - 2 * PAV_AIR;
  const ss = Math.max(0.55, Math.min(1, room / (2 * PAV_PITCH + tail)));
  const x0 = safe.left + PAV_SEAT0;
  const pitch = Math.min((room - tail * ss) / 2, PAV_PITCH_MAX);
  const seatX = [0, 1, 2].map((i) => x0 + pitch * i);
  // 排队的人总是站在最右边的檐下；宽屏多出来的地方留给他和第三位中间的石拱桥
  const queueX = right - PAV_AIR - PAV_QUEUE_HALF * ss;

  // ---------- 船牌 ----------
  const shared = sharedParts(W, H, safe, btnH, seal, row, ss);
  const cardW = x0 - TABLE_HALF * ss - CARD_AIR - safe.left;
  // 宽屏（Safari 里工具栏展开时）柜台上的东西画得大，茶罐会顶到船牌：船牌跟着往上让一点
  const cardBottom = Math.min(CARD_BOTTOM, shared.baseY - CANISTER_TALL * row.s - CARD_AIR);
  const cards = [cardBottom - 2 * CARD_H - CARD_GAP, cardBottom - CARD_H].map((y) => ({ x: safe.left, y, w: cardW, h: CARD_H }));

  // ---------- 船 ----------
  // 人缩得比 SE 还小的屏（iPad）船才跟着缩：两种 iPhone 上示意图里船都是原大
  const boatScale = Math.min(1, ss / 0.93);
  const river = riverPlace({ W, safeLeft: safe.left, seatX, ss, boatScale, queueX, cardTop: cards[0].y, cardRight: cards[0].x + cards[0].w });

  return {
    ...shared,
    seatX,
    // 茶亭没有店堂那张背景图（河景是 pavilion.ts 画的）
    roomLeft: 0,
    door: {
      inX: queueX,
      // 屏幕右边外面：人（门外缩成 0.86）整个看不见。挑着担子的大叔最宽，一半约 185，缩完 160
      outX: W + 170,
      outY: FEET_Y - 24,
      coverX: W + 400,
      // 这里没有门板挡着：气泡往人的右边伸出约 50，收起的 0.16 秒里人还在走，早一点收，不被屏幕边切掉、不伸进刘海
      quietX: right - 100,
      queueX,
    },
    pavilion: {
      cards,
      waterY: river.dockY,
      boatScale,
      dockX: river.dockX,
      bridgeX: river.bridgeX,
      exitX: -(BOAT_STERN * boatScale + 12),
      river,
    },
  };
}
