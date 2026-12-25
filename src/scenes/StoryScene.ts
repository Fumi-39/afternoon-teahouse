// 整幅插图的剧情（src/data/stories.ts）：插图铺满屏幕（慢慢地推近一点），下面一张纸写对话，一句一页，点一下翻页；
// 换插图时新图淡入。一章的结尾最后弹出「第一章　老街小茶馆　完」的纸签，点「回到地图」回到这一章的地图，有下一章的也可以直接过去；
// 开头、中间的剧情没有纸签，说完就淡出回地图。右上角「跳过」：先问一句，免得误点（有纸签的，跳过也会看到纸签）。
// 转屏、工具栏伸缩时整页重排，停在同一句上（和标题画面一样的做法）。
import Phaser from 'phaser';
import { STORIES, storyAfter, type StoryId, type StoryScript } from '../data/stories';
import { queueStoryImages } from '../game/images';
import { rememberSeen, services } from '../game/services';
import { musicFor } from '../game/sound';
import { safeAreaInGame, unitsForPt } from '../ui/layout';
import { COLOR, blocker, button, paper, paperInset, popIn, text } from '../ui/widgets';
import { petals } from './day/panels';

/** 插图慢慢推近：一来一回各多久、推近多少 */
const DRIFT_MS = 14000;
const DRIFT = 1.04;
/** 换插图时淡入多久 */
const FADE_MS = 700;
/** 一个字一个字出来，每个字隔多久 */
const TYPE_MS = 50;
/** 插图载入失败（比如没网、还没下完）时用的图：茶馆门脸（标题画面的图，一定在） */
const FALLBACK = 'front';
/** 插图最多等多久：网卡住了也不一直停在「插图载入中」，先用门脸图开始，图到了再换上 */
const LOAD_WAIT_MS = 8000;
/** 最后的纸签弹出来以后，多久才能点「回到地图」：连点翻页时多出来的那一下不会直接回去（印章盖下来以后） */
const HOME_GUARD_MS = 750;

export class StoryScene extends Phaser.Scene {
  /** 放的是哪一段（不一定是结尾；浏览器测试读这个名字，不改） */
  private ending!: StoryScript;
  private page = 0;
  private line = 0;
  /** 到了最后的纸签 */
  private atEnd = false;
  private leaving = false;
  private confirmOpen = false;
  private bg?: Phaser.GameObjects.Image;
  private box?: Phaser.GameObjects.Container;
  private name?: Phaser.GameObjects.Text;
  private nameBg?: Phaser.GameObjects.Rectangle;
  private lineText?: Phaser.GameObjects.Text;
  private typing?: Phaser.Time.TimerEvent;
  /** 右上角「跳过」：到了最后的纸签就收起来 */
  private skip?: Phaser.GameObjects.Container;
  private full = '';
  /** 正在换插图（淡入还没完）：这时点一下不翻页 */
  private fading = false;
  /** 最后的纸签什么时候弹出来的（「回到地图」的保护按它算，重排以后也一样） */
  private endOpenedAt = 0;
  /** 已经开始了（插图载入完，或者等太久先开始了）：之前转屏只挪「载入中」那行字 */
  private started = false;
  private waitText?: Phaser.GameObjects.Text;

  constructor() {
    super('Story');
  }

  /** story：放哪一段；不写就看 afterDay，放打完那一天（内部编号）以后的那一段，没有就放第一章的结尾 */
  init(data: { afterDay?: number; story?: StoryId }): void {
    this.ending = data.story ? STORIES[data.story] : (storyAfter(data.afterDay ?? 5) ?? STORIES['ending-5']);
    this.page = 0;
    this.line = 0;
    this.atEnd = false;
    this.leaving = false;
    this.confirmOpen = false;
    this.fading = false;
    this.started = false;
    this.waitText = undefined;
  }

