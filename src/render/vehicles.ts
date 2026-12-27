import * as THREE from 'three';
import { TRUCK } from '../game/config';
import { vehicleIndicator, vehicleS, vehicleX, type Vehicle } from '../game/motion';
import { ATLAS, BRANDS, drawBrands } from './brands';
import { box, canvasTexture, merge, PALETTE, paint, paintedMaterial, softBox, wheel } from './shapes';

/** Colours of the other cars: easy to see on dark asphalt, and none close to the player's red. */
const CAR_COLORS = [0xfffaf0, 0x58b8f0, 0x7fdba0, 0xffd34d, 0xc9b6f2];

const NOMINAL_TRAILER = 10.5;
const CAB_LENGTH = 2.6;
const TRAILER_TOP = 3.8;
const BLINKS_PER_SECOND = 2.5;

/** Made for this length and then stretched, so the corners stay round. */
const SHADOW_LENGTH = 13;

const createShadow = (width: number, length: number): THREE.Mesh => {
  const radius = 0.7;
  const [w, l] = [width / 2, length / 2];
  const shape = new THREE.Shape()
    .moveTo(-w + radius, -l)
    .lineTo(w - radius, -l)
    .quadraticCurveTo(w, -l, w, -l + radius)
    .lineTo(w, l - radius)
    .quadraticCurveTo(w, l, w - radius, l)
    .lineTo(-w + radius, l)
    .quadraticCurveTo(-w, l, -w, l - radius)
    .lineTo(-w, -l + radius)
    .quadraticCurveTo(-w, -l, -w + radius, -l);
  const mesh = new THREE.Mesh(
    new THREE.ShapeGeometry(shape, 5).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: 0x1b1f3a, transparent: true, opacity: 0.3, depthWrite: false }),
  );
  mesh.position.y = 0.05;
  return mesh;
};

/** A chubby toy car with big wheels. The front points towards -z. */
const buildCar = (color: number, extras: THREE.BufferGeometry[] = []): THREE.BufferGeometry =>
  merge([
    softBox([1.84, 0.78, 3.95], [0, 0.82, 0], color, 0.32),
    softBox([1.56, 0.86, 2.2], [0, 1.4, 0.25], PALETTE.glass, 0.3),
    softBox([1.5, 0.26, 1.8], [0, 1.78, 0.28], color, 0.12),
    softBox([1.8, 0.26, 0.3], [0, 0.56, 1.88], PALETTE.paint, 0.12),
    softBox([1.8, 0.26, 0.3], [0, 0.56, -1.88], PALETTE.paint, 0.12),
    softBox([0.42, 0.28, 0.14], [-0.58, 0.92, 1.95], 0xa3170f, 0.06),
    softBox([0.42, 0.28, 0.14], [0.58, 0.92, 1.95], 0xa3170f, 0.06),
    softBox([0.42, 0.34, 0.14], [-0.56, 0.92, -1.95], 0xfff3c9, 0.06),
    softBox([0.42, 0.34, 0.14], [0.56, 0.92, -1.95], 0xfff3c9, 0.06),
    ...[-0.8, 0.8].flatMap((x) =>
      [-1.18, 1.18].flatMap((z) => [wheel(0.45, 0.34, x, z), hub(0.2, x * 1.225, 0.45, z)]),
    ),
    ...extras,
  ]);

const hub = (radius: number, x: number, y: number, z: number): THREE.BufferGeometry =>
  paint(
    new THREE.CylinderGeometry(radius, radius, 0.06, 10).rotateZ(Math.PI / 2).translate(x, y, z),
    PALETTE.steel,
  );

const beachBall = (x: number, y: number, z: number): THREE.BufferGeometry[] =>
  [0xffffff, 0x2f9be0, 0xffc82e, 0xffffff, 0x2f9be0, 0xffc82e].map((color, i) =>
    paint(
      new THREE.SphereGeometry(0.36, 3, 8, (i * Math.PI) / 3, Math.PI / 3).rotateX(0.5).translate(x, y, z),
      color,
      true,
    ),
  );

/** The player's car: the only red one, packed for the beach. This was meant to be a holiday. */
export const createCar = (): THREE.Group => {
  const car = new THREE.Group();
  const luggage = [
    softBox([1.1, 0.34, 0.66], [0, 2.06, 0.72], 0x2f9be0, 0.1),
    box([0.14, 0.36, 0.68], [-0.28, 2.06, 0.72], 0xfffaf0),
    box([0.14, 0.36, 0.68], [0.28, 2.06, 0.72], 0xfffaf0),
    softBox([0.55, 0.3, 0.6], [-0.36, 2.04, 0], 0xffc82e, 0.1),
    ...beachBall(0.32, 2.22, 0),
  ];
  car.add(new THREE.Mesh(buildCar(PALETTE.car, luggage), paintedMaterial));
  return car;
};

export const createCarShadow = (): THREE.Mesh => createShadow(2.1, 4.3);

