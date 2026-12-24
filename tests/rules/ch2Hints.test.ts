// 第二章茶亭里的提示和气泡里的话：
// - 第一次的提示怎么排队、什么时候说、什么时候收（src/scenes/day/hintQueue.ts，docs/rules.md 12.9）
// - 提示一行不超过 21 个字；老客人在茶亭里不说第一章店里的话；只在某一天说的话（CH2_DAY_LINES）
// - 大雾天船家喊的话（FOG_CALLS）、画画姑娘边吃边说的话（PAINTER_EAT）
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CH2_CATALOG } from '../../src/data/ch2/catalog.ts';
import { CH2_HINTS, LEARNED_BY, PAVILION_WORDS } from '../../src/data/ch2/hints.ts';
import { CH2_DAY_LINES, FOG_CALLS, PAINTER_EAT, fogCall } from '../../src/data/ch2/lines.ts';
import { PAVILION_DAYS } from '../../src/data/ch2/pavilionDays.ts';
import { TRIAL_DAYS } from '../../src/data/ch2/trialDays.ts';
import { DAYS } from '../../src/data/days.ts';
import { LINES, PAVILION_LINES, pickLine, type LineSituation } from '../../src/data/lines.ts';
import { DaySim } from '../../src/game/rules/daySim.ts';
import { effectivePlan } from '../../src/game/rules/upgrades.ts';
import { GAP_MS, HintQueue, READ_MS, learnedFrom, tableGuestsGone, tendGap, type HintJob } from '../../src/scenes/day/hintQueue.ts';
import type { CustomerKind, DayEvent, DayPlan, DayState, ItemId } from '../../src/game/rules/types.ts';
import { playCh2Day } from './ch2robot.ts';

/** 在茶亭里的每一天：练手、热闹、第 1～8 天（练手和第 2 天都是 7，所以摊成一串，不合成一张表） */
const PLANS = [...Object.values(TRIAL_DAYS), ...Object.values(PAVILION_DAYS)];

const FRAME = 50;
const SHOW = 3800;

/** 一个假的画面：记下几时说了哪一条、几时提前收了 */
function desk(seenBefore: string[] = []) {
  const seen = new Set(seenBefore);
  const log: string[] = [];
  let now = 0;
  const q = new HintQueue<HintJob>({
    seen: (id) => seen.has(id),
    remember: (id) => void seen.add(id),
    show: (job) => {
      log.push(`${now} 说 ${job.id}`);
      return SHOW;
    },
    hide: () => log.push(`${now} 收`),
  });
  return {
    seen,
    log,
    said: () => log.filter((l) => l.includes('说')).map((l) => l.split(' ')[2]),
    add: (job: HintJob) => q.add(job, now),
    learned: (id: string) => q.learned(id, now),
    showing: (id: string) => q.showing(id),
    run: (ms: number) => {
      for (let t = 0; t < ms; t += FRAME) {
        now += FRAME;
        q.pump(now, FRAME);
      }
    },
  };
}

test('一条一条说：先来先说，中间隔一会儿；看过的不再说', () => {
  const d = desk(['old']);
  d.add({ id: 'old' });
  d.add({ id: 'a' });
  d.add({ id: 'b' });
  d.run(10_000);
  assert.deepEqual(d.log, [`${FRAME} 说 a`, `${FRAME + SHOW + GAP_MS} 说 b`]);
  assert.deepEqual([...d.seen], ['old', 'a', 'b']);
  d.add({ id: 'a' });
  d.run(5000);
  assert.deepEqual(d.said(), ['a', 'b']);
});

test('排着队时玩家已经做过了：不说了，记成看过', () => {
  const d = desk();
  d.add({ id: 'a' });
  d.add({ id: 'pot', still: () => true });
  d.run(1000);
  d.learned('pot');
  d.run(10_000);
  assert.deepEqual(d.said(), ['a']);
  assert.ok(d.seen.has('pot'));
});

test('还没排队就做过了：以后也不教', () => {
  const d = desk();
  d.learned('pot');
  d.add({ id: 'pot', still: () => true });
  d.run(5000);
  assert.deepEqual(d.log, []);
});

test('正说着时照着做了：马上收，记成看过，后面那条隔一会儿就接上（不等原来的 3.8 秒）', () => {
  const d = desk();
  d.add({ id: 'pot' });
  d.add({ id: 'next' });
  d.run(500);
  d.learned('pot');
  d.run(1000);
  assert.deepEqual(d.log, [`${FRAME} 说 pot`, '500 收', `${500 + GAP_MS} 说 next`]);
  assert.ok(d.seen.has('pot'));
});

