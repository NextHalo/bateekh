import React from 'react';
import { Image, Pressable, StyleSheet, View } from 'react-native';
import { Icon } from '../components/Icon';
import { Pal } from '../components/Pal';
import { Btn, Card, Header, Screen, T } from '../components/ui';
import { BADGES, championChar, charById, CHARS, EVOLVE, EXCL, isRamadan, ITEMS, xpFor, type Char } from '../game';
import type { Nav } from '../nav';
import { useStore } from '../store';
import { colors } from '../theme';
import { homeMood } from './HomeScreen';
import { t } from '../i18n';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const DASH_THUMB = require('../../assets/dash/thumb.png');

export function PalScreen({ nav }: { nav: Nav }) {
  const st = useStore();
  const ch = charById(st.char);
  const bond = st.bond[st.char] || 0;
  const charOpen = (c: Char) => (c.plus ? st.isPro : c.season ? st.isPro || isRamadan() : st.level >= c.lv);
  const lockText = (c: Char) => (c.plus ? 'bateekh+' : c.season ? t('Ramadan') : t('Level {n}', { n: c.lv }));

  return (
    <View style={{ flex: 1 }}>
    <Header title={t("Your pal")} onBack={nav.back} />
    <Screen style={{ paddingTop: 4 }}>
      <Card style={{ alignItems: 'center' }}>
        <Pal size={190} mood={homeMood(st)} char={st.char} worn={st.worn} extra={st.extra} evolved={st.evolved} label={ch.name} />
        <T v="h1">{ch.name}</T>
        <T v="small">{t('the {k}', { k: t(ch.kind) })} · {t('Level {n}', { n: st.level })}</T>
        <T style={{ textAlign: 'center' }}>{t(ch.about)}</T>
        <T v="small" style={{ textAlign: 'center' }}>
          {st.evolved ? t('Your pal has evolved and glows with pride.') : t('Evolves at level {l}: {n} XP to go.', { l: EVOLVE, n: Math.max(0, xpFor(EVOLVE) - st.xp).toLocaleString() })}
        </T>
      </Card>

      <Card tint={colors.soft} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <Image source={DASH_THUMB} style={{ width: 64, height: 64, borderRadius: 14 }} accessibilityIgnoresInvertColors />
        <View style={{ flex: 1, gap: 6 }}>
          <T v="bodyBold">{t('Bateekh Dash')}</T>
          <T v="small">{t('Run through the old city, collect slices and earn XP for your pal')}</T>
          <Btn label={t('Play')} icon="bolt" small onPress={() => nav.go({ name: 'dash' })} />
        </View>
      </Card>

      <T v="h2">{t("Pals")}</T>
      <View style={s.grid}>
        {[...CHARS, ...st.gameWins.map((m) => championChar('champ-' + m))].map((c) => {
          const open = c.id.startsWith('champ-') || charOpen(c);
          const on = c.id === st.char;
          return (
            <Pressable
              key={c.id}
              accessibilityRole="button"
              accessibilityState={{ selected: on, disabled: !open }}
              accessibilityLabel={`${c.name}, ${t(c.kind)}${open ? '' : ', ' + t('locked') + ', ' + lockText(c)}`}
              onPress={() => (open ? st.setChar(c.id) : c.plus || c.season ? nav.go({ name: 'paywall' }) : undefined)}
              style={[s.cell, on && s.cellOn]}
            >
              <View style={{ opacity: open ? 1 : 0.35 }}>
                <Pal size={68} char={c.id} mood="happy" />
              </View>
              <T v="bodyBold" numberOfLines={1}>{c.id.startsWith('champ-') ? t('Champion {x}', { x: c.name.replace(/^Champion /, '') }) : c.name}</T>
              {!open && (
                <View style={s.lock}>
                  <Icon name="lock" size={14} />
                  <T v="small">{lockText(c)}</T>
                </View>
              )}
            </Pressable>
          );
        })}
      </View>

      <T v="h2">{t("Outfits")}</T>
      <View style={s.grid}>
        <Pressable accessibilityRole="button" accessibilityState={{ selected: !st.worn }} onPress={() => st.wear(null)} style={[s.cell, !st.worn && s.cellOn]}>
          <View style={{ height: 68, justifyContent: 'center' }}><Icon name="close" size={28} color={colors.muted} /></View>
          <T v="bodyBold">{t("None")}</T>
        </Pressable>
        {ITEMS.map((it) => {
          const open = it.plus ? st.isPro : st.level >= it.lv;
          const on = st.worn === it.id;
          return (
            <Pressable
              key={it.id}
              accessibilityRole="button"
              accessibilityState={{ selected: on, disabled: !open }}
              accessibilityLabel={`${t(it.name)}${open ? '' : ', ' + t('locked') + ', ' + (it.plus ? 'bateekh+' : t('Level {n}', { n: it.lv }))}`}
              onPress={() => (open ? st.wear(it.id) : it.plus ? nav.go({ name: 'paywall' }) : undefined)}
              style={[s.cell, on && s.cellOn]}
            >
              <View style={{ opacity: open ? 1 : 0.35 }}>
                <Pal size={68} char={st.char} worn={it.id} mood="happy" />
              </View>
              <T v="bodyBold" numberOfLines={2} style={{ textAlign: 'center' }}>{t(it.name)}</T>
              {!open && (
                <View style={s.lock}>
                  <Icon name="lock" size={14} />
                  <T v="small">{it.plus ? 'bateekh+' : t('Level {n}', { n: it.lv })}</T>
                </View>
              )}
            </Pressable>
          );
        })}
      </View>

      <T v="h2">{t("{name}'s exclusives", { name: ch.name })}</T>
      <T v="small">{t('Earned by bond: XP you earn while {name} is your pal. Bond now: {n}.', { name: ch.name, n: bond })}</T>
      <View style={s.grid}>
        {(EXCL[st.char] ?? []).map((it) => {
          const open = bond >= it.bond;
          const on = st.extra === it.id;
          return (
            <Pressable
              key={it.id}
              accessibilityRole="button"
              accessibilityState={{ selected: on, disabled: !open }}
              accessibilityLabel={`${t(it.name)}${open ? '' : ', ' + t('locked, needs bond {n}', { n: it.bond })}`}
              onPress={() => open && st.setExtra(on ? null : it.id)}
              style={[s.cell, on && s.cellOn]}
            >
              <View style={{ opacity: open ? 1 : 0.35 }}>
                <Pal size={68} char={st.char} extra={it.id} mood="happy" />
              </View>
              <T v="bodyBold" numberOfLines={2} style={{ textAlign: 'center' }}>{t(it.name)}</T>
              {!open && (
                <View style={s.lock}>
                  <Icon name="lock" size={14} />
                  <T v="small">{t('Bond {n}', { n: it.bond })}</T>
                </View>
              )}
            </Pressable>
          );
        })}
      </View>

      <T v="h2">{t("Badges")}</T>
      <T v="small">{t('{n} of {m} earned', { n: st.badges.length, m: BADGES.length })}</T>
      <View style={s.grid}>
        {BADGES.map((b) => {
          const got = st.badges.includes(b.id);
          return (
            <View key={b.id} style={[s.badge, got && { backgroundColor: colors.soft }]} accessibilityLabel={`${t(b.name)}: ${t(b.text)}, ${got ? t('earned') : t('not yet')}`}>
              <View style={[s.medal, { backgroundColor: got ? colors.gold : colors.soft }]}>
                <Icon name={got ? 'star' : 'lock'} size={20} color={got ? colors.ink : colors.muted} />
              </View>
              <T v="bodyBold" style={{ textAlign: 'center', color: got ? colors.ink : colors.muted }} numberOfLines={2}>{t(b.name)}</T>
              <T v="small" style={{ textAlign: 'center' }} numberOfLines={3}>{t(b.text)}</T>
            </View>
          );
        })}
      </View>
    </Screen>
    </View>
  );
}

const s = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  cell: { width: '31%', flexGrow: 1, maxWidth: '32%', alignItems: 'center', gap: 4, padding: 10, borderRadius: 18, borderWidth: 2.5, borderColor: colors.line, backgroundColor: colors.card, boxShadow: `2px 2px 0px 0px ${colors.shadow}` },
  cellOn: { backgroundColor: colors.greenCard },
  lock: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  badge: { width: '31%', flexGrow: 1, maxWidth: '32%', alignItems: 'center', gap: 4, padding: 10, borderRadius: 18, borderWidth: 2.5, borderColor: colors.line, backgroundColor: colors.card, boxShadow: `2px 2px 0px 0px ${colors.shadow}` },
  medal: { width: 44, height: 44, borderRadius: 22, borderWidth: 2.5, borderColor: colors.line, alignItems: 'center', justifyContent: 'center' },
});
