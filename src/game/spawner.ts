import { CAR, LANE_SPEED, LEFT, MIDDLE, RIGHT, PLAYER, SPAWN, TRUCK } from './config';
import { isFair, vehiclesKeepApart } from './fairness';
import { playerDistance, playerSpeed, trafficDifficultyAt, vehicleS, type Vehicle } from './motion';
import { between, intBetween, type Random } from './random';

export type PatternName = 'convoy' | 'slowOvertake' | 'busyLanes' | 'lateChange';

/** A vehicle inside a pattern, `at` metres after the start of the pattern. */
interface Slot {
  kind: Vehicle['kind'];
  lane: number;
  at: number;
  length: number;
  moveTo?: number;
}

interface Pattern {
  slots: Slot[];
  length: number;
}

const PATTERNS: PatternName[] = ['convoy', 'slowOvertake', 'busyLanes', 'lateChange'];

export class Spawner {
  private nextId = 1;
  /** Where the next pattern starts, measured in a frame that moves with the right lane. */
  private cursor = PLAYER.length / 2 + SPAWN.firstTruck;
  private patternsWithoutLeft = 0;
  private patternsWithoutMiddle = 0;

  constructor(private readonly random: Random) {}

  /** Adds traffic to `traffic` until the road is full up to the spawn distance. */
  update(time: number, traffic: Vehicle[]): void {
    const frame = LANE_SPEED[RIGHT] * time;
    while (this.cursor + frame - playerDistance(time) < SPAWN.distance) {
      this.spawnPattern(time, traffic, frame);
    }
  }

  private spawnPattern(time: number, traffic: Vehicle[], frame: number): void {
    const difficulty = trafficDifficultyAt(playerDistance(time));
    let length = 0;
    for (let attempt = 0; attempt <= SPAWN.maxAttempts; attempt++) {
      // The last attempt falls back to the simplest pattern.
      const name = attempt < SPAWN.maxAttempts ? this.pickPattern(difficulty) : 'convoy';
      const pattern = this.buildPattern(name, difficulty);
      const added = pattern.slots.map((slot) => this.createVehicle(slot, time, frame));
      const all = [...traffic, ...added];
      length = pattern.length;
      if (!vehiclesKeepApart(all, time) || !isFair(all, time)) continue;
      traffic.push(...added);
      this.trackEmptyLanes(pattern);
      break;
    }
    const closingSpeed = playerSpeed(time) - LANE_SPEED[RIGHT];
    const gapTime = SPAWN.gapEasy + (SPAWN.gapHard - SPAWN.gapEasy) * difficulty;
    this.cursor += length + closingSpeed * gapTime * between(this.random, 0.8, 1.2);
  }

  /** Remembers which lanes have been free for a while, so that no lane is a safe place to park. */
  private trackEmptyLanes({ slots }: Pattern): void {
    const uses = (lane: number) => slots.some((s) => (s.moveTo ?? s.lane) === lane);
    this.patternsWithoutLeft = uses(LEFT) ? 0 : this.patternsWithoutLeft + 1;
    this.patternsWithoutMiddle = uses(MIDDLE) ? 0 : this.patternsWithoutMiddle + 1;
  }

  private pickPattern(difficulty: number): PatternName {
    if (this.patternsWithoutLeft >= 2) return 'busyLanes';
    if (this.patternsWithoutMiddle >= 1) return this.random() < 0.4 ? 'slowOvertake' : 'lateChange';
    const weights = [
      Math.max(0.06, 0.7 - 0.7 * difficulty),
      1.6 - 0.7 * difficulty,
      0.15 + 2.2 * difficulty,
      0.35 + 2.5 * difficulty,
    ];
    let pick = this.random() * weights.reduce((a, b) => a + b, 0);
    for (let i = 0; i < weights.length; i++) {
      pick -= weights[i];
      if (pick < 0) return PATTERNS[i];
    }
    return 'slowOvertake';
  }

