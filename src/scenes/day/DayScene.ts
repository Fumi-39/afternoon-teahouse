// 营业画面（一天）：开门前的小对话 → 今天的目标 → 营业（第 1 天第一次玩有手把手教学）→ 打烊结算。
// 规则全在 DaySim 里（docs/rules.md），这里只管：把玩家点的东西告诉规则，再按规则返回的事件播动画和声音。
import Phaser from 'phaser';
import { DaySim } from '../../game/rules/daySim';
import type { BoatState, CustomerState, DayEvent, DayPlan, DayResult, DayState, ItemId, Spot, TeaId } from '../../game/rules/types';
import { chapterOf, dayMusic } from '../../data/chapters';
import { CH2_CATALOG } from '../../data/ch2/catalog';
import { CH2_HINTS, PAVILION_WORDS } from '../../data/ch2/hints';
import { STORY_FIRST } from '../../data/ch2/map';
import { AZHOU_FROM, CH2_FIRST_DAY, PAVILION_WEATHER } from '../../data/ch2/pavilionDays';
import { CH2_STORY } from '../../data/ch2/story';
import { HINTS, STORY, TUTORIAL } from '../../data/lines';
import { storyAfter } from '../../data/stories';
import { isDebug } from '../../env';
import { dayInfo, isPavilion, nextDay } from '../../game/dayPlans';
import { isHoneyed as isHoneyedItem, itemTexture, warmStoryImages } from '../../game/images';
import { dayCleared } from '../../game/progress';
import { buyableCount, isActive, planWithShop } from '../../game/shop';
import { phonoNote, placeSeedDishes, placeShopDecor, type ShopDecor } from './shopDecor';
import { hasSeen, recordDay, rememberSeen, services } from '../../game/services';
import { musicFor } from '../../game/sound';
import { COLOR, button, text } from '../../ui/widgets';
import { openSettings } from '../settingsPanel';
import { AzhouView } from './AzhouView';
import { BoatCards } from './BoatCards';
import { BoatView } from './BoatView';
import { PavilionFx } from './PavilionFx';
import { PorterLoad, type PorterPose } from './PorterLoad';
import { placePavilion } from './pavilion';
import { placePavilionDecor } from './pavilionDecor';
import { RiverStage } from './RiverStage';
import { computeLayout, computePavilionLayout, COUNTER_TOP, DOOR_COVER, ROOM_W, type DayLayout } from './dayLayout';
import { COLD_TINT, CounterView, TEAS, type CounterHit } from './CounterView';
import { CustomerView } from './CustomerView';
import { HintQueue, isPair, learnedFrom, tableGuestsGone, tendGap, type HintJob } from './hintQueue';
import { HUD_H, Hud } from './Hud';
import { Pointer, Toast, noteDialog, openPanel, petals, resultsPanel, storyDialog } from './panels';


type Stage = 'intro' | 'business' | 'closing' | 'results';
type TutStep = 'arrive' | 'canister' | 'kettle' | 'brewing' | 'place' | 'pick' | 'give' | 'paid' | 'talk';
type Pt = { x: number; y: number };

/** 茶亭里的一条第一次提示：说什么、小手指哪里（轮到它说的时候再定） */
interface PavilionHint extends HintJob {
  msg: string | (() => string);
  pointAt?: Pt | (() => Pt);
  fromBelow: boolean;
}

/** 第一次的提示说多久 */
const HINT_MS = 3800;
/** 茶亭里解释「刚才点错了」的几句：这么久还没轮到就不说了，免得像在说后来做对的那一下 */
const WRONG_TTL_MS = 2000;
/** 茶亭里说刚走的那条船：过了这么久还没轮到就不说了 */
const LEFT_TTL_MS = 4000;

/** 一样东西飞过去要多久 */
const FLY_MS = 320;
/** 茶落到客人桌上（FLY_MS - 40 响「放下」）以后，再隔一小会儿客人才高兴、付钱：两个声音分开听得清 */
const PAID_DELAY_MS = FLY_MS + 100;
/** 装上船牌要多久落下：比端给客人快一点，连着装三样时手感利落 */
const LOAD_MS = 240;
/** 最后一样落到牌上以后，隔一小会儿再盖「满」字印、付钱 */
const LOAD_PAID_MS = LOAD_MS + 160;
/** 第二章第 1 天小对话说完，小铜铃挂上去、晃两下，看清了再出目标单 */
const BELL_MS = 1100;
/** 茶亭里的茶罐，从左到右（第一章是 CounterView 的 TEAS） */
const PAVILION_TEAS: TeaId[] = ['red', 'smokedBean'];
/** 能淋蜜的（原味）和淋好了的：第一章桂花糕，第二章糖藕 */
const isPlain = (item: ItemId | null): boolean => item === 'osmanthus' || item === 'lotus';
const isHoneyed = (item: ItemId | null): boolean => item !== null && isHoneyedItem(item);

export class DayScene extends Phaser.Scene {
  private plan!: DayPlan;
  private sim!: DaySim;
  private L!: DayLayout;
  private counter!: CounterView;
  private hud!: Hud;
  private toast!: Toast;
  private pointer!: Pointer;
  private readonly views = new Map<number, CustomerView>();
  private selected: Spot | null = null;
  /** 拿在手上的是蜜罐（先点蜜罐、再点出餐台上的桂花糕那种淋法，docs/rules.md 3.7）；这时 selected 是 null */
  private potHeld = false;
  /** 「要淋蜜的」第一次提示正指着蜜罐（到 until 为止），说的是出餐台第 slot 格的桂花糕 */
  private potHint: { until: number; slot: number } | null = null;
  private stage: Stage = 'intro';
  /** 现在盖着的弹窗（有弹窗时营业时间不走） */
  private modal: string | null = null;
  private speed = 1;
  private tut: TutStep | null = null;
  private tutCustomer = -1;
  private tutServe = 0;
  /** 每个座位后面的小圆凳 */
  private stools: Phaser.GameObjects.Image[] = [];
  /** 教学：泡好的那一杯在哪个泡茶位 */
  private tutBrew = 0;
  private lastTip = 0;
  /** 第一次的提示正在显示，到这个时间为止（这期间别的小提醒不插嘴，下一条第一次提示排在后面） */
  private hintUntil = 0;
  /** 第一次的提示到时间收起小手的计时（拿起蜜罐时要提前换成下一步，得能取消它） */
  private hintHide?: Phaser.Time.TimerEvent;
  private remainingShown = -1;
  private layoutW = 0;
  /** 画面被盖住时停下了，等露出来再弹「休息一下」 */
  private pendingPause = false;
  /** 这一天的成绩记进存档了没有（打烊那一刻就记，只记一次） */
  private recorded: DayResult | null = null;
  /** 进来的时候是竖着拿的（画面按竖屏的宽度排的）：横过来以后、还没开门营业，就按横屏重新排一次 */
  private builtCovered = false;
  /** 正在倒掉的是凉了的东西（飞去小木桶的那一个也画成凉的颜色） */
  private discardingCold = false;
  private dayData: { day?: number } = {};
  /** 小铺的装修和留声机（docs/rules.md 第 10 节） */
  private decor: ShopDecor = { phono: null };
  /** 留声机下一个音符什么时候冒、冒到第几个 */
  private nextNote = 0;
  private noteN = 0;
  /** 第二章的茶亭（有陶壶或船，dayPlans.ts 的 isPavilion）。下面这几样第一章都是空的 */
  private pavilion = false;
  private boatView: BoatView | null = null;
  private cards: BoatCards | null = null;
  /** 竹帘、雾、光、叶子；埠头边的阿舟（第 2 天起）；挑担大叔的担子。都只用 sync 给的毫秒走，暂停就停 */
  private fx: PavilionFx | null = null;
  private azhou: AzhouView | null = null;
  private porterLoad: PorterLoad | null = null;
  /** 后四天河上新添的：雾里喊话、船伯的船、天气的颜色 */
  private river: RiverStage | null = null;
  /** 檐下的小铜铃（第二章；没有这张图是 null） */
  private bell: Phaser.GameObjects.Image | null = null;
  /** 先点船牌、再点出餐台上的东西那种装法：拿起来的是第几块牌（还没算接下） */
  private cardHeld: number | null = null;
  /** 茶亭里的第一次提示在这里排队（hintQueue.ts）；第一章不用 */
  private hints!: HintQueue<PavilionHint>;
  /** 提前收起正说着的那一条（putHint 给的） */
  private closeHint: (() => void) | null = null;
  /** 客人走光、船还等着：这一天已经说过「船再等一小会儿」了 */
  private lastCallSaid = false;
  /** 上一帧：阿舟送篮子去了、炉子正空着（从没有到有的那一刻才提一句，不是每帧都排） */
  private tendGapWas = false;
  /** 提示的话：茶亭里有几句不一样（data/ch2/hints.ts） */
  private words: typeof HINTS = HINTS;
  /** 这一天有哪几罐茶，从左到右 */
  private teas: TeaId[] = TEAS;
  /** 左上角、目标单上写的（「第 3 天」；第二章写章内的第几天，不写内部编号），和这一天的名字 */
  private dayLabel = '';
  private dayTitle = '';
  private onVisibility = () => {
    if (document.hidden) this.autoPause();
  };

  constructor() {
    super('Day');
  }

