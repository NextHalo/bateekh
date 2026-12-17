// Sign-in with Apple, Google or email, through Supabase Auth.
// Apple and Google only work once their keys are added in Supabase → Authentication → Sign In / Providers.
import type { Session } from '@supabase/supabase-js';
import * as AppleAuthentication from 'expo-apple-authentication';
import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import React, { createContext, useContext, useEffect, useState } from 'react';
import { Platform } from 'react-native';
import { isAdmin } from './api/backend';
import { supabase } from './lib/supabase';
import { FLAGS } from './flags';

WebBrowser.maybeCompleteAuthSession();

interface Auth {
  session: Session | null;
  email: string | null;
  admin: boolean;
  appleAvailable: boolean;
  signInApple: () => Promise<void>;
  signInGoogle: () => Promise<void>;
  signInEmail: (email: string, password: string) => Promise<void>;
  signUpEmail: (email: string, password: string, name: string) => Promise<'signed-in' | 'check-email'>;
  resetPassword: (email: string) => Promise<void>;
  signOut: () => Promise<void>;
}

const Ctx = createContext<Auth | null>(null);

export class Cancelled extends Error {}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [admin, setAdmin] = useState(false);
  const [appleAvailable, setAppleAvailable] = useState(false);

  useEffect(() => {
    if (Platform.OS === 'ios') AppleAuthentication.isAvailableAsync().then(setAppleAvailable).catch(() => {});
    // Local build: no session restore, no token refresh, no requests to the sign-in server.
    if (!FLAGS.legacyCloud) return;
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (session && FLAGS.legacyCloud) isAdmin().then(setAdmin);
    else setAdmin(false);
  }, [session?.user.id]);

  const value: Auth = {
    session,
    email: session?.user.email ?? null,
    admin,
    appleAvailable,

    async signInApple() {
      try {
        const cred = await AppleAuthentication.signInAsync({
          requestedScopes: [AppleAuthentication.AppleAuthenticationScope.FULL_NAME, AppleAuthentication.AppleAuthenticationScope.EMAIL],
        });
        if (!cred.identityToken) throw new Error('Apple did not return a sign-in token.');
        const { error } = await supabase.auth.signInWithIdToken({ provider: 'apple', token: cred.identityToken });
        if (error) throw error;
        // Apple only shares the name on the very first sign-in, so save it now.
        const name = [cred.fullName?.givenName, cred.fullName?.familyName].filter(Boolean).join(' ');
        if (name) await supabase.auth.updateUser({ data: { full_name: name } });
      } catch (e: any) {
        if (e?.code === 'ERR_REQUEST_CANCELED') throw new Cancelled();
        throw e;
      }
    },

    async signInGoogle() {
      const redirectTo = Linking.createURL('auth');
      const { data, error } = await supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo, skipBrowserRedirect: true } });
      if (error) throw error;
      const res = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
      if (res.type !== 'success') throw new Cancelled();
      const { queryParams } = Linking.parse(res.url);
      const code = typeof queryParams?.code === 'string' ? queryParams.code : null;
      if (!code) throw new Error(String(queryParams?.error_description || 'Google sign-in did not finish.'));
      const ex = await supabase.auth.exchangeCodeForSession(code);
      if (ex.error) throw ex.error;
    },

    async signInEmail(email, password) {
      const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
      if (error) throw error;
    },

    async signUpEmail(email, password, name) {
      const { data, error } = await supabase.auth.signUp({ email: email.trim(), password, options: { data: { full_name: name.trim() || undefined } } });
      if (error) throw error;
      return data.session ? 'signed-in' : 'check-email';
    },

    async resetPassword(email) {
      // The email link opens bateekh's "Choose a new password" screen. It works once and expires.
      const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: Linking.createURL('reset') });
      if (error) throw error;
    },

    async signOut() {
      await supabase.auth.signOut();
    },
  };

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth() {
  const a = useContext(Ctx);
  if (!a) throw new Error('useAuth must be inside AuthProvider');
  return a;
}
