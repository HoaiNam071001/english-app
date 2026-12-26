import * as THREE from "three";
import { approach, between, disposeTree, Engine3D, labelTexture, skyDome, starField } from "../three/base";
import { UfoWorld } from "./worlds";

const FAR = -25;
const NEAR = -12;

type UfoState = "in" | "hit" | "leave" | "attack";

interface Ufo {
  node: THREE.Group;
  body: THREE.Group;
  beam: THREE.Mesh;
  column: number;
  row: number;
  phase: number;
  state: UfoState;
  spin: number;
}

export interface UfoEvents {
  /** UFO đã áp sát mà chưa bị bắn. */
  onTimeout: () => void;
}

/** Săn UFO góc nhìn thứ nhất: mỗi đĩa bay treo 1 đáp án, tiến dần tới nông trại. */
export class UfoEngine extends Engine3D {
  private ufos: Ufo[] = [];
  private gun = new THREE.Group();
  private recoil = 0;
  private aimX = 0;
  private aimY = 0;
  private progress = 0;
  private running = false;
  private bolts: { mesh: THREE.Mesh; t: number }[] = [];
  private moon: THREE.Mesh;

  constructor(
    container: HTMLElement,
    private world: UfoWorld,
    private seconds: number,
    private sway: number,
    private events: UfoEvents,
    reducedMotion: boolean,
  ) {
    super(container, reducedMotion, { bloom: [0.4, 0.8] });
    this.scene.add(skyDome(world.sky, world.horizon), starField(800));
    this.scene.fog = new THREE.Fog(world.horizon, 50, 150);
    const key = new THREE.DirectionalLight("#dbeafe", 2.2);
    key.position.set(8, 14, 10);
    this.scene.add(new THREE.HemisphereLight("#c7d2fe", world.ground, 1.6), key);
    this.moon = new THREE.Mesh(
      new THREE.SphereGeometry(13, 32, 24),
      new THREE.MeshBasicMaterial({ color: "#fdf3d0", fog: false }),
    );
    this.moon.position.set(95, 92, -300);
    this.scene.add(this.moon);
    this.buildLand();
    this.buildGun();
    this.camera.position.set(0, 2.6, 0);
  }

  // ---------- Điều khiển ----------

  launch(labels: string[], colors: string[]) {
    this.clear();
    const portrait = this.camera.aspect < 1;
    const perRow = portrait ? 2 : labels.length;
    this.ufos = labels.map((text, i) => {
      const row = Math.floor(i / perRow);
      const inRow = Math.min(perRow, labels.length - row * perRow);
      return this.buildUfo(text, colors[i], (i % perRow) - (inRow - 1) / 2, row);
    });
    this.progress = 0;
    this.running = true;
  }

  aimAt(clientX: number, clientY: number) {
    const box = this.container.getBoundingClientRect();
    this.aimX = ((clientX - box.left) / box.width) * 2 - 1;
    this.aimY = 1 - ((clientY - box.top) / box.height) * 2;
  }

  /** Bắn vào điểm trên màn hình; trả về chỉ số UFO trúng đạn, -1 nếu trượt. */
  fireAt(clientX: number, clientY: number) {
    this.aimAt(clientX, clientY);
    const hit = this.running ? this.raycast(clientX, clientY, this.ufos.map((u) => u.node)) : null;
    const index = this.ufos.findIndex((u) => u.node === hit);
    if (index >= 0) return this.fire(index);
    const { origin, direction } = this.rayFrom(clientX, clientY).ray;
    this.laser(origin.clone().addScaledVector(direction, 45));
    return -1;
  }

  /** Bắn thẳng vào 1 UFO (phím số). */
  fire(index: number) {
    const ufo = this.ufos[index];
    if (!ufo || !this.running) return -1;
    const p = ufo.node.position.clone().project(this.camera);
    this.aimX = p.x;
    this.aimY = p.y;
    this.laser(ufo.node.position);
    return index;
  }

