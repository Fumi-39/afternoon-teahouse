// 天和天之间：哪一天开着（docs/rules.md 第 7 节）
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { latestOpenDay } from '../../src/game/progress.ts';
import type { DayRecord } from '../../src/systems/save/types.ts';

const rec = (bestStars: DayRecord['bestStars']): DayRecord => ({ bestStars, bestTotal: 0, plays: 1 });

test('还没玩过：从第 1 天开始', () => {
  assert.equal(latestOpenDay({}, 2), 1);
});

test('第 1 天没拿到星：还是第 1 天', () => {
  assert.equal(latestOpenDay({ '1': rec(0) }, 2), 1);
});

test('第 1 天拿到一颗星：第 2 天开了', () => {
  assert.equal(latestOpenDay({ '1': rec(1) }, 2), 2);
});

test('最后一天打完了也停在最后一天（后面的还没做好）', () => {
  assert.equal(latestOpenDay({ '1': rec(3), '2': rec(3) }, 2), 2);
});

test('只做好了一天：一直是第 1 天', () => {
  assert.equal(latestOpenDay({ '1': rec(3) }, 1), 1);
});

test('中间一天没拿到星：停在那一天', () => {
  assert.equal(latestOpenDay({ '1': rec(2), '2': rec(0), '3': rec(3) }, 5), 2);
});