interface Model {
  root: THREE.Group;
  left: THREE.Group;
  right: THREE.Group;
}

interface CarModel extends Model {
  body: THREE.Mesh;
}

interface TruckModel extends Model {
  cab: THREE.Mesh;
  trailer: THREE.Mesh;
  decal: THREE.Mesh;
  shadow: THREE.Mesh;
}

/** Reuses pools of trucks and cars, so hardly any objects are created while driving. */
export class Fleet {
  readonly group = new THREE.Group();
  private readonly trucks: TruckModel[] = [];
  private readonly cars: CarModel[] = [];
  private readonly carBodies = CAR_COLORS.map((color) => buildCar(color));
  private readonly cabs = BRANDS.map((brand) => buildCab(brand.cab));
  private readonly trailers = BRANDS.map((brand) => buildTrailer(brand.trailer));
  private readonly decals = BRANDS.map((_, i) => buildDecal(i));
  private readonly decalMaterial = new THREE.MeshLambertMaterial({
    map: canvasTexture(ATLAS.width, ATLAS.row * BRANDS.length, drawBrands),
    transparent: true,
    depthWrite: false,
  });
  private readonly lampGeometry = new THREE.BoxGeometry(0.75, 0.8, 0.3);
  private readonly lampMaterial = new THREE.MeshBasicMaterial({ color: PALETTE.indicator, fog: false });
  private readonly glowGeometry = new THREE.PlaneGeometry(5.4, 5.4);
  private readonly glowMaterial = new THREE.MeshBasicMaterial({
    map: canvasTexture(64, 64, (context) => {
      const gradient = context.createRadialGradient(32, 32, 0, 32, 32, 32);
      gradient.addColorStop(0, 'rgba(255, 236, 170, 1)');
      gradient.addColorStop(0.16, 'rgba(255, 150, 0, 1)');
      gradient.addColorStop(0.42, 'rgba(255, 106, 0, 0.75)');
      gradient.addColorStop(1, 'rgba(255, 90, 0, 0)');
      context.fillStyle = gradient;
      context.fillRect(0, 0, 64, 64);
    }),
    transparent: true,
    depthWrite: false,
    fog: false,
  });

  update(traffic: readonly Vehicle[], time: number, distance: number): void {
    let trucks = 0;
    let cars = 0;
    for (const vehicle of traffic) {
      let model: Model;
      if (vehicle.kind === 'truck') {
        const truck = (this.trucks[trucks++] ??= this.createTruck());
        this.shapeTruck(truck, vehicle);
        model = truck;
      } else {
        const car = (this.cars[cars++] ??= this.createCar());
        car.body.geometry = this.carBodies[vehicle.look % CAR_COLORS.length];
        model = car;
      }
      model.root.visible = true;
      const x = vehicleX(vehicle, time);
      model.root.position.set(x, 0, distance - vehicleS(vehicle, time));
      // Steer and lean into lane changes, and rock a little on the suspension.
      const sideways = (vehicleX(vehicle, time + 0.02) - x) / 0.02;
      model.root.rotation.y = -sideways * 0.008;
      model.root.rotation.z = sideways * 0.008 + Math.sin(time * 7 + vehicle.id * 2.4) * 0.006;

      const indicator = vehicleIndicator(vehicle, time);
      const start = vehicle.change?.blinkAt ?? 0;
      const lit = indicator !== 0 && ((time - start) * BLINKS_PER_SECOND) % 1 < 0.6;
      model.left.visible = lit && indicator < 0;
      model.right.visible = lit && indicator > 0;
      model.left.position.z = model.right.position.z = vehicle.length / 2;
    }
    for (let i = trucks; i < this.trucks.length; i++) this.trucks[i].root.visible = false;
    for (let i = cars; i < this.cars.length; i++) this.cars[i].root.visible = false;
  }

  private shapeTruck(model: TruckModel, { look, length }: Vehicle): void {
    const brand = look % BRANDS.length;
    const trailerLength = length - CAB_LENGTH - 0.5;
    const scale = trailerLength / NOMINAL_TRAILER;
    model.cab.geometry = this.cabs[brand];
    model.cab.position.z = -length / 2 + CAB_LENGTH / 2;
    model.trailer.geometry = this.trailers[brand];
    model.trailer.scale.z = scale;
    model.trailer.position.z = length / 2 - trailerLength / 2;
    model.decal.geometry = this.decals[brand];
    model.decal.scale.z = scale;
    model.decal.position.z = model.trailer.position.z;
    model.shadow.scale.z = length / SHADOW_LENGTH;
  }

  private createTruck(): TruckModel {
    const cab = new THREE.Mesh(this.cabs[0], paintedMaterial);
    const trailer = new THREE.Mesh(this.trailers[0], paintedMaterial);
    const decal = new THREE.Mesh(this.decals[0], this.decalMaterial);
    const shadow = createShadow(TRUCK.width + 0.7, SHADOW_LENGTH + 0.6);
    shadow.position.x = 0.2;
    const left = this.createIndicator(-1.1, 1.2);
    const right = this.createIndicator(1.1, 1.2);
    const root = new THREE.Group();
    root.add(shadow, cab, trailer, decal, left, right);
    this.group.add(root);
    return { root, cab, trailer, decal, shadow, left, right };
  }

