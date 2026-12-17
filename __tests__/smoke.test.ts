import { levelInfo } from '../src/game';
test('test runner works', () => {
  expect(levelInfo(0).level).toBeGreaterThanOrEqual(1);
});

import { CHALLENGES, picksFor, streakBonus } from '../src/game';
test('levels take much longer: level 3 needs 400 XP, level 12 about 16,000', () => {
  expect(levelInfo(399).level).toBe(2);
  expect(levelInfo(400).level).toBe(3);
  expect(levelInfo(15000).level).toBe(11);
  expect(levelInfo(16000).level).toBe(12);
});
test('daily challenges change every day, vary by person, and use at most one scan', () => {
  const days = Array.from({ length: 60 }, (_, i) => new Date(Date.UTC(2027, 0, 1 + i)).toISOString().slice(0, 10));
  const seen = new Set<string>();
  for (let i = 0; i < days.length; i++) {
    const p = picksFor(days[i], 'abc');
    expect(p).toHaveLength(4);
    expect(new Set(p).size).toBe(4);
    expect(p.filter((id) => CHALLENGES.find((c) => c.id === id)!.kind === 'scan').length).toBeLessThanOrEqual(1);
    p.forEach((x) => seen.add(x));
    if (i > 0) {
      const y = picksFor(days[i - 1], 'abc').slice(0, 3);
      expect(p.slice(0, 3).some((x) => y.includes(x))).toBe(false);
    }
  }
  expect(seen.size).toBeGreaterThanOrEqual(12); // the whole pool comes round
  expect(picksFor(days[0], 'abc')).not.toEqual(picksFor(days[0], 'xyz'));
});
test('streak bonus: +10% a day up to +50%', () => {
  expect(streakBonus(0)).toBe(0);
  expect(streakBonus(3)).toBeCloseTo(0.3);
  expect(streakBonus(9)).toBeCloseTo(0.5);
});
