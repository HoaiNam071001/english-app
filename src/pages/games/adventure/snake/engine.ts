import { shuffle } from "../../utils";
import { box, circle, Clock, Ctx, Debris, ellipse, hash, label } from "../canvas";
import { SnakeWorld } from "./worlds";

export type Direction = "up" | "down" | "left" | "right";

interface Cell {
  x: number;
  y: number;
}

interface Tile extends Cell {
  letter: string;
  color: string;
  born: number;
}

export interface SnakeEvents {
  /** Ăn trúng chữ kế tiếp; `done` = xong cả từ. */
  onLetter: (done: boolean) => void;
  onWrongLetter: (letter: string) => void;
  onCrash: () => void;
}

const STEP: Record<Direction, Cell> = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};
const TILE_COLORS = ["#0369a1", "#6d28d9", "#b45309", "#be185d", "#0f766e", "#c2410c", "#4338ca"];
const START_LENGTH = 3;
const CELL = 40;

/** Rắn săn chữ: ăn các chữ cái theo đúng thứ tự của từ. */
export class SnakeEngine {
  readonly cols: number;
  readonly rows: number;
  readonly clock = new Clock();
  private body: Cell[] = [];
  private previous: Cell[] = [];
  private rocks: Cell[] = [];
  private tiles: Tile[] = [];
  private debris = new Debris();
  private letters: string[] = [];
  private index = 0;
  private direction: Direction = "right";
  private turns: Direction[] = [];
  private grow = 0;
  private elapsed = 0;
  private flash = 0;
  /** ready: đứng yên chờ người chơi bấm hướng đầu tiên. */
  mode: "idle" | "ready" | "run" = "idle";

  constructor(
    private world: SnakeWorld,
    private options: { step: number; portrait: boolean; solidWalls: boolean; showNext: boolean },
    private events: SnakeEvents,
  ) {
    [this.cols, this.rows] = options.portrait ? [11, 15] : [17, 11];
    this.resetBody();
    const inTheWay = (x: number, y: number) => y === this.midRow || (x + y) % 2 === 0;
    const spots = shuffle(
      Array.from({ length: this.cols * this.rows }, (_, i) => ({ x: i % this.cols, y: Math.floor(i / this.cols) })),
    ).filter((s) => !inTheWay(s.x, s.y) && s.x > 0 && s.y > 0 && s.x < this.cols - 1 && s.y < this.rows - 1);
    // Đá không đứng sát nhau để không tạo ngõ cụt
    for (const s of spots) {
      if (this.rocks.length >= world.rocks) break;
      if (this.rocks.every((r) => Math.abs(r.x - s.x) > 1 || Math.abs(r.y - s.y) > 1)) this.rocks.push(s);
    }
  }

  private get midRow() {
    return Math.floor(this.rows / 2);
  }

  /** Bắt đầu 1 từ mới (chỉ gồm các chữ cái a–z). */
  startWord(letters: string[], decoys: string[]) {
    this.letters = letters;
    this.index = 0;
    this.tiles = [];
    this.resetBody();
    [...letters, ...decoys].forEach((letter) => this.addTile(letter));
    this.mode = "ready";
  }

  turn(direction: Direction) {
    if (this.mode === "idle") return;
    const last = this.turns[this.turns.length - 1] ?? this.direction;
    const [a, b] = [STEP[last], STEP[direction]];
    const opposite = a.x + b.x === 0 && a.y + b.y === 0;
    if (this.mode === "ready") {
      // Rắn đang quay mặt sang phải: bấm trái thì bỏ qua
      if (opposite) return;
      this.mode = "run";
      this.elapsed = this.options.step;
    }
    if (opposite || last === direction || this.turns.length >= 2) return;
    this.turns.push(direction);
  }

  /** Dừng lại (hết từ, sai quá số lần, hết mạng). */
  stop() {
    this.mode = "idle";
    this.previous = this.body;
  }

  cheer() {
    this.body.forEach((s, i) =>
      this.clock.after(i * 0.03, () => this.burst(s, ["#fde047", "#4ade80", "#ffffff"], 8, 260)),
    );
    this.tiles = [];
  }

  private resetBody() {
    const y = this.midRow;
    this.body = Array.from({ length: START_LENGTH }, (_, i) => ({ x: START_LENGTH - i, y }));
    this.previous = this.body;
    this.direction = "right";
    this.turns = [];
    this.grow = 0;
    this.elapsed = 0;
  }

