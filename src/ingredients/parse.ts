// Ingredient lists, kept the way the label says them.
// "Sugar, filling (gelatin, water), salt" → sugar · filling → [gelatin, water] · salt.
// Nothing is dropped: long text, percentages, decimals ("1.5%"), E-numbers and Arabic
// separators (، ؛) are kept. If brackets don't balance, the list is marked incomplete
// so the person can correct it by hand.
import { asciiDigits, eNumberOf, normKey } from '../text/normalize';

export interface IngredientNode {
  /** Stable within this list: position path, e.g. "2.1" = first item inside the second. */
  id: string;
  /** The words as printed, without the percentage. */
  text: string;
  /** Exactly as printed, including percentage and brackets. */
  raw: string;
  percent: number | null;
  eNumber: string | null;
  children: IngredientNode[];
}

export type IngredientSource = 'off-structured' | 'off-text' | 'manual' | 'ocr' | 'demo';

export interface IngredientList {
  nodes: IngredientNode[];
  /** The full original text, unchanged. */
  originalText: string;
  language: string | null;
  source: IngredientSource;
  retrievedAt: number;
  market: string | null;
  /** False when the text was missing, cut off, or couldn't be parsed cleanly. */
  complete: boolean;
  issues: ParseIssue[];
}

export type ParseIssue = 'empty' | 'unbalanced-brackets' | 'truncated' | 'no-text' | 'structured-mismatch';

const OPEN = '([{（［';
const CLOSE = ')]}）］';
// Commas and semicolons in Latin, Arabic and full-width forms. Full stops only end the list.
const SEPARATORS = new Set([',', ';', '،', '؛', '，', '；', '、']); // 、 Japanese/Chinese list comma

function percentOf(s: string): { text: string; percent: number | null } {
  const t = asciiDigits(s);
  const m = t.match(/(\d+(?:[.,٫]\d+)?)\s*[%٪]/);
  if (!m) return { text: s.trim(), percent: null };
  const percent = Number(m[1].replace(/[,٫]/, '.'));
  // Remove only the percentage itself (and an "at least"/"min." style word directly before it is left alone).
  const text = t.replace(m[0], '').replace(/\s{2,}/g, ' ').replace(/^[\s:]+|[\s:]+$/g, '').trim();
  return { text: text || s.trim(), percent: Number.isFinite(percent) ? percent : null };
}

function cleanText(s: string): string {
  return s
    .replace(/_/g, '') // Open Food Facts marks allergens as _milk_
    .replace(/\*+/g, '')
    .replace(/\s+/g, ' ')
    .replace(/^[\s.:–-]+|[\s.:–-]+$/g, '')
    .trim();
}

interface Cursor {
  s: string;
  i: number;
  unbalanced: boolean;
  /** How many brackets deep we are. Real labels go 3 or 4 deep. */
  depth: number;
}
/** Deeper brackets than this are read as plain text, so a broken or hostile label can't overflow the stack. */
const MAX_DEPTH = 12;

function parseLevel(c: Cursor, path: string, closer: string | null): IngredientNode[] {
  const out: IngredientNode[] = [];
  let buf = '';
  let raw = '';
  let children: IngredientNode[] = [];
  let childRaw = '';
  const flush = () => {
    const words = cleanText(buf);
    if (!words && children.length === 0) {
      buf = raw = childRaw = '';
      return;
    }
    const { text, percent } = percentOf(words);
    const id = path ? `${path}.${out.length + 1}` : String(out.length + 1);
    // Re-number children under the final id.
    const renumber = (n: IngredientNode[], p: string): IngredientNode[] =>
      n.map((x, k) => ({ ...x, id: `${p}.${k + 1}`, children: renumber(x.children, `${p}.${k + 1}`) }));
    out.push({
      id,
      text: text || cleanText(childRaw) || '?',
      raw: (raw + childRaw).trim(),
      percent,
      eNumber: eNumberOf(text),
      children: renumber(children, id),
    });
    buf = raw = childRaw = '';
    children = [];
  };

  while (c.i < c.s.length) {
    const ch = c.s[c.i];
    if (closer && ch === closer) {
      c.i++;
      flush();
      return out;
    }
    if (CLOSE.includes(ch)) {
      // A closing bracket we weren't expecting.
      c.unbalanced = true;
      c.i++;
      continue;
    }
    const o = OPEN.indexOf(ch);
    if (o >= 0 && c.depth >= MAX_DEPTH) {
      c.unbalanced = true; // far deeper than any real label: keep it as text
      buf += ch;
      raw += ch;
      c.i++;
      continue;
    }
    if (o >= 0) {
      c.i++;
      const start = c.i;
      c.depth++;
      const inner = parseLevel(c, 'tmp', CLOSE[o]);
      c.depth--;
      childRaw += OPEN[o] + c.s.slice(start, c.i);
      // A bracket that only holds a percentage or a note, e.g. "milk (12%)", stays with the parent text.
      if (inner.length === 1 && inner[0].children.length === 0 && /^\s*\d+(?:[.,٫]\d+)?\s*[%٪]\s*$/.test(asciiDigits(inner[0].raw))) {
        buf += ' ' + inner[0].raw;
      } else {
        children.push(...inner);
      }
      continue;
    }
    if (SEPARATORS.has(ch)) {
      // "1,5%" is a decimal, not a separator.
      const prev = c.s[c.i - 1] ?? '';
      const next = c.s[c.i + 1] ?? '';
      if (ch === ',' && /\d/.test(asciiDigits(prev)) && /\d/.test(asciiDigits(next))) {
        buf += ch;
        raw += ch;
        c.i++;
        continue;
      }
      c.i++;
      flush();
      continue;
    }
    buf += ch;
    raw += ch;
    c.i++;
  }
  if (closer) c.unbalanced = true; // ran out of text before the bracket closed
  flush();
  return out;
}

