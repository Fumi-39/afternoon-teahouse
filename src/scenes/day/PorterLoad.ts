// 挑担大叔的担子（第二章）：走到檐下放在地上，走的时候再挑起来。放在哪里看 riverPlace.ts 的 loads，最多三副。
// 买了「阿舟看火」的一天，那里要给他站，换到 tendLoads：坐着的放在第二、三位客人中间，在檐下排队的放在自己身后，有座位了再挑过去。
// 路上挑着的那一副画在大叔身上（porter_carry，CustomerView.setCarrying），这里只画地上的。
// 规矩和 PavilionFx 一样：只用 sync 的毫秒推进，不能点，构造时把东西建好
import type Phaser from 'phaser';
import type { CustomerPhase } from '../../game/rules/types';
import type { DayLayout } from './dayLayout';
import { tendLoads, type LoadSpot } from './riverPlace';

/** 一位大叔这一帧的样子：x、y、k、depth 是 CustomerView.stand() 给的 */
export interface PorterPose {
  id: number;
  x: number;
  y: number;
  k: number;
  depth: number;
  phase: CustomerPhase;
}

/** 在栏杆（5）、阿舟（6.2）的前面，台基边沿石（6.7）、柱子、竹帘、客人、桌子的后面；后面那两副再低一点 */
const DEPTH = 6.6;
/** 放下、挑起各多久；放下时从多高落到地上 */
const MOVE_MS = 250;
const LIFT = 14;
/** 人站在担子右边多远的地方放下、挑起（乘 ss）：前面那只筐正好在桌子外面，不从第三位客人身上扫过去 */
const BESIDE = 60;
/** 筐底下的影子：太淡的话筐看着像飘在石板上 */
const SHADOW = { w: 186, h: 22, color: 0x3a2414, alpha: 0.32 };

interface Slot {
  /** 只给在檐下排队的那一位用（看火的一天才有） */
  queue: boolean;
  /** 人走到哪里放下、挑起 */
  at: number;
  img: Phaser.GameObjects.Image | null;
  shadow: Phaser.GameObjects.Ellipse | null;
  x: number;
  y: number;
  /** 是哪位大叔的；空着是 null */
  owner: number | null;
  /** 放稳了几成（0 不在这里，1 在地上）；down：正往下放（或者已经放好），不然就是挑走了 */
  t: number;
  down: boolean;
}

/** 一位大叔的担子到哪一步了：来的路上挑着、放在地上、挑起来走 */
interface Porter {
  slot: Slot;
  step: 'coming' | 'down' | 'going';
}

export class PorterLoad {
  private readonly queueX: number;
  /** 今天阿舟看火 */
  private readonly tend: boolean;
  private readonly slots: Slot[] = [];
  /** 占到了地方的大叔。没占到的（同时来了四位）没有担子，不在这里 */
  private readonly porters = new Map<number, Porter>();
  /** 见过的大叔：没占到地方的不会半路上又冒出一副担子 */
  private readonly seen = new Set<number>();

  /** tend：今天阿舟看火，炉边要让他站，担子换个地方放（riverPlace.ts 的 tendLoads） */
  constructor(scene: Phaser.Scene, L: DayLayout, tend = false) {
    this.queueX = L.door.queueX;
    this.tend = tend;
    const has = scene.textures.exists('porter_load');
    const add = ({ x, y, k }: LoadSpot, i: number, queue = false): void => {
      const depth = DEPTH - (i > 0 ? 0.02 : 0);
      this.slots.push({
        shadow: has ? scene.add.ellipse(x, y - 3 * k, SHADOW.w * k, SHADOW.h * k, SHADOW.color).setDepth(depth - 0.01).setVisible(false) : null,
        img: has ? scene.add.image(x, y, 'porter_load').setOrigin(0.5, 1).setScale(k).setDepth(depth).setVisible(false) : null,
        // 排队的那一副就在他身后，一动身就挑起来
        x, y, queue, at: queue ? this.queueX : x + BESIDE * L.ss, owner: null, t: 0, down: false,
      });
    };
    if (tend) {
      const { seated, queue } = tendLoads(L);
      seated.forEach((spot, i) => add(spot, i));
      add(queue, 0, true);
    } else L.pavilion?.river.loads.forEach((spot, i) => add(spot, i));
  }

