// Ingredient and E-number guide: everything in bateekh's offline ingredient list, browsable and
// searchable, with what bateekh's halal rules say about each one. Tap for the details screen.
import React, { useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';
import { Field, Header, Pill, T } from '../components/ui';
import { CONCERN_TEXT, allEntries, plainName, type DictEntry } from '../ingredients/dictionary';
import { ruleFor } from '../halal/rules';
import { getLang, t } from '../i18n';
import type { Nav } from '../nav';
import { normKey } from '../text/normalize';
import { colors } from '../theme';

type Tab = 'e' | 'all';
type Item = { id: string; e: string | null; name: string; key: string; status: 'HARAM' | 'MUSHBOOH' | 'note'; why: string };

const eNum = (e: string) => {
  const m = /^E(\d+)([A-Z]*)$/i.exec(e);
  return m ? Number(m[1]) + (m[2] ? m[2].toLowerCase().charCodeAt(0) / 1000 : 0) : 99999;
};

function itemOf(x: DictEntry, lang: string): Item {
  const raw = plainName(x, lang);
  const name = raw.charAt(0).toLocaleUpperCase(lang) + raw.slice(1);
  const hit = ruleFor({ text: plainName(x, 'en'), eNumber: x.e ? x.e.toUpperCase() : null } as any);
  return {
    id: x.id,
    e: x.e ? x.e.toUpperCase() : null,
    name,
    key: normKey([x.e, ...Object.values(x.names).flat()].filter(Boolean).join(' ')),
    status: hit ? hit.status : 'note',
    why: hit ? '' : CONCERN_TEXT[x.concern].title,
  };
}

export function GuideScreen({ nav }: { nav: Nav }) {
  const [tab, setTab] = useState<Tab>('e');
  const [q, setQ] = useState('');
  const lang = getLang();
  const items = useMemo(() => allEntries().map((x) => itemOf(x, lang)), [lang]);
  const list = useMemo(() => {
    const k = normKey(q);
    let l = tab === 'e' ? items.filter((i) => i.e) : items;
    if (k.length >= 2) l = l.filter((i) => i.key.includes(k));
    return [...l].sort((a, b) => (tab === 'e' ? eNum(a.e!) - eNum(b.e!) : a.name.localeCompare(b.name, lang)));
  }, [items, tab, q, lang]);

  return (
    <View style={{ flex: 1 }}>
      <Header title={t('Ingredient guide')} onBack={nav.back} />
      <FlatList
        data={list}
        keyExtractor={(i) => i.id}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        initialNumToRender={20}
        contentContainerStyle={{ padding: 16, paddingBottom: 48, gap: 8 }}
        ListHeaderComponent={
          <View style={{ gap: 12, marginBottom: 4 }}>
            <View style={s.seg} accessibilityRole="tablist">
              {(['e', 'all'] as Tab[]).map((k) => (
                <Pressable key={k} accessibilityRole="tab" accessibilityState={{ selected: tab === k }} onPress={() => setTab(k)} style={[s.segBtn, tab === k && { backgroundColor: colors.ink }]}>
                  <T v="bodyBold" numberOfLines={1} style={{ color: tab === k ? colors.cream : colors.ink }}>{k === 'e' ? t('E-numbers') : t('All ingredients')}</T>
                </Pressable>
              ))}
            </View>
            <Field value={q} onChangeText={setQ} placeholder={tab === 'e' ? t('e.g. E471 or shellac') : t('e.g. gelatin, rennet, carmine')} autoCapitalize="none" autoCorrect={false} accessibilityLabel={t('Search the guide')} />
            <T v="small">{t('{n} entries. Works offline. Tap one for what to ask the maker and which of your scans contain it.', { n: list.length })}</T>
          </View>
        }
        ListEmptyComponent={<T>{t('Nothing in the guide matches that. Try another spelling, or check the whole label.')}</T>}
        ListFooterComponent={<T v="small" style={{ color: colors.muted, marginTop: 12 }}>{t('From the Open Food Facts ingredient list (ODbL), checked with bateekh’s halal rules. Scholars differ on some ingredients.')}</T>}
        renderItem={({ item }) => (
          <Pressable accessibilityRole="button" onPress={() => nav.go({ name: 'ingredient', key: item.id })} style={({ pressed }) => [s.row, pressed && { backgroundColor: colors.soft }]}>
            {item.e ? <View style={s.e}><T v="bodyBold" style={{ fontSize: 13 }}>{item.e}</T></View> : null}
            <T v="bodyBold" style={{ flex: 1 }} numberOfLines={2}>{item.name}</T>
            {item.status === 'HARAM' ? (
              <Pill label={'✕ ' + t('Not halal')} bg={colors.haramBg} fg={colors.haramText} shadow={false} />
            ) : item.status === 'MUSHBOOH' ? (
              <Pill label={'? ' + t('Doubtful')} bg={colors.doubtBg} fg={colors.doubtText} shadow={false} />
            ) : (
              <T v="small" numberOfLines={1} style={{ maxWidth: 120, color: colors.muted }}>{t(item.why)}</T>
            )}
          </Pressable>
        )}
      />
    </View>
  );
}

const s = StyleSheet.create({
  seg: { flexDirection: 'row', gap: 6, padding: 4, borderRadius: 26, borderWidth: 2.5, borderColor: colors.line, backgroundColor: colors.card },
  segBtn: { flex: 1, minHeight: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 52, paddingVertical: 8, paddingHorizontal: 12, borderRadius: 16, borderWidth: 2, borderColor: colors.line, backgroundColor: colors.card },
  e: { minWidth: 56, paddingHorizontal: 6, height: 28, borderRadius: 14, backgroundColor: colors.soft, alignItems: 'center', justifyContent: 'center' },
});
