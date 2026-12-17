// One product's evidence. Ingredient screening and boycott listing are separate cards,
// each with its own source and date. Concerns are listed first, then unchecked items,
// then routine ones. Nothing here is a religious ruling.
import React, { useEffect, useState } from 'react';
import { Image, Linking, Pressable, StyleSheet, View } from 'react-native';
import { estimatePrice, type PriceObservation } from '../api/prices';
import type { Finding, IngredientAssessment } from '../assess';
import type { BoycottMatch } from '../boycott';
import { REASON_LABELS } from '../boycott';
import { Icon } from '../components/Icon';
import { Pal, Slice } from '../components/Pal';
import { Btn, Card, Header, Pill, RoundBtn, Screen, T } from '../components/ui';
import { FLAGS } from '../flags';
import { CONCERN_TEXT, dictionaryInfo } from '../ingredients/dictionary';
import { formatMoney } from '../money';
import type { Nav } from '../nav';
import { assessmentOf, boycottMatchOf, boycottOf, certificationOf, isNonFood, type ScanRecord } from '../scan';
import { leaves } from '../ingredients/parse';
import { addListItem, addToPantry, createList, lists as allLists, pantryItemFor, productKeyOf, removeFromPantry } from '../db/repo';
import { XP } from '../game';
import { isWatched, unwatch, watch } from '../watch';
import { useStore } from '../store';
import { colors } from '../theme';
import { t } from '../i18n';
import { boycottMark, boycottWord, coverageText, findingName, findingWhy, headline, ingredientMark, ingredientWord, REASON_TEXT } from '../verdict';

const STATE_LOOK = {
  flagged: { bg: colors.haramBg, fg: colors.haramText },
  'needs-check': { bg: colors.doubtBg, fg: colors.doubtText },
  'no-flags': { bg: colors.halalBg, fg: colors.halalText },
  incomplete: { bg: colors.unknownBg, fg: colors.unknownText },
} as const;

