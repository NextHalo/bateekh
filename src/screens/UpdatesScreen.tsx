// "Get updates from bateekh": an optional sign-up for news and offers. Nothing is sent until
// the person fills in the form and ticks the box. They can change or remove it here at any time.
import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { CONSENT_TEXT, emailOk, nameOk, subscribe, unsubscribe } from '../api/updates';
import { Icon } from '../components/Icon';
import { Pal } from '../components/Pal';
import { Btn, Card, Field, Header, Screen, T } from '../components/ui';
import { t } from '../i18n';
import type { Nav } from '../nav';
import { useStore } from '../store';
import { colors } from '../theme';

export function UpdatesScreen({ nav }: { nav: Nav }) {
  const st = useStore();
  const [name, setName] = useState(st.updates?.name ?? '');
  const [email, setEmail] = useState(st.updates?.email ?? '');
  const [agree, setAgree] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState(!st.updates);

  const valid = nameOk(name) && emailOk(email) && agree;

  async function save() {
    if (!valid || busy) return;
    if (!st.network) return setError(t('Turn on “Use the internet for lookups” in Profile to sign up.'));
    setBusy(true);
    setError(null);
    try {
      await subscribe(name, email, st.market, st.lang ?? st.language);
      st.setUpdates({ name: name.trim(), email: email.trim().toLowerCase() });
      setEditing(false);
      st.say(t('You’re signed up. Thanks!'));
    } catch {
      setError(t('Couldn’t sign you up just now. Check the email and try again.'));
    } finally {
      setBusy(false);
    }
  }

  async function stop() {
    setBusy(true);
    const ok = await unsubscribe();
    setBusy(false);
    if (!ok) return setError(t('Couldn’t reach bateekh. Try again when you’re online.'));
    st.setUpdates(null);
    setName('');
    setEmail('');
    setAgree(false);
    setEditing(true);
    st.say(t('Done. bateekh won’t email you.'));
  }

  return (
    <>
      <Header title={t('Get updates')} onBack={nav.back} />
      <Screen>
        <Card tint={colors.greenBg} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <Pal size={64} mood="excited" char={st.char} worn={st.worn} extra={st.extra} evolved={st.evolved} />
          <View style={{ flex: 1, gap: 4 }}>
            <T v="h3">{t('Get updates from bateekh')}</T>
            <T v="small">{t('New features, Ramadan specials and offers. A few emails a month at most.')}</T>
          </View>
        </Card>

        {!editing && st.updates ? (
          <Card style={{ gap: 10 }}>
            <T v="bodyBold">{t('You’re signed up')}</T>
            <T>{st.updates.name} · {st.updates.email}</T>
            <Btn small kind="secondary" icon="edit" label={t('Change details')} onPress={() => { setAgree(false); setEditing(true); }} />
            <Btn small kind="secondary" label={t('Stop emails')} onPress={stop} disabled={busy} />
          </Card>
        ) : (
          <Card style={{ gap: 12 }}>
            <Field label={t('Your name')} value={name} onChangeText={setName} autoComplete="name" textContentType="name" maxLength={60} returnKeyType="next" />
            <Field label={t('Email')} value={email} onChangeText={setEmail} autoComplete="email" textContentType="emailAddress" keyboardType="email-address" autoCapitalize="none" autoCorrect={false} maxLength={254} />
            {email.length > 3 && !emailOk(email) && <T v="small" style={{ color: colors.haramText }}>{t('That email doesn’t look right.')}</T>}
            <Pressable
              accessibilityRole="checkbox"
              accessibilityState={{ checked: agree }}
              onPress={() => setAgree(!agree)}
              style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 10, minHeight: 44, paddingVertical: 4 }}
            >
              <View style={{ width: 26, height: 26, borderRadius: 8, borderWidth: 2.5, borderColor: colors.line, backgroundColor: agree ? colors.green : colors.card, alignItems: 'center', justifyContent: 'center', marginTop: 1 }}>
                {agree && <Icon name="check" size={16} color={colors.onFill} />}
              </View>
              <T style={{ flex: 1 }}>{t(CONSENT_TEXT)}</T>
            </Pressable>
            {error && <T v="small" style={{ color: colors.haramText }}>{error}</T>}
            <Btn kind="green" icon="check" label={busy ? t('Signing up…') : t('Sign me up')} onPress={save} disabled={!valid || busy} />
          </Card>
        )}

        <T v="small" style={{ color: colors.muted }}>
          {t('bateekh keeps your name, email, market and app language to send you updates, and never sells them. Stop emails here at any time, or use “Delete everything” in Your data.')}
        </T>
      </Screen>
    </>
  );
}
