import { DEFAULT_STRICTNESS, setStrictness as setHalalStrictness, type Strictness } from './halal/rules';
import { getLang } from './i18n';
import { askPermission, sync as syncReminders } from './reminders';
import { celebrate, onActivity } from './activity';
// App state kept on the phone (works offline), and copied to the bateekh server when signed in.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { endTravel, expireTravel, startTravel, type Travel } from './travel';
import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import { getProfile, mySubmissions, putBack as serverPutBack, saveScan, updateProfile } from './api/backend';
import { useAuth } from './auth';
import { ALL_DONE_XP, BADGES, BONUS_XP, bumpStreak, CHALLENGE_XP, CHALLENGES, charById, CHARS, dayKey, EVOLVE, EXCL, isRamadan, ITEMS, levelInfo, liveStreak, migrateXp, picksFor, streakBonus, XP, type Streak } from './game';

const FREE_SCANS = 10;
/** When the free scans start again: the 1st of next month, in the app language. */
export function scansResetOn(now = new Date()) {
  const d = new Date(now.getFullYear(), now.getMonth() + 1, 1);
  try {
    return d.toLocaleDateString(getLang(), { day: 'numeric', month: 'long' });
  } catch {
    return d.toDateString();
  }
}
const monthKey = () => new Date().toISOString().slice(0, 7);
import { deviceLang, setLang as applyLang, t, type Lang } from './i18n';
import { detectCurrency } from './money';
import { can, planMode, setSubscription } from './entitlements';
import { assessmentOf, boycottOf, type ScanRecord } from './scan';
import { FLAGS } from './flags';
import { normKey } from './text/normalize';
import { networkAllowed, setNetworkAllowed } from './net';
import { newSeed } from './words';
import { roughly, syncWidget } from './widget';
import { roughArea } from './location';
import { configurePurchases, demoSubscriptionAllowed, purchasesAvailable, type Active } from './purchases';
import { flush as flushInsights, logPutBack, logScan, setInsights } from './api/insights';
import { getDb, type SqlDriver } from './db';
import { migrateLegacy } from './db/migrateLegacy';
import { refreshWatched, unreadCount } from './watch';
import { forgetLocalLists } from './boycott';
import { DEMO } from './demo';
import { addPrice, deleteAllData, productKeyOf, recentScans, saveScan as saveScanLocal, setKept, updateScan } from './db/repo';
import type { PriceObservation } from './api/prices';

interface Saved {
  onboarded: boolean;
  scansUsed: number;
  xp: number;
  bond: Record<string, number>;
  char: string;
  worn: string | null;
  extra: string | null;
  history: ScanRecord[];
  streak: Streak;
  cur: string | null; // null = follow the phone's region
  lang: Lang | null; // null = follow the phone's language
  badges: string[];
  daily: { day: string; prog: Record<string, number>; done: string[]; bonus: boolean };
  /** Ingredient names or E-numbers the person wants flagged (their own preference, local only). */
  avoidIngredients: string[];
  /** Barcodes that couldn't be looked up yet (no connection, service down). */
  pending: { barcode: string; at: number; reason: string }[];
  /** Product keys already rewarded, so scanning the same thing again gives no XP. */
  rewarded: string[];
  /** "Use the internet for lookups" setting. */
  network: boolean;
  /** Send anonymous scan data to bateekh (on unless turned off in Profile). */
  shareScans: boolean;
  /** "Get updates from bateekh" sign-up on this phone, and whether we've asked once already. */
  updates: { name: string; email: string } | null;
  updatesAsked: boolean;
  /** Pal's words: random per install so friends see different lines; kept lines; rain reminders. */
  wordsSeed: number | null;
  keptWords: string[];
  rainOn: boolean;
  /** Approximate area (about 1 km) for the widget's rain check, only while rain reminders are on. */
  rainSpot: { lat: number; lon: number; at: number } | null;
  /** Open Food Facts country tag for online search and price context, e.g. "en:australia". null = all markets. */
  market: string | null;
  /** Brands followed from Explore (shown there for quick access). */
  followed: string[];
  /** Dietary preferences the person chose. Shown as context; bateekh doesn't rule on them. */
  dietary: string[];
  /** Prefer products with a halal label claim when suggesting swaps. */
  preferCertified: boolean;
  /** Vibrate on an accepted scan. */
  haptics: boolean;
  /** Streak and challenge reminders (local notifications). */
  reminders: boolean;
  /** Which first step the person chose in onboarding. */
  firstStep: 'scan' | 'explore' | null;
  /** Check results against everyone's avoid lists in the household, not just mine. */
  householdCheck: boolean;
  /** Avoid terms from other household profiles (kept in sync by the Household screen). */
  householdTerms: string[];
  /** Travel mode: the market is switched to `dest` for now and goes back to `home` when it ends. */
  travel: Travel | null;
  /** Months this phone's player finished #1 in Catch the Halal (each unlocks a 1-of-1 pal). */
  gameWins: string[];
  /** bateekh+ demo subscription (no payment is ever taken; this build has no billing). */
  plusDemo: PlusDemo | null;
  /** Makes each person's daily challenges different (random, kept on this phone). */
  challengeSalt: string;
  /** Halal settings where scholars differ (see halal/rules.ts). */
  strictness: Strictness;
  /** Which level curve `xp` is measured on (2 = Dec 2026). */
  xpCurve: number;
  /** Free plan: distinct products scanned this calendar month (10 allowed). */
  scanMonth: { month: string; keys: string[] };
}
export interface PlusDemo {
  plan: 'plus' | 'family';
  period: 'monthly' | 'yearly';
  since: number;
}