const openWeb = (u: string | null | undefined) => {
  if (u && /^https?:\/\//i.test(u)) Linking.openURL(u);
};
const when = (ms: number | null | undefined) => (ms ? new Date(ms).toLocaleDateString() : t('date unknown'));
const marketName = (tag: string | null | undefined) => (tag ? tag.replace(/^[a-z]{2}:/, '').replace(/-/g, ' ') : null);

export function ResultScreen({ nav, id }: { nav: Nav; id: string }) {
  const st = useStore();
  const r = st.history.find((h) => h.id === id);
  if (!r) {
    return (
      <View style={{ flex: 1 }}>
        <Header onBack={nav.back} />
        <Screen><T>{t('This scan is no longer saved.')}</T></Screen>
      </View>
    );
  }
  const a = assessmentOf(r, st.avoidAll);
  const b = boycottMatchOf(r);
  const v = headline(r, st.avoidAll);
  const share = () => nav.go({ name: 'share', id: r.id });
  const tone = a ? STATE_LOOK[a.state] : b.state === 'listed' ? STATE_LOOK.flagged : STATE_LOOK.incomplete;

  return (
    <View style={{ flex: 1 }}>
      <Header onBack={nav.back} right={<RoundBtn icon="share" label={t('Share result')} onPress={share} />} />
      <Screen style={{ paddingTop: 4, paddingBottom: 110 }}>
        <View style={{ flexDirection: 'row', gap: 14, alignItems: 'center' }}>
          {r.imageUrl ? (
            <Image source={{ uri: r.imageUrl }} style={s.photo} accessibilityIgnoresInvertColors accessibilityLabel={t('Product photo')} />
          ) : (
            <View style={[s.photo, s.placeholder]} accessibilityLabel={t('No product photo')}><Icon name="image" size={28} color={colors.muted} /></View>
          )}
          <View style={{ flex: 1, gap: 2 }}>
            <T v="h2" numberOfLines={3}>{r.name || t('Unnamed product')}</T>
            <T v="small" numberOfLines={2}>{[r.brand, r.quantity, marketName(r.countries?.[0])].filter(Boolean).join(' · ')}</T>
            {r.kind === 'demo' && <Pill label={t('Demo sample')} />}
            {r.source?.stale && <Pill label={t('Saved copy, may be out of date')} bg={colors.doubtBg} fg={colors.doubtText} />}
            <T v="small">{t('Last checked {d}', { d: when(r.source?.retrievedAt ?? r.at) })}</T>
          </View>
          {st.db && r.kind !== 'demo' && <SaveButton r={r} />}
        </View>

        <Card tint={tone.bg} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <Pal size={60} mood={v.mood} char={st.char} worn={st.worn} extra={st.extra} />
          <View style={{ flex: 1 }}>
            <T v="h1" style={{ color: colors.ink }} accessibilityRole="header">{v.head}</T>
            <T>{v.sub}</T>
          </View>
        </Card>

        <PrimaryAction r={r} a={a} nav={nav} />

        {a && <IngredientCard r={r} a={a} nav={nav} />}
        {!a && isNonFood(r) && <NonFoodCard r={r} />}
        <BoycottCard m={b} />
        {r.barcode && !r.barcode.startsWith('demo-') && st.db && <WatchToggle r={r} />}
        {(r.owner || r.brand) && (
          <Btn small kind="secondary" icon="search" label={t('Who owns this?')} onPress={() => nav.go({ name: 'owner', query: (r.owner || r.brand || '').split(',')[0].trim() })} />
        )}
        {r.community.length > 0 && <CommunityCard r={r} />}
        {boycottOf(r) && <PutBackCard r={r} />}
        {r.list && r.list.originalText ? <OriginalText r={r} /> : null}
        <SourcesCard r={r} usedHalalLens={!!r.checks?.length} />

        {FLAGS.legacyCloud && <Btn label={t('Report')} icon="flag" kind="secondary" small onPress={() => nav.go({ name: 'report', id: r.id })} />}
      </Screen>
      {/* Sticky actions. The screen above has extra bottom padding so nothing is hidden behind them. */}
      <View style={s.sticky}>
        <View style={{ flex: 1 }}><Btn label={t('Share')} icon="share" kind="secondary" small onPress={share} /></View>
        <View style={{ flex: 1.4 }}><Btn label={t('Scan another')} icon="scan" small onPress={() => nav.replace({ name: 'scan' })} /></View>
      </View>
    </View>
  );
}

function StatePill({ mark, label, bg, fg }: { mark: string; label: string; bg: string; fg: string }) {
  return <Pill label={`${mark} ${label}`} bg={bg} fg={fg} />;
}

function FindingRow({ f, open, onToggle }: { f: Finding; open: boolean; onToggle: () => void }) {
  const look =
    f.kind === 'flagged' ? STATE_LOOK.flagged : f.kind === 'needs-check' ? STATE_LOOK['needs-check'] : f.kind === 'ok' || f.kind === 'not-food' ? STATE_LOOK['no-flags'] : STATE_LOOK.incomplete;
  const word = f.kind === 'flagged' ? t('Flagged') : f.kind === 'needs-check' ? t('Check source') : f.kind === 'ok' ? t('No concern found') : f.kind === 'not-food' ? t('Not food') : f.kind === 'error' ? t('Lookup failed') : t('Not checked');
  const mark = f.kind === 'flagged' ? '✕' : f.kind === 'needs-check' ? '?' : f.kind === 'ok' ? '✓' : '…';
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} accessibilityHint={t('Shows why and what to ask')} onPress={onToggle} style={s.ing}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <View style={{ flex: 1 }}>
          <T v="bodyBold">{findingName(f)}</T>
          {f.node.eNumber && f.node.eNumber !== f.node.text ? <T v="small">{f.node.eNumber}</T> : null}
        </View>
        <StatePill mark={mark} label={word} bg={look.bg} fg={look.fg} />
      </View>
      {open && (
        <View style={{ gap: 6, paddingTop: 6 }}>
          <T>{findingWhy(f)}</T>
          {f.concern && (
            <View style={{ gap: 2 }}>
              <T v="bodyBold">{t('Ask the manufacturer')}</T>
              {CONCERN_TEXT[f.concern].ask.map((q) => (
                <T key={q} selectable>• {t(q, { x: f.node.text })}</T>
              ))}
            </View>
          )}
          {f.dict && (
            <Pressable accessibilityRole="link" onPress={() => openWeb(f.dict!.entry.source)} style={{ minHeight: 44, justifyContent: 'center' }}>
              <T v="small" style={{ textDecorationLine: 'underline' }}>{t('Source: {x} (matched "{m}")', { x: f.dict.dictionary.name, m: f.dict.matchedName })}</T>
            </Pressable>
          )}
        </View>
      )}
    </Pressable>
  );
}

