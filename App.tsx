import { Nunito_500Medium, Nunito_600SemiBold, Nunito_800ExtraBold } from '@expo-google-fonts/nunito';
import { BalooBhaijaan2_500Medium, BalooBhaijaan2_600SemiBold, BalooBhaijaan2_700Bold, BalooBhaijaan2_800ExtraBold } from '@expo-google-fonts/baloo-bhaijaan-2';
import { Fredoka_600SemiBold, Fredoka_700Bold } from '@expo-google-fonts/fredoka';
import { useFonts } from 'expo-font';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect, useRef, useState } from 'react';
import * as Linking from 'expo-linking';
import { ActivityIndicator, BackHandler, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { AuthProvider } from './src/auth';
import { refreshBoycott } from './src/boycott';
import { refreshCommunity } from './src/community';
import { Icon, type IconName } from './src/components/Icon';
import { Toast } from './src/components/ui';
import { TAB_ROOT, type Nav, type Route, type Tab } from './src/nav';
import { DEMO } from './src/demo';
import { configurePurchases } from './src/purchases';
import { FamilyScreen } from './src/screens/FamilyScreen';
import { HomeScreen } from './src/screens/HomeScreen';
import { OnboardingScreen } from './src/screens/OnboardingScreen';
import { PalScreen } from './src/screens/PalScreen';
import { PaywallScreen, PlanPreviewScreen } from './src/screens/PaywallScreen';
import { AdminScreen, MyReportsScreen, ReportScreen } from './src/screens/ReportScreens';
import { ResultScreen } from './src/screens/ResultScreen';
import { ScanScreen } from './src/screens/ScanScreen';
import { CurrencyScreen, LanguageScreen } from './src/screens/SettingsScreen';
import { ProfileScreen, SourcesScreen, DataScreen, HouseholdScreen, MarketScreen } from './src/screens/ProfileScreen';
import { ExploreScreen, BrandScreen, IngredientScreen } from './src/screens/ExploreScreen';
import { PantryScreen, ListScreen, PantryItemScreen } from './src/screens/PantryScreen';
import { ShareScreen } from './src/screens/ShareScreen';
import { SignInScreen } from './src/screens/SignInScreen';
import { NewPasswordScreen } from './src/screens/NewPasswordScreen';
import { ManualEntryScreen } from './src/screens/ManualEntryScreen';
import { OwnerScreen } from './src/screens/OwnerScreen';
import { InboxScreen } from './src/screens/InboxScreen';
import { AskScreen } from './src/screens/AskScreen';
import { ReceiptScreen, ReceiptsScreen } from './src/screens/ReceiptScreen';
import { TravelScreen } from './src/screens/TravelScreen';
import { GameScreen } from './src/screens/GameScreen';
import { DraftScreen, DraftsScreen } from './src/screens/DraftScreens';
import { SwapsScreen, CompareScreen } from './src/screens/SwapsScreen';
import { AvoidScreen } from './src/screens/AvoidScreen';
import { supabase } from './src/lib/supabase';
import { FLAGS } from './src/flags';
import { StoreProvider, useStore } from './src/store';
import { colors, font } from './src/theme';
import { isRTL, t } from './src/i18n';

const TABS: { tab: Tab | 'scan'; label: string; icon: IconName }[] = [
  { tab: 'home', label: 'Home', icon: 'home' },
  { tab: 'explore', label: 'Explore', icon: 'search' },
  { tab: 'scan', label: 'Scan', icon: 'scan' },
  { tab: 'pantry', label: 'My Pantry', icon: 'box' },
  { tab: 'profile', label: 'Profile', icon: 'user' },
];
const ROOT: Record<Tab, Route> = { home: { name: 'home' }, explore: { name: 'explore' }, pantry: { name: 'pantry' }, profile: { name: 'profile' } };

function screenFor(route: Route, nav: Nav) {
  switch (route.name) {
    case 'home': return <HomeScreen nav={nav} />;
    case 'explore': return <ExploreScreen nav={nav} q={route.q} />;
    case 'pantry': return <PantryScreen nav={nav} segment={route.segment} />;
    case 'history': return <PantryScreen nav={nav} segment="history" />;
    case 'profile':
    case 'settings': return <ProfileScreen nav={nav} />;
    case 'scan': return <ScanScreen nav={nav} mode={route.mode} bulk={route.bulk} />;
    case 'result': return <ResultScreen nav={nav} id={route.id} />;
    case 'share': return <ShareScreen nav={nav} id={route.id} />;
    case 'pal': return <PalScreen nav={nav} />;
    case 'paywall': return <PaywallScreen nav={nav} />;
    case 'currency': return <CurrencyScreen nav={nav} />;
    case 'language': return <LanguageScreen nav={nav} />;
    case 'avoid': return <AvoidScreen nav={nav} />;
    case 'inbox': return <InboxScreen nav={nav} />;
    case 'owner': return <OwnerScreen nav={nav} query={route.query} />;
    case 'manual': return <ManualEntryScreen nav={nav} barcode={route.barcode} editId={route.editId} />;
    case 'brand': return <BrandScreen nav={nav} brand={route.brand} />;
    case 'ingredient': return <IngredientScreen nav={nav} k={route.key} />;
    case 'list': return <ListScreen nav={nav} id={route.id} />;
    case 'pantryItem': return <PantryItemScreen nav={nav} id={route.id} />;
    case 'sources': return <SourcesScreen nav={nav} />;
    case 'data': return <DataScreen nav={nav} />;
    case 'household': return <HouseholdScreen nav={nav} />;
    case 'market': return <MarketScreen nav={nav} />;
    case 'swaps': return <SwapsScreen nav={nav} id={route.id} />;
    case 'compare': return <CompareScreen nav={nav} ids={route.ids} />;
    case 'planPreview': return <PlanPreviewScreen nav={nav} feature={route.feature} />;
    case 'ask': return <AskScreen nav={nav} id={route.id} ids={route.ids} />;
    case 'receipts': return <ReceiptsScreen nav={nav} />;
    case 'receipt': return <ReceiptScreen key={route.id ?? 'new'} nav={nav} id={route.id} />;
    case 'travel': return <TravelScreen nav={nav} />;
    case 'game': return <GameScreen nav={nav} />;
    case 'drafts': return <DraftsScreen nav={nav} />;
    case 'draft': return <DraftScreen key={route.id ?? route.scanId ?? 'new'} nav={nav} id={route.id} scanId={route.scanId} />;
    // Legacy cloud screens: only reachable when EXPO_PUBLIC_BATEEKH_LEGACY_CLOUD=1.
    case 'signin': return FLAGS.legacyCloud ? <SignInScreen nav={nav} then={route.then} /> : null;
    case 'report': return FLAGS.legacyCloud ? <ReportScreen nav={nav} id={route.id} /> : null;
    case 'myreports': return FLAGS.legacyCloud ? <MyReportsScreen nav={nav} /> : null;
    case 'admin': return FLAGS.legacyCloud ? <AdminScreen nav={nav} /> : null;
    case 'family': return FLAGS.legacyCloud ? <FamilyScreen nav={nav} /> : null;
    case 'newpassword': return FLAGS.legacyCloud ? <NewPasswordScreen nav={nav} error={route.error} /> : null;
  }
}

/** Screens that must not stay mounted underneath others (the camera). */
const UNMOUNT_WHEN_COVERED = new Set(['scan']);

function Main() {
  const st = useStore();
  // One stack per tab. Every screen in a visited tab's stack stays mounted (hidden when not on
  // top), so scroll position and typed text survive switching tabs and going back.
  const [tab, setTab] = useState<Tab>('home');
  const [stacks, setStacks] = useState<Record<Tab, Route[]>>({ home: [ROOT.home], explore: [ROOT.explore], pantry: [ROOT.pantry], profile: [ROOT.profile] });
  const [visited, setVisited] = useState<Set<Tab>>(new Set(['home']));
  const stack = stacks[tab];
  const route = stack[stack.length - 1];

  const switchTab = (t2: Tab, root?: Route) => {
    setVisited((v) => (v.has(t2) ? v : new Set([...v, t2])));
    setTab(t2);
    // Tapping a tab you're on returns to its root; a root with parameters (e.g. Pantry › History) replaces it.
    setStacks((s) => ({ ...s, [t2]: root ? [root] : t2 === tab ? [s[t2][0]] : s[t2] }));
  };
  const tabRef = useRef(tab);
  tabRef.current = tab;
  const nav: Nav = {
    go: (r) => {
      const root = TAB_ROOT[r.name];
      if (root) return switchTab(root, r.name === 'history' ? { name: 'pantry', segment: 'history' } : r.name === 'settings' ? ROOT.profile : r);
      setStacks((s) => ({ ...s, [tabRef.current]: [...s[tabRef.current], r].slice(-14) }));
    },
    back: () =>
      setStacks((s) => {
        const cur = s[tabRef.current];
        if (cur.length > 1) return { ...s, [tabRef.current]: cur.slice(0, -1) };
        if (tabRef.current !== 'home') setTab('home');
        return s;
      }),
    replace: (r) => setStacks((s) => ({ ...s, [tabRef.current]: [...s[tabRef.current].slice(0, -1), r] })),
  };

  // Password reset emails open bateekh://reset?code=… — swap the one-time code for a session, then ask for a new password.
  useEffect(() => {
    const handle = async (url: string | null) => {
      if (!url || !FLAGS.legacyCloud) return;
      const { path, queryParams } = Linking.parse(url);
      if (path !== 'reset') return;
      const code = typeof queryParams?.code === 'string' ? queryParams.code : null;
      const ok = code ? !(await supabase.auth.exchangeCodeForSession(code)).error : false;
      setTab('profile');
      setStacks((s) => ({ ...s, profile: [ROOT.profile, { name: 'newpassword', error: !ok }] }));
    };
    Linking.getInitialURL().then(handle);
    const sub = Linking.addEventListener('url', (e) => handle(e.url));
    return () => sub.remove();
  }, []);

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (stack.length > 1 || tab !== 'home') {
        nav.back();
        return true;
      }
      return false;
    });
    return () => sub.remove();
  }, [stack.length, tab]);

  if (!st.ready) {
    return (
      <View style={[s.fill, s.center]}>
        <ActivityIndicator color={colors.ink} />
      </View>
    );
  }

  // Arabic and Urdu lay the whole app out right-to-left. Changing language re-mounts the screens.
  const dir = { direction: isRTL() ? 'rtl' : 'ltr' } as const;

  if (!st.onboarded) {
    return (
      <SafeAreaView key={st.language} style={[s.fill, dir]} edges={['top', 'bottom', 'left', 'right']}>
        <StatusBar style="dark" />
        <OnboardingScreen onDone={(first) => first === 'scan' ? nav.go({ name: 'scan' }) : first === 'explore' ? switchTab('explore') : undefined} />
      </SafeAreaView>
    );
  }

  const dark = route.name === 'scan';
  const showTabs = stack.length === 1;

  return (
    <SafeAreaView key={st.language} style={[s.fill, dir, dark && { backgroundColor: colors.dark }]} edges={showTabs ? ['top', 'left', 'right'] : ['top', 'left', 'right', 'bottom']}>
      <StatusBar style={dark ? 'light' : 'dark'} />
      <View style={s.fill}>
        {(Object.keys(stacks) as Tab[]).filter((k) => visited.has(k)).map((k) =>
          stacks[k].map((r, i) => {
            const top = k === tab && i === stacks[k].length - 1;
            if (!top && UNMOUNT_WHEN_COVERED.has(r.name)) return null;
            return (
              <View key={`${k}:${i}:${r.name}`} style={[s.fill, !top && s.hidden]} importantForAccessibility={top ? 'auto' : 'no-hide-descendants'} accessibilityElementsHidden={!top} pointerEvents={top ? 'auto' : 'none'}>
                {screenFor(r, nav)}
              </View>
            );
          }),
        )}
      </View>
      {showTabs && (
        <SafeAreaView edges={['bottom']} style={s.tabs}>
          {TABS.map((item) => {
            if (item.tab === 'scan') {
              return (
                <Pressable key="scan" accessibilityRole="button" accessibilityLabel={t('Scan a product')} style={s.tab} onPress={() => nav.go({ name: 'scan' })}>
                  <View style={s.scanBtn}>
                    <Icon name="scan" color={colors.ink} size={28} />
                  </View>
                </Pressable>
              );
            }
            const on = tab === item.tab;
            const badge = item.tab === 'home' && st.unread > 0;
            return (
              <Pressable key={item.tab} accessibilityRole="tab" accessibilityLabel={t(item.label) + (badge ? ', ' + t('{n} new changes', { n: st.unread }) : '')} accessibilityState={{ selected: on }} style={s.tab} onPress={() => switchTab(item.tab as Tab)}>
                <View>
                  <Icon name={item.icon} color={on ? colors.ink : colors.muted} />
                  {badge && <View style={s.dot} />}
                </View>
                <Text style={[s.tabText, { color: on ? colors.ink : colors.muted }]} numberOfLines={1}>{t(item.label)}</Text>
                {on && <View style={s.underline} />}
              </Pressable>
            );
          })}
        </SafeAreaView>
      )}
      <Toast text={st.notice} onDone={st.clearNotice} />
    </SafeAreaView>
  );
}

