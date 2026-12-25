// 茶亭小铺里新上架的东西（docs/rules.md 12.11）：四样升级、三样装修，都只在第二章的河边茶亭里有用。
// 从老店带过来的四样（瓜子小碟、长嘴铜壶、旺火、双层蒸笼）还在 src/data/shop.ts，那边写着 chapters: [1, 2]。
//
// 在哪一章有用，看每一样的 chapters（第几章；不写就是只在第一章的老店）：
//   [1, 2] 两边都用得上　[2] 只在茶亭　不写 = 留在老店陪外婆（留声机、宫灯、山水画、画眉）
// 小铺列哪几样、开门时算哪几样、装修小费数几件，都从这一项来（src/game/shop.ts 的 shopList）。以后第三章能带过去的，加一个 3 就行。
//
// 价钱照机器人每一天大概赚多少定，一共 6000 文：手快的打完第 7 天能全买，最后一天样样用得上；
// 一般手速八天打完差不多刚好买齐；手慢的再重玩三遍左右。前五天每天打烊都有新东西上架，多半买不全，要挑。
// 改了价钱、效果，要同时改 docs/rules.md 12.11 和 CHANGELOG。
import { DECOR_TIP, SHOP, type ShopItem } from '../shop.ts';

/** afterDay 写内部编号（6 是第 1 天）；画面上写「过了第几天上架」时要用 chapterDay() 换成章内的数 */
export const PAVILION_SHOP: ShopItem[] = [
  // ---------- 升级 ----------
  { id: 'charcoal', kind: 'upgrade', name: '好炭', desc: '姜枣茶煮得快：\n9 秒变 6 秒', price: 400, afterDay: 6, icon: 'good_charcoal', chapters: [2] },
  // 船多等 8 秒；靠岸以后头 5 秒装满，也照赶早的给 40 文（平常要靠岸前装满）。
  // 原来第二行写「刚靠岸也算早」，Fumi 说看不懂（2026-12-25）：两样好处合起来就是赏钱更好拿
  { id: 'bench', kind: 'upgrade', name: '埠头长凳', desc: '船多等 8 秒，\n赏钱更好拿', price: 600, afterDay: 7, icon: 'dock_bench', chapters: [2] },
  { id: 'cover', kind: 'upgrade', name: '棉罩子', desc: '出餐台上的\n凉得慢一倍', price: 500, afterDay: 8, icon: 'warm_cover', chapters: [2] },
  { id: 'helper', kind: 'upgrade', name: '阿舟看火', desc: '蒸笼陶壶空了，\n他来自动续上', price: 1800, afterDay: 9, icon: 'azhou_fire', chapters: [2] },
  // ---------- 装修（茶亭里摆出来的每一件，让每位付钱的客人多给 1 文小费；买船上茶点的船家不加） ----------
  { id: 'curtain', kind: 'decor', name: '蓝花布帘', desc: '檐下挂一排\n蓝印花布短帘', price: 500, afterDay: 6, icon: 'valance', chapters: [2] },
  { id: 'urn', kind: 'decor', name: '芦花陶瓮', desc: '粗陶瓮里\n插一大把芦花', price: 900, afterDay: 7, icon: 'reed_urn', chapters: [2] },
  // 大雾那天打完才上架：雾里认了一天船灯，正好挂灯；手快的赶得上第 8 天傍晚亮起来
  { id: 'windlamps', kind: 'decor', name: '一串风灯', desc: '檐下挂一串，\n天黑了会亮', price: 1300, afterDay: 10, icon: 'wind_lamp', chapters: [2] },
];

/** 从老店带过来的四样 */
export const CARRIED: readonly string[] = SHOP.filter((it) => it.chapters?.includes(2)).map((it) => it.id);

/** 留在老店陪外婆的：在茶亭里不算，茶亭的小铺里也不列 */
export const STAYS_IN_OLD_SHOP: readonly string[] = SHOP.filter((it) => !it.chapters?.includes(2)).map((it) => it.id);

/** 茶亭小铺里的一句话。三页最下面都放：留声机是升级，只放在装修页的话，找留声机的人看不到 */
export const OLD_SHOP_NOTE = '留声机、宫灯、山水画、画眉留在老店，陪着外婆';

/** 第一次打开茶亭的小铺时说一次；seen 是存档里记「看过了」的名字 */
export const SHOP2_INTRO = { seen: 'shop2-intro', say: '河边用的东西上架了！老店带来的四样，在这儿也能用' };

/** 茶亭小铺里别的字（老店的写在 shopPanel.ts 里） */
export const PAVILION_SHOP_WORDS = {
  /** 三页上面的说明；升级、老四样用同一句，和老店的也一样 */
  upgradeTab: '买下以后一直都在，用得上的日子里自己就用上了',
  /** 老四样那一页，没带来的时候（只有试玩版会这样） */
  oldHow: '关上小铺，点地图顶上的「四样升级」，就能带上',
  decorTab: `茶亭里每摆一件，每位付钱的客人多给 ${DECOR_TIP} 文小费`,
  /** 装修买过、摆着的时候写什么（老店的写「✓ 摆在店里」） */
  decorOn: '✓ 摆在茶亭',
  /** 「阿舟看火」买过以后和装修一样能开能关：现在是什么样、按钮上写什么 */
  helperOn: '✓ 他在看火',
  helperOff: '今天歇着',
  helperStop: '让他歇着',
  helperStart: '请他看火',
  /** 老四样还买不了：只有试玩版碰得到（没有第一章的成绩），写「过了第几天上架」会把内部编号漏出来 */
  oldLocked: '这次没带来',
  /** 试玩版顶上的开关（setTrialOwned）：现在是带着还是没带 */
  trialWith: '四样升级：带上',
  trialWithout: '四样升级：不带',
};
