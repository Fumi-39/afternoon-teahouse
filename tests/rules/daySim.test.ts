import test from 'node:test';
import assert from 'node:assert/strict';
import { CATALOG } from '../../src/data/catalog.ts';
import { DaySim } from '../../src/game/rules/daySim.ts';
import type { Catalog, DayEvent } from '../../src/game/rules/types.ts';
import { makePlan } from './fixtures.ts';

test('正式菜单和三种客人的名字、茶钱、耐心、小费、步行基准符合第 2、4 节', () => {
  assert.deepEqual(CATALOG.items, {
    green: { name: '绿茶', price: 10 },
    red: { name: '红茶', price: 12 },
    chrysanthemum: { name: '菊花茶', price: 12 },
    xiaolongbao: { name: '小笼包', price: 16 },
    osmanthus: { name: '桂花糕', price: 14 },
    osmanthusHoney: { name: '桂花糕·淋蜜', price: 18 },
  });
  assert.deepEqual(CATALOG.kinds, {
    grandma: { name: '街坊奶奶', patienceMs: 75_000, tipPerCup: 1, walkBaseMs: 3200 },
    worker: { name: '上班小哥', patienceMs: 50_000, tipPerCup: 2, walkBaseMs: 1800 },
    student: { name: '学生妹妹', patienceMs: 60_000, tipPerCup: 1, walkBaseMs: 2400 },
  });
});

// 两种客人都走 1000 毫秒。小哥 1700 毫秒开始等，6000 毫秒刚好耗尽耐心。
const clockCatalog: Catalog = {
  items: CATALOG.items,
  kinds: {
    grandma: { ...CATALOG.kinds.grandma, walkBaseMs: 1000 },
    worker: { ...CATALOG.kinds.worker, walkBaseMs: 1000, patienceMs: 4300 },
  },
};

test('同一毫秒先到店、再亮单、再生气，所有茶泡好后才依次移到出餐台', () => {
  const sim = new DaySim(makePlan({
    seatPreference: [0, 1, 2],
    seatDepth: [1, 1, 1],
    brewMs: 6000,
    customers: [
      { kind: 'worker', atMs: 0, order: ['green'] },
      { kind: 'grandma', atMs: 4300, order: ['red'] },
      { kind: 'grandma', atMs: 6000, order: ['green'] },
    ],
  }), { relaxed: false, catalog: clockCatalog });
  sim.tapCanister('green');
  sim.tapCanister('red');
  sim.tapKettle();
  sim.tick(5999);
  assert.deepEqual(sim.state.customers.map(c => c.phase), ['waiting', 'ordering']);
  assert.deepEqual(sim.state.brew.map(slot => slot.phase), ['brewing', 'brewing']);

  // 说明书允许合并中间的杯数通知。两杯同刻泡好时，只规定了移走的先后。
  const events = sim.tick(1).filter(event => event.type !== 'patience');
  assert.deepEqual(events.map(event => event.type), [
    'customerArrive', 'orderShown', 'angry', 'teaReady', 'teaReady', 'toCounter', 'toCounter',
  ]);
  assert.deepEqual(events.slice(0, 3), [
    { type: 'customerArrive', id: 3, kind: 'grandma', seat: 2, walkMs: 1000 },
    { type: 'orderShown', id: 2, order: ['red'] },
    { type: 'angry', id: 1 },
  ]);
  assert.deepEqual(events.slice(-2), [
    { type: 'toCounter', from: 0, to: 0, item: 'green' },
    { type: 'toCounter', from: 1, to: 1, item: 'red' },
  ]);
});

test('同刻有人走完和茶泡好时，先处理完这一轮，新客人才在第二轮占用腾出的座位', () => {
  const sim = new DaySim(makePlan({
    seats: 1, seatPreference: [0], seatDepth: [1], brewMs: 8200,
    customers: [
      { kind: 'worker', atMs: 0, order: ['green'] },
      { kind: 'grandma', atMs: 1000, order: ['red'] },
    ],
  }), { relaxed: false, catalog: clockCatalog });
  sim.tapCanister('red');
  sim.tapKettle();
  // 6000 生气，7200 起身，8200 走完。第二位客人已经等够了进门间隔。
  sim.tick(8199);
  assert.equal(sim.state.customers[0].phase, 'leaving');
  assert.equal(sim.state.waitingToArrive, 1);
  assert.deepEqual(sim.tick(1), [
    { type: 'customerGone', id: 1, seat: 0 },
    { type: 'teaReady', slot: 0, tea: 'red' },
    { type: 'toCounter', from: 0, to: 0, item: 'red' },
    { type: 'customerArrive', id: 2, kind: 'grandma', seat: 0, walkMs: 1000 },
  ]);
  assert.equal(sim.finished, false);
});

