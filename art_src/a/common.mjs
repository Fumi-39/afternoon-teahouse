// A 版（小克用代码画）的公用部分：颜色、水彩滤镜
// 所有图都用同一套滤镜，保证质感一致；参数是样张阶段的草稿，选定风格后写进 STYLE.md

export const INK = '#4A2E1C'; // 深茶褐描边，不用纯黑

export const P = {
  ink: INK,
  paper: '#FBF3E4',
  cream: '#F6E9CF',
  apricot: '#F2C27B',
  honey: '#D9A066',
  wood: '#A86F42',
  woodDark: '#6B4426',
  woodDeep: '#4A2E1C',
  jade: '#2F7F6F',
  celadon: '#8FC1AA',
  vermilion: '#C8432F',
  skin: '#F8DCC4',
  blush: '#F19C8A',
};

/**
 * 水彩滤镜
 * - wash：给色块用。边缘轻微抖动（手绘感）、边缘一圈颜料堆积（水彩特征）、内部深浅不匀（晕染）
 * - ink：给描边用。只做轻微抖动
 * - paper：整张图最后叠一层纸纹
 * grain 是纸纹的频率：图最后缩得越小，频率要越低，缩小后颗粒看起来才一样大
 */
export function filters({ seed = 4, wobble = 5, ring = 4, grain = 0.6, bloom = 0.012, region = null } = {}) {
  // region：整张画布那么大的背景图要把滤镜范围固定成画布大小，否则渲染工具在画布边缘会出错
  const r = region ? `filterUnits="userSpaceOnUse" x="0" y="0" width="${region[0]}" height="${region[1]}"` : '';
  const washR = r || 'x="-15%" y="-15%" width="130%" height="130%"';
  const inkR = r || 'x="-10%" y="-10%" width="120%" height="120%"';
  const paperR = r || 'x="-5%" y="-5%" width="110%" height="110%"';
  return `
  <filter id="wash" ${washR} color-interpolation-filters="sRGB">
    <feTurbulence type="fractalNoise" baseFrequency="0.03" numOctaves="2" seed="${seed}" result="warp"/>
    <feDisplacementMap in="SourceGraphic" in2="warp" scale="${wobble}" xChannelSelector="R" yChannelSelector="G" result="wob"/>
    <feColorMatrix in="wob" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0" result="a"/>
    <feMorphology in="a" operator="erode" radius="${ring}" result="ae"/>
    <feComposite in="a" in2="ae" operator="out" result="ringA"/>
    <feGaussianBlur in="ringA" stdDeviation="${ring * 0.6}" result="ringSoft"/>
    <feFlood flood-color="#6B3D1C" flood-opacity="0.30" result="ringColor"/>
    <feComposite in="ringColor" in2="ringSoft" operator="in" result="ringTint0"/>
    <feComposite in="ringTint0" in2="wob" operator="in" result="ringTint"/>
    <feTurbulence type="fractalNoise" baseFrequency="${bloom}" numOctaves="2" seed="${seed + 3}" result="bloomN"/>
    <feColorMatrix in="bloomN" type="matrix" values="0 0 0 0 1  0 0 0 0 0.97  0 0 0 0 0.9  0.7 0 0 0 -0.28" result="bloomC"/>
    <feComposite in="bloomC" in2="wob" operator="in" result="bloomIn"/>
    <feMerge><feMergeNode in="wob"/><feMergeNode in="bloomIn"/><feMergeNode in="ringTint"/></feMerge>
  </filter>
  <filter id="washb" x="-15%" y="-15%" width="130%" height="130%" color-interpolation-filters="sRGB">
    <feTurbulence type="fractalNoise" baseFrequency="0.03" numOctaves="2" seed="${seed}" result="warp"/>
    <feDisplacementMap in="SourceGraphic" in2="warp" scale="${wobble}" xChannelSelector="R" yChannelSelector="G" result="wob"/>
    <feColorMatrix in="wob" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0" result="a"/>
    <feMorphology in="a" operator="erode" radius="${ring}" result="ae"/>
    <feComposite in="a" in2="ae" operator="out" result="ringA"/>
    <feGaussianBlur in="ringA" stdDeviation="${ring * 0.6}" result="ringSoft"/>
    <feFlood flood-color="#6B3D1C" flood-opacity="0.30" result="ringColor"/>
    <feComposite in="ringColor" in2="ringSoft" operator="in" result="ringTint0"/>
    <feComposite in="ringTint0" in2="wob" operator="in" result="ringTint"/>
    <feTurbulence type="fractalNoise" baseFrequency="${bloom}" numOctaves="2" seed="${seed + 3}" result="bloomN"/>
    <feColorMatrix in="bloomN" type="matrix" values="0 0 0 0 1  0 0 0 0 0.97  0 0 0 0 0.9  0.7 0 0 0 -0.28" result="bloomC"/>
    <feComposite in="bloomC" in2="wob" operator="in" result="bloomIn"/>
    <feMerge><feMergeNode in="wob"/><feMergeNode in="bloomIn"/><feMergeNode in="ringTint"/></feMerge>
  </filter>
  <filter id="ink" ${inkR}>
    <feTurbulence type="fractalNoise" baseFrequency="0.018" numOctaves="1" seed="${seed + 1}" result="w"/>
    <feDisplacementMap in="SourceGraphic" in2="w" scale="${wobble * 0.5}" xChannelSelector="R" yChannelSelector="G"/>
  </filter>
  <filter id="inkb" x="-10%" y="-10%" width="120%" height="120%">
    <feTurbulence type="fractalNoise" baseFrequency="0.018" numOctaves="1" seed="${seed + 1}" result="w"/>
    <feDisplacementMap in="SourceGraphic" in2="w" scale="${wobble * 0.5}" xChannelSelector="R" yChannelSelector="G"/>
  </filter>
  <filter id="paper" ${paperR} color-interpolation-filters="sRGB">
    <feTurbulence type="fractalNoise" baseFrequency="${grain}" numOctaves="2" seed="${seed + 9}" result="n"/>
    <feColorMatrix in="n" type="matrix" values="0 0 0 0 0.35  0 0 0 0 0.22  0 0 0 0 0.12  0.26 0 0 0 -0.11" result="g"/>
    <feComposite in="g" in2="SourceGraphic" operator="in" result="gi"/>
    <feMerge><feMergeNode in="SourceGraphic"/><feMergeNode in="gi"/></feMerge>
  </filter>
  <filter id="soft" x="-20%" y="-20%" width="140%" height="140%">
    <feGaussianBlur stdDeviation="6"/>
  </filter>`;
}

