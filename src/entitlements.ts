// One place that decides which features are available.
// Release builds: "local-full" — the live Free / Plus / Family plans below, from the (demo) subscription.
// Development builds only: preview the planned Free / Plus / Family limits to design the
// future plans. Evidence and basic scanning are never locked in any mode.
import { FLAGS } from './flags';

export type PlanMode = 'local-full' | 'free-preview' | 'plus-preview' | 'family-preview';

export type Feature =
  | 'scan' // barcode, label paste, typed lookups
  | 'evidence' // full ingredient and boycott evidence
  | 'all-pals' // every pal and outfit
  | 'pantry-unlimited'
  | 'watch-unlimited'
  | 'lists-unlimited'
  | 'compare-4'
  | 'bulk-scan'
  | 'advanced-preferences'
  | 'assistant'
  | 'receipts'
  | 'travel-packs'
  | 'household-profiles';

export interface Limits {
  pantryProducts: number;
  watchedProducts: number;
  lists: number;
  compareProducts: number;
  profiles: number;
}

const UNLIMITED = Number.POSITIVE_INFINITY;
const FULL: Limits = { pantryProducts: UNLIMITED, watchedProducts: UNLIMITED, lists: UNLIMITED, compareProducts: 4, profiles: 6 };

const PREVIEW: Record<Exclude<PlanMode, 'local-full'>, { features: Feature[]; limits: Limits }> = {
  'free-preview': {
    features: ['scan', 'evidence'],
    limits: { pantryProducts: 10, watchedProducts: 3, lists: 1, compareProducts: 2, profiles: 1 },
  },
  'plus-preview': {
    features: ['scan', 'evidence', 'all-pals', 'pantry-unlimited', 'watch-unlimited', 'lists-unlimited', 'compare-4', 'bulk-scan', 'advanced-preferences', 'assistant', 'receipts', 'travel-packs'],
    limits: { pantryProducts: UNLIMITED, watchedProducts: UNLIMITED, lists: UNLIMITED, compareProducts: 4, profiles: 1 },
  },
  'family-preview': {
    features: ['scan', 'evidence', 'all-pals', 'pantry-unlimited', 'watch-unlimited', 'lists-unlimited', 'compare-4', 'bulk-scan', 'advanced-preferences', 'assistant', 'receipts', 'travel-packs', 'household-profiles'],
    limits: { ...FULL, profiles: 6 },
  },
};

let mode: PlanMode = 'local-full';

// The live plans (owner decision 2026-12-17). Free: 10 scans a month (counted in the store),
// limited pantry, one list, 3 watched products, compare 2; Travel mode and Receipts are bateekh+.
// Ask bateekh, bulk scan and household profiles stay free. Results and evidence are never locked.
export type Subscription = 'free' | 'plus' | 'family';
let sub: Subscription = 'free';
/** Set from the (demo) subscription on every render of the store. */
export function setSubscription(s: Subscription) {
  sub = s;
}
export const subscription = () => sub;
const LIVE: Record<Subscription, { features: Feature[]; limits: Limits }> = {
  free: {
    features: ['scan', 'evidence', 'assistant', 'bulk-scan', 'household-profiles', 'advanced-preferences'],
    limits: { pantryProducts: 10, watchedProducts: 3, lists: 1, compareProducts: 2, profiles: 6 },
  },
  plus: {
    features: ['scan', 'evidence', 'assistant', 'bulk-scan', 'household-profiles', 'advanced-preferences', 'all-pals', 'pantry-unlimited', 'watch-unlimited', 'lists-unlimited', 'compare-4', 'receipts', 'travel-packs'],
    limits: { ...FULL },
  },
  family: {
    features: ['scan', 'evidence', 'assistant', 'bulk-scan', 'household-profiles', 'advanced-preferences', 'all-pals', 'pantry-unlimited', 'watch-unlimited', 'lists-unlimited', 'compare-4', 'receipts', 'travel-packs'],
    limits: { ...FULL, profiles: 6 },
  },
};

/** Development builds only. In release builds this does nothing. */
export function setPreviewMode(m: PlanMode) {
  if (!FLAGS.devTools) return;
  mode = m;
}
export const planMode = () => mode;
export const canSwitchPlans = () => FLAGS.devTools;

const NEVER_LOCKED: Feature[] = ['scan', 'evidence'];

export function can(f: Feature): boolean {
  if (NEVER_LOCKED.includes(f)) return true;
  return (mode === 'local-full' ? LIVE[sub] : PREVIEW[mode]).features.includes(f);
}

export function limits(): Limits {
  return mode === 'local-full' ? LIVE[sub].limits : PREVIEW[mode].limits;
}

/** Illustrative prices for design previews only. Nothing is for sale in this build. */
export const ILLUSTRATIVE_PRICES = {
  plus: { monthly: 'A$5.99', yearly: 'A$39.99' },
  family: { monthly: 'A$9.99', yearly: 'A$69.99' },
} as const;
