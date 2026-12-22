// 第二章「河边茶亭」客人后面的一切：天空、对岸老街、河、石拱桥、埠头、栏杆、石板街、柱子、屋檐、竹帘（docs/ch2_design.md 第 3 节）。
// 图是临时的（tools/ch2_placeholder.py 画的），都按画面高 860 画，1 个像素 = 1 个单位，只左右挪、不缩放；
// 下面这些「图上的第几列」要和那个工具里写的一样，换成正式的图时重新量。
import Phaser from 'phaser';
import type { DayLayout } from './dayLayout';

/**
 * 从后到前。船（BoatView）在 4：在桥洞的前面，在桥右半边、埠头、栏杆的后面，
 * 所以近岸这几层只能比船高（分工单原来写河景 0～3）；都比客人（凳子 9）低。
 */
const DEPTH = { far: 0, bridge: 2, bridgeFront: 5, near: 6, pillar: 7, eave: 8 };

/** 远景（river_far）：清风茶馆的门在第几列 */
const FAR_TEA = 1240;
/** 桥（river_bridge）左上角：相对桥洞正中的横坐标、画面里的纵坐标 */
const BRIDGE_X0 = -190;
const BRIDGE_Y0 = 190;
/** 近岸（river_near）：埠头的右边在第几列；图的上沿在画面里多高 */
const NEAR_DOCK = 780;
const NEAR_Y0 = 360;
/** 坐着的客人半个身子多宽（乘 L.ss）：埠头到第一位客人的身子左边为止 */
const GUEST_HALF = 79;
/** 横梁的下沿（柱子从这里往下）、竹帘挂在哪里 */
const BEAM_BOTTOM = 40;
const BLIND_Y = 80;
/** 竹帘两头离柱子多远 */
const BLIND_GAP = 20;

/** 左右挪到位以后，整张图还要盖满屏幕：不够就往回挪，宁可东西偏一点也不露边 */
function cover(x: number, w: number, W: number): number {
  return w >= W ? Math.min(0, Math.max(W - w, x)) : (W - w) / 2;
}

/** 画一次，之后不用管（场景重来时 Phaser 会一起收走） */
export function placePavilion(scene: Phaser.Scene, L: DayLayout): void {
  const P = L.pavilion;
  if (!P) throw new Error('placePavilion 要用第二章的排法（computePavilionLayout）');
  const put = (key: string, x: number, y: number, depth: number) => scene.add.image(x, y, key).setOrigin(0, 0).setDepth(depth);
  const widthOf = (key: string) => scene.textures.get(key).getSourceImage().width;

  // 清风茶馆摆在第二、三位客人中间的空当里，坐满了也看得见
  const teaX = (L.seatX[1] + L.seatX[2]) / 2;
  put('river_far', cover(teaX - FAR_TEA, widthOf('river_far'), L.W), 0, DEPTH.far);

  // 桥画两遍：整座在船后面；桥洞右边的一半（river_bridge_front）再盖在船前面，船就是从洞里一点点钻出来的
  put('river_bridge', P.bridgeX + BRIDGE_X0, BRIDGE_Y0, DEPTH.bridge);
  put('river_bridge_front', P.bridgeX + BRIDGE_X0, BRIDGE_Y0, DEPTH.bridgeFront);

  const dockRight = L.seatX[0] - GUEST_HALF * L.ss - 2;
  put('river_near', cover(dockRight - NEAR_DOCK, widthOf('river_near'), L.W), NEAR_Y0, DEPTH.near);

  // 四根柱子等距；最外面两根站在安全线外一点，不占客座的地方
  const left = Math.max(4, L.safe.left - 22);
  const right = L.W - Math.max(4, L.safe.right - 22);
  const pillars = [0, 1, 2, 3].map((i) => left + ((right - left) * i) / 3);
  for (const x of pillars) scene.add.image(x, BEAM_BOTTOM, 'pavilion_pillar').setOrigin(0.5, 0).setDepth(DEPTH.pillar);
  for (let i = 0; i < 3; i++) {
    const w = pillars[i + 1] - pillars[i] - BLIND_GAP * 2;
    const blind = scene.add.image((pillars[i] + pillars[i + 1]) / 2, BLIND_Y, 'pavilion_blind').setDepth(DEPTH.eave);
    // 只横着拉：全是横的竹丝，看不出来
    blind.setScale(w / blind.width, 1);
  }
  put('pavilion_eave', (L.W - widthOf('pavilion_eave')) / 2, 0, DEPTH.eave);
}
