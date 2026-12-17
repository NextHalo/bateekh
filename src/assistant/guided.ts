// "Guided answers": bateekh's own assistant. No AI model: it matches what you ask to a small set
// of questions it knows, looks the answer up in your saved records, and fills in a template.
// Every figure and verdict comes from app data; every answer carries its evidence. When the
// evidence isn't there, it says what's missing. Nothing leaves the phone.
import { entriesFor, type BoycottEntry, type ListMeta } from '../boycott';
import { productKeyOf } from '../db/repo';
import { RULE_ASK, ruleFor, RULE_TEXT } from '../halal/rules';
import { lookup } from '../ingredients/dictionary';
import { halalOf, reasonWhy, VERDICT_MARK, VERDICT_WORD } from '../halal/verdict';
import { t } from '../i18n';
import { leaves } from '../ingredients/parse';
import { formatMinor } from '../money';
import { recommend, type PriceInfo } from '../recommend';
import { boycottMatchOf, isNonFood, type ScanRecord } from '../scan';
import { eNumberOf, normWords } from '../text/normalize';
import { parseQuantity, unitPrice } from '../units';
import type { WatchEvent } from '../watch';

export type Intent = 'why' | 'owner' | 'alternatives' | 'contains' | 'changed' | 'cheaper' | 'ask-maker' | 'is-halal' | 'help';

/** Phrases that point to each question, in the app's six languages (normalised: no accents). */
const ALIASES: Record<Exclude<Intent, 'help' | 'is-halal'>, string[]> = {
  why: ['why', 'reason', 'explain', 'doubtful', 'mushbooh', 'not halal', 'what is wrong', 'لماذا', 'ليش', 'السبب', 'مشبوه', 'کیوں', 'وجہ', 'mengapa', 'kenapa', 'sebab', 'alasan', 'syubhah', 'syubhat', 'neden', 'niye', 'niçin', 'supheli'],
  owner: ['who owns', 'owner', 'owned by', 'parent company', 'who makes', 'company behind', 'من يملك', 'مالك', 'الشركة الام', 'مالک', 'کس کی', 'siapa pemilik', 'pemilik', 'milik siapa', 'kimin', 'sahibi', 'sahip'],
  alternatives: ['instead', 'alternative', 'alternatives', 'swap', 'replace', 'what can i buy', 'something else', 'بديل', 'بدائل', 'بدلا', 'متبادل', 'بجائے', 'ganti', 'gantian', 'pengganti', 'alternatif', 'yerine', 'alternatif'],
  contains: ['mention', 'mentions', 'contain', 'contains', 'containing', 'with', 'have', 'has', 'which products', 'pantry products', 'يحتوي', 'تحتوي', 'فيها', 'فيه', 'شامل', 'والے', 'mengandungi', 'mengandung', 'içeren', 'iceren', 'içinde', 'iceriyor', 'icerir'],
  changed: ['changed', 'change', 'what changed', 'new', 'update', 'updates', 'تغير', 'تغيير', 'ماذا تغير', 'بدلا', 'تبدیل', 'بدل گیا', 'berubah', 'perubahan', 'değişti', 'degisti', 'değişiklik'],
  cheaper: ['cheaper', 'cheapest', 'price', 'cost', 'costs', 'less expensive', 'better value', 'ارخص', 'سعر', 'السعر', 'سستا', 'قیمت', 'lebih murah', 'murah', 'harga', 'daha ucuz', 'ucuz', 'fiyat'],
  'ask-maker': ['ask the manufacturer', 'ask the maker', 'what should i ask', 'manufacturer', 'maker', 'questions', 'contact', 'اسال', 'الشركة المصنعة', 'المصنع', 'پوچھ', 'بنانے والے', 'tanya', 'pengeluar', 'produsen', 'pabrikant', 'üretici', 'uretici', 'ureticiye', 'sor', 'sormaliyim'],
};
const HALAL_WORDS = ['halal', 'haram', 'حلال', 'حرام', 'helal'];

