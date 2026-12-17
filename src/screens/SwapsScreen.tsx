import { Glass } from '../components/Glass';
// "Find alternatives" and "Compare". Everything shown comes from real product records; each
// suggestion says in one line why it's there and what couldn't be judged.
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { searchCategory } from '../api/alternatives';
import { boycottWord } from '../verdict';
import { Btn, Card, Header, Pill, RoundBtn, Screen, T } from '../components/ui';
import { addListItem, addToPantry, createList, getPantryItem, latestPrices, lists as allLists, listPantry, pantryItemFor, productKeyOf, removeListItem, updatePantry } from '../db/repo';
import { niceError } from '../errors';
import { can, limits } from '../entitlements';
import { gate } from '../gate';
import { XP } from '../game';
import { halalOf, VERDICT_MARK, VERDICT_WORD, type HalalVerdict } from '../halal/verdict';
import { t } from '../i18n';
import { formatMinor } from '../money';
import type { Nav } from '../nav';
import { categoryName, recommend, type Recommendations, type Suggestion } from '../recommend';
import { boycottMatchOf, assessmentOf, type ScanRecord } from '../scan';
import { useStore } from '../store';
import { colors } from '../theme';
import { parseQuantity, unitPrice } from '../units';
import { marketName } from '../markets';
import { DEMO, SAMPLES } from '../demo';

const LOOK: Record<HalalVerdict, { bg: string; fg: string }> = {
  halal: { bg: colors.halalBg, fg: colors.halalText },
  certified: { bg: colors.halalBg, fg: colors.halalText },
  'not-halal': { bg: colors.haramBg, fg: colors.haramText },
  doubtful: { bg: colors.doubtBg, fg: colors.doubtText },
  unknown: { bg: colors.unknownBg, fg: colors.unknownText },
  'not-food': { bg: colors.unknownBg, fg: colors.unknownText },
};
const VerdictPill = ({ v }: { v: HalalVerdict }) => <Pill label={`${VERDICT_MARK[v]} ${t(VERDICT_WORD[v])}`} bg={LOOK[v].bg} fg={LOOK[v].fg} shadow={false} />;

const GAP_TEXT = { availability: 'not seen in your shops yet', price: 'no comparable price', ingredients: 'no ingredient list', preferences: '', community: '', similarity: '' } as const;

/** One line: why this is suggested. */
function why(s: Suggestion): string {
  const parts: string[] = [];
  if (s.verdict === 'certified') parts.push(t('halal label listed'));
  else if (s.verdict === 'halal') parts.push(t('no haram or doubtful ingredients'));
  if (s.sharedCategory) parts.push(t('also {x}', { x: categoryName(s.sharedCategory)! }));
  if (s.factors.some((f) => f.id === 'availability')) parts.push(t('you’ve seen it before'));
  if (s.unit && s.unit.theirs < s.unit.mine) parts.push(t('{p}% cheaper per {u}', { p: Math.round((1 - s.unit.theirs / s.unit.mine) * 100), u: t(s.unit.label) }));
  if (s.unit && s.unit.theirs > s.unit.mine) parts.push(t('{p}% dearer per {u}', { p: Math.round((s.unit.theirs / s.unit.mine - 1) * 100), u: t(s.unit.label) }));
  return parts.join(' · ');
}

