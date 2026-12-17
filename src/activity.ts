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

/** Big moments get a full-screen celebration (level up, pal evolves, all of today's challenges). */
export type Celebration = { kind: 'level' | 'evolve' | 'challenges'; level?: number; unlocked?: string[] };
const cel = new Set<(c: Celebration) => void>();
let lastCel = '';
export function onCelebrate(fn: (c: Celebration) => void) {
  cel.add(fn);
  return () => void cel.delete(fn);
}
export function celebrate(c: Celebration) {
  // State updaters can run twice in development; show each moment once.
  const key = JSON.stringify(c) + Math.floor(Date.now() / 2000);
  if (key === lastCel) return;
  lastCel = key;
  setTimeout(() => cel.forEach((f) => f(c)), 0);
}
