// 把 A 版的 SVG 渲染成 PNG
// 用法：node art_src/a/render.mjs [名字...]      不写名字就全部渲染
// 输出：art_src/a/svg/<名字>.svg（方便检查）
//       art_processed/a/<名字>.png        游戏里用的大小（2 倍画面像素）
//       art_processed/a/<名字>@big.png    放大版，审图用
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Resvg } from '@resvg/resvg-js';
import { greenTea, osmanthusCake, xiaolongbao } from './food.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..', '..');
const outDir = join(root, 'art_processed', 'a');
const svgDir = join(here, 'svg');

// 名字 → [画图函数, 游戏里的宽度（像素）, 审图用的宽度]
const PIECES = {
  green_tea: [greenTea, 112, 512],
  xiaolongbao: [xiaolongbao, 112, 512],
  osmanthus_cake: [osmanthusCake, 112, 512],
};

export async function register(more) {
  Object.assign(PIECES, more);
}

async function render(name) {
  const [fn, w, bigW] = PIECES[name];
  const svgText = fn();
  await writeFile(join(svgDir, `${name}.svg`), svgText);
  for (const [suffix, width] of [['', w], ['@big', bigW]]) {
    const png = new Resvg(svgText, { fitTo: { mode: 'width', value: width }, background: 'rgba(0,0,0,0)' }).render().asPng();
    await writeFile(join(outDir, `${name}${suffix}.png`), png);
  }
  console.log(`${name}：完成`);
}

async function main() {
  // 其余部件（人物、背景、按钮、界面）放在别的文件里，存在就加进来
  for (const mod of ['./people.mjs', './scene.mjs', './ui.mjs']) {
    try {
      const m = await import(mod);
      if (m.PIECES) Object.assign(PIECES, m.PIECES);
    } catch (e) {
      if (e.code !== 'ERR_MODULE_NOT_FOUND') throw e;
    }
  }
  await mkdir(outDir, { recursive: true });
  await mkdir(svgDir, { recursive: true });
  const names = process.argv.slice(2);
  for (const name of names.length ? names : Object.keys(PIECES)) {
    if (!PIECES[name]) throw new Error(`没有叫 ${name} 的部件`);
    await render(name);
  }
}

await main();
