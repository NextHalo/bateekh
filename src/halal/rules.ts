// bateekh's own halal rules: a short, fixed list anyone can read and review. Used for the
// instant verdict on every scan, with HalalLens adding its view when online (owner decision,
// 2026-12-17: "Both"; doubtful-source ingredients show as Doubtful; a halal label wins over
// doubtful ingredients but never over an ingredient that is clearly not halal).
//
// Matching runs on normalised words (accents and Arabic variants unified), on the printed
// ingredient text and on the English names of the matching ingredient-dictionary entry, so
// Arabic, French, Malay, Turkish and other labels are covered where the dictionary knows them.
import { lookup } from '../ingredients/dictionary';
import type { IngredientNode } from '../ingredients/parse';
import { eNumberOf, normWords } from '../text/normalize';

export type HalalRule =
  | 'pork' // pig-derived
  | 'alcohol' // alcoholic drinks or ethanol as an ingredient
  | 'blood'
  | 'slaughter' // meat or animal fat: halal only if slaughtered correctly
  | 'origin' // can come from animals or plants (gelatin, E471, glycerol…)
  | 'insect' // carmine / cochineal / shellac: scholars differ
  | 'enzyme' // rennet, pepsin and similar: often animal
  | 'flavouring'; // may be carried in alcohol or come from animals

export type RuleStatus = 'HARAM' | 'MUSHBOOH';

export interface RuleHit {
  status: RuleStatus;
  rule: HalalRule;
  /** The words that matched, for showing the person why. */
  matched: string;
}

const w = (...xs: string[]) => new RegExp(`(?:^| )(?:${xs.map((x) => normWords(x).replace(/ /g, ' ')).join('|')})(?= |$)`);

const HARAM: [HalalRule, RegExp][] = [
  ['pork', w('pork', 'pig', 'pigs', 'swine', 'porcine', 'lard', 'bacon', 'ham', 'hams', 'gammon', 'prosciutto', 'pancetta', 'guanciale', 'pork rind', 'pork rinds', 'porc', 'saindoux', 'jambon', 'cochon', 'schwein', 'schweinefleisch', 'speck', 'cerdo', 'manteca de cerdo', 'maiale', 'strutto', 'babi', 'lemak babi', 'khinzir', 'domuz', 'خنزير', 'الخنزير', 'لحم خنزير', 'دهن الخنزير')],
  ['alcohol', w('alcohol', 'ethanol', 'ethyl alcohol', 'wine', 'red wine', 'white wine', 'beer', 'ale', 'lager', 'stout', 'rum', 'brandy', 'whisky', 'whiskey', 'vodka', 'gin', 'liqueur', 'liquor', 'sake', 'mirin', 'sherry', 'cognac', 'champagne', 'port wine', 'marsala', 'kirsch', 'alcool', 'vin', 'biere', 'rhum', 'alkohol', 'wein', 'bier', 'alcol', 'vino', 'cerveza', 'arak', 'tuak', 'wain', 'alkol', 'sarap', 'bira', 'كحول', 'الكحول', 'ايثانول', 'خمر', 'نبيذ', 'بيره', 'شراب كحولي')],
  ['blood', w('blood', 'blood plasma', 'black pudding', 'sang', 'blut', 'sangre', 'darah', 'دم')],
];

const DOUBTFUL: [HalalRule, RegExp][] = [
  ['slaughter', w('meat', 'beef', 'veal', 'chicken', 'lamb', 'mutton', 'goat', 'turkey', 'duck', 'poultry', 'venison', 'animal fat', 'animal fats', 'tallow', 'suet', 'beef fat', 'chicken fat', 'dripping', 'bone', 'bones', 'bone broth', 'beef stock', 'chicken stock', 'meat extract', 'beef extract', 'chicken extract', 'gravy', 'viande', 'boeuf', 'poulet', 'graisse animale', 'fleisch', 'rindfleisch', 'huhn', 'daging', 'ayam', 'lemak haiwan', 'tavuk', 'sigir', 'لحم', 'لحم بقر', 'دجاج', 'دهن حيواني')],
  ['origin', w('gelatin', 'gelatine', 'gelatina', 'jelatin', 'gelatin powder', 'collagen', 'glycerol', 'glycerin', 'glycerine', 'mono and diglycerides', 'mono and diglycerides of fatty acids', 'mono and di glycerides', 'monoglycerides', 'diglycerides', 'emulsifier', 'emulsifiers', 'emulsifying agent', 'stearic acid', 'magnesium stearate', 'calcium stearate', 'sodium stearoyl lactylate', 'calcium stearoyl lactylate', 'polysorbate', 'polysorbate 80', 'polysorbate 60', 'l cysteine', 'cysteine', 'bone phosphate', 'whey', 'whey powder', 'cheese', 'animal shortening', 'shortening', 'emulsifiant', 'emulsionnant', 'emulgator', 'pengemulsi', 'emulgatör', 'جيلاتين', 'الجيلاتين', 'مستحلب', 'جلسرين')],
  ['insect', w('carmine', 'cochineal', 'carminic acid', 'shellac', 'confectioners glaze', 'carmin', 'cochenille', 'karmin', 'كارمين')],
  ['enzyme', w('rennet', 'animal rennet', 'pepsin', 'lipase', 'enzyme', 'enzymes', 'presure', 'labferment', 'مخثر', 'انزيمات')],
  ['flavouring', w('flavouring', 'flavourings', 'flavoring', 'flavorings', 'natural flavour', 'natural flavours', 'natural flavor', 'natural flavors', 'aroma', 'aromas', 'arome', 'aromes', 'arôme naturel', 'perisa', 'aroma vericisi', 'منكهات', 'نكهة', 'vanilla extract')],
];

