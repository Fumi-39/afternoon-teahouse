// 茶点图鉴（CLAUDE.md 3.3）：每种茶和点心一页，配一两句介绍。哪一天第一次打烊结算过，那一天新出的东西就记进图鉴
// （从存档里每一天的记录推出来，不另外存；docs/rules.md 第 11 节）。文字要短、要准：改了请再核对一遍。

export interface DexEntry {
  /** 编号（「新」字记在存档的 seen 里：dex-<id>） */
  id: string;
  name: string;
  /** 图（贴图名）：游戏里同一样东西的图 */
  texture: string;
  /** 第几天出的（那一天打烊结算过一次就开这一页） */
  day: number;
  /** 一两句介绍（每句 ≤ 30 字） */
  lines: string[];
}

export const DEX: DexEntry[] = [
  {
    id: 'green',
    name: '绿茶',
    texture: 'tea_green',
    day: 1,
    lines: ['不发酵的茶，汤色清亮，喝着鲜爽。', '西湖龙井是一种绿茶，用玻璃杯泡，看得见芽叶在水里慢慢舒展。'],
  },
  {
    id: 'red',
    name: '红茶',
    texture: 'tea_red',
    day: 1,
    lines: ['全发酵的茶，汤色红亮，滋味甜醇。', '安徽的祁门红茶很有名，有一股像蜜糖又像花果的香气。'],
  },
  {
    id: 'chrysanthemum',
    name: '菊花茶',
    texture: 'tea_chrys',
    day: 1,
    // 图上是一朵大的金黄菊花（像金丝皇菊），不是一杯好几朵的小白菊：第二句两样都说到（v0.4.3 复查时改的）
    lines: ['用干菊花泡的，清香微甜。', '浙江桐乡的杭菊很有名；也有大朵的黄菊，一杯只泡一朵。'],
  },
  {
    id: 'xiaolongbao',
    name: '小笼包',
    texture: 'xiaolongbao',
    day: 2,
    lines: ['皮薄馅大，里面裹着一包汤汁，要用竹蒸笼蒸。', '吃的时候先咬开一小口，吸了汤再吃。上海南翔的小笼最有名。'],
  },
  {
    id: 'osmanthus',
    name: '桂花糕',
    texture: 'osmanthus',
    day: 3,
    // 第二句原来是「……江南的老街小巷里满是这股香」，按字数断行会断成「江南的老 / 街小巷」（v0.5.0 自动测试截图看到的）；
    // 改短一点，断在逗号后面，每种屏幕宽度都不拆开词
    lines: ['糯米粉和糖桂花蒸成的糕，软糯清甜。', '秋天桂花一开，江南老街满巷飘香。'],
  },
  {
    id: 'honey',
    name: '桂花蜜',
    texture: 'honey_pot',
    day: 3,
    lines: ['新鲜桂花用糖或蜂蜜腌起来，香气能留上好久。', '淋在糕点、汤圆、藕粉上，又香又甜。'],
  },
];
