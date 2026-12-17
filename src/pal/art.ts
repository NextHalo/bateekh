// bateekh pals, drawn as SVG text and shown with react-native-svg's SvgXml. Same art as the web demo.
export type Mood = 'happy' | 'excited' | 'worried' | 'thinking' | 'sleepy';
const O = '#1C1C1C';
const ol = `stroke="${O}" stroke-width="3" stroke-linejoin="round"`;
let uid = 0;
const RIG: Record<string, { ey: number; my: number; acc: Record<string, number> }> = {
  melon: { ey: 58, my: 80, acc: { shades: 2, scarf: -2, keffiyeh: -2, kufi: -2, eid: -4 } },
  camel: { ey: 58, my: 84, acc: {} },
  olive: { ey: 60, my: 82, acc: { kufi: -4, crown: -2 } },
  bird: { ey: 56, my: 0, acc: { shades: -2 } },
  lamp: { ey: 64, my: 84, acc: { kufi: -14, crown: -14, shades: 6 } },
  cat: { ey: 62, my: 82, acc: { shades: 4, crown: 2 } },
  champ: { ey: 58, my: 80, acc: { shades: 2, scarf: -2, keffiyeh: -2, kufi: -2, eid: -4 } },
};
/** One gem colour per month, so each month's champion pal is its own 1-of-1. */
const GEMS = ['#E03131', '#7048E8', '#1C7ED6', '#0CA678', '#F08C00', '#D6336C', '#15AABF', '#5C940D', '#AE3EC9', '#E8590C', '#364FC7', '#C2255C'];
export const isChampion = (char: string) => /^champ-\d{4}-\d{2}$/.test(char);
function champBody(char: string) {
  const [y, m] = char.slice(6).split('-').map(Number);
  const gem = GEMS[(m - 1 + (y % 3) * 5) % 12];
  const id = 'gm' + ++uid;
  return `<defs><clipPath id="${id}"><circle cx="60" cy="66" r="40"/></clipPath><radialGradient id="${id}g" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#FFF3BF"/><stop offset=".55" stop-color="#FCC419"/><stop offset="1" stop-color="#E8A100"/></radialGradient></defs>
<ellipse cx="22" cy="74" rx="8" ry="11" fill="#FCC419" ${ol} transform="rotate(30 22 74)"/><ellipse cx="98" cy="70" rx="8" ry="11" fill="#FCC419" ${ol} transform="rotate(-35 98 70)"/>
<ellipse cx="46" cy="107" rx="9" ry="6" fill="#E8A100" ${ol}/><ellipse cx="74" cy="107" rx="9" ry="6" fill="#E8A100" ${ol}/>
<circle cx="60" cy="66" r="40" fill="url(#${id}g)"/>
<g clip-path="url(#${id})" fill="none" stroke="#C77D00" stroke-width="6" stroke-linejoin="round" opacity=".8"><path d="M30 24 l-5 10 5 10 -5 10 5 10 -5 10 5 10 -5 10 5 10"/><path d="M50 22 l-5 10 5 10 -5 10 5 10 -5 10 5 10 -5 10 5 10"/><path d="M70 22 l5 10 -5 10 5 10 -5 10 5 10 -5 10 5 10 -5 10"/><path d="M90 24 l5 10 -5 10 5 10 -5 10 5 10 -5 10 5 10 -5 10"/></g>
<circle cx="60" cy="66" r="40" fill="none" ${ol}/>
<path d="M38 30 L42 12 L51 24 L60 8 L69 24 L78 12 L82 30 Z" fill="#FCC419" ${ol}/><circle cx="60" cy="22" r="5" fill="${gem}" ${ol} stroke-width="2"/><circle cx="44" cy="25" r="2.6" fill="${gem}"/><circle cx="76" cy="25" r="2.6" fill="${gem}"/>
<path d="M12 24l2.5 6 6 2.5-6 2.5-2.5 6-2.5-6-6-2.5 6-2.5zM108 46l2 4.5 4.5 2-4.5 2-2 4.5-2-4.5-4.5-2 4.5-2z" fill="#FFF3BF" ${ol} stroke-width="1.2"/>`;
}
const BODY: Record<string, (ear: number) => string> = {
  melon: () => {
    const id = 'wm' + ++uid;
    return `<defs><clipPath id="${id}"><circle cx="60" cy="66" r="40"/></clipPath></defs>
<path d="M60 28 Q58 18 63 12" stroke="${O}" stroke-width="3.5" fill="none" stroke-linecap="round"/><path d="M63 16 Q76 6 86 14 Q76 24 63 16 Z" fill="#6BBF6B" ${ol}/>
<ellipse cx="22" cy="74" rx="8" ry="11" fill="#6BBF6B" ${ol} transform="rotate(30 22 74)"/><ellipse cx="98" cy="70" rx="8" ry="11" fill="#6BBF6B" ${ol} transform="rotate(-35 98 70)"/>
<ellipse cx="46" cy="107" rx="9" ry="6" fill="#6BBF6B" ${ol}/><ellipse cx="74" cy="107" rx="9" ry="6" fill="#6BBF6B" ${ol}/>
<circle cx="60" cy="66" r="40" fill="#6BBF6B"/>
<g clip-path="url(#${id})" fill="none" stroke="#2E7D3A" stroke-width="6" stroke-linejoin="round"><path d="M30 24 l-5 10 5 10 -5 10 5 10 -5 10 5 10 -5 10 5 10"/><path d="M50 22 l-5 10 5 10 -5 10 5 10 -5 10 5 10 -5 10 5 10"/><path d="M70 22 l5 10 -5 10 5 10 -5 10 5 10 -5 10 5 10 -5 10"/><path d="M90 24 l5 10 -5 10 5 10 -5 10 5 10 -5 10 5 10 -5 10"/></g>
<circle cx="60" cy="66" r="40" fill="none" ${ol}/>`;
  },
  camel: (ear) => `<ellipse cx="60" cy="30" rx="20" ry="13" fill="#D9A25F" ${ol} data-hump/><ellipse cx="28" cy="42" rx="8" ry="12" fill="#D9A25F" ${ol} transform="rotate(-${ear} 28 42)"/><ellipse cx="92" cy="42" rx="8" ry="12" fill="#D9A25F" ${ol} transform="rotate(${ear} 92 42)"/>
<ellipse cx="44" cy="108" rx="11" ry="6" fill="#C98F4E" ${ol}/><ellipse cx="76" cy="108" rx="11" ry="6" fill="#C98F4E" ${ol}/><ellipse cx="60" cy="66" rx="38" ry="38" fill="#E8B878" ${ol}/><ellipse cx="60" cy="82" rx="16" ry="11" fill="#F6DDB5"/><circle cx="54" cy="79" r="1.8" fill="#8A5A2B"/><circle cx="66" cy="79" r="1.8" fill="#8A5A2B"/>`,
  olive: () => `<path d="M60 28 Q62 18 66 12" stroke="${O}" stroke-width="3" fill="none" stroke-linecap="round"/><ellipse cx="78" cy="14" rx="13" ry="5" fill="#5C8A2E" ${ol} transform="rotate(-20 78 14)"/><ellipse cx="46" cy="16" rx="11" ry="4.5" fill="#6FA03A" ${ol} transform="rotate(25 46 16)"/>
<ellipse cx="46" cy="108" rx="10" ry="5" fill="#556B1F" ${ol}/><ellipse cx="74" cy="108" rx="10" ry="5" fill="#556B1F" ${ol}/><ellipse cx="60" cy="68" rx="36" ry="42" fill="#7A8B2E" ${ol}/><ellipse cx="46" cy="48" rx="8" ry="13" fill="#9AAD45" opacity=".6"/>`,
  bird: () => `<path d="M50 94 L44 112 M60 96 L60 114 M70 94 L76 112" stroke="${O}" stroke-width="7" stroke-linecap="round"/><ellipse cx="22" cy="72" rx="12" ry="22" fill="#1B2A4A" ${ol} transform="rotate(20 22 72)"/><ellipse cx="98" cy="72" rx="12" ry="22" fill="#1B2A4A" ${ol} transform="rotate(-20 98 72)"/>
<circle cx="60" cy="66" r="36" fill="#2F4F8F" ${ol}/><ellipse cx="60" cy="44" rx="24" ry="12" fill="#3A86A8" opacity=".8"/><ellipse cx="60" cy="88" rx="18" ry="10" fill="#6A4C9C" opacity=".6"/><circle cx="30" cy="80" r="5" fill="#F08C00" ${ol}/><circle cx="90" cy="80" r="5" fill="#F08C00" ${ol}/>
<path d="M55 70 Q80 72 100 98 Q78 79 55 76 Z" fill="${O}" stroke="#F4D35E" stroke-width="1.6" stroke-linejoin="round"/>`,
  lamp: () => `<path d="M48 22 Q60 6 72 22" stroke="${O}" stroke-width="3" fill="none"/><path d="M40 34 L60 20 L80 34 Z" fill="#C98A1B" ${ol}/><path d="M34 34 H86 L96 50 V92 L86 106 H34 L24 92 V50 Z" fill="#E9B949" ${ol}/>
<rect x="34" y="42" width="52" height="56" rx="14" fill="#FFF4DB" ${ol}/><path d="M44 106 L50 114 H70 L76 106 Z" fill="#C98A1B" ${ol}/>`,
  cat: () => `<path d="M26 46 L30 14 L52 32 Z" fill="#8E99A6" ${ol}/><path d="M94 46 L90 14 L68 32 Z" fill="#8E99A6" ${ol}/><path d="M33 37 L34 23 L45 32 Z" fill="#F2A08B"/><path d="M87 37 L86 23 L75 32 Z" fill="#F2A08B"/>
<ellipse cx="44" cy="108" rx="11" ry="6" fill="#7B8794" ${ol}/><ellipse cx="76" cy="108" rx="11" ry="6" fill="#7B8794" ${ol}/><circle cx="60" cy="68" r="38" fill="#9AA5B1" ${ol}/><path d="M64 34 A9 9 0 1 0 64 48 A7 7 0 1 1 64 34 Z" fill="#E9B949"/>
<path d="M57 76 h6 l-3 4 z" fill="#E8708A"/><path d="M34 78 H16 M34 83 H18 M86 78 H104 M86 83 H102" stroke="${O}" stroke-width="1.8" stroke-linecap="round"/>`,
};
export const EX: Record<string, string> = {
  bells: `<path d="M30 92 Q60 108 90 92" stroke="${O}" stroke-width="2.5" fill="none"/><g fill="#E9B949" ${ol} stroke-width="2"><path d="M35 96 a5 5 0 0 1 10 0 v4 h-10z"/><path d="M55 101 a5 5 0 0 1 10 0 v4 h-10z"/><path d="M75 96 a5 5 0 0 1 10 0 v4 h-10z"/></g>`,
  basket: `<g><circle cx="99" cy="82" r="3.4" fill="#6B3B1F"/><circle cx="106" cy="81" r="3.4" fill="#7A4B2A"/><circle cx="111" cy="84" r="3" fill="#6B3B1F"/><path d="M92 85 H116 L112 104 H96 Z" fill="#D9A25F" ${ol} stroke-width="2"/><path d="M94 92 H114 M95 98 H113 M100 86 V104 M106 86 V104" stroke="${O}" stroke-width="1"/></g>`,
  saddle: `<path d="M36 34 Q60 6 84 34 L86 40 Q60 26 34 40 Z" fill="#D64545" ${ol} stroke-width="2"/><path d="M40 33 Q60 14 80 33" stroke="#E9B949" stroke-width="2" fill="none" stroke-dasharray="3 3"/><g stroke="${O}" stroke-width="2"><path d="M36 40v7M46 36v7M60 33v7M74 36v7M84 40v7"/></g><g fill="#E9B949" ${ol} stroke-width="1.2"><circle cx="36" cy="48" r="2.5"/><circle cx="46" cy="44" r="2.5"/><circle cx="60" cy="41" r="2.5"/><circle cx="74" cy="44" r="2.5"/><circle cx="84" cy="48" r="2.5"/></g>`,
  mint: `<ellipse cx="44" cy="24" rx="11" ry="6" fill="#40C057" ${ol} stroke-width="2.2" transform="rotate(-25 44 24)"/><ellipse cx="36" cy="34" rx="9" ry="5" fill="#69DB7C" ${ol} stroke-width="2.2" transform="rotate(-45 36 34)"/><path d="M38 26 L50 22 M32 36 L40 32" stroke="${O}" stroke-width="1"/>`,
  tatreez: `<path d="M24 50 Q60 20 96 50" stroke="${O}" stroke-width="10" fill="none" stroke-linecap="round"/><path d="M24 50 Q60 20 96 50" stroke="#D64545" stroke-width="4" fill="none" stroke-dasharray="3 4" stroke-linecap="round"/>`,
  key: `<g transform="translate(-12 -10) scale(1.12)"><circle cx="104" cy="58" r="8" fill="none" stroke="${O}" stroke-width="4.5"/><circle cx="104" cy="58" r="3" fill="#E9B949"/><rect x="101.8" y="65" width="4.5" height="34" rx="2" fill="${O}"/><rect x="106" y="88" width="7" height="4" fill="${O}"/><rect x="106" y="94" width="5" height="4" fill="${O}"/></g>`,
  wreath: `<g fill="#5C8A2E" ${ol} stroke-width="1.5"><ellipse cx="30" cy="38" rx="7" ry="3.5" transform="rotate(-50 30 38)"/><ellipse cx="38" cy="30" rx="7" ry="3.5" transform="rotate(-35 38 30)"/><ellipse cx="48" cy="25" rx="7" ry="3.5" transform="rotate(-15 48 25)"/><ellipse cx="72" cy="25" rx="7" ry="3.5" transform="rotate(15 72 25)"/><ellipse cx="82" cy="30" rx="7" ry="3.5" transform="rotate(35 82 30)"/><ellipse cx="90" cy="38" rx="7" ry="3.5" transform="rotate(50 90 38)"/></g>`,
  oil: `<g><path d="M98 80 h10 v4 q6 3 6 12 q0 10 -11 10 q-11 0 -11 -10 q0 -9 6 -12z" fill="#E0B92E" ${ol} stroke-width="2"/><rect x="99" y="75" width="8" height="5" rx="1" fill="${O}"/><path d="M103 90 q-3 4 0 7 q3 -3 0 -7z" fill="#FFF4DB"/></g>`,
  harvest: `<g><circle cx="14" cy="88" r="3.4" fill="#556B1F"/><circle cx="21" cy="87" r="3.4" fill="${O}"/><circle cx="27" cy="89" r="3.4" fill="#7A8B2E"/><path d="M6 90 H34 L30 110 H10 Z" fill="#D9A25F" ${ol} stroke-width="2"/><path d="M8 97 H32 M9 103 H31 M15 90 V110 M23 90 V110" stroke="${O}" stroke-width="1"/><path d="M8 90 Q20 74 32 90" stroke="${O}" stroke-width="2" fill="none"/></g>`,
  nectar: `<g ${ol} stroke-width="1.5"><circle cx="104" cy="104" r="4.5" fill="#F03E3E"/><circle cx="111" cy="100" r="4.5" fill="#F03E3E"/><circle cx="111" cy="108" r="4.5" fill="#F03E3E"/><circle cx="97" cy="100" r="4.5" fill="#F03E3E"/><circle cx="104" cy="112" r="4.5" fill="#F03E3E"/><circle cx="104" cy="104" r="3" fill="#FCC419"/></g>`,
  halo: `<g stroke="#FAB005" stroke-width="3.5" stroke-linecap="round"><path d="M60 4v8M36 10l5 7M84 10l-5 7M20 24l7 4M100 24l-7 4"/></g>`,
  rainbow: `<g opacity=".9" fill="none" stroke-width="3"><path d="M14 64 Q22 56 28 66" stroke="#7048E8"/><path d="M14 72 Q22 64 30 74" stroke="#1098AD"/><path d="M16 80 Q24 72 30 82" stroke="#37B24D"/><path d="M106 64 Q98 56 92 66" stroke="#7048E8"/><path d="M106 72 Q98 64 90 74" stroke="#1098AD"/><path d="M104 80 Q96 72 90 82" stroke="#37B24D"/></g>`,
  crescent: `<path d="M64 0 A8 8 0 1 0 64 14 A6 6 0 1 1 64 0 Z" fill="#FCC419" ${ol} stroke-width="1.5"/>`,
  garland: `<path d="M14 38 Q60 56 106 38" stroke="${O}" stroke-width="1.5" fill="none"/><g fill="#FCC419" ${ol} stroke-width="1"><path d="M26 44l2 4 4 .5-3 3 1 4-4-2-4 2 1-4-3-3 4-.5z"/><path d="M60 50l2 4 4 .5-3 3 1 4-4-2-4 2 1-4-3-3 4-.5z"/><path d="M94 44l2 4 4 .5-3 3 1 4-4-2-4 2 1-4-3-3 4-.5z"/></g>`,
  glass: `<g opacity=".9" ${ol} stroke-width="2"><path d="M24 52 L34 46 V96 L24 90 Z" fill="#4DABF7"/><path d="M96 52 L86 46 V96 L96 90 Z" fill="#F06595"/></g>`,
  collar: `<path d="M30 96 Q60 110 90 96 L89 102 Q60 116 31 102 Z" fill="#364FC7" ${ol} stroke-width="2"/><path d="M60 106l2.5 5 5.5.7-4 3.8 1 5.5-5-2.6-5 2.6 1-5.5-4-3.8 5.5-.7z" fill="#FCC419" ${ol} stroke-width="1"/>`,
  nightcap: `<path d="M30 40 Q50 8 90 26 Q108 36 106 58 L98 54 Q98 40 86 36 Q64 30 30 40 Z" fill="#364FC7" ${ol} stroke-width="2.2"/><circle cx="104" cy="60" r="6" fill="#fff" ${ol} stroke-width="2"/><g fill="#FCC419"><circle cx="58" cy="22" r="1.8"/><circle cx="74" cy="26" r="1.8"/></g>`,
  cloud: `<g fill="#EAF2FB" ${ol} stroke-width="2"><ellipse cx="60" cy="110" rx="50" ry="9"/><circle cx="30" cy="106" r="9"/><circle cx="90" cy="106" r="9"/></g>`,
};
export const ACC: Record<string, string> = {
  scarf: `<path d="M28 94 Q60 108 92 94 L90 102 Q60 116 30 102 Z" fill="#E8505B" ${ol} stroke-width="2.2"/><rect x="68" y="100" width="10" height="16" rx="3" fill="#E8505B" ${ol} stroke-width="2.2"/>`,
  shades: `<rect x="33" y="49" width="24" height="16" rx="7" fill="${O}"/><rect x="63" y="49" width="24" height="16" rx="7" fill="${O}"/><path d="M57 55h6" stroke="${O}" stroke-width="3"/><path d="M37 53 l5 0" stroke="#fff" stroke-width="2" stroke-linecap="round"/>`,
  kufi: `<path d="M36 36 Q60 10 84 36 Z" fill="#fff" ${ol} stroke-width="2.5"/><path d="M42 32h36M48 26h24" stroke="#2E7D3A" stroke-width="1.5" stroke-dasharray="3 3"/>`,
  lantern: `<path d="M104 70v6" stroke="${O}" stroke-width="2"/><path d="M98 78h12l2 5v10l-2 5H98l-2-5V83z" fill="#E9B949" ${ol} stroke-width="2"/><circle cx="104" cy="88" r="3" fill="#FFF4DB"/>`,
  crown: `<path d="M42 24 L46 8 L54 18 L60 4 L66 18 L74 8 L78 24 Z" fill="#FCC419" ${ol} stroke-width="2.5"/>`,
  eid: `<path d="M30 98 Q60 120 90 98 L94 118 L26 118 Z" fill="#2E7D3A" ${ol} stroke-width="2.2"/><path d="M50 104 L60 112 L70 104" stroke="#FCC419" stroke-width="2" fill="none"/>`,
  keffiyeh: `<path d="M26 92 Q60 110 94 92 L92 104 Q60 120 28 104 Z" fill="#fff" ${ol} stroke-width="2.2"/><path d="M34 98 l6 4 6-4 6 4 6-4 6 4 6-4 6 4 6-4 6 4" stroke="${O}" stroke-width="1.6" fill="none"/><rect x="70" y="102" width="10" height="16" rx="2" fill="#fff" ${ol} stroke-width="2"/>`,
};
export function palSvg(size: number, mood: Mood = 'happy', worn: string | null = null, char = 'melon', evolved = false, label = '', extra: string | null = null): string {
  const champ = isChampion(char);
  const c = champ ? 'champ' : RIG[char] ? char : 'melon', rig = RIG[c];
  const ey = rig.ey;
  const sw = `stroke="${O}" stroke-width="3" fill="none" stroke-linecap="round"`;
  // googly eyes: white with outline, big pupils looking slightly in
  const eye = (x: number, dx: number) => mood === 'sleepy'
    ? `<path d="M${x - 7} ${ey} Q${x} ${ey + 6} ${x + 7} ${ey}" ${sw}/>`
    : `<circle cx="${x}" cy="${ey}" r="${mood === 'excited' ? 10.5 : 9.5}" fill="#fff" ${ol} stroke-width="2.6"/><circle cx="${x + dx}" cy="${ey + (mood === 'worried' ? 2 : 1)}" r="${mood === 'worried' ? 4.5 : 5.8}" fill="${O}"/><circle cx="${x + dx + 2}" cy="${ey - 2}" r="2" fill="#fff"/>`;
  const zz = mood === 'sleepy' ? `<text x="92" y="26" font-size="16" font-weight="900" fill="${O}" font-family="sans-serif">z</text><text x="103" y="14" font-size="11" font-weight="900" fill="${O}" font-family="sans-serif">z</text>` : '';
  const brows = mood === 'worried' ? `<path d="M36 ${ey - 15} L52 ${ey - 11}M84 ${ey - 15} L68 ${ey - 11}" ${sw}/>` : '';
  const mouths: Record<string, string> = {
    happy: `<path d="M52 82 Q60 92 68 82 Z" fill="${O}" ${ol} stroke-width="2"/><path d="M56 86 Q60 90 64 86" fill="#EE6372"/>`,
    excited: `<path d="M50 80 Q60 96 70 80 Z" fill="${O}" ${ol} stroke-width="2"/><path d="M54 86 Q60 93 66 86" fill="#EE6372"/>`,
    worried: `<path d="M52 88 Q60 80 68 88" ${sw}/>`, thinking: `<path d="M53 85 L67 85" ${sw}/>`, sleepy: `<ellipse cx="60" cy="85" rx="3.5" ry="4" fill="${O}"/>`,
  };
  const mouth = rig.my ? `<g transform="translate(0 ${rig.my - 84})">${mouths[mood] || mouths.happy}</g>` : '';
  const blush = (mood === 'happy' || mood === 'excited') && c !== 'bird' ? `<ellipse cx="34" cy="${ey + 15}" rx="6.5" ry="4" fill="#F4A3A6" opacity=".85"/><ellipse cx="86" cy="${ey + 15}" rx="6.5" ry="4" fill="#F4A3A6" opacity=".85"/>` : '';
  let body = champ ? champBody(char) : BODY[c](mood === 'worried' ? 50 : 30);
  if (c === 'camel' && worn === 'crown') body = body.replace(/<ellipse[^>]*data-hump\/>/, '');
  const acc = worn && ACC[worn] ? `<g transform="translate(0 ${rig.acc[worn] || 0})">${ACC[worn]}</g>` : '';
  const glow = evolved ? `<circle cx="60" cy="64" r="57" fill="#FFE8A3" opacity=".6"/><path d="M14 30l3 7 7 3-7 3-3 7-3-7-7-3 7-3zM104 52l2 5 5 2-5 2-2 5-2-5-5-2 5-2zM98 8l2 4 4 2-4 2-2 4-2-4-4-2 4-2z" fill="#FCC419" ${ol} stroke-width="1.2"/>` : '';
  const back = extra === 'cloud' || extra === 'halo' ? EX[extra] : '', ex = extra && EX[extra] && !back ? EX[extra] : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" width="${size}" height="${size}">${glow}${back}${body}${brows}${eye(46, 1.5)}${eye(74, -1.5)}${zz}${blush}${mouth}${acc}${ex}</svg>`;
}
// Small watermelon slice icon (for the "Boycotted" tile and logo use)
export const sliceSvg = (size: number) => `<svg viewBox="0 0 60 40" width="${size}" height="${Math.round(size * 0.67)}"><path d="M4 6 H56 A26 26 0 0 1 4 6 Z" fill="#2F9E44" ${ol}/><path d="M10 6 H50 A20 20 0 0 1 10 6 Z" fill="#F1F8E9"/><path d="M13 6 H47 A17 17 0 0 1 13 6 Z" fill="#E03131"/><g fill="${O}"><ellipse cx="22" cy="12" rx="1.6" ry="2.6"/><ellipse cx="38" cy="12" rx="1.6" ry="2.6"/><ellipse cx="30" cy="17" rx="1.6" ry="2.6"/></g><path d="M4 6 H56" ${ol}/></svg>`;
