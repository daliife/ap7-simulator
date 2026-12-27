import * as THREE from 'three';
import { between, createRandom } from '../game/random';
import { BARRIER_X, RAIL_X } from './road';
import { box, canvasTexture, fitText, merge, paint, PALETTE, paintedMaterial, softBox } from './shapes';

const TILE = 240;
const TILES = 3;
const BEHIND = 60;

/** There is a gantry at every kilometre. */
const GANTRY_SPACING = 1000;
const SIGN_SPACING = 520;

/** The sea starts this far to the right of the guard rail. */
const COAST = 40;

const blob = (x: number, y: number, z: number, size: number, color: number, flatness = 0.75) =>
  paint(new THREE.IcosahedronGeometry(size, 1).scale(1, flatness, 1).translate(x, y, z), color);

/** Umbrella pines, with round, fluffy crowns. */
const pine = (x: number, z: number, size: number): THREE.BufferGeometry[] => [
  box([0.5 * size, 2.8 * size, 0.5 * size], [x, 1.4 * size, z], PALETTE.trunk),
  blob(x, 3.3 * size, z, 2.2 * size, PALETTE.pineDark, 0.5),
  blob(x + 0.3 * size, 4.1 * size, z - 0.2 * size, 1.5 * size, PALETTE.pine, 0.6),
];

const cypress = (x: number, z: number, size: number): THREE.BufferGeometry[] => [
  box([0.4 * size, 1 * size, 0.4 * size], [x, 0.5 * size, z], PALETTE.trunk),
  blob(x, 3.2 * size, z, 1 * size, PALETTE.pineDark, 2.7),
];

const farmhouse = (x: number, z: number): THREE.BufferGeometry[] => [
  softBox([8, 4.4, 6], [x, 2, z], 0xfff1d6, 0.3),
  paint(
    new THREE.CylinderGeometry(0.1, 6.6, 2.6, 4).rotateY(Math.PI / 4).translate(x, 5.3, z),
    0xf0804f,
  ),
  box([1.3, 2.2, 0.1], [x, 1.1, z + 3.02], 0x2f9be0),
  box([1.1, 1.1, 0.1], [x - 2.4, 2.4, z + 3.02], 0x2f9be0),
  box([1.1, 1.1, 0.1], [x + 2.4, 2.4, z + 3.02], 0x2f9be0),
];

const createTile = (): THREE.BufferGeometry => {
  const random = createRandom(7);
  const parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 44; i++) {
    const x = random() < 0.55 ? RAIL_X + between(random, 6, COAST - 9) : BARRIER_X * 2 - 12 - between(random, 6, 58);
    const tree = random() < 0.75 ? pine : cypress;
    parts.push(...tree(x, -random() * TILE, between(random, 0.9, 1.6)));
  }
  for (let i = 0; i < 46; i++) {
    const x = random() < 0.6 ? RAIL_X + between(random, 1.8, 30) : BARRIER_X * 2 - 11 - random() * 30;
    const size = between(random, 0.5, 1.2);
    parts.push(blob(x, size * 0.3, -random() * TILE, size, random() < 0.6 ? 0x93b858 : 0xe9d27a, 0.7));
  }
  parts.push(...farmhouse(RAIL_X + 22, -70), ...farmhouse(BARRIER_X * 2 - 34, -180));
  return merge(parts);
};

/** Plain white, because shading makes them look like rain. */
const createClouds = (): THREE.Mesh => {
  const parts: THREE.BufferGeometry[] = [];
  for (const [x, y] of [[-150, 60], [-20, 54], [95, 48], [210, 62]]) {
    for (const [dx, size] of [[-13, 7], [0, 11], [14, 8]]) {
      parts.push(new THREE.SphereGeometry(size, 12, 8).scale(1, 0.6, 1).translate(x + dx, y, -600));
    }
  }
  return new THREE.Mesh(merge(parts), new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false }));
};

/** Hills inland and the sea on the other side. All too far away to move. */
const createHorizon = (): THREE.Mesh => {
  const random = createRandom(21);
  const parts: THREE.BufferGeometry[] = [];
  const coastX = RAIL_X + COAST;
  parts.push(
    box([2000, 0.02, 740], [coastX + 1000, 0.02, -310], PALETTE.sea),
    box([5, 0.04, 740], [coastX, 0.03, -310], PALETTE.sand),
    box([1.2, 0.04, 740], [coastX + 3, 0.04, -310], 0xffffff),
  );
  for (let i = 0; i < 9; i++) {
    const far = i % 2 === 0;
    const width = between(random, 60, 100);
    const height = between(random, 18, 28) * (far ? 1.4 : 0.8);
    const x = -350 + i * 44 + between(random, -12, 12);
    parts.push(
      paint(
        new THREE.SphereGeometry(1, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2)
          .scale(width * 0.8, height, 20)
          .translate(x, -4, far ? -455 : -425),
        far ? PALETTE.farHill : PALETTE.nearHill,
        true,
      ),
    );
  }
  for (const [x, z, size] of [[84, -330, 1], [118, -400, 1.3], [66, -420, 1.1]]) {
    const sail = new THREE.ConeGeometry(4 * size, 11 * size, 3).scale(1, 1, 0.2).translate(x, 7.5 * size, z);
    parts.push(paint(sail, 0xffffff), box([8 * size, 1.6 * size, 2], [x, 1 * size, z], PALETTE.car));
  }
  return new THREE.Mesh(merge(parts), new THREE.MeshLambertMaterial({ vertexColors: true, fog: false }));
};

