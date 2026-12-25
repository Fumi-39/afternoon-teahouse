// 标题画面：茶馆的门脸（和加载画面是同一张图，加载画面淡出后无缝接上）、《午后茶馆》标题字、「开张营业」按钮。
// 还有：有新版本时「有新版本，点一下更新」、离线准备好了没有、设置（轻松模式、音量）。
import Phaser from 'phaser';
import frontUrl from '../assets/loading/front.webp';
import { homeChapter } from '../data/chapters';
import { TRIAL_ROUND } from '../data/ch2/trialDays';
import { isDebug, isTrial } from '../env';
import { bootArt, markBooted } from '../ui/boot';
import { safeAreaInGame, unitsForPt } from '../ui/layout';
import { pwa } from '../systems/pwa/register';
import { enterSafeStop, leaveSafeStop } from '../systems/pwa/swap';
import { queueImages } from '../game/images';
import { canSkipChapter1, services, skipChapter1 } from '../game/services';
import { playedAny } from '../game/progress';
import { COLOR, button, text, type Button } from '../ui/widgets';
import { openSettings, type SettingsPanel } from './settingsPanel';
import { APP_VERSION } from '../version';

/** 有新版本等着换上（页面开着的时候也可能来） */
let updateReady = false;
/** 已经点过「有新版本」、正在换：转屏重排画面以后，按钮照样是「正在更新…」、不能点（v0.5.0 复查时补的）。
 *  换的过程中网站上又发了一版（又来一次通知）就清掉，按钮恢复成能点的 */
let updateRequested = false;
const updateListeners = new Set<() => void>();
pwa.onUpdateAvailable(() => {
  updateReady = true;
  // 注册器按 worker 去重，再来一次就是又一版：上次点的那一版已经被顶掉了，按钮要恢复成能点的
  updateRequested = false;
  for (const fn of updateListeners) fn();
});


export class TitleScene extends Phaser.Scene {
  private offlineNote?: Phaser.GameObjects.Text;
  private updateBtn?: Button;
  private settings?: SettingsPanel;
  /** 「能不能没网玩」过一会儿再查一次的定时器（重排画面时要先停掉旧的） */
  private offlineTimer?: Phaser.Time.TimerEvent;
  private leaving = false;

  constructor() {
    super('Title');
  }

  preload(): void {
    // 背景和加载画面是同一张图：加载画面的 <img> 已经下载好了，就直接拿来用（见 ③ 的说明，别的图不要照抄这个办法）
    if (!this.textures.exists('front')) {
      const img = bootArt();
      if (img) this.textures.addImage('front', img);
      else this.load.image('front', frontUrl);
    }
    // 营业画面的图也在这里一起载入（第一次要下载的文件加载画面已经下好了，这里很快）
    queueImages(this);
  }

  create(): void {
    // 别的页面换上了新版本：在这里刷新（src/systems/pwa/swap.ts）
    if (enterSafeStop()) return;
    this.leaving = false;
    this.settings = undefined;
    this.offlineTimer = undefined;
    this.build();
    this.scale.on('resize', this.rebuild, this);
    const onUpdate = () => this.showUpdate();
    updateListeners.add(onUpdate);
    this.events.once('shutdown', () => {
      leaveSafeStop();
      // 设置开着就离开了（不该发生，保险起见）：音乐别一直压低
      if (this.settings?.isOpen()) services.audio.setDucked(false);
      this.scale.off('resize', this.rebuild, this);
      updateListeners.delete(onUpdate);
    });
    services.audio.playMusic('title');
    markBooted();
    this.cameras.main.fadeIn(300, 0x3b, 0x26, 0x18);
  }

  private rebuild(): void {
    // 设置开着的时候转了屏：先把它好好关掉（不然音乐会一直压低），重排以后再打开
    const reopen = this.settings?.isOpen() ?? false;
    if (reopen) services.audio.setDucked(false);
    this.settings = undefined;
    this.offlineTimer?.remove();
    this.offlineTimer = undefined;
    this.tweens.killAll();
    for (const obj of [...this.children.list]) obj.destroy();
    this.build();
    if (reopen) this.openSettingsPanel();
  }

  private openSettingsPanel(): void {
    if (this.settings?.isOpen() || this.leaving) return;
    this.settings = openSettings(this, { inDay: false });
  }