  /** Kết quả phát bắn: đáp án đúng nổ tung; sai thì UFO bị bắn nhầm phản công, UFO đúng ở lại phía xa. */
  resolve(shot: number | null, right: number) {
    this.running = false;
    this.ufos.forEach((u, i) => {
      if (i === right && shot === right) {
        u.state = "hit";
        this.burst(u.node.position, ["#fde047", "#fb923c", "#ffffff", "#4ade80"], 170, 14);
        u.node.visible = false;
      } else {
        u.state = i === (shot ?? right) ? "attack" : "leave";
        u.beam.visible = false;
      }
    });
    const attacker = this.ufos.find((u) => u.state === "attack");
    if (!attacker) return;
    this.after(0.25, () => {
      this.laser(this.camera.position.clone().add(new THREE.Vector3(0, -0.5, -1)), attacker.node.position, "#ef4444");
      this.shake = 1;
    });
    this.after(1.1, () => (attacker.state = "leave"));
  }

  celebrate() {
    for (let i = 0; i < 8; i++) {
      this.after(i * 0.22, () =>
        this.burst(
          new THREE.Vector3(between(-12, 12), between(4, 12), -22),
          ["#fde047", "#f472b6", "#22d3ee", "#a3e635"],
          70,
          10,
        ),
      );
    }
  }

  // ---------- Dựng cảnh ----------

  private buildLand() {
    const { ground, hill, id } = this.world;
    const land = new THREE.PlaneGeometry(260, 200, 60, 50).rotateX(-Math.PI / 2);
    const p = land.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const far = THREE.MathUtils.smoothstep(-p.getZ(i), -40, 60);
      const x = p.getX(i);
      p.setY(i, far * (Math.sin(x * 0.09) * 3.5 + Math.sin(x * 0.21 + p.getZ(i) * 0.1) * 2 + 3));
    }
    land.computeVertexNormals();
    const mesh = new THREE.Mesh(land, new THREE.MeshStandardMaterial({ color: ground, roughness: 1, flatShading: true }));
    mesh.position.z = -50;
    this.scene.add(mesh);

