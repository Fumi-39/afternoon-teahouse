// 地图画面（天和天之间）：一章一张地图铺满屏幕，每一天是插在那一处上方的一枚圆印章（上面一排星星）。
// 点印章弹出这一天的日卡（最好成绩、三档目标、「开门营业」）；还没开的印章是灰的、带一把小锁。
// 下面一排：左边「回到门口」「设置」，右边「图鉴」「小铺」（有新东西时右上角一个「新」字）。剧情也各有一枚印章，点它再看一遍。
// 第二章开了以后，顶上正中有一块牌子，来回换两章的地图。
// 画的是哪一章，全照 src/data/chapters.ts 那张表。第一章是老街的鸟瞰图；第二章是一张没画完的写生，过一天上一块颜色（riverMap.ts）。
// 转屏、工具栏伸缩时整页重排，开着的面板重排以后接着开（和标题画面一样的做法）。
import Phaser from 'phaser';
import { BACK_TO_OLD_STREET, GO_TO_PAVILION, STORY_AGAIN, STORY_FIRST } from '../../data/ch2/map';
import { CHAPTERS, chapterOpen, dayNo, visited, type Chapter, type ChapterId, type StorySpot } from '../../data/chapters';
import type { MapSpot } from '../../data/map';
import type { StoryId } from '../../data/stories';
import { isDebug } from '../../env';
import { planOf } from '../../game/dayPlans';
import { dayCleared, newestDay } from '../../game/progress';
import { addWallet, hasSeen, rememberSeen, services, shopReset } from '../../game/services';
import { buyableCount } from '../../game/shop';
import { enterSafeStop, leaveSafeStop } from '../../systems/pwa/swap';
import { safeAreaInGame, unitsForPt } from '../../ui/layout';
import { newBadge, openModal, type Modal } from '../../ui/modal';
import { COLOR, button, fitText, paper, paperInset, text } from '../../ui/widgets';
import { noteDialog } from '../day/panels';
import { openSettings, type SettingsPanel } from '../settingsPanel';
import { dexNewCount, openDex, type DexPanel } from './dexPanel';
import { SEAL_R, TAIL, chapterSign, mapLayout, pinCenter, spotAt, storyCenter, type MapLayout } from './mapLayout';
import { bloom, paintedId, riverMap } from './riverMap';
import { openShop, shopStartTab, type ShopPanel, type ShopTab } from './shopPanel';

const FADE = { r: 0x3b, g: 0x26, b: 0x18 };
/**
 * 进来这么久以内不接点击（第二章，还有从第二章换过来的时候）。没有纸签的剧情说完直接回地图，一下一下点着看的人多点的那一下，
 * 正好会点开小铺；两章换来换去的牌子在同一个地方，多点的那一下又换回去了
 */
const TAP_GUARD_MS = 750;

type Open =
  | { kind: 'shop'; tab: ShopTab }
  | { kind: 'dex'; id: string | null }
  | { kind: 'day'; day: number }
  | { kind: 'story'; id: StoryId }
  | { kind: 'settings' }
  | null;

/** 星星用形状写（★ 拿到的、☆ 没拿到的），不只靠颜色 */
function starLine(stars: number): string {
  const n = Math.max(0, Math.min(3, stars));
  return '★'.repeat(n) + '☆'.repeat(3 - n);
}

