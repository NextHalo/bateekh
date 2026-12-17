import React from 'react';
import { Alert, Linking, Switch, View } from 'react-native';
import { FLAGS } from '../flags';
import { dictionaryInfo } from '../ingredients/dictionary';
import { listsInfo } from '../boycott';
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
        {FLAGS.legacyCloud && (<>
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
        </Card>
        </>)}

        {FLAGS.legacyCloud && (<>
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
        </>)}

        <T v="label">{t("App")}</T>
        <Card style={{ padding: 0, gap: 0 }}>
          <Row icon="inbox" title={t("Watched products")} detail={st.unread ? t("{n} new changes", { n: st.unread }) : undefined} onPress={() => nav.go({ name: 'inbox' })} />
          <Row icon="list" title={t("Avoid lists")} onPress={() => nav.go({ name: 'avoid' })} />
          <Row icon="type" title={t("Language")} detail={st.lang ? LANGS.find((l) => l.code === st.lang)?.name : t("{x} (your phone)", { x: LANGS.find((l) => l.code === st.language)?.name ?? "English" })} onPress={() => nav.go({ name: 'language' })} />
          <Divider />
          <Row icon="settings" title={t("Currency")} detail={st.cur ? st.cur : t('{c} (your region)', { c: st.currency })} onPress={() => nav.go({ name: 'currency' })} />
          <Divider />
          <Row
            icon="offline"
            title={t('Use the internet for lookups')}
            right={<Switch value={st.network} onValueChange={st.setNetwork} accessibilityLabel={t('Use the internet for lookups')} />}
          />
        </Card>
        <T v="small">{t('When this is off, nothing leaves your phone. Scans use saved products and the dictionaries on this phone only.')}</T>
        <T v="small">{t('Your scans, settings and pal are stored on this phone only. There is no account and nothing syncs.')}</T>

        <Card tint={colors.red}>
          <T v="h3">{t('{p}% to Palestine', { p: DONATION_PERCENT })}</T>
          <T>
            {CHARITY_NAME ? t("{p}% of bateekh's profits are donated to Palestine through {c}. We'll share each donation here.", { p: DONATION_PERCENT, c: CHARITY_NAME }) : t("{p}% of bateekh's profits are donated to Palestine. We'll share each donation here.", { p: DONATION_PERCENT })}
          </T>
        </Card>

        <T v="label">{t("About the data")}</T>
        <Card>
          <T>{t('Products: Open Food Facts (ODbL). Prices: Open Prices. Shown with their dates.')}</T>
          <T>{dictionaryInfo().available ? t('Ingredient notes: {x}, not yet reviewed by bateekh.', { x: dictionaryInfo().dictionaries[0].name }) : t('Ingredient notes: no dictionary in this build.')}</T>
          <T>{listsInfo().length ? t('Boycott lists: {x}.', { x: listsInfo().map((l) => t(l.name)).join(', ') }) : t('Boycott lists: none loaded in this build.')}</T>
          {FLAGS.halalLens && <T>{t('Ingredient classifications: HalalLens (third party).')}</T>}
          <T v="small">{t('bateekh does not make religious rulings. It shows what each source says.')}</T>
        </Card>

        {FLAGS.legacyCloud && auth.session && (
          <Card style={{ padding: 0, gap: 0 }}>
            <Row icon="trash" title={t("Delete my account")} danger onPress={confirmDelete} />
          </Card>
        )}
        <T v="small" style={{ textAlign: 'center' }}>bateekh 2.0 (local)</T>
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
