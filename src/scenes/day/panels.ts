// 营业画面上弹出来的东西：开门前的小对话、今天的目标、提示纸条、教学的说明、指路的小手、打烊结算。
import Phaser from 'phaser';
import type { DayPlan, DayResult } from '../../game/rules/types';
import type { StoryLine } from '../../data/lines';
import { figureOf } from '../../data/figures';
import { services } from '../../game/services';
import { safeAreaInGame, unitsForPt } from '../../ui/layout';
import { COLOR, blocker, breakLines, button, paper, paperInset, popIn, text, viewRect } from '../../ui/widgets';

const MODAL = 900;

/** 开门对话里谁说话，左边就站谁（第 4 天起；以前一直站着奶奶，小满说话时奶奶变淡）。
 * 奶奶、小满的图 310 高；学生妹妹小一号，280 高（src/data/figures.ts 的 KIND_SIZE），对话里她看起来也小一点。
 * 学生妹妹哪一天穿哪一套看 figureOf */
const PORTRAIT: Record<Exclude<StoryLine['who'], '学生妹妹'>, string> = {
  奶奶: 'grandma_happy', 小满: 'xiaoman', 外婆: 'waipo', 船伯: 'boatman_wait', 阿舟: 'azhou_wait', 挑担大叔: 'porter_wait', 画画姑娘: 'painter_wait',
};
const portraitOf = (who: StoryLine['who'], day: number): string => (who === '学生妹妹' ? `${figureOf('student', day)}_wait` : PORTRAIT[who]);

// ---------------- 开门前的小对话 ----------------

