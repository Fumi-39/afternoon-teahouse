// 菜单和客人的设定（数值见 docs/rules.md 第 2、4 节；改了要同时改那份说明和 CHANGELOG）
import type { Catalog } from '../game/rules/types.ts';

export const CATALOG: Catalog = {
  items: {
    green: { name: '绿茶', price: 10 },
    red: { name: '红茶', price: 12 },
    chrysanthemum: { name: '菊花茶', price: 12 },
    xiaolongbao: { name: '小笼包', price: 16 },
    osmanthus: { name: '桂花糕', price: 14 },
    osmanthusHoney: { name: '桂花糕·淋蜜', price: 18 },
  },
  kinds: {
    grandma: { name: '街坊奶奶', patienceMs: 75000, tipPerCup: 1, walkBaseMs: 3200 },
    worker: { name: '上班小哥', patienceMs: 50000, tipPerCup: 2, walkBaseMs: 1800 },
  },
};