test('轮到以前情况已经过去了：丢掉，不记成看过，下次碰到再说', () => {
  const d = desk();
  let ready = true;
  const still = () => ready;
  d.add({ id: 'a' });
  d.add({ id: 'cup', still });
  d.run(1000);
  ready = false;
  d.run(6000);
  // 又变回来也不算：那是另一回事了，要再碰到一次才排队
  ready = true;
  d.run(6000);
  assert.deepEqual(d.said(), ['a']);
  assert.ok(!d.seen.has('cup'));
  d.add({ id: 'cup', still });
  d.run(1000);
  assert.deepEqual(d.said(), ['a', 'cup']);
});

test('正说着时情况过去了：提前收。看清了的算看过，刚露面就过去的不算', () => {
  for (const [at, known] of [[READ_MS + 200, true], [READ_MS - 500, false]] as const) {
    const d = desk();
    let on = true;
    d.add({ id: 'queue', still: () => on });
    d.run(at);
    assert.ok(d.showing('queue'));
    on = false;
    d.run(FRAME);
    assert.ok(!d.showing('queue'));
    assert.deepEqual(d.log, [`${FRAME} 说 queue`, `${at + FRAME} 收`]);
    assert.equal(d.seen.has('queue'), known);
  }
});

test('解释「刚才点错了」的：排太久就作废，不记成看过', () => {
  const d = desk();
  d.add({ id: 'a' });
  d.run(1000);
  d.add({ id: 'wrong', ttl: 2000 });
  d.run(10_000);
  assert.deepEqual(d.said(), ['a']);
  assert.ok(!d.seen.has('wrong'));
  d.add({ id: 'wrong', ttl: 2000 });
  d.run(1000);
  assert.deepEqual(d.said(), ['a', 'wrong']);
});

test('急的插到前面，什么时候说都行的排最后；正说着的不会被挤掉', () => {
  const d = desk();
  d.add({ id: 'a' });
  d.run(500);
  d.add({ id: 'anytime', rank: 2 });
  d.add({ id: 'b' });
  d.add({ id: 'boat', rank: 0 });
  d.add({ id: 'boat2', rank: 0 });
  d.run(30_000);
  assert.deepEqual(d.said(), ['a', 'boat', 'boat2', 'b', 'anytime']);
  assert.ok(!d.log.some((l) => l.includes('收')));
});

test('同一条为两位客人各排了一次：第一位的过去了，还能为第二位说；说过一次就都不说了', () => {
  const d = desk();
  let first = true;
  d.add({ id: 'a' });
  d.add({ id: 'two', still: () => first });
  d.add({ id: 'two', still: () => true });
  d.add({ id: 'two', still: () => true });
  d.run(1000);
  first = false;
  d.run(20_000);
  assert.deepEqual(d.said(), ['a', 'two']);
});

test('「学会了」的表里写的每一条，都真的有这么一条提示', () => {
  const words = { ...PAVILION_WORDS, ...CH2_HINTS } as Record<string, string>;
  const other = ['hint-steam-dingsheng', 'hint-place', 'ch2-potHeld'];
  for (const id of Object.values(LEARNED_BY).flat()) {
    assert.ok(other.includes(id!) || words[id!.replace(/^(hint|ch2)-/, '')], `没有 ${id} 这一条`);
  }
  // 教蒸点心的那一条按点心编号：茶亭里只蒸定胜糕
  for (const plan of PLANS) for (const s of plan.steamers ?? []) assert.ok(LEARNED_BY.steamStart!.includes(`hint-steam-${s.item}`));
});

test('茶亭里的提示一行，不超过 21 个字', () => {
  for (const msg of [...Object.values(CH2_HINTS), ...Object.values(PAVILION_WORDS)]) assert.ok([...msg].length <= 21 && !msg.includes('\n'), `「${msg}」太长`);
});

test('第 1～4 天新加的提示都有：慢慢装、船什么时候开走、两份一样的、糖藕不会凉', () => {
  for (const key of ['boatWaits', 'boatDock', 'twoSame', 'lotusKeep'] as const) assert.ok(CH2_HINTS[key]);
  // 第 1 天快打烊才来船，前面出餐台满了的那句不提船
  assert.doesNotMatch(PAVILION_WORDS.counterFull, /船/);
  // 茶亭里只蒸定胜糕，那一句直接叫名字
  assert.match(PAVILION_WORDS.steamFirst, /定胜糕/);
  for (const plan of PLANS) assert.deepEqual(plan.steamers?.map((s) => s.item), ['dingsheng']);
});

