// 游戏里的图：src/assets/day/ 下的全部 webp（tools/day1_art.py 处理好放进来的），文件名就是贴图的名字
import Phaser from 'phaser';
import { ch2Open } from '../env';

export { teaTexture, itemTexture, steamerTexture, isHoneyed } from './textureNames';

const files = import.meta.glob('../assets/day/*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;

export const IMAGES: Record<string, string> = Object.fromEntries(
  Object.entries(files).map(([path, url]) => [path.slice(path.lastIndexOf('/') + 1, -'.webp'.length), url]),
);

/** 在场景的 preload 里调用：还没载入的图都排上队 */
export function queueImages(scene: Phaser.Scene): void {
  for (const [key, url] of Object.entries(IMAGES)) {
    if (!scene.textures.exists(key)) scene.load.image(key, url);
  }
}

// 第二章「河边茶亭」的图：src/assets/later/ch2/ 下的 webp（只这一层），文件名就是贴图名，多大、怎么切见 tools/ch2_art.py。
// 第二章还没开（env.ts 的 ch2Open）的时候是空的，不会去载入。
// 注意：Vite 只要看到下面这个 glob 就会把图放进 dist（不管用没用到），所以正式版打包时 vite.config.ts 的 dropUnusedCh2
// 会把没用到的拿掉，不然离线缓存会把还用不到的图也下到妈妈手机上
const ch2Files = import.meta.glob('../assets/later/ch2/*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;

export const CH2_IMAGES: Record<string, string> = ch2Open
  ? Object.fromEntries(Object.entries(ch2Files).map(([path, url]) => [path.slice(path.lastIndexOf('/') + 1, -'.webp'.length), url]))
  : {};

/** 第二章的图也排上队（和 queueImages 一起在 preload 里调用；已经载入过的不重复下） */
export function queueCh2Images(scene: Phaser.Scene): void {
  for (const [key, url] of Object.entries(CH2_IMAGES)) {
    if (!scene.textures.exists(key)) scene.load.image(key, url);
  }
}

// 结尾剧情的整幅插图：src/assets/later/story/ 下的 webp（tools/day1_art.py 的 process_scene 处理好放进来的）。
// 放在 later 里：第一次打开不用下，后台慢慢下（第一次能玩的下载量不超过 8MB）；第 5 天营业时先下载好，看结尾时就不用等
const storyFiles = import.meta.glob('../assets/later/story/*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;

// 第二章的插图单独放 later/ch2/story/（文件名都以 c2_ 开头）：放进上面那个文件夹的话，第二章还没开，正式版也会把它们打进去。
// 试玩版里它们也在后台下，不算进第一次的下载（vite.config.ts 的 isCh2FirstAsset）
const ch2StoryFiles = ch2Open
  ? (import.meta.glob('../assets/later/ch2/story/c2_*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>)
  : {};

/** 插图的贴图名是 story_<文件名>（第二章的就是 story_c2_…） */
export const STORY_IMAGES: Record<string, string> = Object.fromEntries(
  Object.entries({ ...storyFiles, ...ch2StoryFiles }).map(([path, url]) => [`story_${path.slice(path.lastIndexOf('/') + 1, -'.webp'.length)}`, url]),
);

/** 把还没载入的插图排上队（keys 是贴图名），返回排了几张：0 就是都载入过了（或者还没画出来） */
export function queueStoryImages(scene: Phaser.Scene, keys: string[]): number {
  let n = 0;
  for (const key of keys) {
    const url = STORY_IMAGES[key];
    if (url && !scene.textures.exists(key)) {
      scene.load.image(key, url);
      n++;
    }
  }
  return n;
}

/** 已经提前下载过（或正在下）的插图网址：一次打开游戏里每张只下一次 */
const warmed = new Set<string>();

/**
 * 只把插图下载进浏览器的缓存（不解码、不做成贴图）：第 5 天营业时就在后台下好，看结尾时载入很快。
 * 营业时不用 Phaser 的载入器：每到一张就要马上做成贴图，手机上可能顿一下（v0.4.0 复查时提的）。没网就算了，看结尾时再下
 */
export function warmStoryImages(keys: string[]): void {
  if (typeof fetch !== 'function') return;
  for (const key of keys) {
    const url = STORY_IMAGES[key];
    if (!url || warmed.has(url)) continue;
    warmed.add(url);
    fetch(url)
      .then((r) => r.blob())
      .catch(() => warmed.delete(url));
  }
}
