import { HalalSettingsScreen } from './src/screens/HalalSettingsScreen';
import { Glass, TabBarSpace, useGlass } from './src/components/Glass';
import { can } from './src/entitlements';
import { activity } from './src/activity';
import { Nunito_500Medium, Nunito_600SemiBold, Nunito_800ExtraBold } from '@expo-google-fonts/nunito';
import { BalooBhaijaan2_500Medium, BalooBhaijaan2_600SemiBold, BalooBhaijaan2_700Bold, BalooBhaijaan2_800ExtraBold } from '@expo-google-fonts/baloo-bhaijaan-2';
import { Fredoka_600SemiBold, Fredoka_700Bold } from '@expo-google-fonts/fredoka';
import { useFonts } from 'expo-font';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import * as Linking from 'expo-linking';
import { ActivityIndicator, Animated, BackHandler, Easing, PanResponder, Platform, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { AuthProvider } from './src/auth';
import { refreshBoycott } from './src/boycott';
import { refreshCommunity } from './src/community';
import { Icon, type IconName } from './src/components/Icon';
import { Toast } from './src/components/ui';
import { Celebrate } from './src/components/Celebrate';
import { GuideScreen } from './src/screens/GuideScreen';
import { emitTabReselect, TAB_ROOT, type Nav, type Route, type Tab } from './src/nav';
import { setHapticsEnabled, tapHaptic } from './src/haptics';
import { DEMO } from './src/demo';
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
import { RecapShareScreen, ShareScreen } from './src/screens/ShareScreen';
import { SignInScreen } from './src/screens/SignInScreen';
import { NewPasswordScreen } from './src/screens/NewPasswordScreen';
import { ManualEntryScreen } from './src/screens/ManualEntryScreen';
import { OwnerScreen } from './src/screens/OwnerScreen';
import { TechCompanyScreen, TechScreen } from './src/screens/TechScreen';
import { UpdatesScreen } from './src/screens/UpdatesScreen';
import { WordsScreen } from './src/screens/WordsScreen';
import { InboxScreen } from './src/screens/InboxScreen';
import { AskScreen } from './src/screens/AskScreen';
import { ReceiptScreen, ReceiptsScreen } from './src/screens/ReceiptScreen';
import { TravelScreen } from './src/screens/TravelScreen';
import { DashScreen } from './src/screens/DashScreen';
import { DraftScreen, DraftsScreen } from './src/screens/DraftScreens';
import { SwapsScreen, CompareScreen } from './src/screens/SwapsScreen';
import { AvoidScreen } from './src/screens/AvoidScreen';
import { supabase } from './src/lib/supabase';
import { FLAGS } from './src/flags';
import { StoreProvider, useStore } from './src/store';
import { colors, font, isDark } from './src/theme';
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
    case 'recap': return <RecapShareScreen nav={nav} />;
    case 'guide': return <GuideScreen nav={nav} />;
    case 'updates': return <UpdatesScreen nav={nav} />;
    case 'words': return <WordsScreen nav={nav} id={route.id} rain={route.rain} />;
    case 'tech': return <TechScreen nav={nav} query={route.query} category={route.category} />;
    case 'techCompany': return <TechCompanyScreen nav={nav} company={route.company} />;
    case 'halalSettings': return <HalalSettingsScreen nav={nav} />;
    case 'pal': return <PalScreen nav={nav} />;
    case 'paywall': return <PaywallScreen nav={nav} reason={route.reason} />;
    case 'currency': return <CurrencyScreen nav={nav} />;
    case 'language': return <LanguageScreen nav={nav} />;
    case 'avoid': return <AvoidScreen nav={nav} />;
    case 'inbox': return <InboxScreen nav={nav} />;
    case 'owner': return <OwnerScreen nav={nav} query={route.query} />;
    case 'manual': return <ManualEntryScreen nav={nav} barcode={route.barcode} editId={route.editId} photo={route.photo} />;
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
    case 'dash': return <DashScreen nav={nav} />;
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
// Also: these screens get no swipe-from-edge "back" (the camera, and the game's own lane swipes).
const UNMOUNT_WHEN_COVERED = new Set(['scan', 'dash']);

function Main() {
  const st = useStore();
  useEffect(() => {
    setHapticsEnabled(st.haptics);
  }, [st.haptics]);
  // One stack per tab. Every screen in a visited tab's stack stays mounted (hidden when not on
  // top), so scroll position and typed text survive switching tabs and going back.
  const [tab, setTab] = useState<Tab>('home');
  const [stacks, setStacks] = useState<Record<Tab, Route[]>>({ home: [ROOT.home], explore: [ROOT.explore], pantry: [ROOT.pantry], profile: [ROOT.profile] });
  const [visited, setVisited] = useState<Set<Tab>>(new Set(['home']));
  const stack = stacks[tab];
  const route = stack[stack.length - 1];

  const switchTab = (t2: Tab, root?: Route) => {
    if (t2 === tabRef.current && !root) emitTabReselect(t2); // tapping the tab you're on scrolls to the top
    setVisited((v) => (v.has(t2) ? v : new Set([...v, t2])));
    setTab(t2);
    // Tapping a tab you're on returns to its root; a root with parameters (e.g. Pantry › History) replaces it.
    setStacks((s) => ({ ...s, [t2]: root ? [root] : t2 === tab ? [s[t2][0]] : s[t2] }));
  };
  const tabRef = useRef(tab);
  tabRef.current = tab;
  // Slide-in / slide-out and swipe-back. `slide` is the top screen's offset in pixels (0 = in place).
  const { width } = useWindowDimensions();
  const widthRef = useRef(width);
  widthRef.current = width;
  const slide = useRef(new Animated.Value(0)).current;
  const busy = useRef(false);
  const [revealPrev, setRevealPrev] = useState(false);
  const sign = () => (isRTL() ? -1 : 1);
  const popNow = () =>
    setStacks((s) => {
      const cur = s[tabRef.current];
      if (cur.length > 1) return { ...s, [tabRef.current]: cur.slice(0, -1) };
      if (tabRef.current !== 'home') setTab('home');
      return s;
    });
  const finishPop = () => {
    popNow();
    // Reset after the popped screen is gone, so the new top screen isn't drawn shifted.
    requestAnimationFrame(() => {
      slide.setValue(0);
      setRevealPrev(false);
      busy.current = false;
    });
  };
  const animatePop = (from = 0) => {
    busy.current = true;
    setRevealPrev(true);
    slide.setValue(from);
    Animated.timing(slide, { toValue: sign() * widthRef.current, duration: 200, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start(finishPop);
  };
  const nav: Nav = {
    go: (r) => {
      // bateekh+ (demo for now): Receipts open the bateekh+ page with the reason.
      // (Travel mode shows its own preview on the free plan.)
      // Receipts already saved stay readable on the free plan; adding a new one needs bateekh+.
      if (r.name === 'receipt' && !r.id && !can('receipts')) r = { name: 'paywall', reason: 'receipts' };
      if (r.name === 'ingredient') activity('learn1');
      if (r.name === 'owner' || r.name === 'brand') activity('owner1');
      if (r.name === 'pal') activity('pal1');
      const root = TAB_ROOT[r.name];
      if (root) return switchTab(root, r.name === 'history' ? { name: 'pantry', segment: 'history' } : r.name === 'settings' ? ROOT.profile : r);
      // The slide-in starts once the new screen has mounted (see the effect below), so the
      // animation is attached to it, not to the screen underneath.
      pendingIn.current = true;
      setStacks((s) => ({ ...s, [tabRef.current]: [...s[tabRef.current], r].slice(-14) }));
    },
    back: () => {
      const cur = stacksRef.current[tabRef.current];
      if (cur.length > 1 && !busy.current) animatePop();
      else if (!busy.current) popNow();
    },
    replace: (r) => setStacks((s) => ({ ...s, [tabRef.current]: [...s[tabRef.current].slice(0, -1), r] })),
  };
  const stacksRef = useRef(stacks);
  stacksRef.current = stacks;
  const pendingIn = useRef(false);
  const topKey = `${tab}:${stack.length}:${route.name}`;
  useLayoutEffect(() => {
    if (!pendingIn.current) return;
    pendingIn.current = false;
    slide.setValue(sign() * widthRef.current);
    Animated.timing(slide, { toValue: 0, duration: 240, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start(({ finished }) => {
      if (!finished) slide.setValue(0); // never leave a screen half off the edge
    });
  }, [topKey]);

  // Swipe from the leading edge to go back, like iOS. Follows the finger; past a third of the
  // screen (or a quick flick) it goes back, otherwise it springs back into place.
  const edge = useRef(
    PanResponder.create({
      // The strip only exists for this gesture, so it takes the touch straight away.
      onStartShouldSetPanResponder: () => !busy.current,
      onMoveShouldSetPanResponder: (_e, g) => !busy.current && Math.abs(g.dx) > 8 && Math.abs(g.dx) > Math.abs(g.dy) * 1.5 && g.dx * sign() > 0,
      onPanResponderGrant: () => setRevealPrev(true),
      onPanResponderMove: (_e, g) => slide.setValue(sign() * Math.max(0, g.dx * sign())),
      onPanResponderRelease: (_e, g) => {
        const d = g.dx * sign();
        if (d > widthRef.current * 0.33 || g.vx * sign() > 0.6) {
          tapHaptic();
          animatePop(sign() * d);
        } else {
          Animated.spring(slide, { toValue: 0, useNativeDriver: true, bounciness: 0 }).start(() => setRevealPrev(false));
        }
      },
      onPanResponderTerminate: () => Animated.spring(slide, { toValue: 0, useNativeDriver: true, bounciness: 0 }).start(() => setRevealPrev(false)),
    }),
  ).current;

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

  // Tapping the home screen widget opens bateekh://words (?id=<line> or ?rain=1) on the Home tab.
  useEffect(() => {
    const open = (url: string | null) => {
      if (!url) return;
      const { hostname, path, queryParams } = Linking.parse(url);
      if (hostname !== 'words' && path !== 'words') return;
      const id = typeof queryParams?.id === 'string' ? queryParams.id : undefined;
      const rain = queryParams?.rain === '1';
      setTab('home');
      setStacks((s) => ({ ...s, home: [ROOT.home, { name: 'words', id, rain }] }));
    };
    Linking.getInitialURL().then(open);
    const sub = Linking.addEventListener('url', (e) => open(e.url));
    return () => sub.remove();
  }, []);

  // Long-press the app icon: Scan a product / Search. Shortcuts are set on the phone (no server).
  const navRef = useRef(nav);
  navRef.current = nav;
  useEffect(() => {
    if (Platform.OS === 'web' || !st.ready || !st.onboarded) return;
    let sub: { remove: () => void } | undefined;
    try {
      const QA = require('expo-quick-actions') as typeof import('expo-quick-actions');
      QA.setItems([
        { id: 'scan', title: t('Scan a product'), icon: Platform.OS === 'ios' ? 'symbol:barcode.viewfinder' : undefined },
        { id: 'search', title: t('Search'), icon: Platform.OS === 'ios' ? 'search' : undefined },
      ]).catch(() => {});
      const open = (a: { id: string } | undefined) => {
        if (a?.id === 'scan') navRef.current.go({ name: 'scan' });
        else if (a?.id === 'search') navRef.current.go({ name: 'explore' });
      };
      open(QA.initial);
      sub = QA.addListener(open);
    } catch {}
    return () => sub?.remove();
  }, [st.ready, st.onboarded, st.language]);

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

  const glass = useGlass();
  const insets = useSafeAreaInsets();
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
        <StatusBar style={isDark ? "light" : "dark"} />
        <OnboardingScreen onDone={(first) => first === 'scan' ? nav.go({ name: 'scan' }) : first === 'explore' ? switchTab('explore') : undefined} />
      </SafeAreaView>
    );
  }

  const dark = route.name === 'scan';
  const showTabs = stack.length === 1;

  return (
    <SafeAreaView key={st.language} style={[s.fill, dir, dark && { backgroundColor: colors.dark }]} edges={showTabs ? ['top', 'left', 'right'] : ['top', 'left', 'right', 'bottom']}>
      <StatusBar style={dark || isDark ? 'light' : 'dark'} />
      <View style={s.fill}>
        {(Object.keys(stacks) as Tab[]).filter((k) => visited.has(k)).map((k) =>
          stacks[k].map((r, i) => {
            const top = k === tab && i === stacks[k].length - 1;
            const under = k === tab && i === stacks[k].length - 2 && revealPrev; // shown while swiping back
            if (!top && UNMOUNT_WHEN_COVERED.has(r.name)) return null;
            const pushed = top && i > 0;
            return (
              <Animated.View
                key={`${k}:${i}:${r.name}`}
                style={[StyleSheet.absoluteFill, s.fill, !top && !under && s.hidden, pushed && { transform: [{ translateX: slide }] }, pushed && s.edgeShadow]}
                importantForAccessibility={top ? 'auto' : 'no-hide-descendants'}
                accessibilityElementsHidden={!top}
                pointerEvents={top ? 'auto' : 'none'}
              >
                <TabBarSpace.Provider value={glass && i === 0 ? TAB_BAR_SPACE + insets.bottom : 0}>{screenFor(r, nav)}</TabBarSpace.Provider>
                {pushed && !UNMOUNT_WHEN_COVERED.has(r.name) && <View {...edge.panHandlers} style={[s.edge, isRTL() ? { right: 0 } : { left: 0 }]} />}
              </Animated.View>
            );
          }),
        )}
      </View>
      {showTabs && (
        <TabBarFrame glass={glass} bottom={insets.bottom}>
          {TABS.map((item) => {
            if (item.tab === 'scan') {
              return (
                <Pressable key="scan" accessibilityRole="button" accessibilityLabel={t('Scan a product')} style={s.tab} onPress={() => nav.go({ name: 'scan' })}>
                  <View style={[s.scanBtn, glass && s.scanBtnGlass]}>
                    <Icon name="scan" color={colors.onFill} size={28} />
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
        </TabBarFrame>
      )}
      <Toast text={st.notice} onDone={st.clearNotice} />
      <Celebrate />
    </SafeAreaView>
  );
}

export default function App() {
  // The Claude preview embeds the fonts in its page, so it skips loading them here.
  const [fontsLoaded] = useFonts(DEMO ? {} : { Fredoka_600SemiBold, Fredoka_700Bold, Nunito_500Medium, Nunito_600SemiBold, Nunito_800ExtraBold, BalooBhaijaan2_500Medium, BalooBhaijaan2_600SemiBold, BalooBhaijaan2_700Bold, BalooBhaijaan2_800ExtraBold });
  useEffect(() => {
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
          {/* On iPad and other wide screens the app is a centred phone-width column. */}
          <View style={s.page}>
            <View style={s.column}>
              <Main />
            </View>
          </View>
        </StoreProvider>
      </AuthProvider>
    </SafeAreaProvider>
  );
}

/** Height the floating glass tab bar takes over content (pill + gap), not counting the home indicator. */
const TAB_BAR_SPACE = 88;

/** The tab bar: a floating Liquid Glass pill on iOS 26+, otherwise bateekh's outlined bar. */
function TabBarFrame({ glass, bottom, children }: { glass: boolean; bottom: number; children: React.ReactNode }) {
  if (!glass) return <SafeAreaView edges={['bottom']} style={s.tabs}>{children}</SafeAreaView>;
  return (
    <View pointerEvents="box-none" style={[s.floatWrap, { bottom: Math.max(bottom, 10) }]}>
      <Glass interactive style={s.floatTabs}>{children}</Glass>
    </View>
  );
}

const s = StyleSheet.create({
  scanBtnGlass: { width: 54, height: 54, borderRadius: 27, marginTop: 0, borderWidth: 2, boxShadow: 'none' },
  floatWrap: { position: 'absolute', left: 14, right: 14, alignItems: 'stretch' },
  floatTabs: { flexDirection: 'row', borderRadius: 34, minHeight: 66, paddingTop: 6, overflow: 'visible' },
  fill: { flex: 1, backgroundColor: colors.ground },
  page: { flex: 1, backgroundColor: colors.ground, alignItems: 'center' },
  column: { flex: 1, width: '100%', maxWidth: 600 },
  center: { alignItems: 'center', justifyContent: 'center' },
  tabs: { flexDirection: 'row', backgroundColor: colors.card, borderTopWidth: 2.5, borderTopColor: colors.line, paddingTop: 8 },
  tab: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 2, paddingBottom: 8, minHeight: 56 },
  tabText: { fontSize: 12, fontFamily: font.bodyBold },
  hidden: { display: 'none' },
  // A thin strip at the leading edge that catches the swipe-back gesture.
  edge: { position: 'absolute', top: 72, bottom: 0, width: 20 }, // below the header, so the back button stays tappable
  edgeShadow: { boxShadow: '-6px 0px 16px 0px rgba(0,0,0,0.12)' },
  dot: { position: 'absolute', top: -2, right: -4, width: 10, height: 10, borderRadius: 5, backgroundColor: colors.red, borderWidth: 1.5, borderColor: colors.line },
  underline: { position: 'absolute', bottom: 2, width: 18, height: 3, borderRadius: 2, backgroundColor: colors.ink },
  scanBtn: { width: 60, height: 60, borderRadius: 30, backgroundColor: colors.green, borderWidth: 2.5, borderColor: colors.line, alignItems: 'center', justifyContent: 'center', marginTop: -24, boxShadow: `3px 3px 0px 0px ${colors.shadow}` },
});