export class MapScene extends Phaser.Scene {
  /** 这是哪一章的地图 */
  private ch: Chapter = CHAPTERS[1];
  private leaving = false;
  private shop?: ShopPanel;
  private dex?: DexPanel;
  private card?: Modal;
  private settings?: SettingsPanel;
  /** card 现在是哪一张：某一天的日卡，还是剧情印章的小卡 */
  private cardOf: Open = null;
  /** 地图的底图 */
  private map!: Phaser.GameObjects.Image;
  /** 地图图片画在哪里、印章缩多少（印章按它摆，src/scenes/map/mapLayout.ts） */
  private ML: MapLayout = { rect: { x: 0, y: 0, w: 1, h: 1 }, k: 1 };
  /** 面板开着时买了东西、看了图鉴：面板关上以后要重画地图 */
  private dirty = false;
  /** 已经排好「过一会儿重画」了（不要每一帧都排一个） */
  private redrawQueued = false;
  /** 屏幕上方那一行小字提示（同时只留一行：连点灰印章时不叠成好几层） */
  private hintBar?: Phaser.GameObjects.Container;
  /** 第一次来时「过一会儿说一句怎么用」的计时（重排时先取消它） */
  private introTimer?: Phaser.Time.TimerEvent;
  /** 这一次来已经说过一句了（老街的「外婆要带你去看老茶亭」，写生上的添了颜色、是谁画的、画完了）：一次只说一句，下一句等下次来 */
  private noted = false;
  /** 什么时候进来的（performance.now） */
  private since = 0;

  constructor() {
    super('Map');
  }

  /** chapter 每次都要写明：不写的话，Phaser 会沿用上一次进来时的那一章。hold：刚进来先不接点击（TAP_GUARD_MS） */
  create(data: { chapter?: ChapterId; hold?: boolean } = {}): void {
    // 别的页面换上了新版本：地图和标题画面一样，是可以马上刷新的地方（src/systems/pwa/swap.ts）
    if (enterSafeStop()) return;
    this.ch = CHAPTERS[data.chapter ?? 1];
    this.leaving = false;
    this.dirty = false;
    this.redrawQueued = false;
    this.noted = false;
    this.shop = undefined;
    this.dex = undefined;
    this.card = undefined;
    this.settings = undefined;
    this.hintBar = undefined;
    // Phaser 会重复用同一个场景对象：上一次的计时已经随场景关掉了，别再拿它去删
    this.introTimer = undefined;
    // 过一会儿由 update 放开。不用计时器：转屏重排会把计时器都删掉，那就一直点不了了
    this.since = performance.now();
    this.input.enabled = !(this.ch.map.painted || data.hold);
    this.build();
    this.scale.on('resize', this.rebuild, this);
    this.events.once('shutdown', () => {
      leaveSafeStop();
      this.scale.off('resize', this.rebuild, this);
      // 设置开着就离开了（不该发生，保险起见）：音乐别一直压低
      if (this.settings?.isOpen()) services.audio.setDucked(false);
    });
    services.audio.playMusic('rest');
    this.cameras.main.fadeIn(300, FADE.r, FADE.g, FADE.b);
    this.introLater();
  }

  /**
   * 第一次来：过一会儿说一句怎么用（点「好的」才记成看过）。
   * 重排（转屏、工具栏伸缩）会把还没弹出来的、已经弹出来的说明一起删掉，所以重排以后也再排一次
   */
  private introLater(): void {
    // 先取消还没弹出来的那一次：两次重排挨在同一帧里时，removeAllEvents 删不掉刚排上的计时器，
    // 会弹出两张一样的说明（Astra 审查 D7 第 15 条）。removeEvent 连还没生效的也删
    if (this.introTimer) this.time.removeEvent(this.introTimer);
    this.introTimer = undefined;
    const { seen, say } = this.ch.intro;
    if (hasSeen(seen)) {
      this.paintLater();
      return;
    }
    const tell = () => {
      this.introTimer = undefined;
      if (this.leaving || hasSeen(seen)) return;
      // 手快，已经点开了小卡、小铺：等关上（小铺还要等整页重画完）再说，和 sayNote 一样
      if (this.isPanelOpen() || this.dirty) {
        this.introTimer = this.time.delayedCall(450, tell);
        return;
      }
      noteDialog(this, say, () => {
        rememberSeen(seen);
        this.paintLater();
      });
    };
    this.introTimer = this.time.delayedCall(450, tell);
  }

  /** 有话就说一句；第二章先让刚过的那几天，颜色在画上慢慢晕开，晕完再说 */
  private paintLater(): void {
    this.introTimer = undefined;
    if (this.leaving) return;
    const days = this.ch.map.painted ? this.clearedDays().filter((d) => !hasSeen(paintedId(d))) : [];
    // 'front'：地图的图没进来，没有东西可晕
    if (days.length > 0 && this.map.texture.key !== 'front') bloom(this.map, this.ML, days, () => this.sayNote());
    else this.introTimer = this.time.delayedCall(450, () => this.sayNote());
  }

