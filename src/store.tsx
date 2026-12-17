// App state kept on the phone (works offline), and copied to the bateekh server when signed in.
import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import { getProfile, mySubmissions, putBack as serverPutBack, saveScan, updateProfile } from './api/backend';
import { useAuth } from './auth';
import { FREE_SCANS } from './config';
import { ALL_DONE_XP, BADGES, bumpStreak, CHALLENGE_XP, CHALLENGES, charById, CHARS, dayKey, EVOLVE, EXCL, isRamadan, ITEMS, levelInfo, liveStreak, picksFor, XP, type Streak } from './game';
import { deviceLang, setLang as applyLang, t, type Lang } from './i18n';
import { detectCurrency } from './money';
import { getIsPro } from './purchases';
import { boycottOf, halalOf, type ScanRecord } from './scan';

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
};

interface Store extends Saved {
  ready: boolean;
  isPro: boolean;
  level: number;
  levelInto: number;
  levelNeed: number;
  evolved: boolean;
  streakNow: number;
  currency: string;
  scansLeft: number;
  canScan: boolean;
  keptTotal: number;
  /** Messages to show after an action (level ups, unlocks, badges), one at a time. */
  notice: string | null;
  /** Today's three challenges with progress. */
  today: { id: string; text: string; goal: number; prog: number; done: boolean }[];
  /** Counts toward a daily challenge (e.g. 'share', 'ingred'). */
  progress: (id: string, n?: number) => void;
  award: (id: string) => void;
  clearNotice: () => void;
  finishOnboarding: () => void;
  addScan: (r: ScanRecord) => void;
  putBack: (id: string, aud: number) => Promise<boolean>;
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
}

