// Falling food for Catch the Halal, the same shapes as the web prototype, as SVG (60×60, centred).
import type { Food } from './engine';

const O = '#1b1b1b';
const ol = (w = 3) => `stroke="${O}" stroke-width="${w}" stroke-linejoin="round"`;
const wrap = (body: string) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 60 60">${body}</svg>`;

export const FOOD_XML: Record<Food, string> = {
  Dates: wrap(`<ellipse cx="22" cy="32" rx="8" ry="15" fill="#7a3e1d" ${ol()} transform="rotate(-23 22 32)"/><ellipse cx="38" cy="32" rx="8" ry="15" fill="#7a3e1d" ${ol()} transform="rotate(23 38 32)"/>`),
  Apple: wrap(`<circle cx="30" cy="34" r="17" fill="#e8434f" ${ol()}/><path d="M30 18 L32 10" stroke="${O}" stroke-width="3" stroke-linecap="round"/><ellipse cx="38" cy="13" rx="7" ry="4" fill="#2f8f46" ${ol(2)} transform="rotate(-29 38 13)"/>`),
  Milk: wrap(`<path d="M17 24 L30 10 L43 24 Z" fill="#fff" ${ol()}/><rect x="17" y="24" width="26" height="28" rx="3" fill="#fff" ${ol()}/><rect x="18.5" y="32" width="23" height="9" fill="#4a90d9"/>`),
  Bread: wrap(`<path d="M12 46 L12 28 A18 18 0 0 1 48 28 L48 46 Z" fill="#e0a458" ${ol()}/><path d="M20 20 L26 26 M27 20 L33 26 M34 20 L40 26" stroke="${O}" stroke-width="2" stroke-linecap="round"/>`),
  Rice: wrap(`<path d="M15 28 A15 15 0 0 1 45 28 Z" fill="#fff" ${ol()}/><path d="M11 28 L49 28 Q46 48 30 48 Q14 48 11 28 Z" fill="#4a90d9" ${ol()}/>`),
  Wine: wrap(`<rect x="25" y="6" width="10" height="14" rx="2" fill="#5a1220" ${ol()}/><path d="M25 18 Q18 22 18 30 L18 52 L42 52 L42 30 Q42 22 35 18 Z" fill="#7b1a2c" ${ol()}/><rect x="21" y="32" width="18" height="10" rx="2" fill="#f1e1c6"/>`),
  Beer: wrap(`<path d="M40 24 A8 8 0 0 1 40 42" fill="none" stroke="${O}" stroke-width="4"/><rect x="16" y="18" width="24" height="32" rx="4" fill="#f2a922" ${ol()}/><circle cx="21" cy="17" r="7" fill="#fff" ${ol(2)}/><circle cx="30" cy="14" r="7" fill="#fff" ${ol(2)}/><circle cx="38" cy="17" r="7" fill="#fff" ${ol(2)}/>`),
  Pork: wrap(`<path d="M22 20 L12 12 L14 26 Z" fill="#f4a3b4" ${ol()}/><path d="M38 20 L48 12 L46 26 Z" fill="#f4a3b4" ${ol()}/><circle cx="30" cy="32" r="18" fill="#f7b6c2" ${ol()}/><ellipse cx="30" cy="38" rx="8" ry="6" fill="#ee8fa3" ${ol(2)}/><circle cx="27" cy="38" r="1.6" fill="${O}"/><circle cx="33" cy="38" r="1.6" fill="${O}"/><circle cx="23" cy="26" r="2.4" fill="${O}"/><circle cx="37" cy="26" r="2.4" fill="${O}"/>`),
};

export const WARN_XML = wrap(`<path d="M30 8 L52 48 L8 48 Z" fill="#e8434f" ${ol()}/><text x="30" y="44" text-anchor="middle" font-family="sans-serif" font-weight="700" font-size="24" fill="#fff">!</text>`);