  /** 说一句（src/data/chapters.ts 每一章的 note）；点「好的」才记成看过 */
  private sayNote(): void {
    this.introTimer = undefined;
    if (this.leaving || this.noted) return;
    const note = this.ch.note(services.save.days, services.save.seen);
    if (!note) return;
    // 一进来就点开了小卡、设置：等关上了再说，不然这一次就漏掉了。
    // 刚在小铺买了东西：等整页重画完再说，不然刚弹出来的纸会被一起删掉，闪一下
    if (this.isPanelOpen() || this.dirty) {
      this.introTimer = this.time.delayedCall(450, () => this.sayNote());
      return;
    }
    noteDialog(this, note.say, () => {
      rememberSeen(note.seen);
      this.noted = true;
    });
  }

  /** 这一章拿到过星星的天（内部编号，从小到大） */
  private clearedDays(): number[] {
    return Object.keys(this.ch.map.spots).map(Number).filter((d) => dayCleared(services.save.days, d));
  }

  private isPanelOpen(): boolean {
    return !!(this.shop?.isOpen() || this.dex?.isOpen() || this.card?.isOpen() || this.settings?.isOpen());
  }

  /** 现在开着哪个面板（重排以后接着开） */
  private openNow(): Open {
    if (this.shop?.isOpen()) return { kind: 'shop', tab: this.shop.tab() };
    if (this.dex?.isOpen()) return { kind: 'dex', id: this.dex.current() };
    if (this.card?.isOpen()) return this.cardOf;
    if (this.settings?.isOpen()) return { kind: 'settings' };
    return null;
  }

  private rebuild(): void {
    const reopen = this.openNow();
    // 设置开着的时候重排：先把音乐的压低放开（设置面板关上时才会放开，重排是直接删掉的），重排以后再打开
    if (reopen?.kind === 'settings') services.audio.setDucked(false);
    this.shop = undefined;
    this.dex = undefined;
    this.card = undefined;
    this.settings = undefined;
    this.hintBar = undefined;
    this.tweens.killAll();
    this.time.removeAllEvents();
    // 排好的「过一会儿重画」也一起删掉了；dirty 还在的话，下一帧会再排
    this.redrawQueued = false;
    for (const obj of [...this.children.list]) obj.destroy();
    this.build();
    if (reopen?.kind === 'shop') this.openShopPanel(reopen.tab, false);
    else if (reopen?.kind === 'dex') this.openDexPanel(reopen.id, false);
    else if (reopen?.kind === 'day') this.openDayCard(reopen.day, false);
    else if (reopen?.kind === 'story') this.openStoryCard(reopen.id, false);
    else if (reopen?.kind === 'settings') this.openSettingsPanel();
    // 面板接着开的也要排：话还没说的，等面板关上再说
    this.introLater();
  }