  create(data: { day?: number }): void {
    // Phaser 会重复用同一个场景对象：每次进来都要把上一次的东西清掉
    // 小铺买的东西（docs/rules.md 第 10 节）：开门前算进今天的设定（泡茶快、蒸得快、两层蒸笼、耐心多、小费多）
    const info = dayInfo(data.day);
    const base = planWithShop(info.plan, services.save);
    this.dayLabel = info.label;
    this.dayTitle = info.title;
    this.pavilion = isPavilion(base);
    this.words = this.pavilion ? PAVILION_WORDS : HINTS;
    this.teas = this.pavilion ? PAVILION_TEAS : TEAS;
    // 教学已经学过了（第 1 天手把手教完、第 2 天以后打完过一次）：教学用的那位客人就是普通客人（会等、会掉耐心），
    // 不然再玩时她永远不急
    this.plan =
      hasSeen(`tut-${base.day}`)
        ? { ...base, customers: base.customers.map((c) => ({ ...c, tutorial: false })) }
        : base;
    this.sim = new DaySim(this.plan, { relaxed: services.save.settings.relaxed, catalog: this.pavilion ? CH2_CATALOG : undefined });
    this.views.clear();
    this.selected = null;
    this.potHeld = false;
    this.potHint = null;
    this.boatView = null;
    this.cards = null;
    this.fx = null;
    this.azhou = null;
    this.porterLoad = null;
    this.river = null;
    this.bell = null;
    this.cardHeld = null;
    this.closeHint = null;
    this.lastCallSaid = false;
    this.tendGapWas = false;
    this.hints = new HintQueue<PavilionHint>({
      seen: hasSeen,
      remember: rememberSeen,
      show: (h) => {
        // 上一条的小手先收干净：画面冻住过（锁屏、来电话）的话，钟已经走过去了，它自己的计时器还没到
        this.closeHint?.();
        this.closeHint = this.putHint(h.msg, h.pointAt, h.fromBelow);
        return HINT_MS;
      },
      hide: () => this.closeHint?.(),
    });
    this.stage = 'intro';
    this.modal = null;
    this.speed = 1;
    this.tut = null;
    this.tutCustomer = -1;
    this.lastTip = 0;
    this.hintUntil = 0;
    this.hintHide = undefined;
    this.remainingShown = -1;
    this.pendingPause = false;
    this.recorded = null;
    this.dayData = data;
    this.builtCovered = this.isCovered();

    const W = this.scale.width;
    const H = this.scale.height;
    this.layoutW = W;
    this.L = this.pavilion
      ? computePavilionLayout(W, H, this.game.canvas, { lotus: this.plan.board !== undefined })
      : computeLayout(W, H, this.game.canvas, this.plan.steamers?.length ?? 0, this.plan.honey === true);
    this.makeGlow();

    // 小铺买的、现在用着的
    const has = (id: string) => isActive(services.save, id);
    let shadeable: Phaser.GameObjects.Image[] = [];
    if (this.pavilion) {
      // 茶亭：河景、柱子、屋檐（pavilion.ts）；没有门，客人从屏幕右边走进来
      const art = placePavilion(this, this.L);
      const pavDecor = placePavilionDecor(this, this.L, art, has);
      shadeable = pavDecor.shadeable;
      this.fx = new PavilionFx(this, this.L, art, PAVILION_WEATHER[this.plan.day] ?? 'clear', { plan: this.plan, lamps: pavDecor.lamps });
      this.porterLoad = new PorterLoad(this, this.L, this.plan.tend !== undefined);
      this.bell = art.bell;
    } else {
      // 背景：店堂铺满（靠右放，门整个露出来），柜台盖在下面（柜台上沿在 68%，见 STYLE.md 第 6 节）
      this.add.image(this.L.roomLeft, 0, 'room').setOrigin(0, 0).setDepth(0);
      // 右门板和它右边的墙再画一遍，盖在客人上面：客人走出门就被门板挡住（不是走到屏幕边上才消失）
      this.add.image(this.L.roomLeft, 0, 'room').setOrigin(0, 0).setCrop(DOOR_COVER, 0, ROOM_W - DOOR_COVER, H).setDepth(15);
    }
    const counterImg = this.add.image(W / 2, COUNTER_TOP, 'counter').setOrigin(0.5, 0).setDepth(30);
    // 每个座位：茶桌，和桌子后面的小圆凳（有人坐着时藏起来，坐姿图自己带着凳子）
    // （坐姿图里的凳子比单画的凳子宽一点、矮一点、凳脚高一点：横着放大 1.1 倍、竖着 0.96 倍、抬高 7，
    //   两道箍和凳面边都对上，客人坐下、站起来换图时凳子不跳）
    this.stools = this.L.seatX.map((x) =>
      this.add.image(x, this.L.seatFeetY - 7 * this.L.ss, 'stool').setOrigin(0.5, 1).setScale(this.L.ss * 1.1, this.L.ss * 0.96).setDepth(9),
    );
    const tables = this.L.seatX.map((x) => this.add.image(x, this.L.tableBottom, 'table').setOrigin(0.5, 1).setScale(this.L.ss).setDepth(20));
    // 小铺买的东西：装修、留声机、瓜子小碟摆在店堂里；铜壶、旺火、双层蒸笼画在柜台上
    // 店堂里的装修、留声机留在老店，不搬到茶亭（docs/ch2_design.md 第 9 节）
    this.decor = this.pavilion ? { phono: null } : placeShopDecor(this, this.L, has);
    this.nextNote = 0;
    this.noteN = 0;
    if (has('dish')) placeSeedDishes(this, this.L);
    this.counter = new CounterView(this, this.L, this.plan.steamers ?? [], {
      layers: this.plan.steamLayers,
      fire: has('fire') && (this.plan.steamers?.length ?? 0) > 0,
      kettle: has('kettle') ? 'kettle_brass' : undefined,
      ...(this.pavilion ? { teas: this.teas, pot: this.plan.pot, board: this.plan.board, goodCoal: has('charcoal') } : {}),
    });
    if (this.plan.boats) {
      const boatView = new BoatView(this, this.L);
      this.boatView = boatView;
      this.cards = new BoatCards(this, this.L);
      // 船家先说，阿舟等他说完再开口
      const tend = this.plan.tend !== undefined;
      if (this.plan.day >= AZHOU_FROM || tend) this.azhou = new AzhouView(this, this.L, boatView, { day: this.plan.day, tend });
      if (this.fx && this.porterLoad) {
        this.river = new RiverStage(this, this.L, this.plan, {
          boats: boatView, azhou: this.azhou, cards: this.cards, fx: this.fx, views: this.views, counter: this.counter, porters: this.porterLoad,
          furniture: { counter: counterImg, seats: [...this.stools, ...tables], decor: shadeable },
        });
      }
    }
    this.hud = new Hud(this, this.L, this.plan, () => this.openPause(), this.dayLabel);
    // 提示条只在左上角纸牌和「还有 N 位客人」中间显示，不盖住它们
    const band = { left: this.L.hudX + this.L.hudW + 16, right: this.hud.remainingLeft() - 16 };
    this.toast = new Toast(this, () => band);
    this.pointer = new Pointer(this);
    if (isDebug) this.debugButtons();

    this.input.on('pointerdown', this.onPointer, this);
    this.scale.on('resize', this.onResize, this);
    document.addEventListener('visibilitychange', this.onVisibility);
    this.events.once('shutdown', () => {
      this.scale.off('resize', this.onResize, this);
      document.removeEventListener('visibilitychange', this.onVisibility);
      this.input.off('pointerdown', this.onPointer, this);
      this.boatView = null;
      this.cards = null;
      this.fx = null;
      this.azhou = null;
      this.porterLoad = null;
      this.river = null;
      this.bell = null;
      for (const v of this.views.values()) v.destroy();
      this.views.clear();
    });

    this.cameras.main.fadeIn(300, 0x3b, 0x26, 0x18);
    this.preloadStory();
    const { day } = this.plan;
    const story = STORY[day] ?? CH2_STORY[day];
    if (story && !hasSeen(`story-${day}`)) {
      this.modal = 'story';
      // 第二章第 1 天：小满在柜子里翻出小铜铃，外婆说「挂檐下吧」：话说完才挂上去，先藏着
      const hang = day === CH2_FIRST_DAY ? this.bell : null;
      hang?.setVisible(false);
      // 他看火的时候就站在帘子里面，不能同时有两个阿舟（不看火的站在埠头，开门前帘子挡着）
      const guest = this.plan.tend && story.some((l) => l.who === '阿舟') ? this.azhou : null;
      guest?.setAway(true);
      const done = () => {
        rememberSeen(`story-${day}`);
        guest?.setAway(false);
        if (hang) this.hangBell(hang, () => this.showOpen());
        else this.showOpen();
      };
      // 第二章才传第几天（学生妹妹换了衣服）
      this.time.delayedCall(350, () => (this.pavilion ? storyDialog(this, story, done, day) : storyDialog(this, story, done)));
    } else {
      this.showOpen();
    }
  }

  /** 小铜铃挂到檐下，轻轻晃两下，再接着往下走（这时候还没开门，不会暂停，用 tween 就行） */
  private hangBell(bell: Phaser.GameObjects.Image, next: () => void): void {
    const y = bell.y;
    bell.setVisible(true).setAlpha(0).setY(y - 14);
    this.tweens.add({ targets: bell, alpha: 1, y, duration: 220, ease: 'Quad.out' });
    // 越晃越小，最后停在正中
    this.tweens.addCounter({
      from: 0, to: 1, delay: 160, duration: BELL_MS - 260,
      onUpdate: (tw) => {
        const k = tw.getValue() ?? 1;
        bell.setAngle(Math.sin(k * Math.PI * 4) * 13 * (1 - k));
      },
      onComplete: () => bell.setAngle(0),
    });
    this.time.delayedCall(BELL_MS, next);
  }

  // ---------------- 开门 ----------------

  private showOpen(): void {
    this.modal = 'open';
    openPanel(this, this.plan, this.dayTitle, () => {
      this.modal = null;
      this.startBusiness();
    }, this.dayLabel);
  }

  private startBusiness(): void {
    this.stage = 'business';
    // 茶亭：竹帘这时候才卷上去
    this.fx?.open();
    services.audio.playSfx('jingleOpen');
    services.audio.playMusic(musicFor(dayMusic(this.plan.day), 'business'));
    if (this.plan.day === 1 && !hasSeen('tut-1')) {
      // 手把手教学：先只来奶奶一位（她的耐心不会掉），教完再让别的客人进门
      this.sim.holdArrivals(true);
      this.tut = 'arrive';
      this.toast.show('第一位客人来啦！', 0);
    } else {
      this.toast.show('开门营业啦！', 2000);
    }
  }

  // ---------------- 每一帧 ----------------

  update(_time: number, delta: number): void {
    // 竖着拿的时候进来的：横过来、屏幕尺寸更新完以后，按横屏重新排（还没开门，什么都不会丢）
    if (this.builtCovered && !this.isCovered() && this.stage === 'intro' && this.modal !== 'relayout') {
      this.modal = 'relayout';
      // 等重排的这一会儿不让点（开门面板的按钮自己接点击，modal 拦不住）；重启场景时输入会自己打开
      this.input.enabled = false;
      this.time.delayedCall(450, () => this.scene.restart(this.dayData));
      return;
    }
    /** 这一帧营业时间走了多少（暂停、盖住、打烊以后是 0）：河上的船跟着停 */
    let ran = 0;
    if (this.stage === 'business' && !this.modal) {
      if (this.isCovered()) {
        // 竖着拿、引导页盖着：时间先停住（「请横过来」盖在上面），横回来再弹「休息一下」
        // （不在竖着的时候画暂停面板：那时屏幕尺寸不对，横回来面板会错位）
        this.pendingPause = true;
      } else if (this.pendingPause) {
        this.pendingPause = false;
        // 转屏后屏幕尺寸要过一会儿才更新完，等一下再画
        this.modal = 'turning';
        this.time.delayedCall(450, () => {
          if (this.modal === 'turning') this.modal = null;
          this.openPause();
        });
      } else {
        // 切回来时一帧可能很长：最多算 0.1 秒，免得一下子跳过一大段
        const dt = Math.min(delta, 100) * this.speed;
        ran = dt;
        this.handle(this.sim.tick(dt));
        if (this.sim.finished) this.closeShop();
        else if (this.pavilion) this.hints.pump(this.time.now, Math.min(delta, 100));
      }
    } else if (this.stage === 'closing' || this.stage === 'results') {
      // 打烊了，最后那条船接着划远（不会停在河中间）
      ran = Math.min(delta, 100);
    }
    // 每问一次 sim.state 就整个抄一份，这一帧里要用的都用这一份
    const st = this.sim.state;
    if (ran > 0 && this.pavilion && this.stage === 'business') {
      this.lastCall(st);
      this.tendHint(st);
    }
    for (const c of st.customers) this.views.get(c.id)?.update(c, st.nowMs);
    this.boatView?.sync(st.boat ?? null, ran);
    this.cards?.sync(st.boat ?? null, ran);
    this.fx?.sync(ran, this.boatView?.poses());
    this.azhou?.sync(ran);
    if (this.porterLoad) this.syncPorters(this.porterLoad, st.customers, ran);
    this.river?.sync(ran, st);
    // 留声机：门口有人排队时放曲子，一个一个冒音符（暂停、弹窗时不冒；竖着拿、「请横过来」盖着时时间停住，也不冒）
    const phono = this.decor.phono;
    const running = this.stage === 'business' && !this.modal && !this.pendingPause && !this.isCovered();
    if (phono && running && this.time.now >= this.nextNote) {
      if (st.customers.some((c) => c.phase === 'queued' || c.phase === 'queueing')) {
        phonoNote(this, phono, this.noteN++);
        this.nextNote = this.time.now + 700;
      }
    }
    // 拿着的东西没了（被倒掉、端走了）：放下
    if (this.selected && this.itemAt(this.selected, st) === null) this.select(null);
    this.counter.sync(st, this.plan.brewMs, this.selected, this.potHeld);
    const remaining =
      st.waitingToArrive +
      st.customers.filter((c) => c.phase === 'entering' || c.phase === 'ordering' || c.phase === 'waiting' || c.phase === 'drinking' || c.phase === 'queueing' || c.phase === 'queued').length;
    if (remaining !== this.remainingShown) {
      this.remainingShown = remaining;
      this.hud.setRemaining(remaining);
    }
  }

  /** 挑担大叔们这一帧走到哪里了，告诉担子；担子决定谁正挑着，再告诉人（要先更新完客人的位置） */
  private syncPorters(load: PorterLoad, customers: readonly CustomerState[], ran: number): void {
    const porters: PorterPose[] = [];
    for (const c of customers) {
      const v = c.kind === 'porter' ? this.views.get(c.id) : undefined;
      if (v) porters.push({ id: c.id, phase: c.phase, ...v.stand() });
    }
    load.sync(ran, porters);
    for (const p of porters) this.views.get(p.id)?.setCarrying(load.isCarrying(p.id));
  }

  /** 画面被盖住了：竖着拿（「请横过来」）、引导页 */
  private isCovered(): boolean {
    return document.body.classList.contains('guide-open') || window.matchMedia('(orientation: portrait)').matches;
  }

  /** 切到别的 App、锁屏：自动暂停（回来时看到「休息一下」，点继续才接着营业） */
  private autoPause(): void {
    if (this.stage !== 'business' || this.modal) return;
    if (this.isCovered()) this.pendingPause = true;
    else this.openPause();
  }

  private openPause(): void {
    if (this.stage !== 'business' || this.modal) return;
    this.modal = 'pause';
    const opts = {
      inDay: true,
      onClose: () => {
        this.modal = null;
      },
      onRestart: () => this.leave(() => this.scene.restart({ day: this.plan.day })),
      onHome: () => this.leave(() => this.goHome()),
      onRelaxed: (on: boolean) => {
        this.handle(this.sim.setRelaxed(on));
        // 船停着的时候开关：船等不等变了，靠岸时说的那句也跟着换
        const b = this.sim.state.boat;
        if (b?.phase === 'docked') this.hintDocked(b.trip);
      },
    };
    openSettings(this, opts);
  }

  /** 不玩这一天了：回这一章的地图 */
  private goHome(): void {
    this.scene.start('Map', { chapter: chapterOf(this.plan.day) });
  }

  private leave(go: () => void): void {
    // 只走一次：淡出的这一会儿接着点别的按钮（结算面板点了「回到地图」又点「再玩一次」），
    // 不再登记第二次，不然两个场景会同时跑起来（Astra 审查 D7 第 1 条）。
    // 输入也先关上（结算、暂停面板的按钮自己接点击，modal 拦不住）；进下一个场景时 Phaser 会自己打开
    if (this.modal === 'leaving') return;
    this.modal = 'leaving';
    this.input.enabled = false;
    this.cameras.main.fadeOut(280, 0x3b, 0x26, 0x18);
    this.cameras.main.once('camerafadeoutcomplete', go);
  }

  /** 屏幕宽度变了（转屏、工具栏伸缩）：不重排，整个画面缩放、居中，营业不受影响 */
  private onResize(): void {
    const cam = this.cameras.main;
    const w = this.scale.width;
    cam.setZoom(Math.min(1, w / this.layoutW));
    cam.centerOn(this.layoutW / 2, this.scale.height / 2);
  }

  // ---------------- 玩家点了哪里 ----------------

