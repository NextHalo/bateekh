import React, { useEffect, useState } from 'react';
import { Image, Linking, Pressable, StyleSheet, View } from 'react-native';
import type { HalalStatus } from '../api/halal';
import { estimatePrice } from '../api/prices';
import { REASON_LABELS } from '../boycott';
import { Icon } from '../components/Icon';
import { Pal, Slice, type Mood } from '../components/Pal';
import { Btn, Card, Header, Pill, RoundBtn, Screen, StatusPill, statusStyle, T, Tile } from '../components/ui';
import { formatMoney } from '../money';
import type { Nav } from '../nav';
import { boycottOf, halalOf, type ScanRecord } from '../scan';
import { useStore } from '../store';
import { colors } from '../theme';
import { t } from '../i18n';

export const halalWord = (h: HalalStatus) => t(({ HALAL: 'Halal', HARAM: 'Not halal', MUSHBOOH: 'Doubtful', UNKNOWN: 'Not sure', NOT_FOOD: 'Not food' } as const)[h] ?? 'Not sure');

/** Headline + one-line reason in the brand voice: short, friendly, certain, and always says why. */
export function verdict(r: ScanRecord): { head: string; sub: string; mood: Mood } {
  const h = halalOf(r);
  const b = boycottOf(r);
  const bad = r.ingredients.find((i) => i.status === 'HARAM')?.name;
  const doubt = r.ingredients.find((i) => i.status === 'MUSHBOOH')?.name;
  const swap = b?.entry?.a.length ? ' ' + t("Here's a swap below.") : '';
  if (b && h === 'HALAL') return { head: t('Halal, but on the boycott list'), sub: t('{b} is on the boycott list.', { b: b.name }) + swap, mood: 'worried' };
  if (b && h === 'HARAM') return { head: t('Not halal, and on the boycott list'), sub: t('Best to put this one back.'), mood: 'worried' };
  if (b) return { head: t('On the boycott list'), sub: t('{b} is on the boycott list.', { b: b.name }) + swap, mood: 'worried' };
  if (h === 'HARAM') return { head: t('Not halal'), sub: bad ? t('Contains {x}.', { x: bad.toLowerCase() }) : r.community[0]?.reason ?? t('One or more ingredients are not halal.'), mood: 'worried' };
  if (h === 'MUSHBOOH')
    return { head: t('Doubtful'), sub: doubt ? t('Not sure yet: {x} can be animal or plant. Check for a halal logo.', { x: doubt }) : t('Not sure yet: some ingredients depend on their source. Check for a halal logo.'), mood: 'thinking' };
  if (h === 'HALAL') return { head: t('Halal ✓ — enjoy.'), sub: t('No doubtful ingredients, and not on the boycott list.'), mood: 'excited' };
  return { head: t('Not sure yet'), sub: t("We couldn't check every ingredient. Look for a halal logo."), mood: 'thinking' };
}