export interface Evidence {
  /** What the card shows. */
  title: string;
  detail: string;
  /** Where tapping it goes: the exact local record. */
  open: { name: 'result'; id: string } | { name: 'ingredient'; key: string } | { name: 'brand'; brand: string } | { name: 'inbox' } | { name: 'pantryItem'; id: string } | null;
  tone: 'good' | 'bad' | 'doubt' | 'info';
}
export interface Action {
  kind: 'compare' | 'add-to-list' | 'open' | 'swaps' | 'owner';
  label: string;
  /** Asked before doing it. */
  confirm: string | null;
  ids?: string[];
  scan?: ScanRecord;
  query?: string;
}
export interface Answer {
  intent: Intent;
  text: string;
  evidence: Evidence[];
  actions: Action[];
  /** When the question could mean several products: pick one, then ask again. */
  choose?: { label: string; id: string }[];
  /** What bateekh would need to answer properly. */
  missing?: string;
}

export interface AskData {
  history: ScanRecord[];
  pantry: { id: string; product_key: string; name: string }[];
  inbox: WatchEvent[];
  prices: Map<string, PriceInfo>;
  avoid: string[];
  preferCertified?: boolean;
  dietary?: string[];
}
export interface AskContext {
  product?: ScanRecord | null;
  compare?: ScanRecord[];
}

/** Arabic attaches "al-" (ال) to words; match with and without it. */
const noAl = (s: string) => s.split(' ').map((w) => (w.length > 3 && w.startsWith('ال') ? w.slice(2) : w)).join(' ');
const has = (q: string, phrase: string) => {
  const p = ' ' + normWords(phrase) + ' ';
  return (' ' + q + ' ').includes(p) || (' ' + noAl(q) + ' ').includes(' ' + noAl(p.trim()) + ' ');
};

export function detectIntent(question: string): Intent {
  const q = normWords(question);
  if (!q) return 'help';
  const scores = (Object.keys(ALIASES) as (keyof typeof ALIASES)[]).map((k) => [k, ALIASES[k].reduce((n, a) => n + (has(q, a) ? normWords(a).split(' ').length : 0), 0)] as const);
  // "Which pantry products mention gelatine" beats a plain "what changed"; "ask the manufacturer" beats "why".
  scores.sort((a, b) => b[1] - a[1]);
  const [best, score] = scores[0];
  if (score > 0) {
    if (best === 'contains' && !termOf(question)) return HALAL_WORDS.some((w) => has(q, w)) ? 'is-halal' : 'help';
    return best;
  }
  if (HALAL_WORDS.some((w) => has(q, w))) return 'is-halal';
  return 'help';
}

/** The ingredient asked about in "which products mention gelatine?" / "is E471 halal?". */
export function termOf(question: string): string | null {
  const e = eNumberOf(question);
  if (e) return e;
  const q = normWords(question);
  const m = /(?:mention|mentions|contain|contains|containing|with|have|has|about|is|يحتوي علي|تحتوي علي|فيها|فيه|mengandungi|mengandung|iceren|icinde)\s+([\p{L}\p{N} -]{3,40})$/u.exec(q);
  const stop = new Set(['the', 'a', 'an', 'any', 'it', 'this', 'that', 'halal', 'haram', 'حلال', 'helal', 'my', 'products', 'product', 'pantry']);
  if (m) {
    const words = m[1].split(' ').filter((w) => !stop.has(w));
    if (words.length) return words.join(' ');
  }
  // Turkish and Urdu put the ingredient before the verb: "jelatin içeriyor", "میں جیلاٹن شامل ہے".
  const before = /(?:^| )([\p{L}\p{N}]{3,30}) (?:iceren|iceriyor|icerir|bulunan)(?: |$)/u.exec(q) ?? /(?:^| )(?:مين|ميں) ([\p{L}\p{N} ]{3,30}?) (?:شامل|هے)(?: |$)/u.exec(q);
  if (before && !stop.has(before[1])) return before[1];
  // Otherwise, any ingredient name bateekh knows that appears in the question.
  const ws = q.split(' ');
  for (let n = 3; n >= 1; n--)
    for (let i = 0; i + n <= ws.length; i++) {
      const g = ws.slice(i, i + n).join(' ');
      if (g.length < 3 || stop.has(g)) continue;
      if (ruleFor({ text: g, eNumber: null }) || lookup({ text: g, eNumber: null })) return g;
    }
  return null;
}

/** Saved products whose name or brand appears in the question. Several → ask which. */
export function productsNamed(question: string, history: ScanRecord[]): ScanRecord[] {
  const q = ' ' + normWords(question) + ' ';
  const seen = new Set<string>();
  const out: ScanRecord[] = [];
  for (const r of history) {
    const name = normWords(r.name);
    const brand = normWords(r.brand);
    const hit = (name.length >= 3 && q.includes(' ' + name + ' ')) || (brand.length >= 3 && q.includes(' ' + brand + ' '));
    const k = productKeyOf(r);
    if (hit && !seen.has(k)) {
      seen.add(k);
      out.push(r);
    }
  }
  return out;
}

