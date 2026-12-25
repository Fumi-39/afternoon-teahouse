// 去第二章的门：从标题、第一章的地图、第一章的结尾过去，都先到这里。
// 第二章的图不在第一次的下载里，平时由离线缓存在后台慢慢下。都在了就马上放行；没齐就停一会儿，写着下到几成。
// 等的时候随时能「回老街」；没下载下来的给「再试一次」，只补缺的那几张，不刷新页面。
import Phaser from 'phaser';
import { BACK_TO_OLD_STREET } from '../data/ch2/map';
import { CHAPTERS } from '../data/chapters';
import { STORIES } from '../data/stories';
import { enterChapter2 } from '../game/enterChapter';
import { CH2_IMAGES, queueCh2Images, warmStoryImages } from '../game/images';
import { hasSeen } from '../game/services';
import { pwa } from '../systems/pwa/register';
import { enterSafeStop } from '../systems/pwa/swap';
import { safeAreaInGame, unitsForPt } from '../ui/layout';
import { COLOR, button, fitText, paper, paperInset, text, type Button } from '../ui/widgets';

/**
 * 这么快就齐了的话，不出等待的画面（免得闪一下）。图都在离线缓存里的时候也要一会儿：一百多张都得解开，
 * 电脑上量的是 0.55～0.65 秒，手机上还会再久一点
 */
const SHOW_AFTER_MS = 1200;
/** 这么久一张都没到：说一声网络慢。断网时引擎每张图自己会重试两次，都不行才算没下载下来（404 这类不重试） */
const SLOW_MS = 15_000;
/** 这么久一点动静都没有（一个字节都没来）：当作断了，停下来给「再试一次」。引擎自己不会放弃，一张图卡住就会一直等下去 */
const STUCK_MS = 45_000;
/** 点了「重新打开」，最多等新版本装这么久；还没好就先刷新，装好了标题上会说「有新版本」 */
const UPDATE_MS = 15_000;

type Wait = 'loading' | 'slow' | 'failed' | 'gone';
const SAY: Record<Wait, string> = {
  loading: '正在准备河边的画面，第一次去会久一点',
  slow: '网络有点慢。可以先回老街，等一会儿再来',
  failed: '有几张图没下载下来，请检查一下网络',
  gone: '游戏刚更新过，请点「重新打开」',
};

export class ChapterGateScene extends Phaser.Scene {
  private leaving = false;
  private wait: Wait = 'loading';
  /** 等待的画面出来了没有 */
  private shown = false;
  private startedAt = 0;
  /** 上一张图到的时刻 */
  private movedAt = 0;
  /** 上一次有动静的时刻（一张大图正一点一点来，也算） */
  private aliveAt = 0;
  /** 上一帧的时刻 */
  private tickAt = 0;
  /** 有的图网站上已经没有了（404 / 410）：网站刚换了新版，再试多少次都没用，要重新打开 */
  private gone = false;
  private bar?: Phaser.GameObjects.Graphics;
  private percent?: Phaser.GameObjects.Text;
  private barRect = { x: 0, y: 0, w: 0, h: 0 };

  constructor() {
    super('Gate');
  }

  create(): void {
    this.leaving = false;
    this.wait = 'loading';
    this.shown = false;
    this.startedAt = performance.now();
    this.bar = undefined;
    this.percent = undefined;
    // 没看过开头的，进去就放：插图也在后台下，趁这时候先要过来
    const { opening } = CHAPTERS[2];
    if (opening && !hasSeen(opening)) warmStoryImages(STORIES[opening].pages.map((p) => p.image));

    this.scale.on('resize', this.redraw, this);
    this.events.once('shutdown', () => this.scale.off('resize', this.redraw, this));
    // 载入器上的监听，场景关掉时引擎自己会清
    this.load.on('filecomplete', this.onFile, this);
    this.load.on('fileprogress', () => {
      this.aliveAt = performance.now();
    });
    this.load.on('loaderror', (file: Phaser.Loader.File) => {
      const status = file.xhrLoader?.status;
      if (status === 404 || status === 410) this.gone = true;
    });
    this.load.on('complete', this.onDone, this);
    this.pull();
  }

  /** 还没载进来的图（营业、地图用的那些；插图不算，剧情那边自己会等） */
  private missing(): number {
    return Object.keys(CH2_IMAGES).filter((key) => !this.textures.exists(key)).length;
  }

  private pull(): void {
    this.wait = 'loading';
    this.gone = false;
    this.movedAt = this.aliveAt = this.tickAt = performance.now();
    if (this.missing() === 0) {
      this.onDone();
      return;
    }
    queueCh2Images(this);
    this.load.start();
  }

  private onFile(): void {
    this.movedAt = this.aliveAt = performance.now();
    if (this.wait === 'slow') {
      this.wait = 'loading';
      this.redraw();
    } else this.drawBar();
  }

  private onDone(): void {
    if (this.leaving) return;
    if (this.missing() === 0) {
      this.leaving = true;
      enterChapter2(this);
      return;
    }
    // 缺一张都不能进：营业画面上会出现黑块
    this.fail();
  }

  private fail(): void {
    this.wait = this.gone ? 'gone' : 'failed';
    this.shown = true;
    this.redraw();
  }

  update(): void {
    if (this.leaving) return;
    const now = performance.now();
    // 切到别的 App 再回来，中间那一大段不算在「多久没动静」里。
    // 离开时图也可能到了，那几个时刻已经是新的：加完不能跑到现在的后面去
    const away = now - this.tickAt;
    this.tickAt = now;
    if (away > 1000) {
      this.movedAt = Math.min(now, this.movedAt + away);
      this.aliveAt = Math.min(now, this.aliveAt + away);
    }
    if (!this.shown && now - this.startedAt >= SHOW_AFTER_MS) {
      this.shown = true;
      this.redraw();
    }
    if (this.wait === 'loading' && now - this.movedAt >= SLOW_MS) {
      this.wait = 'slow';
      this.redraw();
    }
    if ((this.wait === 'loading' || this.wait === 'slow') && now - this.aliveAt >= STUCK_MS) {
      this.stopDownloads();
      this.fail();
    }
  }