const KEY = 'bateekh:v2';
const initial: Saved = {
  onboarded: false,
  scansUsed: 0,
  xp: 0,
  bond: {},
  char: 'melon',
  worn: 'scarf',
  extra: null,
  history: [],
  streak: { count: 0, last: null, freezes: 1 },
  cur: null,
  lang: null,
  badges: [],
  daily: { day: '', prog: {}, done: [], bonus: false },
  avoidIngredients: [],
  pending: [],
  rewarded: [],
  network: true,
  shareScans: true,
  updates: null,
  updatesAsked: false,
  wordsSeed: null,
  keptWords: [],
  rainOn: false,
  rainSpot: null,
  market: null,
  followed: [],
  dietary: [],
  preferCertified: false,
  haptics: true,
  reminders: false,
  firstStep: null,
  householdCheck: false,
  householdTerms: [],
  travel: null,
  gameWins: [],
  plusDemo: null,
  challengeSalt: '',
  strictness: DEFAULT_STRICTNESS,
  xpCurve: 2,
  scanMonth: { month: '', keys: [] },
};

interface Store extends Saved {
  ready: boolean;
  isPro: boolean;
  /** The App Store subscription, when bateekh+ is bought for real. */
  sub: Active | null;
  setSub: (a: Active | null) => void;
  /** This build takes real payments (RevenueCat key present); otherwise bateekh+ is the demo. */
  realBilling: boolean;
  /** bateekh+ is on: a real subscription, or the demo in builds without billing. */
  hasPlus: boolean;
  level: number;
  levelInto: number;
  levelNeed: number;
  evolved: boolean;
  streakNow: number;
  currency: string;
  canScan: boolean;
  /** Free scans left this month (Infinity with bateekh+). */
  scansLeft: number;
  /** Counts as today's activity for the streak (playing the game, finishing a challenge). */
  markActive: () => void;
  keptTotal: number;
  /** Messages to show after an action (level ups, unlocks, badges), one at a time. */
  notice: string | null;
  /** Today's three challenges with progress. */
  today: { id: string; text: string; goal: number; prog: number; done: boolean; bonus?: boolean }[];
  /** Counts toward a daily challenge (e.g. 'share', 'ingred'). */
  progress: (id: string, n?: number) => void;
  award: (id: string) => void;
  /** XP (and optionally a badge) once per distinct action key, e.g. "list-done:<id>". Repeats give nothing. */
  rewardOnce: (key: string, xp: number, badge?: string) => void;
  clearNotice: () => void;
  /** Short confirmation at the bottom of the screen. */
  say: (message: string) => void;
  /** Updates one saved scan (memory and database). */
  patchScan: (id: string, patch: Partial<ScanRecord>) => void;
  finishOnboarding: () => void;
  addScan: (r: ScanRecord) => void;
  /** obs: a real Open Prices observation the person kept unchanged; saved as a price record. */
  putBack: (id: string, aud: number, obs?: PriceObservation | null) => Promise<boolean>;
  addXP: (n: number) => void;
  setChar: (id: string) => void;
  wear: (id: string | null) => void;
  setExtra: (id: string | null) => void;
  setCurrency: (c: string | null) => void;
  /** The language in use, and a setter (null = follow the phone). */
  language: Lang;
  setLanguage: (l: Lang | null) => void;
  refreshPro: () => Promise<void>;
  resetLocal: () => void;
  setAvoidIngredients: (list: string[]) => void;
  addPending: (barcode: string, reason: string) => void;
  removePending: (barcode: string) => void;
  setNetwork: (on: boolean) => void;
  setShareScans: (on: boolean) => void;
  setUpdates: (u: { name: string; email: string } | null) => void;
  markUpdatesAsked: () => void;
  toggleKeepWord: (id: string) => void;
  setRain: (on: boolean, spot?: { lat: number; lon: number } | null) => void;
  setMarket: (m: string | null) => void;
  startTravel: (dest: string, days: number | null) => void;
  endTravel: () => void;
  addGameWins: (months: string[]) => string[];
  startPlusDemo: (plan: PlusDemo['plan'], period: PlusDemo['period']) => void;
  endPlusDemo: () => void;
  toggleFollow: (brand: string) => void;
  setDietary: (d: string[]) => void;
  setPreferCertified: (on: boolean) => void;
  setHaptics: (on: boolean) => void;
  setStrictness: (s: Partial<Strictness>) => void;
  /** Turns reminders on (asks permission first). Resolves false if the phone said no. */
  setReminders: (on: boolean) => Promise<boolean>;
  setFirstStep: (s: 'scan' | 'explore') => void;
  setHousehold: (on: boolean, terms?: string[]) => void;
  /** The avoid list results should use: mine, plus the household's when that's switched on. */
  avoidAll: string[];
  /** The on-phone database, or null if it couldn't open (history then lives in AsyncStorage). */
  db: SqlDriver | null;
  /** Unread changes to watched products. */
  unread: number;
  /** Re-reads watched products that are due (or all, with force). Returns new inbox items. */
  refreshWatch: (force?: boolean) => Promise<number>;
  recountInbox: () => void;
  /** Increases whenever pantry or lists change, so mounted screens re-read them. */
  dataVersion: number;
  bumpData: () => void;
}

