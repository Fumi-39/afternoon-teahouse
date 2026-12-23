// 第二章「河边茶亭」第 1～8 天（内部编号 6～13；docs/ch2_design.md 第 8 节、docs/rules.md 第 12 节）。
// 只在试玩版里用，不进第一章的 DAYS（不然 LAST_DAY 会变，第一章的地图、结算跟着变）。数值是机器人用真规则试算的，Fumi 试玩以后再定
//
// 船牌：红旗（第 0 块，船伯的船）总要三碗姜枣茶，蓝旗（第 1 块）总要定胜糕。
// 蓝旗是好答案的那几趟只要两块糕加一样别的，不带升级也赶得出来（Fumi 试玩第 1 版说定胜糕不够用）；
// 三块糕的牌只在该接姜茶的那几趟出现，一眼看得出赶不及
import type { BoatRules, DayPlan, ItemId } from '../../game/rules/types.ts';

const RULES: BoatRules = { approachMs: 18000, dockMs: 15000, gapMs: 2000, earlyReward: 40, lateReward: 10, graceMs: 20000 };

/** 八天共用的：三张桌子、檐下能站一位、2 个泡茶位、3 格出餐台、一只蒸笼（定胜糕）、一只陶壶 */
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

/** 第 5 天雾大，船划得慢：多划 6 秒 */
const FOG_RULES: BoatRules = { ...RULES, approachMs: 24000 };
/** 第 5 天空着的那块牌，挂出来 8 秒以后写上（docs/rules.md 12.10）：还剩 16 秒划过来，等到了再装也赶得上早到的赏钱 */
const inFog = (card: number) => ({ card, revealMs: 8000 });

/** 第 4 天起：藕案板（一碟要切 2 秒，和试玩的两天一样）和蜜罐 */
const LOTUS = { board: { item: 'lotus' as const, cutMs: 2000 }, honey: true };

const GINGERS: ItemId[] = ['gingerTea', 'gingerTea', 'gingerTea'];
const CAKES_BEAN: ItemId[] = ['dingsheng', 'dingsheng', 'smokedBean'];
const CAKES_RED: ItemId[] = ['dingsheng', 'dingsheng', 'red'];
/** 只有第 5 天有：蓝旗船难得一块糕都不要 */
const LOTUS_BEAN: ItemId[] = ['lotus', 'lotus', 'smokedBean'];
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

/**
 * 第 5 天「雾里认船灯」：每一趟有一块牌先空着（看得见灯，看不清字），船近了才写出来。先接看得见的那块，还是等一等？
 * 好答案：红、蓝、红。第 1 趟先接、等着都一样（空着的是蓝旗，写出来一块糕都没有，头一回见，等等看也不吃亏）；
 * 第 2 趟先接划算（桌上在抢姜茶，看得见的蓝旗凑得齐，空着的红旗一定又是姜茶）；
 * 第 3 趟等着划算（桌上在要糕，看得见的是三块糕；空着的红旗要姜茶，等的时候可以先煮上）
 */
export const PAVILION_DAY5: DayPlan = {
  ...PAVILION,
  ...LOTUS,
  day: 10,
  targets: [350, 580, 990],
  boats: {
    rules: FOG_RULES,
    trips: [
      { afterGuest: 6, cards: [GINGERS, LOTUS_BEAN], fog: inFog(1) },
      { afterGuest: 10, cards: [GINGERS, CAKES_LOTUS], fog: inFog(0) },
      { afterGuest: 15, cards: [GINGERS, CAKES], fog: inFog(0) },
    ],
  },
  customers: [
    { kind: 'grandma', atMs: 0, order: ['gingerTea'], tutorial: true },
    { kind: 'student', atMs: 8000, order: ['smokedBean', 'lotus'] },
    { kind: 'worker', atMs: 16000, order: ['dingsheng'] },
    { kind: 'worker', atMs: 20000, order: ['lotusHoney'] },
    // 姜茶阵一
    { kind: 'porter', atMs: 38000, order: ['gingerTea', 'gingerTea'] },
    { kind: 'worker', atMs: 48000, order: ['gingerTea'] },
    { kind: 'student', atMs: 58000, order: ['red', 'lotusHoney'] },
    { kind: 'grandma', atMs: 68000, order: ['smokedBean'] },
    // 姜茶阵二
    { kind: 'worker', atMs: 81000, order: ['gingerTea'] },
    { kind: 'student', atMs: 87000, order: ['gingerTea', 'lotus'] },
    { kind: 'grandma', atMs: 97000, order: ['gingerTea'] },
    { kind: 'porter', atMs: 105000, order: ['gingerTea', 'gingerTea'] },
    { kind: 'worker', atMs: 111000, order: ['lotusHoney'] },
    // 糕阵
    { kind: 'worker', atMs: 127000, order: ['dingsheng'] },
    { kind: 'student', atMs: 130000, order: ['dingsheng', 'lotusHoney'] },
    { kind: 'grandma', atMs: 137000, order: ['dingsheng'] },
    { kind: 'porter', atMs: 147000, order: ['smokedBean', 'smokedBean'] },
    { kind: 'grandma', atMs: 155000, order: ['red'] },
    { kind: 'student', atMs: 166000, order: ['dingsheng', 'lotus'] },
  ],
};

