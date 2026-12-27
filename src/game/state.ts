import { HORN_DISTANCE, LANE_COUNT, LANE_WIDTH, MIDDLE, PLAYER, SPAWN, STEP } from './config';
import { hitsVehicle } from './collision';
import { laneX, playerDistance, smoothstep, vehicleOccupies, vehicleS, type Vehicle } from './motion';
import type { Random } from './random';
import { Spawner } from './spawner';

export type Direction = -1 | 1;
export type GameEvent = 'laneChange' | 'cutOff' | 'crash';

/** The rules of one run. Knows nothing about rendering, input or sound. */
export class Game {
  readonly traffic: Vehicle[] = [];
  /** Trucks passed. Cars do not count. */
  passed = 0;
  crashedInto: Vehicle | null = null;

  private ticks = 0;
  private leftTicks = 0;
  private from = MIDDLE;
  private to = MIDDLE;
  private changeStart = -Infinity;
  private queued: Direction | null = null;
  private isMoving = false;
  private events: GameEvent[] = [];
  private readonly passedIds = new Set<number>();
  private readonly spawner: Spawner;

  constructor(random: Random = Math.random) {
    this.spawner = new Spawner(random);
    this.spawner.update(0, this.traffic);
  }

  get time(): number {
    return this.ticks * STEP;
  }

  /** The lane the player is in or moving to. */
  get lane(): number {
    return this.to;
  }

  get isChangingLane(): boolean {
    return this.time < this.changeStart + PLAYER.laneChangeTime;
  }

  get distance(): number {
    return playerDistance(this.time);
  }

  /** Share of the driving time spent in the left lane, from 0 to 1. */
  get leftLaneShare(): number {
    return this.ticks === 0 ? 0 : this.leftTicks / this.ticks;
  }

  playerX(time = this.time): number {
    const progress = smoothstep((time - this.changeStart) / PLAYER.laneChangeTime);
    return laneX(this.from) + (laneX(this.to) - laneX(this.from)) * progress;
  }

  /** Moves one lane over. During a lane change, one more move is remembered. */
  move(direction: Direction): void {
    if (this.crashedInto) return;
    if (this.isChangingLane) {
      this.queued = direction;
      return;
    }
    const target = this.to + direction;
    if (target < 0 || target >= LANE_COUNT) return;
    this.from = this.to;
    this.to = target;
    this.changeStart = this.time;
    this.isMoving = true;
    this.events.push('laneChange');
  }

  step(): void {
    if (this.crashedInto) return;
    this.ticks++;
    const { time, distance } = this;

    if (this.isMoving && !this.isChangingLane) {
      this.isMoving = false;
      if (this.hasCutOffTruck()) this.events.push('cutOff');
    }
    if (this.queued !== null && !this.isChangingLane) {
      const direction = this.queued;
      this.queued = null;
      this.move(direction);
    }

    const x = this.playerX();
    if (x < -LANE_WIDTH / 2) this.leftTicks++;
    for (let i = this.traffic.length - 1; i >= 0; i--) {
      const vehicle = this.traffic[i];
      if (hitsVehicle(x, distance, vehicle, time)) {
        this.crashedInto = vehicle;
        this.events.push('crash');
        return;
      }
      const offset = vehicleS(vehicle, time) - distance;
      if (offset < -(vehicle.length + PLAYER.length) / 2 && !this.passedIds.has(vehicle.id)) {
        this.passedIds.add(vehicle.id);
        if (vehicle.kind === 'truck') this.passed++;
      }
      if (offset < -SPAWN.despawnDistance) {
        this.traffic.splice(i, 1);
        this.passedIds.delete(vehicle.id);
      }
    }
    this.spawner.update(time, this.traffic);
  }

  /** Returns what happened since the last call. */
  takeEvents(): GameEvent[] {
    const { events } = this;
    this.events = [];
    return events;
  }

  /** Whether the player has just moved in right in front of a truck. */
  private hasCutOffTruck(): boolean {
    const { time, distance } = this;
    return this.traffic.some((vehicle) => {
      if (vehicle.kind !== 'truck' || !vehicleOccupies(vehicle, this.to, time)) return false;
      const lead = distance - vehicleS(vehicle, time);
      return lead > 0 && lead - (vehicle.length + PLAYER.length) / 2 < HORN_DISTANCE;
    });
  }
}
