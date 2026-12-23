// 第二章「河边茶亭」试玩版的第一页（只有试玩版有，见 src/env.ts 的 isTrial）：四天排成一排，挑一天进去；
// 小铺的四样升级带不带，还有设置。打过的那一天写上最好的星和钱。
// 四天一开始都能点，不用一天天解锁：试玩是给 Fumi 挑着看的。
// 进来时先把第一章、第二章的图都载齐（imageGate.ts），才收掉加载画面；打完一天再回来时图都在，不用等。
import Phaser from 'phaser';
import { PAVILION_DAYS, PAVILION_LABELS } from '../../data/ch2/pavilionDays';
import { TRIAL_ROUND } from '../../data/ch2/trialDays';
import { services, setTrialOwned } from '../../game/services';
import { markBooted } from '../../ui/boot';
import { safeAreaInGame, unitsForPt } from '../../ui/layout';
import { COLOR, button, fitText, paper, paperInset, text } from '../../ui/widgets';
import { imageGate } from '../imageGate';
import { openSettings, type SettingsPanel } from '../settingsPanel';

/** 小铺里带到第二章来的四样升级（src/data/shop.ts 的编号）：铜壶、旺火、双层蒸笼、瓜子小碟 */
const UPGRADES = ['kettle', 'fire', 'layers', 'dish'] as const;

const FADE = { r: 0x3b, g: 0x26, b: 0x18 };

export class TrialScene extends Phaser.Scene {
  private leaving = false;
  private settings?: SettingsPanel;

  constructor() {
    super('Trial');
  }

  create(): void {
    // Phaser 会重复用同一个场景对象：每次进来都要把上一次的东西清掉
    this.leaving = false;
    this.settings = undefined;
    this.events.once('shutdown', () => {
      this.scale.off('resize', this.rebuild, this);
      // 设置开着就离开了（不该发生，保险起见）：音乐别一直压低
      if (this.settings?.isOpen()) services.audio.setDucked(false);
    });
    imageGate(this, () => this.show());
  }

  // ---------------- 画面 ----------------

  private show(): void {
    this.build();
    this.scale.on('resize', this.rebuild, this);
    services.audio.playMusic('title');
    markBooted();
    this.cameras.main.fadeIn(300, FADE.r, FADE.g, FADE.b);
  }

  /** 转屏、工具栏伸缩：整页重排（和标题画面一样的做法），设置开着的话重排以后再打开 */
  private rebuild(): void {
    const reopen = this.settings?.isOpen() ?? false;
    if (reopen) services.audio.setDucked(false);
    this.settings = undefined;
    this.tweens.killAll();
    for (const obj of [...this.children.list]) obj.destroy();
    this.build();
    if (reopen) this.openSettingsPanel();
  }

