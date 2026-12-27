import { describe, expect, it } from 'vitest';
import { LEFT, MIDDLE, RIGHT, STEP } from '../src/game/config';
import { isFair, vehiclesKeepApart } from '../src/game/fairness';
import { playerDistance, type Vehicle } from '../src/game/motion';
import { createRandom } from '../src/game/random';
import { Game } from '../src/game/state';
import { Bot } from './bot';

let nextId = 1;
const truck = (lane: number, s0: number, extra: Partial<Vehicle> = {}): Vehicle => ({
  id: nextId++,
  kind: 'truck',
  lane,
  length: 14,
  s0,
  t0: 0,
  look: 0,
  ...extra,
});

/** A vehicle that will be `ahead` metres in front of the player after eight seconds. */
const meet = (lane: number, ahead: number): Vehicle =>
  truck(lane, playerDistance(8) + ahead, { t0: 8 });

describe('fairness check', () => {
  it('accepts an empty road and a single free lane', () => {
    expect(isFair([], 0)).toBe(true);
    expect(isFair([meet(MIDDLE, 0), meet(RIGHT, 0)], 0)).toBe(true);
  });

  it('rejects a wall across all three lanes', () => {
    expect(isFair([meet(LEFT, 0), meet(MIDDLE, 0), meet(RIGHT, 0)], 0)).toBe(false);
  });

  it('rejects a wall with gaps too small to steer through', () => {
    expect(isFair([meet(LEFT, 18), meet(MIDDLE, 0), meet(RIGHT, 0)], 0)).toBe(false);
  });

  it('rejects a dead end between two long rows of trucks', () => {
    const rows = [0, 18, 36, 54].flatMap((s) => [meet(MIDDLE, s), meet(RIGHT, s)]);
    expect(isFair([...rows, meet(LEFT, 54)], 0)).toBe(false);
  });
});

describe('truck spacing', () => {
  it('rejects a truck that moves over into another one', () => {
    const mover = truck(RIGHT, 100, { change: { to: MIDDLE, blinkAt: 1, moveAt: 2 } });
    expect(vehiclesKeepApart([mover, truck(MIDDLE, 100)], 0)).toBe(false);
    expect(vehiclesKeepApart([mover, truck(MIDDLE, 160)], 0)).toBe(true);
  });
});

describe('generated traffic', () => {
  const SECONDS = 180;

  // The second bot only gets to decide ten times a second, like a slower player.
  it.each([
    { runs: 80, interval: 0.05 },
    { runs: 80, interval: 0.1 },
  ])(`lets a bot with limited sight survive ${SECONDS} s, deciding every $interval s`, ({ runs, interval }) => {
    const crashes: string[] = [];
    for (let seed = 1; seed <= runs; seed++) {
      const game = new Game(createRandom(seed));
      const bot = new Bot(150, 0.3, interval);
      for (let i = 0; i < SECONDS / STEP && !game.crashedInto; i++) {
        if (i % Math.round(interval / STEP) === 0) bot.drive(game);
        game.step();
      }
      if (game.crashedInto) crashes.push(`seed ${seed} at ${game.time.toFixed(1)} s`);
    }
    expect(crashes).toEqual([]);
  }, 120_000);

  it('never lets the player simply park in one lane', () => {
    for (const direction of [-1, 0, 1] as const) {
      for (let seed = 1; seed <= 30; seed++) {
        const game = new Game(createRandom(seed));
        if (direction !== 0) game.move(direction);
        while (!game.crashedInto && game.time < 60) game.step();
        expect(game.crashedInto, `lane ${direction}, seed ${seed}`).not.toBeNull();
      }
    }
  }, 60_000);

  it('keeps trucks out of the left lane, and the right lane busy', () => {
    const seen = { right: 0, all: 0, toMiddle: 0, carsToLeft: 0 };
    for (let seed = 1; seed <= 10; seed++) {
      const game = new Game(createRandom(seed));
      const bot = new Bot();
      const ids = new Set<number>();
      for (let i = 0; i < 90 / STEP && !game.crashedInto; i++) {
        if (i % 6 === 0) bot.drive(game);
        game.step();
        for (const t of game.traffic) {
          if (ids.has(t.id)) continue;
          ids.add(t.id);
          seen.all++;
          if (t.lane === RIGHT) seen.right++;
          if (t.change?.to === MIDDLE) seen.toMiddle++;
          if (t.lane === LEFT || t.change?.to === LEFT) {
            expect(t.kind).toBe('car');
            seen.carsToLeft++;
          }
        }
      }
    }
    expect(seen.right / seen.all).toBeGreaterThan(0.5);
    expect(seen.toMiddle).toBeGreaterThan(10);
    expect(seen.carsToLeft).toBeGreaterThan(3);
  }, 60_000);
});