  /** 整页画一遍（买了东西、看了图鉴以后也重画，按钮上的「新」字跟着变） */
  private build(): void {
    const { ch } = this;
    const w = this.scale.width;
    const h = this.scale.height;
    const canvas = this.game.canvas;
    const safe = safeAreaInGame(canvas);

    // 地图：iPhone 上铺满（比屏幕高的时候顶边对齐、只裁下面）；很窄的屏幕缩小到每一处都放得下（mapLayout.ts）
    // 第二章先拼好已经上了颜色的；刚过的那几天还是线稿，等会儿晕开（paintLater）
    const texture = ch.map.painted ? riverMap(this, this.clearedDays().filter((d) => hasSeen(paintedId(d)))) : ch.map.texture;
    const key = this.textures.exists(texture) ? texture : 'front';
    const src = this.textures.get(key).getSourceImage() as { width: number; height: number };
    this.ML = mapLayout(w, h, src.width, src.height, safe, this.allSpots());
    const r = this.ML.rect;
    // 地图没铺满时露出来的底：深茶色
    if (r.x > 0.5 || r.y > 0.5 || r.x + r.w < w - 0.5 || r.y + r.h < h - 0.5) {
      this.add.rectangle(0, 0, w, h, 0x3b2618, 1).setOrigin(0, 0);
    }
    this.map = this.add.image(r.x, r.y, key).setOrigin(0, 0).setScale(r.w / src.width);
    if (key === 'front') this.add.rectangle(0, 0, w, h, 0x3b2618, 0.35).setOrigin(0, 0);

    // 左上：章名和钱包（一张纸签）
    const inset = paperInset(0.5);
    const chapter = text(this, 0, 0, ch.name, 20, { bold: true }).setOrigin(0, 0);
    const wallet = text(this, 0, 0, `钱包里有 ${services.save.wallet} 文`, 18, { bold: true, color: COLOR.red }).setOrigin(0, 0);
    const plateW = Math.max(chapter.width, wallet.width) + 2 * inset + 30;
    const plateH = chapter.height + wallet.height + 2 * inset + 6;
    const plate = this.add.container(safe.left + plateW / 2, safe.top + plateH / 2);
    plate.add(paper(this, plateW, plateH, 0.5));
    chapter.setPosition(-plateW / 2 + inset + 15, -plateH / 2 + inset);
    wallet.setPosition(chapter.x, chapter.y + chapter.height + 6);
    plate.add([chapter, wallet]);

    // 每一天的印章（前一天拿到星星才开，docs/rules.md 第 7 节）；还有这一章的剧情
    const days = services.save.days;
    const newest = newestDay(days, ch.first, ch.last);
    for (let d = ch.first; d <= ch.last; d++) {
      const spot = ch.map.spots[d];
      if (!spot || !planOf(d)) continue;
      this.dayPin(d, spot, d <= newest, d === newest && !dayCleared(days, d), newest);
    }
    for (const s of ch.stories) {
      if (s.after === null ? hasSeen(s.id) : dayCleared(days, s.after)) this.storyPin(s);
    }

    // 下面一排按钮：左边「回到门口」「设置」，右边「图鉴」「小铺」
    const bh = unitsForPt(52, canvas);
    const by = h - safe.bottom - bh / 2 - 4;
    const GAP = 24;
    // 四个按钮一共 10.5 个按钮高那么宽、中间至少空 4 个间隔；iPad 那样窄的屏幕放不下就一起窄一点（字照样放得下）
    const f = Math.min(1, (w - safe.left - safe.right - 4 * GAP) / (bh * 10.5));
    const wide = bh * 2.8 * f;
    const narrow = bh * 2.1 * f;
    let left = safe.left;
    button(this, left + wide / 2, by, { kind: 'paper', label: '回到门口', w: wide, h: bh, pt: 18, onTap: () => this.go('Title') }).setDepth(50);
    left += wide + GAP;
    // 设置（轻松模式、音量）：v0.4.3 起天和天之间待在地图上，不用绕回门口才能开（复查时发现的）
    button(this, left + narrow / 2, by, {
      kind: 'paper', label: '设置', w: narrow, h: bh, pt: 18, onTap: () => this.openSettingsPanel(),
    }).setDepth(50);
    const shopX = w - safe.right - wide / 2;
    const shopBtn = button(this, shopX, by, { kind: 'wood', label: '小铺', w: wide, h: bh, pt: 20, onTap: () => this.openShopPanel(shopStartTab(ch.pavilion), true) });
    const dexX = shopX - wide - GAP;
    const dexBtn = button(this, dexX, by, { kind: 'paper', label: '图鉴', w: wide, h: bh, pt: 20, onTap: () => this.openDexPanel(null, true) });
    shopBtn.setDepth(50);
    dexBtn.setDepth(50);
    // 「新」字盖在按钮右上角里面一点（屏幕最右边的「小铺」也不出界）
    if (buyableCount(services.save, ch.pavilion) > 0) newBadge(this, shopX + wide / 2 - 34, by - bh / 2 + 2).setDepth(51);
    if (dexNewCount(ch.dex) > 0) newBadge(this, dexX + wide / 2 - 34, by - bh / 2 + 2).setDepth(51);

    // 第二章开了：顶上正中一块牌子，来回换两章的地图
    const twoChapters = chapterOpen(2, days);
    if (twoChapters) this.chapterSwitch(safe.left + plateW, safe.top, bh);
    // 调试的按钮让到牌子下面
    if (isDebug) this.debugTools(safe.top + (twoChapters ? 130 : 0));
  }