const Ctx = createContext<Store | null>(null);

/** The old server column wants one word. Legacy cloud builds only. */
function legacyStatus(r: ScanRecord): string {
  const a = assessmentOf(r);
  if (!a) return 'UNKNOWN';
  if (a.state === 'flagged' && a.findings.some((f) => f.kind === 'flagged' && f.source === 'halallens')) return 'HARAM';
  if (a.state === 'needs-check') return 'MUSHBOOH';
  if (a.state === 'no-flags') return 'HALAL';
  return 'UNKNOWN';
}

/** Identity of a product for rewards: barcode, else brand + name. */
export function productKey(r: ScanRecord): string {
  if (r.barcode) return 'b:' + r.barcode;
  return 'n:' + normKey((r.brand ?? '') + ' ' + r.name);
}

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const { session } = useAuth();
  const [state, setState] = useState<Saved>(initial);
  const [ready, setReady] = useState(false);
  const [isPro, setIsPro] = useState(false);
  // Real bateekh+ from the App Store (RevenueCat). When the build has no key, the demo stays.
  const [sub, setSub] = useState<Active | null>(null);
  useEffect(() => configurePurchases(setSub), []);
  const realBilling = purchasesAvailable();
  const demo = realBilling || !demoSubscriptionAllowed() ? null : state.plusDemo;
  const paid = !!sub || !!demo;
  // When a real subscription ends (paid -> not paid), do what ending the demo does:
  // bateekh+-only pals and items go back to the free ones, and Travel mode ends.
  const wasPaid = useRef(false);
  useEffect(() => {
    if (!realBilling) return;
    if (wasPaid.current && !paid)
      setState((s) => ({ ...s, ...(s.travel ? endTravel(s) : {}), char: s.char === 'cat' || (s.char === 'lamp' && !isRamadan()) ? 'melon' : s.char, worn: s.worn === 'eid' ? null : s.worn }));
    wasPaid.current = paid;
  }, [paid, realBilling]);
  const [notices, setNotices] = useState<string[]>([]);
  // Messages that arrive together (XP, a badge and a challenge after one scan) become one line.
  const burst = useRef<{ msgs: string[]; timer: ReturnType<typeof setTimeout> | null }>({ msgs: [], timer: null });
  const say = (m: string) => {
    const b = burst.current;
    if (!b.msgs.includes(m)) b.msgs.push(m);
    if (b.timer) return;
    b.timer = setTimeout(() => {
      const line = b.msgs.slice(0, 3).join(' · ');
      b.msgs = [];
      b.timer = null;
      setNotices((q) => (q[q.length - 1] === line ? q : [...q, line]));
    }, 250);
  };
  const detected = useRef(detectCurrency()).current;
  const signedIn = FLAGS.legacyCloud && !!session;

  // The on-phone database holds scan history. Settings, XP and pals stay in AsyncStorage.
  const dbRef = useRef<SqlDriver | null>(null);
  const [dbOk, setDbOk] = useState(false);
  const [unread, setUnread] = useState(0);
  const [dataVersion, setDataVersion] = useState(0);
  const watching = useRef(false);
  const recountInbox = () => {
    if (dbRef.current) unreadCount(dbRef.current).then(setUnread, () => {});
  };
  const refreshWatch = async (force = false) => {
    const db = dbRef.current;
    if (!db || watching.current || !networkAllowed()) return 0;
    watching.current = true;
    try {
      const r = await refreshWatched(db, { force });
      recountInbox();
      return r.newEvents;
    } catch {
      return 0;
    } finally {
      watching.current = false;
    }
  };

  useEffect(() => {
    (async () => {
      try {
        const s = await AsyncStorage.getItem(KEY);
        if (s) {
          const saved = JSON.parse(s);
          // Levels got slower on 17 Dec 2026; existing XP is converted once so nobody loses a level.
          if (saved.xpCurve !== 2) saved.xp = migrateXp(saved.xp ?? 0);
          setState(expireTravel({ ...initial, ...saved, xpCurve: 2 }, Date.now()));
        }
        setState((x) => (x.challengeSalt ? x : { ...x, challengeSalt: Math.random().toString(36).slice(2, 10) }));
      } catch {}
      // Move 1.x history into the database once (backed up, verified, idempotent), then read it from there.
      const db = await getDb();
      if (db) {
        try {
          await migrateLegacy(db, AsyncStorage);
          const history = await recentScans(db);
          dbRef.current = db;
          setState((s) => ({ ...s, history }));
          setDbOk(true);
        } catch {
          // Keep using the AsyncStorage copy; the migration retries next launch.
        }
      }
      setIsPro(planMode() !== 'local-full' && can('all-pals'));
      setReady(true);
    })();
  }, []);

  useEffect(() => {
    // Once history lives in the database it isn't duplicated in the settings blob.
    if (ready) AsyncStorage.setItem(KEY, JSON.stringify(dbOk ? { ...state, history: [] } : state)).catch(() => {});
  }, [state, ready, dbOk]);

  /** Changes one saved scan in memory and in the database. */
  const patchRecord = (id: string, patch: Partial<ScanRecord>) =>
    setState((s) => {
      const history = s.history.map((h) => (h.id === id ? { ...h, ...patch } : h));
      const r = history.find((h) => h.id === id);
      if (r && dbRef.current) updateScan(dbRef.current, r).catch(() => {});
      return { ...s, history };
    });

  useEffect(() => setNetworkAllowed(state.network), [state.network]);
  // The home screen widget: give this install its own words order, and share rain settings.
  useEffect(() => {
    if (!ready) return;
    if (state.wordsSeed == null) {
      setState((s) => ({ ...s, wordsSeed: newSeed() }));
      return;
    }
    syncWidget({ seed: state.wordsSeed, rainOn: state.rainOn, lat: state.rainSpot?.lat ?? null, lon: state.rainSpot?.lon ?? null });
  }, [ready, state.wordsSeed, state.rainOn, state.rainSpot]);
  // Rain reminders: refresh the approximate area at most every 6 hours, only with permission already given.
  useEffect(() => {
    if (!ready || !state.rainOn || (state.rainSpot && Date.now() - state.rainSpot.at < 6 * 3600e3)) return;
    roughArea(false).then((spot) => spot && setState((s) => (s.rainOn ? { ...s, rainSpot: { ...spot, at: Date.now() } } : s)));
  }, [ready, state.rainOn]);
  // Anonymous scan data follows the Profile switch; anything queued offline is sent when back online.
  useEffect(() => {
    setInsights(state.shareScans, { market: state.market, lang: state.lang });
    if (state.shareScans && state.network) void flushInsights();
  }, [state.shareScans, state.network, state.market, state.lang]);

  // Watched products: check what's due once the app has loaded (and when lookups are turned back on).
  useEffect(() => {
    if (!dbOk) return;
    recountInbox();
    if (state.network) refreshWatch();
  }, [dbOk, state.network]);

  // On sign-in, bring back progress from another phone (the higher XP wins).
  useEffect(() => {
    if (!ready || !session) return;
    getProfile().then((p) => {
      if (!p) return;
      setState((s) => ({
        ...s,
        xp: Math.max(s.xp, p.xp ?? 0),
        char: s.xp >= (p.xp ?? 0) ? s.char : p.pal_char || s.char,
        cur: s.cur ?? p.currency,
      }));
    });
  }, [ready, session?.user.id]);

  // Community helper badge: one of your reports was approved.
  useEffect(() => {
    if (!ready || !session || state.badges.includes('contrib')) return;
    mySubmissions()
      .then((subs) => subs.some((x) => x.status === 'approved') && setState((s) => awardIn(s, 'contrib')))
      .catch(() => {});
  }, [ready, session?.user.id]);

  // Anything saved while offline (no signal) is sent once the app is open and signed in again.
  useEffect(() => {
    if (!ready || !signedIn) return;
    const todo = state.history.filter((h) => h.scanPending || h.keptPending).slice(0, 20);
    if (!todo.length) return;
    (async () => {
      for (const r of todo) {
        const b = boycottOf(r);
        try {
          let serverId = r.serverId;
          if (r.scanPending) {
            serverId = await saveScan({ product_name: r.name, brand: r.brand, barcode: r.barcode, halal_status: legacyStatus(r), boycott_brand: b?.name ?? null });
          }
          if (r.keptPending && b && r.kept != null) {
            const key = r.barcode || r.name.toLowerCase().replace(/[^a-z0-9]/g, '');
            await serverPutBack({ scan_id: serverId, product_key: key, brand: b.name, amount_aud: r.kept, kept_on: dayKey(new Date(r.at)) });
          }
          patchRecord(r.id, { serverId, scanPending: false, keptPending: false });
        } catch {
          break; // still offline: try again next time
        }
      }
    })();
  }, [ready, signedIn]);

  // Keep the server copy of XP, pal and currency up to date (used by the family leaderboard).
  useEffect(() => {
    if (!ready || !signedIn) return;
    const t = setTimeout(() => updateProfile({ xp: state.xp, pal_char: state.char, currency: state.cur }).catch(() => {}), 1500);
    return () => clearTimeout(t);
  }, [ready, signedIn, state.xp, state.char, state.cur]);

  /** Adds XP to the level and to the active pal's bond, and says what was unlocked. */
  function gain(s: Saved, n0: number): Saved {
    // Streak bonus: +10% XP per streak day, up to +50%.
    const n = Math.round(n0 * (1 + streakBonus(liveStreak(s.streak))));
    const before = levelInfo(s.xp).level;
    const b0 = s.bond[s.char] || 0;
    const next = { ...s, xp: s.xp + n, bond: { ...s.bond, [s.char]: b0 + n } };
    const after = levelInfo(next.xp).level;
    const msgs: string[] = [];
    if (after > before) {
      const got = [
        ...CHARS.filter((c) => !c.plus && !c.season && c.lv > before && c.lv <= after).map((c) => `${c.name} (${t(c.kind)})`),
        ...ITEMS.filter((i) => !i.plus && i.lv > before && i.lv <= after).map((i) => t(i.name)),
      ];
      celebrate({ kind: after === EVOLVE ? 'evolve' : 'level', level: after, unlocked: got });
    }
    for (const it of EXCL[s.char] ?? []) if (b0 < it.bond && b0 + n >= it.bond) msgs.push(t('{name} unlocked an exclusive: {x}!', { name: charById(s.char).name, x: t(it.name) }));
    if (msgs.length) say(msgs.join(' '));
    if (after >= 5) return awardIn(next, 'lv5');
    return next;
  }

  function awardIn(s: Saved, id: string): Saved {
    if (s.badges.includes(id)) return s;
    const b = BADGES.find((x) => x.id === id);
    if (b) say(t('New badge: {x}!', { x: t(b.name) }));
    return { ...s, badges: [...s.badges, id] };
  }

  /** Moves a daily challenge forward; finishing one gives XP, finishing all three gives a bonus
   *  and reveals a fourth, bonus challenge. Finishing any challenge counts for the streak. */
  function progressIn(s: Saved, id: string, n = 1): Saved {
    const day = dayKey();
    let d = s.daily.day === day ? s.daily : { day, prog: {}, done: [], bonus: false };
    const picks = picksFor(day, s.challengeSalt);
    const open = d.done.filter((x) => picks.slice(0, 3).includes(x)).length >= 3 ? picks : picks.slice(0, 3);
    if (!open.includes(id) || d.done.includes(id)) return s.daily === d ? s : { ...s, daily: d };
    const c = CHALLENGES.find((x) => x.id === id)!;
    const prog = { ...d.prog, [id]: (d.prog[id] || 0) + n };
    d = { ...d, prog };
    let next: Saved = { ...s, daily: d };
    if (prog[id] >= c.goal) {
      const isBonus = id === picks[3];
      d = { ...d, done: [...d.done, id] };
      next = gain({ ...next, daily: d, streak: bumpStreak(next.streak) }, isBonus ? BONUS_XP : CHALLENGE_XP);
      say(t(isBonus ? 'Bonus challenge done: {x}! +{n} XP' : 'Challenge done: {x}! +{n} XP', { x: t(c.text), n: isBonus ? BONUS_XP : CHALLENGE_XP }));
      if (!isBonus && d.done.filter((x) => picks.slice(0, 3).includes(x)).length === 3 && !d.bonus) {
        next = gain({ ...next, daily: { ...d, bonus: true } }, ALL_DONE_XP);
        next = awardIn(next, 'daily');
        celebrate({ kind: 'challenges' });
      }
    }
    return next;
  }

  // Reminders follow the streak and today's challenges; rescheduled whenever they change.
  const todayDone = state.daily.day === dayKey() ? state.daily.done.length : 0;
  useEffect(() => {
    if (!ready) return;
    syncReminders({ on: state.reminders, streak: liveStreak(state.streak), activeToday: state.streak.last === dayKey(), challengesLeft: Math.max(0, 3 - todayDone) });
  }, [ready, state.reminders, state.streak.last, state.streak.count, todayDone]);
  // Daily challenges move forward from what screens report (see activity.ts).
  useEffect(() => onActivity((id) => setState((s) => progressIn(s, id))), []);
  setSubscription(sub ? sub.plan : demo ? demo.plan : 'free'); // plan rules follow the subscription (real, or the demo when billing isn't set up)
  setHalalStrictness({ ...DEFAULT_STRICTNESS, ...state.strictness }); // results follow the person's halal settings
  const L = levelInfo(state.xp);
  const currency = state.cur ?? detected;
  const language: Lang = state.lang ?? deviceLang();
  applyLang(language); // t() reads this; the root view re-mounts when it changes

  const value: Store = {
    ...state,
    ready,
    isPro: isPro || paid,
    sub,
    setSub,
    realBilling,
    hasPlus: paid,
    level: L.level,
    levelInto: L.into,
    levelNeed: L.need,
    evolved: L.level >= EVOLVE,
    streakNow: liveStreak(state.streak),
    currency,
    // Free plan: 10 different products a month. bateekh+ (demo for now): unlimited.
    scansLeft: isPro || paid ? Infinity : Math.max(0, FREE_SCANS - (state.scanMonth.month === monthKey() ? state.scanMonth.keys.length : 0)),
    canScan: !!(isPro || paid) || (state.scanMonth.month === monthKey() ? state.scanMonth.keys.length : 0) < FREE_SCANS,
    markActive: () => setState((s) => ({ ...s, streak: bumpStreak(s.streak) })),
    keptTotal: state.history.reduce((a, h) => a + (h.kept ?? 0), 0),
    notice: notices[0] ?? null,
    clearNotice: () => setNotices((q) => q.slice(1)),
    today: (() => {
      const day = dayKey();
      const d = state.daily.day === day ? state.daily : { prog: {} as Record<string, number>, done: [] as string[] };
      const picks = picksFor(day, state.challengeSalt);
      const three = picks.slice(0, 3);
      const show = three.every((id) => d.done.includes(id)) ? picks : three;
      return show.map((id, i) => {
        const c = CHALLENGES.find((x) => x.id === id)!;
        return { ...c, prog: Math.min(c.goal, d.prog[id] || 0), done: d.done.includes(id), bonus: i === 3 };
      });
    })(),
    progress: (id, n = 1) => setState((s) => progressIn(s, id, n)),
    award: (id) => setState((s) => awardIn(s, id)),
    say,
    patchScan: patchRecord,
    rewardOnce: (key, xp, badge) =>
      setState((s) => {
        if (s.rewarded.includes(key)) return s;
        let g = gain({ ...s, rewarded: [key, ...s.rewarded].slice(0, 2000) }, xp);
        if (badge) g = awardIn(g, badge);
        return g;
      }),
    finishOnboarding: () => setState((s) => ({ ...s, onboarded: true })),

    addScan: (r) => {
      void logScan(r);
      setState((s) => {
        // Rewards are for distinct products: scanning the same thing again gives no XP.
        const key = productKey(r);
        // The made-up example on Home doesn't earn anything (the web demo, where every product is a sample, still does).
        const counts = r.kind !== 'demo' || DEMO;
        const isNew = !s.rewarded.includes(key) && counts;
        let g: Saved = isNew ? gain(s, XP.scan) : s;
        const streak = counts ? bumpStreak(s.streak) : s.streak;
        const used = s.scansUsed + 1;
        const m = monthKey();
        const sm = s.scanMonth.month === m ? s.scanMonth : { month: m, keys: [] };
        // Free plan: product checks count (barcode, ingredients, typed labels); brand boycott lookups don't.
        const metered = counts && r.kind !== 'brand';
        const scanMonth = metered && !sm.keys.includes(key) ? { month: m, keys: [...sm.keys, key] } : sm;
        const rewarded = isNew ? [key, ...s.rewarded].slice(0, 2000) : s.rewarded;
        g = { ...g, scansUsed: used, scanMonth, streak, rewarded, history: [r, ...s.history].slice(0, 100), pending: s.pending.filter((p) => p.barcode !== r.barcode) };
        if (isNew) g = progressIn(g, 'scan3');
        const a = assessmentOf(r, s.avoidIngredients);
        if (isNew && a && a.reasons.length === 0) g = progressIn(g, 'halal1');
        if (!counts) return g;
        if (a && (a.state === 'flagged' || a.state === 'needs-check')) g = awardIn(g, 'caught');
        const distinct = rewarded.length;
        if (distinct >= 1) g = awardIn(g, 'first');
        if (distinct >= 10) g = awardIn(g, 'ten');
        if (distinct >= 50) g = awardIn(g, 'fifty');
        if (streak.count >= 3) g = awardIn(g, 'streak3');
        if (streak.count >= 7) g = awardIn(g, 'streak7');
        if (isRamadan()) g = awardIn(g, 'ramadan');
        return g;
      });
      if (dbRef.current) saveScanLocal(dbRef.current, r).catch(() => {});
      if (signedIn) {
        const b = boycottOf(r);
        saveScan({ product_name: r.name, brand: r.brand, barcode: r.barcode, halal_status: legacyStatus(r), boycott_brand: b?.name ?? null })
          .then((serverId) => patchRecord(r.id, { serverId, scanPending: false }))
          .catch(() => patchRecord(r.id, { scanPending: true }));
      }
    },

    putBack: async (id, aud, obs) => {
      const r = state.history.find((h) => h.id === id);
      const b = r && boycottOf(r);
      if (!r || !b || r.kept != null) return false;
      const amount = Math.max(0, Math.min(1000, Math.round(aud * 100) / 100));
      setState((s) => {
        let g: Saved = { ...gain(s, XP.putBack), history: s.history.map((h) => (h.id === id ? { ...h, kept: amount } : h)) };
        g = progressIn(awardIn(g, 'kept'), 'keep1');
        if (g.history.reduce((a, h) => a + (h.kept ?? 0), 0) >= 50) g = awardIn(g, 'kept50');
        return g;
      });
      if (r.kind !== 'demo') void logPutBack(amount, b.name, r.barcode); // the community total
      if (dbRef.current) {
        setKept(dbRef.current, id, amount).catch(() => {});
        if (obs) addPrice(dbRef.current, { productKey: productKeyOf(r), amountMinor: obs.amountMinor, currency: obs.currency, packQuantity: obs.packQuantity, packUnit: obs.packUnit, place: obs.place, observedOn: obs.date, source: 'open-prices', confirmed: true }).catch(() => {});
      }
      if (signedIn) {
        const key = r.barcode || r.name.toLowerCase().replace(/[^a-z0-9]/g, '');
        await serverPutBack({ scan_id: r.serverId, product_key: key, brand: b.name, amount_aud: amount, kept_on: dayKey() })
          .catch(() => patchRecord(id, { keptPending: true }));
      }
      return true;
    },

    addXP: (n) => setState((s) => gain(s, n)),
    // A champion pal can only be chosen by the player who won it.
    setChar: (id) => setState((s) => (/^champ-/.test(id) && !s.gameWins.includes(id.slice(6)) ? s : { ...s, char: id, extra: null })),
    wear: (id) => setState((s) => ({ ...s, worn: id })),
    setExtra: (id) => setState((s) => ({ ...s, extra: id })),
    setCurrency: (c) => setState((s) => ({ ...s, cur: c })),
    language,
    setLanguage: (l) => setState((s) => ({ ...s, lang: l })),
    refreshPro: async () => setIsPro(planMode() !== 'local-full' && can('all-pals')),
    resetLocal: () => {
      if (dbRef.current) deleteAllData(dbRef.current).catch(() => {});
      // Everything else bateekh keeps on the phone: product cache, lists, searches, dismissed matches.
      AsyncStorage.getAllKeys()
        .then((keys) => AsyncStorage.multiRemove(keys.filter((k) => k.startsWith('bateekh:') && k !== KEY && !k.startsWith('bateekh:sqljs:'))))
        .catch(() => {});
      forgetLocalLists();
      setUnread(0);
      setDataVersion((v) => v + 1);
      setState({ ...initial, onboarded: true });
    },
    setAvoidIngredients: (list) => setState((s) => ({ ...s, avoidIngredients: list.map((x) => x.trim()).filter(Boolean).slice(0, 200) })),
    addPending: (barcode, reason) => setState((s) => ({ ...s, pending: [{ barcode, at: Date.now(), reason }, ...s.pending.filter((p) => p.barcode !== barcode)].slice(0, 50) })),
    removePending: (barcode) => setState((s) => ({ ...s, pending: s.pending.filter((p) => p.barcode !== barcode) })),
    setNetwork: (on) => setState((s) => ({ ...s, network: on })),
    setShareScans: (on) => setState((s) => ({ ...s, shareScans: on })),
    setUpdates: (u) => setState((s) => ({ ...s, updates: u, updatesAsked: true })),
    markUpdatesAsked: () => setState((s) => ({ ...s, updatesAsked: true })),
    toggleKeepWord: (id) => setState((s) => ({ ...s, keptWords: s.keptWords.includes(id) ? s.keptWords.filter((x) => x !== id) : [id, ...s.keptWords].slice(0, 300) })),
    setRain: (on, spot) =>
      setState((s) => ({ ...s, rainOn: on, rainSpot: on && spot ? { lat: roughly(spot.lat), lon: roughly(spot.lon), at: Date.now() } : on ? s.rainSpot : null })),
    // Picking a market by hand while travelling ends the trip without restoring the old market.
    setMarket: (m) => setState((s) => ({ ...s, market: m, travel: null })),
    startTravel: (dest, days) => setState((s) => ({ ...s, ...startTravel(s, dest, days, Date.now()) })),
    endTravel: () => setState((s) => ({ ...s, ...endTravel(s) })),
    // Returns the months that are new, so the game can celebrate them once.
    startPlusDemo: (plan, period) => { if (demoSubscriptionAllowed()) setState((s) => ({ ...s, plusDemo: { plan, period, since: Date.now() } })); },
    endPlusDemo: () => setState((s) => ({ ...s, ...(s.travel ? endTravel(s) : {}), plusDemo: null, char: s.char === 'cat' || (s.char === 'lamp' && !isRamadan()) ? 'melon' : s.char, worn: s.worn === 'eid' ? null : s.worn })),
    addGameWins: (months) => {
      const fresh = months.filter((m) => /^\d{4}-\d{2}$/.test(m) && !state.gameWins.includes(m));
      if (fresh.length) setState((s) => ({ ...s, gameWins: [...new Set([...s.gameWins, ...fresh])].sort() }));
      return fresh;
    },
    toggleFollow: (brand) =>
      setState((s) => {
        const k = normKey(brand);
        const on = s.followed.some((b) => normKey(b) === k);
        return { ...s, followed: on ? s.followed.filter((b) => normKey(b) !== k) : [brand, ...s.followed].slice(0, 100) };
      }),
    setDietary: (d) => setState((s) => ({ ...s, dietary: d })),
    setPreferCertified: (on) => setState((s) => ({ ...s, preferCertified: on })),
    setHaptics: (on) => setState((s) => ({ ...s, haptics: on })),
    setStrictness: (x) => setState((s) => ({ ...s, strictness: { ...s.strictness, ...x } })),
    setReminders: async (on) => {
      if (on && !(await askPermission())) return false;
      setState((s) => ({ ...s, reminders: on }));
      return true;
    },
    setFirstStep: (f) => setState((s) => ({ ...s, firstStep: f })),
    setHousehold: (on, terms) => setState((s) => ({ ...s, householdCheck: on, householdTerms: terms ?? s.householdTerms })),
    avoidAll: state.householdCheck ? [...new Set([...state.avoidIngredients, ...state.householdTerms])] : state.avoidIngredients,
    db: dbOk ? dbRef.current : null,
    unread,
    refreshWatch,
    recountInbox,
    dataVersion,
    bumpData: () => setDataVersion((v) => v + 1),
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStore() {
  const s = useContext(Ctx);
  if (!s) throw new Error('useStore must be inside StoreProvider');
  return s;
}
