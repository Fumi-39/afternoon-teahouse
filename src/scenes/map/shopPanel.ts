// 小铺（docs/rules.md 第 10 节）：两页，「升级」和「装修」。每样东西一张卡片：图、名字、一句说明、价钱，
// 下面是「买下」（钱不够写「还差 N 文」，还没上架写「过了第 N 天上架」）；买过的升级写「✓ 已经用上了」，
// 买过的装修可以「收起来」「摆出来」。买东西当场扣钱、存档。
// 茶亭的小铺（第 12.11 节）多一页「老四样」，三页最下面都有一行「……留在老店，陪着外婆」；「阿舟看火」买过以后也能开能关。
import Phaser from 'phaser';
import { dayNo } from '../../data/chapters';
import { CARRIED, OLD_SHOP_NOTE, PAVILION_SHOP_WORDS as WORDS, SHOP2_INTRO } from '../../data/ch2/shop';
import { DECOR_TIP, type ShopItem, type ShopKind } from '../../data/shop';
import { shopList, shopStatus } from '../../game/shop';
import { hasSeen, rememberSeen, services, shopBuy, shopSetOn } from '../../game/services';
import { fontPx, unitsForPt } from '../../ui/layout';
import { openModal, newBadge } from '../../ui/modal';
import { COLOR, blocker, breakLines, button, fitText, paperInset, text, viewRect } from '../../ui/widgets';
import { safeAreaInGame } from '../../ui/layout';
import { noteDialog, petals } from '../day/panels';
import { STEAMER_STACK_PX } from '../day/CounterView';

/** 哪一页。carried：茶亭才有的「老四样」，从老店带过去的 */
export type ShopTab = ShopKind | 'carried';

const TAB_LABEL: Record<ShopTab, string> = { upgrade: '升级', decor: '装修', carried: '老四样' };

/** 有哪几页，照这个次序排 */
function shopTabs(pavilion: boolean): ShopTab[] {
  return pavilion ? ['upgrade', 'decor', 'carried'] : ['upgrade', 'decor'];
}

/** 这一页上有哪几样。老四样本来也是升级，在茶亭里单独一页：和新的四样一排八张的话，窄屏上名字都要缩小 */
function itemsOn(tab: ShopTab, pavilion: boolean): ShopItem[] {
  return shopList(pavilion).filter((it) => (pavilion && CARRIED.includes(it.id) ? 'carried' : it.kind) === tab);
}

export interface ShopPanel {
  close(): void;
  isOpen(): boolean;
  /** 现在在哪一页（转屏重排以后接着开这一页） */
  tab(): ShopTab;
}

/** 卡片底色（比纸深一点的米色）和边 */
const CARD_FILL = 0xf3e2c0;
const CARD_LINE = 0x4a2e1c;

/** 两种颜色按比例调：a 占 t，b 占 1 − t（逐个通道四舍五入） */
export function mixColor(a: number, b: number, t: number): number {
  const ch = (shift: number) => Math.round(((a >> shift) & 0xff) * t + ((b >> shift) & 0xff) * (1 - t));
  return (ch(16) << 16) | (ch(8) << 8) | ch(0);
}

/** 阿舟看火：整个人放进框里脸就太小了，只画膝盖以上（扇子要露全），站在一扇小窗里，窗框正好接住裁掉的地方 */
function azhouIcon(scene: Phaser.Scene, key: string, h: number): Phaser.GameObjects.GameObject[] {
  const img = scene.add.image(0, 0, key);
  const shown = Math.round(img.height * 0.76);
  const k = (h - 6) / shown;
  img.setOrigin(0.5, 0).setCrop(0, 0, img.width, shown).setScale(k).setY(h / 2 - shown * k);
  const w = Math.max(h * 1.3, img.displayWidth + 20);
  const back = scene.add.graphics();
  back.fillStyle(CARD_LINE, 0.12).fillRoundedRect(-w / 2, -h / 2, w, h, 12);
  const frame = scene.add.graphics();
  frame.lineStyle(3, CARD_LINE, 0.5).strokeRoundedRect(-w / 2, -h / 2, w, h, 12);
  return [back, img, frame];
}

