// 小铺买的东西在店堂里的样子（docs/rules.md 第 10 节）：
// 装修——宫灯一对（盖在原来两盏素面圆灯笼上）、山水画（正中白墙高处）、画眉鸟笼（门外屋檐下，从门洞看得见，轻轻晃）；
// 升级——留声机（连小花几立在右边柜子和门之间的地上，门口有人排队时冒音符）、瓜子小碟（每张茶桌后角一碟）。
// 长嘴铜壶、旺火、双层蒸笼画在柜台上（CounterView）。图还没有的就不画（不出错）。
import Phaser from 'phaser';
import type { DayLayout } from './dayLayout';

// ---- 店堂图（room.webp，2580×860，按 1:1 画）上的位置：2026-12-21 照图量的 ----
/** 两盏素面圆灯笼的挂绳横坐标（宫灯挂在同一根绳上） */
const LANTERN_X = [848, 1740];
/** 宫灯的上沿和宽 */
const LANTERN_TOP = 16;
const LANTERN_W = 136;
/**
 * 宫灯比圆灯笼窄，直接盖上去会露出一圈红边：先铺一块「抹掉了圆灯笼」的补丁（tools/day1_art.py 的 make_lantern_patches，
 * 左上角要和那里的 LANTERN_PATCH_BOX 一样）
 */
const LANTERN_PATCH = [
  { key: 'lantern_patch_l', x: 760, y: 18 },
  { key: 'lantern_patch_r', x: 1652, y: 18 },
];
/** 山水画：正中白墙（x 975～1600）的高处；坐着的客人头上的气泡上沿约 110，挂多高都会被气泡挡住一部分 */
const SCROLL = { x: 1287, top: 96, w: 440 };
/** 山水画两根轴在图上的位置（landscape_scroll.webp：轴中心 x 17.5 和 441.5，轴顶 y 13）；梁的下沿在 y 84（2026-12-21 量的） */
const SCROLL_RODS = [17.5, 441.5];
const SCROLL_ROD_TOP = 13;
const BEAM_Y = 84;
const INK = 0x4a2e1c;
/**
 * 鸟笼：挂在门外屋檐下，从门洞里看得见（v0.4.4 换成重画的 d10-9 v2：从下往上看、顶上有木钩）。
 * bird_cage.webp 102×192：红绳在第 2～24 行、木钩第 24～40 行、木底座下沿第 186 行。
 * 宽 74（缩成 0.725 倍）、顶在 63：绳子和木钩藏在门楣后面（挂在门外屋檐下，从门洞里看不到钩；x 2140 处门洞上沿约 93），
 * 从雕花提梁（第 42 行起）往下露出来；底座下沿约 198，碰不到门口排队客人头上的小茶杯条
 * （最高的上班小哥，条的上沿约 205；原来 92 宽、底座下沿约 232，被盖住一截）。
 * 想让木钩整个露出来，就得挂低十来像素（底座会碰到茶杯条），而且钩那一块正好在「还有 N 位客人」那行字底下（2026-12-21 试过）
 */
const BIRD = { x: 2140, top: 63, w: 74 };
/**
 * 门洞：上沿是一条斜线（左边低、右边高），左右是门柱和门框的里沿。门楣深色木头下面还有一条约 7 行高的浅色木边
 * （门楣的底面，连着右门框的内侧面），门洞（柳树）从这条木边的下沿才开始：上沿取木边下沿，
 * 复查的帮手在 x 2060～2215 拟合出 y ≈ 632.9 − 0.2521·x（2026-12-21；原来取的是木边上沿，鸟笼顶会盖在木边上）。
 * 鸟笼只在这一块里露出来：挂绳往上伸到门楣后面去（挂在门外的屋檐下），不会画到门楣上面
 */
const DOOR_HOLE = { left: 2026, right: 2228, topL: 122, topR: 71, bottom: 420 };
/**
 * 留声机连小花几（gramophone_stand），立在右边柜子（x 1712～1912，柜脚 y 545）和门之间的地上，压在开着的左门板前面。
 * 原来想摆在柜顶上：可宽屏（15 Plus）上右边座位的点单气泡（y 约 110～250）正好把柜顶整个盖住，门口排队时三个座位都坐满，
 * 留声机一直看不见。这里不会被气泡、客人、茶桌挡住（最靠右的茶桌右边到约 1900）。x 是图的中心，喇叭朝右上（朝门口）
 */
const PHONO = { x: 1967, bottom: 556, h: 270 };

/**
 * 瓜子小碟在茶桌上的位置（相对桌子中心，乘 ss）和宽。DISH_UP 是碟子图的下沿离桌子图顶边多远：
 * 桌面在茶桌图（table.webp）的第 10～17 行，碟子图底下空着约 2.5 行（缩小以后）。
 * 原来是 10，碟子底在第 7.5 行、桌面后沿上面，看着悬在桌子上（Fumi 2026-12-21 说的）；
 * 改成 15：碟子底在第 12.5 行，坐在桌面上，和端上来的茶、点心（ON_TABLE_Y 14，底在第 10～12 行）差不多齐
 */
const DISH_X = 92;
const DISH_UP = 15;
const DISH_W = 74;

export interface ShopDecor {
  /** 留声机（没买就是 null）：门口有人排队时从喇叭口冒音符 */
  phono: Phaser.GameObjects.Image | null;
}

/** 按宽度缩放、放好 */
function put(scene: Phaser.Scene, key: string, x: number, y: number, w: number, originY: number, depth: number): Phaser.GameObjects.Image | null {
  if (!scene.textures.exists(key)) return null;
  const img = scene.add.image(x, y, key).setOrigin(0.5, originY).setDepth(depth);
  img.setScale(w / img.width);
  return img;
}

