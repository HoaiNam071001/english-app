import * as THREE from "three";
import { between, Engine3D, labelTexture, pick, skyDome, starField } from "../three/base";
import { PropShape, SpaceWorld } from "./worlds";

/** Màu 3 làn trái / giữa / phải, trùng với 3 ô đáp án trên HUD. */
export const LANE_COLORS = ["#0284c7", "#7c3aed", "#db2777"];

export interface SpaceEvents {
  /** Phi thuyền vừa bay qua hàng cổng, ở làn `lane`. */
  onGate: (lane: number) => void;
  onCrash: () => void;
  onPickup: (kind: "gem" | "heart") => void;
}

type TrackKind = "rock" | "gem" | "heart" | "gate";

interface TrackItem {
  kind: TrackKind;
  lane: number;
  node: THREE.Object3D;
  spin: THREE.Vector3;
  hit: boolean;
}

const LANE_WIDTH = 4.4;
const laneX = (lane: number) => (lane - 1) * LANE_WIDTH;
/** Từ lúc hiện câu hỏi tới lúc chạm cổng (giây). */
const LEAD_SECONDS = 8;
const DESPAWN_Z = 14;

const TERRAIN_VERTEX = /* glsl */ `
  uniform float uOffset;
  varying vec2 vGrid;
  varying float vDepth;
  varying float vHeight;
  void main() {
    vec3 p = position;
    vec2 g = vec2(p.x, p.z - uOffset);
    float side = smoothstep(9.0, 34.0, abs(p.x));
    float h = sin(g.x * 0.21) * cos(g.y * 0.13) + sin(g.x * 0.09 + g.y * 0.17) + 1.15;
    p.y += side * max(h, 0.0) * 5.0;
    vGrid = g;
    vHeight = side * h;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    vDepth = -mv.z;
    gl_Position = projectionMatrix * mv;
  }
`;

const TERRAIN_FRAGMENT = /* glsl */ `
  uniform vec3 uGround;
  uniform vec3 uLine;
  uniform vec3 uFog;
  varying vec2 vGrid;
  varying float vDepth;
  varying float vHeight;
  void main() {
    vec2 cell = vGrid / 2.2;
    vec2 width = fwidth(cell);
    vec2 d = abs(fract(cell - 0.5) - 0.5) / width;
    float line = 1.0 - min(min(d.x, d.y) / 1.4, 1.0);
    line *= 1.0 - smoothstep(0.25, 0.9, max(width.x, width.y));
    vec3 color = mix(uGround, uGround * 1.9 + uLine * 0.05, clamp(vHeight * 0.4, 0.0, 1.0));
    color = mix(color, uLine, line * 0.75);
    float fog = smoothstep(50.0, 185.0, vDepth);
    gl_FragColor = vec4(mix(color, uFog, fog), 1.0);
  }
`;

const SUN_FRAGMENT = /* glsl */ `
  uniform vec3 uTop;
  uniform vec3 uBottom;
  varying vec2 vUv;
  void main() {
    vec2 p = vUv * 2.0 - 1.0;
    float r = length(p);
    float disc = 1.0 - smoothstep(0.6, 0.61, r);
    float cut = p.y < 0.1 ? step(0.32 + p.y * 0.4, fract(p.y * 9.0)) : 1.0;
    float glow = pow(max(0.0, 1.0 - r), 2.2) * 0.55;
    vec3 color = mix(uBottom, uTop, smoothstep(-0.6, 0.6, p.y));
    gl_FragColor = vec4(color, max(disc * cut, glow));
  }
`;

/** Lá chắn: chỉ sáng ở rìa như bong bóng xà phòng. */
const SHIELD_VERTEX = /* glsl */ `
  varying float vRim;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vRim = 1.0 - abs(dot(normalize(normalMatrix * normal), normalize(-mv.xyz)));
    gl_Position = projectionMatrix * mv;
  }
`;

