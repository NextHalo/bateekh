// One place that decides which features are available.
// Release builds: "local-full" — everything that works is available, nothing is sold.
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

/** Development builds only. In release builds this does nothing. */
export function setPreviewMode(m: PlanMode) {
  if (!FLAGS.devTools) return;
  mode = m;
}
export const planMode = () => mode;
export const canSwitchPlans = () => FLAGS.devTools;

const NEVER_LOCKED: Feature[] = ['scan', 'evidence'];

export function can(f: Feature): boolean {
  if (NEVER_LOCKED.includes(f) || mode === 'local-full') return true;
  return PREVIEW[mode].features.includes(f);
}

export function limits(): Limits {
  return mode === 'local-full' ? FULL : PREVIEW[mode].limits;
}

/** Illustrative prices for design previews only. Nothing is for sale in this build. */
export const ILLUSTRATIVE_PRICES = {
  plus: { monthly: 'A$5.99', yearly: 'A$39.99' },
  family: { monthly: 'A$9.99', yearly: 'A$69.99' },
} as const;
