import { Nunito_500Medium, Nunito_600SemiBold, Nunito_800ExtraBold } from '@expo-google-fonts/nunito';
import { BalooBhaijaan2_500Medium, BalooBhaijaan2_600SemiBold, BalooBhaijaan2_700Bold, BalooBhaijaan2_800ExtraBold } from '@expo-google-fonts/baloo-bhaijaan-2';
import { Fredoka_600SemiBold, Fredoka_700Bold } from '@expo-google-fonts/fredoka';
import { useFonts } from 'expo-font';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect, useState } from 'react';
import * as Linking from 'expo-linking';
import { ActivityIndicator, BackHandler, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { AuthProvider } from './src/auth';
import { refreshBoycott } from './src/boycott';
import { refreshCommunity } from './src/community';
import { Icon, type IconName } from './src/components/Icon';
import { Toast } from './src/components/ui';
import type { Nav, Route } from './src/nav';
import { DEMO } from './src/demo';
import { configurePurchases } from './src/purchases';
import { FamilyScreen } from './src/screens/FamilyScreen';
import { HistoryScreen } from './src/screens/HistoryScreen';
import { HomeScreen } from './src/screens/HomeScreen';
import { OnboardingScreen } from './src/screens/OnboardingScreen';
import { PalScreen } from './src/screens/PalScreen';
import { PaywallScreen } from './src/screens/PaywallScreen';
import { AdminScreen, MyReportsScreen, ReportScreen } from './src/screens/ReportScreens';
import { ResultScreen } from './src/screens/ResultScreen';
import { ScanScreen } from './src/screens/ScanScreen';
import { CurrencyScreen, LanguageScreen, SettingsScreen } from './src/screens/SettingsScreen';
import { ShareScreen } from './src/screens/ShareScreen';
import { SignInScreen } from './src/screens/SignInScreen';
import { NewPasswordScreen } from './src/screens/NewPasswordScreen';
import { ManualEntryScreen } from './src/screens/ManualEntryScreen';
import { OwnerScreen } from './src/screens/OwnerScreen';
import { InboxScreen } from './src/screens/InboxScreen';
import { AvoidScreen } from './src/screens/AvoidScreen';
import { supabase } from './src/lib/supabase';
import { FLAGS } from './src/flags';
import { StoreProvider, useStore } from './src/store';
import { colors, font } from './src/theme';
import { isRTL, t } from './src/i18n';

const TABS: { route: 'home' | 'scan' | 'pal' | 'history' | 'settings'; label: string; icon: IconName }[] = [
  { route: 'home', label: 'Home', icon: 'home' },
  { route: 'pal', label: 'Pal', icon: 'pal' },
  { route: 'scan', label: 'Scan', icon: 'scan' },
  { route: 'history', label: 'Scans', icon: 'history' },
  { route: 'settings', label: 'More', icon: 'settings' },
];

function Main() {
  const st = useStore();
  const [stack, setStack] = useState<Route[]>([{ name: 'home' }]);
  const route = stack[stack.length - 1];

  const nav: Nav = {
    go: (r) => setStack((s) => (r.name === 'home' ? [r] : [...s, r].slice(-12))),
    back: () => setStack((s) => (s.length > 1 ? s.slice(0, -1) : s)),
    replace: (r) => setStack((s) => [...s.slice(0, -1), r]),
  };

  // Password reset emails open bateekh://reset?code=… — swap the one-time code for a session, then ask for a new password.
  useEffect(() => {
    const handle = async (url: string | null) => {
      if (!url || !FLAGS.legacyCloud) return;
      const { path, queryParams } = Linking.parse(url);
      if (path !== 'reset') return;
      const code = typeof queryParams?.code === 'string' ? queryParams.code : null;
      const ok = code ? !(await supabase.auth.exchangeCodeForSession(code)).error : false;
      setStack([{ name: 'home' }, { name: 'newpassword', error: !ok }]);
    };
    Linking.getInitialURL().then(handle);
    const sub = Linking.addEventListener('url', (e) => handle(e.url));
    return () => sub.remove();
  }, []);

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (stack.length > 1) {
        nav.back();
        return true;
      }
      return false;
    });
    return () => sub.remove();
  }, [stack.length]);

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
        <OnboardingScreen />
      </SafeAreaView>
    );
  }

  const dark = route.name === 'scan';
  const showTabs = stack.length <= 2 && ['home', 'pal', 'history', 'settings'].includes(route.name);

  return (
    <SafeAreaView key={st.language} style={[s.fill, dir, dark && { backgroundColor: colors.dark }]} edges={showTabs ? ['top', 'left', 'right'] : ['top', 'left', 'right', 'bottom']}>
      <StatusBar style={dark ? 'light' : 'dark'} />
      <View style={s.fill}>
        {route.name === 'home' && <HomeScreen nav={nav} />}
        {route.name === 'scan' && <ScanScreen nav={nav} />}
        {route.name === 'result' && <ResultScreen nav={nav} id={route.id} />}
        {route.name === 'share' && <ShareScreen nav={nav} id={route.id} />}
        {route.name === 'pal' && <PalScreen nav={nav} />}
        {route.name === 'history' && <HistoryScreen nav={nav} />}
        {route.name === 'paywall' && <PaywallScreen nav={nav} />}
        {route.name === 'settings' && <SettingsScreen nav={nav} />}
        {route.name === 'currency' && <CurrencyScreen nav={nav} />}
        {route.name === 'language' && <LanguageScreen nav={nav} />}
        {route.name === 'signin' && <SignInScreen nav={nav} then={route.then} />}
        {route.name === 'report' && <ReportScreen nav={nav} id={route.id} />}
        {route.name === 'myreports' && <MyReportsScreen nav={nav} />}
        {route.name === 'admin' && <AdminScreen nav={nav} />}
        {route.name === 'family' && <FamilyScreen nav={nav} />}
        {route.name === 'newpassword' && <NewPasswordScreen nav={nav} error={route.error} />}
        {route.name === 'avoid' && <AvoidScreen nav={nav} />}
        {route.name === 'inbox' && <InboxScreen nav={nav} />}
        {route.name === 'owner' && <OwnerScreen nav={nav} query={route.query} />}
        {route.name === 'manual' && <ManualEntryScreen nav={nav} barcode={route.barcode} editId={route.editId} />}
      </View>
      {showTabs && (
        <SafeAreaView edges={['bottom']} style={s.tabs}>
          {TABS.map((tab) => {
            const on = route.name === tab.route;
            if (tab.route === 'scan') {
              return (
                <Pressable key={tab.route} accessibilityRole="button" accessibilityLabel={t("Scan a product")} style={s.tab} onPress={() => nav.go({ name: st.canScan ? 'scan' : 'paywall' })}>
                  <View style={s.scanBtn}>
                    <Icon name="scan" color={colors.ink} size={28} />
                  </View>
                </Pressable>
              );
            }
            return (
              <Pressable
                key={tab.route}
                accessibilityRole="tab"
                accessibilityState={{ selected: on }}
                style={s.tab}
                onPress={() => (tab.route === 'home' ? nav.go({ name: 'home' }) : setStack([{ name: 'home' }, { name: tab.route }]))}
              >
                <Icon name={tab.icon} color={on ? colors.ink : colors.muted} />
                <Text style={[s.tabText, { color: on ? colors.ink : colors.muted }]}>{t(tab.label)}</Text>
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
  tab: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 2, paddingBottom: 6, minHeight: 52 },
  tabText: { fontSize: 12, fontFamily: font.bodyBold },
  scanBtn: { width: 60, height: 60, borderRadius: 30, backgroundColor: colors.green, borderWidth: 2.5, borderColor: colors.line, alignItems: 'center', justifyContent: 'center', marginTop: -24, boxShadow: `3px 3px 0px 0px ${colors.ink}` },
});
