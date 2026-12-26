import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";

const PARTICLES = 700;

export const pick = <T,>(list: readonly T[]) => list[Math.floor(Math.random() * list.length)];
export const between = (min: number, max: number) => min + Math.random() * (max - min);
/** Tiến `value` về `target`, độ mượt không phụ thuộc số khung hình. */
export const approach = (value: number, target: number, rate: number, dt: number) =>
  value + (target - value) * Math.min(1, dt * rate);

const SKY_VERTEX = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vDir = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const SKY_FRAGMENT = /* glsl */ `
  uniform vec3 uSky;
  uniform vec3 uHorizon;
  varying vec3 vDir;
  void main() {
    float t = pow(clamp(vDir.y * 1.7 + 0.02, 0.0, 1.0), 0.55);
    gl_FragColor = vec4(mix(uHorizon, uSky, t), 1.0);
  }
`;

/** Vòm trời chuyển màu từ chân trời lên đỉnh. */
export const skyDome = (sky: string, horizon: string) =>
  new THREE.Mesh(
    new THREE.SphereGeometry(500, 32, 20),
    new THREE.ShaderMaterial({
      vertexShader: SKY_VERTEX,
      fragmentShader: SKY_FRAGMENT,
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: { uSky: { value: new THREE.Color(sky) }, uHorizon: { value: new THREE.Color(horizon) } },
    }),
  );

export const starField = (count = 900) => {
  const positions = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const dir = new THREE.Vector3(between(-1, 1), between(0.08, 1), between(-1, 0.3)).normalize();
    dir.multiplyScalar(450).toArray(positions, i * 3);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  return new THREE.Points(
    geometry,
    new THREE.PointsMaterial({
      color: "#fff",
      size: 2,
      sizeAttenuation: false,
      transparent: true,
      opacity: 0.85,
      fog: false,
      depthWrite: false,
    }),
  );
};

/** Texture vẽ bằng canvas 2D. */
export const canvasTexture = (w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) => {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  draw(canvas.getContext("2d")!);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
};

/** Bảng tên: vẽ chữ lên canvas rồi dán vào mặt phẳng 3D (tỉ lệ 1024 × 300). */
export const labelTexture = (text: string, color: string) =>
  canvasTexture(1024, 300, (c) => {
    c.fillStyle = color;
    c.beginPath();
    c.roundRect(8, 8, 1008, 284, 70);
    c.fill();
    c.lineWidth = 12;
    c.strokeStyle = "rgba(255,255,255,.85)";
    c.stroke();

    c.fillStyle = "#fff";
    c.textAlign = "center";
    c.textBaseline = "middle";
    const font = (px: number) => `800 ${px}px system-ui, sans-serif`;
    const words = text.split(" ");
    // Cụm dài thì tách 2 dòng cho chữ to, dễ đọc từ xa
    const half = Math.ceil(words.length / 2);
    const lines =
      text.length > 14 && words.length > 1
        ? [words.slice(0, half).join(" "), words.slice(half).join(" ")]
        : [text];
    let px = lines.length > 1 ? 120 : 170;
    c.font = font(px);
    while (px > 40 && lines.some((l) => c.measureText(l).width > 920)) c.font = font((px -= 6));
    lines.forEach((l, i) => c.fillText(l, 512, 156 + (i - (lines.length - 1) / 2) * px * 1.05));
  });

/** Giải phóng mọi geometry / material / texture trong 1 nhánh cảnh. */
export const disposeTree = (root: THREE.Object3D) =>
  root.traverse((o) => {
    if (!(o instanceof THREE.Mesh || o instanceof THREE.Points || o instanceof THREE.Line)) return;
    if (o instanceof THREE.InstancedMesh) o.dispose();
    o.geometry.dispose();
    (Array.isArray(o.material) ? o.material : [o.material]).forEach((m: THREE.Material) => {
      (m as THREE.MeshBasicMaterial).map?.dispose();
      m.dispose();
    });
  });

export interface Look {
  /** Hiệu ứng phát sáng: [cường độ, ngưỡng sáng]. */
  bloom: [strength: number, threshold: number];
}

