/** Messages never follow each other faster than this, so each one can be read. */
const MIN_GAP = 6;
/** Truck milestones wait when a kilometre is this close, so that it appears right on time. */
const KEEP_CLEAR_KM = 0.42;

export const KM_MILESTONES = [1, 2, 3, 5, 10, 15, 20, 30, 50] as const;
export const TRUCK_MILESTONES = [50, 100, 250, 500, 1000] as const;

export type KmMilestone = (typeof KM_MILESTONES)[number];
export type TruckMilestone = (typeof TRUCK_MILESTONES)[number];

export type Announcement =
  | { type: 'km'; value: KmMilestone }
  | { type: 'trucks'; value: TruckMilestone };

/** Decides when a milestone appears during a run. */
export class Announcer {
  private kmReached = 0;
  private trucksReached = 0;
  private lastShown = -Infinity;

  update(time: number, metres: number, trucksPassed: number): Announcement | null {
    if (time - this.lastShown < MIN_GAP) return null;
    const next = this.pick(metres / 1000, trucksPassed);
    if (next) this.lastShown = time;
    return next;
  }

  private pick(km: number, trucks: number): Announcement | null {
    const kmValue = KM_MILESTONES[this.kmReached];
    if (kmValue !== undefined && km >= kmValue) {
      this.kmReached++;
      return { type: 'km', value: kmValue };
    }
    if (kmValue !== undefined && kmValue - km < KEEP_CLEAR_KM) return null;
    const truckValue = TRUCK_MILESTONES[this.trucksReached];
    if (truckValue !== undefined && trucks >= truckValue) {
      this.trucksReached++;
      return { type: 'trucks', value: truckValue };
    }
    return null;
  }
}
