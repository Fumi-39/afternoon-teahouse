// A 版界面：木牌、纸签、印章三种按钮底，点单气泡，耐心茶杯
// 两版样张共用点单气泡和耐心茶杯（界面元素按计划由小克用代码画）
import { INK, line, shape, svg } from './common.mjs';

const OPTS = { grain: 0.3, wobble: 3, ring: 5, bloom: 0.01 };

function btnWood() {
  const outer = 'M40 20 L560 20 Q584 20 584 44 L584 176 Q584 200 560 200 L40 200 Q16 200 16 176 L16 44 Q16 20 40 20 Z';
  const inner = 'M56 42 L544 42 Q562 42 562 60 L562 160 Q562 178 544 178 L56 178 Q38 178 38 160 L38 60 Q38 42 56 42 Z';
  return svg(600, 220, `
    <defs><linearGradient id="plankG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#E7BB80"/><stop offset="1" stop-color="#C98D4F"/></linearGradient></defs>
    ${shape(outer, '#8A5530', { sw: 7 })}
    ${shape(inner, 'url(#plankG)', { sw: 4 })}
    ${line('M70 80 Q200 70 330 84 T540 78 M60 120 Q220 112 360 124 T548 118 M80 150 Q240 144 400 156', { stroke: '#B07A44', sw: 3, opacity: 0.6 })}
    ${line('M60 54 L540 54', { stroke: '#F6D7A4', sw: 5, opacity: 0.85 })}
    <circle cx="40" cy="110" r="8" fill="#5E3A20"/><circle cx="560" cy="110" r="8" fill="#5E3A20"/>`, OPTS);
}

function btnPaper() {
  const paper = 'M34 44 L226 44 L230 400 L30 400 Z';
  return svg(260, 420, `
    <defs><linearGradient id="paperG" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FCF5E4"/><stop offset="1" stop-color="#F1E2C2"/></linearGradient></defs>
    ${shape(paper, 'url(#paperG)', { sw: 4 })}
    <rect x="52" y="96" width="156" height="286" fill="none" stroke="#C8432F" stroke-width="4" filter="url(#ink)"/>
    <rect x="60" y="104" width="140" height="270" fill="none" stroke="#C8432F" stroke-width="2" filter="url(#ink)"/>
    <circle cx="130" cy="74" r="10" fill="#E9D8B4" stroke="${INK}" stroke-width="4"/>
    ${line('M130 64 C104 10 156 10 130 64', { stroke: '#C8432F', sw: 6 })}`, { ...OPTS, wobble: 7 });
}

function btnSeal() {
  const sq = 'M54 30 L206 30 Q230 30 230 54 L230 206 Q230 230 206 230 L54 230 Q30 230 30 206 L30 54 Q30 30 54 30 Z';
  const inner = 'M66 50 L194 50 Q210 50 210 66 L210 194 Q210 210 194 210 L66 210 Q50 210 50 194 L50 66 Q50 50 66 50 Z';
  return svg(260, 260, `
    <defs>
      <filter id="stamp" x="-10%" y="-10%" width="120%" height="120%">
        <feTurbulence type="fractalNoise" baseFrequency="0.08" numOctaves="3" seed="21" result="n"/>
        <feDisplacementMap in="SourceGraphic" in2="n" scale="9" xChannelSelector="R" yChannelSelector="G" result="d"/>
        <feTurbulence type="fractalNoise" baseFrequency="0.05" numOctaves="2" seed="5" result="m"/>
        <feColorMatrix in="m" type="matrix" values="0 0 0 0 1  0 0 0 0 0.9  0 0 0 0 0.8  1.4 0 0 0 -0.75" result="spots"/>
        <feComposite in="spots" in2="d" operator="in" result="sp"/>
        <feMerge><feMergeNode in="d"/><feMergeNode in="sp"/></feMerge>
      </filter>
    </defs>
    <path d="${sq}" fill="#C8432F" filter="url(#stamp)"/>
    <path d="${inner}" fill="none" stroke="#F8EFD9" stroke-width="7" filter="url(#stamp)"/>`, OPTS);
}

/** 点单气泡：纸签一样的圆角框，下面一个小尖指向客人。里面的食物图由游戏摆进去 */
function bubble() {
  const d = 'M40 16 L340 16 Q364 16 364 40 L364 160 Q364 184 340 184 L210 184 L176 222 L172 184 L40 184 Q16 184 16 160 L16 40 Q16 16 40 16 Z';
  return svg(380, 236, `${shape(d, '#FFFBF0', { sw: 6 })}
    ${line('M36 30 L344 30', { stroke: '#FFFFFF', sw: 4, opacity: 0.8 })}`, OPTS);
}

/** 耐心茶杯：满的（有茶）和空的 */
function cup(full) {
  const body = 'M14 22 L86 22 Q84 74 50 78 Q16 74 14 22 Z';
  const tea = full ? `<path d="M20 30 L80 30 Q77 68 50 72 Q23 68 20 30 Z" fill="#9CBF5A" filter="url(#wash)"/>` : '';
  return svg(100, 100, `
    <ellipse cx="50" cy="86" rx="40" ry="9" fill="${full ? '#E9D8B4' : '#D8CDB8'}" stroke="${INK}" stroke-width="4"/>
    ${shape(body, full ? '#FBF6EC' : '#E8E1D3', { sw: 5 })}
    ${tea}
    <ellipse cx="50" cy="22" rx="36" ry="8" fill="${full ? '#C5DB8E' : '#F2ECE0'}" stroke="${INK}" stroke-width="4"/>
    ${line('M26 36 Q28 54 36 64', { stroke: '#FFFFFF', sw: 5, opacity: full ? 0.8 : 0.5 })}`, { ...OPTS, wobble: 2 });
}

export const PIECES = {
  btn_wood: [btnWood, 400, 600],
  btn_paper: [btnPaper, 120, 260],
  btn_seal: [btnSeal, 128, 260],
  bubble: [bubble, 300, 380],
  cup_full: [() => cup(true), 44, 100],
  cup_empty: [() => cup(false), 44, 100],
};
