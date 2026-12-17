import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { globalKeptTotal } from '../api/backend';
import { DEMO } from '../demo';
import { FLAGS } from '../flags';
import { niceError } from '../errors';
import { scanBarcode } from '../scan';
import { Icon } from '../components/Icon';
import { Pal, Slice, type Mood } from '../components/Pal';
import { Bubble, Btn, Card, Screen, T, Wordmark } from '../components/ui';
import { charById } from '../game';
import { formatMoney } from '../money';
import type { Nav } from '../nav';
import { useStore } from '../store';
import { colors } from '../theme';
import { ScanRow } from './HistoryScreen';
import { t } from '../i18n';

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
    if (FLAGS.legacyCloud && !DEMO) globalKeptTotal().then(setGlobal).catch(() => {});
  }, [st.keptTotal]);

  const line =
    mood === 'sleepy' ? t('Zzz… scan something to wake me up!') : st.streakNow >= 3 ? t('{n} days in a row! Keep it going.', { n: st.streakNow }) : t('What are we checking today?');

  return (
    <Screen>
      <View style={s.top}>
        <Wordmark size={30} />
        <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
          <View style={s.streak} accessibilityLabel={`Streak: ${st.streakNow} days`}>
            <Icon name="flame" size={18} color={st.streakNow ? '#F08C00' : '#B9B1A6'} />
            <T v="h3">{st.streakNow}</T>
          </View>
        </View>
      </View>

      <Card style={s.hero}>
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 8 }}>
          <Pressable accessibilityRole="button" accessibilityLabel={t('{name}, open your pal', { name: ch.name })} onPress={() => nav.go({ name: 'pal' })}>
            <Pal size={132} mood={mood} char={st.char} worn={st.worn} extra={st.extra} evolved={st.evolved} label={ch.name} />
          </Pressable>
          <View style={{ flex: 1, marginBottom: 24 }}>
            <Bubble text={line} />
          </View>
        </View>
        <View style={{ gap: 6 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <T v="bodyBold">{ch.name} · {t('Level {n}', { n: st.level })}</T>
            <T v="small">{'\u2066' + `${st.levelInto} / ${st.levelNeed} XP` + '\u2069'}</T>
          </View>
          <View style={s.bar} accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: st.levelNeed, now: st.levelInto }}>
            <View style={[s.fill, { width: `${Math.round((st.levelInto / st.levelNeed) * 100)}%` }]} />
          </View>
        </View>
        <Btn
          label={t("Scan a product")}
          kind="scan"
          left={<Pal size={46} mood="excited" char="melon" />}
          onPress={() => nav.go({ name: 'scan' })}
        />
        <Btn label={t('Paste a label')} icon="edit" kind="secondary" small onPress={() => nav.go({ name: 'manual' })} />
      </Card>

      {st.pending.length > 0 && <PendingCard nav={nav} />}
      {st.unread > 0 && (
        <Card tint={colors.doubtBg}>
          <T v="bodyBold">{t('{n} new changes', { n: st.unread })}</T>
          <T v="small">{t('Some products you watch have changed.')}</T>
          <Btn small kind="secondary" icon="inbox" label={t('See what changed')} onPress={() => nav.go({ name: 'inbox' })} />
        </Card>
      )}

      <Card>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <T v="h3">{t("Today's challenges")}</T>
          <T v="small">{st.today.filter((c) => c.done).length}/3 · {t('+10 XP each')}</T>
        </View>
        {st.today.map((c) => (
          <View key={c.id} style={s.ch} accessibilityLabel={`${t(c.text)}, ${c.done ? t('done') : `${c.prog}/${c.goal}`}`}>
            <View style={[s.tick, c.done && { backgroundColor: colors.green }]}>{c.done ? <Icon name="check" size={14} color={colors.ink} stroke={3} /> : null}</View>
            <T v="bodyBold" style={{ flex: 1, textDecorationLine: c.done ? 'line-through' : 'none', color: c.done ? colors.muted : colors.ink }}>{t(c.text)}</T>
            {c.goal > 1 && !c.done ? <T v="small">{c.prog}/{c.goal}</T> : null}
          </View>
        ))}
        <T v="small">{t("Finish all three for a +20 XP bonus. New challenges every day.")}</T>
      </Card>

      <Pressable accessibilityRole="button" onPress={() => nav.go({ name: 'history' })}>
        <Card tint={colors.red}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <Slice size={34} />
            <T v="label" style={{ color: colors.ink }}>{t("Estimated value put back")}</T>
          </View>
          <View style={{ flexDirection: 'row', gap: 12 }}>
            <View style={{ flex: 1 }}>
              <T v="small" style={{ color: colors.ink }}>{t("You")}</T>
              <T v="h1">{formatMoney(st.keptTotal, st.currency)}</T>
            </View>
            {FLAGS.legacyCloud && global != null && (
              <View style={{ flex: 1 }}>
                <T v="small" style={{ color: colors.ink }}>{t("Everyone on bateekh")}</T>
                <T v="h1">{formatMoney(global, st.currency)}</T>
              </View>
            )}
          </View>
          <T v="small" style={{ color: colors.ink }}>{t("From the prices you confirmed when putting products back. Not money saved.")}</T>
        </Card>
      </Pressable>

      {st.history.length > 0 && (
        <View style={{ gap: 10 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <T v="h2">{t("Recent scans")}</T>
            <Pressable accessibilityRole="button" onPress={() => nav.go({ name: 'history' })} style={{ minHeight: 44, justifyContent: 'center' }}>
              <T v="bodyBold" style={{ textDecorationLine: 'underline' }}>{t("See all")}</T>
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
  streak: { flexDirection: 'row', alignItems: 'center', gap: 4, height: 44, paddingHorizontal: 14, borderRadius: 22, borderWidth: 2.5, borderColor: colors.line, backgroundColor: colors.card, boxShadow: `2px 2px 0px 0px ${colors.ink}` },
  hero: { gap: 16 },
  bar: { height: 16, borderRadius: 8, borderWidth: 2.5, borderColor: colors.line, backgroundColor: colors.soft, overflow: 'hidden' },
  fill: { height: '100%', backgroundColor: colors.green },
  ch: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 32 },
  tick: { width: 24, height: 24, borderRadius: 12, borderWidth: 2.5, borderColor: colors.line, alignItems: 'center', justifyContent: 'center' },
});

/** Barcodes saved when a lookup failed. Retried only when the person taps Retry. */
function PendingCard({ nav }: { nav: Nav }) {
  const st = useStore();
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  async function retry(code: string) {
    setBusy(code);
    setMsg(null);
    try {
      const r = await scanBarcode(code);
      st.addScan(r);
      nav.go({ name: 'result', id: r.id });
    } catch (e) {
      setMsg(niceError(e));
    } finally {
      setBusy(null);
    }
  }
  return (
    <Card>
      <T v="h3">{t('Waiting to check')}</T>
      {st.pending.slice(0, 5).map((p) => (
        <View key={p.barcode} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <T v="bodyBold" style={{ flex: 1 }} selectable>{p.barcode}</T>
          <Btn label={t('Retry')} small kind="secondary" busy={busy === p.barcode} onPress={() => retry(p.barcode)} />
          <Btn label={t('Remove')} small kind="secondary" onPress={() => st.removePending(p.barcode)} />
        </View>
      ))}
      {msg && <T v="small">{msg}</T>}
    </Card>
  );
}