  private createCar(): CarModel {
    const body = new THREE.Mesh(this.carBodies[0], paintedMaterial);
    const shadow = createCarShadow();
    shadow.position.x = 0.12;
    const left = this.createIndicator(-0.8, 0.9, 0.6);
    const right = this.createIndicator(0.8, 0.9, 0.6);
    const root = new THREE.Group();
    root.add(shadow, body, left, right);
    this.group.add(root);
    return { root, body, left, right };
  }

  private createIndicator(x: number, y: number, size = 1): THREE.Group {
    const lamp = new THREE.Mesh(this.lampGeometry, this.lampMaterial);
    lamp.position.set(x, y, 0.1);
    lamp.scale.setScalar(size);
    const glow = new THREE.Mesh(this.glowGeometry, this.glowMaterial);
    glow.position.set(x * 1.1, y, 0.4);
    glow.scale.setScalar(size);
    const group = new THREE.Group();
    group.add(lamp, glow);
    group.visible = false;
    return group;
  }
}

const buildCab = (color: number): THREE.BufferGeometry =>
  merge([
    softBox([2.44, 2.3, CAB_LENGTH], [0, 1.75, 0], color, 0.3),
    softBox([2.2, 0.8, 1.7], [0, 3.05, 0.35], color, 0.3),
    softBox([2.1, 0.85, 0.2], [0, 2.2, -CAB_LENGTH / 2], PALETTE.glass, 0.09),
    softBox([2.5, 0.7, 0.9], [0, 2.2, -0.5], PALETTE.glass, 0.09),
    softBox([2.44, 0.45, 0.3], [0, 0.65, -CAB_LENGTH / 2], PALETTE.paint, 0.12),
    wheel(0.56, 0.4, -1.02, -0.3),
    wheel(0.56, 0.4, 1.02, -0.3),
  ]);

const buildTrailer = (color: number): THREE.BufferGeometry => {
  const rear = NOMINAL_TRAILER / 2;
  const shade = new THREE.Color(color).multiplyScalar(0.7).getHex();
  return merge([
    softBox([TRUCK.width, TRAILER_TOP - 1, NOMINAL_TRAILER], [0, (TRAILER_TOP + 1) / 2, 0], color, 0.26),
    // A darker skirt, chassis, bumper and big tail lights
    softBox([TRUCK.width + 0.06, 0.4, NOMINAL_TRAILER + 0.04], [0, 1.16, 0], shade, 0.12),
    box([1.6, 0.35, NOMINAL_TRAILER - 1], [0, 0.8, 0], PALETTE.dark),
    softBox([2.44, 0.46, 0.24], [0, 0.74, rear - 0.02], PALETTE.dark, 0.1),
    softBox([0.62, 0.3, 0.14], [-0.82, 0.76, rear + 0.1], PALETTE.tail, 0.06),
    softBox([0.62, 0.3, 0.14], [0.82, 0.76, rear + 0.1], PALETTE.tail, 0.06),
    box([0.5, 0.18, 0.06], [0, 0.76, rear + 0.12], PALETTE.paint),
    ...[-1, 1].flatMap((side) =>
      [rear - 1.1, rear - 2.4, rear - 3.7].map((z) => wheel(0.56, 0.4, side * 1.02, z)),
    ),
  ]);
};

/** Logo and name on the rear doors and the roof, cut from one shared texture. */
const buildDecal = (row: number): THREE.BufferGeometry => {
  const rows = BRANDS.length;
  /** Shows the part of the brand's row between two horizontal pixel positions. */
  const place = (geometry: THREE.PlaneGeometry, from: number, to: number) => {
    const uv = geometry.getAttribute('uv');
    for (let i = 0; i < uv.count; i++) {
      uv.setXY(i, (from + uv.getX(i) * (to - from)) / ATLAS.width, 1 - (row + 1 - uv.getY(i)) / rows);
    }
    return geometry;
  };
  const rear = NOMINAL_TRAILER / 2;
  const roofY = TRAILER_TOP + 0.03;
  const nameStart = ATLAS.rear + ATLAS.logo;
  return merge([
    place(new THREE.PlaneGeometry(2.15, 2.15), 0, ATLAS.rear).translate(0, 2.52, rear + 0.05),
    place(new THREE.PlaneGeometry(2.1, 2.1), ATLAS.rear, nameStart)
      .rotateX(-Math.PI / 2)
      .translate(0, roofY, rear - 1.5),
    place(new THREE.PlaneGeometry(7.4, 1.24), nameStart, ATLAS.width)
      .rotateZ(Math.PI / 2)
      .rotateX(-Math.PI / 2)
      .translate(0, roofY, rear - 6.5),
  ]);
};
