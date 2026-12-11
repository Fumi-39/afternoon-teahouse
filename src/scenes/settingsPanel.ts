// 设置 / 暂停面板：轻松模式开关、音乐和音效的音量、静音开关的提醒。
// 营业中打开时（暂停），左边还有「继续营业」「重新开始这一天」「回到门口」。
import Phaser from 'phaser';
import { safeAreaInGame, unitsForPt } from '../ui/layout';
import { COLOR, blocker, button, paper, popIn, text, viewRect } from '../ui/widgets';
import { services, setSettings } from '../game/services';

export interface SettingsOpts {
  inDay: boolean;
  /** 关掉面板（「继续营业」或「好了」）以后 */
  onClose?: () => void;
  onRestart?: () => void;
  onHome?: () => void;
  /** 轻松模式换了 */
  onRelaxed?: (on: boolean) => void;
}

export interface SettingsPanel {
  close(): void;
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
  const pw = Math.min(W - safe.left - safe.right - 24, o.inDay ? 1280 : 820);
  const ph = Math.min(H - safe.top - safe.bottom - 8, o.inDay ? 700 : 720);
  const panel = scene.add.container(v.x + W / 2, v.y + (safe.top + H - safe.bottom) / 2).setDepth(901);
  panel.add(paper(scene, pw, ph));
  panel.setSize(pw, ph);
  panel.setInteractive(); // 点在纸上不算点到底下

  const title = text(scene, 0, -ph / 2 + 34, o.inDay ? '休息一下' : '设置', 22, { bold: true }).setOrigin(0.5, 0);
  panel.add(title);

  let closed = false;
  const close = () => {
    if (closed) return;
    closed = true;
    audio.playSfx('close');
    audio.setDucked(false);
    scene.tweens.add({
      targets: panel, scale: 0.9, alpha: 0, duration: 160, ease: 'Quad.in',
      onComplete: () => {
        panel.destroy();
        shade.destroy();
      },
    });
  };

  // ---------- 右边（不在营业中时是中间）：设置的几行 ----------
  const colX = o.inDay ? pw * 0.17 : 0;
  const colW = o.inDay ? pw * 0.56 : pw - 120;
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
  panel.add(relaxedRow);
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
    panel.add(row);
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

  const note = text(scene, colX, y + 4, '没有声音？看看手机侧面的静音开关是不是开着。', 16, { color: COLOR.dim }).setOrigin(0.5, 0);
  if (note.width > colW) note.setScale(colW / note.width);
  panel.add(note);

  // ---------- 左边：继续营业 / 重新开始 / 回到门口（营业中才有）；不在营业中：底部一个「好了」 ----------
  if (o.inDay) {
    const lx = -pw / 2 + pw * 0.2;
    const bw = Math.min(pw * 0.3, rh * 4.2);
    const top = title.y + title.height + 30;
    const resume = button(scene, lx, top + rh * 0.65, {
      kind: 'wood', label: '继续营业', w: bw * 1.1, h: rh * 1.25, pt: 20,
      onTap: () => {
        close();
        o.onClose?.();
      },
    });
    const restart = button(scene, lx, resume.y + rh * 1.7, {
      kind: 'paper', label: '重新开始这一天', w: bw, h: rh, pt: 18,
      onTap: () => {
        close();
        o.onRestart?.();
      },
    });
    const home = button(scene, lx, restart.y + rh * 1.35, {
      kind: 'paper', label: '回到门口', w: bw, h: rh, pt: 18,
      onTap: () => {
        close();
        o.onHome?.();
      },
    });
    const tip = text(scene, lx, home.y + rh / 2 + 14, '下次会从这一天的开头来', 16, { color: COLOR.dim }).setOrigin(0.5, 0);
    if (tip.width > bw * 1.2) tip.setScale((bw * 1.2) / tip.width);
    panel.add([resume, restart, home, tip]);
  } else {
    const ok = button(scene, 0, ph / 2 - rh / 2 - 40, {
      kind: 'wood', label: '好了', w: rh * 3, h: rh * 1.1, pt: 20,
      onTap: () => {
        close();
        o.onClose?.();
      },
    });
    panel.add(ok);
  }

  popIn(scene, panel);
  return { close };
}
