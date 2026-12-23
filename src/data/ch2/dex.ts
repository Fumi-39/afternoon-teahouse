// 茶点图鉴里第二章的四页（格式见 src/data/dex.ts）。不放进第一章的 DEX：老街地图上的图鉴还是原来的六样。
// day 写内部编号，画面上写「第 N 天的菜单上有它」时要用 chapters.ts 的 dayNo 换成章内的数。
// 「过路人喝茶不收钱、街坊轮着烧水」是剧情里编的，不写进来
import type { DexEntry } from '../dex.ts';

export const CH2_DEX: DexEntry[] = [
  {
    id: 'smokedBean',
    name: '熏豆茶',
    texture: 'tea_bean',
    day: 6,
    lines: ['浙江湖州、江苏震泽一带的水乡茶，咸口的。', '放熏青豆、橘皮、芝麻和一点茶叶，开水冲泡，又鲜又香。'],
  },
  {
    id: 'gingerTea',
    name: '姜枣茶',
    texture: 'ginger_tea',
    day: 6,
    lines: ['老姜和红枣一起煮，又辣又甜。', '要小火慢慢煮，姜味才出得来，天冷时喝着最舒服。'],
  },
  {
    id: 'dingsheng',
    name: '定胜糕',
    texture: 'dingsheng',
    day: 6,
    lines: ['米粉加红曲蒸成的，淡红色，常包着豆沙。', '两头大、中间小。传说和打胜仗有关，来历说法不一。'],
  },
  {
    id: 'lotus',
    name: '桂花糖藕',
    // 淋了蜜的那一碟，看着更像
    texture: 'lotus_honey',
    day: 9,
    lines: ['糯米灌进藕孔里，小火煮到软糯，放凉了切片吃。', '江南的甜点心，淋上桂花蜜，更香更甜。'],
  },
];
