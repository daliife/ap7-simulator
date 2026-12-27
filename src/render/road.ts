import * as THREE from 'three';
import { LANE_WIDTH } from '../game/config';
import { box, merge, PALETTE, paintedMaterial } from './shapes';

const AHEAD = 420;
const BEHIND = 60;
const LENGTH = AHEAD + BEHIND;
const CENTER_Z = (BEHIND - AHEAD) / 2;

/** Everything that repeats along the road does so at a multiple of this distance. */
const PERIOD = 12;

const ROAD_EDGE = LANE_WIDTH * 1.5;
export const BARRIER_X = -ROAD_EDGE - 1.7;
export const RAIL_X = ROAD_EDGE + 3.3;

const flat = (width: number, x: number, y: number, color: number) =>
  box([width, 0.02, LENGTH], [x, y, CENTER_Z], color);

/** The motorway: a fixed strip plus one short repeating section that slides underneath the car. */
export class Road {
  readonly group = new THREE.Group();
  private readonly moving: THREE.InstancedMesh;

  constructor() {
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(900, LENGTH + 300).rotateX(-Math.PI / 2),
      new THREE.MeshLambertMaterial({ color: PALETTE.ground }),
    );
    ground.position.set(0, -0.08, CENTER_Z);

    const oppositeCenter = BARRIER_X * 2;
    const strip = new THREE.Mesh(
      merge([
        flat(LANE_WIDTH * 3 + 1.4, -0.7, 0, PALETTE.asphalt),
        flat(3.2, ROAD_EDGE + 1.6, 0, PALETTE.shoulder),
        flat(LANE_WIDTH * 3 + 5, oppositeCenter - 1, 0, PALETTE.asphalt),
        // Solid edge lines
        flat(0.32, -ROAD_EDGE, 0.03, PALETTE.paint),
        flat(0.32, ROAD_EDGE, 0.03, PALETTE.paint),
        flat(0.32, oppositeCenter + ROAD_EDGE, 0.03, PALETTE.paint),
        flat(0.32, oppositeCenter - ROAD_EDGE, 0.03, PALETTE.paint),
        // Concrete barrier between the carriageways
        box([0.7, 0.35, LENGTH], [BARRIER_X, 0.17, CENTER_Z], PALETTE.concrete),
        box([0.32, 0.7, LENGTH], [BARRIER_X, 0.6, CENTER_Z], PALETTE.concrete),
        // Guard rail
        box([0.16, 0.42, LENGTH], [RAIL_X, 0.65, CENTER_Z], PALETTE.steel),
      ]),
      paintedMaterial,
    );

    const dash = (x: number) => box([0.28, 0.02, 4.5], [x, 0.03, 0], PALETTE.paint);
    const section = merge([
      dash(-LANE_WIDTH / 2),
      dash(LANE_WIDTH / 2),
      dash(oppositeCenter - LANE_WIDTH / 2),
      dash(oppositeCenter + LANE_WIDTH / 2),
      box([0.12, 0.8, 0.12], [RAIL_X + 0.1, 0.4, 0], PALETTE.dark),
      box([0.12, 0.8, 0.12], [RAIL_X + 0.1, 0.4, PERIOD / 2], PALETTE.dark),
      // Reflector posts and barrier joints give a sense of speed
      box([0.36, 0.72, 0.12], [BARRIER_X, 0.6, 0], PALETTE.shoulder),
      box([0.14, 0.16, 0.06], [RAIL_X, 0.95, 0], PALETTE.indicator),
    ]);
    const count = Math.ceil(LENGTH / PERIOD) + 1;
    this.moving = new THREE.InstancedMesh(section, paintedMaterial, count);
    const matrix = new THREE.Matrix4();
    for (let i = 0; i < count; i++) {
      this.moving.setMatrixAt(i, matrix.makeTranslation(0, 0, BEHIND - PERIOD - i * PERIOD));
    }
    this.moving.frustumCulled = false;

    this.group.add(ground, strip, this.moving);
  }

  update(distance: number): void {
    this.moving.position.z = distance % PERIOD;
  }
}