export function SwapsScreen({ nav, id }: { nav: Nav; id: string }) {
  const st = useStore();
  const original = st.history.find((h) => h.id === id);
  const [online, setOnline] = useState<ScanRecord[]>([]);
  const [prices, setPrices] = useState<Map<string, { minor: number; currency: string }>>(new Map());
  const [seen, setSeen] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [picked, setPicked] = useState<string[]>([]);
  const [toast, setToast] = useState<{ text: string; undo?: () => Promise<void> } | null>(null);
  const ctl = useRef<AbortController | null>(null);
  useEffect(() => () => ctl.current?.abort(), []);

  const pool = useMemo(() => [...st.history, ...online], [st.history, online]);
  useEffect(() => {
    if (!st.db) return;
    (async () => {
      const keys = [...new Set(pool.map(productKeyOf))];
      const p = await latestPrices(st.db!, keys);
      const m = new Map([...p].map(([k, v]) => [k, { minor: v.amount_minor, currency: v.currency }]));
      // The web demo has no real price records: use the samples' made-up shelf prices (labelled Demo).
      if (DEMO) for (const r of pool) { const sp = SAMPLES.find((x) => r.barcode === 'demo-' + x.id); if (sp) m.set(productKeyOf(r), { minor: Math.round(sp.price * 100), currency: 'AUD' }); }
      setPrices(m);
      const pantry = await listPantry(st.db!);
      setSeen(new Set([...st.history.filter((h) => DEMO || h.kind !== 'demo').map(productKeyOf), ...pantry.map((x) => x.product_key), ...p.keys()]));
    })();
  }, [st.db, pool.length]);

  const rec: Recommendations | null = useMemo(
    () => (original ? recommend(original, pool, { avoid: st.avoidAll, preferCertified: st.preferCertified, dietary: st.dietary, prices, seen }) : null),
    [original?.id, pool, prices, seen, st.avoidAll.length, st.preferCertified],
  );
  if (!original || !rec) return <View style={{ flex: 1 }}><Header onBack={nav.back} /><Screen><T>{t('This scan is no longer saved.')}</T></Screen></View>;
  const tag = [...(original.categoryTags ?? [])].reverse()[0] ?? null;
  const maxCompare = limits().compareProducts;

  async function findMore() {
    if (!tag) return;
    ctl.current?.abort();
    const c = (ctl.current = new AbortController());
    setBusy(true);
    setMsg(null);
    try {
      const found = await searchCategory(tag, { market: st.market, signal: c.signal });
      setOnline(found);
      if (!found.length) setMsg(t('Open Food Facts has no other products in this category{m}.', { m: st.market ? ' ' + t('in {x}', { x: marketName(st.market)! }) : '' }));
    } catch (e) {
      if (!c.signal.aborted) setMsg(niceError(e));
    } finally {
      if (ctl.current === c) setBusy(false);
    }
  }

  function open(s: Suggestion) {
    if (!st.history.some((h) => h.id === s.r.id)) st.addScan(s.r);
    nav.go({ name: 'result', id: s.r.id });
  }

  async function saveSwap(s: Suggestion) {
    if (!st.db || !original) return;
    const key = productKeyOf(original);
    let itemId = await pantryItemFor(st.db, key);
    const created = !itemId;
    if (!itemId) itemId = await addToPantry(st.db, key);
    const before = (await getPantryItem(st.db, itemId))?.preferred_swap ?? null;
    const label = [s.r.brand, s.r.name].filter(Boolean).join(' ').slice(0, 120);
    await updatePantry(st.db, itemId, { preferred_swap: label });
    st.bumpData();
    st.rewardOnce('swap:' + key, XP.swap, 'swap');
    const id2 = itemId;
    setToast({
      text: t('Saved as your swap for {x}', { x: original.name }),
      undo: async () => {
        await updatePantry(st.db!, id2, { preferred_swap: before });
        st.bumpData();
        if (created) st.say(t('The product stays in your pantry.'));
      },
    });
  }

  async function addToList(s: Suggestion) {
    if (!st.db) return;
    const ls = await allLists(st.db);
    const listId = ls[0]?.id ?? (await createList(st.db, t('Shopping list')));
    const itemId = await addListItem(st.db, listId, { label: [s.r.brand, s.r.name].filter(Boolean).join(' '), productKey: s.key });
    st.bumpData();
    setToast({ text: t('Added to "{x}"', { x: ls[0]?.name ?? t('Shopping list') }), undo: async () => { await removeListItem(st.db!, itemId); st.bumpData(); } });
  }

  const togglePick = (sid: string) => {
    if (picked.includes(sid)) return setPicked(picked.filter((x) => x !== sid));
    if (picked.length + 1 >= maxCompare) {
      gate(nav, 'compare-limit', false);
      return;
    }
    setPicked([...picked, sid]);
  };

  const card = (s: Suggestion) => (
    <Card key={s.r.id} style={{ gap: 8 }}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 8 }}>
        <View style={{ flex: 1, gap: 2 }}>
          <T v="bodyBold">{s.r.name}</T>
          <T v="small">{[s.r.brand, s.r.quantity].filter(Boolean).join(' · ')}</T>
        </View>
        <VerdictPill v={s.verdict} />
      </View>
      <T v="small">{why(s)}</T>
      {s.gaps.filter((g) => GAP_TEXT[g]).length > 0 && <T v="small" style={{ color: colors.muted }}>{t('Not known: {x}', { x: s.gaps.filter((g) => GAP_TEXT[g]).map((g) => t(GAP_TEXT[g])).join(', ') })}</T>}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        <Btn small kind="secondary" label={t('Open')} onPress={() => open(s)} />
        <Btn small kind={picked.includes(s.r.id) ? 'green' : 'secondary'} label={picked.includes(s.r.id) ? t('Comparing') : t('Compare')} onPress={() => togglePick(s.r.id)} />
        {s.verdict === 'halal' || s.verdict === 'certified' ? <Btn small kind="secondary" icon="star" label={t('Save swap')} onPress={() => saveSwap(s)} /> : null}
        <Btn small kind="secondary" icon="list" label={t('Add to list')} onPress={() => addToList(s)} />
      </View>
    </Card>
  );

  const excludedCount = (w: string) => rec.excluded.filter((e) => e.why === w).length;
  return (
    <View style={{ flex: 1 }}>
      <Header title={t('Alternatives')} onBack={nav.back} />
      <Screen style={{ paddingBottom: picked.length ? 110 : 48 }}>
        <Card tint={colors.soft} style={{ gap: 4 }}>
          <T v="bodyBold">{t('Instead of {x}', { x: original.name })}</T>
          <T v="small">{t('Products of the same kind, from products bateekh has records for.')}</T>
          <T v="small">{t('Never suggested: not halal, on a boycott list you use, or an ingredient on your avoid list.')}</T>
        </Card>

        {rec.suggestions.length > 0 ? (
          <>
            <T v="label">{t('Suggested swaps')}</T>
            {rec.suggestions.slice(0, 12).map(card)}
          </>
        ) : (
          <Card>
            <T v="bodyBold">{t('No suggestions yet')}</T>
            <T v="small">{t('bateekh only suggests products it has a full record for. Scan a product you’re considering, or search Open Food Facts below.')}</T>
          </Card>
        )}

        {rec.needsVerification.length > 0 && (
          <>
            <T v="label">{t('Needs verification')}</T>
            <T v="small">{t('Their halal check couldn’t finish. Look for a halal logo before choosing one.')}</T>
            {rec.needsVerification.slice(0, 8).map(card)}
          </>
        )}

        {rec.excluded.length > 0 && (
          <T v="small" style={{ color: colors.muted }}>
            {t('Left out: {a} not halal, {b} on a boycott list, {c} with an ingredient you avoid.', { a: excludedCount('not-halal'), b: excludedCount('boycott'), c: excludedCount('avoid') })}
          </T>
        )}

        <Card style={{ gap: 8 }}>
          <T v="bodyBold">{t('Find more')}</T>
          {tag ? (
            <>
              <T v="small">{st.network ? t('Searches Open Food Facts for {x}{m}. Only when you tap.', { x: categoryName(tag)!, m: st.market ? ' ' + t('in {x}', { x: marketName(st.market)! }) : '' }) : t('Online lookups are off. You can turn them on in Settings.')}</T>
              <Btn small kind="secondary" icon="search" label={t('Search Open Food Facts')} busy={busy} disabled={!st.network} onPress={findMore} />
            </>
          ) : (
            <T v="small">{t('This product has no category, so bateekh can’t look for similar ones online.')}</T>
          )}
          <Btn small kind="secondary" icon="scan" label={t('Scan a substitute')} onPress={() => nav.go({ name: 'scan' })} />
          {msg && <T v="bodyBold" style={{ color: colors.haramText }}>{msg}</T>}
        </Card>
      </Screen>
      {picked.length > 0 && (
        <Glass style={s.barBox} fallback={s.bar} glassStyle={s.barGlass}>
          <T v="bodyBold" style={{ flex: 1 }}>{t('{n} picked to compare', { n: picked.length + 1 })}</T>
          <Btn
            small
            label={t('Compare')}
            onPress={() => {
              for (const pid of picked) {
                const r = pool.find((x) => x.id === pid);
                if (r && !st.history.some((h) => h.id === r.id)) st.addScan(r);
              }
              nav.go({ name: 'compare', ids: [original.id, ...picked] });
            }}
          />
        </Glass>
      )}
      {toast && <SwapToast text={toast.text} onUndo={toast.undo ? () => toast.undo!().then(() => setToast(null)) : undefined} onDone={() => setToast(null)} />}
    </View>
  );
}

