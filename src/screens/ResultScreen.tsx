import { Glass } from '../components/Glass';
import { ALLERGEN_NAME, NOVA_TEXT, type Health } from '../health';
// One product's evidence. Ingredient screening and boycott listing are separate cards,
// each with its own source and date. Concerns are listed first, then unchecked items,
// then routine ones. Nothing here is a religious ruling.
import React, { useEffect, useState } from 'react';
import { Image, Linking, Pressable, StyleSheet, View } from 'react-native';
import { estimatePrice, type PriceObservation } from '../api/prices';
import type { Finding, IngredientAssessment } from '../assess';
import type { BoycottMatch } from '../boycott';
import { matchName, REASON_LABELS } from '../boycott';
import { Icon } from '../components/Icon';
import { Pal, Slice } from '../components/Pal';
import { Btn, Card, Header, Pill, RoundBtn, Row, s as ui, Screen, T, Tile } from '../components/ui';
import { FLAGS } from '../flags';
import { CONCERN_TEXT, dictionaryInfo, entryByE } from '../ingredients/dictionary';
import { formatMoney } from '../money';
import type { Nav } from '../nav';
import { assessmentOf, boycottMatchOf, boycottOf, certificationOf, isNonFood, type ScanRecord } from '../scan';
import { leaves } from '../ingredients/parse';
import { addListItem, addToPantry, createList, lists as allLists, pantryItemFor, productKeyOf, removeFromPantry } from '../db/repo';
import { XP } from '../game';
import { gate, underLimit } from '../gate';
import { isWatched, unwatch, watch } from '../watch';
import { useStore } from '../store';
import { halalOf, reasonWhy, VERDICT_MARK, VERDICT_WORD, type HalalResult } from '../halal/verdict';
import { halalLensFor } from '../scan';
import { colors } from '../theme';
import { t } from '../i18n';
import { banner, boycottMark, boycottWord, coverageText, findingName, findingWhy, headline, ingredientMark, ingredientWord, REASON_TEXT } from '../verdict';

const STATE_LOOK = {
  flagged: { bg: colors.haramBg, fg: colors.haramText },
  'needs-check': { bg: colors.doubtBg, fg: colors.doubtText },
  'no-flags': { bg: colors.halalBg, fg: colors.halalText },
  incomplete: { bg: colors.unknownBg, fg: colors.unknownText },
} as const;

