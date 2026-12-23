// 地图画面怎么排（只算数，不碰 Phaser，方便测试）：地图图片画在哪里、多大，每一枚印章的中心在哪里、缩多少。
//
// - 平常（iPhone，屏幕比 1.75:1 宽）：地图铺满屏幕；比屏幕高的时候顶边对齐、只裁下面
//   （地图最上面是河湾那头的老茶亭，最下面是空的石板地）。
// - 屏幕很窄（例如 4:3 的 iPad）时，铺满会把左右两边裁掉，第 1 天、戏台、老茶亭的地方跑到屏幕外面，
//   印章被夹到屏幕边上挤成一堆。这时把地图缩小到每一处都放得下，上下（或四边）露出深色的底；
//   印章也跟着地图一起缩一点，免得戏台和老茶亭的两枚叠在一起（v0.4.3 复查时发现的）。
import type { MapSpot } from '../../data/map';

/** 原大的印章半径、下面小尖的长度（设计单位） */
export const SEAL_R = 56;
export const TAIL = 26;
/** 印章上面那一排星星（带深色底）大约多高 */
export const STAR_ROW = 40;
/** 地图画到这么宽时印章是原大；画得更窄就跟着缩（iPhone 上地图至少约 1720 宽，都是原大） */
const FULL_SEAL_MAP_W = 1600;
/** 印章离屏幕（安全区）边上至少留这么多 */
const EDGE = 10;

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Insets {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

export interface MapLayout {
  /** 地图图片画在哪里、多大 */
  rect: Rect;
  /** 印章缩成几成（1 是原大） */
  k: number;
}

/** 印章在图上的横坐标（小尖指的地方再按 sx 挪过） */
function pinFx(spot: MapSpot): number {
  return spot.fx + (spot.sx ?? 0);
}

/**
 * w、h：画面大小；imgW、imgH：地图图片大小；safe：安全区；spots：要插印章的每一处（包括结尾）。
 */
export function mapLayout(w: number, h: number, imgW: number, imgH: number, safe: Insets, spots: MapSpot[]): MapLayout {
  // 先铺满（顶边对齐、左右居中）
  let s = Math.max(w / imgW, h / imgH);
  let rect: Rect = { x: w / 2 - (imgW * s) / 2, y: 0, w: imgW * s, h: imgH * s };
  if (spots.length === 0) return { rect, k: 1 };
  const lo = Math.min(...spots.map(pinFx));
  const hi = Math.max(...spots.map(pinFx));
  // 印章中心能放的左右范围（按原大的印章留边，缩小以后只会更宽松）
  const left = safe.left + SEAL_R + EDGE;
  const right = w - safe.right - SEAL_R - EDGE;
  const fits = (r: Rect) => r.x + lo * r.w >= left - 0.5 && r.x + hi * r.w <= right + 0.5;
  if (!fits(rect)) {
    const span = Math.max(1e-6, hi - lo);
    const needW = (right - left) / span;
    if (needW >= rect.w) {
      // 这么大也放得下，只是居中时偏到一边：往回挪到刚好放下（挪得不多，一般还是铺满的）
      const xMin = left - lo * rect.w;
      const xMax = right - hi * rect.w;
      rect = { ...rect, x: Math.min(Math.max(rect.x, xMin), xMax) };
    } else {
      // 放不下：缩小到正好放下，每一处居中；上下居中（露出深色的底）
      s = needW / imgW;
      const rw = imgW * s;
      const rh = imgH * s;
      rect = { x: left - lo * rw, y: rh < h ? (h - rh) / 2 : 0, w: rw, h: rh };
    }
  }
  return { rect, k: Math.min(1, rect.w / FULL_SEAL_MAP_W) };
}

/** 地图上 (fx, fy) 在画面上的位置 */
export function spotAt(L: MapLayout, spot: MapSpot): { x: number; y: number } {
  return { x: L.rect.x + spot.fx * L.rect.w, y: L.rect.y + spot.fy * L.rect.h };
}

/**
 * 一枚印章的中心：照 spot.sx 往左右挪（小尖还是指着那一处），再夹进安全区里。
 * below：结尾的印章挂在那一处下方（小尖朝上）；每一天的插在上方
 */
export function pinCenter(L: MapLayout, spot: MapSpot, w: number, safe: Insets, below = false): { x: number; y: number; tipX: number; tipY: number } {
  const tip = spotAt(L, spot);
  const r = SEAL_R * L.k;
  const x = Math.min(Math.max(tip.x + (spot.sx ?? 0) * L.rect.w, safe.left + r + EDGE), w - safe.right - r - EDGE);
  const y = below ? tip.y + (TAIL + SEAL_R) * L.k : tip.y - (TAIL + SEAL_R) * L.k;
  return { x, y, tipX: tip.x, tipY: tip.y };
}

/**
 * 剧情印章的中心：和 pinCenter 一样，再往上夹进屏幕里。电脑上很宽的窗口里地图比屏幕高，挂在下面的会掉出去，
 * 夹上来以后小尖还是指着原来那一处；手机上本来就在屏幕里，用不到
 */
export function storyCenter(L: MapLayout, spot: MapSpot, w: number, h: number, safe: Insets, below: boolean): { x: number; y: number; tipX: number; tipY: number } {
  const p = pinCenter(L, spot, w, safe, below);
  return { ...p, y: Math.min(p.y, h - safe.bottom - SEAL_R * L.k - 8) };
}

/** 试玩版顶上「四样升级：带上 / 不带」的按钮（中心和大小）：放在屏幕正中；屏幕窄、章名纸签宽的时候往右让，离它 20 */
export function trialToggle(w: number, plateRight: number, top: number, h: number): Rect {
  const bw = h * 3.7;
  return { x: Math.max(w / 2, plateRight + 20 + bw / 2), y: top + h / 2, w: bw, h };
}
