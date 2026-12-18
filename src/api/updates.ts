// "Get updates from bateekh": name and email, sent to bateekh's Supabase only when the person
// fills in the form and ticks the consent box. A random secret in the phone's Keychain lets
// this phone change or remove its own sign-up; the server keeps only a hash of it.
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Crypto from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from '../lib/supabase';
import { allowPrefix, getJson } from '../net';

const RPC = `${SUPABASE_URL}/rest/v1/rpc/`;
allowPrefix(RPC + 'updates_');
const SECRET_KEY = 'bateekh.updates.secret';

/** The exact words the person agrees to; stored with the sign-up as the record of consent. */
export const CONSENT_TEXT = 'Yes, email me news, features and offers from bateekh. I can unsubscribe at any time.';

export const emailOk = (e: string) => /^[^@\s<>]+@[^@\s<>]+\.[A-Za-z]{2,}$/.test(e.trim()) && e.trim().length <= 254;
export const nameOk = (n: string) => n.trim().length >= 1 && n.trim().length <= 60 && !/[<>{}\\]/.test(n);

async function store(): Promise<{ get: () => Promise<string | null>; set: (v: string | null) => Promise<void> }> {
  const secure = Platform.OS !== 'web' && (await SecureStore.isAvailableAsync().catch(() => false));
  return secure
    ? {
        get: () => SecureStore.getItemAsync(SECRET_KEY),
        set: (v) => (v ? SecureStore.setItemAsync(SECRET_KEY, v, { keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY }) : SecureStore.deleteItemAsync(SECRET_KEY)),
      }
    : { get: () => AsyncStorage.getItem(SECRET_KEY), set: (v) => (v ? AsyncStorage.setItem(SECRET_KEY, v) : AsyncStorage.removeItem(SECRET_KEY)) };
}

async function secret(create: boolean): Promise<string | null> {
  const s = await store();
  let v = await s.get().catch(() => null);
  if (!v && create) {
    const bytes = await Crypto.getRandomBytesAsync(32);
    v = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
    await s.set(v);
  }
  return v;
}

const call = (fn: string, args: Record<string, unknown>) =>
  getJson<boolean>(RPC + fn, {
    method: 'POST',
    body: JSON.stringify(args),
    headers: { apikey: SUPABASE_PUBLISHABLE_KEY, 'Content-Type': 'application/json' },
    timeoutMs: 8000,
  });

export async function subscribe(name: string, email: string, country: string | null, lang: string | null) {
  const s = await secret(true);
  await call('updates_subscribe', { p_secret: s, p_name: name.trim(), p_email: email.trim(), p_country: country, p_lang: lang, p_consent: CONSENT_TEXT });
}

/** Removes the sign-up from the server. Returns false if it couldn't be reached. */
export async function unsubscribe(): Promise<boolean> {
  const s = await secret(false);
  if (!s) return true;
  try {
    await call('updates_unsubscribe', { p_secret: s });
    await (await store()).set(null);
    return true;
  } catch {
    return false;
  }
}