  private addTile(letter: string) {
    const free: Cell[] = [];
    for (let y = 0; y < this.rows; y++) {
      for (let x = 0; x < this.cols; x++) {
        const near = this.body.some((s) => Math.abs(s.x - x) + Math.abs(s.y - y) < 3);
        // Chừa đường thẳng phía trước lúc xuất phát
        const lane = this.mode !== "run" && y === this.midRow && x < 9;
        const taken = [...this.rocks, ...this.tiles].some((s) => s.x === x && s.y === y);
        if (!near && !lane && !taken) free.push({ x, y });
      }
    }
    const spot = shuffle(free)[0];
    if (!spot) return;
    this.tiles.push({
      ...spot,
      letter,
      color: TILE_COLORS[Math.floor(Math.random() * TILE_COLORS.length)],
      born: this.clock.time,
    });
  }

  private burst(cell: Cell, colors: string[], count: number, power: number) {
    this.debris.burst((cell.x + 0.5) * CELL, (cell.y + 0.5) * CELL, colors, count, power);
  }

  update(dt: number) {
    this.clock.tick(dt);
    this.debris.update(dt, 300);
    this.flash = Math.max(0, this.flash - dt * 2);
    if (this.mode !== "run") return;
    this.elapsed += dt;
    if (this.elapsed < this.options.step) return;
    this.elapsed -= this.options.step;
    this.advance();
  }

  private advance() {
    this.direction = this.turns.shift() ?? this.direction;
    const { x, y } = STEP[this.direction];
    const head = { x: this.body[0].x + x, y: this.body[0].y + y };
    const outside = head.x < 0 || head.y < 0 || head.x >= this.cols || head.y >= this.rows;
    if (!this.options.solidWalls) {
      head.x = (head.x + this.cols) % this.cols;
      head.y = (head.y + this.rows) % this.rows;
    }
    const hit = (cells: Cell[]) => cells.some((s) => s.x === head.x && s.y === head.y);
    const tail = this.grow ? this.body : this.body.slice(0, -1);
    if ((outside && this.options.solidWalls) || hit(this.rocks) || hit(tail)) {
      this.burst(this.body[0], ["#ef4444", "#fde047", "#ffffff"], 30, 420);
      this.flash = 1;
      this.resetBody();
      this.mode = "ready";
      this.clearStart();
      this.events.onCrash();
      return;
    }

    this.previous = this.body;
    this.body = [head, ...tail];
    this.grow = 0;
    const tile = this.tiles.find((s) => s.x === head.x && s.y === head.y);
    if (!tile) return;
    this.tiles = this.tiles.filter((s) => s !== tile);
    if (tile.letter === this.letters[this.index]) {
      this.index += 1;
      this.grow = 1;
      this.burst(head, [tile.color, "#fde047", "#ffffff"], 16, 300);
      const done = this.index === this.letters.length;
      if (done) this.stop();
      this.events.onLetter(done);
    } else {
      this.flash = 1;
      this.burst(head, ["#ef4444", "#7f1d1d"], 18, 320);
      this.addTile(tile.letter);
      this.events.onWrongLetter(tile.letter);
    }
  }

  /** Dời các chữ nằm trên chỗ rắn hồi sinh. */
  private clearStart() {
    const blocked = this.tiles.filter((s) => s.y === this.midRow && s.x < 8);
    this.tiles = this.tiles.filter((s) => !blocked.includes(s));
    blocked.forEach((s) => this.addTile(s.letter));
  }

  // ---------- Vẽ ----------