const openWeb = (u: string | null | undefined) => {
  // Links come from outside data: only web links, and always over HTTPS.
  if (u && /^https?:\/\//i.test(u)) Linking.openURL(u.replace(/^http:\/\//i, 'https://')).catch(() => {});
};
/** Drop tracking and cache-view bits some list links carry (e.g. "?cf-view"), which some sites refuse. */
export const cleanSource = (u: string): string => {
  try {
    const x = new URL(u);
    for (const k of [...x.searchParams.keys()]) if (/^(cf-view|utm_.*|fbclid|gclid|ref)$/i.test(k)) x.searchParams.delete(k);
    return x.toString().replace(/\?$/, '');
  } catch {
    return u;
  }
};
/** The Internet Archive's saved copy, for articles that have moved, closed or block visitors. */
export const archiveOf = (u: string) => `https://web.archive.org/web/2024/${cleanSource(u)}`;
const when = (ms: number | null | undefined) => (ms ? new Date(ms).toLocaleDateString() : t('date unknown'));
const marketName = (tag: string | null | undefined) => (tag ? tag.replace(/^[a-z]{2}:/, '').replace(/-/g, ' ') : null);

export function ResultScreen({ nav, id }: { nav: Nav; id: string }) {
  const st = useStore();
  const r = st.history.find((h) => h.id === id);
  const { lens, retry: retryLens } = useHalalLens(r);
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
  const hv = halalOf(r);
  const share = () => nav.go({ name: 'share', id: r.id });
  const bn = banner(r, st.avoidAll);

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
          {st.db && r.kind !== 'demo' && <SaveButton r={r} nav={nav} />}
        </View>

        {/* bateekh's original result look: the headline banner, then the two tilted tiles. */}
        <Card tint={BANNER_BG[bn.tone]} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <Pal size={64} mood={bn.mood} char={st.char} worn={st.worn} extra={st.extra} />
          <View style={{ flex: 1, gap: 2 }}>
            <T v="h1" style={{ color: colors.ink }} accessibilityRole="header">{bn.head}</T>
            <T>{bn.sub}</T>
          </View>
        </Card>

        <View style={{ flexDirection: 'row', gap: 12, paddingVertical: 4 }}>
          <Tile
            title={t('Halal')}
            value={a && hv.verdict !== 'not-food' ? (hv.verdict === 'certified' ? t('Halal label') : t(VERDICT_WORD[hv.verdict])) : hv.verdict === 'not-food' ? t('Not food') : t('Not checked')}
            bg={a && hv.verdict !== 'not-food' ? VERDICT_LOOK[hv.verdict].bg : colors.unknownBg}
            fg={a && hv.verdict !== 'not-food' ? VERDICT_LOOK[hv.verdict].fg : colors.unknownText}
            tilt={-2.5}
          />
          <Tile title={t('Boycott')} value={TILE_BOYCOTT[b.state]()} bg={b.state === 'listed' ? colors.boycott : colors.card} fg={b.state === 'listed' ? colors.paper : colors.ink} tilt={2.5}>
            {b.state === 'listed' ? <Slice size={36} /> : null}
          </Tile>
        </View>

        {hv.verdict === 'unknown' && r.kind !== 'demo' && <ScanLabelPrompt r={r} unsure={hv.unsure} nav={nav} />}

        <PrimaryAction r={r} a={a} nav={nav} />

        {b.state === 'listed' && <WhyBoycotted m={b} nav={nav} />}
        {boycottOf(r) && <PutBackCard r={r} />}
        {hv.verdict !== 'not-food' && hv.unsure !== 'brand-only' && <HalalCard r={r} h={hv} listed={false} lens={lens} onRetry={retryLens} nav={nav} details />}
        {a && <IngredientCard r={r} a={a} nav={nav} />}
        {r.health && <HealthCard h={r.health} nav={nav} />}
        {!a && isNonFood(r) && <NonFoodCard r={r} />}
        {b.state !== 'listed' && <BoycottCard m={b} />}
        {st.rewarded.length >= 3 && !st.updates && !st.updatesAsked && r.kind !== 'demo' && st.history[0]?.id === r.id && <UpdatesAsk nav={nav} />}
        {r.barcode && !r.barcode.startsWith('demo-') && st.db && <WatchToggle r={r} nav={nav} />}
        {r.community.length > 0 && <CommunityCard r={r} />}
        <T v="label">{t('More about this product')}</T>
        <Card style={{ padding: 0, gap: 0 }}>
          {r.kind !== 'brand' && <Row icon="chat" title={t('Ask bateekh about this')} onPress={() => nav.go({ name: 'ask', id: r.id })} />}
          {(r.owner || r.brand) && (
            <>
              <View style={ui.divider} />
              <Row icon="search" title={t('Who owns this?')} onPress={() => nav.go({ name: 'owner', query: (r.owner || r.brand || '').split(',')[0].trim() })} />
            </>
          )}
          <View style={ui.divider} />
          {FLAGS.legacyCloud ? (
            <Row icon="flag" title={t('Report')} onPress={() => nav.go({ name: 'report', id: r.id })} />
          ) : (
            <Row icon="edit" title={t('Suggest a change')} onPress={() => nav.go({ name: 'draft', scanId: r.id })} />
          )}
          {r.list && r.list.originalText ? (
            <>
              <View style={ui.divider} />
              <Fold icon="type" title={t('Label text')}>
                <T selectable>{r.list.originalText}</T>
                <T v="small">{t('Language: {x}', { x: r.list.language ?? t('unknown') })}</T>
              </Fold>
            </>
          ) : null}
          <View style={ui.divider} />
          <Fold icon="shield" title={t('Sources and dates')}>
            <SourcesBody r={r} usedHalalLens={!!r.checks?.length} />
          </Fold>
        </Card>
      </Screen>
      {/* Sticky actions. The screen above has extra bottom padding so nothing is hidden behind them. */}
      <Glass style={s.stickyBox} fallback={s.sticky} glassStyle={s.stickyGlass}>
        <View style={{ flex: 1 }}><Btn label={t('Share')} icon="share" kind="secondary" small onPress={share} /></View>
        <View style={{ flex: 1.4 }}><Btn label={t('Scan another')} icon="scan" small onPress={() => nav.replace({ name: 'scan' })} /></View>
      </Glass>
    </View>
  );
}

const BANNER_BG = { bad: colors.haramBg, good: colors.halalBg, doubt: colors.doubtBg, unknown: colors.unknownBg } as const;
const TILE_BOYCOTT: Record<BoycottMatch['state'], () => string> = {
  listed: () => t('Boycotted'),
  'no-match': () => t('Not listed'),
  ambiguous: () => t('Check brand'),
  unavailable: () => t('No list'),
};
const WHY_HEAD: Record<string, string> = {
  'not-halal': 'Why it’s not halal',
  doubtful: 'Why it’s doubtful',
  certified: 'About the halal label',
  halal: 'Why it looks halal',
  unknown: 'Why bateekh isn’t sure',
  'not-food': 'Not food',
};

