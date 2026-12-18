import { gate } from '../gate';
import { activity } from '../activity';
// Explore: search what's on this phone (saved products, loaded boycott lists, the ingredient
// dictionary), plus an explicit online search of Open Food Facts. Real results only: no
// "trending" or suggested feed.
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Linking, Pressable, ScrollView, Share, StyleSheet, View } from 'react-native';
import { entriesFor, isDismissed, REASON_LABELS, setDismissed } from '../boycott';
import { Icon } from '../components/Icon';
import { searchTech, TECH } from '../tech';
import { Slice } from '../components/Pal';
import { Btn, Card, Field, Header, Pill, Row, Screen, T } from '../components/ui';
import { niceError } from '../errors';
import { CONCERN_TEXT, entryById, entryName, type DictMatch } from '../ingredients/dictionary';
import { getLang, t } from '../i18n';
import { marketName } from '../markets';
import type { Nav } from '../nav';
import { scanBarcode } from '../scan';
import { clearRecentQueries, recentQueries, rememberQuery, searchLocal, searchOnline, type OnlineHit, type SearchResults } from '../search';
import { useStore } from '../store';
import { normKey, normWords } from '../text/normalize';
import { colors } from '../theme';

type Filter = 'all' | 'products' | 'brands' | 'ingredients';
const FILTERS: { id: Filter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'products', label: 'Products' },
  { id: 'brands', label: 'Brands' },
  { id: 'ingredients', label: 'Ingredients & E-numbers' },
];

/** "E471 · mono- and diglycerides", or just one of them when they're the same. */
function ingredientTitle(m: DictMatch) {
  const name = entryName(m.entry, getLang());
  return m.entry.e && m.entry.e.toUpperCase() !== name.toUpperCase() ? `${m.entry.e} · ${name}` : name;
}

const safeOpen = (u: string | null | undefined) => u && /^https:\/\//.test(u) && Linking.openURL(u);

