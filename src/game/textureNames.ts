// 贴图的名字（只是几个纯函数，不碰 Phaser：单元测试也能用。图片本身在 images.ts 里载入）

/** 一种茶「只放了茶叶」和「泡好了」两张图的名字（熏豆茶是第二章的） */
export function teaTexture(tea: string, brewed: boolean): string {
  const base = tea === 'chrysanthemum' ? 'tea_chrys' : tea === 'smokedBean' ? 'tea_bean' : `tea_${tea}`;
  return brewed ? base : `${base}_dry`;
}

/** 做好了的一样东西（茶、点心）的图：出餐台上、气泡里、客人桌上都用这张 */
export function itemTexture(item: string): string {
  switch (item) {
    case 'green':
    case 'red':
    case 'chrysanthemum':
    case 'smokedBean':
      return teaTexture(item, true);
    case 'osmanthusHoney':
      return 'osmanthus_honey';
    // 第二章。定胜糕 dingsheng、原味糖藕 lotus 的贴图名就是编号，走下面的 default
    case 'gingerTea':
      return 'ginger_tea';
    case 'lotusHoney':
      return 'lotus_honey';
    default:
      return item;
  }
}

/** 淋了蜜的（桂花糕、第二章的糖藕）：柜台上、气泡里、船牌上都另外挂一个「蜜」字小圆牌，不只靠颜色分 */
export function isHoneyed(item: string): boolean {
  return item === 'osmanthusHoney' || item === 'lotusHoney';
}

/**
 * 蒸笼上的图：盖着（在蒸、还没蒸）和打开（蒸好了）。
 * 桂花糕的那几张（steamer_cake、osmanthus、osmanthus_honey）第 3 天（v0.3.4）放进来了；
 * tests/rules/days.test.ts 会检查每一天用到的图都在，缺了测试就不过
 */
export function steamerTexture(item: string, open: boolean): string {
  if (!open) return 'steamer_lid';
  if (item === 'dingsheng') return 'steamer_dingsheng';
  return item === 'osmanthus' ? 'steamer_cake' : 'steamer_xlb';
}
