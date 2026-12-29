import { describe, expect, it } from 'vitest';
import { hitsVehicle } from '../src/game/collision';
import { HORN_DISTANCE, LEFT, MIDDLE, PLAYER, RIGHT, STEP, TRUCK } from '../src/game/config';
import {
  laneX,
  playerDistance,
  playerSpeed,
  trafficDifficultyAt,
  vehicleIndicator,
  vehicleOccupies,
  vehicleS,
  vehicleX,
  type Vehicle,
} from '../src/game/motion';
import { createRandom } from '../src/game/random';
import { Game } from '../src/game/state';

const truckAt = (lane: number, s0: number, extra: Partial<Vehicle> = {}): Vehicle => ({
  id: 1,
  kind: 'truck',
  lane,
  length: 14,
  s0,
  t0: 0,
  look: 0,
  ...extra,
});

const run = (game: Game, seconds: number) => {
  for (let i = 0; i < Math.round(seconds / STEP); i++) game.step();
};

describe('speed and distance', () => {
  it('speeds up towards a cap', () => {
    expect(playerSpeed(0)).toBeCloseTo(PLAYER.startSpeed);
    expect(playerSpeed(30)).toBeGreaterThan(playerSpeed(10));
    expect(playerSpeed(10_000)).toBeLessThanOrEqual(PLAYER.maxSpeed);
  });

  it('keeps traffic climbing after the car is already fast', () => {
    expect(trafficDifficultyAt(1000)).toBeGreaterThan(0.1);
    expect(trafficDifficultyAt(1000)).toBeLessThan(0.2);
    expect(trafficDifficultyAt(10_000)).toBeGreaterThan(0.65);
    expect(trafficDifficultyAt(10_000)).toBeLessThan(0.78);
    expect(trafficDifficultyAt(10_000)).toBeLessThan(trafficDifficultyAt(20_000));
  });

  it('covers the distance that the speed implies', () => {
    let sum = 0;
    const dt = 0.01;
    for (let i = 0; i < 60 / dt; i++) sum += playerSpeed((i + 0.5) * dt) * dt;
    expect(playerDistance(60)).toBeCloseTo(sum, 0);
  });
});

describe('collisions', () => {
  it('hits a truck in the same lane', () => {
    expect(hitsVehicle(laneX(MIDDLE), 0, truckAt(MIDDLE, 5), 0)).toBe(true);
  });

  it('does not hit a truck alongside, ahead or behind', () => {
    expect(hitsVehicle(laneX(LEFT), 0, truckAt(MIDDLE, 0), 0)).toBe(false);
    expect(hitsVehicle(laneX(MIDDLE), 0, truckAt(MIDDLE, 10), 0)).toBe(false);
    expect(hitsVehicle(laneX(MIDDLE), 0, truckAt(MIDDLE, -10), 0)).toBe(false);
  });
});

describe('passing a car', () => {
  it('needs less room than passing a truck', () => {
    const between = laneX(MIDDLE) + 1.7;
    expect(hitsVehicle(between, 0, truckAt(MIDDLE, 0), 0)).toBe(true);
    expect(hitsVehicle(between, 0, truckAt(MIDDLE, 0, { kind: 'car', length: 4 }), 0)).toBe(false);
  });
});

describe('truck lane changes', () => {
  const truck = truckAt(RIGHT, 0, { change: { to: MIDDLE, blinkAt: 1, moveAt: 2 } });

  it('blinks towards the new lane before moving', () => {
    expect(vehicleIndicator(truck, 0.5)).toBe(0);
    expect(vehicleIndicator(truck, 1.5)).toBe(-1);
    expect(vehicleX(truck, 1.99)).toBe(laneX(RIGHT));
    expect(vehicleIndicator(truck, 2 + TRUCK.laneChangeTime + 0.1)).toBe(0);
  });

  it('occupies both lanes while moving and only the new one afterwards', () => {
    expect(vehicleOccupies(truck, RIGHT, 2.5) && vehicleOccupies(truck, MIDDLE, 2.5)).toBe(true);
    expect(vehicleOccupies(truck, RIGHT, 3.5)).toBe(false);
    expect(vehicleX(truck, 3.5)).toBeCloseTo(laneX(MIDDLE));
  });

  it('never jumps along the road', () => {
    expect(vehicleS(truck, 2.0001) - vehicleS(truck, 1.9999)).toBeLessThan(0.01);
  });
});

