import React from 'react';
import { Alert, Linking, View } from 'react-native';
import { deleteMyAccount } from '../api/backend';
import { useAuth } from '../auth';
import { Card, Header, Row, s as ui, Screen, T } from '../components/ui';
import { CHARITY_NAME, DONATION_PERCENT } from '../config';
import { LANGS } from '../i18n';
import { FX } from '../money';
import type { Nav } from '../nav';
import { useStore } from '../store';
import { colors } from '../theme';
import { t } from '../i18n';
import { niceError } from '../errors';

const Divider = () => <View style={ui.divider} />;

export function SettingsScreen({ nav }: { nav: Nav }) {
  const st = useStore();
  const auth = useAuth();

  function confirmDelete() {
    Alert.alert(
      t('Delete your account?'),
      t('This permanently deletes your login, saved scans, put-backs and reports on our server. It cannot be undone.'),
      [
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
      ]
    );
  }

  return (
    <View style={{ flex: 1 }}>
      <Header title={t("Settings")} onBack={nav.back} />
      <Screen>
        <T v="label">{t("Account")}</T>
        <Card style={{ padding: 0, gap: 0 }}>
          {auth.session ? (
            <>
              <Row icon="mail" title={t("Signed in")} detail={auth.email ?? 'Apple ID'} />
              <Divider />
              <Row icon="close" title={t("Sign out")} onPress={() => auth.signOut()} />
            </>
          ) : (
            <Row icon="mail" title={t("Sign in or create account")} onPress={() => nav.go({ name: 'signin' })} />
          )}
          <Divider />
          <Row icon="star" title={t("bateekh+")} detail={st.isPro ? t('Active') : t('Not active')} onPress={() => nav.go({ name: 'paywall' })} />
        </Card>

        <T v="label">{t("Community")}</T>
        <Card style={{ padding: 0, gap: 0 }}>
          <Row icon="users" title={t("Family circle")} detail={t("Up to 6 people")} onPress={() => nav.go(auth.session ? { name: 'family' } : { name: 'signin', then: { name: 'family' } })} />
          <Divider />
          <Row icon="flag" title={t("Report a product")} onPress={() => nav.go({ name: 'report' })} />
          <Divider />
          <Row icon="history" title={t("My reports")} onPress={() => nav.go(auth.session ? { name: 'myreports' } : { name: 'signin', then: { name: 'myreports' } })} />
          {auth.admin && (
            <>
              <Divider />
              <Row icon="shield" title={t("Review reports (admin)")} onPress={() => nav.go({ name: 'admin' })} />
            </>
          )}
        </Card>

        <T v="label">{t("App")}</T>
        <Card style={{ padding: 0, gap: 0 }}>
          <Row icon="type" title={t("Language")} detail={st.lang ? LANGS.find((l) => l.code === st.lang)?.name : t("{x} (your phone)", { x: LANGS.find((l) => l.code === st.language)?.name ?? "English" })} onPress={() => nav.go({ name: 'language' })} />
          <Divider />
          <Row icon="settings" title={t("Currency")} detail={st.cur ? st.cur : t('{c} (your region)', { c: st.currency })} onPress={() => nav.go({ name: 'currency' })} />
        </Card>

        <Card tint={colors.red}>
          <T v="h3">{t('{p}% to Palestine', { p: DONATION_PERCENT })}</T>
          <T>
            {CHARITY_NAME ? t("{p}% of bateekh's profits are donated to Palestine through {c}. We'll share each donation here.", { p: DONATION_PERCENT, c: CHARITY_NAME }) : t("{p}% of bateekh's profits are donated to Palestine. We'll share each donation here.", { p: DONATION_PERCENT })}
          </T>
        </Card>

        <T v="label">{t("About the data")}</T>
        <Card>
          <T>{t("Halal checks: HalalLens ingredient database. Products: Open Food Facts. Prices: Open Prices. Boycott list: Tech for Palestine, updated daily. Community reports are checked by the bateekh team before they appear.")}</T>
          <T v="bodyBold" style={{ textDecorationLine: 'underline' }} onPress={() => Linking.openURL('https://github.com/TechForPalestine/boycott-israeli-consumer-goods-dataset')}>
            {t('Boycott list source')}
          </T>
        </Card>

        {auth.session && (
          <Card style={{ padding: 0, gap: 0 }}>
            <Row icon="trash" title={t("Delete my account")} danger onPress={confirmDelete} />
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
      <Header title={t("Currency")} onBack={nav.back} />
      <Screen>
        <Card style={{ padding: 0, gap: 0 }}>
          <Row title={t("Follow my region")} detail={st.cur == null ? '✓' : ''} onPress={() => { st.setCurrency(null); nav.back(); }} />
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

export function LanguageScreen({ nav }: { nav: Nav }) {
  const st = useStore();
  return (
    <View style={{ flex: 1 }}>
      <Header title={t('Language')} onBack={nav.back} />
      <Screen>
        <Card style={{ padding: 0, gap: 0 }}>
          <Row title={t('Follow my phone')} detail={st.lang == null ? '✓' : ''} onPress={() => { st.setLanguage(null); nav.back(); }} />
          {LANGS.map((l) => (
            <React.Fragment key={l.code}>
              <Divider />
              <Row title={l.name} detail={st.lang === l.code ? '✓' : ''} onPress={() => { st.setLanguage(l.code); nav.back(); }} />
            </React.Fragment>
          ))}
        </Card>
        <T v="small">{t('Translations are new. Tell us if something reads wrong.')}</T>
      </Screen>
    </View>
  );
}
