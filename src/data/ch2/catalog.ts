// 第二章「河边茶亭」的菜单和客人（docs/rules.md 12.1；改了要同时改那份说明）。
// 第一章的也在里面：老客人、红茶都接着用。第一章的 CATALOG 不动
import type { Catalog, CustomerKind, ItemId, ItemInfo, KindInfo } from '../../game/rules/types.ts';
import { CATALOG } from '../catalog.ts';

export const CH2_CATALOG = {
  items: {
    ...CATALOG.items,
    smokedBean: { name: '熏豆茶', price: 14 },
    gingerTea: { name: '姜枣茶', price: 16 },
    dingsheng: { name: '定胜糕', price: 16 },
    lotus: { name: '桂花糖藕', price: 16, neverCools: true },
    lotusHoney: { name: '桂花糖藕·淋蜜', price: 20, neverCools: true },
  } as Record<ItemId, ItemInfo>,
  kinds: {
    ...CATALOG.kinds,
    // 赶路的，最急；一次要两碗一样的，先给一碗能稳住他一下
    porter: { name: '挑担大叔', patienceMs: 40000, tipPerCup: 3, walkBaseMs: 1600 },
    // 坐着画画，等得起；喝完还要续一杯
    painter: { name: '画画姑娘', patienceMs: 70000, tipPerCup: 2, walkBaseMs: 2400 },
    boatman: { name: '船伯', patienceMs: 75000, tipPerCup: 1, walkBaseMs: 4200 },
  } as Record<CustomerKind, KindInfo>,
} satisfies Catalog;
