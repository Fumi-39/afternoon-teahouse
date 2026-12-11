// 营业画面的摆法：上半部分是店堂（客人坐在小茶桌后面），下半部分是一整条柜台，
// 柜台上从左到右：三个茶罐、水壶、茶盘（泡茶）、出餐托盘、小木桶。
// 画面高度固定 860，宽度跟着屏幕变；全部位置都从这里算，屏幕大小变了就重新算一遍。
import { safeAreaInGame, unitsForPt, type Insets } from '../../ui/layout';

export const COUNTER_TOP = 585;
/** 客人脚底的高度（站在茶桌后面，桌子挡住腿） */
const FEET_Y = 578;
/** 茶桌的底边（比柜台上沿低一点点，桌脚藏在柜台后面） */
const TABLE_BOTTOM = 592;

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
  /** 每个站点能点的范围（左右） */
  hit: { canister: number[]; kettle: [number, number]; brew: [number, number][]; serve: [number, number][]; bucket: [number, number] };
  /** 客人 */
  seatX: number[];
  /** 客人、茶桌、气泡的缩放 */
  ss: number;
  feetY: number;
  tableBottom: number;
  tableTop: number;
  doorX: number;
  /** 顶上一排（日子、钱、星星；暂停） */
  seal: number;
  sealX: number;
  sealY: number;
  hudX: number;
  hudY: number;
  hudW: number;
  /** 一个按钮至少多高（48pt） */
  btnH: number;
}

export function computeLayout(W: number, H: number, canvas: HTMLCanvasElement): DayLayout {
  const safe = safeAreaInGame(canvas);
  const btnH = unitsForPt(48, canvas);

  // ---------- 柜台上的一排 ----------
  const avail = W - safe.left - safe.right - 16;
  const s = Math.min(1, avail / ROW_W);
  // 宽屏多出来的地方分给四个空隙，每个最多多 70
  const extra = s < 1 ? 0 : Math.min((avail - ROW_W) / 4, 70);
  const total = ROW_W * s + extra * 4;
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
  x += ROW.gap4 * s + extra;
  const bucketX = take(ROW.bucket);

  // 柜台上东西的底边：下面还要放茶罐的名字，并且躲开 iPhone 底部的横条
  const baseY = Math.min(752, H - safe.bottom - 50);
  const brewX = [teaTrayX - 72 * s, teaTrayX + 72 * s];
  const serveX = [serveTrayX - 128 * s, serveTrayX, serveTrayX + 128 * s];
  const half = (cx: number, w: number): [number, number] => [cx - w / 2, cx + w / 2];

  // ---------- 客人的座位 ----------
  // 左上角的纸牌：字是按 pt 定的，屏幕越矮（每 pt 占的单位越多）纸牌就要越宽，不然钱数会被挤小
  const hudW = Math.max(350, Math.round((350 * btnH) / 96));
  const seatsLeft = safe.left + hudW + 20;
  const seatsRight = W - safe.right - 110;
  const seatW = (seatsRight - seatsLeft) / 3;
  const ss = Math.max(0.55, Math.min(1, seatW / 380));
  const seatX = [0, 1, 2].map((i) => seatsLeft + seatW * (i + 0.5));

  const seal = Math.max(unitsForPt(52, canvas), 104);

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
    serveY: baseY - 30 * s,
    bucketX,
    hit: {
      canister: canisterX,
      kettle: half(kettleX, ROW.kettle * s + ROW.gap1 * s),
      brew: [
        [teaTrayLeft, teaTrayX],
        [teaTrayX, teaTrayRight],
      ],
      serve: [
        [serveLeft - 10, serveX[0] + 64 * s],
        [serveX[0] + 64 * s, serveX[1] + 64 * s],
        [serveX[1] + 64 * s, serveRight + 10],
      ],
      bucket: half(bucketX, ROW.bucket * s + 40),
    },
    seatX,
    ss,
    feetY: FEET_Y,
    tableBottom: TABLE_BOTTOM,
    tableTop: TABLE_BOTTOM - 125 * ss,
    doorX: W + 140,
    seal,
    sealX: W - safe.right - seal / 2,
    sealY: safe.top + seal / 2,
    hudX: safe.left,
    hudY: safe.top,
    hudW,
    btnH,
  };
}
