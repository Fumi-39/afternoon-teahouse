// 里程碑 ② 的占位画面：午后的茶馆柜台、一只冒热气的盖碗、标题
// 主要用来确认：横屏铺满、避开灵动岛和底部横条、动画流畅、字够大
import Phaser from 'phaser';
import { isDebug } from '../env';
import { markBooted } from '../ui/boot';
import { fontPx, safeAreaInGame } from '../ui/layout';

const FONT = '-apple-system, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif';

const C = {
  lightTop: 0xf8e3b8,
  lightBottom: 0xe7b277,
  wall: 0xd9a066,
  wood: 0x7a4a2a,
  woodDark: 0x4a2e1c,
  woodEdge: 0xa86f42,
  paper: 0xfbf3e4,
  jade: 0x2f7f6f,
  ink: '#4a2e1c',
  inkSoft: '#6b4226',
  paperText: '#fbf3e4',
};

export class ComingSoonScene extends Phaser.Scene {
  constructor() {
    super('ComingSoon');
  }

  create(): void {
    this.build();
    this.scale.on('resize', this.rebuild, this);
    this.events.once('shutdown', () => this.scale.off('resize', this.rebuild, this));
    markBooted();
  }

  private rebuild(): void {
    this.tweens.killAll();
    // 逐个 destroy，文字的纹理才会被释放（removeAll 不会，Astra 审查第 2 条）
    for (const obj of [...this.children.list]) obj.destroy();
    this.build();
  }

  private build(): void {
    const w = this.scale.width;
    const h = this.scale.height;
    const canvas = this.game.canvas;
    const safe = safeAreaInGame(canvas);
    const cx = w / 2;
    const counterTop = h * 0.7;

    // 背景：午后暖光，从上到下由浅到深
    const bg = this.add.graphics();
    // 先给纯色：极少数情况下退回 Canvas 绘制时不支持渐变，就用这个颜色（Astra 审查第 8 条）
    bg.fillStyle(C.wall, 1);
    bg.fillGradientStyle(C.lightTop, C.lightTop, C.lightBottom, C.lightBottom, 1);
    bg.fillRect(0, 0, w, counterTop);

    // 左上方窗户斜照进来的光
    const beams = this.add.graphics();
    beams.fillStyle(0xffffff, 0.12);
    for (let i = 0; i < 3; i++) {
      const x0 = w * (0.05 + i * 0.12);
      beams.fillPoints(
        [
          new Phaser.Geom.Point(x0, 0),
          new Phaser.Geom.Point(x0 + w * 0.07, 0),
          new Phaser.Geom.Point(x0 + w * 0.32, counterTop),
          new Phaser.Geom.Point(x0 + w * 0.2, counterTop),
        ],
        true,
      );
    }

    // 柜台
    const counter = this.add.graphics();
    counter.fillStyle(C.woodEdge, 1);
    counter.fillRect(0, counterTop - 14, w, 22);
    counter.fillStyle(C.wood, 1);
    counter.fillGradientStyle(C.wood, C.wood, C.woodDark, C.woodDark, 1);
    counter.fillRect(0, counterTop + 8, w, h - counterTop - 8);
    counter.lineStyle(3, C.woodDark, 0.35);
    for (let x = 60; x < w; x += 220) counter.lineBetween(x, counterTop + 30, x + 120, counterTop + 30);

    this.drawGaiwan(cx, counterTop - 4);

    // 标题和一句话
    this.add
      .text(cx, h * 0.2, '午后茶馆', {
        fontFamily: FONT,
        fontSize: '128px',
        fontStyle: 'bold',
        color: C.ink,
        stroke: '#fbf3e4',
        strokeThickness: 12,
      })
      .setOrigin(0.5)
      .setLetterSpacing(18);

    this.add
      .text(cx, h * 0.36, '小满正在收拾外婆的老茶馆，过些日子就开张', {
        fontFamily: FONT,
        fontSize: `${fontPx(19, canvas)}px`,
        color: C.inkSoft,
      })
      .setOrigin(0.5);

    // 版本号放在左下角，避开灵动岛和底部横条
    this.add
      .text(safe.left, h - safe.bottom, '准备中 · v0.1.0', {
        fontFamily: FONT,
        fontSize: `${fontPx(16, canvas)}px`,
        color: C.paperText,
      })
      .setOrigin(0, 1)
      .setAlpha(0.85);

    if (isDebug) this.drawDebug(safe);
  }

  /** 画一只盖碗，加上慢慢升起的热气 */
  private drawGaiwan(x: number, baseY: number): void {
    const g = this.add.graphics();
    const outline = C.woodDark;

    // 投在柜台上的影子
    g.fillStyle(0x2b1a0e, 0.25);
    g.fillEllipse(x + 14, baseY + 6, 260, 34);

    // 茶托
    g.fillStyle(C.paper, 1);
    g.lineStyle(5, outline, 1);
    g.fillEllipse(x, baseY - 8, 250, 46);
    g.strokeEllipse(x, baseY - 8, 250, 46);

    // 碗身
    g.fillStyle(C.paper, 1);
    g.beginPath();
    g.moveTo(x - 92, baseY - 112);
    g.lineTo(x + 92, baseY - 112);
    g.lineTo(x + 58, baseY - 20);
    g.lineTo(x - 58, baseY - 20);
    g.closePath();
    g.fillPath();
    g.strokePath();

    // 碗上的青绿色花边
    g.lineStyle(10, C.jade, 1);
    g.lineBetween(x - 82, baseY - 88, x + 82, baseY - 88);

    // 碗盖
    g.lineStyle(5, outline, 1);
    g.fillStyle(C.paper, 1);
    g.fillEllipse(x, baseY - 116, 200, 30);
    g.strokeEllipse(x, baseY - 116, 200, 30);
    g.beginPath();
    g.arc(x, baseY - 120, 78, Math.PI, 0, false);
    g.closePath();
    g.fillPath();
    g.strokePath();
    g.fillCircle(x, baseY - 206, 16);
    g.strokeCircle(x, baseY - 206, 16);

    // 热气：几缕白烟轮流往上飘、慢慢散开
    for (let i = 0; i < 4; i++) {
      const puff = this.add.ellipse(x, baseY - 230, 46, 70, 0xffffff, 0);
      this.tweens.addCounter({
        from: 0,
        to: 1,
        duration: 2800,
        delay: i * 700,
        repeat: -1,
        onUpdate: (tw) => {
          const p = tw.getValue() ?? 0;
          puff.setPosition(x + Math.sin(p * Math.PI * 2 + i) * 18, baseY - 220 - p * 170);
          puff.setScale(0.6 + p * 0.9);
          puff.setFillStyle(0xffffff, Math.sin(p * Math.PI) * 0.55);
        },
      });
    }
  }

  /** 调试：画出安全区域，看按钮会不会被灵动岛或底部横条挡住 */
  private drawDebug(safe: { top: number; right: number; bottom: number; left: number }): void {
    const w = this.scale.width;
    const h = this.scale.height;
    const g = this.add.graphics();
    g.lineStyle(4, 0xff3355, 0.9);
    g.strokeRect(safe.left, safe.top, w - safe.left - safe.right, h - safe.top - safe.bottom);
    this.add
      .text(w - safe.right, safe.top, `${w}×${h}  安全区 左${Math.round(safe.left)} 右${Math.round(safe.right)} 下${Math.round(safe.bottom)}`, {
        fontFamily: FONT,
        fontSize: '28px',
        color: '#ff3355',
        backgroundColor: '#ffffffcc',
      })
      .setOrigin(1, 0);
  }
}
