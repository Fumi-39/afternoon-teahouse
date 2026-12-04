import type { PwaController } from './types';

const updateInterval = 30 * 60 * 1000;
const subscribers = new Map<() => void, ServiceWorker | null>();
let registration: ServiceWorkerRegistration | undefined;
let registerPromise: Promise<void> | undefined;
let updateRequested = false;

function notifyUpdate(worker: ServiceWorker | null | undefined) {
  if (!worker) return;
  for (const [callback, lastWorker] of subscribers) {
    if (lastWorker === worker) continue;
    subscribers.set(callback, worker);
    try {
      callback();
    } catch {
      // 单个订阅者的错误不影响其他订阅者或游戏启动。
    }
  }
}

async function registerWorker() {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
  if (location.protocol !== 'https:' && location.hostname !== 'localhost') return;

  const reg = await navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`);
  registration = reg;

  function watchInstalling() {
    const worker = reg.installing;
    if (!worker) return;
    function checkInstalled() {
      if (worker?.state === 'installed' && navigator.serviceWorker.controller) {
        notifyUpdate(worker);
      }
    }
    worker.addEventListener('statechange', checkInstalled);
    checkInstalled();
  }

  reg.addEventListener('updatefound', watchInstalling);
  watchInstalling();
  notifyUpdate(reg.waiting);

  let lastCheck = -Infinity;
  document.addEventListener('visibilitychange', async () => {
    if (document.visibilityState !== 'visible') return;
    const now = Date.now();
    if (now - lastCheck < updateInterval) return;
    lastCheck = now;
    try {
      await reg.update();
    } catch {
      // 离线时仍可继续游戏。
    }
  });
}

function reloadPage() {
  window.location.reload();
}

export const pwa: PwaController = {
  register() {
    registerPromise ??= registerWorker().catch(() => {
      registerPromise = undefined;
    });
    return registerPromise;
  },

  onUpdateAvailable(callback) {
    if (!subscribers.has(callback)) subscribers.set(callback, null);
    notifyUpdate(registration?.waiting);
  },

  applyUpdate() {
    const waiting = registration?.waiting;
    if (!waiting || updateRequested) return;
    updateRequested = true;
    const container = navigator.serviceWorker;
    container.addEventListener('controllerchange', reloadPage, { once: true });
    try {
      waiting.postMessage({ type: 'SKIP_WAITING' });
    } catch {
      container.removeEventListener('controllerchange', reloadPage);
      updateRequested = false;
    }
  },
};
