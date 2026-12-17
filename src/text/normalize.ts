// Unicode-aware matching keys. Used for ingredients, brands and community reports.
// Keeps letters and digits of every script (Latin, Arabic, Urdu, Turkish...), removes accents
// and Arabic diacritics, unifies Arabic/Persian/Urdu letter variants and numerals.
// An empty key means "nothing to match on" and must never be used as a lookup.

const ARABIC_VARIANTS: [RegExp, string][] = [
  [/[أإآٱ]/g, 'ا'], // alef forms
  [/[ىیيې]/g, 'ي'], // yeh forms (Arabic, Persian/Urdu)
  [/[كک]/g, 'ك'], // kaf / keheh
  [/[ةۀہھ]/g, 'ه'], // teh marbuta, Urdu heh forms
  [/[ؤ]/g, 'و'],
  [/[ئ]/g, 'ي'],
  [/ـ/g, ''], // tatweel
];

/** Arabic-Indic (٠-٩) and Extended Arabic-Indic / Urdu (۰-۹) digits → 0-9. */
export function asciiDigits(s: string): string {
  return s.replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660)).replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0));
}

/** Words separated by single spaces, accents removed. Good for display-free comparisons and token search. */
export function normWords(input: string | null | undefined): string {
  if (!input) return '';
  let s = asciiDigits(String(input)).normalize('NFKD').toLowerCase();
  s = s.replace(/\p{M}+/gu, ''); // accents, Arabic harakat, dotted İ's dot
  s = s.replace(/œ/g, 'oe').replace(/æ/g, 'ae').replace(/ß/g, 'ss'); // bœuf → boeuf, Fleischbrühe ß
  for (const [re, to] of ARABIC_VARIANTS) s = s.replace(re, to);
  s = s.replace(/[^\p{L}\p{N}]+/gu, ' ');
  return s.trim().replace(/\s+/g, ' ');
}

/** Compact key: letters and digits only. Returns '' when there is nothing usable. */
export function normKey(input: string | null | undefined): string {
  return normWords(input).replace(/ /g, '');
}

/** E-number in canonical form ("E471", "E160A"), or null. Accepts "e-471", "E 160a", "E120(i)". */
export function eNumberOf(input: string): string | null {
  const m = asciiDigits(input).match(/(?:^|[^\p{L}])E\s?-?(\d{3,4})\s?([a-f])?(?:\s?\(([ivx]+)\))?(?![\p{L}\d])/iu);
  if (!m) return null;
  return 'E' + m[1] + (m[2] ? m[2].toUpperCase() : '');
}
