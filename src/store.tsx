// App state kept on the phone (works offline), and copied to the bateekh server when signed in.
import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import { getProfile, putBack as serverPutBack, saveScan, updateProfile } from './api/backend';
import { useAuth } from './auth';
import { FREE_SCANS } from './config';
import { bumpStreak, charById, CHARS, EVOLVE, EXCL, ITEMS, levelInfo, liveStreak, XP, type Streak } from './game';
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
  /** Messages to show after an action (level ups, unlocks). */
  notice: string | null;
  clearNotice: () => void;
  finishOnboarding: () => void;
  addScan: (r: ScanRecord) => void;
  putBack: (id: string, aud: number) => Promise<boolean>;
  addXP: (n: number) => void;
  setChar: (id: string) => void;
  wear: (id: string | null) => void;
  setExtra: (id: string | null) => void;
  setCurrency: (c: string | null) => void;
  refreshPro: () => Promise<void>;
  resetLocal: () => void;
}

const Ctx = createContext<Store | null>(null);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const { session } = useAuth();
  const [state, setState] = useState<Saved>(initial);
  const [ready, setReady] = useState(false);
  const [isPro, setIsPro] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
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
        ...CHARS.filter((c) => !c.plus && !c.season && c.lv > before && c.lv <= after).map((c) => `${c.name} the ${c.kind}`),
        ...ITEMS.filter((i) => !i.plus && i.lv > before && i.lv <= after).map((i) => i.name.toLowerCase()),
      ];
      msgs.push(`Level ${after}!${got.length ? ' Unlocked: ' + got.join(', ') + '.' : ''}${after === EVOLVE ? ` ${charById(s.char).name} evolved!` : ''}`);
    }
    for (const it of EXCL[s.char] ?? []) if (b0 < it.bond && b0 + n >= it.bond) msgs.push(`${charById(s.char).name} unlocked an exclusive: ${it.name}!`);
    if (msgs.length) setNotice(msgs.join(' '));
    return next;
  }

  const L = levelInfo(state.xp);
  const scansLeft = Math.max(0, FREE_SCANS - state.scansUsed);
  const currency = state.cur ?? detected;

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
    notice,
    clearNotice: () => setNotice(null),
    finishOnboarding: () => setState((s) => ({ ...s, onboarded: true })),

    addScan: (r) => {
      setState((s) => {
        const g = gain(s, XP.scan);
        return { ...g, scansUsed: s.scansUsed + 1, streak: bumpStreak(s.streak), history: [r, ...s.history].slice(0, 100) };
      });
      if (signedIn) {
        const b = boycottOf(r);
        saveScan({ product_name: r.name, brand: r.brand, barcode: r.barcode, halal_status: halalOf(r), boycott_brand: b?.name ?? null })
          .then((serverId) => setState((s) => ({ ...s, history: s.history.map((h) => (h.id === r.id ? { ...h, serverId } : h)) })))
          .catch(() => {});
      }
    },

    putBack: async (id, aud) => {
      const r = state.history.find((h) => h.id === id);
      const b = r && boycottOf(r);
      if (!r || !b || r.kept != null) return false;
      const amount = Math.max(0, Math.min(1000, Math.round(aud * 100) / 100));
      setState((s) => ({ ...gain(s, XP.putBack), history: s.history.map((h) => (h.id === id ? { ...h, kept: amount } : h)) }));
      if (signedIn) {
        const key = r.barcode || r.name.toLowerCase().replace(/[^a-z0-9]/g, '');
        await serverPutBack({ scan_id: r.serverId, product_key: key, brand: b.name, amount_aud: amount }).catch(() => {});
      }
      return true;
    },

    addXP: (n) => setState((s) => gain(s, n)),
    setChar: (id) => setState((s) => ({ ...s, char: id, extra: null })),
    wear: (id) => setState((s) => ({ ...s, worn: id })),
    setExtra: (id) => setState((s) => ({ ...s, extra: id })),
    setCurrency: (c) => setState((s) => ({ ...s, cur: c })),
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
