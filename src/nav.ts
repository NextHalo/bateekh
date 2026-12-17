export type Route =
  | { name: 'home' }
  | { name: 'scan' }
  | { name: 'result'; id: string }
  | { name: 'share'; id: string }
  | { name: 'pal' }
  | { name: 'history' }
  | { name: 'paywall' }
  | { name: 'settings' }
  | { name: 'signin'; then?: Route }
  | { name: 'report'; id?: string }
  | { name: 'myreports' }
  | { name: 'admin' }
  | { name: 'family' }
  | { name: 'currency' }
  | { name: 'language' }
  | { name: 'newpassword'; error?: boolean }
  | { name: 'manual'; barcode?: string; editId?: string }
  | { name: 'owner'; query?: string }
  | { name: 'inbox' }
  | { name: 'avoid' };

export interface Nav {
  go: (r: Route) => void;
  back: () => void;
  /** Replace the current screen (e.g. after sign-in, go where the user was heading). */
  replace: (r: Route) => void;
}
