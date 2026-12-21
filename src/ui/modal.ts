// 弹窗的外壳：半透明暗底 + 一张纸（放在安全区域正中），点外面的暗处或「关上」都能关。
// 地图上的日卡、小铺、图鉴都用它；里面放什么由各自的面板自己摆（坐标以纸的中心为 0,0）。
import Phaser from 'phaser';
import { services } from '../game/services';
import { safeAreaInGame } from './layout';
import { COLOR, blocker, paper, popIn, text, viewRect } from './widgets';

export interface Modal {
  /** 纸（容器）：往里加东西，坐标以纸的中心为 0,0 */
  panel: Phaser.GameObjects.Container;
  pw: number;
  ph: number;
  close(sound?: boolean): void;
  isOpen(): boolean;
}

export interface ModalOpts {
  /** 关上以后 */
  onClose?: () => void;
  /** 打开时响不响（默认响） */
  sound?: boolean;
  depth?: number;
}

export function openModal(scene: Phaser.Scene, pw: number, ph: number, o: ModalOpts = {}): Modal {
  const v = viewRect(scene);
  const safe = safeAreaInGame(scene.game.canvas);
  const depth = o.depth ?? 900;
  if (o.sound !== false) services.audio.playSfx('open');
  const shade = blocker(scene, 0.4).setDepth(depth);
  const panel = scene.add
    .container(v.x + (safe.left + v.w - safe.right) / 2, v.y + (safe.top + v.h - safe.bottom) / 2)
    .setDepth(depth + 1);
  panel.add(paper(scene, pw, ph));
  // 点在纸上（按钮以外的地方）不算点到后面的东西
  panel.setSize(pw, ph).setInteractive();

  let closed = false;
  const close = (sound = true) => {
    if (closed) return;
    closed = true;
    if (sound) services.audio.playSfx('close');
    scene.tweens.add({
      targets: panel, scale: panel.scale * 0.9, alpha: 0, duration: 160, ease: 'Quad.in',
      onComplete: () => {
        panel.destroy();
        shade.destroy();
      },
    });
    o.onClose?.();
  };

  // 点外面的暗处也能关上：要在暗处按下、在暗处抬起；弹出来 300 毫秒以后才算（快快点两下，第二下不会把刚打开的又关上）
  const openedAt = scene.time.now;
  let shadePressed = false;
  shade.on('pointerdown', () => {
    shadePressed = scene.time.now - openedAt >= 300;
  });
  shade.on('pointerout', () => {
    shadePressed = false;
  });
  shade.on('pointerup', (p: Phaser.Input.Pointer) => {
    const pressed = shadePressed;
    shadePressed = false;
    // 被来电、系统手势打断的触摸不算点了一下，不关上（v0.5.0）
    if (pressed && !p.wasCanceled) close();
  });
  popIn(scene, panel);
  return { panel, pw, ph, close, isOpen: () => !closed };
}

/** 按钮右上角的红色小圆章「新」（形状 + 字，不只靠颜色） */
export function newBadge(scene: Phaser.Scene, x: number, y: number): Phaser.GameObjects.Container {
  const g = scene.add.graphics();
  g.fillStyle(COLOR.redN, 1).fillCircle(0, 0, 26);
  g.lineStyle(4, COLOR.creamN, 1).strokeCircle(0, 0, 26);
  const t = text(scene, 0, 0, '新', 16, { bold: true, color: COLOR.cream }).setOrigin(0.5);
  const c = scene.add.container(x, y, [g, t]);
  const tw = scene.tweens.add({ targets: c, scale: { from: 1, to: 1.12 }, duration: 600, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
  // 一直跳的动画不会跟着字一起删掉（Phaser 删东西时不管它身上的动画）：字删掉时把它也停掉，不然换页签、买东西时越攒越多
  c.once(Phaser.GameObjects.Events.DESTROY, () => tw.remove());
  return c;
}