/** 包成一张完整的 SVG */
export function svg(w, h, body, opts) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs>${filters(opts)}</defs>
  <g filter="url(#paper)">${body}</g>
</svg>`;
}

/** 一个色块：先用 wash 滤镜画颜色，描边另外画（不受晕染影响，粗细统一） */
export function shape(d, fill, { stroke = INK, sw = 6, wash = true, opacity = 1, extra = '', bbox = false } = {}) {
  // bbox：图形在旋转过的组里时用，滤镜范围按图形自身算
  const b = bbox ? 'b' : '';
  const f = wash ? ` filter="url(#wash${b})"` : '';
  const s = stroke ? `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round" stroke-linecap="round" filter="url(#ink${b})"/>` : '';
  return `<path d="${d}" fill="${fill}" opacity="${opacity}"${f} ${extra}/>${s}`;
}

/** 一条线（描边、褶子、纹理） */
export function line(d, { stroke = INK, sw = 4, opacity = 1 } = {}) {
  return `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" opacity="${opacity}" filter="url(#ink)"/>`;
}

/** 以 cx 为轴左右镜像一段路径里的所有 x 坐标（只支持绝对坐标的 M L C Q Z） */
export function mirror(d, cx) {
  return d.replace(/([MLCQ])([^MLCQZ]*)/g, (_, cmd, args) => {
    const nums = args.trim().split(/[\s,]+/).filter(Boolean).map(Number);
    const out = nums.map((v, i) => (i % 2 === 0 ? +(2 * cx - v).toFixed(1) : v));
    return `${cmd}${out.join(' ')} `;
  });
}
