// Pals, outfits, levels, bond and streaks. Same rules as the web demo.

export const XP = { scan: 10, putBack: 5, report: 15, listDone: 10, pantry: 5, swap: 5 };
export const EVOLVE = 12;
// Levels take real time: about a week of daily play to reach level 3, months to reach 10.
const NEED = (L: number) => Math.round(105 + 70 * Math.pow(L - 1, 1.5));

/** Streak bonus: +10% XP for each day of your streak, up to +50% at 5 days. */
export const streakBonus = (streak: number) => Math.min(Math.max(streak, 0), 5) * 0.1;

export function levelInfo(xp: number) {
  let L = 1;
  let rest = xp;
  while (rest >= NEED(L)) {
    rest -= NEED(L);
    L++;
  }
  return { level: L, into: rest, need: NEED(L) };
}
/** XP saved before 17 Dec 2026 used a much flatter curve. Convert it so people keep the level
 *  they had (and how far into it they were) instead of dropping levels. */
const OLD_NEED = (L: number) => 40 + 20 * (L - 1);
export function migrateXp(xp: number): number {
  let L = 1;
  let rest = xp;
  while (rest >= OLD_NEED(L)) {
    rest -= OLD_NEED(L);
    L++;
  }
  return Math.round(xpFor(L) + (rest / OLD_NEED(L)) * NEED(L));
}
export function xpFor(L: number) {
  let n = 0;
  for (let i = 1; i < L; i++) n += NEED(i);
  return n;
}

// Unlock levels (Dec 2026): spread from level 2 to 11 so everything is reachable before the pal
// evolves at level 12 on the slower levelling curve.
export interface Char {
  id: string;
  name: string;
  kind: string;
  lv: number;
  plus?: boolean;
  season?: 'ramadan';
  about: string;
}
export const CHARS: Char[] = [
  { id: 'melon', name: 'bateekh', kind: 'watermelon', lv: 1, about: 'Your watermelon pal. Green, white, red and black, for Palestine.' },
  { id: 'camel', name: 'Dara', kind: 'camel', lv: 3, about: 'Loves dates and long desert walks.' },
  { id: 'olive', name: 'Zaytoon', kind: 'olive', lv: 5, about: 'An olive from the old groves. Patient and strong.' },
  { id: 'bird', name: 'Nunu', kind: 'sunbird', lv: 8, about: 'A Palestine sunbird, the national bird. Tiny but brave.' },
  { id: 'lamp', name: 'Fanoos', kind: 'Ramadan lantern', lv: 99, season: 'ramadan', about: 'Glows during Ramadan. Free for everyone in Ramadan, or with bateekh+.' },
  { id: 'cat', name: 'Qamar', kind: 'moon cat', lv: 99, plus: true, about: 'A sleepy cat with a crescent moon. bateekh+ only.' },
];
/** Catch the Halal: the month's #1 player gets that month's 1-of-1 golden pal ("champ-YYYY-MM"). */
export function championChar(id: string): Char {
  const [y, m] = id.slice(6).split('-').map(Number);
  let month = id.slice(6);
  try {
    month = new Date(Date.UTC(y, m - 1, 15)).toLocaleDateString('en', { month: 'long', year: 'numeric', timeZone: 'UTC' });
  } catch {}
  return { id, name: `Champion ${month}`, kind: 'golden watermelon', lv: 1, about: 'One of a kind: only the #1 Catch the Halal player of this month has it.' };
}
export const charById = (id: string) => (/^champ-\d{4}-\d{2}$/.test(id) ? championChar(id) : CHARS.find((c) => c.id === id) ?? CHARS[0]);

export interface Item {
  id: string;
  name: string;
  lv: number;
  plus?: boolean;
}
export const ITEMS: Item[] = [
  { id: 'scarf', name: 'Green scarf', lv: 1 },
  { id: 'shades', name: 'Sunglasses', lv: 2 },
  { id: 'keffiyeh', name: 'Keffiyeh', lv: 4 },
  { id: 'kufi', name: 'Kufi cap', lv: 6 },
  { id: 'lantern', name: 'Ramadan lantern', lv: 9 },
  { id: 'crown', name: 'Crown', lv: 11 },
  { id: 'eid', name: 'Eid outfit', lv: 99, plus: true },
];

