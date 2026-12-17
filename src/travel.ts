// Travel mode: switch market for a trip, look up label words offline, and show questions
// for shops and restaurants in the local language.
// Word lookups use the ingredient dictionary and halal rules on the phone. They are word
// matches, never a full translation of a label.
import { ruleFor, type RuleHit } from './halal/rules';
import { getLang, t, tIn, type Lang } from './i18n';
import { entryName, lookup } from './ingredients/dictionary';
import { TRAVEL_Q } from './travelQuestions';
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
  'en:japan': ['ja'],
  'en:south-korea': ['ko'],
  'en:china': ['zh'],
  'en:hong-kong': ['zh-Hant', 'en'],
  'en:taiwan': ['zh-Hant'],
  'en:thailand': ['th', 'en'],
  'en:singapore': ['en', 'zh', 'ms'],
  'en:brunei': ['ms', 'en'],
  'en:maldives': ['en'],
  'en:sri-lanka': ['en'],
  'en:india': ['en'],
  'en:philippines': ['en'],
  'en:italy': ['it'],
  'en:spain': ['es'],
  'en:bosnia-and-herzegovina': ['bs', 'en'],
  'en:azerbaijan': ['az', 'tr'],
};
export const labelLangs = (market: string | null) => (market && MARKET_LANGS[market]) || ['en'];

/** Languages with written questions: bateekh's own languages plus the travel-only ones. */
const APP_Q: Lang[] = ['ar', 'ur', 'ms', 'id', 'tr'];
const QUESTION_LANGS = [...APP_Q, ...Object.keys(TRAVEL_Q)];
export const questionLang = (market: string | null): string | null => labelLangs(market).find((l) => QUESTION_LANGS.includes(l)) ?? null;

/** A question in a given language: travel-only translations first, then the app's own. */
export function questionIn(lang: string, en: string, vars?: Record<string, string>): string {
  const own = TRAVEL_Q[lang]?.[en];
  if (own) return own;
  return (APP_Q as string[]).includes(lang) || lang === 'en' ? tIn(lang as Lang, en, vars) : t(en, vars);
}

export const LANG_NAME: Record<string, string> = {
  en: 'English', ar: 'Arabic', ur: 'Urdu', ms: 'Malay', id: 'Indonesian', tr: 'Turkish', fr: 'French', de: 'German',
  ja: 'Japanese', ko: 'Korean', zh: 'Chinese (simplified)', 'zh-Hant': 'Chinese (traditional)', th: 'Thai', it: 'Italian', es: 'Spanish', bs: 'Bosnian', az: 'Azerbaijani',
};
/** Languages written right to left. */
export const isRtlLang = (l: string | null) => l === 'ar' || l === 'ur';

