import * as THREE from "three";
import { approach, between, disposeTree, Engine3D, skyDome, starField } from "../three/base";
import { TowerWorld } from "./worlds";

const FULL = 4.4;
const MIN = 1.2;
const HEIGHT = 1.05;
const REACH = 7;
/** Lệch ít hơn chừng này thì coi như đặt chuẩn, không bị cắt. */
const PERFECT = 0.28;

interface Block {
  mesh: THREE.Mesh;
  x: number;
  z: number;
  w: number;
  d: number;
}

export type DropResult = "perfect" | "ok" | "miss";

/** Xây tháp: mỗi câu đúng được 1 khối trượt ngang, thả lệch thì phần thừa bị cắt rơi xuống. */
export class TowerEngine extends Engine3D {
  private stack: Block[] = [];
  private moving: (Block & { axis: "x" | "z"; dir: number }) | null = null;
  private debris: { mesh: THREE.Object3D; velocity: THREE.Vector3; spin: THREE.Vector3 }[] = [];
  private clouds: THREE.Group[] = [];
  /** Kích thước khối kế tiếp: trả lời đúng thì nở ra, sai thì co lại. */
  private size = { w: FULL, d: FULL };
  private height = 0;
  private finale = false;
  private turn = 0;

  constructor(
    container: HTMLElement,
    private world: TowerWorld,
    private speed: number,
    reducedMotion: boolean,
  ) {
    super(container, reducedMotion, { bloom: [world.night ? 0.3 : 0.12, 0.92] });
    // Máy quay nhìn chúc xuống: hạ vòm trời để vẫn thấy dải màu và sao
    const sky = new THREE.Group().add(skyDome(world.sky, world.horizon));
    if (world.night) sky.add(starField(900));
    sky.position.y = -280;
    this.scene.add(sky);
    const sun = new THREE.DirectionalLight("#fff", world.night ? 1.6 : 1.9);
    sun.position.set(6, 14, 9);
    this.scene.add(new THREE.HemisphereLight("#ffffff", world.horizon, world.night ? 1.1 : 1.6), sun);
    this.buildIsland();
    this.buildClouds();
    this.addToStack(0, 0, FULL, FULL);
    this.camera.position.set(11, 11, 13);
  }

  // ---------- Điều khiển ----------

  /** Đúng: thưởng khối to hơn. Sai: khối kế tiếp nhỏ lại. */
  grow(delta: number) {
    this.size.w = THREE.MathUtils.clamp(this.size.w + delta, MIN, FULL);
    this.size.d = THREE.MathUtils.clamp(this.size.d + delta, MIN, FULL);
  }

  slideIn() {
    const top = this.stack[this.stack.length - 1];
    const axis = this.stack.length % 2 ? "x" : "z";
    const { w, d } = this.size;
    const mesh = this.box(w, d, this.stack.length);
    const block = { mesh, w, d, axis, dir: 1, x: top.x, z: top.z } as const;
    this.moving = { ...block };
    this.moving[axis] = top[axis] - REACH;
    this.place(this.moving, this.stack.length);
    this.scene.add(mesh);
  }

