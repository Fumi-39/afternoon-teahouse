// 每一天都打得完（小克 2026-12-18）：用机器人试玩（robot.ts）按「重玩」的样子玩每一天，
// 一般的手速要能拿到两颗星、上齐所有人；很慢的人开轻松模式也要上齐所有人，而且靠自己挣到的钱就够一颗星
// （轻松模式的结算最少给一颗星，这里不靠这个；docs/rules.md 第 2 节「不惩罚」、8.2）。
// 还有：每一天用到的图都在（缺了图，画面上会是 Phaser 的绿框）。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { DAYS, DAY_TITLES } from '../../src/data/days.ts';
import { CATALOG } from '../../src/data/catalog.ts';
import { itemTexture, steamerTexture, teaTexture } from '../../src/game/textureNames.ts';
import { DAY_LINES, HINTS, LINES, STORY, TUTORIAL } from '../../src/data/lines.ts';
import { perfectTotal, playDay, replayPlan } from './robot.ts';

const TEAS = ['green', 'red', 'chrysanthemum'];
/** 柜台上三个茶罐（CounterView 的 CANISTER_TEX），每天都摆 */
const CANISTERS = ['canister_green', 'canister_red', 'canister_chrys'];
/** 客人站着、坐着时用到的样子（CustomerView.update 里的 pose；开心时一定是坐着的，所以站着的没有 happy） */
const STAND_POSES = ['walk', 'wait', 'impatient', 'angry'];
const SIT_POSES = ['wait', 'impatient', 'happy'];
const artPath = (name: string) => new URL(`../../src/assets/day/${name}.webp`, import.meta.url);

