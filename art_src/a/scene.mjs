// A 版背景：站在柜台后面往店里看。上面是客人入座的地方，下面是柜台台面（工作台摆在上面）
// 画布 2400×860：妈妈的 iPhone 15 Plus 横屏用中间的 1864 宽，更宽的屏幕往两边多露一点
import { INK, line, shape, svg } from './common.mjs';

const OPTS = { grain: 0.55, wobble: 3, ring: 6, bloom: 0.004, seed: 9, region: [2400, 860] };
const W = 2400;

function lattice(x, y, w, h) {
  // 木格窗：外框 + 方格 + 中间一个菱形
  const step = 34;
  let grid = '';
  for (let gx = x + step; gx < x + w - 4; gx += step) grid += `M${gx} ${y} L${gx} ${y + h} `;
  for (let gy = y + step; gy < y + h - 4; gy += step) grid += `M${x} ${gy} L${x + w} ${gy} `;
  const cx = x + w / 2;
  const cy = y + h / 2;
  return `
    <rect x="${x}" y="${y}" width="${w}" height="${h}" fill="url(#windowG)" filter="url(#wash)"/>
    <path d="${grid}" stroke="#7A5232" stroke-width="6" opacity="0.9" filter="url(#ink)"/>
    ${shape(`M${cx} ${cy - 56} L${cx + 56} ${cy} L${cx} ${cy + 56} L${cx - 56} ${cy} Z`, '#FFF1CF', { stroke: '#7A5232', sw: 8 })}
    <rect x="${x - 14}" y="${y - 14}" width="${w + 28}" height="${h + 28}" fill="none" stroke="#6B4426" stroke-width="22" filter="url(#ink)"/>
    <rect x="${x - 26}" y="${y - 26}" width="${w + 52}" height="${h + 52}" fill="none" stroke="${INK}" stroke-width="5" filter="url(#ink)"/>`;
}

function lantern(x, y) {
  return `
    ${line(`M${x} 64 L${x} ${y - 46}`, { stroke: INK, sw: 4 })}
    <rect x="${x - 22}" y="${y - 52}" width="44" height="12" rx="3" fill="#D9A066" stroke="${INK}" stroke-width="4"/>
    ${shape(`M${x - 40} ${y} C${x - 40} ${y - 50} ${x + 40} ${y - 50} ${x + 40} ${y} C${x + 40} ${y + 50} ${x - 40} ${y + 50} ${x - 40} ${y} Z`, '#D4553A', { sw: 5 })}
    ${line(`M${x - 20} ${y - 36} Q${x - 30} ${y} ${x - 20} ${y + 36} M${x + 20} ${y - 36} Q${x + 30} ${y} ${x + 20} ${y + 36} M${x} ${y - 40} L${x} ${y + 40}`, { stroke: '#A8382A', sw: 3 })}
    <rect x="${x - 22}" y="${y + 40}" width="44" height="12" rx="3" fill="#D9A066" stroke="${INK}" stroke-width="4"/>
    ${line(`M${x} ${y + 52} L${x} ${y + 92}`, { stroke: '#C8432F', sw: 8 })}
    <ellipse cx="${x - 14}" cy="${y - 14}" rx="10" ry="16" fill="#FFFFFF" opacity="0.3"/>`;
}

function plant(x, y) {
  // 青瓷花盆里的一盆绿植
  const leaves = [
    [-60, -120, -40], [-20, -160, -10], [30, -150, 20], [70, -110, 45], [-90, -70, -60], [95, -60, 60], [0, -100, 0],
  ].map(([dx, dy, a]) => `<g transform="translate(${x + dx} ${y + dy}) rotate(${a})">${shape('M0 -38 Q26 0 0 38 Q-26 0 0 -38 Z', '#6E9B4A', { sw: 4, bbox: true })}<path d="M0 -30 L0 30" stroke="#4F7434" stroke-width="3"/></g>`).join('');
  return `
    ${line(`M${x} ${y} Q${x - 30} ${y - 60} ${x - 60} ${y - 120} M${x} ${y} Q${x + 10} ${y - 80} ${x - 20} ${y - 160} M${x} ${y} Q${x + 40} ${y - 70} ${x + 70} ${y - 110}`, { stroke: '#5C7A3A', sw: 6 })}
    ${leaves}
    ${shape(`M${x - 56} ${y - 6} L${x + 56} ${y - 6} L${x + 44} ${y + 70} Q${x} ${y + 80} ${x - 44} ${y + 70} Z`, '#8FC1AA', { sw: 5 })}
    ${line(`M${x - 50} ${y + 14} L${x + 50} ${y + 14}`, { stroke: '#5E9A85', sw: 6 })}`;
}