export function ResultScreen({ nav, id }: { nav: Nav; id: string }) {
  const st = useStore();
  const r = st.history.find((h) => h.id === id);
  const [showAll, setShowAll] = useState(false);
  if (!r) {
    return (
      <View style={{ flex: 1 }}>
        <Header onBack={nav.back} />
        <Screen><T>{t("This scan is no longer saved.")}</T></Screen>
      </View>
    );
  }
  const h = halalOf(r);
  const b = boycottOf(r);
  const v = verdict(r);
  const hs = statusStyle(h);
  const flagged = r.ingredients.filter((i) => i.status === 'HARAM' || i.status === 'MUSHBOOH');
  const list = showAll ? r.ingredients : flagged.length ? flagged : r.ingredients.slice(0, 6);

  const share = () => nav.go({ name: 'share', id: r.id });

  return (
    <View style={{ flex: 1 }}>
      <Header
        onBack={nav.back}
        right={
          <RoundBtn icon="share" label={t("Share result")} onPress={share} />
        }
      />
      <Screen style={{ paddingTop: 4 }}>
        <View style={{ flexDirection: 'row', gap: 14, alignItems: 'center' }}>
          {r.imageUrl ? <Image source={{ uri: r.imageUrl }} style={s.photo} accessibilityIgnoresInvertColors /> : <Pal size={84} mood={v.mood} char={st.char} worn={st.worn} extra={st.extra} />}
          <View style={{ flex: 1, gap: 2 }}>
            <T v="h2" numberOfLines={3}>{r.name}</T>
            {r.brand ? <T v="small">{r.brand}</T> : null}
          </View>
        </View>

        <Card tint={b || h === 'HARAM' ? colors.haramBg : h === 'HALAL' ? colors.halalBg : colors.doubtBg} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          {r.imageUrl ? <Pal size={64} mood={v.mood} char={st.char} worn={st.worn} extra={st.extra} /> : null}
          <View style={{ flex: 1 }}>
            <T v="h1">{v.head}</T>
            <T>{v.sub}</T>
          </View>
        </Card>

        <View style={{ flexDirection: 'row', gap: 12, paddingVertical: 4 }}>
          <Tile title={t("Halal")} value={halalWord(h)} bg={hs.bg} fg={hs.fg} tilt={-2.5} />
          <Tile title={t("Boycott")} value={b ? t('Boycott') : t('Not listed')} bg={b ? colors.ink : colors.card} fg={b ? colors.cream : colors.ink} tilt={2.5}>
            {b ? <Slice size={36} /> : null}
          </Tile>
        </View>

        {r.community.length > 0 && (
          <Card tint={colors.soft}>
            <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
              <Icon name="users" size={20} />
              <T v="h3">{t("Reported by the community")}</T>
            </View>
            {r.community.map((c, i) => (
              <T key={i}>
                <T v="bodyBold">{c.kinds.map((k) => (k === 'haram' ? t('Not halal') : t('Boycott'))).join(' + ')}: </T>
                {c.reason}
              </T>
            ))}
            <T v="small">{t("Checked and approved by the bateekh team.")}</T>
          </Card>
        )}

        {b?.entry && <BoycottCard r={r} />}
        {b && <PutBackCard r={r} />}

        {r.ingredients.length > 0 && (
          <Card>
            <T v="h3">{flagged.length && !showAll ? t('Ingredients to check') : t('Ingredients')}</T>
            {list.map((i, n) => (
              <View key={n} style={s.ing}>
                <View style={{ flex: 1 }}>
                  <T v="bodyBold">{i.name}</T>
                  {i.explanation && i.status !== 'HALAL' ? <T v="small" numberOfLines={3}>{i.explanation}</T> : null}
                </View>
                <StatusPill status={i.status} />
              </View>
            ))}
            {r.ingredients.length > list.length || showAll ? (
              <Pressable accessibilityRole="button" onPress={() => {
                if (!showAll) st.progress('ingred');
                setShowAll(!showAll);
              }} style={{ minHeight: 44, justifyContent: 'center' }}>
                <T v="bodyBold" style={{ textDecorationLine: 'underline' }}>{showAll ? t('Show less') : t('Show all {n} ingredients', { n: r.ingredients.length })}</T>
              </Pressable>
            ) : null}
            <T v="small">{t("Ingredient checks by HalalLens. Always look for a trusted halal logo too.")}</T>
          </Card>
        )}

        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Btn label={t("Share")} icon="share" kind="secondary" small onPress={share} style={{ flex: 1 }} />
          <Btn label={t("Report")} icon="flag" kind="secondary" small onPress={() => nav.go({ name: 'report', id: r.id })} style={{ flex: 1 }} />
        </View>
        <Btn label={t("Scan another")} icon="scan" onPress={() => nav.replace({ name: st.canScan ? 'scan' : 'paywall' })} />
      </Screen>
    </View>
  );
}

