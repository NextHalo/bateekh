import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { Pal, Slice } from '../components/Pal';
import { Bubble, Btn, Card, RoundBtn, T, Wordmark } from '../components/ui';
import { Fade } from '../components/Fade';
import { DONATION_PERCENT } from '../config';
import { useStore } from '../store';
import { colors } from '../theme';
import { SignInOptions } from './SignInScreen';
import { FLAGS } from '../flags';
import { LANGS, t } from '../i18n';
import { MARKETS } from '../markets';
import { Chip } from './ExploreScreen';
import { DIETARY } from './ProfileScreen';

const STEPS = 4;
/** Two columns: English | العربية, اردو | Türkçe, Bahasa Melayu | Bahasa Indonesia. */
const LANG_ORDER = ['en', 'ar', 'ur', 'tr', 'ms', 'id'] as const;
const QUICK_MARKETS = ['en:australia', 'en:bahrain', 'en:saudi-arabia', 'en:united-arab-emirates', 'en:malaysia', 'en:indonesia', 'en:turkey', 'en:pakistan', 'en:united-kingdom', 'en:united-states'];

export function OnboardingScreen({ onDone }: { onDone?: (first: 'scan' | 'explore') => void }) {
  const st = useStore();
  const [step, setStep] = useState(0);
  const [box, setBox] = useState(0);
  const [content, setContent] = useState(0);
  const [atEnd, setAtEnd] = useState(false);
  const { height } = useWindowDimensions();
  const small = height < 720;
  const finish = (first: 'scan' | 'explore') => {
    st.setFirstStep(first);
    st.finishOnboarding();
    onDone?.(first);
  };

  return (
    <View style={s.wrap}>
      <View style={s.top}>
        {step > 0 ? <RoundBtn icon="back" label={t('Back')} onPress={() => setStep(step - 1)} /> : <View style={{ width: 44 }} />}
        <View style={s.dots} accessibilityLabel={t('Step {a} of {b}', { a: step + 1, b: STEPS })}>
          {Array.from({ length: STEPS }).map((_, i) => (
            <View key={i} style={[s.dot, i === step && { backgroundColor: colors.ink, width: 22 }]} />
          ))}
        </View>
        <View style={{ width: 44 }} />
      </View>

      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          key={step}
          contentContainerStyle={s.body}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          onLayout={(e) => setBox(e.nativeEvent.layout.height)}
          onContentSizeChange={(_w, h) => setContent(h)}
          onScroll={(e) => setAtEnd(e.nativeEvent.contentOffset.y + e.nativeEvent.layoutMeasurement.height >= e.nativeEvent.contentSize.height - 8)}
          scrollEventThrottle={64}
        >
          {step === 0 && (
            <>
              {/* A fixed grid that keeps the same order in every language (it doesn't flip for
                  Arabic or Urdu), so the buttons never move when you pick one. */}
              <View style={s.langs} accessibilityRole="radiogroup" accessibilityLabel={t('Language')}>
                {LANG_ORDER.map((code) => {
                  const l = LANGS.find((x) => x.code === code)!;
                  const on = st.language === l.code;
                  return (
                    <Pressable key={l.code} accessibilityRole="radio" accessibilityState={{ checked: on }} onPress={() => st.setLanguage(l.code)} style={[s.lang, on && s.langOn]}>
                      <T v="bodyBold" numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={1.3} style={{ fontSize: 14, textAlign: 'center', writingDirection: l.code === 'ar' || l.code === 'ur' ? 'rtl' : 'ltr', color: on ? colors.cream : colors.ink }}>{l.name}</T>
                    </Pressable>
                  );
                })}
              </View>
              <View style={{ alignItems: 'center', gap: 14 }}>
                <Wordmark size={small ? 32 : 40} />
                <Pal size={small ? 110 : 150} mood="excited" char="melon" worn="scarf" label={t('bateekh the watermelon')} />
                <Bubble text={t("Salaam! I'm bateekh, your scanning pal.")} />
              </View>
              <T v="hero" style={{ textAlign: 'center' }}>{t('Scan it.')}{'\n'}{t('Know it.')}</T>
              <T style={{ textAlign: 'center', color: colors.muted }}>{t('Scan a barcode to see if it’s halal, which ingredients are the reason, and whether the brand is on a boycott list.')}</T>
            </>
          )}

          {step === 1 && (
            <>
              <T v="h1" style={{ textAlign: 'center' }}>{t('Three things, every scan')}</T>
              <Card tint={colors.greenCard}>
                <T v="h3">{t('Halal check')}</T>
                <T>{t('Halal, Not halal or Doubtful, with the ingredient behind it, including E-numbers and anything in brackets. Works offline; HalalLens adds its view when you’re online.')}</T>
              </Card>
              <Card tint={colors.redCard}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <Slice size={26} />
                  <T v="h3">{t('Boycott check')}</T>
                </View>
                <T>{t('Checks brands against boycott lists you choose, showing the list, its source and its date.')}</T>
              </Card>
              <Card tint={colors.soft}>
                <T v="h3">{t('Your pantry and lists')}</T>
                <T>{t('Save what you buy, make shopping lists and find everything again offline.')}</T>
              </Card>
              <T v="small" style={{ textAlign: 'center' }}>{t("{p}% of bateekh's profits go to Palestine.", { p: DONATION_PERCENT })}</T>
            </>
          )}

          {step === 2 && (
            <>
              <T v="h1" style={{ textAlign: 'center' }}>{t('Make it yours')}</T>
              <T style={{ textAlign: 'center', color: colors.muted }}>{t('All optional. You can change these any time in Profile.')}</T>
              <T v="label">{t('Where do you shop?')}</T>
              <View style={s.chips}>
                <Chip label={t('All markets')} on={st.market == null} onPress={() => st.setMarket(null)} />
                {QUICK_MARKETS.map((m) => <Chip key={m} label={t(MARKETS.find((x) => x.tag === m)!.name)} on={st.market === m} onPress={() => st.setMarket(m)} />)}
              </View>
              <T v="label">{t('Your preferences')}</T>
              <View style={s.chips}>
                {DIETARY.map((d) => <Chip key={d} label={t(d)} on={st.dietary.includes(d)} onPress={() => st.setDietary(st.dietary.includes(d) ? st.dietary.filter((x) => x !== d) : [...st.dietary, d])} />)}
              </View>
              <T v="label">{t('How strict')}</T>
              <View style={s.chips}>
                <Chip label={t('Standard')} on={st.strictness.level === 'standard'} onPress={() => st.setStrictness({ level: 'standard' })} />
                <Chip label={t('Strict')} on={st.strictness.level === 'strict'} onPress={() => st.setStrictness({ level: 'strict' })} />
              </View>
              <T v="small">{t('Seafood, insect-based colours and ingredients to avoid are in Profile, under Halal settings and Avoid lists.')}</T>
            </>
          )}

          {step === 3 && (
            <>
              <View style={{ alignItems: 'center' }}>
                <Pal size={110} mood="happy" char="melon" worn="scarf" />
              </View>
              <T v="h1" style={{ textAlign: 'center' }}>{t('Everything stays on your phone')}</T>
              <T style={{ textAlign: 'center', color: colors.muted }}>{t('No account needed. Your scans and pal are saved on this phone. bateekh only goes online to look up a product, and you can switch that off.')}</T>
              <T v="small" style={{ textAlign: 'center' }}>{t('The camera is only used when you scan. We’ll ask the first time.')}</T>
              {FLAGS.legacyCloud && <SignInOptions onDone={() => finish('scan')} />}
            </>
          )}
        </ScrollView>
        {/* More below: a fade above the buttons instead of text disappearing behind them. */}
        {content > box + 4 && !atEnd && <Fade side="bottom" size={40} />}
      </KeyboardAvoidingView>

      <View style={{ gap: 8 }}>
        {step < 3 ? (
          <>
            <Btn label={step === 0 ? t("Let's go") : t('Next')} onPress={() => setStep(step + 1)} />
            {step === 2 && (
              <Pressable accessibilityRole="button" onPress={() => setStep(3)} style={s.skip}>
                <T v="bodyBold" style={{ textDecorationLine: 'underline' }}>{t('Skip')}</T>
              </Pressable>
            )}
          </>
        ) : (
          <>
            <Btn label={t('Scan my first product')} kind="scan" icon="scan" onPress={() => finish('scan')} />
            <Btn label={t('Explore first')} kind="secondary" icon="search" onPress={() => finish('explore')} />
          </>
        )}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { flex: 1, padding: 20, paddingTop: 8, gap: 12, justifyContent: 'space-between' },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 44 },
  dots: { flexDirection: 'row', gap: 6, justifyContent: 'center' },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#D8CFC2' },
  body: { flexGrow: 1, justifyContent: 'center', gap: 16, paddingVertical: 8 },
  langs: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 8, direction: 'ltr' },
  lang: { width: '48.5%', minHeight: 44, paddingHorizontal: 10, borderRadius: 22, borderWidth: 2, borderColor: colors.line, backgroundColor: colors.card, justifyContent: 'center', alignItems: 'center' },
  langOn: { backgroundColor: colors.ink },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  skip: { alignItems: 'center', justifyContent: 'center', minHeight: 44 },
});
