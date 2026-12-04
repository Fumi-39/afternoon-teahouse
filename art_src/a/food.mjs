// A 版食物：绿茶（玻璃杯）、小笼包（蒸笼）、桂花糕（淋桂花蜜）
// 画布 512×512，导出到手机上约 56pt（游戏画面 112 像素）
import { INK, line, shape, svg } from './common.mjs';

const OPTS = { grain: 0.22, wobble: 4, ring: 6, bloom: 0.02 };
const SW = 10; // 外轮廓粗细：缩到 112 像素时约 2 像素

// 固定种子的随机数，每次生成都一样
function rng(seed) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

/** 一片茶叶：中心 (x,y)，角度 deg，长 len */
function leaf(x, y, deg, len, color) {
  const w = len * 0.22;
  const h = len / 2;
  const d = `M0 ${-h} Q${w} 0 0 ${h} Q${-w} 0 0 ${-h} Z`;
  return `<g transform="translate(${x} ${y}) rotate(${deg})">
    <path d="${d}" fill="${color}" filter="url(#wash)"/>
    <path d="${d}" fill="none" stroke="#4F6B2A" stroke-width="3"/>
    <path d="M0 ${-h * 0.8} L0 ${h * 0.8}" stroke="#5E7F31" stroke-width="2.5" opacity="0.8"/>
  </g>`;
}

export function greenTea() {
  const glass = 'M144 120 L168 440 A88 18 0 0 0 344 440 L368 120 A112 24 0 0 0 144 120 Z';
  const tea = 'M150 168 L167 432 A89 18 0 0 0 345 432 L362 168 A106 22 0 0 1 150 168 Z';
  const leaves = [
    [258, 210, -6, 62, '#93BC52'],
    [204, 262, -10, 96, '#7FA83F'],
    [306, 246, 12, 104, '#6C9435'],
    [254, 330, 4, 112, '#86B046'],
    [214, 382, 32, 72, '#6C9435'],
    [306, 372, -22, 82, '#93BC52'],
    [232, 424, 78, 58, '#7FA83F'],
    [288, 426, -72, 54, '#6C9435'],
  ].map(([x, y, a, l, c]) => leaf(x, y, a, l, c)).join('');
  const body = `
    <defs>
      <linearGradient id="teaG" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#E2EDB2"/><stop offset="1" stop-color="#B5CC68"/>
      </linearGradient>
    </defs>
    <path d="${glass}" fill="#EEF5EF" opacity="0.75" filter="url(#wash)"/>
    <path d="${tea}" fill="url(#teaG)" opacity="0.95" filter="url(#wash)"/>
    ${leaves}
    <ellipse cx="256" cy="168" rx="106" ry="22" fill="#EAF2C2" opacity="0.9" filter="url(#wash)"/>
    <ellipse cx="256" cy="168" rx="106" ry="22" fill="none" stroke="#8FA65A" stroke-width="4"/>
    <ellipse cx="256" cy="436" rx="84" ry="14" fill="#FFFFFF" opacity="0.35"/>
    ${line('M182 150 L200 408', { stroke: '#FFFFFF', sw: 16, opacity: 0.7 })}
    ${line('M210 152 L215 232', { stroke: '#FFFFFF', sw: 7, opacity: 0.75 })}
    ${line('M344 164 L332 402', { stroke: '#FFFFFF', sw: 6, opacity: 0.4 })}
    <ellipse cx="256" cy="120" rx="112" ry="24" fill="none" stroke="${INK}" stroke-width="6" filter="url(#ink)"/>
    ${line('M168 128 A100 18 0 0 0 300 140', { stroke: '#FFFFFF', sw: 6, opacity: 0.8 })}
    ${line(glass, { sw: SW })}`;
  return svg(512, 512, body, OPTS);
}

