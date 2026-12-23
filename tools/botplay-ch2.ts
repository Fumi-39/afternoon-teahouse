// 第二章的机器人试玩：每天各用几种手速、几种挑船的办法打一遍，打印收入、星星、船、用时。定目标用（docs/rules.md 12.8）。
// 用法：node tools/botplay-ch2.ts [1|2|3|4|热闹|练手]。不写就打第 1～4 天和热闹；练手画面上打不开了，点名才打
// 「第一块」是红旗船、「第二块」是蓝旗船；热闹、练手里第一块总是糕，第 1～4 天第一块总是姜枣茶
// 每一格是到店时刻前后晃 1.5 秒打 24 次的平均（机器人的钱数对几百毫秒很敏感，只打一次会跳几十文）；
// 星星后面的「稳 / 碰运气」：24 次都有这么多颗星，还是有时少一颗。
import { PAVILION_DAYS, chapterDay } from '../src/data/ch2/pavilionDays.ts';
import { BUSY, PRACTICE } from '../src/data/ch2/trialDays.ts';
import { effectivePlan } from '../src/game/rules/upgrades.ts';
import type { DayPlan } from '../src/game/rules/types.ts';
import { ch2Perfect, playCh2Day, replayPlan, shake, type Ch2RobotOptions, type Ch2Run } from '../tests/rules/ch2robot.ts';

const FOUR = ['dish', 'kettle', 'fire', 'layers'];
const SEEDS = Array.from({ length: 24 }, (_, i) => i + 1);
const SPEEDS = [600, 700, 800, 900, 1000];

const WAYS: { name: string; opt: Ch2RobotOptions }[] = [
  { name: '会安排、看着挑（0.5 秒一下）', opt: { tapMs: 500, style: 'sharp' } },
  { name: '会安排、看着挑（0.6 秒一下）', opt: { tapMs: 600, style: 'sharp' } },
  { name: '会安排、看着挑（0.8 秒一下）', opt: { tapMs: 800, style: 'sharp' } },
  { name: '会安排、看着挑（1 秒一下）', opt: { tapMs: 1000, style: 'sharp' } },
  { name: '会安排、看着挑（1.2 秒一下）', opt: { tapMs: 1200, style: 'sharp' } },
  { name: '照常玩、看着挑（0.8 秒一下）', opt: { tapMs: 800 } },
  { name: '照常玩、看着挑（1.2 秒一下）', opt: { tapMs: 1200 } },
  { name: '照常玩、总接第一块（1.2 秒）', opt: { tapMs: 1200, pick: 'first' } },
  { name: '照常玩、总接第二块（1.2 秒）', opt: { tapMs: 1200, pick: 'last' } },
  { name: '照常玩、不接船（1.2 秒一下）', opt: { tapMs: 1200, pick: 'none' } },
  { name: '多了先备上（1.2 秒一下）', opt: { tapMs: 1200, ahead: true } },
  { name: '照常玩、看着挑（1.5 秒一下）', opt: { tapMs: 1500 } },
  { name: '照常玩、看着挑（2 秒一下）', opt: { tapMs: 2000 } },
  { name: '照常玩、看着挑（3 秒一下）', opt: { tapMs: 3000 } },
  { name: '轻松模式（1.2 秒一下）', opt: { tapMs: 1200, relaxed: true } },
  { name: '轻松模式，很慢（6 秒一下）', opt: { tapMs: 6000, relaxed: true, limitMs: 1_800_000 } },
];

const mean = (list: number[]) => list.reduce((x, y) => x + y, 0) / list.length;
const play = (plan: DayPlan, opt: Ch2RobotOptions): Ch2Run[] => SEEDS.map((s) => playCh2Day(shake(plan, s), opt));

function row(name: string, runs: Ch2Run[], perfect: number): string {
  const of = (f: (r: Ch2Run) => number) => mean(runs.map(f));
  const total = of((r) => r.result.total);
  const stars = runs.map((r) => r.result.stars);
  const best = Math.max(...stars);
  const steady = stars.every((x) => x === best) ? '稳' : '碰运气';
  const pct = String(Math.round((total / perfect) * 100)).padStart(3);
  return (
    `  ${name.padEnd(18, '　')} ${total.toFixed(0).padStart(5)}（${pct}%） ${'★'.repeat(best)}${'☆'.repeat(3 - best)} ${steady}` +
    `  船来 ${of((r) => r.result.boats?.trips ?? 0).toFixed(1)}：早装满 ${of((r) => r.boats.early).toFixed(1)} 晚 ${of((r) => r.boats.late).toFixed(1)} 没装满 ${of((r) => r.boats.partial).toFixed(1)} 没接 ${of((r) => r.boats.skipped).toFixed(1)}` +
    `  生气走 ${of((r) => r.result.angryCount).toFixed(1)}  断连击 ${of((r) => r.broke).toFixed(1)}  凉 ${of((r) => r.cooled).toFixed(1)}` +
    `  ${of((r) => r.ms / 1000).toFixed(0)} 秒 ${of((r) => r.taps).toFixed(0)} 下`
  );
}

const only = process.argv[2];
const chapter = Object.values(PAVILION_DAYS).map((plan): [string, DayPlan] => [String(chapterDay(plan.day)), plan]);
for (const [label, base] of [...chapter, ['热闹', BUSY], ['练手', PRACTICE]] as [string, DayPlan][]) {
  if (only ? only !== label : base === PRACTICE) continue;
  const perfect = ch2Perfect(base);
  const pct = base.targets.map((t) => `${Math.round((t / perfect) * 100)}%`).join(' / ');
  console.log(`\n${/\d/.test(label) ? `第 ${label} 天` : label}：${base.customers.length} 位客人、${base.boats!.trips.length} 趟船，满分 ${perfect}，目标 ${base.targets.join(' / ')}（满分的 ${pct}）`);
  for (const four of [false, true]) {
    const plan = four ? effectivePlan(replayPlan(base), FOUR) : replayPlan(base);
    console.log(four ? ' 四样升级都带上：' : ' 没升级：');
    for (const w of WAYS) console.log(row(w.name, play(plan, w.opt), perfect));
    // 挑船值不值：手快、会安排的，看着挑比闭着眼总接一种多多少
    const avg = (pick: string) => mean(SPEEDS.flatMap((tapMs) => play(plan, { tapMs, style: 'sharp', pick }).map((r) => r.result.total)));
    const look = avg('look');
    const more = (pick: string) => `${(look - avg(pick)).toFixed(0)}`;
    console.log(`  0.6～1.0 秒平均：看着挑 ${look.toFixed(0)}，比总接第一块多 ${more('first')}、比总接第二块多 ${more('last')}、比一条都不接多 ${more('none')}`);
  }
}
