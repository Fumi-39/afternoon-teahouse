// 全游戏共用的两样东西：存档、声音。游戏开始时 initServices() 建一次，各个画面直接用。
import { applyDayOutcome, createSaveStore, defaultSave, markSeen } from '../systems/save/saveStore';
import { createAudioSystem } from '../systems/audio/audioSystem';
import type { AudioSystem } from '../systems/audio/types';
import type { DayOutcome, SaveData, SaveStore } from '../systems/save/types';
import { SOUND_MANIFEST } from './sound';
import type { ShopItem } from '../data/shop';
import { buy, setOn } from './shop';

interface Services {
  audio: AudioSystem;
  store: SaveStore;
  /** 现在的存档（内存里的一份；改了以后调用 persist() 才写进手机） */
  save: SaveData;
}

/** 还没 init 时的占位：什么都不做，免得零件在测试或出错时拿到 undefined */
const silentAudio: AudioSystem = {
  init() {},
  context: null,
  unlocked: false,
  preload() {},
  playMusic() {},
  stopMusic() {},
  playSfx() {},
  setMusicVolume() {},
  setSfxVolume() {},
  setDucked() {},
};

export const services: Services = {
  audio: silentAudio,
  store: createSaveStore(null),
  save: defaultSave(),
};

export function initServices(): void {
  services.store = createSaveStore();
  services.save = services.store.load();
  const audio = createAudioSystem(SOUND_MANIFEST);
  services.audio = audio;
  audio.init();
  audio.setMusicVolume(services.save.settings.musicVolume);
  audio.setSfxVolume(services.save.settings.sfxVolume);
  // 音效先下（小，马上要用）；音乐按「标题 → 营业 → 休息」的顺序在后台慢慢下。
  // 分两次排：preload 一次里是先排音乐、再排音效，同时只下两个，音效会被四首音乐堵在后面（Astra 审查 D7 第 12 条）
  audio.preload([], Object.keys(SOUND_MANIFEST.sfx) as (keyof typeof SOUND_MANIFEST.sfx)[]);
  audio.preload(['title', 'business', 'rest'], []);
}

/** 写进手机；写不进去（无痕模式、存储满了）也不影响玩，只是下次打开不记得 */
export function persist(): void {
  services.store.save(services.save);
}

export function setSettings(patch: Partial<SaveData['settings']>): void {
  services.save = { ...services.save, settings: { ...services.save.settings, ...patch } };
  persist();
}

export function hasSeen(id: string): boolean {
  return services.save.seen.includes(id);
}

/** 记下「这个提示已经看过了」，马上存（只是提示，不算营业进度） */
export function rememberSeen(id: string): void {
  if (hasSeen(id)) return;
  services.save = markSeen(services.save, id);
  persist();
}

/** 打烊结算：钱存进钱包、记下最好的星数，马上存 */
export function recordDay(outcome: DayOutcome): void {
  services.save = applyDayOutcome(services.save, outcome);
  persist();
}

/** 调试用：往钱包里加钱（n 是负的就减，最少减到 0） */
export function addWallet(n: number): void {
  services.save = { ...services.save, wallet: Math.max(0, services.save.wallet + n) };
  persist();
}

/** 小铺：买下这一样（上架了、钱够、还没买过才成），马上存。成了返回 true */
export function shopBuy(item: ShopItem): boolean {
  const next = buy(services.save, item);
  if (!next) return false;
  services.save = next;
  persist();
  return true;
}

/** 小铺：买过的装修收起来 / 摆出来，马上存 */
export function shopSetOn(id: string, on: boolean): void {
  services.save = setOn(services.save, id, on);
  persist();
}

/** 调试用：小铺买过的全退掉（不退钱） */
export function shopReset(): void {
  services.save = { ...services.save, owned: [], off: [] };
  persist();
}
