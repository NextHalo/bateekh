import React, { useEffect, useState } from 'react';
import { Image, Pressable, StyleSheet, View } from 'react-native';
import { globalKeptTotal } from '../api/backend';
import { DEMO } from '../demo';
import { Slice } from '../components/Pal';
import { Card, Pill, Screen, T } from '../components/ui';
import { FLAGS } from '../flags';
import { boycottMark, boycottWord, ingredientMark, ingredientWord } from '../verdict';
import { formatMoney } from '../money';
import type { Nav } from '../nav';
import { assessmentOf, boycottMatchOf, type ScanRecord } from '../scan';
import { useStore } from '../store';
import { halalOf, VERDICT_MARK, VERDICT_WORD } from '../halal/verdict';
import { verdictColours } from '../verdict';
import { colors } from '../theme';
import { t } from '../i18n';

export function ScanRow({ r, onPress }: { r: ScanRecord; onPress: () => void }) {
  const st = useStore();
  const a = assessmentOf(r, st.avoidAll);
  const b = boycottMatchOf(r);
  const hv = halalOf(r).verdict;
  const look = verdictColours(hv, colors);
  const avoidHit = a?.findings.some((f) => f.source === 'avoid-list');
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [s.row, pressed && { transform: [{ translateY: 2 }] }]}>
      {r.imageUrl ? <Image source={{ uri: r.imageUrl }} style={s.thumb} /> : <View style={[s.thumb, { alignItems: 'center', justifyContent: 'center' }]}><Slice size={30} /></View>}
      <View style={{ flex: 1, gap: 4 }}>
        <T v="bodyBold" numberOfLines={1}>{r.name}</T>
        <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
          {hv !== 'not-food' && r.kind !== 'brand' && <Pill label={`${VERDICT_MARK[hv]} ${t(VERDICT_WORD[hv])}`} bg={look.bg} fg={look.fg} shadow={false} />}
          {avoidHit && <Pill label={'! ' + t('On your avoid list')} bg={colors.haramBg} fg={colors.haramText} shadow={false} />}
          {b.state === 'listed' && <Pill label={`${boycottMark.listed} ${boycottWord(b)}`} fg={colors.cream} bg={colors.boycott} shadow={false} />}
          {r.kind === 'demo' && <Pill label={t('Demo sample')} shadow={false} />}
          {r.kept != null && <T v="small">{t('Put back · est. {x}', { x: formatMoney(r.kept, st.currency) })}</T>}
        </View>
      </View>
    </Pressable>
  );
}

export function HistoryScreen({ nav }: { nav: Nav }) {
  const st = useStore();
  const [global, setGlobal] = useState<number | null>(null);
  useEffect(() => {
    if (FLAGS.legacyCloud && !DEMO) globalKeptTotal().then(setGlobal).catch(() => {});
  }, []);
  const keptCount = st.history.filter((h) => h.kept != null).length;
  return (
    <Screen>
      <T v="h1" accessibilityRole="header">{t("Your scans")}</T>
      <Card tint={colors.redCard}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <Slice size={34} />
          <T v="h3">{t("Estimated value put back")}</T>
        </View>
        <T v="hero">{formatMoney(st.keptTotal, st.currency)}</T>
        <T>{keptCount === 1 ? t('1 product put back.') : t('{n} products put back.', { n: keptCount })} {t('Based on the prices you confirmed. Not money saved.')}</T>
        {FLAGS.legacyCloud && global != null && <T>{t('Everyone on bateekh:')} <T v="bodyBold">{formatMoney(global, st.currency)}</T></T>}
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
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: 18, borderWidth: 2.5, borderColor: colors.line, backgroundColor: colors.card, boxShadow: `2px 2px 0px 0px ${colors.shadow}` },
  thumb: { width: 52, height: 52, borderRadius: 12, borderWidth: 1.5, borderColor: colors.line, backgroundColor: colors.soft },
});