  drop(): DropResult | null {
    const m = this.moving;
    if (!m) return null;
    this.moving = null;
    const top = this.stack[this.stack.length - 1];
    const side = m.axis === "x" ? "w" : "d";
    const offset = m[m.axis] - top[m.axis];
    const overlap = (m[side] + top[side]) / 2 - Math.abs(offset);
    if (overlap <= 0.15) {
      this.fling(m.mesh, m.axis, m.dir * 3);
      this.shake = 0.6;
      return "miss";
    }

    this.scene.remove(m.mesh);
    disposeTree(m.mesh);
    if (Math.abs(offset) <= PERFECT) {
      this.addToStack(top.x, top.z, m.w, m.d);
      this.ripple("#ffffff");
      return "perfect";
    }

    // Giữ phần chồng lên tầng dưới, phần thừa rơi xuống
    const lo = Math.max(m[m.axis] - m[side] / 2, top[m.axis] - top[side] / 2);
    const hi = Math.min(m[m.axis] + m[side] / 2, top[m.axis] + top[side] / 2);
    const kept = { x: m.x, z: m.z, w: m.w, d: m.d };
    kept[m.axis] = (lo + hi) / 2;
    kept[side] = hi - lo;
    const spare = m[side] - kept[side];
    if (spare > 0.05) {
      const piece = this.box(side === "w" ? spare : m.w, side === "d" ? spare : m.d, this.stack.length);
      const edge = offset > 0 ? hi + spare / 2 : lo - spare / 2;
      piece.position.set(m.x, this.levelY(this.stack.length), m.z);
      piece.position[m.axis] = edge;
      this.scene.add(piece);
      this.fling(piece, m.axis, Math.sign(offset) * 2.2);
    }
    this.addToStack(kept.x, kept.z, kept.w, kept.d);
    this.size.w = Math.max(MIN, Math.min(this.size.w, kept.w));
    this.size.d = Math.max(MIN, Math.min(this.size.d, kept.d));
    return "ok";
  }

  tremble() {
    this.shake = 1;
    this.burst(new THREE.Vector3(0, this.height, 0), ["#ef4444", "#fb923c"], 50, 7);
  }

  celebrate() {
    this.finale = true;
    for (let i = 0; i < 8; i++) {
      this.after(i * 0.22, () =>
        this.burst(
          new THREE.Vector3(between(-5, 5), this.height + between(1, 4), between(-5, 5)),
          ["#fde047", "#f472b6", "#38bdf8", "#4ade80"],
          70,
          9,
        ),
      );
    }
  }

  // ---------- Dựng cảnh ----------

