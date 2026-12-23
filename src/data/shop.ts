// 小铺里卖的东西（docs/rules.md 第 10 节）：升级让营业顺手一点，装修让店里好看、客人多给一点小费。
// 价钱按「机器人试玩」每一天大概能赚多少定（tools/botplay.ts）：手快的一章打完（约 2410 文）差不多能全买，
// 一般手速（约 2040 文）再重玩一两天；第 5 天以前要挑着买。
// 改了价钱、效果，要同时改 docs/rules.md 第 10 节和 CHANGELOG。

export type ShopKind = 'upgrade' | 'decor';

export interface ShopItem {
  /** 编号：存进存档（SaveData.owned / off），定了就不要改 */
  id: string;
  kind: ShopKind;
  name: string;
  /** 小铺里的一句说明：两行，用 \n 断开（每行 ≤ 8 个字，最窄的屏幕上卡片也放得下） */
  desc: string;
  /** 价钱（文） */
  price: number;
  /** 这一天拿到过星星以后才上架（第 1 天打完就有的写 1） */
  afterDay: number;
  /** 小铺里的图（贴图名）；没有单独的图的写 null，由小铺画面自己拼（旺火、双层蒸笼） */
  icon: string | null;
  /** 在哪几章有用（第几章）；不写就是只在第一章的老店。带到第二章茶亭去的写 [1, 2]（docs/rules.md 12.11） */
  chapters?: readonly number[];
}

export const SHOP: ShopItem[] = [
  // ---------- 升级 ----------
  { id: 'dish', kind: 'upgrade', name: '瓜子小碟', desc: '客人更有耐心，\n能多等一会儿', price: 160, afterDay: 1, icon: 'shop_dish', chapters: [1, 2] },
  { id: 'kettle', kind: 'upgrade', name: '长嘴铜壶', desc: '泡茶快一些：\n3 秒变 2 秒', price: 220, afterDay: 1, icon: 'kettle_brass', chapters: [1, 2] },
  { id: 'fire', kind: 'upgrade', name: '旺火', desc: '蒸的时间\n少四分之一', price: 300, afterDay: 2, icon: null, chapters: [1, 2] },
  { id: 'layers', kind: 'upgrade', name: '双层蒸笼', desc: '蒸着再点一下\n多放一笼', price: 420, afterDay: 2, icon: null, chapters: [1, 2] },
  { id: 'phono', kind: 'upgrade', name: '留声机', desc: '门口排队的\n客人不着急', price: 360, afterDay: 3, icon: 'gramophone' },
  // ---------- 装修（摆出来的每一件，让每位付钱的客人多给 1 文小费） ----------
  { id: 'lanterns', kind: 'decor', name: '宫灯一对', desc: '换下素面灯笼，\n挂上宫灯', price: 150, afterDay: 1, icon: 'palace_lantern' },
  { id: 'scroll', kind: 'decor', name: '山水画', desc: '正中白墙上\n挂一幅山水', price: 240, afterDay: 2, icon: 'landscape_scroll' },
  { id: 'bird', kind: 'decor', name: '画眉鸟笼', desc: '门口屋檐下\n挂一只画眉', price: 300, afterDay: 3, icon: 'bird_cage' },
];

/** 按编号找 */
export function shopItem(id: string): ShopItem | undefined {
  return SHOP.find((it) => it.id === id);
}

/** 摆出来的每一件装修，每位付钱的客人多给几文小费 */
export const DECOR_TIP = 1;