test('后四天新加的提示都有；算不算会了要看是哪一趟船、哪位客人，不能写进「学会了」的表，免得前四天就记成看过', () => {
  const fresh = ['fogCard', 'fogShown', 'moreNow', 'tendOn', 'tendAway', 'boatman'] as const;
  const table = Object.values(LEARNED_BY).flat();
  for (const key of fresh) {
    assert.ok(CH2_HINTS[key]);
    assert.ok(!table.includes(`ch2-${key}`), key);
  }
  // 装船不成的 foggy 说这一句
  assert.match(CH2_HINTS.fogNotYet, /还没听清/);
  // 第 8 天船伯还没到，不能说客人都走了
  assert.doesNotMatch(CH2_HINTS.lastCallBoatman, /客人/);
});

/** 机器人把这一天玩完，一路上算学会了哪几条 */
function learnedOn(plan: DayPlan): Set<string> {
  const run = playCh2Day(plan, { tapMs: 900, style: 'sharp' });
  assert.ok(run.finished);
  return new Set(run.events.flatMap((e) => learnedFrom(e, plan, { cold: false, azhouAway: () => false })));
}

test('打一整天下来算学会的：后四天的几条只在讲得着的那一天才算，前四天一条都不会提前记成看过', () => {
  const fresh = ['ch2-fogCard', 'ch2-fogShown', 'ch2-moreNow', 'ch2-tendAway', 'ch2-boatman'];
  const got = Object.values(PAVILION_DAYS).map((plan) => {
    const all = learnedOn(plan);
    return [plan.day, fresh.filter((id) => all.has(id))];
  });
  assert.deepEqual(got, [
    [6, []], [7, []], [8, []], [9, []],
    [10, ['ch2-fogCard', 'ch2-fogShown']],
    [11, ['ch2-moreNow']],
    [12, ['ch2-moreNow']],
    [13, ['ch2-moreNow', 'ch2-boatman']],
  ]);
});

test('阿舟续上的不算玩家学会；他去了埠头，玩家自己点了炉子，才算会「先自己点」', () => {
  const plan = PAVILION_DAYS[7];
  const at = (away: boolean) => ({ cold: false, azhouAway: () => away });
  const starts: DayEvent[] = [{ type: 'steamStart', steamer: 0, item: 'dingsheng' }, { type: 'potStart', item: 'gingerTea' }];
  for (const e of starts) {
    assert.deepEqual(learnedFrom({ ...e, auto: true } as DayEvent, plan, at(true)), []);
    // 自己点了炉子，「要蒸、要煮」那两条照旧算会
    assert.deepEqual(learnedFrom(e, plan, at(false)), LEARNED_BY[e.type]);
    assert.deepEqual(learnedFrom(e, plan, at(true)), [...LEARNED_BY[e.type]!, 'ch2-tendAway']);
  }
});

test('倒掉凉了的才算会倒；船伯那两碗一样的，不会当成教过「点了两样」', () => {
  const plan = PAVILION_DAYS[13];
  const learned = (e: DayEvent, cold = false) => learnedFrom(e, plan, { cold, azhouAway: () => false });
  const thrown = { type: 'discarded', from: { at: 'serve', index: 0 }, item: 'red' } as DayEvent;
  assert.deepEqual([learned(thrown, true), learned(thrown)], [['hint-cooled'], []]);
  assert.deepEqual(learned({ type: 'paid', id: plan.customers.length } as DayEvent), ['ch2-twoSame']);
});

test('「船还等一会儿」什么时候说：每一刻都和规则里船用的那一条一样，第 8 天船伯没到、坐着都不算', () => {
  for (const base of Object.values(PAVILION_DAYS)) {
    // 没人招待，客人一个个等不及走掉（教学的那位不会走，这里当成平常的客人）
    const plan = { ...base, customers: base.customers.map((c) => ({ ...c, tutorial: false })) };
    const sim = new DaySim(plan, { relaxed: false, catalog: CH2_CATALOG });
    const rule = sim as unknown as { tableGuestsGone: boolean };
    let gone = 0;
    for (let ms = 0; ms < 600_000 && !sim.finished; ms += 100) {
      sim.tick(100);
      const mine = tableGuestsGone(plan, sim.state);
      assert.equal(mine, rule.tableGuestsGone, `内部编号 ${plan.day}，${ms} 毫秒`);
      if (mine) gone++;
    }
    assert.ok(gone > 0, `内部编号 ${plan.day} 一直没走光，等于没查`);
  }
});