const verdictLine = (r: ScanRecord) => {
  const h = halalOf(r);
  return `${VERDICT_MARK[h.verdict]} ${t(VERDICT_WORD[h.verdict])}`;
};
const productCard = (r: ScanRecord, detail?: string): Evidence => {
  const v = halalOf(r).verdict;
  return { title: r.name, detail: detail ?? [verdictLine(r), r.brand].filter(Boolean).join(' · '), open: { name: 'result', id: r.id }, tone: v === 'not-halal' ? 'bad' : v === 'doubtful' || v === 'unknown' ? 'doubt' : v === 'not-food' ? 'info' : 'good' };
};

export const EXAMPLES = ['Why is this doubtful?', 'Who owns this brand?', 'What can I buy instead?', 'Which pantry products mention gelatine?', 'What changed?', 'Which is cheaper?', 'What should I ask the manufacturer?'];

export function answer(question: string, ctx: AskContext, data: AskData): Answer {
  const intent = detectIntent(question);
  // Which product: one named in the question, else the one you're asking from.
  const named = productsNamed(question, data.history);
  const needsProduct = intent === 'why' || intent === 'owner' || intent === 'alternatives' || intent === 'ask-maker' || (intent === 'is-halal' && !termOf(question));
  if (needsProduct && named.length > 1) {
    return { intent, text: t('Which product do you mean?'), evidence: [], actions: [], choose: named.slice(0, 6).map((r) => ({ label: [r.name, r.brand].filter(Boolean).join(' · '), id: r.id })) };
  }
  const product = named[0] ?? ctx.product ?? null;

  switch (intent) {
    case 'why':
    case 'is-halal': {
      // An ingredient question ("is E471 halal?") with no product attached.
      const term = termOf(question);
      if (intent === 'is-halal' && term && !named.length) return ingredientAnswer(term, data);
      if (!product) return needProduct(intent);
      return whyAnswer(product, intent);
    }
    case 'owner':
      if (!product) return needProduct(intent);
      return ownerAnswer(product);
    case 'alternatives':
      if (!product) return needProduct(intent);
      return alternativesAnswer(product, data);
    case 'ask-maker':
      if (!product) return needProduct(intent);
      return askMakerAnswer(product);
    case 'contains': {
      const term = termOf(question)!;
      return containsAnswer(term, data);
    }
    case 'changed':
      return changedAnswer(product, data);
    case 'cheaper':
      return cheaperAnswer(ctx.compare?.length ? ctx.compare : named.length > 1 ? named : product ? [product] : [], data);
    default:
      return { intent: 'help', text: t('I can answer questions about the products you’ve scanned. Try one of these:'), evidence: [], actions: [] };
  }
}

function needProduct(intent: Intent): Answer {
  return { intent, text: t('Which product? Open a product and tap Ask, or name one you’ve scanned.'), evidence: [], actions: [], missing: t('No product picked.') };
}

function whyAnswer(r: ScanRecord, intent: Intent): Answer {
  const h = halalOf(r);
  const ev: Evidence[] = [productCard(r)];
  for (const x of h.reasons.slice(0, 5)) {
    ev.push({ title: (x.status === 'HARAM' ? '✕ ' : '? ') + x.name + (x.inside ? ' ' + t('(in {x})', { x: x.inside }) : ''), detail: t(reasonWhy(x)) + ' · ' + t('Source: {x}', { x: x.sources.map((s) => (s === 'bateekh' ? t('bateekh rules') : 'HalalLens')).join(' · ') }), open: { name: 'result', id: r.id }, tone: x.status === 'HARAM' ? 'bad' : 'doubt' });
  }
  let text: string;
  switch (h.verdict) {
    case 'not-halal':
      text = t('{p} is marked Not halal because it contains {x}.', { p: r.name, x: h.reasons.filter((x) => x.status === 'HARAM').map((x) => x.name).join(', ') });
      break;
    case 'doubtful':
      text = t('{p} is Doubtful because the source of {x} isn’t stated on the label. It could be halal if they come from plants or halal sources.', { p: r.name, x: h.reasons.map((x) => x.name).join(', ') });
      break;
    case 'certified':
      text = h.reasons.length
        ? t('{p} has a halal label listed, so bateekh shows it as Halal. Without the label, {x} would make it Doubtful. bateekh hasn’t verified the label.', { p: r.name, x: h.reasons.map((x) => x.name).join(', ') })
        : t('{p} has a halal label listed, and nothing on its ingredient list was flagged. bateekh hasn’t verified the label.', { p: r.name });
      break;
    case 'halal':
      text = t('{p} shows as Halal: none of its {n} ingredients is haram or doubtful under bateekh’s rules.', { p: r.name, n: h.total });
      break;
    case 'not-food':
      text = t('{p} isn’t a food product, so there’s no halal food check.', { p: r.name });
      break;
    default:
      return { intent, text: t('bateekh can’t say for {p} yet.', { p: r.name }), evidence: ev, actions: [{ kind: 'open', label: t('Add the ingredients'), confirm: null, ids: [r.id] }], missing: h.unsure === 'no-ingredients' ? t('There’s no ingredient list for this product yet.') : t('The ingredient list looks cut off, so bateekh can’t be sure.') };
  }
  const actions: Action[] = h.verdict === 'not-halal' || h.verdict === 'doubtful' ? [{ kind: 'swaps', label: t('Find a halal alternative'), confirm: null, ids: [r.id] }] : [];
  return { intent, text, evidence: ev, actions };
}

