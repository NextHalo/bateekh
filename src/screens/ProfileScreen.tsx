import AsyncStorage from '@react-native-async-storage/async-storage';
import { APPEARANCE_KEY, type Appearance } from '../theme';
import * as WebBrowser from 'expo-web-browser';
import { PRIVACY_URL, SUPPORT_URL } from '../config';
import * as Game from '../catch/board';
import { forgetDash } from '../dash';
import { WIDGET_ON } from '../widget';
import { remindersSupported } from '../reminders';
import { forgetInsights } from '../api/insights';
import { unsubscribe } from '../api/updates';
import { CommunityPutBack } from '../components/CommunityPutBack';
import { Icon } from '../components/Icon';
// Profile: everything about you and this phone. Preferences, household, your data, sources and
// your pal. Nothing here needs an account.
import React, { useEffect, useState } from 'react';
import { Alert, Linking, Platform, Pressable, Share, View } from 'react-native';
import { deleteMyAccount } from '../api/backend';
import { useAuth } from '../auth';
import { listsInfo } from '../boycott';
import { Pal } from '../components/Pal';
import { Btn, Card, chunky, Field, Header, Pill, PlusMark, Row, s as ui, Screen, T, Switch } from '../components/ui';
import { CHARITY_NAME, DONATION_PERCENT } from '../config';
import { deleteHouseholdProfile, exportData, householdProfiles, saveHouseholdProfile, type HouseholdProfile } from '../db/repo';
import { niceError } from '../errors';
import { FLAGS } from '../flags';
import { BADGES, charById, xpFor } from '../game';
import { dictionaryInfo } from '../ingredients/dictionary';
import { LANGS, t } from '../i18n';
import { MARKETS, marketName } from '../markets';
import { formatMoney } from '../money';
import type { Nav } from '../nav';
import { useStore } from '../store';
import { normWords } from '../text/normalize';
import { colors } from '../theme';
import { Chip } from './ExploreScreen';
import { gate } from '../gate';
import { can, limits } from '../entitlements';

const Divider = () => <View style={ui.divider} />;
export const DIETARY = ['Vegetarian', 'Vegan', 'No alcohol', 'No pork-derived ingredients', 'No insect-derived colours'];

