// Home: one clear job, scanning, with what needs your attention right under it. Pal progress,
// challenges and impact come after shopping tasks. Empty sections are hidden.
import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { lists as allLists, listPantry } from '../db/repo';
import { niceError } from '../errors';
import { scanBarcode, scanSample, assessmentOf, isNonFood } from '../scan';
import { SAMPLES } from '../demo';
import { halalOf } from '../halal/verdict';
import { Icon } from '../components/Icon';
import { Pal, Slice, type Mood } from '../components/Pal';
import { Bubble, Btn, Card, Pill, Screen, T, Wordmark } from '../components/ui';
import { charById } from '../game';
import { formatMoney } from '../money';
import { marketName } from '../markets';
import { MysteryPal } from '../catch/Mystery';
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
  const ch = charById(st.char);
  const mood = homeMood(st);
  const [activeList, setActiveList] = useState<{ id: string; name: string; total: number; done: number } | null>(null);
  const [swaps, setSwaps] = useState<{ id: string; name: string; swap: string }[]>([]);

  useEffect(() => {
    if (!st.db) return;
    allLists(st.db).then((ls) => setActiveList(ls.find((l) => l.total > l.done) ?? null));
    listPantry(st.db).then((p) => setSwaps(p.filter((i) => i.preferred_swap).slice(0, 3).map((i) => ({ id: i.id, name: i.name, swap: i.preferred_swap! }))));
  }, [st.db, st.dataVersion]);

  const real = st.history.filter((h) => h.kind !== 'demo');
  const fresh = real.length === 0;
  // Products to look at again: the latest scans whose ingredient check found something or couldn't finish.
  const review = st.history
    .filter((h) => h.kind !== 'demo' && !isNonFood(h))
    .slice(0, 30)
    .filter((h) => {
      const v = halalOf(h).verdict;
      return v === 'not-halal' || v === 'doubtful' || v === 'unknown' || assessmentOf(h, st.avoidAll)?.state === 'flagged';
    })
    .slice(0, 3);

  const line = fresh ? t('Salaam! Scan something and I’ll tell you if it’s halal.') : mood === 'sleepy' ? t('Zzz… scan something to wake me up!') : st.streakNow >= 3 ? t('{n} days in a row! Keep it going.', { n: st.streakNow }) : t('What are we checking today?');

  return (
    <Screen style={{ gap: 20 }}>
      <View style={s.top}>
        <Wordmark size={30} />
        <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
          {st.streakNow > 0 && (
            <View style={s.streak} accessibilityLabel={t('Streak: {n} days', { n: st.streakNow })}>
              <Icon name="flame" size={18} color="#F08C00" />
              <T v="bodyBold">{st.streakNow}</T>
            </View>
          )}
          <Pressable accessibilityRole="button" accessibilityLabel={st.plusDemo ? t('bateekh+ is active') : t('Get bateekh+')} onPress={() => nav.go({ name: 'paywall' })} style={s.plusChip}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
              <Icon name="star" size={16} />
              <T v="bodyBold" style={{ fontSize: 14 }}>{st.plusDemo ? 'bateekh+' : t('Get bateekh+')}</T>
            </View>
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel={st.unread ? t('Watched products, {n} new changes', { n: st.unread }) : t('Watched products')} onPress={() => nav.go({ name: 'inbox' })} style={s.round}>
            <Icon name="inbox" size={20} />
            {st.unread > 0 && <View style={s.badge}><T v="small" style={{ color: colors.cream, fontSize: 11, lineHeight: 13 }}>{st.unread > 9 ? '9+' : st.unread}</T></View>}
          </Pressable>
        </View>
      </View>

      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Pressable accessibilityRole="button" accessibilityLabel={t('{name}, open your pal', { name: ch.name })} onPress={() => nav.go({ name: 'pal' })}>
          <Pal size={64} mood={mood} char={st.char} worn={st.worn} extra={st.extra} evolved={st.evolved} label={ch.name} />
        </Pressable>
        <View style={{ flex: 1 }}>
          <Bubble text={line} />
        </View>
      </View>

      <Btn label={t('Scan for halal')} kind="scan" icon="scan" onPress={() => nav.go({ name: 'scan' })} />
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <View style={{ flex: 1 }}><Btn label={t('Search')} icon="search" kind="secondary" small onPress={() => nav.go({ name: 'explore' })} /></View>
        <View style={{ flex: 1 }}><Btn label={t('Label')} icon="edit" kind="secondary" small onPress={() => nav.go({ name: 'manual' })} /></View>
        <View style={{ flex: 1 }}><Btn label={t('Ask')} icon="chat" kind="secondary" small onPress={() => nav.go({ name: 'ask' })} /></View>
      </View>

      <Pressable accessibilityRole="button" onPress={() => nav.go({ name: 'game' })}>
        <Card tint="#FFF3C4" style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <MysteryPal size={44} label={t('This month’s 1-of-1 golden pal')} />
          <View style={{ flex: 1 }}>
            <T v="bodyBold">{t('Catch the Halal')}</T>
            <T v="small">{t('Play, earn XP, and win this month’s 1-of-1 golden pal')}</T>
          </View>
          <Icon name="chevron" size={18} color={colors.muted} />
        </Card>
      </Pressable>

      {st.travel && (
        <Pressable accessibilityRole="button" onPress={() => nav.go({ name: 'travel' })}>
          <Card tint={colors.soft} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <Icon name="map" size={22} />
            <View style={{ flex: 1 }}>
              <T v="bodyBold">{t('Travelling in {x}', { x: marketName(st.travel.dest) ?? '' })}</T>
              <T v="small">{t('Label words and questions to ask')}</T>
            </View>
            <Icon name="chevron" size={18} color={colors.muted} />
          </Card>
        </Pressable>
      )}

      {fresh && (
        <Card tint={colors.soft}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Pill label={t('Demo')} />
            <T v="bodyBold" style={{ flex: 1 }}>{t('See an example result')}</T>
          </View>
          <T v="small">{t('A made-up product, so you can see what a result looks like before you scan.')}</T>
          <Btn
            small
            kind="secondary"
            label={t('Open the example')}
            onPress={() => {
              const r = scanSample(SAMPLES[0]);
              st.addScan(r);
              nav.go({ name: 'result', id: r.id });
            }}
          />
        </Card>
      )}

      {st.pending.length > 0 && <PendingCard nav={nav} />}

      {st.unread > 0 && (
        <Card tint={colors.doubtBg}>
          <T v="bodyBold">{t('{n} new changes', { n: st.unread })}</T>
          <T v="small">{t('Some products you watch have changed.')}</T>
          <Btn small kind="secondary" icon="inbox" label={t('See what changed')} onPress={() => nav.go({ name: 'inbox' })} />
        </Card>
      )}

      {review.length > 0 && (
        <Section title={t('Worth another look')} action={t('See all')} onAction={() => nav.go({ name: 'pantry', segment: 'history' })}>
          {review.map((h) => <ScanRow key={h.id} r={h} onPress={() => nav.go({ name: 'result', id: h.id })} />)}
        </Section>
      )}

      {activeList && (
        <Pressable accessibilityRole="button" onPress={() => nav.go({ name: 'list', id: activeList.id })}>
          <Card>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <T v="h3" style={{ flex: 1 }} numberOfLines={1}>{activeList.name}</T>
              <T v="small">{t('{a} of {b} ticked', { a: activeList.done, b: activeList.total })}</T>
            </View>
            <View style={s.bar} accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: activeList.total, now: activeList.done }}>
              <View style={[s.fill, { width: `${Math.round((activeList.done / activeList.total) * 100)}%` }]} />
            </View>
          </Card>
        </Pressable>
      )}

      {!fresh && (
        <Section title={t('Recent scans')} action={t('See all')} onAction={() => nav.go({ name: 'pantry', segment: 'history' })}>
          {real.slice(0, 3).map((h) => <ScanRow key={h.id} r={h} onPress={() => nav.go({ name: 'result', id: h.id })} />)}
        </Section>
      )}

      {swaps.length > 0 && (
        <Section title={t('Your swaps')}>
          {swaps.map((x) => (
            <Pressable key={x.id} accessibilityRole="button" onPress={() => nav.go({ name: 'pantryItem', id: x.id })}>
              <Card style={{ gap: 2 }}>
                <T v="bodyBold">{x.swap}</T>
                <T v="small">{t('instead of {x}', { x: x.name })}</T>
              </Card>
            </Pressable>
          ))}
        </Section>
      )}

      {/* Progress and fun, after the shopping tasks. */}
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
        <View style={{ gap: 6 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <T v="small">{ch.name} · {t('Level {n}', { n: st.level })}</T>
            <T v="small">{'\u2066' + `${st.levelInto} / ${st.levelNeed} XP` + '\u2069'}</T>
          </View>
          <View style={s.bar} accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: st.levelNeed, now: st.levelInto }}>
            <View style={[s.fill, { width: `${Math.round((st.levelInto / st.levelNeed) * 100)}%` }]} />
          </View>
        </View>
      </Card>

      {st.keptTotal > 0 && (
        <Card tint={colors.red}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <Slice size={30} />
            <T v="label" style={{ color: colors.ink }}>{t('Estimated value put back')}</T>
          </View>
          <T v="h1">{formatMoney(st.keptTotal, st.currency)}</T>
          <T v="small" style={{ color: colors.ink }}>{t('From the prices you confirmed when putting products back. Not money saved.')}</T>
        </Card>
      )}
    </Screen>
  );
}

