// Bateekh Dash, played offline from the bundled page. The page only reports finished runs;
// everything else (saves, settings, pals inside the game) stays in the page's own storage.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Asset } from 'expo-asset';
import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { WebView, type WebViewMessageEvent } from 'react-native-webview';
import { activity } from '../activity';
import { applyRun, DASH_RESET_KEY, LONG_RUN_M, loadDash, parseRun, saveDash } from '../dash';
import { Header, T } from '../components/ui';
import { t } from '../i18n';
import type { Nav } from '../nav';
import { useStore } from '../store';
import { colors } from '../theme';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const PAGE = require('../../assets/dash/dash.html');

export function DashScreen({ nav }: { nav: Nav }) {
  const st = useStore();
  const [uri, setUri] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [reset, setReset] = useState<boolean | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    let live = true;
    (async () => {
      try {
        const [a] = await Asset.loadAsync(PAGE);
        const r = (await AsyncStorage.getItem(DASH_RESET_KEY)) === '1';
        if (live) { setReset(r); setUri(a.localUri ?? a.uri); }
      } catch {
        if (live) setFailed(true);
      }
    })();
    return () => { live = false; if (toastTimer.current) clearTimeout(toastTimer.current); };
  }, []);

  async function onMessage(e: WebViewMessageEvent) {
    const run = parseRun(e.nativeEvent.data);
    if (!run) return;
    const { next, xp } = applyRun(await loadDash(), run);
    await saveDash(next);
    activity('game1');
    activity('game3');
    if (run.dist >= LONG_RUN_M) activity('game200');
    st.markActive(); // playing counts for the streak
    if (xp) st.addXP(xp);
    setToast(xp ? t('+{n} XP for your pal', { n: xp }) : t('Today’s game XP is used up. Scan to earn more.'));
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 3500);
  }

  // After "Delete everything", the game's own saves are cleared the next time it opens.
  const before = reset ? 'try{localStorage.clear()}catch(e){};true;' : 'true;';

  return (
    <View style={s.fill}>
      <Header title={t('Bateekh Dash')} onBack={nav.back} />
      {failed ? (
        <View style={[s.fill, s.center]}><T v="body" style={{ textAlign: 'center' }}>{t('The game couldn’t open. Please try again.')}</T></View>
      ) : !uri || reset === null ? (
        <View style={[s.fill, s.center]}><ActivityIndicator color={colors.ink} /></View>
      ) : (
        <WebView
          style={s.fill}
          source={{ uri }}
          originWhitelist={['file://*']}
          allowFileAccess
          allowingReadAccessToURL={uri.replace(/[^/]*$/, '')}
          injectedJavaScriptBeforeContentLoaded={before}
          onLoadEnd={() => { if (reset) { setReset(false); AsyncStorage.removeItem(DASH_RESET_KEY).catch(() => {}); } }}
          onMessage={onMessage}
          // The game never needs to leave its own page.
          onShouldStartLoadWithRequest={(r) => r.url.startsWith('file://') || r.url === 'about:blank'}
          setSupportMultipleWindows={false}
          allowsInlineMediaPlayback
          mediaPlaybackRequiresUserAction={false}
          bounces={false}
          scrollEnabled={false}
          overScrollMode="never"
          allowsBackForwardNavigationGestures={false}
          onError={() => setFailed(true)}
          accessibilityLabel={t('Bateekh Dash')}
        />
      )}
      {toast && (
        <View pointerEvents="none" style={s.toast} accessibilityLiveRegion="polite">
          <T v="bodyBold" style={{ color: colors.ink, textAlign: 'center' }}>{toast}</T>
        </View>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  center: { alignItems: 'center', justifyContent: 'center', padding: 24 },
  toast: { position: 'absolute', top: 72, alignSelf: 'center', backgroundColor: colors.cream, borderRadius: 999, paddingHorizontal: 18, paddingVertical: 10, maxWidth: '90%' },
});