function IngredientCard({ r, a, nav }: { r: ScanRecord; a: IngredientAssessment; nav: Nav }) {
  const [open, setOpen] = useState<string | null>(null);
  const [showRoutine, setShowRoutine] = useState(false);
  const st = useStore();
  const cert = certificationOf(r);
  const look = STATE_LOOK[a.state];
  const attention = a.findings.filter((f) => f.kind === 'flagged' || f.kind === 'needs-check' || f.kind === 'unresolved' || f.kind === 'error');
  const routine = a.findings.filter((f) => f.kind === 'ok' || f.kind === 'not-food');
  return (
    <Card>
      <T v="label">{t('Ingredient evidence')}</T>
      <StatePill mark={ingredientMark[a.state]} label={ingredientWord(a.state)} bg={look.bg} fg={look.fg} />
      <T v="bodyBold">{coverageText(a)}</T>
      <View style={s.row}>
        <Icon name="shield" size={18} color={colors.muted} />
        <T v="small" style={{ flex: 1 }}>
          {cert.state === 'label-claim'
            ? t('Certification: a halal label is listed on {x}. bateekh has not verified it for this product, market or date.', { x: cert.source ?? '' })
            : t('Certification: none found. Look for a trusted certifier’s logo on the pack.')}
        </T>
      </View>
      {a.state !== 'no-flags' && a.reasons.length > 0 && (
        <View style={{ gap: 4 }}>
          {a.reasons.map((x) => (
            <T key={x} v="small">• {t(REASON_TEXT[x] ?? x)}</T>
          ))}
        </View>
      )}
      {attention.slice(0, 40).map((f) => (
        <FindingRow key={f.node.id} f={f} open={open === f.node.id} onToggle={() => setOpen(open === f.node.id ? null : f.node.id)} />
      ))}
      {attention.length > 40 && <T v="small">{t('+{n} more not shown', { n: attention.length - 40 })}</T>}
      {routine.length > 0 && (
        <Pressable accessibilityRole="button" onPress={() => { if (!showRoutine) st.progress('ingred'); setShowRoutine(!showRoutine); }} style={{ minHeight: 44, justifyContent: 'center' }}>
          <T v="bodyBold" style={{ textDecorationLine: 'underline' }}>{showRoutine ? t('Hide routine ingredients') : t('Show {n} routine ingredients', { n: routine.length })}</T>
        </Pressable>
      )}
      {showRoutine && routine.map((f) => <FindingRow key={f.node.id} f={f} open={open === f.node.id} onToggle={() => setOpen(open === f.node.id ? null : f.node.id)} />)}
      {a.state === 'incomplete' && r.kind !== 'demo' && (
        <Btn label={t('Complete the check')} icon="edit" kind="secondary" onPress={() => nav.go({ name: 'manual', editId: r.id })} />
      )}
      <T v="small">{t('Packaging is still the best guide for allergies. Always read the label.')}</T>
    </Card>
  );
}

const TYPE_WORD: Record<string, string> = { beauty: 'Beauty and personal care', product: 'Household product', petfood: 'Pet food' };