function ingredientAnswer(term: string, _data: AskData): Answer {
  const hit = ruleFor({ text: term, eNumber: eNumberOf(term) });
  if (!hit) {
    return {
      intent: 'is-halal',
      text: t('bateekh’s rules don’t flag {x}. That only means it isn’t on the list of ingredients that are haram or of doubtful origin.', { x: term }),
      evidence: [{ title: term, detail: t('Open the ingredient page for its notes and your saved products that list it.'), open: { name: 'ingredient', key: 'q:' + term }, tone: 'info' }],
      actions: [],
    };
  }
  return {
    intent: 'is-halal',
    text: (hit.status === 'HARAM' ? t('{x} is Not halal under bateekh’s rules.', { x: term }) : t('{x} is Doubtful under bateekh’s rules.', { x: term })) + ' ' + t(RULE_TEXT[hit.rule].why),
    evidence: [{ title: term, detail: t('Source: {x}', { x: t('bateekh rules') }), open: { name: 'ingredient', key: 'q:' + term }, tone: hit.status === 'HARAM' ? 'bad' : 'doubt' }],
    actions: [],
  };
}

function ownerAnswer(r: ScanRecord): Answer {
  const names = [...new Set([...(r.brands ?? []), r.brand].filter(Boolean) as string[])];
  const listed: { entry: BoycottEntry; list: ListMeta }[] = names.flatMap((n) => entriesFor(n));
  const ev: Evidence[] = [productCard(r)];
  const parts: string[] = [];
  if (r.owner) parts.push(t('Open Food Facts lists the owner as {x}.', { x: r.owner }));
  for (const l of listed.filter((x) => x.entry.o)) {
    parts.push(t('{list} says {b} is owned by {o}.', { list: t(l.list.name), b: l.entry.n, o: l.entry.o! }));
    ev.push({ title: l.entry.n, detail: t('{list}, copy from {d}', { list: t(l.list.name), d: l.list.date ? new Date(l.list.date).toLocaleDateString() : t('date unknown') }), open: { name: 'brand', brand: l.entry.n }, tone: 'info' });
  }
  const actions: Action[] = [{ kind: 'owner', label: t('Look it up on Wikidata'), confirm: null, query: r.owner ?? r.brand ?? r.name }];
  if (!parts.length) return { intent: 'owner', text: t('bateekh has no owner on record for {p}.', { p: r.name }), evidence: ev, actions, missing: t('You can look it up on Wikidata (needs a connection).') };
  return { intent: 'owner', text: parts.join(' '), evidence: ev, actions };
}