test('不足一毫秒的余数跨操作保留，凑整的那次推进时钟并泡好茶', () => {
  const sim = new DaySim(makePlan({ brewMs: 2 }), { relaxed: false });
  sim.tick(1);
  const start = sim.state.nowMs;
  sim.tapCanister('green');
  sim.tapKettle();
  sim.tick(0.625);
  sim.tapKettle();
  assert.equal(sim.state.nowMs, start);
  assert.equal(sim.state.brew[0].elapsedMs, 0);
  sim.tick(0.875);
  assert.equal(sim.state.nowMs, start + 1);
  assert.equal(sim.state.brew[0].elapsedMs, 1);
  sim.tick(0.375);
  assert.equal(sim.state.nowMs, start + 1);
  assert.deepEqual(sim.tick(0.125), [
    { type: 'teaReady', slot: 0, tea: 'green' },
    { type: 'toCounter', from: 0, to: 0, item: 'green' },
  ]);
  assert.equal(sim.state.nowMs, start + 2);
});

test('十次十分之一毫秒正好推进一毫秒', () => {
  const sim = new DaySim(makePlan(), { relaxed: false });
  sim.tick(1);
  for (let i = 0; i < 9; i++) sim.tick(0.1);
  assert.equal(sim.state.nowMs, 1);
  sim.tick(0.1);
  assert.equal(sim.state.nowMs, 2);
  assert.equal(sim.state.arrivalClockMs, 2);
});

// 这些小数是精确的二进制分数，分割不同但合计毫秒数完全相同。
const irregular = [0.125, 7.75, 0.375, 13.5, 2.25, 16.625];

function advance(sim: DaySim, duration: number, chunks: readonly number[]): DayEvent[] {
  const events: DayEvent[] = [];
  let remaining = duration;
  let i = 0;
  while (remaining > 0) {
    const step = Math.min(remaining, chunks[i % chunks.length]);
    events.push(...sim.tick(step));
    remaining -= step;
    i++;
  }
  return events;
}

function playTimeline(chunks: readonly number[], relaxed: boolean) {
  const sim = new DaySim(makePlan({
    seatPreference: [0, 1, 2], seatDepth: [1, 1, 1],
    customers: [
      { kind: 'grandma', atMs: 0, order: ['green'] },
      { kind: 'worker', atMs: 4000, order: ['red'] },
      { kind: 'grandma', atMs: 12_000, order: ['chrysanthemum'] },
    ],
  }), {
    relaxed,
    catalog: {
      items: CATALOG.items,
      kinds: {
        grandma: { ...CATALOG.kinds.grandma, walkBaseMs: 1000 },
        worker: { ...CATALOG.kinds.worker, walkBaseMs: 1000 },
      },
    },
  });
  const events: DayEvent[] = [];
  const checkpoints = [];
  events.push(...sim.tapCanister('green'), ...sim.tapCanister('red'), ...sim.tapKettle());
  events.push(...advance(sim, 10_000, chunks));
  checkpoints.push(structuredClone(sim.state));
  for (const [slot, id] of [[0, 1], [1, 2]]) {
    const served = sim.serve({ at: 'serve', index: slot }, id);
    assert.equal(served.ok, true);
    events.push(...served.events);
  }
  events.push(...sim.tapCanister('chrysanthemum'), ...sim.tapKettle());
  events.push(...advance(sim, 10_000, chunks));
  checkpoints.push(structuredClone(sim.state));
  const last = sim.serve({ at: 'serve', index: 0 }, 3);
  assert.equal(last.ok, true);
  events.push(...last.events);
  // 上齐不等于打烊；最后一位开心 1400 毫秒，再走 1000 毫秒。
  assert.equal(sim.finished, false);
  events.push(...advance(sim, 2400, chunks));
  assert.equal(sim.finished, true);
  assert.equal(sim.result().servedCount, 3);
  return { events, checkpoints, state: sim.state, result: sim.result() };
}

for (const relaxed of [false, true]) {
  test(`${relaxed ? '轻松' : '普通'}模式的相同操作按整段、16 毫秒、10 毫秒或不规则小数推进，完整事件流、状态和结算相同`, () => {
    // 这条操作轨迹没有跨过多个杯数阈值，所有事件都能逐条比较。
    const expected = playTimeline([10_000], relaxed);
    for (const chunks of [[16], [10], irregular]) {
      assert.deepEqual(playTimeline(chunks, relaxed), expected, `分步毫秒：${chunks.join('、')}`);
    }
  });
}

test('长步跨过多档耐心直至生气、离店，除可合并的杯数通知外与逐步推进一致', () => {
  function waitThroughClosing(chunks: readonly number[]) {
    const sim = new DaySim(makePlan({
      seats: 1, seatPreference: [0], seatDepth: [1],
      customers: [{ kind: 'worker', atMs: 0, order: ['red'] }],
    }), { relaxed: false, catalog: clockCatalog });
    const events = advance(sim, 8200, chunks).filter(event => event.type !== 'patience');
    assert.deepEqual(events.map(event => event.type), [
      'customerArrive', 'customerSeated', 'orderShown', 'impatient', 'angry', 'customerLeave', 'customerGone',
    ]);
    assert.equal(sim.finished, true);
    return { events, state: sim.state, result: sim.result() };
  }
  const expected = waitThroughClosing([8200]);
  for (const chunks of [[16], [10], irregular]) {
    assert.deepEqual(waitThroughClosing(chunks), expected);
  }
});
