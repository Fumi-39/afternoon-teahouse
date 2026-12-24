// 茶亭（第二章）里「第一次的提示」：谁先说、什么时候说、什么时候收。DayScene 每帧问一次（pump），怎么摆出来由它管；
// 哪件事算玩家已经会了、几句话什么时候还算数，也在这里（文件最下面）。
// 这里不碰画面，单元测试直接测（tests/rules/ch2Hints.test.ts）。第一章不用它，照旧走 DayScene.hint 里那一套。
//
// 规矩（docs/rules.md 12.9）：
//   1. 玩家已经做过它教的事（learned）：不说了，记成看过；正说着的马上收。
//   2. 情况已经过去了（still 变成假、点错的那一下过去太久）：丢掉，不记成看过，下次碰到再说；正说着的也收。
//   3. 好几条一起等着：急的（船）先说，和眼前有关的其次，什么时候说都行的最后；一样急的先来先说。
// 说出来不到 READ_MS 就收了的，还没看清，不算看过。
import { LEARNED_BY } from '../../data/ch2/hints.ts';
import type { DayEvent, DayPlan, DayState, ItemId } from '../../game/rules/types.ts';

/** 露面满这么久才算看过（毫秒，暂停、弹窗盖着的时候不算） */
export const READ_MS = 1500;
/** 一条说完，隔多久说下一条 */
export const GAP_MS = 200;

export interface HintJob {
  id: string;
  /** 现在还该不该说；不写就是什么时候说都对 */
  still?: () => boolean;
  /** 排多久还没轮到就作废（毫秒）：解释「刚才点错了」的那几句，过后再说会让人以为在说别的事 */
  ttl?: number;
  /** 0：急的；1：平常的（不写就是它）；2：什么时候说都行的 */
  rank?: 0 | 1 | 2;
}

export interface HintIO<T extends HintJob> {
  seen(id: string): boolean;
  remember(id: string): void;
  /** 摆出来，返回一共说多久（毫秒） */
  show(job: T): number;
  /** 提前收起正说着的这一条 */
  hide(): void;
}

export class HintQueue<T extends HintJob> {
  private readonly io: HintIO<T>;
  private waiting: { job: T; at: number }[] = [];
  private current: { job: T; until: number; read: number } | null = null;
  private quietUntil = 0;

  constructor(io: HintIO<T>) {
    this.io = io;
  }

  /** 碰到了一件该提一句的事 */
  add(job: T, now: number): void {
    if (this.io.seen(job.id) || this.showing(job.id) || (job.still && !job.still())) return;
    // 说的不是某一位客人、某一格的那种：只留最近的一次
    if (!job.still) this.waiting = this.waiting.filter((w) => w.job.id !== job.id);
    this.waiting.push({ job, at: now });
  }

  /** 玩家自己做成了 id 教的那件事 */
  learned(id: string, now: number): void {
    if (this.showing(id)) this.close(now);
    this.io.remember(id);
    this.waiting = this.waiting.filter((w) => w.job.id !== id);
  }

  showing(id: string): boolean {
    return this.current?.job.id === id;
  }

  /** 营业着、没被盖住的时候每帧一次。dt：离上一帧多久（毫秒） */
  pump(now: number, dt: number): void {
    const cur = this.current;
    if (cur) {
      cur.read += dt;
      if (cur.read >= READ_MS) this.io.remember(cur.job.id);
      if (now >= cur.until) {
        this.current = null;
        this.quietUntil = now + GAP_MS;
      } else if (cur.job.still && !cur.job.still()) this.close(now);
    }
    this.waiting = this.waiting.filter(
      ({ job, at }) => !this.io.seen(job.id) && (job.ttl === undefined || now - at <= job.ttl) && (!job.still || job.still()),
    );
    if (this.current || now < this.quietUntil || this.waiting.length === 0) return;
    const rank = (w: { job: T }) => w.job.rank ?? 1;
    const first = this.waiting.reduce((a, b) => (rank(b) < rank(a) ? b : a));
    this.waiting = this.waiting.filter((w) => w !== first);
    this.current = { job: first.job, until: now + this.io.show(first.job), read: 0 };
  }

  private close(now: number): void {
    this.current = null;
    this.quietUntil = now + GAP_MS;
    this.io.hide();
  }
}

// ---------------- 哪件事算会了，几句话什么时候还算数 ----------------

