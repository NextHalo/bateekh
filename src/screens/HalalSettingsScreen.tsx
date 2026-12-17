// Halal settings: the person's own view where scholars differ. Every saved result updates at once.
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Card, Header, Screen, T } from '../components/ui';
import { Icon } from '../components/Icon';
import type { Strictness } from '../halal/rules';
import { t } from '../i18n';
import type { Nav } from '../nav';
import { useStore } from '../store';
import { colors } from '../theme';

type Opt<K extends keyof Strictness> = { value: Strictness[K]; title: string; text: string };

const LEVEL: Opt<'level'>[] = [
  { value: 'standard', title: 'Standard', text: 'Follows the majority view. Vinegar is fine, whatever it was made from.' },
  { value: 'strict', title: 'Strict', text: 'Also flags vinegar made from wine, beer or malt, and alcohol-free beer or wine.' },
];
const SEAFOOD: Opt<'seafood'>[] = [
  { value: 'all', title: 'All seafood is halal', text: 'The view of most schools (Shafi’i, Maliki, Hanbali).' },
  { value: 'fish-only', title: 'Only fish', text: 'The Hanafi view. Shrimp, crab, squid, mussels and other non-fish seafood are flagged.' },
];
const INSECTS: Opt<'insects'>[] = [
  { value: 'doubtful', title: 'Doubtful', text: 'Flag carmine (E120), shellac (E904) and other insect ingredients as doubtful.' },
  { value: 'accept', title: 'Halal', text: 'Treat them as halal, as some scholars do.' },
  { value: 'avoid', title: 'Not halal', text: 'Treat them as not halal, as other scholars do.' },
];

export function HalalSettingsScreen({ nav }: { nav: Nav }) {
  const st = useStore();
  const cur = st.strictness;
  function group<K extends keyof Strictness>(key: K, label: string, opts: Opt<K>[]) {
    return (
      <View style={{ gap: 8 }} accessibilityRole="radiogroup" accessibilityLabel={label}>
        <T v="label">{label}</T>
        {opts.map((o) => {
          const on = cur[key] === o.value;
          return (
            <Pressable key={String(o.value)} accessibilityRole="radio" accessibilityState={{ checked: on }} onPress={() => st.setStrictness({ [key]: o.value } as Partial<Strictness>)}>
              <Card style={on ? { ...s.opt, ...s.on } : s.opt}>
                <View style={[s.dot, on && { backgroundColor: colors.ink }]}>{on && <Icon name="check" size={14} color={colors.cream} stroke={3} />}</View>
                <View style={{ flex: 1, gap: 2 }}>
                  <T v="bodyBold">{t(o.title)}</T>
                  <T v="small">{t(o.text)}</T>
                </View>
              </Card>
            </Pressable>
          );
        })}
      </View>
    );
  }
  return (
    <View style={{ flex: 1 }}>
      <Header title={t('Halal settings')} onBack={nav.back} />
      <Screen>
        <T>{t('Scholars differ on a few things. Choose what you follow, and every result, including ones you saved, updates straight away.')}</T>
        {group('level', t('How strict'), LEVEL)}
        {group('seafood', t('Seafood'), SEAFOOD)}
        {group('insects', t('Insect-based ingredients'), INSECTS)}
        <T v="small" style={{ color: colors.muted }}>{t('Pork, alcohol and blood are always flagged. These settings don’t replace advice from a scholar you trust.')}</T>
      </Screen>
    </View>
  );
}

const s = StyleSheet.create({
  opt: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14 },
  on: { backgroundColor: colors.greenBg },
  dot: { width: 26, height: 26, borderRadius: 13, borderWidth: 2.5, borderColor: colors.line, alignItems: 'center', justifyContent: 'center' },
});
