// 界面的小零件：字、九宫格拉伸的图、按钮（木牌 / 纸 / 印章）、纸面板
import Phaser from 'phaser';
import { fontPx } from './layout';
import { services } from '../game/services';

export const FONT = '-apple-system, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif';

/** 颜色（和 STYLE.md 的调色一致）：深茶褐墨色、宣纸白、朱红、木色 */
export const COLOR = {
  ink: '#4a2e1c',
  inkN: 0x4a2e1c,
  cream: '#fbf3e4',
  creamN: 0xfbf3e4,
  red: '#b8321f',
  redN: 0xb8321f,
  gold: '#f6d27a',
  dim: '#7a5a40',
};

export interface TextOpts {
  color?: string;
  bold?: boolean;
  stroke?: string;
  strokePx?: number;
  align?: 'left' | 'center' | 'right';
  lineSpacing?: number;
}

/** 写字：minPt 是「在屏幕上至少多少 pt」 */
export function text(scene: Phaser.Scene, x: number, y: number, str: string, minPt: number, o: TextOpts = {}): Phaser.GameObjects.Text {
  const t = scene.add.text(x, y, str, {
    fontFamily: FONT,
    fontSize: `${fontPx(minPt, scene.game.canvas)}px`,
    fontStyle: o.bold ? 'bold' : 'normal',
    color: o.color ?? COLOR.ink,
    align: o.align ?? 'center',
    lineSpacing: o.lineSpacing ?? 6,
  });
  if (o.stroke) t.setStroke(o.stroke, o.strokePx ?? 6);
  // 字的上下留一点空，免得粗体和描边被切掉
  t.setPadding(2, 4, 2, 4);
  return t;
}

/**
 * 中文没有空格，Phaser 不会自动换行：按字数平均断成 lines 行，尽量断在标点后面。
 */
export function breakLines(str: string, lines: number): string {
  // 已经写好换行的，照原样
  if (lines <= 1 || str.length <= 1 || str.includes('\n')) return str;
  const per = Math.ceil(str.length / lines);
  const out: string[] = [];
  let rest = str;
  while (rest.length > per && out.length < lines - 1) {
    // 在 per 附近找一个标点，断在它后面
    let cut = per;
    for (let d = 0; d <= 2; d++) {
      if ('，、。！？；：…'.includes(rest[per - 1 + d] ?? '')) {
        cut = per + d;
        break;
      }
      if (d > 0 && '，、。！？；：…'.includes(rest[per - 1 - d] ?? '')) {
        cut = per - d;
        break;
      }
    }
    out.push(rest.slice(0, cut));
    rest = rest.slice(cut);
  }
  out.push(rest);
  return out.join('\n');
}

// ---------------- 九宫格：四个角不变形，中间拉长 ----------------

/**
 * 把一张图按九宫格拉成 w×h。l、r、t、b 是原图里四边不拉伸的宽度（像素），
 * capScale 是四个角显示出来的缩放（默认 1）。t、b 都是 0 时就是横向三段（托盘、木牌）。
 * 不用 Phaser 自带的 NineSlice：它只能在 WebGL 下用。
 */
export function slice9(
  scene: Phaser.Scene,
  key: string,
  w: number,
  h: number,
  l: number,
  r: number,
  t: number,
  b: number,
  capScale = 1,
): Phaser.GameObjects.Container {
  const c = scene.add.container(0, 0);
  const tex = scene.textures.get(key);
  const src = tex.getSourceImage() as HTMLImageElement;
  const W0 = src.width;
  const H0 = src.height;
  const three = t === 0 && b === 0;
  // 横向三段：高度跟着 h 缩放
  const k = three ? h / H0 : capScale;
  const cols = [
    { sx: 0, sw: l, dw: l * k },
    { sx: l, sw: W0 - l - r, dw: Math.max(0, w - (l + r) * k) },
    { sx: W0 - r, sw: r, dw: r * k },
  ];
  const rows = three
    ? [{ sy: 0, sh: H0, dh: h }]
    : [
        { sy: 0, sh: t, dh: t * k },
        { sy: t, sh: H0 - t - b, dh: Math.max(0, h - (t + b) * k) },
        { sy: H0 - b, sh: b, dh: b * k },
      ];
  let y = -h / 2;
  rows.forEach((row, ri) => {
    let x = -w / 2;
    cols.forEach((col, ci) => {
      if (col.sw > 0 && row.sh > 0 && col.dw > 0.5 && row.dh > 0.5) {
        const name = `s9_${l}_${r}_${t}_${b}_${ri}_${ci}`;
        if (!tex.has(name)) tex.add(name, 0, col.sx, row.sy, col.sw, row.sh);
        // 多盖 0.5 像素，免得拼接处露出细缝
        const img = scene.add.image(x, y, key, name).setOrigin(0, 0);
        img.setDisplaySize(col.dw + (ci < 2 ? 0.6 : 0), row.dh + (ri < rows.length - 1 ? 0.6 : 0));
        c.add(img);
      }
      x += col.dw;
    });
    y += row.dh;
  });
  c.setSize(w, h);
  return c;
}

