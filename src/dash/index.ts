// Bateekh Dash inside the app: the game itself is a bundled web page (assets/dash/dash.html,
// built from the Bateekh Dash repo by tools/pack_dash.py). It runs offline and sends one message
// when a run ends. This file turns that message into XP and challenge progress.
import AsyncStorage from '@react-native-async-storage/async-storage';

/** Most XP a player can earn from Dash in one day, so the game can't replace scanning. */
export const DASH_XP_PER_DAY = 30;
/** One XP for every this many metres run. */
export const METRES_PER_XP = 50;
/** Distance for the "long run" challenge. */
export const LONG_RUN_M = 300;

export type DashRun = { score: number; dist: number; record: boolean };
export type DashLocal = { best: number; runs: number; xpDay: string; xpToday: number };

const KEY = 'bateekh.dash.v1';
const EMPTY: DashLocal = { best: 0, runs: 0, xpDay: '', xpToday: 0 };

const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.floor(v) : null);

/** The game page is untrusted data: accept only the one message shape we expect. */
export function parseRun(raw: string): DashRun | null {
  if (typeof raw !== 'string' || raw.length > 500) return null;
  try {
    const m = JSON.parse(raw);
    if (!m || m.type !== 'bateekh-dash:run') return null;
    const score = num(m.score);
    const dist = num(m.dist);
    if (score === null || dist === null || score > 10_000_000 || dist > 1_000_000) return null;
    return { score, dist, record: m.record === true };
  } catch {
    return null;
  }
}

export const today = (d = new Date()) => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;

export function xpForRun(dist: number, alreadyToday: number) {
  return Math.max(0, Math.min(Math.floor(dist / METRES_PER_XP), DASH_XP_PER_DAY - alreadyToday));
}

/** Applies one finished run to the saved totals. Returns the new totals and the XP to give. */
export function applyRun(l: DashLocal, run: DashRun, day = today()): { next: DashLocal; xp: number } {
  const before = l.xpDay === day ? l.xpToday : 0;
  const xp = xpForRun(run.dist, before);
  return { xp, next: { best: Math.max(l.best, run.score), runs: l.runs + 1, xpDay: day, xpToday: before + xp } };
}

export async function loadDash(): Promise<DashLocal> {
  try {
    const s = await AsyncStorage.getItem(KEY);
    return s ? { ...EMPTY, ...JSON.parse(s) } : { ...EMPTY };
  } catch {
    return { ...EMPTY };
  }
}

export async function saveDash(l: DashLocal) {
  try { await AsyncStorage.setItem(KEY, JSON.stringify(l)); } catch {}
}

/** Set by "Delete everything": the game page clears its own saves the next time it opens. */
export const DASH_RESET_KEY = 'bateekh.dash.reset';

export async function forgetDash() {
  try {
    await AsyncStorage.removeItem(KEY);
    await AsyncStorage.setItem(DASH_RESET_KEY, '1');
  } catch {}
}
