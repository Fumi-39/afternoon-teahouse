// 声音清单：四首音乐（放在 assets/later/，游戏开始后在后台慢慢下）和全部音效
// 音乐的时长、循环点、换歌的时刻来自 public/samples/music_suno_meta.json（Fumi 在样张页听过、认可的接法）
import bizA from '../assets/later/music/biz_a.mp3';
import bizC from '../assets/later/music/biz_c.mp3';
import title from '../assets/later/music/title.mp3';
import rest from '../assets/later/music/rest.mp3';
import type { SfxId, SoundManifest } from '../systems/audio/types';

// 音效文件：src/assets/sfx/<id>.mp3，全部是 tools/make_sfx.py 用代码合成的
// （v0.2.1 时有 7 个用过 Kenney 的 CC0 素材，v0.2.2 起又全部换回代码合成；Kenney 的只留在音效试听页上）
const sfxFiles = import.meta.glob('../assets/sfx/*.mp3', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;

const SFX_IDS: SfxId[] = [
  'tap', 'button', 'canister', 'pour', 'ready', 'place', 'serve', 'coin', 'happy', 'angry', 'combo',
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

export const SOUND_MANIFEST: SoundManifest = {
  music: {
    // 营业曲：A 放完接 C，C 放完接 A……（2026-12-11 Fumi 定的「A、C 轮流放」）
    business: [
      { mode: 'song', url: bizA, duration: 99.95, leadIn: 1.58, handoff: 101.18 },
      { mode: 'song', url: bizC, duration: 120.63, leadIn: 0.193, handoff: 122.752 },
    ],
    title: [{ mode: 'loop', url: title, duration: 128.93, loopStart: 77.35, loopEnd: 128.63 }],
    rest: [{ mode: 'loop', url: rest, duration: 151.298, loopStart: 65.665, loopEnd: 150.998 }],
  },
  sfx: sfxEntries(),
};