export default function App() {
  // The Claude preview embeds the fonts in its page, so it skips loading them here.
  const [fontsLoaded] = useFonts(DEMO ? {} : { Fredoka_600SemiBold, Fredoka_700Bold, Nunito_500Medium, Nunito_600SemiBold, Nunito_800ExtraBold, BalooBhaijaan2_500Medium, BalooBhaijaan2_600SemiBold, BalooBhaijaan2_700Bold, BalooBhaijaan2_800ExtraBold });
  useEffect(() => {
    configurePurchases();
    // Lists on the phone (bundled, imported, personal) load in every build, the demo included.
    refreshBoycott();
    if (DEMO) return;
    refreshCommunity();
  }, []);
  if (!fontsLoaded) return <View style={[s.fill, s.center]} />;
  return (
    <SafeAreaProvider>
      <AuthProvider>
        <StoreProvider>
          <Main />
        </StoreProvider>
      </AuthProvider>
    </SafeAreaProvider>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1, backgroundColor: colors.ground },
  center: { alignItems: 'center', justifyContent: 'center' },
  tabs: { flexDirection: 'row', backgroundColor: colors.card, borderTopWidth: 2.5, borderTopColor: colors.line, paddingTop: 8 },
  tab: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 2, paddingBottom: 8, minHeight: 56 },
  tabText: { fontSize: 12, fontFamily: font.bodyBold },
  hidden: { display: 'none' },
  dot: { position: 'absolute', top: -2, right: -4, width: 10, height: 10, borderRadius: 5, backgroundColor: colors.red, borderWidth: 1.5, borderColor: colors.line },
  underline: { position: 'absolute', bottom: 2, width: 18, height: 3, borderRadius: 2, backgroundColor: colors.ink },
  scanBtn: { width: 60, height: 60, borderRadius: 30, backgroundColor: colors.green, borderWidth: 2.5, borderColor: colors.line, alignItems: 'center', justifyContent: 'center', marginTop: -24, boxShadow: `3px 3px 0px 0px ${colors.ink}` },
});
