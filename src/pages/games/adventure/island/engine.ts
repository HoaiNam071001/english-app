import { SoundName } from "../sfx";
import { buildMap, GROUND_Y, IslandWorld, ROWS, TILE } from "./levels";

const GRAVITY = 2300;
const RUN_SPEED = 275;
const JUMP_SPEED = 800;
const DOUBLE_JUMP_SPEED = 700;
const SPRING_SPEED = 1260;
const COYOTE = 0.1;
const JUMP_BUFFER = 0.13;
const INVULNERABLE = 1.6;
const STEP = 1 / 60;

const COIN_POINTS = 5;
const STOMP_POINTS = 20;

export type Mode = "play" | "gate" | "boss" | "won" | "dead";

export interface IslandEvents {
  /** Chạm cổng đang đóng: hiện câu hỏi, trả lời bằng answerGate(). */
  onGate: () => void;
  /** Tới lượt ra đòn với trùm: hiện câu hỏi, trả lời bằng answerBoss(). */
  onBossTurn: () => void;
  onHurt: () => void;
  onHeart: () => void;
  onPoints: (points: number) => void;
  onWin: () => void;
  onSound: (name: SoundName) => void;
}

export interface Pickup {
  kind: "coin" | "heart";
  x: number;
  y: number;
  taken: boolean;
}

export interface Enemy {
  kind: "slime" | "bat";
  x: number;
  y: number;
  baseY: number;
  dir: 1 | -1;
  /** 0 = còn sống; > 0 = thời gian còn lại của hiệu ứng bẹp. */
  squash: number;
  dead: boolean;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  size: number;
  color: string;
  gravity: number;
}

export interface Shot {
  from: "hero" | "boss";
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  t: number;
}

export const HERO = { w: 32, h: 44 };
export const ENEMY = { w: 40, h: 34 };
const SHOT_TIME = 0.55;

/** Toàn bộ luật chơi đảo 2D, không đụng tới DOM; phần vẽ nằm ở draw.ts. */
export class IslandEngine {
  mode: Mode = "play";
  time = 0;
  shake = 0;
  input = { left: false, right: false, jump: false };

  readonly map: string[][];
  readonly cols: number;
  readonly arenaX: number;
  readonly width: number;

  hero = {
    x: 2.5 * TILE,
    y: GROUND_Y - HERO.h,
    vx: 0,
    vy: 0,
    dir: 1 as 1 | -1,
    grounded: true,
    /** Kéo giãn / bẹp khi nhảy và tiếp đất. */
    stretch: 0,
    run: 0,
    hurtUntil: 0,
  };
  gates: { x: number; open: number; opened: boolean }[] = [];
  pickups: Pickup[] = [];
  enemies: Enemy[] = [];
  particles: Particle[] = [];
  boss: { x: number; hp: number; max: number; flash: number; attack: number; dying: number; dead: boolean };
  shot: Shot | null = null;
  springs = new Map<string, number>();
  camera = { x: 0 };

  private accumulator = 0;
  private coyote = 0;
  private buffer = 0;
  private airJump = true;
  private safe = { x: 0, y: 0 };
  private timers: { at: number; run: () => void }[] = [];

  constructor(
    readonly world: IslandWorld,
    private events: IslandEvents,
  ) {
    const { rows, cols, arenaCol } = buildMap(world);
    this.cols = cols;
    this.width = cols * TILE;
    this.arenaX = arenaCol * TILE;
    this.map = rows.map((r) => [...r]);
    this.map.forEach((row, r) =>
      row.forEach((ch, c) => {
        const x = (c + 0.5) * TILE;
        const y = (r + 0.5) * TILE;
        if (ch === "o" || ch === "h") {
          this.pickups.push({ kind: ch === "o" ? "coin" : "heart", x, y, taken: false });
        } else if (ch === "e" || ch === "f") {
          const kind = ch === "e" ? "slime" : "bat";
          const top = kind === "slime" ? (r + 1) * TILE - ENEMY.h / 2 : y;
          this.enemies.push({ kind, x, y: top, baseY: top, dir: -1, squash: 0, dead: false });
        } else if (ch === "G") {
          this.gates.push({ x, open: 0, opened: false });
        } else return;
        row[c] = ".";
      }),
    );
    this.boss = {
      x: this.arenaX + 13 * TILE,
      hp: world.bossHp,
      max: world.bossHp,
      flash: 0,
      attack: 0,
      dying: 0,
      dead: false,
    };
    this.safe = { x: this.hero.x, y: this.hero.y };
  }

  // ---------- Điều khiển ----------