/**
 * 蓝花布帘：整条又长又扁，缩进框里看不清花。只要三片：左头两片接上右头一片，在两片布中间的缝上接，两头的木杆都是完整的。
 * 檐帘的图一共七片（tools/ch2_art.py 的 one_more 接成这么多），两头各露一点木杆
 */
function curtainIcon(scene: Phaser.Scene, key: string, maxW: number, maxH: number): Phaser.GameObjects.GameObject[] {
  const left = scene.add.image(0, 0, key);
  const right = scene.add.image(0, 0, key);
  const { width: w, height: h } = left;
  const end = w * 0.0105;
  /** 从左往右第 i 片后面的缝 */
  const slit = (i: number) => Math.round(end + ((w - 2 * end) * i) / 7);
  const from = slit(6);
  const whole = slit(2) + w - from;
  const k = Math.min(maxW / whole, maxH / h);
  left.setOrigin(0, 0.5).setCrop(0, 0, slit(2), h).setScale(k).setX((-whole / 2) * k);
  right.setOrigin(0, 0.5).setCrop(from, 0, w - from, h).setScale(k).setX((slit(2) - from - whole / 2) * k);
  return [left, right];
}

/** 一串风灯：一条垂下来的绳子上挂三盏，中间那盏低一点 */
function lampsIcon(scene: Phaser.Scene, key: string, maxW: number, maxH: number): Phaser.GameObjects.GameObject[] {
  const lamps = [-1, 0, 1].map(() => scene.add.image(0, 0, key).setOrigin(0.5, 0));
  const { width: w, height: h } = lamps[0];
  const sag = maxH * 0.16;
  const k = Math.min((maxH - sag) / h, maxW / 3.6 / w);
  const half = Math.min(maxW / 2, w * k * 2.1);
  const top = -(sag + h * k) / 2;
  const ropeY = (x: number) => top + sag * (1 - (x / half) ** 2);
  const rope = scene.add.graphics();
  rope.lineStyle(4, CARD_LINE, 1).beginPath().moveTo(-half, top);
  for (let i = 1; i <= 24; i++) rope.lineTo((i / 12 - 1) * half, ropeY((i / 12 - 1) * half));
  rope.strokePath();
  lamps.forEach((lamp, i) => {
    const x = (i - 1) * half * 0.66;
    lamp.setScale(k).setPosition(x, ropeY(x) - 2);
  });
  return [rope, ...lamps];
}

/**
 * 一样东西的图，放进 maxW×maxH 的框里（中心在 0,0）。旺火、双层蒸笼没有单独的图，用柜台上的泥炉、蒸笼拼。
 * dark：还没上架，画成剪影
 */
