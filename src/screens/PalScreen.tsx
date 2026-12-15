import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Icon } from '../components/Icon';
import { Pal } from '../components/Pal';
import { Card, Screen, T } from '../components/ui';
import { BADGES, charById, CHARS, EVOLVE, EXCL, isRamadan, ITEMS, xpFor, type Char } from '../game';
import type { Nav } from '../nav';
import { useStore } from '../store';
import { colors } from '../theme';
import { homeMood } from './HomeScreen';

export function PalScreen({ nav }: { nav: Nav }) {
  const st = useStore();
  const ch = charById(st.char);
  const bond = st.bond[st.char] || 0;
  const charOpen = (c: Char) => (c.plus ? st.isPro : c.season ? st.isPro || isRamadan() : st.level >= c.lv);
  const lockText = (c: Char) => (c.plus ? 'bateekh+' : c.season ? 'Ramadan' : `Level ${c.lv}`);

  return (
    <Screen>
      <T v="h1" accessibilityRole="header">Your pal</T>
      <Card style={{ alignItems: 'center' }}>
        <Pal size={190} mood={homeMood(st)} char={st.char} worn={st.worn} extra={st.extra} evolved={st.evolved} label={ch.name} />
        <T v="h1">{ch.name}</T>
        <T v="small">the {ch.kind} · Level {st.level}</T>
        <T style={{ textAlign: 'center' }}>{ch.about}</T>
        <T v="small" style={{ textAlign: 'center' }}>
          {st.evolved ? 'Your pal has evolved and glows with pride.' : `Evolves at level ${EVOLVE}: ${Math.max(0, xpFor(EVOLVE) - st.xp)} XP to go.`}
        </T>
      </Card>

      <T v="h2">Pals</T>
      <View style={s.grid}>
        {CHARS.map((c) => {
          const open = charOpen(c);
          const on = c.id === st.char;
          return (
            <Pressable
              key={c.id}
              accessibilityRole="button"
              accessibilityState={{ selected: on, disabled: !open }}
              accessibilityLabel={`${c.name} the ${c.kind}${open ? '' : `, locked, ${lockText(c)}`}`}
              onPress={() => (open ? st.setChar(c.id) : c.plus || c.season ? nav.go({ name: 'paywall' }) : undefined)}
              style={[s.cell, on && s.cellOn]}
            >
              <View style={{ opacity: open ? 1 : 0.35 }}>
                <Pal size={68} char={c.id} mood="happy" />
              </View>
              <T v="bodyBold" numberOfLines={1}>{c.name}</T>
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

      <T v="h2">Outfits</T>
      <View style={s.grid}>
        <Pressable accessibilityRole="button" accessibilityState={{ selected: !st.worn }} onPress={() => st.wear(null)} style={[s.cell, !st.worn && s.cellOn]}>
          <View style={{ height: 68, justifyContent: 'center' }}><Icon name="close" size={28} color={colors.muted} /></View>
          <T v="bodyBold">None</T>
        </Pressable>
        {ITEMS.map((it) => {
          const open = it.plus ? st.isPro : st.level >= it.lv;
          const on = st.worn === it.id;
          return (
            <Pressable
              key={it.id}
              accessibilityRole="button"
              accessibilityState={{ selected: on, disabled: !open }}
              accessibilityLabel={`${it.name}${open ? '' : `, locked, ${it.plus ? 'bateekh+' : `level ${it.lv}`}`}`}
              onPress={() => (open ? st.wear(it.id) : it.plus ? nav.go({ name: 'paywall' }) : undefined)}
              style={[s.cell, on && s.cellOn]}
            >
              <View style={{ opacity: open ? 1 : 0.35 }}>
                <Pal size={68} char={st.char} worn={it.id} mood="happy" />
              </View>
              <T v="bodyBold" numberOfLines={2} style={{ textAlign: 'center' }}>{it.name}</T>
              {!open && (
                <View style={s.lock}>
                  <Icon name="lock" size={14} />
                  <T v="small">{it.plus ? 'bateekh+' : `Level ${it.lv}`}</T>
                </View>
              )}
            </Pressable>
          );
        })}
      </View>

      <T v="h2">{ch.name}'s exclusives</T>
      <T v="small">Earned by bond: XP you earn while {ch.name} is your pal. Bond now: {bond}.</T>
      <View style={s.grid}>
        {(EXCL[st.char] ?? []).map((it) => {
          const open = bond >= it.bond;
          const on = st.extra === it.id;
          return (
            <Pressable
              key={it.id}
              accessibilityRole="button"
              accessibilityState={{ selected: on, disabled: !open }}
              accessibilityLabel={`${it.name}${open ? '' : `, locked, needs bond ${it.bond}`}`}
              onPress={() => open && st.setExtra(on ? null : it.id)}
              style={[s.cell, on && s.cellOn]}
            >
              <View style={{ opacity: open ? 1 : 0.35 }}>
                <Pal size={68} char={st.char} extra={it.id} mood="happy" />
              </View>
              <T v="bodyBold" numberOfLines={2} style={{ textAlign: 'center' }}>{it.name}</T>
              {!open && (
                <View style={s.lock}>
                  <Icon name="lock" size={14} />
                  <T v="small">Bond {it.bond}</T>
                </View>
              )}
            </Pressable>
          );
        })}
      </View>

      <T v="h2">Badges</T>
      <T v="small">{st.badges.length} of {BADGES.length} earned</T>
      <View style={s.grid}>
        {BADGES.map((b) => {
          const got = st.badges.includes(b.id);
          return (
            <View key={b.id} style={[s.badge, got && { backgroundColor: colors.soft }]} accessibilityLabel={`${b.name}: ${b.text}${got ? ', earned' : ', not yet'}`}>
              <View style={[s.medal, { backgroundColor: got ? colors.gold : colors.soft }]}>
                <Icon name={got ? 'star' : 'lock'} size={20} color={got ? colors.ink : colors.muted} />
              </View>
              <T v="bodyBold" style={{ textAlign: 'center', color: got ? colors.ink : colors.muted }} numberOfLines={2}>{b.name}</T>
              <T v="small" style={{ textAlign: 'center' }} numberOfLines={3}>{b.text}</T>
            </View>
          );
        })}
      </View>
    </Screen>
  );
}

const s = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  cell: { width: '31%', flexGrow: 1, maxWidth: '32%', alignItems: 'center', gap: 4, padding: 10, borderRadius: 18, borderWidth: 2.5, borderColor: colors.line, backgroundColor: colors.card, boxShadow: `2px 2px 0px 0px ${colors.ink}` },
  cellOn: { backgroundColor: colors.green },
  lock: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  badge: { width: '31%', flexGrow: 1, maxWidth: '32%', alignItems: 'center', gap: 4, padding: 10, borderRadius: 18, borderWidth: 2.5, borderColor: colors.line, backgroundColor: colors.card, boxShadow: `2px 2px 0px 0px ${colors.ink}` },
  medal: { width: 44, height: 44, borderRadius: 22, borderWidth: 2.5, borderColor: colors.line, alignItems: 'center', justifyContent: 'center' },
});
