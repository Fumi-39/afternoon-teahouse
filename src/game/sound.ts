// 声音清单：四首音乐（放在 assets/later/，游戏开始后在后台慢慢下）、第二章的三首和全部音效
// 音乐的时长、循环点、换歌的时刻来自 public/samples/music_suno_meta.json（Fumi 在样张页听过、认可的接法）
import bizA from '../assets/later/music/biz_a.mp3';
import bizC from '../assets/later/music/biz_c.mp3';
import title from '../assets/later/music/title.mp3';
import rest from '../assets/later/music/rest.mp3';
import { ch2Open } from '../env';
import type { MusicId, SfxId, SoundManifest } from '../systems/audio/types';
import { CH2_MUSIC, ch2Tracks } from './ch2Music';

// 音效文件：src/assets/sfx/<id>.mp3。大部分是 tools/make_sfx.py 用代码合成的；
// 打开/关上面板、按钮、拿茶、放茶叶、放到出餐台这 6 个用 Kenney 的 CC0 素材（tools/sfx_kenney.py --install，见 CREDITS.md）。
// 2026-12-18 Fumi 在音效试听页上一个一个比过定的；端给客人用代码做的 v0.2.2 版。
// 淋蜜没有专门的声音，用轻一点的「叮」（ready）：2026-12-20 专门做的 5 个 Fumi 听过都觉得怪，只留在试听页上
const sfxFiles = import.meta.glob('../assets/sfx/*.mp3', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;

const SFX_IDS: SfxId[] = [
  'tap', 'button', 'canister', 'pour', 'steam', 'ready', 'place', 'serve', 'coin', 'happy', 'angry', 'combo',
  'bucket', 'wrong', 'open', 'close', 'star', 'jingleOpen', 'jingleClear', 'jingleThree',
];

// 每个音效自己的音量（合成时已经统一了响度，这里只是微调）
const SFX_VOLUME: Partial<Record<SfxId, number>> = {
  tap: 0.8,
  button: 0.8,
  pour: 0.9,
};

function sfxEntries(): SoundManifest['sfx'] {
  const out = {} as SoundManifest['sfx'];
  for (const id of SFX_IDS) {
    const url = sfxFiles[`../assets/sfx/${id}.mp3`];
    // 文件还没做出来的音效不放进清单：声音模块找不到就不放，不会出错
    if (url) out[id] = { url, volume: SFX_VOLUME[id] };
  }
  return out;
}

// 第二章的曲子：src/assets/later/ch2/music/<名字>.mp3。和第二章的图一样，第二章没开的时候这里是空的，
// 文件也不会打进正式的游戏（vite.config.ts 的 dropUnusedCh2）
const ch2Files = ch2Open
  ? (import.meta.glob('../assets/later/ch2/music/*.mp3', { eager: true, query: '?url', import: 'default' }) as Record<string, string>)
  : {};
const ch2Urls = Object.fromEntries(
  Object.entries(ch2Files).map(([path, url]) => [path.slice(path.lastIndexOf('/') + 1, -'.mp3'.length), url]),
);
const riverside = ch2Open ? ch2Tracks(CH2_MUSIC.riverside, ch2Urls) : null;
const lanterns = ch2Open ? ch2Tracks(CH2_MUSIC.lanterns, ch2Urls) : null;

// 营业曲：A 放完接 C，C 放完接 A……（2026-12-11 Fumi 定的「A、C 轮流放」）
const BUSINESS: SoundManifest['music'][MusicId] = [
  { mode: 'song', url: bizA, duration: 99.95, leadIn: 1.58, handoff: 101.18 },
  { mode: 'song', url: bizC, duration: 120.63, leadIn: 0.193, handoff: 122.752 },
];
const TITLE: SoundManifest['music'][MusicId] = [{ mode: 'loop', url: title, duration: 128.93, loopStart: 77.35, loopEnd: 128.63 }];

export const SOUND_MANIFEST: SoundManifest = {
  music: {
    business: BUSINESS,
    title: TITLE,
    rest: [{ mode: 'loop', url: rest, duration: 151.298, loopStart: 65.665, loopEnd: 150.998 }],
    // 还没到的填老店的曲子，不留空的：空的放出来整个没声音，预下载时也正好把顶替的那几首下好
    riverside: riverside ?? BUSINESS,
    lanterns: lanterns ?? TITLE,
  },
  sfx: sfxEntries(),
};

/**
 * 想放 want，曲子还没到就放 otherwise。
 * 顶替的时候要用 otherwise 这个名字去放（不能照旧放 want 这个名字、里面装着别的曲子）：
 * 声音模块按名字认是不是同一首，名字一样才接着放，不一样就淡出、从头再来
 */
export function musicFor(want: MusicId, otherwise: MusicId): MusicId {
  if (want === 'riverside' && !riverside) return otherwise;
  if (want === 'lanterns' && !lanterns) return otherwise;
  return want;
}
