// 第二章「挑船」试玩版的两天（docs/rules.md 12.8）。只在试玩版里用（isTrial），不进第一章的 DAYS。
// 数值是机器人用真规则试算的（tools/botplay-ch2.ts，tests/rules/ch2Days.test.ts 守着）；Fumi 2026-12-23 试过第 1 版，说难度不用改。
// 目标的口径和第一章一样（docs/rules.md 8.6）：三星约「不买东西的满分」少 50 文（热闹那天少 82 文）；两星是一般手速照常玩够得着；
// 一星是很慢（3 秒一下）也有
import type { BoatRules, DayPlan, ItemId } from '../../game/rules/types.ts';

const RULES: BoatRules = { approachMs: 18000, dockMs: 15000, gapMs: 2000, earlyReward: 40, lateReward: 10, graceMs: 20000 };

/** 两天共用的：三张桌子、门口能站一位、2 个泡茶位、3 格出餐台、一只蒸笼（定胜糕）、一只陶壶、案板、蜜罐 */
const PAVILION = {
  seats: 3,
  seatPreference: [1, 0, 2],
  seatDepth: [1, 0.75, 0.5],
  brewSpots: 2,
  serveSlots: 3,
  brewMs: 3000,
  steamers: [{ item: 'dingsheng' as const, cookMs: 8000 }],
  pot: { item: 'gingerTea' as const, cookMs: 9000, bowls: 3 },
  // 2026-12-23 Fumi 试玩第 1 版以后加的：糖藕也要现切，像泡茶一样转一小圈（泡茶 3 秒，切藕短一点）
  board: { item: 'lotus' as const, cutMs: 2000 },
  honey: true,
  queueSpots: 1,
  coolMs: 15000,
  drinkMs: 6000,
};

const CAKES: ItemId[] = ['dingsheng', 'dingsheng', 'dingsheng'];
const CAKES_LOTUS: ItemId[] = ['dingsheng', 'dingsheng', 'lotus'];
const GINGERS: ItemId[] = ['gingerTea', 'gingerTea', 'gingerTea'];

/**
 * 练手：客人少、隔得开。第一趟是教学船（一块牌、两样、一直等着）；后面一小阵要姜茶、一小阵要糕，
 * 都是那一阵第 2 位点了单就挂牌（和热闹的一天一样）：先接糕、再接茶，两趟的答案不一样，才练得到「挑」
 */
export const PRACTICE: DayPlan = {
  ...PAVILION,
  day: 7,
  // 满分 689。两星放宽：1.5 秒一下、随便怎么挑船都够
  // 一星 2026-12-23 从 260 放宽到 250：糖藕改成要切 2 秒以后，3 秒点一下的机器人只挣得到 259
  targets: [250, 380, 640],
  boats: {
    rules: RULES,
    trips: [
      { afterGuest: 3, cards: [['dingsheng', 'gingerTea']], waits: true },
      { afterGuest: 6, cards: [CAKES_LOTUS, GINGERS] },
      { afterGuest: 9, cards: [CAKES, GINGERS] },
    ],
  },
  customers: [
    // 一样一样认识新东西：陶壶、蒸笼、案板、淋蜜
    { kind: 'grandma', atMs: 0, order: ['gingerTea'], tutorial: true },
    { kind: 'worker', atMs: 9000, order: ['dingsheng'] },
    { kind: 'student', atMs: 18000, order: ['smokedBean', 'lotus'] },
    { kind: 'grandma', atMs: 36000, order: ['lotusHoney'] },
    // 小茶阵
    { kind: 'worker', atMs: 44000, order: ['gingerTea'] },
    { kind: 'porter', atMs: 51000, order: ['gingerTea', 'gingerTea'] },
    { kind: 'worker', atMs: 58000, order: ['gingerTea'] },
    // 小糕阵
    { kind: 'painter', atMs: 76000, order: ['dingsheng', 'lotus'], then: ['red'] },
    { kind: 'worker', atMs: 83000, order: ['dingsheng'] },
    { kind: 'grandma', atMs: 90000, order: ['dingsheng'] },
    { kind: 'worker', atMs: 98000, order: ['smokedBean'] },
  ],
};

