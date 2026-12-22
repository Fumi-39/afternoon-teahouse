// 设置 / 暂停面板：轻松模式开关、音乐和音效的音量、静音开关的提醒。
// 营业中打开时（暂停），左边还有「继续营业」「重新开始这一天」「回到地图」。
import Phaser from 'phaser';
import { safeAreaInGame, unitsForPt } from '../ui/layout';
import { COLOR, blocker, button, paper, paperInset, popIn, text, viewRect } from '../ui/widgets';
import { services, setSettings } from '../game/services';

export interface SettingsOpts {
  inDay: boolean;
  /** 关掉面板（「继续营业」或「好了」）以后 */
  onClose?: () => void;
  onRestart?: () => void;
  onHome?: () => void;
  /** 「回到地图」那个按钮写什么（试玩版没有地图，写「回到试玩页」） */
  homeLabel?: string;
  /** 轻松模式换了 */
  onRelaxed?: (on: boolean) => void;
}

export interface SettingsPanel {
  close(): void;
  /** 还开着（没点过关掉） */
  isOpen(): boolean;
}

const STEPS = 5;

export function openSettings(scene: Phaser.Scene, o: SettingsOpts): SettingsPanel {
  const canvas = scene.game.canvas;
  const v = viewRect(scene);
  const W = v.w;
  const H = v.h;
  const safe = safeAreaInGame(canvas);
  const audio = services.audio;
  audio.playSfx('open');
  audio.setDucked(true);

  const shade = blocker(scene, 0.4).setDepth(900);
  const rh = unitsForPt(52, canvas); // 一行按钮的高度
  const pw = Math.min(W - safe.left - safe.right - 24, o.inDay ? 1280 : 1180);
  const availH = H - safe.top - safe.bottom - 8;
  const panel = scene.add.container(v.x + W / 2, v.y + (safe.top + H - safe.bottom) / 2).setDepth(901);
  // 内容先按「纸的上沿 = 0」排好，排完量出有多高，再定纸的大小（不管哪一行变长，都不挤、不叠）
  const body = scene.add.container(0, 0);

  // 纸四边有红线：字从红线里面开始排
  const inset = paperInset();
  const title = text(scene, 0, inset, o.inDay ? '休息一下' : '设置', 22, { bold: true }).setOrigin(0.5, 0);
  body.add(title);

  let closed = false;
  /** 关上面板；已经在关了就返回 false。按钮靠它只算一次：
   *  关的 160 毫秒里接着点另一个按钮（「回到地图」接着点「继续营业」），后一下不再执行（Astra 审查 D7 第 1 条） */
  const close = (): boolean => {
    if (closed) return false;
    closed = true;
    audio.playSfx('close');
    audio.setDucked(false);
    scene.tweens.add({
      targets: panel, scale: panel.scale * 0.9, alpha: 0, duration: 160, ease: 'Quad.in',
      onComplete: () => {
        panel.destroy();
        shade.destroy();
      },
    });
    return true;
  };

  // ---------- 右边：设置的几行 ----------
  const colX = pw * 0.17;
  const colW = pw * 0.56;
  let y = title.y + title.height + 24;

  // 轻松模式
  const relaxedRow = scene.add.container(colX, y + rh / 2);
  const relaxedLabel = text(scene, -colW / 2, 0, '轻松模式', 20, { bold: true }).setOrigin(0, 0.5);
  const toggleW = rh * 2.4;
  const relaxedNote = text(scene, -colW / 2, rh / 2 + 6, '', 16, { color: COLOR.dim, align: 'left' }).setOrigin(0, 0);
  const toggle = button(scene, colW / 2 - toggleW / 2, 0, {
    kind: 'paper', label: '', w: toggleW, h: rh, pt: 18,
    onTap: () => {
      const on = !services.save.settings.relaxed;
      setSettings({ relaxed: on });
      o.onRelaxed?.(on);
      paintRelaxed();
    },
  });
  const paintRelaxed = () => {
    const on = services.save.settings.relaxed;
    toggle.setLabel(on ? '开 ✓' : '关');
    relaxedNote.setText(on ? '客人不会生气走掉，耐心掉得慢一半' : '普通模式：等太久，客人会走');
  };
  paintRelaxed();
  relaxedRow.add([relaxedLabel, toggle, relaxedNote]);
  body.add(relaxedRow);
  y += rh + relaxedNote.height + 34;

  // 音乐、音效的音量：－ ●●●○○ ＋（实心、空心圆，不只靠颜色）
  const volumeRow = (label: string, get: () => number, set: (v: number) => void, preview: () => void) => {
    const row = scene.add.container(colX, y + rh / 2);
    row.add(text(scene, -colW / 2, 0, label, 20, { bold: true }).setOrigin(0, 0.5));
    const dots = scene.add.graphics();
    const minus = button(scene, -colW / 2 + rh * 2.6, 0, {
      kind: 'paper', label: '－', w: rh, h: rh, pt: 22,
      onTap: () => change(-1),
    });
    const plus = button(scene, colW / 2 - rh / 2, 0, {
      kind: 'paper', label: '＋', w: rh, h: rh, pt: 22,
      onTap: () => change(1),
    });
    const left = minus.x + rh / 2 + 16;
    const right = plus.x - rh / 2 - 16;
    const r = Math.min(16, (right - left) / (STEPS * 2.6));
    const paint = () => {
      const n = Math.round(get() * STEPS);
      dots.clear();
      for (let i = 0; i < STEPS; i++) {
        const x = left + ((i + 0.5) * (right - left)) / STEPS;
        dots.lineStyle(4, COLOR.inkN, 1);
        if (i < n) {
          dots.fillStyle(COLOR.redN, 1);
          dots.fillCircle(x, 0, r);
        }
        dots.strokeCircle(x, 0, r);
      }
    };
    const change = (d: number) => {
      const n = Math.max(0, Math.min(STEPS, Math.round(get() * STEPS) + d));
      set(n / STEPS);
      paint();
      preview();
    };
    paint();
    row.add([dots, minus, plus]);
    body.add(row);
    y += rh + 22;
  };
  volumeRow(
    '音乐',
    () => services.save.settings.musicVolume,
    (v) => {
      setSettings({ musicVolume: v });
      audio.setMusicVolume(v);
    },
    () => {},
  );
  volumeRow(
    '音效',
    () => services.save.settings.sfxVolume,
    (v) => {
      setSettings({ sfxVolume: v });
      audio.setSfxVolume(v);
    },
    () => audio.playSfx('coin'),
  );

  // 静音提醒：一行放不下就分两行（不缩小字）
  const note = text(scene, colX, y + 4, '没有声音？看看手机侧面的静音开关是不是开着。', 16, { color: COLOR.dim }).setOrigin(0.5, 0);
  if (note.width > colW) note.setText('没有声音？\n看看手机侧面的静音开关是不是开着。');
  body.add(note);
  const rightBottom = note.y + note.height;

  // ---------- 左边：营业中是「继续营业 / 重新开始 / 回到地图」；不在营业中是一个「好了」 ----------
  const lx = -pw / 2 + pw * 0.2;
  const bw = Math.min(pw * 0.3, rh * 4.2);
  const top = title.y + title.height + 30;
  let leftBottom: number;
  const done = button(scene, lx, top + rh * 0.65, {
    kind: 'wood', label: o.inDay ? '继续营业' : '好了', w: bw * 1.1, h: rh * 1.25, pt: 20,
    onTap: () => {
      if (close()) o.onClose?.();
    },
  });
  body.add(done);
  leftBottom = done.y + rh * 0.625;
  if (o.inDay) {
    const restart = button(scene, lx, done.y + rh * 1.7, {
      kind: 'paper', label: '重新开始这一天', w: bw, h: rh, pt: 18,
      onTap: () => {
        if (close()) o.onRestart?.();
      },
    });
    const home = button(scene, lx, restart.y + rh * 1.35, {
      kind: 'paper', label: o.homeLabel ?? '回到地图', w: bw, h: rh, pt: 18,
      onTap: () => {
        if (close()) o.onHome?.();
      },
    });
    const tip = text(scene, lx, home.y + rh / 2 + 14, '下次会从这一天的开头来', 16, { color: COLOR.dim }).setOrigin(0.5, 0);
    if (tip.width > bw * 1.25) tip.setText('下次会从\n这一天的开头来');
    body.add([restart, home, tip]);
    leftBottom = tip.y + tip.height;
  }

  // ---------- 量好了内容，再铺纸 ----------
  const ph = Math.max(rightBottom, leftBottom) + inset + 4;
  body.y = -ph / 2;
  panel.add([paper(scene, pw, ph), body]);
  panel.setSize(pw, ph);
  panel.setInteractive(); // 点在纸上不算点到底下
  // 屏幕实在太矮才整体缩一点（妈妈的手机横着放得下，不会缩）
  popIn(scene, panel, Math.min(1, availH / ph));
  return { close, isOpen: () => !closed };
}