export function shopIcon(scene: Phaser.Scene, item: ShopItem, maxW: number, maxH: number, dark = false): Phaser.GameObjects.Container {
  const c = scene.add.container(0, 0);
  const fit = (img: Phaser.GameObjects.Image, w = maxW, h = maxH) => img.setScale(Math.min(w / img.width, h / img.height));
  if (item.id === 'fire' && scene.textures.exists('stove')) {
    const stove = fit(scene.add.image(0, 0, 'stove'));
    // 炉门（泥炉图从底边往上 30% 的地方）里烧得旺：一团亮光，炉门上沿冒出几舌火苗（营业画面里也是在炉门画火光）
    const g = scene.add.graphics();
    const s = stove.displayWidth;
    const doorY = stove.displayHeight / 2 - stove.displayHeight * 0.3;
    g.fillStyle(0xffb040, 0.45).fillEllipse(0, doorY, s * 0.42, s * 0.26);
    g.fillStyle(0xffd25a, 0.8).fillEllipse(0, doorY + s * 0.01, s * 0.16, s * 0.1);
    const top = doorY - s * 0.07;
    const flame = (x: number, h: number, w: number, color: number) => {
      g.fillStyle(color, 1);
      g.fillTriangle(x - w / 2, top, x + w / 2, top, x, top - h);
    };
    flame(-s * 0.06, s * 0.12, s * 0.06, 0xe8641c);
    flame(s * 0.06, s * 0.1, s * 0.05, 0xe8641c);
    flame(0, s * 0.16, s * 0.07, 0xf0902a);
    c.add([stove, g]);
  } else if (item.id === 'layers' && scene.textures.exists('steamer_lid') && scene.textures.exists('steamer_xlb')) {
    // 和柜台上叠两笼一样：只有最上面那一笼有盖子，下面那一笼用打开的图（里面被上面那一笼的底挡住），
    // 上面那一笼往上挪一段竹壁的高度（STEAMER_STACK_PX），两笼用同一个缩放，整叠放在框的正中
    const low = scene.add.image(0, 0, 'steamer_xlb');
    const high = scene.add.image(0, 0, 'steamer_lid');
    const k = Math.min(maxW / Math.max(low.width, high.width), maxH / (STEAMER_STACK_PX + high.height));
    low.setScale(k);
    high.setScale(k);
    const bottom = ((STEAMER_STACK_PX + high.height) * k) / 2;
    low.setY(bottom - low.displayHeight / 2);
    high.setY(bottom - STEAMER_STACK_PX * k - high.displayHeight / 2);
    c.add([low, high]);
  } else if (item.id === 'helper' && item.icon && scene.textures.exists(item.icon)) {
    c.add(azhouIcon(scene, item.icon, maxH));
  } else if (item.id === 'curtain' && item.icon && scene.textures.exists(item.icon)) {
    c.add(curtainIcon(scene, item.icon, maxW, maxH));
  } else if (item.id === 'windlamps' && item.icon && scene.textures.exists(item.icon)) {
    c.add(lampsIcon(scene, item.icon, maxW, maxH));
  } else if (item.icon && scene.textures.exists(item.icon)) {
    c.add(fit(scene.add.image(0, 0, item.icon)));
  } else {
    // 图还没画好（开发时）：一个圆框写名字的第一个字
    const g = scene.add.graphics();
    g.lineStyle(4, CARD_LINE, 0.5).strokeCircle(0, 0, Math.min(maxW, maxH) * 0.42);
    c.add([g, text(scene, 0, 0, item.name.slice(0, 1), 28, { bold: true, color: COLOR.dim }).setOrigin(0.5)]);
  }
  if (dark) {
    // 还没上架的剪影：不用半透明，直接填「深棕 55% + 卡片底色 45%」调好的颜色（卡片底是纯色，看起来和半透明一样）。
    // 这样两张图叠起来的图标（两层蒸笼）重叠的地方不会变深（v0.4.4 复查时发现的）
    const shadow = mixColor(0x5a4330, CARD_FILL, 0.55);
    for (const obj of c.list) {
      if (obj instanceof Phaser.GameObjects.Image) obj.setTintFill(shadow);
      else (obj as Phaser.GameObjects.Graphics).setAlpha(0.35);
    }
  }
  return c;
}

/** 一页里有没有买得起的（页签上的「新」） */
function hasBuyable(tab: ShopTab, pavilion: boolean): boolean {
  return itemsOn(tab, pavilion).some((it) => shopStatus(it, services.save).state === 'buyable');
}

/** 点「小铺」先开哪一页：头一个有买得起的（不用自己找页签上的「新」）；都没有就开升级页 */
export function shopStartTab(pavilion = false): ShopTab {
  return shopTabs(pavilion).find((t) => hasBuyable(t, pavilion)) ?? 'upgrade';
}

