// 第二章「河边茶亭」第 1～4 天（内部编号 6～9；docs/ch2_design.md 第 8 节、docs/rules.md 第 12 节）。
// 只在试玩版里用，不进第一章的 DAYS（不然 LAST_DAY 会变，第一章的地图、结算跟着变）。数值是机器人用真规则试算的，Fumi 试玩以后再定
//
// 船牌：红旗（第 0 块，船伯的船）总要三碗姜枣茶，蓝旗（第 1 块）总要定胜糕。
// 蓝旗是好答案的那几趟只要两块糕加一样别的，不带升级也赶得出来（Fumi 试玩第 1 版说定胜糕不够用）；
// 三块糕的牌只在该接姜茶的那几趟出现，一眼看得出赶不及
import type { BoatRules, DayPlan, ItemId } from '../../game/rules/types.ts';

const RULES: BoatRules = { approachMs: 18000, dockMs: 15000, gapMs: 2000, earlyReward: 40, lateReward: 10, graceMs: 20000 };

/** 四天共用的：三张桌子、檐下能站一位、2 个泡茶位、3 格出餐台、一只蒸笼（定胜糕）、一只陶壶 */
const PAVILION = {
  seats: 3,
  seatPreference: [1, 0, 2],
  seatDepth: [1, 0.75, 0.5],
  brewSpots: 2,
  serveSlots: 3,
  brewMs: 3000,
  steamers: [{ item: 'dingsheng' as const, cookMs: 8000 }],
  pot: { item: 'gingerTea' as const, cookMs: 9000, bowls: 3 },
  queueSpots: 1,
  coolMs: 15000,
};

/** 第 4 天起：藕案板（一碟要切 2 秒，和试玩的两天一样）和蜜罐 */
const LOTUS = { board: { item: 'lotus' as const, cutMs: 2000 }, honey: true };

const GINGERS: ItemId[] = ['gingerTea', 'gingerTea', 'gingerTea'];
const CAKES_BEAN: ItemId[] = ['dingsheng', 'dingsheng', 'smokedBean'];
const CAKES: ItemId[] = ['dingsheng', 'dingsheng', 'dingsheng'];
const CAKES_LOTUS: ItemId[] = ['dingsheng', 'dingsheng', 'lotus'];
const CAKES_HONEY: ItemId[] = ['dingsheng', 'dingsheng', 'lotusHoney'];

/** 第 1 天「掸灰开张」：熏豆茶、姜枣茶、定胜糕隔 10 秒一样一样来；打烊前一阵来一条教学船（一块牌、两样、一直等着） */
export const PAVILION_DAY1: DayPlan = {
  ...PAVILION,
  day: 6,
  targets: [210, 340, 500],
  boats: { rules: RULES, trips: [{ afterGuest: 12, cards: [['gingerTea', 'dingsheng']], waits: true }] },
  customers: [
    { kind: 'grandma', atMs: 0, order: ['smokedBean'], tutorial: true },
    { kind: 'worker', atMs: 10000, order: ['gingerTea'] },
    { kind: 'grandma', atMs: 20000, order: ['dingsheng'] },
    { kind: 'worker', atMs: 29000, order: ['red'] },
    // 第二阵：四样各来一次
    { kind: 'worker', atMs: 42000, order: ['gingerTea'] },
    { kind: 'grandma', atMs: 49000, order: ['smokedBean'] },
    { kind: 'worker', atMs: 56000, order: ['dingsheng'] },
    { kind: 'grandma', atMs: 64000, order: ['red'] },
    // 第三阵
    { kind: 'worker', atMs: 78000, order: ['dingsheng'] },
    { kind: 'grandma', atMs: 87000, order: ['gingerTea'] },
    { kind: 'worker', atMs: 94000, order: ['smokedBean'] },
    // 最后一阵：头一位点了单，教学船就来
    { kind: 'grandma', atMs: 111000, order: ['gingerTea'] },
    { kind: 'worker', atMs: 117000, order: ['dingsheng'] },
    { kind: 'grandma', atMs: 126000, order: ['smokedBean'] },
    { kind: 'worker', atMs: 133000, order: ['gingerTea'] },
    { kind: 'grandma', atMs: 141000, order: ['red'] },
  ],
};

/**
 * 第 2 天「桥洞里来船」：两条船挑一条。店里才两位客人，头一趟就来，先学会挑。
 * 好答案：姜茶（壶里还剩两碗）→ 糕（四位都在要姜茶）→ 姜茶（三位都在要糕）
 */
