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
  | 'flavouring' // may be carried in alcohol or come from animals
  | 'facility' // the label says it's made where pork or alcohol is also handled
  // Only with the person's own settings (see Strictness):
  | 'insect-avoided' // insects, when they chose to treat them as not halal
  | 'seafood' // shellfish and other non-fish seafood, for those who follow the fish-only view
  | 'vinegar' // wine, beer or malt vinegar, when they chose to be strict
  | 'imitation'; // alcohol-free beer or wine, when they chose to be strict

/** The person's own choices where scholars differ. Defaults follow the majority view. */
export interface Strictness {
  /** 'strict' also questions wine/malt vinegar and alcohol-free beer or wine. */
  level: 'standard' | 'strict';
  /** 'fish-only' (Hanafi view): shellfish and other non-fish seafood are flagged. */
  seafood: 'all' | 'fish-only';
  /** Carmine (E120), shellac (E904) and other insect-derived ingredients. */
  insects: 'doubtful' | 'accept' | 'avoid';
}
export const DEFAULT_STRICTNESS: Strictness = { level: 'standard', seafood: 'all', insects: 'doubtful' };
let strictness: Strictness = DEFAULT_STRICTNESS;
/** Set from the person's settings on every render of the store. */
export function setStrictness(s: Strictness) {
  strictness = s;
}
export const getStrictness = () => strictness;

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
/** Shellfish and other seafood that isn't fish (Hanafi view: only fish is halal). */
const SEAFOOD = w('shrimp', 'shrimps', 'prawn', 'prawns', 'crab', 'crabs', 'lobster', 'lobsters', 'crayfish', 'mussel', 'mussels', 'oyster', 'oysters', 'clam', 'clams', 'scallop', 'scallops', 'squid', 'calamari', 'octopus', 'cuttlefish', 'shellfish', 'crustacean', 'crustaceans', 'mollusc', 'molluscs', 'krill', 'crevette', 'crevettes', 'crabe', 'homard', 'moules', 'huitres', 'calmar', 'poulpe', 'garnelen', 'krabbe', 'udang', 'ketam', 'kerang', 'sotong', 'cumi', 'karides', 'yengec', 'midye', 'kalamar', 'ahtapot', 'روبيان', 'جمبري', 'قريدس', 'سلطعون', 'كابوريا', 'محار', 'حبار', 'اخطبوط');
const SUB_SEAFOOD = ['エビ', '海老', 'カニ', '蟹', 'イカ', 'タコ', '貝', '虾', '蝦', '蟹', '鱿鱼', '章鱼', '贝', '새우', '게', '오징어', '문어', '조개', 'กุ้ง', 'ปู', 'ปลาหมึก', 'หอย'];
/** Vinegar made from an alcoholic drink: accepted by most scholars, questioned by some. */
const STRICT_VINEGAR = w('wine vinegar', 'red wine vinegar', 'white wine vinegar', 'balsamic', 'balsamic vinegar', 'malt vinegar', 'beer vinegar', 'sherry vinegar', 'rice wine vinegar', 'vinaigre de vin', 'weinessig', 'خل النبيذ');
/** Made to taste like an alcoholic drink. */
const IMITATION = w('alcohol free beer', 'alcohol free wine', 'non alcoholic beer', 'non alcoholic wine', 'dealcoholised wine', 'dealcoholized wine', 'zero alcohol beer', 'malt beverage', 'بيرة خالية من الكحول');
/** Not alcohol at all, or transformed (vinegar is accepted by most scholars). */
const NOT_ALCOHOL = w('vinegar', 'wine vinegar', 'vinaigre', 'essig', 'cuka', 'sirke', 'خل', 'sugar alcohol', 'sugar alcohols', 'alcohol free', 'non alcoholic', 'polyol', 'polyols', 'cetyl alcohol', 'cetearyl alcohol', 'stearyl alcohol', 'benzyl alcohol');