  create(): void {
    this.scale.on('resize', this.rebuild, this);
    this.load.on('filecomplete', this.onImageLoaded, this);
    this.events.once('shutdown', () => {
      this.scale.off('resize', this.rebuild, this);
      this.load.off('filecomplete', this.onImageLoaded, this);
      this.load.off('complete', this.begin, this);
    });
    services.audio.playMusic(musicFor(this.ending.music, 'title'));
    // 插图一般早就在了（打那一天的时候已经下载好，离线缓存里也有）；还没有的话这里载入，屏幕中间写一行字。
    // 不放在 preload 里等：网卡住时 preload 会一直等下去，没有能点的东西
    if (queueStoryImages(this, this.ending.pages.map((p) => p.image)) === 0) {
      this.begin();
      return;
    }
    this.waitText = text(this, this.scale.width / 2, this.scale.height / 2, '插图载入中……', 20, { color: COLOR.cream }).setOrigin(0.5);
    this.load.once('complete', this.begin, this);
    // 等太久就先开始（还没到的图先用门脸图，到了再换上，见 onImageLoaded）
    this.time.delayedCall(LOAD_WAIT_MS, () => this.begin());
    this.load.start();
  }

  /** 开始放剧情（只开始一次） */
  private begin(): void {
    if (this.started || this.leaving) return;
    this.started = true;
    this.waitText?.destroy();
    this.waitText = undefined;
    this.build(true);
    this.cameras.main.fadeIn(600, 0x3b, 0x26, 0x18);
  }

  /** 等太久先开始了、插图后来才到：正好是这一页的图，就淡入换上（正在翻页时，翻完再看一次） */
  private onImageLoaded(key: string): void {
    if (!this.started || this.fading || this.atEnd) return;
    if (this.ending.pages[this.page].image === key) this.swapInImage();
  }

  /** 这一页现在用的是门脸图、这一页的插图已经到了：新图淡入盖上去 */
  private swapInImage(): void {
    const key = this.ending.pages[this.page].image;
    const old = this.bg;
    if (!old || old.texture.key === key || !this.textures.exists(key)) return;
    const img = this.showImage(key).setAlpha(0).setDepth(1);
    this.bg = img;
    this.tweens.add({
      targets: img, alpha: 1, duration: FADE_MS, ease: 'Sine.inOut',
      onComplete: () => {
        this.tweens.killTweensOf(old);
        old.destroy();
        img.setDepth(0);
      },
    });
  }

  private rebuild(): void {
    // 还在等插图：只把「载入中」那行字挪到新的中间
    if (!this.started) {
      this.waitText?.setPosition(this.scale.width / 2, this.scale.height / 2);
      return;
    }
    // 跳过的确认框开着：重排以后再打开（和标题画面的设置一样）
    const reopen = this.confirmOpen && !this.atEnd;
    this.typing?.remove();
    this.typing = undefined;
    this.tweens.killAll();
    this.time.removeAllEvents();
    for (const obj of [...this.children.list]) obj.destroy();
    this.confirmOpen = false;
    this.fading = false;
    this.build(false);
    if (reopen) this.askSkip();
  }

