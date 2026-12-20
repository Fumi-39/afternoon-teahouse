// 标题画面：茶馆的门脸（和加载画面是同一张图，加载画面淡出后无缝接上）、《午后茶馆》标题字、「开张营业」按钮。
// 还有：有新版本时「有新版本，点一下更新」、离线准备好了没有、设置（轻松模式、音量）。
import Phaser from 'phaser';
import frontUrl from '../assets/loading/front.webp';
import { isDebug } from '../env';
import { bootArt, markBooted } from '../ui/boot';
import { safeAreaInGame, unitsForPt } from '../ui/layout';
import { pwa } from '../systems/pwa/register';
import { queueImages } from '../game/images';
import { services } from '../game/services';
import { latestOpenDay } from '../game/progress';
import { LAST_DAY } from '../data/days';
import { ENDING_AFTER_DAY } from '../data/ending';
import { COLOR, button, text } from '../ui/widgets';
import { openSettings, type SettingsPanel } from './settingsPanel';
import { openDayPicker, type DayPickerPanel } from './dayPicker';
import { APP_VERSION } from '../version';

/** 有新版本等着换上（页面开着的时候也可能来） */
let updateReady = false;
const updateListeners = new Set<() => void>();
pwa.onUpdateAvailable(() => {
  updateReady = true;
  for (const fn of updateListeners) fn();
});

// 别的页面（比如另一个标签页）换上了新版本，这个页面的文件也跟着换了管家：
// 在标题画面就马上刷新；营业到一半先不刷，回到标题画面时再刷
let titleShowing = false;
let controllerChanged = false;
// 第一次打开时，离线缓存第一次接管页面也会发 controllerchange（从「没有管家」变成「有」），
// 那不是换版本，不能刷新（不然第一次打开会莫名其妙重来一遍加载画面）
let lastController: ServiceWorker | null =
  typeof navigator !== 'undefined' && 'serviceWorker' in navigator ? navigator.serviceWorker.controller : null;
pwa.onControllerChange(() => {
  const prev = lastController;
  lastController = navigator.serviceWorker?.controller ?? null;
  if (!prev) return;
  controllerChanged = true;
  if (titleShowing) window.location.reload();
});

export class TitleScene extends Phaser.Scene {
  private offlineNote?: Phaser.GameObjects.Text;
  private updateBtn?: Phaser.GameObjects.Container;
  private settings?: SettingsPanel;
  private picker?: DayPickerPanel;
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
    if (controllerChanged) {
      window.location.reload();
      return;
    }
    this.leaving = false;
    this.settings = undefined;
    this.picker = undefined;
    this.offlineTimer = undefined;
    titleShowing = true;
    this.build();
    this.scale.on('resize', this.rebuild, this);
    const onUpdate = () => this.showUpdate();
    updateListeners.add(onUpdate);
    this.events.once('shutdown', () => {
      titleShowing = false;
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
    const reopenPicker = this.picker?.isOpen() ?? false;
    this.picker = undefined;
    this.offlineTimer?.remove();
    this.offlineTimer = undefined;
    this.tweens.killAll();
    for (const obj of [...this.children.list]) obj.destroy();
    this.build();
    if (reopen) this.openSettingsPanel();
    else if (reopenPicker) this.openPicker();
  }

  /** 「选一天」：开着的每一天都能回去玩（地图画面做好以前先用它）；打完一章的最后一天（拿到过星星），还能再看那一章的结尾 */
  private openPicker(): void {
    if (this.picker?.isOpen() || this.settings?.isOpen() || this.leaving) return;
    const extras = Object.values(ENDING_AFTER_DAY)
      .filter((e) => (services.save.days[String(e.afterDay)]?.bestStars ?? 0) >= 1)
      .map((e) => ({ label: `${e.chapter}的结尾　▶`, onTap: () => this.startStory(e.afterDay) }));
    this.picker = openDayPicker(this, latestOpenDay(services.save.days, LAST_DAY), (d) => this.startDay(d), extras);
  }

  private openSettingsPanel(): void {
    if (this.settings?.isOpen() || this.picker?.isOpen() || this.leaving) return;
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
    // 第 2 天开了以后写「第 N 天营业」：开着的最后一天（docs/rules.md 第 7 节）
    const day = latestOpenDay(services.save.days, LAST_DAY);
    button(this, cx, by, { kind: 'wood', label: day === 1 ? '开张营业' : `第 ${day} 天营业`, w: bw, h: bh, pt: 22, onTap: () => this.startDay(day) });

    // 右下：设置（轻松模式、音量、静音提醒）
    const sh = unitsForPt(48, canvas);
    const setX = w - safe.right - sh * 1.1;
    button(this, setX, by, {
      kind: 'paper', label: '设置', w: sh * 2.1, h: sh, pt: 18,
      onTap: () => this.openSettingsPanel(),
    });

    // 第 2 天开了以后：「开张营业」和「设置」中间多一个「选一天」，玩过的天也能回去玩
    if (day > 1) {
      const left = cx + bw / 2;
      const right = setX - sh * 1.05;
      const pw = Math.min(sh * 2.6, right - left - 40);
      button(this, (left + right) / 2, by, {
        kind: 'paper', label: '选一天', w: pw, h: sh, pt: 18,
        onTap: () => this.openPicker(),
      });
    }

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
    text(this, w - safe.right, safe.top, `v${APP_VERSION}`, 16, { color: COLOR.ink, stroke: COLOR.cream, strokePx: 5 }).setOrigin(1, 0);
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
    else if (status === 'partial') this.offlineNote.setText('音乐还在下载，没网也能玩');
    else this.offlineNote.setText('');
    if (status !== 'ready') {
      this.offlineTimer?.remove();
      this.offlineTimer = this.time.delayedCall(5000, () => void this.refreshOffline());
    }
  }

  private showUpdate(): void {
    if (this.updateBtn?.active || this.leaving) return;
    const canvas = this.game.canvas;
    const safe = safeAreaInGame(canvas);
    // 放在左边窗户那一块（不挡屋顶上的标题字，也不挡下面一排按钮），两行字，按钮紧凑一点
    const bh = unitsForPt(52, canvas) * 1.5;
    const bw = bh * 2.3;
    this.updateBtn = button(this, safe.left + bw / 2, this.scale.height * 0.47, {
      kind: 'paper', label: '有新版本\n点一下更新', w: bw, h: bh, pt: 18,
      onTap: () => pwa.applyUpdate(),
    });
    this.tweens.add({ targets: this.updateBtn, angle: { from: -1.5, to: 1.5 }, duration: 600, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
  }

  private startDay(day: number): void {
    if (this.leaving) return;
    this.leaving = true;
    this.cameras.main.fadeOut(350, 0x3b, 0x26, 0x18);
    this.cameras.main.once('camerafadeoutcomplete', () => this.scene.start('Day', { day }));
  }

  /** 再看一遍章末剧情 */
  private startStory(afterDay: number): void {
    if (this.leaving) return;
    this.leaving = true;
    this.cameras.main.fadeOut(350, 0x3b, 0x26, 0x18);
    this.cameras.main.once('camerafadeoutcomplete', () => this.scene.start('Story', { afterDay }));
  }
}
