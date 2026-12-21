// 机器人试玩：每一天用几种手速各玩一遍，打印收入、星星、有没有人生气走。定每一天的目标数用。
// 用法：node tools/botplay.ts [第几天]
// 后面几行是「提前做」的玩法：先蒸上（蒸笼空着就先蒸，不等有人点）、只囤茶（没事做时三种茶各泡好一杯放着）、
// 囤货（两样都做）。docs/rules.md 3.8：第 2 天起做好的放久了会凉，看看提前做还占不占便宜。
// 「凉了几样」是营业时凉掉了几样（最后一位客人走的那一帧走完就停，和画面一样一帧最多 100 毫秒）；会凉的一天，最后的「不凉时」是同样玩法在不会凉时的收入，用来对比。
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
  { name: '先蒸上（1.2 秒一下）', tapMs: 1200, presteam: true },
  { name: '只囤茶（1.2 秒一下）', tapMs: 1200, presteam: false, stock: 1 },
  { name: '囤货（1.2 秒一下）', tapMs: 1200, presteam: true, stock: 1 },
  { name: '囤货（2 秒一下）', tapMs: 2000, presteam: true, stock: 1 },
];

const only = Number(process.argv[2]) || null;
for (const plan of Object.values(DAYS)) {
  if (only && plan.day !== only) continue;
  const perfect = perfectTotal(plan, CATALOG);
  const [one, two, three] = plan.targets;
  const cool = plan.coolMs === undefined ? '不会凉' : `做好 ${plan.coolMs / 1000} 秒后凉（点心从放到出餐台算）`;
  console.log(`\n第 ${plan.day} 天：${plan.customers.length} 位客人，${cool}，满分 ${perfect}，目标 ${one} / ${two} / ${three}（满分的 ${Math.round((one / perfect) * 100)}% / ${Math.round((two / perfect) * 100)}% / ${Math.round((three / perfect) * 100)}%）`);
  for (const sp of SPEEDS) {
    const run = playDay(replayPlan(plan), sp);
    const r = run.result;
    const pct = Math.round((r.total / perfect) * 100);
    const queued = run.events.filter((e) => e.type === 'customerQueue').length;
    const cooled = run.events.filter((e) => e.type === 'cooled').length;
    const warm = plan.coolMs === undefined ? '' : `  不凉时 ${playDay({ ...replayPlan(plan), coolMs: undefined }, sp).result.total}`;
    console.log(
      `  ${sp.name.padEnd(18, '　')} 收入 ${String(r.total).padStart(4)}（${String(pct).padStart(3)}%） ${'★'.repeat(r.stars)}${'☆'.repeat(3 - r.stars)}  上齐 ${r.servedCount}  生气走 ${r.angryCount}  最高连击 ${r.bestCombo}  门口排队 ${queued} 位  凉了 ${cooled} 样  用时 ${Math.round(run.ms / 1000)} 秒  点了 ${run.taps} 下${warm}`,
    );
  }
}