  /** 每帧给还在画面里的大叔。ranMs：这一帧营业时间走了多少，暂停是 0 */
  sync(ranMs: number, porters: readonly PorterPose[]): void {
    for (const p of porters) this.follow(p);
    // 人已经走了（来不及挑的）：担子跟着收走，不留一副没有主人的
    const here = new Set(porters.map((p) => p.id));
    for (const [id, own] of this.porters) {
      if (here.has(id)) continue;
      // 地方可能已经给了下一位，那就不动它
      if (own.slot.owner === id) own.slot.down = false;
      this.porters.delete(id);
    }
    for (const s of this.slots) this.draw(s, Math.max(0, ranMs));
  }

  /** 这位大叔现在正挑着担子（来的路上还没放下，或者走的时候已经挑起来） */
  isCarrying(id: number): boolean {
    const p = this.porters.get(id);
    return p !== undefined && p.step !== 'down';
  }

  /** 天气给地上的担子染的颜色；null 不染 */
  setShade(color: number | null): void {
    for (const { img } of this.slots) {
      if (color === null) img?.clearTint();
      else img?.setTint(color);
    }
  }

  /** 给浏览器测试看暂停时动没动：会动的东西现在的位置，排成一串数 */
  debugState(): number[] {
    return this.slots.flatMap((s) => [s.owner ?? 0, s.t, s.img?.y ?? 0]);
  }

  // ---------------- 里面的 ----------------

  private follow(p: PorterPose): void {
    const queue = p.phase === 'queueing' || p.phase === 'queued';
    if (!this.seen.has(p.id)) {
      this.seen.add(p.id);
      // 一进来就定好放哪里：前面那个地方先用
      this.take(p.id, queue);
    }
    let own = this.porters.get(p.id);
    // 看火的一天，排队的有座位了：挑起来，到了那边再放下
    if (own?.slot.queue && p.phase === 'entering') {
      own.slot.down = false;
      this.porters.delete(p.id);
      own = this.take(p.id, false);
    }
    if (!own) return;
    const { slot } = own;
    if (own.step === 'coming') {
      // 直接去坐的：走到放担子的地方旁边就放下。檐下排队的：站好了再放（担子就在他左手边）
      const walking = p.phase === 'entering' || p.phase === 'queueing';
      if (!walking || p.x <= Math.min(this.queueX, slot.at)) {
        own.step = 'down';
        slot.down = true;
      }
    }
    // 走的时候：从座位过来，走到担子旁边挑起来；在檐下等不及走掉的本来就站在右边，一动身就挑起来
    if (own.step === 'down' && p.phase === 'leaving' && p.x >= slot.at) {
      own.step = 'going';
      slot.down = false;
    }
  }

  /** 给这位大叔找一个空着的地方；都占着就没有担子 */
  private take(id: number, queue: boolean): Porter | undefined {
    const slot = this.slots.find((s) => s.owner === null && (!this.tend || s.queue === queue));
    if (!slot) return undefined;
    slot.owner = id;
    const own: Porter = { slot, step: 'coming' };
    this.porters.set(id, own);
    return own;
  }

  private draw(s: Slot, ran: number): void {
    if (s.owner === null && s.t <= 0) return;
    // 肩上那副和地上这副是同一刻换的：放下时马上就是实的，只往下落一小段；挑起来时马上没有。不然担子会凭空消失，或者多出一副
    s.t = s.down ? Math.min(1, s.t + ran / MOVE_MS) : 0;
    // 挑走了：地方空出来给下一位
    if (!s.down && s.t <= 0 && this.porters.get(s.owner ?? 0)?.step !== 'coming') s.owner = null;
    s.img?.setVisible(s.t > 0).setY(s.y - LIFT * (1 - s.t));
    s.shadow?.setVisible(s.t > 0).setAlpha(s.t * SHADOW.alpha);
  }
}
