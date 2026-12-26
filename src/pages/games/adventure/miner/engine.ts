import { shuffle } from "../../utils";
import { box, circle, Clock, Ctx, Debris, ellipse, fitLabel, fitView, hash, poly, TAU, verticalGradient } from "../canvas";
import { MinerWorld } from "./worlds";

type ItemKind = "nugget" | "rock" | "gem";

interface Item {
  kind: ItemKind;
  /** Vị trí trong lòng đất, tính theo tỉ lệ 0–1 để hợp mọi khổ màn hình. */
  fx: number;
  fy: number;
  r: number;
  phase: number;
  label: string;
  index: number;
}

export interface MinerEvents {
  onNugget: (index: number) => void;
  onGem: () => void;
  onRock: () => void;
}

const GROUND = 150;
const ROPE = 34;
const MAX_ANGLE = 1.28;
const REEL_OUT = 620;
const REEL_IN: Record<ItemKind | "empty", number> = { empty: 900, gem: 760, nugget: 520, rock: 190 };
const MIN_W = 440;
const MIN_H = 520;

/** Chỗ đặt quặng theo số đáp án và khổ màn hình. */
const spots = (count: number, wide: boolean): [number, number][] => {
  if (count === 3) return wide ? [[0.2, 0.5], [0.52, 0.8], [0.83, 0.48]] : [[0.2, 0.34], [0.5, 0.82], [0.8, 0.42]];
  return wide
    ? [[0.13, 0.46], [0.37, 0.82], [0.65, 0.76], [0.88, 0.44]]
    : [[0.19, 0.28], [0.3, 0.8], [0.72, 0.86], [0.81, 0.34]];
};

/** Đào vàng: móc câu đung đưa, thả đúng lúc để gắp cục quặng mang đáp án. */
export class MinerEngine {
  readonly clock = new Clock();
  private debris = new Debris();
  private items: Item[] = [];
  private angle = 0;
  private swing = 0;
  private length = ROPE;
  private state: "swing" | "out" | "in" = "swing";
  private held: Item | null = null;
  private view = { w: 900, h: MIN_H };
  private shake = 0;
  /** Đáp án đúng, được chiếu sáng sau khi trả lời. */
  private reveal = -1;
  private active = false;
  private happy = 0;

  constructor(
    private world: MinerWorld,
    private swingSpeed: number,
    private events: MinerEvents,
  ) {}

  setNuggets(labels: string[]) {
    const wide = this.view.w > this.view.h * 1.1;
    const places = shuffle(spots(labels.length, wide));
    this.items = labels.map((label, index) => {
      const [fx, fy] = places[index];
      return this.item("nugget", fx, fy, 34, label, index);
    });
    for (let i = 0; i < this.world.rocks + this.world.gems; i++) {
      const kind = i < this.world.rocks ? "rock" : "gem";
      const spot = this.freeSpot(kind === "rock" ? 26 : 15);
      if (spot) this.items.push(this.item(kind, spot[0], spot[1], kind === "rock" ? 20 + hash(i + 3) * 8 : 14));
    }
    this.reveal = -1;
    this.state = "swing";
    this.held = null;
    this.length = ROPE;
    this.active = true;
  }

  fire() {
    if (!this.active || this.state !== "swing") return false;
    this.state = "out";
    return true;
  }

  resolve(correct: boolean, right: number) {
    this.active = false;
    this.reveal = right;
    const [x, y] = [this.view.w / 2, GROUND - 30];
    if (correct) {
      this.happy = 1.6;
      this.debris.burst(x, y, [this.world.ore[0], this.world.ore[1], "#ffffff"], 50, 520);
    } else {
      this.shake = 1;
      this.debris.burst(x, y, ["#ef4444", "#f97316", "#1f2937"], 60, 560);
    }
  }

  private item(kind: ItemKind, fx: number, fy: number, r: number, label = "", index = -1): Item {
    return { kind, fx, fy, r, label, index, phase: Math.random() * TAU };
  }

  /** Chỗ trống không che đường móc tới các cục quặng. */
  private freeSpot(r: number): [number, number] | null {
    const origin = { x: this.view.w / 2, y: GROUND - 20 };
    for (let tries = 0; tries < 60; tries++) {
      const fx = 0.06 + Math.random() * 0.88;
      const fy = 0.18 + Math.random() * 0.76;
      const p = this.place(fx, fy);
      const ok = this.items.every((it) => {
        const q = this.place(it.fx, it.fy);
        if (Math.hypot(p.x - q.x, p.y - q.y) < r + it.r + 44) return false;
        if (it.kind !== "nugget") return true;
        const length = Math.hypot(q.x - origin.x, q.y - origin.y);
        const along = ((p.x - origin.x) * (q.x - origin.x) + (p.y - origin.y) * (q.y - origin.y)) / length;
        const off = Math.abs((p.x - origin.x) * (q.y - origin.y) - (p.y - origin.y) * (q.x - origin.x)) / length;
        return along > length || off > r + 14;
      });
      if (ok) return [fx, fy];
    }
    return null;
  }

