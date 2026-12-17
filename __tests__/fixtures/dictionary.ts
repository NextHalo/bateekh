// Small synthetic dictionary for tests. Not real evidence.
import type { Dictionary } from '../../src/ingredients/dictionary';
export const testDictionary: Dictionary = {
  id: 'test', name: 'Test dictionary', version: 1, licence: 'test', reviewer: 'unreviewed',
  entries: [
    { id: 'en:gelatin', names: { en: ['gelatin', 'gelatine'], ar: ['جيلاتين'] }, e: null, concern: 'animal-derived', source: 'https://example.test/gelatin' },
    { id: 'en:e471', names: { en: ['E471', 'mono- and diglycerides of fatty acids'] }, e: 'E471', concern: 'origin-varies', source: 'https://example.test/e471' },
  ],
};