const Ctx = createContext<Store | null>(null);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const { session } = useAuth();
  const [state, setState] = useState<Saved>(initial);
  const [ready, setReady] = useState(false);
  const [isPro, setIsPro] = useState(false);
  const [notices, setNotices] = useState<string[]>([]);
  const say = (m: string) => setNotices((q) => (q[q.length - 1] === m ? q : [...q, m]));
  const detected = useRef(detectCurrency()).current;
  const signedIn = !!session;

  useEffect(() => {
    (async () => {
      try {
        const s = await AsyncStorage.getItem(KEY);
        if (s) setState({ ...initial, ...JSON.parse(s) });
      } catch {}
      setIsPro(await getIsPro());
      setReady(true);
    })();
  }, []);

  useEffect(() => {
    if (ready) AsyncStorage.setItem(KEY, JSON.stringify(state)).catch(() => {});
  }, [state, ready]);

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
            serverId = await saveScan({ product_name: r.name, brand: r.brand, barcode: r.barcode, halal_status: halalOf(r), boycott_brand: b?.name ?? null });
          }
          if (r.keptPending && b && r.kept != null) {
            const key = r.barcode || r.name.toLowerCase().replace(/[^a-z0-9]/g, '');
            await serverPutBack({ scan_id: serverId, product_key: key, brand: b.name, amount_aud: r.kept, kept_on: dayKey(new Date(r.at)) });
          }
          setState((s) => ({ ...s, history: s.history.map((h) => (h.id === r.id ? { ...h, serverId, scanPending: false, keptPending: false } : h)) }));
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
  function gain(s: Saved, n: number): Saved {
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
      msgs.push([t('Level {n}!', { n: after }), got.length ? t('Unlocked: {x}.', { x: got.join(', ') }) : '', after === EVOLVE ? t('{name} evolved!', { name: charById(s.char).name }) : ''].filter(Boolean).join(' '));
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

  /** Moves a daily challenge forward; finishing one gives XP, finishing all three gives a bonus. */
  function progressIn(s: Saved, id: string, n = 1): Saved {
    const day = dayKey();
    let d = s.daily.day === day ? s.daily : { day, prog: {}, done: [], bonus: false };
    if (!picksFor(day).includes(id) || d.done.includes(id)) return s.daily === d ? s : { ...s, daily: d };
    const c = CHALLENGES.find((x) => x.id === id)!;
    const prog = { ...d.prog, [id]: (d.prog[id] || 0) + n };
    d = { ...d, prog };
    let next: Saved = { ...s, daily: d };
    if (prog[id] >= c.goal) {
      d = { ...d, done: [...d.done, id] };
      next = gain({ ...next, daily: d }, CHALLENGE_XP);
      say(t('Challenge done: {x}! +{n} XP', { x: t(c.text), n: CHALLENGE_XP }));
      if (d.done.length === 3 && !d.bonus) {
        next = gain({ ...next, daily: { ...d, bonus: true } }, ALL_DONE_XP);
        next = awardIn(next, 'daily');
      }
    }
    return next;
  }

  const L = levelInfo(state.xp);
  const scansLeft = Math.max(0, FREE_SCANS - state.scansUsed);
  const currency = state.cur ?? detected;
  const language: Lang = state.lang ?? deviceLang();
  applyLang(language); // t() reads this; the root view re-mounts when it changes

  const value: Store = {
    ...state,
    ready,
    isPro,
    level: L.level,
    levelInto: L.into,
    levelNeed: L.need,
    evolved: L.level >= EVOLVE,
    streakNow: liveStreak(state.streak),
    currency,
    scansLeft,
    canScan: isPro || scansLeft > 0,
    keptTotal: state.history.reduce((a, h) => a + (h.kept ?? 0), 0),
    notice: notices[0] ?? null,
    clearNotice: () => setNotices((q) => q.slice(1)),
    today: (() => {
      const day = dayKey();
      const d = state.daily.day === day ? state.daily : { prog: {} as Record<string, number>, done: [] as string[] };
      return picksFor(day).map((id) => {
        const c = CHALLENGES.find((x) => x.id === id)!;
        return { ...c, prog: Math.min(c.goal, d.prog[id] || 0), done: d.done.includes(id) };
      });
    })(),
    progress: (id, n = 1) => setState((s) => progressIn(s, id, n)),
    award: (id) => setState((s) => awardIn(s, id)),
    finishOnboarding: () => setState((s) => ({ ...s, onboarded: true })),

    addScan: (r) => {
      setState((s) => {
        let g = gain(s, XP.scan);
        const streak = bumpStreak(s.streak);
        const used = s.scansUsed + 1;
        g = { ...g, scansUsed: used, streak, history: [r, ...s.history].slice(0, 100) };
        g = progressIn(g, 'scan3');
        const h = halalOf(r);
        if (h === 'HALAL' && !boycottOf(r)) g = progressIn(g, 'halal1');
        if (h === 'HARAM') g = awardIn(g, 'caught');
        if (used >= 1) g = awardIn(g, 'first');
        if (used >= 10) g = awardIn(g, 'ten');
        if (used >= 50) g = awardIn(g, 'fifty');
        if (streak.count >= 3) g = awardIn(g, 'streak3');
        if (streak.count >= 7) g = awardIn(g, 'streak7');
        if (isRamadan()) g = awardIn(g, 'ramadan');
        return g;
      });
      if (signedIn) {
        const b = boycottOf(r);
        saveScan({ product_name: r.name, brand: r.brand, barcode: r.barcode, halal_status: halalOf(r), boycott_brand: b?.name ?? null })
          .then((serverId) => setState((s) => ({ ...s, history: s.history.map((h) => (h.id === r.id ? { ...h, serverId, scanPending: false } : h)) })))
          .catch(() => setState((s) => ({ ...s, history: s.history.map((h) => (h.id === r.id ? { ...h, scanPending: true } : h)) })));
      }
    },

    putBack: async (id, aud) => {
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
      if (signedIn) {
        const key = r.barcode || r.name.toLowerCase().replace(/[^a-z0-9]/g, '');
        await serverPutBack({ scan_id: r.serverId, product_key: key, brand: b.name, amount_aud: amount, kept_on: dayKey() })
          .catch(() => setState((s) => ({ ...s, history: s.history.map((h) => (h.id === id ? { ...h, keptPending: true } : h)) })));
      }
      return true;
    },

    addXP: (n) => setState((s) => gain(s, n)),
    setChar: (id) => setState((s) => ({ ...s, char: id, extra: null })),
    wear: (id) => setState((s) => ({ ...s, worn: id })),
    setExtra: (id) => setState((s) => ({ ...s, extra: id })),
    setCurrency: (c) => setState((s) => ({ ...s, cur: c })),
    language,
    setLanguage: (l) => setState((s) => ({ ...s, lang: l })),
    refreshPro: async () => setIsPro(await getIsPro()),
    resetLocal: () => setState({ ...initial, onboarded: true }),
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStore() {
  const s = useContext(Ctx);
  if (!s) throw new Error('useStore must be inside StoreProvider');
  return s;
}
