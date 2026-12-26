import {
  box,
  circle,
  Clock,
  Ctx,
  Debris,
  ellipse,
  fitView,
  hash,
  label,
  poly,
  slimeBody,
  verticalGradient,
  wrapText,
} from "../canvas";
import { CastleWorld } from "./worlds";

export const LANES = 3;
const MIN_W = 480;
const MIN_H = 480;
const HORIZON = 0.24;

export interface Monster {
  id: string;
  /** Nghĩa tiếng Việt hiện trong bong bóng. */
  meaning: string;
  /** Gợi ý mặt chữ, rỗng nếu không cho. */
  hint: string;
  lane: number;
  /** 0 = vừa ra khỏi rừng, 1 = tới cổng thành. */
  progress: number;
  color: string;
  phase: number;
  surge: number;
}

export interface CastleEvents {
  onReach: (id: string) => void;
}

/** Phòng thủ lâu đài: quái mang nghĩa của từ tiến tới cổng, gõ / chọn đúng từ thì pháo bắn hạ. */
export class CastleEngine {
  readonly clock = new Clock();
  monsters: Monster[] = [];
  private debris = new Debris();
  private shots: { from: { x: number; y: number }; to: { x: number; y: number }; t: number; color: string }[] = [];
  private view = { w: 900, h: MIN_H };
  private shake = 0;
  private recoil = 0;
  private count = 0;

  constructor(
    private world: CastleWorld,
    private seconds: number,
    private events: CastleEvents,
  ) {}

  spawn(monster: Pick<Monster, "id" | "meaning" | "hint">) {
    const used = new Set(this.monsters.map((m) => m.lane));
    const free = Array.from({ length: LANES }, (_, i) => i).filter((l) => !used.has(l));
    const lane = free[Math.floor(Math.random() * free.length)] ?? 1;
    this.monsters.push({
      ...monster,
      lane,
      progress: 0,
      color: this.world.monsters[this.count++ % this.world.monsters.length],
      phase: Math.random() * 6,
      surge: 0,
    });
  }

  /** Con gần cổng thành nhất. */
  get front() {
    return this.monsters.reduce<Monster | null>((a, m) => (!a || m.progress > a.progress ? m : a), null);
  }

  shoot(id: string) {
    const target = this.monsters.find((m) => m.id === id);
    if (!target) return;
    const to = this.position(target);
    this.shots.push({ from: this.cannon, to: { x: to.x, y: to.y - 26 }, t: 0, color: target.color });
    this.monsters = this.monsters.filter((m) => m !== target);
    this.recoil = 1;
  }

  /** Trả lời sai: quái lao nhanh thêm một đoạn. */
  surge(id: string) {
    const target = this.monsters.find((m) => m.id === id);
    if (target) target.surge = 0.22;
  }

  retreat() {
    this.monsters.forEach((m) => {
      const p = this.position(m);
      this.debris.burst(p.x, p.y - 20, [m.color, "#ffffff"], 20, 360);
    });
    this.monsters = [];
    for (let i = 0; i < 6; i++) {
      this.clock.after(i * 0.2, () =>
        this.debris.burst(
          this.view.w * (0.2 + Math.random() * 0.7),
          this.view.h * (0.1 + Math.random() * 0.3),
          ["#fde047", "#f472b6", "#38bdf8", "#4ade80"],
          36,
          420,
        ),
      );
    }
  }

  private get castleW() {
    return Math.min(170, this.view.w * 0.24);
  }

  private get cannon() {
    return { x: this.castleW * 0.86, y: this.view.h * 0.4 };
  }

  private laneY(lane: number) {
    const top = this.view.h * HORIZON;
    return top + ((this.view.h - top) / LANES) * (lane + 0.9);
  }

  private position(m: Monster) {
    const start = this.view.w + 24;
    const end = this.castleW + 26;
    return { x: start + (end - start) * m.progress, y: this.laneY(m.lane) };
  }

  update(dt: number) {
    this.clock.tick(dt);
    this.debris.update(dt);
    this.shake = Math.max(0, this.shake - dt * 1.8);
    this.recoil = Math.max(0, this.recoil - dt * 4);
    for (const m of this.monsters) {
      const rush = Math.min(m.surge, dt * 0.5);
      m.surge -= rush;
      m.progress += dt / this.seconds + rush;
    }
    const reached = this.monsters.filter((m) => m.progress >= 1);
    this.monsters = this.monsters.filter((m) => m.progress < 1);
    for (const m of reached) {
      this.shake = 1;
      this.debris.burst(this.castleW + 10, this.laneY(m.lane) - 30, ["#ef4444", "#f97316", "#94a3b8"], 50, 520);
      this.events.onReach(m.id);
    }
    for (const s of this.shots) {
      s.t += dt * 3.4;
      if (s.t >= 1) this.debris.burst(s.to.x, s.to.y, [s.color, "#fde047", "#ffffff"], 42, 480);
    }
    this.shots = this.shots.filter((s) => s.t < 1);
  }

