// Travel mode: switch market for a trip, look up label words offline, and show questions
// for shops and restaurants in the local language.
// Word lookups use the ingredient dictionary and halal rules on the phone. They are word
// matches, never a full translation of a label.
import { ruleFor, type RuleHit } from './halal/rules';
import { getLang, t, tIn, type Lang } from './i18n';
import { entryName, lookup } from './ingredients/dictionary';
import { leaves, parseIngredientText } from './ingredients/parse';

export interface Travel {
  dest: string;
  /** The market to go back to when the trip ends (null = all markets). */
  home: string | null;
  since: number;
  /** When the trip ends by itself, or null to keep it until switched off. */
  until: number | null;
}

type WithTravel = { market: string | null; travel: Travel | null };

export function startTravel(s: WithTravel, dest: string, days: number | null, now: number): WithTravel {
  // Starting a new trip while on one keeps the original home market.
  const home = s.travel ? s.travel.home : s.market;
  return { market: dest, travel: { dest, home, since: now, until: days ? now + days * 86_400_000 : null } };
}
export function endTravel(s: WithTravel): WithTravel {
  return s.travel ? { market: s.travel.home, travel: null } : s;
}
export function expireTravel<S extends WithTravel>(s: S, now: number): S {
  return s.travel?.until && s.travel.until <= now ? { ...s, ...endTravel(s) } : s;
}

/** Languages labels are usually printed in, per market. First is the most likely. */
export const MARKET_LANGS: Record<string, string[]> = {
  'en:bahrain': ['ar', 'en'],
  'en:saudi-arabia': ['ar', 'en'],
  'en:united-arab-emirates': ['ar', 'en'],
  'en:kuwait': ['ar', 'en'],
  'en:qatar': ['ar', 'en'],
  'en:oman': ['ar', 'en'],
  'en:jordan': ['ar', 'en'],
  'en:egypt': ['ar', 'en'],
  'en:morocco': ['ar', 'fr'],
  'en:turkey': ['tr'],
  'en:pakistan': ['en', 'ur'],
  'en:malaysia': ['ms', 'en'],
  'en:indonesia': ['id'],
  'en:france': ['fr'],
  'en:germany': ['de'],
  'en:canada': ['en', 'fr'],
};
export const labelLangs = (market: string | null) => (market && MARKET_LANGS[market]) || ['en'];

/** App languages with written questions (the others fall back to English). */
const QUESTION_LANGS: Lang[] = ['ar', 'ur', 'ms', 'id', 'tr'];
export const questionLang = (market: string | null): Lang | null => (labelLangs(market).find((l) => (QUESTION_LANGS as string[]).includes(l)) as Lang) ?? null;

export const LANG_NAME: Record<string, string> = { en: 'English', ar: 'Arabic', ur: 'Urdu', ms: 'Malay', id: 'Indonesian', tr: 'Turkish', fr: 'French', de: 'German' };