for (const plan of Object.values(DAYS)) {
  test(`第 ${plan.day} 天：高手（0.6 秒一下）能拿满分`, () => {
    const run = playDay(replayPlan(plan), { tapMs: 600, presteam: true });
    assert.ok(run.finished);
    assert.equal(run.result.total, perfectTotal(plan, CATALOG));
    assert.equal(run.result.stars, 3);
  });

  test(`第 ${plan.day} 天：一般手速（1.2 秒一下）上齐所有人、至少两颗星`, () => {
    const run = playDay(replayPlan(plan), { tapMs: 1200 });
    assert.ok(run.finished);
    assert.equal(run.result.servedCount, plan.customers.length);
    assert.equal(run.result.angryCount, 0);
    assert.ok(run.result.stars >= 2, `只拿到 ${run.result.stars} 颗星（${run.result.total} 文）`);
  });

  test(`第 ${plan.day} 天：很慢（6 秒一下）开轻松模式也上齐所有人，挣到的钱够一颗星`, () => {
    const run = playDay(replayPlan(plan), { tapMs: 6000, relaxed: true });
    assert.ok(run.finished, `到了最长时间还没打完（${run.ms} 毫秒）`);
    assert.equal(run.result.servedCount, plan.customers.length);
    assert.equal(run.result.angryCount, 0);
    assert.ok(run.result.total >= plan.targets[0], `只挣了 ${run.result.total} 文，不到一颗星的 ${plan.targets[0]} 文`);
  });

  test(`第 ${plan.day} 天：有开门前的小对话，每句不超过 24 个字`, () => {
    const story = STORY[plan.day];
    assert.ok(story && story.length >= 2 && story.length <= 4);
    for (const line of story) assert.ok([...line.text].length <= 24, `「${line.text}」超过 24 个字`);
  });

  // 地图上的日卡、开门的牌子、结算单上的「下一天」都用这个名字（缺了会写成「第 5 天「」」；v0.4.0 复查时加）
  test(`第 ${plan.day} 天：有名字`, () => {
    assert.ok(DAY_TITLES[plan.day], `第 ${plan.day} 天没有名字`);
  });

  test(`第 ${plan.day} 天：三档目标一档比一档高，三星不超过满分`, () => {
    const [a, b, c] = plan.targets;
    assert.ok(a < b && b < c);
    assert.ok(c <= perfectTotal(plan, CATALOG));
  });

  // 下面三条是 v0.4.6 提高目标时加的（docs/rules.md 8.6）：守住一星和三星的意思。
  // 两星（不买东西、2 秒一下照常玩也够）没有单独守：2 秒一下只比两星线多 7～16 文，机器人的数一跳就挂；
  // 上面「1.2 秒至少两星」那条守着下限
  test(`第 ${plan.day} 天：三星离满分至少 45 文（不买东西也容得下断一次连击）`, () => {
    const gap = perfectTotal(plan, CATALOG) - plan.targets[2];
    assert.ok(gap >= 45, `三星 ${plan.targets[2]} 离满分只有 ${gap} 文`);
    // 第 2 天起也不能太松：现在离满分 50～53 文，「嫌难每天降 30 文左右」以后是 80～83 文；
    // v0.4.5 以前的老目标离满分 110～163 文，会挂在这里（Fumi 2026-12-21：蒸笼里不凉以后太容易了）
    if (plan.day >= 2) assert.ok(gap <= 90, `三星 ${plan.targets[2]} 离满分有 ${gap} 文，太容易了`);
  });

  // 机器人的收入在 3 秒附近上下跳几十文（第 5 天照常玩 2.65 秒 290、3 秒 361），只量一档守不住，取几档里最低的
  test(`第 ${plan.day} 天：普通模式、很慢（2～3 秒一下）也拿得到一星`, () => {
    for (const tapMs of [2000, 2250, 2500, 2750, 3000]) {
      const run = playDay(replayPlan(plan), { tapMs });
      assert.ok(run.finished);
      assert.ok(run.result.stars >= 1, `${tapMs} 毫秒一下只挣了 ${run.result.total} 文，不到一星的 ${plan.targets[0]} 文`);
    }
  });

  // 第 1 天是教学那天，一般手速照样三星；第 2 天起三星要手快或者会安排（Fumi 2026-12-21：蒸笼里不凉以后太容易了）
  if (plan.day >= 2) {
    test(`第 ${plan.day} 天：一般手速（1.2 秒一下）照常玩、不买东西拿不到三星`, () => {
      const run = playDay(replayPlan(plan), { tapMs: 1200 });
      assert.ok(run.result.stars < 3, `${run.result.total} 文就拿到三星（三星 ${plan.targets[2]} 文）`);
    });
  }

  test(`第 ${plan.day} 天：用到的图都在（茶罐、茶和点心、泥炉和蒸笼、每种客人的每个样子）`, () => {
    const names = new Set<string>(CANISTERS);
    // 三个茶罐每天都摆着、哪种茶都能泡（不管今天有没有人点），所以三种茶的「放了茶叶」「泡好了」都要有
    for (const tea of TEAS) {
      names.add(teaTexture(tea, false));
      names.add(teaTexture(tea, true));
    }
    for (const c of plan.customers) {
      for (const item of c.order) {
        names.add(itemTexture(item));
        if (TEAS.includes(item)) names.add(teaTexture(item, false));
      }
      // 客人的样子（CustomerView：走路、站着的四种、坐着的三种）
      for (const pose of STAND_POSES) names.add(`${c.kind}_${pose}`);
      for (const pose of SIT_POSES) names.add(`${c.kind}_sit_${pose}`);
    }
    // 泥炉和盖在蒸笼上的锅前沿（stove_front，tools/day1_art.py 从泥炉的图里切出来的）
    if ((plan.steamers ?? []).length > 0) {
      names.add('stove');
      names.add('stove_front');
    }
    for (const s of plan.steamers ?? []) {
      names.add(steamerTexture(s.item, false));
      names.add(steamerTexture(s.item, true));
      names.add(itemTexture(s.item));
    }
    // 蜜罐（第 3 天起）和淋了蜜的桂花糕
    if (plan.honey) {
      names.add('honey_pot');
      names.add(itemTexture('osmanthusHoney'));
    }
    const missingArt = [...names].filter((n) => !existsSync(artPath(n)));
    assert.deepEqual(missingArt, []);
  });
}

test('提示条里的每一行不超过 21 个字（妈妈的手机上一行放得下）', () => {
  for (const msg of [...Object.values(HINTS), ...Object.values(TUTORIAL)]) {
    for (const line of msg.split('\n')) assert.ok([...line].length <= 21, `「${line}」超过 21 个字`);
  }
});

// 客人头上气泡里说的话（v0.4.0 复查后加：第 5 天的小哥换了一套 DAY_LINES，以前也没有测试管着）
test('客人气泡里说的话每句不超过 12 个字，每种情况都有话；某一天换的那一套只写有的天', () => {
  const sets = [LINES, ...Object.values(DAY_LINES)];
  for (const byKind of sets) {
    for (const bySituation of Object.values(byKind ?? {})) {
      for (const list of Object.values(bySituation ?? {})) {
        assert.ok(list && list.length >= 2, '一种情况至少两句（连着两次不重复）');
        for (const s of list!) assert.ok([...s].length <= 12 && s.length > 0, `「${s}」超过 12 个字`);
      }
    }
  }
  for (const day of Object.keys(DAY_LINES)) assert.ok(DAYS[Number(day)], `DAY_LINES 里写了第 ${day} 天，可没有这一天`);
});