  private onPointer(p: Phaser.Input.Pointer, over: Phaser.GameObjects.GameObject[]): void {
    // 点在按钮、弹窗上的不算
    if (over.length > 0 || this.stage !== 'business' || this.modal) return;
    const x = p.worldX;
    const y = p.worldY;
    // 船牌最先看：它盖住了柜台后沿一截，挨着第一张桌子，整块都要点得准
    const card = this.cards?.cardAt(x, y) ?? null;
    if (card !== null) {
      this.tapCard(card);
      return;
    }
    // 正在收走的牌还看得见（装满的要停一会儿）：点在它上面不算，不然点到的是牌底下的茶罐、水壶
    if (this.cards?.leavingAt(x, y)) return;
    // 泡茶位、蒸笼上方的进度圈伸到了柜台上沿以上（和茶桌腿叠在一起）：点在圈上算点这杯茶（这笼点心），不算点客人
    const ring = this.counter.ringAt(x, y, this.selected !== null || this.potHeld);
    if (ring !== null) {
      this.tapCounter(ring);
      return;
    }
    // 柜台上沿以上：先看是不是点在坐着的客人的气泡上，再看桌子那一列（柜台的判定范围往上多留了一点，不能抢走桌子）。
    // 气泡比桌子那一列宽：最右边那位的气泡右边一截不在任何一列里（v0.3.4）；左边两位的气泡右边一截伸到了
    // 右边那张桌子的一列里（点三样的气泡更宽，第 5 天），点在那一截要算点气泡的主人，所以气泡先看。
    // 好几个气泡叠在一起（等久了说的话很长时）：右边座位的气泡画在上面，算右边那位
    if (y < COUNTER_TOP) {
      let bubbleHit = -1;
      for (const v of this.views.values()) {
        const s = v.bubbleSeat(x, y);
        if (s !== null && s > bubbleHit) bubbleHit = s;
      }
      if (bubbleHit >= 0) {
        this.tapSeat(bubbleHit);
        return;
      }
      const tableHalf = (this.textures.get('table').getSourceImage().width / 2) * this.L.ss;
      const seat = this.L.seatX.findIndex((sx) => Math.abs(x - sx) <= tableHalf);
      if (seat >= 0) {
        this.tapSeat(seat);
        return;
      }
    }
    const hit = this.counter.hitTest(x, y);
    // 点在站着的客人身上（门口排队的、门口生气要走的、进门出门走路的）：他们的腿伸到了小木桶的判定范围里
    // （柜台上沿往上多留的那一截），这一下不算点小木桶，免得手上的东西被倒掉。门口排队的说一句为什么不能端给他。
    // 点到蒸笼照常算蒸笼（SE 上门口的人整个站在蒸笼那一列上面；点蒸笼不会丢东西）
    const standing = y < COUNTER_TOP ? this.standingAt(x, y) : null;
    if (hit?.type === 'bucket' && standing === 'queue') {
      this.tapQueued();
      return;
    }
    // 走路经过的客人：手上拿着东西时才挡（这一下会把它倒掉），轻轻响一声，再点一下就好；空着手照常算点小木桶
    if (hit?.type === 'bucket' && standing === 'walk' && this.selected) {
      services.audio.playSfx('tap');
      return;
    }
    if (hit) {
      this.tapCounter(hit);
      return;
    }
    if (y < COUNTER_TOP) {
      // 座位那一列先算（窄屏上门口离最右边那张桌子很近，点那位客人的点单气泡还是给他上菜）
      const seat = this.seatAt(x);
      if (seat !== null) this.tapSeat(seat);
      else if (standing === 'queue') this.tapQueued();
    }
  }

  /** 点了门口排队的客人：轻轻响一声（提示可能正好不说：别的提示还没看完、刚说过），再说为什么还不能端给他 */
  private tapQueued(): void {
    services.audio.playSfx('tap');
    this.tip(this.words.queueWait);
  }

  /** 点在哪位站着的客人身上（见 CustomerView.standingHit）：门口排队的优先 */
  private standingAt(x: number, y: number): 'queue' | 'walk' | null {
    let found: 'queue' | 'walk' | null = null;
    for (const v of this.views.values()) {
      const h = v.standingHit(x, y);
      if (h === 'queue') return h;
      found ??= h;
    }
    return found;
  }

  private seatAt(x: number): number | null {
    const xs = this.L.seatX;
    const half = (xs.length > 1 ? xs[1] - xs[0] : 300) / 2;
    for (let i = 0; i < xs.length; i++) if (Math.abs(x - xs[i]) <= half) return i;
    return null;
  }

  private tapCounter(hit: CounterHit): void {
    const st = this.sim.state;
    switch (hit.type) {
      case 'canister':
        if (!this.tutAllows(`canister:${hit.tea}`)) return;
        this.handle(this.sim.tapCanister(hit.tea));
        break;
      case 'kettle':
        if (!this.tutAllows('kettle')) return;
        this.handle(this.sim.tapKettle());
        break;
      case 'brew': {
        const slot = st.brew[hit.index];
        if (slot.phase === 'empty') {
          this.select(null);
          return;
        }
        if (!this.tutAllows(`brew:${hit.index}`)) return;
        // 凉了的茶（docs/rules.md 3.8）：点一下是拿起来（再点小木桶倒掉），不往出餐台放，免得占着出餐台
        if (slot.phase === 'ready' && st.heat.brew[hit.index]?.cold) {
          this.toggle({ at: 'brew', index: hit.index });
          break;
        }
        const holding = this.selected?.at === 'brew' && this.selected.index === hit.index;
        // 泡好了：点一下放到出餐台（不用再点出餐台；泡着时就拿在手上的，泡好后点它也一样放过去）。
        // 出餐台满了就拿在手上（拿着的再点一下：放下），可以直接端给客人或倒掉。
        // 手上拿着别的东西时，放这一杯不会把手上的换掉（小克定的：高手常常拿着一杯、顺手把另一杯放过去）
        if (slot.phase === 'ready' && !this.plan.autoToCounter && (!holding || st.serve.includes(null))) {
          const r = this.sim.moveToCounter(hit.index);
          this.handle(r.events);
          if (!r.ok) this.toggle({ at: 'brew', index: hit.index });
          break;
        }
        // 还在泡的、只放了茶叶的：拿起来（可以倒掉）；拿着的再点一下：放下
        this.toggle({ at: 'brew', index: hit.index });
        break;
      }
      case 'steamer': {
        const slot = st.steam[hit.index];
        if (!slot) return;
        const here: Spot = { at: 'steam', index: hit.index };
        const holding = this.selected?.at === 'steam' && this.selected.index === hit.index;
        // 蒸好了：点一下放到出餐台（和泡好的茶一样）；出餐台满了就拿在手上，拿着的再点一下：放下。
        // 蒸笼里的在炉子上一直是热的（v0.4.5 起，docs/rules.md 3.8）；拿在手上的那一笼在规则里还在蒸笼上，也不凉。
        // 下面看 cold 的那一条留着：规则以后要是又让蒸笼里的凉，凉了的点一下是拿起来，再点小木桶倒掉
        if (slot.phase === 'ready') {
          if (!this.plan.autoToCounter && !st.heat.steam[hit.index]?.cold && (!holding || st.serve.includes(null))) {
            const r = this.sim.tapSteamer(hit.index);
            this.handle(r.events);
            if (!r.ok) this.toggle(here);
            break;
          }
          this.toggle(here);
          break;
        }
        // 空着：放上一笼开始蒸；在蒸：买了双层蒸笼还能多放一笼，不然摇一摇（手上拿着的东西都不放下）
        this.handle(this.sim.tapSteamer(hit.index).events);
        break;
      }
      case 'pot': {
        // 陶壶（docs/rules.md 12.2），和蒸笼一样：空着点一下开始煮；煮好了点一下倒一碗到出餐台，出餐台满了就拿在手上，
        // 拿着的再点一下放下；还在煮：摇一摇
        const pot = st.pot;
        if (!pot) return;
        const holding = this.selected?.at === 'pot';
        if (pot.phase === 'ready') {
          if (!holding || st.serve.includes(null)) {
            const r = this.sim.tapPot();
            this.handle(r.events);
            if (!r.ok) this.toggle({ at: 'pot', index: 0 });
            break;
          }
          this.toggle({ at: 'pot', index: 0 });
          break;
        }
        this.handle(this.sim.tapPot().events);
        break;
      }
      case 'board': {
        // 案板（12.3），和陶壶一样：空着点一下开始切；切好了点一下端到出餐台，出餐台满了就拿在手上，拿着的再点一下放下；
        // 还在切：晃一晃（手上拿着的东西都不放下）
        if (!this.plan.board) return;
        if (st.board && st.board.phase !== 'ready') {
          this.handle(this.sim.tapBoard().events);
          break;
        }
        const holding = this.selected?.at === 'board';
        if (!holding || st.serve.includes(null)) {
          const r = this.sim.tapBoard();
          this.handle(r.events);
          if (!r.ok) this.toggle({ at: 'board', index: 0 });
          break;
        }
        this.toggle({ at: 'board', index: 0 });
        break;
      }
      case 'serve':
        if (!st.serve[hit.index]) {
          this.select(null);
          return;
        }
        if (!this.tutAllows(`serve:${hit.index}`)) return;
        if (this.potHeld) {
          this.drizzleWithPot(hit.index);
          break;
        }
        // 拿着船牌：这一样装上那条船
        if (this.cardHeld !== null) {
          this.loadBoat({ at: 'serve', index: hit.index }, this.cardHeld);
          break;
        }
        this.toggle({ at: 'serve', index: hit.index });
        break;
      case 'honey': {
        // 淋蜜（docs/rules.md 3.7），两种顺序都行（Fumi 2026-12-20：先点蜜罐再点糕更像做菜，两种习惯都照顾到）：
        // ① 先点蜜罐（拿起来），再点出餐台上的原味桂花糕；② 先点出餐台上的原味桂花糕，再点蜜罐。
        // 淋好了桂花糕都拿在手上，再点客人就端过去
        if (this.potHeld) {
          // 拿着蜜罐再点它：放下
          services.audio.playSfx('tap');
          this.select(null);
          return;
        }
        const held = this.selected;
        const before = held ? this.itemAt(held) : null;
        // 空着手，或者拿着的不是原味桂花糕（茶、小笼包、热的淋蜜桂花糕）：拿起蜜罐（手上的那样放回原处）。
        // 热的淋蜜桂花糕也算：先点蜜罐的人淋完一块（那块拿在手上），再点蜜罐是要淋下一块（v0.3.5 复查时发现以前会响错音）
        const warmHoney = isHoneyed(before) && held !== null && !this.isCold(held);
        if (!held || (!isPlain(before) && !isHoneyed(before)) || warmHoney) {
          this.holdPot();
          return;
        }
        const r = this.sim.drizzle(held);
        if (r.ok) {
          this.handle(r.events);
          // 还拿在手上：重新选一下，客人气泡里跳的图换成淋了蜜的
          this.select(held);
          break;
        }
        this.counter.honeyNudge();
        services.audio.playSfx('wrong', { volume: 0.7 });
        if (r.reason === 'empty') this.select(null);
        // 还在蒸笼里的原味桂花糕：说先放到出餐台上（蒸笼里的不会凉，v0.4.5 起；看 isCold 的那一支留着，以防规则再变）
        else if (r.reason === 'notOnCounter') this.tip(!isPlain(before) ? this.words.honeyCakeOnly : this.isCold(held) ? this.words.honeyCold : this.words.honeyOnCounter);
        // 已经淋过蜜的：还热就说「可以端过去」，凉了就说倒掉（规则先看是不是原味、再看凉没凉，所以这里自己看一眼）
        else if (r.reason === 'notPlain') this.tip(!isHoneyed(before) ? this.words.honeyCakeOnly : this.isCold(held) ? this.words.cooledHeld : this.words.honeyAgain);
        else if (r.reason === 'cold') this.tip(this.words.honeyCold);
        break;
      }
      case 'bucket': {
        if (!this.tutAllows('bucket')) return;
        // 拿着蜜罐点小木桶：蜜罐不能倒，放下就好
        if (this.potHeld) {
          services.audio.playSfx('tap');
          this.select(null);
          return;
        }
        if (!this.selected) {
          this.counter.bucketHop();
          this.tip(this.words.bucketFirst);
          return;
        }
        // 案板上切好的一碟：倒掉没有意义（12.3），放下就好
        if (this.selected.at === 'board') {
          services.audio.playSfx('tap');
          this.select(null);
          return;
        }
        this.discardingCold = this.isCold(this.selected);
        const r = this.sim.discard(this.selected);
        this.select(null);
        this.handle(r.events);
        this.discardingCold = false;
        break;
      }
    }
  }

  private tapSeat(seat: number): void {
    // 拿着船牌点客人那边：船牌放下（手上还有东西的话，照样端给他）
    const hadCard = this.cardHeld !== null;
    if (hadCard) {
      if (!this.selected) services.audio.playSfx('tap');
      this.holdCard(null);
    }
    const c = this.sim.state.customers.find((x) => x.seat === seat);
    if (!c) return;
    if (!this.selected) {
      // 拿着蜜罐点客人：蜜罐还拿着，说一句怎么淋
      if (this.potHeld) this.tip(this.words.honeyPot);
      else if (c.phase === 'waiting' && !this.tut && !hadCard) this.tip(this.words.pickFirst);
      return;
    }
    if (c.phase === 'drinking') {
      // 正喝着、还没续点（12.5）：东西还拿在手上
      this.tip(CH2_HINTS.drinking);
      return;
    }
    if (!this.tutAllows(`customer:${c.id}`)) return;
    const r = this.sim.serve(this.selected, c.id);
    if (r.ok) {
      // 教学：端过去了就进下一步（要在放下之前改，不然 select(null) 会以为是放下了、退回上一步）
      if (this.tut === 'give') this.tutStep('paid');
      this.select(null);
      this.handle(r.events);
      return;
    }
    if (r.reason === 'notWanted') {
      // 桂花糕端错了（原味的给了要淋蜜的，或者反过来）：说清楚差在哪里，不说笼统的那句
      const mixup = this.cakeMixup(c, this.selected);
      if (mixup) {
        this.views.get(c.id)?.shake();
        services.audio.playSfx('wrong');
        if (!hasSeen(mixup.id)) this.hint(mixup.id, mixup.msg, undefined, false, this.pavilion ? this.stillHolding(this.selected) : undefined, undefined, { ttl: WRONG_TTL_MS });
        else this.tip(mixup.msg);
      } else {
        this.handle(r.events);
      }
    } else if (r.reason === 'notReady') this.tip(this.words.notReady);
    else if (r.reason === 'empty') this.select(null);
    else if (r.reason === 'cold') {
      // 凉了：客人摇摇头（东西还拿在手上，可以去倒掉）
      this.views.get(c.id)?.shake();
      services.audio.playSfx('wrong');
      this.tip(this.words.coldServe);
    }
  }

