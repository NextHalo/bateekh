import React, { useEffect, useState } from 'react';
import { Image, Pressable, StyleSheet, View } from 'react-native';
import { globalKeptTotal } from '../api/backend';
import { DEMO, DEMO_GLOBAL_BASE } from '../demo';
import { Slice } from '../components/Pal';
import { BoycottPill, Card, Screen, StatusPill, T } from '../components/ui';
import { formatMoney } from '../money';
import type { Nav } from '../nav';
import { boycottOf, halalOf, type ScanRecord } from '../scan';
import { useStore } from '../store';
import { colors } from '../theme';
import { t } from '../i18n';

export function ScanRow({ r, onPress }: { r: ScanRecord; onPress: () => void }) {
  const st = useStore();
  const b = boycottOf(r);
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [s.row, pressed && { transform: [{ translateY: 2 }] }]}>
      {r.imageUrl ? <Image source={{ uri: r.imageUrl }} style={s.thumb} /> : <View style={[s.thumb, { alignItems: 'center', justifyContent: 'center' }]}><Slice size={30} /></View>}
      <View style={{ flex: 1, gap: 4 }}>
        <T v="bodyBold" numberOfLines={1}>{r.name}</T>
        <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
          <StatusPill status={halalOf(r)} />
          {b && <BoycottPill />}
          {r.kept != null && <T v="small">{t('Kept {x}', { x: formatMoney(r.kept, st.currency) })}</T>}
        </View>
      </View>
    </Pressable>
  );
}

export function HistoryScreen({ nav }: { nav: Nav }) {
  const st = useStore();
  const [global, setGlobal] = useState<number | null>(null);
  useEffect(() => {
    if (!DEMO) globalKeptTotal().then(setGlobal).catch(() => {});
  }, []);
  const keptCount = st.history.filter((h) => h.kept != null).length;
  return (
    <Screen>
      <T v="h1" accessibilityRole="header">{t("Your scans")}</T>
      <Card tint={colors.red}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <Slice size={34} />
          <T v="h3">{t("Kept from boycotted brands")}</T>
        </View>
        <T v="hero">{formatMoney(st.keptTotal, st.currency)}</T>
        <T>{keptCount === 1 ? t('1 product put back.') : t('{n} products put back.', { n: keptCount })} {t('Everyone on bateekh:')} <T v="bodyBold">{DEMO ? formatMoney(DEMO_GLOBAL_BASE + st.keptTotal, st.currency) : global == null ? '…' : formatMoney(global, st.currency)}</T></T>
      </Card>
      {st.history.length === 0 ? (
        <Card><T>{t("No scans yet. Tap Scan to check your first product.")}</T></Card>
      ) : (
        st.history.map((h) => <ScanRow key={h.id} r={h} onPress={() => nav.go({ name: 'result', id: h.id })} />)
      )}
    </Screen>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: 18, borderWidth: 2.5, borderColor: colors.line, backgroundColor: colors.card, boxShadow: `2px 2px 0px 0px ${colors.ink}` },
  thumb: { width: 52, height: 52, borderRadius: 12, borderWidth: 1.5, borderColor: colors.line, backgroundColor: colors.soft },
});