function BoycottCard({ r }: { r: ScanRecord }) {
  const e = r.boycott!;
  return (
    <Card>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Slice size={30} />
        <T v="h3" style={{ flex: 1 }}>{t('Why {b} is boycotted', { b: e.n })}</T>
      </View>
      {e.o && e.o !== e.n ? <T v="small">{t('Owned by {o}', { o: e.o })}</T> : null}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
        {e.r.map((x) => (
          <Pill key={x} label={t(REASON_LABELS[x] ?? x.replace(/_/g, ' '))} bg={colors.haramBg} fg={colors.haramText} />
        ))}
      </View>
      {e.d ? <T numberOfLines={6}>{e.d}</T> : null}
      {e.a.length > 0 && (
        <View style={{ gap: 6 }}>
          <T v="bodyBold">{t("Try instead")}</T>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
            {e.a.slice(0, 8).map((a) => (
              <Pill key={a} label={a} bg={colors.green} fg={colors.ink} />
            ))}
          </View>
        </View>
      )}
      {e.u ? (
        <Pressable accessibilityRole="link" onPress={() => { if (/^https?:\/\//i.test(e.u!)) Linking.openURL(e.u!); }} style={{ minHeight: 44, justifyContent: 'center' }}>
          <T v="bodyBold" style={{ textDecorationLine: 'underline' }}>{t("Read the source")}</T>
        </Pressable>
      ) : null}
      <T v="small">{t("From the Tech for Palestine boycott list.")}</T>
    </Card>
  );
}

function PutBackCard({ r }: { r: ScanRecord }) {
  const st = useStore();
  const [amount, setAmount] = useState<number | null>(null);
  const [source, setSource] = useState<'open-prices' | 'typical'>('typical');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (r.kept != null) return;
    estimatePrice(r.barcode, r.category).then((p) => {
      setAmount(p.aud);
      setSource(p.source);
    });
  }, [r.id]);

  if (r.kept != null) {
    return (
      <Card tint={colors.halalBg}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Icon name="check" size={22} color={colors.halalText} />
          <T v="h3">{t("You put it back")}</T>
        </View>
        <T>{t('{x} kept from {b}. Total so far: {y}.', { x: formatMoney(r.kept, st.currency), b: boycottOf(r)?.name ?? '', y: formatMoney(st.keptTotal, st.currency) })}</T>
      </Card>
    );
  }

  const step = (d: number) => setAmount((a) => Math.max(0.5, Math.min(200, Math.round(((a ?? 4) + d) * 2) / 2)));
  return (
    <Card tint={colors.soft} style={{ transform: [{ rotate: '-1deg' }] }}>
      <T v="h3">{t("Putting it back?")}</T>
      <T>{t("Count what you didn't spend on this brand.")}</T>
      <View style={s.stepper}>
        <Pressable accessibilityRole="button" accessibilityLabel={t("Less")} onPress={() => step(-0.5)} style={s.stepBtn}>
          <Icon name="minus" size={20} />
        </Pressable>
        <View style={{ flex: 1, alignItems: 'center' }}>
          <T v="h1">{amount == null ? '…' : formatMoney(amount, st.currency)}</T>
          <T v="small">{source === 'open-prices' ? t('Recent shelf price · adjust if needed') : t('Typical price · adjust if needed')}</T>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel={t("More")} onPress={() => step(0.5)} style={s.stepBtn}>
          <Icon name="plus" size={20} />
        </Pressable>
      </View>
      <Btn
        label={t("I put it back")}
        busy={busy}
        disabled={amount == null}
        onPress={async () => {
          setBusy(true);
          await st.putBack(r.id, amount ?? 4);
          setBusy(false);
        }}
      />
    </Card>
  );
}

const s = StyleSheet.create({
  photo: { width: 84, height: 84, borderRadius: 18, borderWidth: 2.5, borderColor: colors.line, backgroundColor: colors.card, boxShadow: `2px 2px 0px 0px ${colors.ink}` },
  ing: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8, borderBottomWidth: 1.5, borderBottomColor: colors.hairline },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  stepBtn: { width: 48, height: 48, borderRadius: 24, borderWidth: 2.5, borderColor: colors.line, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center', boxShadow: `2px 2px 0px 0px ${colors.ink}` },
});