export function ExploreScreen({ nav, q: initial }: { nav: Nav; q?: string }) {
  const st = useStore();
  const [q, setQ] = useState(initial ?? '');
  // Daily challenge: a real search counts once the person has paused typing.
  useEffect(() => {
    if (q.trim().length < 3) return;
    const id = setTimeout(() => activity('explore1'), 1200);
    return () => clearTimeout(id);
  }, [q]);
  const [filter, setFilter] = useState<Filter>('all');
  const [res, setRes] = useState<SearchResults | null>(null);
  const [recent, setRecent] = useState<string[]>([]);
  const [online, setOnline] = useState<OnlineHit[] | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const ctl = useRef<AbortController | null>(null);

  useEffect(() => {
    recentQueries().then(setRecent);
  }, []);
  useEffect(() => {
    if (initial) setQ(initial);
  }, [initial]);
  // Local search as you type: it's all on the phone, so it's instant and private.
  useEffect(() => {
    let live = true;
    setOnline(null);
    setMsg(null);
    const id = setTimeout(() => searchLocal(q, { db: st.db, history: st.history }).then((r) => live && setRes(r)), 120);
    return () => {
      live = false;
      clearTimeout(id);
    };
  }, [q, st.db, st.history.length]);
  useEffect(() => () => ctl.current?.abort(), []);

  const show = (f: Filter) => filter === 'all' || filter === f;
  // Tech companies have no barcodes: they come from the bundled tech list, matched by name.
  const techHits = useMemo(() => (q.trim().length >= 2 ? searchTech(q) : []), [q]);
  const total = res ? res.products.length + res.brands.length + res.ingredients.length + techHits.length : 0;

  async function goOnline() {
    ctl.current?.abort();
    const c = (ctl.current = new AbortController());
    setBusy('online');
    setMsg(null);
    setRecent(await rememberQuery(q));
    try {
      const hits = await searchOnline(q, { signal: c.signal, country: st.market ?? undefined });
      setOnline(hits);
      if (!hits.length) setMsg(t('Open Food Facts has nothing for "{x}".', { x: q.trim() }));
    } catch (e) {
      if (!c.signal.aborted) setMsg(niceError(e));
    } finally {
      if (ctl.current === c) setBusy(null);
    }
  }

  async function openBarcode(code: string) {
    if (!gate(nav, 'scan-limit', st.canScan)) return;
    setBusy(code);
    setMsg(null);
    try {
      const r = await scanBarcode(code);
      st.addScan(r);
      nav.go({ name: 'result', id: r.id });
    } catch (e) {
      setMsg(niceError(e));
    } finally {
      setBusy(null);
    }
  }

  const remember = () => rememberQuery(q).then(setRecent);

  return (
    <View style={{ flex: 1 }}>
      <View style={st_.top}>
        <T v="h1" accessibilityRole="header">{t('Explore')}</T>
        <Field
          value={q}
          onChangeText={setQ}
          placeholder={t('Product, brand, ingredient or E-number')}
          returnKeyType="search"
          onSubmitEditing={remember}
          accessibilityLabel={t('Search')}
          autoCorrect={false}
        />
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {FILTERS.map((f) => (
            <Chip key={f.id} label={t(f.label)} on={filter === f.id} onPress={() => setFilter(f.id)} />
          ))}
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
          {!st.network ? (
            <Pill label={'⦸ ' + t('Offline: searching this phone only')} />
          ) : (
            <Pressable accessibilityRole="button" onPress={() => nav.go({ name: 'market' })} style={st_.link}>
              <Pill label={t('Market: {x}', { x: marketName(st.market) ?? t('All markets') }) + ' ▾'} shadow={false} />
            </Pressable>
          )}
        </View>
      </View>
      <Screen style={{ paddingTop: 8 }}>
        {q.trim().length < 2 ? (
          <>
            {recent.length > 0 && (
              <View style={{ gap: 8 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                  <T v="label">{t('Recent searches')}</T>
                  <Pressable accessibilityRole="button" onPress={() => clearRecentQueries().then(() => setRecent([]))} style={st_.link}>
                    <T v="small" style={{ textDecorationLine: 'underline' }}>{t('Clear')}</T>
                  </Pressable>
                </View>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                  {recent.map((r) => <Chip key={r} label={r} onPress={() => setQ(r)} />)}
                </View>
              </View>
            )}
            {st.followed.length > 0 && (
              <View style={{ gap: 8 }}>
                <T v="label">{t('Brands you follow')}</T>
                <Card style={{ padding: 0, gap: 0 }}>
                  {st.followed.map((b) => <Row key={b} icon="star" title={b} onPress={() => nav.go({ name: 'brand', brand: b })} />)}
                </Card>
              </View>
            )}
            <Pressable accessibilityRole="button" onPress={() => nav.go({ name: 'guide' })}>
              <Card tint={colors.greenBg} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <Icon name="book" size={26} color={colors.ink} />
                <View style={{ flex: 1 }}>
                  <T v="bodyBold">{t('Ingredient guide')}</T>
                  <T v="small">{t('Every E-number and ingredient bateekh knows, A to Z. Works offline.')}</T>
                </View>
                <Icon name="chevron" size={18} color={colors.muted} />
              </Card>
            </Pressable>
            <Pressable accessibilityRole="button" onPress={() => nav.go({ name: 'tech' })}>
              <Card tint={colors.haramBg} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <Icon name="bolt" size={26} color={colors.ink} />
                <View style={{ flex: 1 }}>
                  <T v="bodyBold">{t('Tech & apps')}</T>
                  <T v="small">{t('{n} tech companies on a boycott list, with apps to switch to.', { n: TECH.length })}</T>
                </View>
                <Icon name="chevron" size={18} color={colors.muted} />
              </Card>
            </Pressable>
            <Card tint={colors.soft}>
              <T v="bodyBold">{t('Search everything on this phone')}</T>
              <T v="small">{t('Your saved products, the boycott lists you have, and ingredient notes. Type at least two letters. To find a product you haven’t scanned, search Open Food Facts from the results.')}</T>
            </Card>
          </>
        ) : (
          <>
            {res && total === 0 && (
              <Card>
                <T v="bodyBold">{t('Nothing on this phone matches "{x}".', { x: q.trim() })}</T>
                <T v="small">{t('Check the spelling, try fewer words, or search Open Food Facts.')}</T>
              </Card>
            )}
            {res && show('products') && res.products.length > 0 && (
              <Section title={t('Saved products')}>
                {res.products.map((p) => (
                  <Row
                    key={p.key}
                    icon="box"
                    title={p.name}
                    detail={p.brand ?? undefined}
                    onPress={() => {
                      remember();
                      if (p.scanId) nav.go({ name: 'result', id: p.scanId });
                      else if (p.barcode) openBarcode(p.barcode);
                    }}
                  />
                ))}
              </Section>
            )}
            {res && show('brands') && res.brands.length > 0 && (
              <Section title={t('Brands')}>
                {res.brands.map((b) => (
                  <Row
                    key={b.name}
                    icon={b.listed.length ? 'flag' : 'search'}
                    title={b.name}
                    detail={b.listed.length ? t('On {n} list(s)', { n: new Set(b.listed.map((x) => x.list.id)).size }) : b.saved ? t('{n} saved', { n: b.saved }) : undefined}
                    onPress={() => {
                      remember();
                      nav.go({ name: 'brand', brand: b.name });
                    }}
                  />
                ))}
              </Section>
            )}
            {res && show('brands') && techHits.length > 0 && (
              <Section title={t('Tech & apps')}>
                {techHits.slice(0, 5).map((c) => (
                  <Row key={c.n} icon="flag" title={c.n} detail={t('Tech list')} onPress={() => { remember(); nav.go({ name: 'techCompany', company: c.n }); }} />
                ))}
                {techHits.length > 5 && <Row icon="search" title={t('See all {n}', { n: techHits.length })} onPress={() => nav.go({ name: 'tech', query: q.trim() })} />}
              </Section>
            )}
            {res && show('ingredients') && res.ingredients.length > 0 && (
              <Section title={t('Ingredients & E-numbers')}>
                {res.ingredients.map((m) => (
                  <Row
                    key={m.entry.id}
                    icon="list"
                    title={ingredientTitle(m)}
                    detail={t(CONCERN_TEXT[m.entry.concern].title)}
                    onPress={() => {
                      remember();
                      nav.go({ name: 'ingredient', key: m.entry.id });
                    }}
                  />
                ))}
              </Section>
            )}
            {(filter === 'ingredients' || total === 0) && /[a-z\u0600-\u06ff]{3,}/i.test(q) && res && res.ingredients.length === 0 && (
              <Pressable accessibilityRole="button" onPress={() => nav.go({ name: 'ingredient', key: 'q:' + q.trim() })} style={st_.link}>
                <T v="small" style={{ textDecorationLine: 'underline' }}>{t('See saved products containing "{x}"', { x: q.trim() })}</T>
              </Pressable>
            )}

            {show('products') && (
              <Card tint={colors.soft}>
                <T v="bodyBold">{t('Search Open Food Facts')}</T>
                <T v="small">{st.network ? t('Sends "{x}" to Open Food Facts. Only when you tap.', { x: q.trim() }) : t('Online lookups are off. You can turn them on in Settings.')}</T>
                <Btn small kind="secondary" icon="search" label={t('Search online')} busy={busy === 'online'} disabled={!st.network} onPress={goOnline} />
                {busy === 'online' && <Btn small kind="secondary" label={t('Stop')} onPress={() => ctl.current?.abort()} />}
              </Card>
            )}
            {msg && <T v="bodyBold" style={{ color: colors.haramText }}>{msg}</T>}
            {online && online.length > 0 && (
              <Section title={t('From Open Food Facts')}>
                {online.map((h) => (
                  <Row key={h.barcode} icon="scan" title={h.name} detail={[h.brand, h.quantity].filter(Boolean).join(' · ') || h.barcode} onPress={() => openBarcode(h.barcode)} right={busy === h.barcode ? <T v="small">…</T> : undefined} />
                ))}
              </Section>
            )}
          </>
        )}
      </Screen>
    </View>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={{ gap: 8 }}>
      <T v="label">{title}</T>
      <Card style={{ padding: 0, gap: 0, overflow: 'hidden' }}>{children}</Card>
    </View>
  );
}

export function Chip({ label, on, onPress }: { label: string; on?: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected: !!on }} onPress={onPress} style={[st_.chip, on && { backgroundColor: colors.ink }]}>
      <T v="bodyBold" style={{ fontSize: 14, color: on ? colors.cream : colors.ink }} numberOfLines={1}>
        {on ? '✓ ' : ''}
        {label}
      </T>
    </Pressable>
  );
}