/** 一次点了两份一样的（第二章的挑担大叔、船伯） */
export const isPair = (order: readonly ItemId[]): boolean => order.length === 2 && order[0] === order[1];

/**
 * 发生了 e，玩家自己就会了哪几条。只看是什么事就知道的写在 LEARNED_BY，要看是哪一趟船、哪位客人的写在这里。
 * now.cold：倒掉的是凉了的；now.azhouAway：阿舟去了埠头，顾不上炉子。
 * 「早装满多给赏钱」不在里面：早装满过一次，也看不出来晚了会少给
 */
export function learnedFrom(e: DayEvent, plan: DayPlan, now: { cold: boolean; azhouAway: () => boolean }): string[] {
  // 阿舟续上的，不是玩家点的：看他放了一笼，不等于自己会蒸
  if ('auto' in e && e.auto) return [];
  const ids = [...(LEARNED_BY[e.type] ?? [])];
  const guest = 'id' in e ? plan.customers[e.id - 1] : undefined;
  const trip = 'trip' in e ? plan.boats?.trips[e.trip] : undefined;
  switch (e.type) {
    case 'leavesAdded':
      ids.push(`ch2-${e.tea}`);
      break;
    case 'steamStart':
    case 'potStart':
      if (now.azhouAway()) ids.push('ch2-tendAway');
      break;
    case 'boatAccepted':
      if ((trip?.cards.length ?? 1) > 1) ids.push('ch2-boatTwo');
      // 只有雾里的船才算：平常的船接过几条，也不知道牌为什么会空着
      if (trip?.fog) ids.push('ch2-fogCard');
      break;
    case 'boatLoaded':
      if (trip?.fog?.card === e.card) ids.push('ch2-fogShown');
      break;
    case 'discarded':
      if (now.cold) ids.push('hint-cooled');
      break;
    case 'served':
      if (guest?.kind === 'boatman') ids.push('ch2-boatman');
      break;
    case 'paid': {
      const orders = [guest?.order ?? [], guest?.then ?? []];
      // 两份一样的上齐了，学会的是「两份一样」；「点了两样」不算会，学生妹妹来的时候还要说
      if (orders.some(isPair)) ids.push('ch2-twoSame');
      if (orders.some((o) => o.length >= 2 && !isPair(o))) ids.push('hint-twoItems');
      if (orders.some((o) => o.length >= 3)) ids.push('hint-threeItems');
      // 续的那一杯也端上了，她才付钱
      if (guest?.then) ids.push('ch2-more', 'ch2-moreNow');
      break;
    }
    default:
      break;
  }
  return ids;
}

/**
 * 走路来的客人都来过、也都走了，一直等着的船再等一小会儿就走。自己划船来的那位（第 8 天的船伯，总是最后一位）不算：
 * 他等船都走了才来。和规则里船用的那一条一样（daySim.ts 的 tableGuestsGone），算上他的话，船已经在倒数了还没人提醒
 */
export function tableGuestsGone(plan: DayPlan, st: Pick<DayState, 'waitingToArrive' | 'customers'>): boolean {
  const last = plan.customers.length;
  const byBoat = plan.customers[last - 1]?.byBoat ? 1 : 0;
  return st.waitingToArrive <= byBoat && st.customers.every((c) => byBoat === 1 && c.id === last);
}

/**
 * 买了「阿舟看火」、他正好送篮子去了：有炉子空着，里面做的那一样也还有人要（没人要了就不催着做）。
 * 他去接爷爷（船伯的船来了）不算：那时说「送篮子去了」不对
 */
export function tendGap(st: DayState): boolean {
  if (st.azhou !== 'boat' || st.guestBoat) return false;
  const idle: ItemId[] = st.steam.filter((s) => s.phase === 'idle').map((s) => s.item);
  if (st.pot?.phase === 'idle') idle.push(st.pot.item);
  if (idle.length === 0) return false;
  if (st.waitingToArrive > 0) return true;
  const n = (items: ItemId[], item: ItemId) => items.filter((x) => x === item).length;
  return idle.some(
    (item) =>
      st.customers.some((c) => c.phase === 'waiting' && n(c.order, item) > n(c.served, item)) ||
      // 船只看接下的那条（他去了埠头，一定接了一条）：没接的那条已经走了
      st.boat?.cards.some((c, k) => k === st.boat?.accepted && c.items.some((x, i) => x === item && !c.loaded[i])) === true,
  );
}
