import * as THREE from "three";
import { approach, between, canvasTexture, disposeTree, Engine3D, labelTexture, pick, skyDome, starField } from "../three/base";
import { PenaltyWorld } from "./worlds";

const GOAL_W = 11;
const GOAL_H = 4.2;
const BALL_R = 0.42;
const SPOT = new THREE.Vector3(0, BALL_R, 6.6);
const FLIGHT = 0.6;

/** Vị trí các bia đáp án trong khung thành theo số đáp án. */
const TARGETS: Record<number, [number, number][]> = {
  2: [[-3.6, 1.7], [3.6, 1.7]],
  3: [[-3.7, 1.5], [0, 3.3], [3.7, 1.5]],
  4: [[-3.7, 3.2], [3.7, 3.2], [-3.7, 1.05], [3.7, 1.05]],
};

interface Shot {
  t: number;
  target: THREE.Vector3;
  goal: boolean;
  power: boolean;
  onLand: () => void;
}

/** Sút phạt đền: chọn bia có đáp án, dừng thanh lực rồi sút; đúng thì vào lưới, sai thì thủ môn bắt. */
export class PenaltyEngine extends Engine3D {
  private ball: THREE.Mesh;
  private keeper = new THREE.Group();
  private arms: THREE.Mesh[] = [];
  private net: THREE.LineSegments;
  private crowd: THREE.InstancedMesh;
  private heads: THREE.InstancedMesh;
  private seats: THREE.Vector3[] = [];
  private boards: THREE.Group[] = [];
  private shot: Shot | null = null;
  private ballVelocity: THREE.Vector3 | null = null;
  private dive: THREE.Vector2 | null = null;
  private cheer = 0;
  private netPush = 0;
  private aimed = -1;

  constructor(
    container: HTMLElement,
    private world: PenaltyWorld,
    reducedMotion: boolean,
  ) {
    super(container, reducedMotion, { bloom: [world.night ? 0.35 : 0.12, 0.92] });
    this.scene.add(skyDome(world.sky, world.horizon));
    if (world.night) this.scene.add(starField(500));
    this.scene.fog = new THREE.Fog(world.horizon, 45, 140);
    const sun = new THREE.DirectionalLight("#fff", world.night ? 1.7 : 2.2);
    sun.position.set(-7, 14, 14);
    this.scene.add(new THREE.HemisphereLight("#ffffff", world.grass[1], world.night ? 1.3 : 1.7), sun);
    this.buildPitch();
    this.net = this.buildGoal();
    this.crowd = this.buildCrowd();
    this.heads = this.buildHeads();
    this.buildKeeper();
    this.ball = this.buildBall();
  }

  // ---------- Điều khiển ----------