  // ---------------- 船牌（docs/rules.md 12.4） ----------------

  /**
   * 点了一块船牌。两种装法都行：手上拿着东西 → 直接装上；空着手 → 拿起船牌（边框亮起来，还没算接下），
   * 再点出餐台上的东西装上。拿着的牌再点一下放下，点另一块就换过去。拿着蜜罐时点它：蜜罐放回去，换成拿牌
   */
  private tapCard(card: number): void {
    if (this.selected) {
      this.loadBoat(this.selected, card);
      return;
    }
    services.audio.playSfx('tap');
    const { boat } = this.sim.state;
    if (boat?.full) {
      // 装满了、还在往埠头划
      this.cards?.shake(card);
      this.tip(CH2_HINTS.boatFull);
      return;
    }
    if (boat?.cards[card]?.hidden) {
      // 雾里还没写出来的：不知道要什么，拿起来也没有东西能装，所以不拿
      this.cards?.shake(card);
      this.tip(CH2_HINTS.fogNotYet);
      return;
    }
    if (this.potHeld) this.select(null);
    const take = this.cardHeld !== card;
    this.holdCard(take ? card : null);
    if (take) this.hint('ch2-cardHeld', CH2_HINTS.cardHeld, undefined, false, () => this.cardHeld !== null, undefined, { rank: 0 });
  }

  private holdCard(card: number | null): void {
    this.cardHeld = card;
    this.cards?.setHeld(card);
  }

  /**
   * 把 spot 里的东西装上第 card 块牌。成了：手和牌都放下。
   * 不成（牌上没有、凉了）：牌摇摇头，东西拿在手上、船牌放下——和拿着蜜罐点了淋不了的东西一样，
   * 接着可以端给客人、倒掉，或者再点另一块牌，不会卡在「拿着船牌」里
   */
  private loadBoat(spot: Spot, card: number): void {
    const r = this.sim.load(spot, card);
    if (r.ok) {
      if (this.cardHeld !== null) this.hints.learned('ch2-cardHeld', this.time.now);
      this.holdCard(null);
      // 飞出去的起点要看这一样是不是拿在手上（抬高画的），所以先处理事件、再放下
      this.handle(r.events);
      if (this.isSelected(spot) || this.selected === null) this.select(null);
      return;
    }
    if (r.reason === 'empty') {
      this.select(null);
      return;
    }
    this.holdCard(null);
    if (!this.isSelected(spot)) this.select(spot);
    if (r.reason === 'notWanted') {
      this.handle(r.events);
      return;
    }
    this.cards?.shake(card);
    services.audio.playSfx('wrong');
    if (r.reason === 'cold') this.tip(CH2_HINTS.boatCold);
    else if (r.reason === 'notReady') this.tip(spot.at === 'brew' ? this.words.notReady : CH2_HINTS.notReady);
    else if (r.reason === 'noBoat') this.tip(CH2_HINTS.boatFull);
    else if (r.reason === 'foggy') this.tip(CH2_HINTS.fogNotYet);
  }

  private isSelected(spot: Spot): boolean {
    return this.selected !== null && this.selected.at === spot.at && this.selected.index === spot.index;
  }

  /**
   * 端过去的桂花糕和客人要的差在淋没淋蜜（docs/rules.md 3.7）：返回要说的那句（第一次是提示，以后是小提醒）；
   * 不是这种情况返回 null。手上的原味桂花糕不在出餐台上（出餐台满了、从蒸笼直接拿着的）要先放过去才能淋
   */
  private cakeMixup(c: CustomerState, held: Spot): { id: string; msg: string } | null {
    const item = this.itemAt(held);
    // 还没上的（同一样点了两份、上了一份的，还剩一份）
    const left = [...c.order];
    for (const it of c.served) {
      const k = left.indexOf(it);
      if (k >= 0) left.splice(k, 1);
    }
    // 糖藕（第二章）和桂花糕一样，只是说的话、记的编号另外一份
    const [plain, honeyed]: ItemId[] = item === 'lotus' || item === 'lotusHoney' ? ['lotus', 'lotusHoney'] : ['osmanthus', 'osmanthusHoney'];
    if (item === plain && left.includes(honeyed) && !left.includes(plain)) {
      return held.at === 'serve'
        ? { id: this.hintId('needHoney'), msg: this.words.needHoney }
        : { id: this.hintId('honeyOnCounter'), msg: this.words.honeyOnCounter };
    }
    if (item === honeyed && left.includes(plain) && !left.includes(honeyed)) {
      return { id: this.hintId('needPlain'), msg: this.words.needPlain };
    }
    return null;
  }

  /** 说糖藕的那几条提示另外编号（ch2-）：第一章看过桂花糕那一句的，到了茶亭还会再说一次 */
  private hintId(name: string): string {
    return `${this.pavilion ? 'ch2' : 'hint'}-${name}`;
  }

  /** 拿起蜜罐（手上拿着的那样放回原处）；第一次拿起时说一句怎么淋 */
  private holdPot(): void {
    services.audio.playSfx('tap');
    this.select(null);
    // 正拿着船牌：放下（反过来，拿着蜜罐点船牌时蜜罐也放回去），不然像同时拿着两样
    this.holdCard(null);
    this.potHeld = true;
    this.counter.setPotHeld(true);
    // 「要淋蜜的」那条第一次提示正指着蜜罐：蜜罐拿起来了，这条就算说完了，马上收掉，换成下一步，
    // 下一步整整说 3.8 秒（v0.3.5 第二轮复查：原来只用那条剩下的时间，拿得晚的话下一步一闪就没了，以后也不再说）。
    // 小手改指出餐台上的那块桂花糕；那块已经不在了或者凉了，小手就不指
    const ph = this.potHint;
    this.potHint = null;
    let at: { x: number; y: number } | undefined;
    if (ph && (this.pavilion ? this.hints.showing(this.hintId('honey')) : this.time.now < ph.until)) {
      if (this.pavilion) this.hints.learned(this.hintId('honey'), this.time.now);
      else {
        this.hintHide?.remove();
        this.hintHide = undefined;
        this.pointer.hide();
        this.hintUntil = 0;
      }
      if (isPlain(this.sim.state.serve[ph.slot]) && !this.isCold({ at: 'serve', index: ph.slot })) {
        at = { x: this.L.serveX[ph.slot], y: this.L.serveY + 6 };
      }
    }
    this.hint(this.hintId('potHeld'), this.words.honeyPot, at, at !== undefined, () => this.potHeld, undefined, { rank: 0 });
  }

  /**
   * 拿着蜜罐点了出餐台上的一样东西（先点蜜罐再点糕的淋法，docs/rules.md 3.7）：原味桂花糕就淋上，淋好了拿在手上
   * （再点客人就端过去，和先点糕再点蜜罐的一样）。淋不了的（淋过的、凉了的、不是桂花糕）：放下蜜罐、
   * 拿起这一样（和平常点别的东西换手一样），再说一句为什么
   */
  private drizzleWithPot(index: number): void {
    const spot: Spot = { at: 'serve', index };
    const item = this.itemAt(spot);
    const cold = this.isCold(spot);
    const r = this.sim.drizzle(spot);
    if (r.ok) {
      // 蜜罐由淋蜜的动画放回柜台上（不走 select 里放下的动画：那样会把淋的那一下停掉）
      this.potHeld = false;
      this.handle(r.events);
      this.select(spot);
      return;
    }
    services.audio.playSfx(r.reason === 'cold' ? 'wrong' : 'tap', r.reason === 'cold' ? { volume: 0.7 } : {});
    this.select(spot);
    // 规则先看是不是原味、再看凉没凉：凉了的淋蜜桂花糕、凉了的茶都是 notPlain，这里自己看一眼
    if (r.reason === 'cold') this.tip(this.words.honeyCold);
    else if (cold) this.tip(this.words.cooledHeld);
    else if (isHoneyed(item)) this.tip(this.words.honeyAgain);
    else this.tip(this.words.honeyCakeOnly);
  }

  private toggle(spot: Spot): void {
    const same = this.selected && this.selected.at === spot.at && this.selected.index === spot.index;
    services.audio.playSfx('tap');
    this.select(same ? null : spot);
  }

  private select(spot: Spot | null): void {
    // 拿起别的、或者什么都不拿：蜜罐放回柜台上
    if (this.potHeld) {
      this.potHeld = false;
      this.counter.setPotHeld(false);
    }
    this.selected = spot;
    const item = this.heldForPulse();
    for (const v of this.views.values()) v.pulse(item);
    this.cards?.pulse(item);
    // 教学：拿起来了就指客人；放下了就回去指茶
    if (this.tut === 'pick' && spot?.at === 'serve') this.tutStep('give');
    else if (this.tut === 'give' && !spot) this.tutStep('pick');
  }

  /** 拿在手上的东西（凉了的不算：客人都不要，气泡里的图不跳） */
  private heldForPulse(): ItemId | null {
    if (!this.selected || this.isCold(this.selected)) return null;
    return this.itemAt(this.selected);
  }

  /** 这一格里做好的东西凉了没有（docs/rules.md 3.8） */
  private isCold(spot: Spot): boolean {
    // 陶壶里的在炉子上一直是热的，案板上的不会凉（docs/rules.md 12.2、12.3）：heat 里没有它们
    if (spot.at === 'pot' || spot.at === 'board') return false;
    const h = this.sim.state.heat;
    const list = spot.at === 'brew' ? h.brew : spot.at === 'steam' ? h.steam : h.serve;
    return list[spot.index]?.cold === true;
  }

  private itemAt(spot: Spot, st: DayState = this.sim.state): ItemId | null {
    if (spot.at === 'serve') return st.serve[spot.index] ?? null;
    if (spot.at === 'pot') return st.pot && st.pot.phase !== 'idle' ? st.pot.item : null;
    if (spot.at === 'board') return st.board?.phase === 'idle' ? null : (this.plan.board?.item ?? null);
    if (spot.at === 'steam') {
      const m = st.steam[spot.index];
      return m && m.phase !== 'idle' ? m.item : null;
    }
    const s = st.brew[spot.index];
    return s && s.phase !== 'empty' ? s.tea : null;
  }

  // ---------------- 规则发生的事 → 动画和声音 ----------------