  private place(fx: number, fy: number) {
    return { x: fx * this.view.w, y: GROUND + 20 + fy * (this.view.h - GROUND - 60) };
  }

  private position(it: Item) {
    const p = this.place(it.fx, it.fy);
    if (it.kind === "nugget") p.x += Math.sin(this.clock.time * 0.8 + it.phase) * this.world.drift;
    return p;
  }

  private get hook() {
    return {
      x: this.view.w / 2 + Math.sin(this.angle) * this.length,
      y: GROUND - 34 + Math.cos(this.angle) * this.length,
    };
  }

  update(dt: number) {
    this.clock.tick(dt);
    this.debris.update(dt);
    this.shake = Math.max(0, this.shake - dt * 1.8);
    this.happy = Math.max(0, this.happy - dt);

    if (this.state === "swing") {
      this.swing += dt * this.swingSpeed;
      this.angle = Math.sin(this.swing) * MAX_ANGLE;
    } else if (this.state === "out") {
      this.length += REEL_OUT * dt;
      const { x, y } = this.hook;
      const hit = this.items.find((it) => {
        const p = this.position(it);
        return Math.hypot(p.x - x, p.y - y) < it.r + 13;
      });
      if (hit) {
        this.held = hit;
        this.items = this.items.filter((it) => it !== hit);
        this.debris.burst(x, y, [this.world.soil[0], this.world.soil[1]], 14, 220);
        this.state = "in";
        if (hit.kind === "rock") this.events.onRock();
      } else if (x < 8 || x > this.view.w - 8 || y > this.view.h - 12) {
        this.state = "in";
      }
    } else {
      this.length -= REEL_IN[this.held?.kind ?? "empty"] * dt;
      if (this.length > ROPE) return;
      this.length = ROPE;
      this.state = "swing";
      const item = this.held;
      this.held = null;
      if (item?.kind === "nugget" && this.active) this.events.onNugget(item.index);
      if (item?.kind === "gem") {
        this.debris.burst(this.view.w / 2, GROUND - 20, ["#67e8f9", "#ffffff", "#f0abfc"], 24, 360);
        this.events.onGem();
      }
    }
  }

  // ---------- Vẽ ----------

  draw(c: Ctx, width: number, height: number, calm: boolean) {
    this.view = fitView(c, width, height, MIN_W, MIN_H);
    const { w, h } = this.view;
    const { sky, soil } = this.world;
    const time = this.clock.time;
    c.save();
    if (this.shake && !calm) c.translate(Math.sin(time * 70) * this.shake * 8, Math.cos(time * 60) * this.shake * 6);

    c.fillStyle = verticalGradient(c, 0, GROUND, ...sky);
    c.fillRect(-20, -20, w + 40, GROUND + 20);
    for (let i = 0; i < 4; i++) {
      const x = ((hash(i) * w + time * (6 + i * 3)) % (w + 160)) - 80;
      const y = 24 + hash(i + 9) * 46;
      for (const [dx, r] of [[-20, 12], [0, 18], [20, 13]]) circle(c, x + dx, y, r, "rgba(255,255,255,.65)");
    }

    c.fillStyle = verticalGradient(c, GROUND, h, ...soil);
    c.fillRect(-20, GROUND, w + 40, h);
    c.fillStyle = "rgba(255,255,255,.12)";
    c.fillRect(-20, GROUND, w + 40, 7);
    for (let i = 0; i < 90; i++) {
      const [x, y] = [hash(i + 40) * w, GROUND + 14 + hash(i + 200) * (h - GROUND)];
      ellipse(c, x, y, 3 + hash(i) * 7, 2 + hash(i) * 4, hash(i + 5) > 0.5 ? "rgba(255,255,255,.07)" : "rgba(0,0,0,.16)");
    }

    this.items.forEach((it) => this.drawItem(c, it, this.position(it), time));
    this.drawCart(c, w / 2, time);
    this.drawHook(c, time);
    this.debris.draw(c);
    c.restore();
  }

