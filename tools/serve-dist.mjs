// 测试用的小服务器：把打包好的 dist/ 按 GitHub Pages 的样子放出来，并且把每一个请求都记下来。
//
// 为什么要它：`vite preview` 不记请求，浏览器里又看不到离线缓存（service worker）自己发的请求，
// 所以「同一个文件到底被下载了几次」只有服务器这一头数得清。
//
// 和 GitHub Pages 一样的地方：网站放在 /afternoon-teahouse/ 下面；每个文件都带 `Cache-Control: max-age=600`、
// ETag 和 Last-Modified；浏览器带着 If-None-Match 来问时回 304（不再传内容）。
// 不一样的地方：这里不压缩（数次数用不着）。
//
// 用法：node tools/serve-dist.mjs [端口 …]      不写端口就是 4181
//   一次可以开好几个端口。浏览器把每个端口当成不同的网站，缓存互不相干，
//   所以想模拟「第一次来」，换一个没用过的端口就行，不用清浏览器。
//   加 --slow=200 表示每秒只发 200KB，用来在电脑上看加载画面慢慢走的样子。
//
// 每个请求打印一行：端口  状态码  发出去的字节数  路径  [谁要的 / 带了什么缓存要求]

import { createReadStream, existsSync } from 'node:fs';
import { stat } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const BASE = '/afternoon-teahouse/';
// --dir=别的文件夹：放出别的打包结果（浏览器测试同时测两份时用），默认是 dist/。
// 相对路径从项目根算起，也可以写绝对路径
const dirArg = process.argv.slice(2).find((a) => a.startsWith('--dir='));
const dist = dirArg
  ? join(resolve(fileURLToPath(new URL('..', import.meta.url)), dirArg.slice(6)), sep)
  : fileURLToPath(new URL('../dist/', import.meta.url));
// 文件夹不存在就直接说，不要开起来以后每个请求都 404、看不出为什么
if (!existsSync(join(dist, 'index.html'))) {
  console.error(`找不到 ${join(dist, 'index.html')}：先打包（npm run build 或 npm run build:release）`);
  process.exit(1);
}
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.mp3': 'audio/mpeg', '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
};

const args = process.argv.slice(2);
const slowArg = args.find((a) => a.startsWith('--slow='));
const kbPerSecond = slowArg ? Number(slowArg.slice(7)) : 0;
const ports = args.filter((a) => /^\d+$/.test(a)).map(Number);
if (!ports.length) ports.push(4181);

function log(port, status, bytes, url, req) {
  const notes = [];
  const dest = req.headers['sec-fetch-dest'];
  if (dest) notes.push(dest);
  if (req.headers['service-worker']) notes.push('离线缓存的脚本');
  if (req.headers['if-none-match'] || req.headers['if-modified-since']) notes.push('先问有没有变');
  const cc = req.headers['cache-control'];
  if (cc) notes.push(`请求头 cache-control: ${cc}`);
  if (req.headers.range) notes.push(`range: ${req.headers.range}`);
  console.log(`${port}  ${status}  ${String(bytes).padStart(8)}  ${url}  [${notes.join(' / ')}]`);
}

async function handle(port, req, res) {
  const url = new URL(req.url, 'http://localhost');
  let path = decodeURIComponent(url.pathname);
  if (path === BASE.slice(0, -1)) {
    res.writeHead(301, { Location: BASE }).end();
    return log(port, 301, 0, req.url, req);
  }
  if (!path.startsWith(BASE)) {
    res.writeHead(404).end('not found');
    return log(port, 404, 0, req.url, req);
  }
  path = path.slice(BASE.length);
  if (path === '' || path.endsWith('/')) path += 'index.html';
  const file = normalize(join(dist, path));
  if (!file.startsWith(dist) || file.includes(`${sep}..${sep}`)) {
    res.writeHead(403).end();
    return log(port, 403, 0, req.url, req);
  }
  let info;
  try {
    info = await stat(file);
    if (!info.isFile()) throw new Error('not a file');
  } catch {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }).end('404');
    return log(port, 404, 0, req.url, req);
  }
  const etag = `"${info.size.toString(16)}-${Math.round(info.mtimeMs).toString(16)}"`;
  const headers = {
    'Content-Type': TYPES[extname(file).toLowerCase()] ?? 'application/octet-stream',
    'Cache-Control': 'max-age=600',
    ETag: etag,
    'Last-Modified': info.mtime.toUTCString(),
    'Accept-Ranges': 'bytes',
  };
  if (req.headers['if-none-match'] === etag) {
    res.writeHead(304, headers).end();
    return log(port, 304, 0, req.url, req);
  }
  res.writeHead(200, { ...headers, 'Content-Length': info.size });
  if (req.method === 'HEAD') {
    res.end();
    return log(port, 200, 0, req.url, req);
  }
  log(port, 200, info.size, req.url, req);
  if (!kbPerSecond) {
    createReadStream(file).pipe(res);
    return;
  }
  // 限速：每 100 毫秒发一小块
  const chunk = Math.max(1, Math.round((kbPerSecond * 1000) / 10));
  const stream = createReadStream(file, { highWaterMark: chunk });
  stream.on('data', (data) => {
    stream.pause();
    res.write(data);
    setTimeout(() => stream.resume(), 100);
  });
  stream.on('end', () => res.end());
  stream.on('error', () => res.destroy());
  res.on('close', () => stream.destroy());
}

for (const port of ports) {
  createServer((req, res) => {
    handle(port, req, res).catch(() => res.destroy());
  }).listen(port, () => console.log(`http://localhost:${port}${BASE}${kbPerSecond ? `（限速每秒 ${kbPerSecond}KB）` : ''}`));
}