function SwapToast({ text, onUndo, onDone }: { text: string; onUndo?: () => void; onDone: () => void }) {
  useEffect(() => {
    const t2 = setTimeout(onDone, 6000);
    return () => clearTimeout(t2);
  }, [text]);
  return (
    <View style={s.toast} accessibilityLiveRegion="polite">
      <T v="bodyBold" style={{ color: colors.cream, flex: 1 }}>{text}</T>
      {onUndo && (
        <Pressable accessibilityRole="button" onPress={onUndo} style={{ minHeight: 44, minWidth: 44, justifyContent: 'center' }}>
          <T v="bodyBold" style={{ color: colors.gold, textDecorationLine: 'underline' }}>{t('Undo')}</T>
        </Pressable>
      )}
    </View>
  );
}

// ---------- compare ----------

interface Row {
  label: string;
  values: string[];
}

export function CompareScreen({ nav, ids }: { nav: Nav; ids: string[] }) {
  const st = useStore();
  const items = ids.map((i) => st.history.find((h) => h.id === i)).filter(Boolean).slice(0, Math.max(2, limits().compareProducts)) as ScanRecord[];
  const [prices, setPrices] = useState<Map<string, { amount_minor: number; currency: string }>>(new Map());
  useEffect(() => {
    if (!st.db) return;
    latestPrices(st.db, items.map(productKeyOf)).then((m) => {
      // Web demo: the samples' made-up shelf prices.
      if (DEMO) for (const r of items) { const sp = SAMPLES.find((x) => r.barcode === 'demo-' + x.id); if (sp) m.set(productKeyOf(r), { amount_minor: Math.round(sp.price * 100), currency: 'AUD' }); }
      setPrices(m);
    });
  }, [st.db, ids.join()]);
  const { width } = useWindowDimensions();
  if (items.length < 2) return <View style={{ flex: 1 }}><Header title={t('Compare')} onBack={nav.back} /><Screen><T>{t('Pick at least two products to compare.')}</T></Screen></View>;

  const hv = items.map(halalOf);
  const rows: Row[] = [
    { label: t('Halal check'), values: hv.map((h) => `${VERDICT_MARK[h.verdict]} ${t(VERDICT_WORD[h.verdict])}`) },
    { label: t('Why'), values: hv.map((h) => (h.reasons.length ? h.reasons.slice(0, 3).map((x) => (x.status === 'HARAM' ? '✕ ' : '? ') + x.name).join(', ') : h.verdict === 'halal' ? t('Nothing flagged') : h.unsure === 'no-ingredients' ? t('No ingredient list') : h.unsure === 'incomplete' ? t('List looks cut off') : '–')) },
    { label: t('Boycott lists'), values: items.map((r) => boycottWord(boycottMatchOf(r))) },
    { label: t('Your avoid list'), values: items.map((r) => (assessmentOf(r, st.avoidAll)?.findings.some((f) => f.source === 'avoid-list') ? '! ' + t('Has an ingredient you avoid') : '–')) },
    { label: t('Owner'), values: items.map((r) => r.owner ?? r.brand ?? '–') },
    { label: t('Pack size'), values: items.map((r) => r.quantity ?? '–') },
    {
      label: t('Price per unit'),
      values: items.map((r) => {
        const p = prices.get(productKeyOf(r));
        const u = p ? unitPrice(p.amount_minor, parseQuantity(r.quantity)) : null;
        return u ? `${formatMinor(Math.round(u.per), p!.currency)} / ${t(u.label)}` : p ? formatMinor(p.amount_minor, p.currency) + ' · ' + t('size unknown') : t('No price recorded');
      }),
    },
    { label: t('Halal label'), values: hv.map((h) => (h.labels.length ? t('Listed (not verified)') : t('None found'))) },
    { label: t('Source'), values: items.map((r) => (r.source ? `${t(r.source.name)}, ${new Date(r.source.retrievedAt).toLocaleDateString()}` : '–')) },
  ];
  // Fit two columns on a phone; more scroll sideways.
  const colW = Math.max(120, Math.min(200, (Math.min(width, 560) - 32 - 5 - 100) / Math.min(items.length, 2)));
  return (
    <View style={{ flex: 1 }}>
      <Header title={t('Compare')} onBack={nav.back} right={<RoundBtn icon="chat" label={t('Ask bateekh')} onPress={() => nav.go({ name: 'ask', ids: items.map((r) => r.id) })} />} />
      <Screen>
        <T v="small">{t('Rows that differ are highlighted. Prices per unit are only compared when products are measured the same way.')}</T>
        {!can('compare-4') && <T v="small">{t('Free plan: compare up to {n} products. bateekh+ compares 4.', { n: limits().compareProducts })}</T>}
        <ScrollView horizontal contentContainerStyle={{ paddingBottom: 8 }}>
          <View style={{ gap: 0, borderWidth: 2.5, borderColor: colors.line, borderRadius: 16, overflow: 'hidden', backgroundColor: colors.card }}>
            <View style={{ flexDirection: 'row' }}>
              <View style={[s.cell, s.head, { width: 100 }]} />
              {items.map((r) => (
                <Pressable key={r.id} accessibilityRole="button" onPress={() => nav.go({ name: 'result', id: r.id })} style={[s.cell, s.head, { width: colW }]}>
                  <T v="bodyBold" numberOfLines={3}>{r.name}</T>
                  <T v="small" numberOfLines={1}>{r.brand ?? ''}</T>
                </Pressable>
              ))}
            </View>
            {rows.map((row) => {
              const differs = new Set(row.values).size > 1;
              return (
                <View key={row.label} style={[{ flexDirection: 'row' }, differs && { backgroundColor: colors.doubtBg }]}>
                  <View style={[s.cell, { width: 100 }]}><T v="small" style={{ fontWeight: '700' }}>{row.label}{differs ? ' •' : ''}</T></View>
                  {row.values.map((v, i) => (
                    <View key={i} style={[s.cell, { width: colW }]}>
                      <T v="small" style={i === 0 ? undefined : undefined}>{v}</T>
                    </View>
                  ))}
                </View>
              );
            })}
          </View>
        </ScrollView>
        <T v="small">{t('Prices are only real observations. bateekh never estimates them.')}</T>
      </Screen>
    </View>
  );
}

const s = StyleSheet.create({
  barBox: { position: 'absolute', left: 0, right: 0, bottom: 0, flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12 },
  bar: { backgroundColor: colors.ground, borderTopWidth: 2.5, borderTopColor: colors.line },
  barGlass: { left: 12, right: 12, bottom: 6, borderRadius: 32, paddingHorizontal: 16 },
  toast: { position: 'absolute', left: 16, right: 16, bottom: 16, backgroundColor: colors.ink, borderRadius: 18, padding: 14, flexDirection: 'row', alignItems: 'center', gap: 12 },
  cell: { padding: 10, borderBottomWidth: 1.5, borderBottomColor: colors.hairline, borderRightWidth: 1.5, borderRightColor: colors.hairline, justifyContent: 'center' },
  head: { backgroundColor: colors.soft, minHeight: 64 },
});