// ---------- brand ----------

export function BrandScreen({ nav, brand }: { nav: Nav; brand: string }) {
  const st = useStore();
  const [, bump] = useState(0);
  const hits = entriesFor(brand);
  const k = normKey(brand);
  const saved = st.history.filter((h) => (h.brands?.length ? h.brands : [h.brand]).some((b) => b && normKey(b) === k));
  const following = st.followed.some((b) => normKey(b) === k);
  const owners = [...new Set(hits.map((h) => h.entry.o).filter(Boolean) as string[])];
  // Other entries on the same list that the list says share an owner.
  const linked = useMemo(() => {
    const out = new Set<string>();
    for (const o of owners) for (const x of entriesFor(o)) if (normKey(x.entry.n) !== k) out.add(x.entry.n);
    return [...out].slice(0, 12);
  }, [brand]);

  async function reportWrong(h: (typeof hits)[number]) {
    const text = [
      t('Possible wrong match in {x}', { x: t(h.list.name) }),
      t('Entry: {x}', { x: h.entry.n }),
      h.entry.u ? h.entry.u : '',
      t('The product brand I saw was "{x}" and I think it is a different company.', { x: brand }),
    ].filter(Boolean).join('\n');
    await Share.share({ message: text }).catch(() => {});
  }

  return (
    <View style={{ flex: 1 }}>
      <Header title={brand} onBack={nav.back} />
      <Screen>
        <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
          <Btn small kind={following ? 'green' : 'secondary'} icon="star" label={following ? t('Following') : t('Follow')} onPress={() => st.toggleFollow(brand)} />
          <Btn small kind="secondary" icon="search" label={t('Who owns this?')} onPress={() => nav.go({ name: 'owner', query: brand })} />
        </View>

        <T v="label">{t('Boycott lists')}</T>
        {hits.length === 0 ? (
          <Card>
            <T>{t('Not on any list loaded on this phone.')}</T>
            <T v="small">{t('Not being listed is not an endorsement. Lists only cover the companies their authors have researched.')}</T>
          </Card>
        ) : (
          hits.map((h, i) => {
            const off = isDismissed(h.list.id, h.entry.n);
            return (
              <Card key={i}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  {!off && <Slice size={24} />}
                  <Pill label={off ? t('Marked as a different company') : '✕ ' + t('Listed')} bg={off ? colors.soft : colors.haramBg} fg={off ? colors.ink : colors.haramText} />
                </View>
                <T v="bodyBold">{t(h.list.name)}</T>
                <T v="small">{t('Copy from {d}', { d: h.list.date ? new Date(h.list.date).toLocaleDateString() : t('date unknown') })}</T>
                {h.entry.o ? <T>{t('Owner, as the list states it: {x}', { x: h.entry.o })}</T> : null}
                {h.entry.r.length > 0 && (
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                    {h.entry.r.map((r) => <Pill key={r} label={t(REASON_LABELS[r] ?? r.replace(/_/g, ' '))} shadow={false} />)}
                  </View>
                )}
                {h.entry.d ? <T>{h.entry.d}</T> : null}
                {h.entry.u ? (
                  <Pressable accessibilityRole="link" onPress={() => safeOpen(h.entry.u)} style={st_.link}>
                    <T v="bodyBold" style={{ textDecorationLine: 'underline' }}>{t('Read the list’s evidence')}</T>
                  </Pressable>
                ) : null}
                {h.entry.a.length > 0 && <T v="small">{t('The list suggests: {x}. bateekh has not checked these products.', { x: h.entry.a.slice(0, 8).join(', ') })}</T>}
                <T v="small">{t('Matched because the name is exactly "{x}".', { x: h.entry.n })}</T>
                <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
                  <Btn
                    small
                    kind="secondary"
                    label={off ? t('Undo: it is the same company') : t('Different company?')}
                    onPress={async () => {
                      await setDismissed(h.list.id, h.entry.n, !off);
                      bump((x) => x + 1);
                    }}
                  />
                  {h.list.kind !== 'personal' && <Btn small kind="secondary" icon="flag" label={t('Report to the list')} onPress={() => reportWrong(h)} />}
                </View>
                {off && <T v="small">{t('On this phone only, results won’t show this listing for "{x}". The list itself is unchanged.', { x: h.entry.n })}</T>}
              </Card>
            );
          })
        )}

        {linked.length > 0 && (
          <>
            <T v="label">{t('Same owner, according to the list')}</T>
            <Card style={{ padding: 0, gap: 0 }}>
              {linked.map((b) => <Row key={b} title={b} onPress={() => nav.go({ name: 'brand', brand: b })} />)}
            </Card>
          </>
        )}

        <T v="label">{t('Your saved products')}</T>
        {saved.length === 0 ? (
          <T v="small">{t('None yet.')}</T>
        ) : (
          <Card style={{ padding: 0, gap: 0 }}>
            {saved.slice(0, 20).map((h) => <Row key={h.id} icon="box" title={h.name} onPress={() => nav.go({ name: 'result', id: h.id })} />)}
          </Card>
        )}
      </Screen>
    </View>
  );
}