  private buildPattern(name: PatternName, difficulty: number): Pattern {
    const { random } = this;
    switch (name) {
      case 'convoy':
        return this.convoy(intBetween(random, 2, 3), 0.1);

      case 'slowOvertake': {
        const pattern = this.convoy(3, 0.2);
        const first = between(random, 0, pattern.length * 0.4);
        pattern.slots.push(this.slot(MIDDLE, first));
        if (random() < 0.12 + 0.75 * difficulty) {
          pattern.slots.push(this.slot(MIDDLE, first + between(random, 24, 50)));
        }
        return pattern;
      }

      case 'busyLanes': {
        const pattern = this.convoy(intBetween(random, 3, 4), 0.45);
        const first = between(random, 0, pattern.length * 0.5);
        const stagger = between(random, 22, 60) * (random() < 0.5 ? -1 : 1);
        pattern.slots.push(this.slot(MIDDLE, first));
        let at = Math.max(0, first + stagger);
        for (let cars = intBetween(random, 1, 3); cars > 0; cars--) {
          pattern.slots.push(this.car(LEFT, at));
          at += CAR.length + between(random, 5, 12);
        }
        return pattern;
      }

      case 'lateChange': {
        if (random() < 0.3 + 0.55 * difficulty) {
          // A car has had enough of the truck in front of it and pulls out.
          const pattern = this.convoy(4, 0.4);
          const first = between(random, 0, pattern.length * 0.3);
          pattern.slots.push({ ...this.car(MIDDLE, first), moveTo: LEFT });
          pattern.slots.push(this.slot(MIDDLE, first + between(random, 30, 60)));
          return pattern;
        }
        const pattern = this.convoy(3, 0.15);
        const mover = pattern.slots[intBetween(random, 0, pattern.slots.length - 1)];
        mover.moveTo = MIDDLE;
        return pattern;
      }
    }
  }

  /** A row of right-lane trucks. Each one may be missing, but never all of them. */
  private convoy(count: number, skipChance: number): Pattern {
    const slots: Slot[] = [];
    let at = 0;
    for (let i = 0; i < count; i++) {
      const slot = this.slot(RIGHT, at);
      const mustKeep = i === count - 1 && slots.length === 0;
      if (mustKeep || this.random() >= skipChance) slots.push(slot);
      at += slot.length + between(this.random, 9, 15);
    }
    return { slots, length: at };
  }

  private slot(lane: number, at: number): Slot {
    const length = between(this.random, TRUCK.minLength, TRUCK.maxLength);
    return { kind: 'truck', lane, at, length };
  }

  private car(lane: number, at: number): Slot {
    return { kind: 'car', lane, at, length: CAR.length };
  }

  private createVehicle(slot: Slot, time: number, frame: number): Vehicle {
    const vehicle: Vehicle = {
      id: this.nextId++,
      kind: slot.kind,
      lane: slot.lane,
      length: slot.length,
      s0: this.cursor + frame + slot.at + slot.length / 2,
      t0: time,
      look: Math.floor(this.random() * 1000),
    };
    if (slot.moveTo !== undefined) {
      const moveAt = this.timeOfContact(vehicle, time) - TRUCK.moveTimeToContact;
      vehicle.change = { to: slot.moveTo, moveAt, blinkAt: moveAt - TRUCK.blinkTime };
    }
    return vehicle;
  }

  /** When the player's bumper would reach the back of a vehicle that stays in its lane. */
  private timeOfContact(vehicle: Vehicle, now: number): number {
    const reach = (vehicle.length + PLAYER.length) / 2;
    let low = now;
    let high = now + 60;
    for (let i = 0; i < 24; i++) {
      const mid = (low + high) / 2;
      if (vehicleS(vehicle, mid) - playerDistance(mid) > reach) low = mid;
      else high = mid;
    }
    return high;
  }
}