export const PAVILION_DAY2: DayPlan = {
  ...PAVILION,
  day: 7,
  targets: [290, 430, 760],
  boats: {
    rules: RULES,
    trips: [
      { afterGuest: 2, cards: [GINGERS, CAKES] },
      { afterGuest: 7, cards: [GINGERS, CAKES_BEAN] },
      { afterGuest: 13, cards: [GINGERS, CAKES] },
    ],
  },
  customers: [
    { kind: 'grandma', atMs: 0, order: ['gingerTea'], tutorial: true },
    { kind: 'worker', atMs: 7000, order: ['dingsheng'] },
    { kind: 'grandma', atMs: 18000, order: ['dingsheng'] },
    { kind: 'worker', atMs: 25000, order: ['smokedBean'] },
    { kind: 'grandma', atMs: 32000, order: ['red'] },
    // 姜茶阵
    { kind: 'worker', atMs: 46000, order: ['gingerTea'] },
    { kind: 'grandma', atMs: 51000, order: ['gingerTea'] },
    { kind: 'worker', atMs: 60000, order: ['gingerTea'] },
    { kind: 'grandma', atMs: 67000, order: ['gingerTea'] },
    { kind: 'worker', atMs: 73000, order: ['red'] },
    { kind: 'grandma', atMs: 82000, order: ['smokedBean'] },
    // 糕阵
    { kind: 'worker', atMs: 97000, order: ['dingsheng'] },
    { kind: 'grandma', atMs: 105000, order: ['dingsheng'] },
    { kind: 'worker', atMs: 114000, order: ['dingsheng'] },
    { kind: 'worker', atMs: 121000, order: ['smokedBean'] },
    { kind: 'grandma', atMs: 130000, order: ['gingerTea'] },
    { kind: 'worker', atMs: 139000, order: ['dingsheng'] },
  ],
};

/**
 * 第 3 天「歇脚的挑担人」：挑担大叔一次两碗一样的，和要姜茶的船抢同一只陶壶。
 * 好答案：糕（大叔要走两碗姜茶）→ 姜茶（桌上在要糕）→ 糕（又来两位大叔）
 */
export const PAVILION_DAY3: DayPlan = {
  ...PAVILION,
  day: 8,
  targets: [340, 520, 910],
  boats: {
    rules: RULES,
    trips: [
      { afterGuest: 6, cards: [GINGERS, CAKES_BEAN] },
      { afterGuest: 11, cards: [GINGERS, CAKES] },
      { afterGuest: 15, cards: [GINGERS, CAKES_BEAN] },
    ],
  },
  customers: [
    { kind: 'porter', atMs: 0, order: ['gingerTea', 'gingerTea'], tutorial: true },
    { kind: 'worker', atMs: 9000, order: ['dingsheng'] },
    { kind: 'porter', atMs: 18000, order: ['smokedBean', 'smokedBean'] },
    { kind: 'grandma', atMs: 25000, order: ['red'] },
    // 姜茶阵一
    { kind: 'worker', atMs: 37000, order: ['gingerTea'] },
    { kind: 'porter', atMs: 45000, order: ['gingerTea', 'gingerTea'] },
    { kind: 'grandma', atMs: 53000, order: ['gingerTea'] },
    { kind: 'worker', atMs: 61000, order: ['smokedBean'] },
    { kind: 'porter', atMs: 69000, order: ['gingerTea', 'gingerTea'] },
    // 糕阵
    { kind: 'worker', atMs: 83000, order: ['dingsheng'] },
    { kind: 'grandma', atMs: 91000, order: ['dingsheng'] },
    { kind: 'worker', atMs: 100000, order: ['smokedBean'] },
    { kind: 'grandma', atMs: 108000, order: ['dingsheng'] },
    // 姜茶阵二
    { kind: 'worker', atMs: 121000, order: ['gingerTea'] },
    { kind: 'porter', atMs: 128000, order: ['gingerTea', 'gingerTea'] },
    { kind: 'grandma', atMs: 137000, order: ['gingerTea'] },
    { kind: 'porter', atMs: 146000, order: ['gingerTea', 'gingerTea'] },
  ],
};