  /** 去另一章的牌子。去第二章的是木牌，还没去过时带「新」字；去要先过那道门（图可能还没下完，scenes/ChapterGate.ts） */
  private chapterSwitch(plateRight: number, top: number, bh: number): void {
    const at = chapterSign(this.scale.width, plateRight, top, bh);
    const there = this.ch.id === 1;
    button(this, at.x, at.y, {
      kind: there ? 'wood' : 'paper', label: there ? GO_TO_PAVILION : BACK_TO_OLD_STREET, w: at.w, h: at.h, pt: 20,
      onTap: () => (there ? this.go('Gate') : this.go('Map', { chapter: 1, hold: true })),
    }).setDepth(50);
    if (there && !visited(2, services.save.seen)) newBadge(this, at.x + at.w / 2 - 12, at.y - at.h / 2 + 20).setDepth(51);
  }

  /** 要插印章的每一处：每一天的，和剧情的 */
  private allSpots(): MapSpot[] {
    return [...Object.values(this.ch.map.spots), ...this.ch.stories.map((s) => s.spot)];
  }

  /** 一枚圆印章：open 是朱红的（有一圈米色的边），没开是灰的（带一把小锁）；中间写字 */
  private seal(label: string, open: boolean, pt = 30): Phaser.GameObjects.Container {
    const c = this.add.container(0, 0);
    const g = this.add.graphics();
    g.fillStyle(0x000000, 0.22).fillCircle(4, 6, SEAL_R);
    g.fillStyle(open ? COLOR.redN : 0x9c8a74, 1).fillCircle(0, 0, SEAL_R);
    if (open) g.lineStyle(5, COLOR.creamN, 0.95).strokeCircle(0, 0, SEAL_R - 9);
    else g.lineStyle(4, COLOR.creamN, 0.5).strokeCircle(0, 0, SEAL_R - 2);
    const t = text(this, 0, 0, label, pt, { bold: true, color: COLOR.cream }).setOrigin(0.5);
    fitText(t, SEAL_R * 1.5, SEAL_R * 1.4);
    c.add([g, t]);
    if (!open) {
      // 小锁：锁身 + 锁梁（形状，不只靠颜色）
      const lock = this.add.graphics();
      const lx = SEAL_R * 0.62;
      const ly = SEAL_R * 0.55;
      lock.fillStyle(COLOR.creamN, 1).fillCircle(lx, ly, 25);
      lock.lineStyle(5, COLOR.inkN, 1).beginPath().arc(lx, ly - 6, 9, Math.PI, 0).strokePath();
      lock.fillStyle(COLOR.inkN, 1).fillRoundedRect(lx - 13, ly - 4, 26, 19, 4);
      c.add(lock);
    }
    return c;
  }