function doorway(x, y, w, h) {
  // 开着的门，门外是河边的石板路和柳树
  const willow = [0, 1, 2, 3, 4, 5].map((i) => {
    const sx = x + 20 + i * 34;
    return line(`M${sx} ${y} Q${sx + 14} ${y + 90} ${sx - 6} ${y + 150 + (i % 3) * 30}`, { stroke: '#86AE5A', sw: 7, opacity: 0.9 });
  }).join('');
  return `
    <rect x="${x}" y="${y}" width="${w}" height="${h}" fill="url(#skyG)" filter="url(#wash)"/>
    ${shape(`M${x} ${y + h * 0.62} L${x + w} ${y + h * 0.55} L${x + w} ${y + h * 0.74} L${x} ${y + h * 0.8} Z`, '#9CC4C8', { stroke: null })}
    ${shape(`M${x} ${y + h * 0.8} L${x + w} ${y + h * 0.74} L${x + w} ${y + h} L${x} ${y + h} Z`, '#CFC6B4', { stroke: null })}
    ${line(`M${x + 30} ${y + h * 0.88} L${x + w - 10} ${y + h * 0.84} M${x + 10} ${y + h * 0.95} L${x + w} ${y + h * 0.92}`, { stroke: '#ADA390', sw: 4 })}
    ${shape(`M${x + w * 0.45} ${y + h * 0.6} Q${x + w * 0.75} ${y + h * 0.36} ${x + w} ${y + h * 0.52} L${x + w} ${y + h * 0.58} Q${x + w * 0.75} ${y + h * 0.45} ${x + w * 0.52} ${y + h * 0.62} Z`, '#E8DCC4', { sw: 4 })}
    ${willow}
    <rect x="${x - 18}" y="${y - 18}" width="${w + 36}" height="${h + 18}" fill="none" stroke="#6B4426" stroke-width="28" filter="url(#ink)"/>
    ${shape(`M${x + w + 4} ${y} L${x + w + 70} ${y + 26} L${x + w + 70} ${y + h + 20} L${x + w + 4} ${y + h} Z`, '#8A5A34', { sw: 5 })}
    ${line(`M${x + w + 20} ${y + 60} L${x + w + 56} ${y + 74} M${x + w + 20} ${y + h - 120} L${x + w + 56} ${y + h - 100}`, { stroke: '#6B4426', sw: 5 })}`;
}

