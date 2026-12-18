// What everyone using bateekh has put back: the community total next to your own.
import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { communityTotal, type CommunityTotal } from '../api/insights';
import { t } from '../i18n';
import { formatMoney } from '../money';
import { useStore } from '../store';
import { colors } from '../theme';
import { Slice } from './Pal';
import { Card, T } from './ui';

export function CommunityPutBack() {
  const st = useStore();
  const [c, setC] = useState<CommunityTotal | null>(null);
  useEffect(() => {
    let live = true;
    communityTotal().then((v) => live && setC(v));
    return () => {
      live = false;
    };
  }, [st.keptTotal, st.network]);
  if (!c?.products && !(st.keptTotal > 0)) return null;
  return (
    <Card tint={colors.redCard} style={{ gap: 8 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <Slice size={30} />
        <T v="label" style={{ color: colors.ink }}>{t('Put back by the bateekh community')}</T>
      </View>
      {c && c.products > 0 ? (
        <>
          <T v="h1" style={{ color: colors.ink }}>{formatMoney(c.total_aud, st.currency)}</T>
          <T v="small" style={{ color: colors.ink }}>
            {t('{p} boycotted products put back by {n} people.', { p: c.products.toLocaleString(), n: c.people.toLocaleString() })}
          </T>
        </>
      ) : (
        <T v="small" style={{ color: colors.ink }}>{t('The community total shows here once you’re online.')}</T>
      )}
      {st.keptTotal > 0 && (
        <View style={{ borderTopWidth: 1.5, borderTopColor: colors.ink, paddingTop: 8, flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
          <T v="bodyBold" style={{ color: colors.ink }}>{t('Your part')}</T>
          <T v="bodyBold" style={{ color: colors.ink }}>{formatMoney(st.keptTotal, st.currency)}</T>
        </View>
      )}
      <T v="small" style={{ color: colors.ink }}>{t('Estimated from the prices people confirmed when putting products back. Not money saved.')}</T>
    </Card>
  );
}
