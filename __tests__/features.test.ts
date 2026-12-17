import { plan } from '../src/reminders';
import { weekOf } from '../src/recap';
import { allEntries, plainName, useDictionary } from '../src/ingredients/dictionary';

describe('reminders (worked out on the phone)', () => {
  const at = (h: number) => new Date(2027, 0, 10, h, 0, 0);
  test('off means nothing is scheduled', () => {
    expect(plan({ on: false, streak: 5, activeToday: false, challengesLeft: 3 }, at(10))).toEqual([]);
  });
  test('a streak at risk gets an 8pm nudge; tomorrow morning brings new challenges', () => {
    const p = plan({ on: true, streak: 4, activeToday: false, challengesLeft: 3 }, at(10));
    expect(p.map((x) => x.id)).toEqual(['streak', 'morning', 'miss']);
    expect(p[0].at.getHours()).toBe(20);
    expect(p[0].title).toContain('4');
    expect(p[1].at.getDate()).toBe(11);
  });
  test('active today with challenges left: challenge nudge instead; nothing for the past', () => {
    expect(plan({ on: true, streak: 4, activeToday: true, challengesLeft: 2 }, at(10))[0].id).toBe('challenges');
    expect(plan({ on: true, streak: 4, activeToday: false, challengesLeft: 3 }, at(21)).map((x) => x.id)).toEqual(['morning', 'miss']);
  });
});

describe('weekly recap', () => {
  const now = Date.UTC(2027, 0, 10);
  const rec = (id: string, daysAgo: number, extra: any = {}) => ({ id, barcode: id, name: id, brand: null, at: now - daysAgo * 86400000, kind: 'barcode', ingredients: [], community: [], ...extra }) as any;
  test('counts different products from the last 7 days and the put-backs', () => {
    const w = weekOf([rec('1', 1), rec('1', 2), rec('2', 3, { kept: 2.5 }), rec('3', 9), rec('4', 1, { kind: 'demo' })], now);
    expect(w.scans).toBe(2);
    expect(w.putBack).toBe(1);
    expect(w.kept).toBe(2.5);
  });
});

describe('ingredient guide', () => {
  test('lists every entry, with everyday names for E-numbers', () => {
    // Tests use a stub instead of the licensed data, so load a small dictionary here.
    useDictionary({ id: 't', name: 'test', version: 1, licence: 'test', reviewer: 'unreviewed', entries: [
      { id: 'en:e120', names: { en: ['E120', 'Cochineal', 'carmine'] }, e: 'E120', concern: 'animal-derived', source: 'x' },
      { id: 'en:gelatin', names: { en: ['gelatin'] }, e: null, concern: 'animal-derived', source: 'x' },
    ] }, true);
    const all = allEntries();
    expect(all.length).toBe(2);
    expect(plainName(all.find((x) => x.e === 'E120')!)).toBe('Cochineal');
  });
});

import { healthFromOff } from '../src/health';
describe('health facts from Open Food Facts', () => {
  test('reads grades, allergens, additives and origin, and drops anything odd', () => {
    const h = healthFromOff({
      nutriscore_grade: 'D', nova_group: '4', allergens_tags: ['en:milk', 'en:milk', 'javascript:x', 5],
      traces_tags: ['en:nuts'], additives_tags: ['en:e471', 'en:e322i', 'evil'], ingredients_analysis_tags: ['en:palm-oil'],
      manufacturing_places: '  Poland   ' + 'x'.repeat(200),
    })!;
    expect(h.nutri).toBe('d');
    expect(h.nova).toBe(4);
    expect(h.allergens).toEqual(['en:milk']);
    expect(h.additives).toEqual(['E471', 'E322i']);
    expect(h.palmOil).toBe('yes');
    expect(h.madeIn!.length).toBeLessThanOrEqual(80);
    expect(h.madeIn!.startsWith('Poland')).toBe(true);
  });
  test('nothing useful means no health card', () => {
    expect(healthFromOff({ nutriscore_grade: 'unknown', nova_group: 9 })).toBeNull();
  });
});

import { ingredientsFromLines } from '../src/ocr';
describe('reading the ingredients from label text', () => {
  test('takes the paragraph after "Ingredients" and stops at nutrition', () => {
    const r = ingredientsFromLines(['CHOCO WAFER', 'Ingredients: Sugar, wheat flour, palm', 'fat, emul-', 'sifier (E471), cocoa.', 'Nutrition per 100 g', 'Energy 2100 kJ']);
    expect(r.found).toBe(true);
    expect(r.text).toBe('Sugar, wheat flour, palm fat, emulsifier (E471), cocoa.');
  });
  test('works for other languages and without a heading', () => {
    expect(ingredientsFromLines(['المكونات: سكر، دقيق القمح، جيلاتين', 'القيمة الغذائية']).text).toBe('سكر، دقيق القمح، جيلاتين');
    expect(ingredientsFromLines(['Bahan-bahan: gula, tepung']).text).toBe('gula, tepung');
    expect(ingredientsFromLines(['Sugar, salt']).found).toBe(false);
  });
});
