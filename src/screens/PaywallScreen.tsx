// bateekh+. With a RevenueCat key in the build, plans are bought through the App Store at Apple's
// prices; without one (web preview, test builds) it stays the demo, which takes no payment.
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Linking, Pressable, StyleSheet, View } from 'react-native';
import { PRIVACY_URL } from '../config';
import { buy, demoSubscriptionAllowed, loadOffers, manageSubscription, restore, TERMS_URL, type Offer } from '../purchases';
import { Pal } from '../components/Pal';
import { Btn, Card, chunky, Pill, PlusMark, RoundBtn, Screen, T } from '../components/ui';
import { Icon } from '../components/Icon';
import { successHaptic } from '../haptics';
import { formatMoney } from '../money';
import { scansResetOn, useStore } from '../store';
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

// bateekh+ (demo). Real prices and payments will come through the App Store later; this build
// can't charge anyone. A demo subscription only unlocks the Plus extras on this phone.
const PERKS: { icon: 'scan' | 'map' | 'box' | 'pal' | 'heart' | 'users'; text: string }[] = [
  { icon: 'scan', text: 'Unlimited scans (free: 10 a month)' },
  { icon: 'map', text: 'Travel mode and receipt prices' },
  { icon: 'box', text: 'Unlimited pantry, lists and watched products, and compare 4 at once' },
  { icon: 'pal', text: 'Qamar the moon cat, the Eid outfit and Fanoos all year round' },
  { icon: 'heart', text: 'Support bateekh. 10% of profits go to Palestine' },
  { icon: 'users', text: 'Family: everything in Plus for the whole household' },
];
/** Why bateekh+ opened, when a free limit was reached. */
const REASON: Record<string, string> = {
  'scan-limit': 'You’ve used your 10 free scans this month. bateekh+ scans without limits.',
  'travel-packs': 'Travel mode is part of bateekh+.',
  receipts: 'Receipt prices are part of bateekh+.',
  'pantry-limit': 'The free plan keeps up to 10 products in your pantry.',
  'watch-limit': 'The free plan watches up to 3 products.',
  'list-limit': 'The free plan has one shopping list.',
  'compare-limit': 'The free plan compares two products at a time.',
};
const AUD: Record<'plus' | 'family', Record<'monthly' | 'yearly', number>> = { plus: { monthly: 5.99, yearly: 39.99 }, family: { monthly: 9.99, yearly: 69.99 } };

