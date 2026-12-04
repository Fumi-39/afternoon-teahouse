// A 版人物：街坊奶奶
// 画布 440×600，导出高 300 像素（手机上约 150pt）。约 2.5 头身
import { INK, P, line, mirror, shape, svg } from './common.mjs';

const OPTS = { grain: 0.32, wobble: 4, ring: 5, bloom: 0.018 };
const HAIR = '#DAD9E0';
const HAIR_SHADE = '#A9A6B6';
const SKIN = P.skin;
const CALICO = '#45608F';

function calicoPattern() {
  // 蓝印花布：靛蓝底上的白色小花
  const floret = (x, y) =>
    [[0, -3.2], [3.2, 0], [0, 3.2], [-3.2, 0]].map(([dx, dy]) => `<circle cx="${x + dx}" cy="${y + dy}" r="2.1"/>`).join('') +
    `<circle cx="${x}" cy="${y}" r="1.3" fill="${CALICO}"/>`;
  return `<pattern id="calico" width="30" height="30" patternUnits="userSpaceOnUse">
    <rect width="30" height="30" fill="${CALICO}"/>
    <g fill="#F4EFE4" opacity="0.9">${floret(8, 8)}${floret(23, 23)}</g>
  </pattern>`;
}

/** mood：wait（等待，默认）/ happy（开心） */
function grandma(mood = 'wait') {
  const shoeL = 'M140 556 Q140 538 168 536 L196 536 Q214 540 212 558 Q200 572 168 572 Q142 572 140 556 Z';
  const trousers = 'M150 440 L290 440 L296 548 Q264 556 236 548 L224 470 L216 548 Q188 556 144 548 Z';
  const jacket = 'M152 292 C182 278 258 278 288 292 C306 302 314 330 316 352 L326 452 Q220 474 114 452 L124 352 C126 330 134 302 152 292 Z';
  const sleeveL = 'M154 294 C120 314 112 372 134 410 Q160 432 198 422 L204 398 Q172 396 160 380 C150 356 152 326 166 304 Z';
  const collar = 'M188 284 Q220 300 252 284 L250 270 Q220 284 190 270 Z';
  const hair = 'M112 200 C100 112 160 70 220 70 C282 70 342 112 328 200 C322 166 300 138 264 124 C248 136 230 140 212 134 C176 132 140 154 124 182 Z';

  const frog = (x, y) => `<path d="M${x - 9} ${y} L${x + 9} ${y}" stroke="#F4EFE4" stroke-width="3" stroke-linecap="round"/>
    <ellipse cx="${x}" cy="${y}" rx="6" ry="5" fill="#F4EFE4" stroke="${INK}" stroke-width="2.5"/>`;

  // 表情
  let eyes;
  let mouth;
  let blush = 0.45;
  if (mood === 'happy') {
    // 眯成弯弯的笑眼，嘴张开笑
    eyes = [180, 260].map((x) => line(`M${x - 14} 214 Q${x} 198 ${x + 14} 214`, { sw: 6 })).join('');
    mouth = `<path d="M202 252 Q220 280 238 252 Z" fill="#C8604E" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>
      <path d="M210 262 Q220 270 230 262" fill="#F1A08E" opacity="0.9"/>`;
    blush = 0.7;
  } else {
    eyes = [180, 260].map((x) => `<ellipse cx="${x}" cy="212" rx="12" ry="15" fill="#3B2A20"/>
      <circle cx="${x - 4}" cy="205" r="4.5" fill="#FFFFFF"/><circle cx="${x + 4}" cy="218" r="2" fill="#FFFFFF" opacity="0.9"/>`).join('');
    mouth = line('M204 256 Q220 268 236 256', { sw: 4.5 });
  }

  const body = `
    <defs>${calicoPattern()}</defs>
    <!-- 鞋和裤子 -->
    ${shape(shoeL, '#3A302C', { sw: 5 })}
    ${shape(mirror(shoeL, 220), '#3A302C', { sw: 5 })}
    ${line('M148 566 Q176 576 206 564', { stroke: '#E8DCCB', sw: 4 })}
    ${line(mirror('M148 566 Q176 576 206 564', 220), { stroke: '#E8DCCB', sw: 4 })}
    ${shape(trousers, '#5E5868', { sw: 5 })}
    <!-- 大襟衫 -->
    ${shape(jacket, 'url(#calico)', { sw: 6 })}
    ${line('M204 290 Q248 314 292 324 L302 452', { sw: 4 })}
    ${frog(236, 305)}${frog(266, 317)}${frog(299, 362)}${frog(303, 412)}
    ${shape(sleeveL, 'url(#calico)', { sw: 6 })}
    ${shape(mirror(sleeveL, 220), 'url(#calico)', { sw: 6 })}
    <!-- 手和手帕 -->
    ${shape('M212 424 L242 426 L230 454 Z', '#FBF7F0', { sw: 3 })}
    <ellipse cx="206" cy="414" rx="20" ry="16" fill="${SKIN}" stroke="${INK}" stroke-width="4"/>
    <ellipse cx="234" cy="416" rx="20" ry="16" fill="${SKIN}" stroke="${INK}" stroke-width="4"/>
    ${shape(collar, '#36507A', { sw: 4 })}
    <!-- 发髻和玉簪 -->
    ${shape('M174 74 A46 46 0 1 1 266 74 A46 46 0 1 1 174 74 Z', HAIR, { sw: 6 })}
    ${line('M190 60 Q220 40 250 62 M186 84 Q220 70 254 86', { stroke: HAIR_SHADE, sw: 3.5 })}
    ${line('M164 50 L278 94', { stroke: INK, sw: 14 })}
    ${line('M164 50 L278 94', { stroke: '#3F9A7E', sw: 8 })}
    <circle cx="280" cy="95" r="10" fill="${P.jade}" stroke="${INK}" stroke-width="4"/>
    <!-- 耳朵、脸 -->
    <ellipse cx="118" cy="214" rx="14" ry="20" fill="${SKIN}" stroke="${INK}" stroke-width="4"/>
    <ellipse cx="322" cy="214" rx="14" ry="20" fill="${SKIN}" stroke="${INK}" stroke-width="4"/>
    ${shape('M118 190 A102 94 0 1 0 322 190 A102 94 0 1 0 118 190 Z', SKIN, { sw: 6 })}
    <!-- 头发 -->
    ${shape(hair, HAIR, { sw: 6 })}
    ${line('M140 152 Q172 110 222 98 M300 152 Q282 112 242 96 M264 124 Q258 100 236 84', { stroke: HAIR_SHADE, sw: 3.5 })}
    <!-- 脸上 -->
    <ellipse cx="152" cy="246" rx="22" ry="12" fill="${P.blush}" opacity="${blush}"/>
    <ellipse cx="288" cy="246" rx="22" ry="12" fill="${P.blush}" opacity="${blush}"/>
    ${line('M158 168 Q178 158 198 168', { stroke: '#8E8A9C', sw: 5 })}
    ${line(mirror('M158 168 Q178 158 198 168', 220), { stroke: '#8E8A9C', sw: 5 })}
    ${eyes}
    ${line('M215 236 Q220 241 225 236', { stroke: '#C98E72', sw: 3 })}
    ${mouth}
    <!-- 圆眼镜 -->
    <circle cx="180" cy="210" r="31" fill="#FFFFFF" fill-opacity="0.12" stroke="#8B6B4D" stroke-width="4.5"/>
    <circle cx="260" cy="210" r="31" fill="#FFFFFF" fill-opacity="0.12" stroke="#8B6B4D" stroke-width="4.5"/>
    ${line('M211 206 Q220 199 229 206 M149 206 L124 200 M291 206 L316 200', { stroke: '#8B6B4D', sw: 4 })}
    ${line('M166 194 Q172 188 180 187', { stroke: '#FFFFFF', sw: 4, opacity: 0.8 })}
    ${line('M246 194 Q252 188 260 187', { stroke: '#FFFFFF', sw: 4, opacity: 0.8 })}`;
  return svg(440, 600, body, OPTS);
}

export const PIECES = {
  grandma_wait: [() => grandma('wait'), 220, 440],
  grandma_happy: [() => grandma('happy'), 220, 440],
};