  pressJump() {
    this.buffer = JUMP_BUFFER;
    this.input.jump = true;
  }

  releaseJump() {
    this.input.jump = false;
    if (this.hero.vy < -300) this.hero.vy *= 0.5;
  }

  answerGate(correct: boolean) {
    if (this.mode !== "gate") return;
    this.mode = "play";
    this.resetInput();
    const gate = this.nextGate();
    if (!gate) return;
    if (correct) {
      gate.opened = true;
      this.burst(gate.x, GROUND_Y - 90, ["#fde047", "#86efac", "#67e8f9", "#f9a8d4"], 60, 460);
      this.safe = { x: gate.x + TILE, y: GROUND_Y - HERO.h };
    } else {
      // Bị cổng đẩy lùi; chạm lại sẽ gặp câu hỏi khác
      this.hurt(-1);
      this.hero.vx = -520;
    }
  }

  answerBoss(correct: boolean) {
    if (this.mode !== "boss" || this.shot) return;
    const heroPoint = { x: this.hero.x, y: this.hero.y + 14 };
    const bossPoint = { x: this.boss.x, y: GROUND_Y - 80 };
    const [a, b] = correct ? [heroPoint, bossPoint] : [bossPoint, heroPoint];
    if (!correct) this.boss.attack = 1;
    this.shot = { from: correct ? "hero" : "boss", x0: a.x, y0: a.y, x1: b.x, y1: b.y, t: 0 };
  }

  die() {
    if (this.mode === "dead") return;
    this.mode = "dead";
    this.hero.vy = -620;
  }

  after(seconds: number, run: () => void) {
    this.timers.push({ at: this.time + seconds, run });
  }

  // ---------- Vòng lặp ----------

  update(dt: number) {
    this.accumulator = Math.min(this.accumulator + dt, 0.1);
    while (this.accumulator >= STEP) {
      this.accumulator -= STEP;
      this.step(STEP);
    }
  }

  private step(dt: number) {
    this.time += dt;
    const due = this.timers.filter((t) => t.at <= this.time);
    if (due.length) {
      this.timers = this.timers.filter((t) => t.at > this.time);
      due.forEach((t) => t.run());
    }
    this.shake = Math.max(0, this.shake - dt * 2.5);
    this.springs.forEach((v, k) => (v <= dt ? this.springs.delete(k) : this.springs.set(k, v - dt)));
    for (const g of this.gates) if (g.opened) g.open = Math.min(1, g.open + dt * 2.2);
    this.updateParticles(dt);
    this.updateBoss(dt);
    // Đang trả lời câu hỏi ở cổng: thế giới đứng yên, chỉ hiệu ứng còn chạy
    if (this.mode === "gate") return;
    if (this.mode === "dead") {
      this.hero.vy += GRAVITY * dt;
      this.hero.y += this.hero.vy * dt;
      return;
    }
    this.updateHero(dt);
    this.updateEnemies(dt);
    this.collect();
    this.checkTriggers();
  }

  private updateHero(dt: number) {
    const h = this.hero;
    const control = this.mode === "play";
    const want = control ? Number(this.input.right) - Number(this.input.left) : 0;
    const accel = h.grounded ? 13 : 8;
    h.vx += (want * RUN_SPEED - h.vx) * Math.min(1, dt * accel);
    if (want) h.dir = want as 1 | -1;
    h.run += Math.abs(h.vx) * dt * 0.055;
    h.stretch *= 1 - Math.min(1, dt * 10);

    this.coyote = h.grounded ? COYOTE : this.coyote - dt;
    this.buffer -= dt;
    if (h.grounded) this.airJump = true;
    if (control && this.buffer > 0) {
      const ground = this.coyote > 0;
      if (ground || this.airJump) {
        h.vy = -(ground ? JUMP_SPEED : DOUBLE_JUMP_SPEED);
        if (!ground) {
          this.airJump = false;
          this.burst(h.x, h.y + HERO.h, ["#ffffff", "#e0f2fe"], 8, 140);
        }
        this.buffer = 0;
        this.coyote = 0;
        h.grounded = false;
        h.stretch = 0.25;
        this.events.onSound("jump");
      }
    }
    h.vy = Math.min(h.vy + GRAVITY * dt, 900);
    this.moveX(h.vx * dt);
    this.moveY(h.vy * dt);

    if (h.y > ROWS * TILE + 60) this.fall();
  }

  tile(col: number, row: number) {
    if (col < 0 || col >= this.cols) return "#";
    return this.map[row]?.[col] ?? ".";
  }

  private solid(col: number, row: number) {
    const t = this.tile(col, row);
    return t === "#" || t === "B" || t === "?" || t === "x";
  }