export function ProfileScreen({ nav }: { nav: Nav }) {
  const st = useStore();
  const auth = useAuth();
  const ch = charById(st.char);

  function confirmDeleteAccount() {
    Alert.alert(t('Delete your account?'), t('This permanently deletes your login, saved scans, put-backs and reports on our server. It cannot be undone.'), [
      { text: t('Cancel'), style: 'cancel' },
      {
        text: t('Delete'),
        style: 'destructive',
        onPress: async () => {
          try {
            await deleteMyAccount();
            st.resetLocal();
            Alert.alert(t('Account deleted'));
          } catch (e: any) {
            Alert.alert(t('Could not delete'), niceError(e));
          }
        },
      },
    ]);
  }

  return (
    <Screen>
      <T v="h1" accessibilityRole="header">{t('Profile')}</T>

      <Pressable accessibilityRole="button" onPress={() => nav.go({ name: 'paywall' })} style={({ pressed }) => [ui.plusCard, chunky(), pressed && { transform: [{ translateY: 2 }] }]}>
        <Pal size={58} mood="excited" char="melon" worn="crown" label={t('bateekh wearing a crown')} />
        <View style={{ flex: 1, gap: 4 }}>
          <PlusMark size={20} />
          <T v="small">{st.sub ? t('bateekh+ is active. Tap to manage.') : st.hasPlus ? t('bateekh+ is active (demo). Tap to manage.') : t('Unlimited scans, Travel mode, receipts, Qamar and more.')}</T>
        </View>
        {!st.hasPlus && <View style={ui.plusCta}><T v="bodyBold" style={{ color: colors.cream }}>{t('Get it')}</T></View>}
      </Pressable>

      <Pressable accessibilityRole="button" accessibilityLabel={t('{name}, open your pal', { name: ch.name })} onPress={() => nav.go({ name: 'pal' })}>
        {/* Looks like something to open: tinted card, level bar and a clear "Open" button. */}
        <Card tint={colors.greenBg} style={{ gap: 10 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <Pal size={64} mood="happy" char={st.char} worn={st.worn} extra={st.extra} evolved={st.evolved} label={ch.name} />
            <View style={{ flex: 1, gap: 4 }}>
              <T v="label">{t('Your pal')}</T>
              <T v="h3">{ch.name}</T>
              <T v="small">{t('Level {n}', { n: st.level })} · {t('{a} of {b} badges', { a: st.badges.filter((b) => BADGES.some((x) => x.id === b)).length, b: BADGES.length })}</T>
              <View style={{ height: 8, borderRadius: 99, backgroundColor: colors.paper, borderWidth: 1.5, borderColor: colors.line, overflow: 'hidden' }}>
                <View style={{ height: '100%', width: `${Math.round(Math.min(1, Math.max(0, (st.xp - xpFor(st.level)) / Math.max(1, xpFor(st.level + 1) - xpFor(st.level)))) * 100)}%`, backgroundColor: colors.green }} />
              </View>
            </View>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: colors.ink, borderRadius: 99, paddingHorizontal: 16, minHeight: 44 }}>
            <T v="bodyBold" style={{ color: colors.cream }}>{t('Dress up, unlock pals & badges')}</T>
            <Icon name="chevron" size={18} color={colors.cream} />
          </View>
        </Card>
      </Pressable>

      <T v="label">{t('Shopping')}</T>
      <Card style={{ padding: 0, gap: 0 }}>
        <Row icon="map" title={t('Market')} detail={marketName(st.market) ?? t('All markets')} onPress={() => nav.go({ name: 'market' })} />
        <Divider />
        <Row icon="type" title={t('Language')} detail={st.lang ? LANGS.find((l) => l.code === st.lang)?.name : t('{x} (your phone)', { x: LANGS.find((l) => l.code === st.language)?.name ?? 'English' })} onPress={() => nav.go({ name: 'language' })} />
        <Divider />
        <Row icon="settings" title={t('Currency')} detail={st.cur ? st.cur : t('{c} (your region)', { c: st.currency })} onPress={() => nav.go({ name: 'currency' })} />
        <Divider />
        <Row icon="shield" title={t('Halal settings')} detail={halalSummary(st.strictness)} onPress={() => nav.go({ name: 'halalSettings' })} />
        <Divider />
        <Row icon="list" title={t('Avoid lists')} detail={st.avoidIngredients.length ? t('{n} ingredients', { n: st.avoidIngredients.length }) : undefined} onPress={() => nav.go({ name: 'avoid' })} />
        <Divider />
        <Row icon="users" title={t('Household')} detail={st.householdCheck ? t('Checking for everyone') : undefined} onPress={() => nav.go({ name: 'household' })} />
        <Divider />
        <Row icon="inbox" title={t('Watched products')} detail={st.unread ? t('{n} new changes', { n: st.unread }) : undefined} onPress={() => nav.go({ name: 'inbox' })} />
        <Divider />
        <Row icon="map" title={t('Travel mode')} detail={st.travel ? marketName(st.travel.dest) ?? undefined : undefined} right={!can('travel-packs') ? <PlusBadge /> : undefined} onPress={() => nav.go({ name: 'travel' })} />
        <Divider />
        <Row icon="list" title={t('Receipts')} right={!can('receipts') ? <PlusBadge /> : undefined} onPress={() => nav.go({ name: 'receipts' })} />
        <Divider />
        <Row icon="edit" title={t('My suggestions')} onPress={() => nav.go({ name: 'drafts' })} />
      </Card>

      <T v="label">{t('Your preferences')}</T>
      <Card>
        <T v="small">{t('These are your choices. bateekh shows them with results; it doesn’t rule on them. To have an ingredient flagged, add it to your avoid list.')}</T>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {DIETARY.map((d) => (
            <Chip key={d} label={t(d)} on={st.dietary.includes(d)} onPress={() => st.setDietary(st.dietary.includes(d) ? st.dietary.filter((x) => x !== d) : [...st.dietary, d])} />
          ))}
        </View>
      </Card>
      <Card style={{ padding: 0, gap: 0 }}>
        <Row
          icon="shield"
          title={t('Prefer products with a halal label when suggesting swaps')}
          toggle={{ value: st.preferCertified, onChange: st.setPreferCertified }}
        />
      </Card>
      <Card tint={colors.doubtBg}>
        <T v="bodyBold">{t('Allergies: always read the pack')}</T>
        <T v="small">{t('Product databases can be out of date or wrong. For allergies and intolerances, the packaging in your hand is what counts.')}</T>
      </Card>

      {remindersSupported() && (
        <>
          <T v="label">{t('Reminders')}</T>
          <Card style={{ padding: 0, gap: 0 }}>
            <Row
              icon="bell"
              title={t('Streak and challenge reminders')}
              toggle={{
                value: st.reminders,
                onChange: async (on) => {
                  if (!(await st.setReminders(on))) st.say(t('Notifications are off for bateekh. You can turn them on in your phone’s Settings.'));
                },
              }}
            />
          </Card>
          <T v="small">{t('Up to two a day: in the morning when new challenges are ready, and in the evening if your streak is about to end. Set on this phone; nothing is sent to us.')}</T>
        </>
      )}

      <T v="label">{t('Appearance')}</T>
      <AppearancePicker />

      <T v="label">{t('Accessibility')}</T>
      <Card style={{ padding: 0, gap: 0 }}>
        <Row icon="bolt" title={t('Vibrate when a scan is read')} toggle={{ value: st.haptics, onChange: st.setHaptics }} />
      </Card>
      <T v="small">{t('Text size, bold text and reduced motion follow your phone’s settings.')}</T>

      <T v="label">{t('Stay in touch')}</T>
      <Card style={{ padding: 0, gap: 0 }}>
        <Row icon="heart" title={t('Words from your pal')} detail={WIDGET_ON ? t('Widget, kept words and rain reminders') : undefined} onPress={() => nav.go({ name: 'words' })} />
        <Divider />
        <Row icon="mail" title={t('Get updates from bateekh')} detail={st.updates ? st.updates.email : t('News and offers by email')} onPress={() => nav.go({ name: 'updates' })} />
      </Card>

      <T v="label">{t('Privacy and data')}</T>
      <Card style={{ padding: 0, gap: 0 }}>
        <Row icon="offline" title={t('Use the internet for lookups')} toggle={{ value: st.network, onChange: st.setNetwork }} />
        <Divider />
        <Row
          icon="stack"
          title={t('Share anonymous scan data')}
          toggle={{
            value: st.shareScans,
            onChange: (on: boolean) => {
              st.setShareScans(on);
              // Turning it off also removes what this phone already sent.
              if (!on) void forgetInsights();
            },
          }}
        />
        <Divider />
        <Row icon="box" title={t('Your data')} detail={t('Export or delete')} onPress={() => nav.go({ name: 'data' })} />
        <Divider />
        <Row icon="search" title={t('Sources and credits')} onPress={() => nav.go({ name: 'sources' })} />
        <Divider />
        <Row icon="shield" title={t('Privacy policy')} onPress={() => WebBrowser.openBrowserAsync(PRIVACY_URL).catch(() => st.say(t('Couldn’t open the page. It’s at {x}', { x: PRIVACY_URL })))} />
        <Divider />
        <Row icon="chat" title={t('Help and support')} onPress={() => WebBrowser.openBrowserAsync(SUPPORT_URL).catch(() => st.say(t('Couldn’t open the page. It’s at {x}', { x: SUPPORT_URL })))} />
      </Card>
      <T v="small">{t('Your scans, lists and pal are stored on this phone. Anonymous scan data tells bateekh which products were scanned and their results, with no name or email, to improve the app. Turning it off removes what this phone sent. When lookups are off, nothing leaves your phone.')}</T>

      <T v="label">{t('Impact')}</T>
      <CommunityPutBack />
      <Card>
        {st.keptTotal > 0 ? (
          <T v="bodyBold">{t('Estimated value put back: {x}', { x: formatMoney(st.keptTotal, st.currency) })}</T>
        ) : (
          <T v="bodyBold">{t('When you put a boycotted product back, tap “I put it back” to see the total here.')}</T>
        )}
        <T v="small">{t('From the prices you confirmed when putting products back. An estimate, not money saved.')}</T>
        <T v="small">{t('Price differences from swaps aren’t tracked yet.')}</T>
      </Card>
      <Card tint={colors.redCard}>
        <T v="h3">{t('{p}% to Palestine', { p: DONATION_PERCENT })}</T>
        <T>{CHARITY_NAME ? t("{p}% of bateekh's profits are donated to Palestine through {c}. We'll share each donation here.", { p: DONATION_PERCENT, c: CHARITY_NAME }) : t("{p}% of bateekh's profits are donated to Palestine. We'll share each donation here.", { p: DONATION_PERCENT })}</T>
        <T v="small" style={{ color: colors.ink }}>{t('No donations have been reported in the app yet.')}</T>
      </Card>

      {FLAGS.legacyCloud && (
        <>
          <T v="label">{t('Account')}</T>
          <Card style={{ padding: 0, gap: 0 }}>
            {auth.session ? (
              <>
                <Row icon="mail" title={t('Signed in')} detail={auth.email ?? 'Apple ID'} />
                <Divider />
                <Row icon="close" title={t('Sign out')} onPress={() => auth.signOut()} />
                <Divider />
                <Row icon="users" title={t('Family circle')} detail={t('Up to 6 people')} onPress={() => nav.go({ name: 'family' })} />
                <Divider />
                <Row icon="history" title={t('My reports')} onPress={() => nav.go({ name: 'myreports' })} />
                {auth.admin && (<><Divider /><Row icon="shield" title={t('Review reports (admin)')} onPress={() => nav.go({ name: 'admin' })} /></>)}
                <Divider />
                <Row icon="trash" title={t('Delete my account')} danger onPress={confirmDeleteAccount} />
              </>
            ) : (
              <Row icon="mail" title={t('Sign in or create account')} onPress={() => nav.go({ name: 'signin' })} />
            )}
            <Divider />
            <Row icon="flag" title={t('Report a product')} onPress={() => nav.go({ name: 'report' })} />
          </Card>
        </>
      )}
      <T v="small" style={{ textAlign: 'center' }}>bateekh 2.0 (local)</T>
    </Screen>
  );
}

