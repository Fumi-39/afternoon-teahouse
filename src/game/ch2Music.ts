// 第二章的三首音乐（Fumi 用 Suno 做，提示词在 MUSIC_PROMPTS.md 第 5 节）。
// 曲子剪好以后要做的只有两件事：mp3 放进 src/assets/later/ch2/music/，名字照下面的 file；把量出来的秒数填在这里。
// 秒数还是 0 的当成没到，文件先放进来也不会放错循环点。没到的那几首，游戏里放老店的曲子（见 sound.ts 的 musicFor）
import type { LoopTrack, SongTrack } from '../systems/audio/types';

/** 文件名（不带 .mp3）加上量出来的秒数 */
export type Ch2Track = { file: string } & (Omit<SongTrack, 'url'> | Omit<LoopTrack, 'url'>);
export type Ch2MusicId = 'riverside' | 'lanterns';

export const CH2_MUSIC: Record<Ch2MusicId, Ch2Track[]> = {
  // 河边的营业曲 A、B 轮流放（M4、M5）
  riverside: [
    { file: 'river_a', mode: 'song', duration: 0, leadIn: 0, handoff: 0 },
    { file: 'river_b', mode: 'song', duration: 0, leadIn: 0, handoff: 0 },
  ],
  // 满河船灯，循环（M6）
  lanterns: [{ file: 'lanterns', mode: 'loop', duration: 0, loopStart: 0, loopEnd: 0 }],
};

/**
 * 配上网址、可以放进清单的样子。urls 是「文件名 → 网址」。
 * 少一首、或者有一首的秒数还没填，整个名字都算没到（null）：两首的只来了一首，没法轮流放
 */
export function ch2Tracks(tracks: Ch2Track[], urls: Record<string, string>): Array<SongTrack | LoopTrack> | null {
  const ready: Array<SongTrack | LoopTrack> = [];
  for (const { file, ...track } of tracks) {
    const url = urls[file];
    const end = track.mode === 'song' ? track.handoff : track.loopEnd;
    if (!url || !(track.duration > 0 && end > 0)) return null;
    ready.push({ ...track, url });
  }
  return ready;
}