/** pavilion：开的是茶亭那一套（第二章） */
export function openShop(scene: Phaser.Scene, onChange: () => void, startTab: ShopTab = 'upgrade', sound = true, pavilion = false): ShopPanel {
  const canvas = scene.game.canvas;
  const v = viewRect(scene);
  const safe = safeAreaInGame(canvas);
  const pw = Math.min(v.w - safe.left - safe.right - 30, 1760);
  const ph = Math.min(v.h - safe.top - safe.bottom - 10, 800);
  const modal = openModal(scene, pw, ph, { sound });
  const panel = modal.panel;
  const inset = paperInset();
  const bh = unitsForPt(48, canvas);
  let tab: ShopTab = startTab;

  // ---- 第一行：左边「小铺」和钱包，中间两三个页签，右边「关上」 ----
  const rowY = -ph / 2 + inset + bh / 2 + 4;
  const title = text(scene, -pw / 2 + inset + 24, rowY, '小铺', 26, { bold: true }).setOrigin(0, 0.5);
  const wallet = text(scene, title.x + title.width + 30, rowY, '', 20, { bold: true, color: COLOR.red }).setOrigin(0, 0.5);
  const closeBtn = button(scene, pw / 2 - inset - 24 - bh * 1.1, rowY, {
    kind: 'paper', label: '关上', w: bh * 2.2, h: bh, pt: 18, onTap: () => modal.close(),
  });
  panel.add([title, wallet, closeBtn]);
  // 页签本来放在正中；窄屏（SE）上正中会压住钱包那行字，就挪到钱包后面，还挤就收窄一点（2026-12-21 浏览器里看到的）。
  // 钱包按五位数量宽（第一章打满五天也就两三千文；真攒到六位数以上，就按实际的钱数量）
  const probe = text(scene, 0, 0, `钱包里有 ${Math.max(99999, services.save.wallet)} 文`, 20, { bold: true });
  const walletRight = wallet.x + probe.width;
  probe.destroy();
  const closeLeft = closeBtn.x - bh * 1.1;
  const TAB_GAP = 24;
  const kinds = shopTabs(pavilion);
  const n = kinds.length;
  const gaps = (n - 1) * TAB_GAP;
  let tabW = bh * 2.6;
  let tabsLeft = Math.max(-(n * tabW + gaps) / 2, walletRight + 20);
  const room = closeLeft - 20 - tabsLeft;
  if (n * tabW + gaps > room) tabW = Math.max(bh * 1.8, (room - gaps) / n);
  if (tabsLeft + n * tabW + gaps > closeLeft - 20) tabsLeft = closeLeft - 20 - n * tabW - gaps;
  // iPad 那样窄的屏幕，三个页签会把钱包盖住：不写「小铺」，钱包分两行写在那里
  const narrow = pavilion && tabsLeft < walletRight;
  if (narrow) {
    title.setVisible(false);
    wallet.setX(title.x).setFontSize(fontPx(18, canvas)).setAlign('left').setLineSpacing(-4);
  }
  let tabs: Phaser.GameObjects.Container[] = [];

  // ---- 下面：说明一行 + 一排卡片（换页、买东西以后整排重画） ----
  let body: Phaser.GameObjects.Container | null = null;
  // 买下、收起来、摆出来以后整排重画，新的按钮正好出现在手指底下：习惯性连点两下的话，第二下会把刚买的装修又收起来。
  // 重画以后这一小会儿，卡片上的按钮不接（v0.4.3 复查时发现的）
  let lockedUntil = 0;
  // 刚买过、刚切过页，或者小铺已经在关了（关的那一下还看得见、还点得到）：先不接着买（Astra 审查 D7 第 3 条）
  const locked = () => scene.time.now < lockedUntil || !modal.isOpen();

  const showWallet = () => {
    wallet.setText(`钱包里有${narrow ? '\n' : ' '}${services.save.wallet} 文`);
    if (narrow) fitText(wallet, tabsLeft - wallet.x - 12, bh);
  };

  const drawTabs = () => {
    for (const t of tabs) t.destroy();
    tabs = kinds.map((k, i) => {
      const x = tabsLeft + tabW / 2 + i * (tabW + TAB_GAP);
      const b = button(scene, x, rowY, {
        // 现在这一页用木牌（显眼），别的用纸签
        kind: k === tab ? 'wood' : 'paper', label: TAB_LABEL[k], w: tabW, h: bh, pt: 20,
        onTap: () => {
          if (tab === k) return;
          tab = k;
          drawTabs();
          drawBody();
        },
      });
      const c = scene.add.container(0, 0, [b]);
      if (hasBuyable(k, pavilion)) c.add(newBadge(scene, x + tabW / 2 - 10, rowY - bh / 2 + 6));
      panel.add(c);
      return c;
    });
  };

  const drawBody = () => {
    body?.destroy();
    body = scene.add.container(0, 0);
    panel.add(body);
    const items = itemsOn(tab, pavilion);
    // 茶亭的小铺最下面多一行字：说明上下各收紧一点，高度留给卡片
    const tight = pavilion ? 8 : 0;
    let y = rowY + bh / 2 + 18 - tight;
    const oldDecor = `摆出来的每一件装修，让每位付钱的客人多给 ${DECOR_TIP} 文小费；买过的可以收起来`;
    const notHere = tab === 'carried' && items.some((it) => shopStatus(it, services.save).state === 'locked');
    const note = notHere ? WORDS.oldHow : tab !== 'decor' ? WORDS.upgradeTab : pavilion ? WORDS.decorTab : oldDecor;
    const noteText = text(scene, 0, y, note, 16, { color: COLOR.dim }).setOrigin(0.5, 0);
    fitText(noteText, pw - 2 * inset - 40, 60);
    body.add(noteText);
    y += noteText.displayHeight + 14 - tight;

    const gap = 22;
    const innerW = pw - 2 * inset - 40;
    const cw = Math.min(330, (innerW - gap * (items.length - 1)) / items.length);
    let bottom = ph / 2 - inset - 6;
    if (pavilion) {
      // 三页都放：留声机是升级、宫灯是装修，找它们的人翻到哪一页都看得见
      const stays = text(scene, 0, bottom + 8, OLD_SHOP_NOTE, 16, { color: COLOR.dim }).setOrigin(0.5, 1);
      fitText(stays, innerW, 60);
      body.add(stays);
      bottom = stays.y - stays.displayHeight - 4;
    }
    const ch = bottom - y;
    items.forEach((it, i) => {
      const cx = (i - (items.length - 1) / 2) * (cw + gap);
      body!.add(card(it, cx, y, cw, ch));
    });
  };

  /** 一张卡片：上沿在 top，中心横坐标 cx */
  const card = (it: ShopItem, cx: number, top: number, cw: number, ch: number): Phaser.GameObjects.Container => {
    const c = scene.add.container(cx, top);
    const st = shopStatus(it, services.save);
    const g = scene.add.graphics();
    g.fillStyle(CARD_FILL, 1).fillRoundedRect(-cw / 2, 0, cw, ch, 18);
    // 买过的：边框粗一点（形状上也看得出来，不只靠颜色）
    g.lineStyle(st.state === 'owned' ? 6 : 3, CARD_LINE, st.state === 'owned' ? 0.7 : 0.3).strokeRoundedRect(-cw / 2, 0, cw, ch, 18);
    c.add(g);

    // 下面：价钱 / 状态一行，再一个按钮
    const btnY = ch - 16 - bh / 2;
    const lineY = btnY - bh / 2 - 8;
    const bw = cw - 30;

    const name = text(scene, 0, 0, it.name, 20, { bold: true }).setOrigin(0.5, 0);
    // 说明：按卡片宽度断行（每个字约 32 单位宽）
    const perLine = Math.max(4, Math.floor((cw - 30) / 32));
    const desc = text(scene, 0, 0, breakLines(it.desc, Math.ceil(it.desc.length / perLine)), 16, { color: COLOR.dim, lineSpacing: 4 }).setOrigin(0.5, 0);
    fitText(desc, cw - 24, 200);
    // 茶亭的卡片下面让出了一行字，矮一截：字照样大，说明紧挨着价钱那一行（约 56 高）往上排，剩下的都给图
    const iconH = pavilion ? Math.min(170, lineY - 56 - desc.height - name.height - 20) : Math.min(170, ch * 0.32);
    const icon = shopIcon(scene, it, cw - 50, iconH, st.state === 'locked');
    icon.setPosition(0, 18 + iconH / 2);
    name.setY(18 + iconH + 10);
    desc.setY(name.y + name.height + 2);
    c.add([icon, name, desc]);

    const say = (s: string, color = COLOR.ink) => {
      const t = text(scene, 0, lineY, s, 18, { bold: true, color }).setOrigin(0.5, 1);
      fitText(t, cw - 24, 80);
      c.add(t);
    };
    if (st.state === 'locked' && pavilion && CARRIED.includes(it.id)) {
      // 老四样上架看第一章的成绩，只有试玩版会没有：那里不卖，带不带由顶上的开关管，写价钱、写第几天都不对
      say(WORDS.oldLocked, COLOR.dim);
    } else if (st.state === 'locked') {
      say(`${it.price} 文`, COLOR.dim);
      const t = text(scene, 0, btnY, breakLines(`过了第 ${dayNo(it.afterDay)} 天上架`, cw > 300 ? 1 : 2), 16, { color: COLOR.dim }).setOrigin(0.5);
      fitText(t, cw - 24, bh);
      c.add(t);
    } else if (st.state === 'short') {
      say(`${it.price} 文`, COLOR.red);
      const b = button(scene, 0, btnY, { kind: 'paper', label: `还差 ${st.need} 文`, w: bw, h: bh, pt: 18, onTap: () => {} });
      b.setEnabled(false);
      c.add(b);
    } else if (st.state === 'buyable') {
      say(`${it.price} 文`, COLOR.red);
      c.add(button(scene, 0, btnY, {
        kind: 'wood', label: '买下', w: bw, h: bh, pt: 20,
        onTap: () => {
          if (locked() || !shopBuy(it)) return;
          services.audio.playSfx('coin');
          petals(scene, panel.x + cx, panel.y + top + 18 + iconH / 2, 12);
          refresh();
        },
      }));
    } else if (it.kind === 'upgrade' && it.id !== 'helper') {
      say('✓ 已经用上了');
    } else {
      // 装修、「阿舟看火」：能开能关
      const [on, off, stop, start] = it.id === 'helper'
        ? [WORDS.helperOn, WORDS.helperOff, WORDS.helperStop, WORDS.helperStart]
        : [pavilion ? WORDS.decorOn : '✓ 摆在店里', '收起来了', '收起来', '摆出来'];
      say(st.on ? on : off, st.on ? COLOR.ink : COLOR.dim);
      c.add(button(scene, 0, btnY, {
        kind: st.on ? 'paper' : 'wood', label: st.on ? stop : start, w: bw, h: bh, pt: 20,
        onTap: () => {
          if (locked()) return;
          shopSetOn(it.id, !st.on);
          services.audio.playSfx('place');
          refresh();
        },
      }));
    }
    return c;
  };

  const refresh = () => {
    lockedUntil = scene.time.now + 350;
    showWallet();
    drawTabs();
    drawBody();
    onChange();
  };

  showWallet();
  drawTabs();
  drawBody();
  // 第一次打开茶亭的小铺说一次。点了「好的」才算看过：没点就转屏的话，重排以后再说一遍
  if (pavilion && !hasSeen(SHOP2_INTRO.seen)) {
    // 说明自己带的那层暗底和小铺的一样高，垫在这张纸下面，挡不住纸上的「买下」：纸上面再盖一层
    const cover = blocker(scene, 0.25).setDepth(panel.depth);
    noteDialog(scene, SHOP2_INTRO.say, () => {
      cover.destroy();
      rememberSeen(SHOP2_INTRO.seen);
    });
  }
  return { close: () => modal.close(), isOpen: modal.isOpen, tab: () => tab };
}
