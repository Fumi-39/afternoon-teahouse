// 启动提示「正在摆茶具……」的收尾：第一个画面画出来以后才拿掉；出错时给一个「重新打开」按钮
// index.html 里还有一段不依赖游戏代码的保护：入口脚本下载失败或太慢时也会显示按钮

declare global {
  interface Window {
    __teahouseBootTimer?: number;
  }
}

/** 第一个画面已经画好：拿掉启动提示，取消「网络有点慢」的计时 */
export function markBooted(): void {
  window.clearTimeout(window.__teahouseBootTimer);
  document.getElementById('boot')?.remove();
}

/** 启动失败：显示原因和「重新打开」按钮 */
export function showBootError(message: string): void {
  window.clearTimeout(window.__teahouseBootTimer);
  const boot = document.getElementById('boot');
  if (!boot) return;
  boot.replaceChildren();
  const box = document.createElement('div');
  const p = document.createElement('p');
  p.textContent = message;
  const btn = document.createElement('button');
  btn.className = 'big';
  btn.textContent = '重新打开';
  btn.addEventListener('click', () => window.location.reload());
  box.append(p, btn);
  boot.append(box);
}
