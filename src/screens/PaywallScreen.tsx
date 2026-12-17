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
            <PlanTable />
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
  tr: { flexDirection: 'row', borderTopWidth: 1.5, borderTopColor: colors.hairline },
  td: { flex: 1, padding: 8 },
  opt: { minHeight: 48, borderRadius: 24, borderWidth: OUTLINE, borderColor: colors.line, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' },
});

/** Only capabilities that work in this build. Same-device: nothing syncs between phones. */
const ROWS: { label: string; free: string; plus: string; family: string }[] = [
  { label: 'Halal and boycott checks, full evidence', free: '✓', plus: '✓', family: '✓' },
  { label: 'Pantry products', free: '10', plus: 'Unlimited', family: 'Unlimited' },
  { label: 'Watched products', free: '3', plus: 'Unlimited', family: 'Unlimited' },
  { label: 'Shopping lists', free: '1', plus: 'Unlimited', family: 'Unlimited' },
  { label: 'Compare products', free: '2', plus: '4', family: '4' },
  { label: 'Scan several in a row', free: '–', plus: '✓', family: '✓' },
  { label: 'Advanced preferences', free: '–', plus: '✓', family: '✓' },
  { label: 'Household profiles on this phone', free: '–', plus: '–', family: 'Up to 6' },
];

function PlanTable() {
  return (
    <View style={{ borderWidth: 2, borderColor: colors.line, borderRadius: 14, overflow: 'hidden', backgroundColor: colors.card }}>
      <View style={[s.tr, { backgroundColor: colors.soft }]}>
        <T v="small" style={[s.td, { flex: 2 }]}> </T>
        {['Free', 'Plus', 'Family'].map((h) => <T key={h} v="bodyBold" style={s.td}>{t(h)}</T>)}
      </View>
      {ROWS.map((r) => (
        <View key={r.label} style={s.tr}>
          <T v="small" style={[s.td, { flex: 2 }]}>{t(r.label)}</T>
          {[r.free, r.plus, r.family].map((v, i) => <T key={i} v="small" style={s.td}>{t(v)}</T>)}
        </View>
      ))}
      <View style={s.tr}>
        <T v="small" style={[s.td, { flex: 2 }]}>{t('Illustrative price')}</T>
        <T v="small" style={s.td}>{t('Free')}</T>
        <T v="small" style={s.td}>{ILLUSTRATIVE_PRICES.plus.monthly + ' / ' + t('month')}</T>
        <T v="small" style={s.td}>{ILLUSTRATIVE_PRICES.family.monthly + ' / ' + t('month')}</T>
      </View>
      <T v="small" style={{ padding: 8 }}>{t('Family profiles work on one phone. Nothing syncs between phones.')}</T>
    </View>
  );
}

const GATE_TEXT: Record<string, { plan: 'Plus' | 'Family'; text: string }> = {
  'pantry-limit': { plan: 'Plus', text: 'The Free preview keeps up to 10 products in your pantry.' },
  'watch-limit': { plan: 'Plus', text: 'The Free preview watches up to 3 products.' },
  'list-limit': { plan: 'Plus', text: 'The Free preview has one shopping list.' },
  'compare-limit': { plan: 'Plus', text: 'The Free preview compares two products at a time.' },
  'bulk-scan': { plan: 'Plus', text: 'Scanning several in a row is part of Plus.' },
  'advanced-preferences': { plan: 'Plus', text: 'Advanced preferences are part of Plus.' },
  'household-profiles': { plan: 'Family', text: 'Household profiles are part of Family.' },
};

/** Shown in development preview modes only. Dismissing returns to where the person was. */
export function PlanPreviewScreen({ nav, feature }: { nav: Nav; feature: string }) {
  const g = GATE_TEXT[feature] ?? { plan: 'Plus' as const, text: 'This is part of a paid plan in this preview.' };
  return (
    <View style={{ flex: 1 }}>
      <View style={s.top}>
        <RoundBtn icon="close" label={t('Close')} onPress={nav.back} />
      </View>
      <Screen style={{ paddingTop: 0 }}>
        <Card tint={colors.soft}>
          <T v="label">{t('Plan preview (development build)')}</T>
          <T v="h2">{t('Part of {x}', { x: t(g.plan) })}</T>
          <T>{t(g.text)}</T>
          <T v="small">{t('Billing is unavailable: nothing can be bought in this build.')}</T>
        </Card>
        <PlanTable />
        <Btn label={t('Not now')} onPress={nav.back} />
        <Btn kind="secondary" label={t('See plans')} onPress={() => nav.replace({ name: 'paywall' })} />
      </Screen>
    </View>
  );
}