  /** 画这一页（animate：第一次进来、翻页时有动画；重排时没有，句子整句显示） */
  private build(animate: boolean): void {
    const w = this.scale.width;
    const h = this.scale.height;
    const canvas = this.game.canvas;
    const safe = safeAreaInGame(canvas);

    this.bg = this.showImage(this.ending.pages[this.page].image);

    // 整个画面都能点（翻页）：在插图上面、对话纸下面
    const hit = this.add.rectangle(0, 0, w, h, 0, 0).setOrigin(0, 0).setDepth(5).setInteractive();
    // 被来电、系统手势打断的触摸（touchcancel）Phaser 照样发 pointerup：不算点了一下，不翻句（v0.5.0）
    hit.on('pointerup', (p: Phaser.Input.Pointer) => {
      if (!p.wasCanceled) this.next();
    });

    // 下面的对话纸：一行字（每句不超过 24 个字，横屏放得下一行），上面一个名牌
    const inset = paperInset();
    const pw = Math.min(w - safe.left - safe.right - 40, 1400);
    // 先量名牌和一行字有多高，纸的高度按它定
    const probe = text(this, 0, 0, '小满', 18, { bold: true });
    const nameH = probe.height + 8;
    const lineProbe = text(this, 0, 0, '外婆', 22, { lineSpacing: 10 });
    const lineH = lineProbe.height;
    probe.destroy();
    lineProbe.destroy();
    const ph = inset + 6 + nameH + 12 + lineH + inset - 4;
    const px = (safe.left + w - safe.right) / 2;
    const py = h - safe.bottom - ph / 2 - 6;
    const box = this.add.container(px, py).setDepth(10);
    box.add(paper(this, pw, ph));
    const nameTop = -ph / 2 + inset + 10;
    const name = text(this, -pw / 2 + inset + 30, nameTop, '', 18, { bold: true, color: COLOR.cream }).setOrigin(0, 0);
    const nameBg = this.add.rectangle(0, 0, 10, 10, COLOR.redN).setOrigin(0, 0);
    const lineText = text(this, 0, nameTop + nameH + 8, '', 22, { lineSpacing: 10 }).setOrigin(0, 0);
    const more = text(this, pw / 2 - inset - 20, nameTop + nameH / 2 - 4, '点一下继续 ▶', 15, { color: COLOR.dim }).setOrigin(1, 0.5);
    box.add([nameBg, name, lineText, more]);
    box.setSize(pw, ph).setInteractive().on('pointerup', (p: Phaser.Input.Pointer) => {
      if (!p.wasCanceled) this.next();
    });
    this.tweens.add({ targets: more, alpha: 0.35, duration: 700, yoyo: true, repeat: -1 });
    this.box = box;
    this.name = name;
    this.nameBg = nameBg;
    this.lineText = lineText;

    // 右上角「跳过」
    const sh = unitsForPt(48, canvas);
    this.skip = button(this, w - safe.right - sh * 1.1 - 8, safe.top + sh / 2 + 8, {
      kind: 'paper', label: '跳过', w: sh * 2.1, h: sh, pt: 18, onTap: () => this.askSkip(),
    }).setDepth(20);

    if (this.atEnd) {
      box.setVisible(false);
      this.skip.setVisible(false);
      this.showEndCard(false);
      return;
    }
    if (animate) popIn(this, box);
    this.showLine(animate);
  }

