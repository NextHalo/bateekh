// Supabase connection for bateekh. The publishable key is safe to ship in the app:
// every table is protected by row-level security on the server.
import 'react-native-url-polyfill/auto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';
import { AppState } from 'react-native';
import { FLAGS } from '../flags';

export const SUPABASE_URL = 'https://bqmzvpmnlnpoppbknkcb.supabase.co';
export const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_UcFPOt1FnhU55N9umc_NPw_CCsSarpF';

export const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
  auth: {
    storage: AsyncStorage,
    // Local build: the client exists (legacy screens import it) but never restores or refreshes a session.
    autoRefreshToken: FLAGS.legacyCloud,
    persistSession: FLAGS.legacyCloud,
    detectSessionInUrl: false,
    flowType: 'pkce', // Google sign-in comes back to the app with a one-time code
  },
});

// Keep the login fresh only while the app is open (Supabase's recommended setup for React Native).
if (FLAGS.legacyCloud) {
  AppState.addEventListener('change', (state) => {
    if (state === 'active') supabase.auth.startAutoRefresh();
    else supabase.auth.stopAutoRefresh();
  });
}