/** Each pal's own exclusives, earned by bond: XP earned while that pal is your active pal. */
export const EXCL: Record<string, { id: string; name: string; bond: number; about: string }[]> = {
  melon: [
    { id: 'mint', name: 'Mint leaf hat', bond: 60, about: 'Fresh mint, like the tea from back home.' },
    { id: 'tatreez', name: 'Tatreez band', bond: 180, about: 'Palestinian cross-stitch embroidery, passed down through generations.' },
    { id: 'key', name: 'Key of return', bond: 400, about: 'The key families kept, a symbol of the right of return.' },
  ],
  camel: [
    { id: 'bells', name: 'Caravan bells', bond: 60, about: 'The bells that guided camel caravans across the desert.' },
    { id: 'basket', name: 'Date basket', bond: 180, about: 'Fresh dates for breaking the fast.' },
    { id: 'saddle', name: 'Tassel saddle', bond: 400, about: 'A woven Bedouin saddle with gold tassels.' },
  ],
  olive: [
    { id: 'wreath', name: 'Leaf crown', bond: 60, about: 'A crown of olive leaves, a sign of peace.' },
    { id: 'oil', name: 'Olive oil jar', bond: 180, about: 'First-press oil from the autumn harvest.' },
    { id: 'harvest', name: 'Harvest basket', bond: 400, about: 'For the olive harvest season, when families pick together.' },
  ],
  bird: [
    { id: 'nectar', name: 'Nectar flower', bond: 60, about: 'Sunbirds sip nectar from flowers with their curved beaks.' },
    { id: 'halo', name: 'Sun halo', bond: 180, about: 'The morning sun behind a sunbird in flight.' },
    { id: 'rainbow', name: 'Shimmer feathers', bond: 400, about: 'Feathers that flash blue, green and purple in the light.' },
  ],
  lamp: [
    { id: 'crescent', name: 'Crescent topper', bond: 60, about: 'The new moon that marks the start of Ramadan.' },
    { id: 'garland', name: 'Star garland', bond: 180, about: 'Strings of stars hung for the holy month.' },
    { id: 'glass', name: 'Stained glass', bond: 400, about: 'Coloured glass panels, like the old lanterns of Cairo and Jerusalem.' },
  ],
  cat: [
    { id: 'collar', name: 'Star collar', bond: 60, about: 'A collar with a little golden star.' },
    { id: 'nightcap', name: 'Night cap', bond: 180, about: 'For long naps between scans.' },
    { id: 'cloud', name: 'Cloud bed', bond: 400, about: 'A soft cloud to float on under the moon.' },
  ],
};

/** Ramadan 2027 runs roughly 8 Feb to 9 Mar; the lantern pal is free for everyone then. Update yearly. */
export function isRamadan(d = new Date()) {
  const t = d.getTime();
  return t >= Date.UTC(2027, 1, 7) && t <= Date.UTC(2027, 2, 10);
}

export const dayKey = (d = new Date()) => {
  const z = new Date(d.getTime() - d.getTimezoneOffset() * 60000);
  return z.toISOString().slice(0, 10);
};
const dayDiff = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);

export interface Streak {
  count: number;
  last: string | null;
  freezes: number;
}
/** Called on each scan. One missed day is covered by a streak freeze if you have one. */
export function bumpStreak(s: Streak, today = dayKey()): Streak {
  if (s.last === today) return s;
  const gap = s.last ? dayDiff(s.last, today) : 99;
  let { count, freezes } = s;
  if (gap === 1) count += 1;
  else if (gap === 2 && freezes > 0) {
    freezes -= 1;
    count += 1;
  } else count = 1;
  if (count % 7 === 0) freezes = Math.min(2, freezes + 1); // earn a freeze every 7 days, hold up to 2
  return { count, last: today, freezes };
}
/** What to show today: the streak is still alive if you scanned today, yesterday, or can freeze one missed day. */
export function liveStreak(s: Streak, today = dayKey()) {
  if (!s.last) return 0;
  const gap = dayDiff(s.last, today);
  if (gap <= 1) return s.count;
  if (gap === 2 && s.freezes > 0) return s.count;
  return 0;
}