export function PaywallScreen({ nav, reason }: { nav: Nav; reason?: string }) {
  const st = useStore();
  const [mode, setMode] = useState(planMode());
  const [plan, setPlan] = useState<'plus' | 'family'>('plus');
  const [period, setPeriod] = useState<'monthly' | 'yearly'>('yearly');
  const [checkout, setCheckout] = useState(false);
  const save = Math.round((1 - AUD[plan].yearly / (AUD[plan].monthly * 12)) * 100);
  const price = (p: 'monthly' | 'yearly') => formatMoney(AUD[plan][p], st.currency);
  const active = st.realBilling ? null : st.plusDemo;
  const real = st.realBilling;
  const [offers, setOffers] = useState<Offer[] | null>(null);
  const [offerError, setOfferError] = useState(false);
  const [busy, setBusy] = useState(false);
  const fetchOffers = () => {
    setOfferError(false);
    loadOffers().then(setOffers, () => { setOffers([]); setOfferError(true); });
  };
  useEffect(() => {
    if (real) fetchOffers();
  }, [real]);
  const offer = (p: 'monthly' | 'yearly') => offers?.find((o) => o.plan === plan && o.period === p) ?? null;
  const realPrice = (p: 'monthly' | 'yearly') => offer(p)?.price ?? '…';
  async function subscribe() {
    const o = offer(period);
    if (!o || busy) return;
    setBusy(true);
    const r = await buy(o);
    setBusy(false);
    if (r.active) {
      st.setSub(r.active);
      successHaptic();
      st.say(t('Welcome to bateekh+!'));
    } else if (r.result === 'pending') st.say(t('Your purchase is waiting for approval. bateekh+ unlocks as soon as it goes through.'));
    else if (r.result === 'failed') st.say(t('The purchase didn’t go through. You haven’t been charged.'));
  }
  async function doRestore() {
    setBusy(true);
    try {
      const a = await restore();
      st.setSub(a);
      st.say(a ? t('bateekh+ is back. Welcome!') : t('No bateekh+ subscription was found for this Apple ID.'));
    } catch {
      st.say(t('Couldn’t reach the App Store. Try again in a moment.'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={{ flex: 1 }}>
      <View style={s.top}>
        <RoundBtn icon="close" label={t('Close')} onPress={nav.back} />
      </View>
      <Screen style={{ paddingTop: 0 }}>
        <View style={[s.hero, chunky()]}>
          <View style={s.circle}>
            <Pal size={130} mood="excited" char="melon" worn="crown" label={t('bateekh wearing a crown')} />
          </View>
          <PlusMark size={30} />
          <T style={s.heroText}>{active || st.sub ? t('You’re on bateekh+. Thank you!') : t('Unlock the extras and support bateekh.')}</T>
        </View>

        {reason && REASON[reason] && !active && !st.sub && (
          <Card tint={colors.goldBg}>
            <T v="bodyBold">{t(REASON[reason])}</T>
            {reason === 'scan-limit' && <T v="small">{t('Your free scans come back on {d}.', { d: scansResetOn() })}</T>}
          </Card>
        )}
        <Card style={{ gap: 10 }}>
          {PERKS.map((p) => (
            <View key={p.text} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <View style={s.perkIcon}><Icon name={p.icon} size={18} /></View>
              <T style={{ flex: 1 }}>{t(p.text)}</T>
              {p.icon === 'map' && !active && (
                <Pressable accessibilityRole="button" onPress={() => nav.go({ name: 'travel' })} hitSlop={8} style={{ minHeight: 44, justifyContent: 'center' }}>
                  <T v="small" style={{ textDecorationLine: 'underline' }}>{t('Preview')}</T>
                </Pressable>
              )}
            </View>
          ))}
          <T v="small" style={{ color: colors.muted }}>{t('Every result shows the full halal and boycott evidence, on every plan.')}</T>
        </Card>

        {real && st.sub ? (
          <Card tint={colors.halalBg} style={{ gap: 8 }}>
            <T v="h3">{t('bateekh+ is active')}</T>
            <T v="small">
              {t(st.sub.plan === 'family' ? 'Family' : 'Plus')}
              {st.sub.period ? ', ' + t(st.sub.period === 'yearly' ? 'Yearly' : 'Monthly') : ''}
              {st.sub.until ? '. ' + (st.sub.willRenew ? t('Renews {d}.', { d: new Date(st.sub.until).toLocaleDateString() }) : t('Ends {d}.', { d: new Date(st.sub.until).toLocaleDateString() })) : ''}
            </T>
            <Btn label={t('Choose your pal')} icon="pal" onPress={() => nav.go({ name: 'pal' })} />
            <Btn label={t('Manage subscription')} kind="secondary" small onPress={manageSubscription} />
          </Card>
        ) : real ? (
          <>
            <View style={s.seg} accessibilityRole="radiogroup">
              {(['plus', 'family'] as const).map((p) => (
                <Pressable key={p} accessibilityRole="radio" accessibilityState={{ checked: plan === p }} onPress={() => setPlan(p)} style={[s.segBtn, plan === p && s.segOn]}>
                  <T v="bodyBold" style={{ color: plan === p ? colors.cream : colors.ink }}>{t(p === 'plus' ? 'Plus' : 'Family')}</T>
                </Pressable>
              ))}
            </View>
            {plan === 'family' && <T v="small" style={{ textAlign: 'center' }}>{t('Share bateekh+ with up to 5 family members through Apple Family Sharing.')}</T>}
            {offers === null ? (
              <ActivityIndicator color={colors.ink} style={{ marginVertical: 20 }} />
            ) : !offer('monthly') && !offer('yearly') ? (
              <Card tint={colors.doubtBg} style={{ gap: 8 }}>
                <T v="small">{offerError ? t('Couldn’t load prices from the App Store.') : t('This plan isn’t available yet.')}</T>
                <Btn small kind="secondary" icon="refresh" label={t('Try again')} onPress={fetchOffers} />
              </Card>
            ) : (
              (['yearly', 'monthly'] as const).filter((p) => offer(p)).map((p) => (
                <Pressable key={p} accessibilityRole="radio" accessibilityState={{ checked: period === p }} onPress={() => setPeriod(p)} style={[s.planCard, period === p && s.planOn, chunky(period === p ? 4 : 0)]}>
                  <View style={[s.radio, period === p && s.radioOn]}>{period === p && <View style={s.radioDot} />}</View>
                  <View style={{ flex: 1 }}>
                    <T v="bodyBold">{t(p === 'yearly' ? 'Yearly' : 'Monthly')}</T>
                    <T v="small">{p === 'yearly' ? (offer('yearly')!.pricePerMonth ? t('{x} a year · {m} a month', { x: realPrice('yearly'), m: offer('yearly')!.pricePerMonth! }) : t('{x} a year', { x: realPrice('yearly') })) : t('{x} a month', { x: realPrice('monthly') })}</T>
                  </View>
                  {p === 'yearly' && <Pill label={t('Best value')} bg="#FFD166" shadow={false} />}
                </Pressable>
              ))
            )}
            <Btn label={busy ? t('One moment…') : t('Subscribe to bateekh+')} kind="scan" disabled={busy || !offer(period)} onPress={subscribe} />
            <Pressable accessibilityRole="button" onPress={doRestore} disabled={busy} style={{ minHeight: 44, alignItems: 'center', justifyContent: 'center' }}>
              <T v="bodyBold" style={{ textDecorationLine: 'underline' }}>{t('Restore purchases')}</T>
            </Pressable>
            <T v="small" style={{ textAlign: 'center', color: colors.muted }}>
              {t('Payment is charged to your Apple ID. The subscription renews automatically unless you cancel at least 24 hours before the end of the period. Manage or cancel in your App Store settings.')}
            </T>
            <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 20 }}>
              <Pressable accessibilityRole="link" onPress={() => Linking.openURL(TERMS_URL).catch(() => {})} style={{ minHeight: 44, justifyContent: 'center' }}>
                <T v="small" style={{ textDecorationLine: 'underline' }}>{t('Terms of Use')}</T>
              </Pressable>
              <Pressable accessibilityRole="link" onPress={() => Linking.openURL(PRIVACY_URL).catch(() => {})} style={{ minHeight: 44, justifyContent: 'center' }}>
                <T v="small" style={{ textDecorationLine: 'underline' }}>{t('Privacy policy')}</T>
              </Pressable>
            </View>
          </>
        ) : active ? (
          <Card tint={colors.halalBg}>
            <T v="h3">{t('bateekh+ is active (demo)')}</T>
            <T v="small">{t('{plan}, {period}. Started {d}.', { plan: t(active.plan === 'plus' ? 'Plus' : 'Family'), period: t(active.period === 'yearly' ? 'Yearly' : 'Monthly'), d: new Date(active.since).toLocaleDateString() })}</T>
            <Btn label={t('Choose your pal')} icon="pal" onPress={() => nav.go({ name: 'pal' })} />
            <Btn label={t('End demo subscription')} kind="secondary" small onPress={() => st.endPlusDemo()} />
          </Card>
        ) : (
          <>
            <View style={s.seg} accessibilityRole="radiogroup">
              {(['plus', 'family'] as const).map((p) => (
                <Pressable key={p} accessibilityRole="radio" accessibilityState={{ checked: plan === p }} onPress={() => setPlan(p)} style={[s.segBtn, plan === p && s.segOn]}>
                  <T v="bodyBold" style={{ color: plan === p ? colors.cream : colors.ink }}>{t(p === 'plus' ? 'Plus' : 'Family')}</T>
                </Pressable>
              ))}
            </View>
            {(['yearly', 'monthly'] as const).map((p) => (
              <Pressable key={p} accessibilityRole="radio" accessibilityState={{ checked: period === p }} onPress={() => setPeriod(p)} style={[s.planCard, period === p && s.planOn, chunky(period === p ? 4 : 0)]}>
                <View style={[s.radio, period === p && s.radioOn]}>{period === p && <View style={s.radioDot} />}</View>
                <View style={{ flex: 1 }}>
                  <T v="bodyBold">{t(p === 'yearly' ? 'Yearly' : 'Monthly')}</T>
                  <T v="small">{p === 'yearly' ? t('{x} a year · {m} a month', { x: price('yearly'), m: formatMoney(AUD[plan].yearly / 12, st.currency) }) : t('{x} a month', { x: price('monthly') })}</T>
                </View>
                {p === 'yearly' && <Pill label={plan === 'plus' ? t('Most popular · save {n}%', { n: save }) : t('Save {n}%', { n: save })} bg="#FFD166" shadow={false} />}
              </Pressable>
            ))}
            {demoSubscriptionAllowed() ? (
              <>
                <Btn label={t('Subscribe to bateekh+')} kind="scan" onPress={() => setCheckout(true)} />
                <T v="small" style={{ textAlign: 'center', color: colors.muted }}>{t('Demo: these are example prices. This version of bateekh can’t take payments, so nothing is charged.')}</T>
              </>
            ) : (
              <T v="bodyBold" style={{ textAlign: 'center' }}>{t('bateekh+ is coming soon to this version of the app.')}</T>
            )}
          </>
        )}

        {canSwitchPlans() && (
          <Card tint={colors.soft}>
            <T v="label">{t('Developer preview')}</T>
            <PlanTable />
            {MODES.map((m) => (
              <Pressable key={m.id} accessibilityRole="radio" accessibilityState={{ checked: mode === m.id }} onPress={() => { setPreviewMode(m.id); setMode(m.id); st.refreshPro(); }} style={[s.opt, mode === m.id && { backgroundColor: colors.ink }]}>
                <T v="bodyBold" style={{ color: mode === m.id ? colors.cream : colors.ink }}>{t(m.label)}</T>
              </Pressable>
            ))}
          </Card>
        )}
      </Screen>

      {checkout && (
        <View style={s.sheetWrap}>
          <Pressable style={StyleSheet.absoluteFill} accessibilityLabel={t('Close')} onPress={() => setCheckout(false)} />
          <View style={s.sheet}>
            <Pill label={t('Demo checkout')} bg="#FFD166" shadow={false} />
            <T v="h2">{t('bateekh+ {plan}', { plan: t(plan === 'plus' ? 'Plus' : 'Family') })}</T>
            <T>{period === 'yearly' ? t('{x} a year', { x: price('yearly') }) : t('{x} a month', { x: price('monthly') })}</T>
            <Card tint={colors.doubtBg}>
              <T v="small">{t('This is a demo. No payment is taken and nothing is charged to your Apple ID. It unlocks bateekh+ on this phone so you can try it.')}</T>
            </Card>
            <Btn
              label={t('Start demo subscription')}
              kind="scan"
              onPress={() => {
                st.startPlusDemo(plan, period);
                successHaptic();
                setCheckout(false);
                st.say(t('Welcome to bateekh+!'));
              }}
            />
            <Btn label={t('Cancel')} kind="secondary" onPress={() => setCheckout(false)} />
          </View>
        </View>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  top: { paddingHorizontal: 16, paddingTop: 8, alignItems: 'flex-end' },
  perkIcon: { width: 34, height: 34, borderRadius: 17, backgroundColor: colors.goldBg, borderWidth: 2, borderColor: colors.line, alignItems: 'center', justifyContent: 'center' },
  seg: { flexDirection: 'row', borderWidth: OUTLINE, borderColor: colors.line, borderRadius: 999, overflow: 'hidden', backgroundColor: colors.card },
  segBtn: { flex: 1, minHeight: 46, alignItems: 'center', justifyContent: 'center' },
  segOn: { backgroundColor: colors.ink },
  planCard: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16, borderRadius: radius.card, borderWidth: OUTLINE, borderColor: colors.line, backgroundColor: colors.card },
  planOn: { backgroundColor: colors.goldBg },
  radio: { width: 24, height: 24, borderRadius: 12, borderWidth: 2.5, borderColor: colors.line, alignItems: 'center', justifyContent: 'center' },
  radioOn: { backgroundColor: colors.green },
  radioDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.ink },
  sheetWrap: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: 'rgba(28,28,28,0.45)', justifyContent: 'flex-end' },
  sheet: { backgroundColor: colors.ground, borderTopLeftRadius: 28, borderTopRightRadius: 28, borderWidth: OUTLINE, borderColor: colors.line, padding: 20, paddingBottom: 32, gap: 12 },
  hero: { backgroundColor: colors.greenCard, borderRadius: radius.lg, borderWidth: OUTLINE, borderColor: colors.line, padding: 20, alignItems: 'center', gap: 12 },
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
