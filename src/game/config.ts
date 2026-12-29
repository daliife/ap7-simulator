/** All tuning values. Distances are metres, times are seconds, speeds are m/s. */

export const LEFT = 0;
export const MIDDLE = 1;
export const RIGHT = 2;
export const LANE_COUNT = 3;
export const LANE_WIDTH = 3.6;

/** Fixed time step of the game rules. */
export const STEP = 1 / 120;

export const PLAYER = {
  width: 1.8,
  length: 4,
  laneChangeTime: 0.19,
  startSpeed: 42,
  maxSpeed: 66,
  /** Higher means the speed ramp takes longer. */
  rampTime: 70,
};

/**
 * Cruising speed of the traffic per lane. A truck in the middle lane is barely faster than
 * the ones it overtakes: that is the joke. The left lane is for cars only.
 */
export const LANE_SPEED = [25, 21.5, 20];

export const CAR = {
  width: 1.8,
  length: 4,
};

/** Trucks, plus how any vehicle in traffic changes lane. */
export const TRUCK = {
  width: 2.5,
  minLength: 11,
  maxLength: 16,
  laneChangeTime: 1,
  /** How long the indicator blinks before the vehicle starts to move over. */
  blinkTime: 1.1,
  /** Seconds to contact at the moment a vehicle starts to move over. */
  moveTimeToContact: 1.9,
};

/** The collision boxes shrink by this much per side, so near misses favour the player. */
export const HITBOX_FORGIVENESS = 0.15;

export const SPAWN = {
  /** Traffic appears this far ahead, hidden by the fog. */
  distance: 330,
  /** Traffic this far behind the player is removed. */
  despawnDistance: 45,
  firstTruck: 120,
  /** Free road between traffic patterns, in seconds of closing speed. */
  gapEasy: 1.15,
  gapHard: 0.38,
  /**
   * Metres for traffic density to cover most of its range. Speed uses `PLAYER.rampTime`
   * instead, so you reach full speed while the road is still getting meaner.
   */
  trafficRamp: 8000,
  maxAttempts: 16,
};

export const FAIRNESS = {
  step: 0.05,
  /** The player must be able to rest this long in a lane between two lane changes. */
  reactionTime: 0.35,
  /** Any lane that stays clear for at least this long must have a way out. */
  clearTime: 1.3,
  /** Extra space kept around every vehicle. */
  margin: 1.5,
  /** Timing error the player may make on every move, so gaps grow as speed rises. */
  timingSlack: 0.12,
  maxHorizon: 30,
};

/** A truck honks if the player ends a lane change with less than this between the two bumpers. */
export const HORN_DISTANCE = 12;