// ---------- ingredient ----------

export function IngredientScreen({ nav, k }: { nav: Nav; k: string }) {
  const st = useStore();
  const m: DictMatch | null = k.startsWith('q:') ? null : entryById(k);
  const typed = k.startsWith('q:') ? k.slice(2) : null;
  const title = m ? ingredientTitle(m) : typed ?? '';
  const names = m ? [...new Set(Object.values(m.entry.names).flat())] : typed ? [typed] : [];
  const keys = new Set(names.map((n) => normWords(n)).filter((x) => x.length >= 3));
  if (m?.entry.e) keys.add(normWords(m.entry.e));
  const containing = st.history.filter((h) => {
    // Whole-word match on the normalised label text, so "gelatin" doesn't match "gelatinous".
    const text = ' ' + normWords(h.list?.originalText ?? (h.ingredients ?? []).map((i) => i.name).join(' ')) + ' ';
    return [...keys].some((x) => text.includes(' ' + x + ' '));
  });
  const c = m ? CONCERN_TEXT[m.entry.concern] : null;
  const avoiding = st.avoidIngredients.some((a) => keys.has(normWords(a)));

  return (
    <View style={{ flex: 1 }}>
      <Header title={title} onBack={nav.back} />
      <Screen>
        {m && c ? (
          <Card>
            <Pill label={'? ' + t(c.title)} bg={colors.doubtBg} fg={colors.doubtText} />
            <T>{t(c.explain)}</T>
            <T v="label">{t('What to ask the maker')}</T>
            {c.ask.map((q) => <T key={q}>• {t(q, { x: entryName(m.entry, getLang()) })}</T>)}
            <T v="small">{t('Source: {x} (not yet reviewed by bateekh).', { x: m.dictionary.name })}</T>
            <Pressable accessibilityRole="link" onPress={() => safeOpen(m.entry.source)} style={st_.link}>
              <T v="small" style={{ textDecorationLine: 'underline' }}>{t('See the source entry')}</T>
            </Pressable>
          </Card>
        ) : (
          <Card>
            <T>{t('There’s no note for this ingredient in the dictionary on this phone.')}</T>
            <T v="small">{t('That doesn’t mean it’s fine. It means bateekh has nothing to show you about where it comes from.')}</T>
          </Card>
        )}
        {names.length > 1 && (
          <>
            <T v="label">{t('Also written as')}</T>
            <T selectable>{names.slice(0, 30).join(' · ')}</T>
          </>
        )}
        <Btn
          small
          kind={avoiding ? 'green' : 'secondary'}
          icon="list"
          label={avoiding ? t('On your avoid list') : t('Add to my avoid list')}
          onPress={() => {
            const name = m ? m.entry.e ?? entryName(m.entry) : typed!;
            st.setAvoidIngredients(avoiding ? st.avoidIngredients.filter((a) => !keys.has(normWords(a))) : [...st.avoidIngredients, name]);
          }}
        />
        <T v="label">{t('Saved products that list it')}</T>
        {containing.length === 0 ? (
          <T v="small">{t('None of your saved products list it.')}</T>
        ) : (
          <Card style={{ padding: 0, gap: 0 }}>
            {containing.slice(0, 30).map((h) => <Row key={h.id} icon="box" title={h.name} detail={h.brand ?? undefined} onPress={() => nav.go({ name: 'result', id: h.id })} />)}
          </Card>
        )}
      </Screen>
    </View>
  );
}

const st_ = StyleSheet.create({
  top: { paddingHorizontal: 16, paddingTop: 12, gap: 12 },
  chip: { minHeight: 44, paddingHorizontal: 14, borderRadius: 22, borderWidth: 2, borderColor: colors.line, backgroundColor: colors.card, justifyContent: 'center' },
  link: { minHeight: 44, justifyContent: 'center' },
});
