// 茶点图鉴（docs/rules.md 第 11 节）：左边 3×2 六格（第二章四样，2×2；还没开的画成剪影、写「第 N 天」），右边是点中的那一页：
// 大图、名字、一两句介绍。新开的、还没看过的那一格右上角有「新」，点开看过就记下（seen 里的 dex-<编号>）。
import Phaser from 'phaser';
import { dayNo } from '../../data/chapters';
import { DEX, type DexEntry } from '../../data/dex';
import { dexOpen } from '../../game/progress';
import { hasSeen, rememberSeen, services } from '../../game/services';
import { safeAreaInGame, unitsForPt } from '../../ui/layout';
import { newBadge, openModal } from '../../ui/modal';
import { COLOR, breakLines, button, fitText, paperInset, text, viewRect } from '../../ui/widgets';

export interface DexPanel {
  close(): void;
  isOpen(): boolean;
  /** 现在看的是哪一页（转屏重排以后接着看这一页） */
  current(): string | null;
}

const TILE_FILL = 0xf3e2c0;
const LINE = 0x4a2e1c;

/** 这一页开了没有 */
export function dexEntryOpen(e: DexEntry): boolean {
  return dexOpen(services.save.days, e.day);
}

/** 开了、还没看过的页有几页（地图上「图鉴」按钮的「新」字） */
export function dexNewCount(list: readonly DexEntry[] = DEX): number {
  return list.filter((e) => dexEntryOpen(e) && !hasSeen(`dex-${e.id}`)).length;
}

/** 一张图放进 maxW×maxH 的框里（中心 0,0）；dark：还没开，画成剪影；big：右边那一张，有另出的大图（dex_<编号>）就用大图 */
function dexImage(scene: Phaser.Scene, e: DexEntry, maxW: number, maxH: number, dark: boolean, big = false): Phaser.GameObjects.Image {
  const key = big && scene.textures.exists(`dex_${e.id}`) ? `dex_${e.id}` : e.texture;
  const img = scene.add.image(0, 0, key);
  img.setScale(Math.min(maxW / img.width, maxH / img.height));
  if (dark) img.setTintFill(0x5a4330).setAlpha(0.5);
  return img;
}