/**
 * 第 6 天「画里的茶亭」：画画姑娘来三回，每回先点两样，吃完坐一会儿，再续一杯红茶，最后一起付钱。
 * 她总续红茶：第 1 回看见了，后面两回就能先泡好。第 1 回她是头一位（不掉耐心），店里空，看得清楚。
 * 她占着桌子的时间长，三张桌子里总有一张慢，这一天要省着位子用。好答案：红、红、蓝
 */
export const PAVILION_DAY6: DayPlan = {
  ...PAVILION,
  ...LOTUS,
  day: 11,
  targets: [360, 610, 1020],
  boats: {
    rules: RULES,
    trips: [
      { afterGuest: 6, cards: [GINGERS, CAKES_RED] },
      { afterGuest: 11, cards: [GINGERS, CAKES] },
      { afterGuest: 15, cards: [GINGERS, CAKES_LOTUS] },
    ],
  },
  customers: [
    { kind: 'painter', atMs: 0, order: ['lotus', 'smokedBean'], then: ['red'], tutorial: true },
    { kind: 'worker', atMs: 9000, order: ['gingerTea'] },
    { kind: 'grandma', atMs: 18000, order: ['dingsheng'] },
    { kind: 'worker', atMs: 22000, order: ['lotusHoney'] },
    // 糕阵
    { kind: 'grandma', atMs: 34000, order: ['dingsheng'] },
    { kind: 'worker', atMs: 41000, order: ['dingsheng'] },
    { kind: 'student', atMs: 49000, order: ['dingsheng', 'lotusHoney'] },
    { kind: 'worker', atMs: 58000, order: ['smokedBean'] },
    { kind: 'student', atMs: 63000, order: ['red', 'lotus'] },
    // 又是糕：桌上在要糕，两趟船都是红旗好装
    { kind: 'worker', atMs: 77000, order: ['dingsheng'] },
    { kind: 'grandma', atMs: 81000, order: ['dingsheng'] },
    { kind: 'painter', atMs: 89000, order: ['smokedBean', 'lotusHoney'], then: ['red'] },
    { kind: 'student', atMs: 94000, order: ['lotus', 'red'] },
    // 姜茶阵
    { kind: 'porter', atMs: 110000, order: ['gingerTea', 'gingerTea'] },
    { kind: 'worker', atMs: 119000, order: ['gingerTea'] },
    { kind: 'student', atMs: 126000, order: ['gingerTea', 'lotus'] },
    { kind: 'painter', atMs: 136000, order: ['dingsheng', 'lotusHoney'], then: ['red'] },
    { kind: 'worker', atMs: 140000, order: ['smokedBean'] },
    { kind: 'grandma', atMs: 147000, order: ['gingerTea'] },
  ],
};

/**
 * 第 7 天「雨停了」：等雨的人一拨一拨出来，一拨三四位，几秒里一起进门；两拨之间空二十来秒，正好备下一拨的。
 * 四趟船，好答案：蓝、红、红、蓝
 */
