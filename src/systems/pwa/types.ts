// 离线和新版本检测的接口（小克定义）。
// 实现写在 register.ts（卡 A1 交给 Astra）；实现时不要改这里的签名。

export interface PwaController {
  /**
   * 注册 service worker。
   * 只在正式构建（import.meta.env.PROD）且是 https 或 localhost 时注册；
   * 任何失败都静默处理，不能影响游戏启动。
   */
  register(): Promise<void>;

  /**
   * 新版本已经下载好、等待启用时，调用 callback（每个新版本只调用一次）。
   * 如果调用这个函数之前就已经有等待中的新版本，也要调用 callback。
   * （v0.5.0 起）只有这一页正由另一个（旧的）worker 管着时才算「新版本」：第一次安装、页面没人管时都不通知
   * （第一次安装时 WebKit 可能先让新 worker 接管、才送来 installed，原来会误报）。
   * 界面（标题画面上的「有新版本，点一下更新」）由小克来做，这里只负责通知。
   */
  onUpdateAvailable(callback: () => void): void;

  /**
   * 启用等待中的新版本并刷新页面；没有新版本时什么都不做。
   * （v0.5.0 加返回值）真的去换了（或者已经在换）返回 true；没有等着的新版本、换不了返回 false，
   * 画面就把「有新版本」收起来，不卡在「正在更新…」。
   */
  applyUpdate(): boolean;

  /**
   * （v0.6.0 加）现在就去问网站有没有新版本，有的话等它装好。
   * 装好了、可以 applyUpdate 是 true；没有新版本、没有离线缓存、断网、装不成都是 false。不抛错。
   * 网很慢时要等很久，等多久由画面自己定。
   */
  checkUpdate(): Promise<boolean>;

  /**
   * （④ 加，卡 C2b）离线准备到哪一步了，给标题画面显示「已经可以没网玩了」用。不抛错。
   * - 'ready'：管着这个页面的离线缓存里，清单上的文件**全部**都在（包括后台慢慢下的 assets/later/）；
   * - 'partial'：能离线打开、能玩，但 assets/later/ 里还有文件没存好（比如音乐）；
   * - 'none'：还没有离线缓存在管这个页面（第一次打开、不是正式构建、浏览器不支持、问不到）。
   */
  offlineStatus(): Promise<'ready' | 'partial' | 'none'>;

  /**
   * （④ 加，卡 C2b）别的页面（比如另一个标签页）启用了新版本、这个页面换了管家时调用 callback。
   * 不自动刷新：游戏自己决定什么时候刷新（营业到一半不刷，回到标题画面再刷）。
   * 自己调用 applyUpdate() 引起的那一次也调用，requested 为 true：刷不刷新还是由游戏决定（营业到一半点了更新、
   * 新版又启用得慢时，不在营业中刷新；Astra 审查 D7 第 7 条）。没有任何 callback 时，那一次直接刷新。
   */
  onControllerChange(callback: (requested: boolean) => void): void;
}