/** Why a brand is boycotted, in the original card design: owner, reasons, the list's note,
 *  what to try instead, and the source. Suggestions come from the list, not from bateekh. */
/** A "Try instead" brand: is it on a list too, and what did your own scans of it show? */
function checkAlternative(name: string, history: ScanRecord[]) {
  const listed = matchName(name).state === 'listed';
  const k = name.trim().toLowerCase();
  const mine = history.filter((h) => h.kind !== 'demo' && h.kind !== 'brand' && (h.brand ?? '').toLowerCase().split(/\s*,\s*/).includes(k));
  const order = ['not-halal', 'doubtful', 'unknown', 'certified', 'halal'] as const;
  const worst = mine.map((h) => halalOf(h).verdict).filter((v): v is (typeof order)[number] => (order as readonly string[]).includes(v)).sort((a, b) => order.indexOf(a) - order.indexOf(b))[0];
  return { listed, halal: worst ?? null };
}

function WhyBoycotted({ m, nav }: { m: BoycottMatch; nav: Nav }) {
  const st = useStore();
  const e = m.entry!;
  const personal = m.list?.kind === 'personal';
  return (
    <Card>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Slice size={30} />
        <T v="h3" style={{ flex: 1 }}>{personal ? t('On your avoid list') : t('Why {b} is boycotted', { b: e.n })}</T>
      </View>
      {e.o && e.o !== e.n ? <T v="small">{t('Owned by {o}', { o: e.o })}</T> : m.via === 'owner' && m.matchedName ? <T v="small">{t('Owned by {o}', { o: m.matchedName })}</T> : null}
      {e.r.length > 0 && (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
          {e.r.map((x) => <Pill key={x} label={t(REASON_LABELS[x] ?? x.replace(/_/g, ' '))} bg={colors.haramBg} fg={colors.haramText} />)}
        </View>
      )}
      {e.d ? <T numberOfLines={6}>{e.d}</T> : null}
      {e.a.length > 0 && (
        <View style={{ gap: 6 }}>
          <T v="bodyBold">{t('Try instead')}</T>
          <View style={{ gap: 6 }}>
            {e.a.slice(0, 6).map((x) => {
              const c = checkAlternative(x, st.history);
              return (
                <Pressable key={x} accessibilityRole="button" accessibilityHint={t('Search for this brand')} onPress={() => nav.go({ name: 'explore', q: x })} style={s.alt}>
                  <T v="bodyBold" style={{ flex: 1 }} numberOfLines={1}>{x}</T>
                  <Pill
                    label={c.listed ? '✕ ' + t('Also on a boycott list') : '✓ ' + t('Not on the boycott list')}
                    bg={c.listed ? colors.haramBg : colors.halalBg}
                    fg={c.listed ? colors.haramText : colors.halalText}
                    shadow={false}
                  />
                  {c.halal && <Pill label={`${VERDICT_MARK[c.halal]} ${t(VERDICT_WORD[c.halal])}`} bg={VERDICT_LOOK[c.halal].bg} fg={VERDICT_LOOK[c.halal].fg} shadow={false} />}
                </Pressable>
              );
            })}
          </View>
          <T v="small" style={{ color: colors.muted }}>{t('Suggested by the list and checked against your boycott lists. The halal check shows only for products you’ve scanned; check each one.')}</T>
        </View>
      )}
      {e.u ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 16 }}>
          <Pressable accessibilityRole="link" onPress={() => openWeb(cleanSource(e.u!))} style={{ minHeight: 44, justifyContent: 'center' }}>
            <T v="bodyBold" style={{ textDecorationLine: 'underline' }}>{t('Read the source')}</T>
          </Pressable>
          <Pressable accessibilityRole="link" accessibilityHint={t('Opens a saved copy on the Internet Archive')} onPress={() => openWeb(archiveOf(e.u!))} style={{ minHeight: 44, justifyContent: 'center' }}>
            <T v="small" style={{ textDecorationLine: 'underline' }}>{t('Won’t open? Saved copy')}</T>
          </Pressable>
        </View>
      ) : null}
      <T v="small" style={{ color: colors.muted }}>
        {personal ? t(m.list!.name) : t('From the Tech for Palestine boycott list.') + (m.list?.date ? ' · ' + t('copy from {d}', { d: when(m.list.date) }) : '')}
      </T>
    </Card>
  );
}

type LensState = 'checking' | 'done' | 'failed' | 'offline' | 'off' | 'n/a';