  private handle(events: DayEvent[]): void {
    const audio = services.audio;
    const L = this.L;
    for (const e of events) {
      this.boatView?.handle(e);
      this.azhou?.handle(e);
      this.river?.handle(e);
      if (this.pavilion) this.learnFrom(e);
      switch (e.type) {
        case 'customerArrive': {
          const v = new CustomerView(this, L, e, this.stools[e.seat], this.widestOrder(), this.plan.day, this.river?.routeOf(e.kind, e.seat));
          this.views.set(e.id, v);
          break;
        }
        case 'customerQueue': {
          // 座位满了：进门站到门口等
          const v = new CustomerView(this, L, { id: e.id, kind: e.kind, seat: null }, undefined, this.widestOrder(), this.plan.day);
          this.views.set(e.id, v);
          // 第一次有人在门口等：只说一句，不用小手指（小手指的都是要点的东西，门口的客人还不能点）。
          // 别的第一次提示还没看完就等下一位再说（排在后面说，人可能已经坐下了）
          // （茶亭里排队也行：轮到时没有人在等了就不说）
          if (this.pavilion) this.hint('hint-queue', this.words.queue, undefined, false, () => this.sim.state.customers.some((c) => c.phase === 'queueing' || c.phase === 'queued'));
          else if (this.time.now >= this.hintUntil) this.hint('hint-queue', this.words.queue);
          break;
        }
        case 'customerQueued':
          this.views.get(e.id)?.queued();
          break;
        case 'customerSeat':
          // 有座位空出来了：门口的客人走过去坐
          this.views.get(e.id)?.goSit(e.seat, this.stools[e.seat]);
          break;
        case 'steamStart': {
          this.counter.steamStart(e.steamer);
          this.stoveStarted(e.auto === true);
          // 买了双层蒸笼以后第一次蒸：说一句「蒸着的时候再点一下，多放一笼」，小手从下往上指着这只蒸笼
          // （轮到说的时候已经蒸好了、或者已经放了两笼，就这次不说，下次蒸的时候再说）
          // 阿舟在炉子边的时候他会叠第二笼，不用教；他去了埠头再说
          const layers = this.plan.steamLayers ?? 1;
          if (layers >= 2 && this.sim.state.azhou !== 'stove') {
            const i = e.steamer;
            this.hint(
              'hint-steamLayers',
              HINTS.steamLayers,
              () => ({ x: this.counter.steamerPos(i).x, y: L.baseY + 6 }),
              true,
              () => {
                const s = this.sim.state.steam[i];
                return s?.phase === 'steaming' && s.count < layers;
              },
            );
          }
          break;
        }
        case 'steamAddLayer':
          this.counter.steamAddLayer(e.steamer);
          // 阿舟叠的和他续火一样，轻一点
          audio.playSfx('steam', { volume: e.auto ? 0.4 : 0.8 });
          break;
        case 'steamBusy':
          this.counter.steamBusy(e.steamer);
          audio.playSfx('wrong', { volume: 0.7 });
          this.tip(HINTS.steamBusy);
          break;
        case 'steamReady': {
          this.counter.steamReadyFlash(e.steamer);
          audio.playSfx('ready');
          // 第一次蒸好：小手从下往上指着蒸笼。别的第一次提示还没看完就等下一笼再说（和泡好的茶一样：
          // 排在后面说，那一笼可能已经拿走了，小手会指着空蒸笼）
          // （茶亭里排队也行：轮到时蒸笼已经拿空了就不说）
          if (!this.plan.autoToCounter && (this.pavilion || this.time.now >= this.hintUntil)) {
            const p = this.counter.steamerPos(e.steamer);
            const ready = this.pavilion ? () => this.sim.state.steam[e.steamer]?.phase === 'ready' : undefined;
            this.hint('hint-steamReady', HINTS.steamReady, { x: p.x, y: L.baseY + 6 }, true, ready);
          }
          this.coolIntro(true);
          break;
        }
        case 'steamToCounter': {
          this.time.delayedCall(FLY_MS - 40, () => audio.playSfx('place'));
          this.counter.hideServe(e.to, FLY_MS);
          const held = this.selected?.at === 'steam' && this.selected.index === e.steamer;
          // 拿着的是这一笼、蒸笼里也拿空了：落到出餐台后还拿在手上，按拿着的高度落。
          // 双层蒸笼里还剩一笼时，手上拿着的是剩下的那一笼，飞过去的这一笼要放平落（不然落地往下一跳，复查时发现的）
          const follows = held && this.sim.state.steam[e.steamer]?.phase === 'idle';
          const img = this.counter.fly(
            itemTexture(e.item),
            this.counter.steamerPos(e.steamer, held),
            this.counter.spotPos({ at: 'serve', index: e.to }, e.item, follows),
            FLY_MS,
            this.counter.steamerItemScale(e.item),
            this.counter.serveItemScale(e.item),
            undefined,
            70,
          );
          // 凉了的：飞的这一路也是凉的颜色，落地不变色。v0.4.5 起点心离开蒸笼时总是热的，
          // 只有 coolMs 为 0 时才会走到这里（docs/rules.md 3.8）；留着以防规则再变
          if (this.isCold({ at: 'serve', index: e.to })) img.setTint(COLD_TINT);
          if (follows) this.selected = { at: 'serve', index: e.to };
          this.honeyIntro(e.item, e.to);
          break;
        }
        case 'steamCounterFull':
        case 'potCounterFull':
        case 'boardCounterFull':
          this.counterFull();
          break;
        case 'potStart':
          this.counter.potStart();
          this.stoveStarted(e.auto === true);
          break;
        case 'potBusy':
          this.counter.potBusy();
          audio.playSfx('wrong', { volume: 0.7 });
          this.tip(CH2_HINTS.potBusy);
          break;
        case 'potReady': {
          this.counter.potReadyFlash();
          audio.playSfx('ready');
          // 一壶三碗、在炉上不凉：排在别的提示后面说也还用得上（轮到时已经倒完了就下一壶再说）
          this.hint('ch2-potReady', CH2_HINTS.potReady, { x: L.potX ?? 0, y: L.baseY + 6 }, true, () => this.sim.state.pot?.phase === 'ready' && this.selected?.at !== 'pot');
          break;
        }
        case 'potToCounter':
          this.counter.potPour();
          this.toServe({ at: 'pot', index: 0 }, e.to, e.item, e.left > 0);
          break;
        case 'boardStart':
          this.counter.boardStart();
          audio.playSfx('tap');
          break;
        case 'boardBusy':
          this.counter.boardBusy();
          audio.playSfx('wrong', { volume: 0.7 });
          this.tip(CH2_HINTS.cutBusy);
          break;
        case 'boardReady': {
          // 出餐台满着、点了是拿在手上的：「端到出餐台」就收，让「出餐台满了」那句说（陶壶那句也一样）
          this.counter.boardReadyFlash();
          audio.playSfx('ready');
          this.hint('ch2-cutReady', CH2_HINTS.cutReady, { x: L.boardX ?? 0, y: L.baseY + 6 }, true, () => this.sim.state.board?.phase === 'ready' && this.selected?.at !== 'board');
          break;
        }
        case 'boardToCounter':
          this.counter.boardTaken();
          this.toServe({ at: 'board', index: 0 }, e.to, e.item, false);
          break;
        case 'drinking': {
          // 最后一样落到桌上以后再收起点单（和付钱那一下的节奏一样）
          const id = e.id;
          this.time.delayedCall(PAID_DELAY_MS, () => {
            this.views.get(id)?.drinking();
            const drinking = () => this.sim.state.customers.find((x) => x.id === id)?.phase === 'drinking';
            this.hint('ch2-more', CH2_HINTS.more, undefined, false, drinking);
          });
          break;
        }
        case 'orderMore':
          this.views.get(e.id)?.orderMore(e.order);
          this.views.get(e.id)?.pulse(this.heldForPulse());
          this.hint('ch2-moreNow', CH2_HINTS.moreNow, undefined, false, this.stillMissing(e.id));
          this.onOrderShown(e.id, e.order);
          break;
        case 'boatRevealed':
        case 'boatsShown':
        case 'boatAccepted':
        case 'boatLoaded':
        case 'boatNotWanted':
        case 'boatPaid':
        case 'boatDocked':
        case 'boatsLeft':
          this.onBoat(e);
          break;
        case 'customerSeated':
          this.views.get(e.id)?.seated();
          break;
        case 'orderShown':
          this.views.get(e.id)?.queueOrder(e.order);
          if (this.selected) this.views.get(e.id)?.pulse(this.heldForPulse());
          this.onOrderShown(e.id, e.order);
          break;
        case 'patience':
          this.views.get(e.id)?.setCups(e.cups);
          break;
        case 'impatient':
          this.views.get(e.id)?.impatient();
          break;
        case 'angry':
          this.views.get(e.id)?.angry();
          audio.playSfx('angry');
          break;
        case 'leavesAdded':
          this.counter.canisterHop(e.tea, e.slot);
          audio.playSfx('canister');
          if (this.tut === 'canister') this.tutStep('kettle');
          break;
        case 'brewFull': {
          this.counter.canisterHop(e.tea, null);
          audio.playSfx('wrong', { volume: 0.7 });
          // 只说一次，所以按茶盘现在的样子挑最用得上的一句：有泡好的（热的）就放过去（马上空出位子），
          // 有只放了茶叶的就先冲水（不冲水永远泡不好），都在泡就等一下。
          // 泡好的都凉了（docs/rules.md 3.8）：点它是拿起来、不往出餐台放，要倒掉才空得出位子。
          // 这句用小提醒说（不记存档），「茶盘满了」那句留到以后有热茶的时候再说
          const st = this.sim.state;
          const warm = st.brew.some((b, i) => b.phase === 'ready' && !st.heat.brew[i]?.cold);
          const cold = st.brew.some((b, i) => b.phase === 'ready' && st.heat.brew[i]?.cold);
          if (!warm && cold) {
            // 手上拿着的就是凉茶：再点它就放下了，只说点小木桶
            const held = this.selected?.at === 'brew' && this.isCold(this.selected);
            this.tip(held ? this.words.brewFullColdHeld : this.words.brewFullCold);
            break;
          }
          const phases = st.brew.map((b) => b.phase);
          const msg = warm ? this.words.brewFull : phases.includes('leaves') ? this.words.brewFullLeaves : this.words.brewFullWait;
          this.hint('hint-brewFull', msg, undefined, false, this.pavilion ? () => !this.sim.state.brew.some((b) => b.phase === 'empty') : undefined, undefined, { ttl: WRONG_TTL_MS });
          break;
        }
        case 'kettlePour':
          this.counter.pour(e.slots);
          audio.playSfx('pour');
          if (this.tut === 'kettle') this.tutStep('brewing');
          break;
        case 'kettleIdle':
          this.counter.nudge(this.counter.kettle);
          audio.playSfx('wrong', { volume: 0.7 });
          this.hint('hint-kettleIdle', HINTS.kettleIdle, undefined, false, this.pavilion ? () => !this.sim.state.brew.some((b) => b.phase === 'leaves') : undefined, undefined, { ttl: WRONG_TTL_MS });
          break;
        case 'teaReady':
          this.counter.readyFlash(e.slot);
          audio.playSfx('ready');
          // 学过旧教学（泡好的茶自己走）的存档：第一次泡好时说一下现在要点一下（只说一次）
          // 有别的第一次提示正在说，就这次先不说（不排队：排到的时候这杯可能已经放走了，小手会指着空位），下次泡好再说
          // （茶亭里排队也行：轮到时这杯已经放走了、凉了就不说）
          if (!this.tut && !this.plan.autoToCounter && (this.pavilion || this.time.now >= this.hintUntil)) {
            const cup: Spot = { at: 'brew', index: e.slot };
            const ready = this.pavilion ? () => this.sim.state.brew[e.slot]?.phase === 'ready' && !this.isCold(cup) : undefined;
            this.hint('hint-place', TUTORIAL.place, { x: L.brewX[e.slot], y: L.brewY + 6 }, true, ready);
          }
          // 教学：泡好了，指着这杯茶，教「点一下放到出餐台」
          if (this.tut === 'brewing' && !this.plan.autoToCounter) {
            this.tutBrew = e.slot;
            this.tutStep('place');
          }
          this.coolIntro();
          break;
        case 'toCounter': {
          // 茶杯落到出餐台上时轻轻一声（「小伙计」自己端过去时也一样）
          this.time.delayedCall(FLY_MS - 40, () => audio.playSfx('place'));
          this.counter.hideServe(e.to, FLY_MS);
          // 拿着的是这一杯：从拿起来的高度起飞，落到出餐台后还拿在手上（也是抬高的）
          const held = this.selected?.at === 'brew' && this.selected.index === e.from;
          const img = this.counter.fly(itemTexture(e.item), this.counter.spotPos({ at: 'brew', index: e.from }, e.item, held), this.counter.spotPos({ at: 'serve', index: e.to }, e.item, held), FLY_MS, L.s, this.counter.serveItemScale(e.item), undefined, 70);
          // 凉了的（以后有「小伙计」时他照样端）：飞的这一路也是凉的颜色
          if (this.isCold({ at: 'serve', index: e.to })) img.setTint(COLD_TINT);
          if (held) this.selected = { at: 'serve', index: e.to };
          if (this.tut === 'brewing' || this.tut === 'place') {
            this.tutServe = e.to;
            this.time.delayedCall(FLY_MS + 50, () => this.tutStep('pick'));
          }
          break;
        }
        case 'counterFull':
          this.counterFull();
          break;
        case 'served': {
          const v = this.views.get(e.id);
          if (!v) break;
          // 茶杯落到客人桌上时「嗒」一声（和放到出餐台一样，在落下的那一刻响）
          this.time.delayedCall(FLY_MS - 40, () => audio.playSfx('serve'));
          // 桌上的位置端出去时就订好：一次点两样的客人连着端两样，第二样直接飞到第二个位置（不会先飞到第一个再跳开）
          const slot = v.reserveTableSlot();
          const to = v.tableSpot(e.item, slot);
          // 端上去、倒掉的一定是拿在手上的那一样：从拿起来的高度起飞
          this.counter.fly(itemTexture(e.item), this.counter.spotPos(e.from, e.item, true), to, FLY_MS, this.spotScale(e.from, e.item), v.tableScale(), () => v.served(e.item, slot), 110);
          // 点两样的客人先上了一样（docs/rules.md 4.5：补一个茶杯）：第一次时说一句还差一样。
          // 等这一样落到桌上再说；那时（或者排在别的提示后面、轮到时）已经上齐、付了钱，就不说，也不记成说过
          if (!e.complete) this.time.delayedCall(FLY_MS, () => this.hint('hint-partServed', this.words.partServed, undefined, false, this.stillMissing(e.id)));
          break;
        }
        case 'notWanted':
          this.views.get(e.id)?.shake();
          audio.playSfx('wrong');
          this.hint('hint-notWanted', HINTS.notWanted, undefined, false, this.pavilion && this.selected ? this.stillHolding(this.selected) : undefined, undefined, { ttl: WRONG_TTL_MS });
          break;
        case 'paid':
          // 等茶落到桌上、「嗒」响过再高兴
          this.time.delayedCall(PAID_DELAY_MS, () => this.onPaid(e));
          break;
        case 'comboBreak':
          break;
        case 'customerLeave':
          this.views.get(e.id)?.leave(e.angry);
          break;
        case 'customerGone':
          this.views.get(e.id)?.destroy();
          this.views.delete(e.id);
          break;
        case 'discarded': {
          const to = { x: L.bucketX, y: L.baseY - 90 * L.s };
          const img = this.counter.fly(itemTexture(e.item), this.counter.spotPos(e.from, e.item, true), to, FLY_MS, this.spotScale(e.from, e.item), 0.3 * L.s, () => {
            this.counter.bucketHop();
            audio.playSfx('bucket');
          });
          if (this.discardingCold) img.setTint(COLD_TINT);
          break;
        }
        case 'drizzled':
          // 淋上了蜜（docs/rules.md 3.7）：蜜滴从蜜罐抛到桂花糕上，落到糕上（0.30～0.48 秒）时轻轻「叮」一声，和泡好、蒸好一样是「好了」。
          // 只有这一声：现实里淋蜜本来就没什么声音。v0.3.4 借冲茶的水声，Fumi 说像倒茶；v0.3.5 专门做的 5 个，Fumi 听过都觉得怪（2026-12-20）
          if (e.item === 'lotusHoney') this.counter.drizzleFx(e.slot, 'lotus', 'lotusHoney');
          else this.counter.drizzleFx(e.slot, 'osmanthus', 'osmanthusHoney');
          this.time.delayedCall(400, () => audio.playSfx('ready', { volume: 0.5 }));
          break;
        case 'cooled': {
          // 凉了（docs/rules.md 3.8）：「凉」字小圆牌弹出来；拿在手上的这一样凉了，客人气泡里的图不再跳
          this.counter.coldPop(e.at);
          if (this.selected && this.selected.at === e.at.at && this.selected.index === e.at.index) {
            for (const v of this.views.values()) v.pulse(null);
            this.cards?.pulse(null);
          }
          // 第一次凉：说一句，小手从下往上指着它（不挡住上面的「凉」字小圆牌）。
          // 别的第一次提示还没看完就排在后面；轮到时这一格已经倒掉了（或放上了热的）就这次不说，下次凉了再说
          const at = e.at;
          const x = at.at === 'brew' ? L.brewX[at.index] : at.at === 'steam' ? L.steamerX[at.index] : L.serveX[at.index];
          const y = at.at === 'brew' ? L.brewY : at.at === 'steam' ? L.baseY : L.serveY;
          // 说的时候已经拿在手上了：再点它就放下了，只说点小木桶
          const held = () => this.selected?.at === at.at && this.selected.index === at.index;
          this.hint('hint-cooled', () => (held() ? this.words.cooledHeld : this.words.cooled), { x, y: y + 6 }, true, () => this.isCold(at));
          break;
        }
      }
    }
  }

