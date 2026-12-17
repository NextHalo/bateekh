import type { IngredientCheck } from '../src/api/halal';
import { assessIngredients } from '../src/assess';
import { useDictionary } from '../src/ingredients/dictionary';
import { leaves, parseIngredientText } from '../src/ingredients/parse';
import { testDictionary } from './fixtures/dictionary';

const ok = (id: string, name: string, outcome: IngredientCheck['outcome'] = 'HALAL'): IngredientCheck => ({ id, name, outcome, explanation: null, matchedName: name, source: 'halallens', checkedAt: 0 });
const allChecks = (text: string, outcome: IngredientCheck['outcome'] = 'HALAL') => leaves(parseIngredientText(text).nodes).map((n) => ok(n.id, n.text, outcome));

beforeEach(() => useDictionary({ ...testDictionary, entries: [] }, true));

describe('regression 1: nothing positive from incomplete evidence', () => {
  test('a 31st flagged ingredient stays visible', () => {
    const names = Array.from({ length: 31 }, (_, i) => `item${i + 1}`);
    const list = parseIngredientText(names.join(', '));
    const checks = leaves(list.nodes).map((n) => ok(n.id, n.text, n.text === 'item31' ? 'HARAM' : 'HALAL'));
    const a = assessIngredients(list, checks);
    expect(a.total).toBe(31);
    expect(a.state).toBe('flagged');
    expect(a.findings[0].node.text).toBe('item31');
  });

  test('gelatin inside a filling is kept and needs checking', () => {
    useDictionary(testDictionary, true);
    const text = 'Sugar, filling (gelatin, water), salt';
    const a = assessIngredients(parseIngredientText(text), allChecks(text));
    expect(a.findings.map((f) => f.node.text)).toContain('gelatin');
    expect(a.state).toBe('needs-check');
    expect(a.findings[0].path).toEqual(['filling']);
  });

  test('complete, fully checked list can say "no flagged ingredients found"', () => {
    const text = 'water, salt';
    const a = assessIngredients(parseIngredientText(text), allChecks(text));
    expect(a.state).toBe('no-flags');
    expect(a.checked).toBe(2);
  });

  test('a missing batch result is not treated as fine', () => {
    const text = 'water, salt, sugar';
    const checks = allChecks(text).slice(0, 2); // sugar never answered
    expect(assessIngredients(parseIngredientText(text), checks).state).toBe('incomplete');
  });

  test('empty results never produce a positive conclusion', () => {
    expect(assessIngredients(parseIngredientText('water, salt'), []).state).toBe('incomplete');
    expect(assessIngredients(parseIngredientText(''), []).state).toBe('incomplete');
    expect(assessIngredients(null, []).state).toBe('incomplete');
  });

  test('all NOT_FOOD answers never produce a positive conclusion', () => {
    const text = 'water, salt';
    const a = assessIngredients(parseIngredientText(text), allChecks(text, 'NOT_FOOD'));
    expect(a.state).toBe('incomplete');
    expect(a.reasons).toContain('only-non-food');
  });

  test('a failed lookup never produces a positive conclusion', () => {
    const text = 'water, salt';
    const checks = allChecks(text);
    checks[1] = ok(checks[1].id, 'salt', 'ERROR');
    const a = assessIngredients(parseIngredientText(text), checks);
    expect(a.state).toBe('incomplete');
    expect(a.reasons).toContain('lookup-errors');
  });

  test('truncated text (e.g. from OCR) never produces a positive conclusion', () => {
    const text = 'water, salt, emulsif…';
    const a = assessIngredients(parseIngredientText(text), allChecks(text));
    expect(a.state).toBe('incomplete');
    expect(a.reasons).toContain('text-incomplete');
  });

  test('a flagged item stays visible even when others are missing', () => {
    const text = 'water, lard, sugar';
    const checks = allChecks(text).filter((c) => c.name !== 'sugar').map((c) => (c.name === 'lard' ? { ...c, outcome: 'HARAM' as const } : c));
    const a = assessIngredients(parseIngredientText(text), checks);
    expect(a.state).toBe('flagged');
    expect(a.findings.find((f) => f.node.text === 'sugar')?.kind).toBe('unresolved');
  });

  test('personal avoid list flags by name and by E-number', () => {
    const a = assessIngredients(parseIngredientText('water, emulsifier E471'), [], ['E471']);
    expect(a.state).toBe('flagged');
    expect(a.findings[0].source).toBe('avoid-list');
  });

  test('dictionary match by E-number and by Arabic name', () => {
    useDictionary(testDictionary, true);
    const a = assessIngredients(parseIngredientText('ماء، جِيلَاتِين، E-471'), []);
    expect(a.findings.filter((f) => f.kind === 'needs-check').map((f) => f.dict?.entry.id).sort()).toEqual(['en:e471', 'en:gelatin']);
  });

  test('entries sharing a name: used when they agree, skipped when they disagree', () => {
    useDictionary({ ...testDictionary, entries: [
      { id: 'en:a', names: { en: ['shared'] }, e: null, concern: 'animal-derived', source: 'x' },
      { id: 'en:b', names: { en: ['other', 'shared'] }, e: null, concern: 'animal-derived', source: 'x' },
      { id: 'en:c', names: { en: ['split'] }, e: null, concern: 'animal-derived', source: 'x' },
      { id: 'en:d', names: { en: ['split'] }, e: null, concern: 'origin-varies', source: 'x' },
    ] }, true);
    const a = assessIngredients(parseIngredientText('shared, split'), []);
    expect(a.findings.find((f) => f.node.text === 'shared')?.dict?.entry.id).toBe('en:a');
    expect(a.findings.find((f) => f.node.text === 'split')?.kind).toBe('unresolved');
  });

  test('with no classifier and no dictionary, coverage is honest', () => {
    const a = assessIngredients(parseIngredientText('water, salt'), []);
    expect(a.checked).toBe(0);
    expect(a.total).toBe(2);
  });
});