/** Parses printed ingredient text. Never throws and never drops text. */
export function parseIngredientText(
  text: string,
  meta: Partial<Pick<IngredientList, 'language' | 'source' | 'market' | 'retrievedAt'>> = {},
): IngredientList {
  const original = text ?? '';
  // A trailing full stop ends the list; full stops between decimals are kept.
  const body = original.trim().replace(/[.。]\s*$/, '');
  const c: Cursor = { s: body, i: 0, unbalanced: false, depth: 0 };
  const nodes = body ? parseLevel(c, '', null) : [];
  const issues: ParseIssue[] = [];
  if (!body) issues.push('no-text');
  if (c.unbalanced) issues.push('unbalanced-brackets');
  // Text cut off mid-word, e.g. "…, emulsif" or ending in "...".
  if (/(\.\.\.|…)\s*$/.test(original.trim())) issues.push('truncated');
  return {
    nodes,
    originalText: original,
    language: meta.language ?? null,
    source: meta.source ?? 'manual',
    retrievedAt: meta.retrievedAt ?? Date.now(),
    market: meta.market ?? null,
    complete: issues.length === 0 && nodes.length > 0,
    issues,
  };
}

/** Every ingredient that has no sub-ingredients. These are what get checked. */
export function leaves(nodes: IngredientNode[]): IngredientNode[] {
  const out: IngredientNode[] = [];
  const walk = (n: IngredientNode[]) => n.forEach((x) => (x.children.length ? walk(x.children) : out.push(x)));
  walk(nodes);
  return out;
}

/** All nodes, parents first. */
export function allNodes(nodes: IngredientNode[]): IngredientNode[] {
  const out: IngredientNode[] = [];
  const walk = (n: IngredientNode[]) => n.forEach((x) => (out.push(x), walk(x.children)));
  walk(nodes);
  return out;
}

/** Open Food Facts' parsed tree, converted. Percent is only used when OFF states it (not estimates). */
export interface OffIngredient {
  text?: string;
  id?: string;
  percent?: number | string;
  ingredients?: OffIngredient[];
}
export function fromOffTree(list: OffIngredient[], path = ''): IngredientNode[] {
  return (list ?? [])
    .filter((x) => x && (x.text || x.ingredients?.length))
    .map((x, k) => {
      const id = path ? `${path}.${k + 1}` : String(k + 1);
      const text = cleanText(x.text ?? x.id ?? '?');
      const p = x.percent == null ? null : Number(x.percent);
      return {
        id,
        text,
        raw: x.text ?? '',
        percent: Number.isFinite(p) ? (p as number) : null,
        eNumber: eNumberOf(text),
        children: fromOffTree(x.ingredients ?? [], id),
      };
    });
}

/** Does the structured tree account for the printed text? Missing words mean the tree is incomplete. */
export function treeCoversText(nodes: IngredientNode[], text: string): boolean {
  if (!text.trim()) return nodes.length > 0;
  const fromText = leaves(parseIngredientText(text).nodes).map((n) => normKey(n.text)).filter(Boolean);
  const fromTree = new Set(allNodes(nodes).map((n) => normKey(n.text)).filter(Boolean));
  const missing = fromText.filter((k) => !fromTree.has(k));
  return missing.length === 0;
}
