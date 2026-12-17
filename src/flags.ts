// Build flags. The default "local" build makes no requests to bateekh's legacy cloud services
// (Supabase sign-in, sync, family, reports, global totals) or to HalalLens.
// Turn legacy pieces back on at build time, e.g.:
//   EXPO_PUBLIC_BATEEKH_LEGACY_CLOUD=1 EXPO_PUBLIC_BATEEKH_LEGACY_HALALLENS=1 npx expo start
// Expo inlines EXPO_PUBLIC_* values when bundling, so these can't be changed by the user at runtime.

export const FLAGS = {
  /** Supabase auth, server sync, family circle, community reports, global totals. */
  legacyCloud: process.env.EXPO_PUBLIC_BATEEKH_LEGACY_CLOUD === '1',
  /** HalalLens ingredient classification API (third party). */
  halalLens: process.env.EXPO_PUBLIC_BATEEKH_LEGACY_HALALLENS === '1',
  /** Development-only tools such as the plan preview switch. Never on in release builds. */
  devTools: typeof __DEV__ !== 'undefined' ? __DEV__ : false,
} as const;