/** Skincare, cleaning products and pet food: the label as printed, with no food assessment. */
function NonFoodCard({ r }: { r: ScanRecord }) {
  const items = r.list ? leaves(r.list.nodes) : [];
  return (
    <Card>
      <T v="label">{t('Product details')}</T>
      <Pill label={t(TYPE_WORD[r.productType ?? ''] ?? 'Not food')} />
      <T>{t('bateekh doesn’t assess non-food products. Here is what the label lists, so you can decide.')}</T>
      {items.length ? (
        <T selectable>{items.map((i) => i.text).join(' · ')}</T>
      ) : (
        <T v="small">{t('No ingredient list for this product yet.')}</T>
      )}
      <T v="small">{t('Packaging is still the best guide for allergies. Always read the label.')}</T>
    </Card>
  );
}

/** Saved-to-pantry toggle in the top section. */
function SaveButton({ r }: { r: ScanRecord }) {
  const st = useStore();
  const key = productKeyOf(r);
  const [itemId, setItemId] = useState<string | null | undefined>(undefined);
  useEffect(() => {
    if (st.db) pantryItemFor(st.db, key).then(setItemId);
  }, [key, st.db, st.dataVersion]);
  if (itemId === undefined) return null;
  return (
    <RoundBtn
      icon={itemId ? 'check' : 'box'}
      label={itemId ? t('Saved in your pantry. Tap to remove.') : t('Save to pantry')}
      onPress={async () => {
        if (!st.db) return;
        if (itemId) await removeFromPantry(st.db, itemId);
        else {
          await addToPantry(st.db, key);
          st.rewardOnce('pantry-first', XP.pantry, 'pantry');
          st.say(t('Saved to your pantry.'));
        }
        st.bumpData();
      }}
    />
  );
}

/** One clear next step: finish an incomplete check, otherwise save or add to a list. */
function PrimaryAction({ r, a, nav }: { r: ScanRecord; a: ReturnType<typeof assessmentOf>; nav: Nav }) {
  const st = useStore();
  const key = productKeyOf(r);
  const [inPantry, setInPantry] = useState<boolean | null>(null);
  useEffect(() => {
    if (st.db) pantryItemFor(st.db, key).then((x) => setInPantry(!!x));
  }, [key, st.db, st.dataVersion]);
  const incomplete = a && a.state === 'incomplete' && r.kind !== 'demo';
  async function addToList() {
    if (!st.db) return;
    const ls = await allLists(st.db);
    const id = ls[0]?.id ?? (await createList(st.db, t('Shopping list')));
    await addListItem(st.db, id, { label: r.name, productKey: key });
    st.bumpData();
    st.say(t('Added to "{x}"', { x: ls[0]?.name ?? t('Shopping list') }));
  }
  if (!incomplete && (!st.db || r.kind === 'demo')) return null;
  return (
    <View style={{ gap: 8 }}>
      {incomplete && <Btn icon="edit" label={t('Complete the check')} onPress={() => nav.go({ name: 'manual', editId: r.id, barcode: r.barcode ?? undefined })} />}
      {st.db && r.kind !== 'demo' && (
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {!inPantry && (
            <View style={{ flex: 1 }}>
              <Btn
                small
                kind={incomplete ? 'secondary' : 'primary'}
                icon="box"
                label={t('Save to pantry')}
                onPress={async () => {
                  await addToPantry(st.db!, key);
                  st.rewardOnce('pantry-first', XP.pantry, 'pantry');
                  st.bumpData();
                  st.say(t('Saved to your pantry.'));
                }}
              />
            </View>
          )}
          <View style={{ flex: 1 }}><Btn small kind="secondary" icon="list" label={t('Add to list')} onPress={addToList} /></View>
        </View>
      )}
    </View>
  );
}

function WatchToggle({ r }: { r: ScanRecord }) {
  const st = useStore();
  const key = productKeyOf(r);
  const [on, setOn] = useState<boolean | null>(null);
  useEffect(() => {
    if (st.db) isWatched(st.db, key).then(setOn, () => setOn(false));
  }, [key, st.db]);
  if (on === null || !st.db) return null;
  return (
    <Btn
      small
      kind={on ? 'green' : 'secondary'}
      icon="bolt"
      label={on ? t('Watching for changes') : t('Watch for changes')}
      onPress={async () => {
        if (!st.db) return;
        if (on) await unwatch(st.db, key);
        else await watch(st.db, r);
        setOn(!on);
      }}
    />
  );
}