  draw(c: Ctx, w: number, h: number) {
    const { cols, rows, world } = this;
    const time = this.clock.time;
    const scale = Math.min(w / (cols + 0.8), h / (rows + 0.8)) / CELL;
    const [bw, bh] = [cols * CELL, rows * CELL];
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.fillStyle = world.frame;
    c.fillRect(0, 0, w, h);
    c.setTransform(scale, 0, 0, scale, (w - bw * scale) / 2, (h - bh * scale) / 2);

    box(c, -7, -7, bw + 14, bh + 14, 16, this.options.solidWalls ? "#ef4444" : "rgba(255,255,255,.35)");
    c.save();
    c.beginPath();
    c.roundRect(0, 0, bw, bh, 10);
    c.clip();
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        c.fillStyle = world.field[(x + y) % 2];
        c.fillRect(x * CELL, y * CELL, CELL + 0.5, CELL + 0.5);
        const seed = hash(x * 31 + y * 7);
        if (seed > 0.86) this.drawFlower(c, (x + 0.5) * CELL, (y + 0.5) * CELL, seed);
      }
    }
    this.rocks.forEach((r) => this.drawRock(c, r));
    this.tiles.forEach((tile) => this.drawTile(c, tile, time));
    this.drawSnake(c, time);
    this.debris.draw(c);
    if (this.flash > 0) {
      c.fillStyle = `rgba(239,68,68,${this.flash * 0.3})`;
      c.fillRect(0, 0, bw, bh);
    }
    c.restore();
  }

  private drawFlower(c: Ctx, x: number, y: number, seed: number) {
    const color = ["#ffffff", "#fde047", "#f9a8d4", "#a5f3fc"][Math.floor(seed * 1000) % 4];
    c.globalAlpha = 0.55;
    for (let i = 0; i < 5; i++) circle(c, x + Math.cos(i * 1.257) * 5, y + Math.sin(i * 1.257) * 5, 3.4, color);
    circle(c, x, y, 2.6, "#f59e0b");
    c.globalAlpha = 1;
  }

  private drawRock(c: Ctx, { x, y }: Cell) {
    const [cx, cy] = [(x + 0.5) * CELL, (y + 0.5) * CELL];
    ellipse(c, cx, cy + 14, 17, 5, "rgba(0,0,0,.25)");
    box(c, cx - 17, cy - 15, 34, 31, [16, 14, 8, 10], this.world.rock);
    ellipse(c, cx - 6, cy - 7, 6, 3.6, "rgba(255,255,255,.5)", -0.5);
  }

  private drawTile(c: Ctx, tile: Tile, time: number) {
    const age = Math.min(1, (time - tile.born) * 4);
    const next = this.options.showNext && tile.letter === this.letters[this.index];
    const bob = Math.sin(time * 3 + tile.x * 1.3 + tile.y) * 1.6;
    c.save();
    c.translate((tile.x + 0.5) * CELL, (tile.y + 0.5) * CELL + bob);
    c.scale(age, age);
    if (next) {
      c.globalAlpha = 0.55 + Math.sin(time * 6) * 0.3;
      circle(c, 0, 0, 25, "#fde047");
      c.globalAlpha = 1;
    }
    box(c, -17, -14, 34, 33, 9, "rgba(0,0,0,.25)");
    box(c, -17, -17, 34, 34, 9, tile.color);
    box(c, -17, -17, 34, 12, [9, 9, 3, 3], "rgba(255,255,255,.2)");
    label(c, tile.letter.toUpperCase(), 0, 1, 24, "#fff", 800);
    c.restore();
  }

  private drawSnake(c: Ctx, time: number) {
    const f = this.mode === "run" ? Math.min(1, this.elapsed / this.options.step) : 1;
    const at = (i: number) => {
      const to = this.body[i];
      const from = this.previous[i] ?? this.previous[this.previous.length - 1] ?? to;
      // Đi xuyên tường: không kéo ngang qua cả sân
      const far = Math.abs(from.x - to.x) > 1 || Math.abs(from.y - to.y) > 1;
      const k = far ? 1 : f;
      return { x: (from.x + (to.x - from.x) * k + 0.5) * CELL, y: (from.y + (to.y - from.y) * k + 0.5) * CELL };
    };
    const points = this.body.map((_, i) => at(i));
    const [headColor, tailColor] = this.world.snake;
    for (let i = points.length - 1; i >= 0; i--) {
      const p = points[i];
      const r = i === 0 ? 18 : Math.max(9, 16 - i * 0.45);
      const q = points[i + 1];
      const color = i % 2 ? tailColor : headColor;
      if (q && Math.hypot(p.x - q.x, p.y - q.y) < CELL * 1.6) circle(c, (p.x + q.x) / 2, (p.y + q.y) / 2, r * 0.92, color);
      circle(c, p.x, p.y, r, i === 0 ? headColor : color);
      if (i) circle(c, p.x - r * 0.3, p.y - r * 0.35, r * 0.25, "rgba(255,255,255,.5)");
    }

    const head = points[0];
    const d = STEP[this.direction];
    c.save();
    c.translate(head.x, head.y);
    c.rotate(Math.atan2(d.y, d.x));
    if (Math.sin(time * 5) > 0.2) {
      box(c, 16, -1.5, 11, 3, 1.5, "#ef4444");
    }
    for (const side of [-1, 1]) {
      circle(c, 5, side * 8, 6.2, "#fff");
      circle(c, 7, side * 8, 3.2, "#0f172a");
    }
    c.restore();
  }
}
