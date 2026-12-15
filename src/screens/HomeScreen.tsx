import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { globalKeptTotal } from '../api/backend';
import { Icon } from '../components/Icon';
import { Pal, Slice, type Mood } from '../components/Pal';
import { Bubble, Btn, Card, Screen, T } from '../components/ui';
import { charById } from '../game';
import { formatMoney } from '../money';
import type { Nav } from '../nav';
import { useStore } from '../store';
import { colors } from '../theme';
import { ScanRow } from './HistoryScreen';

export function homeMood(st: ReturnType<typeof useStore>): Mood {
  const last = st.history[0]?.at ?? 0;
  if (!last || Date.now() - last > 2 * 864e5) return 'sleepy';
  return st.streakNow >= 3 ? 'excited' : 'happy';
}

export function HomeScreen({ nav }: { nav: Nav }) {
  const st = useStore();
  const [global, setGlobal] = useState<number | null>(null);
  const ch = charById(st.char);
  const mood = homeMood(st);

  useEffect(() => {
    globalKeptTotal().then(setGlobal).catch(() => {});
  }, [st.keptTotal]);

  const line =
    mood === 'sleepy' ? 'Zzz… scan something to wake me up!' : st.streakNow >= 3 ? `${st.streakNow} days in a row! Keep it going.` : 'What are we checking today?';

  return (
    <Screen>
      <View style={s.top}>
        <T v="h1" accessibilityRole="header">bateekh</T>
        <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
          <View style={s.streak} accessibilityLabel={`Streak: ${st.streakNow} days`}>
            <Icon name="flame" size={18} color={st.streakNow ? '#F08C00' : '#B9B1A6'} />
            <T v="h3">{st.streakNow}</T>
          </View>
        </View>
      </View>

      <Card style={s.hero}>
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 8 }}>
          <Pressable accessibilityRole="button" accessibilityLabel={`${ch.name}, open your pal`} onPress={() => nav.go({ name: 'pal' })}>
            <Pal size={132} mood={mood} char={st.char} worn={st.worn} extra={st.extra} evolved={st.evolved} label={ch.name} />
          </Pressable>
          <View style={{ flex: 1, marginBottom: 24 }}>
            <Bubble text={line} />
          </View>
        </View>
        <View style={{ gap: 6 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <T v="bodyBold">{ch.name} · Level {st.level}</T>
            <T v="small">{st.levelInto} / {st.levelNeed} XP</T>
          </View>
          <View style={s.bar} accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: st.levelNeed, now: st.levelInto }}>
            <View style={[s.fill, { width: `${Math.round((st.levelInto / st.levelNeed) * 100)}%` }]} />
          </View>
        </View>
        <Btn label="Scan a product" icon="scan" onPress={() => nav.go({ name: st.canScan ? 'scan' : 'paywall' })} />
        {!st.isPro && (
          <T v="small" style={{ textAlign: 'center' }}>
            {st.scansLeft > 0 ? `${st.scansLeft} free ${st.scansLeft === 1 ? 'scan' : 'scans'} left` : 'Free scans used. Get Plus for unlimited scans.'}
          </T>
        )}
      </Card>

      <Pressable accessibilityRole="button" onPress={() => nav.go({ name: 'history' })}>
        <Card tint={colors.haramBg} style={{ transform: [{ rotate: '-1deg' }] }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <Slice size={34} />
            <T v="label" style={{ color: colors.ink }}>Kept from boycotted brands</T>
          </View>
          <View style={{ flexDirection: 'row', gap: 12 }}>
            <View style={{ flex: 1 }}>
              <T v="small">You</T>
              <T v="h1">{formatMoney(st.keptTotal, st.currency)}</T>
            </View>
            <View style={{ flex: 1 }}>
              <T v="small">Everyone on bateekh</T>
              <T v="h1">{global == null ? '…' : formatMoney(global, st.currency)}</T>
            </View>
          </View>
          <T v="small">Estimated from shelf prices of products people put back.</T>
        </Card>
      </Pressable>

      {st.history.length > 0 && (
        <View style={{ gap: 10 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <T v="h2">Recent scans</T>
            <Pressable accessibilityRole="button" onPress={() => nav.go({ name: 'history' })} style={{ minHeight: 44, justifyContent: 'center' }}>
              <T v="bodyBold" style={{ textDecorationLine: 'underline' }}>See all</T>
            </Pressable>
          </View>
          {st.history.slice(0, 3).map((h) => (
            <ScanRow key={h.id} r={h} onPress={() => nav.go({ name: 'result', id: h.id })} />
          ))}
        </View>
      )}
    </Screen>
  );
}

const s = StyleSheet.create({
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  streak: { flexDirection: 'row', alignItems: 'center', gap: 4, height: 44, paddingHorizontal: 12, borderRadius: 22, borderWidth: 2, borderColor: colors.line, backgroundColor: colors.card },
  round: { width: 44, height: 44, borderRadius: 22, borderWidth: 2, borderColor: colors.line, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' },
  hero: { gap: 14, backgroundColor: '#F1F8E9' },
  bar: { height: 14, borderRadius: 7, borderWidth: 2, borderColor: colors.line, backgroundColor: colors.card, overflow: 'hidden' },
  fill: { height: '100%', backgroundColor: colors.green },
});