// Japanese, Chinese, Korean and Thai are written without spaces between words, so their words
// are matched as parts of the text. Matching runs on NFKC text with Thai vowel marks kept
// (stripping them would turn หมัก "fermented" into something that contains หม). Look-alikes that
// would match by accident are removed first.
const SUB_HARAM: [HalalRule, string[]][] = [
  ['pork', ['豚', 'ポーク', 'ラード', 'ベーコン', 'ハム', '猪', '豬', '火腿', '培根', '돼지', '라드', '베이컨', '햄', 'หมู', 'เบคอน', 'แฮม']],
  ['alcohol', ['アルコール', '酒精', '料理酒', '日本酒', '清酒', '洋酒', '果実酒', 'ワイン', 'ビール', 'ラム酒', 'ブランデー', '本みりん', '料酒', '啤酒', '葡萄酒', '黄酒', '米酒', '白酒', '朗姆酒', '白兰地', '白蘭地', '알코올', '알콜', '주정', '맛술', '미림', '청주', '와인', '맥주', '소주', 'แอลกอฮอล์', 'เหล้า', 'ไวน์', 'เบียร์']],
  ['blood', ['血液', '豚血', '猪血', '鸭血', '선지', 'เลือด']],
];
const SUB_DOUBT: [HalalRule, string[]][] = [
  ['slaughter', ['牛肉', '鶏肉', '鸡肉', '雞肉', '羊肉', '鴨肉', '鸭肉', 'チキン', 'ビーフ', '牛脂', '鶏油', '鸡油', '肉エキス', 'チキンエキス', 'ビーフエキス', '肉汁', '骨汤', '骨湯', '쇠고기', '소고기', '닭고기', '양고기', '우지', '육수', '고기', 'เนื้อวัว', 'เนื้อไก่', 'ไก่', 'ไขมันสัตว์', 'น้ำซุปกระดูก']],
  ['origin', ['ゼラチン', 'コラーゲン', 'ショートニング', 'グリセリン', '乳化剤', '乳化劑', '明胶', '明膠', '吉利丁', '胶原蛋白', '乳化剂', '起酥油', '甘油', '젤라틴', '콜라겐', '쇼트닝', '글리세린', '유화제', 'เจลาติน', 'คอลลาเจน', 'อิมัลซิไฟเออร์', 'อิมัลซิฟายเออร์', 'กลีเซอรีน']],
  ['insect', ['コチニール', 'カルミン', 'セラック', '胭脂虫', '紫胶', '코치닐', '카르민', '셸락', 'โคชินีล']],
  ['enzyme', ['酵素', 'レンネット', '凝乳酶', '酶制剂', '효소', '레닛', 'เอนไซม์']],
  ['flavouring', ['香料', 'フレーバー', '香精', '향료', 'วัตถุแต่งกลิ่นรส', 'กลิ่นรส']],
];
const SUB_LOOKALIKE = ['酒石酸', '肉桂', '肉豆蔻', '牛油果', '果肉', '椰肉', '蟹肉', '鱼肉', '魚肉', '虾肉', '고기압', 'ハムスター'];
const SUB_NOT_ALCOHOL = ['酢', '醋', '식초', 'น้ำส้มสายชู', '糖醇', 'ノンアルコール', '無酒精', '无酒精', '무알콜', '무알코올'];
const SUB_HALAL = ['ハラール', 'ハラル', '할랄', '清真', '清眞', 'ฮาลาล'];
const SUB_PLANT = ['植物', '大豆', '식물성', '대두', '콩', 'จากพืช', 'ถั่วเหลือง', '海藻'];
const SUB_FISH = ['魚', '鱼', '생선', '어류', '물고기', '멸치', '새우', 'ปลา'];
const SUB_NOT_MEAT = ['ไข่', '鶏卵', '鸡蛋', '雞蛋', '계란', '달걀'];
const SUB_FLAVOUR_OF = ['風味', '风味', 'フレーバー', '맛', '향', 'กลิ่น'];
// "Made in a factory that also handles pork": a shared-line warning, not an ingredient.
const FACILITY = /(?:same|shared) (?:factory|facility|production line|line|equipment)|may contain|made in a factory|produced in a factory|traces? of|peut contenir|kann spuren|boleh mengandungi|mungkin mengandung|icerebilir|قد يحتوي|نفس المصنع|خط انتاج/;
const SUB_FACILITY = ['제조시설', '제조 시설', '같은 시설', '同じ工場', '同一工場', '製造ライン', '同じ製造', '同一生产线', '生产线', '同一工厂', '生產線', '可能含有', 'สายการผลิตเดียวกัน', 'อาจมี'];

const has = (s: string, xs: string[]) => xs.find((x) => s.includes(x)) ?? null;

function testScripts(raw: string): RuleHit | null {
  if (!/[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af\u0e00-\u0e7f]/.test(raw)) return null;
  let s = raw.normalize('NFKC').toLowerCase();
  for (const x of SUB_LOOKALIKE) s = s.split(x).join(' ');
  for (const [rule, xs] of SUB_HARAM) {
    const m = has(s, xs);
    if (!m) continue;
    if (rule === 'alcohol' && has(s, SUB_NOT_ALCOHOL)) continue;
    if (rule === 'pork' && has(s, SUB_FLAVOUR_OF) && !/肉|고기|เนื้อ/.test(s)) return { status: 'MUSHBOOH', rule: 'flavouring', matched: m };
    return { status: 'HARAM', rule, matched: m };
  }
  for (const [rule, xs] of SUB_DOUBT) {
    const m = has(s, xs);
    if (!m) continue;
    if (has(s, SUB_HALAL)) return null;
    if ((rule === 'origin' || rule === 'enzyme' || rule === 'flavouring') && (has(s, SUB_PLANT) || has(s, SUB_FISH))) return null;
    if (rule === 'slaughter' && (has(s, SUB_FISH) || has(s, SUB_NOT_MEAT))) return null;
    return { status: 'MUSHBOOH', rule, matched: m };
  }
  return null;
}