/** Asks HalalLens once the result is on screen; the on-phone verdict shows meanwhile. */
function useHalalLens(r: ScanRecord | undefined): { lens: LensState; retry: () => void } {
  const st = useStore();
  const [busy, setBusy] = useState(false);
  const [tries, setTries] = useState(0);
  const applies = !!r && FLAGS.halalLens && r.v === 2 && !!r.list && r.list.nodes.length > 0 && r.kind !== 'demo' && !isNonFood(r);
  useEffect(() => {
    if (!r || !applies || !st.network) return;
    if (r.lens?.state === 'done' && tries === 0) return;
    if (r.lens?.state === 'failed' && tries === 0) return;
    const ctl = new AbortController();
    setBusy(true);
    halalLensFor(r, ctl.signal)
      .then((patch) => patch && st.patchScan(r.id, patch))
      .finally(() => !ctl.signal.aborted && setBusy(false));
    return () => ctl.abort();
  }, [r?.id, applies, st.network, tries]);
  const lens: LensState = !applies || !FLAGS.halalLens ? 'n/a' : busy ? 'checking' : !st.network ? 'offline' : r?.lens?.state ?? 'checking';
  return { lens, retry: () => setTries((n) => n + 1) };
}

const VERDICT_LOOK = {
  halal: { bg: colors.halalBg, fg: colors.halalText, mood: 'excited' },
  certified: { bg: colors.halalBg, fg: colors.halalText, mood: 'happy' },
  'not-halal': { bg: colors.haramBg, fg: colors.haramText, mood: 'worried' },
  doubtful: { bg: colors.doubtBg, fg: colors.doubtText, mood: 'thinking' },
  unknown: { bg: colors.unknownBg, fg: colors.unknownText, mood: 'thinking' },
  'not-food': { bg: colors.unknownBg, fg: colors.unknownText, mood: 'thinking' },
} as const;

/** The halal answer, as in bateekh 1.x: big, first, with the reasons and their sources right under it. */
function HalalCard({ r, h, listed, lens, onRetry, nav, details }: { r: ScanRecord; h: HalalResult; listed: boolean; lens: LensState; onRetry: () => void; nav: Nav; details?: boolean }) {
  const st = useStore();
  const [all, setAll] = useState(false);
  const look = VERDICT_LOOK[h.verdict];
  const first = h.reasons[0];
  const nm = (x: { name: string; inside: string | null }) => x.name + (x.inside ? ' ' + t('(in {x})', { x: x.inside }) : '');
  const doubts = h.reasons.filter((x) => x.status === 'MUSHBOOH');
  const sub =
    h.verdict === 'not-halal'
      ? t('Contains {x}.', { x: nm(first) }) + ' ' + t(reasonWhy(first))
      : h.verdict === 'doubtful'
        ? doubts.length === 1
          ? t('{x}: {why}', { x: nm(first), why: t(reasonWhy(first)) })
          : t('{x} and {n} more could come from non-halal sources. Look for a halal logo.', { x: nm(first), n: doubts.length - 1 })
        : h.verdict === 'certified'
          ? t('A halal label is listed for this product ({x}). bateekh hasn’t verified it.', { x: h.labels.map((l) => l.replace(/^[a-z]{2}:/, '')).join(', ') })
          : h.verdict === 'halal'
            ? t('No haram or doubtful ingredients found in the {n} listed.', { n: h.total })
            : h.unsure === 'no-ingredients'
              ? t('There’s no ingredient list for this product yet. Add it from the label to get an answer.')
              : t('The ingredient list looks cut off, so bateekh can’t be sure. Check the pack.');
  const shown = all ? h.reasons : h.reasons.slice(0, 3);
  return (
    <Card tint={details ? undefined : look.bg} style={{ gap: 12 }}>
      {details ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <View style={[s.dot, { backgroundColor: look.bg }]}><T v="bodyBold" style={{ color: look.fg }}>{VERDICT_MARK[h.verdict]}</T></View>
          <T v="h3" style={{ flex: 1 }}>{t(WHY_HEAD[h.verdict])}</T>
        </View>
      ) : (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <Pal size={64} mood={look.mood} char={st.char} worn={st.worn} extra={st.extra} />
          <View style={{ flex: 1, gap: 4 }}>
            <T v="h1" style={{ color: look.fg }} accessibilityRole="header">{VERDICT_MARK[h.verdict] + ' ' + t(VERDICT_WORD[h.verdict])}</T>
            {listed && <Pill label={'✕ ' + t('Also on a boycott list')} bg={colors.haramBg} fg={colors.haramText} />}
          </View>
        </View>
      )}
      {/* The banner above already says this in the original look; only repeat it on the standalone card. */}
      {(!details || h.reasons.length === 0) && <T>{sub}</T>}
      {shown.length > 0 && (
        <View style={{ gap: 8 }}>
          {h.verdict === 'certified' && <T v="bodyBold">{t('Without the label, these would be doubtful:')}</T>}
          {shown.map((x) => (
            <View key={x.id} style={s.reason}>
              <T v="bodyBold" style={{ color: x.status === 'HARAM' ? colors.haramText : colors.doubtText }}>{(x.status === 'HARAM' ? '✕ ' + t('Not halal') : '? ' + t('Doubtful')) + ' · ' + nm(x)}</T>
              <T v="small">{t(reasonWhy(x))}</T>
              {x.explanation && x.sources.includes('HalalLens') ? <T v="small" numberOfLines={4}>{t('HalalLens: {x}', { x: x.explanation })}</T> : null}
              <T v="small" style={{ color: colors.muted }}>{t('Source: {x}', { x: x.sources.map((src) => (src === 'bateekh' ? t('bateekh rules') : 'HalalLens')).join(' · ') })}</T>
            </View>
          ))}
          {h.reasons.length > 3 && (
            <Pressable accessibilityRole="button" onPress={() => setAll(!all)} style={{ minHeight: 44, justifyContent: 'center' }}>
              <T v="bodyBold" style={{ textDecorationLine: 'underline' }}>{all ? t('Show fewer') : t('Show all {n}', { n: h.reasons.length })}</T>
            </Pressable>
          )}
        </View>
      )}
      <View style={{ gap: 2 }}>
        <T v="small">
          {t('Checked with bateekh’s halal rules')}
          {lens === 'checking' ? ' · ' + t('asking HalalLens…') : lens === 'done' ? ' · ' + t('HalalLens answered for {a} of {b}', { a: h.halalLensAnswered, b: h.total }) : lens === 'offline' ? ' · ' + t('HalalLens skipped (internet lookups are off)') : ''}
        </T>
        {lens === 'failed' && (
          <Pressable accessibilityRole="button" onPress={onRetry} style={{ minHeight: 44, justifyContent: 'center' }}>
            <T v="small" style={{ textDecorationLine: 'underline' }}>{t('Couldn’t reach HalalLens. Try again')}</T>
          </Pressable>
        )}
        <T v="small" style={{ color: colors.muted }}>{t('Based on the ingredient list. Scholars differ on some ingredients; when unsure, look for a trusted halal logo.')}</T>
      </View>
    </Card>
  );
}

