// Tech & apps: companies on the Tech for Palestine tech list, with the alternatives the list names.
// No barcodes here: people find a company by name or by category. Works offline (bundled list).
import React, { useMemo, useState } from 'react';
import { Linking, Pressable, ScrollView, View } from 'react-native';
import { Icon } from '../components/Icon';
import { Card, Field, Header, Pill, Row, Screen, T } from '../components/ui';
import { t } from '../i18n';
import type { Nav } from '../nav';
import { safeLink, searchTech, TECH, TECH_CATEGORIES, TECH_CATEGORY_NAME, TECH_LIST } from '../tech';
import { colors } from '../theme';
import { Chip } from './ExploreScreen';

const listDate = () => new Date(TECH_LIST.date).toLocaleDateString(undefined, { year: 'numeric', month: 'long' });
const open = (u: string | null) => {
  const ok = safeLink(u);
  if (ok) Linking.openURL(ok).catch(() => {});
};

export function TechScreen({ nav, query, category }: { nav: Nav; query?: string; category?: string }) {
  const [q, setQ] = useState(query ?? '');
  const [cat, setCat] = useState<string | null>(category ?? null);
  const hits = useMemo(() => searchTech(q, cat), [q, cat]);

  return (
    <>
      <Header title={t('Tech & apps')} onBack={nav.back} />
      <Screen>
        <Card tint={colors.soft} style={{ gap: 6 }}>
          <T v="bodyBold">{t('Apps, software and tech companies')}</T>
          <T v="small">{t('Services you use don’t have barcodes, so search for them here. Each company shows why the list includes it and alternatives you could switch to.')}</T>
        </Card>
        <Field value={q} onChangeText={setQ} placeholder={t('Company or app, e.g. Wix')} returnKeyType="search" autoCorrect={false} accessibilityLabel={t('Search tech companies')} />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingVertical: 4 }}>
          <Chip label={t('All ({n})', { n: TECH.length })} on={!cat} onPress={() => setCat(null)} />
          {TECH_CATEGORIES.map((c) => (
            <Chip key={c.id} label={`${t(TECH_CATEGORY_NAME[c.id] ?? c.id)} (${c.n})`} on={cat === c.id} onPress={() => setCat(cat === c.id ? null : c.id)} />
          ))}
        </ScrollView>

        {hits.length === 0 ? (
          <Card>
            <T v="bodyBold">{t('"{x}" isn’t on this list.', { x: q.trim() })}</T>
            <T v="small">{t('Not being listed is not an endorsement. Lists only cover the companies their authors have researched.')}</T>
          </Card>
        ) : (
          <Card style={{ padding: 0, gap: 0, overflow: 'hidden' }}>
            {hits.map((c) => (
              <Row
                key={c.n}
                icon="flag"
                title={c.n}
                detail={c.a.length === 1 ? t('1 alternative') : c.a.length ? t('{n} alternatives', { n: c.a.length }) : t(TECH_CATEGORY_NAME[c.c[0]] ?? c.c[0])}
                onPress={() => nav.go({ name: 'techCompany', company: c.n })}
              />
            ))}
          </Card>
        )}

        <T v="small" style={{ color: colors.muted }}>
          {t('Source: {x}, copy from {d}. Used with permission.', { x: TECH_LIST.name, d: listDate() })}
        </T>
        <Pressable accessibilityRole="link" onPress={() => open(TECH_LIST.url)} style={{ minHeight: 44, justifyContent: 'center' }}>
          <T v="small" style={{ textDecorationLine: 'underline' }}>{t('See the list on GitHub')}</T>
        </Pressable>
      </Screen>
    </>
  );
}

export function TechCompanyScreen({ nav, company }: { nav: Nav; company: string }) {
  const c = TECH.find((x) => x.n === company);
  return (
    <>
      <Header title={company} onBack={nav.back} />
      <Screen>
        {!c ? (
          <Card><T>{t('Nothing was found.')}</T></Card>
        ) : (
          <>
            <Card style={{ gap: 10 }}>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                <Pill label={'✕ ' + t('Listed')} bg={colors.haramBg} fg={colors.haramText} />
                {c.c.map((x) => <Pill key={x} label={t(TECH_CATEGORY_NAME[x] ?? x)} shadow={false} />)}
              </View>
              <T v="h2">{c.n}</T>
              {c.d ? (
                <>
                  <T v="label">{t('Why it’s listed, in the list’s words')}</T>
                  <T>{c.d}</T>
                </>
              ) : null}
              {safeLink(c.w) && (
                <Pressable accessibilityRole="link" onPress={() => open(c.w)} style={{ minHeight: 44, justifyContent: 'center' }}>
                  <T v="small" style={{ textDecorationLine: 'underline' }}>{c.w!.replace(/^https:\/\//, '').replace(/\/$/, '')}</T>
                </Pressable>
              )}
            </Card>

            <T v="label">{t('Switch to')}</T>
            {c.a.length === 0 ? (
              <Card><T v="small">{t('The list doesn’t name an alternative for this one yet.')}</T></Card>
            ) : (
              c.a.map((a) => (
                <Pressable key={a.n} accessibilityRole={safeLink(a.w) ? 'link' : undefined} disabled={!safeLink(a.w)} onPress={() => open(a.w)}>
                  <Card tint={colors.greenBg} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                    <View style={{ flex: 1, gap: 2 }}>
                      <T v="bodyBold">{a.n}</T>
                      {a.d ? <T v="small">{a.d.replace(/,?\s*https?:\/\/\S+/g, '')}</T> : null}
                    </View>
                    {safeLink(a.w) && <Icon name="chevron" size={18} color={colors.muted} />}
                  </Card>
                </Pressable>
              ))
            )}
            <T v="small" style={{ color: colors.muted }}>
              {t('bateekh hasn’t checked these alternatives. Source: {x}, copy from {d}.', { x: TECH_LIST.name, d: listDate() })}
            </T>
          </>
        )}
      </Screen>
    </>
  );
}
