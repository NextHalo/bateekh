// Words from your pal: today's five lines (the same ones the home screen widget shows), lines
// you've kept, rain reminders, and how to add the widget. Opened from the widget too.
import React, { useMemo, useState } from 'react';
import { Linking, Platform, Pressable, Share, View } from 'react-native';
import { Icon } from '../components/Icon';
import { Pal } from '../components/Pal';
import { Btn, Card, Header, Row, Screen, T } from '../components/ui';
import { t } from '../i18n';
import { roughArea } from '../location';
import { WIDGET_ON } from '../widget';
import type { Nav } from '../nav';
import { useStore } from '../store';
import { colors } from '../theme';
import { current, lineById, rainFollow, today, WORDS, type WordLine } from '../words';

const TIMES: Record<string, string> = { morning: 'Morning', midday: 'Midday', afternoon: 'Afternoon', evening: 'Evening', night: 'Night' };
const WEATHER_LEGAL = 'https://weatherkit.apple.com/legal-attribution.html';

function shareLine(l: WordLine) {
  Share.share({ message: `“${l.t}”${l.ref ? ` (${l.ref})` : ''}\n\nFrom my pal on bateekh 🍉` }).catch(() => {});
}

export function WordsScreen({ nav, id, rain }: { nav: Nav; id?: string; rain?: boolean }) {
  const st = useStore();
  const seed = st.wordsSeed ?? 0;
  const now = current(seed);
  const opened = lineById(id);
  const main = opened ?? now.line;
  const day = useMemo(() => today(seed), [seed]);
  const kept = st.keptWords.map(lineById).filter((x): x is WordLine => !!x);
  const [asking, setAsking] = useState(false);
  const [rainNote, setRainNote] = useState<string | null>(null);

  async function toggleRain() {
    if (st.rainOn) {
      st.setRain(false);
      setRainNote(null);
      return;
    }
    setAsking(true);
    const spot = await roughArea(true);
    setAsking(false);
    if (!spot) {
      setRainNote(t('bateekh needs your approximate location for rain reminders. You can allow it in Settings.'));
      return;
    }
    st.setRain(true, spot);
    setRainNote(null);
  }

  const KeepBtn = ({ l }: { l: WordLine }) => {
    const on = st.keptWords.includes(l.id);
    return (
      <Pressable accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={on ? t('Remove from kept words') : t('Keep these words')} onPress={() => st.toggleKeepWord(l.id)} hitSlop={8} style={{ minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name="heart" size={22} color={on ? colors.haramText : colors.muted} />
      </Pressable>
    );
  };

  return (
    <>
      <Header title={t('Words from your pal')} onBack={nav.back} />
      <Screen>
        {rain ? (
          <Card tint="#DCE7F0" style={{ gap: 8 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <Pal size={64} mood="excited" char={st.char} worn={st.worn} extra={st.extra} evolved={st.evolved} />
              <T v="label" style={{ color: colors.onFill }}>{t('It’s raining · say the dua')}</T>
            </View>
            <T style={{ fontSize: 28, lineHeight: 44, textAlign: 'right', writingDirection: 'rtl', color: colors.onFill }}>{WORDS.rain.dua.ar}</T>
            <T v="bodyBold" style={{ color: colors.onFill }}>{WORDS.rain.dua.tr}</T>
            <T style={{ color: colors.onFill }}>{t(WORDS.rain.dua.en)}</T>
            <T v="small" style={{ color: colors.onFill }}>{WORDS.rain.dua.ref}</T>
            {rainFollow(seed) && <T v="small" style={{ color: colors.onFill }}>{rainFollow(seed)!.t}</T>}
          </Card>
        ) : (
          <Card tint={colors.greenBg} style={{ gap: 10 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <Pal size={64} mood={now.moment.mood} char={st.char} worn={st.worn} extra={st.extra} evolved={st.evolved} />
              <T v="label" style={{ flex: 1 }}>{opened ? t('From your widget') : t(TIMES[now.moment.id])}</T>
              <KeepBtn l={main} />
            </View>
            <T v="h3">{main.t}</T>
            {main.ref && <T v="small">{main.ref}</T>}
            <Btn small kind="secondary" icon="share" label={t('Share')} onPress={() => shareLine(main)} />
          </Card>
        )}

        <T v="label">{t('Today')}</T>
        <Card style={{ padding: 0, gap: 0 }}>
          {day.map(({ moment, line }, i) => (
            <View key={moment.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, paddingLeft: 14, paddingRight: 4, borderTopWidth: i ? 1.5 : 0, borderTopColor: colors.hairline }}>
              <View style={{ flex: 1, gap: 2 }}>
                <T v="small" style={{ fontWeight: '800', color: moment.id === now.moment.id ? colors.halalText : colors.muted }}>{t(TIMES[moment.id])}{moment.id === now.moment.id ? ' · ' + t('now') : ''}</T>
                <T>{line.t}</T>
                {line.ref && <T v="small">{line.ref}</T>}
              </View>
              <KeepBtn l={line} />
            </View>
          ))}
        </Card>
        <T v="small" style={{ color: colors.muted }}>{t('A new line every morning, midday, afternoon, evening and night. Each one comes back only after 48 days.')}</T>

        {kept.length > 0 && (
          <>
            <T v="label">{t('Kept words')}</T>
            <Card style={{ padding: 0, gap: 0 }}>
              {kept.map((l, i) => (
                <View key={l.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 10, paddingLeft: 14, paddingRight: 4, borderTopWidth: i ? 1.5 : 0, borderTopColor: colors.hairline }}>
                  <View style={{ flex: 1 }}>
                    <T>{l.t}</T>
                    {l.ref && <T v="small">{l.ref}</T>}
                  </View>
                  <Pressable accessibilityRole="button" accessibilityLabel={t('Share')} onPress={() => shareLine(l)} hitSlop={8} style={{ minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' }}>
                    <Icon name="share" size={20} color={colors.ink} />
                  </Pressable>
                  <KeepBtn l={l} />
                </View>
              ))}
            </Card>
          </>
        )}

        {WIDGET_ON && (
          <>
        <T v="label">{t('Rain reminders')}</T>
        <Card style={{ padding: 0, gap: 0 }}>
          <Row icon="bell" title={t('Show the rain dua when it rains')} detail={asking ? t('One moment…') : undefined} toggle={{ value: st.rainOn, onChange: () => void toggleRain() }} />
        </Card>
        {rainNote && <T v="small" style={{ color: colors.haramText }}>{rainNote}</T>}
        <T v="small" style={{ color: colors.muted }}>
          {t('When it starts raining in your area, your widget shows the Prophet’s ﷺ dua for rain. bateekh uses your approximate area (about 1 km) and asks Apple Weather. It never tracks where you go.')}
        </T>
        {st.rainOn && (
          <Pressable accessibilityRole="link" onPress={() => Linking.openURL(WEATHER_LEGAL).catch(() => {})} style={{ minHeight: 44, justifyContent: 'center' }}>
            <T v="small" style={{ textDecorationLine: 'underline' }}>{t('Weather data from Apple Weather · Data sources')}</T>
          </Pressable>
        )}

        {Platform.OS === 'ios' && (
          <>
            <T v="label">{t('Add the widget')}</T>
            <Card style={{ gap: 6 }}>
              <T>{t('1. Touch and hold an empty spot on your Home Screen until the apps jiggle.')}</T>
              <T>{t('2. Tap Edit, then Add Widget, and search for bateekh.')}</T>
              <T>{t('3. Pick small or medium and tap Add Widget. For the Lock Screen, touch and hold it, tap Customise, then add bateekh under the clock.')}</T>
            </Card>
          </>
        )}
          </>
        )}
      </Screen>
    </>
  );
}