  private build(): void {
    const w = this.scale.width;
    const h = this.scale.height;
    const canvas = this.game.canvas;
    const safe = safeAreaInGame(canvas);
    const cx = w / 2;

    if (this.textures.exists('front')) this.add.image(cx, h / 2, 'front');

    // 标题字放在屋顶上（米金色的字带深色描边，在瓦片上也看得清），轻轻浮动
    if (this.textures.exists('title')) {
      const logo = this.add.image(cx, safe.top + 70, 'title');
      const s = Math.min(1, (w - safe.left - safe.right) * 0.62 / logo.width);
      logo.setScale(s * 0.86);
      logo.setY(safe.top + (logo.displayHeight / 2) + 4);
      this.tweens.add({ targets: logo, y: logo.y + 6, duration: 2400, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    }

    // 「开张营业」：门前石板路的正中，门开着，像在请人进去
    const bh = unitsForPt(56, canvas);
    const bw = bh * 3.3;
    const by = h - safe.bottom - bh / 2 - 6;
    // 还没玩过：「开张营业」直接进第 1 天（第一次打开不先看地图）；
    // 玩过以后「继续营业」去地图，在地图上选哪一天、逛小铺、看图鉴（v0.4.3 起，代替以前的「选一天」）。
    // 去过第二章的直接去第二章的地图（先过那道门：图可能还没下完，scenes/ChapterGate.ts）
    const { days, seen } = services.save;
    const fresh = !playedAny(days);
    const start = () => {
      if (fresh) this.go('Day', { day: 1 });
      else if (homeChapter(days, seen) === 2) this.go('Gate');
      else this.go('Map', { chapter: 1 });
    };
    button(this, cx, by, {
      kind: 'wood', label: fresh ? '开张营业' : '继续营业', w: bw, h: bh, pt: 22,
      onTap: start,
    });

    // 右下：设置（轻松模式、音量、静音提醒）
    const sh = unitsForPt(48, canvas);
    const setX = w - safe.right - sh * 1.1;
    button(this, setX, by, {
      kind: 'paper', label: '设置', w: sh * 2.1, h: sh, pt: 18,
      onTap: () => this.openSettingsPanel(),
    });

    // 左下：钱包、版本号、离线准备好了没有
    const wallet = services.save.wallet;
    const lines: string[] = [];
    if (wallet > 0) lines.push(`钱包里有 ${wallet} 文`);
    const info = text(this, safe.left, by + bh / 2, lines.join('\n'), 16, {
      color: COLOR.ink, align: 'left', bold: true, stroke: COLOR.cream, strokePx: 6,
    }).setOrigin(0, 1);
    this.offlineNote = text(this, safe.left, info.y - info.height - (lines.length ? 4 : 0), '', 16, {
      color: COLOR.ink, align: 'left', stroke: COLOR.cream, strokePx: 6,
    }).setOrigin(0, 1);
    const version = text(this, w - safe.right, safe.top, isTrial ? `试玩第 ${TRIAL_ROUND} 版` : `v${APP_VERSION}`, 16, {
      color: COLOR.ink, stroke: COLOR.cream, strokePx: 5,
    }).setOrigin(1, 0);
    if (canSkipChapter1()) {
      const kw = sh * 2.9;
      button(this, w - safe.right - kw / 2, safe.top + version.height + 14 + sh / 2, {
        kind: 'paper', label: '跳过第一章', w: kw, h: sh, pt: 18,
        onTap: () => {
          if (this.leaving) return;
          skipChapter1();
          this.rebuild();
        },
      });
    }
    void this.refreshOffline();

    if (updateReady) this.showUpdate();
    if (isDebug) {
      const g = this.add.graphics();
      g.lineStyle(4, 0xff3355, 0.9);
      g.strokeRect(safe.left, safe.top, w - safe.left - safe.right, h - safe.top - safe.bottom);
    }
  }

  /** 离线准备到哪一步了：准备好了说一声；还在下就过一会儿再看 */
  private async refreshOffline(): Promise<void> {
    const status = await pwa.offlineStatus();
    if (!this.offlineNote?.active) return;
    if (status === 'ready') this.offlineNote.setText('✓ 已经可以没网玩了');
    // 后台在下的还有结尾的四张插图（没下完时结尾先用门脸图代替；Astra 审查 D7 第 14 条）和第二章的图。
    // 分两行：一行写完的话，小屏幕上会碰到中间的「继续营业」
    else if (status === 'partial') this.offlineNote.setText('音乐和第二章还在下载\n没网先玩第一章');
    else this.offlineNote.setText('');
    if (status !== 'ready') {
      this.offlineTimer?.remove();
      this.offlineTimer = this.time.delayedCall(5000, () => void this.refreshOffline());
    }
  }

  private showUpdate(): void {
    if (this.leaving) return;
    if (this.updateBtn?.active) {
      // 按钮已经在（可能停在「正在更新…」）：又来了一版，就恢复成能点的
      if (!updateRequested) {
        this.updateBtn.setLabel('有新版本\n点一下更新');
        this.updateBtn.setEnabled(true);
      }
      return;
    }
    const canvas = this.game.canvas;
    const safe = safeAreaInGame(canvas);
    // 放在左边窗户那一块（不挡屋顶上的标题字，也不挡下面一排按钮），两行字，按钮紧凑一点
    const bh = unitsForPt(52, canvas) * 1.5;
    const bw = bh * 2.3;
    this.updateBtn = button(this, safe.left + bw / 2, this.scale.height * 0.47, {
      kind: 'paper', label: '有新版本\n点一下更新', w: bw, h: bh, pt: 18,
      onTap: () => {
        if (!pwa.applyUpdate()) {
          // 其实没有等着换上的新版本（万一误报）：把按钮收起来，不卡在「正在更新…」
          updateReady = false;
          if (this.updateBtn) this.tweens.killTweensOf(this.updateBtn);
          this.updateBtn?.destroy();
          this.updateBtn = undefined;
          return;
        }
        // 换上新版要一会儿：字改成「正在更新」、不让再点。新版好了，停在标题上就马上刷新；
        // 这时去了营业，就等打完回到地图（或标题）再刷新，不丢掉打了一半的一天（src/systems/pwa/swap.ts）
        updateRequested = true;
        this.updateBtn?.setLabel('正在更新…');
        this.updateBtn?.setEnabled(false);
      },
    });
    if (updateRequested) {
      this.updateBtn.setLabel('正在更新…');
      this.updateBtn.setEnabled(false);
    }
    this.tweens.add({ targets: this.updateBtn, angle: { from: -1.5, to: 1.5 }, duration: 600, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
  }

  /** 去营业（第一次打开）、去地图，或者去第二章的那道门 */
  private go(scene: 'Day' | 'Map' | 'Gate', data?: object): void {
    if (this.leaving) return;
    this.leaving = true;
    this.cameras.main.fadeOut(350, 0x3b, 0x26, 0x18);
    this.cameras.main.once('camerafadeoutcomplete', () => this.scene.start(scene, data));
  }
}