test('看火的「他去送篮子了」：他在埠头、炉子空着、还有人要才说；在炉子边、去接爷爷、没买都不说', () => {
  const start = (plan: DayPlan): DayState => {
    const sim = new DaySim(plan, { relaxed: false, catalog: CH2_CATALOG });
    sim.tick(0);
    return sim.state;
  };
  const st = start(effectivePlan(PAVILION_DAYS[7], ['helper']));
  assert.equal(st.azhou, 'stove');
  assert.equal(tendGap(st), false);
  const away: DayState = { ...st, azhou: 'boat' };
  assert.equal(tendGap(away), true);
  // 两样都在做：没有空着的
  const busy: DayState = { ...away, steam: away.steam.map((s) => ({ ...s, phase: 'steaming' })), pot: { ...away.pot!, phase: 'cooking' } };
  assert.equal(tendGap(busy), false);
  assert.equal(tendGap({ ...away, guestBoat: { phase: 'coming', aboard: true, leftMs: 1, sailMs: 1 } }), false);
  // 客人都来过了、谁都不要这两样：不催着白做
  assert.equal(tendGap({ ...away, waitingToArrive: 0, customers: [], boat: null }), false);
  // 只剩船要：看接下的那条还缺不缺；没接的那条要什么、已经装满的，都不算
  const boat = (accepted: number, loaded: boolean): DayState => ({
    ...away, waitingToArrive: 0, customers: [],
    boat: { accepted, cards: [{ items: ['lotus'], loaded: [false] }, { items: ['gingerTea'], loaded: [loaded] }] } as unknown as DayState['boat'],
  });
  assert.equal(tendGap(boat(1, false)), true);
  assert.equal(tendGap(boat(1, true)), false);
  assert.equal(tendGap(boat(0, false)), false);
  assert.equal(tendGap(start(PAVILION_DAYS[7])), false);
});

test('大雾天空着的每一块牌，船家都有话喊；喊的和牌上写的一样，不超过 7 个字', () => {
  const NAMES: Partial<Record<ItemId, string>> = { gingerTea: '姜枣茶', dingsheng: '糕', smokedBean: '熏豆', lotus: '藕', lotusHoney: '蜜藕' };
  const COUNT = ['', '一', '两', '三'];
  for (const { items, say } of FOG_CALLS) {
    assert.ok([...say].length <= 7, `「${say}」太长`);
    for (const item of new Set(items)) {
      const n = COUNT[items.filter((x) => x === item).length];
      assert.match(say, new RegExp(`${n}[^一两三]*${NAMES[item]}`), `「${say}」里没有说清 ${n} 份 ${item}`);
    }
    // 糖藕有没有淋蜜，要听得出来
    if (items.includes('lotus')) assert.doesNotMatch(say, /蜜/);
  }
  assert.equal(new Set(FOG_CALLS.map((c) => c.say)).size, FOG_CALLS.length);
  let foggy = 0;
  for (const plan of PLANS) {
    for (const trip of plan.boats?.trips ?? []) {
      if (!trip.fog) continue;
      foggy++;
      const items = trip.cards[trip.fog.card];
      assert.ok(fogCall(items), `内部编号 ${plan.day} 的牌 ${items.join('、')} 没有话`);
    }
  }
  assert.ok(foggy > 0);
  assert.equal(fogCall(['red']), undefined);
});

/** 气泡里的话断成两行的办法：直接用 src/ui/widgets.ts 里那一段（整个文件要用 Phaser，测试里引不进来） */
const breakLines: (str: string, lines: number) => string = (() => {
  const code = /export (function breakLines[\s\S]*?\n\})\n/.exec(readFileSync(new URL('../../src/ui/widgets.ts', import.meta.url), 'utf8'))![1];
  return new Function(`${code.replace(/: (string|number)(\[\])?/g, '')}\nreturn breakLines;`)();
})();

test('茶亭里换的话断成两行，一行不超过 8 个字：再长，第一章门口的耐心条也要跟着挪', () => {
  for (const table of [PAVILION_LINES, ...Object.values(CH2_DAY_LINES)]) {
    for (const s of Object.values(table!).flatMap((bySituation) => Object.values(bySituation).flat())) {
      for (const row of breakLines(s, 2).split('\n')) assert.ok([...row].length <= 8, `「${s}」断出来有一行「${row}」`);
    }
  }
});

test('画画姑娘边吃边说的话：和别的气泡一样，每句不超过 12 个字，断成两行一行不超过 8 个字', () => {
  for (const list of Object.values(PAINTER_EAT)) {
    assert.ok(list.length >= 2);
    for (const s of list) {
      assert.ok([...s].length <= 12, s);
      for (const row of breakLines(s, 2).split('\n')) assert.ok([...row].length <= 8, `「${s}」断出来有一行「${row}」`);
      // 她续的不一定是红茶
      assert.doesNotMatch(s, /红茶/);
    }
  }
});

