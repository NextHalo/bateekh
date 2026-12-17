// bateekh+ — the subscription. Brand: green block with the pal on a cream circle, the bateekh+ mark,
// pill plan cards, the 10% pledge, one black "Unlock bateekh+" pill.
import React, { useEffect, useState } from 'react';
import { Alert, Pressable, StyleSheet, View } from 'react-native';
import { Icon } from '../components/Icon';
import { Pal } from '../components/Pal';
import { Btn, Card, chunky, PlusMark, RoundBtn, Screen, T } from '../components/ui';
import { CHARITY_NAME, DONATION_PERCENT, FREE_SCANS } from '../config';
import type { Nav } from '../nav';
import { getPlans, purchase, restore, type Plan } from '../purchases';
import { useStore } from '../store';
import { colors, font, OUTLINE, radius } from '../theme';
import { t } from '../i18n';
import { niceError } from '../errors';

const perks = (): [string, string][] => [
  [t('Unlimited scans'), t('Free accounts get {n}.', { n: FREE_SCANS })],
  [t('Every pal and outfit'), t('Qamar the moon cat, Fanoos all year and the Eid outfit.')],
  [t('Family circle'), t('The family plan covers up to 6 people.')],
  [t('Support Palestine'), t('{p}% of our profits go to Palestine.', { p: DONATION_PERCENT })],
];

export function PaywallScreen({ nav }: { nav: Nav }) {
  const st = useStore();
  const [plans, setPlans] = useState<Plan[]>([]);
  const [pick, setPick] = useState<Plan['id']>('yearly');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    getPlans().then(setPlans);
  }, []);

  async function buy() {
    setBusy(true);
    try {
      if (await purchase(pick)) {
        await st.refreshPro();
        nav.back();
      }
    } catch (e: any) {
      Alert.alert(t('Purchase did not finish'), niceError(e));
    } finally {
      setBusy(false);
    }
  }

  const outOfScans = st.scansLeft === 0 && !st.isPro;

  return (
    <View style={{ flex: 1 }}>
      <View style={s.top}>
        <RoundBtn icon="close" label={t("Close")} onPress={nav.back} />
      </View>
      <Screen style={{ paddingTop: 0 }}>
        <View style={[s.hero, chunky()]}>
          <View style={s.circle}>
            <Pal size={150} mood="excited" char="melon" worn="crown" label={t("bateekh wearing a crown")} />
          </View>
          <PlusMark size={34} />
          <T style={s.heroText}>
            {st.isPro ? t("You're on bateekh+. Thank you!") : outOfScans ? t("You've used your free scans. Keep scanning with bateekh+.") : t('Scan without limits and unlock every pal.')}
          </T>
        </View>

        <View style={{ gap: 14 }}>
          {perks().map(([title, text]) => (
            <View key={title} style={s.perk}>
              <View style={[s.tick, chunky(2)]}>
                <Icon name="check" size={16} color={colors.ink} stroke={3} />
              </View>
              <View style={{ flex: 1 }}>
                <T v="bodyBold">{title}</T>
                <T v="small">{text}</T>
              </View>
            </View>
          ))}
        </View>

        {!st.isPro && (
          <View style={{ gap: 14 }} accessibilityRole="radiogroup">
            {plans.map((p) => {
              const on = pick === p.id;
              return (
                <Pressable
                  key={p.id}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: on }}
                  accessibilityLabel={`${t(p.title)}, ${p.price}`}
                  onPress={() => setPick(p.id)}
                  style={[s.plan, on ? [s.planOn, chunky()] : chunky(2)]}
                >
                  <View style={[s.radio, on && s.radioOn]}>{on ? <View style={s.radioDot} /> : null}</View>
                  <View style={{ flex: 1 }}>
                    <T v="h3">{t(p.title)}</T>
                    <T v="small" style={{ color: colors.ink }}>{p.price}</T>
                  </View>
                  {p.badge ? (
                    <View style={[s.badge, p.id === 'family' && { backgroundColor: colors.gold }]}>
                      <T style={s.badgeText}>{t(p.badge)}</T>
                    </View>
                  ) : null}
                </Pressable>
              );
            })}
          </View>
        )}

        <Card style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: colors.soft }}>
          <View style={[s.dot, chunky(2)]}>
            <T style={s.dotText}>{DONATION_PERCENT}%</T>
          </View>
          <View style={{ flex: 1 }}>
            <T style={{ fontFamily: font.display, fontSize: 18, lineHeight: 22 }}>{t('{p}% to Palestine', { p: DONATION_PERCENT })}</T>
            <T v="small">{CHARITY_NAME ? t('Of our profits, every year, through {c}.', { c: CHARITY_NAME }) : t('Of our profits, every year.')}</T>
          </View>
        </Card>

        {st.isPro ? (
          <Btn label={t("Back to scanning")} onPress={nav.back} />
        ) : (
          <Btn label={t("Unlock bateekh+")} busy={busy} onPress={buy} />
        )}
        <Pressable
          accessibilityRole="button"
          style={{ minHeight: 44, alignItems: 'center', justifyContent: 'center' }}
          onPress={async () => {
            const ok = await restore();
            await st.refreshPro();
            Alert.alert(ok ? t('Purchases restored') : t('No purchases found'));
          }}
        >
          <T v="bodyBold" style={{ color: colors.greenDark, textDecorationLine: 'underline' }}>{t("Restore purchases")}</T>
        </Pressable>
        <T v="small" style={{ textAlign: 'center' }}>{t("Renews automatically. Cancel any time in your App Store or Google Play settings.")}</T>
      </Screen>
    </View>
  );
}

const s = StyleSheet.create({
  top: { flexDirection: 'row', justifyContent: 'flex-end', paddingHorizontal: 16, paddingVertical: 8 },
  hero: { backgroundColor: colors.green, borderRadius: radius.lg, borderWidth: OUTLINE, borderColor: colors.line, padding: 20, alignItems: 'center', gap: 12 },
  circle: { width: 176, height: 176, borderRadius: 88, backgroundColor: colors.cream, borderWidth: OUTLINE, borderColor: colors.line, alignItems: 'center', justifyContent: 'center' },
  heroText: { fontFamily: font.bodyBold, fontSize: 17, lineHeight: 24, color: colors.ink, textAlign: 'center' },
  perk: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  tick: { width: 28, height: 28, borderRadius: 14, backgroundColor: colors.green, borderWidth: OUTLINE, borderColor: colors.line, alignItems: 'center', justifyContent: 'center', marginTop: 2 },
  plan: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 18, paddingVertical: 14, borderRadius: radius.pill, borderWidth: OUTLINE, borderColor: colors.line, backgroundColor: colors.card },
  planOn: { backgroundColor: colors.green },
  radio: { width: 24, height: 24, borderRadius: 12, borderWidth: OUTLINE, borderColor: colors.line, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' },
  radioOn: { backgroundColor: colors.cream },
  radioDot: { width: 12, height: 12, borderRadius: 6, backgroundColor: colors.ink },
  badge: { backgroundColor: colors.red, borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 4, borderWidth: OUTLINE, borderColor: colors.line },
  badgeText: { fontFamily: font.bodyBold, fontSize: 11, lineHeight: 14, letterSpacing: 0.3, color: colors.ink, textTransform: 'uppercase' },
  dot: { width: 52, height: 52, borderRadius: 26, backgroundColor: colors.red, borderWidth: OUTLINE, borderColor: colors.line, alignItems: 'center', justifyContent: 'center' },
  dotText: { fontFamily: font.display, fontSize: 16, color: colors.ink },
});
