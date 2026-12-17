// Turns the evidence for one product into four separate answers that are never merged
// into a single "halal" verdict:
//   1. Ingredient screening  (what each printed ingredient's sources say)
//   2. Certification         (only label claims for now; never treated as verified)
//   3. Boycott listing       (which list, which entity matched, how current)
//   4. Community notes       (evidence to read, not a ruling)
// "No flagged ingredients found" is only possible when every ingredient was checked
// and the ingredient text itself is complete.
import type { IngredientCheck } from './api/halal';
import { lookup, type Concern, type DictMatch } from './ingredients/dictionary';
import { leaves, type IngredientList, type IngredientNode } from './ingredients/parse';
import { normKey } from './text/normalize';

export type IngredientState = 'flagged' | 'needs-check' | 'no-flags' | 'incomplete';

export type FindingKind =
  | 'flagged' // a source the user relies on flags it (HalalLens "haram", or the user's own avoid list)
  | 'needs-check' // origin unclear or doubtful: ask the manufacturer
  | 'ok' // a classification source answered and raised no concern
  | 'not-food' // the source says it isn't a food ingredient
  | 'unresolved' // nothing we trust covers it yet
  | 'error'; // the lookup failed: unknown, not "fine"

export interface Finding {
  node: Pick<IngredientNode, 'id' | 'text' | 'eNumber' | 'percent'>;
  /** Parent ingredient names, e.g. ["filling"] for gelatin inside a filling. */
  path: string[];
  kind: FindingKind;
  /** Where the answer came from. */
  source: 'halallens' | 'dictionary' | 'avoid-list' | 'none';
  concern?: Concern;
  dict?: DictMatch;
  check?: IngredientCheck;
  /** For avoid-list hits: the term from the user's list. */
  avoidTerm?: string;
}

export interface IngredientAssessment {
  state: IngredientState;
  /** Ingredients on the label (without the "container" names like "filling"). */
  total: number;
  /** Ingredients that some source covered (flagged, needs check, ok or not food). */
  checked: number;
  findings: Finding[];
  /** The ingredient text was complete and parsed cleanly. */
  sourceComplete: boolean;
  reasons: IncompleteReason[];
}

export type IncompleteReason = 'no-ingredients' | 'text-incomplete' | 'unchecked-items' | 'lookup-errors' | 'only-non-food' | 'legacy-record';

export interface CertificationInfo {
  /** 'label-claim': a halal label is listed for the product on Open Food Facts. Not verified by bateekh. */
  state: 'none-found' | 'label-claim';
  labels: string[];
  source: string | null;
}

export function certificationFrom(labelTags: string[] | undefined | null, source = 'Open Food Facts'): CertificationInfo {
  const labels = (labelTags ?? []).filter((t) => /halal/i.test(t));
  return labels.length ? { state: 'label-claim', labels, source } : { state: 'none-found', labels: [], source: null };
}

function pathsOf(nodes: IngredientNode[]): Map<string, string[]> {
  const out = new Map<string, string[]>();
  const walk = (n: IngredientNode[], p: string[]) => n.forEach((x) => (out.set(x.id, p), walk(x.children, [...p, x.text])));
  walk(nodes, []);
  return out;
}

const RANK: Record<FindingKind, number> = { flagged: 0, 'needs-check': 1, error: 2, unresolved: 3, 'not-food': 4, ok: 5 };

export function assessIngredients(list: IngredientList | null | undefined, checks: IngredientCheck[] = [], avoid: string[] = []): IngredientAssessment {
  const reasons: IncompleteReason[] = [];
  if (!list || list.nodes.length === 0) {
    return { state: 'incomplete', total: 0, checked: 0, findings: [], sourceComplete: false, reasons: ['no-ingredients'] };
  }
  const byId = new Map(checks.map((c) => [c.id, c]));
  const paths = pathsOf(list.nodes);
  const avoidKeys = avoid.map((a) => ({ term: a, key: normKey(a) })).filter((a) => a.key.length >= 3);

  const findings: Finding[] = leaves(list.nodes).map((node) => {
    const path = paths.get(node.id) ?? [];
    const base = { node: { id: node.id, text: node.text, eNumber: node.eNumber, percent: node.percent }, path };
    const key = normKey(node.text);
    const avoidHit = avoidKeys.find((a) => a.key === key || (node.eNumber && normKey(node.eNumber) === a.key));
    if (avoidHit) return { ...base, kind: 'flagged', source: 'avoid-list', avoidTerm: avoidHit.term } as Finding;

    const check = byId.get(node.id);
    const dict = lookup(node) ?? undefined;
    if (check?.outcome === 'HARAM') return { ...base, kind: 'flagged', source: 'halallens', check, dict, concern: dict?.entry.concern };
    if (check?.outcome === 'MUSHBOOH') return { ...base, kind: 'needs-check', source: 'halallens', check, dict, concern: dict?.entry.concern };
    // A dictionary note about origin outranks a plain "ok": the origin question is still open.
    if (dict) return { ...base, kind: 'needs-check', source: 'dictionary', dict, concern: dict.entry.concern, check };
    if (check?.outcome === 'HALAL') return { ...base, kind: 'ok', source: 'halallens', check };
    if (check?.outcome === 'NOT_FOOD') return { ...base, kind: 'not-food', source: 'halallens', check };
    if (check?.outcome === 'ERROR') return { ...base, kind: 'error', source: 'halallens', check };
    return { ...base, kind: 'unresolved', source: check ? 'halallens' : 'none', check };
  });

  findings.sort((a, b) => RANK[a.kind] - RANK[b.kind]); // concerns first, routine last (stable within each kind)

  const count = (k: FindingKind) => findings.filter((f) => f.kind === k).length;
  const checked = findings.filter((f) => f.kind !== 'unresolved' && f.kind !== 'error').length;
  if (!list.complete) reasons.push('text-incomplete');
  if (count('unresolved')) reasons.push('unchecked-items');
  if (count('error')) reasons.push('lookup-errors');
  if (findings.length > 0 && count('not-food') === findings.length) reasons.push('only-non-food');

  let state: IngredientState;
  if (count('flagged')) state = 'flagged';
  else if (count('needs-check')) state = 'needs-check';
  else if (reasons.length === 0 && count('ok') > 0) state = 'no-flags';
  else state = 'incomplete';

  return { state, total: findings.length, checked, findings, sourceComplete: list.complete, reasons };
}

/** Headline words for each state. English keys for t(). */
export const STATE_LABEL: Record<IngredientState, string> = {
  flagged: 'Flagged ingredient',
  'needs-check': 'Source needs checking',
  'no-flags': 'No flagged ingredients found',
  incomplete: 'Incomplete check',
};