  /** 画等待的画面（转屏、换了说法时整页重画） */
  private redraw(): void {
    if (!this.shown || this.leaving) return;
    this.tweens.killAll();
    for (const obj of [...this.children.list]) obj.destroy();
    const w = this.scale.width;
    const h = this.scale.height;
    const canvas = this.game.canvas;
    const safe = safeAreaInGame(canvas);
    // 后面垫着茶馆的门脸（标题画面的图，一定在），压暗一点
    if (this.textures.exists('front')) {
      const front = this.add.image(w / 2, h / 2, 'front');
      front.setScale(Math.max(w / front.width, h / front.height));
      this.add.rectangle(0, 0, w, h, 0x3b2618, 0.45).setOrigin(0, 0);
    }

    const inset = paperInset();
    const bh = unitsForPt(52, canvas);
    const pw = Math.min(w - safe.left - safe.right - 80, 900);
    const failed = this.wait === 'failed' || this.wait === 'gone';
    const title = text(this, 0, 0, failed ? '还没走到河边' : '正往河边走……', 26, { bold: true }).setOrigin(0.5, 0);
    const say = text(this, 0, 0, SAY[this.wait], 16, { color: COLOR.dim }).setOrigin(0.5, 0);
    fitText(say, pw - 2 * inset - 20, 60);
    const barH = 26;
    const percent = text(this, 0, 0, '100%', 18, { bold: true }).setOrigin(1, 0.5);
    const rowH = Math.max(barH, percent.height);
    const ph = 2 * inset + title.height + 18 + rowH + 14 + say.displayHeight + 22 + bh + 10;
    const box = this.add.container((safe.left + w - safe.right) / 2, (safe.top + h - safe.bottom) / 2);
    box.add(paper(this, pw, ph));

    let y = -ph / 2 + inset + 6;
    title.setY(y);
    y += title.height + 18;
    const half = pw / 2 - inset - 30;
    this.barRect = { x: -half, y: y + (rowH - barH) / 2, w: 2 * half - percent.width - 20, h: barH };
    percent.setPosition(half, y + rowH / 2);
    y += rowH + 14;
    say.setY(y);
    this.bar = this.add.graphics();
    this.percent = percent;

    const by = ph / 2 - inset - bh / 2 - 4;
    const bw = bh * 3.2;
    const back = button(this, failed ? -bw / 2 - 20 : 0, by, { kind: 'paper', label: BACK_TO_OLD_STREET, w: bw, h: bh, pt: 20, onTap: () => this.backToOldStreet() });
    box.add([title, this.bar, percent, say, back]);
    if (failed) {
      const again = button(this, bw / 2 + 20, by, {
        kind: 'wood', label: this.wait === 'gone' ? '重新打开' : '再试一次', w: bw, h: bh, pt: 20,
        onTap: () => {
          if (this.leaving) return;
          if (this.wait === 'gone') {
            back.setEnabled(false);
            this.reopen(again);
          } else if (this.wait === 'failed') {
            this.pull();
            this.redraw();
          }
        },
      });
      box.add(again);
    }
    this.drawBar();
  }

  private drawBar(): void {
    if (!this.bar?.active || !this.percent?.active) return;
    const total = Object.keys(CH2_IMAGES).length;
    const done = total > 0 ? 1 - this.missing() / total : 1;
    const { x, y, w, h } = this.barRect;
    this.bar.clear();
    this.bar.fillStyle(0x9c8a74, 0.45).fillRoundedRect(x, y, w, h, h / 2);
    // 圆头的条太短画不出来：最少画一个圆那么宽
    if (done > 0) this.bar.fillStyle(COLOR.redN, 1).fillRoundedRect(x, y, Math.max(h, w * done), h, h / 2);
    this.percent.setText(`${Math.floor(done * 100)}%`);
  }

  /**
   * 网站换了新版：手机上装着离线缓存的话，光刷新打开的还是老版本（老的缓存给的），又要停在这里。
   * 所以先去要新版本，装好了叫它接管，接管的那一下自己刷新（src/systems/pwa/swap.ts）
   */
  private reopen(again: Button): void {
    this.leaving = true;
    if (enterSafeStop()) return;
    again.setLabel('正在更新…');
    again.setEnabled(false);
    window.setTimeout(() => window.location.reload(), UPDATE_MS);
    void pwa.checkUpdate().then((ready) => {
      if (!ready || !pwa.applyUpdate()) window.location.reload();
    });
  }

  private backToOldStreet(): void {
    if (this.leaving) return;
    this.leaving = true;
    this.cameras.main.fadeOut(300, 0x3b, 0x26, 0x18);
    this.cameras.main.once('camerafadeoutcomplete', () => {
      this.stopDownloads();
      this.scene.start('Map', { chapter: 1 });
    });
  }

  /**
   * 正在下的掐断，还在排队的也不下了。引擎换场景时只忘掉它们、不停：马上又过来的话，同一张图会下两遍，
   * 第二张到的时候还会报错。要赶在换场景之前，那时候引擎的名单还没清空
   */
  private stopDownloads(): void {
    this.load.inflight.iterate((file) => {
      file.resetXHR();
      file.xhrLoader?.abort();
      return null;
    });
    this.load.reset();
  }
}