export function MarketScreen({ nav }: { nav: Nav }) {
  const st = useStore();
  return (
    <View style={{ flex: 1 }}>
      <Header title={t('Market')} onBack={nav.back} />
      <Screen>
        <T v="small">{t('Used to narrow online product searches. Results still show where each product is sold.')}</T>
        <Card style={{ padding: 0, gap: 0 }}>
          <Row title={t('All markets')} detail={st.market == null ? '✓' : ''} onPress={() => (st.setMarket(null), nav.back())} />
          {MARKETS.map((m) => (
            <React.Fragment key={m.tag}>
              <Divider />
              <Row title={t(m.name)} detail={st.market === m.tag ? '✓' : ''} onPress={() => (st.setMarket(m.tag), nav.back())} />
            </React.Fragment>
          ))}
        </Card>
      </Screen>
    </View>
  );
}

export function SourcesScreen({ nav }: { nav: Nav }) {
  const d = dictionaryInfo();
  const ls = listsInfo();
  const link = (label: string, url: string) => (
    <Pressable accessibilityRole="link" onPress={() => { if (/^https:\/\//.test(url)) Linking.openURL(url); }} style={{ minHeight: 44, justifyContent: 'center' }}>
      <T v="bodyBold" style={{ textDecorationLine: 'underline' }}>{label}</T>
    </Pressable>
  );
  return (
    <View style={{ flex: 1 }}>
      <Header title={t('Sources and credits')} onBack={nav.back} />
      <Screen>
        <T>{t('bateekh shows what each source says, with its date. It does not make religious rulings.')}</T>
        <Card>
          <T v="h3">{t('Products')}</T>
          <T>{t('Open Food Facts, Open Beauty Facts and Open Products Facts. Data by their contributors, under the Open Database Licence (ODbL).')}</T>
          {link('openfoodfacts.org', 'https://world.openfoodfacts.org')}
        </Card>
        <Card>
          <T v="h3">{t('Ingredient notes')}</T>
          <T>{d.available ? t('{x}: {n} entries. Not yet reviewed by bateekh.', { x: d.dictionaries[0].name, n: d.dictionaries[0].entries }) : t('No dictionary in this build.')}</T>
          <T v="small">{d.dictionaries[0]?.licence}</T>
        </Card>
        <Card>
          <T v="h3">{t('Boycott lists')}</T>
          {ls.length === 0 && <T>{t('None loaded.')}</T>}
          {ls.map((l) => (
            <View key={l.id} style={{ gap: 2 }}>
              <T v="bodyBold">{t(l.name)}</T>
              <T v="small">{t('Copy from {d}', { d: l.date ? new Date(l.date).toLocaleDateString() : t('date unknown') })}</T>
              {l.url ? link(l.url.replace(/^https:\/\//, ''), l.url) : null}
            </View>
          ))}
          <T v="small">{t('The Tech for Palestine dataset is used with permission.')}</T>
        </Card>
        <Card>
          <T v="h3">{t('Prices and owners')}</T>
          <T>{t('Prices: Open Prices (Open Food Facts). Ownership: Wikidata (CC0), looked up only when you ask.')}</T>
        </Card>
        <Card>
          <T v="h3">{t('Offline')}</T>
          <T>{t('Ingredient notes and boycott lists are built into the app, so checking works without a connection. Products you have scanned are saved on this phone.')}</T>
        </Card>
        {FLAGS.halalLens && (
          <Card>
            <T v="h3">HalalLens</T>
            <T>{t('Ingredient classifications: HalalLens (third party).')}</T>
          </Card>
        )}
        <Card>
          <T v="h3">{t('Software')}</T>
          <T v="small">{t('Built with Expo and React Native (MIT), SQLite (public domain) and sql.js (MIT). Fonts: Fredoka, Nunito and Baloo Bhaijaan 2 (SIL Open Font Licence).')}</T>
        </Card>
      </Screen>
    </View>
  );
}

export function DataScreen({ nav }: { nav: Nav }) {
  const st = useStore();
  const [msg, setMsg] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);

  async function doExport() {
    setMsg(null);
    try {
      const db = st.db ? await exportData(st.db) : { format: 'bateekh-export', version: 1, scans: st.history };
      const settings = { language: st.lang, currency: st.cur, market: st.market, avoidIngredients: st.avoidIngredients, dietary: st.dietary, xp: st.xp, badges: st.badges, char: st.char };
      await Share.share({ message: JSON.stringify({ ...db, settings }, null, 1), title: 'bateekh-export.json' });
    } catch (e) {
      setMsg(niceError(e));
    }
  }
  async function doDelete() {
    // The leaderboard is the only thing kept off the phone: remove that too (best effort).
    let leftBoard = true;
    try {
      const g = await Game.loadLocal();
      if (g.player) {
        try {
          await Game.forget(g.player);
        } catch {
          leftBoard = false;
        }
      }
      await Game.clearLocal();
    } catch {}
    await forgetDash();
    // Also remove the email sign-up and this phone's anonymous scan data from bateekh's server.
    if (!(await unsubscribe())) leftBoard = false;
    if (!(await forgetInsights())) leftBoard = false;
    st.resetLocal();
    setConfirming(false);
    setMsg(leftBoard ? t('Everything bateekh stored on this phone has been deleted.') : t('Everything on this phone has been deleted. bateekh couldn’t reach the leaderboard to remove your name; email support@getbateekh.com and we’ll remove it.'));
  }
  return (
    <View style={{ flex: 1 }}>
      <Header title={t('Your data')} onBack={nav.back} />
      <Screen>
        <Card>
          <T v="h3">{t('What’s stored')}</T>
          <T>{t('{n} saved scans, your pantry, lists, watched products, avoid lists, settings and your pal’s progress. All on this phone.', { n: st.history.length })}</T>
        </Card>
        <Card>
          <T v="h3">{t('Export')}</T>
          <T v="small">{t('A JSON copy of everything above, sent through your phone’s share sheet. Keep it somewhere safe; it may include your notes.')}</T>
          <Btn icon="share" label={t('Export my data')} onPress={doExport} />
        </Card>
        <Card>
          <T v="h3">{t('Delete everything')}</T>
          <T v="small">{t('Removes all scans, pantry items, lists, receipts, imported lists, searches, settings and Bateekh Dash progress from this phone, and your name and scores from the game leaderboard if you joined it. Your pal starts again. This can’t be undone.')}</T>
          {confirming ? (
            <View style={{ gap: 8 }}>
              <T v="bodyBold" style={{ color: colors.haramText }}>{t('Are you sure? This can’t be undone.')}</T>
              <Btn kind="danger" icon="trash" label={t('Yes, delete everything')} onPress={doDelete} />
              <Btn kind="secondary" label={t('Cancel')} onPress={() => setConfirming(false)} />
            </View>
          ) : (
            <Btn kind="danger" icon="trash" label={t('Delete everything on this phone')} onPress={() => setConfirming(true)} />
          )}
        </Card>
        {msg && <T v="bodyBold">{msg}</T>}
      </Screen>
    </View>
  );
}

const terms = (s: string) => s.split(/[\n,،]/).map((x) => x.trim()).filter(Boolean);

export function HouseholdScreen({ nav }: { nav: Nav }) {
  const st = useStore();
  const [people, setPeople] = useState<HouseholdProfile[]>([]);
  const [edit, setEdit] = useState<{ id?: string; name: string; avoid: string; dietary: string[] } | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const load = async () => {
    if (!st.db) return;
    const p = await householdProfiles(st.db);
    setPeople(p);
    st.setHousehold(st.householdCheck, p.filter((x) => x.id !== 'guest').flatMap((x) => x.prefs.avoid ?? []));
  };
  useEffect(() => {
    load();
  }, [st.db]);

  if (!st.db) return <View style={{ flex: 1 }}><Header title={t('Household')} onBack={nav.back} /><Screen><T>{t('Household profiles need the on-phone database, which couldn’t open.')}</T></Screen></View>;

  // Combined view: every avoid term, with who it's for. Terms only some people avoid are the conflicts to watch.
  const everyone = [{ name: t('Me'), avoid: st.avoidIngredients, dietary: st.dietary }, ...people.filter((p) => p.id !== 'guest').map((p) => ({ name: p.name, avoid: p.prefs.avoid ?? [], dietary: p.prefs.dietary ?? [] }))];
  const byTerm = new Map<string, { term: string; who: string[] }>();
  for (const p of everyone) for (const a of p.avoid) {
    const k = normWords(a);
    const v = byTerm.get(k) ?? { term: a, who: [] };
    if (!v.who.includes(p.name)) v.who.push(p.name);
    byTerm.set(k, v);
  }
  const dietDiff = DIETARY.filter((d) => everyone.some((p) => p.dietary.includes(d)) && !everyone.every((p) => p.dietary.includes(d)));

  async function save() {
    if (!edit) return;
    try {
      await saveHouseholdProfile(st.db!, { id: edit.id, name: edit.name, prefs: { avoid: terms(edit.avoid), dietary: edit.dietary } });
      setEdit(null);
      setMsg(null);
      load();
    } catch {
      setMsg(t('Please add a name.'));
    }
  }

  return (
    <View style={{ flex: 1 }}>
      <Header title={t('Household')} onBack={nav.back} />
      <Screen>
        <T>{t('Add the people you shop for. Their preferences stay on this phone; nobody needs an account or an invite.')}</T>
        <Card style={{ padding: 0, gap: 0 }}>
          <Row icon="user" title={t('Me')} detail={st.avoidIngredients.length ? t('{n} ingredients', { n: st.avoidIngredients.length }) : undefined} onPress={() => nav.go({ name: 'avoid' })} />
          {people.filter((p) => p.id !== 'guest').map((p) => (
            <React.Fragment key={p.id}>
              <Divider />
              <Row icon="user" title={p.name} detail={(p.prefs.avoid ?? []).length ? t('{n} ingredients', { n: (p.prefs.avoid ?? []).length }) : undefined} onPress={() => setEdit({ id: p.id, name: p.name, avoid: (p.prefs.avoid ?? []).join('\n'), dietary: p.prefs.dietary ?? [] })} />
            </React.Fragment>
          ))}
        </Card>
        {!edit && <Btn small kind="secondary" icon="users" label={t('Add a person')} onPress={() => gate(nav, 'household-profiles', can('household-profiles') && people.length < limits().profiles) && setEdit({ name: '', avoid: '', dietary: [] })} />}
        {edit && (
          <Card>
            <Field label={t('Name')} value={edit.name} onChangeText={(v) => setEdit({ ...edit, name: v })} />
            <Field label={t('Ingredients they avoid (one per line)')} value={edit.avoid} onChangeText={(v) => setEdit({ ...edit, avoid: v })} multiline />
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {DIETARY.map((d) => <Chip key={d} label={t(d)} on={edit.dietary.includes(d)} onPress={() => setEdit({ ...edit, dietary: edit.dietary.includes(d) ? edit.dietary.filter((x) => x !== d) : [...edit.dietary, d] })} />)}
            </View>
            {msg && <T v="bodyBold" style={{ color: colors.haramText }}>{msg}</T>}
            <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
              <Btn small label={t('Save')} onPress={save} />
              <Btn small kind="secondary" label={t('Cancel')} onPress={() => setEdit(null)} />
              {edit.id && <Btn small kind="danger" icon="trash" label={t('Remove')} onPress={async () => { await deleteHouseholdProfile(st.db!, edit.id!); setEdit(null); load(); }} />}
            </View>
          </Card>
        )}

        <Card>
          <Row
            icon="users"
            title={t('Check results for everyone')}
            toggle={{ value: st.householdCheck, onChange: (on) => st.setHousehold(on) }}
          />
          <T v="small">{t('When on, results flag ingredients on anyone’s avoid list, not just yours.')}</T>
        </Card>

        <T v="label">{t('Combined view')}</T>
        {byTerm.size === 0 ? (
          <T v="small">{t('Nobody has an avoid list yet.')}</T>
        ) : (
          <Card>
            {[...byTerm.values()].map((v) => (
              <View key={v.term} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <T v="bodyBold">{v.term}</T>
                <Pill label={v.who.length === everyone.length ? t('Everyone') : t('Only {x}', { x: v.who.join(', ') })} bg={v.who.length === everyone.length ? colors.soft : colors.doubtBg} fg={colors.ink} shadow={false} />
              </View>
            ))}
          </Card>
        )}
        {dietDiff.length > 0 && (
          <Card tint={colors.doubtBg}>
            <T v="bodyBold">{t('Different requirements')}</T>
            {dietDiff.map((d) => <T key={d}>{t('{x}: {y}', { x: t(d), y: everyone.filter((p) => p.dietary.includes(d)).map((p) => p.name).join(', ') })}</T>)}
            <T v="small">{t('Something fine for one person may not suit another. Check the pack for each of them.')}</T>
          </Card>
        )}
      </Screen>
    </View>
  );
}

/** Marks a bateekh+ feature on the free plan. */
function PlusBadge() {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3, paddingHorizontal: 8, height: 24, borderRadius: 12, backgroundColor: colors.plusBg, borderWidth: 1.5, borderColor: colors.line }}>
      <Icon name="star" size={12} />
      <T v="small" style={{ fontSize: 12, color: colors.ink }}>bateekh+</T>
    </View>
  );
}

/** One line for the Profile row, e.g. "Standard" or "Strict · Fish only". */
function halalSummary(x: { level: string; seafood: string; insects: string }) {
  return [x.level === 'strict' ? t('Strict') : t('Standard'), x.seafood === 'fish-only' ? t('Only fish') : null, x.insects === 'accept' ? t('Insects halal') : x.insects === 'avoid' ? t('No insects') : null].filter(Boolean).join(' · ');
}

/** Follow the phone, or always light or dark. Saved apart from the rest so it can be read before
 *  any screen loads; the change shows the next time bateekh opens. */
function AppearancePicker() {
  const [pref, setPref] = React.useState<Appearance | null>(null);
  const [changed, setChanged] = React.useState(false);
  React.useEffect(() => {
    AsyncStorage.getItem(APPEARANCE_KEY).then((v) => setPref(v === 'light' || v === 'dark' ? v : 'system')).catch(() => setPref('system'));
  }, []);
  const choose = (v: Appearance) => {
    setPref(v);
    setChanged(true);
    AsyncStorage.setItem(APPEARANCE_KEY, v).catch(() => {});
  };
  const opts: [Appearance, string][] = [['system', t('Follow my phone')], ['light', t('Light')], ['dark', t('Dark')]];
  return (
    <Card style={{ gap: 10 }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }} accessibilityRole="radiogroup">
        {opts.map(([v, label]) => <Chip key={v} label={label} on={pref === v} onPress={() => choose(v)} />)}
      </View>
      <T v="small">{changed ? t('Saved. bateekh switches the next time you open it.') : t('Dark mode is easier on the eyes at night.')}</T>
    </Card>
  );
}
