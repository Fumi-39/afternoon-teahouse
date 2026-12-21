// 每一天的设定（docs/rules.md 第 8 节）。第 1 天：只有茶，教上菜。
import type { DayPlan } from '../game/rules/types.ts';

export const DAY1: DayPlan = {
  day: 1,
  targets: [80, 140, 190],
  seats: 3,
  seatPreference: [1, 0, 2],
  seatDepth: [1, 0.75, 0.5],
  brewSpots: 2,
  serveSlots: 3,
  brewMs: 3000,
  customers: [
    { kind: 'grandma', atMs: 0, order: ['green'], tutorial: true },
    { kind: 'worker', atMs: 4000, order: ['green'] },
    { kind: 'grandma', atMs: 12000, order: ['chrysanthemum'] },
    { kind: 'worker', atMs: 22000, order: ['red'] },
    { kind: 'grandma', atMs: 40000, order: ['green'] },
    { kind: 'worker', atMs: 48000, order: ['red'] },
    { kind: 'worker', atMs: 62000, order: ['green'] },
    { kind: 'grandma', atMs: 70000, order: ['chrysanthemum'] },
    { kind: 'worker', atMs: 84000, order: ['chrysanthemum'] },
    { kind: 'grandma', atMs: 92000, order: ['red'] },
  ],
};

// 第 2 天「蒸笼冒热气」：加小笼包（一只蒸笼）和门口排队，做好的东西放久了会凉；客人分三阵来，一般手速下中间那阵会有人在门口等（docs/rules.md 8.2）。
// 第一位要小笼包的奶奶是教学客人（第一次玩时耐心不掉）。目标按机器人试玩定（tools/botplay.ts，docs/rules.md 8.2）。
// 第 2～5 天的目标 v0.4.6 提高了（docs/rules.md 8.6）：一星约满分的四成（第 5 天低一点）；两星是不买东西、每 2 秒点一下照常玩也够；
// 三星约满分少 50 文（不买东西断一次一定还是三星，断两次多半掉到两星）
export const DAY2: DayPlan = {
  day: 2,
  targets: [200, 315, 455],
  seats: 3,
  seatPreference: [1, 0, 2],
  seatDepth: [1, 0.75, 0.5],
  brewSpots: 2,
  serveSlots: 3,
  brewMs: 3000,
  steamers: [{ item: 'xiaolongbao', cookMs: 6000 }],
  queueSpots: 1,
  // 茶泡好、点心放到出餐台 15 秒后凉（docs/rules.md 3.8；2026-12-19 Fumi 试玩后加的：不能靠提前做好一大堆来过关）
  coolMs: 15000,
  customers: [
    // 第一阵：街坊来吃早点
    { kind: 'grandma', atMs: 0, order: ['xiaolongbao'], tutorial: true },
    { kind: 'worker', atMs: 4000, order: ['green'] },
    { kind: 'grandma', atMs: 9000, order: ['red'] },
    { kind: 'worker', atMs: 14000, order: ['xiaolongbao'] },
    { kind: 'grandma', atMs: 18000, order: ['chrysanthemum'] },
    // 第二阵：上班的人一下子来了好几位
    { kind: 'worker', atMs: 24000, order: ['xiaolongbao'] },
    { kind: 'worker', atMs: 27000, order: ['red'] },
    { kind: 'grandma', atMs: 30000, order: ['xiaolongbao'] },
    { kind: 'worker', atMs: 33000, order: ['green'] },
    { kind: 'worker', atMs: 36000, order: ['xiaolongbao'] },
    { kind: 'grandma', atMs: 39000, order: ['chrysanthemum'] },
    // 第三阵
    { kind: 'worker', atMs: 55000, order: ['red'] },
    { kind: 'grandma', atMs: 58000, order: ['xiaolongbao'] },
    { kind: 'worker', atMs: 61000, order: ['green'] },
    { kind: 'worker', atMs: 64000, order: ['xiaolongbao'] },
    { kind: 'grandma', atMs: 70000, order: ['red'] },
    { kind: 'worker', atMs: 76000, order: ['xiaolongbao'] },
  ],
};

