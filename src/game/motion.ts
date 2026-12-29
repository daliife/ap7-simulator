import { LANE_SPEED, LANE_WIDTH, PLAYER, SPAWN, TRUCK } from './config';

/**
 * Every position here is a pure function of time. The fairness check can therefore
 * predict traffic exactly, and rendering can sample any moment between two steps.
 */

export interface LaneChange {
  to: number;
  blinkAt: number;
  moveAt: number;
}

export interface Vehicle {
  id: number;
  kind: 'truck' | 'car';
  lane: number;
  length: number;
  /** Position of the vehicle's centre at time `t0`. */
  s0: number;
  t0: number;
  /** Picks the colour, and the invented brand of a vehicle. */
  look: number;
  change?: LaneChange;
}

export const laneX = (lane: number): number => (lane - 1) * LANE_WIDTH;

export const smoothstep = (t: number): number => {
  const c = Math.min(1, Math.max(0, t));
  return c * c * (3 - 2 * c);
};

/** 0 at the start of a run, approaching 1 as the car reaches top speed. */
export const difficultyAt = (time: number): number => 1 - Math.exp(-time / PLAYER.rampTime);

/** 0 at the start of a run, approaching 1 as traffic fills the road. Follows distance, not time. */
export const trafficDifficultyAt = (metres: number): number =>
  1 - Math.exp(-Math.max(0, metres) / SPAWN.trafficRamp);

export const playerSpeed = (time: number): number =>
  PLAYER.startSpeed + (PLAYER.maxSpeed - PLAYER.startSpeed) * difficultyAt(time);

/** Integral of `playerSpeed`. */
export const playerDistance = (time: number): number =>
  PLAYER.maxSpeed * time -
  (PLAYER.maxSpeed - PLAYER.startSpeed) * PLAYER.rampTime * difficultyAt(time);

export const vehicleS = (vehicle: Vehicle, time: number): number => {
  const speed = LANE_SPEED[vehicle.lane];
  const { change } = vehicle;
  if (!change || time <= change.moveAt) return vehicle.s0 + speed * (time - vehicle.t0);
  return (
    vehicle.s0 +
    speed * (change.moveAt - vehicle.t0) +
    LANE_SPEED[change.to] * (time - change.moveAt)
  );
};

export const vehicleX = (vehicle: Vehicle, time: number): number => {
  const from = laneX(vehicle.lane);
  if (!vehicle.change) return from;
  const progress = smoothstep((time - vehicle.change.moveAt) / TRUCK.laneChangeTime);
  return from + (laneX(vehicle.change.to) - from) * progress;
};

/** While a vehicle is moving over, it occupies both lanes. */
export const vehicleOccupies = (vehicle: Vehicle, lane: number, time: number): boolean => {
  const { change } = vehicle;
  if (!change) return lane === vehicle.lane;
  if (time < change.moveAt) return lane === vehicle.lane;
  if (time > change.moveAt + TRUCK.laneChangeTime) return lane === change.to;
  return lane === vehicle.lane || lane === change.to;
};

/** -1 or 1 while the indicator is on, 0 otherwise. */
export const vehicleIndicator = (vehicle: Vehicle, time: number): number => {
  const { change } = vehicle;
  if (!change || time < change.blinkAt || time > change.moveAt + TRUCK.laneChangeTime) return 0;
  return Math.sign(change.to - vehicle.lane);
};
