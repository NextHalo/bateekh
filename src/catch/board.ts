// Catch the Halal leaderboard, kept on bateekh's Supabase. Only the game's own server
// functions are reachable (see supabase migration "catch_the_halal_leaderboard"); the rest of
// the legacy cloud stays off. No sign-in: the phone keeps a guest player ID and a random
// secret, and the server stores only a hash of the secret. Respects the network switch.
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Crypto from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from '../lib/supabase';
import { allowPrefix, getJson, NetError } from '../net';

const RPC = `${SUPABASE_URL}/rest/v1/rpc/`;
allowPrefix(RPC + 'game_');

const KEY = 'bateekh:game:v1';

export interface Player {
  id: string;
  secret: string;
  nick: string;
}
export interface LocalGame {
  player: Player | null;
  best: number;
  /** XP already given today, so the game can't be farmed. */
  xpDay: string;
  xpToday: number;
  /** Months won (YYYY-MM), each a 1-of-1 pal. */
  wins: string[];
  /** Players this phone has hidden from its own view of the board. */
  hidden: string[];
}
const EMPTY: LocalGame = { player: null, best: 0, xpDay: '', xpToday: 0, wins: [], hidden: [] };

// The player's secret lives in the iPhone Keychain / Android Keystore (expo-secure-store);
// the rest of the game state is ordinary app storage. Older versions kept the secret with the
// rest; it's moved across the first time it's read.
const SECRET_KEY = 'bateekh.game.secret';
async function readSecret(): Promise<string | null> {
  try {
    if (Platform.OS !== 'web' && (await SecureStore.isAvailableAsync())) return await SecureStore.getItemAsync(SECRET_KEY);
  } catch {}
  return AsyncStorage.getItem(SECRET_KEY).catch(() => null);
}
async function writeSecret(v: string | null) {
  try {
    if (Platform.OS !== 'web' && (await SecureStore.isAvailableAsync())) {
      if (v) await SecureStore.setItemAsync(SECRET_KEY, v, { keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY });
      else await SecureStore.deleteItemAsync(SECRET_KEY);
      return;
    }
  } catch {}
  try {
    if (v) await AsyncStorage.setItem(SECRET_KEY, v);
    else await AsyncStorage.removeItem(SECRET_KEY);
  } catch {}
}

export async function loadLocal(): Promise<LocalGame> {
  try {
    const s = await AsyncStorage.getItem(KEY);
    const g: LocalGame = s ? { ...EMPTY, ...JSON.parse(s) } : { ...EMPTY };
    if (g.player) {
      if (g.player.secret) {
        await writeSecret(g.player.secret); // move an older stored secret into secure storage
        await saveLocal(g);
      } else {
        const secret = await readSecret();
        g.player = secret ? { ...g.player, secret } : null; // no secret: this phone can't act for that player
      }
    }
    return g;
  } catch {
    return { ...EMPTY };
  }
}
export async function clearLocal() {
  try {
    await AsyncStorage.removeItem(KEY);
  } catch {}
  await writeSecret(null);
}

export async function saveLocal(g: LocalGame) {
  try {
    await writeSecret(g.player ? g.player.secret : null);
    const stored = g.player ? { ...g, player: { id: g.player.id, nick: g.player.nick, secret: '' } } : g;
    await AsyncStorage.setItem(KEY, JSON.stringify(stored));
  } catch {}
}

async function rpc<T>(fn: string, args: Record<string, unknown>): Promise<T> {
  return getJson<T>(RPC + fn, {
    method: 'POST',
    body: JSON.stringify(args),
    headers: { apikey: SUPABASE_PUBLISHABLE_KEY, 'Content-Type': 'application/json' },
    timeoutMs: 8000,
  });
}

/** Nickname rules, the same as the server's (it also filters rude words). */
export const nickOk = (n: string) => /^[\p{L}\p{N} _.-]{2,16}$/u.test(n.trim());

export class NickRejected extends Error {}

export async function register(nick: string): Promise<Player> {
  const bytes = await Crypto.getRandomBytesAsync(32);
  const secret = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  try {
    const id = await rpc<string>('game_register', { p_secret: secret, p_nick: nick.trim() });
    return { id, secret, nick: nick.trim() };
  } catch (e) {
    if (e instanceof NetError && /bad_nick/.test(e.message)) throw new NickRejected();
    throw e;
  }
}
export async function rename(p: Player, nick: string): Promise<void> {
  try {
    await rpc('game_set_nick', { p_player: p.id, p_secret: p.secret, p_nick: nick.trim() });
  } catch (e) {
    if (e instanceof NetError && /bad_nick/.test(e.message)) throw new NickRejected();
    throw e;
  }
}
export const startGame = (p: Player) => rpc<void>('game_start', { p_player: p.id, p_secret: p.secret });
export const submitScore = (p: Player, score: number) =>
  rpc<{ ok: boolean; reason?: string; best?: number; improved?: boolean; month?: string }>('game_submit', { p_player: p.id, p_secret: p.secret, p_score: score });
export const prizes = (p: Player) => rpc<string[]>('game_prizes', { p_player: p.id, p_secret: p.secret });
export const report = (p: Player, target: string) => rpc<void>('game_report', { p_player: p.id, p_secret: p.secret, p_target: target });
export const forget = (p: Player) => rpc<void>('game_forget', { p_player: p.id, p_secret: p.secret });

export interface BoardRow {
  rank: number;
  id: string;
  nick: string;
  score: number;
  me: boolean;
}
export interface Board {
  month: string;
  ends: string;
  top: BoardRow[];
  me: { score: number; rank: number } | null;
  champion: { month: string; nick: string; score: number; me: boolean | null } | null;
}
export const board = (p: Player | null) => rpc<Board>('game_board', { p_player: p?.id ?? null });

/** "2026-12" → "December 2026" in the app language's calendar month names. */
export function monthName(m: string, locale = 'en') {
  const [y, mo] = m.split('-').map(Number);
  try {
    return new Date(Date.UTC(y, mo - 1, 15)).toLocaleDateString(locale, { month: 'long', year: 'numeric', timeZone: 'UTC' });
  } catch {
    return m;
  }
}
export const today = () => new Date().toISOString().slice(0, 10);