/** 一只小笼包：底部中心 (x,y)，宽 W，高 H。褶子只在上半部分，围着顶上的小揪 */
function dumpling(x, y, W, H) {
  const d = `M${x - W / 2} ${y} C${x - W / 2} ${y - H * 0.5} ${x - W * 0.32} ${y - H * 0.88} ${x} ${y - H} C${x + W * 0.32} ${y - H * 0.88} ${x + W / 2} ${y - H * 0.5} ${x + W / 2} ${y} Q${x} ${y + H * 0.18} ${x - W / 2} ${y} Z`;
  const kx = x;
  const ky = y - H + 5;
  // 7 道短褶，从小揪往外旋出去，只到身体的 40% 左右
  const pleats = [-0.36, -0.24, -0.12, 0, 0.12, 0.24, 0.36].map((f) => {
    const ex = x + W * f * 0.95;
    const ey = ky + H * (0.34 - Math.abs(f) * 0.25);
    const cx = (kx + ex) / 2 + W * 0.07;
    const cy = (ky + ey) / 2 - H * 0.02;
    return `<path d="M${kx} ${ky} Q${cx} ${cy} ${ex} ${ey}" fill="none" stroke="#C99F72" stroke-width="3.5" stroke-linecap="round"/>`;
  }).join('');
  return `
    <path d="${d}" fill="url(#doughG)" filter="url(#wash)"/>
    ${pleats}
    <ellipse cx="${kx}" cy="${ky + 1}" rx="10" ry="7" fill="#F2D4A6" stroke="${INK}" stroke-width="3"/>
    <ellipse cx="${x - W * 0.24}" cy="${y - H * 0.42}" rx="${W * 0.08}" ry="${H * 0.1}" fill="#FFFFFF" opacity="0.85" transform="rotate(20 ${x - W * 0.24} ${y - H * 0.42})"/>
    <path d="${d}" fill="none" stroke="${INK}" stroke-width="5" stroke-linejoin="round" filter="url(#ink)"/>`;
}

export function xiaolongbao() {
  const body = 'M60 230 L60 350 A196 74 0 0 0 452 350 L452 230 A196 74 0 0 0 60 230 Z';
  const frontRim = 'M60 230 A196 74 0 0 0 452 230 L434 232 A178 62 0 0 1 78 232 Z';
  const backRim = 'M60 230 A196 74 0 0 1 452 230 L434 232 A178 62 0 0 0 78 232 Z';
  const out = `
    <defs>
      <linearGradient id="bambooG" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stop-color="#F0C27E"/><stop offset="0.55" stop-color="#E2A85C"/><stop offset="1" stop-color="#C98B43"/>
      </linearGradient>
      <linearGradient id="doughG" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#FFF7E8"/><stop offset="1" stop-color="#EDD2AA"/>
      </linearGradient>
    </defs>
    ${shape(body, 'url(#bambooG)', { sw: SW })}
    ${line('M60 300 A196 74 0 0 0 452 300', { stroke: '#B57A36', sw: 6, opacity: 0.8 })}
    ${line('M60 326 A196 74 0 0 0 452 326', { stroke: '#B57A36', sw: 4, opacity: 0.6 })}
    ${shape(backRim, '#EDBF77', { sw: 5 })}
    <ellipse cx="256" cy="234" rx="176" ry="60" fill="#C99252" filter="url(#wash)"/>
    <path d="M100 246 Q140 200 200 206 Q250 186 310 204 Q380 196 414 240 Q380 286 300 290 Q220 300 150 284 Q100 272 100 246 Z" fill="#D6E6A2" filter="url(#wash)"/>
    ${line('M130 252 Q170 236 210 244 M300 238 Q340 228 380 246', { stroke: '#A9C26E', sw: 3, opacity: 0.8 })}
    ${dumpling(194, 222, 118, 86)}
    ${dumpling(318, 222, 118, 86)}
    ${dumpling(142, 266, 124, 92)}
    ${dumpling(256, 280, 130, 98)}
    ${dumpling(370, 266, 124, 92)}
    ${shape(frontRim, '#EDBF77', { sw: 5 })}
    ${line(body, { sw: SW })}`;
  return svg(512, 512, out, OPTS);
}