/**
 * 摆上买了、没收起来的装修和留声机。active(id)：这一样用着吗。
 * 深度 1～2：在店堂图（0）上面、客人（9 起）后面；门板那一条（15）盖在鸟笼右边一点也没关系（鸟笼在门洞里）
 */
export function placeShopDecor(scene: Phaser.Scene, L: DayLayout, active: (id: string) => boolean): ShopDecor {
  const rx = (x: number) => L.roomLeft + x;
  if (active('lanterns') && scene.textures.exists('palace_lantern')) {
    for (const p of LANTERN_PATCH) {
      if (scene.textures.exists(p.key)) scene.add.image(rx(p.x), p.y, p.key).setOrigin(0, 0).setDepth(1);
    }
    for (const x of LANTERN_X) {
      const img = put(scene, 'palace_lantern', rx(x), LANTERN_TOP, LANTERN_W, 0, 2);
      // 轻轻晃（绕着顶上的挂绳）
      if (img) scene.tweens.add({ targets: img, angle: { from: -1.2, to: 1.2 }, duration: 2600 + x, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    }
  }
  if (active('scroll')) {
    const img = put(scene, 'landscape_scroll', rx(SCROLL.x), SCROLL.top, SCROLL.w, 0, 1);
    if (img) {
      // 两根短挂绳：从两根轴的顶上拴到梁下的小钉子上（不画的话像贴在墙上）
      const s = img.scaleX;
      const g = scene.add.graphics().setDepth(1);
      for (const rod of SCROLL_RODS) {
        const x = img.x - img.displayWidth / 2 + rod * s;
        g.lineStyle(2, INK, 0.85).lineBetween(x, BEAM_Y, x, SCROLL.top + SCROLL_ROD_TOP * s + 2);
        g.fillStyle(INK, 1).fillCircle(x, BEAM_Y, 2.5);
      }
    }
  }
  if (active('bird')) {
    const cage = put(scene, 'bird_cage', rx(BIRD.x), BIRD.top, BIRD.w, 0, 1);
    if (cage) {
      const h = DOOR_HOLE;
      const hole = scene.make.graphics({}, false).fillStyle(0xffffff).fillPoints([
        new Phaser.Geom.Point(rx(h.left), h.topL), new Phaser.Geom.Point(rx(h.right), h.topR),
        new Phaser.Geom.Point(rx(h.right), h.bottom), new Phaser.Geom.Point(rx(h.left), h.bottom),
      ], true);
      cage.setMask(hole.createGeometryMask());
      // 轻轻晃（绕着挂绳顶上，在门楣后面）
      scene.tweens.add({ targets: cage, angle: { from: -2, to: 2 }, duration: 1900, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    }
  }
  let phono: Phaser.GameObjects.Image | null = null;
  if (active('phono') && scene.textures.exists('gramophone_stand')) {
    // 脚下一块淡淡的影子（旁边柜子脚下画了影子，花几没有的话看着像浮在地上）；光从左边窗户来，影子稍往右
    // 两层：外面一圈大而淡、里面一圈小而深，边缘才不硬
    scene.add.ellipse(rx(PHONO.x) + 6, PHONO.bottom - 2, PHONO.h * 0.48, 16, 0x3a2210, 0.12).setDepth(1);
    scene.add.ellipse(rx(PHONO.x) + 4, PHONO.bottom - 2, PHONO.h * 0.36, 9, 0x3a2210, 0.18).setDepth(1);
    phono = scene.add.image(rx(PHONO.x), PHONO.bottom, 'gramophone_stand').setOrigin(0.5, 1).setDepth(1);
    phono.setScale(PHONO.h / phono.height);
  }
  return { phono };
}

/** 每张茶桌后角一碟瓜子（小铺的「瓜子小碟」）；桌上端来的茶和点心（深度 25）盖在它前面 */
export function placeSeedDishes(scene: Phaser.Scene, L: DayLayout): void {
  if (!scene.textures.exists('shop_dish')) return;
  for (const x of L.seatX) {
    const img = scene.add.image(x + DISH_X * L.ss, L.tableTop + DISH_UP * L.ss, 'shop_dish').setOrigin(0.5, 1).setDepth(24);
    img.setScale((DISH_W * L.ss) / img.width);
  }
}

/** 留声机冒一个音符（代码画的：圆头 + 竖杆 + 小旗），往上、朝门口飘，淡掉 */
export function phonoNote(scene: Phaser.Scene, phono: Phaser.GameObjects.Image, n: number): void {
  // 喇叭口在图的右上（d10-8 三张都朝右上开）
  const x = phono.x + phono.displayWidth * 0.22;
  const y = phono.y - phono.displayHeight * 0.86;
  const g = scene.add.graphics().setDepth(3).setPosition(x, y);
  const ink = 0x4a2e1c;
  g.fillStyle(ink, 1).fillEllipse(0, 0, 15, 11);
  g.fillRect(5, -26, 3, 26);
  if (n % 2 === 0) g.fillTriangle(8, -26, 8, -16, 18, -18);
  else {
    // 两个连在一起的八分音符
    g.fillEllipse(20, 3, 15, 11);
    g.fillRect(25, -23, 3, 26);
    g.fillRect(5, -27, 23, 5);
  }
  g.setScale(0.6).setAlpha(0);
  scene.tweens.add({
    targets: g, x: x + 8 + (n % 3) * 10, y: y - 66, alpha: { from: 1, to: 0 }, scale: 1, angle: n % 2 ? 12 : -12,
    duration: 1600, ease: 'Sine.out', onComplete: () => g.destroy(),
  });
}
