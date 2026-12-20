// 标题画面的「选一天」：开着的每一天一个按钮（写着第几天、叫什么、最好拿过几颗星），点一下就去那一天。
// 地图画面做好以前先用它：玩过的天也能回去重玩（比如回第 1 天拿三颗星）。
import Phaser from 'phaser';
import { safeAreaInGame, unitsForPt } from '../ui/layout';
import { COLOR, blocker, button, paper, paperInset, popIn, text, viewRect } from '../ui/widgets';
import { services } from '../game/services';
import { DAY_TITLES } from '../data/days';

export interface DayPickerPanel {
  close(): void;
  /** 还开着（没关、没选） */
  isOpen(): boolean;
}

/** 星星用形状写（★ 拿到的、☆ 没拿到的），不只靠颜色 */
function starLine(stars: number): string {
  const n = Math.max(0, Math.min(3, stars));
  return '★'.repeat(n) + '☆'.repeat(3 - n);
}

/** 天以外另加的一格（比如「第一章的结尾」：打完第 5 天以后才有，放在最后） */
export interface PickerExtra {
  label: string;
  onTap: () => void;
}

export function openDayPicker(scene: Phaser.Scene, openDays: number, onPick: (day: number) => void, extras: PickerExtra[] = []): DayPickerPanel {
  const canvas = scene.game.canvas;
  const v = viewRect(scene);
  const W = v.w;
  const H = v.h;
  const safe = safeAreaInGame(canvas);
  const audio = services.audio;
  audio.playSfx('open');

  const shade = blocker(scene, 0.4).setDepth(900);
  const inset = paperInset();
  const bh = unitsForPt(52, canvas);
  const gap = 20;
  // 天多了排两列（初版最多 5 天，加上「第一章的结尾」6 格）
  const cells = openDays + extras.length;
  const cols = cells > 3 ? 2 : 1;
  const rows = Math.ceil(cells / cols);
  const maxPw = W - safe.left - safe.right - 40;
  const bw = Math.min(bh * 7, (maxPw - 2 * inset - 60 - gap * (cols - 1)) / cols);
  const pw = bw * cols + gap * (cols - 1) + 2 * inset + 60;
  const titleH = 50;
  const noteH = 40;
  const ph = inset + titleH + noteH + rows * (bh + gap) + 10 + bh + inset + 10;
  const panel = scene.add.container(v.x + (safe.left + W - safe.right) / 2, v.y + (safe.top + H - safe.bottom) / 2).setDepth(901);
  panel.add(paper(scene, pw, ph));
  // 点在纸上（按钮以外的地方）不算点到后面的东西
  panel.setSize(pw, ph).setInteractive();

  let closed = false;
  const close = (sound = true) => {
    if (closed) return;
    closed = true;
    if (sound) audio.playSfx('close');
    scene.tweens.add({
      targets: panel, scale: panel.scale * 0.9, alpha: 0, duration: 160, ease: 'Quad.in',
      onComplete: () => {
        panel.destroy();
        shade.destroy();
      },
    });
  };

  let y = -ph / 2 + inset;
  panel.add(text(scene, 0, y, '选一天', 22, { bold: true }).setOrigin(0.5, 0));
  y += titleH;
  panel.add(text(scene, 0, y, '玩过的天都能回去再玩，拿到的星星按最好的一次算', 16, { color: COLOR.dim }).setOrigin(0.5, 0));
  y += noteH;

  const days = services.save.days;
  /** 第 i 格（从 0 数）在哪里 */
  const cellPos = (i: number) => {
    const col = cols === 1 ? 0 : i % cols;
    const row = cols === 1 ? i : Math.floor(i / cols);
    return { x: cols === 1 ? 0 : (col - (cols - 1) / 2) * (bw + gap), y: y + row * (bh + gap) + bh / 2 };
  };
  for (let d = 1; d <= openDays; d++) {
    const p = cellPos(d - 1);
    const stars = days[String(d)]?.bestStars ?? 0;
    const label = `第 ${d} 天「${DAY_TITLES[d] ?? ''}」　${starLine(stars)}`;
    panel.add(
      button(scene, p.x, p.y, {
        // 最新开的那一天用木牌（最显眼），以前的用纸签
        kind: d === openDays ? 'wood' : 'paper', label, w: bw, h: bh, pt: 20,
        onTap: () => {
          if (closed) return;
          close(false);
          onPick(d);
        },
      }),
    );
  }
  extras.forEach((e, i) => {
    const p = cellPos(openDays + i);
    panel.add(
      button(scene, p.x, p.y, {
        kind: 'paper', label: e.label, w: bw, h: bh, pt: 20,
        onTap: () => {
          if (closed) return;
          close(false);
          e.onTap();
        },
      }),
    );
  });
  y += rows * (bh + gap) + 10;
  panel.add(button(scene, 0, y + bh / 2, { kind: 'paper', label: '关上', w: bh * 2.6, h: bh, pt: 20, onTap: () => close() }));

  // 点外面的暗处也能关上：要在暗处按下、在暗处抬起。面板弹出来以后（popIn 260 毫秒）才算，
  // 不然快快点两下「选一天」，第二下会把刚打开的面板又关上
  const openedAt = scene.time.now;
  let shadePressed = false;
  shade.on('pointerdown', () => {
    shadePressed = scene.time.now - openedAt >= 300;
  });
  shade.on('pointerout', () => {
    shadePressed = false;
  });
  shade.on('pointerup', () => {
    const pressed = shadePressed;
    shadePressed = false;
    if (pressed) close();
  });
  popIn(scene, panel);
  return { close: () => close(), isOpen: () => !closed };
}
