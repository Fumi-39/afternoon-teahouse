// 营业画面（一天）：开门前的小对话 → 今天的目标 → 营业（第 1 天第一次玩有手把手教学）→ 打烊结算。
// 规则全在 DaySim 里（docs/rules.md），这里只管：把玩家点的东西告诉规则，再按规则返回的事件播动画和声音。
import Phaser from 'phaser';
import { DaySim } from '../../game/rules/daySim';
import type { CustomerState, DayEvent, DayPlan, DayResult, ItemId, Spot } from '../../game/rules/types';
import { DAYS, DAY_TITLES, LAST_DAY } from '../../data/days';
import { HINTS, STORY, TUTORIAL } from '../../data/lines';
import { ENDING_AFTER_DAY } from '../../data/ending';
import { isDebug } from '../../env';
import { itemTexture, warmStoryImages } from '../../game/images';
import { latestOpenDay } from '../../game/progress';
import { buyableCount, isActive, planWithShop } from '../../game/shop';
import { phonoNote, placeSeedDishes, placeShopDecor, type ShopDecor } from './shopDecor';
import { hasSeen, recordDay, rememberSeen, services } from '../../game/services';
import { COLOR, button, text } from '../../ui/widgets';
import { openSettings } from '../settingsPanel';
import { computeLayout, COUNTER_TOP, DOOR_COVER, ROOM_W, type DayLayout } from './dayLayout';
import { COLD_TINT, CounterView, TEAS, type CounterHit } from './CounterView';
import { CustomerView } from './CustomerView';
import { HUD_H, Hud } from './Hud';
import { Pointer, Toast, noteDialog, openPanel, petals, resultsPanel, storyDialog } from './panels';


type Stage = 'intro' | 'business' | 'closing' | 'results';
type TutStep = 'arrive' | 'canister' | 'kettle' | 'brewing' | 'place' | 'pick' | 'give' | 'paid' | 'talk';