    const trunk = new THREE.MeshStandardMaterial({ color: "#6b4226" });
    const leaf = new THREE.MeshStandardMaterial({ color: hill, flatShading: true });
    for (let i = 0; i < 46; i++) {
      const x = between(-48, 48);
      const z = between(-62, -27);
      const s = between(0.8, 1.7);
      const tree = new THREE.Group();
      if (id === "desert" || id === "mars") {
        const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(1.2), leaf);
        rock.scale.set(1, between(0.7, 2.4), 1);
        tree.add(rock);
      } else {
        const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.26, 1.4, 7), trunk);
        stem.position.y = 0.7;
        tree.add(stem);
        for (let k = 0; k < 3; k++) {
          const cone = new THREE.Mesh(new THREE.ConeGeometry(1.35 - k * 0.32, 1.5, 7), leaf);
          cone.position.y = 1.8 + k * 0.85;
          tree.add(cone);
        }
      }
      tree.scale.setScalar(s);
      tree.position.set(x, 0, z);
      this.scene.add(tree);
    }

    // Chuồng trại sáng đèn bên trái
    const barn = new THREE.Group();
    const red = new THREE.MeshStandardMaterial({ color: "#b91c1c", roughness: 0.8 });
    const walls = new THREE.Mesh(new THREE.BoxGeometry(5, 3.4, 4), red);
    walls.position.y = 1.7;
    const roof = new THREE.Mesh(
      new THREE.CylinderGeometry(3, 3, 4.4, 3, 1).rotateX(Math.PI / 2).rotateZ(Math.PI),
      new THREE.MeshStandardMaterial({ color: "#7f1d1d", flatShading: true }),
    );
    roof.position.y = 4.4;
    roof.scale.set(1.12, 0.62, 1);
    const door = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 2.2), new THREE.MeshBasicMaterial({ color: "#fde68a" }));
    door.position.set(0, 1.1, 2.02);
    barn.add(walls, roof, door);
    barn.position.set(-17, 0, -29);
    barn.rotation.y = 0.5;
    this.scene.add(barn);
  }

  private buildGun() {
    const dark = new THREE.MeshStandardMaterial({ color: "#475569", metalness: 0.5, roughness: 0.35 });
    const steel = new THREE.MeshStandardMaterial({ color: "#cbd5e1", metalness: 0.4, roughness: 0.3 });
    const glow = new THREE.MeshBasicMaterial({ color: "#22d3ee" });
    const add = (g: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number) => {
      const mesh = new THREE.Mesh(g, m);
      mesh.position.set(x, y, z);
      this.gun.add(mesh);
    };
    // Súng 2 nòng nhìn từ phía sau: thân thép, vạch sáng và 2 đầu nòng phát quang
    add(new THREE.CapsuleGeometry(0.2, 0.55, 6, 18).rotateX(Math.PI / 2).scale(1.35, 0.8, 1), dark, 0, 0, 0.05);
    add(new THREE.BoxGeometry(0.06, 0.03, 0.6), glow, 0, 0.165, 0);
    for (const side of [-1, 1]) {
      add(new THREE.CylinderGeometry(0.055, 0.08, 1.25, 14).rotateX(Math.PI / 2), steel, side * 0.15, 0.02, -0.75);
      add(new THREE.TorusGeometry(0.07, 0.018, 8, 20), glow, side * 0.15, 0.02, -1.38);
      add(new THREE.BoxGeometry(0.05, 0.16, 0.4), steel, side * 0.29, 0.04, 0.1);
    }
    this.gun.position.set(0, 1.95, -2.3);
    this.scene.add(this.gun);
  }

  private buildUfo(text: string, color: string, column: number, row: number): Ufo {
    const node = new THREE.Group();
    const body = new THREE.Group();
    const metal = new THREE.MeshStandardMaterial({ color: this.world.ufo, metalness: 0.45, roughness: 0.3, fog: false });
    const hull = new THREE.Mesh(
      new THREE.LatheGeometry(
        [[0, -0.55], [0.9, -0.5], [2.05, 0], [1.2, 0.35], [0, 0.45]].map(([x, y]) => new THREE.Vector2(x, y)),
        40,
      ),
      metal,
    );
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(0.95, 28, 16, 0, Math.PI * 2, 0, Math.PI / 2),
      new THREE.MeshStandardMaterial({
        color: "#a5f3fc",
        transparent: true,
        opacity: 0.38,
        roughness: 0.05,
        fog: false,
      }),
    );
    dome.position.y = 0.32;
    const alien = new THREE.Mesh(
      new THREE.SphereGeometry(0.42, 20, 16),
      new THREE.MeshStandardMaterial({ color: "#84cc16", fog: false }),
    );
    alien.position.y = 0.68;
    const eye = new THREE.MeshBasicMaterial({ color: "#0f172a", fog: false });
    for (const side of [-1, 1]) {
      const e = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 10), eye);
      e.position.set(side * 0.17, 0.74, 0.35);
      e.scale.y = 1.35;
      node.add(e);
    }
    body.add(hull, dome);
    const bulb = new THREE.MeshBasicMaterial({ color, fog: false });
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      const light = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), bulb);
      light.position.set(Math.cos(a) * 1.75, -0.02, Math.sin(a) * 1.75);
      body.add(light);
    }
    const beam = new THREE.Mesh(
      new THREE.ConeGeometry(1.7, 5, 28, 1, true).translate(0, -2.9, 0),
      new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.16,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        fog: false,
      }),
    );
    const board = new THREE.Mesh(
      new THREE.PlaneGeometry(4.3, 1.26),
      new THREE.MeshBasicMaterial({ map: labelTexture(text, color), transparent: true, fog: false }),
    );
    board.position.set(0, -1.35, 0.6);
    node.add(body, alien, beam, board);
    this.scene.add(node);
    return { node, body, beam, column, row, phase: between(0, 6), state: "in", spin: between(1.4, 2.4) };
  }

  private laser(to: THREE.Vector3, from?: THREE.Vector3, color = "#67e8f9") {
    const muzzle = from ?? this.gun.localToWorld(new THREE.Vector3(0, 0, -1.5));
    const length = muzzle.distanceTo(to);
    const mesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.07, 0.07, length, 8).rotateX(Math.PI / 2),
      new THREE.MeshBasicMaterial({ color, transparent: true, fog: false }),
    );
    mesh.position.lerpVectors(muzzle, to, 0.5);
    mesh.lookAt(to);
    this.scene.add(mesh);
    this.bolts.push({ mesh, t: 1 });
    if (!from) this.recoil = 1;
    this.burst(to, [color, "#ffffff"], 14, 6);
  }

  private clear() {
    this.ufos.forEach((u) => {
      this.scene.remove(u.node);
      disposeTree(u.node);
    });
    this.ufos = [];
  }

  // ---------- Vòng lặp ----------

  protected update(dt: number) {
    if (this.running) {
      this.progress += dt / this.seconds;
      if (this.progress >= 1) {
        this.running = false;
        this.events.onTimeout();
      }
    }
    const portrait = this.camera.aspect < 1;
    const depth = THREE.MathUtils.lerp(FAR, NEAR, Math.min(1, this.progress));
    // Khoảng cách giữa các UFO vừa khung hình ở mọi độ sâu
    const halfWidth = Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2)) * this.camera.aspect * -depth;
    const gap = Math.max(4.6, portrait ? halfWidth * 0.9 : Math.min(7.5, halfWidth * 0.5));

    const sway = portrait ? this.sway * 0.45 : this.sway;
    for (const u of this.ufos) {
      const { position: p } = u.node;
      u.body.rotation.y += u.spin * dt;
      if (u.state === "leave") {
        p.y += dt * 16;
        p.z -= dt * 26;
        continue;
      }
      const t = this.time * 0.9 + u.phase;
      const x = u.column * gap + Math.sin(t) * sway * 0.55;
      const y = (portrait ? 4.4 : THREE.MathUtils.lerp(7.6, 5.2, Math.min(1, this.progress))) + u.row * 4.4 + Math.cos(t * 1.3) * sway * 0.35;
      if (!u.node.userData.placed) {
        p.set(x * 2.4, y + 14, FAR - 14);
        u.node.userData.placed = true;
      }
      p.set(approach(p.x, x, 2.6, dt), approach(p.y, y, 2.6, dt), approach(p.z, depth, 2.6, dt));
      u.node.rotation.z = Math.sin(t) * 0.1;
    }

    for (const b of this.bolts) {
      b.t -= dt * 5;
      (b.mesh.material as THREE.Material).opacity = Math.max(0, b.t);
      if (b.t > 0) continue;
      this.scene.remove(b.mesh);
      disposeTree(b.mesh);
    }
    this.bolts = this.bolts.filter((b) => b.t > 0);

    this.recoil = Math.max(0, this.recoil - dt * 5);
    this.gun.rotation.set(
      approach(this.gun.rotation.x, 0.15 + this.aimY * 0.4 + this.recoil * 0.12, 14, dt),
      approach(this.gun.rotation.y, -this.aimX * 0.6, 14, dt),
      0,
    );
    this.gun.position.z = -2.3 + this.recoil * 0.25;
    this.updateParticles(dt);
    this.camera.position.set(this.jolt(0.25), 2.6 + this.jolt(0.25), 0);
    this.camera.lookAt(0, portrait ? 7.4 : 6.6, -20);
    this.fitFov(44, 58);
  }
}