  /** 蒸笼、陶壶开始做了。auto：阿舟续上的（小铺的「阿舟看火」），不是玩家点的：声音轻一点，头一回说一句是他放的 */
  private stoveStarted(auto: boolean): void {
    services.audio.playSfx('steam', auto ? { volume: 0.5 } : undefined);
    // 轮到说的时候他要还在炉子边：正好去送篮子了就先不说，下次他再续时说
    if (auto) this.hint('ch2-tendOn', CH2_HINTS.tendOn, undefined, false, () => this.sim.state.azhou === 'stove', undefined, { rank: 2 });
  }

  /** 陶壶倒的一碗、案板上切的一碟飞到出餐台第 to 格（和蒸笼那一段一样）。more：原来的地方还有，手上拿着的还是那里的 */
  private toServe(from: Spot, to: number, item: ItemId, more: boolean): void {
    this.time.delayedCall(FLY_MS - 40, () => services.audio.playSfx('place'));
    this.counter.hideServe(to, FLY_MS);
    const held = this.isSelected(from);
    const follows = held && !more;
    this.counter.fly(
      itemTexture(item),
      this.counter.spotPos(from, item, held),
      this.counter.spotPos({ at: 'serve', index: to }, item, follows),
      FLY_MS,
      this.spotScale(from, item),
      this.counter.serveItemScale(item),
      undefined,
      70,
    );
    if (follows) this.selected = { at: 'serve', index: to };
    this.honeyIntro(item, to);
    // 第一碟糖藕落到出餐台：说一句它不怕凉（什么时候说都对，排在最后）
    if (item === 'lotus') {
      this.time.delayedCall(FLY_MS, () => {
        if (this.stage === 'business') this.hint('ch2-lotusKeep', CH2_HINTS.lotusKeep, undefined, false, undefined, undefined, { rank: 2 });
      });
    }
  }

  /**
   * 第一次有原味桂花糕（第二章是糖藕）放到出餐台第 at 格、正好有人等着要淋蜜的：落地以后小手从下往上指着蜜罐，说怎么淋
   * （轮到说的时候这块已经端走、淋过或凉了，就这次不说，下次再说）
   */
  private honeyIntro(item: ItemId, at: number): void {
    const pot = this.counter.honey;
    if (!isPlain(item) || !pot || !this.wantsHoney()) return;
    const L = this.L;
    this.time.delayedCall(FLY_MS, () => {
      if (this.stage !== 'business') return;
      // 这块已经拿在手上了（落地时还拿着，或者排队等提示时拿起来了）：只说点蜜罐；
      // 蜜罐已经拿在手上了（先点蜜罐的淋法）：只说点桂花糕，小手指着这块桂花糕
      const held = () => this.selected?.at === 'serve' && this.selected.index === at;
      this.hint(
        this.hintId('honey'),
        () => {
          // 说「点一下蜜罐」、小手指着蜜罐的时候记一下：这时候拿起蜜罐，小手就跟着改指这块桂花糕（holdPot）
          if (!this.potHeld && !held()) this.potHint = { until: this.time.now + 3800, slot: at };
          return this.potHeld ? this.words.honeyPot : held() ? this.words.honeyHeld : this.words.honey;
        },
        // 小手指哪里也到说的时候再定（排在别的提示后面时，这中间可能拿起、放下了蜜罐）
        () => (this.potHeld ? { x: L.serveX[at], y: L.serveY + 6 } : { x: pot.x, y: L.baseY + 6 }),
        true,
        () => this.sim.state.serve[at] === item && !this.isCold({ at: 'serve', index: at }) && this.wantsHoney(),
      );
    });
  }

  /** 有没有正在等、还没上淋蜜桂花糕（第二章是淋蜜糖藕）的客人 */
  private wantsHoney(): boolean {
    const n = (items: ItemId[]) => items.filter(isHoneyed).length;
    return this.sim.state.customers.some((c) => c.phase === 'waiting' && n(c.order) > n(c.served));
  }

  // ---------------- 船（docs/rules.md 12.4） ----------------

  private onBoat(e: Extract<DayEvent, { type: 'boatRevealed' | 'boatsShown' | 'boatAccepted' | 'boatLoaded' | 'boatNotWanted' | 'boatPaid' | 'boatDocked' | 'boatsLeft' }>): void {
    const audio = services.audio;
    const cards = this.cards;
    if (!cards) return;
    const boat = (trip: number) => this.boatOf(trip);
    switch (e.type) {
      case 'boatsShown': {
        this.holdCard(null);
        cards.show(e.cards, e.hidden);
        cards.pulse(this.heldForPulse());
        audio.playSfx('open', { volume: 0.7 });
        const open = () => boat(e.trip)?.accepted === null;
        const { hidden } = e;
        if (hidden !== undefined) {
          // 雾里有一块还空着：只说它为什么空着，不再说「挑一块」（两句挤在一起，看不过来）。
          // 不用小手指：空着的牌现在还不能点
          this.hint('ch2-fogCard', CH2_HINTS.fogCard, undefined, false, () => open() && boat(e.trip)?.cards[hidden]?.hidden === true, undefined, { rank: 0 });
          break;
        }
        // 小手从上往下指着最上面那块牌：手在牌的上方，不挡牌上的图
        const two = e.cards.length > 1;
        const p = cards.topOf(0);
        const id = two ? 'ch2-boatTwo' : 'ch2-boatFirst';
        // 船有时间、又是新东西：别的「第一次」（点两样、熏豆茶、糖藕……）常常和它挤在一起，让它先说，不然牌挂了十几秒还没人讲
        this.hint(id, two ? CH2_HINTS.boatTwo : CH2_HINTS.boatFirst, p ? { x: p.x, y: p.y - 14 } : undefined, false, open, undefined, { rank: 0 });
        break;
      }
      case 'boatRevealed':
        // 写牌和挂牌是同一种木牌的声音，轻一点；船家喊的那句由 RiverStage 摆出来
        cards.reveal(e.card, e.items);
        cards.pulse(this.heldForPulse());
        audio.playSfx('open', { volume: 0.5 });
        this.hint('ch2-fogShown', CH2_HINTS.fogShown, undefined, false, () => boat(e.trip)?.accepted === null, undefined, { rank: 0 });
        break;
      case 'boatAccepted': {
        const two = (this.plan.boats?.trips[e.trip]?.cards.length ?? 1) > 1;
        cards.accept(e.card);
        // 早装满多给赏钱：挑船最要紧的取舍，第一条船就要学到，所以排在最前面，趁还没靠岸说
        this.hint('ch2-boatEarly', CH2_HINTS.boatEarly, undefined, false, () => {
          const b = boat(e.trip);
          return b?.phase === 'coming' && !b.full;
        }, undefined, { rank: 0 });
        if (two) this.hint('ch2-boatAccepted', CH2_HINTS.boatAccepted, undefined, false, () => boat(e.trip)?.full === false, undefined, { rank: 0 });
        break;
      }
      case 'boatLoaded': {
        const to = cards.slotAt(e.card, e.slot);
        cards.load(e.card, e.slot, LOAD_MS);
        if (!to) break;
        this.time.delayedCall(LOAD_MS - 40, () => audio.playSfx('serve'));
        this.counter.fly(itemTexture(e.item), this.counter.spotPos(e.from, e.item, this.isSelected(e.from)), to, LOAD_MS, this.spotScale(e.from, e.item), to.scale, () => {
          this.counter.sparkle(to.x - 24, to.y - 16, 0.6);
          this.counter.sparkle(to.x + 26, to.y + 4, 0.5);
        }, 90);
        break;
      }
      case 'boatNotWanted': {
        cards.shake(e.card);
        audio.playSfx('wrong');
        if (hasSeen('ch2-boatNotWanted')) {
          this.tip(CH2_HINTS.boatNotWanted);
          break;
        }
        // 东西放下了，或者船装满了、走了：不用再解释刚才那一下
        const holding = this.selected ? this.stillHolding(this.selected) : () => true;
        const trip = this.sim.state.boat?.trip ?? -1;
        this.hint('ch2-boatNotWanted', CH2_HINTS.boatNotWanted, undefined, false, () => boat(trip)?.full === false && holding(), undefined, { ttl: WRONG_TTL_MS });
        break;
      }
      case 'boatPaid': {
        cards.full(e.card, LOAD_PAID_MS);
        // 靠岸以后才装满的，同一刻牌就收了：字写在哪里现在就记下
        const at = this.boatLabelPos(e.card);
        this.time.delayedCall(LOAD_PAID_MS, () => {
          this.onBoatPaid(e, at);
          // 靠岸以后才装满、又还没说过「早装满多给」：正看着只赏了 10 文，这时候补一句
          // （买了埠头长凳，刚靠岸就装满的照样给足，不用说）
          if (e.reward < (this.plan.boats?.rules.earlyReward ?? 0)) this.hint('ch2-boatEarly', CH2_HINTS.boatEarly, undefined, false, undefined, undefined, { rank: 0, ttl: LEFT_TTL_MS });
        });
        break;
      }
      case 'boatDocked':
        this.hintDocked(e.trip);
        break;
      case 'boatsLeft': {
        this.holdCard(null);
        const from = this.boatPayPos(e.card ?? 0);
        const at = this.boatLabelPos(e.card ?? 0);
        /** 下一趟还没来（来了再说「船走了」就对不上了） */
        const none = () => !this.sim.state.boat;
        cards.clear();
        if (e.how === 'partial') {
          if (e.price > 0) {
            // 只有一行：写低一点，往上飘时不碰左上角纸牌上的星星
            this.moneyLabel(at.x, at.y + 60, `+${e.price} 文`);
            this.coinsTo(from, e.price);
          }
          this.hint('ch2-boatPartial', CH2_HINTS.boatPartial, undefined, false, none, undefined, { ttl: LEFT_TTL_MS });
        } else if (e.how === 'skipped' && (this.plan.boats?.trips[e.trip]?.cards.length ?? 1) > 1 && this.plan.boats?.trips[e.trip + 1]) {
          // 今天最后一趟就不说：没有「下趟」了
          this.hint('ch2-boatSkipped', CH2_HINTS.boatSkipped, undefined, false, none, undefined, { ttl: LEFT_TTL_MS });
        }
        break;
      }
    }
  }

  /** 船家付的钱从哪里飞出来：船那边；船还在桥洞里、快出画面时收进屏幕里 */
  private boatPayPos(card: number): { x: number; y: number } {
    const p = this.boatView?.posOf(card) ?? { x: this.layoutW / 2, y: 340 };
    const { left, right } = this.L.safe;
    return { x: Math.max(left + 130, Math.min(this.layoutW - right - 130, p.x)), y: p.y - 40 };
  }

  /**
   * 船家付了多少写在哪里：船牌的正上方（刚点的就是牌，眼睛正看着那边），三行都在左上角纸牌和船牌中间。
   * 不写在船上：船在河当中时，字会盖住客人的脸和气泡里的耐心
   */
  private boatLabelPos(card: number): { x: number; y: number } {
    const p = this.cards?.topOf(card) ?? { x: this.L.safe.left + 145, y: this.L.pavilion?.cards[0]?.y ?? 400 };
    return { x: Math.max(this.L.safe.left + 130, p.x), y: p.y - 178 };
  }

  /** 装满了：价钱和赏钱分两行冒出来（赏多少看得清），金币从船那边飞到左上角；连击照客人的那一套，写在第三行 */
  private onBoatPaid(e: Extract<DayEvent, { type: 'boatPaid' }>, at: { x: number; y: number }): void {
    services.audio.playSfx('happy');
    this.moneyLabel(at.x, at.y, `+${e.price + e.comboBonus} 文`);
    this.moneyLabel(at.x, at.y + 56, `赏 ${e.reward} 文`, 26, 500);
    this.coinsTo(this.boatPayPos(e.card), e.price + e.reward + e.comboBonus);
    this.comboFx(at, e.combo, 120);
  }

