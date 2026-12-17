// Words for results, shared by the result screen, history rows, share cards and the assistant.
// Every headline says what was actually found; uncertainty is never upgraded.
import type { Mood } from './components/Pal';
import { STATE_LABEL, type Finding, type IngredientAssessment, type IngredientState } from './assess';
import type { BoycottMatch, BoycottState } from './boycott';
import { CONCERN_TEXT } from './ingredients/dictionary';
import { t } from './i18n';
import { assessmentOf, boycottMatchOf, isNonFood, type ScanRecord } from './scan';

export const ingredientWord = (s: IngredientState) => t(STATE_LABEL[s]);
/** Symbol shown next to the words, so meaning never depends on colour alone. */
export const ingredientMark: Record<IngredientState, string> = { flagged: '✕', 'needs-check': '?', 'no-flags': '✓', incomplete: '…' };

export function boycottWord(m: BoycottMatch): string {
  switch (m.state) {
    case 'listed':
      return m.list?.kind === 'personal' ? t('On your avoid list') : t('On a boycott list');
    case 'no-match':
      return m.checked.length === 1 ? t('Not in {list}', { list: t(m.checked[0].name) }) : t('Not in the {n} lists checked', { n: m.checked.length });
    case 'ambiguous':
      return t('Possible match: pick one');
    default:
      return t('No boycott list loaded');
  }
}
export const boycottMark: Record<BoycottState, string> = { listed: '✕', 'no-match': '○', ambiguous: '?', unavailable: '–' };

export function coverageText(a: IngredientAssessment): string {
  if (a.total === 0) return t('No ingredient list yet');
  return t('{c} of {n} ingredients checked', { c: a.checked, n: a.total });
}

export const REASON_TEXT: Record<string, string> = {
  'no-ingredients': 'There is no ingredient list for this product yet.',
  'text-incomplete': 'The ingredient text looks incomplete or cut off.',
  'unchecked-items': 'Some ingredients have no verified rule yet.',
  'lookup-errors': 'Some lookups failed. Try again when you have a connection.',
  'only-non-food': 'Only non-food items were recognised.',
  'legacy-record': 'Saved by an older version of bateekh that could cut long lists short. Scan again for a full check.',
};

/** Ingredient name with where it sits, e.g. "gelatin (in filling)". */
export function findingName(f: Finding): string {
  const inside = f.path.length ? ' ' + t('(in {x})', { x: f.path[f.path.length - 1] }) : '';
  return f.node.text + inside;
}

export function findingWhy(f: Finding): string {
  if (f.source === 'avoid-list') return t('On your ingredient avoid list ({x}).', { x: f.avoidTerm ?? '' });
  if (f.source === 'halallens') {
    const said = f.check?.outcome === 'HARAM' ? t('not halal') : f.check?.outcome === 'MUSHBOOH' ? t('doubtful') : f.check?.outcome === 'HALAL' ? t('halal') : f.check?.outcome === 'NOT_FOOD' ? t('not a food ingredient') : null;
    if (said) return t('HalalLens says: {x}.', { x: said }) + (f.concern ? ' ' + t(CONCERN_TEXT[f.concern].explain) : '');
  }
  if (f.concern) return t(CONCERN_TEXT[f.concern].explain);
  if (f.kind === 'error') return t('The lookup failed. Try again.');
  return t('No verified rule for this ingredient yet.');
}

export interface Headline {
  head: string;
  sub: string;
  mood: Mood;
}

/** The one-line summary at the top of a result. Concern first; uncertainty stays uncertain. */
export function headline(r: ScanRecord, avoid: string[] = []): Headline {
  const a = assessmentOf(r, avoid);
  const b = boycottMatchOf(r);
  const listed = b.state === 'listed';
  if (!a && isNonFood(r)) {
    return {
      head: t('Not a food product'),
      sub: t('No food check applies. The ingredients are listed for reference.') + (listed ? ' · ' + boycottWord(b) : ''),
      mood: listed ? 'worried' : 'thinking',
    };
  }
  if (!a) {
    // brand lookup
    return {
      head: boycottWord(b),
      sub: listed ? t('{b} is on {list}.', { b: b.entry!.n, list: t(b.list!.name) }) : b.state === 'unavailable' ? t('No boycott list is loaded on this phone, so this brand was not checked.') : t('This only checks boycott lists, not ingredients.'),
      mood: listed ? 'worried' : 'thinking',
    };
  }
  const top = a.findings[0];
  switch (a.state) {
    case 'flagged':
      return { head: ingredientWord('flagged'), sub: t('{x}: {why}', { x: findingName(top), why: findingWhy(top) }), mood: 'worried' };
    case 'needs-check': {
      const n = a.findings.filter((f) => f.kind === 'needs-check').length;
      return { head: ingredientWord('needs-check'), sub: n === 1 ? t('{x} needs its source checked.', { x: findingName(top) }) : t('{x} and {n} more need their source checked.', { x: findingName(top), n: n - 1 }), mood: 'thinking' };
    }
    case 'no-flags':
      return { head: ingredientWord('no-flags'), sub: coverageText(a) + (listed ? ' · ' + boycottWord(b) : ''), mood: listed ? 'worried' : 'happy' };
    default:
      return { head: ingredientWord('incomplete'), sub: coverageText(a) + '. ' + t(REASON_TEXT[a.reasons[0]] ?? REASON_TEXT['unchecked-items']), mood: 'thinking' };
  }
}