/** E-numbers whose source can be animal (or insect). Listed by number so any language matches. */
const E_DOUBTFUL: Record<string, HalalRule> = {
  E120: 'insect', E441: 'origin', E422: 'origin', E470A: 'origin', E470B: 'origin', E471: 'origin', E472A: 'origin', E472B: 'origin', E472C: 'origin', E472D: 'origin', E472E: 'origin', E472F: 'origin',
  E473: 'origin', E474: 'origin', E475: 'origin', E476: 'origin', E477: 'origin', E478: 'origin', E479B: 'origin', E481: 'origin', E482: 'origin', E483: 'origin', E491: 'origin', E492: 'origin',
  E493: 'origin', E494: 'origin', E495: 'origin', E432: 'origin', E433: 'origin', E434: 'origin', E435: 'origin', E436: 'origin', E542: 'origin', E570: 'origin', E572: 'origin',
  E627: 'origin', E631: 'origin', E635: 'origin', E904: 'insect', E910: 'origin', E920: 'origin', E921: 'origin', E1105: 'enzyme',
};

/** Words that say what the source is, which settle an "origin" or "slaughter" question. */
const PLANT = w('vegetable', 'vegetables', 'plant', 'plant based', 'vegetal', 'végétal', 'vegan', 'soy', 'soya', 'sunflower', 'rapeseed', 'canola', 'palm', 'coconut', 'synthetic', 'microbial', 'fungal', 'non animal', 'pflanzlich', 'sayuran', 'nabati', 'bitkisel', 'نباتي', 'نباتية');
const FISH = w('fish', 'fish gelatin', 'fish gelatine', 'marine', 'poisson', 'ikan', 'balik', 'سمك');
/** "chicken egg", "beef tomato", "coconut meat": the meat word isn't meat here. */
const NOT_MEAT = w('egg', 'eggs', 'yolk', 'egg yolk', 'egg white', 'tomato', 'tomatoes', 'milk', 'mushroom', 'mushrooms', 'nut', 'nuts', 'seed', 'seeds', 'bean', 'beans', 'oeuf', 'oeufs', 'telur', 'yumurta', 'بيض');
const FLAVOUR_OF = w('flavouring', 'flavourings', 'flavoring', 'flavour', 'flavor', 'flavoured', 'flavored', 'aroma', 'arome', 'perisa', 'نكهة');
const HALAL_STATED = w('halal', 'حلال', 'helal');
/** Not alcohol at all, or transformed (vinegar is accepted by most scholars). */
const NOT_ALCOHOL = w('vinegar', 'wine vinegar', 'vinaigre', 'essig', 'cuka', 'sirke', 'خل', 'sugar alcohol', 'sugar alcohols', 'alcohol free', 'non alcoholic', 'polyol', 'polyols', 'cetyl alcohol', 'cetearyl alcohol', 'stearyl alcohol', 'benzyl alcohol');