const SHIELD_FRAGMENT = /* glsl */ `
  varying float vRim;
  void main() {
    gl_FragColor = vec4(0.35, 0.8, 1.0, 0.04 + pow(vRim, 3.0) * 0.85);
  }
`;

const UV_VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const heartGeometry = () => {
  const s = new THREE.Shape();
  s.moveTo(0, 0.45);
  s.bezierCurveTo(0, 0.9, -0.95, 0.95, -0.95, 0.2);
  s.bezierCurveTo(-0.95, -0.35, -0.3, -0.65, 0, -1);
  s.bezierCurveTo(0.3, -0.65, 0.95, -0.35, 0.95, 0.2);
  s.bezierCurveTo(0.95, 0.95, 0, 0.9, 0, 0.45);
  return new THREE.ExtrudeGeometry(s, { depth: 0.35, bevelSize: 0.12, bevelThickness: 0.12 }).center();
};

const propGeometry = (shape: PropShape): THREE.BufferGeometry => {
  switch (shape) {
    case "tower":
      return new THREE.BoxGeometry(2.6, 1, 2.6).translate(0, 0.5, 0);
    case "candy":
      return new THREE.SphereGeometry(0.5, 20, 14).translate(0, 0.42, 0);
    case "crystal":
      return new THREE.ConeGeometry(1.2, 1, 5).translate(0, 0.5, 0);
    case "spike":
      return new THREE.ConeGeometry(2, 1, 7).translate(0, 0.5, 0);
    case "monolith":
      return new THREE.OctahedronGeometry(0.5).translate(0, 0.75, 0);
  }
};

export class SpaceEngine extends Engine3D {
  /** Bật khi người chơi đang thiếu mạng, để đường bay có thể thả tim. */
  needHeart = false;

  private ship = new THREE.Group();
  private flames: THREE.Mesh[] = [];
  private shield: THREE.Mesh;
  private lane = 1;
  private terrain: THREE.ShaderMaterial;
  private planet: THREE.Object3D;
  private stars: THREE.Points;
  private props: THREE.Mesh[] = [];
  private track: TrackItem[] = [];

  private geometries = {
    rock: new THREE.IcosahedronGeometry(1.45, 1),
    gem: new THREE.OctahedronGeometry(0.6),
    heart: heartGeometry(),
    ring: new THREE.TorusGeometry(1.95, 0.16, 12, 48),
    disc: new THREE.CircleGeometry(1.85, 40),
    label: new THREE.PlaneGeometry(4.1, 1.2),
  };
  private materials = {
    rock: new THREE.MeshStandardMaterial({ color: "#8b7a93", roughness: 0.9, flatShading: true }),
    gem: new THREE.MeshStandardMaterial({
      color: "#fde047",
      emissive: "#f59e0b",
      emissiveIntensity: 0.7,
      roughness: 0.2,
      flatShading: true,
    }),
    heart: new THREE.MeshStandardMaterial({ color: "#fb7185", emissive: "#e11d48", emissiveIntensity: 0.8 }),
  };

  private distance = 0;
  private speedScale = 0.2;
  private targetSpeedScale = 1;
  private slowUntil = 0;
  private invulnerableUntil = 0;
  private warping = false;

  constructor(
    container: HTMLElement,
    private world: SpaceWorld,
    private events: SpaceEvents,
    reducedMotion: boolean,
  ) {
    super(container, reducedMotion, { bloom: [0.36, 0.7] });
    // Địa hình núi lưới neon
    this.terrain = new THREE.ShaderMaterial({
      vertexShader: TERRAIN_VERTEX,
      fragmentShader: TERRAIN_FRAGMENT,
      uniforms: {
        uOffset: { value: 0 },
        uGround: { value: new THREE.Color(world.ground) },
        uLine: { value: new THREE.Color(world.line) },
        uFog: { value: new THREE.Color(world.horizon) },
      },
    });
    const ground = new THREE.PlaneGeometry(150, 230, 100, 150).rotateX(-Math.PI / 2).translate(0, -1.4, -95);
    this.scene.add(new THREE.Mesh(ground, this.terrain));
    this.scene.fog = new THREE.Fog(world.horizon, 60, 190);

    this.buildSky();
    this.planet = this.buildPlanet();
    this.stars = starField();
    this.scene.add(this.stars);
    this.buildLights();
    this.buildProps();
    this.shield = this.buildShip();
  }

