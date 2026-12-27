import { LANE_COUNT, LANE_SPEED, PLAYER, TRUCK } from '../src/game/config';
import { playerSpeed, vehicleIndicator, vehicleOccupies, vehicleS } from '../src/game/motion';
import type { Direction, Game } from '../src/game/state';

const H = 0.05;
const LOOKAHEAD = 5;
const STEPS = Math.round(LOOKAHEAD / H);
/** Extra metres kept around trucks, from comfortable to tight. */
const MARGINS = [7, 4, 2, 1];
const CHANGE = Math.ceil(PLAYER.laneChangeTime / H);

/**
 * Drives using only what a player can see: trucks within `sight` metres, the lane they are
 * in and their indicators. It does not know which trucks will change lane later on.
 */
export class Bot {
  private restUntil = 0;

  constructor(
    private readonly sight = 150,
    private readonly reaction = 0.3,
    /** Time between two calls to `drive`: the bot knows it cannot act in between. */
    private readonly interval = 0.05,
  ) {}

  drive(game: Game): void {
    if (game.isChangingLane || game.time < this.restUntil) return;
    const direction = this.choose(game);
    if (direction === 0) return;
    game.move(direction);
    this.restUntil = game.time + PLAYER.laneChangeTime + this.reaction;
  }

  /** Plans with wide safety margins first and accepts tighter gaps only when it has to. */
  private choose(game: Game): Direction | 0 {
    let fallback: Direction | 0 = 0;
    for (const margin of MARGINS) {
      const plan = this.plan(game, margin);
      if (plan.survives) return plan.direction;
      fallback = plan.direction;
    }
    return fallback;
  }

  private plan(game: Game, margin: number): { direction: Direction | 0; survives: boolean } {
    const blocked = this.predict(game, margin);
    const rest = CHANGE + Math.ceil(this.reaction / H);
    const memo = new Map<number, number>();

    /** The last step the car can reach alive, starting at step k in a lane and free to move. */
    const survive = (k: number, lane: number): number => {
      if (k >= STEPS) return STEPS;
      if (blocked[lane][k]) return k;
      const key = k * LANE_COUNT + lane;
      const known = memo.get(key);
      if (known !== undefined) return known;
      let best = survive(k + 1, lane);
      for (const d of [-1, 1]) {
        if (best < STEPS) best = Math.max(best, change(k, lane, lane + d));
      }
      memo.set(key, best);
      return best;
    };

    const change = (k: number, from: number, to: number): number => {
      if (to < 0 || to >= LANE_COUNT) return -1;
      for (let j = 0; j <= rest; j++) {
        if (k + j >= STEPS) return STEPS;
        if (blocked[to][k + j] || (j <= CHANGE && blocked[from][k + j])) return k + j;
      }
      return survive(k + rest, to);
    };

    const next = Math.ceil(this.interval / H);
    const hit = blocked[game.lane].indexOf(true);
    const stay = hit >= 0 && hit < next ? hit : survive(next, game.lane);
    const left = change(0, game.lane, game.lane - 1);
    const right = change(0, game.lane, game.lane + 1);
    const best = Math.max(stay, left, right);
    const direction = stay === best ? 0 : left === best ? -1 : 1;
    return { direction, survives: best >= STEPS };
  }

  private predict(game: Game, margin: number): boolean[][] {
    const { time, distance } = game;
    const speed = playerSpeed(time);
    const blocked = Array.from({ length: LANE_COUNT }, () => new Array<boolean>(STEPS).fill(false));
    for (const truck of game.traffic) {
      const offset = vehicleS(truck, time) - distance;
      if (offset > this.sight) continue;
      const indicator = vehicleIndicator(truck, time);
      const closing = speed - LANE_SPEED[truck.lane];
      const reach = (truck.length + PLAYER.length) / 2 + margin;
      for (let lane = 0; lane < LANE_COUNT; lane++) {
        const isTarget = indicator !== 0 && lane === truck.lane + indicator;
        if (!vehicleOccupies(truck, lane, time) && !isTarget) continue;
        // A truck that is indicating will have left its old lane a moment later.
        const leaves = indicator !== 0 && !isTarget ? TRUCK.blinkTime + TRUCK.laneChangeTime : Infinity;
        for (let k = 0; k < STEPS && k * H <= leaves; k++) {
          if (Math.abs(offset - closing * k * H) < reach) blocked[lane][k] = true;
        }
      }
    }
    return blocked;
  }
}
