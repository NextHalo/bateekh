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
