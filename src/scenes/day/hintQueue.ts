// 茶亭（第二章）里「第一次的提示」：谁先说、什么时候说、什么时候收。DayScene 每帧问一次（pump），怎么摆出来由它管；
// 这里不碰画面，单元测试直接测（tests/rules/ch2Hints.test.ts）。第一章不用它，照旧走 DayScene.hint 里那一套。
//
// 规矩（docs/rules.md 12.9）：
//   1. 玩家已经做过它教的事（learned）：不说了，记成看过；正说着的马上收。
//   2. 情况已经过去了（still 变成假、点错的那一下过去太久）：丢掉，不记成看过，下次碰到再说；正说着的也收。
//   3. 好几条一起等着：急的（船）先说，和眼前有关的其次，什么时候说都行的最后；一样急的先来先说。
// 说出来不到 READ_MS 就收了的，还没看清，不算看过。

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
