// Catch the Halal: game rules, with no drawing, so they can be tested and tuned.
// Catch halal food with the pal, dodge wine, beer and pork, and dodge The Fake Peacekeeper,
// who drops in every 15–20 seconds, angrier each time, and ends the game if he lands on you.
// Scores move in steps of 10 (20 on a streak of 5+), never faster than about 53 a second:
// the leaderboard server checks the same limit.

export const GOOD = ['Dates', 'Apple', 'Milk', 'Bread', 'Rice'] as const;
export const BAD = ['Wine', 'Beer', 'Pork'] as const;
export type Food = (typeof GOOD)[number] | (typeof BAD)[number];

export interface Item {
  id: number;
  kind: Food;
  bad: boolean;
  x: number;
  y: number;
  v: number;
  rot: number;
  vr: number;
  done?: boolean;
}
export interface Pop {
  id: number;
  x: number;
  y: number;
  t: number;
  text: string;
  good: boolean;
}
export interface Boss {
  n: number; // 0 grumpy, 1 furious, 2+ clown
  x: number;
  y: number;
  warn: number; // seconds of warning left before he drops
  a: number;
}
export type GameEvent = 'catch' | 'streak' | 'hit' | 'boss-warn' | 'over';

export interface Game {
  W: number;
  H: number;
  R: number; // pal radius
  py: number; // pal centre y
  px: number;
  tx: number;
  items: Item[];
  pops: Pop[];
  score: number;
  lives: number;
  combo: number;
  elapsed: number;
  spawnT: number;
  boss: Boss | null;
  bossN: number;
  bossT: number;
  mood: 'happy' | 'excited' | 'worried';
  moodT: number;
  shake: number;
  over: null | 'lives' | 'boss';
  seq: number;
}

export const GROUND = 36;

export function newGame(W: number, H: number, rand = Math.random): Game {
  const R = Math.max(30, Math.min(44, W * 0.1));
  return {
    W, H, R, py: H - GROUND - R * 1.05, px: W / 2, tx: W / 2,
    items: [], pops: [], score: 0, lives: 3, combo: 0, elapsed: 0, spawnT: 0.6,
    boss: null, bossN: 0, bossT: 15 + rand() * 5, mood: 'happy', moodT: 0, shake: 0, over: null, seq: 0,
  };
}

export const pointsFor = (combo: number) => (combo >= 5 ? 20 : 10);
export const bossSize = (W: number) => Math.max(80, Math.min(110, W * 0.24));

function spawn(g: Game, rand: () => number) {
  const diff = Math.min(g.elapsed / 60, 1);
  const bad = rand() < 0.3 + diff * 0.15;
  const list = bad ? BAD : GOOD;
  g.items.push({
    id: ++g.seq,
    kind: list[Math.floor(rand() * list.length)],
    bad,
    x: 30 + rand() * (g.W - 60),
    y: -30,
    v: 120 + diff * 170 + rand() * 60,
    rot: (rand() - 0.5) * 0.6,
    vr: (rand() - 0.5) * 2,
  });
}

/** Advances the game by dt seconds. Returns what happened, for sounds and vibration. */
export function step(g: Game, dt: number, rand = Math.random): GameEvent[] {
  const ev: GameEvent[] = [];
  dt = Math.min(Math.max(dt, 0), 0.05);
  if (g.over) return ev;
  const { R, py } = g;
  g.elapsed += dt;
  g.tx = Math.max(R, Math.min(g.W - R, g.tx));
  g.px += (g.tx - g.px) * Math.min(1, dt * 14);

  g.spawnT -= dt;
  if (g.spawnT <= 0) {
    spawn(g, rand);
    g.spawnT = Math.max(0.38, 1 - g.elapsed / 90) + rand() * 0.3;
  }
  for (const it of g.items) {
    it.y += it.v * dt;
    it.rot += it.vr * dt;
    if (!it.done && it.y > py - R * 0.9 && it.y < py + R * 0.3 && Math.abs(it.x - g.px) < R * 1.05) {
      it.done = true;
      if (it.bad) {
        g.lives--;
        g.combo = 0;
        g.mood = 'worried';
        g.moodT = 0.8;
        g.shake = 0.3;
        g.pops.push({ id: ++g.seq, x: it.x, y: it.y, t: 1, text: 'Not halal!', good: false });
        ev.push('hit');
        if (g.lives <= 0) {
          g.over = 'lives';
          ev.push('over');
          return ev;
        }
      } else {
        g.combo++;
        const p = pointsFor(g.combo);
        g.score += p;
        g.mood = 'excited';
        g.moodT = 0.5;
        g.pops.push({ id: ++g.seq, x: it.x, y: it.y, t: 1, text: '+' + p, good: true });
        ev.push(g.combo === 5 ? 'streak' : 'catch');
      }
    }
    if (!it.done && it.y > g.H - 30) {
      it.done = true;
      if (!it.bad) g.combo = 0; // missing halal food breaks the streak
    }
  }
  g.items = g.items.filter((i) => !i.done);

  g.bossT -= dt;
  if (g.bossT <= 0 && !g.boss) {
    g.boss = { n: g.bossN++, x: Math.max(50, Math.min(g.W - 50, g.px + (rand() - 0.5) * 80)), y: -70, warn: 1.2, a: 0 };
    g.bossT = 15 + rand() * 5;
    ev.push('boss-warn');
  }
  if (g.boss) {
    const b = g.boss;
    b.a += dt;
    if (b.warn > 0) {
      b.warn -= dt;
      b.x += (g.px - b.x) * Math.min(1, dt * 1.5);
    } else {
      b.y += (230 + Math.min(g.elapsed, 120)) * dt;
      b.x += Math.sin(b.a * 5) * 60 * dt;
      if (Math.abs(b.x - g.px) < R + 30 && b.y > py - R - 30 && b.y < py + R) {
        g.mood = 'worried';
        g.moodT = 9;
        g.shake = 0.5;
        g.over = 'boss';
        ev.push('hit', 'over');
        return ev;
      }
      if (b.y > g.H + 80) g.boss = null;
    }
  }
  if ((g.moodT -= dt) <= 0) g.mood = 'happy';
  if (g.shake > 0) g.shake -= dt;
  for (const p of g.pops) {
    p.t -= dt * 1.3;
    p.y -= 40 * dt;
  }
  g.pops = g.pops.filter((p) => p.t > 0);
  return ev;
}

/** XP for a game: 1 per 50 points, at most 30 a day from the game. */
export const GAME_XP_PER_DAY = 30;
export function xpForGame(score: number, alreadyToday: number) {
  return Math.max(0, Math.min(Math.floor(score / 50), GAME_XP_PER_DAY - alreadyToday));
}
