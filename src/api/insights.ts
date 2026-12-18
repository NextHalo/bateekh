// Anonymous scan data, sent to bateekh's Supabase so the owner can see what people scan:
// barcode, product, brand, the halal and boycott results, market and app language.
// No name, email, sign-up or location. Each install has a random ID (so a product is counted
// once per phone), which "Delete everything" and turning the switch off remove from the server.
// Off when the person turns off "Share anonymous scan data" or network lookups.
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Crypto from 'expo-crypto';
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from '../lib/supabase';
import { allowPrefix, getJson, networkAllowed } from '../net';
import { halalOf } from '../halal/verdict';
import { boycottMatchOf, type ScanRecord } from '../scan';

const RPC = `${SUPABASE_URL}/rest/v1/rpc/`;
allowPrefix(RPC + 'scan_log');
allowPrefix(RPC + 'scan_forget');
allowPrefix(RPC + 'putback_');

const ID_KEY = 'bateekh:insights:id';
const QUEUE_KEY = 'bateekh:insights:queue';
const MAX_QUEUE = 100;
const BATCH = 25;
const APP_VERSION = '2.0';

let enabled = true;
let context: { market: string | null; lang: string | null } = { market: null, lang: null };
export function setInsights(on: boolean, ctx: { market: string | null; lang: string | null }) {
  enabled = on;
  context = ctx;
}

export interface ScanEvent {
  barcode: string | null;
  product: string | null;
  brand: string | null;
  kind: 'barcode' | 'label' | 'manual' | 'brand';
  halal: string | null;
  boycott: string | null;
  has_ingredients: boolean;
  market: string | null;
  lang: string | null;
  app_version: string;
  at: string;
}

/** What gets sent for one scan. Exported for tests. */
export function eventOf(r: ScanRecord, ctx = context): ScanEvent | null {
  if (r.kind === 'demo') return null;
  const kind = r.kind === 'brand' ? 'brand' : r.kind === 'ingredient' ? 'label' : r.kind === 'manual' ? 'manual' : 'barcode';
  const m = boycottMatchOf(r);
  const b = m.state === 'listed' ? (m.list?.kind === 'personal' ? 'personal' : 'listed') : m.state === 'no-match' ? 'clear' : 'unknown';
  return {
    barcode: r.barcode && /^[0-9]{6,14}$/.test(r.barcode) ? r.barcode : null,
    product: r.name ? r.name.slice(0, 160) : null,
    brand: (r.brands?.[0] ?? r.brand) ? (r.brands?.[0] ?? r.brand)!.slice(0, 120) : null,
    kind,
    halal: halalOf(r).verdict,
    boycott: b,
    has_ingredients: !!r.list?.nodes?.length,
    market: ctx.market ? ctx.market.replace(/^[a-z]{2}:/, '').slice(0, 60) : null,
    lang: ctx.lang ? ctx.lang.slice(0, 8) : null,
    app_version: APP_VERSION,
    at: new Date(r.at || Date.now()).toISOString(),
  };
}

async function installId(): Promise<string> {
  let id = await AsyncStorage.getItem(ID_KEY).catch(() => null);
  if (id && /^[0-9a-f-]{36}$/.test(id)) return id;
  id = Crypto.randomUUID();
  await AsyncStorage.setItem(ID_KEY, id).catch(() => {});
  return id;
}

async function readQueue(): Promise<ScanEvent[]> {
  try {
    const q = JSON.parse((await AsyncStorage.getItem(QUEUE_KEY)) ?? '[]');
    return Array.isArray(q) ? q : [];
  } catch {
    return [];
  }
}

const PUTBACK_KEY = 'bateekh:insights:putbacks';
interface PutBack { amount: number; brand: string | null; barcode: string | null }

/** "I put it back": add this product's estimated value to the community total. */
export async function logPutBack(amount: number, brand: string | null, barcode: string | null) {
  if (!enabled || !(amount > 0)) return;
  let q: PutBack[] = [];
  try {
    q = JSON.parse((await AsyncStorage.getItem(PUTBACK_KEY)) ?? '[]');
  } catch {}
  q.push({ amount: Math.min(200, Math.round(amount * 100) / 100), brand: brand ? brand.slice(0, 120) : null, barcode: barcode && /^[0-9]{6,14}$/.test(barcode) ? barcode : null });
  await AsyncStorage.setItem(PUTBACK_KEY, JSON.stringify(q.slice(-50))).catch(() => {});
  void flush();
}

