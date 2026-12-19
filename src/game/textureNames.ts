// 贴图的名字（只是几个纯函数，不碰 Phaser：单元测试也能用。图片本身在 images.ts 里载入）

/** 一种茶「只放了茶叶」和「泡好了」两张图的名字 */
export function teaTexture(tea: string, brewed: boolean): string {
  const base = tea === 'chrysanthemum' ? 'tea_chrys' : `tea_${tea}`;
  return brewed ? base : `${base}_dry`;
}

/** 做好了的一样东西（茶、点心）的图：出餐台上、气泡里、客人桌上都用这张 */
export function itemTexture(item: string): string {
  switch (item) {
    case 'green':
    case 'red':
    case 'chrysanthemum':
      return teaTexture(item, true);
    case 'osmanthusHoney':
      return 'osmanthus_honey';
    default:
      return item;
  }
}

/**
 * 蒸笼上的图：盖着（在蒸、还没蒸）和打开（蒸好了）。
 * 桂花糕的那几张（steamer_cake、osmanthus、osmanthus_honey）第 3 天（v0.3.4）放进来了；
 * tests/rules/days.test.ts 会检查每一天用到的图都在，缺了测试就不过
 */
export function steamerTexture(item: string, open: boolean): string {
  if (!open) return 'steamer_lid';
  return item === 'osmanthus' ? 'steamer_cake' : 'steamer_xlb';
}