/** list：这本图鉴里有哪几页（一章一本） */
export function openDex(scene: Phaser.Scene, onChange: () => void, startId: string | null = null, sound = true, list: readonly DexEntry[] = DEX): DexPanel {
  const canvas = scene.game.canvas;
  const v = viewRect(scene);
  const safe = safeAreaInGame(canvas);
  const pw = Math.min(v.w - safe.left - safe.right - 30, 1600);
  const ph = Math.min(v.h - safe.top - safe.bottom - 10, 800);
  const modal = openModal(scene, pw, ph, { sound });
  const panel = modal.panel;
  const inset = paperInset();
  const bh = unitsForPt(48, canvas);

  // 第一行：左边「茶点图鉴」和收集了几样，右边「关上」
  const rowY = -ph / 2 + inset + bh / 2 + 4;
  const title = text(scene, -pw / 2 + inset + 24, rowY, '茶点图鉴', 26, { bold: true }).setOrigin(0, 0.5);
  const opened = list.filter(dexEntryOpen).length;
  const count = text(scene, title.x + title.width + 30, rowY, `收集了 ${opened} / ${list.length} 样`, 18, { color: COLOR.dim }).setOrigin(0, 0.5);
  const closeBtn = button(scene, pw / 2 - inset - 24 - bh * 1.1, rowY, {
    kind: 'paper', label: '关上', w: bh * 2.2, h: bh, pt: 18, onTap: () => modal.close(),
  });
  panel.add([title, count, closeBtn]);

  // 左边：3 列 × 2 行；只有四样的摆成 2 × 2（三列的话第二行孤零零一格）
  const top = rowY + bh / 2 + 24;
  const bottom = ph / 2 - inset - 10;
  const cols = list.length <= 4 ? 2 : 3;
  const rows = Math.ceil(list.length / cols);
  const gap = 18;
  const tile = Math.min(230, (bottom - top - gap * (rows - 1)) / rows, (pw * 0.5 - inset - gap * (cols - 1)) / cols);
  const gridW = tile * cols + gap * (cols - 1);
  const gridLeft = -pw / 2 + inset + 24;

  // 右边：详细的一页
  const detailLeft = gridLeft + gridW + 50;
  const detailW = pw / 2 - inset - 24 - detailLeft;
  const detailCx = detailLeft + detailW / 2;
  // 大图最宽多少：两列的时候右边宽出一格，图不跟着变大（另出的大图最宽 500，tools/ch2_art.py 的 DEX_BOX，再放大就糊了）
  const imgMaxW = Math.min(detailW * 0.8, cols === 2 ? 500 : Infinity);
  let detail: Phaser.GameObjects.Container | null = null;
  let current: string | null = null;
  const tiles = new Map<string, { frame: Phaser.GameObjects.Graphics; badge?: Phaser.GameObjects.Container }>();

  const drawFrame = (g: Phaser.GameObjects.Graphics, on: boolean) => {
    g.clear();
    g.fillStyle(TILE_FILL, 1).fillRoundedRect(-tile / 2, -tile / 2, tile, tile, 16);
    // 点中的那一格：粗的朱红框（形状上也看得出来，不只靠颜色）
    if (on) g.lineStyle(8, COLOR.redN, 0.9).strokeRoundedRect(-tile / 2, -tile / 2, tile, tile, 16);
    else g.lineStyle(3, LINE, 0.3).strokeRoundedRect(-tile / 2, -tile / 2, tile, tile, 16);
  };

  const show = (e: DexEntry) => {
    current = e.id;
    for (const [id, t] of tiles) drawFrame(t.frame, id === e.id);
    // 看过了：「新」收起来
    if (!hasSeen(`dex-${e.id}`)) {
      rememberSeen(`dex-${e.id}`);
      tiles.get(e.id)?.badge?.destroy();
      onChange();
    }
    detail?.destroy();
    detail = scene.add.container(detailCx, 0);
    panel.add(detail);
    // 先排文字（名字、第几天、两句介绍），量出要多高；剩下的高度才给大图（图最多 250、最少 90）。
    // 字不缩小：屏幕再矮也是图让位（2026-12-21 浏览器里看到第二句被挤成了很小的字）
    const name = text(scene, 0, 0, e.name, 28, { bold: true }).setOrigin(0.5, 0);
    const day = text(scene, 0, 0, `第 ${dayNo(e.day)} 天的菜单上有它`, 16, { color: COLOR.dim }).setOrigin(0.5, 0);
    // 介绍：一句一段，按宽度断行（18pt 每个字约 36 单位宽）
    const perLine = Math.max(6, Math.floor(detailW / 36));
    const paras = e.lines.map((line) => text(scene, 0, 0, breakLines(line, Math.ceil(line.length / perLine)), 18, { lineSpacing: 8 }).setOrigin(0.5, 0));
    const GAP_IMG = 12, GAP_NAME = 2, GAP_DAY = 12, GAP_PARA = 8;
    const textH = name.height + GAP_NAME + day.height + GAP_DAY + paras.reduce((s, t) => s + t.height + GAP_PARA, 0) - GAP_PARA;
    const imgH = Math.max(90, Math.min(250, bottom - top - textH - GAP_IMG));
    const img = dexImage(scene, e, imgMaxW, imgH, false, true);
    let y = top;
    img.setY(y + imgH / 2);
    y += imgH + GAP_IMG;
    name.setY(y);
    y += name.height + GAP_NAME;
    day.setY(y);
    y += day.height + GAP_DAY;
    detail.add([img, name, day]);
    for (const t of paras) {
      t.setY(y);
      fitText(t, detailW, Math.max(1, bottom - y)); // 只有极端的矮屏才会用到
      detail.add(t);
      y += t.displayHeight + GAP_PARA;
    }
  };

  list.forEach((e, i) => {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const x = gridLeft + tile / 2 + col * (tile + gap);
    const y = top + tile / 2 + row * (tile + gap);
    const open = dexEntryOpen(e);
    const c = scene.add.container(x, y);
    const frame = scene.add.graphics();
    drawFrame(frame, false);
    const img = dexImage(scene, e, tile * 0.72, tile * 0.55, !open);
    img.setY(-tile * 0.1);
    const label = text(scene, 0, tile / 2 - 10, open ? e.name : `第 ${dayNo(e.day)} 天`, 16, { bold: open, color: open ? COLOR.ink : COLOR.dim }).setOrigin(0.5, 1);
    fitText(label, tile - 16, 50);
    c.add([frame, img, label]);
    let badge: Phaser.GameObjects.Container | undefined;
    if (open && !hasSeen(`dex-${e.id}`)) {
      badge = newBadge(scene, tile / 2 - 14, -tile / 2 + 14);
      c.add(badge);
    }
    if (!open) c.add(text(scene, 0, -tile * 0.1, '？', 34, { bold: true, color: COLOR.cream, stroke: COLOR.dim, strokePx: 6 }).setOrigin(0.5));
    tiles.set(e.id, { frame, badge });
    c.setSize(tile, tile).setInteractive({ useHandCursor: open });
    c.on('pointerup', (p: Phaser.Input.Pointer) => {
      // 被来电、系统手势打断的触摸不算点了一下（v0.5.0）
      if (p.wasCanceled || !modal.isOpen()) return;
      if (!open) {
        // 还没开：轻轻摇一下
        scene.tweens.add({ targets: c, angle: { from: -4, to: 0 }, duration: 260, ease: 'Back.out' });
        return;
      }
      if (current === e.id) return;
      services.audio.playSfx('tap');
      show(e);
    });
    panel.add(c);
  });

  // 一开始看哪一页：指定的 → 新开的第一页 → 开了的第一页
  const first =
    list.find((e) => e.id === startId && dexEntryOpen(e)) ??
    list.find((e) => dexEntryOpen(e) && !hasSeen(`dex-${e.id}`)) ??
    list.find(dexEntryOpen);
  if (first) show(first);
  else {
    detail = scene.add.container(detailCx, 0);
    detail.add(text(scene, 0, (top + bottom) / 2, '打烊结算过一次，\n那一天的茶点就记进来', 18, { color: COLOR.dim, lineSpacing: 8 }).setOrigin(0.5));
    panel.add(detail);
  }
  return { close: () => modal.close(), isOpen: modal.isOpen, current: () => current };
}
