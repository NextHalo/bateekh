// Pals, outfits, levels, bond and streaks. Same rules as the web demo.

export const XP = { scan: 10, putBack: 5, report: 15, listDone: 10, pantry: 5, swap: 5 };
export const EVOLVE = 12;
const NEED = (L: number) => 40 + 20 * (L - 1);

export function levelInfo(xp: number) {
  let L = 1;
  let rest = xp;
  while (rest >= NEED(L)) {
    rest -= NEED(L);
    L++;
  }
  return { level: L, into: rest, need: NEED(L) };
}
export function xpFor(L: number) {
  let n = 0;
  for (let i = 1; i < L; i++) n += NEED(i);
  return n;
}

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
  { id: 'olive', name: 'Zaytoon', kind: 'olive', lv: 6, about: 'An olive from the old groves. Patient and strong.' },
  { id: 'bird', name: 'Nunu', kind: 'sunbird', lv: 10, about: 'A Palestine sunbird, the national bird. Tiny but brave.' },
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
  { id: 'shades', name: 'Sunglasses', lv: 3 },
  { id: 'keffiyeh', name: 'Keffiyeh', lv: 5 },
  { id: 'kufi', name: 'Kufi cap', lv: 7 },
  { id: 'lantern', name: 'Ramadan lantern', lv: 9 },
  { id: 'crown', name: 'Crown', lv: 15 },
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

// ---------- Daily challenges: 3 a day, the same 3 for everyone on a given date ----------
export const CHALLENGES = [
  { id: 'scan3', text: 'Scan 3 products', goal: 3 },
  { id: 'halal1', text: 'Complete a full ingredient check', goal: 1 }, // id kept for saved progress
  { id: 'share', text: 'Share a result', goal: 1 },
  { id: 'keep1', text: 'Put back a boycotted product', goal: 1 },
  { id: 'ingred', text: 'Read a full ingredient list', goal: 1 },
];
export const CHALLENGE_XP = 10;
export const ALL_DONE_XP = 20;

export function picksFor(day: string): string[] {
  let h = 0;
  for (const ch of day) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const ids = CHALLENGES.map((c) => c.id).filter((id) => id !== 'scan3');
  const out = ['scan3'];
  while (out.length < 3) {
    h = (h * 1103515245 + 12345) >>> 0;
    const id = ids[h % ids.length];
    if (!out.includes(id)) out.push(id);
  }
  return out;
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