/** Words to look out for on labels, per language. Every word here is one the halal check recognises. */
export const WATCH_WORDS: Record<string, [string, string][]> = {
  fr: [['pork', 'porc'], ['lard', 'saindoux'], ['ham', 'jambon'], ['alcohol', 'alcool'], ['wine', 'vin'], ['beer', 'bière'], ['blood', 'sang'], ['meat', 'viande'], ['beef', 'bœuf'], ['chicken', 'poulet'], ['animal fat', 'graisse animale'], ['gelatin', 'gélatine'], ['emulsifier', 'émulsifiant'], ['carmine', 'cochenille'], ['flavouring', 'arôme']],
  de: [['pork', 'Schweinefleisch'], ['pig', 'Schwein'], ['bacon', 'Speck'], ['alcohol', 'Alkohol'], ['wine', 'Wein'], ['beer', 'Bier'], ['blood', 'Blut'], ['meat', 'Fleisch'], ['beef', 'Rindfleisch'], ['chicken', 'Huhn'], ['gelatin', 'Gelatine'], ['emulsifier', 'Emulgator'], ['carmine', 'Karmin'], ['rennet', 'Labferment'], ['flavouring', 'Aroma']],
  ar: [['pork', 'خنزير'], ['pork fat', 'دهن الخنزير'], ['alcohol', 'كحول'], ['wine', 'نبيذ'], ['blood', 'دم'], ['meat', 'لحم'], ['chicken', 'دجاج'], ['animal fat', 'دهن حيواني'], ['gelatin', 'جيلاتين'], ['emulsifier', 'مستحلب'], ['glycerin', 'جلسرين'], ['carmine', 'كارمين'], ['enzymes', 'انزيمات'], ['flavouring', 'نكهة']],
  tr: [['pork', 'domuz'], ['alcohol', 'alkol'], ['wine', 'şarap'], ['beer', 'bira'], ['chicken', 'tavuk'], ['emulsifier', 'emülgatör'], ['flavouring', 'aroma vericisi']],
  ms: [['pork', 'babi'], ['lard', 'lemak babi'], ['pork', 'khinzir'], ['blood', 'darah'], ['meat', 'daging'], ['chicken', 'ayam'], ['animal fat', 'lemak haiwan'], ['gelatin', 'jelatin'], ['emulsifier', 'pengemulsi'], ['flavouring', 'perisa']],
  id: [['pork', 'babi'], ['lard', 'lemak babi'], ['blood', 'darah'], ['meat', 'daging'], ['chicken', 'ayam'], ['gelatin', 'jelatin'], ['emulsifier', 'pengemulsi'], ['flavouring', 'perisa']],
  ja: [['pork', '豚肉'], ['lard', 'ラード'], ['bacon', 'ベーコン'], ['ham', 'ハム'], ['alcohol', 'アルコール'], ['ethanol', '酒精'], ['mirin', '本みりん'], ['cooking sake', '料理酒'], ['wine', 'ワイン'], ['beef', '牛肉'], ['chicken', '鶏肉'], ['gelatin', 'ゼラチン'], ['emulsifier', '乳化剤'], ['flavouring', '香料'], ['enzyme', '酵素'], ['carmine', 'コチニール']],
  ko: [['pork', '돼지고기'], ['lard', '라드'], ['bacon', '베이컨'], ['ham', '햄'], ['ethanol', '주정'], ['alcohol', '알코올'], ['cooking wine', '맛술'], ['beer', '맥주'], ['beef', '소고기'], ['chicken', '닭고기'], ['gelatin', '젤라틴'], ['emulsifier', '유화제'], ['flavouring', '향료'], ['enzyme', '효소']],
  zh: [['pork', '猪肉'], ['lard', '猪油'], ['ham', '火腿'], ['bacon', '培根'], ['alcohol', '酒精'], ['cooking wine', '料酒'], ['beer', '啤酒'], ['beef', '牛肉'], ['chicken', '鸡肉'], ['gelatin', '明胶'], ['emulsifier', '乳化剂'], ['flavouring', '香精'], ['carmine', '胭脂虫']],
  'zh-Hant': [['pork', '豬肉'], ['lard', '豬油'], ['ham', '火腿'], ['bacon', '培根'], ['alcohol', '酒精'], ['cooking wine', '料酒'], ['beer', '啤酒'], ['beef', '牛肉'], ['chicken', '雞肉'], ['gelatin', '明膠'], ['emulsifier', '乳化劑'], ['flavouring', '香精']],
  th: [['pork', 'เนื้อหมู'], ['lard', 'น้ำมันหมู'], ['bacon', 'เบคอน'], ['ham', 'แฮม'], ['alcohol', 'แอลกอฮอล์'], ['liquor', 'เหล้า'], ['beer', 'เบียร์'], ['blood', 'เลือด'], ['beef', 'เนื้อวัว'], ['chicken', 'ไก่'], ['gelatin', 'เจลาติน'], ['emulsifier', 'อิมัลซิไฟเออร์'], ['flavouring', 'วัตถุแต่งกลิ่นรส']],
  it: [['pork', 'maiale'], ['lard', 'strutto'], ['alcohol', 'alcol'], ['wine', 'vino'], ['gelatin', 'gelatina']],
  es: [['pork', 'cerdo'], ['lard', 'manteca de cerdo'], ['alcohol', 'alcohol'], ['wine', 'vino'], ['beer', 'cerveza'], ['blood', 'sangre'], ['gelatin', 'gelatina']],
  en: [['pork', 'pork'], ['lard', 'lard'], ['alcohol', 'alcohol'], ['gelatin', 'gelatin'], ['carmine', 'carmine'], ['rennet', 'rennet'], ['emulsifier', 'E471'], ['flavouring', 'natural flavour']],
};

/** The meaning of a watch word in the app language, using that language's own watch list. */
export function meaningIn(en: string, lang: string): string {
  if (lang === 'en') return en;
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
export function bilingual(en: string, local: string | null, vars?: Record<string, string>) {
  const mine = t(en, vars);
  const theirs = local ? questionIn(local, en, vars) : null;
  return { mine, theirs: theirs && theirs !== tIn('en', en, vars) && local !== getLang() ? theirs : null };
}
