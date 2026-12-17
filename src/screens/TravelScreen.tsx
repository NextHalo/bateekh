// Travel mode: a temporary market, offline label-word lookups and questions in the local language.
import * as Clipboard from 'expo-clipboard';
import React, { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { Btn, Card, Field, Header, Pill, Screen, T } from '../components/ui';
import { Icon } from '../components/Icon';
import { can } from '../entitlements';
import { RULE_TEXT } from '../halal/rules';
import { VERDICT_WORD } from '../halal/verdict';
import { getLang, t, tIn, type Lang } from '../i18n';
import { MARKETS, marketName } from '../markets';
import type { Nav } from '../nav';
import { useStore } from '../store';
import { colors } from '../theme';
import { bilingual, isRtlLang, LANG_NAME, labelLangs, lookupWord, meaningIn, MENU_QUESTIONS, questionLang, SHOP_QUESTIONS, WATCH_WORDS, type WordResult } from '../travel';
import { Chip } from './ExploreScreen';

const DURATIONS: { label: string; days: number | null }[] = [
  { label: '1 week', days: 7 },
  { label: '2 weeks', days: 14 },
  { label: '1 month', days: 30 },
  { label: 'Until I turn it off', days: null },
];

/** Text in another script keeps its own direction (Turkish inside an Arabic screen, and back). */
const dirOf = (d: 'rtl' | 'ltr') => ({ dir: d, style: { writingDirection: d, textAlign: d === 'rtl' ? 'right' : 'left' } }) as any;

const REGIONS = ['Middle East', 'Asia', 'Europe', 'Africa', 'Americas and Oceania'] as const;
const REGION_OF: Record<string, (typeof REGIONS)[number]> = {
  'en:bahrain': 'Middle East', 'en:saudi-arabia': 'Middle East', 'en:united-arab-emirates': 'Middle East', 'en:kuwait': 'Middle East', 'en:qatar': 'Middle East', 'en:oman': 'Middle East', 'en:jordan': 'Middle East', 'en:turkey': 'Middle East', 'en:azerbaijan': 'Middle East',
  'en:egypt': 'Africa', 'en:morocco': 'Africa',
  'en:pakistan': 'Asia', 'en:malaysia': 'Asia', 'en:indonesia': 'Asia', 'en:japan': 'Asia', 'en:south-korea': 'Asia', 'en:china': 'Asia', 'en:hong-kong': 'Asia', 'en:taiwan': 'Asia', 'en:thailand': 'Asia', 'en:singapore': 'Asia', 'en:brunei': 'Asia', 'en:maldives': 'Asia', 'en:sri-lanka': 'Asia', 'en:india': 'Asia', 'en:philippines': 'Asia',
  'en:united-kingdom': 'Europe', 'en:france': 'Europe', 'en:germany': 'Europe', 'en:italy': 'Europe', 'en:spain': 'Europe', 'en:bosnia-and-herzegovina': 'Europe',
  'en:australia': 'Americas and Oceania', 'en:new-zealand': 'Americas and Oceania', 'en:united-states': 'Americas and Oceania', 'en:canada': 'Americas and Oceania',
};

const tone = (v: WordResult['verdict']) =>
  v === 'not-halal' ? { bg: colors.haramBg, fg: colors.haramText } : v === 'doubtful' ? { bg: colors.doubtBg, fg: colors.doubtText } : { bg: colors.soft, fg: colors.ink };

export function TravelScreen({ nav }: { nav: Nav }) {
  useStore(); // re-render when the (demo) subscription changes
  if (!can('travel-packs')) return <TravelTeaser nav={nav} />;
  return <TravelFull nav={nav} />;
}

/** Free plan: a real preview of Travel mode (pick a country, see some of its label words and a
 *  question to show in a restaurant), with the rest locked behind bateekh+. */
function TravelTeaser({ nav }: { nav: Nav }) {
  const [dest, setDest] = useState('en:japan');
  const langs = labelLangs(dest);
  const qLang = questionLang(dest);
  const l = langs.find((x) => WATCH_WORDS[x]) ?? langs[0];
  const words = (l && WATCH_WORDS[l]) || [];
  const subscribe = () => nav.go({ name: 'paywall', reason: 'travel-packs' });
  const PICKS = ['en:japan', 'en:south-korea', 'en:thailand', 'en:france', 'en:turkey', 'en:united-kingdom'];
  const q0 = bilingual(MENU_QUESTIONS[0], qLang);
  return (
    <View style={{ flex: 1 }}>
      <Header title={t('Travel mode')} onBack={nav.back} />
      <Screen style={{ paddingTop: 4 }}>
        <Card tint={colors.goldBg} style={{ gap: 8 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Pill label={t('Preview')} shadow={false} />
            <T v="bodyBold" style={{ flex: 1 }}>{t('Travel mode is part of bateekh+')}</T>
          </View>
          <T>{t('Going away? Switch market for the trip, learn the label words to look out for, and get questions to show in shops and restaurants. It all works without internet.')}</T>
        </Card>

        <T v="label">{t('Try a country')}</T>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {PICKS.map((m) => <Chip key={m} label={t(MARKETS.find((x) => x.tag === m)?.name ?? m)} on={dest === m} onPress={() => setDest(m)} />)}
          <Chip label={t('{n} more', { n: Math.max(0, MARKETS.length - PICKS.length) })} on={false} onPress={subscribe} />
        </View>

        <T v="label">{t('Words to look for in {x}', { x: marketName(dest) ?? '' })}</T>
        <Card>
          <T v="bodyBold">{t(LANG_NAME[l] ?? l)}</T>
          {words.slice(0, 3).map(([en, local]) => {
            const v = lookupWord(local)?.verdict ?? 'unknown';
            return (
              <View key={en + local} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <T v="bodyBold" {...dirOf(isRtlLang(l) ? 'rtl' : 'ltr')} style={{ flex: 1, ...dirOf(isRtlLang(l) ? 'rtl' : 'ltr').style }}>{local}</T>
                <T v="small" style={{ flex: 1 }}>{meaningIn(en, getLang())}</T>
                <Pill label={v === 'not-halal' ? t(VERDICT_WORD['not-halal']) : t(VERDICT_WORD.doubtful)} bg={tone(v).bg} fg={tone(v).fg} shadow={false} />
              </View>
            );
          })}
          {words.length > 3 && (
            <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ opacity: 0.35, gap: 6 }}>
              {words.slice(3, 5).map(([en]) => (
                <View key={en} style={{ flexDirection: 'row', gap: 8 }}>
                  <View style={{ flex: 1, height: 14, borderRadius: 7, backgroundColor: colors.line }} />
                  <View style={{ flex: 1, height: 14, borderRadius: 7, backgroundColor: colors.hairline }} />
                </View>
              ))}
            </View>
          )}
          {words.length > 3 && (
            <Pressable accessibilityRole="button" onPress={subscribe} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44 }}>
              <Icon name="lock" size={16} />
              <T v="bodyBold">{t('{n} more words with bateekh+', { n: words.length - 3 })}</T>
            </Pressable>
          )}
        </Card>

        <T v="label">{t('At a restaurant')}</T>
        <Card style={{ gap: 6 }}>
          {q0.theirs && <T v="h3" {...dirOf(isRtlLang(qLang) ? 'rtl' : 'ltr')}>{q0.theirs}</T>}
          <T v={q0.theirs ? 'small' : 'bodyBold'}>{q0.mine}</T>
        </Card>
        <Pressable accessibilityRole="button" onPress={subscribe}>
          <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 8, opacity: 0.6 }}>
            <Icon name="lock" size={18} />
            <T v="bodyBold" style={{ flex: 1 }}>{t('{n} more questions for restaurants, shops and makers', { n: MENU_QUESTIONS.length + SHOP_QUESTIONS.length - 1 })}</T>
          </Card>
        </Pressable>

        <Card style={{ gap: 6 }}>
          <T v="h3">{t('With bateekh+ you also get')}</T>
          {[t('Search and prices switch to the country you’re visiting'), t('Look up any word on a label, offline'), t('Copy questions to show staff in their language'), t('{n} countries to choose from', { n: MARKETS.length })].map((x) => (
            <View key={x} style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
              <Icon name="check" size={16} color={colors.halalText} stroke={3} />
              <T style={{ flex: 1 }}>{x}</T>
            </View>
          ))}
        </Card>
        <Btn label={t('Get bateekh+ to start a trip')} icon="star" onPress={subscribe} />
        <T v="small" style={{ color: colors.muted, textAlign: 'center' }}>{t('Demo: no payment is taken in this version.')}</T>
        <View style={{ height: 8 }} />
      </Screen>
    </View>
  );
}