// ---------- Daily challenges ----------
// Three new challenges every day, different for each person (a salt kept on the phone), never
// the same as yesterday's, with at most one that uses up a scan (free plans have 10 a month).
// Finishing all three reveals a bonus fourth. Nothing here needs bateekh+.
export type ChallengeKind = 'scan' | 'learn' | 'play' | 'organise' | 'social';
export interface Challenge {
  id: string;
  text: string;
  goal: number;
  kind: ChallengeKind;
}
export const CHALLENGES: Challenge[] = [
  { id: 'scan3', text: 'Scan a product', goal: 1, kind: 'scan' }, // id kept for saved progress
  { id: 'halal1', text: 'Complete a full ingredient check', goal: 1, kind: 'scan' },
  { id: 'label1', text: 'Check a label by typing its ingredients', goal: 1, kind: 'scan' },
  { id: 'ingred', text: 'Read a full ingredient list', goal: 1, kind: 'learn' },
  { id: 'learn1', text: 'Look up an ingredient', goal: 1, kind: 'learn' },
  { id: 'owner1', text: 'Find out who owns a brand', goal: 1, kind: 'learn' },
  { id: 'explore1', text: 'Search for a brand or ingredient', goal: 1, kind: 'learn' },
  { id: 'ask1', text: 'Ask bateekh a question', goal: 1, kind: 'learn' },
  { id: 'game1', text: 'Play a round of Catch the Halal', goal: 1, kind: 'play' },
  { id: 'game200', text: 'Score 200 or more in Catch the Halal', goal: 1, kind: 'play' },
  { id: 'game3', text: 'Play Catch the Halal 3 times', goal: 3, kind: 'play' },
  { id: 'pal1', text: 'Visit your pal', goal: 1, kind: 'play' },
  { id: 'pantry1', text: 'Save a product to your pantry', goal: 1, kind: 'organise' },
  { id: 'list1', text: 'Add something to a shopping list', goal: 1, kind: 'organise' },
  { id: 'share', text: 'Share a result', goal: 1, kind: 'social' },
  { id: 'keep1', text: 'Put back a boycotted product', goal: 1, kind: 'social' },
];
export const CHALLENGE_XP = 10;
export const ALL_DONE_XP = 20;
export const BONUS_XP = 15;

function rng(seed: string) {
  let h = 2166136261;
  for (const ch of seed) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
  return () => {
    h = (Math.imul(h, 1103515245) + 12345) >>> 0;
    return h / 2 ** 32;
  };
}
const shift = (day: string, n: number) => {
  const d = new Date(day + 'T12:00:00Z');
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
const prevDay = (day: string) => shift(day, -1);
const nextDay = (day: string) => shift(day, 1);

/** The day's four challenges: three to do, then a bonus. The first three avoid `avoid`. */
function pick(day: string, salt: string, avoid: string[]): string[] {
  const r = rng(day + '|' + salt);
  const pool = [...CHALLENGES];
  const out: Challenge[] = [];
  while (out.length < 4 && pool.length) {
    const c = pool.splice(Math.floor(r() * pool.length), 1)[0];
    if (out.length < 3 && avoid.includes(c.id)) continue; // not yesterday's again
    if (c.kind === 'scan' && out.some((o) => o.kind === 'scan')) continue; // at most one scan
    if (out.filter((o) => o.kind === c.kind).length >= 2) continue; // keep it varied
    out.push(c);
  }
  return out.map((c) => c.id);
}
const cache = new Map<string, string[]>();
export function picksFor(day: string, salt = ''): string[] {
  const k = day + '|' + salt;
  const hit = cache.get(k);
  if (hit) return hit;
  // Walk forward from two weeks back so each day can avoid the day before it, and every
  // phone works out the same list for the same day without storing anything.
  let d = day;
  for (let i = 0; i < 14; i++) d = prevDay(d);
  let prev: string[] = [];
  for (let i = 0; i <= 14; i++) {
    prev = pick(d, salt, prev.slice(0, 3));
    if (i < 14) d = nextDay(d);
  }
  if (cache.size > 50) cache.clear();
  cache.set(k, prev);
  return prev;
}

// ---------- Badges ----------
export const BADGES = [
  { id: 'first', name: 'First scan', text: 'Scanned your first product' },
  { id: 'ten', name: 'Label reader', text: 'Checked 10 different products' },
  { id: 'fifty', name: 'Scan master', text: 'Checked 50 different products' },
  { id: 'caught', name: 'Sharp eye', text: 'Spotted an ingredient worth checking' },
  { id: 'kept', name: 'Kept it out', text: 'Put back a boycotted product' },
  { id: 'kept50', name: 'A$50 club', text: 'Put back about A$50 of products (your estimates)' },
  { id: 'streak3', name: '3-day streak', text: 'Scanned 3 days in a row' },
  { id: 'streak7', name: '7-day streak', text: 'Scanned 7 days in a row' },
  { id: 'share', name: 'Spreading the word', text: 'Shared a result' },
  { id: 'daily', name: 'Challenge complete', text: 'Finished all daily challenges' },
  { id: 'lv5', name: 'Level 5', text: 'Reached level 5' },
  { id: 'ramadan', name: 'Ramadan scanner', text: 'Scanned during Ramadan' },
  { id: 'contrib', name: 'Community helper', text: 'Had a product report approved' },
  { id: 'list', name: 'List finisher', text: 'Ticked off a whole shopping list' },
  { id: 'pantry', name: 'Stocked up', text: 'Saved your first product to the pantry' },
  { id: 'swap', name: 'Swapper', text: 'Saved a swap for a product' },
];
