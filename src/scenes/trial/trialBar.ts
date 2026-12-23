// 试玩版在第二章地图上多出来的两样（只有试玩版有，见 src/env.ts 的 isTrial）：顶上正中「四样升级：带上 / 不带」，右上角试玩第几版。
import type Phaser from 'phaser';
import { CARRIED, PAVILION_SHOP_WORDS } from '../../data/ch2/shop';
import { TRIAL_ROUND } from '../../data/ch2/trialDays';
import { services, setTrialOwned } from '../../game/services';
import { safeAreaInGame, unitsForPt } from '../../ui/layout';
import { COLOR, button, text } from '../../ui/widgets';
import { trialToggle } from '../map/mapLayout';

/**
 * 画在地图最上面。plateRight 是左上角那张章名纸签的右边（钱多了纸签会变宽，按钮让着它）。
 * onChange：换了「带上 / 不带」以后，地图要重画（小铺里的东西跟着变）
 */
export function trialBar(scene: Phaser.Scene, plateRight: number, onChange: () => void): void {
  const w = scene.scale.width;
  const safe = safeAreaInGame(scene.game.canvas);
  const carried = () => CARRIED.every((id) => services.save.owned.includes(id));
  // 按钮上写的是现在带没带，点一下换过来
  const label = () => (carried() ? PAVILION_SHOP_WORDS.trialWith : PAVILION_SHOP_WORDS.trialWithout);
  const at = trialToggle(w, plateRight, safe.top, unitsForPt(52, scene.game.canvas));
  const toggle = button(scene, at.x, at.y, {
    kind: 'paper', label: label(), w: at.w, h: at.h, pt: 18,
    onTap: () => {
      setTrialOwned(carried() ? [] : CARRIED);
      toggle.setLabel(label());
      onChange();
    },
  }).setDepth(50);
  text(scene, w - safe.right, safe.top, `试玩第 ${TRIAL_ROUND} 版`, 16, { color: COLOR.ink, stroke: COLOR.cream, strokePx: 5 })
    .setOrigin(1, 0)
    .setDepth(50);
}
