// Words for results, shared by the result screen, history rows, share cards and the assistant.
// Every headline says what was actually found; uncertainty is never upgraded.
import type { Mood } from './components/Pal';
import { STATE_LABEL, type Finding, type IngredientAssessment, type IngredientState } from './assess';
import type { BoycottMatch, BoycottState } from './boycott';
import { CONCERN_TEXT } from './ingredients/dictionary';
import { t } from './i18n';
import { assessmentOf, boycottMatchOf, isNonFood, type ScanRecord } from './scan';
import { halalOf, VERDICT_MARK, VERDICT_WORD, type HalalVerdict } from './halal/verdict';

/** Colours for each halal verdict (background, text). */
export function verdictColours(v: HalalVerdict, c: { halalBg: string; halalText: string; haramBg: string; haramText: string; doubtBg: string; doubtText: string; unknownBg: string; unknownText: string }) {
  return v === 'halal' || v === 'certified' ? { bg: c.halalBg, fg: c.halalText } : v === 'not-halal' ? { bg: c.haramBg, fg: c.haramText } : v === 'doubtful' ? { bg: c.doubtBg, fg: c.doubtText } : { bg: c.unknownBg, fg: c.unknownText };
}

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
  // Food products lead with the halal verdict (bateekh rules + HalalLens + label), as in 1.x.
  const h = halalOf(r);
  if (h.verdict !== 'not-food') {
    const first = h.reasons[0];
    const nm = first ? first.name + (first.inside ? ' ' + t('(in {x})', { x: first.inside }) : '') : '';
    const avoidHit = a.findings.find((f) => f.source === 'avoid-list');
    const extra = [avoidHit ? t('{x} is on your avoid list.', { x: findingName(avoidHit) }) : '', listed ? boycottWord(b) + '.' : ''].filter(Boolean).join(' ');
    const sub =
      h.verdict === 'not-halal' ? t('Contains {x}.', { x: nm })
      : h.verdict === 'doubtful' ? (h.reasons.length === 1 ? t('{x} could come from a non-halal source.', { x: nm }) : t('{x} and {n} more could come from non-halal sources. Look for a halal logo.', { x: nm, n: h.reasons.length - 1 }))
      : h.verdict === 'certified' ? t('A halal label is listed. bateekh hasn’t verified it.')
      : h.verdict === 'halal' ? t('No haram or doubtful ingredients found in the {n} listed.', { n: h.total })
      : h.unsure === 'no-ingredients' ? t('There’s no ingredient list for this product yet.')
      : t('The ingredient list looks cut off, so bateekh can’t be sure.');
    const mood: Mood = h.verdict === 'not-halal' || listed || avoidHit ? 'worried' : h.verdict === 'halal' ? 'excited' : h.verdict === 'certified' ? 'happy' : 'thinking';
    return { head: VERDICT_MARK[h.verdict] + ' ' + t(VERDICT_WORD[h.verdict]), sub: [sub, extra].filter(Boolean).join(' '), mood };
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

/** The result banner in bateekh's original look: one short headline and one line under it.
 *  A boycott listing leads ("Boycotted brand"), as in 1.x; otherwise the halal verdict does. */
export function banner(r: ScanRecord, avoid: string[] = []): Headline & { tone: 'bad' | 'good' | 'doubt' | 'unknown' } {
  const base = headline(r, avoid);
  const b = boycottMatchOf(r);
  const a = assessmentOf(r, avoid);
  const h = halalOf(r).verdict;
  const listed = b.state === 'listed';
  const name = b.entry?.n ?? r.brand ?? '';
  if (listed && b.list?.kind !== 'personal') {
    if (a && h === 'not-halal') return { head: t('Not halal, and boycotted'), sub: t('Best to put this one back.'), mood: 'worried', tone: 'bad' };
    return { head: t('Boycotted brand'), sub: t('{b} is on the boycott list.', { b: name }), mood: 'worried', tone: 'bad' };
  }
  if (!a) return { ...base, tone: listed ? 'bad' : 'unknown' };
  const head =
    h === 'not-halal' ? t('Not halal')
    : h === 'doubtful' ? t('Doubtful')
    : h === 'certified' ? t('Halal label listed')
    : h === 'halal' ? t('Halal ✓ — enjoy.')
    : h === 'not-food' ? base.head
    : t('Not sure yet');
  const tone = listed || h === 'not-halal' ? 'bad' : h === 'halal' || h === 'certified' ? 'good' : h === 'doubtful' ? 'doubt' : 'unknown';
  return { head, sub: base.sub, mood: base.mood, tone };
}