  private moveX(dx: number) {
    const h = this.hero;
    h.x += dx;
    const top = Math.floor((h.y + 2) / TILE);
    const bottom = Math.floor((h.y + HERO.h - 2) / TILE);
    const side = dx > 0 ? 1 : -1;
    const col = Math.floor((h.x + (side * HERO.w) / 2) / TILE);
    for (let r = top; r <= bottom; r++) {
      if (!this.solid(col, r)) continue;
      h.x = side > 0 ? col * TILE - HERO.w / 2 - 0.01 : (col + 1) * TILE + HERO.w / 2 + 0.01;
      h.vx = 0;
      return;
    }
  }

  private moveY(dy: number) {
    const h = this.hero;
    const before = h.y + HERO.h;
    h.y += dy;
    const left = Math.floor((h.x - HERO.w / 2 + 3) / TILE);
    const right = Math.floor((h.x + HERO.w / 2 - 3) / TILE);
    const wasGrounded = h.grounded;
    h.grounded = false;

    if (dy >= 0) {
      const row = Math.floor((h.y + HERO.h) / TILE);
      for (let c = left; c <= right; c++) {
        const t = this.tile(c, row);
        const platform = t === "=" && before <= row * TILE + 1;
        if (!this.solid(c, row) && !platform) continue;
        if (!wasGrounded && h.vy > 350) h.stretch = -0.22;
        h.y = row * TILE - HERO.h;
        h.vy = 0;
        h.grounded = true;
        // Chỗ đứng chắc chắn gần nhất, để hồi sinh khi rơi xuống hố
        if (this.tile(c - 1, row) === "#" && this.tile(c + 1, row) === "#" && !this.nearHazard(c, row - 1)) {
          this.safe = { x: h.x, y: h.y };
        }
        return;
      }
      return;
    }

    const row = Math.floor(h.y / TILE);
    // Ưu tiên khối nằm ngay trên đầu
    const centre = Math.floor(h.x / TILE);
    for (const c of [centre, left, right]) {
      if (!this.solid(c, row)) continue;
      h.y = (row + 1) * TILE;
      h.vy = 60;
      if (this.tile(c, row) === "?") this.openGift(c, row);
      return;
    }
  }

  private nearHazard(col: number, row: number) {
    return [-1, 0, 1].some((d) => this.tile(col + d, row) === "^");
  }

  private openGift(col: number, row: number) {
    this.map[row][col] = "x";
    const x = (col + 0.5) * TILE;
    this.burst(x, row * TILE, ["#fde047", "#fbbf24"], 16, 260);
    this.events.onPoints(COIN_POINTS * 3);
    this.events.onSound("coin");
  }

  private updateEnemies(dt: number) {
    const h = this.hero;
    for (const e of this.enemies) {
      if (e.dead) {
        e.squash = Math.max(0, e.squash - dt);
        continue;
      }
      if (e.kind === "slime") {
        e.x += e.dir * this.world.slimeSpeed * dt;
        const ahead = Math.floor((e.x + (e.dir * ENEMY.w) / 2) / TILE);
        const row = Math.floor(e.y / TILE);
        const blocked = this.solid(ahead, row) || this.tile(ahead, row) === "^" || !this.solid(ahead, row + 1);
        if (blocked || this.gates.some((g) => Math.abs(g.x - e.x) < TILE * 0.8)) {
          e.dir = -e.dir as 1 | -1;
          e.x += e.dir * 3;
        }
      } else {
        e.y = e.baseY + Math.sin(this.time * 2 + e.x) * 46;
      }
      const dx = Math.abs(h.x - e.x);
      const overlapY = h.y + HERO.h > e.y - ENEMY.h / 2 && h.y < e.y + ENEMY.h / 2;
      if (dx > (HERO.w + ENEMY.w) / 2 - 6 || !overlapY) continue;
      if (h.vy > 40 && h.y + HERO.h < e.y + 10) {
        e.dead = true;
        e.squash = 0.35;
        h.vy = this.input.jump ? -JUMP_SPEED : -480;
        this.airJump = true;
        this.burst(e.x, e.y, [this.world.slime, "#ffffff"], 18, 260);
        this.events.onPoints(STOMP_POINTS);
        this.events.onSound("stomp");
      } else {
        this.hurt(h.x < e.x ? -1 : 1);
      }
    }
  }