/** 纸面板（对话框、目标、结算单、暂停菜单） */
export function paper(scene: Phaser.Scene, w: number, h: number): Phaser.GameObjects.Container {
  // 纸的原图 600×231：四边 46 像素是红线和毛边，不拉伸
  return slice9(scene, 'panel', w, h, 46, 46, 46, 46, 1);
}

// ---------------- 按钮 ----------------

export type ButtonKind = 'wood' | 'paper' | 'seal';

export interface ButtonOpts {
  kind: ButtonKind;
  label: string;
  w: number;
  h: number;
  /** 字至少多少 pt（默认 18） */
  pt?: number;
  onTap: () => void;
  /** 按下去时的音效，默认 button */
  sound?: boolean;
}

export interface Button extends Phaser.GameObjects.Container {
  setLabel(s: string): void;
  setEnabled(on: boolean): void;
}

/** 按钮：按下缩一点，松开回弹一下再执行（手指滑出去就不算） */
export function button(scene: Phaser.Scene, x: number, y: number, o: ButtonOpts): Button {
  let bg: Phaser.GameObjects.GameObject;
  if (o.kind === 'wood') {
    // 木牌原图 400×122，两头的绳结 90 像素不拉伸
    bg = slice9(scene, 'btn_wood', o.w, o.h, 92, 92, 0, 0);
  } else if (o.kind === 'paper') {
    bg = slice9(scene, 'panel', o.w, o.h, 46, 46, 46, 46, Math.min(1, o.h / 140));
  } else {
    bg = scene.add.image(0, 0, 'btn_seal').setDisplaySize(o.w, o.h);
  }
  const color = o.kind === 'seal' ? COLOR.cream : o.kind === 'wood' ? COLOR.cream : COLOR.ink;
  const stroke = o.kind === 'wood' ? '#3a2414' : undefined;
  const label = text(scene, 0, 0, o.label, o.pt ?? 18, { color, bold: true, stroke, strokePx: 6 }).setOrigin(0.5);
  fitText(label, o.w * 0.8, o.h * 0.8);
  const c = scene.add.container(x, y, [bg, label]) as Button;
  c.setSize(o.w, o.h);
  c.setInteractive({ useHandCursor: true });
  let enabled = true;
  let pressed = false;
  const reset = () => {
    pressed = false;
    scene.tweens.add({ targets: c, scale: 1, duration: 90, ease: 'Quad.out' });
  };
  c.on('pointerdown', () => {
    if (!enabled) return;
    pressed = true;
    scene.tweens.add({ targets: c, scale: 0.93, duration: 70, ease: 'Quad.out' });
  });
  c.on('pointerout', () => {
    if (pressed) reset();
  });
  c.on('pointerup', () => {
    if (!enabled || !pressed) return;
    pressed = false;
    if (o.sound !== false) services.audio.playSfx('button');
    scene.tweens.add({ targets: c, scale: { from: 1.06, to: 1 }, duration: 180, ease: 'Back.out' });
    o.onTap();
  });
  c.setLabel = (s: string) => {
    label.setText(s);
    label.setScale(1);
    fitText(label, o.w * 0.8, o.h * 0.8);
  };
  c.setEnabled = (on: boolean) => {
    enabled = on;
    c.setAlpha(on ? 1 : 0.5);
  };
  return c;
}

/** 字太宽或太高就整体缩小，放得进 maxW×maxH */
export function fitText(t: Phaser.GameObjects.Text, maxW: number, maxH: number): void {
  const s = Math.min(1, maxW / Math.max(1, t.width), maxH / Math.max(1, t.height));
  if (s < 1) t.setScale(s);
}

/**
 * 现在屏幕上看得到的那一块（游戏世界里的坐标）。
 * 营业中屏幕宽度变了时，营业画面不重排、只把镜头缩放居中，所以弹窗要按这一块来摆，不能直接用 scale.width。
 */
export function viewRect(scene: Phaser.Scene): { x: number; y: number; w: number; h: number } {
  const cam = scene.cameras.main;
  const w = cam.width / cam.zoom;
  const h = cam.height / cam.zoom;
  // 不用 cam.midPoint：它要等下一次画画面时才更新，刚转完屏就打开的弹窗会摆歪
  const midX = cam.scrollX + cam.width / 2;
  const midY = cam.scrollY + cam.height / 2;
  return { x: midX - w / 2, y: midY - h / 2, w, h };
}

/** 盖在最上面、挡住下面点击的半透明底（弹窗用） */
export function blocker(scene: Phaser.Scene, alpha = 0.35): Phaser.GameObjects.Rectangle {
  const v = viewRect(scene);
  const r = scene.add.rectangle(v.x, v.y, v.w, v.h, 0x2a1a0e, alpha).setOrigin(0, 0);
  r.setInteractive();
  return r;
}

/** 弹窗展开的动画 */
export function popIn(scene: Phaser.Scene, target: Phaser.GameObjects.Container, to = 1): void {
  target.setScale(0.85 * to).setAlpha(0);
  scene.tweens.add({ targets: target, scale: to, alpha: 1, duration: 260, ease: 'Back.out' });
}