  private build(): void {
    const w = this.scale.width;
    const h = this.scale.height;
    const canvas = this.game.canvas;
    const safe = safeAreaInGame(canvas);

    if (this.textures.exists('front')) this.add.image(w / 2, h / 2, 'front');
    // 背景压暗一点，纸上的字才是主角
    this.add.rectangle(0, 0, w, h, 0x3b2618, 0.35).setOrigin(0, 0);

    const pw = Math.min(w - safe.left - safe.right - 40, 1320);
    const inset = paperInset();
    // 内容先按「纸的上沿 = 0」排好，排完量出有多高，再定纸的大小
    const body = this.add.container(0, 0);
    let y = inset + 4;
    const title = text(this, 0, y, '第二章试玩：河边茶亭', 28, { bold: true }).setOrigin(0.5, 0);
    y += title.height + 2;
    const intro = text(this, 0, y, '前四天都能玩了，一天一天试试看', 18, { color: COLOR.dim }).setOrigin(0.5, 0);
    y += intro.height + 24;
    body.add([title, intro]);

    // 四天一排（分两行的话 SE 上放不下）：大按钮，下面是这一天的名字、最好的星和钱
    const side = inset + 24;
    const gap = 20;
    const days = Object.values(PAVILION_DAYS);
    const bw = (pw - 2 * side - gap * (days.length - 1)) / days.length;
    const bh = unitsForPt(64, canvas);
    const under = days.map((d, i) => this.dayColumn(body, (i - (days.length - 1) / 2) * (bw + gap), y, bw, bh, d.day));
    y = Math.max(...under) + 18;
    body.add(this.add.rectangle(0, y, pw - 2 * side, 3, COLOR.inkN, 0.35));
    y += 20;

    // 最下面一行：四样升级带不带、设置
    const rh = unitsForPt(52, canvas);
    const setW = rh * 2.1;
    const togW = rh * 2.4;
    const left = -pw / 2 + side;
    const room = pw - 2 * side - setW - togW - 2 * 28;
    const name = text(this, left, y, '小铺的四样升级', 20, { bold: true }).setOrigin(0, 0);
    const note = text(this, left, y + name.height - 4, '铜壶、旺火、双层蒸笼、瓜子小碟', 16, { color: COLOR.dim }).setOrigin(0, 0);
    fitText(name, room, 200);
    fitText(note, room, 200);
    const rowH = Math.max(rh, name.height + note.height - 4);
    const mid = y + rowH / 2;
    const carried = () => UPGRADES.every((id) => services.save.owned.includes(id));
    const label = () => (carried() ? '带上 ✓' : '不带');
    const toggle = button(this, left + Math.max(name.displayWidth, note.displayWidth) + 28 + togW / 2, mid, {
      kind: 'paper', label: label(), w: togW, h: rh, pt: 18,
      onTap: () => {
        setTrialOwned(carried() ? [] : UPGRADES);
        toggle.setLabel(label());
      },
    });
    const set = button(this, pw / 2 - side - setW / 2, mid, {
      kind: 'paper', label: '设置', w: setW, h: rh, pt: 18, onTap: () => this.openSettingsPanel(),
    });
    body.add([name, note, toggle, set]);
    y += rowH;

    const ph = y + inset + 6;
    const avail = h - safe.top - safe.bottom - 8;
    body.y = -ph / 2;
    this.add
      .container((safe.left + w - safe.right) / 2, (safe.top + h - safe.bottom) / 2, [paper(this, pw, ph), body])
      // 屏幕实在太矮才整体缩一点（iPhone 横着放得下，不会缩）
      .setScale(Math.min(1, avail / ph));

    text(this, w - safe.right, safe.top, `试玩第 ${TRIAL_ROUND} 版`, 16, { color: COLOR.ink, stroke: COLOR.cream, strokePx: 5 }).setOrigin(1, 0);
  }

  /** 一天的一列：大按钮（写「第 1 天」）、名字、星星、成绩；top 是按钮的上沿，返回这一列最下面到哪里 */
  private dayColumn(body: Phaser.GameObjects.Container, x: number, top: number, w: number, h: number, day: number): number {
    // 只写章内的第几天（PAVILION_LABELS），day 是内部编号，不能出现在画面上
    const { short, title } = PAVILION_LABELS[day];
    const go = button(this, x, top + h / 2, { kind: 'wood', label: short, w, h, pt: 20, onTap: () => this.go(day) });
    // 名字写在按钮下面：和「第 1 天」一起写在按钮上，SE 上放不下
    const name = text(this, x, top + h + 6, title, 18, { bold: true }).setOrigin(0.5, 0);
    body.add([go, name]);
    const rec = services.save.days[String(day)];
    // 拿到的是实心金星，没拿到的是空心的（和结算单同一套图）
    const starH = 49;
    const y = name.y + name.height + 4;
    for (let i = 0; i < 3; i++) {
      const key = i < (rec?.bestStars ?? 0) ? 'star_full' : 'star_empty';
      body.add(this.add.image(x + (i - 1) * 60, y + starH / 2, key).setDisplaySize(52, starH));
    }
    const best = text(this, x, y + starH + 4, rec && rec.plays > 0 ? `最好 ${rec.bestTotal} 文` : '还没玩过', 16, { color: COLOR.dim }).setOrigin(0.5, 0);
    body.add(best);
    return best.y + best.height;
  }

  private openSettingsPanel(): void {
    if (this.settings?.isOpen() || this.leaving) return;
    this.settings = openSettings(this, { inDay: false });
  }

  private go(day: number): void {
    // 设置正盖着、已经在走了：不算（按钮自己接点击，盖着的时候一般点不到）
    if (this.leaving || this.settings?.isOpen()) return;
    this.leaving = true;
    this.cameras.main.fadeOut(350, FADE.r, FADE.g, FADE.b);
    this.cameras.main.once('camerafadeoutcomplete', () => this.scene.start('Day', { day }));
  }
}