// 第 3 天「桂花蜜飘香」：加桂花糕（第二只蒸笼，5 秒）和蜜罐（原味、淋蜜两种点单，docs/rules.md 3.7）；排队、变凉和第 2 天一样（docs/rules.md 8.3）。
// 第一位要淋蜜桂花糕的奶奶是教学客人。目标按机器人试玩定（tools/botplay.ts；v0.4.6 起的目标见 docs/rules.md 8.6）
export const DAY3: DayPlan = {
  day: 3,
  targets: [235, 365, 535],
  seats: 3,
  seatPreference: [1, 0, 2],
  seatDepth: [1, 0.75, 0.5],
  brewSpots: 2,
  serveSlots: 3,
  brewMs: 3000,
  steamers: [
    { item: 'xiaolongbao', cookMs: 6000 },
    { item: 'osmanthus', cookMs: 5000 },
  ],
  honey: true,
  queueSpots: 1,
  coolMs: 15000,
  customers: [
    // 第一阵：奶奶们来尝新做的桂花糕
    { kind: 'grandma', atMs: 0, order: ['osmanthusHoney'], tutorial: true },
    { kind: 'worker', atMs: 4000, order: ['green'] },
    { kind: 'grandma', atMs: 9000, order: ['xiaolongbao'] },
    { kind: 'worker', atMs: 14000, order: ['osmanthus'] },
    { kind: 'grandma', atMs: 18000, order: ['chrysanthemum'] },
    // 第二阵
    { kind: 'worker', atMs: 24000, order: ['red'] },
    { kind: 'worker', atMs: 27000, order: ['osmanthusHoney'] },
    { kind: 'grandma', atMs: 30000, order: ['xiaolongbao'] },
    { kind: 'worker', atMs: 33000, order: ['green'] },
    { kind: 'grandma', atMs: 36000, order: ['osmanthus'] },
    { kind: 'worker', atMs: 39000, order: ['xiaolongbao'] },
    { kind: 'grandma', atMs: 42000, order: ['osmanthusHoney'] },
    // 第三阵
    { kind: 'worker', atMs: 56000, order: ['red'] },
    { kind: 'grandma', atMs: 59000, order: ['osmanthusHoney'] },
    { kind: 'worker', atMs: 62000, order: ['xiaolongbao'] },
    { kind: 'worker', atMs: 65000, order: ['chrysanthemum'] },
    { kind: 'grandma', atMs: 70000, order: ['green'] },
    { kind: 'worker', atMs: 74000, order: ['osmanthusHoney'] },
    { kind: 'worker', atMs: 78000, order: ['xiaolongbao'] },
  ],
};

// 第 4 天「放学吃甜点」：来了学生妹妹，一次点两样（总有一样桂花糕）；工作台、排队、变凉和第 3 天一样（docs/rules.md 8.4）。
// 第一位学生妹妹是教学客人。目标按机器人试玩定（tools/botplay.ts；v0.4.6 起的目标见 docs/rules.md 8.6）
export const DAY4: DayPlan = {
  day: 4,
  targets: [245, 405, 560],
  seats: 3,
  seatPreference: [1, 0, 2],
  seatDepth: [1, 0.75, 0.5],
  brewSpots: 2,
  serveSlots: 3,
  brewMs: 3000,
  steamers: [
    { item: 'xiaolongbao', cookMs: 6000 },
    { item: 'osmanthus', cookMs: 5000 },
  ],
  honey: true,
  queueSpots: 1,
  coolMs: 15000,
  customers: [
    // 第一阵：学生妹妹第一次来
    { kind: 'student', atMs: 0, order: ['chrysanthemum', 'osmanthus'], tutorial: true },
    { kind: 'worker', atMs: 5000, order: ['green'] },
    { kind: 'grandma', atMs: 10000, order: ['xiaolongbao'] },
    { kind: 'worker', atMs: 15000, order: ['osmanthusHoney'] },
    { kind: 'grandma', atMs: 19000, order: ['red'] },
    // 第二阵
    { kind: 'student', atMs: 25000, order: ['red', 'osmanthusHoney'] },
    { kind: 'worker', atMs: 28000, order: ['xiaolongbao'] },
    { kind: 'grandma', atMs: 31000, order: ['chrysanthemum'] },
    { kind: 'student', atMs: 35000, order: ['xiaolongbao', 'osmanthus'] },
    { kind: 'worker', atMs: 39000, order: ['green'] },
    { kind: 'grandma', atMs: 43000, order: ['osmanthusHoney'] },
    // 第三阵
    { kind: 'student', atMs: 57000, order: ['green', 'osmanthusHoney'] },
    { kind: 'worker', atMs: 60000, order: ['red'] },
    { kind: 'grandma', atMs: 63000, order: ['xiaolongbao'] },
    { kind: 'student', atMs: 67000, order: ['chrysanthemum', 'osmanthusHoney'] },
    { kind: 'worker', atMs: 71000, order: ['chrysanthemum'] },
    { kind: 'student', atMs: 75000, order: ['red', 'osmanthus'] },
    { kind: 'worker', atMs: 79000, order: ['xiaolongbao'] },
  ],
};