/** Khung chung của các trò 3D: dựng renderer, vòng lặp, hẹn giờ theo giờ chơi, hạt sáng, rung máy quay. */
export abstract class Engine3D {
  protected renderer: THREE.WebGLRenderer;
  protected scene = new THREE.Scene();
  protected camera = new THREE.PerspectiveCamera(60, 1, 0.1, 700);
  protected time = 0;
  protected shake = 0;
  protected paused = false;

  private composer: EffectComposer;
  private bloom: UnrealBloomPass;
  private resizer: ResizeObserver;
  private raf = 0;
  private last = 0;
  private disposed = false;
  private timers: { at: number; run: () => void }[] = [];
  private frames = { count: 0, time: 0 };

  private positions = new Float32Array(PARTICLES * 3);
  private colors = new Float32Array(PARTICLES * 3);
  private particles = Array.from({ length: PARTICLES }, () => ({
    velocity: new THREE.Vector3(),
    color: new THREE.Color(),
    life: 0,
    max: 1,
  }));
  private cursor = 0;
  private particleGeometry = new THREE.BufferGeometry();

  constructor(
    protected container: HTMLElement,
    protected reducedMotion: boolean,
    look: Look,
  ) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.domElement.className = "absolute inset-0 size-full";
    this.renderer.domElement.setAttribute("aria-hidden", "true");
    container.appendChild(this.renderer.domElement);
    this.buildParticles();

