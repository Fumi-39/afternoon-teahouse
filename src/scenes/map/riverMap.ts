// 第二章的地图是一张没画完的写生：底是线稿（map2_line），过一天，那一处就上一块颜色（map2 里照 map2_zone_N 抠出来的一块）。
// 平常只是一张拼好的图，不费力；刚过的那几天另外放一张，从印章的小尖那里晕开，晕完再拼进去。
import Phaser from 'phaser';
import { dayNo } from '../../data/chapters';
import { MAP2_DAYS } from '../../data/ch2/map';
import { rememberSeen } from '../../game/services';
import { spotAt, type MapLayout } from './mapLayout';

/** 拼好的那一张、正在晕开的几块、晕开用的一滴水彩：都是进了地图才现做的贴图 */
const PAINTED = 'map2_painted';
const FRESH = 'map2_fresh';
const DROP = 'map2_drop';

/** 地图淡入以后，等多久开始晕；一块晕开多久；几块一起时，后一块比前一块晚多少 */
const WAIT_MS = 600;
const SPREAD_MS = 2200;
const NEXT_MS = 280;

/** 那一滴水彩的图多大（一半是半径）；中间全满的一圈占半径的几成，再往外慢慢淡掉 */
const DROP_R = 128;
const DROP_FULL = 0.45;
const DROP_SOFT = 0.3;

/** 拼好的那一张上，已经上了颜色的是哪几天（内部编号，从小到大） */
let onMap: number[] = [];

/** 存档里记「这一天的颜色晕开过了」用的名字：晕过一次就一直是满的，重玩同一天不再晕 */
export const paintedId = (day: number): string => `map2-painted-${day}`;

type Pic = HTMLImageElement | HTMLCanvasElement;
const pic = (scene: Phaser.Scene, key: string) => scene.textures.get(key).getSourceImage() as Pic;

function sheet(w: number, h: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  return canvas;
}

/** 用完的画布缩成 0：iPhone 上画布占的内存不会自己马上还 */
function drop(canvas: HTMLCanvasElement): void {
  canvas.width = canvas.height = 0;
}

/**
 * 把画布做成贴图。不用 textures.addCanvas：那样会再抄一份全部像素留在内存里（这张有 6MB）。
 * addImage 收画布也行，只是类型上没写
 */
function addSheet(scene: Phaser.Scene, key: string, canvas: HTMLCanvasElement): void {
  scene.textures.addImage(key, canvas as unknown as HTMLImageElement);
}

/** 只有这几天的颜色，别处是透明的：几块遮罩叠在一起，再把彩图照着它抠出来 */
function colors(scene: Phaser.Scene, days: readonly number[]): HTMLCanvasElement {
  const whole = pic(scene, 'map2');
  const canvas = sheet(whole.width, whole.height);
  const pen = canvas.getContext('2d')!;
  for (const day of days) pen.drawImage(pic(scene, `map2_zone_${dayNo(day)}`), 0, 0, whole.width, whole.height);
  pen.globalCompositeOperation = 'source-in';
  pen.drawImage(whole, 0, 0);
  return canvas;
}

/**
 * 线稿上盖好已经过了的几块，返回拼好的贴图名；和上次一样就不重拼。图没进来返回 'front'（茶馆门脸，一定在）。
 * cleared 是内部编号，从小到大
 */
export function riverMap(scene: Phaser.Scene, cleared: readonly number[]): string {
  if (!scene.textures.exists('map2') || !scene.textures.exists('map2_line')) return 'front';
  const made = scene.textures.exists(PAINTED);
  if (made && String(cleared) === String(onMap)) return PAINTED;
  const line = pic(scene, 'map2_line');
  const canvas = made ? (pic(scene, PAINTED) as HTMLCanvasElement) : sheet(line.width, line.height);
  const pen = canvas.getContext('2d')!;
  pen.drawImage(line, 0, 0);
  if (cleared.length > 0) {
    const paint = colors(scene, cleared);
    pen.drawImage(paint, 0, 0);
    drop(paint);
  }
  if (made) scene.textures.get(PAINTED).source[0].update();
  else addSheet(scene, PAINTED, canvas);
  onMap = [...cleared];
  return PAINTED;
}

