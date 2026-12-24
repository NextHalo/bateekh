export type Route =
  | { name: 'home' }
  | { name: 'explore'; q?: string }
  | { name: 'pantry'; segment?: PantrySegment }
  | { name: 'profile' }
  | { name: 'brand'; brand: string }
  | { name: 'ingredient'; key: string }
  | { name: 'list'; id: string }
  | { name: 'pantryItem'; id: string }
  | { name: 'sources' }
  | { name: 'data' }
  | { name: 'household' }
  | { name: 'market' }
  | { name: 'swaps'; id: string }
  | { name: 'compare'; ids: string[] }
  | { name: 'planPreview'; feature: string }
  | { name: 'ask'; id?: string; ids?: string[] }
  | { name: 'scan'; mode?: 'barcode' | 'brand' | 'ingredient'; bulk?: boolean }
  | { name: 'result'; id: string }
  | { name: 'share'; id: string }
  | { name: 'pal' }
  | { name: 'history' }
  | { name: 'paywall'; reason?: string }
  | { name: 'settings' }
  | { name: 'signin'; then?: Route }
  | { name: 'report'; id?: string }
  | { name: 'myreports' }
  | { name: 'admin' }
  | { name: 'family' }
  | { name: 'currency' }
  | { name: 'language' }
  | { name: 'newpassword'; error?: boolean }
  | { name: 'manual'; barcode?: string; editId?: string; photo?: boolean }
  | { name: 'owner'; query?: string }
  | { name: 'inbox' }
  | { name: 'avoid' }
  | { name: 'receipts' }
  | { name: 'receipt'; id?: string }
  | { name: 'travel' }
  | { name: 'drafts' }
  | { name: 'draft'; id?: string; scanId?: string }
  | { name: 'dash' }
  | { name: 'recap' }
  | { name: 'guide' }
  | { name: 'updates' }
  | { name: 'words'; id?: string; rain?: boolean }
  | { name: 'tech'; query?: string; category?: string }
  | { name: 'techCompany'; company: string }
  | { name: 'halalSettings' };

export type PantrySegment = 'products' | 'lists' | 'history';
export type Tab = 'home' | 'explore' | 'pantry' | 'profile';
/** Routes that are the root of a tab. Going to one switches tabs instead of stacking. */
export const TAB_ROOT: Record<string, Tab> = { home: 'home', explore: 'explore', pantry: 'pantry', history: 'pantry', profile: 'profile', settings: 'profile' };

export interface Nav {
  go: (r: Route) => void;
  back: () => void;
  /** Replace the current screen (e.g. after sign-in, go where the user was heading). */
  replace: (r: Route) => void;
}

/** Tapping the tab you're already on: screens in that tab scroll back to the top. */
type Listener = (tab: Tab) => void;
const listeners = new Set<Listener>();
export function onTabReselect(fn: Listener) {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}
export function emitTabReselect(tab: Tab) {
  for (const fn of listeners) fn(tab);
}
