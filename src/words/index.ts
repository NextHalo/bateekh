// The pal's words: one shared library (targets/widget/assets/words.json) for the app and the
// home screen widget. Keep the rotation here in step with targets/widget/Words.swift.
//
// Each moment of the day has its own list of 48 lines. A line is picked with
//   (seed for this moment + dayNumber * 29) % count
// 29 shares no factor with 48, so every line shows once before any comes back: no repeat for
// 48 days in any moment, and no line ever shows in two moments. The seed is random per install.
import raw from '../../targets/widget/assets/words.json';

export interface WordLine {
  id: string;
  t: string;
  kind: 'pal' | 'quran' | 'hadith';
  ref?: string;
}
export interface Moment {
  id: 'morning' | 'midday' | 'afternoon' | 'evening' | 'night';
  from: number;
  label: string;
  mood: 'happy' | 'excited' | 'thinking' | 'sleepy';
  lines: WordLine[];
}
export interface Library {
  version: number;
  moments: Moment[];
  rain: { dua: { ar: string; tr: string; en: string; ref: string }; follow: WordLine[] };
}

export const WORDS = raw as unknown as Library;
export const STEP = 29;

const pos = (x: number, n: number) => ((x % n) + n) % n;

/** Days since 1 Jan 1970 for the local calendar date. */
export const dayNumber = (d: Date) => Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5);

/** Which moment an hour belongs to; before the first moment it's still last night. */
export function momentIndex(hour: number, moments = WORDS.moments): number {
  let idx = moments.length - 1;
  moments.forEach((m, i) => {
    if (hour >= m.from) idx = i;
  });
  return hour < moments[0].from ? moments.length - 1 : idx;
}

export function lineFor(mi: number, day: number, seed: number, moments = WORDS.moments): WordLine {
  const m = moments[mi];
  const n = Math.max(1, m.lines.length);
  const s = pos(seed * (mi + 1) * 7, n);
  return m.lines[pos(s + day * STEP, n)];
}

/** The line showing right now, the same one the widget shows. */
export function current(seed: number, now = new Date()): { moment: Moment; line: WordLine; index: number } {
  const h = now.getHours();
  const index = momentIndex(h);
  const day = dayNumber(now) - (h < WORDS.moments[0].from ? 1 : 0);
  return { moment: WORDS.moments[index], line: lineFor(index, day, seed), index };
}

/** Today's five lines, morning to night. */
export function today(seed: number, now = new Date()): { moment: Moment; line: WordLine }[] {
  const day = dayNumber(now) - (now.getHours() < WORDS.moments[0].from ? 1 : 0);
  return WORDS.moments.map((m, i) => ({ moment: m, line: lineFor(i, day, seed) }));
}

export function rainFollow(seed: number, now = new Date()): WordLine | null {
  const f = WORDS.rain.follow;
  if (!f.length) return null;
  return f[pos(seed + dayNumber(now) * 3 + now.getHours(), f.length)];
}

const byId = new Map<string, WordLine>(WORDS.moments.flatMap((m) => m.lines.map((l) => [l.id, l] as const)));
for (const l of WORDS.rain.follow) byId.set(l.id, l);
/** Only ids from the library are accepted (a widget link is outside input). */
export const lineById = (id: unknown): WordLine | null => (typeof id === 'string' && /^[a-z]{2}\d{2}$/.test(id) ? byId.get(id) ?? null : null);

export const newSeed = () => Math.floor(Math.random() * 100000);