function test(text: string): RuleHit | null {
  const hit = testOne(text);
  // A shared-factory or "may contain" note isn't an ingredient: it can't make a product Not halal.
  if (hit?.status === 'HARAM' && (FACILITY.test(normWords(text)) || has(text.normalize('NFKC'), SUB_FACILITY))) return { status: 'MUSHBOOH', rule: 'facility', matched: hit.matched };
  return hit;
}

function testOne(text: string): RuleHit | null {
  const scripts = testScripts(text);
  if (scripts?.status === 'HARAM') return scripts;
  const s = normWords(text);
  if (!s) return scripts;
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
    // Seafood needs no slaughter: "crab meat" isn't a slaughter question (fish-only is a separate setting).
    if (rule === 'slaughter' && (FISH.test(s) || PLANT.test(s) || NOT_MEAT.test(s) || SEAFOOD.test(s))) return null;
    return { status: 'MUSHBOOH', rule, matched: m[0].trim() };
  }
  return scripts;
}

/**
 * The rule hit for one ingredient (worst wins), or null when none of bateekh's rules apply.
 * `context` is the text of the ingredient's parents, e.g. "emulsifier (vegetable)" for "E471".
 */
export function ruleFor(node: Pick<IngredientNode, 'text' | 'eNumber'>, context = ''): RuleHit | null {
  return applyChoices(baseRule(node, context), node);
}

/** True when the person's settings say this ingredient is fine (so HalalLens's doubt is set aside too). */
export function acceptedByChoice(node: Pick<IngredientNode, 'text' | 'eNumber'>, context = ''): boolean {
  return strictness.insects === 'accept' && baseRule(node, context)?.rule === 'insect';
}

function applyChoices(hit: RuleHit | null, node: Pick<IngredientNode, 'text' | 'eNumber'>): RuleHit | null {
  const s = normWords(node.text);
  if (hit?.rule === 'insect') {
    if (strictness.insects === 'accept') return null;
    if (strictness.insects === 'avoid') return { status: 'HARAM', rule: 'insect-avoided', matched: hit.matched };
  }
  if (hit) return hit;
  if (strictness.seafood === 'fish-only') {
    const m = SEAFOOD.exec(s);
    const sub = has(node.text.normalize('NFKC'), SUB_SEAFOOD);
    if ((m || sub) && !FLAVOUR_OF.test(s)) return { status: 'MUSHBOOH', rule: 'seafood', matched: m ? m[0].trim() : sub! };
  }
  if (strictness.level === 'strict') {
    const v = STRICT_VINEGAR.exec(s);
    if (v) return { status: 'MUSHBOOH', rule: 'vinegar', matched: v[0].trim() };
    const i = IMITATION.exec(s);
    if (i) return { status: 'MUSHBOOH', rule: 'imitation', matched: i[0].trim() };
  }
  return null;
}

function baseRule(node: Pick<IngredientNode, 'text' | 'eNumber'>, context = ''): RuleHit | null {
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
  facility: { status: 'MUSHBOOH', why: 'The label says it’s made where pork or alcohol is also handled. It isn’t listed as an ingredient.' },
  'insect-avoided': { status: 'HARAM', why: 'Made from insects. In your halal settings you chose to treat these as not halal.' },
  seafood: { status: 'MUSHBOOH', why: 'Shellfish or other seafood that isn’t fish. In your halal settings you chose the view that only fish is halal.' },
  vinegar: { status: 'MUSHBOOH', why: 'Vinegar made from wine, beer or malt. Most scholars accept it; in your halal settings you chose to be strict.' },
  imitation: { status: 'MUSHBOOH', why: 'Made to taste like beer or wine. In your halal settings you chose to be strict about these.' },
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
  facility: ['Is the production line cleaned between pork or alcohol products and this one?', 'Is this product certified halal?'],
  'insect-avoided': ['Is there a version of this product without the {x}?'],
  seafood: ['Is there a version of this product without shellfish?'],
  vinegar: ['What is the vinegar made from?'],
  imitation: [],
};