export const PAVILION_DAY7: DayPlan = {
  ...PAVILION,
  ...LOTUS,
  day: 12,
  targets: [390, 660, 1110],
  boats: {
    rules: RULES,
    trips: [
      { afterGuest: 4, cards: [GINGERS, CAKES_BEAN] },
      { afterGuest: 8, cards: [GINGERS, CAKES] },
      { afterGuest: 11, cards: [GINGERS, CAKES] },
      { afterGuest: 15, cards: [GINGERS, CAKES_LOTUS] },
    ],
  },
  customers: [
    // 第 1 拨
    { kind: 'worker', atMs: 0, order: ['smokedBean'], tutorial: true },
    { kind: 'grandma', atMs: 5000, order: ['gingerTea'] },
    { kind: 'student', atMs: 8000, order: ['dingsheng', 'lotus'] },
    // 第 2 拨：大叔打头，姜茶紧
    { kind: 'porter', atMs: 27000, order: ['gingerTea', 'gingerTea'] },
    { kind: 'grandma', atMs: 33000, order: ['red'] },
    { kind: 'worker', atMs: 39000, order: ['gingerTea'] },
    // 第 3 拨
    { kind: 'worker', atMs: 58000, order: ['smokedBean'] },
    { kind: 'worker', atMs: 64000, order: ['dingsheng'] },
    { kind: 'student', atMs: 70000, order: ['dingsheng', 'lotusHoney'] },
    { kind: 'grandma', atMs: 76000, order: ['red'] },
    // 第 4 拨
    { kind: 'worker', atMs: 94000, order: ['dingsheng'] },
    { kind: 'grandma', atMs: 100000, order: ['dingsheng'] },
    { kind: 'painter', atMs: 105000, order: ['smokedBean', 'lotus'], then: ['red'] },
    // 第 5 拨
    { kind: 'porter', atMs: 130000, order: ['gingerTea', 'gingerTea'] },
    { kind: 'worker', atMs: 136000, order: ['gingerTea'] },
    { kind: 'student', atMs: 142000, order: ['red', 'lotusHoney'] },
    // 第 6 拨：离上一拨近一点，算是收尾的小高潮
    { kind: 'grandma', atMs: 159000, order: ['dingsheng'] },
    { kind: 'porter', atMs: 165000, order: ['smokedBean', 'smokedBean'] },
    { kind: 'worker', atMs: 169000, order: ['gingerTea'] },
    { kind: 'student', atMs: 175000, order: ['gingerTea', 'lotus'] },
  ],
};

/**
 * 第 8 天「满河船灯」：糕、茶、茶、糕四阵，四趟船，全章最忙。好答案：红、蓝、蓝、红。
 * 最后一位是船伯：前面的船都走了，他自己划着红旗船来，靠岸了才进门，船停在埠头到打烊（docs/rules.md 12.12）
 */
export const PAVILION_DAY8: DayPlan = {
  ...PAVILION,
  ...LOTUS,
  day: 13,
  targets: [430, 700, 1210],
  boats: {
    rules: RULES,
    trips: [
      { afterGuest: 2, cards: [GINGERS, CAKES] },
      { afterGuest: 7, cards: [GINGERS, CAKES_LOTUS] },
      { afterGuest: 12, cards: [GINGERS, CAKES_HONEY] },
      { afterGuest: 17, cards: [GINGERS, CAKES_RED] },
    ],
  },
  customers: [
    // 糕阵一
    { kind: 'worker', atMs: 0, order: ['dingsheng'], tutorial: true },
    { kind: 'painter', atMs: 4000, order: ['dingsheng', 'lotusHoney'], then: ['red'] },
    { kind: 'worker', atMs: 12000, order: ['lotus'] },
    { kind: 'grandma', atMs: 22000, order: ['dingsheng'] },
    { kind: 'student', atMs: 25000, order: ['lotus', 'smokedBean'] },
    // 茶阵一
    { kind: 'worker', atMs: 41000, order: ['gingerTea'] },
    { kind: 'porter', atMs: 47000, order: ['gingerTea', 'gingerTea'] },
    { kind: 'grandma', atMs: 54000, order: ['smokedBean'] },
    { kind: 'worker', atMs: 62000, order: ['gingerTea'] },
    { kind: 'porter', atMs: 68000, order: ['gingerTea', 'gingerTea'] },
    // 茶阵二
    { kind: 'worker', atMs: 81000, order: ['gingerTea'] },
    { kind: 'porter', atMs: 88000, order: ['gingerTea', 'gingerTea'] },
    { kind: 'grandma', atMs: 98000, order: ['gingerTea'] },
    { kind: 'student', atMs: 106000, order: ['gingerTea', 'lotusHoney'] },
    { kind: 'worker', atMs: 112000, order: ['gingerTea'] },
    // 糕阵二
    { kind: 'worker', atMs: 127000, order: ['dingsheng'] },
    { kind: 'student', atMs: 133000, order: ['dingsheng', 'lotus'] },
    { kind: 'grandma', atMs: 141000, order: ['dingsheng'] },
    { kind: 'painter', atMs: 149000, order: ['dingsheng', 'lotusHoney'], then: ['red'] },
    { kind: 'worker', atMs: 155000, order: ['smokedBean'] },
    // 船伯自己来喝茶：两碗姜枣茶。老人家慢慢划 10 秒；前面的船走了 4 秒他就出来，那条船已经划出画面了
    { kind: 'boatman', atMs: 166000, order: ['gingerTea', 'gingerTea'], staysCalm: true, byBoat: { sailMs: 10000, restMs: 4000 } },
  ],
};

