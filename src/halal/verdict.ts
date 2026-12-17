// The halal verdict at the top of every result: Halal, Halal (certified on label), Not halal,
// Doubtful, or Not sure. It combines bateekh's own rules (src/halal/rules.ts, works offline)
// with HalalLens when it was reached, and the product's halal label. Every reason says which
// source gave it, so the person can see why.
import { certificationFrom } from '../assess';
import type { IngredientCheck } from '../api/halal';
import { leaves, type IngredientList, type IngredientNode } from '../ingredients/parse';
import { isNonFood, legacyListAndChecks, type ScanRecord } from '../scan';
import { acceptedByChoice, RULE_TEXT, ruleFor, type HalalRule } from './rules';

export type HalalVerdict = 'halal' | 'certified' | 'not-halal' | 'doubtful' | 'unknown' | 'not-food';

export interface HalalReason {
  id: string;
  name: string;
  /** Parent ingredient, e.g. "filling". */
  inside: string | null;
  status: 'HARAM' | 'MUSHBOOH';
  sources: ('bateekh' | 'HalalLens')[];
  rule: HalalRule | null;
  /** HalalLens's own explanation, if it gave one. */
  explanation: string | null;
}

export interface HalalResult {
  verdict: HalalVerdict;
  /** Worst first: not halal, then doubtful. */
  reasons: HalalReason[];
  /** Halal labels listed for the product (not verified by bateekh). */
  labels: string[];
  /** Ingredients on the label. */
  total: number;
  /** HalalLens answered for this many ingredients. */
  halalLensAnswered: number;
  /** Why the verdict is "Not sure", if it is. */
  unsure: 'no-ingredients' | 'incomplete' | 'brand-only' | null;
}

function walk(list: IngredientList): { node: IngredientNode; parent: IngredientNode | null }[] {
  const out: { node: IngredientNode; parent: IngredientNode | null }[] = [];
  const go = (ns: IngredientNode[], parent: IngredientNode | null) =>
    ns.forEach((n) => (n.children.length ? go(n.children, n) : out.push({ node: n, parent })));
  go(list.nodes, null);
  return out;
}

export function halalOf(r: ScanRecord): HalalResult {
  const labels = certificationFrom(r.labels).labels;
  const base = { labels, total: 0, halalLensAnswered: 0, reasons: [] as HalalReason[] };
  if (isNonFood(r)) return { ...base, verdict: 'not-food', unsure: null };
  if (r.kind === 'brand') return { ...base, verdict: 'unknown', unsure: 'brand-only' };

  let list: IngredientList | null | undefined = r.list;
  let checks: IngredientCheck[] = r.checks ?? [];
  const legacy = r.v !== 2;
  if (legacy) ({ list, checks } = legacyListAndChecks(r));

  if (!list || list.nodes.length === 0) {
    return { ...base, verdict: labels.length ? 'certified' : 'unknown', unsure: labels.length ? null : 'no-ingredients' };
  }

  const byId = new Map(checks.map((c) => [c.id, c]));
  const items = walk(list);
  const reasons: HalalReason[] = [];
  let answered = 0;
  for (const { node, parent } of items) {
    const hit = ruleFor(node, parent?.text ?? '');
    const c = byId.get(node.id);
    if (c && c.outcome !== 'ERROR' && c.outcome !== 'UNRESOLVED') answered++;
    // The person's own settings settle questions scholars differ on (e.g. insects): HalalLens's
    // view of that one ingredient is set aside too (it's a question of opinion, not of what's in it).
    const settled = acceptedByChoice(node, parent?.text ?? '');
    const lens = c?.outcome === 'HARAM' && !settled ? 'HARAM' : c?.outcome === 'MUSHBOOH' && !settled ? 'MUSHBOOH' : null;
    const status = hit?.status === 'HARAM' || lens === 'HARAM' ? 'HARAM' : hit || lens ? 'MUSHBOOH' : null;
    if (!status) continue;
    const sources: HalalReason['sources'] = [];
    if (hit) sources.push('bateekh');
    if (lens) sources.push('HalalLens');
    reasons.push({ id: node.id, name: node.text, inside: parent?.text ?? null, status, sources, rule: hit?.rule ?? null, explanation: c?.explanation ?? null });
  }
  reasons.sort((a, b) => (a.status === b.status ? 0 : a.status === 'HARAM' ? -1 : 1));
  const res = { labels, total: items.length, halalLensAnswered: answered, reasons };

  // Something clearly not halal outweighs everything, a label included (the data may be wrong; the person is told to check).
  if (reasons.some((x) => x.status === 'HARAM')) return { ...res, verdict: 'not-halal', unsure: null };
  if (labels.length) return { ...res, verdict: 'certified', unsure: null };
  if (reasons.length) return { ...res, verdict: 'doubtful', unsure: null };
  // "Halal" needs the whole ingredient list: a cut-off list could hide the one that matters.
  const complete = legacy ? items.length < 30 && r.halal === 'HALAL' : list.complete && !list.issues.includes('truncated');
  if (!complete) return { ...res, verdict: 'unknown', unsure: 'incomplete' };
  return { ...res, verdict: 'halal', unsure: null };
}

export const VERDICT_WORD: Record<HalalVerdict, string> = {
  halal: 'Halal',
  certified: 'Halal (certified on label)',
  'not-halal': 'Not halal',
  doubtful: 'Doubtful',
  unknown: 'Not sure',
  'not-food': 'Not a food product',
};
export const VERDICT_MARK: Record<HalalVerdict, string> = { halal: '✓', certified: '✓', 'not-halal': '✕', doubtful: '?', unknown: '…', 'not-food': '–' };

export function reasonWhy(x: HalalReason): string {
  return x.rule ? RULE_TEXT[x.rule].why : x.status === 'HARAM' ? 'HalalLens rates this ingredient as not halal.' : 'HalalLens rates this ingredient as doubtful.';
}