describe('player lane changes', () => {
  it('starts in the middle and moves one lane', () => {
    const game = new Game(createRandom(1));
    expect(game.lane).toBe(MIDDLE);
    game.move(-1);
    run(game, PLAYER.laneChangeTime + STEP);
    expect(game.lane).toBe(LEFT);
    expect(game.playerX()).toBeCloseTo(laneX(LEFT));
  });

  it('stays on the road at the edges', () => {
    const game = new Game(createRandom(1));
    game.move(-1);
    run(game, 0.3);
    game.move(-1);
    run(game, 0.3);
    expect(game.lane).toBe(LEFT);
  });

  it('remembers one move made during a lane change', () => {
    const game = new Game(createRandom(1));
    game.move(-1);
    run(game, 0.3);
    game.move(1);
    run(game, 0.05);
    game.move(1);
    expect(game.lane).toBe(MIDDLE);
    run(game, 0.5);
    expect(game.lane).toBe(RIGHT);
  });
});

describe('truck horns', () => {
  /** Moves left into the lane of one vehicle, `gap` metres from it once the move is over. */
  const honksAt = (gap: number, extra: Partial<Vehicle> = {}) => {
    const game = new Game(createRandom(1));
    const vehicle = truckAt(LEFT, 0, extra);
    const end = PLAYER.laneChangeTime + STEP;
    const centres = Math.abs(gap) + (vehicle.length + PLAYER.length) / 2;
    vehicle.s0 += playerDistance(end) - Math.sign(gap) * centres - vehicleS(vehicle, end);
    game.traffic.splice(0, Infinity, vehicle);
    game.move(-1);
    run(game, end + STEP);
    expect(game.crashedInto).toBeNull();
    return game.takeEvents().includes('cutOff');
  };

  it('sound when the player moves in right in front of a truck', () => {
    expect(honksAt(HORN_DISTANCE - 2)).toBe(true);
    expect(honksAt(HORN_DISTANCE + 2)).toBe(false);
  });

  it('stay silent behind a truck, and for cars', () => {
    expect(honksAt(-3)).toBe(false);
    expect(honksAt(HORN_DISTANCE - 2, { kind: 'car', length: 4 })).toBe(false);
  });

  it('stay silent when the player dodges out from behind a truck', () => {
    const game = new Game(createRandom(1));
    game.traffic.splice(0, Infinity, truckAt(MIDDLE, 18));
    game.move(-1);
    run(game, 1);
    expect(game.crashedInto).toBeNull();
    expect(game.takeEvents()).toEqual(['laneChange']);
  });
});

describe('a run', () => {
  it('is identical for the same seed', () => {
    const a = new Game(createRandom(7));
    const b = new Game(createRandom(7));
    run(a, 5);
    run(b, 5);
    expect(a.traffic).toEqual(b.traffic);
  });

  it('ends at the first crash and stops the clock', () => {
    const game = new Game(createRandom(3));
    run(game, 120);
    expect(game.crashedInto).not.toBeNull();
    const { distance } = game;
    run(game, 1);
    expect(game.distance).toBe(distance);
    expect(game.takeEvents()).toContain('crash');
  });

  it('measures the share of time spent in the left lane', () => {
    const game = new Game(createRandom(1));
    expect(game.leftLaneShare).toBe(0);
    run(game, 1);
    expect(game.leftLaneShare).toBe(0);
    game.move(-1);
    run(game, 1);
    expect(game.leftLaneShare).toBeGreaterThan(0.42);
    expect(game.leftLaneShare).toBeLessThan(0.5);
  });

  it('counts passed trucks once each, and no cars', () => {
    const game = new Game(createRandom(5));
    const seen = new Set<number>();
    while (!game.crashedInto) {
      game.step();
      for (const truck of game.traffic) {
        const reach = (truck.length + PLAYER.length) / 2;
        if (vehicleS(truck, game.time) - game.distance < -reach && truck.kind === 'truck') seen.add(truck.id);
      }
    }
    expect(game.passed).toBe(seen.size);
  });
});