function BoycottCard({ m }: { m: BoycottMatch }) {
  const look = m.state === 'listed' ? STATE_LOOK.flagged : m.state === 'no-match' ? STATE_LOOK['no-flags'] : STATE_LOOK.incomplete;
  const e = m.entry;
  return (
    <Card>
      <T v="label">{t('Boycott lists')}</T>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        {m.state === 'listed' && <Slice size={28} />}
        <StatePill mark={boycottMark[m.state]} label={boycottWord(m)} bg={look.bg} fg={look.fg} />
      </View>
      {m.state === 'listed' && e && (
        <>
          <T v="bodyBold">
            {m.via === 'owner'
              ? t('Matched the owner company "{x}" given by Open Food Facts.', { x: m.matchedName ?? '' })
              : t('Matched the name "{x}".', { x: m.matchedName ?? e.n })}
          </T>
          <T v="small">{m.list?.kind === 'personal' ? t(m.list.name) : t('List: {x} · copy from {d}', { x: t(m.list?.name ?? ''), d: when(m.list?.date) })}</T>
          {e.r.length > 0 && (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
              {e.r.map((x) => <Pill key={x} label={t(REASON_LABELS[x] ?? x.replace(/_/g, ' '))} bg={colors.haramBg} fg={colors.haramText} />)}
            </View>
          )}
          {e.d ? <T numberOfLines={6}>{e.d}</T> : null}
          {e.a.length > 0 && <T v="small">{t('The list suggests: {x}. bateekh has not checked these products.', { x: e.a.slice(0, 6).join(', ') })}</T>}
          {e.u ? (
            <Pressable accessibilityRole="link" onPress={() => openWeb(e.u)} style={{ minHeight: 44, justifyContent: 'center' }}>
              <T v="bodyBold" style={{ textDecorationLine: 'underline' }}>{t('Read the list’s evidence')}</T>
            </Pressable>
          ) : null}
        </>
      )}
      {m.state === 'ambiguous' && <T>{t('More than one list entry has this name. Open the brand to pick the right one.')}</T>}
      {m.state === 'no-match' && <T v="small">{t('Checked: {x}. Not being listed is not an endorsement.', { x: m.checked.map((c) => t(c.name)).join(', ') })}</T>}
      {m.state === 'unavailable' && <T>{t('This build has no boycott list. You can add brands to your own avoid list or import a list file in Profile.')}</T>}
    </Card>
  );
}

function CommunityCard({ r }: { r: ScanRecord }) {
  return (
    <Card tint={colors.soft}>
      <View style={s.row}>
        <Icon name="users" size={20} />
        <T v="h3">{t('Community notes')}</T>
      </View>
      {r.community.map((c, i) => (
        <T key={i}>
          <T v="bodyBold">{c.kinds.map((k) => (k === 'haram' ? t('Ingredient concern') : t('Boycott concern'))).join(' + ')}: </T>
          {c.reason}
        </T>
      ))}
      <T v="small">{t('Notes from other shoppers, reviewed by the bateekh team. Read them as evidence, not as a ruling.')}</T>
    </Card>
  );
}

function OriginalText({ r }: { r: ScanRecord }) {
  const [open, setOpen] = useState(false);
  return (
    <Card>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} onPress={() => setOpen(!open)} style={{ minHeight: 44, justifyContent: 'center' }}>
        <T v="h3">{open ? t('Hide label text') : t('Show label text')}</T>
      </Pressable>
      {open && (
        <>
          <T selectable>{r.list!.originalText}</T>
          <T v="small">{t('Language: {x}', { x: r.list!.language ?? t('unknown') })}</T>
        </>
      )}
    </Card>
  );
}