  // ---------- Điều khiển từ React ----------

  move(direction: -1 | 1) {
    this.setLane(this.lane + direction);
  }

  setLane(lane: number) {
    if (!this.paused && !this.warping) this.lane = Math.max(0, Math.min(2, lane));
  }

  /** Thả hàng cổng mang đáp án ở xa, kèm thiên thạch và ngọc trên đường tới đó. */
  setGates(labels: string[]) {
    const { speed } = this.world;
    const gateZ = -speed * LEAD_SECONDS;
    labels.forEach((label, lane) => this.spawnGate(label, lane, gateZ));
    // Chừa khoảng trống trước cổng để kịp đọc và chọn làn
    for (let z = -speed * 1.9; z > gateZ + speed * 2.4; z -= speed * 0.95) this.spawnRow(z);
  }

  /** Nổ màu ở cổng vừa qua; trả lời sai thì thời gian chậm lại để kịp đọc đáp án. */
  resolveGate(correct: boolean) {
    const at = this.ship.position;
    if (correct) {
      this.burst(at, ["#4ade80", "#fde047", "#ffffff"], 110, 16);
      // Thưởng 1 dải ngọc sau cổng đúng
      const lane = Math.floor(Math.random() * 3);
      for (let i = 0; i < 4; i++) this.spawnPickup("gem", lane, -this.world.speed * 1.2 - i * 4);
    } else {
      this.burst(at, ["#ef4444", "#f97316"], 80, 13);
      this.shake = 1;
      this.slowUntil = this.time + 2.6;
    }
  }

  warp() {
    this.warping = true;
    this.lane = 1;
    if (!this.reducedMotion) this.targetSpeedScale = 4;
  }

  explode() {
    this.burst(this.ship.position, ["#ef4444", "#f97316", "#fde047"], 260, 22);
    this.ship.visible = false;
    this.warping = true;
    this.targetSpeedScale = 0.05;
  }

  override dispose() {
    this.track.forEach((item) => this.releaseItem(item));
    Object.values(this.geometries).forEach((g) => g.dispose());
    Object.values(this.materials).forEach((m) => m.dispose());
    super.dispose();
  }

  // ---------- Dựng cảnh ----------

  private buildSky() {
    const { sky, horizon, sun } = this.world;
    const dome = skyDome(sky, horizon);
    const disc = new THREE.Mesh(
      new THREE.PlaneGeometry(190, 190),
      new THREE.ShaderMaterial({
        vertexShader: UV_VERTEX,
        fragmentShader: SUN_FRAGMENT,
        transparent: true,
        depthWrite: false,
        uniforms: { uTop: { value: new THREE.Color(sun) }, uBottom: { value: new THREE.Color(horizon) } },
      }),
    );
    disc.position.set(0, 42, -420);
    this.scene.add(dome, disc);
  }

