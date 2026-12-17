// Plans. This build has no billing: everything that works is free, and nothing here can be bought.
// Development builds can preview the planned limits; release builds only see the explanation.
import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Pal } from '../components/Pal';
import { Btn, Card, chunky, PlusMark, RoundBtn, Screen, T } from '../components/ui';
import { canSwitchPlans, ILLUSTRATIVE_PRICES, planMode, setPreviewMode, type PlanMode } from '../entitlements';
import type { Nav } from '../nav';
import { colors, font, OUTLINE, radius } from '../theme';
import { t } from '../i18n';

const MODES: { id: PlanMode; label: string }[] = [
  { id: 'local-full', label: 'Everything (this build)' },
  { id: 'free-preview', label: 'Free preview' },
  { id: 'plus-preview', label: 'Plus preview' },
  { id: 'family-preview', label: 'Family preview' },
];

export function PaywallScreen({ nav }: { nav: Nav }) {
  const [mode, setMode] = useState(planMode());
  return (
    <View style={{ flex: 1 }}>
      <View style={s.top}>
        <RoundBtn icon="close" label={t('Close')} onPress={nav.back} />
      </View>
      <Screen style={{ paddingTop: 0 }}>
        <View style={[s.hero, chunky()]}>
          <View style={s.circle}>
            <Pal size={130} mood="happy" char="melon" worn="crown" label={t('bateekh wearing a crown')} />
          </View>
          <PlusMark size={30} />
          <T style={s.heroText}>{t('Everything in this version of bateekh is free.')}</T>
        </View>
        <Card>
          <T v="h3">{t('Billing unavailable')}</T>
          <T>{t('There is nothing to buy, no trial and no subscription in this build. Scanning and evidence will always be free.')}</T>
        </Card>
        {canSwitchPlans() && (
          <Card tint={colors.soft}>
            <T v="label">{t('Developer preview')}</T>
            <T v="small">{t('Design prices for planning only: Plus {pm}/month or {py}/year; Family {fm}/month or {fy}/year. No checkout.', { pm: ILLUSTRATIVE_PRICES.plus.monthly, py: ILLUSTRATIVE_PRICES.plus.yearly, fm: ILLUSTRATIVE_PRICES.family.monthly, fy: ILLUSTRATIVE_PRICES.family.yearly })}</T>
            {MODES.map((m) => (
              <Pressable key={m.id} accessibilityRole="radio" accessibilityState={{ checked: mode === m.id }} onPress={() => { setPreviewMode(m.id); setMode(m.id); }} style={[s.opt, mode === m.id && { backgroundColor: colors.ink }]}>
                <T v="bodyBold" style={{ color: mode === m.id ? colors.cream : colors.ink }}>{t(m.label)}</T>
              </Pressable>
            ))}
          </Card>
        )}
        <Btn label={t('Back')} onPress={nav.back} />
      </Screen>
    </View>
  );
}

const s = StyleSheet.create({
  top: { paddingHorizontal: 16, paddingTop: 8, alignItems: 'flex-end' },
  hero: { backgroundColor: colors.green, borderRadius: radius.lg, borderWidth: OUTLINE, borderColor: colors.line, padding: 20, alignItems: 'center', gap: 12 },
  circle: { width: 170, height: 170, borderRadius: 85, backgroundColor: colors.cream, borderWidth: OUTLINE, borderColor: colors.line, alignItems: 'center', justifyContent: 'center' },
  heroText: { fontFamily: font.displayMed, fontSize: 20, lineHeight: 26, textAlign: 'center', color: colors.ink },
  opt: { minHeight: 48, borderRadius: 24, borderWidth: OUTLINE, borderColor: colors.line, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' },
});
