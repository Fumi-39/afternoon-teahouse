import type { FirstPlayManifest, LoadFailure, LoadOptions, LoadProgress } from './types';

export class LoadError extends Error {
  readonly kind: LoadFailure;
  readonly path: string | null;
  readonly status: number | null;

  constructor(kind: LoadFailure, path: string | null, status: number | null = null) {
    super([kind, path, status].filter(value => value !== null).join(' '));
    this.name = 'LoadError';
    this.kind = kind;
    this.path = path;
    this.status = status;
  }
}

function notify<T>(callback: ((info: T) => void) | undefined, info: T) {
  try {
    callback?.(info);
  } catch {
    // 画面自己的回调出错时，仍继续下载。
  }
}

function waitForRetry(delay: number, signal: AbortSignal): Promise<void> {
  if (signal.aborted) return Promise.resolve();
  return new Promise(resolve => {
    const timer = setTimeout(finish, delay);
    function finish() {
      clearTimeout(timer);
      signal.removeEventListener('abort', finish);
      resolve();
    }
    signal.addEventListener('abort', finish, { once: true });
  });
}

// 页面上一次回到前台的时刻；没给这一项、从没切出去过、或者回调出错，都当作 0。
function resumeTime(lastResumeAt: (() => number) | undefined): number {
  try {
    return lastResumeAt?.() ?? 0;
  } catch {
    return 0;
  }
}

async function downloadAttempt(
  path: string, url: string, fetchImpl: typeof fetch, stop: AbortSignal,
  stallMs: number, lastResumeAt: (() => number) | undefined, onChunk: (bytes: number) => void,
): Promise<void> {
  if (stop.aborted) return;
  const request = new AbortController();
  let reader: ReadableStreamDefaultReader<Uint8Array> | undefined;
  async function read(resetTimer: () => void) {
    const response = await fetchImpl(url, { signal: request.signal });
    if (request.signal.aborted || !response.ok) {
      void response.body?.cancel().catch(() => {});
      if (!request.signal.aborted) throw new LoadError('http', path, response.status);
      return;
    }
    resetTimer();
    if (!response.body) {
      // 整个缓冲区读完后，调用方会一次记满这个文件的清单字节数。
      await response.arrayBuffer();
      return;
    }
    reader = response.body.getReader();
    try {
      while (!request.signal.aborted) {
        const chunk = await reader.read();
        if (chunk.done || request.signal.aborted) break;
        if (chunk.value.byteLength > 0) {
          resetTimer();
          onChunk(chunk.value.byteLength);
        }
      }
    } finally {
      reader.releaseLock();
      reader = undefined;
    }
  }

  await new Promise<void>((resolve, reject) => {
    const cancel = () => interrupt(new LoadError('aborted', null));
    const stalled = () => {
      // 页面在后台时计时器是冻住的，一回到前台就到点了，这时网络并没有卡：
      // 回到前台还不满 stallMs 的话不算卡住，等满了再看（期间收到数据，计时照常重新开始）。
      const resumedAt = resumeTime(lastResumeAt);
      const wait = resumedAt > 0 ? resumedAt + stallMs - Date.now() : 0;
      if (wait > 0) {
        timer = setTimeout(stalled, Math.min(wait, stallMs));
        return;
      }
      interrupt(new LoadError('stalled', path));
    };
    let timer = setTimeout(stalled, stallMs);
    function resetTimer() {
      clearTimeout(timer);
      timer = setTimeout(stalled, stallMs);
    }
    function cleanup() {
      clearTimeout(timer);
      stop.removeEventListener('abort', cancel);
    }
    // 即使某次读取迟迟不返回，也要立即清理计时器、取消请求并结束这次尝试。
    function interrupt(error: LoadError) {
      cleanup();
      request.abort();
      void reader?.cancel().catch(() => {});
      reject(error);
    }
    stop.addEventListener('abort', cancel, { once: true });
    read(resetTimer).finally(cleanup).then(resolve, reject);
  });
}

export async function loadFirstPlay(
  manifest: FirstPlayManifest | null | undefined,
  options: LoadOptions,
): Promise<void> {
  const stop = new AbortController();
  // 保存第一个错误，其他下载随后被取消时仍能返回原始的出错文件。
  let failure: unknown;
  function fail(error: unknown) {
    if (stop.signal.aborted) return;
    failure = error;
    stop.abort();
  }
  const cancel = () => fail(new LoadError('aborted', null));
  if (options.signal?.aborted) throw new LoadError('aborted', null);

  const files = manifest?.files ?? [];
  const filesTotal = files.length;
  const totalBytes = files.reduce((sum, [, bytes]) => sum + bytes, 0);
  let filesDone = 0;
  let loadedBytes = 0;
  function report() {
    // 最后一块可能已经到齐，但还需等待读取结束，才能确认全部成功。
    const ratio = totalBytes === 0 ? 0 : loadedBytes / totalBytes;
    const fraction = filesDone === filesTotal ? 1 : Math.min(ratio, 1 - Number.EPSILON);
    notify<LoadProgress>(options.onProgress, { loadedBytes, totalBytes, fraction, filesDone, filesTotal });
  }

  const retries = Math.floor(options.retries ?? 3) || 0;
  const delays = [1000, 3000, 6000];
  const retryDelayMs = options.retryDelayMs ?? (attempt => delays[Math.min(attempt, delays.length) - 1]);
  const stallMs = options.stallMs ?? 20000;
  async function loadFile([path, bytes]: [string, number]) {
    const url = options.baseUrl + path.split('/').map(encodeURIComponent).join('/');
    // 重试从头读，但进度只记超过本文件历史最高值的部分。
    let credited = 0;
    for (let attempt = 0; !stop.signal.aborted; attempt++) {
      let received = 0;
      try {
        await downloadAttempt(path, url, options.fetchImpl ?? fetch, stop.signal, stallMs, options.lastResumeAt, size => {
          received = Math.min(bytes, received + size);
          if (received > credited) {
            loadedBytes += received - credited;
            credited = received;
            report();
          }
          // 重新下载时进度不动，但数据确实在来：单独说一声，画面好知道没有卡住。
          notify<void>(options.onActivity, undefined);
        });
      } catch (cause) {
        if (stop.signal.aborted) return;
        const error = cause instanceof LoadError ? cause : new LoadError('network', path);
        if (attempt >= retries || error.status === 404 || error.status === 410) throw error;
        const nextAttempt = attempt + 1;
        notify(options.onRetry, { path, attempt: nextAttempt, reason: error.kind });
        await waitForRetry(retryDelayMs(nextAttempt), stop.signal);
        continue;
      }
      if (stop.signal.aborted) return;
      loadedBytes += bytes - credited;
      filesDone++;
      report();
      return;
    }
  }

  let nextFile = 0;
  async function worker() {
    try {
      while (!stop.signal.aborted && nextFile < filesTotal) {
        await loadFile(files[nextFile++]);
      }
    } catch (error) {
      fail(error);
    }
  }

  options.signal?.addEventListener('abort', cancel, { once: true });
  try {
    report();
    const concurrency = Math.max(1, Math.floor(options.concurrency ?? 3) || 1);
    await Promise.all(Array.from({ length: Math.min(concurrency, filesTotal) }, worker));
    if (stop.signal.aborted) throw failure;
  } finally {
    options.signal?.removeEventListener('abort', cancel);
  }
}
