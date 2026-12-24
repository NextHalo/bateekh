import { applyRun, DASH_XP_PER_DAY, parseRun, xpForRun } from '../src/dash';

describe('Bateekh Dash run reports', () => {
  test('only the expected message shape is accepted', () => {
    expect(parseRun(JSON.stringify({ type: 'bateekh-dash:run', score: 1234.7, dist: 410, record: true }))).toEqual({ score: 1234, dist: 410, record: true });
    expect(parseRun('not json')).toBeNull();
    expect(parseRun(JSON.stringify({ type: 'other', score: 1, dist: 1 }))).toBeNull();
    expect(parseRun(JSON.stringify({ type: 'bateekh-dash:run', score: -5, dist: 10 }))).toBeNull();
    expect(parseRun(JSON.stringify({ type: 'bateekh-dash:run', score: 'lots', dist: 10 }))).toBeNull();
    expect(parseRun(JSON.stringify({ type: 'bateekh-dash:run', score: 1e12, dist: 10 }))).toBeNull();
    expect(parseRun(JSON.stringify({ type: 'bateekh-dash:run', score: 5, dist: 10, record: 'yes' }))!.record).toBe(false);
    expect(parseRun('x'.repeat(600))).toBeNull();
  });

  test('XP is one per 50 m and capped per day', () => {
    expect(xpForRun(49, 0)).toBe(0);
    expect(xpForRun(250, 0)).toBe(5);
    expect(xpForRun(10_000, 0)).toBe(DASH_XP_PER_DAY);
    expect(xpForRun(10_000, DASH_XP_PER_DAY - 2)).toBe(2);
    expect(xpForRun(10_000, DASH_XP_PER_DAY)).toBe(0);
  });

  test('a new day resets the daily XP and keeps the best score', () => {
    const l = { best: 900, runs: 4, xpDay: '2026-12-23', xpToday: DASH_XP_PER_DAY };
    const a = applyRun(l, { score: 500, dist: 600, record: false }, '2026-12-23');
    expect(a.xp).toBe(0);
    const b = applyRun(l, { score: 1500, dist: 600, record: true }, '2026-12-24');
    expect(b.xp).toBe(12);
    expect(b.next).toEqual({ best: 1500, runs: 5, xpDay: '2026-12-24', xpToday: 12 });
  });
});
