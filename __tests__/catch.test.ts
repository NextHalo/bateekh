import { BAD, GOOD, newGame, pointsFor, step, xpForGame } from '../src/catch/engine';

// Deterministic random numbers so games can be replayed.
const seeded = (seed: number) => () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32);

describe('Catch the Halal rules', () => {
  test('catching halal scores 10, a streak of 5 scores 20; dodging costs nothing', () => {
    const g = newGame(360, 600, seeded(1));
    g.items.push({ id: 1, kind: 'Dates', bad: false, x: g.px, y: g.py - g.R * 0.5, v: 0, rot: 0, vr: 0 });
    step(g, 0.016, seeded(2));
    expect(g.score).toBe(10);
    expect(pointsFor(4)).toBe(10);
    expect(pointsFor(5)).toBe(20);
  });
  test('catching wine, beer or pork costs a life and breaks the streak; 3 hits end the game', () => {
    const g = newGame(360, 600, seeded(1));
    g.combo = 4;
    for (let i = 0; i < 3; i++) {
      g.items.push({ id: 10 + i, kind: 'Pork', bad: true, x: g.px, y: g.py - g.R * 0.5, v: 0, rot: 0, vr: 0 });
      const ev = step(g, 0.016, seeded(3 + i));
      expect(ev).toContain('hit');
    }
    expect(g.combo).toBe(0);
    expect(g.lives).toBe(0);
    expect(g.over).toBe('lives');
  });
  test('The Fake Peacekeeper warns first, then ends the game if he lands on the pal', () => {
    const g = newGame(360, 600, seeded(4));
    g.bossT = 0.01;
    expect(step(g, 0.02, seeded(5))).toContain('boss-warn');
    expect(g.boss?.n).toBe(0);
    let ev: string[] = [];
    for (let i = 0; i < 400 && !g.over; i++) {
      g.tx = g.boss ? g.boss.x : g.tx; // stand under him
      g.items = [];
      ev = step(g, 0.02, seeded(6 + i));
    }
    expect(g.over).toBe('boss');
    expect(ev).toContain('over');
  });
  test('he gets angrier each visit', () => {
    const g = newGame(360, 600, seeded(7));
    g.bossT = 0;
    step(g, 0.016);
    g.boss = null;
    g.bossT = 0;
    step(g, 0.016);
    expect((g.boss as { n: number } | null)?.n).toBe(1);
  });
  test('no game, however long and lucky, outruns the server limit (55 points a second)', () => {
    for (let seed = 1; seed < 40; seed++) {
      const r = seeded(seed);
      const g = newGame(390, 640, r);
      g.bossT = 1e9; // no villain: the longest possible run
      for (let i = 0; i < 60 * 180 && !g.over; i++) {
        // a perfect player: always under the nearest halal item, never under a bad one
        const good = g.items.filter((it) => !it.bad).sort((a, b) => b.y - a.y)[0];
        if (good) g.tx = good.x;
        g.items = g.items.filter((it) => !it.bad);
        step(g, 1 / 60, r);
      }
      expect(g.score % 10).toBe(0);
      expect(g.score).toBeLessThanOrEqual(55 * g.elapsed);
    }
  });
  test('food lists and daily XP cap', () => {
    expect(GOOD).toEqual(['Dates', 'Apple', 'Milk', 'Bread', 'Rice']);
    expect(BAD).toEqual(['Wine', 'Beer', 'Pork']);
    expect(xpForGame(400, 0)).toBe(8);
    expect(xpForGame(4000, 25)).toBe(5);
    expect(xpForGame(4000, 30)).toBe(0);
  });
});

jest.mock('expo-secure-store', () => {
  const m = new Map<string, string>();
  return {
    AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY: 0,
    isAvailableAsync: async () => true,
    getItemAsync: async (k: string) => m.get(k) ?? null,
    setItemAsync: async (k: string, v: string) => void m.set(k, v),
    deleteItemAsync: async (k: string) => void m.delete(k),
  };
});

describe('game secret storage', () => {
  test('the secret is not kept in ordinary storage, and an old stored secret is moved out', async () => {
    const AsyncStorage = require('@react-native-async-storage/async-storage').default ?? require('@react-native-async-storage/async-storage');
    const B = require('../src/catch/board');
    await AsyncStorage.clear();
    await B.saveLocal({ player: { id: 'p1', secret: 's'.repeat(64), nick: 'Ali' }, best: 0, xpDay: '', xpToday: 0, wins: [], hidden: [] });
    expect(await AsyncStorage.getItem('bateekh:game:v1')).not.toContain('s'.repeat(64));
    expect((await B.loadLocal()).player.secret).toBe('s'.repeat(64));
    // older format: secret stored inline
    await AsyncStorage.setItem('bateekh:game:v1', JSON.stringify({ player: { id: 'p2', secret: 't'.repeat(64), nick: 'Old' } }));
    expect((await B.loadLocal()).player.secret).toBe('t'.repeat(64));
    expect(await AsyncStorage.getItem('bateekh:game:v1')).not.toContain('t'.repeat(64));
    await B.clearLocal();
    expect((await B.loadLocal()).player).toBeNull();
  });
});