export const PAVILION_DAYS: Record<number, DayPlan> = {
  [PAVILION_DAY1.day]: PAVILION_DAY1,
  [PAVILION_DAY2.day]: PAVILION_DAY2,
  [PAVILION_DAY3.day]: PAVILION_DAY3,
  [PAVILION_DAY4.day]: PAVILION_DAY4,
  [PAVILION_DAY5.day]: PAVILION_DAY5,
  [PAVILION_DAY6.day]: PAVILION_DAY6,
  [PAVILION_DAY7.day]: PAVILION_DAY7,
  [PAVILION_DAY8.day]: PAVILION_DAY8,
};

/** 画面上写章内的数（不写内部编号） */
export const PAVILION_LABELS: Record<number, { short: string; title: string }> = {
  [PAVILION_DAY1.day]: { short: '第 1 天', title: '掸灰开张' },
  [PAVILION_DAY2.day]: { short: '第 2 天', title: '桥洞里来船' },
  [PAVILION_DAY3.day]: { short: '第 3 天', title: '歇脚的挑担人' },
  [PAVILION_DAY4.day]: { short: '第 4 天', title: '甜藕切片' },
  [PAVILION_DAY5.day]: { short: '第 5 天', title: '雾里认船灯' },
  [PAVILION_DAY6.day]: { short: '第 6 天', title: '画里的茶亭' },
  [PAVILION_DAY7.day]: { short: '第 7 天', title: '雨停了' },
  [PAVILION_DAY8.day]: { short: '第 8 天', title: '满河船灯' },
};

export const CH2_FIRST_DAY = 6;
/** 阿舟从哪一天起站在埠头边 */
export const AZHOU_FROM = 7;
/** 内部编号 → 画面上写的「第几天」 */
export const chapterDay = (day: number): number => day - CH2_FIRST_DAY + 1;

/**
 * 天气（PavilionFx.ts 画）：mist 早上有雾，clear 什么都不加，noon 中午的光带和飘叶；
 * fog 大雾，一整天散不尽，afternoon 午后斜阳，afterRain 刚停的雨（石板湿亮、檐口滴水），dusk 日落到点灯
 */
export type Weather = 'mist' | 'clear' | 'noon' | 'fog' | 'afternoon' | 'afterRain' | 'dusk';
export const PAVILION_WEATHER: Record<number, Weather> = {
  [PAVILION_DAY1.day]: 'mist',
  [PAVILION_DAY2.day]: 'clear',
  [PAVILION_DAY3.day]: 'clear',
  [PAVILION_DAY4.day]: 'noon',
  [PAVILION_DAY5.day]: 'fog',
  [PAVILION_DAY6.day]: 'afternoon',
  [PAVILION_DAY7.day]: 'afterRain',
  [PAVILION_DAY8.day]: 'dusk',
};
