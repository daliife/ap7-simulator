import * as THREE from 'three';

const COUNT = 36;

interface Puff {
  position: THREE.Vector3;
  velocity: THREE.Vector3;
  age: number;
  life: number;
  size: number;
}

/** Little round clouds: tyre dust on lane changes, and a big one for the crash. */
export class Puffs {
  readonly mesh = new THREE.InstancedMesh(
    new THREE.IcosahedronGeometry(1, 1),
    new THREE.MeshLambertMaterial({ color: 0xffffff, emissive: 0x777777 }),
    COUNT,
  );
  private readonly puffs: Puff[] = Array.from({ length: COUNT }, () => ({
    position: new THREE.Vector3(),
    velocity: new THREE.Vector3(),
    age: 1,
    life: 1,
    size: 0,
  }));
  private readonly matrix = new THREE.Matrix4();
  private next = 0;

  constructor() {
    this.mesh.frustumCulled = false;
  }

  dust(x: number): void {
    for (const side of [-0.7, 0.7]) {
      this.add([x + side, 0.3, 1.9], [(Math.random() - 0.5) * 2, 1.2, 0], 0.4, 0.38);
    }
  }

  crash(x: number): void {
    for (let i = 0; i < 16; i++) {
      const angle = (i / 16) * Math.PI * 2;
      const speed = 3 + Math.random() * 4;
      this.add(
        [x, 1, -1.8],
        [Math.cos(angle) * speed, 1.5 + Math.random() * 4, Math.sin(angle) * speed * 0.6],
        0.6 + Math.random() * 0.35,
        0.6 + Math.random() * 0.5,
      );
    }
  }

  /** `travelled` is how far the road moved since the previous frame. */
  update(delta: number, travelled: number): void {
    this.puffs.forEach((puff, i) => {
      puff.age += delta;
      puff.position.addScaledVector(puff.velocity, delta);
      puff.position.z += travelled;
      const t = Math.min(1, puff.age / puff.life);
      // Grows fast, then shrinks away.
      const scale = puff.size * Math.sin(Math.PI * Math.sqrt(t));
      this.matrix.makeScale(scale, scale, scale).setPosition(puff.position);
      this.mesh.setMatrixAt(i, this.matrix);
    });
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  private add(position: number[], velocity: number[], life: number, size: number): void {
    const puff = this.puffs[this.next];
    this.next = (this.next + 1) % COUNT;
    puff.position.fromArray(position);
    puff.velocity.fromArray(velocity);
    puff.age = 0;
    puff.life = life;
    puff.size = size;
  }
}