  /** 今天点得最多的客人点了几样（门口的耐心条按这么宽的点单气泡来躲，CustomerView.showQueueTag） */
  private widestOrder(): number {
    return Math.max(1, ...this.plan.customers.map((c) => Math.max(c.order.length, c.then?.length ?? 0)));
  }

  /** 茶盘、出餐台、蒸笼上的东西画多大（出餐台上的小一点，蒸笼上的那一笼大一点） */
  private spotScale(spot: Spot, item: ItemId): number {
    return this.counter.itemScaleAt(spot, item);
  }

  private onOrderShown(id: number, order: ItemId[]): void {
    const c = this.sim.state.customers.find((x) => x.id === id);
    if (this.tut === 'arrive' && c?.tutorial) {
      this.tutCustomer = id;
      this.tutStep('canister');
      return;
    }
    // 第一次有人一次点两样（第 4 天的学生妹妹）、三样（第 5 天搭台子的小哥）：先说这个，别的第一次提示排在后面。
    // 要是排在别的提示后面、轮到时她已经上齐了，就不说（下一位点这么多样的客人再说）
    // 茶亭的挑担大叔两份点的是一样的：换一句，先上了一份就收
    if (this.pavilion && c?.kind === 'porter' && isPair(order)) {
      const untouched = () => {
        const now = this.sim.state.customers.find((x) => x.id === id);
        return now?.phase === 'waiting' && now.served.length === 0;
      };
      this.hint('ch2-twoSame', CH2_HINTS.twoSame, undefined, false, untouched, undefined, { rank: 1 });
    } else if (c?.kind === 'boatman') {
      // 最后一位，不用再教「点了两样」
      this.hint('ch2-boatman', CH2_HINTS.boatman, undefined, false, this.stillMissing(id));
    } else if (order.length >= 3) this.hint('hint-threeItems', this.words.threeItems, undefined, false, this.stillMissing(id));
    else if (order.length === 2) this.hint('hint-twoItems', this.words.twoItems, undefined, false, this.stillMissing(id));
    // 第一次点要蒸的点心：指着蒸笼（淋蜜的桂花糕也是先蒸原味的，docs/rules.md 3.7）
    const base = order.map((it) => (it === 'osmanthusHoney' ? 'osmanthus' : it));
    (this.plan.steamers ?? []).forEach((p, i) => {
      if (!base.includes(p.item)) return;
      const stove = this.counter.stoves[i];
      // 蒸笼空着才说（先蒸上备着的，就不用说「点一下蒸笼」了，下次空着再说）；照着点了、开始蒸了，
      // 小手和这句马上收起来，不盖住进度圈（v0.5.0，自动测试看到的）
      const idle = () => this.sim.state.steam[i]?.phase === 'idle';
      if (stove) this.hint(`hint-steam-${p.item}`, this.words.steamFirst, { x: stove.x, y: this.L.baseY - stove.displayHeight - 4 }, false, idle, () => !idle());
    });
    // 第一次点红茶、菊花茶（第二章是红茶、熏豆茶）：告诉在哪个罐子
    const teaHints: [TeaId, string][] = this.pavilion
      ? [['red', this.words.red], ['smokedBean', CH2_HINTS.smokedBean]]
      : [['red', HINTS.red], ['chrysanthemum', HINTS.chrysanthemum]];
    for (const [tea, msg] of teaHints) {
      if (order.includes(tea)) {
        const i = this.teas.indexOf(tea);
        const can = this.counter.canisters[i];
        // 茶亭里罐子上方就是船牌：小手从下往上指，不挡牌；轮到说的时候没有人要了就不说
        // （茶已经在泡、在出餐台上了也不说：罐子早就找到了）
        const need = () => {
          const { brew, serve } = this.sim.state;
          return this.wanted(tea) && !brew.some((b) => b.tea === tea) && !serve.includes(tea);
        };
        if (this.pavilion) this.hint(this.hintId(tea), msg, { x: can.x, y: this.L.baseY + 6 }, true, need);
        else this.hint(this.hintId(tea), msg, { x: can.x, y: this.L.baseY - can.displayHeight - 4 });
      }
    }
    if (this.pavilion) this.stationHints(order);
  }

  /** 第一次有人点姜枣茶、糖藕：小手从上往下指着陶壶、案板。照着点了就收起来（LEARNED_BY） */
  private stationHints(order: ItemId[]): void {
    const above = (img: Phaser.GameObjects.Image) => ({ x: img.x, y: this.L.baseY - img.displayHeight - 4 });
    const { clayPot, board } = this.counter;
    if (order.includes('gingerTea') && clayPot) {
      this.hint('ch2-pot', CH2_HINTS.pot, above(clayPot), false, () => this.sim.state.pot?.phase === 'idle' && this.wanted('gingerTea'));
    }
    if (order.some((it) => it === 'lotus' || it === 'lotusHoney') && board) {
      const none = () => this.sim.state.board?.phase === 'idle' && !this.sim.state.serve.some((it) => it === 'lotus' || it === 'lotusHoney') && (this.wanted('lotus') || this.wanted('lotusHoney'));
      this.hint('ch2-cut', CH2_HINTS.cut, above(board), false, none);
    }
  }

  /** 有没有坐着等的客人还缺这一样 */
  private wanted(item: ItemId): boolean {
    const n = (items: ItemId[]) => items.filter((it) => it === item).length;
    return this.sim.state.customers.some((c) => c.phase === 'waiting' && n(c.order) > n(c.served));
  }

  /** 给 hint 的 still：点错了的那一样还原样拿在手上（放下、换掉、端给别人了，就不用再解释刚才那一下） */
  private stillHolding(spot: Spot): () => boolean {
    const item = this.itemAt(spot);
    return () => this.isSelected(spot) && this.itemAt(spot) === item;
  }

  private counterFull(): void {
    const full = this.pavilion ? () => !this.sim.state.serve.includes(null) : undefined;
    this.hint('hint-counterFull', this.words.counterFull, undefined, false, full, undefined, { ttl: WRONG_TTL_MS });
  }

  /**
   * 茶亭：玩家自己做成了一件事，教它的那几条就不用再说了（hintQueue.ts 的 learned；正说着的马上收）。
   * 「早装满多给赏钱」不在里面：早装满过一次，也看不出来晚了会少给
   */
  private learnFrom(e: DayEvent): void {
    const now = { cold: this.discardingCold, azhouAway: () => this.sim.state.azhou === 'boat' };
    for (const id of learnedFrom(e, this.plan, now)) this.hints.learned(id, this.time.now);
  }

  /** 第 trip 趟的船还在就给它现在的样子，走了是 null（提示排队等到时再看一眼用） */
  private boatOf(trip: number): BoatState | null {
    const b = this.sim.state.boat;
    return b?.trip === trip ? b : null;
  }

  /**
   * 靠岸了还没装满的（装满了的同一刻就走了，still 一看就不排）：一直等着的船说不用急，会开走的船说牌上的线是干什么的。
   * 轻松模式里船都一直等着；中途开关轻松模式，说的那句不对了就收，换成对的那句
   */
  private hintDocked(trip: number): void {
    const waits = this.boatOf(trip)?.waits === true;
    const loading = () => {
      const b = this.boatOf(trip);
      return b !== null && !b.full && b.waits === waits;
    };
    if (waits) this.hint('ch2-boatWaits', CH2_HINTS.boatWaits, undefined, false, () => loading() && !this.guestsGone(), undefined, { rank: 1 });
    else this.hint('ch2-boatDock', CH2_HINTS.boatDock, undefined, false, loading, undefined, { rank: 0 });
  }

  /** 客人都走光了，一直等着的船（轻松模式、教学船）再等一小会儿就走、打烊（docs/rules.md 12.4）：牌上的水线不缩，说一句 */
  private lastCall(st: DayState): void {
    if (this.lastCallSaid || this.time.now < this.hintUntil) return;
    const { boat } = st;
    if (!boat?.waits || boat.phase !== 'docked' || !this.guestsGone(st)) return;
    this.lastCallSaid = true;
    // 船伯还没来（他要等船都走了才来）：不能说「客人都走啦」
    this.toast.show(st.waitingToArrive > 0 ? CH2_HINTS.lastCallBoatman : CH2_HINTS.lastCall, 5000);
  }

  /** 走路来的客人都来过、也都走了 */
  private guestsGone(st: DayState = this.sim.state): boolean {
    return tableGuestsGone(this.plan, st);
  }

  /** 买了「阿舟看火」：他送篮子去了，炉子空着没人续，提一句先自己点（接船那一刻空着的、后来才空的都算） */
  private tendHint(st: DayState): void {
    const gap = tendGap(st);
    if (gap && !this.tendGapWas) this.hint('ch2-tendAway', CH2_HINTS.tendAway, undefined, false, () => tendGap(this.sim.state));
    this.tendGapWas = gap;
  }

  /** 给 hint 的 still：这位客人还坐着等、点的还没上齐（提示排队等到时再看一眼） */
  private stillMissing(id: number): () => boolean {
    return () => {
      const c = this.sim.state.customers.find((x) => x.id === id);
      return !!c && c.phase === 'waiting' && c.served.length < c.order.length;
    };
  }

  private onPaid(e: Extract<DayEvent, { type: 'paid' }>): void {
    const v = this.views.get(e.id);
    const audio = services.audio;
    audio.playSfx('happy');
    // 调试 ×4 加速时，开心只剩 HAPPY_MS÷4，客人可能已经起身往外走、说了再见：那就不再换成开心台词，钱照样飞
    if (this.sim.state.customers.find((c) => c.id === e.id)?.phase === 'happy') v?.happy();
    const from = v ? v.headPos() : { x: this.layoutW / 2, y: 300 };
    const amount = e.price + e.tip + e.comboBonus;
    // 钱数从客人头上飘起来（在左上角纸牌上面：第一张桌子离纸牌近，往上飘时不钻到纸牌下面）
    this.moneyLabel(from.x, from.y - 30, `+${amount} 文`);
    this.coinsTo(from, amount);
    this.comboFx(from, e.combo);
  }

  /** 一行钱数从 (x, y) 往上飘、淡掉；hold：先停多久再飘 */
  private moneyLabel(x: number, y: number, msg: string, pt = 22, hold = 300): void {
    const label = text(this, x, y, msg, pt, { bold: true, color: COLOR.red, stroke: COLOR.cream, strokePx: 8 })
      .setOrigin(0.5)
      .setDepth(72);
    this.tweens.add({ targets: label, y: label.y - 70, alpha: { from: 1, to: 0 }, duration: 1300, delay: hold, ease: 'Quad.out', onComplete: () => label.destroy() });
  }

  /** 金币飞进左上角的钱数，最后一枚落下时加上 amount */
  private coinsTo(from: { x: number; y: number }, amount: number): void {
    const audio = services.audio;
    const n = Math.min(6, 2 + Math.floor(amount / 8));
    const to = this.hud.coinPos();
    for (let i = 0; i < n; i++) {
      this.time.delayedCall(i * 70, () => {
        const start = { x: from.x + Phaser.Math.Between(-30, 30), y: from.y + Phaser.Math.Between(-20, 20) };
        // 金币飞到左上角纸牌的钱数上：层次比纸牌（70）高、比「+N 文」（72）低，后半程不钻到纸牌底下
        this.counter.fly('coin', start, to, 620, 0.8, 0.7, () => {
          audio.playSfx('coin', { volume: 0.6 });
          if (i === n - 1) this.hud.addMoney(amount);
        }, 140).setDepth(71);
      });
    }
  }

  /** 连击两位以上：响一声、冒字、撒花瓣；dy：字离 from 多远（负的在上面） */
  private comboFx(from: { x: number; y: number }, combo: number, dy = -110): void {
    if (combo >= 2) {
      services.audio.playSfx('combo', { rate: 1 + Math.min(combo - 2, 6) * 0.12 });
      const t = text(this, from.x, from.y + dy, `连击 ×${combo}！`, 28, { bold: true, color: COLOR.red, stroke: COLOR.cream, strokePx: 10 })
        .setOrigin(0.5)
        .setDepth(73)
        .setScale(0.4);
      this.tweens.add({ targets: t, scale: 1, duration: 260, ease: 'Back.out' });
      this.tweens.add({ targets: t, alpha: 0, y: t.y - 40, delay: 1100, duration: 500, onComplete: () => t.destroy() });
      petals(this, from.x, from.y + dy, 10);
      this.hint('hint-combo', this.words.combo, undefined, false, this.pavilion ? () => this.sim.state.combo >= 2 : undefined, undefined, { rank: 2 });
    }
  }

  // ---------------- 提示 ----------------

