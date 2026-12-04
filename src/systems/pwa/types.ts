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
   * 界面（标题画面上的「有新版本，点一下更新」）由小克来做，这里只负责通知。
   */
  onUpdateAvailable(callback: () => void): void;

  /** 启用等待中的新版本并刷新页面；没有新版本时什么都不做。 */
  applyUpdate(): void;
}
