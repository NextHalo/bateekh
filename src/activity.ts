// Small in-app signal for daily challenges: screens and the local database report what the
// person just did, and the store moves the matching challenge forward. Nothing leaves the phone.
type Fn = (id: string) => void;
const subs = new Set<Fn>();
export function onActivity(fn: Fn) {
  subs.add(fn);
  return () => void subs.delete(fn);
}
export function activity(id: string) {
  // Run after the current update so database writes and screen changes finish first.
  setTimeout(() => subs.forEach((f) => f(id)), 0);
}
