import * as Clipboard from 'expo-clipboard';
import React, { useCallback, useEffect, useState } from 'react';
import { Alert, RefreshControl, ScrollView, Share, StyleSheet, View } from 'react-native';
import { createFamily, familyBoard, joinFamily, leaveFamily, myFamily, type BoardRow, type FamilyInfo } from '../api/backend';
import { Pal } from '../components/Pal';
import { Btn, Card, Field, Header, T } from '../components/ui';
import { formatMoney } from '../money';
import type { Nav } from '../nav';
import { useStore } from '../store';
import { colors } from '../theme';
import { t } from '../i18n';
import { niceError } from '../errors';

export function FamilyScreen({ nav }: { nav: Nav }) {
  const st = useStore();
  const [fam, setFam] = useState<FamilyInfo | null | undefined>(undefined);
  const [board, setBoard] = useState<BoardRow[]>([]);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const f = await myFamily();
      setFam(f);
      setBoard(f ? await familyBoard() : []);
    } catch {
      setFam(null);
    }
  }, []);
  useEffect(() => {
    load();
  }, []);

  async function act(fn: () => Promise<unknown>) {
    setBusy(true);
    try {
      await fn();
      await load();
    } catch (e: any) {
      Alert.alert(t('Something went wrong'), niceError(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={{ flex: 1 }}>
      <Header title={t("Family circle")} onBack={nav.back} />
      <ScrollView contentContainerStyle={{ padding: 20, gap: 16 }} refreshControl={<RefreshControl refreshing={fam === undefined} onRefresh={load} />} keyboardShouldPersistTaps="handled">
        {fam === null && (
          <>
            <Card tint={colors.greenCard}>
              <T v="h3">{t("Scan together")}</T>
              <T>{t("A family circle has up to 6 people. See who scanned the most this week and how much you kept from boycotted brands together.")}</T>
            </Card>
            <Card>
              <T v="h3">{t("Join with a code")}</T>
              <Field value={code} onChangeText={(t) => setCode(t.toUpperCase())} placeholder={t("Invite code")} autoCapitalize="characters" maxLength={12} />
              <Btn label={t("Join")} busy={busy} disabled={code.trim().length < 4} onPress={() => act(() => joinFamily(code))} />
            </Card>
            <Card>
              <T v="h3">{t("Start your own")}</T>
              <T>{t("Starting a circle is part of the family plan.")}</T>
              {st.isPro ? (
                <Btn label={t("Create family circle")} busy={busy} onPress={() => act(createFamily)} />
              ) : (
                <Btn label={t("See the family plan")} kind="secondary" onPress={() => nav.go({ name: 'paywall' })} />
              )}
            </Card>
          </>
        )}

        {fam && (
          <>
            <Card tint={colors.greenCard}>
              <T v="label">{t("Invite code")}</T>
              <T v="hero" selectable style={{ letterSpacing: 4 }}>{fam.invite_code}</T>
              <T v="small">{t('{n} of 6 people', { n: fam.members })}</T>
              <View style={{ flexDirection: 'row', gap: 10 }}>
                <Btn label={t("Copy")} icon="copy" kind="secondary" small onPress={() => Clipboard.setStringAsync(fam.invite_code)} style={{ flex: 1 }} />
                <Btn label={t("Invite")} icon="share" small onPress={() => Share.share({ message: t('Join my bateekh family circle 🍉 Code: {code}', { code: fam.invite_code }) })} style={{ flex: 1 }} />
              </View>
            </Card>

            <T v="h2">{t("This week")}</T>
            {board.map((m, i) => (
              <View key={m.user_id} style={[s.row, m.is_me && { backgroundColor: colors.soft }]}>
                <T v="h2" style={{ width: 26 }}>{i + 1}</T>
                <Pal size={48} char={m.pal_char} mood={i === 0 ? 'excited' : 'happy'} />
                <View style={{ flex: 1 }}>
                  <T v="bodyBold">{m.is_me ? t('You') : m.display_name}</T>
                  <T v="small">{t('{n} scans · kept {x}', { n: m.scans_week, x: formatMoney(m.kept_week, st.currency) })}</T>
                </View>
              </View>
            ))}

            <Btn
              label={t("Leave circle")}
              kind="secondary"
              small
              onPress={() =>
                Alert.alert(t('Leave this family circle?'), fam.is_owner ? t('You started this circle. Others can stay in it.') : undefined, [
                  { text: t('Cancel'), style: 'cancel' },
                  { text: t('Leave'), style: 'destructive', onPress: () => act(() => leaveFamily(fam.id)) },
                ])
              }
            />
          </>
        )}
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: 18, borderWidth: 2.5, borderColor: colors.line, backgroundColor: colors.card, boxShadow: `2px 2px 0px 0px ${colors.shadow}` },
});