function alternativesAnswer(r: ScanRecord, data: AskData): Answer {
  const rec = recommend(r, data.history, { avoid: data.avoid, preferCertified: data.preferCertified, dietary: data.dietary, prices: data.prices, seen: new Set(data.history.map(productKeyOf)) });
  const top = rec.suggestions.slice(0, 3);
  const actions: Action[] = [{ kind: 'swaps', label: t('See all alternatives'), confirm: null, ids: [r.id] }];
  if (!top.length) {
    return { intent: 'alternatives', text: t('None of the products you’ve scanned is a halal match for {p} yet.', { p: r.name }), evidence: [], actions, missing: t('Scan products you’re considering, or search Open Food Facts from the alternatives page.') };
  }
  if (top.length >= 1) actions.unshift({ kind: 'compare', label: t('Compare these'), confirm: t('Compare {p} with {n} alternatives?', { p: r.name, n: top.length }), ids: [r.id, ...top.map((s) => s.r.id)] });
  actions.push({ kind: 'add-to-list', label: t('Add {x} to my list', { x: top[0].r.name }), confirm: t('Add {x} to your shopping list?', { x: top[0].r.name }), scan: top[0].r });
  return {
    intent: 'alternatives',
    text: t('Instead of {p}, from the products you’ve scanned: {x}.', { p: r.name, x: top.map((s) => s.r.name).join(', ') }),
    evidence: top.map((s) => productCard(s.r, [verdictLine(s.r), s.unit && s.unit.theirs < s.unit.mine ? t('{p}% cheaper per {u}', { p: Math.round((1 - s.unit.theirs / s.unit.mine) * 100), u: t(s.unit.label) }) : null].filter(Boolean).join(' · '))),
    actions,
  };
}

function askMakerAnswer(r: ScanRecord): Answer {
  const h = halalOf(r);
  const doubts = h.reasons.filter((x) => x.status === 'MUSHBOOH' && x.rule);
  if (!doubts.length) {
    return { intent: 'ask-maker', text: h.verdict === 'not-halal' ? t('{p} contains an ingredient that isn’t halal, so there’s nothing to clarify.', { p: r.name }) : t('Nothing on {p}’s label needs clarifying under bateekh’s rules.', { p: r.name }), evidence: [productCard(r)], actions: [] };
  }
  const qs: string[] = [];
  for (const d of doubts) for (const q of RULE_ASK[d.rule!]) {
    const line = t(q, { x: d.name });
    if (!qs.includes(line)) qs.push(line);
  }
  return {
    intent: 'ask-maker',
    text: t('Questions to send the maker of {p}:', { p: r.name }) + '\n' + qs.slice(0, 6).map((q) => '• ' + q).join('\n'),
    evidence: doubts.slice(0, 4).map((d) => ({ title: '? ' + d.name, detail: t(reasonWhy(d)), open: { name: 'result', id: r.id }, tone: 'doubt' as const })),
    actions: [],
  };
}

function containsAnswer(term: string, data: AskData): Answer {
  // "gelatine" and "gelatin", "E 471" and "E471", and other names the ingredient notes link together.
  const base = normWords(term);
  const keys = new Set([base, base.replace(/e$/, ''), base.replace(/s$/, ''), base + 'e'].filter((k) => k.length >= 3).map((k) => ' ' + k + ' '));
  const entryId = lookup({ text: term, eNumber: eNumberOf(term) })?.entry.id ?? null;
  const e = eNumberOf(term);
  const byKey = new Map<string, ScanRecord>();
  for (const h of data.history) if (!byKey.has(productKeyOf(h))) byKey.set(productKeyOf(h), h);
  const mentions = (r: ScanRecord) => {
    const items = r.list ? leaves(r.list.nodes) : (r.ingredients ?? []).map((i) => ({ text: i.name, eNumber: null }));
    return items.some((n) => {
      if (e && (n.eNumber === e || eNumberOf(n.text) === e)) return true;
      const w = ' ' + normWords(n.text) + ' ';
      if ([...keys].some((k) => w.includes(k))) return true;
      return !!entryId && lookup({ text: n.text, eNumber: n.eNumber ?? null })?.entry.id === entryId;
    });
  };
  const inPantry = data.pantry.map((p) => ({ p, r: byKey.get(p.product_key) })).filter((x) => x.r && mentions(x.r));
  const pantryKeys = new Set(data.pantry.map((p) => p.product_key));
  const elsewhere = [...byKey.values()].filter((r) => !pantryKeys.has(productKeyOf(r)) && mentions(r));
  const ev: Evidence[] = [
    ...inPantry.slice(0, 8).map(({ p, r }) => ({ ...productCard(r!), open: { name: 'pantryItem' as const, id: p.id } })),
    ...elsewhere.slice(0, 5).map((r) => productCard(r, t('In your scans, not in your pantry'))),
  ];
  if (!data.pantry.length && !elsewhere.length) return { intent: 'contains', text: t('Your pantry is empty, and none of your scans mention {x}.', { x: term }), evidence: [], actions: [], missing: t('Save products to your pantry to search them here.') };
  const text = inPantry.length
    ? t('{n} pantry products mention {x}: {list}.', { n: inPantry.length, x: term, list: inPantry.map((x) => x.p.name || x.r!.name).join(', ') })
    : t('None of your pantry products mention {x}.', { x: term });
  return { intent: 'contains', text: text + (elsewhere.length === 1 ? ' ' + t('1 other scan does.') : elsewhere.length ? ' ' + t('{n} other scans do.', { n: elsewhere.length }) : ''), evidence: ev, actions: [], missing: data.pantry.some((p) => !byKey.has(p.product_key)) ? t('Some pantry products have no saved ingredient list.') : undefined };
}