/** 热闹的一天：糕、茶、茶、糕四阵，每一阵第 2 位点了单就挂牌；最后来船伯。编号 90：只给测试对照用，画面上打不开（13 是第 8 天） */
export const BUSY: DayPlan = {
  ...PAVILION,
  day: 90,
  // 满分 1252。两星：1.2 秒一下、看着挑船稳拿，闭着眼总接一种要碰运气，一条都不接不够。
  // 三星少 82 文：少 52 文的话，不带小铺升级几乎要 0.6 秒点对一下才够（小克 2026-12-23 放宽）
  targets: [430, 700, 1170],
  boats: {
    rules: RULES,
    trips: [
      { afterGuest: 2, cards: [CAKES, GINGERS] },
      { afterGuest: 7, cards: [CAKES_LOTUS, GINGERS] },
      { afterGuest: 12, cards: [CAKES_LOTUS, GINGERS] },
      { afterGuest: 17, cards: [CAKES, GINGERS] },
    ],
  },
  customers: [
    // 糕阵一
    { kind: 'worker', atMs: 0, order: ['dingsheng'] },
    { kind: 'painter', atMs: 6000, order: ['dingsheng', 'lotusHoney'], then: ['red'] },
    { kind: 'worker', atMs: 12000, order: ['dingsheng'] },
    { kind: 'grandma', atMs: 18000, order: ['lotus'] },
    { kind: 'student', atMs: 24000, order: ['dingsheng', 'lotus'] },
    // 茶阵一
    { kind: 'worker', atMs: 40000, order: ['gingerTea'] },
    { kind: 'porter', atMs: 46000, order: ['gingerTea', 'gingerTea'] },
    { kind: 'worker', atMs: 52000, order: ['gingerTea'] },
    { kind: 'grandma', atMs: 58000, order: ['smokedBean'] },
    { kind: 'porter', atMs: 64000, order: ['gingerTea', 'gingerTea'] },
    // 茶阵二
    { kind: 'worker', atMs: 80000, order: ['gingerTea'] },
    { kind: 'porter', atMs: 86000, order: ['gingerTea', 'gingerTea'] },
    { kind: 'grandma', atMs: 92000, order: ['gingerTea'] },
    { kind: 'worker', atMs: 98000, order: ['smokedBean'] },
    { kind: 'porter', atMs: 104000, order: ['gingerTea', 'gingerTea'] },
    // 糕阵二
    { kind: 'worker', atMs: 120000, order: ['dingsheng'] },
    { kind: 'student', atMs: 126000, order: ['dingsheng', 'lotusHoney'] },
    { kind: 'grandma', atMs: 132000, order: ['dingsheng'] },
    { kind: 'painter', atMs: 138000, order: ['dingsheng', 'lotus'], then: ['smokedBean'] },
    { kind: 'grandma', atMs: 144000, order: ['red'] },
    // 最后一位：船伯自己走上岸
    { kind: 'boatman', atMs: 150000, order: ['gingerTea'], staysCalm: true },
  ],
};

/** 试玩版的第几版，写在画面右上角（和正式游戏的版本号分开，看得出打开的是新的还是旧的）。每更新一次试玩版就加 1 */
export const TRIAL_ROUND = 4;

export const TRIAL_DAYS: Record<number, DayPlan> = { [PRACTICE.day]: PRACTICE, [BUSY.day]: BUSY };

/** 开门前的目标单、左上角的纸牌上写的名字（不写「第 7 天」，免得以为前面还有六天） */
export const TRIAL_LABELS: Record<number, { short: string; title: string }> = {
  [PRACTICE.day]: { short: '练手', title: '桥洞里来船' },
  // 设计稿里这一天叫「满河船灯」（日落到点灯）；试玩的临时图是白天、没有灯，先换个对得上的名字
  [BUSY.day]: { short: '热闹', title: '船来船往' },
};