  private collect() {
    const h = this.hero;
    const cy = h.y + HERO.h / 2;
    for (const p of this.pickups) {
      if (p.taken || Math.abs(p.x - h.x) > 32 || Math.abs(p.y - cy) > 38) continue;
      p.taken = true;
      this.events.onSound("coin");
      if (p.kind === "coin") {
        this.burst(p.x, p.y, ["#fde047", "#fff7cc"], 7, 170);
        this.events.onPoints(COIN_POINTS);
      } else {
        this.burst(p.x, p.y, ["#fb7185", "#fecdd3"], 18, 220);
        this.events.onHeart();
      }
    }

    // Gai và lò xo ở ô dưới chân
    const col = Math.floor(h.x / TILE);
    const row = Math.floor((h.y + HERO.h - 6) / TILE);
    const t = this.tile(col, row);
    const depth = h.y + HERO.h - row * TILE;
    if (t === "^" && depth > TILE * 0.45) {
      this.hurt(h.dir === 1 ? -1 : 1);
    } else if (t === "s" && depth > TILE * 0.4 && h.vy >= 0) {
      h.vy = -SPRING_SPEED;
      h.grounded = false;
      h.stretch = 0.35;
      this.airJump = true;
      this.springs.set(`${col},${row}`, 0.35);
      this.events.onSound("spring");
    }
  }

  private nextGate() {
    return this.gates.find((g) => !g.opened);
  }

  private checkTriggers() {
    if (this.mode !== "play") return;
    const h = this.hero;
    const gate = this.nextGate();
    if (gate && h.x + HERO.w / 2 >= gate.x - 16) {
      h.x = gate.x - 16 - HERO.w / 2 - 1;
      h.vx = 0;
      this.mode = "gate";
      this.events.onGate();
    } else if (h.x > this.arenaX + 3.5 * TILE) {
      this.mode = "boss";
      this.resetInput();
      h.dir = 1;
      this.shake = 0.8;
      this.after(1, () => this.events.onBossTurn());
    }
  }

  private updateBoss(dt: number) {
    const b = this.boss;
    b.flash = Math.max(0, b.flash - dt * 2.5);
    b.attack = Math.max(0, b.attack - dt * 1.6);
    if (b.dying > 0) {
      b.dying -= dt;
      if (Math.random() < 0.5) {
        this.burst(
          b.x + (Math.random() - 0.5) * 120,
          GROUND_Y - Math.random() * 130,
          ["#fde047", this.world.slime, "#ffffff"],
          10,
          320,
        );
      }
      if (b.dying <= 0) {
        b.dead = true;
        this.burst(b.x, GROUND_Y - 70, ["#fde047", "#fbbf24", "#f472b6", "#67e8f9"], 120, 620);
        this.shake = 1;
        this.mode = "won";
        this.events.onWin();
      }
    }

    const s = this.shot;
    if (!s) return;
    s.t += dt / SHOT_TIME;
    if (s.t < 1) return;
    this.shot = null;
    if (s.from === "hero") {
      b.hp -= 1;
      b.flash = 1;
      this.shake = 0.6;
      this.events.onSound("stomp");
      this.burst(s.x1, s.y1, ["#fde047", "#ffffff", this.world.slime], 40, 420);
      if (b.hp <= 0) b.dying = 1.2;
      else this.after(1, () => this.events.onBossTurn());
    } else {
      this.hurt(-1);
      this.hero.vx = -260;
      this.after(2.4, () => this.mode === "boss" && this.events.onBossTurn());
    }
  }

  private hurt(push: 1 | -1) {
    const h = this.hero;
    if (this.time < h.hurtUntil) return;
    h.hurtUntil = this.time + INVULNERABLE;
    h.vx = push * 420;
    h.vy = -380;
    h.grounded = false;
    this.shake = 0.7;
    this.burst(h.x, h.y + 20, ["#ef4444", "#ffffff"], 16, 280);
    this.events.onSound("hurt");
    this.events.onHurt();
  }

  private fall() {
    const h = this.hero;
    h.hurtUntil = 0;
    this.hurt(1);
    h.x = this.safe.x;
    h.y = this.safe.y - 4;
    h.vx = 0;
    h.vy = 0;
  }

  resetInput() {
    this.input = { left: false, right: false, jump: false };
  }

  private burst(x: number, y: number, colors: string[], count: number, power: number) {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = (0.25 + Math.random() * 0.75) * power;
      const life = 0.35 + Math.random() * 0.5;
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - power * 0.35,
        life,
        max: life,
        size: 3 + Math.random() * 5,
        color: colors[i % colors.length],
        gravity: 900,
      });
    }
  }

  private updateParticles(dt: number) {
    for (const p of this.particles) {
      p.life -= dt;
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
    this.particles = this.particles.filter((p) => p.life > 0);
  }
}
