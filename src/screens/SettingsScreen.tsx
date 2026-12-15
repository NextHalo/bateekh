import React from 'react';
import { Alert, Linking, View } from 'react-native';
import { deleteMyAccount } from '../api/backend';
import { useAuth } from '../auth';
import { Card, Header, Row, s as ui, Screen, T } from '../components/ui';
import { CHARITY_NAME, DONATION_PERCENT } from '../config';
import { FX } from '../money';
import type { Nav } from '../nav';
import { useStore } from '../store';
import { colors } from '../theme';

const Divider = () => <View style={ui.divider} />;

export function SettingsScreen({ nav }: { nav: Nav }) {
  const st = useStore();
  const auth = useAuth();

  function confirmDelete() {
    Alert.alert(
      'Delete your account?',
      'This permanently deletes your login, saved scans, put-backs and reports on our server. It cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteMyAccount();
              st.resetLocal();
              Alert.alert('Account deleted');
            } catch (e: any) {
              Alert.alert('Could not delete', String(e?.message ?? e));
            }
          },
        },
      ]
    );
  }

  return (
    <View style={{ flex: 1 }}>
      <Header title="Settings" onBack={nav.back} />
      <Screen>
        <T v="label">Account</T>
        <Card style={{ padding: 0, gap: 0 }}>
          {auth.session ? (
            <>
              <Row icon="mail" title="Signed in" detail={auth.email ?? 'Apple ID'} />
              <Divider />
              <Row icon="close" title="Sign out" onPress={() => auth.signOut()} />
            </>
          ) : (
            <Row icon="mail" title="Sign in or create account" onPress={() => nav.go({ name: 'signin' })} />
          )}
          <Divider />
          <Row icon="star" title="bateekh Plus" detail={st.isPro ? 'Active' : 'Not active'} onPress={() => nav.go({ name: 'paywall' })} />
        </Card>

        <T v="label">Community</T>
        <Card style={{ padding: 0, gap: 0 }}>
          <Row icon="users" title="Family circle" detail="Up to 6 people" onPress={() => nav.go(auth.session ? { name: 'family' } : { name: 'signin', then: { name: 'family' } })} />
          <Divider />
          <Row icon="flag" title="Report a product" onPress={() => nav.go({ name: 'report' })} />
          <Divider />
          <Row icon="history" title="My reports" onPress={() => nav.go(auth.session ? { name: 'myreports' } : { name: 'signin', then: { name: 'myreports' } })} />
          {auth.admin && (
            <>
              <Divider />
              <Row icon="shield" title="Review reports (admin)" onPress={() => nav.go({ name: 'admin' })} />
            </>
          )}
        </Card>

        <T v="label">App</T>
        <Card style={{ padding: 0, gap: 0 }}>
          <Row icon="settings" title="Currency" detail={st.cur ? st.cur : `${st.currency} (your region)`} onPress={() => nav.go({ name: 'currency' })} />
        </Card>

        <Card tint={colors.haramBg}>
          <T v="h3">{DONATION_PERCENT}% to Palestine</T>
          <T>
            {DONATION_PERCENT}% of bateekh's profits are donated to Palestine{CHARITY_NAME ? ` through ${CHARITY_NAME}` : ''}. We'll share each donation here.
          </T>
        </Card>

        <T v="label">About the data</T>
        <Card>
          <T>Halal checks: HalalLens ingredient database. Products: Open Food Facts. Prices: Open Prices. Boycott list: Tech for Palestine, updated daily. Community reports are checked by the bateekh team before they appear.</T>
          <T v="bodyBold" style={{ textDecorationLine: 'underline' }} onPress={() => Linking.openURL('https://github.com/TechForPalestine/boycott-israeli-consumer-goods-dataset')}>
            Boycott list source
          </T>
        </Card>

        {auth.session && (
          <Card style={{ padding: 0, gap: 0 }}>
            <Row icon="trash" title="Delete my account" danger onPress={confirmDelete} />
          </Card>
        )}
        <T v="small" style={{ textAlign: 'center' }}>bateekh 1.0</T>
      </Screen>
    </View>
  );
}

export function CurrencyScreen({ nav }: { nav: Nav }) {
  const st = useStore();
  return (
    <View style={{ flex: 1 }}>
      <Header title="Currency" onBack={nav.back} />
      <Screen>
        <Card style={{ padding: 0, gap: 0 }}>
          <Row title="Follow my region" detail={st.cur == null ? '✓' : ''} onPress={() => { st.setCurrency(null); nav.back(); }} />
          {Object.keys(FX).map((c) => (
            <React.Fragment key={c}>
              <Divider />
              <Row title={c} detail={st.cur === c ? '✓' : ''} onPress={() => { st.setCurrency(c); nav.back(); }} />
            </React.Fragment>
          ))}
        </Card>
      </Screen>
    </View>
  );
}
