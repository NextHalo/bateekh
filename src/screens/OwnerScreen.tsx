// "Who owns this?" Search Wikidata, let the person pick the right company, then show the
// ownership chain with dates and a link to each statement. Nothing is matched automatically:
// two companies can share a name, so the person confirms which one they mean.
import React, { useEffect, useRef, useState } from 'react';
import { Linking, Pressable, View } from 'react-native';
import { ownershipChain, searchEntities, type Candidate, type OwnershipResult } from '../api/wikidata';
import { matchName } from '../boycott';
import { Btn, Card, Field, Header, Pill, Screen, T } from '../components/ui';
import { niceError } from '../errors';
import { getLang, t } from '../i18n';
import type { Nav } from '../nav';
import { colors } from '../theme';

const open = (u: string) => /^https:\/\/www\.wikidata\.org\//.test(u) && Linking.openURL(u);

export function OwnerScreen({ nav, query }: { nav: Nav; query?: string }) {
  const [q, setQ] = useState(query ?? '');
  const [cands, setCands] = useState<Candidate[] | null>(null);
  const [result, setResult] = useState<OwnershipResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const ctl = useRef<AbortController | null>(null);
  useEffect(() => () => ctl.current?.abort(), []);

  async function run<T>(f: (s: AbortSignal) => Promise<T>): Promise<T | null> {
    ctl.current?.abort();
    const c = (ctl.current = new AbortController());
    setBusy(true);
    setMsg(null);
    try {
      return await f(c.signal);
    } catch (e) {
      if (!c.signal.aborted) setMsg(niceError(e));
      return null;
    } finally {
      if (ctl.current === c) setBusy(false);
    }
  }

  async function search() {
    setResult(null);
    const r = await run((s) => searchEntities(q, getLang(), s));
    if (r) {
      setCands(r);
      if (!r.length) setMsg(t('Nothing was found.'));
    }
  }

  async function pick(c: Candidate) {
    const r = await run((s) => ownershipChain(c, { lang: getLang(), signal: s }));
    if (r) setResult(r);
  }

  return (
    <>
      <Header title={t('Who owns this?')} onBack={nav.back} />
      <Screen>
        <T>{t('Search for a brand or company. Ownership comes from Wikidata, which anyone can edit, so check the linked evidence.')}</T>
        <Field label={t('Brand or company')} value={q} onChangeText={setQ} onSubmitEditing={search} returnKeyType="search" />
        <Btn label={t('Search Wikidata')} busy={busy && !cands} disabled={q.trim().length < 2} onPress={search} />
        {busy && <Btn label={t('Stop')} kind="secondary" onPress={() => ctl.current?.abort()} />}
        {msg && <T v="bodyBold" style={{ color: colors.haramText }}>{msg}</T>}

        {cands && !result && cands.length > 0 && (
          <Card>
            <T v="label">{t('Which one do you mean?')}</T>
            {cands.map((c) => (
              <Pressable key={c.id} accessibilityRole="button" onPress={() => pick(c)} style={{ minHeight: 44, paddingVertical: 6 }}>
                <T v="bodyBold">{c.label}</T>
                <T v="small">{c.description ?? t('No description')} · {c.id}</T>
              </Pressable>
            ))}
          </Card>
        )}

        {result && <Chain r={result} onOther={() => setResult(null)} />}
      </Screen>
    </>
  );
}

function Chain({ r, onOther }: { r: OwnershipResult; onOther: () => void }) {
  const now = r.edges.filter((e) => e.current);
  const past = r.edges.filter((e) => !e.current);
  const listed = (name: string) => matchName(name).state === 'listed';
  const date = (e: { start: string | null; end: string | null }) =>
    e.end ? t('{a} to {b}', { a: e.start ?? '?', b: e.end }) : e.start ? t('since {a}', { a: e.start }) : t('dates not given');
  return (
    <Card>
      <T v="label">{r.root.label}</T>
      {r.edges.length === 0 && <T>{t('Wikidata has no owner or parent company recorded for this.')}</T>}
      {now.map((e, i) => (
        <View key={'n' + i} style={{ gap: 2 }}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 }}>
            <T v="bodyBold">{e.toLabel}</T>
            {listed(e.toLabel) && <Pill label={t('On a boycott list')} bg={colors.haramBg} fg={colors.haramText} />}
          </View>
          <T v="small">{t(e.property === 'P749' ? 'parent organisation' : 'owned by')} · {date(e)}</T>
          <Pressable accessibilityRole="link" onPress={() => open(e.evidence)} style={{ minHeight: 44, justifyContent: 'center' }}>
            <T v="small" style={{ textDecorationLine: 'underline' }}>{t('See the statement on Wikidata')}</T>
          </Pressable>
        </View>
      ))}
      {past.length > 0 && (
        <>
          <T v="label">{t('Past owners')}</T>
          {past.map((e, i) => <T key={'p' + i} v="small">{e.toLabel} · {date(e)}</T>)}
        </>
      )}
      {r.cycle && <T v="small">{t('The records loop back on themselves, so bateekh stopped following them.')}</T>}
      {r.truncated && <T v="small">{t('There are more levels above this. bateekh shows the first few.')}</T>}
      <T v="small">{t('Checked {d}. Wikidata, CC0.', { d: new Date(r.fetchedAt).toLocaleDateString() })}</T>
      <Btn label={t('Not the right company?')} kind="secondary" onPress={onOther} />
    </Card>
  );
}