/** day：第几天（学生妹妹第二章换了衣服）；第一章不用传 */
export function storyDialog(scene: Phaser.Scene, lines: StoryLine[], onDone: () => void, day = 0): void {
  const v = viewRect(scene);
  const W = v.w;
  const H = v.h;
  const safe = safeAreaInGame(scene.game.canvas);
  const shade = blocker(scene, 0.25).setDepth(MODAL);
  // 对话框往右挪了 90（左边站说话的人），宽度也要让出来，窄屏上才不会出界
  const pw = Math.min(W - safe.left - safe.right - 220, 1180);
  // 纸四边有红线：字都排在红线里面。先量最长的一句有多高，纸的高度按它定（换句子时纸不变大小）
  const inset = paperInset();
  const fulls = lines.map((l) => breakLines(l.text, l.text.length > 14 ? 2 : 1));
  const probe = text(scene, 0, 0, '', 20, { align: 'left', lineSpacing: 10 });
  let lineH = 0;
  for (const f of fulls) {
    probe.setText(f);
    lineH = Math.max(lineH, probe.height);
  }
  probe.setText('奶奶');
  const nameH = probe.height + 8;
  probe.destroy();
  const ph = inset + 6 + nameH + 12 + lineH + inset - 4;
  const px = v.x + (safe.left + W - safe.right) / 2 + 90;
  const py = v.y + H - safe.bottom - ph / 2 - 6;
  // 说话的人站在对话框左边，整个人露出来（以前站在纸边上，右半边被纸挡住了一截：Fumi 2026-12-20）。
  // 对话框左边至少留出 200（见上面 pw、px 的算法），三张图 1.05 倍最宽约 170（奶奶 162 宽），放得下。换人时按新图的宽度重新靠到纸边
  const speaker = scene.add.image(0, py + ph / 2 - 10, portraitOf(lines[0].who, day)).setOrigin(0.5, 1).setScale(1.05).setDepth(MODAL + 1);
  const standY = speaker.y;
  const placeSpeaker = () => speaker.setX(px - pw / 2 - speaker.displayWidth / 2 - 12);
  placeSpeaker();
  let shownWho = lines[0].who;
  const box = scene.add.container(px, py).setDepth(MODAL + 2);
  box.add(paper(scene, pw, ph));
  const nameTop = -ph / 2 + inset + 10;
  const name = text(scene, -pw / 2 + inset + 30, nameTop, '', 18, { bold: true, color: COLOR.cream }).setOrigin(0, 0);
  const nameBg = scene.add.rectangle(0, 0, 10, 10, COLOR.redN).setOrigin(0, 0);
  const line = text(scene, -pw / 2 + inset + 30, nameTop + nameH + 8, '', 20, { align: 'left', lineSpacing: 10 }).setOrigin(0, 0);
  const more = text(scene, pw / 2 - inset - 20, nameTop + nameH / 2 - 4, '点一下继续 ▶', 15, { color: COLOR.dim }).setOrigin(1, 0.5);
  box.add([nameBg, name, line, more]);
  scene.tweens.add({ targets: more, alpha: 0.35, duration: 700, yoyo: true, repeat: -1 });
  popIn(scene, box);

  let i = -1;
  let typing: Phaser.Time.TimerEvent | undefined;
  const show = () => {
    const l = lines[i];
    name.setText(l.who);
    nameBg.setPosition(name.x - 14, name.y - 4).setSize(name.width + 28, name.height + 8);
    const full = fulls[i];
    // 换了人：换图，从淡到清楚、轻轻往上一跳；还是同一个人：只跳一下
    scene.tweens.killTweensOf(speaker);
    speaker.setY(standY).setAlpha(1);
    if (l.who !== shownWho) {
      shownWho = l.who;
      speaker.setTexture(portraitOf(l.who, day));
      placeSpeaker();
      scene.tweens.add({ targets: speaker, alpha: { from: 0.3, to: 1 }, duration: 200 });
    }
    scene.tweens.add({ targets: speaker, y: standY - 10, duration: 140, yoyo: true });
    // 一个字一个字地出来（点一下直接显示整句）
    let n = 0;
    line.setText('');
    typing?.remove();
    typing = scene.time.addEvent({
      delay: 45,
      repeat: full.length - 1,
      callback: () => {
        n++;
        line.setText(full.slice(0, n));
      },
    });
    line.setData('full', full);
  };
  const next = () => {
    const full = line.getData('full') as string | undefined;
    if (full && line.text !== full) {
      typing?.remove();
      line.setText(full);
      return;
    }
    i++;
    // 翻到下一句：轻轻一声木块（'tap' 现在是拿茶杯的瓷杯「叮」，放在对话里不像）
    services.audio.playSfx('button');
    if (i >= lines.length) {
      typing?.remove();
      shade.destroy();
      box.destroy();
      speaker.destroy();
      onDone();
      return;
    }
    show();
  };
  // 来电、系统手势打断了手指（touchcancel），Phaser 照样发 pointerup：这种不算点了一下，不翻句（v0.5.0）
  const tapNext = (p: Phaser.Input.Pointer) => {
    if (!p.wasCanceled) next();
  };
  shade.on('pointerup', tapNext);
  box.setSize(pw, ph).setInteractive().on('pointerup', tapNext);
  next();
}

// ---------------- 今天的目标 ----------------

/** label：第几天（不写是「第 N 天」；第二章写章内的第几天，不写内部编号） */
export function openPanel(scene: Phaser.Scene, plan: DayPlan, subtitle: string, onOpen: () => void, label = `第 ${plan.day} 天`): void {
  const v = viewRect(scene);
  const W = v.w;
  const H = v.h;
  const canvas = scene.game.canvas;
  const shade = blocker(scene, 0.35).setDepth(MODAL);
  const pw = 900;
  const ph = 620;
  const box = scene.add.container(v.x + W / 2, v.y + H / 2).setDepth(MODAL + 1);
  box.add(paper(scene, pw, ph));
  const inset = paperInset();
  box.add(text(scene, 0, -ph / 2 + inset + 14, `${label} · ${subtitle}`, 24, { bold: true }).setOrigin(0.5, 0));
  box.add(text(scene, 0, -ph / 2 + inset + 90, '今天的目标', 18, { color: COLOR.dim }).setOrigin(0.5, 0));
  plan.targets.forEach((target, i) => {
    const cx = (i - 1) * 250;
    for (let k = 0; k <= i; k++) {
      box.add(scene.add.image(cx + (k - i / 2) * 60, -60, 'star_full').setDisplaySize(56, 53));
    }
    box.add(text(scene, cx, -24, `${target} 文`, 22, { bold: true }).setOrigin(0.5, 0));
  });
  const relaxed = services.save.settings.relaxed;
  box.add(
    text(scene, 0, 70, relaxed ? '轻松模式：开 ✓　客人不会生气走掉' : '普通模式：客人等太久会走', 18, { color: COLOR.dim }).setOrigin(0.5, 0),
  );
  const bh = unitsForPt(56, canvas);
  const go = button(scene, 0, ph / 2 - bh / 2 - inset - 10, {
    kind: 'wood', label: '开门营业', w: bh * 3.2, h: bh, pt: 22,
    onTap: () => {
      shade.destroy();
      box.destroy();
      onOpen();
    },
  });
  box.add(go);
  popIn(scene, box);
}

