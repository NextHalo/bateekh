import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Pal, Slice } from '../components/Pal';
import { Bubble, Btn, Card, T, Wordmark } from '../components/ui';
import { DONATION_PERCENT } from '../config';
import { useStore } from '../store';
import { colors } from '../theme';
import { SignInOptions } from './SignInScreen';
import { FLAGS } from '../flags';
import { LANGS, t } from '../i18n';

const STEPS = 3;

export function OnboardingScreen() {
  const st = useStore();
  const [step, setStep] = useState(0);
  const next = () => (step < STEPS - 1 ? setStep(step + 1) : st.finishOnboarding());

  return (
    <View style={s.wrap}>
      <View style={s.dots} accessibilityLabel={`Step ${step + 1} of ${STEPS}`}>
        {Array.from({ length: STEPS }).map((_, i) => (
          <View key={i} style={[s.dot, i === step && { backgroundColor: colors.ink, width: 22 }]} />
        ))}
      </View>

      {step === 0 && (
        <View style={s.body}>
          <View style={s.langs} accessibilityRole="radiogroup" accessibilityLabel={t('Language')}>
            {LANGS.map((l) => {
              const on = st.language === l.code;
              return (
                <Pressable key={l.code} accessibilityRole="radio" accessibilityState={{ checked: on }} onPress={() => st.setLanguage(l.code)} style={[s.lang, on && s.langOn]}>
                  <T v="small" style={{ color: on ? colors.cream : colors.ink }}>{l.name}</T>
                </Pressable>
              );
            })}
          </View>
          <View style={{ alignItems: 'center', gap: 14 }}>
            <Wordmark size={40} />
            <Pal size={190} mood="excited" char="melon" worn="scarf" label={t("bateekh the watermelon")} />
            <Bubble text={t("Salaam! I'm bateekh, your scanning pal.")} />
          </View>
          <T v="hero" style={{ textAlign: 'center' }}>{t('Scan it.')}{'\n'}{t('Know it.')}</T>
          <T style={{ textAlign: 'center', color: colors.muted }}>
            {t("Point your camera at any barcode. I'll tell you if it's halal and if the brand is on the boycott list.")}
          </T>
        </View>
      )}

      {step === 1 && (
        <View style={s.body}>
          <T v="h1" style={{ textAlign: 'center' }}>{t("Three things, every scan")}</T>
          <Card style={{ transform: [{ rotate: '-1.5deg' }] }} tint={colors.green}>
            <T v="h3">{t("Ingredient check")}</T>
            <T>{t("Every ingredient on the label, including E-numbers and anything in brackets. You see what was checked, what wasn’t, and what to ask.")}</T>
          </Card>
          <Card style={{ transform: [{ rotate: '1.5deg' }] }} tint={colors.red}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Slice size={26} />
              <T v="h3">{t("Boycott check")}</T>
            </View>
            <T>{t("Checks brands against boycott lists you choose, showing the list, its source and its date.")}</T>
          </Card>
          <Card style={{ transform: [{ rotate: '-1deg' }] }} tint={colors.soft}>
            <T v="h3">{t("Your pal grows")}</T>
            <T>{t("Every scan earns XP. Unlock new pals and outfits as you go.")}</T>
          </Card>
          <T v="small" style={{ textAlign: 'center' }}>{DONATION_PERCENT}% of bateekh's profits go to Palestine.</T>
        </View>
      )}

      {step === 2 && (
        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={[s.body, { flex: undefined, flexGrow: 1, paddingVertical: 8 }]} keyboardShouldPersistTaps="handled">
          <View style={{ alignItems: 'center' }}>
            <Pal size={130} mood="happy" char="melon" worn="scarf" />
          </View>
          {FLAGS.legacyCloud ? (
            <>
              <T v="h1" style={{ textAlign: 'center' }}>{t("Save your progress")}</T>
              <T style={{ textAlign: 'center', color: colors.muted }}>{t('Sign in to keep your pal and scans on a new phone, join a family circle and send product reports.')}</T>
              <SignInOptions onDone={st.finishOnboarding} />
            </>
          ) : (
            <>
              <T v="h1" style={{ textAlign: 'center' }}>{t('Everything stays on your phone')}</T>
              <T style={{ textAlign: 'center', color: colors.muted }}>{t('No account needed. Your scans and pal are saved on this phone. bateekh only goes online to look up a product, and you can switch that off.')}</T>
            </>
          )}
        </ScrollView>
        </KeyboardAvoidingView>
      )}

      <View style={{ gap: 10 }}>
        {step < 2 ? (
          <Btn label={step === 0 ? t("Let's go") : t('Next')} onPress={next} />
        ) : (
          FLAGS.legacyCloud ? (
            <Pressable accessibilityRole="button" onPress={st.finishOnboarding} style={s.skip}>
              <T v="bodyBold" style={{ textDecorationLine: 'underline' }}>{t("Maybe later")}</T>
            </Pressable>
          ) : (
            <Btn label={t('Start')} onPress={st.finishOnboarding} />
          )
        )}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { flex: 1, padding: 24, gap: 20, justifyContent: 'space-between' },
  dots: { flexDirection: 'row', gap: 6, justifyContent: 'center', paddingTop: 8 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#D8CFC2' },
  body: { flex: 1, justifyContent: 'center', gap: 16 },
  langs: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8 },
  lang: { minHeight: 36, paddingHorizontal: 12, borderRadius: 18, borderWidth: 2, borderColor: colors.line, backgroundColor: colors.card, justifyContent: 'center' },
  langOn: { backgroundColor: colors.ink },
  skip: { alignItems: 'center', justifyContent: 'center', minHeight: 48 },
});
