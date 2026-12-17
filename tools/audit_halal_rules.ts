// Prints how bateekh's halal rules treat every ingredient-dictionary entry and a list of common
// ingredients, so a person can review the list for mistakes. Run: npx tsx tools/audit_halal_rules.ts
import dict from '../src/data/licensed/ingredients.off.json';
import { useDictionary } from '../src/ingredients/dictionary';
import { ruleFor } from '../src/halal/rules';

useDictionary(dict as any, true);
const COMMON = ['sugar', 'water', 'salt', 'wheat flour', 'palm oil', 'milk', 'skimmed milk powder', 'butter', 'cream', 'whole egg', 'chicken eggs', 'egg yolk', 'honey', 'yeast', 'cocoa butter', 'cocoa mass', 'soy lecithin', 'E322', 'E330', 'citric acid', 'E621', 'flavour enhancer', 'beef tomato', 'coconut meat', 'tuna', 'shrimp', 'cheese', 'mozzarella', 'whey', 'lactose', 'vanilla', 'vanillin', 'vanilla extract', 'natural flavouring', 'caramel', 'E150d', 'glucose syrup', 'modified starch', 'E1422', 'gelatin', 'E441', 'E471', 'E120', 'E904', 'E920', 'wine vinegar', 'malt vinegar', 'soy sauce', 'mirin', 'ethanol', 'rum', 'pork', 'chicken', 'beef', 'lamb', 'chicken stock', 'bone broth', 'animal fat', 'vegetable fat', 'shortening'];
const show = (x: string) => {
  const h = ruleFor({ text: x, eNumber: null });
  return h ? `${h.status === 'HARAM' ? 'NOT HALAL' : 'DOUBTFUL '} ${h.rule.padEnd(10)} ${x}` : `ok                   ${x}`;
};
console.log('--- common ingredients');
COMMON.forEach((x) => console.log(show(x)));
console.log('--- dictionary entries the rules flag (English name)');
const counts: Record<string, number> = {};
for (const e of (dict as any).entries) {
  const n = e.names.en?.[0] ?? e.id;
  const h = ruleFor({ text: n, eNumber: e.e });
  const k = h ? `${h.status}/${h.rule}` : 'none';
  counts[k] = (counts[k] ?? 0) + 1;
  if (process.argv[2] === '--all' || (h && h.status === 'HARAM')) console.log(show(n));
}
console.log(counts);