function StatePill({ mark, label, bg, fg }: { mark: string; label: string; bg: string; fg: string }) {
  return <Pill label={mark ? `${mark} ${label}` : label} bg={bg} fg={fg} />;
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

/** Every ingredient with its halal status (and avoid-list hits), worst first. */
function IngredientCard({ r, a, nav }: { r: ScanRecord; a: IngredientAssessment; nav: Nav }) {
  const [open, setOpen] = useState<string | null>(null);
  const [showRest, setShowRest] = useState(false);
  const st = useStore();
  const cert = certificationOf(r);
  const h = halalOf(r);
  const byId = new Map(h.reasons.map((x) => [x.id, x]));
  const avoidById = new Map(a.findings.filter((f) => f.source === 'avoid-list').map((f) => [f.node.id, f]));
  const dictById = new Map(a.findings.filter((f) => f.dict).map((f) => [f.node.id, f]));
  type Row = { id: string; name: string; rank: number };
  const rows: Row[] = a.findings.map((f) => {
    const x = byId.get(f.node.id);
    const rank = x?.status === 'HARAM' ? 0 : avoidById.has(f.node.id) ? 1 : x ? 2 : 3;
    return { id: f.node.id, name: findingName(f), rank };
  });
  rows.sort((p, q) => p.rank - q.rank);
  const top = rows.filter((x) => x.rank < 3);
  const rest = rows.filter((x) => x.rank === 3);
  const row = (x: Row) => {
    const reason = byId.get(x.id);
    const avoid = avoidById.get(x.id);
    const look = reason?.status === 'HARAM' || avoid ? STATE_LOOK.flagged : reason ? STATE_LOOK['needs-check'] : STATE_LOOK['no-flags'];
    const word = reason?.status === 'HARAM' ? '✕ ' + t('Not halal') : avoid ? '! ' + t('On your avoid list') : reason ? '? ' + t('Doubtful') : '✓ ' + t('No issue');
    const f = dictById.get(x.id);
    const expandable = !!(reason || avoid || f);
    return (
      <Pressable key={x.id} accessibilityRole="button" disabled={!expandable} accessibilityState={{ expanded: open === x.id }} onPress={() => setOpen(open === x.id ? null : x.id)} style={s.ing}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <T v="bodyBold" style={{ flex: 1 }}>{x.name}</T>
          <StatePill mark="" label={word} bg={look.bg} fg={look.fg} />
        </View>
        {open === x.id && (
          <View style={{ gap: 6, paddingTop: 6 }}>
            {reason && <T>{t(reasonWhy(reason))}</T>}
            {reason?.explanation ? <T v="small">{t('HalalLens: {x}', { x: reason.explanation })}</T> : null}
            {avoid && <T>{findingWhy(avoid)}</T>}
            {f?.concern && reason && (
              <View style={{ gap: 2 }}>
                <T v="bodyBold">{t('Ask the manufacturer')}</T>
                {CONCERN_TEXT[f.concern].ask.map((q) => <T key={q} selectable>• {t(q, { x: f.node.text })}</T>)}
              </View>
            )}
            {f?.dict && (
              <Pressable accessibilityRole="link" onPress={() => openWeb(f.dict!.entry.source)} style={{ minHeight: 44, justifyContent: 'center' }}>
                <T v="small" style={{ textDecorationLine: 'underline' }}>{t('See the source entry')}</T>
              </Pressable>
            )}
          </View>
        )}
      </Pressable>
    );
  };
  return (
    <Card>
      <T v="label">{t('Ingredients')}</T>
      <View style={s.row}>
        <Icon name="shield" size={18} color={colors.muted} />
        <T v="small" style={{ flex: 1 }}>
          {cert.state === 'label-claim'
            ? t('Certification: a halal label is listed on {x}. bateekh has not verified it for this product, market or date.', { x: cert.source ?? '' })
            : t('Certification: none found. Look for a trusted certifier’s logo on the pack.')}
        </T>
      </View>
      {h.unsure && h.unsure !== 'brand-only' && <T v="small">• {t(REASON_TEXT[h.unsure === 'no-ingredients' ? 'no-ingredients' : 'text-incomplete'])}</T>}
      {top.map(row)}
      {rest.length > 0 && (
        <Pressable accessibilityRole="button" onPress={() => { if (!showRest) st.progress('ingred'); setShowRest(!showRest); }} style={{ minHeight: 44, justifyContent: 'center' }}>
          <T v="bodyBold" style={{ textDecorationLine: 'underline' }}>{showRest ? t('Hide the other ingredients') : t('Show {n} other ingredients', { n: rest.length })}</T>
        </Pressable>
      )}
      {showRest && rest.map(row)}
      {h.unsure === 'incomplete' && r.kind !== 'demo' && (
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
function SaveButton({ r, nav }: { r: ScanRecord; nav: Nav }) {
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
          if (!gate(nav, 'pantry-limit', await underLimit(st.db, 'pantry'))) return;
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
/** Asked once, after a few scans: join the email list. "No thanks" means it's never shown again. */
function UpdatesAsk({ nav }: { nav: Nav }) {
  const st = useStore();
  return (
    <Card tint={colors.goldBg} style={{ gap: 10 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <Pal size={52} mood="excited" char={st.char} worn={st.worn} extra={st.extra} />
        <View style={{ flex: 1, gap: 2 }}>
          <T v="h3">{t('Enjoying bateekh?')}</T>
          <T v="small">{t('Get new features, Ramadan specials and offers by email.')}</T>
        </View>
      </View>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <View style={{ flex: 1 }}><Btn small icon="mail" label={t('Sign me up')} onPress={() => { st.markUpdatesAsked(); nav.go({ name: 'updates' }); }} /></View>
        <View style={{ flex: 1 }}><Btn small kind="secondary" label={t('No thanks')} onPress={st.markUpdatesAsked} /></View>
      </View>
    </Card>
  );
}

/** When bateekh can't decide, the answer is on the pack: ask for a photo of the ingredients. */
function ScanLabelPrompt({ r, unsure, nav }: { r: ScanRecord; unsure: HalalResult['unsure']; nav: Nav }) {
  const edit = r.kind === 'brand' ? {} : { editId: r.id, barcode: r.barcode ?? undefined };
  return (
    <Card tint={colors.greenBg} style={{ gap: 10 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <Icon name="camera" size={28} color={colors.ink} />
        <View style={{ flex: 1, gap: 2 }}>
          <T v="h3">{t('Scan the ingredients')}</T>
          <T v="small">
            {unsure === 'incomplete'
              ? t('The list we have looks cut off. Take a photo of the ingredients on the pack and bateekh will check every one.')
              : t('Take a photo of the ingredients on the pack and bateekh will give you an answer in seconds.')}
          </T>
        </View>
      </View>
      <Btn kind="green" icon="camera" label={t('Scan the ingredients')} onPress={() => nav.go({ name: 'manual', ...edit, photo: true })} />
      <Btn small kind="secondary" icon="edit" label={t('Type them instead')} onPress={() => nav.go({ name: 'manual', ...edit })} />
    </Card>
  );
}

function PrimaryAction({ r, a, nav }: { r: ScanRecord; a: ReturnType<typeof assessmentOf>; nav: Nav }) {
  const st = useStore();
  const key = productKeyOf(r);
  const [inPantry, setInPantry] = useState<boolean | null>(null);
  useEffect(() => {
    if (st.db) pantryItemFor(st.db, key).then((x) => setInPantry(!!x));
  }, [key, st.db, st.dataVersion]);
  // Only when the ingredient text itself is cut off; a missing list has its own button on the verdict card.
  const incomplete = false; // the Scan the ingredients card above covers a cut-off list
  async function addToList() {
    if (!st.db) return;
    const ls = await allLists(st.db);
    const id = ls[0]?.id ?? (await createList(st.db, t('Shopping list')));
    await addListItem(st.db, id, { label: r.name, productKey: key });
    st.bumpData();
    st.say(t('Added to "{x}"', { x: ls[0]?.name ?? t('Shopping list') }));
  }
  const v = halalOf(r).verdict;
  const needsSwap = v === 'not-halal' || v === 'doubtful' || boycottMatchOf(r).state === 'listed' || !!a?.findings.some((f) => f.source === 'avoid-list');
  const swapBtn = v !== 'not-food' && r.kind !== 'brand' && (
    <Btn small={!needsSwap} kind={needsSwap ? 'primary' : 'secondary'} icon="refresh" label={needsSwap ? t('Find a halal alternative') : t('Find alternatives')} onPress={() => nav.go({ name: 'swaps', id: r.id })} />
  );
  if (!incomplete && (!st.db || r.kind === 'demo')) return <View style={{ gap: 8 }}>{swapBtn}</View>;
  return (
    <View style={{ gap: 8 }}>
      {needsSwap && swapBtn}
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
                  if (!gate(nav, 'pantry-limit', await underLimit(st.db!, 'pantry'))) return;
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
      {!needsSwap && swapBtn}
    </View>
  );
}

function WatchToggle({ r, nav }: { r: ScanRecord; nav: Nav }) {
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
        else {
          if (!gate(nav, 'watch-limit', await underLimit(st.db, 'watch'))) return;
          await watch(st.db, r);
        }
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

const NUTRI_BG: Record<string, string> = { a: '#1E8F4E', b: '#85BB2F', c: '#F7C531', d: '#EE8100', e: '#E63E11' };
const NOVA_BG: Record<number, string> = { 1: '#1E8F4E', 2: '#F7C531', 3: '#EE8100', 4: '#E63E11' };

/** Health facts from Open Food Facts, next to (never mixed with) the halal and boycott answers. */
function HealthCard({ h, nav }: { h: Health; nav: Nav }) {
  const names = (xs: string[]) => xs.map((x) => (ALLERGEN_NAME[x] ? t(ALLERGEN_NAME[x]) : x.replace(/^en:/, '').replace(/-/g, ' '))).join(', ');
  return (
    <Card>
      <T v="label">{t('Health and allergens')}</T>
      {(h.nutri || h.nova) && (
        <View style={{ flexDirection: 'row', gap: 10, flexWrap: 'wrap' }}>
          {h.nutri && (
            <View style={s.score} accessible accessibilityLabel={t('Nutri-Score {x}', { x: h.nutri.toUpperCase() })}>
              <T v="small" style={{ color: colors.muted }}>Nutri-Score</T>
              <View style={{ flexDirection: 'row', gap: 3, direction: 'ltr' }}>
                {(['a', 'b', 'c', 'd', 'e'] as const).map((g) => (
                  <View key={g} style={[s.grade, { backgroundColor: NUTRI_BG[g], opacity: g === h.nutri ? 1 : 0.3 }, g === h.nutri && s.gradeOn]}>
                    <T v="bodyBold" style={{ color: '#fff', fontSize: g === h.nutri ? 17 : 13 }}>{g.toUpperCase()}</T>
                  </View>
                ))}
              </View>
            </View>
          )}
          {h.nova && (
            <View style={[s.score, { flexDirection: 'row', alignItems: 'center', gap: 8 }]} accessible accessibilityLabel={`NOVA ${h.nova}: ${t(NOVA_TEXT[h.nova])}`}>
              <View style={[s.grade, s.gradeOn, { backgroundColor: NOVA_BG[h.nova] }]}><T v="bodyBold" style={{ color: '#fff' }}>{h.nova}</T></View>
              <View style={{ flexShrink: 1 }}>
                <T v="small" style={{ color: colors.muted }}>NOVA</T>
                <T v="bodyBold" style={{ fontSize: 14 }}>{t(NOVA_TEXT[h.nova])}</T>
              </View>
            </View>
          )}
        </View>
      )}
      {h.allergens.length > 0 && (
        <View style={s.row}>
          <Icon name="flag" size={18} color={colors.haramText} />
          <T style={{ flex: 1 }}><T v="bodyBold">{t('Allergens')}: </T>{names(h.allergens)}</T>
        </View>
      )}
      {h.traces.length > 0 && <T v="small">{t('May contain: {x}', { x: names(h.traces) })}</T>}
      {h.allergens.length === 0 && h.traces.length === 0 && <T v="small">{t('No allergens are listed for this product. Always check the pack.')}</T>}
      {h.additives.length > 0 && (
        <View style={{ gap: 6 }}>
          <T v="bodyBold">{t('{n} additives', { n: h.additives.length })}</T>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
            {h.additives.map((e) => {
              const m = entryByE(e);
              return (
                <Pressable key={e} accessibilityRole={m ? 'button' : undefined} disabled={!m} onPress={() => m && nav.go({ name: 'ingredient', key: m.entry.id })} style={{ minHeight: 36, justifyContent: 'center' }}>
                  <Pill label={e} shadow={false} />
                </Pressable>
              );
            })}
          </View>
        </View>
      )}
      {h.palmOil === 'yes' && <T v="small">{t('Contains palm oil.')}</T>}
      {h.madeIn && <T v="small">{t('Made in: {x}', { x: h.madeIn })}</T>}
      <T v="small" style={{ color: colors.muted }}>{t('From Open Food Facts. For allergies, the pack in your hand is what counts.')}</T>
    </Card>
  );
}

/** A row in "More about this product" that opens in place. */
function Fold({ icon, title, children }: { icon: 'type' | 'shield'; title: string; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <View>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} onPress={() => setOpen(!open)} style={s.fold}>
        <Icon name={icon} size={22} />
        <T v="bodyBold" style={{ flex: 1 }}>{title}</T>
        <View style={{ transform: [{ rotate: open ? '-90deg' : '90deg' }] }}><Icon name="chevron" size={18} color={colors.muted} /></View>
      </Pressable>
      {open && <View style={{ paddingHorizontal: 16, paddingBottom: 14, gap: 6 }}>{children}</View>}
    </View>
  );
}

function SourcesBody({ r, usedHalalLens }: { r: ScanRecord; usedHalalLens: boolean }) {
  const d = dictionaryInfo();
  return (
    <>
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
    </>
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
  alt: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44, paddingHorizontal: 10, borderRadius: 14, borderWidth: 1.5, borderColor: colors.hairline, backgroundColor: colors.card, flexWrap: 'wrap' },
  score: { flexGrow: 1, gap: 4, padding: 10, borderRadius: 14, backgroundColor: colors.soft },
  grade: { width: 26, height: 30, borderRadius: 7, alignItems: 'center', justifyContent: 'center' },
  gradeOn: { width: 32, height: 36, borderWidth: 2, borderColor: colors.line },
  fold: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, minHeight: 56 },
  dot: { width: 30, height: 30, borderRadius: 15, borderWidth: 2, borderColor: colors.line, alignItems: 'center', justifyContent: 'center' },
  reason: { gap: 2, paddingTop: 8, borderTopWidth: 1.5, borderTopColor: 'rgba(28,28,28,0.15)' },
  stickyBox: { position: 'absolute', left: 0, right: 0, bottom: 0, flexDirection: 'row', gap: 10, paddingHorizontal: 16, paddingTop: 10, paddingBottom: 12 },
  sticky: { backgroundColor: colors.ground, borderTopWidth: 2.5, borderTopColor: colors.line },
  stickyGlass: { left: 12, right: 12, bottom: 6, borderRadius: 32, paddingHorizontal: 10, paddingTop: 10, paddingBottom: 10 },
  photo: { width: 84, height: 84, borderRadius: 18, borderWidth: 2.5, borderColor: colors.line, backgroundColor: colors.card },
  placeholder: { alignItems: 'center', justifyContent: 'center', backgroundColor: colors.soft },
  ing: { paddingVertical: 8, borderBottomWidth: 1.5, borderBottomColor: colors.hairline, minHeight: 48, justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  stepBtn: { width: 48, height: 48, borderRadius: 24, borderWidth: 2.5, borderColor: colors.line, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' },
});