  // ---------- Vẽ ----------

  draw(c: Ctx, width: number, height: number, damage: number, calm: boolean) {
    this.view = fitView(c, width, height, MIN_W, MIN_H);
    const { w, h } = this.view;
    const time = this.clock.time;
    c.save();
    if (this.shake && !calm) c.translate(Math.sin(time * 70) * this.shake * 8, Math.cos(time * 55) * this.shake * 5);
    this.drawLand(c, w, h, time);
    this.drawCastle(c, damage, time);
    [...this.monsters].sort((a, b) => a.lane - b.lane).forEach((m) => this.drawMonster(c, m, time));

    for (const s of this.shots) {
      const x = s.from.x + (s.to.x - s.from.x) * s.t;
      const y = s.from.y + (s.to.y - s.from.y) * s.t - Math.sin(s.t * Math.PI) * 60;
      circle(c, x, y, 15, "rgba(253,224,71,.45)");
      circle(c, x, y, 9, "#0f172a");
      circle(c, x - 3, y - 3, 3, "#fff");
    }
    this.debris.draw(c);
    c.restore();
  }

  private drawLand(c: Ctx, w: number, h: number, time: number) {
    const { sky, hill, ground, night } = this.world;
    const top = h * HORIZON;
    c.fillStyle = verticalGradient(c, 0, top, ...sky);
    c.fillRect(-20, -20, w + 40, top + 24);
    if (night) {
      for (let i = 0; i < 40; i++) circle(c, hash(i) * w, hash(i + 60) * top * 0.8, 0.8 + hash(i + 7) * 1.2, "#fff");
    }
    circle(c, w * 0.8, top * 0.36, 22, night ? "#fef9c3" : "#fde047");
    for (let i = 0; i < 4; i++) {
      const x = ((hash(i + 20) * w + time * (5 + i * 2)) % (w + 160)) - 80;
      for (const [dx, r] of [[-17, 9], [0, 14], [17, 10]]) {
        circle(c, x + dx, 18 + hash(i + 33) * top * 0.4, r, `rgba(255,255,255,${night ? 0.18 : 0.7})`);
      }
    }
    c.fillStyle = hill;
    c.beginPath();
    c.moveTo(-20, top + 4);
    for (let x = -20; x <= w + 20; x += 20) c.lineTo(x, top - 14 - Math.sin(x * 0.012) * 12 - Math.sin(x * 0.031) * 7);
    c.lineTo(w + 20, top + 4);
    c.fill();

    const lane = (h - top) / LANES;
    for (let i = 0; i < LANES; i++) {
      c.fillStyle = ground[i % 2];
      c.fillRect(-20, top + lane * i, w + 40, lane + 1);
      c.fillStyle = "rgba(0,0,0,.09)";
      c.fillRect(-20, this.laneY(i) - 2, w + 40, 10);
      for (let k = 0; k < 9; k++) {
        const x = this.castleW + 40 + hash(i * 17 + k) * (w - this.castleW);
        const y = top + lane * (i + 0.15 + hash(i * 5 + k * 3) * 0.6);
        for (const dx of [-3, 0, 3]) poly(c, [[x + dx - 1.5, y], [x + dx, y - 8], [x + dx + 1.5, y]], "rgba(0,0,0,.13)");
      }
    }
    // Bìa rừng nơi quái chui ra
    for (let i = 0; i < 9; i++) {
      const y = top + ((h - top) * (i + 0.6)) / 9;
      circle(c, w + 4 - hash(i) * 12, y, 26 + hash(i + 4) * 10, i % 2 ? hill : "rgba(0,0,0,.35)");
    }
  }