/** 一块菱形桂花糕（3/4 俯视）：顶面中心 (cx,cy) */
function cake(cx, cy, r) {
  const a = 74;
  const b = 34;
  const t = 40;
  const L = [cx - a, cy];
  const T = [cx, cy - b];
  const R = [cx + a, cy];
  const B = [cx, cy + b];
  const p = (pts) => 'M' + pts.map((q) => q.join(' ')).join(' L') + ' Z';
  const top = p([L, T, R, B]);
  const left = p([L, B, [B[0], B[1] + t], [L[0], L[1] + t]]);
  const right = p([B, R, [R[0], R[1] + t], [B[0], B[1] + t]]);
  // 糕里的桂花小点
  let dots = '';
  for (let i = 0; i < 26; i++) {
    const u = r();
    const v = r();
    let x;
    let y;
    if (i < 12) {
      // 顶面：菱形里取点
      const s = u - 0.5;
      const w = v - 0.5;
      x = cx + (s + w) * a * 0.9;
      y = cy + (w - s) * b * 0.9;
    } else if (i < 19) {
      x = L[0] + u * a;
      y = L[1] + u * b + 8 + v * (t - 14);
    } else {
      x = B[0] + u * a;
      y = B[1] - u * b + 8 + v * (t - 14);
    }
    dots += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${(2.6 + v * 2).toFixed(1)}" fill="#E39B2E" opacity="0.85"/>`;
  }
  // 桂花蜜：顶面上的一摊，带两道往下流的蜜
  const honey = `M${cx - a * 0.62} ${cy + 2} Q${cx - a * 0.3} ${cy - b * 0.75} ${cx + a * 0.1} ${cy - b * 0.55} Q${cx + a * 0.62} ${cy - b * 0.2} ${cx + a * 0.5} ${cy + b * 0.2} Q${cx + a * 0.3} ${cy + b * 0.42} ${cx + a * 0.12} ${cy + b * 0.7} L${cx + a * 0.14} ${cy + b + 22} Q${cx + a * 0.06} ${cy + b + 30} ${cx} ${cy + b + 20} L${cx - 2} ${cy + b * 0.85} Q${cx - a * 0.3} ${cy + b * 0.5} ${cx - a * 0.38} ${cy + b * 0.42} L${cx - a * 0.42} ${cy + b * 0.42 + 16} Q${cx - a * 0.48} ${cy + b * 0.42 + 24} ${cx - a * 0.52} ${cy + b * 0.42 + 14} L${cx - a * 0.55} ${cy + b * 0.25} Q${cx - a * 0.7} ${cy + b * 0.1} ${cx - a * 0.62} ${cy + 2} Z`;
  return `
    <path d="${left}" fill="#EBDAB5" filter="url(#wash)"/>
    <path d="${right}" fill="#DCC598" filter="url(#wash)"/>
    <path d="${top}" fill="#F8F0DA" filter="url(#wash)"/>
    ${line(`M${L[0]} ${L[1] + t * 0.5} L${B[0]} ${B[1] + t * 0.5} L${R[0]} ${R[1] + t * 0.5}`, { stroke: '#CDB283', sw: 3, opacity: 0.8 })}
    ${dots}
    <path d="${honey}" fill="#D9871C" opacity="0.78" filter="url(#wash)"/>
    ${line(`M${cx - a * 0.4} ${cy - b * 0.15} Q${cx - a * 0.1} ${cy - b * 0.5} ${cx + a * 0.2} ${cy - b * 0.35}`, { stroke: '#FFF4D6', sw: 6, opacity: 0.9 })}
    <circle cx="${cx + a * 0.32}" cy="${cy - b * 0.05}" r="4" fill="#FFF8E6" opacity="0.9"/>
    ${line(`M${L[0]} ${L[1]} L${T[0]} ${T[1]} L${R[0]} ${R[1]} L${R[0]} ${R[1] + t} L${B[0]} ${B[1] + t} L${L[0]} ${L[1] + t} Z M${L[0]} ${L[1]} L${B[0]} ${B[1]} L${R[0]} ${R[1]} M${B[0]} ${B[1]} L${B[0]} ${B[1] + t}`, { sw: 5 })}`;
}

/** 一朵小桂花（撒在盘子上） */
function floret(x, y, s, deg) {
  const petal = `M0 0 Q${s * 0.5} ${-s * 0.6} 0 ${-s} Q${-s * 0.5} ${-s * 0.6} 0 0 Z`;
  return `<g transform="translate(${x} ${y}) rotate(${deg})">${[0, 90, 180, 270]
    .map((r) => `<path d="${petal}" transform="rotate(${r})" fill="#EE9F2C"/>`)
    .join('')}<circle r="${s * 0.18}" fill="#C96F12"/></g>`;
}

export function osmanthusCake() {
  const r = rng(7);
  const out = `
    <ellipse cx="256" cy="330" rx="222" ry="98" fill="#FBF7EE" filter="url(#wash)"/>
    <ellipse cx="256" cy="330" rx="208" ry="90" fill="none" stroke="#8FC1AA" stroke-width="12" opacity="0.9" filter="url(#wash)"/>
    <ellipse cx="256" cy="338" rx="162" ry="64" fill="#EFE8D8" filter="url(#wash)"/>
    <ellipse cx="256" cy="330" rx="222" ry="98" fill="none" stroke="${INK}" stroke-width="${SW}" filter="url(#ink)"/>
    ${cake(256, 262, r)}
    ${cake(176, 318, r)}
    ${cake(336, 318, r)}
    ${floret(96, 352, 12, 10)}${floret(408, 356, 11, 40)}${floret(130, 392, 9, 70)}${floret(380, 398, 10, 20)}`;
  return svg(512, 512, out, OPTS);
}
