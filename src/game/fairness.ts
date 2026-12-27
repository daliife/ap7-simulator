import { FAIRNESS, LANE_COUNT, LANE_SPEED, PLAYER, RIGHT, TRUCK } from './config';
import { playerDistance, playerSpeed, vehicleOccupies, vehicleS, type Vehicle } from './motion';

const { step: H } = FAIRNESS;
const CHANGE_STEPS = Math.ceil(PLAYER.laneChangeTime / H);
const REST_STEPS = Math.ceil(FAIRNESS.reactionTime / H);
const CLEAR_STEPS = Math.ceil(FAIRNESS.clearTime / H);

/** blocked[k * LANE_COUNT + lane] is 1 when the player cannot be in that lane at step k. */
const buildBlockedGrid = (traffic: Vehicle[], now: number): { blocked: Uint8Array; steps: number } => {
  const maxSteps = Math.ceil(FAIRNESS.maxHorizon / H);
  const blocked = new Uint8Array(maxSteps * LANE_COUNT);
  let steps = 0;
  for (let k = 0; k < maxSteps; k++) {
    const time = now + k * H;
    const player = playerDistance(time);
    const slack = (playerSpeed(time) - LANE_SPEED[RIGHT]) * FAIRNESS.timingSlack;
    let trafficRemains = false;
    for (const vehicle of traffic) {
      const offset = vehicleS(vehicle, time) - player;
      const reach = (vehicle.length + PLAYER.length) / 2 + FAIRNESS.margin + slack;
      if (offset > -reach) trafficRemains = true;
      if (Math.abs(offset) >= reach) continue;
      for (let lane = 0; lane < LANE_COUNT; lane++) {
        if (vehicleOccupies(vehicle, lane, time)) blocked[k * LANE_COUNT + lane] = 1;
      }
    }
    steps = k + 1;
    if (!trafficRemains) break;
  }
  return { blocked, steps };
};

/**
 * True when no lane is a trap: at any moment, a player in a lane that stays clear for
 * `clearTime` can still survive everything ahead, resting `reactionTime` between moves.
 *
 * Works backwards from the moment all traffic has been passed. `safe` is indexed by step,
 * lane and the number of rest steps left before the next lane change is allowed.
 */
export const isFair = (traffic: Vehicle[], now: number): boolean => {
  const { blocked, steps } = buildBlockedGrid(traffic, now);
  const restStates = REST_STEPS + 1;
  const total = steps + CHANGE_STEPS + 1;
  const index = (k: number, lane: number, rest: number) =>
    (k * LANE_COUNT + lane) * restStates + rest;
  const safe = new Uint8Array(total * LANE_COUNT * restStates);
  safe.fill(1, index(steps, 0, 0));

  const isBlocked = (k: number, lane: number) => k < steps && blocked[k * LANE_COUNT + lane] === 1;

  const canChange = (k: number, from: number, to: number): boolean => {
    for (let j = 0; j <= CHANGE_STEPS; j++) {
      if (isBlocked(k + j, from) || isBlocked(k + j, to)) return false;
    }
    return safe[index(k + CHANGE_STEPS, to, REST_STEPS)] === 1;
  };

  const clearRun = new Array<number>(LANE_COUNT).fill(CLEAR_STEPS);
  for (let k = steps - 1; k >= 0; k--) {
    for (let lane = 0; lane < LANE_COUNT; lane++) {
      if (isBlocked(k, lane)) {
        clearRun[lane] = 0;
        continue;
      }
      clearRun[lane]++;
      const escape =
        (lane > 0 && canChange(k, lane, lane - 1)) ||
        (lane < LANE_COUNT - 1 && canChange(k, lane, lane + 1));
      for (let rest = 0; rest < restStates; rest++) {
        const stay = safe[index(k + 1, lane, Math.max(0, rest - 1))] === 1;
        safe[index(k, lane, rest)] = stay || (rest === 0 && escape) ? 1 : 0;
      }
      if (clearRun[lane] >= CLEAR_STEPS && !safe[index(k, lane, REST_STEPS)]) return false;
    }
  }
  return true;
};

/** True when no two vehicles ever drive through each other. */
export const vehiclesKeepApart = (traffic: Vehicle[], now: number, horizon = 20): boolean => {
  for (let i = 0; i < traffic.length; i++) {
    for (let j = i + 1; j < traffic.length; j++) {
      const a = traffic[i];
      const b = traffic[j];
      // Vehicles that never change lane keep a constant distance within their lane.
      const end = a.change || b.change ? horizon : 0;
      const reach = (a.length + b.length) / 2 + 3;
      for (let t = 0; t <= end; t += TRUCK.laneChangeTime / 4) {
        const time = now + t;
        if (Math.abs(vehicleS(a, time) - vehicleS(b, time)) >= reach) continue;
        for (let lane = 0; lane < LANE_COUNT; lane++) {
          if (vehicleOccupies(a, lane, time) && vehicleOccupies(b, lane, time)) return false;
        }
      }
    }
  }
  return true;
};