function scene() {
  const floorTop = 452;
  const counterTop = 590;
  // 地板的木板线，往远处稍微收拢
  let planks = '';
  for (let i = -12; i <= 12; i++) {
    const xb = W / 2 + i * 150;
    const xt = W / 2 + i * 120;
    planks += `M${xt} ${floorTop} L${xb} ${counterTop} `;
  }
  // 柜台台面的木纹
  let grain = '';
  for (let i = 0; i < 9; i++) {
    const y = counterTop + 50 + i * 30;
    const x0 = (i * 397) % 900;
    grain += `M${x0} ${y} Q${x0 + 180} ${y - 8} ${x0 + 360} ${y} T${x0 + 720} ${y} M${x0 + 1100} ${y + 10} Q${x0 + 1280} ${y + 2} ${x0 + 1460} ${y + 10} `;
  }
  const beams = [
    [404, 1160, 1580, 860],
    [560, 1240, 1660, 860],
    [700, 1360, 1800, 860],
  ].map(([x0, x1, x2, yb]) => `<path d="M${x0} 150 L${x0 + 90} 150 L${x2} ${yb} L${x1} ${yb} Z" fill="#FFF3CF" opacity="0.22" filter="url(#soft)"/>`).join('');

  const body = `
    <defs>
      <linearGradient id="wallG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#F3E1BC"/><stop offset="1" stop-color="#E9CD9C"/></linearGradient>
      <linearGradient id="floorG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#C08C55"/><stop offset="1" stop-color="#D7A86C"/></linearGradient>
      <linearGradient id="counterG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#B57A45"/><stop offset="1" stop-color="#7E4D2B"/></linearGradient>
      <linearGradient id="windowG" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FFF8E2"/><stop offset="1" stop-color="#FBE3AE"/></linearGradient>
      <linearGradient id="skyG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#EAF2E4"/><stop offset="1" stop-color="#D3E6D8"/></linearGradient>
      <radialGradient id="sunPatch" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#FFF4D2" stop-opacity="0.55"/><stop offset="1" stop-color="#FFF4D2" stop-opacity="0"/></radialGradient>
    </defs>
    <!-- 墙 -->
    <rect x="0" y="0" width="${W}" height="${floorTop}" fill="url(#wallG)" filter="url(#wash)"/>
    ${lattice(430, 140, 340, 210)}
    ${doorway(1830, 120, 220, 332)}
    <!-- 立柱和墙裙 -->
    ${[180, 330, 1190, 1740, 2190].map((x) => shape(`M${x} 60 L${x + 44} 60 L${x + 44} ${floorTop} L${x} ${floorTop} Z`, '#7A4E2C', { sw: 5 })).join('')}
    ${shape(`M0 372 L${W} 372 L${W} ${floorTop} L0 ${floorTop} Z`, '#946039', { sw: 5 })}
    ${line(`M0 386 L${W} 386`, { stroke: '#B57A45', sw: 5 })}
    ${line([380, 560, 740, 920, 1100, 1280, 1460, 1640, 2240].map((x) => `M${x} 396 L${x} 444`).join(' '), { stroke: '#7A4E2C', sw: 4, opacity: 0.8 })}
    <!-- 房梁 -->
    ${shape(`M0 0 L${W} 0 L${W} 64 L0 64 Z`, '#6B4426', { sw: 5 })}
    ${line(`M0 52 L${W} 52`, { stroke: '#8A5A34', sw: 6 })}
    ${lantern(820, 128)}${lantern(1600, 128)}
    <!-- 地板 -->
    <rect x="0" y="${floorTop}" width="${W}" height="${counterTop - floorTop}" fill="url(#floorG)" filter="url(#wash)"/>
    <path d="${planks}" stroke="#A97543" stroke-width="4" opacity="0.7" filter="url(#ink)"/>
    ${line(`M0 ${floorTop} L${W} ${floorTop}`, { sw: 5 })}
    ${plant(1480, 474)}
    <!-- 窗户照进来的光 -->
    ${beams}
    <ellipse cx="1220" cy="${counterTop - 50}" rx="260" ry="34" fill="url(#sunPatch)"/>
    <!-- 柜台：远处的边沿 + 台面 -->
    ${shape(`M0 ${counterTop - 16} L${W} ${counterTop - 16} L${W} ${counterTop + 20} L0 ${counterTop + 20} Z`, '#C98D52', { sw: 6 })}
    ${line(`M0 ${counterTop - 6} L${W} ${counterTop - 6}`, { stroke: '#F0C88E', sw: 6, opacity: 0.9 })}
    <rect x="0" y="${counterTop + 20}" width="${W}" height="${860 - counterTop - 20}" fill="url(#counterG)" filter="url(#wash)"/>
    <path d="${grain}" fill="none" stroke="#6E4224" stroke-width="3.5" opacity="0.45" filter="url(#ink)"/>
    ${line(`M0 ${counterTop + 130} L${W} ${counterTop + 130} M0 ${counterTop + 230} L${W} ${counterTop + 230}`, { stroke: '#5E3920', sw: 4, opacity: 0.6 })}
    <ellipse cx="1500" cy="${counterTop + 120}" rx="420" ry="70" fill="url(#sunPatch)" opacity="0.7"/>`;
  return svg(W, 860, body, OPTS);
}

export const PIECES = {
  bg_teahouse: [scene, 2400, 2400],
};
