import * as THREE from 'three';
import type { Vehicle } from '../game/motion';
import { Puffs } from './puffs';
import { Road } from './road';
import { Scenery } from './scenery';
import { PALETTE } from './shapes';
import { createCar, createCarShadow, Fleet } from './vehicles';

export interface View {
  time: number;
  /** Seconds since the previous frame. */
  delta: number;
  distance: number;
  playerX: number;
  traffic: readonly Vehicle[];
  /** Seconds since the crash, or null while driving. */
  crashAge: number | null;
  /** Tilts the camera down so that buttons do not cover the car. */
  showCar?: boolean;
}

const FIELD_OF_VIEW = 48;
/** Width of road, in metres, that has to fit on screen next to the car. */
const VISIBLE_WIDTH = 14.5;
const MIN_CAMERA_DISTANCE = 19;
const TILT = THREE.MathUtils.degToRad(21);
const MENU_TILT = THREE.MathUtils.degToRad(31);

export class Scene {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(FIELD_OF_VIEW, 1, 1, 700);
  private readonly cameraBase = new THREE.Vector3();
  private readonly road = new Road();
  private readonly scenery = new Scenery();
  private readonly fleet = new Fleet();
  private readonly car = createCar();
  private readonly carShadow = createCarShadow();
  private readonly puffs = new Puffs();
  private lastX = 0;
  private lastDistance = 0;
  private lastDust = 0;
  private hasCrashed = false;
  private lean = 0;
  private tilt = MENU_TILT;

  constructor(
    canvas: HTMLCanvasElement,
    private readonly gantryText: (km: number) => string,
    private readonly reducedMotion: () => boolean,
  ) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.scene.background = new THREE.Color(PALETTE.sky);
    this.scene.fog = new THREE.Fog(PALETTE.haze, 190, 335);

    const sun = new THREE.DirectionalLight(0xfff4e0, 2.2);
    sun.position.set(-30, 60, 35);
    this.scene.add(new THREE.HemisphereLight(0xffffff, 0xb9b7c9, 2.1), sun);
    this.scene.add(this.road.group, this.scenery.group, this.fleet.group, this.carShadow, this.car, this.puffs.mesh);

    this.resize();
    window.addEventListener('resize', () => this.resize());
  }

  render(view: View): void {
    const { time, distance, traffic } = view;
    this.road.update(distance);
    this.scenery.update(distance, this.gantryText);
    this.fleet.update(traffic, time, distance);
    this.placeCar(view);
    this.updatePuffs(view);
    this.placeCamera(view);
    this.renderer.render(this.scene, this.camera);
  }

  private placeCar({ playerX: x, time, delta, crashAge }: View): void {
    if (delta > 0 && crashAge === null) {
      const sideways = (x - this.lastX) / delta;
      this.lean += (sideways - this.lean) * Math.min(1, delta * 18);
    }
    this.lastX = x;
    // The engine makes the little car jiggle.
    const jiggle = crashAge === null && !this.reducedMotion() ? Math.sin(time * 34) * 0.018 : 0;
    this.car.position.set(x, jiggle, 0);
    this.car.rotation.set(0, -this.lean * 0.012, this.lean * 0.007);
    this.carShadow.position.x = x + 0.12;

    if (crashAge !== null) {
      // Bounce back off the truck and spin to a stop.
      const t = Math.min(1, crashAge / 0.8);
      const ease = 1 - (1 - t) ** 3;
      this.car.position.y = Math.sin(t * Math.PI) * 1.3;
      this.car.position.z = ease * 3.2;
      this.car.rotation.y += ease * 2.6;
      this.car.rotation.z += Math.sin(t * Math.PI) * 0.5;
    }
    this.carShadow.position.z = this.car.position.z;
    this.carShadow.rotation.y = this.car.rotation.y;
  }

  private updatePuffs({ time, playerX, distance, crashAge, delta }: View): void {
    const crashed = crashAge !== null;
    if (!this.reducedMotion()) {
      if (crashed && !this.hasCrashed) this.puffs.crash(playerX);
      const isDue = Math.abs(time - this.lastDust) > 0.04;
      if (!crashed && isDue && Math.abs(this.lean) > 8) {
        this.puffs.dust(playerX);
        this.lastDust = time;
      }
    }
    this.hasCrashed = crashed;
    // A new run starts again from zero.
    this.puffs.update(delta, Math.max(0, distance - this.lastDistance));
    this.lastDistance = distance;
  }

  private placeCamera({ playerX, crashAge, delta, showCar }: View): void {
    const target = showCar && this.camera.aspect < 1 ? MENU_TILT : TILT;
    this.tilt += (target - this.tilt) * Math.min(1, delta * 6);
    this.camera.rotation.x = -this.tilt;
    this.camera.position.copy(this.cameraBase);
    this.camera.position.x += playerX * 0.18;
    if (crashAge !== null && !this.reducedMotion()) {
      const strength = Math.max(0, 1 - crashAge / 0.5) * 0.7;
      this.camera.position.x += Math.sin(crashAge * 90) * strength;
      this.camera.position.y += Math.cos(crashAge * 75) * strength;
    }
  }

  /** Moves the camera back on narrow screens so that all three lanes always fit. */
  private resize(): void {
    const { innerWidth: width, innerHeight: height } = window;
    const aspect = width / height;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(width, height, false);

    const tangent = Math.tan(THREE.MathUtils.degToRad(FIELD_OF_VIEW / 2));
    const distance = Math.max(MIN_CAMERA_DISTANCE, VISIBLE_WIDTH / (2 * tangent * aspect));
    const elevation = THREE.MathUtils.degToRad(37);
    this.cameraBase.set(0, Math.sin(elevation) * distance, Math.cos(elevation) * distance);
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
  }
}