  private drawCastle(c: Ctx, damage: number, time: number) {
    const { castle, roof } = this.world;
    const { h } = this.view;
    const cw = this.castleW;
    const base = h - 6;
    const wallTop = h * 0.42;
    box(c, -20, wallTop, cw + 14, base - wallTop, 4, castle);
    for (let i = 0; i < 6; i++) box(c, -8 + i * (cw / 5.4), wallTop - 13, cw / 8, 16, 2, castle);
    c.fillStyle = "rgba(15,23,42,.13)";
    for (let row = 0; row < 14; row++) {
      for (let k = 0; k < 4; k++) {
        const y = wallTop + 14 + row * 26;
        const x = (k + (row % 2) / 2) * (cw / 3.6);
        const width = Math.min(cw / 5, cw - 12 - x);
        if (y < base - 14 && width > 0) c.fillRect(x, y, width, 9);
      }
    }
    // Tháp
    const tx = cw * 0.4;
    box(c, tx - 30, h * 0.2, 60, h * 0.3, 3, castle);
    poly(c, [[tx - 40, h * 0.2 + 2], [tx, h * 0.05], [tx + 40, h * 0.2 + 2]], roof);
    box(c, tx - 8, h * 0.26, 16, 26, [8, 8, 0, 0], "#fbbf24");
    const wave = Math.sin(time * 4) * 4;
    c.fillStyle = "#475569";
    c.fillRect(tx - 1.5, h * 0.05 - 24, 3, 26);
    poly(c, [[tx + 1, h * 0.05 - 24], [tx + 28, h * 0.05 - 17 + wave], [tx + 1, h * 0.05 - 9]], "#ef4444");
    // Cổng
    const gy = this.laneY(1);
    box(c, cw * 0.42, gy - 72, cw * 0.38, 82, [cw * 0.19, cw * 0.19, 0, 0], "#7c4a1e");
    c.fillStyle = "rgba(0,0,0,.3)";
    for (let i = 1; i < 4; i++) c.fillRect(cw * (0.42 + i * 0.095), gy - 66, 2, 74);
    // Tường nứt dần khi mất mạng
    if (damage >= 1) this.drawCrack(c, cw * 0.72, wallTop + 26);
    if (damage >= 2) this.drawCrack(c, cw * 0.25, base - 70);

    // Khẩu pháo trên tường
    const { x, y } = this.cannon;
    c.save();
    c.translate(x - this.recoil * 10, y);
    box(c, -26, -11, 46, 22, 9, "#1e293b");
    box(c, 14, -13, 9, 26, 3, "#475569");
    circle(c, -14, 13, 10, "#92400e");
    circle(c, -14, 13, 4, "#fbbf24");
    c.restore();
  }

  private drawCrack(c: Ctx, x: number, y: number) {
    c.strokeStyle = "rgba(15,23,42,.65)";
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x - 9, y + 15);
    c.lineTo(x + 5, y + 27);
    c.lineTo(x - 6, y + 46);
    c.stroke();
  }

  private drawMonster(c: Ctx, m: Monster, time: number) {
    const { x, y } = this.position(m);
    const step = time * (m.surge > 0 ? 16 : 6) + m.phase;
    const hop = Math.abs(Math.sin(step)) * 9;
    const near = m === this.front;
    ellipse(c, x, y + 3, 30, 7, "rgba(0,0,0,.25)");
    c.save();
    c.translate(x, y - hop);
    c.scale(1 + Math.cos(step * 2) * 0.04, 1 - Math.cos(step * 2) * 0.05);
    for (const side of [-1, 1]) poly(c, [[side * 9, -44], [side * 21, -62], [side * 22, -36]], "#fef3c7");
    slimeBody(c, 62, 52, m.color);
    for (const side of [-1, 1]) {
      circle(c, side * 11 - 5, -30, 8, "#fff");
      circle(c, side * 11 - 8, -29, 4, "#0f172a");
      poly(c, [[side * 4 - 5, -40], [side * 20 - 5, -45], [side * 19 - 5, -38]], "#0f172a");
    }
    c.fillStyle = "#0f172a";
    c.beginPath();
    c.arc(-5, -17, 8, 0, Math.PI);
    c.fill();
    poly(c, [[-11, -17], [-8, -11], [-5, -17]], "#fff");
    poly(c, [[-4, -17], [-1, -11], [2, -17]], "#fff");
    c.restore();
    this.drawBubble(c, m, x, y - 74, near);
  }

  private drawBubble(c: Ctx, m: Monster, x: number, bottom: number, near: boolean) {
    const { w } = this.view;
    c.font = "700 18px system-ui, sans-serif";
    const lines = wrapText(c, m.meaning, Math.min(210, w * 0.42));
    let width = Math.max(...lines.map((l) => c.measureText(l).width));
    c.font = "700 17px ui-monospace, monospace";
    if (m.hint) width = Math.max(width, c.measureText(m.hint).width);
    width += 26;
    const height = lines.length * 21 + (m.hint ? 21 : 0) + 12;
    const left = Math.max(this.castleW * 0.7, Math.min(w - width - 8, x - width / 2));
    const top = Math.max(4, bottom - height);
    poly(c, [[x - 8, bottom - 2], [x, bottom + 9], [x + 8, bottom - 2]], near ? "#fef08a" : "#ffffff");
    box(c, left, top, width, height, 12, near ? "#fef08a" : "#ffffff");
    c.strokeStyle = m.color;
    c.lineWidth = 3;
    c.stroke();
    lines.forEach((l, i) => label(c, l, left + width / 2, top + 17 + i * 21, 18, "#0f172a"));
    if (m.hint) {
      c.font = "700 17px ui-monospace, monospace";
      c.fillStyle = "#6d28d9";
      c.textAlign = "center";
      c.fillText(m.hint, left + width / 2, top + 17 + lines.length * 21);
    }
  }

}

export const hintOf = (text: string) => {
  let first = true;
  return [...text.trim()]
    .map((ch) => {
      if (!/[a-z]/i.test(ch)) return ch === " " ? " " : ch;
      if (!first) return "_";
      first = false;
      return ch.toLowerCase();
    })
    .join("\u2009");
};