test('只在某一天说的：先用这一天的，没写的用茶亭的，再没有才用第一章的', () => {
  for (const [day, byKind] of Object.entries(CH2_DAY_LINES)) {
    const plan = PAVILION_DAYS[Number(day)];
    assert.ok(plan, `${day} 不是第二章的天`);
    // 写了的客人这一天真的会来，不然写了也没人说
    for (const kind of Object.keys(byKind!)) assert.ok(plan.customers.some((c) => c.kind === kind), `第 ${day} 天没有 ${kind}`);
  }
  const kinds = Object.keys(LINES) as CustomerKind[];
  const situations = Object.keys(LINES.grandma) as LineSituation[];
  for (const day of Object.keys(PAVILION_DAYS).map(Number)) {
    for (const kind of kinds) {
      for (const situation of situations) {
        const want = CH2_DAY_LINES[day]?.[kind]?.[situation] ?? PAVILION_LINES[kind]?.[situation] ?? LINES[kind][situation];
        for (let i = 0; i < 20; i++) assert.ok(want.includes(pickLine(kind, situation, day)), `第 ${day} 天 ${kind} ${situation}`);
      }
    }
  }
  // 第 1 天船还没来过；第 4 天学生妹妹要大家看新围巾
  for (const list of Object.values(CH2_DAY_LINES[6]!).flatMap((x) => Object.values(x))) for (const s of list) assert.doesNotMatch(s, /船/);
  assert.ok(CH2_DAY_LINES[9]!.student!.enter!.some((s) => s.includes('新围巾')));
});

test('老客人在茶亭里换一套话：每句不超过 12 个字，不说第一章店里的；第一章照旧', () => {
  for (const bySituation of [PAVILION_LINES, ...Object.values(CH2_DAY_LINES)].flatMap((table) => Object.values(table!))) {
    for (const list of Object.values(bySituation)) {
      assert.ok(list.length >= 2, '一种情况至少两句（连着两次不重复）');
      for (const s of list) {
        assert.ok([...s].length <= 12, `「${s}」超过 12 个字`);
        assert.doesNotMatch(s, /店|门外|老街|桂花|茶汤|小笼/);
      }
    }
  }
  const kinds: CustomerKind[] = ['grandma', 'worker', 'student'];
  const situations: LineSituation[] = ['enter', 'happy'];
  for (const kind of kinds) {
    for (const situation of situations) {
      for (const day of PLANS.map((p) => p.day)) {
        if (CH2_DAY_LINES[day]?.[kind]?.[situation]) continue; // 这一天另有一套，上面那一条查过了
        for (let i = 0; i < 20; i++) assert.ok(PAVILION_LINES[kind]![situation]!.includes(pickLine(kind, situation, day)));
      }
      // 第 5 天的小哥另有一套（DAY_LINES），别的都还是 LINES
      for (const day of Object.keys(DAYS).map(Number).filter((n) => n < 5)) {
        for (let i = 0; i < 20; i++) assert.ok(LINES[kind][situation].includes(pickLine(kind, situation, day)));
      }
    }
  }
  // 没换的情况照旧
  assert.ok(LINES.grandma.bye.includes(pickLine('grandma', 'bye', 7)));
  assert.ok(LINES.porter.enter.includes(pickLine('porter', 'enter', 7)));
  // 第 8 天是晚上，大叔、船伯都有自己的一套
  assert.ok(CH2_DAY_LINES[13]!.porter!.enter!.includes(pickLine('porter', 'enter', 13)));
  assert.ok(CH2_DAY_LINES[13]!.boatman!.bye!.includes(pickLine('boatman', 'bye', 13)));
});

test('第 8 天是晚上：来的每一种客人都不说早上、上班、迟到、买菜这些白天的话', () => {
  for (const kind of new Set(PAVILION_DAYS[13].customers.map((c) => c.kind))) {
    for (const situation of Object.keys(LINES.grandma) as LineSituation[]) {
      if (kind === 'boatman' && situation === 'angry') continue; // 他不会生气走
      const list = CH2_DAY_LINES[13]?.[kind]?.[situation] ?? PAVILION_LINES[kind]?.[situation] ?? LINES[kind][situation];
      for (const s of list) assert.doesNotMatch(s, /早上|上班|迟到|开会|买菜|赶集去|光线|太阳/, `${kind} ${situation}`);
    }
  }
});
