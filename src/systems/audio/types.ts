// 声音底层的接口（小克定，Astra 实现；实现时不许改这里的签名，要改先报告小克）
// 声音全部用 Web Audio 自己放（不用 Phaser 的声音系统，Phaser 那边一直是 noAudio）。

/**
 * 背景音乐：标题曲、营业曲（A、C 轮流放）、休息曲（结算时）。
 * 第二章：riverside 河边的营业曲（两首轮流放），lanterns 满河船灯（最后一天和结尾的剧情）
 */
export type MusicId = 'title' | 'business' | 'rest' | 'riverside' | 'lanterns';

/** 音效 */
export type SfxId =
  | 'tap' // 点到东西、拿起一杯茶（轻轻一声瓷杯「叮」）
  | 'button' // 按按钮
  | 'canister' // 放茶叶（沙沙）
  | 'pour' // 冲水（约 0.8 秒的水声）
  | 'steam' // 放上一笼开始蒸（锅里「嘶」一声冒热气；第 2 天起）
  | 'ready' // 茶泡好了、点心蒸好了（叮）；淋好蜜也是轻一点的这一声（第 3 天起）
  | 'place' // 泡好的茶放到出餐台上（瓷杯放在漆木托盘上，轻）
  | 'serve' // 端给客人（瓷杯放在木桌上，比 place 实一点）
  | 'coin' // 收钱（铜钱叮当）
  | 'happy' // 客人开心
  | 'angry' // 客人生气走了
  | 'combo' // 连击（叮铃，连得越多音越高：用 rate 调）
  | 'bucket' // 倒进小木桶
  | 'wrong' // 客人不要这个 / 茶盘满了（轻轻的「咚」，不刺耳）
  | 'open' // 弹窗打开（翻一页纸）
  | 'close' // 弹窗关上（纸轻轻收起）
  | 'star' // 结算时每亮一颗星
  | 'jingleOpen' // 开门营业的小段音乐（约 2 秒）
  | 'jingleClear' // 打烊过关的小段音乐（约 3 秒）
  | 'jingleThree'; // 拿到三颗星的小段音乐（约 3 秒）

/** 一首「放一遍就完」的歌（营业曲 A、C，河边的两首）：换歌的时刻用 leadIn 和 handoff 算 */
export interface SongTrack {
  mode: 'song';
  url: string;
  /** 曲子多长（秒） */
  duration: number;
  /** 曲子开头真正出声之前的空白（秒） */
  leadIn: number;
  /** 从这首的第 0 秒算起，过多久下一首「出声的那一刻」该到（秒） */
  handoff: number;
}

/** 一首循环的曲子（标题曲、休息曲、满河船灯）：放到 loopEnd 跳回 loopStart */
export interface LoopTrack {
  mode: 'loop';
  url: string;
  duration: number;
  loopStart: number;
  loopEnd: number;
}

export interface SoundManifest {
  /**
   * 怎么放看清单里有什么，不看名字：
   * 一首 LoopTrack：循环（title、rest、lanterns）。
   * 两首 SongTrack：按顺序轮流放，第一首放完接第二首，第二首放完接第一首……（business、riverside）。
   * 下一首开始的时刻 = 上一首开始的时刻 + 上一首的 handoff − 下一首的 leadIn（和样张页的播放器一样）。
   * 别的凑法都不认，那个名字就没有声音；所以文件还没到的也不留空的，填老店的曲子（见 game/sound.ts）。
   */
  music: Record<MusicId, Array<SongTrack | LoopTrack>>;
  sfx: Record<SfxId, { url: string; /** 这个音效自己的音量（0～1），默认 1 */ volume?: number }>;
}

export interface PlaySfxOptions {
  /** 播放速度（音高跟着变），默认 1；连击时用 1、1.12、1.25…… */
  rate?: number;
  /** 这一次的音量倍数（0～1），默认 1 */
  volume?: number;
}

export interface AudioSystem {
  /**
   * 游戏开始时调用一次：建 AudioContext（先试 sampleRate 48000，不支持就用默认；都不行就当没有声音，所有方法都静默不做事），
   * 挂上「第一次点屏幕时解锁声音」的监听（iPhone 要在点击里 resume 才能出声），
   * 挂上「切到后台时暂停、回来时继续」的监听。
   */
  init(): void;
  /** 建好的 AudioContext；没有声音时是 null */
  readonly context: AudioContext | null;
  /** 已经解锁（iPhone 上第一次点过屏幕） */
  readonly unlocked: boolean;
  /**
   * 在后台下载并准备这些声音（不阻塞、不抛错；失败自动重试 3 次，间隔 1、3、6 秒）。
   * 音乐只下载压缩的文件，等要放的时候再解码（解码后的音乐很占内存）。音效下载完就解码好。
   */
  preload(music: MusicId[], sfx: SfxId[]): void;
  /**
   * 放背景音乐。已经在放同一个 id 就什么都不做；在放别的就先淡出（fadeMs，默认 800）再换。
   * 文件还没下载好：等下载好了再开始（期间又换了别的 id，就放后来那个）。
   * 还没解锁：解锁的那一刻再开始。
   */
  playMusic(id: MusicId, fadeMs?: number): void;
  /** 停掉背景音乐（淡出 fadeMs，默认 800） */
  stopMusic(fadeMs?: number): void;
  /** 放一个音效。没下载好、没解锁、没有声音时什么都不做（不排队） */
  playSfx(id: SfxId, options?: PlaySfxOptions): void;
  /** 音乐和音效分开的音量（0～1），马上生效 */
  setMusicVolume(volume: number): void;
  setSfxVolume(volume: number): void;
  /** 游戏暂停时把音乐压低（ducked=true 时音乐音量 × 0.4），继续时恢复 */
  setDucked(ducked: boolean): void;
}
