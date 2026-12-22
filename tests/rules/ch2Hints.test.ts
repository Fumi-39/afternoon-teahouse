// 第二章茶亭里的提示和气泡里的话：
// - 第一次的提示怎么排队、什么时候说、什么时候收（src/scenes/day/hintQueue.ts，docs/rules.md 12.9）
// - 提示一行不超过 21 个字；老客人在茶亭里不说第一章店里的话
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CH2_HINTS, LEARNED_BY, PAVILION_WORDS } from '../../src/data/ch2/hints.ts';
import { TRIAL_DAYS } from '../../src/data/ch2/trialDays.ts';
import { DAYS } from '../../src/data/days.ts';
import { LINES, PAVILION_LINES, pickLine, type LineSituation } from '../../src/data/lines.ts';
import { GAP_MS, HintQueue, READ_MS, type HintJob } from '../../src/scenes/day/hintQueue.ts';
import type { CustomerKind } from '../../src/game/rules/types.ts';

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
  for (const plan of Object.values(TRIAL_DAYS)) for (const s of plan.steamers ?? []) assert.ok(LEARNED_BY.steamStart!.includes(`hint-steam-${s.item}`));
});

test('茶亭里的提示一行，不超过 21 个字', () => {
  for (const msg of [...Object.values(CH2_HINTS), ...Object.values(PAVILION_WORDS)]) assert.ok([...msg].length <= 21 && !msg.includes('\n'), `「${msg}」太长`);
});

test('老客人在茶亭里换一套话：每句不超过 12 个字，不说第一章店里的；第一章照旧', () => {
  for (const bySituation of Object.values(PAVILION_LINES)) {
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
      for (const day of Object.keys(TRIAL_DAYS).map(Number)) {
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
  assert.ok(LINES.porter.enter.includes(pickLine('porter', 'enter', 13)));
});