export interface CommunityTotal { total_aud: number; products: number; people: number; at: number }
const TOTAL_KEY = 'bateekh:insights:total';
/** Everyone's put-backs added up. Cached for an hour; the last known total is shown offline. */
export async function communityTotal(force = false): Promise<CommunityTotal | null> {
  let cached: CommunityTotal | null = null;
  try {
    cached = JSON.parse((await AsyncStorage.getItem(TOTAL_KEY)) ?? 'null');
  } catch {}
  if (cached && !force && Date.now() - cached.at < 3600e3) return cached;
  if (!networkAllowed()) return cached;
  try {
    const r = await getJson<{ total_aud: number | string; products: number; people: number }>(RPC + 'putback_total', {
      method: 'POST',
      body: '{}',
      headers: { apikey: SUPABASE_PUBLISHABLE_KEY, 'Content-Type': 'application/json' },
      timeoutMs: 8000,
    });
    const v: CommunityTotal = { total_aud: Number(r.total_aud) || 0, products: Number(r.products) || 0, people: Number(r.people) || 0, at: Date.now() };
    await AsyncStorage.setItem(TOTAL_KEY, JSON.stringify(v)).catch(() => {});
    return v;
  } catch {
    return cached;
  }
}

let flushing = false;
let timer: ReturnType<typeof setTimeout> | null = null;

/** Queue a scan; it's sent a few seconds later, in a batch, or next time the phone is online. */
export async function logScan(r: ScanRecord) {
  if (!enabled) return;
  const ev = eventOf(r);
  if (!ev) return;
  const q = await readQueue();
  q.push(ev);
  await AsyncStorage.setItem(QUEUE_KEY, JSON.stringify(q.slice(-MAX_QUEUE))).catch(() => {});
  if (timer) clearTimeout(timer);
  timer = setTimeout(() => void flush(), 5000);
}

export async function flush() {
  if (flushing || !enabled || !networkAllowed()) return;
  flushing = true;
  try {
    const install = await installId();
    let q = await readQueue();
    while (q.length) {
      const batch = q.slice(0, BATCH);
      await getJson<number>(RPC + 'scan_log', {
        method: 'POST',
        body: JSON.stringify({ p_install: install, p_events: batch }),
        headers: { apikey: SUPABASE_PUBLISHABLE_KEY, 'Content-Type': 'application/json' },
        timeoutMs: 8000,
      });
      q = (await readQueue()).slice(batch.length);
      await AsyncStorage.setItem(QUEUE_KEY, JSON.stringify(q)).catch(() => {});
    }
    let pb: PutBack[] = JSON.parse((await AsyncStorage.getItem(PUTBACK_KEY)) ?? '[]');
    while (Array.isArray(pb) && pb.length) {
      const x = pb[0];
      await getJson<boolean>(RPC + 'putback_log', {
        method: 'POST',
        body: JSON.stringify({ p_install: install, p_amount: x.amount, p_brand: x.brand, p_barcode: x.barcode }),
        headers: { apikey: SUPABASE_PUBLISHABLE_KEY, 'Content-Type': 'application/json' },
        timeoutMs: 8000,
      });
      pb = pb.slice(1);
      await AsyncStorage.setItem(PUTBACK_KEY, JSON.stringify(pb)).catch(() => {});
    }
    if (pb.length === 0) await AsyncStorage.removeItem(TOTAL_KEY).catch(() => {}); // refresh the total next time
  } catch {
    // offline or server busy: the queue stays and is tried again later
  } finally {
    flushing = false;
  }
}

/** Switch off, or "Delete everything": drop the queue and remove this phone's scans from the server. */
export async function forgetInsights(): Promise<boolean> {
  await AsyncStorage.removeItem(QUEUE_KEY).catch(() => {});
  await AsyncStorage.removeItem(PUTBACK_KEY).catch(() => {});
  await AsyncStorage.removeItem(TOTAL_KEY).catch(() => {});
  const id = await AsyncStorage.getItem(ID_KEY).catch(() => null);
  if (!id) return true;
  try {
    if (networkAllowed()) {
      await getJson(RPC + 'scan_forget', {
        method: 'POST',
        body: JSON.stringify({ p_install: id }),
        headers: { apikey: SUPABASE_PUBLISHABLE_KEY, 'Content-Type': 'application/json' },
        timeoutMs: 8000,
      });
    } else return false;
    await AsyncStorage.removeItem(ID_KEY).catch(() => {});
    return true;
  } catch {
    return false;
  }
}