    this.composer = new EffectComposer(
      this.renderer,
      // samples: khử răng cưa, vì vẽ qua bộ hiệu ứng thì antialias của renderer không còn tác dụng
      new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 }),
    );
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), look.bloom[0], 0.5, look.bloom[1]);
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());

    this.resizer = new ResizeObserver(() => this.resize());
    this.resizer.observe(container);
    this.resize();
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.loop);
  }

  protected abstract update(dt: number): void;

  setPaused(paused: boolean) {
    this.paused = paused;
    this.last = performance.now();
  }

  /** Gọi `run` sau `seconds` giây chơi (đứng yên khi tạm dừng). */
  after(seconds: number, run: () => void) {
    this.timers.push({ at: this.time + seconds, run });
  }

  dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.raf);
    this.resizer.disconnect();
    disposeTree(this.scene);
    this.bloom.dispose();
    this.composer.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    this.renderer.domElement.remove();
  }

  /** Độ lệch máy quay khi rung. */
  protected jolt(power = 0.45) {
    const j = this.reducedMotion ? 0 : this.shake * power;
    return between(-j, j);
  }

  /** Góc nhìn dọc để thấy trọn góc ngang `horizontal` độ, nhưng không hẹp hơn `min`. */
  protected fitFov(horizontal: number, min: number) {
    const half = THREE.MathUtils.degToRad(horizontal / 2);
    const needed = THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(half) / this.camera.aspect));
    const fov = Math.min(100, Math.max(min, needed));
    if (Math.abs(fov - this.camera.fov) < 0.01) return;
    this.camera.fov = fov;
    this.camera.updateProjectionMatrix();
  }

  /** Vật trong `objects` nằm dưới điểm bấm trên màn hình (trả về phần tử gốc của mảng). */
  protected raycast(clientX: number, clientY: number, objects: THREE.Object3D[]) {
    const caster = this.rayFrom(clientX, clientY);
    const hit = caster.intersectObjects(objects, true)[0];
    if (!hit) return null;
    let node: THREE.Object3D | null = hit.object;
    while (node && !objects.includes(node)) node = node.parent;
    return node;
  }

  protected rayFrom(clientX: number, clientY: number) {
    const box = this.container.getBoundingClientRect();
    const caster = new THREE.Raycaster();
    caster.setFromCamera(
      new THREE.Vector2(((clientX - box.left) / box.width) * 2 - 1, 1 - ((clientY - box.top) / box.height) * 2),
      this.camera,
    );
    return caster;
  }

  // ---------- Hạt sáng ----------

  private buildParticles() {
    this.particleGeometry.setAttribute("position", new THREE.BufferAttribute(this.positions, 3));
    this.particleGeometry.setAttribute("color", new THREE.BufferAttribute(this.colors, 3));
    const points = new THREE.Points(
      this.particleGeometry,
      new THREE.PointsMaterial({
        size: 0.62,
        // Đốm tròn mờ dần ra rìa
        map: canvasTexture(64, 64, (c) => {
          const glow = c.createRadialGradient(32, 32, 0, 32, 32, 32);
          glow.addColorStop(0, "#fff");
          glow.addColorStop(0.35, "rgba(255,255,255,.75)");
          glow.addColorStop(1, "rgba(255,255,255,0)");
          c.fillStyle = glow;
          c.fillRect(0, 0, 64, 64);
        }),
        vertexColors: true,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        fog: false,
      }),
    );
    points.frustumCulled = false;
    this.scene.add(points);
  }

  protected emit(position: THREE.Vector3, velocity: THREE.Vector3, color: string, life: number) {
    const i = this.cursor;
    this.cursor = (i + 1) % PARTICLES;
    const p = this.particles[i];
    p.velocity.copy(velocity);
    p.color.set(color);
    p.life = p.max = life;
    position.toArray(this.positions, i * 3);
  }

  protected burst(position: THREE.Vector3, colors: string[], count: number, power: number) {
    const v = new THREE.Vector3();
    for (let i = 0; i < count; i++) {
      v.set(between(-1, 1), between(-0.6, 1), between(-1, 1)).normalize().multiplyScalar(between(0.3, 1) * power);
      this.emit(position, v, pick(colors), between(0.5, 1.1));
    }
  }

  /** `drift`: quãng đường cả cảnh trôi về phía máy quay trong khung hình này. */
  protected updateParticles(dt: number, drift = 0) {
    this.particles.forEach((p, i) => {
      if (p.life <= 0) return;
      p.life -= dt;
      const k = i * 3;
      const fade = Math.max(0, p.life / p.max);
      this.positions[k] += p.velocity.x * dt;
      this.positions[k + 1] += p.velocity.y * dt;
      this.positions[k + 2] += p.velocity.z * dt + drift;
      this.colors[k] = p.color.r * fade;
      this.colors[k + 1] = p.color.g * fade;
      this.colors[k + 2] = p.color.b * fade;
    });
    this.particleGeometry.attributes.position.needsUpdate = true;
    this.particleGeometry.attributes.color.needsUpdate = true;
  }

  // ---------- Vòng lặp ----------

  private loop = (now: number) => {
    if (this.disposed) return;
    this.raf = requestAnimationFrame(this.loop);
    const raw = (now - this.last) / 1000;
    this.last = now;
    if (!this.paused) {
      this.tuneQuality(raw);
      const dt = Math.min(raw, 0.05);
      this.time += dt;
      this.shake = Math.max(0, this.shake - dt * 2.2);
      const due = this.timers.filter((t) => t.at <= this.time);
      if (due.length) {
        this.timers = this.timers.filter((t) => t.at > this.time);
        due.forEach((t) => t.run());
      }
      this.update(dt);
    }
    if (!this.disposed) this.composer.render();
  };

  /** Máy yếu: giảm độ phân giải trước, vẫn chậm thì tắt hiệu ứng phát sáng. */
  private tuneQuality(raw: number) {
    this.frames.count++;
    this.frames.time += raw;
    if (this.frames.count < 90) return;
    const average = this.frames.time / this.frames.count;
    this.frames = { count: 0, time: 0 };
    if (average < 1 / 38) return;
    if (this.renderer.getPixelRatio() > 1) {
      this.renderer.setPixelRatio(1);
      this.resize();
    } else {
      this.bloom.enabled = false;
    }
  }

  private resize() {
    const { clientWidth: w, clientHeight: h } = this.container;
    if (!w || !h) return;
    this.renderer.setSize(w, h, false);
    this.composer.setPixelRatio(this.renderer.getPixelRatio());
    this.composer.setSize(w, h);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }
}