  /** 插图铺满屏幕（多出来的上下或左右裁掉），慢慢推近一点再回来 */
  private showImage(key: string): Phaser.GameObjects.Image {
    const w = this.scale.width;
    const h = this.scale.height;
    const tex = this.textures.exists(key) ? key : FALLBACK;
    // 推近的中心放在偏上（下面三成是对话纸，人和要看的东西都在上面）
    const img = this.add.image(w / 2, h * 0.4, tex).setOrigin(0.5, 0.4).setDepth(0);
    const s = Math.max(w / img.width, h / img.height);
    img.setScale(s);
    this.tweens.add({ targets: img, scale: s * DRIFT, duration: DRIFT_MS, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    return img;
  }

  /** 显示现在这一句（animate：一个字一个字出来） */
  private showLine(animate: boolean): void {
    const l = this.ending.pages[this.page].lines[this.line];
    const name = this.name!;
    const nameBg = this.nameBg!;
    const lineText = this.lineText!;
    const pw = this.box!.width;
    const narration = l.who === '旁白';
    // 旁白没有名牌，字放在中间、颜色淡一点；别人有红底的名牌，字靠左
    name.setText(narration ? '' : l.who).setVisible(!narration);
    nameBg.setVisible(!narration).setPosition(name.x - 14, name.y - 4).setSize(name.width + 28, name.height + 8);
    lineText.setColor(narration ? COLOR.dim : COLOR.ink);
    lineText.setOrigin(narration ? 0.5 : 0, 0).setX(narration ? 0 : -pw / 2 + paperInset() + 30);
    this.full = l.text;
    this.typing?.remove();
    this.typing = undefined;
    if (!animate) {
      lineText.setText(l.text);
      return;
    }
    let n = 0;
    lineText.setText('');
    this.typing = this.time.addEvent({
      delay: TYPE_MS,
      repeat: l.text.length - 1,
      callback: () => {
        n++;
        lineText.setText(l.text.slice(0, n));
      },
    });
  }

  /** 点了一下：字还在出来就整句显示；不然翻到下一句（这一张图说完了就换下一张；都说完了就收尾） */
  private next(): void {
    if (this.leaving || this.atEnd || this.confirmOpen || this.fading) return;
    const lineText = this.lineText!;
    if (lineText.text !== this.full) {
      this.typing?.remove();
      lineText.setText(this.full);
      return;
    }
    services.audio.playSfx('button');
    const lines = this.ending.pages[this.page].lines;
    if (this.line + 1 < lines.length) {
      this.line++;
      this.showLine(true);
      return;
    }
    if (this.page + 1 < this.ending.pages.length) {
      this.page++;
      this.line = 0;
      this.turnPage();
      return;
    }
    this.finish();
  }

  /** 换下一张插图：新图淡入盖住旧的，对话纸先收起来，图换好了再出来 */
  private turnPage(): void {
    this.fading = true;
    const old = this.bg;
    const img = this.showImage(this.ending.pages[this.page].image).setAlpha(0).setDepth(1);
    this.bg = img;
    const box = this.box!;
    this.tweens.add({ targets: box, alpha: 0, duration: 200 });
    this.tweens.add({
      targets: img, alpha: 1, duration: FADE_MS, ease: 'Sine.inOut',
      onComplete: () => {
        if (old) {
          this.tweens.killTweensOf(old);
          old.destroy();
        }
        img.setDepth(0);
        this.fading = false;
        this.lineText!.setText('');
        this.tweens.add({ targets: box, alpha: 1, duration: 200 });
        this.showLine(true);
        // 翻页的时候这一页的插图才到（等太久先开始的情况）：现在换上
        this.swapInImage();
      },
    });
  }

  /** 说完了、或者跳过了：有纸签的弹纸签，没有的直接回地图 */
  private finish(): void {
    this.typing?.remove();
    // 存档里记一笔「看过了」（看完、跳过都算；看到一半关掉不算）。第二章的开头看它：看过了才不再自动放，地图上才有「开头」的印章；
    // 结尾的印章不看它，只看那一天拿没拿到过星星（看没看过都能看）
    rememberSeen(this.ending.id);
    if (!this.ending.card) {
      this.goHome();
      return;
    }
    this.atEnd = true;
    this.endOpenedAt = this.time.now;
    this.tweens.add({ targets: this.box!, alpha: 0, duration: 250, onComplete: () => this.box?.setVisible(false) });
    // 「跳过」也一起收起来（纸签上有自己的按钮）
    const skip = this.skip;
    if (skip) this.tweens.add({ targets: skip, alpha: 0, duration: 250, onComplete: () => skip.setVisible(false) });
    // 纸签总是配最后一张插图（外婆指着河边的老茶亭，纸签上写第二章「河边茶亭」）：
    // 跳过的时候还停在前面几张，先把最后一张淡入换上（图还没到就照旧用现在这张）
    const last = this.ending.pages.length - 1;
    if (this.page !== last) {
      this.page = last;
      this.line = this.ending.pages[last].lines.length - 1;
      this.swapInImage();
    }
    this.showEndCard(true);
  }

  /**
   * 最后的纸签：「第一章」「老街小茶馆」一个红色的「完」字印章，下面一行小字和「回到地图」。
   * 放在屏幕正中间：v0.5.0 试过挪到人物右边（不盖住外婆），Fumi 2026-12-22 说还是放中间看着正常，
   * 对话已经说完了，最后这一下盖住人物没关系（v0.5.1 改回来）
   */
  private showEndCard(animate: boolean): void {
    const words = this.ending.card;
    if (!words) return;
    const w = this.scale.width;
    const h = this.scale.height;
    const canvas = this.game.canvas;
    const safe = safeAreaInGame(canvas);
    blocker(this, 0.35).setDepth(30);
    const inset = paperInset();
    const bh = unitsForPt(56, canvas);
    const pw = Math.min(w - safe.left - safe.right - 80, 900);
    const ph = Math.min(h - safe.top - safe.bottom - 40, 620);
    const card = this.add.container((safe.left + w - safe.right) / 2, (safe.top + h - safe.bottom) / 2).setDepth(31);
    card.add(paper(this, pw, ph));
    let y = -ph / 2 + inset + 16;
    const chapter = text(this, 0, y, words.chapter, 20, { color: COLOR.dim }).setOrigin(0.5, 0);
    y += chapter.height + 6;
    const title = text(this, 0, y, words.title, 34, { bold: true }).setOrigin(0.5, 0);
    y += title.height + 20;
    // 「完」：朱红的方印（形状加字，不只靠颜色）
    const seal = 140;
    const g = this.add.graphics();
    g.fillStyle(COLOR.redN, 1).fillRoundedRect(-seal / 2, y, seal, seal, 18);
    g.lineStyle(5, COLOR.creamN, 0.9).strokeRoundedRect(-seal / 2 + 10, y + 10, seal - 20, seal - 20, 12);
    const done = text(this, 0, y + seal / 2, '完', 36, { bold: true, color: COLOR.cream }).setOrigin(0.5);
    const sealBox = this.add.container(0, 0, [g, done]);
    y += seal + 18;
    const note = text(this, 0, y, words.note, 16, { color: COLOR.dim }).setOrigin(0.5, 0);
    // 纸签刚弹出来时点到的不算（连点翻页时多出来的那一下正好落在按钮上，印章还没盖下来就回去了）。
    // 按弹出来的时刻算（finish 里记的），刚弹出就转屏重排也照样等
    const by = ph / 2 - inset - bh / 2 - 4;
    const bw = Math.min(bh * 3.3, (pw - 2 * inset - 24) / 2);
    const x = words.next ? bw / 2 + 12 : 0;
    const guarded = (go: () => void) => () => {
      if (this.time.now - this.endOpenedAt >= HOME_GUARD_MS) go();
    };
    // 有下一章的：木牌是去下一章，「回到地图」换成纸签放左边
    const home = button(this, -x, by, { kind: words.next ? 'paper' : 'wood', label: '回到地图', w: bw, h: bh, pt: 20, onTap: guarded(() => this.goHome()) });
    card.add([chapter, title, sealBox, note, home]);
    if (words.next) card.add(button(this, x, by, { kind: 'wood', label: words.next, w: bw, h: bh, pt: 20, onTap: guarded(() => this.go('Gate')) }));
    if (!animate) return;
    popIn(this, card);
    // 印章「啪」地盖上去
    sealBox.setScale(1.8).setAlpha(0);
    this.tweens.add({
      targets: sealBox, scale: 1, alpha: 1, duration: 320, delay: 450, ease: 'Back.out',
      onStart: () => services.audio.playSfx('jingleThree'),
      onComplete: () => petals(this, card.x, card.y + y - seal / 2 - 18, 14),
    });
  }

  private askSkip(): void {
    if (this.leaving || this.atEnd || this.confirmOpen) return;
    this.confirmOpen = true;
    const w = this.scale.width;
    const h = this.scale.height;
    const canvas = this.game.canvas;
    const safe = safeAreaInGame(canvas);
    const shade = blocker(this, 0.4).setDepth(40);
    const inset = paperInset();
    const bh = unitsForPt(52, canvas);
    const pw = Math.min(w - safe.left - safe.right - 80, 760);
    const ph = inset * 2 + 70 + bh + 30;
    const box = this.add.container((safe.left + w - safe.right) / 2, (safe.top + h - safe.bottom) / 2).setDepth(41);
    box.add(paper(this, pw, ph));
    box.setSize(pw, ph).setInteractive();
    const t = text(this, 0, -ph / 2 + inset + 14, '跳过剩下的剧情吗？', 20, { bold: true }).setOrigin(0.5, 0);
    const close = () => {
      shade.destroy();
      box.destroy();
      this.confirmOpen = false;
    };
    const by = ph / 2 - inset - bh / 2 - 2;
    const bw = bh * 2.9;
    const keep = button(this, -bw / 2 - 20, by, { kind: 'wood', label: '接着看', w: bw, h: bh, pt: 20, onTap: close });
    const skip = button(this, bw / 2 + 20, by, {
      kind: 'paper', label: '跳过', w: bw, h: bh, pt: 20,
      onTap: () => {
        close();
        this.finish();
      },
    });
    box.add([t, keep, skip]);
    popIn(this, box);
  }

  private goHome(): void {
    this.go('Map', { chapter: this.ending.chapter });
  }

  private go(scene: 'Map' | 'Gate', data?: object): void {
    if (this.leaving) return;
    this.leaving = true;
    this.cameras.main.fadeOut(400, 0x3b, 0x26, 0x18);
    this.cameras.main.once('camerafadeoutcomplete', () => this.scene.start(scene, data));
  }
}