// 第 5 天「庙会前夜」：上班小哥们下了班帮着搭庙会的台子，好些人一次点三样（一样茶 + 小笼包 + 一样桂花糕）；工作台、排队、变凉和第 4 天一样（docs/rules.md 8.5）。
// 分三阵来，一阵比一阵热闹（隔 6 秒 → 4 秒 → 3 秒），每一阵都是点三样的小哥打头。第一位小哥是教学客人。目标按机器人试玩定（tools/botplay.ts；v0.4.6 起的目标见 docs/rules.md 8.6）
export const DAY5: DayPlan = {
  day: 5,
  targets: [270, 495, 690],
  seats: 3,
  seatPreference: [1, 0, 2],
  seatDepth: [1, 0.75, 0.5],
  brewSpots: 2,
  serveSlots: 3,
  brewMs: 3000,
  steamers: [
    { item: 'xiaolongbao', cookMs: 6000 },
    { item: 'osmanthus', cookMs: 5000 },
  ],
  honey: true,
  queueSpots: 1,
  coolMs: 15000,
  customers: [
    // 第一阵：搭台子的小哥先来垫垫肚子，街坊陆续进门（隔 6 秒）
    { kind: 'worker', atMs: 0, order: ['chrysanthemum', 'xiaolongbao', 'osmanthus'], tutorial: true },
    { kind: 'worker', atMs: 6000, order: ['red'] },
    { kind: 'grandma', atMs: 12000, order: ['xiaolongbao'] },
    { kind: 'student', atMs: 18000, order: ['chrysanthemum', 'osmanthusHoney'] },
    { kind: 'grandma', atMs: 24000, order: ['red'] },
    // 第二阵（隔 4 秒）
    { kind: 'worker', atMs: 30000, order: ['green', 'xiaolongbao', 'osmanthusHoney'] },
    { kind: 'grandma', atMs: 34000, order: ['green'] },
    { kind: 'student', atMs: 38000, order: ['chrysanthemum', 'osmanthus'] },
    { kind: 'worker', atMs: 42000, order: ['xiaolongbao'] },
    { kind: 'grandma', atMs: 46000, order: ['chrysanthemum'] },
    { kind: 'worker', atMs: 50000, order: ['red'] },
    // 第三阵：台子搭好了，一大群人涌进来（隔 3 秒，三位点三样）
    { kind: 'worker', atMs: 60000, order: ['green', 'xiaolongbao', 'osmanthus'] },
    { kind: 'worker', atMs: 63000, order: ['red'] },
    { kind: 'worker', atMs: 66000, order: ['green', 'xiaolongbao', 'osmanthus'] },
    { kind: 'grandma', atMs: 69000, order: ['chrysanthemum'] },
    { kind: 'student', atMs: 72000, order: ['red', 'osmanthusHoney'] },
    { kind: 'worker', atMs: 75000, order: ['xiaolongbao'] },
    { kind: 'grandma', atMs: 78000, order: ['red'] },
    { kind: 'worker', atMs: 81000, order: ['green', 'xiaolongbao', 'osmanthusHoney'] },
  ],
};

export const DAYS: Record<number, DayPlan> = { 1: DAY1, 2: DAY2, 3: DAY3, 4: DAY4, 5: DAY5 };

/** 每一天的名字（开门前的目标单、结算单的「下一天」、地图上的日卡写） */
export const DAY_TITLES: Record<number, string> = { 1: '开张第一天', 2: '蒸笼冒热气', 3: '桂花蜜飘香', 4: '放学吃甜点', 5: '庙会前夜' };

/** 一共有几天（地图、「下一天」用） */
export const LAST_DAY = Math.max(...Object.keys(DAYS).map(Number));