/** 一滴水彩：中间是满的，往外淡掉，边弯弯曲曲的不是正圆。只用它的透明度 */
function dropTexture(scene: Phaser.Scene): string {
  if (scene.textures.exists(DROP)) return DROP;
  const size = DROP_R * 2;
  const canvas = sheet(size, size);
  const pen = canvas.getContext('2d')!;
  const img = pen.createImageData(size, size);
  for (let i = 0; i < size * size; i++) {
    const x = (i % size) + 0.5 - DROP_R;
    const y = Math.floor(i / size) + 0.5 - DROP_R;
    const a = Math.atan2(y, x);
    // 边在半径的 0.75～1 之间来回弯：三种弯法叠在一起，看不出重复
    const edge = 0.875 + 0.065 * Math.sin(3 * a + 1) + 0.04 * Math.sin(7 * a + 2) + 0.02 * Math.sin(13 * a);
    const t = Math.min(1, Math.max(0, (edge - Math.hypot(x, y) / DROP_R) / DROP_SOFT));
    img.data[i * 4 + 3] = 255 * t * t * (3 - 2 * t);
  }
  pen.putImageData(img, 0, 0);
  addSheet(scene, DROP, canvas);
  return DROP;
}

/** 从小尖到这一块最远的地方有多远（图的像素）：每一块大小差很多，按各自的大小晕，才会一样久 */
function reach(scene: Phaser.Scene, day: number): number {
  const whole = pic(scene, 'map2');
  // 缩成很小的一张来量，差几个像素没关系
  const w = 88;
  const h = 44;
  const canvas = sheet(w, h);
  const pen = canvas.getContext('2d', { willReadFrequently: true })!;
  pen.drawImage(pic(scene, `map2_zone_${dayNo(day)}`), 0, 0, w, h);
  const { data } = pen.getImageData(0, 0, w, h);
  const { fx, fy } = MAP2_DAYS[day];
  let far = 0;
  for (let i = 0; i < w * h; i++) {
    if (data[i * 4 + 3] < 8) continue;
    const x = ((i % w) + 0.5) / w - fx;
    const y = (Math.floor(i / w) + 0.5) / h - fy;
    far = Math.max(far, Math.hypot(x * whole.width, y * whole.height));
  }
  drop(canvas);
  return far;
}

/**
 * 刚过的那几天（内部编号，从小到大），颜色从印章的小尖那里晕开；晕完拼进底图，再叫 done。
 * map 是画着 riverMap 那张贴图的底图。开始晕的那一刻就记进存档：晕到一半转屏、退出，下次就是满的，不会重来
 */
export function bloom(map: Phaser.GameObjects.Image, ML: MapLayout, days: readonly number[], done: () => void): void {
  const { scene } = map;
  const pics = scene.textures;
  // 要晕的几块趁地图还在淡入时先做好：等要晕了再做，手机上会顿一下
  const paint = colors(scene, days);
  addSheet(scene, FRESH, paint);
  const fresh = scene.add.image(map.x, map.y, FRESH).setOrigin(0, 0).setScale(map.scaleX);
  // 紧贴着底图上面，别盖住后画的章名纸签
  scene.children.moveTo(fresh, scene.children.getIndex(map) + 1);
  // 几滴水彩合起来当遮罩，自己不画到屏幕上。用显卡做的遮罩，每一帧只多画两遍屏幕；不用每一帧重画那张大画布
  const drops = scene.make.container({}, false);
  fresh.setMask(new Phaser.Display.Masks.BitmapMask(scene, drops));
  // 晕完了、转屏重排、离开地图，都从这里收拾
  fresh.once(Phaser.GameObjects.Events.DESTROY, () => {
    drops.destroy();
    pics.remove(FRESH);
    drop(paint);
  });

  let left = days.length;
  days.forEach((day, i) => {
    const tip = spotAt(ML, MAP2_DAYS[day]);
    const one = scene.make.image({ key: dropTexture(scene), x: tip.x, y: tip.y }, false).setScale(0).setAngle(day * 47);
    drops.add(one);
    scene.tweens.add({
      targets: one, scale: (reach(scene, day) * map.scaleX) / (DROP_R * DROP_FULL), delay: WAIT_MS + i * NEXT_MS, duration: SPREAD_MS, ease: 'Sine.inOut',
      onStart: () => rememberSeen(paintedId(day)),
      onComplete: () => {
        left--;
        if (left > 0) return;
        (pic(scene, PAINTED) as HTMLCanvasElement).getContext('2d')!.drawImage(paint, 0, 0);
        pics.get(PAINTED).source[0].update();
        onMap = [...onMap, ...days].sort((a, b) => a - b);
        fresh.destroy();
        done();
      },
    });
  });
}
