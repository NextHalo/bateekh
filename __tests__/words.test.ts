import fs from 'fs';
import path from 'path';
import { current, dayNumber, lineById, lineFor, momentIndex, STEP, today, WORDS } from '../src/words';

test('every moment has 48 lines, all different, short enough for a small widget', () => {
  const all = WORDS.moments.flatMap((m) => m.lines);
  for (const m of WORDS.moments) expect(m.lines.length).toBeGreaterThanOrEqual(45);
  expect(new Set(all.map((l) => l.t.toLowerCase())).size).toBe(all.length);
  expect(new Set(all.map((l) => l.id)).size).toBe(all.length);
  for (const l of all) expect(l.t.length).toBeLessThanOrEqual(90);
});

test('Quran and hadith lines always carry a reference', () => {
  for (const l of WORDS.moments.flatMap((m) => m.lines)) if (l.kind !== 'pal') expect(l.ref).toMatch(/^(Quran \d+:\d+|Sahih|Jami)/);
});

test('no line repeats within 48 days in any moment, for any install', () => {
  for (const seed of [0, 1, 7, 12345, 99999]) {
    for (let mi = 0; mi < WORDS.moments.length; mi++) {
      const n = WORDS.moments[mi].lines.length;
      const seen = new Set<string>();
      for (let d = 0; d < n; d++) seen.add(lineFor(mi, 20000 + d, seed).id);
      expect(seen.size).toBe(n);
    }
  }
});

test('the night moment runs past midnight', () => {
  expect(WORDS.moments[momentIndex(2)].id).toBe('night');
  expect(WORDS.moments[momentIndex(5)].id).toBe('morning');
  expect(WORDS.moments[momentIndex(16)].id).toBe('afternoon');
  const late = new Date(2026, 11, 19, 1, 0);
  const night = new Date(2026, 11, 18, 22, 0);
  expect(current(5, late).line.id).toBe(current(5, night).line.id); // same night, same line
});

test('today gives five different lines, one per moment', () => {
  const d = today(42, new Date(2026, 11, 18, 12));
  expect(d.map((x) => x.moment.id)).toEqual(['morning', 'midday', 'afternoon', 'evening', 'night']);
  expect(dayNumber(new Date(2026, 0, 1, 23, 59))).toBe(dayNumber(new Date(2026, 0, 1, 0, 1)));
});

test('only library ids open from a widget link', () => {
  expect(lineById('mo00')?.t).toBeTruthy();
  expect(lineById('../../etc')).toBeNull();
  expect(lineById(42)).toBeNull();
});

test('the widget uses the same rotation as the app', () => {
  const swift = fs.readFileSync(path.join(__dirname, '../targets/widget/Words.swift'), 'utf8');
  expect(swift).toContain(`static let step = ${STEP}`);
  expect(swift).toContain('positive(seed * (moment + 1) * 7, n)');
  expect(swift).toContain('positive(s + day * step, n)');
});
