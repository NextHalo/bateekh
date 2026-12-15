import React, { useEffect, useState } from 'react';
import { Alert, Pressable, StyleSheet, View } from 'react-native';
import { Icon } from '../components/Icon';
import { Pal } from '../components/Pal';
import { Btn, Card, Header, Screen, T } from '../components/ui';
import { CHARITY_NAME, DONATION_PERCENT } from '../config';
import type { Nav } from '../nav';
import { getPlans, purchase, restore, type Plan } from '../purchases';
import { useStore } from '../store';
import { colors } from '../theme';

const PERKS = ['Unlimited scans', 'Qamar the moon cat and the Eid outfit', 'Fanoos the Ramadan lantern, all year', 'Family plan: share with up to 6 people'];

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
      Alert.alert('Purchase did not finish', String(e?.message ?? e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={{ flex: 1 }}>
      <Header title="bateekh Plus" onBack={nav.back} />
      <Screen>
        <View style={{ alignItems: 'center', gap: 6 }}>
          <Pal size={140} mood="excited" char="cat" extra="collar" label="Qamar the moon cat" />
          <T v="h1" style={{ textAlign: 'center' }}>{st.scansLeft === 0 && !st.isPro ? "You've used your free scans" : 'Get bateekh Plus'}</T>
        </View>
        <Card>
          {PERKS.map((p) => (
            <View key={p} style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
              <Icon name="check" size={20} color={colors.halalText} />
              <T v="bodyBold" style={{ flex: 1 }}>{p}</T>
            </View>
          ))}
        </Card>
        {plans.map((p) => {
          const on = pick === p.id;
          return (
            <Pressable key={p.id} accessibilityRole="radio" accessibilityState={{ checked: on }} onPress={() => setPick(p.id)} style={[s.plan, on && s.planOn]}>
              <View style={[s.radio, on && { backgroundColor: colors.ink }]} />
              <View style={{ flex: 1 }}>
                <T v="h3">{p.title}</T>
                <T v="small">{p.price}</T>
              </View>
              {p.badge ? <View style={s.badge}><T v="label" style={{ color: colors.ink }}>{p.badge}</T></View> : null}
            </Pressable>
          );
        })}
        <Card tint={colors.haramBg} style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
          <Icon name="heart" size={24} color={colors.red} />
          <T style={{ flex: 1 }}>
            {DONATION_PERCENT}% of bateekh's profits are donated to Palestine{CHARITY_NAME ? ` through ${CHARITY_NAME}` : ''}.
          </T>
        </Card>
        <Btn label="Continue" busy={busy} onPress={buy} />
        <Pressable
          accessibilityRole="button"
          style={{ minHeight: 44, alignItems: 'center', justifyContent: 'center' }}
          onPress={async () => {
            const ok = await restore();
            await st.refreshPro();
            Alert.alert(ok ? 'Purchases restored' : 'No purchases found');
          }}
        >
          <T v="bodyBold" style={{ textDecorationLine: 'underline' }}>Restore purchases</T>
        </Pressable>
        <T v="small" style={{ textAlign: 'center' }}>Renews automatically. Cancel any time in your App Store or Google Play settings.</T>
      </Screen>
    </View>
  );
}

const s = StyleSheet.create({
  plan: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16, borderRadius: 18, borderWidth: 2, borderColor: colors.line, backgroundColor: colors.card },
  planOn: { backgroundColor: colors.halalBg, borderWidth: 3 },
  radio: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: colors.line },
  badge: { backgroundColor: colors.gold, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 3, borderWidth: 1.5, borderColor: colors.line },
});
