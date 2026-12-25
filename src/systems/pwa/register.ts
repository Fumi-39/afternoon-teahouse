import type { PwaController } from './types';

const updateInterval = 30 * 60 * 1000;
const registerDelays = [30_000, 120_000];
const subscribers = new Map<() => void, ServiceWorker | null>();
const controllerSubscribers = new Set<(requested: boolean) => void>();
let registration: ServiceWorkerRegistration | undefined;
let registrationStarted = false;
let registerAttempt = 0;
let registering = false;
let retryTimer: ReturnType<typeof setTimeout> | undefined;
let updating: Promise<ServiceWorkerRegistration> | undefined;
let lastCheck = -Infinity;
let watchingController = false;
let requestedWorker: ServiceWorker | undefined;
type OfflineStatus = Awaited<ReturnType<PwaController['offlineStatus']>>;

function notifyUpdate(worker: ServiceWorker | null | undefined) {
  if (!worker) return;
  // 这一页已经由另一个（旧的）worker 管着，装好的这个才算「新版本」。第一次安装时，页面一忙（游戏正在启动），
  // WebKit 可能先让刚装好的这个 worker 接管页面（clients.claim）、才把 'installed' 送过来：
  // 只看「有没有 controller」会把第一次安装误报成新版本，标题上冒出点了也没用的「有新版本」
  // （v0.5.0，三组浏览器测试都抓到了）。没有 controller 的页面是直接从网上打开的，本来就是最新的，也不提示。
  const controller = navigator.serviceWorker?.controller;
  if (!controller || controller === worker) return;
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

function scheduleRegistrationRetry() {
  if (retryTimer !== undefined) return;
  if (registerAttempt === registerDelays.length) {
    registrationStarted = false;
    return;
  }
  retryTimer = setTimeout(() => {
    retryTimer = undefined;
    registerAttempt++;
    void registerWorker();
  }, registerDelays[registerAttempt]);
}

function watchRegistration(reg: ServiceWorkerRegistration) {
  let watched: ServiceWorker | null;
  function watchInstalling() {
    const worker = reg.installing;
    if (!worker || worker === watched) return;
    watched = worker;
    function checkInstalled() {
      if (!worker || worker.state === 'installing' || worker.state === 'parsed') return;
      worker.removeEventListener('statechange', checkInstalled);
      if (reg !== registration || worker !== watched) return;
      if (worker.state === 'redundant') {
        // register() 可能先交回旧的 active，稍后才收到 updatefound 和新版的安装结果。
        scheduleRegistrationRetry();
        return;
      }
      clearTimeout(retryTimer);
      retryTimer = undefined;
      registerAttempt = 0;
      if (worker.state === 'installed') notifyUpdate(worker);
    }
    worker.addEventListener('statechange', checkInstalled);
    checkInstalled();
  }
  reg.addEventListener('updatefound', watchInstalling);
  watchInstalling();
  notifyUpdate(reg.waiting);
}

function updateRegistration(reg: ServiceWorkerRegistration) {
  // 回到前台时发出的检查，正在重试的登记也可以等它做完。
  return updating ??= reg.update().finally(() => {
    if (registration === reg) updating = undefined;
  });
}

async function checkOnVisible() {
  if (document.visibilityState !== 'visible' || !registration || registration.installing ||
      registering || retryTimer !== undefined) return;
  const now = Date.now();
  if (now - lastCheck < updateInterval) return;
  lastCheck = now;
  try {
    await updateRegistration(registration);
  } catch {
    // 离线时仍可继续游戏。
  }
}

async function registerWorker() {
  registering = true;
  try {
    if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
    if (location.protocol !== 'https:' && location.hostname !== 'localhost') return;
    const reg = await navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`);
    if (registration !== reg) {
      if (!registration) document.addEventListener('visibilitychange', checkOnVisible);
      updating = undefined;
      registration = reg;
      watchRegistration(reg);
      if (!reg.installing && (reg.active || reg.waiting)) registerAttempt = 0;
    } else if (registerAttempt > 0 && reg.active && !reg.installing && !reg.waiting) {
      // 有旧版在管页面时，登记相同网址可能直接返回旧登记，需要再次检查更新。
      await updateRegistration(reg);
    }
    if (!reg.installing && !reg.active && !reg.waiting) scheduleRegistrationRetry();
  } catch {
    scheduleRegistrationRetry();
  } finally {
    registering = false;
  }
}

function watchController() {
  const container = navigator.serviceWorker;
  if (!container || watchingController) return;
  watchingController = true;
  container.addEventListener('controllerchange', () => {
    const requested = !!requestedWorker && container.controller === requestedWorker;
    if (requested) requestedWorker = undefined;
    // 自己要的新版：没有画面管「什么时候刷新」就直接刷新；有的话交给它（src/systems/pwa/swap.ts：
    // 停在标题、地图上马上刷新，营业到一半等回到这两处再刷，不丢掉打了一半的一天；Astra 审查 D7 第 7 条）
    if (requested && controllerSubscribers.size === 0) {
      window.location.reload();
      return;
    }
    for (const callback of controllerSubscribers) {
      try {
        callback(requested);
      } catch {
        // 某个画面已退出时，其他订阅者仍能收到通知。
      }
    }
  });
}

/**
 * 试玩版没有离线缓存，这里整个换成空的：不登记，也不去打扰正式游戏的那一个。
 * 试玩版的网址在正式游戏的下面，手机上装过正式游戏的话，管着试玩页的就是正式游戏的离线缓存：
 * 向它问状态、叫它换版，动的都是妈妈的游戏。
 * 不从 src/env.ts 拿 isTrial：这个文件的单元测试只备了离线缓存要用的东西，env.ts 在那里跑不起来（也因此写成 env?.）
 */
const trial = (import.meta.env?.MODE ?? '').startsWith('trial');
const disabled: PwaController = {
  async register() {},
  onUpdateAvailable() {},
  applyUpdate: () => false,
  checkUpdate: async () => false,
  offlineStatus: async () => 'none',
  onControllerChange() {},
};

export const pwa: PwaController = trial ? disabled : {
  async register() {
    if (registrationStarted) return;
    registrationStarted = true;
    registerAttempt = 0;
    void registerWorker();
  },

  onUpdateAvailable(callback) {
    if (!subscribers.has(callback)) subscribers.set(callback, null);
    notifyUpdate(registration?.waiting);
  },

  applyUpdate() {
    const waiting = registration?.waiting;
    if (!waiting) return false;
    if (requestedWorker === waiting) return true;
    watchController();
    requestedWorker = waiting;
    try {
      waiting.postMessage({ type: 'SKIP_WAITING' });
      return true;
    } catch {
      requestedWorker = undefined;
      return false;
    }
  },

  async checkUpdate() {
    const reg = registration;
    if (!reg) return false;
    try {
      if (!reg.waiting && !reg.installing) await updateRegistration(reg);
    } catch {
      // 断网、网站没有回音：看看有没有早就装好的。
    }
    const worker = reg.installing;
    if (worker) {
      await new Promise<void>(resolve => {
        function look() {
          if (worker!.state === 'installing' || worker!.state === 'parsed') return;
          worker!.removeEventListener('statechange', look);
          resolve();
        }
        worker.addEventListener('statechange', look);
        look();
      });
    }
    return !!reg.waiting;
  },

  async offlineStatus() {
    try {
      if (!import.meta.env.PROD) return 'none';
      const container = navigator.serviceWorker;
      const controller = container?.controller;
      if (!controller) return 'none';
      return await new Promise<OfflineStatus>(resolve => {
        const channel = new MessageChannel();
        const timer = setTimeout(() => finish('none'), 3000);
        function finish(status: OfflineStatus) {
          clearTimeout(timer);
          channel.port1.close();
          channel.port2.close();
          resolve(status);
        }
        channel.port1.onmessage = ({ data }) => {
          if (container.controller !== controller || data?.type !== 'STATUS' ||
              data.core !== true || typeof data.later !== 'boolean') finish('none');
          else finish(data.later ? 'ready' : 'partial');
        };
        channel.port1.onmessageerror = () => finish('none');
        try {
          controller.postMessage({ type: 'STATUS' }, [channel.port2]);
        } catch {
          finish('none');
        }
      });
    } catch {
      // 浏览器禁用存储或消息通道时，页面仍可继续启动。
      return 'none';
    }
  },

  onControllerChange(callback) {
    controllerSubscribers.add(callback);
    watchController();
  },
};