  private buildIsland() {
    const grass = new THREE.MeshStandardMaterial({ color: this.world.island, flatShading: true });
    const rock = new THREE.MeshStandardMaterial({ color: "#8b6b52", flatShading: true });
    const top = new THREE.Mesh(new THREE.CylinderGeometry(6.4, 6, 1, 14), grass);
    top.position.y = -0.52;
    const base = new THREE.Mesh(new THREE.ConeGeometry(6, 8, 12).rotateX(Math.PI), rock);
    base.position.y = -5;
    this.scene.add(top, base);
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2 + 0.3;
      const bush = new THREE.Mesh(new THREE.IcosahedronGeometry(between(0.35, 0.7), 1), grass);
      bush.position.set(Math.cos(a) * 5.1, 0.2, Math.sin(a) * 5.1);
      this.scene.add(bush);
    }
  }

  private buildClouds() {
    const material = new THREE.MeshStandardMaterial({
      color: "#ffffff",
      transparent: true,
      opacity: this.world.night ? 0.35 : 0.9,
      roughness: 1,
    });
    for (let i = 0; i < 16; i++) {
      const cloud = new THREE.Group();
      for (let k = 0; k < 4; k++) {
        const puff = new THREE.Mesh(new THREE.SphereGeometry(between(0.9, 1.7), 16, 12), material);
        puff.position.set(k * 1.3 - 2, between(-0.2, 0.4), between(-0.4, 0.4));
        puff.scale.y = 0.62;
        cloud.add(puff);
      }
      const a = between(0, Math.PI * 2);
      const r = between(13, 30);
      cloud.position.set(Math.cos(a) * r, between(-6, 26), Math.sin(a) * r);
      this.clouds.push(cloud);
      this.scene.add(cloud);
    }
  }

  private levelY(level: number) {
    return level * HEIGHT + HEIGHT / 2;
  }

  private box(w: number, d: number, level: number) {
    const color = new THREE.Color().setHSL((((this.world.hue + level * this.world.hueStep) % 360) + 360) / 360 % 1, 0.78, 0.6);
    const geometry = new THREE.BoxGeometry(w, HEIGHT, d);
    const mesh = new THREE.Mesh(
      geometry,
      new THREE.MeshStandardMaterial({
        color,
        roughness: 0.35,
        emissive: color,
        emissiveIntensity: this.world.night ? 0.16 : 0.04,
      }),
    );
    mesh.add(
      new THREE.LineSegments(
        new THREE.EdgesGeometry(geometry),
        new THREE.LineBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.65 }),
      ),
    );
    return mesh;
  }

  private place(block: Block, level: number) {
    block.mesh.position.set(block.x, this.levelY(level), block.z);
  }

  private addToStack(x: number, z: number, w: number, d: number) {
    const block = { mesh: this.box(w, d, this.stack.length), x, z, w, d };
    this.place(block, this.stack.length);
    this.scene.add(block.mesh);
    this.stack.push(block);
    if (this.stack.length > 1) {
      this.burst(new THREE.Vector3(x, this.levelY(this.stack.length - 1) - HEIGHT / 2, z), ["#ffffff", "#fde68a"], 24, 5);
    }
  }

  private ripple(color: string) {
    const top = this.stack[this.stack.length - 1];
    for (let i = 0; i < 40; i++) {
      const a = (i / 40) * Math.PI * 2;
      this.emit(
        new THREE.Vector3(top.x + (Math.cos(a) * top.w) / 2, top.mesh.position.y, top.z + (Math.sin(a) * top.d) / 2),
        new THREE.Vector3(Math.cos(a) * 7, 0.5, Math.sin(a) * 7),
        i % 2 ? color : "#fde047",
        0.8,
      );
    }
  }

  private fling(mesh: THREE.Object3D, axis: "x" | "z", push: number) {
    const velocity = new THREE.Vector3(0, 0.5, 0);
    velocity[axis] = push;
    const spin = new THREE.Vector3();
    spin[axis === "x" ? "z" : "x"] = axis === "x" ? -push : push;
    this.debris.push({ mesh, velocity, spin });
  }

  // ---------- Vòng lặp ----------

  protected update(dt: number) {
    const m = this.moving;
    if (m) {
      const centre = this.stack[this.stack.length - 1][m.axis];
      m[m.axis] += m.dir * this.speed * dt;
      if (Math.abs(m[m.axis] - centre) > REACH) {
        m.dir = m[m.axis] > centre ? -1 : 1;
        m[m.axis] = centre + -m.dir * REACH;
      }
      this.place(m, this.stack.length);
    }

    for (const p of this.debris) {
      p.velocity.y -= 18 * dt;
      p.mesh.position.addScaledVector(p.velocity, dt);
      p.mesh.rotation.x += p.spin.x * dt;
      p.mesh.rotation.z += p.spin.z * dt;
      if (p.mesh.position.y > -30) continue;
      this.scene.remove(p.mesh);
      disposeTree(p.mesh);
    }
    this.debris = this.debris.filter((p) => p.mesh.position.y > -30);

    this.clouds.forEach((c, i) => {
      c.position.x += dt * (0.25 + (i % 4) * 0.12);
      if (c.position.x > 32) c.position.x = -32;
      if (c.position.y < this.height - 12) c.position.y += 34;
    });

    this.height = approach(this.height, this.stack.length * HEIGHT, 3, dt);
    this.updateParticles(dt);

    // Kết màn: máy quay lùi ra và xoay quanh cả toà tháp
    const portrait = this.camera.aspect < 1;
    if (this.finale && !this.reducedMotion) this.turn += dt * 0.5;
    const distance = this.finale ? 17 + this.height * 0.75 : 17;
    const angle = 0.72 + this.turn;
    const look = this.finale ? this.height * 0.5 : this.height;
    this.camera.position.set(
      approach(this.camera.position.x, Math.sin(angle) * distance, 4, dt) + this.jolt(0.2),
      approach(this.camera.position.y, look + distance * 0.52, 4, dt),
      approach(this.camera.position.z, Math.cos(angle) * distance, 4, dt) + this.jolt(0.2),
    );
    // Nhìn lên cao hơn đỉnh tháp để tháp nằm ở nửa dưới, chừa chỗ cho câu hỏi
    this.camera.lookAt(0, look + (this.finale ? 0 : portrait ? 3 : 2.2), 0);
    this.fitFov(40, 48);
  }
}