/**
 * 第 4 天「甜藕切片」：糖藕原味、淋蜜先各来一次，学生妹妹再来（一次两样，总有一样是藕）。
 * 好答案：姜茶（桌上在要糕，壶里正好三碗没人要）→ 糕 → 糕：连着两趟一样，免得以为「轮流接就行」
 * 糖藕要切 2 秒以后重算过（docs/rules.md 12.8）：满分、两星、三星不变，一星从 400 放低到 350（2～3 秒点一下也够）
 */
export const PAVILION_DAY4: DayPlan = {
  ...PAVILION,
  ...LOTUS,
  day: 9,
  targets: [350, 570, 980],
  boats: {
    rules: RULES,
    trips: [
      { afterGuest: 6, cards: [GINGERS, CAKES] },
      { afterGuest: 11, cards: [GINGERS, CAKES_LOTUS] },
      { afterGuest: 16, cards: [GINGERS, CAKES_HONEY] },
    ],
  },
  customers: [
    { kind: 'grandma', atMs: 0, order: ['lotus'], tutorial: true },
    { kind: 'worker', atMs: 7000, order: ['lotusHoney'] },
    { kind: 'student', atMs: 14000, order: ['smokedBean', 'lotus'] },
    { kind: 'grandma', atMs: 22000, order: ['red'] },
    // 糕和甜藕阵
    { kind: 'worker', atMs: 36000, order: ['dingsheng'] },
    { kind: 'student', atMs: 43000, order: ['dingsheng', 'lotusHoney'] },
    { kind: 'grandma', atMs: 51000, order: ['dingsheng'] },
    { kind: 'student', atMs: 57000, order: ['red', 'lotus'] },
    { kind: 'worker', atMs: 64000, order: ['smokedBean'] },
    // 姜茶阵一
    { kind: 'porter', atMs: 78000, order: ['gingerTea', 'gingerTea'] },
    { kind: 'worker', atMs: 84000, order: ['gingerTea'] },
    { kind: 'student', atMs: 91000, order: ['gingerTea', 'lotusHoney'] },
    // 要红茶的这位排在一阵的末尾，等得最久：用耐心多的奶奶。换成小哥的话，1.2 秒点一下的人十局有八局会气走他
    { kind: 'worker', atMs: 97000, order: ['lotus'] },
    { kind: 'grandma', atMs: 104000, order: ['red'] },
    // 姜茶阵二，最后又来点甜的
    { kind: 'porter', atMs: 118000, order: ['gingerTea', 'gingerTea'] },
    { kind: 'worker', atMs: 124000, order: ['gingerTea'] },
    { kind: 'student', atMs: 131000, order: ['smokedBean', 'lotusHoney'] },
    { kind: 'grandma', atMs: 137000, order: ['gingerTea'] },
    { kind: 'student', atMs: 144000, order: ['dingsheng', 'lotus'] },
  ],
};

export const PAVILION_DAYS: Record<number, DayPlan> = {
  [PAVILION_DAY1.day]: PAVILION_DAY1,
  [PAVILION_DAY2.day]: PAVILION_DAY2,
  [PAVILION_DAY3.day]: PAVILION_DAY3,
  [PAVILION_DAY4.day]: PAVILION_DAY4,
};

/** 画面上写章内的数（不写内部编号） */
export const PAVILION_LABELS: Record<number, { short: string; title: string }> = {
  [PAVILION_DAY1.day]: { short: '第 1 天', title: '掸灰开张' },
  [PAVILION_DAY2.day]: { short: '第 2 天', title: '桥洞里来船' },
  [PAVILION_DAY3.day]: { short: '第 3 天', title: '歇脚的挑担人' },
  [PAVILION_DAY4.day]: { short: '第 4 天', title: '甜藕切片' },
};

export const CH2_FIRST_DAY = 6;
/** 阿舟从哪一天起站在埠头边 */
export const AZHOU_FROM = 7;
/** 内部编号 → 画面上写的「第几天」 */
export const chapterDay = (day: number): number => day - CH2_FIRST_DAY + 1;

/** 天气（PavilionFx.ts 画）：mist 早上有雾，clear 什么都不加，noon 中午的光带和飘叶 */
export type Weather = 'mist' | 'clear' | 'noon';
export const PAVILION_WEATHER: Record<number, Weather> = {
  [PAVILION_DAY1.day]: 'mist',
  [PAVILION_DAY2.day]: 'clear',
  [PAVILION_DAY3.day]: 'clear',
  [PAVILION_DAY4.day]: 'noon',
};
