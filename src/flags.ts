// Build flags. The default build makes no requests to bateekh's legacy cloud services
// (Supabase sign-in, sync, family, reports, global totals).
// HalalLens is ON by default (owner decision 2026-12-17: halal verdict from bateekh's own rules
// plus HalalLens when online). It only runs when the person's "Use the internet for lookups"
// setting is on. Turn it off at build time with EXPO_PUBLIC_BATEEKH_HALALLENS=0.
// Turn the legacy cloud back on with EXPO_PUBLIC_BATEEKH_LEGACY_CLOUD=1.
// Expo inlines EXPO_PUBLIC_* values when bundling, so these can't be changed by the user at runtime.

export const FLAGS = {
  /** Supabase auth, server sync, family circle, community reports, global totals. */
  legacyCloud: process.env.EXPO_PUBLIC_BATEEKH_LEGACY_CLOUD === '1',
  /** HalalLens ingredient classification API (third party). */
  halalLens: process.env.EXPO_PUBLIC_BATEEKH_HALALLENS !== '0' && process.env.EXPO_PUBLIC_BATEEKH_LEGACY_HALALLENS !== '0',
  /** Development-only tools such as the plan preview switch. Never on in release builds. */
  devTools: typeof __DEV__ !== 'undefined' ? __DEV__ : false,
} as const;