/** 一样东西飞过去要多久 */
const FLY_MS = 320;
/** 茶落到客人桌上（FLY_MS - 40 响「放下」）以后，再隔一小会儿客人才高兴、付钱：两个声音分开听得清 */
const PAID_DELAY_MS = FLY_MS + 100;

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
  private onVisibility = () => {
    if (document.hidden) this.autoPause();
  };

  constructor() {
    super('Day');
  }

  create(data: { day?: number }): void {
    // Phaser 会重复用同一个场景对象：每次进来都要把上一次的东西清掉
    // 小铺买的东西（docs/rules.md 第 10 节）：开门前算进今天的设定（泡茶快、蒸得快、两层蒸笼、耐心多、小费多）
    const base = planWithShop(DAYS[data.day ?? 1] ?? DAYS[1], services.save);
    // 教学已经学过了（第 1 天手把手教完、第 2 天以后打完过一次）：教学用的那位客人就是普通客人（会等、会掉耐心），
    // 不然再玩时她永远不急
    this.plan =
      hasSeen(`tut-${base.day}`)
        ? { ...base, customers: base.customers.map((c) => ({ ...c, tutorial: false })) }
        : base;
    this.sim = new DaySim(this.plan, { relaxed: services.save.settings.relaxed });
    this.views.clear();
    this.selected = null;
    this.potHeld = false;
    this.potHint = null;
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
    this.L = computeLayout(W, H, this.game.canvas, this.plan.steamers?.length ?? 0, this.plan.honey === true);
    this.makeGlow();

    // 背景：店堂铺满（靠右放，门整个露出来），柜台盖在下面（柜台上沿在 68%，见 STYLE.md 第 6 节）
    this.add.image(this.L.roomLeft, 0, 'room').setOrigin(0, 0).setDepth(0);
    // 右门板和它右边的墙再画一遍，盖在客人上面：客人走出门就被门板挡住（不是走到屏幕边上才消失）
    this.add.image(this.L.roomLeft, 0, 'room').setOrigin(0, 0).setCrop(DOOR_COVER, 0, ROOM_W - DOOR_COVER, H).setDepth(15);
    this.add.image(W / 2, COUNTER_TOP, 'counter').setOrigin(0.5, 0).setDepth(30);
    // 每个座位：茶桌，和桌子后面的小圆凳（有人坐着时藏起来，坐姿图自己带着凳子）
    // （坐姿图里的凳子比单画的凳子宽一点、矮一点、凳脚高一点：横着放大 1.1 倍、竖着 0.96 倍、抬高 7，
    //   两道箍和凳面边都对上，客人坐下、站起来换图时凳子不跳）
    this.stools = this.L.seatX.map((x) =>
      this.add.image(x, this.L.seatFeetY - 7 * this.L.ss, 'stool').setOrigin(0.5, 1).setScale(this.L.ss * 1.1, this.L.ss * 0.96).setDepth(9),
    );
    for (const x of this.L.seatX) {
      this.add.image(x, this.L.tableBottom, 'table').setOrigin(0.5, 1).setScale(this.L.ss).setDepth(20);
    }
    // 小铺买的东西：装修、留声机、瓜子小碟摆在店堂里；铜壶、旺火、双层蒸笼画在柜台上
    const has = (id: string) => isActive(services.save, id);
    this.decor = placeShopDecor(this, this.L, has);
    this.nextNote = 0;
    this.noteN = 0;
    if (has('dish')) placeSeedDishes(this, this.L);
    this.counter = new CounterView(this, this.L, this.plan.steamers ?? [], {
      layers: this.plan.steamLayers,
      fire: has('fire') && (this.plan.steamers?.length ?? 0) > 0,
      kettle: has('kettle') ? 'kettle_brass' : undefined,
    });
    this.hud = new Hud(this, this.L, this.plan, () => this.openPause());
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
      for (const v of this.views.values()) v.destroy();
      this.views.clear();
    });

    this.cameras.main.fadeIn(300, 0x3b, 0x26, 0x18);
    this.preloadEnding();
    const story = STORY[this.plan.day];
    if (story && !hasSeen(`story-${this.plan.day}`)) {
      this.modal = 'story';
      this.time.delayedCall(350, () =>
        storyDialog(this, story, () => {
          rememberSeen(`story-${this.plan.day}`);
          this.showOpen();
        }),
      );
    } else {
      this.showOpen();
    }
  }

  // ---------------- 开门 ----------------

  private showOpen(): void {
    this.modal = 'open';
    openPanel(this, this.plan, DAY_TITLES[this.plan.day] ?? '', () => {
      this.modal = null;
      this.startBusiness();
    });
  }

  private startBusiness(): void {
    this.stage = 'business';
    services.audio.playSfx('jingleOpen');
    services.audio.playMusic('business');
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
        this.handle(this.sim.tick(dt));
        if (this.sim.finished) this.closeShop();
      }
    }
    const st = this.sim.state;
    for (const c of st.customers) this.views.get(c.id)?.update(c, st.nowMs);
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
    if (this.selected && this.itemAt(this.selected) === null) this.select(null);
    this.counter.sync(st, this.plan.brewMs, this.selected, this.potHeld);
    const remaining =
      st.waitingToArrive +
      st.customers.filter((c) => c.phase === 'entering' || c.phase === 'ordering' || c.phase === 'waiting' || c.phase === 'queueing' || c.phase === 'queued').length;
    if (remaining !== this.remainingShown) {
      this.remainingShown = remaining;
      this.hud.setRemaining(remaining);
    }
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
    openSettings(this, {
      inDay: true,
      onClose: () => {
        this.modal = null;
      },
      onRestart: () => this.leave(() => this.scene.restart({ day: this.plan.day })),
      onHome: () => this.leave(() => this.scene.start('Map')),
      onRelaxed: (on) => this.handle(this.sim.setRelaxed(on)),
    });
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
    this.tip(HINTS.queueWait);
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
        const warmHoney = before === 'osmanthusHoney' && held !== null && !this.isCold(held);
        if (!held || (before !== 'osmanthus' && before !== 'osmanthusHoney') || warmHoney) {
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
        else if (r.reason === 'notOnCounter') this.tip(before !== 'osmanthus' ? HINTS.honeyCakeOnly : this.isCold(held) ? HINTS.honeyCold : HINTS.honeyOnCounter);
        // 已经淋过蜜的：还热就说「可以端过去」，凉了就说倒掉（规则先看是不是原味、再看凉没凉，所以这里自己看一眼）
        else if (r.reason === 'notPlain') this.tip(before !== 'osmanthusHoney' ? HINTS.honeyCakeOnly : this.isCold(held) ? HINTS.cooledHeld : HINTS.honeyAgain);
        else if (r.reason === 'cold') this.tip(HINTS.honeyCold);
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
          this.tip(HINTS.bucketFirst);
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
    const c = this.sim.state.customers.find((x) => x.seat === seat);
    if (!c) return;
    if (!this.selected) {
      // 拿着蜜罐点客人：蜜罐还拿着，说一句怎么淋
      if (this.potHeld) this.tip(HINTS.honeyPot);
      else if (c.phase === 'waiting' && !this.tut) this.tip(HINTS.pickFirst);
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
        if (!hasSeen(mixup.id)) this.hint(mixup.id, mixup.msg);
        else this.tip(mixup.msg);
      } else {
        this.handle(r.events);
      }
    } else if (r.reason === 'notReady') this.tip(HINTS.notReady);
    else if (r.reason === 'empty') this.select(null);
    else if (r.reason === 'cold') {
      // 凉了：客人摇摇头（东西还拿在手上，可以去倒掉）
      this.views.get(c.id)?.shake();
      services.audio.playSfx('wrong');
      this.tip(HINTS.coldServe);
    }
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
    if (item === 'osmanthus' && left.includes('osmanthusHoney') && !left.includes('osmanthus')) {
      return held.at === 'serve' ? { id: 'hint-needHoney', msg: HINTS.needHoney } : { id: 'hint-honeyOnCounter', msg: HINTS.honeyOnCounter };
    }
    if (item === 'osmanthusHoney' && left.includes('osmanthus') && !left.includes('osmanthusHoney')) {
      return { id: 'hint-needPlain', msg: HINTS.needPlain };
    }
    return null;
  }

  /** 拿起蜜罐（手上拿着的那样放回原处）；第一次拿起时说一句怎么淋 */
  private holdPot(): void {
    services.audio.playSfx('tap');
    this.select(null);
    this.potHeld = true;
    this.counter.setPotHeld(true);
    // 「要淋蜜的」那条第一次提示正指着蜜罐：蜜罐拿起来了，这条就算说完了，马上收掉，换成下一步，
    // 下一步整整说 3.8 秒（v0.3.5 第二轮复查：原来只用那条剩下的时间，拿得晚的话下一步一闪就没了，以后也不再说）。
    // 小手改指出餐台上的那块桂花糕；那块已经不在了或者凉了，小手就不指
    const ph = this.potHint;
    this.potHint = null;
    let at: { x: number; y: number } | undefined;
    if (ph && this.time.now < ph.until) {
      this.hintHide?.remove();
      this.hintHide = undefined;
      this.pointer.hide();
      this.hintUntil = 0;
      if (this.sim.state.serve[ph.slot] === 'osmanthus' && !this.isCold({ at: 'serve', index: ph.slot })) {
        at = { x: this.L.serveX[ph.slot], y: this.L.serveY + 6 };
      }
    }
    this.hint('hint-potHeld', HINTS.honeyPot, at, at !== undefined, () => this.potHeld);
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
    if (r.reason === 'cold') this.tip(HINTS.honeyCold);
    else if (cold) this.tip(HINTS.cooledHeld);
    else if (item === 'osmanthusHoney') this.tip(HINTS.honeyAgain);
    else this.tip(HINTS.honeyCakeOnly);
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
    const h = this.sim.state.heat;
    const list = spot.at === 'brew' ? h.brew : spot.at === 'steam' ? h.steam : h.serve;
    return list[spot.index]?.cold === true;
  }

  private itemAt(spot: Spot): ItemId | null {
    const st = this.sim.state;
    if (spot.at === 'serve') return st.serve[spot.index] ?? null;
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
      switch (e.type) {
        case 'customerArrive': {
          const v = new CustomerView(this, L, e, this.stools[e.seat], this.widestOrder(), this.plan.day);
          this.views.set(e.id, v);
          break;
        }
        case 'customerQueue': {
          // 座位满了：进门站到门口等
          const v = new CustomerView(this, L, { id: e.id, kind: e.kind, seat: null }, undefined, this.widestOrder(), this.plan.day);
          this.views.set(e.id, v);
          // 第一次有人在门口等：只说一句，不用小手指（小手指的都是要点的东西，门口的客人还不能点）。
          // 别的第一次提示还没看完就等下一位再说（排在后面说，人可能已经坐下了）
          if (this.time.now >= this.hintUntil) this.hint('hint-queue', HINTS.queue);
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
          audio.playSfx('steam');
          // 买了双层蒸笼以后第一次蒸：说一句「蒸着的时候再点一下，多放一笼」，小手从下往上指着这只蒸笼
          // （轮到说的时候已经蒸好了、或者已经放了两笼，就这次不说，下次蒸的时候再说）
          const layers = this.plan.steamLayers ?? 1;
          if (layers >= 2) {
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
          audio.playSfx('steam', { volume: 0.8 });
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
          if (!this.plan.autoToCounter && this.time.now >= this.hintUntil) {
            const p = this.counter.steamerPos(e.steamer);
            this.hint('hint-steamReady', HINTS.steamReady, { x: p.x, y: L.baseY + 6 }, true);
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
          // 第一次有原味桂花糕放到出餐台、正好有人等着要淋蜜的：落地以后小手从下往上指着蜜罐，说怎么淋
          // （轮到说的时候这块已经端走、淋过或凉了，就这次不说，下次再说）
          if (e.item === 'osmanthus' && this.counter.honey && this.wantsHoney()) {
            const pot = this.counter.honey;
            const at = e.to;
            this.time.delayedCall(FLY_MS, () => {
              if (this.stage !== 'business') return;
              // 这块已经拿在手上了（落地时还拿着，或者排队等提示时拿起来了）：只说点蜜罐；
              // 蜜罐已经拿在手上了（先点蜜罐的淋法）：只说点桂花糕，小手指着这块桂花糕
              const held = () => this.selected?.at === 'serve' && this.selected.index === at;
              this.hint(
                'hint-honey',
                () => {
                  // 说「点一下蜜罐」、小手指着蜜罐的时候记一下：这时候拿起蜜罐，小手就跟着改指这块桂花糕（holdPot）
                  if (!this.potHeld && !held()) this.potHint = { until: this.time.now + 3800, slot: at };
                  return this.potHeld ? HINTS.honeyPot : held() ? HINTS.honeyHeld : HINTS.honey;
                },
                // 小手指哪里也到说的时候再定（排在别的提示后面时，这中间可能拿起、放下了蜜罐）
                () => (this.potHeld ? { x: L.serveX[at], y: L.serveY + 6 } : { x: pot.x, y: L.baseY + 6 }),
                true,
                () => this.sim.state.serve[at] === 'osmanthus' && !this.isCold({ at: 'serve', index: at }) && this.wantsHoney(),
              );
            });
          }
          break;
        }
        case 'steamCounterFull':
          this.hint('hint-counterFull', HINTS.counterFull);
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
            this.tip(held ? HINTS.brewFullColdHeld : HINTS.brewFullCold);
            break;
          }
          const phases = st.brew.map((b) => b.phase);
          const msg = warm ? HINTS.brewFull : phases.includes('leaves') ? HINTS.brewFullLeaves : HINTS.brewFullWait;
          this.hint('hint-brewFull', msg);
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
          this.hint('hint-kettleIdle', HINTS.kettleIdle);
          break;
        case 'teaReady':
          this.counter.readyFlash(e.slot);
          audio.playSfx('ready');
          // 学过旧教学（泡好的茶自己走）的存档：第一次泡好时说一下现在要点一下（只说一次）
          // 有别的第一次提示正在说，就这次先不说（不排队：排到的时候这杯可能已经放走了，小手会指着空位），下次泡好再说
          if (!this.tut && !this.plan.autoToCounter && this.time.now >= this.hintUntil) {
            this.hint('hint-place', TUTORIAL.place, { x: L.brewX[e.slot], y: L.brewY + 6 }, true);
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
          this.hint('hint-counterFull', HINTS.counterFull);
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
          if (!e.complete) this.time.delayedCall(FLY_MS, () => this.hint('hint-partServed', HINTS.partServed, undefined, false, this.stillMissing(e.id)));
          break;
        }
        case 'notWanted':
          this.views.get(e.id)?.shake();
          audio.playSfx('wrong');
          this.hint('hint-notWanted', HINTS.notWanted);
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
          this.counter.drizzleFx(e.slot, 'osmanthus', 'osmanthusHoney');
          this.time.delayedCall(400, () => audio.playSfx('ready', { volume: 0.5 }));
          break;
        case 'cooled': {
          // 凉了（docs/rules.md 3.8）：「凉」字小圆牌弹出来；拿在手上的这一样凉了，客人气泡里的图不再跳
          this.counter.coldPop(e.at);
          if (this.selected && this.selected.at === e.at.at && this.selected.index === e.at.index) {
            for (const v of this.views.values()) v.pulse(null);
          }
          // 第一次凉：说一句，小手从下往上指着它（不挡住上面的「凉」字小圆牌）。
          // 别的第一次提示还没看完就排在后面；轮到时这一格已经倒掉了（或放上了热的）就这次不说，下次凉了再说
          const at = e.at;
          const x = at.at === 'brew' ? L.brewX[at.index] : at.at === 'steam' ? L.steamerX[at.index] : L.serveX[at.index];
          const y = at.at === 'brew' ? L.brewY : at.at === 'steam' ? L.baseY : L.serveY;
          // 说的时候已经拿在手上了：再点它就放下了，只说点小木桶
          const held = () => this.selected?.at === at.at && this.selected.index === at.index;
          this.hint('hint-cooled', () => (held() ? HINTS.cooledHeld : HINTS.cooled), { x, y: y + 6 }, true, () => this.isCold(at));
          break;
        }
      }
    }
  }

  /** 有没有正在等、还没上淋蜜桂花糕的客人 */
  private wantsHoney(): boolean {
    return this.sim.state.customers.some(
      (c) => c.phase === 'waiting' && c.order.filter((it) => it === 'osmanthusHoney').length > c.served.filter((it) => it === 'osmanthusHoney').length,
    );
  }

  /** 今天点得最多的客人点了几样（门口的耐心条按这么宽的点单气泡来躲，CustomerView.showQueueTag） */
  private widestOrder(): number {
    return Math.max(1, ...this.plan.customers.map((c) => c.order.length));
  }

  /** 茶盘、出餐台、蒸笼上的东西画多大（出餐台上的小一点，蒸笼上的那一笼大一点） */
  private spotScale(spot: Spot, item: ItemId): number {
    if (spot.at === 'steam') return this.counter.steamerItemScale(item);
    return spot.at === 'serve' ? this.counter.serveItemScale(item) : this.L.s;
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
    if (order.length >= 3) this.hint('hint-threeItems', HINTS.threeItems, undefined, false, this.stillMissing(id));
    else if (order.length === 2) this.hint('hint-twoItems', HINTS.twoItems, undefined, false, this.stillMissing(id));
    // 第一次点要蒸的点心：指着蒸笼（淋蜜的桂花糕也是先蒸原味的，docs/rules.md 3.7）
    const base = order.map((it) => (it === 'osmanthusHoney' ? 'osmanthus' : it));
    (this.plan.steamers ?? []).forEach((p, i) => {
      if (!base.includes(p.item)) return;
      const stove = this.counter.stoves[i];
      // 蒸笼空着才说（先蒸上备着的，就不用说「点一下蒸笼」了，下次空着再说）；照着点了、开始蒸了，
      // 小手和这句马上收起来，不盖住进度圈（v0.5.0，自动测试看到的）
      const idle = () => this.sim.state.steam[i]?.phase === 'idle';
      if (stove) this.hint(`hint-steam-${p.item}`, HINTS.steamFirst, { x: stove.x, y: this.L.baseY - stove.displayHeight - 4 }, false, idle, () => !idle());
    });
    // 第一次点红茶、菊花茶：告诉在哪个罐子
    for (const tea of ['red', 'chrysanthemum'] as const) {
      if (order.includes(tea)) {
        const i = TEAS.indexOf(tea);
        const can = this.counter.canisters[i];
        this.hint(`hint-${tea}`, HINTS[tea], { x: can.x, y: this.L.baseY - can.displayHeight - 4 });
      }
    }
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
    const label = text(this, from.x, from.y - 30, `+${amount} 文`, 22, { bold: true, color: COLOR.red, stroke: COLOR.cream, strokePx: 8 })
      .setOrigin(0.5)
      .setDepth(72);
    this.tweens.add({ targets: label, y: label.y - 70, alpha: { from: 1, to: 0 }, duration: 1300, delay: 300, ease: 'Quad.out', onComplete: () => label.destroy() });
    // 金币飞进左上角的钱数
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
    // 连击
    if (e.combo >= 2) {
      audio.playSfx('combo', { rate: 1 + Math.min(e.combo - 2, 6) * 0.12 });
      const t = text(this, from.x, from.y - 110, `连击 ×${e.combo}！`, 28, { bold: true, color: COLOR.red, stroke: COLOR.cream, strokePx: 10 })
        .setOrigin(0.5)
        .setDepth(73)
        .setScale(0.4);
      this.tweens.add({ targets: t, scale: 1, duration: 260, ease: 'Back.out' });
      this.tweens.add({ targets: t, alpha: 0, y: t.y - 40, delay: 1100, duration: 500, onComplete: () => t.destroy() });
      petals(this, from.x, from.y - 110, 10);
      this.hint('hint-combo', HINTS.combo);
    }
  }

  // ---------------- 提示 ----------------

  /**
   * 第一次碰到时提示一次（记进存档，以后不再提示）。
   * still：排在后面、轮到它时再看一眼还该不该说（比如小手要指的那样东西还在不在）；不该说就这次不说，下次碰到再说。
   * msg 也可以是一个函数：轮到它说的时候再挑哪一句（比如那样东西这时候是不是拿在手上）；pointAt 也一样（小手指哪里）
   * doneWhen：玩家已经照着做了（比如蒸笼开始蒸了）：这句和小手提前收起来，不等满 3.8 秒
   */
  private hint(
    id: string,
    msg: string | (() => string),
    pointAt?: { x: number; y: number } | (() => { x: number; y: number }),
    fromBelow = false,
    still?: () => boolean,
    doneWhen?: () => boolean,
  ): void {
    if (this.tut || hasSeen(id)) return;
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
    const until = this.time.now + 3800;
    this.hintUntil = until;
    const toastId = this.toast.show(typeof msg === 'function' ? msg() : msg, 3800);
    const p = typeof pointAt === 'function' ? pointAt() : pointAt;
    let hide: Phaser.Time.TimerEvent | undefined;
    if (p) {
      this.pointer.point(p.x, p.y, fromBelow);
      hide = this.hintHide = this.time.delayedCall(3800, () => {
        this.hintHide = undefined;
        if (!this.tut) this.pointer.hide();
      });
    }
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
        this.toast.hideIf(toastId);
        if (hide && this.hintHide === hide) {
          hide.remove();
          this.hintHide = undefined;
          if (!this.tut) this.pointer.hide();
        }
        this.hintUntil = this.time.now;
      },
    });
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
    this.hint('hint-coolIntro', HINTS.coolIntro);
    if (steamed && introSeen) this.hint('hint-steamWarm', HINTS.steamWarm);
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
    // 按最好的成绩算：以前过了的一天再玩一次、这次没拿到星，也照样能去下一天
    const next = latestOpenDay(services.save.days, LAST_DAY) > this.plan.day && DAYS[this.plan.day + 1] ? this.plan.day + 1 : null;
    // 这一章的最后一天（第 5 天）：拿到过星星，「下一天」换成「看结尾」（每次拿到过星星都能看，看过了也能再看）
    const ending = ENDING_AFTER_DAY[this.plan.day];
    const endingOpen = !!ending && (services.save.days[String(this.plan.day)]?.bestStars ?? 0) >= 1;
    resultsPanel(this, {
      result: r,
      onAgain: () => this.leave(() => this.scene.restart({ day: this.plan.day })),
      onHome: () => this.leave(() => this.scene.start('Map')),
      onNext: endingOpen
        ? () => this.leave(() => this.scene.start('Story', { afterDay: this.plan.day }))
        : next
          ? () => this.leave(() => this.scene.restart({ day: next }))
          : undefined,
      nextTitle: endingOpen ? `接下来：${ending.chapter}的结尾` : next ? `下一天：第 ${next} 天「${DAY_TITLES[next] ?? ''}」` : undefined,
      nextLabel: endingOpen ? '看结尾 ▶' : undefined,
      // 装修多给的小费：每位付了钱的客人 tipBonus 文
      decorTips: (this.plan.tipBonus ?? 0) * r.servedCount,
      shopNote: buyableCount(services.save) > 0 ? `小铺里有 ${buyableCount(services.save)} 样东西买得起了` : undefined,
    });
  }

  /** 这一天打完有结尾剧情：开门时就在后台把插图下载下来（营业要三分钟，看结尾时早就下好了，载入很快）。
   *  只下载，不做成贴图：营业时不会因为到了一张图顿一下（StoryScene 看结尾时才做成贴图） */
  private preloadEnding(): void {
    const ending = ENDING_AFTER_DAY[this.plan.day];
    if (!ending) return;
    warmStoryImages(ending.pages.map((p) => p.image));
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
