// 营业画面的摆法：上半部分是店堂（客人坐在小茶桌后面），下半部分是一整条柜台，
// 柜台上从左到右：三个茶罐、水壶、茶盘（泡茶）、出餐托盘、（第 2 天起）蒸笼、小木桶。
// 画面高度固定 860，宽度跟着屏幕变；全部位置都从这里算，屏幕大小变了就重新算一遍。
import { safeAreaInGame, unitsForPt, type Insets } from '../../ui/layout.ts';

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
  serveX: number[];
  serveY: number;
  bucketX: number;
  /** 每只蒸笼（泥炉）的中心；没有蒸笼的一天是空的 */
  steamerX: number[];
  /** 每个站点能点的范围（左右） */
  hit: {
    canister: number[];
    kettle: [number, number];
    brew: [number, number][];
    serve: [number, number][];
    steamer: [number, number][];
    bucket: [number, number];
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
   * coverX 从这里往右盖一条门板；quietX 走到这里往右就不说话了（人已经一半钻到门板后面）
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

/** steamers：这一天有几只蒸笼（第 1 天没有，排法和以前一模一样） */
export function computeLayout(W: number, H: number, canvas: HTMLCanvasElement, steamers = 0): DayLayout {
  return layoutFor(W, H, safeAreaInGame(canvas), unitsForPt(48, canvas), unitsForPt(52, canvas), steamers);
}

/** 不碰画面的部分（单元测试直接用）：btnH、seal 是 48pt、52pt 换成画面里的单位 */
export function layoutFor(W: number, H: number, safe: Insets, btnH: number, seal: number, steamers = 0): DayLayout {

  // ---------- 柜台上的一排 ----------
  const avail = W - safe.left - safe.right - 16;
  const rowW = ROW_W + steamers * (STEAMER_GAP + STEAMER_W);
  const s = Math.min(1, avail / rowW);
  // 宽屏多出来的地方分给每个空隙（四个，每只蒸笼再多一个），每个最多多 70
  const gaps = 4 + steamers;
  const extra = s < 1 ? 0 : Math.min((avail - rowW) / gaps, 70);
  const total = rowW * s + extra * gaps;
  const center = (safe.left + W - safe.right) / 2;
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

  // 柜台上东西的底边：下面还要放茶罐的名字，并且躲开 iPhone 底部的横条
  const baseY = Math.min(752, H - safe.bottom - 50);
  const brewX = [teaTrayX - 72 * s, teaTrayX + 72 * s];
  // 托盘红色的盘面大约是中心左右各 170：三杯往中间收（原来 128，最左边那杯放到盘沿上了，看起来歪）
  const serveGap = SERVE_GAP;
  const serveX = [serveTrayX - serveGap * s, serveTrayX, serveTrayX + serveGap * s];
  const half = (cx: number, w: number): [number, number] => [cx - w / 2, cx + w / 2];

  // ---------- 店堂和门 ----------
  // 背景图靠右放，右门板整个露出来（客人从门口进出）；屏幕再窄，左边多裁掉一点
  const roomLeft = Math.min(0, Math.max(W - ROOM_W, W - ROOM_SHOW_R));

  // ---------- 客人的座位 ----------
  // 2026-12-11 Fumi：三张桌子往左挪，最右边那张别挨着门（门口以后还要留给排队的客人）。
  // 第一张紧挨着左上角的纸牌（气泡在客人右上方，不会碰到纸牌），往右等距排开，最右边的桌子停在左门板前面。
  const hudW = 340;
  const x0 = safe.left + hudW + 60;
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
    W,
    H,
    safe,
    s,
    baseY,
    canisterX,
    kettleX,
    teaTrayX,
    teaTrayW: ROW.teaTray * s,
    brewX,
    brewY: baseY - 26 * s,
    serveTrayX,
    serveTrayW: ROW.serveTray * s,
    serveX,
    // 出餐托盘上东西的底边：站在红色盘面靠前、前沿上面一点（和茶盘上的茶一样）。
    // 托盘 2026-12-19 照茶盘的角度重画后矮了（112 → 99 高，Fumi 选的 d6-4 2 号），从 40 改成 31：
    // 托盘图（408×99）的红色盘面在第 24～68 行，第 69 行起是前沿，东西底边放在第 68 行
    serveY: baseY - 31 * s,
    bucketX,
    steamerX,
    hit: {
      canister: canisterX,
      // 右边不伸进茶盘（缩小了的一排里空隙没有多出来的地方，以前会重叠 3 左右）
      kettle: [kettleX - ((ROW.kettle + ROW.gap1) * s) / 2, Math.min(kettleX + ((ROW.kettle + ROW.gap1) * s) / 2, teaTrayLeft)],
      brew: [
        [teaTrayLeft, teaTrayX],
        [teaTrayX, teaTrayRight],
      ],
      serve: [
        [serveLeft - 10, serveX[0] + (serveGap / 2) * s],
        [serveX[0] + (serveGap / 2) * s, serveX[1] + (serveGap / 2) * s],
        [serveX[1] + (serveGap / 2) * s, serveRight + 10],
      ],
      steamer: steamerHit,
      bucket: half(bucketX, ROW.bucket * s + 40),
    },
    serveScale: 0.92,
    seatX,
    ss,
    feetY: FEET_Y,
    seatFeetY: TABLE_BOTTOM - 8,
    tableBottom: TABLE_BOTTOM,
    tableTop: TABLE_BOTTOM - 125 * ss,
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
    seal,
    sealX: W - safe.right - seal / 2,
    sealY: safe.top + seal / 2,
    hudX: safe.left,
    hudY: safe.top,
    hudW,
    btnH,
  };
}