// ---------------- 提示纸条（屏幕上方正中，几秒后自己消失） ----------------

export class Toast {
  private readonly scene: Phaser.Scene;
  private box?: Phaser.GameObjects.Container;
  private timer?: Phaser.Time.TimerEvent;
  /** 第几条（show 返回它；hideIf 只收起还在显示的那一条，不误收后来的） */
  private seq = 0;

  /**
   * band：提示条能用的左右范围（营业画面里在左上角纸牌和「还有 N 位客人」之间，不挡住它们）。
   */
  constructor(scene: Phaser.Scene, private readonly band?: () => { left: number; right: number }) {
    this.scene = scene;
  }

  /** ms 为 0：一直显示，直到下一句或 hide()。返回这一条的编号（给 hideIf 用） */
  show(msg: string, ms = 3200): number {
    const scene = this.scene;
    this.hide(true);
    const id = ++this.seq;
    const safe = safeAreaInGame(scene.game.canvas);
    const v = viewRect(scene);
    const W = v.w;
    const band = this.band?.() ?? { left: v.x + safe.left + 380, right: v.x + W - safe.right - 380 };
    // 纸条用细一点的边（矮一点，别挡住客人的气泡）；字排在红线里面
    const cap = 0.55;
    const inset = paperInset(cap);
    const maxW = Math.min(band.right - band.left - 2 * inset - 40, 1000);
    const t = text(scene, 0, 0, msg, 19, { bold: true }).setOrigin(0.5);
    // 一行放不下：先把字缩一点（最小 0.85）；还放不下才分两行
    if (t.width > maxW) t.setScale(Math.max(0.85, maxW / t.width));
    if (t.displayWidth > maxW) {
      t.setScale(1).setText(breakLines(msg, 2));
      if (t.width > maxW) t.setScale(Math.max(0.8, maxW / t.width));
    }
    const w = Math.max(Math.min(420, maxW + 2 * inset + 40), t.displayWidth + 2 * inset + 40);
    const h = t.displayHeight + 2 * inset + 4;
    const box = scene.add.container((band.left + band.right) / 2, v.y + safe.top + h / 2).setDepth(80);
    box.add([paper(scene, w, h, cap), t]);
    box.setAlpha(0).setY(box.y - 20);
    scene.tweens.add({ targets: box, alpha: 1, y: box.y + 20, duration: 220, ease: 'Quad.out' });
    this.box = box;
    if (ms > 0) this.timer = scene.time.delayedCall(ms, () => this.hide());
    return id;
  }

  /** 第 id 条还在显示（没被后来的换掉）才收起 */
  hideIf(id: number): void {
    if (this.box && this.seq === id) this.hide();
  }

  hide(now = false): void {
    this.timer?.remove();
    this.timer = undefined;
    const box = this.box;
    this.box = undefined;
    if (!box) return;
    if (now) {
      box.destroy();
      return;
    }
    this.scene.tweens.add({ targets: box, alpha: 0, duration: 200, onComplete: () => box.destroy() });
  }
}

// ---------------- 指路的小手 ----------------