  private drawCart(c: Ctx, x: number, time: number) {
    const y = GROUND;
    box(c, x - 74, y - 12, 148, 8, 4, "#475569");
    for (const side of [-1, 1]) {
      circle(c, x + side * 50, y - 6, 11, "#1e293b");
      circle(c, x + side * 50, y - 6, 4, "#cbd5e1");
    }
    box(c, x - 62, y - 34, 124, 24, 8, "#b91c1c");
    box(c, x - 62, y - 34, 124, 8, [8, 8, 0, 0], "#f87171");
    circle(c, x, y - 34, 13, "#334155");
    circle(c, x, y - 34, 6, "#fbbf24");

    // Bác thợ mỏ chuột chũi
    const bounce = this.happy ? Math.abs(Math.sin(time * 12)) * 9 : Math.sin(time * 3) * 1.5;
    const [mx, my] = [x - 38, y - 46 - bounce];
    ellipse(c, mx, my, 21, 24, "#8b5e3c");
    ellipse(c, mx, my + 7, 13, 14, "#e7c9a5");
    circle(c, mx - 7, my - 8, 4.4, "#fff");
    circle(c, mx + 7, my - 8, 4.4, "#fff");
    circle(c, mx - 6, my - 8, 2.3, "#0f172a");
    circle(c, mx + 8, my - 8, 2.3, "#0f172a");
    ellipse(c, mx + 1, my - 1, 5, 3.6, "#f472b6");
    c.fillStyle = "#f59e0b";
    c.beginPath();
    c.arc(mx, my - 13, 20, Math.PI, TAU);
    c.fill();
    box(c, mx - 24, my - 15, 48, 5, 2.5, "#d97706");
    circle(c, mx, my - 24, 5, "#fef9c3");
  }

  private drawHook(c: Ctx, time: number) {
    const { x, y } = this.hook;
    const [ox, oy] = [this.view.w / 2, GROUND - 34];
    if (this.state === "swing" && this.active) {
      // Tia ngắm mờ cho dễ canh
      c.strokeStyle = "rgba(255,255,255,.4)";
      c.lineWidth = 2;
      c.setLineDash([5, 10]);
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(ox + Math.sin(this.angle) * 190, oy + Math.cos(this.angle) * 190);
      c.stroke();
      c.setLineDash([]);
    }
    c.strokeStyle = "#e2e8f0";
    c.lineWidth = 3.5;
    c.beginPath();
    c.moveTo(ox, oy);
    c.lineTo(x, y);
    c.stroke();
    if (this.held) {
      const reach = this.held.r + 6;
      this.drawItem(c, this.held, { x: x + Math.sin(this.angle) * reach, y: y + Math.cos(this.angle) * reach }, time);
    }
    c.save();
    c.translate(x, y);
    c.rotate(-this.angle);
    circle(c, 0, 0, 6, "#94a3b8");
    c.strokeStyle = "#f1f5f9";
    c.lineWidth = 5;
    c.lineCap = "round";
    c.lineJoin = "round";
    const open = this.held ? 19 : 14;
    for (const side of [-1, 1]) {
      c.beginPath();
      c.moveTo(0, 4);
      c.quadraticCurveTo(side * (open + 5), 5, side * open, 20);
      c.lineTo(side * open * 0.45, 28);
      c.stroke();
    }
    c.restore();
  }

  private drawItem(c: Ctx, it: Item, { x, y }: { x: number; y: number }, time: number) {
    if (it.kind === "gem") {
      const r = it.r;
      const glow = 0.5 + Math.sin(time * 4 + it.phase) * 0.5;
      circle(c, x, y, r + 5, `rgba(165,243,252,${0.15 + glow * 0.2})`);
      poly(c, [[x - r, y - 3], [x - r * 0.5, y - r * 0.8], [x + r * 0.5, y - r * 0.8], [x + r, y - 3], [x, y + r]], "#22d3ee");
      poly(c, [[x - r * 0.45, y - 3], [x, y - r * 0.8], [x + r * 0.45, y - 3], [x, y + r]], "#cffafe");
      return;
    }
    const points = Array.from({ length: 9 }, (_, i): [number, number] => {
      const a = (i / 9) * TAU;
      const r = it.r * (0.86 + hash(i + it.phase) * 0.26);
      return [x + Math.cos(a) * r, y + Math.sin(a) * r];
    });
    if (it.kind === "rock") {
      poly(c, points, "#6b7280");
      ellipse(c, x - it.r * 0.3, y - it.r * 0.35, it.r * 0.35, it.r * 0.2, "#9ca3af", -0.5);
      return;
    }

    const lit = it.index === this.reveal;
    if (lit) circle(c, x, y, it.r + 12 + Math.sin(time * 8) * 4, "rgba(74,222,128,.55)");
    const [ore, shine] = this.world.ore;
    poly(c, points, ore);
    poly(c, points.slice(4, 8).concat([[x, y]]), shine);
    circle(c, x + it.r * 0.35, y + it.r * 0.3, 4, shine);
    // Biển tên nằm đè lên cục quặng
    c.font = "700 21px system-ui, sans-serif";
    const max = Math.min(180, this.view.w * 0.3);
    const width = Math.min(max, c.measureText(it.label).width) + 22;
    const left = Math.max(4, Math.min(this.view.w - width - 4, x - width / 2));
    box(c, left, y - 17, width, 34, 10, lit ? "#15803d" : "#0f172a");
    c.strokeStyle = "#ffffff";
    c.lineWidth = 2;
    c.stroke();
    fitLabel(c, it.label, left + width / 2, y + 1, max, 21, "#fff");
  }
}
