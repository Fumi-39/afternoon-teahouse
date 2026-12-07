// 加载器的接口（小克定；实现在 loadFirstPlay.ts，Astra 写）
//
// 做什么：第一次打开游戏时，把「第一次能玩」要用到的文件下载下来，
// 一边下载一边把进度报给加载画面；下载失败自动重试。
// 下载到的内容不在这里保存：文件进了浏览器自己的缓存，游戏随后再要这些文件时不用重新联网。

/**
 * 构建时写进 index.html 的清单（tools/generate-sw.mjs 负责写）。
 * files 里每一项是 [相对网站根目录的路径, 文件的字节数]，例如 ["assets/phaser-DS6cK7kr.js", 1194290]。
 */
export interface FirstPlayManifest {
  files: Array<[path: string, bytes: number]>;
}

export interface LoadProgress {
  /** 已经下载的字节数（不超过 totalBytes） */
  loadedBytes: number;
  /** 清单里所有文件加起来的字节数 */
  totalBytes: number;
  /** 0～1。只增不减；全部下载完才是 1 */
  fraction: number;
  filesDone: number;
  filesTotal: number;
}

export type LoadFailure = 'network' | 'http' | 'stalled' | 'aborted';

// 下载不下来（或者被取消）时抛出的 LoadError 定义在 loadFirstPlay.ts 里：
// 这个文件只放类型，这样测试可以直接用 node 跑，不用打包。

export interface LoadOptions {
  /** 网站根目录，结尾带斜杠。游戏里传 import.meta.env.BASE_URL */
  baseUrl: string;
  /** 每有进展就调用一次；fraction 只增不减 */
  onProgress?: (progress: LoadProgress) => void;
  /** 每次准备重试时调用一次（给加载画面显示「网络有点慢」用） */
  onRetry?: (info: { path: string; attempt: number; reason: LoadFailure }) => void;
  /**
   * 每收到一块数据就调用一次，不管进度有没有往前走（这块数据让进度往前走了的话，先调 onProgress，再调这个）。
   * 重新下载一个文件时，没超过以前下到的地方之前 onProgress 不会来，可数据确实在来：
   * 加载画面靠这个知道「没有卡住」，不去提示「网络有点慢」。
   */
  onActivity?: () => void;
  /** 用来中途取消 */
  signal?: AbortSignal;
  /** 同时下载几个文件。默认 3 */
  concurrency?: number;
  /** 每个文件第一次失败以后最多再试几次。默认 3 */
  retries?: number;
  /** 多久没有收到新数据就算卡住，放弃这一次、重新下载。默认 20000 毫秒 */
  stallMs?: number;
  /**
   * 页面上一次从后台回到前台的时刻（和 Date.now() 同一种毫秒数）；从没切出去过就返回 0。
   * iPhone 把页面放到后台（切到别的 App、锁屏）时计时器是冻住的，一回来「卡住」的计时就到点了，其实网络并没有卡。
   * 给了这一项：计时到点时，如果回到前台还不满 stallMs，就不算卡住，等回到前台满 stallMs 的那一刻再看。
   * 加载器自己不碰 document / window，所以由调用的一方来告诉它。不给这一项，行为和原来一样。
   */
  lastResumeAt?: () => number;
  /** 第 attempt 次重试之前等多久（attempt 从 1 开始）。默认 1 秒、3 秒、6 秒 */
  retryDelayMs?: (attempt: number) => number;
  /** 测试时换成假的 fetch */
  fetchImpl?: typeof fetch;
}
