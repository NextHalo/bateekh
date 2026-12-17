import * as AppleAuthentication from 'expo-apple-authentication';
import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, View } from 'react-native';
import { Cancelled, useAuth } from '../auth';
import { Pal } from '../components/Pal';
import { Btn, Field, Header, Screen, T } from '../components/ui';
import type { Nav, Route } from '../nav';
import { DEMO } from '../demo';
import { colors } from '../theme';
import { t } from '../i18n';
import { niceError } from '../errors';

const friendly = (e: any) => {
  const m = String(e?.message ?? e);
  if (/provider is not enabled|Unsupported provider/i.test(m)) return t('This sign-in option is not switched on yet. Please use email for now.');
  if (/Invalid login credentials/i.test(m)) return t('That email and password don’t match.');
  if (/Email not confirmed/i.test(m)) return t('Please tap the link in the email we sent you first.');
  if (/already registered/i.test(m)) return t('Check your inbox and tap the link to confirm your email, then sign in here.');
  if (/Password should be|weak password|pwned|leaked/i.test(m)) return t('Use a password of at least 8 characters.');
  return niceError(e); // includes too-many-tries, no connection, and a plain message for anything else
};

/** Apple, Google and email sign-in. Used on the sign-in screen and the last onboarding step. */
export function SignInOptions({ onDone }: { onDone: () => void }) {
  const auth = useAuth();
  const [mode, setMode] = useState<'buttons' | 'signin' | 'signup'>('buttons');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  async function attempt(key: string, fn: () => Promise<unknown>) {
    setBusy(key);
    setMsg(null);
    try {
      const r = await fn();
      if (r === 'check-email') {
        setMsg(t('Check your inbox and tap the link to confirm your email, then sign in here.'));
        setMode('signin');
      } else onDone();
    } catch (e) {
      if (!(e instanceof Cancelled)) setMsg(friendly(e));
    } finally {
      setBusy(null);
    }
  }

  if (DEMO) {
    return (
      <View style={{ gap: 12 }}>
        <Btn label={t("Continue with Google")} kind="secondary" disabled onPress={() => {}} />
        <Btn label={t("Continue with email")} kind="secondary" icon="mail" disabled onPress={() => {}} />
        <T v="small" style={{ textAlign: 'center' }}>{t("This is a preview. Sign-in works in the phone app.")}</T>
      </View>
    );
  }

  if (mode !== 'buttons') {
    const up = mode === 'signup';
    return (
      <View style={{ gap: 12 }}>
        {up && <Field label={t("Your name")} value={name} onChangeText={setName} placeholder={t("Shown to your family circle")} autoComplete="name" />}
        <Field label={t("Email")} value={email} onChangeText={setEmail} placeholder={t("you@example.com")} autoCapitalize="none" keyboardType="email-address" autoComplete="email" />
        <Field label={t("Password")} value={password} onChangeText={setPassword} placeholder={up ? t('At least 8 characters') : ''} secureTextEntry autoComplete={up ? 'new-password' : 'password'} />
        {msg && <T v="bodyBold" style={{ color: colors.haramText }} accessibilityLiveRegion="polite">{msg}</T>}
        <Btn
          label={up ? t('Create account') : t('Sign in')}
          busy={busy === 'email'}
          disabled={!email.includes('@') || password.length < (up ? 8 : 6)}
          onPress={() => attempt('email', () => (up ? auth.signUpEmail(email, password, name) : auth.signInEmail(email, password)))}
        />
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
          <Pressable accessibilityRole="button" onPress={() => setMode(up ? 'signin' : 'signup')} style={{ minHeight: 44, justifyContent: 'center' }}>
            <T v="bodyBold" style={{ textDecorationLine: 'underline' }}>{up ? t('I have an account') : t('Create an account')}</T>
          </Pressable>
          {!up && (
            <Pressable
              accessibilityRole="button"
              style={{ minHeight: 44, justifyContent: 'center' }}
              onPress={() =>
                email.includes('@')
                  ? auth.resetPassword(email).then(() => setMsg(t('We sent a password reset link to your email.'))).catch((e) => setMsg(friendly(e)))
                  : setMsg(t('Type your email first, then tap “Forgot password”.'))
              }
            >
              <T v="bodyBold" style={{ textDecorationLine: 'underline' }}>{t("Forgot password")}</T>
            </Pressable>
          )}
        </View>
        <Pressable accessibilityRole="button" onPress={() => setMode('buttons')} style={{ minHeight: 44, justifyContent: 'center', alignItems: 'center' }}>
          <T v="small">{t("Other ways to sign in")}</T>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={{ gap: 12 }}>
      {auth.appleAvailable && (
        <AppleAuthentication.AppleAuthenticationButton
          buttonType={AppleAuthentication.AppleAuthenticationButtonType.CONTINUE}
          buttonStyle={AppleAuthentication.AppleAuthenticationButtonStyle.BLACK}
          cornerRadius={28}
          style={{ height: 56 }}
          onPress={() => attempt('apple', auth.signInApple)}
        />
      )}
      <Btn label={t("Continue with Google")} kind="secondary" busy={busy === 'google'} onPress={() => attempt('google', auth.signInGoogle)} />
      <Btn label={t("Continue with email")} kind="secondary" icon="mail" onPress={() => setMode('signin')} />
      {msg && <T v="bodyBold" style={{ color: colors.haramText }} accessibilityLiveRegion="polite">{msg}</T>}
    </View>
  );
}

export function SignInScreen({ nav, then }: { nav: Nav; then?: Route }) {
  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Header title={t("Sign in")} onBack={nav.back} />
      <Screen>
        <View style={{ alignItems: 'center' }}>
          <Pal size={110} mood="happy" />
        </View>
        <T v="h1" style={{ textAlign: 'center' }}>{t("Sign in to bateekh")}</T>
        <T style={{ textAlign: 'center', color: colors.muted }}>{t("Keep your pal and scans safe, join a family circle and send product reports.")}</T>
        <SignInOptions onDone={() => (then ? nav.replace(then) : nav.back())} />
        <T v="small" style={{ textAlign: 'center' }}>{t("We only use your email to sign you in. We never sell your data.")}</T>
      </Screen>
    </KeyboardAvoidingView>
  );
}