function changedAnswer(product: ScanRecord | null, data: AskData): Answer {
  const key = product ? productKeyOf(product) : null;
  const events = data.inbox.filter((e) => !key || e.productKey === key).slice(0, 6);
  if (!events.length) {
    return { intent: 'changed', text: product ? t('No changes recorded for {p}.', { p: product.name }) : t('No changes recorded for your watched products.'), evidence: [], actions: [], missing: product ? t('Tap "Watch for changes" on the result so bateekh checks it now and then.') : undefined };
  }
  return {
    intent: 'changed',
    text: t('{n} changes recorded:', { n: events.length }),
    evidence: events.map((e) => ({ title: e.name ?? t('A watched product'), detail: changeText(e) + ' · ' + new Date(e.at).toLocaleDateString(), open: { name: 'inbox' }, tone: e.field === 'halal' && e.new === 'not-halal' ? 'bad' : 'info' })),
    actions: [],
  };
}

function changeText(e: WatchEvent): string {
  switch (e.field) {
    case 'halal':
      return t('Halal check changed: {a} → {b}', { a: t(VERDICT_WORD[e.old as keyof typeof VERDICT_WORD] ?? String(e.old)), b: t(VERDICT_WORD[e.new as keyof typeof VERDICT_WORD] ?? String(e.new)) });
    case 'ingredients':
      return t('The ingredient list changed. Check it again before buying.');
    case 'boycott':
      return e.new === 'listed' ? t('The brand now matches a boycott list.') : t('The brand no longer matches a boycott list.');
    case 'owner':
      return t('The owner company listed changed to "{x}".', { x: String(e.new) });
    default:
      return t('Something on the product record changed.');
  }
}

function cheaperAnswer(products: ScanRecord[], data: AskData): Answer {
  if (products.length < 2) {
    return { intent: 'cheaper', text: t('Which products should I compare? Compare two products, then ask again.'), evidence: [], actions: [], missing: t('Two products are needed.') };
  }
  const rows = products.map((r) => {
    const p = data.prices.get(productKeyOf(r)) ?? null;
    const u = p ? unitPrice(p.minor, parseQuantity(r.quantity)) : null;
    return { r, p, u };
  });
  const priced = rows.filter((x) => x.u && x.p);
  const dims = new Set(priced.map((x) => x.u!.dim));
  const cur = new Set(priced.map((x) => x.p!.currency));
  const ev = rows.map((x) => productCard(x.r, x.u ? `${formatMinor(Math.round(x.u.per), x.p!.currency)} / ${t(x.u.label)}` : t('No price recorded')));
  if (priced.length < 2 || dims.size > 1 || cur.size > 1) {
    return { intent: 'cheaper', text: t('bateekh can’t compare these prices fairly.'), evidence: ev, actions: [], missing: priced.length < 2 ? t('Prices are recorded for {n} of {m} products. Put back a product with its price, or record one, to compare.', { n: priced.length, m: rows.length }) : t('They’re measured differently (weight, volume or pieces) or priced in different currencies.') };
  }
  priced.sort((a, b) => a.u!.per - b.u!.per);
  const [best, next] = priced;
  return {
    intent: 'cheaper',
    text: t('{p} is cheaper: {a} per {u}, against {b} for {q}. Based on the latest prices recorded.', { p: best.r.name, a: formatMinor(Math.round(best.u!.per), best.p!.currency), u: t(best.u!.label), b: formatMinor(Math.round(next.u!.per), next.p!.currency), q: next.r.name }),
    evidence: ev,
    actions: [],
  };
}

export const isAnswerable = (r: ScanRecord | null | undefined) => !!r && !isNonFood(r);
export { boycottMatchOf };
