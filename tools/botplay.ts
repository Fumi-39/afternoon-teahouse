// 机器人试玩：每一天用几种手速各玩一遍，打印收入、星星、有没有人生气走。定每一天的目标数用。
// 用法：node tools/botplay.ts [第几天]
import { DAYS } from '../src/data/days.ts';
import { CATALOG } from '../src/data/catalog.ts';
import { perfectTotal, playDay, replayPlan } from '../tests/rules/robot.ts';

const SPEEDS = [
  { name: '高手（0.6 秒一下，先蒸上）', tapMs: 600, presteam: true },
  { name: '熟手（0.8 秒一下，先蒸上）', tapMs: 800, presteam: true },
  { name: '熟手（0.8 秒一下）', tapMs: 800, presteam: false },
  { name: '一般（1.2 秒一下）', tapMs: 1200, presteam: false },
  { name: '慢（2 秒一下）', tapMs: 2000, presteam: false },
  { name: '轻松模式，很慢（6 秒一下）', tapMs: 6000, presteam: false, relaxed: true },
];

const only = Number(process.argv[2]) || null;
for (const plan of Object.values(DAYS)) {
  if (only && plan.day !== only) continue;
  const perfect = perfectTotal(plan, CATALOG);
  const [one, two, three] = plan.targets;
  console.log(`\n第 ${plan.day} 天：${plan.customers.length} 位客人，满分 ${perfect}，目标 ${one} / ${two} / ${three}（满分的 ${Math.round((one / perfect) * 100)}% / ${Math.round((two / perfect) * 100)}% / ${Math.round((three / perfect) * 100)}%）`);
  for (const sp of SPEEDS) {
    const run = playDay(replayPlan(plan), sp);
    const r = run.result;
    const pct = Math.round((r.total / perfect) * 100);
    const queued = run.events.filter((e) => e.type === 'customerQueue').length;
    console.log(
      `  ${sp.name.padEnd(18, '　')} 收入 ${String(r.total).padStart(4)}（${String(pct).padStart(3)}%） ${'★'.repeat(r.stars)}${'☆'.repeat(3 - r.stars)}  上齐 ${r.servedCount}  生气走 ${r.angryCount}  最高连击 ${r.bestCombo}  门口排队 ${queued} 位  用时 ${Math.round(run.ms / 1000)} 秒  点了 ${run.taps} 下`,
    );
  }
}