function test(text: string): RuleHit | null {
  const s = normWords(text);
  if (!s) return null;
  for (const [rule, re] of HARAM) {
    const m = re.exec(s);
    if (!m) continue;
    if (rule === 'alcohol' && NOT_ALCOHOL.test(s)) continue;
    // "bacon flavouring", "rum flavour": named after it, usually made without it. Doubtful, not haram.
    if (FLAVOUR_OF.test(s) && s.split(' ').length <= 3) return { status: 'MUSHBOOH', rule: 'flavouring', matched: s };
    return { status: 'HARAM', rule, matched: m[0].trim() };
  }
  for (const [rule, re] of DOUBTFUL) {
    const m = re.exec(s);
    if (!m) continue;
    if (HALAL_STATED.test(s)) return null;
    if ((rule === 'origin' || rule === 'enzyme' || rule === 'flavouring') && (PLANT.test(s) || FISH.test(s))) return null;
    if (rule === 'slaughter' && (FISH.test(s) || PLANT.test(s) || NOT_MEAT.test(s))) return null;
    return { status: 'MUSHBOOH', rule, matched: m[0].trim() };
  }
  return null;
}

/**
 * The rule hit for one ingredient (worst wins), or null when none of bateekh's rules apply.
 * `context` is the text of the ingredient's parents, e.g. "emulsifier (vegetable)" for "E471".
 */
export function ruleFor(node: Pick<IngredientNode, 'text' | 'eNumber'>, context = ''): RuleHit | null {
  const own = test(node.text);
  if (own?.status === 'HARAM') return own;
  // An E-number is judged by its number, whatever language the label is in.
  const e = node.eNumber ?? eNumberOf(node.text);
  let hit = own;
  if (!hit && e && E_DOUBTFUL[e]) {
    const s = normWords(node.text + ' ' + context);
    if (!HALAL_STATED.test(s) && !PLANT.test(s) && !FISH.test(s)) hit = { status: 'MUSHBOOH', rule: E_DOUBTFUL[e], matched: e };
  }
  // Dictionary entry names cover labels written in other languages.
  const d = lookup(node as IngredientNode);
  if (d) {
    if (d.entry.concern === 'alcohol' && !NOT_ALCOHOL.test(normWords(node.text))) return { status: 'HARAM', rule: 'alcohol', matched: node.text };
    if (!hit) {
      const en = (d.entry.names.en ?? []).find((n) => test(n));
      if (en) {
        const h = test(en)!;
        const s = normWords(node.text + ' ' + context);
        if (h.status === 'HARAM' || !(HALAL_STATED.test(s) || ((h.rule === 'origin' || h.rule === 'enzyme') && (PLANT.test(s) || FISH.test(s))))) hit = { ...h, matched: node.text };
      }
    }
  }
  // "beef gelatin": the source is named, and it still needs halal slaughter.
  if (hit?.rule === 'origin' && /(?:^| )(beef|bovine|cow|chicken|animal)(?= |$)/.test(normWords(node.text))) hit = { ...hit, rule: 'slaughter' };
  return hit;
}

export const RULE_TEXT: Record<HalalRule, { why: string; status: RuleStatus }> = {
  pork: { status: 'HARAM', why: 'Comes from pork.' },
  alcohol: { status: 'HARAM', why: 'Contains alcohol as an ingredient.' },
  blood: { status: 'HARAM', why: 'Made from blood.' },
  slaughter: { status: 'MUSHBOOH', why: 'Meat or animal fat. Halal only if the animal was slaughtered the halal way, which the label doesn’t say.' },
  origin: { status: 'MUSHBOOH', why: 'Can come from animals (including pork) or from plants. The label doesn’t say which.' },
  insect: { status: 'MUSHBOOH', why: 'Made from insects. Scholars differ on whether it is halal.' },
  enzyme: { status: 'MUSHBOOH', why: 'Often taken from animals. The label doesn’t say the source.' },
  flavouring: { status: 'MUSHBOOH', why: 'Flavourings can be carried in alcohol or come from animals. The label doesn’t say.' },
};

/** Questions to send the manufacturer, per rule. "{x}" is the ingredient as printed. */
export const RULE_ASK: Record<HalalRule, string[]> = {
  pork: [],
  blood: [],
  alcohol: ['Does the finished product contain alcohol, and how much?', 'Is alcohol used as a carrier or solvent for the {x}?'],
  slaughter: ['Is the {x} from animals slaughtered the halal way?', 'Is the {x} certified halal, and by which certifier?'],
  origin: ['Is the {x} from a plant or an animal source?', 'If it is from an animal, which animal, and is it certified?'],
  insect: ['Is the {x} made from insects (carmine or shellac)?', 'Is there a version of this product without it?'],
  enzyme: ['Is the {x} from a microbial, plant or animal source?', 'If it is from an animal, which animal, and is it certified?'],
  flavouring: ['Are the flavourings carried in alcohol?', 'Do the flavourings contain any animal ingredients?'],
};