  /**
   * 第一次碰到时提示一次（记进存档，以后不再提示）。
   * still：排在后面、轮到它时再看一眼还该不该说（比如小手要指的那样东西还在不在）；不该说就这次不说，下次碰到再说。
   * msg 也可以是一个函数：轮到它说的时候再挑哪一句（比如那样东西这时候是不是拿在手上）；pointAt 也一样（小手指哪里）
   * doneWhen：玩家已经照着做了（比如蒸笼开始蒸了）：这句和小手提前收起来，不等满 3.8 秒
   *
   * 茶亭（第二章）新东西多，这样排着说常常说得太晚，所以另走一套（hintQueue.ts，docs/rules.md 12.9）：
   * 做过了的不再教（learnFrom），still 变假了正说着的也收。那边不看 doneWhen；queue 是给那边的，第一章不看
   */
  private hint(
    id: string,
    msg: string | (() => string),
    pointAt?: { x: number; y: number } | (() => { x: number; y: number }),
    fromBelow = false,
    still?: () => boolean,
    doneWhen?: () => boolean,
    queue: Pick<HintJob, 'rank' | 'ttl'> = {},
  ): void {
    if (this.tut || hasSeen(id)) return;
    if (this.pavilion) {
      this.hints.add({ id, msg, pointAt, fromBelow, still, ...queue }, this.time.now);
      return;
    }
    if (still && !still()) return;
    // 正在暂停（或别的弹窗开着）、画面被「请横过来」盖着：先不说、也不记成看过，等关了再说。
    // 不然提示会在「休息一下」后面出来又收起，以后再也不提醒（Astra 审查 D7 第 10 条）。
    // 不去停 Phaser 的计时器：它停了不会自己恢复，从暂停面板重新开始以后会卡住
    if (this.modal || this.pendingPause || this.isCovered()) {
      this.time.delayedCall(300, () => {
        if (this.stage === 'business') this.hint(id, msg, pointAt, fromBelow, still, doneWhen);
      });
      return;
    }
    // 上一条第一次提示还没看完：排在它后面再说，不把它挤掉（挤掉了就再也看不到了）
    const wait = this.hintUntil - this.time.now;
    if (wait > 0) {
      this.time.delayedCall(wait + 200, () => {
        if (this.stage === 'business') this.hint(id, msg, pointAt, fromBelow, still, doneWhen);
      });
      return;
    }
    rememberSeen(id);
    const close = this.putHint(msg, pointAt, fromBelow);
    const until = this.hintUntil;
    if (!doneWhen) return;
    // 照着做了就提前收：每 0.15 秒看一眼，这一条已经被收起（hintUntil 变了）或者到时间了就不看了
    const check = this.time.addEvent({
      delay: 150,
      loop: true,
      callback: () => {
        if (this.hintUntil !== until || this.time.now >= until) {
          check.remove();
          return;
        }
        if (!doneWhen()) return;
        check.remove();
        close();
      },
    });
  }

  /** 把一条第一次提示摆出来：话说 3.8 秒，小手（有的话）一起收。返回的函数是提前收起它（后来换了别的就不动别的） */
  private putHint(msg: string | (() => string), pointAt: Pt | (() => Pt) | undefined, fromBelow: boolean): () => void {
    this.hintUntil = this.time.now + HINT_MS;
    const toastId = this.toast.show(typeof msg === 'function' ? msg() : msg, HINT_MS);
    const p = typeof pointAt === 'function' ? pointAt() : pointAt;
    let hide: Phaser.Time.TimerEvent | undefined;
    if (p) {
      this.pointer.point(p.x, p.y, fromBelow);
      hide = this.hintHide = this.time.delayedCall(HINT_MS, () => {
        this.hintHide = undefined;
        if (!this.tut) this.pointer.hide();
      });
    }
    return () => {
      this.toast.hideIf(toastId);
      if (hide && this.hintHide === hide) {
        hide.remove();
        this.hintHide = undefined;
        if (!this.tut) this.pointer.hide();
      }
      this.hintUntil = this.time.now;
    };
  }

  /**
   * 会凉的一天（第 2 天起，docs/rules.md 3.8），第一次做好东西时说一句「要趁热端」。
   * 别的第一次提示（蒸好了、点一下放过去）先说，这句排在后面。
   * 有蒸笼的一天，等「蒸好了」那句说过了再说：「蒸好了」不排队（轮到它时那一笼可能已经拿走了），
   * 第一杯茶先泡好时这句要是先说了，正好蒸好的第一笼就没有「蒸好了」和小手（v0.3.3 复查时发现的）。
   * steamed：这次是蒸笼蒸好了。「要趁热端」说过以后，蒸好时再说一句蒸笼里的不会凉（v0.4.5 起）：
   * 「要趁热端」这次才排上队的话，这句等下一笼蒸好再说，多数时候两句不挨着
   * （「要趁热端」刚说出来、3.8 秒内又蒸好一笼的话，这句还是紧跟在后面说）
   */
  private coolIntro(steamed = false): void {
    if (this.plan.coolMs === undefined) return;
    if ((this.plan.steamers ?? []).length > 0 && !this.plan.autoToCounter && !hasSeen('hint-steamReady')) return;
    const introSeen = hasSeen('hint-coolIntro');
    // rank：茶亭里这两句什么时候说都行，别的先说
    this.hint('hint-coolIntro', this.words.coolIntro, undefined, false, undefined, undefined, { rank: 2 });
    // 茶亭里另外编号（ch2-steamWarm）：那句还说到陶壶，第一章看过蒸笼那一句的，到了这里也要再说
    if (steamed && introSeen) this.hint(this.hintId('steamWarm'), this.words.steamWarm, undefined, false, undefined, undefined, { rank: 2 });
  }

  /** 点的顺序不对时的小提醒（不记存档；隔一会儿才会再说） */
  private tip(msg: string): void {
    if (this.tut || this.time.now < this.hintUntil || this.time.now - this.lastTip < 3000) return;
    this.lastTip = this.time.now;
    this.toast.show(msg, 2600);
  }

  // ---------------- 第 1 天的手把手教学 ----------------

  private tutAllows(target: string): boolean {
    const t = this.tut;
    if (!t) return true;
    if (t === 'canister') return target === 'canister:green';
    if (t === 'kettle') return target === 'kettle';
    if (t === 'place') return target === `brew:${this.tutBrew}`;
    if (t === 'pick') return target === `serve:${this.tutServe}`;
    if (t === 'give') return target === `customer:${this.tutCustomer}` || target === `serve:${this.tutServe}`;
    return false;
  }

  private tutStep(step: TutStep): void {
    this.tut = step;
    const L = this.L;
    const p = this.pointer;
    switch (step) {
      case 'canister': {
        const can = this.counter.canisters[0];
        this.toast.show(TUTORIAL.canister, 0);
        p.point(can.x, L.baseY - can.displayHeight - 4);
        break;
      }
      case 'kettle':
        this.toast.show(TUTORIAL.kettle, 0);
        p.point(L.kettleX, L.baseY - this.counter.kettle.displayHeight - 4);
        break;
      case 'brewing':
        this.toast.show(TUTORIAL.brewing, 0);
        p.hide();
        break;
      case 'place':
        // 教过了，以后不再用「第一次提示」再说一遍
        rememberSeen('hint-place');
        this.toast.show(TUTORIAL.place, 0);
        // 小手从下往上指着茶杯：不挡住杯子上方打勾的小圆圈
        p.point(L.brewX[this.tutBrew], L.brewY + 6, true);
        break;
      case 'pick':
        this.toast.show(TUTORIAL.pick, 0);
        p.point(L.serveX[this.tutServe], L.serveY - 112 * L.s);
        break;
      case 'give': {
        this.toast.show(TUTORIAL.give, 0);
        const c = this.sim.state.customers.find((x: CustomerState) => x.id === this.tutCustomer);
        const x = c && c.seat !== null ? L.seatX[c.seat] : L.seatX[1];
        p.point(x - 20, L.tableTop - 30);
        break;
      }
      case 'paid':
        p.hide();
        this.toast.hide();
        this.time.delayedCall(1500, () => this.tutTalk());
        break;
      default:
        break;
    }
  }

  /** 上完第一杯：三段说明（小费、小木桶、暂停和轻松模式），说完开门迎客 */
  private tutTalk(): void {
    if (this.stage !== 'business') return;
    // 正好在暂停（或别的弹窗开着）：等它关了再讲，不然讲完会在「休息一下」后面接着营业
    if (this.modal) {
      this.time.delayedCall(300, () => this.tutTalk());
      return;
    }
    this.tut = 'talk';
    this.modal = 'tut';
    noteDialog(this, TUTORIAL.tips, () => {
      this.pointer.point(this.L.bucketX, this.L.baseY - this.counter.bucket.displayHeight - 4);
      noteDialog(this, TUTORIAL.bucket, () => {
        this.pointer.point(this.L.sealX, this.L.sealY + this.L.seal / 2 + 4, true);
        noteDialog(
          this,
          TUTORIAL.pause,
          () => {
            this.pointer.hide();
            rememberSeen('tut-1');
            this.tut = null;
            this.modal = null;
            this.sim.holdArrivals(false);
            this.toast.show('开门迎客啦！', 2200);
          },
          '开门迎客',
        );
      });
    });
  }

  // ---------------- 打烊 ----------------

  private closeShop(): void {
    if (this.stage !== 'business') return;
    this.stage = 'closing';
    this.select(null);
    this.holdCard(null);
    // 打烊那一刻就存档：结算面板 1.2 秒后才出来，这一会儿关掉游戏也不会丢掉这一天（Astra 审查 D7 第 9 条）
    this.recordOnce();
    this.toast.show('今天的客人都招待完啦！', 1600);
    this.time.delayedCall(1200, () => this.showResults());
  }

  /** 把这一天的成绩记进存档，只记一次（打烊以后规则不再走，什么时候算出来的成绩都一样） */
  private recordOnce(): DayResult {
    if (this.recorded) return this.recorded;
    const r = this.sim.result();
    recordDay({ day: r.day, total: r.total, stars: r.stars });
    // 第 2 天起：打完过一次，教学用的那位客人以后就是普通客人（第 1 天的在手把手教完时记）
    if (this.plan.day > 1) rememberSeen(`tut-${this.plan.day}`);
    this.recorded = r;
    return r;
  }

  private showResults(): void {
    if (this.stage === 'results') return;
    this.stage = 'results';
    this.modal = 'results';
    this.toast.hide(true);
    this.pointer.hide();
    const r = this.recordOnce();
    services.audio.playMusic('rest');
    // 下一天开了（这一天最好的成绩有一颗星以上，docs/rules.md 第 7 节；上面刚记过这一次）、后面还有：可以接着玩下一天。
    // 按最好的成绩算：以前过了的一天再玩一次、这次没拿到星，也照样能去下一天（dayPlans.ts 的 nextDay）
    const { day } = this.plan;
    const next = nextDay(day, services.save.days);
    const nextInfo = next === null ? null : dayInfo(next);
    // 打完这一天有剧情、拿到过星星：「下一天」换成去看剧情。一章的结尾（放完有「完」的纸签）看过了也能再看；
    // 中间的一段（第二章第 5 天）只领着看一次，看过了就换回「下一天」，不用每次重玩都先看它，想再看去地图上点印章
    const script = dayCleared(services.save.days, day) ? storyAfter(day) : null;
    const story = script && (script.card || !hasSeen(script.id)) ? script : null;
    const buyable = buyableCount(services.save, this.pavilion);
    resultsPanel(this, {
      result: r,
      onAgain: () => this.leave(() => this.scene.restart({ day })),
      onHome: () => this.leave(() => this.goHome()),
      onNext: story
        ? () => this.leave(() => this.scene.start('Story', { story: story.id }))
        : next
          ? () => this.leave(() => this.scene.restart({ day: next }))
          : undefined,
      nextTitle: story
        ? `接下来：${story.card ? `${story.card.chapter}的结尾` : '阿舟提着空篮子回来了'}`
        : nextInfo ? `下一天：${nextInfo.label}「${nextInfo.title}」` : undefined,
      nextLabel: story ? (story.card ? '看结尾 ▶' : STORY_FIRST) : undefined,
      // 装修多给的小费：每位付了钱的客人 tipBonus 文
      decorTips: (this.plan.tipBonus ?? 0) * r.servedCount,
      decorPlace: this.pavilion ? '茶亭' : '店面',
      shopNote: buyable > 0 ? `小铺里有 ${buyable} 样东西买得起了` : undefined,
    });
  }

  /** 这一天打完有剧情：开门时就在后台把插图下载下来（营业要三分钟，去看时早就下好了，载入很快）。
   *  只下载，不做成贴图：营业时不会因为到了一张图顿一下（StoryScene 放的时候才做成贴图） */
  private preloadStory(): void {
    warmStoryImages(storyAfter(this.plan.day)?.pages.map((p) => p.image) ?? []);
  }

  // ---------------- 其他 ----------------

  /** 选中时的暖光（代码画的径向渐变；STYLE.md 里记作例外） */
  private makeGlow(): void {
    if (this.textures.exists('glow')) return;
    const size = 128;
    const tex = this.textures.createCanvas('glow', size, size);
    if (!tex) return;
    const ctx = tex.getContext();
    const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    g.addColorStop(0, 'rgba(255,228,150,0.95)');
    g.addColorStop(0.45, 'rgba(255,205,120,0.5)');
    g.addColorStop(1, 'rgba(255,190,90,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
    tex.refresh();
  }

  /** ?debug=1：快进、直接打烊（正式版里没有） */
  private debugButtons(): void {
    const L = this.L;
    const y = L.hudY + HUD_H + L.btnH / 2 + 10;
    const fast = button(this, L.hudX + 70, y, {
      kind: 'paper', label: '×1', w: 130, h: L.btnH, pt: 16,
      onTap: () => {
        this.speed = this.speed === 1 ? 4 : 1;
        fast.setLabel(`×${this.speed}`);
      },
    });
    fast.setDepth(70);
    button(this, L.hudX + 220, y, {
      kind: 'paper', label: '打烊', w: 150, h: L.btnH, pt: 16,
      onTap: () => {
        if (this.stage === 'business' && !this.modal) {
          this.stage = 'closing';
          this.showResults();
        }
      },
    }).setDepth(70);
  }
}
