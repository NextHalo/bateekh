// Languages. Strings are written in English in the code and looked up here: t('Scan a product').
// Missing translations fall back to English, so the app never shows a blank.
// Arabic and Urdu run right-to-left and use the brand's Arabic font, Baloo Bhaijaan 2.
import { getLocales } from 'expo-localization';
import { font } from '../theme';
import ar from './ar.json';
import id from './id.json';
import ms from './ms.json';
import tr from './tr.json';
import ur from './ur.json';
import { EXTRA } from './extra';
import { V2 } from './v2';

export const LANGS = [
  { code: 'en', name: 'English' },
  { code: 'ar', name: 'العربية' },
  { code: 'ur', name: 'اردو' },
  { code: 'ms', name: 'Bahasa Melayu' },
  { code: 'id', name: 'Bahasa Indonesia' },
  { code: 'tr', name: 'Türkçe' },
] as const;
export type Lang = (typeof LANGS)[number]['code'];

const DICTS: Record<string, Record<string, string>> = Object.fromEntries(
  Object.entries({ ar, id, ms, tr, ur } as Record<string, Record<string, string>>).map(([k, d]) => [k, { ...d, ...EXTRA[k], ...V2[k] }]),
);
const RTL_LANGS: Lang[] = ['ar', 'ur'];

let current: Lang = 'en';
export const setLang = (l: Lang) => (current = l);
export const getLang = () => current;
export const isRTL = () => RTL_LANGS.includes(current);

/** The phone's language if bateekh speaks it, otherwise English. */
export function deviceLang(): Lang {
  try {
    for (const l of getLocales()) {
      const code = (l.languageCode ?? '').toLowerCase();
      if (code === 'in') return 'id'; // older Android code for Indonesian
      if (LANGS.some((x) => x.code === code)) return code as Lang;
    }
  } catch {}
  return 'en';
}

/** Translate an English string. {name} placeholders are filled from vars. */
export function t(en: string, vars?: Record<string, string | number>): string {
  let s = (current !== 'en' && DICTS[current]?.[en]) || en;
  if (vars) for (const [k, v] of Object.entries(vars)) s = s.split(`{${k}}`).join(String(v));
  return s;
}

/** Translate into a given language, whatever the app language is (for showing a shopkeeper). */
export function tIn(lang: Lang, en: string, vars?: Record<string, string | number>): string {
  let s = (lang !== 'en' && DICTS[lang]?.[en]) || en;
  if (vars) for (const [k, v] of Object.entries(vars)) s = s.split(`{${k}}`).join(String(v));
  return s;
}

/** True when that language has its own text for this string (not the English fallback). */
export const hasIn = (lang: Lang, en: string) => lang === 'en' || !!DICTS[lang]?.[en];

/** Arabic-script languages swap Fredoka / Nunito for Baloo Bhaijaan 2 at the matching weight. */
const ARABIC: Record<string, string> = {
  [font.display]: 'BalooBhaijaan2_700Bold',
  [font.displayMed]: 'BalooBhaijaan2_600SemiBold',
  [font.body]: 'BalooBhaijaan2_500Medium',
  [font.bodyMed]: 'BalooBhaijaan2_600SemiBold',
  [font.bodyBold]: 'BalooBhaijaan2_800ExtraBold',
};
export const fontFor = (family?: string) => (family && isRTL() ? ARABIC[family] ?? family : family);