function TravelFull({ nav }: { nav: Nav }) {
  const st = useStore();
  const trip = st.travel && (!st.travel.until || st.travel.until > Date.now()) ? st.travel : null;
  const [dest, setDest] = useState<string | null>(null);
  const [days, setDays] = useState<number | null>(7);
  const [word, setWord] = useState('');
  const [q, setQ] = useState('');
  const [copied, setCopied] = useState<string | null>(null);
  const res = useMemo(() => lookupWord(word), [word]);

  const where = trip?.dest ?? dest;
  const langs = labelLangs(where);
  const qLang = questionLang(where);
  const until = trip?.until ? new Date(trip.until).toLocaleDateString() : null;

  async function copy(s: string) {
    try {
      await Clipboard.setStringAsync(s);
      setCopied(s);
    } catch {}
  }

  return (
    <View style={{ flex: 1 }}>
      <Header title={t('Travel mode')} onBack={nav.back} />
      <Screen style={{ paddingTop: 4 }}>
        {trip ? (
          <Card tint={colors.soft}>
            <T v="h3">{t('Travelling in {x}', { x: marketName(trip.dest) ?? '' })}</T>
            <T v="small">{until ? t('Until {d}. Searches and prices use this market.', { d: until }) : t('Until you turn it off. Searches and prices use this market.')}</T>
            <Btn label={t('End trip')} kind="secondary" small onPress={st.endTravel} />
            <T v="small">{t('Back to: {x}', { x: marketName(trip.home) ?? t('All markets') })}</T>
          </Card>
        ) : (
          <>
            <T>{t('Going away? Switch market for the trip, learn the label words to look out for, and get questions to show in shops and restaurants. It all works without internet.')}</T>
            <T v="label">{t('Where are you going?')}</T>
            <Field value={q} onChangeText={setQ} placeholder={t('Search countries')} autoCorrect={false} accessibilityLabel={t('Search countries')} />
            {REGIONS.map((r) => {
              const list = MARKETS.filter((m) => m.tag !== st.market && REGION_OF[m.tag] === r && (!q.trim() || t(m.name).toLowerCase().includes(q.trim().toLowerCase()) || m.name.toLowerCase().includes(q.trim().toLowerCase())));
              if (!list.length) return null;
              return (
                <View key={r} style={{ gap: 8 }}>
                  <T v="small" style={{ color: colors.muted }}>{t(r)}</T>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                    {list.map((m) => (
                      <Chip key={m.tag} label={t(m.name)} on={dest === m.tag} onPress={() => setDest(m.tag)} />
                    ))}
                  </View>
                </View>
              );
            })}
            <T v="label">{t('For how long?')}</T>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {DURATIONS.map((d) => (
                <Chip key={d.label} label={t(d.label)} on={days === d.days} onPress={() => setDays(d.days)} />
              ))}
            </View>
            <Btn label={t('Start trip')} icon="map" disabled={!dest} onPress={() => dest && st.startTravel(dest, days)} />
          </>
        )}

        <T v="label">{t('Look up a word on a label')}</T>
        <Field value={word} onChangeText={setWord} placeholder={t('e.g. gélatine, خنزير, Schweinefleisch')} autoCapitalize="none" />
        {res && (
          <Card tint={tone(res.verdict).bg}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <T v="h3">{res.word}</T>
              <Pill
                label={res.verdict === 'not-halal' ? t(VERDICT_WORD['not-halal']) : res.verdict === 'doubtful' ? t(VERDICT_WORD.doubtful) : res.verdict === 'no-flag' ? t('Not flagged') : t('Not in the word list')}
                bg={colors.card}
                fg={tone(res.verdict).fg}
                shadow={false}
              />
            </View>
            {res.english && res.english.toLowerCase() !== res.word.toLowerCase() && <T>{t('Means: {x}', { x: res.english })}</T>}
            {res.hit && <T v="small">{t(RULE_TEXT[res.hit.rule].why)}</T>}
            {res.verdict === 'unknown' && <T v="small">{t('bateekh doesn’t know this word. That doesn’t mean it’s fine. Check the rest of the label or ask.')}</T>}
            {res.verdict === 'no-flag' && <T v="small">{t('Known ingredient, not flagged by bateekh’s halal rules.')}</T>}
            <T v="small" style={{ color: colors.muted }}>{t('This is a word match from bateekh’s ingredient list, not a translation of the label.')}</T>
          </Card>
        )}
        <Btn label={t('Check a whole label')} icon="edit" kind="secondary" small onPress={() => nav.go({ name: 'manual' })} />

        {where && (
          <>
            <T v="label">{t('Words to look for in {x}', { x: marketName(where) ?? '' })}</T>
            {langs.map((l) => (
              <Card key={l}>
                <T v="bodyBold">{t(LANG_NAME[l] ?? l)}</T>
                {WATCH_WORDS[l] ? (
                  WATCH_WORDS[l].map(([en, local]) => {
                    const v = lookupWord(local)?.verdict ?? 'unknown';
                    return (
                      <View key={en + local} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                        <T v="bodyBold" {...dirOf(isRtlLang(l) ? 'rtl' : 'ltr')} style={{ flex: 1, ...dirOf(isRtlLang(l) ? 'rtl' : 'ltr').style }}>{local}</T>
                        <T v="small" style={{ flex: 1 }}>{meaningIn(en, getLang())}</T>
                        <Pill label={v === 'not-halal' ? t(VERDICT_WORD['not-halal']) : t(VERDICT_WORD.doubtful)} bg={tone(v).bg} fg={tone(v).fg} shadow={false} />
                      </View>
                    );
                  })
                ) : (
                  <T v="small">{t('No word list for this language yet. Use the lookup above.')}</T>
                )}
              </Card>
            ))}

            <T v="label">{t('At a restaurant')}</T>
            {!qLang && <T v="small">{t('These questions aren’t available in {x} yet. You can show them in English.', { x: t(LANG_NAME[langs[0]] ?? langs[0]) })}</T>}
            {MENU_QUESTIONS.map((q) => (
              <QuestionCard key={q} q={q} lang={qLang} copy={copy} copied={copied} />
            ))}

            <T v="label">{t('In a shop, or to ask the maker')}</T>
            {SHOP_QUESTIONS.map((q) => (
              <QuestionCard key={q} q={q} lang={qLang} copy={copy} copied={copied} vars={{ x: t('ingredient') }} localVars={qLang && ['ar', 'ur', 'ms', 'id', 'tr'].includes(qLang) ? { x: tIn(qLang as Lang, 'ingredient') } : undefined} />
            ))}
          </>
        )}
        <T v="small" style={{ color: colors.muted }}>{t('Translations were written with help from a computer and haven’t all been checked by native speakers yet.')}</T>
        <View style={{ height: 8 }} />
      </Screen>
    </View>
  );
}

function QuestionCard({ q, lang, copy, copied, vars, localVars }: { q: string; lang: ReturnType<typeof questionLang>; copy: (s: string) => void; copied: string | null; vars?: Record<string, string>; localVars?: Record<string, string> }) {
  const { mine } = bilingual(q, lang, vars);
  const theirs = lang ? bilingual(q, lang, localVars).theirs : null;
  const show = theirs ?? mine;
  return (
    <Card style={{ gap: 6 }}>
      {theirs && <T v="h3" {...dirOf(isRtlLang(lang) ? 'rtl' : 'ltr')}>{theirs}</T>}
      <T v={theirs ? 'small' : 'bodyBold'}>{mine}</T>
      <Pressable accessibilityRole="button" accessibilityLabel={t('Copy')} onPress={() => copy(show)}>
        <T v="small" style={{ color: colors.ink, textDecorationLine: 'underline' }}>{copied === show ? t('Copied') : t('Copy')}</T>
      </Pressable>
    </Card>
  );
}
