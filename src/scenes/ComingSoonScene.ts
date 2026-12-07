// 里程碑 ②③ 的占位画面：茶馆的门脸（和加载画面是同一张图）、招牌上的店名、一句话
// 加载画面淡出以后看到的就是这里，所以背景和招牌的位置要和 index.html 里的加载画面对齐。
// ④ 起这里换成正式的标题画面（「开始」按钮等）。
import Phaser from 'phaser';
import frontUrl from '../assets/loading/front.webp';
import { isDebug } from '../env';
import { bootArt, downloadTally, markBooted } from '../ui/boot';
import { fontPx, safeAreaInGame } from '../ui/layout';

const FONT = '-apple-system, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif';
// 招牌用楷体（手机上没有就退到宋体）；和 index.html 里 #bootSign 的写法一致
const SIGN_FONT = '"Kaiti SC", "STKaiti", "KaiTi", "Songti SC", "STSong", "SimSun", serif';
// 招牌正中在背景图里的位置（背景图 2408×860，量出来的）：比画面正中偏右 8、离上边 271
const SIGN_DX = 8;
const SIGN_Y = 271;
const SIGN_SIZE = 50;
const SIGN_SPACING = 15;

const C = {
  skyTop: 0xf4e6c6,
  skyBottom: 0xdcb68c,
  paper: 0xfbf3e4,
  wood: 0x6b4226,
  ink: '#4a2e1c',
  sign: '#f6dfa4',
  signShadow: '#2b1a0e',
};

export class ComingSoonScene extends Phaser.Scene {
  constructor() {
    super('ComingSoon');
  }

  preload(): void {
    // 背景和加载画面是同一张图。加载画面的 <img> 已经下载好了，就直接拿它当贴图，不再下载一遍；
    // 它还没好（网很慢）或者下载失败了，才由游戏自己去下载。
    // 加载画面淡出后 #boot 会从页面上拿掉，但这个 <img> 被贴图引用着，不受影响。
    // 注意（别的图不要照抄这个办法）：Phaser 3.90 判断「贴图是不是 2 的幂」用的是这个 <img> 在页面上显示出来的宽高，
    // 不是原图的宽高。显示尺寸万一两边刚好都是 2 的幂（比如 512×256），贴图会被设成重复平铺，画出来是全黑。
    // 这张图的长宽比是 2.8:1，显示尺寸不可能两边同时是 2 的幂，所以没事。别的图要用同样的办法，
    // 先另外 new Image() 一份不放进页面的，再交给 Phaser。
    const img = bootArt();
    if (img) this.textures.addImage('front', img);
    else this.load.image('front', frontUrl);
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

    if (this.textures.exists('front')) {
      // 背景图和画面一样高（860），左右居中，两边多出来的部分裁掉
      this.add.image(cx, h / 2, 'front');
      this.add
        .text(cx + SIGN_DX + SIGN_SPACING / 2, SIGN_Y, '清风茶馆', {
          fontFamily: SIGN_FONT,
          fontSize: `${SIGN_SIZE}px`,
          fontStyle: 'bold',
          color: C.sign,
        })
        .setOrigin(0.5)
        .setLetterSpacing(SIGN_SPACING)
        .setShadow(0, 2, C.signShadow, 8, false, true);
    } else {
      // 背景图没拿到（极少见）：退回一片午后的暖色，不让画面空着
      const bg = this.add.graphics();
      bg.fillStyle(C.skyBottom, 1);
      bg.fillGradientStyle(C.skyTop, C.skyTop, C.skyBottom, C.skyBottom, 1);
      bg.fillRect(0, 0, w, h);
    }

    // 版本号放在左下角，避开灵动岛和底部横条
    const version = this.add
      .text(safe.left, h - safe.bottom, '准备中 · v0.1.2', {
        fontFamily: FONT,
        fontSize: `${fontPx(16, canvas)}px`,
        color: C.ink,
      })
      .setOrigin(0, 1);

    // 一张纸签：游戏名和一句话，放在门前的石板路上（版本号的上面，窄屏也不会叠在一起）
    const words = this.add
      .text(cx, 0, '《午后茶馆》小满正在收拾外婆的老茶馆，过些日子就开张', {
        fontFamily: FONT,
        fontSize: `${fontPx(18, canvas)}px`,
        fontStyle: 'bold',
        color: C.ink,
      })
      .setOrigin(0.5);
    const padX = 36;
    const padY = 14;
    // 屏幕很窄时字会比画面宽：整体缩小一点，保证两边不出界
    const maxW = w - safe.left - safe.right - padX * 2;
    if (words.width > maxW) words.setScale(maxW / words.width);
    const labelW = words.displayWidth + padX * 2;
    const labelH = words.displayHeight + padY * 2;
    const labelY = h - safe.bottom - version.height - 12 - labelH / 2;
    words.setY(labelY);
    const label = this.add.graphics();
    label.fillStyle(0x3a2414, 0.22);
    label.fillRoundedRect(cx - labelW / 2 + 2, labelY - labelH / 2 + 5, labelW, labelH, labelH / 2);
    label.fillStyle(C.paper, 0.93);
    label.fillRoundedRect(cx - labelW / 2, labelY - labelH / 2, labelW, labelH, labelH / 2);
    label.lineStyle(4, C.wood, 0.5);
    label.strokeRoundedRect(cx - labelW / 2, labelY - labelH / 2, labelW, labelH, labelH / 2);
    words.setDepth(1);

    if (isDebug) this.drawDebug(safe);
  }

  /** 调试：画出安全区域，看按钮会不会被灵动岛或底部横条挡住；再写一行两个大文件各下载了几次 */
  private drawDebug(safe: { top: number; right: number; bottom: number; left: number }): void {
    const w = this.scale.width;
    const h = this.scale.height;
    const g = this.add.graphics();
    g.lineStyle(4, 0xff3355, 0.9);
    g.strokeRect(safe.left, safe.top, w - safe.left - safe.right, h - safe.top - safe.bottom);
    const style = {
      fontFamily: FONT,
      fontSize: '28px',
      color: '#ff3355',
      backgroundColor: '#ffffffcc',
    };
    const size = this.add
      .text(w - safe.right, safe.top, `${w}×${h}  安全区 左${Math.round(safe.left)} 右${Math.round(safe.right)} 下${Math.round(safe.bottom)}`, style)
      .setOrigin(1, 0);
    // 游戏引擎和背景图各下载了几次、每次多大（在真手机上确认没有重复下载用）；浏览器读不到就不写这一行
    const tally = downloadTally();
    if (tally) this.add.text(w - safe.right, safe.top + size.height, tally, style).setOrigin(1, 0);
  }
}