function Section({ title, action, onAction, children }: { title: string; action?: string; onAction?: () => void; children: React.ReactNode }) {
  return (
    <View style={{ gap: 10 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <T v="h2">{title}</T>
        {action && (
          <Pressable accessibilityRole="button" onPress={onAction} style={{ minHeight: 44, justifyContent: 'center' }}>
            <T v="bodyBold" style={{ textDecorationLine: 'underline' }}>{action}</T>
          </Pressable>
        )}
      </View>
      {children}
    </View>
  );
}

const s = StyleSheet.create({
  plusChip: { minHeight: 40, paddingHorizontal: 12, borderRadius: 20, borderWidth: 2.5, borderColor: colors.line, backgroundColor: '#FFE08A', justifyContent: 'center' },
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  streak: { flexDirection: 'row', alignItems: 'center', gap: 4, height: 44, paddingHorizontal: 12, borderRadius: 22, borderWidth: 2.5, borderColor: colors.line, backgroundColor: colors.card },
  round: { width: 44, height: 44, borderRadius: 22, borderWidth: 2.5, borderColor: colors.line, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' },
  badge: { position: 'absolute', top: -6, right: -6, minWidth: 20, height: 20, borderRadius: 10, paddingHorizontal: 4, backgroundColor: colors.redText, borderWidth: 1.5, borderColor: colors.line, alignItems: 'center', justifyContent: 'center' },
  bar: { height: 14, borderRadius: 7, borderWidth: 2, borderColor: colors.line, backgroundColor: colors.soft, overflow: 'hidden' },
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
        <View key={p.barcode} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <T v="bodyBold" style={{ flex: 1, minWidth: 120 }} selectable>{p.barcode}</T>
          <Btn label={t('Retry')} small kind="secondary" busy={busy === p.barcode} onPress={() => retry(p.barcode)} />
          <Btn label={t('Remove')} small kind="secondary" onPress={() => st.removePending(p.barcode)} />
        </View>
      ))}
      {msg && <T v="small">{msg}</T>}
    </Card>
  );
}
