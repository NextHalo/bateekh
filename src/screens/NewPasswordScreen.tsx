// Opens from the password reset email (bateekh://reset). The link is single-use and expires.
import React, { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, View } from 'react-native';
import { Pal } from '../components/Pal';
import { Btn, Field, Header, Screen, T } from '../components/ui';
import { niceError } from '../errors';
import { supabase } from '../lib/supabase';
import type { Nav } from '../nav';
import { colors } from '../theme';
import { t } from '../i18n';

export function NewPasswordScreen({ nav, error }: { nav: Nav; error?: boolean }) {
  const [pw, setPw] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(
    error ? t('This reset link has expired or was already used. Ask for a new one from the sign-in screen.') : null,
  );

  async function save() {
    if (pw.length < 8) return setMsg(t('Use a password of at least 8 characters.'));
    setBusy(true);
    setMsg(null);
    const { error: e } = await supabase.auth.updateUser({ password: pw });
    setBusy(false);
    if (e) {
      setMsg(/session|expired|invalid/i.test(e.message) ? t('This reset link has expired or was already used. Ask for a new one from the sign-in screen.') : niceError(e));
      return;
    }
    Alert.alert(t('Your password is changed.'));
    nav.go({ name: 'home' });
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Header title={t('Choose a new password')} onBack={() => nav.go({ name: 'home' })} />
      <Screen>
        <View style={{ alignItems: 'center' }}>
          <Pal size={100} mood="thinking" />
        </View>
        {!error && (
          <Field label={t('New password')} value={pw} onChangeText={setPw} placeholder={t('At least 8 characters')} secureTextEntry autoComplete="new-password" />
        )}
        {msg && <T v="bodyBold" style={{ color: colors.haramText }} accessibilityLiveRegion="polite">{msg}</T>}
        {error ? (
          <Btn label={t('Sign in')} onPress={() => nav.replace({ name: 'signin' })} />
        ) : (
          <Btn label={t('Save password')} busy={busy} disabled={pw.length < 8} onPress={save} />
        )}
      </Screen>
    </KeyboardAvoidingView>
  );
}