  /**
   * 第 d 天的印章：插在那一处的屋顶上方，下面一个小尖指着它，上面一排星星。
   * 整枚印章（连小尖、星星）按 ML.k 缩放：里面的东西都按原大写，小尖的尖头换算回原大的坐标
   */
  private dayPin(d: number, spot: MapSpot, open: boolean, fresh: boolean, newest: number): void {
    const safe = safeAreaInGame(this.game.canvas);
    const k = this.ML.k;
    const p = pinCenter(this.ML, spot, this.scale.width, safe);
    const pin = this.add.container(p.x, p.y).setDepth(20).setScale(k);
    const tail = this.add.graphics();
    tail.fillStyle(open ? COLOR.redN : 0x9c8a74, 1).fillTriangle(-16, SEAL_R - 12, 16, SEAL_R - 12, (p.tipX - p.x) / k, SEAL_R + TAIL);
    pin.add([tail, this.seal(String(dayNo(d)), open)]);
    if (open) {
      // 上面一排星星：深色底上金色的星（★ 拿到的、☆ 没拿到的）
      const stars = starLine(services.save.days[String(d)]?.bestStars ?? 0);
      const st = text(this, 0, -SEAL_R - 8, stars, 18, { bold: true, color: COLOR.gold, stroke: COLOR.ink, strokePx: 6 }).setOrigin(0.5, 1);
      const back = this.add.graphics();
      back.fillStyle(0x3b2618, 0.55).fillRoundedRect(-st.width / 2 - 8, st.y - st.height - 2, st.width + 16, st.height + 4, 14);
      pin.add([back, st]);
    }
    if (fresh) {
      // 最新开的、还没拿到星星的一天：外面一圈金光一闪一闪，印章轻轻上下浮
      const ring = this.add.graphics();
      ring.lineStyle(8, 0xf6d27a, 1).strokeCircle(0, 0, SEAL_R + 10);
      pin.addAt(ring, 0);
      this.tweens.add({ targets: ring, alpha: { from: 1, to: 0.2 }, scale: { from: 1, to: 1.12 }, duration: 800, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
      this.tweens.add({ targets: pin, y: p.y - 8 * k, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    }
    // 能点的范围（按原大写，跟着容器一起缩）
    pin.setSize(SEAL_R * 2 + 24, SEAL_R * 2 + 24).setInteractive({ useHandCursor: true });
    let pressed = false;
    pin.on('pointerdown', () => {
      pressed = true;
    });
    pin.on('pointerout', () => {
      pressed = false;
    });
    pin.on('pointerup', (ptr: Phaser.Input.Pointer) => {
      // 来电、系统手势把这次触摸取消了：不算点了（Astra 审查 D7 第 3 条）
      if (ptr.wasCanceled) pressed = false;
      if (!pressed || this.leaving || this.isPanelOpen()) return;
      pressed = false;
      if (!open) {
        services.audio.playSfx('wrong');
        this.tweens.add({ targets: pin, angle: { from: -8, to: 0 }, duration: 320, ease: 'Back.out' });
        // 前一天也还没开（往后跳了好几天）：说最新开的那一天（不然说的那一天也是灰的，照着做做不到；复查时发现的）
        this.hint(d - 1 <= newest ? `第 ${dayNo(d - 1)} 天拿到一颗星，这一天就开了` : `一天一天往下玩：先在第 ${dayNo(newest)} 天拿到一颗星`);
        return;
      }
      services.audio.playSfx('button');
      this.openDayCard(d, true);
    });
  }

  /** 剧情的印章，写「开头」「结尾」这些：挂在那一处下面的小尖朝上，插在上面的小尖朝下 */
  private storyPin(s: StorySpot): void {
    const safe = safeAreaInGame(this.game.canvas);
    const k = this.ML.k;
    const p = storyCenter(this.ML, s.spot, this.scale.width, this.scale.height, safe, s.below);
    const pin = this.add.container(p.x, p.y).setDepth(20).setScale(k);
    const tail = this.add.graphics();
    const root = s.below ? -SEAL_R + 12 : SEAL_R - 12;
    tail.fillStyle(COLOR.redN, 1).fillTriangle(-16, root, 16, root, (p.tipX - p.x) / k, (p.tipY - p.y) / k);
    pin.add([tail, this.seal(s.seal, true, 22)]);
    pin.setSize(SEAL_R * 2 + 24, SEAL_R * 2 + 24).setInteractive({ useHandCursor: true });
    // 和每一天的印章一样：在这枚印章上按下、又在它上面松开才算（从别处滑过来松开不算）
    let pressed = false;
    pin.on('pointerdown', () => {
      pressed = true;
    });
    pin.on('pointerout', () => {
      pressed = false;
    });
    pin.on('pointerup', (ptr: Phaser.Input.Pointer) => {
      if (ptr.wasCanceled) pressed = false;
      if (!pressed || this.leaving || this.isPanelOpen()) return;
      pressed = false;
      services.audio.playSfx('button');
      if (s.label) this.openStoryCard(s.id, true);
      else this.go('Story', { story: s.id });
    });
  }

  /** 剧情印章的小卡：这是哪一段；「再看一遍」（没看过是「去看看」）、「关上」 */
  private openStoryCard(id: StoryId, sound: boolean): void {
    const label = this.ch.stories.find((s) => s.id === id)?.label;
    if (!label) return;
    const inset = paperInset();
    const title = text(this, 0, 0, label, 24, { bold: true }).setOrigin(0.5, 0);
    const ph = 2 * inset + title.height + unitsForPt(52, this.game.canvas) + 54;
    title.setY(-ph / 2 + inset + 14);
    this.cardOf = { kind: 'story', id };
    this.card = openModal(this, Math.min(this.scale.width - 80, 860), ph, { sound });
    this.card.panel.add(title);
    this.cardButtons(this.card, hasSeen(id) ? STORY_AGAIN : STORY_FIRST, () => this.go('Story', { story: id }));
  }

  /** 小卡最下面一排：左边「关上」，右边一块木牌，点了关上小卡、去别的画面 */
  private cardButtons(card: Modal, label: string, onGo: () => void): void {
    const bh = unitsForPt(52, this.game.canvas);
    const by = card.ph / 2 - paperInset() - bh / 2 - 4;
    const bw = bh * 3.2;
    const go = button(this, bw / 2 + 20, by, {
      kind: 'wood', label, w: bw, h: bh, pt: 20,
      onTap: () => {
        if (!card.isOpen()) return;
        card.close(false);
        onGo();
      },
    });
    const close = button(this, -bw / 2 - 20, by, { kind: 'paper', label: '关上', w: bw, h: bh, pt: 20, onTap: () => card.close() });
    card.panel.add([close, go]);
  }

  /** 日卡：这一天叫什么、在哪里、最好成绩、三档目标；「开门营业」「关上」 */
  private openDayCard(d: number, sound: boolean): void {
    const info = planOf(d);
    if (!info) return;
    const inset = paperInset();
    const pw = Math.min(this.scale.width - 80, 980);
    const ph = Math.min(this.scale.height - 60, 600);
    this.cardOf = { kind: 'day', day: d };
    const card = openModal(this, pw, ph, { sound });
    this.card = card;
    const rec = services.save.days[String(d)];
    let y = -ph / 2 + inset + 10;
    const title = text(this, 0, y, `${info.label}「${info.title}」`, 26, { bold: true }).setOrigin(0.5, 0);
    y += title.height + 2;
    const spot = this.ch.map.spots[d];
    const place = text(this, 0, y, spot?.note ?? `老街上的${spot?.place ?? '茶馆'}`, 16, { color: COLOR.dim }).setOrigin(0.5, 0);
    y += place.height + 16;
    const stars = text(this, 0, y, starLine(rec?.bestStars ?? 0), 34, { bold: true, color: COLOR.gold, stroke: COLOR.ink, strokePx: 8 }).setOrigin(0.5, 0);
    y += stars.height + 6;
    // 有星却一文没赚过：试玩版「跳过第一章」记的（正式版里拿一颗星至少要赚到目标）
    const played = !!rec && rec.plays > 0 && !(rec.bestStars > 0 && rec.bestTotal === 0);
    const best = text(this, 0, y, played ? `最好的一次赚了 ${rec.bestTotal} 文` : '还没玩过', 18).setOrigin(0.5, 0);
    y += best.height + 10;
    const [one, two, three] = info.plan.targets;
    const goal = text(this, 0, y, `目标　一星 ${one} 文　二星 ${two} 文　三星 ${three} 文`, 16, { color: COLOR.dim }).setOrigin(0.5, 0);
    fitText(goal, pw - 2 * inset - 20, 60);
    card.panel.add([title, place, stars, best, goal]);
    this.cardButtons(card, '开门营业 ▶', () => this.go('Day', { day: d }));
  }

  private openShopPanel(tab: ShopTab, sound: boolean): void {
    if (this.leaving || this.isPanelOpen()) return;
    this.shop = openShop(this, () => this.refreshBehind(), tab, sound, this.ch.pavilion);
  }

  private openDexPanel(id: string | null, sound: boolean): void {
    if (this.leaving || this.isPanelOpen()) return;
    this.dex = openDex(this, () => this.refreshBehind(), id, sound, this.ch.dex);
  }

  private openSettingsPanel(): void {
    if (this.leaving || this.isPanelOpen()) return;
    this.settings = openSettings(this, { inDay: false });
  }

  /** 面板开着时买了东西、看了图鉴：等面板关上再重画后面的地图（钱包、「新」字） */
  private refreshBehind(): void {
    this.dirty = true;
  }

  update(): void {
    if (!this.input.enabled && performance.now() - this.since >= TAP_GUARD_MS) this.input.enabled = true;
    if (this.dirty && !this.redrawQueued && !this.isPanelOpen() && !this.leaving) {
      this.redrawQueued = true;
      // 面板关上的动画放完再重画（不然半透明的面板会被一起删掉）。这中间又开了别的面板：
      // 先不画、dirty 留着，等那个面板也关上再画（复查时发现以前 dirty 先清掉了，钱包会一直是旧的）
      this.time.delayedCall(200, () => {
        this.redrawQueued = false;
        if (this.isPanelOpen() || this.leaving) return;
        this.dirty = false;
        this.rebuild();
      });
    }
  }

  /** 屏幕上方一行小字提示，两秒后自己消失；新的出来时旧的先收掉。字下面垫一条深色的底：第二章的地图上，这里正好有印章和星星 */
  private hint(msg: string): void {
    if (this.hintBar) {
      this.tweens.killTweensOf(this.hintBar);
      this.hintBar.destroy();
    }
    const safe = safeAreaInGame(this.game.canvas);
    const t = text(this, 0, 0, msg, 18, { bold: true, color: COLOR.cream }).setOrigin(0.5);
    const w = t.width + 56;
    const h = t.height + 22;
    const back = this.add.graphics().fillStyle(COLOR.inkN, 0.9).fillRoundedRect(-w / 2, -h / 2, w, h, h / 2);
    const bar = this.add.container(this.scale.width / 2, safe.top + 150, [back, t]).setDepth(60);
    this.hintBar = bar;
    this.tweens.add({
      targets: bar, alpha: 0, delay: 1800, duration: 400,
      onComplete: () => {
        bar.destroy();
        if (this.hintBar === bar) this.hintBar = undefined;
      },
    });
  }

  private go(scene: 'Title' | 'Map' | 'Gate' | 'Day' | 'Story', data?: object): void {
    if (this.leaving) return;
    this.leaving = true;
    this.cameras.main.fadeOut(350, FADE.r, FADE.g, FADE.b);
    this.cameras.main.once('camerafadeoutcomplete', () => this.scene.start(scene, data));
  }

  /** ?debug=1：加钱、清零、小铺清空；地图上每一处画一个十字（量位置用） */
  private debugTools(top: number): void {
    const w = this.scale.width;
    const mk = (i: number, label: string, fn: () => void) =>
      button(this, w / 2 + (i - 1) * 200, top + 40, { kind: 'paper', label, w: 180, h: 70, pt: 15, onTap: fn }).setDepth(70);
    mk(0, '+500 文', () => {
      addWallet(500);
      this.rebuild();
    });
    mk(1, '钱包清零', () => {
      addWallet(-services.save.wallet);
      this.rebuild();
    });
    mk(2, '小铺清空', () => {
      shopReset();
      this.rebuild();
    });
    const g = this.add.graphics().setDepth(69);
    g.lineStyle(3, 0xff3355, 1);
    for (const spot of this.allSpots()) {
      const p = spotAt(this.ML, spot);
      g.lineBetween(p.x - 20, p.y, p.x + 20, p.y).lineBetween(p.x, p.y - 20, p.x, p.y + 20);
    }
  }
}