const createRouteSign = (): THREE.Group => {
  const group = new THREE.Group();
  const x = RAIL_X + 2.6;
  const posts = new THREE.Mesh(
    merge([
      box([0.18, 3.6, 0.18], [x - 1.4, 1.8, 0], PALETTE.steel),
      box([0.18, 3.6, 0.18], [x + 1.4, 1.8, 0], PALETTE.steel),
      box([4.4, 2.7, 0.14], [x, 4.4, 0], PALETTE.steel),
    ]),
    paintedMaterial,
  );
  const face = new THREE.Mesh(
    new THREE.PlaneGeometry(4.3, 2.6),
    new THREE.MeshBasicMaterial({
      map: canvasTexture(512, 310, (context) => {
        context.fillStyle = '#ffffff';
        context.fillRect(0, 0, 512, 310);
        context.fillStyle = '#1467c4';
        context.beginPath();
        context.roundRect(12, 12, 488, 286, 26);
        context.fill();
        context.fillStyle = '#ffffff';
        fitText(context, 'AP-7', [40, 30, 432, 160]);
        context.fillStyle = '#1c8a4c';
        context.beginPath();
        context.roundRect(166, 200, 180, 76, 12);
        context.fill();
        context.fillStyle = '#ffffff';
        fitText(context, 'E-15', [176, 206, 160, 64]);
      }),
    }),
  );
  face.position.set(x, 4.4, 0.09);
  group.add(posts, face);
  return group;
};

/** A thin portal with the message board above the hard shoulder, so it never hides traffic. */
class Gantry {
  readonly group = new THREE.Group();
  private readonly context: CanvasRenderingContext2D | null;
  private readonly texture: THREE.CanvasTexture;
  private text = '';

  constructor() {
    const left = BARRIER_X;
    const right = RAIL_X + 9.4;
    const width = right - left;
    const middle = (left + right) / 2;
    const boardX = RAIL_X + 4.2;
    const frame = new THREE.Mesh(
      merge([
        box([0.4, 8.6, 0.4], [left, 4.3, 0], PALETTE.steel),
        box([0.4, 8.6, 0.4], [right, 4.3, 0], PALETTE.steel),
        box([width, 0.28, 0.3], [middle, 8.5, 0], PALETTE.steel),
        box([9.6, 3.6, 0.3], [boardX, 7.2, 0.1], PALETTE.dark),
      ]),
      paintedMaterial,
    );
    this.texture = canvasTexture(768, 280, () => {});
    this.context = (this.texture.image as HTMLCanvasElement).getContext('2d');
    const face = new THREE.Mesh(
      new THREE.PlaneGeometry(9.3, 3.3),
      new THREE.MeshBasicMaterial({ map: this.texture }),
    );
    face.position.set(boardX, 7.2, 0.27);
    this.group.add(frame, face);
  }

  setText(text: string): void {
    const { context } = this;
    if (text === this.text || !context) return;
    this.text = text;
    context.fillStyle = '#14161a';
    context.fillRect(0, 0, 768, 280);
    context.fillStyle = '#ffb52e';
    fitText(context, text.toUpperCase(), [24, 20, 720, 240], 3);
    this.texture.needsUpdate = true;
  }
}

export class Scenery {
  readonly group = new THREE.Group();
  private readonly tiles = new THREE.Group();
  private readonly routeSign = createRouteSign();
  private readonly gantry = new Gantry();

  constructor() {
    const geometry = createTile();
    for (let i = 0; i < TILES; i++) {
      const tile = new THREE.Mesh(geometry, paintedMaterial);
      tile.position.z = BEHIND - i * TILE;
      this.tiles.add(tile);
    }
    this.group.add(this.tiles, createHorizon(), createClouds(), this.routeSign, this.gantry.group);
  }

  update(distance: number, gantryText: (km: number) => string): void {
    this.tiles.position.z = distance % TILE;

    const signAhead = SIGN_SPACING - ((distance + SIGN_SPACING - 160) % SIGN_SPACING);
    this.routeSign.position.z = -(signAhead - 40);

    // Keep showing a gantry until it is behind the camera.
    const km = Math.max(1, Math.ceil((distance - 40) / GANTRY_SPACING));
    this.gantry.group.position.z = distance - km * GANTRY_SPACING;
    this.gantry.setText(gantryText(km));
  }
}