  setTargets(labels: string[], colors: string[]) {
    this.clearTargets();
    this.resetShot();
    (TARGETS[labels.length] ?? TARGETS[4]).slice(0, labels.length).forEach(([x, y], i) => {
      const group = new THREE.Group();
      const board = new THREE.Mesh(
        new THREE.PlaneGeometry(3.3, 0.97),
        new THREE.MeshBasicMaterial({ map: labelTexture(labels[i], colors[i]), transparent: true, fog: false }),
      );
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(0.62, 0.07, 10, 40),
        new THREE.MeshBasicMaterial({ color: "#fde047", fog: false, depthTest: false, transparent: true }),
      );
      ring.name = "ring";
      ring.position.z = 0.05;
      ring.visible = false;
      group.add(board, ring);
      group.position.set(x, y, 0.75);
      this.scene.add(group);
      this.boards.push(group);
    });
  }

  aim(index: number) {
    this.aimed = index;
    this.boards.forEach((b, i) => (b.getObjectByName("ring")!.visible = i === index));
  }

  /** Bia nằm dưới điểm bấm, -1 nếu không trúng bia nào. */
  targetAt(clientX: number, clientY: number) {
    const hit = this.raycast(clientX, clientY, this.boards);
    return hit ? this.boards.indexOf(hit as THREE.Group) : -1;
  }

  /** Sút vào bia đang ngắm; `goal` = đáp án đúng, `power` = dừng thanh lực trúng vùng xanh. */
  shoot(goal: boolean, power: boolean, onLand: () => void) {
    const board = this.boards[this.aimed];
    if (!board || this.shot) return;
    const target = board.position.clone().setZ(goal ? -1.1 : 0.55);
    this.shot = { t: 0, target, goal, power, onLand };
    if (goal) {
      // Thủ môn đổ người sang một bia ở phía khác
      const others = this.boards.filter((b) => Math.abs(b.position.x - board.position.x) > 1);
      const other = others.length ? pick(others).position : new THREE.Vector3(-target.x || 3, 1.2, 0);
      this.dive = new THREE.Vector2(other.x * 0.8, Math.min(other.y, 2.2));
    } else {
      this.dive = new THREE.Vector2(target.x, target.y);
    }
    this.boards.forEach((b) => (b.visible = b === board));
  }

  clearTargets() {
    this.boards.forEach((b) => {
      this.scene.remove(b);
      disposeTree(b);
    });
    this.boards = [];
    this.aimed = -1;
  }

  celebrate() {
    this.cheer = 6;
    for (let i = 0; i < 7; i++) {
      this.after(i * 0.28, () =>
        this.burst(
          new THREE.Vector3(between(-8, 8), between(5, 9), between(-6, -1)),
          ["#fde047", "#f472b6", "#38bdf8", "#4ade80"],
          60,
          9,
        ),
      );
    }
  }

  private resetShot() {
    this.shot = null;
    this.dive = null;
    this.ballVelocity = null;
    this.ball.position.copy(SPOT);
    this.ball.scale.setScalar(1);
  }

  // ---------- Dựng sân ----------

  private buildPitch() {
    const { grass, id } = this.world;
    const texture = canvasTexture(1024, 1024, (c) => {
      for (let i = 0; i < 12; i++) {
        c.fillStyle = grass[i % 2];
        c.fillRect(0, (i * 1024) / 12, 1024, 1024 / 12 + 1);
      }
      for (let i = 0; i < 5000; i++) {
        c.fillStyle = i % 2 ? "rgba(255,255,255,.05)" : "rgba(0,0,0,.05)";
        c.fillRect(Math.random() * 1024, Math.random() * 1024, 2, 5);
      }
    });
    const pitch = new THREE.Mesh(
      new THREE.PlaneGeometry(90, 60).rotateX(-Math.PI / 2),
      new THREE.MeshStandardMaterial({ map: texture, roughness: 1 }),
    );
    pitch.position.z = 8;
    this.scene.add(pitch);

    const paint = new THREE.MeshBasicMaterial({ color: id === "snow" ? "#2563eb" : "#ffffff" });
    const line = (w: number, d: number, x: number, z: number) => {
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), paint);
      mesh.position.set(x, 0.015, z);
      this.scene.add(mesh);
    };
    line(60, 0.14, 0, 0);
    line(16, 0.14, 0, 4);
    line(0.14, 4, -8, 2);
    line(0.14, 4, 8, 2);
    line(34, 0.14, 0, 10.5);
    const spot = new THREE.Mesh(new THREE.CircleGeometry(0.22, 24).rotateX(-Math.PI / 2), paint);
    spot.position.set(0, 0.02, SPOT.z);
    this.scene.add(spot);

    // Bảng quảng cáo nhiều màu sau khung thành
    this.world.crowd.forEach((color, i) => {
      for (const k of [i, i + 4]) {
        const board = new THREE.Mesh(
          new THREE.BoxGeometry(5.6, 1.1, 0.2),
          new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: this.world.night ? 0.5 : 0.1 }),
        );
        board.position.set(-20.3 + k * 5.8, 0.55, -5.2);
        this.scene.add(board);
      }
    });

    // Cột đèn pha hai bên
    for (const side of [-1, 1]) {
      const pole = new THREE.Mesh(
        new THREE.CylinderGeometry(0.22, 0.32, 17, 10),
        new THREE.MeshStandardMaterial({ color: "#94a3b8" }),
      );
      pole.position.set(side * 19, 8.5, -9);
      const lamp = new THREE.Mesh(
        new THREE.BoxGeometry(4, 2.2, 0.4),
        new THREE.MeshBasicMaterial({ color: this.world.night ? "#ffffff" : "#e2e8f0" }),
      );
      lamp.position.set(side * 19, 17.5, -8.8);
      lamp.rotation.y = side * -0.35;
      this.scene.add(pole, lamp);
    }
  }

  private buildGoal() {
    const white = new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.3 });
    const post = (length: number, x: number, y: number, horizontal: boolean) => {
      const mesh = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, length, 16), white);
      if (horizontal) mesh.rotation.z = Math.PI / 2;
      mesh.position.set(x, y, 0);
      this.scene.add(mesh);
    };
    post(GOAL_H, -GOAL_W / 2, GOAL_H / 2, false);
    post(GOAL_H, GOAL_W / 2, GOAL_H / 2, false);
    post(GOAL_W + 0.26, 0, GOAL_H, true);

    // Lưới: mặt sau, nóc và hai bên
    const points: number[] = [];
    const depth = -2.2;
    const [w, h, step] = [GOAL_W / 2, GOAL_H, 0.42];
    const add = (...p: number[]) => points.push(...p);
    for (let x = -w; x <= w + 0.01; x += step) {
      add(x, 0, depth, x, h, depth);
      add(x, h, depth, x, h, 0);
    }
    for (let y = 0; y <= h + 0.01; y += step) {
      add(-w, y, depth, w, y, depth);
      add(-w, y, depth, -w, y, 0);
      add(w, y, depth, w, y, 0);
    }
    for (let z = depth; z <= 0; z += step) {
      add(-w, h, z, w, h, z);
      add(-w, 0, z, -w, h, z);
      add(w, 0, z, w, h, z);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(points, 3));
    const net = new THREE.LineSegments(
      geometry,
      new THREE.LineBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.55 }),
    );
    this.scene.add(net);
    return net;
  }

  private buildCrowd() {
    for (let row = 0; row < 9; row++) {
      for (let x = -25; x <= 25; x += 1.05) {
        if (Math.random() < 0.9) {
          this.seats.push(new THREE.Vector3(x + between(-0.15, 0.15), 1.9 + row * 0.95, -8.5 - row * 1.15));
        }
      }
      const step = new THREE.Mesh(
        new THREE.BoxGeometry(56, 0.95, 1.2),
        new THREE.MeshStandardMaterial({ color: row % 2 ? "#64748b" : "#475569" }),
      );
      step.position.set(0, 0.9 + row * 0.95, -8.5 - row * 1.15);
      this.scene.add(step);
    }
    const mesh = new THREE.InstancedMesh(
      new THREE.CapsuleGeometry(0.33, 0.45, 4, 10),
      new THREE.MeshStandardMaterial({ roughness: 0.8 }),
      this.seats.length,
    );
    const color = new THREE.Color();
    this.seats.forEach((_, i) => mesh.setColorAt(i, color.set(pick(this.world.crowd))));
    mesh.frustumCulled = false;
    this.scene.add(mesh);
    return mesh;
  }

  private buildHeads() {
    const mesh = new THREE.InstancedMesh(
      new THREE.SphereGeometry(0.27, 14, 10),
      new THREE.MeshStandardMaterial({ roughness: 0.8 }),
      this.seats.length,
    );
    const color = new THREE.Color();
    this.seats.forEach((_, i) => mesh.setColorAt(i, color.set(pick(["#f3c9a5", "#e0a87e", "#b9794f", "#7d4d31"]))));
    mesh.frustumCulled = false;
    this.scene.add(mesh);
    return mesh;
  }

  private buildKeeper() {
    const shirt = new THREE.MeshStandardMaterial({ color: this.world.keeper, roughness: 0.5 });
    const skin = new THREE.MeshStandardMaterial({ color: "#f3b98b", roughness: 0.7 });
    const dark = new THREE.MeshStandardMaterial({ color: "#1e293b", roughness: 0.7 });
    const glove = new THREE.MeshStandardMaterial({ color: "#fde047", roughness: 0.4 });
    const add = (g: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z = 0) => {
      const mesh = new THREE.Mesh(g, m);
      mesh.position.set(x, y, z);
      this.keeper.add(mesh);
      return mesh;
    };
    add(new THREE.CapsuleGeometry(0.38, 0.55, 6, 16), shirt, 0, 1.28).scale.set(1.15, 1, 0.8);
    add(new THREE.SphereGeometry(0.33, 24, 18), skin, 0, 2.12);
    add(new THREE.SphereGeometry(0.35, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2.1), dark, 0, 2.17, -0.02);
    for (const side of [-1, 1]) {
      add(new THREE.SphereGeometry(0.045, 10, 8), dark, side * 0.12, 2.12, 0.31);
      add(new THREE.CapsuleGeometry(0.16, 0.55, 4, 12), dark, side * 0.22, 0.5);
      const arm = add(new THREE.CapsuleGeometry(0.13, 0.6, 4, 12).translate(0, 0.4, 0), shirt, side * 0.5, 1.5);
      const hand = new THREE.Mesh(new THREE.SphereGeometry(0.22, 16, 12), glove);
      hand.position.y = 0.95;
      arm.add(hand);
      this.arms.push(arm);
    }
    this.keeper.position.z = 0.35;
    this.scene.add(this.keeper);
  }

  private buildBall() {
    const texture = canvasTexture(512, 256, (c) => {
      c.fillStyle = "#fff";
      c.fillRect(0, 0, 512, 256);
      c.fillStyle = "#111827";
      for (let row = 0; row < 3; row++) {
        for (let i = 0; i < 5; i++) {
          const x = i * 102 + (row % 2) * 51 + 26;
          const y = 50 + row * 78;
          c.beginPath();
          for (let k = 0; k < 5; k++) {
            const a = (k / 5) * Math.PI * 2 - Math.PI / 2;
            c.lineTo(x + Math.cos(a) * 24, y + Math.sin(a) * 20);
          }
          c.fill();
        }
      }
    });
    const ball = new THREE.Mesh(
      new THREE.SphereGeometry(BALL_R, 32, 24),
      new THREE.MeshStandardMaterial({ map: texture, roughness: 0.4 }),
    );
    ball.position.copy(SPOT);
    this.scene.add(ball);
    return ball;
  }

  // ---------- Vòng lặp ----------

  protected update(dt: number) {
    this.updateShot(dt);
    this.updateKeeper(dt);
    this.updateCrowd(dt);
    this.updateParticles(dt);

    this.netPush = Math.max(0, this.netPush - dt * 1.6);
    this.net.position.z = -Math.sin(this.netPush * Math.PI * 3) * 0.35 * this.netPush;
    const ring = this.boards[this.aimed]?.getObjectByName("ring");
    // Vòng ngắm hình bầu dục để không che chữ trên bia
    const pulse = 1 + Math.sin(this.time * 8) * 0.05;
    ring?.scale.set(3.35 * pulse, 1.45 * pulse, 1);

    const follow = this.shot ? this.shot.target.x * 0.12 * this.shot.t : 0;
    const portrait = this.camera.aspect < 1;
    this.camera.position.set(
      approach(this.camera.position.x, follow, 4, dt) + this.jolt(0.2),
      3.1 + this.jolt(0.2),
      portrait ? 21 : 17.8,
    );
    // Khung thành nằm dưới bảng câu hỏi, quả bóng nằm trên nút Sút
    this.camera.lookAt(follow, portrait ? 3.6 : 2.5, 0);
    this.fitFov(38, 45);
  }

  private updateShot(dt: number) {
    const { ball } = this;
    if (this.ballVelocity) {
      this.ballVelocity.y -= 14 * dt;
      ball.position.addScaledVector(this.ballVelocity, dt);
      if (ball.position.y < BALL_R) {
        ball.position.y = BALL_R;
        this.ballVelocity.multiplyScalar(0.55);
        this.ballVelocity.y = Math.abs(this.ballVelocity.y);
      }
      return;
    }
    const s = this.shot;
    if (!s) return;
    s.t = Math.min(1, s.t + dt / (s.power ? FLIGHT * 0.75 : FLIGHT));
    ball.position.lerpVectors(SPOT, s.target, s.t);
    ball.position.y += Math.sin(s.t * Math.PI) * 0.9;
    ball.position.x += Math.sin(s.t * Math.PI) * Math.sign(s.target.x || 1) * 0.7;
    ball.rotation.x -= dt * 18;
    const colors = s.power ? ["#fb923c", "#fde047", "#ef4444"] : ["#ffffff", "#bae6fd"];
    for (let i = 0; i < (s.power ? 5 : 2); i++) {
      this.emit(ball.position, new THREE.Vector3(between(-1, 1), between(-1, 1), between(1, 4)), pick(colors), 0.45);
    }
    if (s.t < 1) return;

    if (s.goal) {
      this.netPush = 1;
      this.cheer = 2.2;
      this.burst(ball.position, ["#fde047", "#4ade80", "#ffffff", "#38bdf8"], 130, 11);
      this.ballVelocity = new THREE.Vector3(0, 0, 0);
    } else {
      this.shake = 0.7;
      this.burst(ball.position, ["#ef4444", "#ffffff"], 50, 7);
      this.ballVelocity = new THREE.Vector3(between(-2, 2), 3, 7);
    }
    s.onLand();
  }

  private updateKeeper(dt: number) {
    const k = this.keeper;
    const diving = this.dive && this.shot && this.shot.t > 0.15;
    if (diving) {
      const { x, y } = this.dive!;
      k.position.x = approach(k.position.x, x * 0.72, 8, dt);
      k.position.y = approach(k.position.y, Math.max(0, y - 1.2), 8, dt);
      k.rotation.z = approach(k.rotation.z, -Math.sign(x) * Math.min(1.25, Math.abs(x) * 0.36), 9, dt);
    } else {
      k.position.x = approach(k.position.x, Math.sin(this.time * 1.7) * 0.9, 4, dt);
      k.position.y = approach(k.position.y, Math.abs(Math.sin(this.time * 5)) * 0.1, 10, dt);
      k.rotation.z = approach(k.rotation.z, 0, 6, dt);
    }
    this.arms.forEach((arm, i) => {
      const side = i ? 1 : -1;
      const target = diving ? side * -0.25 : side * (-1.35 + Math.sin(this.time * 5) * 0.2);
      arm.rotation.z = approach(arm.rotation.z, target, 9, dt);
    });
  }

  private updateCrowd(dt: number) {
    this.cheer = Math.max(0, this.cheer - dt);
    const m = new THREE.Matrix4();
    const power = 0.07 + Math.min(1, this.cheer) * 0.75;
    this.seats.forEach((s, i) => {
      const jump = Math.abs(Math.sin(this.time * (this.cheer ? 9 : 2.4) + i * 1.7)) * power;
      m.makeTranslation(s.x, s.y + jump, s.z);
      this.crowd.setMatrixAt(i, m);
      this.heads.setMatrixAt(i, m.makeTranslation(s.x, s.y + jump + 0.74, s.z));
    });
    this.crowd.instanceMatrix.needsUpdate = true;
    this.heads.instanceMatrix.needsUpdate = true;
  }
}