export class Pointer {
  private readonly hand: Phaser.GameObjects.Image;
  private tween?: Phaser.Tweens.Tween;
  private readonly scene: Phaser.Scene;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
    this.hand = scene.add.image(0, 0, 'hand').setOrigin(0.5, 1).setDepth(85).setVisible(false).setScale(1.35);
  }

  /**
   * 小手指着 (x, y)，一下一下地点。默认从上往下指（指尖在这一点上方一点）；
   * up 为 true 时倒过来从下往上指（指屏幕最上面的按钮时用，免得手把按钮盖住）
   */
  point(x: number, y: number, up = false): void {
    this.tween?.stop();
    const d = up ? 1 : -1;
    this.hand.setVisible(true).setFlipY(up).setOrigin(0.5, up ? 0 : 1).setPosition(x, y + d * 6).setAlpha(1);
    this.tween = this.scene.tweens.add({ targets: this.hand, y: y + d * 30, duration: 480, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
  }

  hide(): void {
    this.tween?.stop();
    this.hand.setVisible(false);
  }
}

// ---------------- 教学的说明（一句话 + 「好的」） ----------------

export function noteDialog(scene: Phaser.Scene, msg: string, onOk: () => void, okLabel = '好的'): void {
  const v = viewRect(scene);
  const W = v.w;
  const H = v.h;
  const canvas = scene.game.canvas;
  const safe = safeAreaInGame(canvas);
  const shade = blocker(scene, 0.15).setDepth(MODAL);
  const t = text(scene, 0, 0, breakLines(msg, msg.length > 20 ? 2 : 1), 20, { lineSpacing: 10 }).setOrigin(0.5);
  const bh = unitsForPt(52, canvas);
  const inset = paperInset();
  const pw = Math.max(640, t.width + 2 * inset + 80);
  const ph = inset + 10 + t.height + 24 + bh + inset + 6;
  const box = scene.add.container(v.x + (safe.left + W - safe.right) / 2, v.y + H * 0.36).setDepth(MODAL + 1);
  t.setY(-ph / 2 + inset + 10 + t.height / 2);
  const ok = button(scene, 0, ph / 2 - bh / 2 - inset - 6, {
    kind: 'wood', label: okLabel, w: bh * 3, h: bh, pt: 20,
    onTap: () => {
      shade.destroy();
      box.destroy();
      onOk();
    },
  });
  box.add([paper(scene, pw, ph), t, ok]);
  popIn(scene, box);
}

// ---------------- 打烊结算 ----------------

export interface ResultsOpts {
  result: DayResult;
  onAgain: () => void;
  onHome: () => void;
  /** 拿到星星、后面还有下一天时才有：「下一天」按钮（这一章最后一天是「看结尾」） */
  onNext?: () => void;
  /** 「下一天」按钮上面写的一行（下一天叫什么，或者「接下来：第一章的结尾」） */
  nextTitle?: string;
  /** 按钮上写什么（不写是「下一天 ▶」） */
  nextLabel?: string;
  /** 小费里有多少是装修多给的（「店面雅致」，docs/rules.md 第 10 节）；0 或不写就不显示 */
  decorTips?: number;
  /** 「回到地图」按钮上写什么（试玩版没有地图，写「回到试玩页」） */
  homeLabel?: string;
  /** 没有「下一天」、拿到星星时，星星下面写的一行（不写是「明天的故事还在准备中」） */
  endNote?: string;
  /** 右边星星下面再写一行（比如「小铺里有 2 样东西买得起了」） */
  shopNote?: string;
}

export function resultsPanel(scene: Phaser.Scene, o: ResultsOpts): void {
  const v = viewRect(scene);
  const W = v.w;
  const H = v.h;
  const canvas = scene.game.canvas;
  const safe = safeAreaInGame(canvas);
  const r = o.result;
  const audio = services.audio;
  blocker(scene, 0.45).setDepth(MODAL);
  const pw = Math.min(W - safe.left - safe.right - 40, 1240);
  const ph = Math.min(H - safe.top - safe.bottom - 10, 760);
  const box = scene.add.container(v.x + (safe.left + W - safe.right) / 2, v.y + (safe.top + H - safe.bottom) / 2).setDepth(MODAL + 1);
  box.add(paper(scene, pw, ph));
  box.setSize(pw, ph).setInteractive();
  const good = r.stars > 0;
  const inset = paperInset();
  box.add(text(scene, 0, -ph / 2 + inset + 8, good ? '打烊啦！今天辛苦了' : '差一点点！', 26, { bold: true }).setOrigin(0.5, 0));

  // 左边：账单
  const lx = -pw / 4 + 10;
  const rows: [string, number][] = [
    ['茶钱', r.income],
    ['小费', r.tips],
    ['连击奖励', r.comboBonus],
  ];
  // 有船的一天多一行（docs/rules.md 12.4：赏钱单独记，船上东西的价钱算在茶钱里）
  if (r.boats) rows.push(['船家赏钱', r.boats.reward]);
  // 账单从标题下面空一行开始
  let y = -ph / 2 + inset + 112;
  for (const [label, value] of rows) {
    box.add(text(scene, lx - 170, y, label, 20).setOrigin(0, 0.5));
    box.add(text(scene, lx + 170, y, `${value} 文`, 20, { bold: true }).setOrigin(1, 0.5));
    y += 58;
  }
  const line = scene.add.rectangle(lx, y - 22, 360, 4, COLOR.inkN, 0.6);
  box.add(line);
  y += 12;
  box.add(text(scene, lx - 170, y, '合计', 22, { bold: true }).setOrigin(0, 0.5));
  const totalText = text(scene, lx + 170, y, '0 文', 24, { bold: true, color: COLOR.red }).setOrigin(1, 0.5);
  box.add(totalText);
  y += 60;
  box.add(text(scene, lx, y, `招待了 ${r.servedCount} 位客人　最多连击 ${r.bestCombo} 位`, 16, { color: COLOR.dim }).setOrigin(0.5, 0.5));
  if (r.boats && r.boats.trips > 0) {
    y += 40;
    box.add(text(scene, lx, y, `来了 ${r.boats.trips} 趟船，装满了 ${r.boats.full} 趟`, 16, { color: COLOR.dim }).setOrigin(0.5, 0.5));
  }
  if (o.decorTips && o.decorTips > 0) {
    y += 40;
    box.add(text(scene, lx, y, `店面雅致：客人多给了 ${o.decorTips} 文小费`, 16, { color: COLOR.dim }).setOrigin(0.5, 0.5));
  }

  // 右边：三颗星，一颗一颗亮
  const rx = pw / 4 - 10;
  const starY = -ph / 2 + 200;
  const stars: Phaser.GameObjects.Image[] = [];
  for (let i = 0; i < 3; i++) {
    const s = scene.add.image(rx + (i - 1) * 130, starY - (i === 1 ? 24 : 0), 'star_empty').setDisplaySize(110, 104);
    stars.push(s);
    box.add(s);
  }
  const verdict = text(scene, rx, starY + 110, '', 22, { bold: true }).setOrigin(0.5, 0);
  box.add(verdict);
  box.add(
    text(scene, rx, starY + 170, o.onNext ? (o.nextTitle ?? '') : good ? (o.endNote ?? '明天的故事还在准备中') : '多试几次就熟练啦', 16, { color: COLOR.dim }).setOrigin(0.5, 0),
  );
  if (o.shopNote) box.add(text(scene, rx, starY + 220, o.shopNote, 16, { bold: true, color: COLOR.red }).setOrigin(0.5, 0));

  // 下面：按钮。能去下一天时三个（下一天是木牌，最显眼），不然两个
  const bh = unitsForPt(56, canvas);
  const by = ph / 2 - bh / 2 - inset - 8;
  if (o.onNext) {
    // 按钮之间隔 40，两边离纸边的红框还留一点（不压在红框上）
    const gap = 40;
    const bw = Math.min(bh * 3.3, (pw - 2 * inset - 2 * gap - 24) / 3);
    const home = button(scene, -(bw + gap), by, { kind: 'paper', label: o.homeLabel ?? '回到地图', w: bw, h: bh, pt: 20, onTap: o.onHome });
    const again = button(scene, 0, by, { kind: 'paper', label: good ? '再玩一次' : '再试一次', w: bw, h: bh, pt: 20, onTap: o.onAgain });
    const next = button(scene, bw + gap, by, { kind: 'wood', label: o.nextLabel ?? '下一天 ▶', w: bw, h: bh, pt: 20, onTap: o.onNext });
    box.add([home, again, next]);
  } else {
    const again = button(scene, -pw / 4 + 10, by, {
      kind: 'wood', label: good ? '再玩一次' : '再试一次', w: bh * 3.3, h: bh, pt: 20, onTap: o.onAgain,
    });
    const home = button(scene, pw / 4 - 10, by, {
      kind: 'paper', label: o.homeLabel ?? '回到地图', w: bh * 3.3, h: bh, pt: 20, onTap: o.onHome,
    });
    box.add([again, home]);
  }
  popIn(scene, box);

  // 合计的数字滚上去，金币哗啦啦
  scene.tweens.addCounter({
    from: 0,
    to: r.total,
    duration: 900,
    delay: 300,
    ease: 'Quad.out',
    onUpdate: (tw) => totalText.setText(`${Math.round(tw.getValue() ?? 0)} 文`),
    onComplete: () => {
      totalText.setText(`${r.total} 文`);
      audio.playSfx('coin');
    },
  });
  for (let i = 0; i < 10; i++) {
    scene.time.delayedCall(320 + i * 70, () => {
      const c = scene.add.image(box.x + lx + Phaser.Math.Between(-150, 150), box.y - ph / 2, 'coin').setDepth(MODAL + 2).setScale(0.8);
      scene.tweens.add({
        targets: c,
        y: box.y + y - 70,
        alpha: { from: 1, to: 0 },
        angle: Phaser.Math.Between(-180, 180),
        duration: 700,
        ease: 'Quad.in',
        onComplete: () => c.destroy(),
      });
    });
  }
  for (let i = 0; i < r.stars; i++) {
    scene.time.delayedCall(1300 + i * 450, () => {
      const s = stars[i];
      s.setTexture('star_full').setDisplaySize(110, 104);
      const sx = s.scaleX;
      const sy = s.scaleY;
      s.setScale(sx * 0.2, sy * 0.2);
      scene.tweens.add({ targets: s, scaleX: sx, scaleY: sy, duration: 380, ease: 'Back.out' });
      audio.playSfx('star', { rate: 1 + i * 0.12 });
      petals(scene, box.x + s.x, box.y + s.y, 8);
    });
  }
  scene.time.delayedCall(1300 + Math.max(1, r.stars) * 450, () => {
    verdict.setText(r.stars === 3 ? '三颗星！太厉害了！' : r.stars === 2 ? '两颗星，真不错！' : r.stars === 1 ? '一颗星，开张大吉！' : '再试一次吧');
    audio.playSfx(r.stars === 3 ? 'jingleThree' : r.stars > 0 ? 'jingleClear' : 'close');
  });
}

/** 花瓣和亮点从一点散开 */
export function petals(scene: Phaser.Scene, x: number, y: number, n: number): void {
  for (let i = 0; i < n; i++) {
    const tex = i % 3 === 0 ? 'sparkle' : 'petal';
    const a = (Math.PI * 2 * i) / n + Math.random() * 0.5;
    const d = 70 + Math.random() * 60;
    const img = scene.add.image(x, y, tex).setDepth(MODAL + 3).setScale(0.6).setAngle(Math.random() * 360);
    scene.tweens.add({
      targets: img,
      x: x + Math.cos(a) * d,
      y: y + Math.sin(a) * d + 30,
      angle: '+=120',
      alpha: { from: 1, to: 0 },
      scale: 0.9,
      duration: 800 + Math.random() * 300,
      ease: 'Quad.out',
      onComplete: () => img.destroy(),
    });
  }
}