/** Words to look out for on labels, per language. Every word here is one the halal check recognises. */
export const WATCH_WORDS: Record<string, [string, string][]> = {
  fr: [['pork', 'porc'], ['lard', 'saindoux'], ['ham', 'jambon'], ['alcohol', 'alcool'], ['wine', 'vin'], ['beer', 'bière'], ['blood', 'sang'], ['meat', 'viande'], ['beef', 'bœuf'], ['chicken', 'poulet'], ['animal fat', 'graisse animale'], ['gelatin', 'gélatine'], ['emulsifier', 'émulsifiant'], ['carmine', 'cochenille'], ['flavouring', 'arôme']],
  de: [['pork', 'Schweinefleisch'], ['pig', 'Schwein'], ['bacon', 'Speck'], ['alcohol', 'Alkohol'], ['wine', 'Wein'], ['beer', 'Bier'], ['blood', 'Blut'], ['meat', 'Fleisch'], ['beef', 'Rindfleisch'], ['chicken', 'Huhn'], ['gelatin', 'Gelatine'], ['emulsifier', 'Emulgator'], ['carmine', 'Karmin'], ['rennet', 'Labferment'], ['flavouring', 'Aroma']],
  ar: [['pork', 'خنزير'], ['pork fat', 'دهن الخنزير'], ['alcohol', 'كحول'], ['wine', 'نبيذ'], ['blood', 'دم'], ['meat', 'لحم'], ['chicken', 'دجاج'], ['animal fat', 'دهن حيواني'], ['gelatin', 'جيلاتين'], ['emulsifier', 'مستحلب'], ['glycerin', 'جلسرين'], ['carmine', 'كارمين'], ['enzymes', 'انزيمات'], ['flavouring', 'نكهة']],
  tr: [['pork', 'domuz'], ['alcohol', 'alkol'], ['wine', 'şarap'], ['beer', 'bira'], ['chicken', 'tavuk'], ['emulsifier', 'emülgatör'], ['flavouring', 'aroma vericisi']],
  ms: [['pork', 'babi'], ['lard', 'lemak babi'], ['pork', 'khinzir'], ['blood', 'darah'], ['meat', 'daging'], ['chicken', 'ayam'], ['animal fat', 'lemak haiwan'], ['gelatin', 'jelatin'], ['emulsifier', 'pengemulsi'], ['flavouring', 'perisa']],
  id: [['pork', 'babi'], ['lard', 'lemak babi'], ['blood', 'darah'], ['meat', 'daging'], ['chicken', 'ayam'], ['gelatin', 'jelatin'], ['emulsifier', 'pengemulsi'], ['flavouring', 'perisa']],
  en: [['pork', 'pork'], ['lard', 'lard'], ['alcohol', 'alcohol'], ['gelatin', 'gelatin'], ['carmine', 'carmine'], ['rennet', 'rennet'], ['emulsifier', 'E471'], ['flavouring', 'natural flavour']],
};

/** The meaning of a watch word in the app language, using that language's own watch list. */
export function meaningIn(en: string, lang: string): string {
  return WATCH_WORDS[lang]?.find(([e]) => e === en)?.[1] ?? en;
}

export interface WordResult {
  word: string;
  /** What the ingredient dictionary calls it in English, if it knows the word. */
  english: string | null;
  verdict: 'not-halal' | 'doubtful' | 'no-flag' | 'unknown';
  hit: RuleHit | null;
}

/** Looks a single label word up offline. "unknown" means bateekh has no entry, not that it's fine. */
export function lookupWord(word: string): WordResult | null {
  const w = word.trim();
  if (!w) return null;
  const [node] = leaves(parseIngredientText(w).nodes);
  if (!node) return null;
  const hit = ruleFor(node);
  const d = lookup(node);
  const english = d ? entryName(d.entry, 'en') : null;
  if (hit) return { word: w, english, verdict: hit.status === 'HARAM' ? 'not-halal' : 'doubtful', hit };
  // Known to the dictionary and not flagged by any rule.
  if (d) return { word: w, english, verdict: 'no-flag', hit: null };
  return { word: w, english: null, verdict: 'unknown', hit: null };
}

export const MENU_QUESTIONS = [
  'Excuse me, I eat only halal food. Could you help me with a few questions?',
  'Is the meat halal? Which certifier?',
  'Is there pork, ham or bacon in this dish?',
  'Is any alcohol used in the cooking, such as wine, beer or mirin?',
  'Is the stock or sauce made with meat? Which meat?',
  'Does this dish contain gelatin? From which animal?',
  'Is the same grill, fryer or oil used for pork?',
];

export const SHOP_QUESTIONS = [
  'Is the {x} from a plant or an animal source?',
  'Is the {x} from animals slaughtered the halal way?',
  'Is the {x} certified halal, and by which certifier?',
  'Are the flavourings carried in alcohol?',
  'Does the finished product contain alcohol, and how much?',
];

/** A question in the app language with the local version beside it (when there is one). */
export function bilingual(en: string, local: Lang | null, vars?: Record<string, string>) {
  const mine = t(en, vars);
  const theirs = local ? tIn(local, en, vars) : null;
  return { mine, theirs: theirs && theirs !== tIn('en', en, vars) && local !== getLang() ? theirs : null };
}