function SourcesCard({ r, usedHalalLens }: { r: ScanRecord; usedHalalLens: boolean }) {
  const d = dictionaryInfo();
  return (
    <Card tint={colors.soft}>
      <T v="h3">{t('Sources and dates')}</T>
      {r.source ? (
        <Pressable accessibilityRole="link" disabled={!r.source.url} onPress={() => openWeb(r.source!.url)} style={{ minHeight: 32, justifyContent: 'center' }}>
          <T v="small" style={r.source.url ? { textDecorationLine: 'underline' } : undefined}>
            {t('Product: {x}, fetched {d}', { x: t(r.source.name), d: when(r.source.retrievedAt) })}
          </T>
        </Pressable>
      ) : null}
      <T v="small">
        {d.available ? t('Ingredient notes: {x} (version {v}, not yet reviewed by bateekh)', { x: d.dictionaries[0].name, v: d.dictionaries[0].version }) : t('Ingredient notes: no dictionary in this build')}
      </T>
      {usedHalalLens && <T v="small">{t('Ingredient classifications: HalalLens (third party)')}</T>}
      <T v="small">{t('Scanned {d}', { d: when(r.at) })}</T>
    </Card>
  );
}

function PutBackCard({ r }: { r: ScanRecord }) {
  const st = useStore();
  const [amount, setAmount] = useState<number | null>(null);
  const [obs, setObs] = useState<PriceObservation | null>(null);
  const [busy, setBusy] = useState(false);
  const source = obs?.label ?? null;

  useEffect(() => {
    if (r.kept != null) return;
    estimatePrice(r.barcode).then((p) => {
      if (p) {
        setAmount(p.aud);
        setObs(p);
      }
    });
  }, [r.id]);

  if (r.kept != null) {
    return (
      <Card tint={colors.halalBg}>
        <View style={s.row}>
          <Icon name="check" size={22} color={colors.halalText} />
          <T v="h3">{t('You put it back')}</T>
        </View>
        <T>{t('Estimated value: {x}. Total so far: {y}.', { x: formatMoney(r.kept, st.currency), y: formatMoney(st.keptTotal, st.currency) })}</T>
      </Card>
    );
  }

  // Changing the amount means it's the person's own estimate, not the Open Prices observation.
  const step = (d: number) => {
    setObs(null);
    setAmount((a) => Math.max(0, Math.min(200, Math.round(((a ?? 0) + d) * 2) / 2)));
  };
  return (
    <Card tint={colors.soft}>
      <T v="h3">{t('Putting it back?')}</T>
      <T>{t('Record what it would have cost. This is an estimate of money not spent on this brand, not a saving.')}</T>
      <View style={s.stepper}>
        <Pressable accessibilityRole="button" accessibilityLabel={t('Less')} onPress={() => step(-0.5)} style={s.stepBtn}>
          <Icon name="minus" size={20} />
        </Pressable>
        <View style={{ flex: 1, alignItems: 'center' }}>
          <T v="h1">{amount == null ? '—' : formatMoney(amount, st.currency)}</T>
          <T v="small">{source ?? t('Set the shelf price')}</T>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel={t('More')} onPress={() => step(0.5)} style={s.stepBtn}>
          <Icon name="plus" size={20} />
        </Pressable>
      </View>
      <Btn
        label={t('I put it back')}
        busy={busy}
        disabled={!amount}
        onPress={async () => {
          setBusy(true);
          await st.putBack(r.id, amount ?? 0, obs?.source === 'open-prices' ? obs : null);
          setBusy(false);
        }}
      />
    </Card>
  );
}

const s = StyleSheet.create({
  sticky: { position: 'absolute', left: 0, right: 0, bottom: 0, flexDirection: 'row', gap: 10, paddingHorizontal: 16, paddingTop: 10, paddingBottom: 12, backgroundColor: colors.ground, borderTopWidth: 2.5, borderTopColor: colors.line },
  photo: { width: 84, height: 84, borderRadius: 18, borderWidth: 2.5, borderColor: colors.line, backgroundColor: colors.card },
  placeholder: { alignItems: 'center', justifyContent: 'center', backgroundColor: colors.soft },
  ing: { paddingVertical: 8, borderBottomWidth: 1.5, borderBottomColor: colors.hairline, minHeight: 48, justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  stepBtn: { width: 48, height: 48, borderRadius: 24, borderWidth: 2.5, borderColor: colors.line, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' },
});
