import { leaves, parseIngredientText } from '../src/ingredients/parse';
import { eNumberOf, normKey, normWords } from '../src/text/normalize';

const names = (t: string) => leaves(parseIngredientText(t).nodes).map((n) => n.text);

describe('ingredient parser', () => {
  test('nested ingredients are kept (regression 1)', () => {
    const l = parseIngredientText('Sugar, filling (gelatin, water), salt');
    expect(l.nodes.map((n) => n.text)).toEqual(['Sugar', 'filling', 'salt']);
    expect(l.nodes[1].children.map((n) => n.text)).toEqual(['gelatin', 'water']);
    expect(names('Sugar, filling (gelatin, water), salt')).toContain('gelatin');
    expect(l.complete).toBe(true);
  });
  test('deep nesting and bracket kinds', () => {
    expect(names('chocolate [cocoa mass, emulsifier (soy lecithin {E322})], milk')).toEqual(['cocoa mass', 'E322', 'milk']);
  });
  test('percentages and decimals stay with their ingredient', () => {
    const l = parseIngredientText('milk 12.5%, hazelnuts (13%), cocoa 1,5 %, salt.');
    expect(l.nodes.map((n) => [n.text, n.percent])).toEqual([['milk', 12.5], ['hazelnuts', 13], ['cocoa', 1.5], ['salt', null]]);
  });
  test('E-numbers recognised in many spellings', () => {
    expect(eNumberOf('emulsifier E471')).toBe('E471');
    expect(eNumberOf('e-120')).toBe('E120');
    expect(eNumberOf('colour E 160a')).toBe('E160A');
    expect(eNumberOf('vitamin E')).toBeNull();
    expect(eNumberOf('Emulsifier')).toBeNull();
  });
  test('Arabic separators and Arabic-Indic digits', () => {
    const l = parseIngredientText('سكر، جيلاتين ٥٪؛ ماء');
    expect(l.nodes.map((n) => [n.text, n.percent])).toEqual([['سكر', null], ['جيلاتين', 5], ['ماء', null]]);
  });
  test('unbalanced brackets are flagged, nothing dropped', () => {
    const l = parseIngredientText('sugar, filling (gelatin, water, salt');
    expect(l.complete).toBe(false);
    expect(l.issues).toContain('unbalanced-brackets');
    expect(names('sugar, filling (gelatin, water, salt')).toEqual(expect.arrayContaining(['gelatin', 'water', 'salt']));
  });
  test('long ingredient text is not dropped', () => {
    const long = 'a'.repeat(200);
    expect(names(`sugar, ${long}`)).toContain(long);
  });
  test('truncated text is marked incomplete', () => {
    expect(parseIngredientText('sugar, salt, emulsif…').complete).toBe(false);
    expect(parseIngredientText('').complete).toBe(false);
  });
  test('raw label order preserved', () => {
    expect(names('c, b, a')).toEqual(['c', 'b', 'a']);
  });
});

describe('normalisation', () => {
  test('keeps non-Latin letters', () => {
    expect(normKey('جيلاتين')).toBe('جيلاتين');
    expect(normKey('Nestlé')).toBe('nestle');
    expect(normKey('Ülker')).toBe('ulker');
  });
  test('Arabic diacritics and letter variants unify', () => {
    expect(normKey('جِيلَاتِين')).toBe(normKey('جيلاتين'));
    expect(normKey('أنسولين')).toBe(normKey('انسولين'));
    expect(normKey('کوکا')).toBe(normKey('كوكا')); // Urdu keheh vs Arabic kaf
  });
  test('different Arabic words stay different', () => {
    expect(normKey('سكر')).not.toBe(normKey('ملح'));
  });
  test('symbols-only input gives an empty key', () => {
    expect(normKey('!!! ---')).toBe('');
    expect(normWords('  ')).toBe('');
  });
});