  private buildPlanet() {
    const group = new THREE.Group();
    const body = new THREE.Mesh(
      new THREE.SphereGeometry(26, 40, 28),
      new THREE.MeshStandardMaterial({ color: this.world.planet, roughness: 0.8, fog: false }),
    );
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(34, 50, 72),
      new THREE.MeshBasicMaterial({
        color: this.world.sun,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.45,
        fog: false,
      }),
    );
    ring.rotation.set(1.25, 0.35, 0);
    group.add(body, ring);
    group.position.set(125, 105, -330);
    this.scene.add(group);
    return group;
  }

  private buildLights() {
    const key = new THREE.DirectionalLight("#ffffff", 1.7);
    key.position.set(-8, 16, 12);
    const rim = new THREE.DirectionalLight(this.world.sun, 1.1);
    rim.position.set(4, 8, -20);
    this.scene.add(new THREE.HemisphereLight(this.world.horizon, this.world.ground, 1.8), key, rim);
  }

  private buildProps() {
    const geometry = propGeometry(this.world.props);
    const materials = this.world.propColors.map(
      (color) =>
        new THREE.MeshStandardMaterial({
          color,
          emissive: color,
          emissiveIntensity: 0.35,
          roughness: 0.4,
          flatShading: this.world.props !== "candy",
        }),
    );
    for (let i = 0; i < 44; i++) {
      const mesh = new THREE.Mesh(geometry, pick(materials));
      this.placeProp(mesh, between(-190, 5));
      this.props.push(mesh);
      this.scene.add(mesh);
    }
  }

  private placeProp(mesh: THREE.Mesh, z: number) {
    const side = Math.random() < 0.5 ? -1 : 1;
    mesh.position.set(side * between(10.5, 26), -1.6, z);
    mesh.rotation.y = between(0, Math.PI);
    const h = between(3, 11);
    if (this.world.props === "candy") mesh.scale.setScalar(between(2, 6));
    else if (this.world.props === "monolith") mesh.scale.set(2.4, h * 0.8, 2.4);
    else mesh.scale.set(1, h, 1);
  }

  /** Phi thuyền ghép từ các khối cơ bản; trả về lá chắn hiện lên khi vừa bị va. */
  private buildShip() {
    const hull = new THREE.MeshStandardMaterial({ color: "#f8fafc", metalness: 0.35, roughness: 0.3 });
    const accent = new THREE.MeshStandardMaterial({ color: "#f97316", metalness: 0.2, roughness: 0.35 });
    const glass = new THREE.MeshStandardMaterial({
      color: "#0ea5e9",
      emissive: "#0369a1",
      metalness: 0.6,
      roughness: 0.1,
    });
    const add = (geometry: THREE.BufferGeometry, material: THREE.Material, x: number, y: number, z: number) => {
      const mesh = new THREE.Mesh(geometry, material);
      mesh.position.set(x, y, z);
      this.ship.add(mesh);
      return mesh;
    };

    const body = add(new THREE.SphereGeometry(0.62, 28, 18), hull, 0, 0, 0.1);
    body.scale.set(1, 0.72, 2.3);
    const nose = add(new THREE.ConeGeometry(0.4, 1.3, 24), accent, 0, -0.02, -1.75);
    nose.rotation.x = -Math.PI / 2;
    nose.scale.set(1, 1, 0.75);
    add(new THREE.SphereGeometry(0.4, 24, 16), glass, 0, 0.32, -0.35).scale.set(0.85, 0.75, 1.5);

    const wing = new THREE.Shape();
    wing.moveTo(0, -0.7);
    wing.lineTo(1.75, 0.55);
    wing.lineTo(1.75, 1.0);
    wing.lineTo(0, 0.85);
    const wingGeometry = new THREE.ExtrudeGeometry(wing, { depth: 0.1, bevelEnabled: false }).rotateX(Math.PI / 2);
    for (const side of [-1, 1]) {
      const w = add(wingGeometry, hull, side * 0.4, 0.02, 0.35);
      w.scale.x = side;
      w.rotation.z = side * 0.12;
      (w.material as THREE.MeshStandardMaterial).side = THREE.DoubleSide;
      add(new THREE.BoxGeometry(0.12, 0.6, 1), accent, side * 2.1, 0.38, 1.1).rotation.z = side * -0.15;
      const pod = add(new THREE.CylinderGeometry(0.24, 0.3, 1.1, 18), accent, side * 0.68, -0.05, 1.15);
      pod.rotation.x = Math.PI / 2;
      const flame = add(
        new THREE.ConeGeometry(0.22, 1.7, 16).rotateX(Math.PI / 2).translate(0, 0, 0.85),
        new THREE.MeshBasicMaterial({
          color: "#67e8f9",
          transparent: true,
          opacity: 0.9,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
        side * 0.68,
        -0.05,
        1.65,
      );
      this.flames.push(flame);
    }

    const shield = add(
      new THREE.SphereGeometry(2.4, 40, 28),
      new THREE.ShaderMaterial({
        vertexShader: SHIELD_VERTEX,
        fragmentShader: SHIELD_FRAGMENT,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
      0,
      0,
      0,
    );
    shield.visible = false;
    this.ship.position.set(0, 0.7, 8);
    this.scene.add(this.ship);
    return shield;
  }

  // ---------- Vật thể trên đường bay ----------

  private addItem(kind: TrackKind, lane: number, node: THREE.Object3D, spin = new THREE.Vector3()) {
    this.track.push({ kind, lane, node, spin, hit: false });
    this.scene.add(node);
  }

  private spawnGate(label: string, lane: number, z: number) {
    const color = LANE_COLORS[lane];
    const group = new THREE.Group();
    const ring = new THREE.Mesh(
      this.geometries.ring,
      new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 1.5, fog: false }),
    );
    const disc = new THREE.Mesh(
      this.geometries.disc,
      new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.3,
        side: THREE.DoubleSide,
        depthWrite: false,
        fog: false,
      }),
    );
    const board = new THREE.Mesh(
      this.geometries.label,
      new THREE.MeshBasicMaterial({ map: labelTexture(label, color), transparent: true, fog: false }),
    );
    board.position.y = 2.95;
    group.add(ring, disc, board);
    group.position.set(laneX(lane), 1, z);
    this.addItem("gate", lane, group);
  }

  private spawnRow(z: number) {
    const lanes = [0, 1, 2].sort(() => Math.random() - 0.5);
    const rocks = Math.random() < this.world.doubleRows ? 2 : 1;
    lanes.slice(0, rocks).forEach((lane) => {
      const mesh = new THREE.Mesh(this.geometries.rock, this.materials.rock);
      mesh.scale.set(between(0.85, 1.1), between(0.8, 1.1), between(0.85, 1.1));
      mesh.position.set(laneX(lane), 0.7, z);
      this.addItem("rock", lane, mesh, new THREE.Vector3(between(-2, 2), between(-2, 2), 0));
    });
    const free = lanes[2];
    if (this.needHeart && Math.random() < 0.16) this.spawnPickup("heart", free, z);
    else if (Math.random() < 0.75) for (let i = 0; i < 3; i++) this.spawnPickup("gem", free, z + (i - 1) * 3);
  }

  private spawnPickup(kind: "gem" | "heart", lane: number, z: number) {
    const mesh = new THREE.Mesh<THREE.BufferGeometry, THREE.Material>(
      this.geometries[kind],
      this.materials[kind],
    );
    mesh.position.set(laneX(lane), 0.8, z);
    this.addItem(kind, lane, mesh, new THREE.Vector3(0, 3, 0));
  }

  private releaseItem(item: TrackItem) {
    this.scene.remove(item.node);
    if (item.kind !== "gate") return;
    item.node.children.forEach((child) => {
      const material = (child as THREE.Mesh).material as THREE.MeshBasicMaterial;
      material.map?.dispose();
      material.dispose();
    });
  }

  // ---------- Vòng lặp ----------

  protected update(dt: number) {
    const slow = this.time < this.slowUntil ? 0.35 : 1;
    this.speedScale += (this.targetSpeedScale * slow - this.speedScale) * Math.min(1, dt * 4);
    const step = this.world.speed * this.speedScale * dt;
    this.distance += step;
    // Chu kỳ dài để số không lớn dần làm giảm độ chính xác trong shader
    this.terrain.uniforms.uOffset.value = this.distance % 100000;

    this.updateShip(dt);
    this.updateTrack(dt, step);
    this.updateScenery(dt, step);
    this.updateParticles(dt, step * 0.35);
    this.updateCamera(dt);
  }

  private updateShip(dt: number) {
    const { position, rotation } = this.ship;
    const dx = laneX(this.lane) - position.x;
    position.x += dx * Math.min(1, dt * 9);
    position.z += (0 - position.z) * Math.min(1, dt * 2.5);
    position.y = 0.7 + Math.sin(this.time * 2.4) * 0.12;
    rotation.z += (THREE.MathUtils.clamp(-dx * 0.32, -0.75, 0.75) - rotation.z) * Math.min(1, dt * 10);
    rotation.y += (THREE.MathUtils.clamp(-dx * 0.1, -0.3, 0.3) - rotation.y) * Math.min(1, dt * 10);

    const invulnerable = this.time < this.invulnerableUntil;
    this.shield.visible = invulnerable;
    if (invulnerable) this.shield.scale.setScalar(1 + Math.sin(this.time * 14) * 0.05);

    const world = new THREE.Vector3();
    for (const flame of this.flames) {
      flame.scale.set(1, 1, (0.75 + Math.random() * 0.4) * Math.min(2.4, 0.5 + this.speedScale * 0.6));
      if (!this.ship.visible) continue;
      flame.getWorldPosition(world);
      const drift = new THREE.Vector3(between(-0.6, 0.6), between(-0.5, 0.5), between(6, 12));
      this.emit(world, drift, pick(["#22d3ee", "#38bdf8", "#f97316"]), 0.35);
    }
  }

  private updateTrack(dt: number, step: number) {
    let passedGate = false;
    for (const item of this.track) {
      const { node } = item;
      const before = node.position.z;
      node.position.z += step;
      node.rotation.x += item.spin.x * dt;
      node.rotation.y += item.spin.y * dt;
      if (item.hit || this.warping) continue;

      if (item.kind === "gate") {
        if (before < 0 && node.position.z >= 0) {
          item.hit = true;
          passedGate = true;
        }
        continue;
      }
      // Kiểm tra cả đoạn vừa đi trong khung hình này để không xuyên qua khi bay nhanh
      const near = node.position.z > -1.5 && before < 1.5;
      if (!near || Math.abs(node.position.x - this.ship.position.x) > 1.9) continue;
      if (item.kind === "rock") {
        if (this.time < this.invulnerableUntil) continue;
        this.invulnerableUntil = this.time + 1.6;
        this.shake = 1;
        this.burst(node.position, ["#f97316", "#a8a29e", "#ef4444"], 70, 12);
        this.events.onCrash();
      } else {
        this.burst(node.position, item.kind === "gem" ? ["#fde047", "#fff7cc"] : ["#fb7185", "#fff"], 14, 7);
        this.events.onPickup(item.kind);
      }
      item.hit = true;
      node.visible = false;
    }

    this.track = this.track.filter((item) => {
      if (item.node.position.z < DESPAWN_Z) return true;
      this.releaseItem(item);
      return false;
    });
    if (passedGate) this.events.onGate(Math.round(this.ship.position.x / LANE_WIDTH) + 1);
  }

  private updateScenery(dt: number, step: number) {
    for (const mesh of this.props) {
      mesh.position.z += step;
      if (this.world.props === "monolith") mesh.rotation.y += dt * 0.8;
      if (mesh.position.z > 12) this.placeProp(mesh, between(-200, -180));
    }
    this.planet.rotation.y += dt * 0.05;
    this.stars.rotation.z += dt * 0.004;
  }

  private updateCamera(dt: number) {
    const portrait = this.camera.aspect < 1;
    const follow = this.ship.position.x * (portrait ? 0.62 : 0.4);
    this.camera.position.set(
      follow + this.jolt(),
      (portrait ? 5.4 : 4.3) + this.jolt(),
      portrait ? 11.5 : 9.2,
    );
    this.camera.lookAt(follow * 0.8, 1.7, -14);
    const fov = (portrait ? 72 : 60) + Math.max(0, this.speedScale - 1) * 9;
    if (Math.abs(fov - this.camera.fov) > 0.05) {
      this.camera.fov += (fov - this.camera.fov) * Math.min(1, dt * 4);
      this.camera.updateProjectionMatrix();
    }
  }
}
