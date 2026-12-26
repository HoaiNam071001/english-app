import { ENEMY, HERO, IslandEngine } from "./engine";
import { GROUND_Y, IslandWorld, ROWS, TILE } from "./levels";

type Ctx = CanvasRenderingContext2D;

const VIEW_H = ROWS * TILE;
/** Màn hình hẹp vẫn phải thấy ít nhất chừng này bề ngang để kịp né phía trước. */
const MIN_VIEW_W = 560;
const TAU = Math.PI * 2;

/** Số giả ngẫu nhiên cố định theo vị trí, để cây cỏ không nhấp nháy giữa các khung hình. */
const hash = (n: number) => {
  const s = Math.sin(n * 127.1) * 43758.5453;
  return s - Math.floor(s);
};

const circle = (c: Ctx, x: number, y: number, r: number, color: string) => {
  c.fillStyle = color;
  c.beginPath();
  c.arc(x, y, r, 0, TAU);
  c.fill();
};

const ellipse = (c: Ctx, x: number, y: number, rx: number, ry: number, color: string, rotate = 0) => {
  c.fillStyle = color;
  c.beginPath();
  c.ellipse(x, y, rx, ry, rotate, 0, TAU);
  c.fill();
};

const box = (c: Ctx, x: number, y: number, w: number, h: number, r: number | number[], color: string) => {
  c.fillStyle = color;
  c.beginPath();
  c.roundRect(x, y, w, h, r);
  c.fill();
};

const poly = (c: Ctx, points: [number, number][], color: string) => {
  c.fillStyle = color;
  c.beginPath();
  points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  c.closePath();
  c.fill();
};

// ---------- Phông nền ----------

const drawSky = (c: Ctx, w: IslandWorld, vw: number, vh: number, camera: number, time: number) => {
  const sky = c.createLinearGradient(0, 0, 0, vh * 0.85);
  sky.addColorStop(0, w.sky[0]);
  sky.addColorStop(1, w.sky[1]);
  c.fillStyle = sky;
  c.fillRect(0, 0, vw, vh);

  if (w.night) {
    for (let i = 0; i < 70; i++) {
      c.globalAlpha = 0.35 + 0.5 * Math.abs(Math.sin(time * 0.9 + i));
      circle(c, hash(i) * vw, hash(i + 99) * vh * 0.55, 1 + hash(i + 7) * 1.4, "#fff");
    }
    c.globalAlpha = 1;
  }

  const sunX = vw * 0.76 - camera * 0.02;
  const sunY = vh * 0.2;
  const glow = c.createRadialGradient(sunX, sunY, 10, sunX, sunY, 170);
  glow.addColorStop(0, w.night ? "rgba(255,240,210,.5)" : "rgba(255,250,205,.95)");
  glow.addColorStop(1, "rgba(255,255,255,0)");
  c.fillStyle = glow;
  c.fillRect(sunX - 170, sunY - 170, 340, 340);
  circle(c, sunX, sunY, 40, w.night ? "#fdf0cf" : "#fff6b8");
  if (w.night) {
    circle(c, sunX - 12, sunY - 6, 7, "rgba(190,160,120,.35)");
    circle(c, sunX + 14, sunY + 12, 5, "rgba(190,160,120,.35)");
  }

  c.globalAlpha = w.night ? 0.16 : 0.88;
  for (let i = 0; i < 6; i++) {
    const span = vw + 320;
    const x = ((((hash(i + 3) * span + time * (7 + i) - camera * 0.09) % span) + span) % span) - 160;
    const y = vh * (0.07 + hash(i + 20) * 0.3);
    const s = 0.7 + hash(i + 40) * 0.6;
    ellipse(c, x, y, 62 * s, 19 * s, "#fff");
    circle(c, x - 20 * s, y - 13 * s, 21 * s, "#fff");
    circle(c, x + 13 * s, y - 18 * s, 27 * s, "#fff");
  }
  c.globalAlpha = 1;
};

const drawHills = (c: Ctx, w: IslandWorld, vw: number, vh: number, camera: number, base: number) => {
  w.hills.forEach((color, layer) => {
    const shift = camera * (0.14 + layer * 0.15) + layer * 700;
    const height = 215 - layer * 58;
    c.fillStyle = color;
    c.beginPath();
    c.moveTo(0, vh);
    for (let x = 0; x <= vw + 16; x += 16) {
      const p = (x + shift) * 0.006;
      const y = Math.sin(p) * 0.5 + Math.sin(p * 2.3 + layer) * 0.3 + Math.sin(p * 0.45) * 0.4;
      c.lineTo(x, base - height * (0.62 + y * 0.38));
    }
    c.lineTo(vw + 16, vh);
    c.fill();
  });
};

const drawAmbient = (c: Ctx, w: IslandWorld, vw: number, vh: number, camera: number, time: number) => {
  const wrap = (v: number, size: number) => ((v % size) + size) % size;
  for (let i = 0; i < 46; i++) {
    const a = hash(i + 200);
    const b = hash(i + 300);
    const parallax = camera * (0.5 + a * 0.5);
    if (w.ambient === "snow") {
      const x = wrap(a * vw + Math.sin(time + i) * 26 - parallax, vw);
      circle(c, x, wrap(b * vh + time * (45 + a * 55), vh), 1.8 + b * 3, "rgba(255,255,255,.92)");
    } else if (w.ambient === "ember") {
      const x = wrap(a * vw + Math.sin(time * 1.4 + i) * 20 - parallax, vw);
      c.globalAlpha = 0.45 + 0.5 * Math.abs(Math.sin(time * 3 + i));
      circle(c, x, vh - wrap(b * vh + time * (40 + a * 70), vh), 1.5 + b * 2.6, i % 2 ? "#ffb03a" : "#ff6a2b");
    } else if (w.ambient === "firefly") {
      if (i > 26) break;
      const x = wrap(a * vw + Math.sin(time * 0.7 + i) * 60 - parallax, vw);
      const y = vh * (0.3 + b * 0.5) + Math.cos(time * 0.9 + i * 2) * 34;
      c.globalAlpha = 0.25 + 0.75 * Math.abs(Math.sin(time * 1.6 + i));
      circle(c, x, y, 7, "rgba(217,249,157,.28)");
      circle(c, x, y, 2.6, "#ecfccb");
    } else {
      if (i > 24) break;
      const x = wrap(a * vw + time * (14 + a * 20) - parallax, vw);
      circle(c, x, vh * (0.2 + b * 0.6) + Math.sin(time + i) * 18, 2 + a * 1.6, "rgba(255,255,255,.75)");
    }
  }
  c.globalAlpha = 1;
};

// ---------- Địa hình ----------

const drawDecor = (c: Ctx, w: IslandWorld, col: number, x: number, y: number, time: number) => {
  const pick = hash(col * 3.7);
  if (pick > 0.55) return;
  const sway = Math.sin(time * 1.6 + col) * 2.5;
  // Cây lớn cách nhau ít nhất 4 ô để không chồng lên nhau
  const big = col % 4 === 0;
  switch (w.decor) {
    case "flower":
      if (big) {
        box(c, x + 18, y - 84, 13, 86, 5, "#8a5a34");
        circle(c, x + 24 + sway, y - 104, 36, "#2f9e55");
        circle(c, x + 2 + sway, y - 84, 25, "#38b161");
        circle(c, x + 48 + sway, y - 86, 27, "#46c26f");
        break;
      }
      c.strokeStyle = "#2f9e55";
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(x + 24, y);
      c.quadraticCurveTo(x + 24, y - 12, x + 24 + sway, y - 22);
      c.stroke();
      for (let k = 0; k < 5; k++) {
        const a = (k / 5) * TAU;
        circle(c, x + 24 + sway + Math.cos(a) * 6, y - 24 + Math.sin(a) * 6, 5, ["#f472b6", "#fff", "#c084fc"][col % 3]);
      }
      circle(c, x + 24 + sway, y - 24, 4, "#fbbf24");
      break;
    case "cactus": {
      const h = big ? 78 : 40;
      box(c, x + 16, y - h, 17, h + 2, [9, 9, 0, 0], "#3f9d5c");
      if (big) {
        box(c, x + 1, y - 54, 11, 28, 6, "#3f9d5c");
        box(c, x + 5, y - 36, 16, 10, 5, "#3f9d5c");
        box(c, x + 38, y - 64, 11, 32, 6, "#3f9d5c");
        box(c, x + 28, y - 42, 18, 10, 5, "#3f9d5c");
      }
      circle(c, x + 24, y - h, 6, "#f472b6");
      break;
    }
    case "pine": {
      const s = big ? 1.55 : 0.8;
      box(c, x + 20, y - 14 * s, 8, 15 * s, 2, "#7a5138");
      [0, 1, 2].forEach((k) => {
        const by = y - (12 + k * 19) * s;
        const hw = (28 - k * 6) * s;
        poly(c, [[x + 24 - hw, by], [x + 24 + hw, by], [x + 24, by - 30 * s]], "#2f7d6b");
        poly(c, [[x + 24 - hw * 0.45, by - 16 * s], [x + 24 + hw * 0.45, by - 16 * s], [x + 24, by - 30 * s]], "#fff");
      });
      break;
    }
    case "mushroom": {
      const s = big ? 2 : 0.9;
      const cap = ["#f472b6", "#22d3ee", "#a3e635"][col % 3];
      c.globalAlpha = 0.18 + 0.08 * Math.sin(time * 2 + col);
      circle(c, x + 24, y - 28 * s, 34 * s, cap);
      c.globalAlpha = 1;
      box(c, x + 24 - 5 * s, y - 24 * s, 10 * s, 25 * s, 4 * s, "#f5e9ff");
      c.fillStyle = cap;
      c.beginPath();
      c.arc(x + 24, y - 22 * s, 20 * s, Math.PI, 0);
      c.fill();
      circle(c, x + 24 - 8 * s, y - 31 * s, 3.4 * s, "#fff");
      circle(c, x + 24 + 7 * s, y - 28 * s, 2.6 * s, "#fff");
      break;
    }
    case "crystal": {
      const s = big ? 1.8 : 0.9;
      const color = ["#f97316", "#facc15", "#fb7185"][col % 3];
      c.globalAlpha = 0.22;
      circle(c, x + 24, y - 20 * s, 30 * s, color);
      c.globalAlpha = 1;
      poly(c, [[x + 24 - 9 * s, y], [x + 24 - 11 * s, y - 24 * s], [x + 24, y - 44 * s], [x + 24 + 9 * s, y - 22 * s], [x + 24 + 7 * s, y]], color);
      poly(c, [[x + 24, y - 44 * s], [x + 24 + 9 * s, y - 22 * s], [x + 24 + 7 * s, y], [x + 24, y]], "rgba(255,255,255,.3)");
    }
  }
};

const drawTiles = (c: Ctx, e: IslandEngine, from: number, to: number, bottom: number) => {
  const [top, soil, dark] = e.world.soil;
  for (let col = Math.max(0, from); col <= Math.min(to, e.cols - 1); col++) {
    for (let row = 0; row < ROWS; row++) {
      const t = e.tile(col, row);
      const x = col * TILE;
      const y = row * TILE;
      if (t === "#") {
        const surface = e.tile(col, row - 1) !== "#";
        // Đất kéo dài tới mép dưới màn hình
        const height = row === ROWS - 1 ? bottom - y : TILE;
        c.fillStyle = soil;
        c.fillRect(x, y, TILE + 1, height + 1);
        for (let k = 0; k < 3; k++) {
          const n = col * 31 + row * 17 + k;
          ellipse(c, x + 6 + hash(n) * 36, y + 14 + hash(n + 5) * 28, 4 + hash(n + 9) * 4, 3, dark);
        }
        for (const side of [-1, 1]) {
          if (e.tile(col + side, row) === "#") continue;
          c.fillStyle = dark;
          c.fillRect(side < 0 ? x : x + TILE - 6, y, 6, height);
        }
        if (surface) {
          box(c, x - 1, y - 5, TILE + 2, 18, [7, 7, 0, 0], top);
          c.fillStyle = top;
          for (let k = 0; k < 4; k++) {
            c.beginPath();
            c.arc(x + 6 + k * 12, y + 12, 6, 0, Math.PI);
            c.fill();
          }
          c.fillStyle = "rgba(255,255,255,.35)";
          c.fillRect(x, y - 4, TILE, 3);
        }
      } else if (t === "=") {
        const l = e.tile(col - 1, row) !== "=" ? 10 : 0;
        const r = e.tile(col + 1, row) !== "=" ? 10 : 0;
        box(c, x, y + 6, TILE, 13, [0, 0, r, l], dark);
        box(c, x, y - 2, TILE, 14, [l, r, r, l], top);
        c.fillStyle = "rgba(255,255,255,.4)";
        c.fillRect(x + l, y, TILE - l - r, 3);
      } else if (t === "B" || t === "?" || t === "x") {
        const gift = t === "?";
        box(c, x + 1, y + 1, TILE - 2, TILE - 2, 8, gift ? "#d97706" : dark);
        box(c, x + 3, y + 2, TILE - 6, TILE - 9, 7, gift ? "#fbbf24" : t === "x" ? dark : soil);
        c.fillStyle = "rgba(255,255,255,.3)";
        c.fillRect(x + 8, y + 5, TILE - 16, 4);
        if (gift) {
          c.fillStyle = "#7c2d12";
          c.font = "900 28px system-ui, sans-serif";
          c.textAlign = "center";
          c.textBaseline = "middle";
          c.fillText("?", x + TILE / 2, y + TILE / 2 + 1 + Math.sin(e.time * 4) * 2);
        }
      } else if (t === "^") {
        for (let k = 0; k < 3; k++) {
          poly(c, [[x + k * 16, y + TILE], [x + 8 + k * 16, y + 17], [x + 16 + k * 16, y + TILE]], "#cbd5e1");
          poly(c, [[x + 8 + k * 16, y + 17], [x + 16 + k * 16, y + TILE], [x + 9 + k * 16, y + TILE]], "#64748b");
        }
      } else if (t === "s") {
        const bounce = (e.springs.get(`${col},${row}`) ?? 0) * 40;
        const padY = y + 22 - bounce;
        c.strokeStyle = "#94a3b8";
        c.lineWidth = 5;
        c.beginPath();
        c.moveTo(x + 14, y + TILE);
        for (let k = 1; k <= 4; k++) c.lineTo(x + (k % 2 ? 34 : 14), y + TILE - ((TILE - 22 + bounce) * k) / 4);
        c.stroke();
        box(c, x + 4, padY - 4, TILE - 8, 11, 5, "#ef4444");
      }
    }
  }
};

const drawGate = (c: Ctx, x: number, open: number, time: number) => {
  const base = GROUND_Y;
  if (open < 1) {
    // Cột sáng cao tới trời để người chơi hiểu là không nhảy qua được
    const beam = c.createLinearGradient(0, base - 520, 0, base);
    beam.addColorStop(0, "rgba(192,132,252,0)");
    beam.addColorStop(1, "rgba(192,132,252,.75)");
    c.globalAlpha = (1 - open) * (0.75 + Math.sin(time * 5) * 0.15);
    c.fillStyle = beam;
    c.fillRect(x - 17, base - 520, 34, 520);
    c.globalAlpha = 1;
  }
  for (const side of [-1, 1]) {
    box(c, x + side * 40 - 13, base - 142, 26, 142, 5, "#57534e");
    box(c, x + side * 40 - 13, base - 142, 10, 142, 5, "#a8a29e");
    box(c, x + side * 40 - 18, base - 14, 36, 14, 4, "#78716c");
  }
  box(c, x - 64, base - 164, 128, 28, 9, "#78716c");
  box(c, x - 64, base - 164, 128, 10, 9, "#d6d3d1");
  circle(c, x, base - 174, 23, open > 0 ? "#16a34a" : "#7e22ce");
  circle(c, x, base - 174, 18, open > 0 ? "#4ade80" : "#c084fc");
  c.fillStyle = open > 0 ? "#052e16" : "#2e1065";
  c.font = "900 24px system-ui, sans-serif";
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.fillText(open > 0 ? "✓" : "?", x, base - 173);
};

// ---------- Nhân vật ----------

const drawHero = (c: Ctx, e: IslandEngine) => {
  const h = e.hero;
  if (e.mode !== "dead" && e.time < h.hurtUntil && Math.floor(e.time * 14) % 2) return;
  const running = Math.abs(h.vx) > 30 && h.grounded;
  const swing = running ? Math.sin(h.run) : 0;
  c.save();
  c.translate(h.x, h.y + HERO.h);
  if (e.mode === "dead") c.rotate(e.time * 6);
  c.scale(h.dir * (1 - h.stretch * 0.7), 1 + h.stretch);

  // Đuôi cáo
  const wag = Math.sin(e.time * 6) * 4;
  c.fillStyle = "#ea580c";
  c.beginPath();
  c.moveTo(-10, -12);
  c.quadraticCurveTo(-34, -6 + wag, -33, -32 + wag);
  c.quadraticCurveTo(-18, -24 + wag, -8, -20);
  c.fill();
  circle(c, -32, -30 + wag, 6, "#fff7ed");

  // Chân
  const leg = h.grounded ? swing * 8 : 5;
  ellipse(c, -6 + leg, -3, 7, 4.5, "#7c2d12");
  ellipse(c, 7 - leg, -3, 7, 4.5, "#7c2d12");

  // Thân + khăn
  ellipse(c, 0, -15, 14, 12.5, "#f97316");
  ellipse(c, 4, -12, 8, 8.5, "#fff7ed");
  c.fillStyle = "#0ea5e9";
  c.beginPath();
  c.moveTo(-6, -26);
  c.quadraticCurveTo(-20, -28 - Math.abs(h.vx) * 0.02, -26, -20 + Math.sin(e.time * 9) * 4);
  c.lineTo(-20, -16 + Math.sin(e.time * 9) * 3);
  c.quadraticCurveTo(-14, -22, -5, -21);
  c.fill();
  box(c, -11, -28, 24, 7, 3.5, "#38bdf8");

  // Đầu
  poly(c, [[-14, -42], [-13, -60], [-2, -48]], "#ea580c");
  poly(c, [[14, -42], [14, -60], [3, -48]], "#ea580c");
  poly(c, [[-11, -45], [-11, -54], [-5, -48]], "#fecaca");
  poly(c, [[12, -45], [12, -54], [6, -48]], "#fecaca");
  ellipse(c, 0, -38, 17, 14, "#f97316");
  ellipse(c, 7, -33, 11, 8, "#fff7ed");
  circle(c, 16, -35, 3, "#1c1917");
  if (Math.sin(e.time * 1.3) > 0.985) {
    c.fillStyle = "#1c1917";
    c.fillRect(0, -41, 5, 2);
    c.fillRect(9, -41, 5, 2);
  } else {
    ellipse(c, 2, -41, 2.7, 4, "#1c1917");
    ellipse(c, 11, -41, 2.7, 4, "#1c1917");
    circle(c, 3, -42.5, 1.1, "#fff");
    circle(c, 12, -42.5, 1.1, "#fff");
  }
  c.restore();
};

const drawSlimeBody = (c: Ctx, w: number, h: number, color: string) => {
  c.fillStyle = color;
  c.beginPath();
  c.moveTo(-w / 2, 0);
  c.bezierCurveTo(-w * 0.58, -h * 0.75, -w * 0.3, -h, 0, -h);
  c.bezierCurveTo(w * 0.3, -h, w * 0.58, -h * 0.75, w / 2, 0);
  c.quadraticCurveTo(0, h * 0.12, -w / 2, 0);
  c.fill();
  ellipse(c, -w * 0.2, -h * 0.72, w * 0.11, h * 0.09, "rgba(255,255,255,.65)", -0.5);
};

const drawEnemies = (c: Ctx, e: IslandEngine) => {
  for (const m of e.enemies) {
    if (m.dead && m.squash <= 0) continue;
    c.save();
    c.translate(m.x, m.y + ENEMY.h / 2);
    c.scale(-m.dir, 1);
    if (m.kind === "slime") {
      const wobble = m.dead ? 0.7 : Math.sin(e.time * 7 + m.x * 0.02) * 0.09;
      c.scale(1 + wobble, 1 - wobble);
      drawSlimeBody(c, ENEMY.w + 6, ENEMY.h + 4, e.world.slime);
      ellipse(c, -9, -17, 4.5, 6, "#fff");
      ellipse(c, 5, -17, 4.5, 6, "#fff");
      circle(c, -10, -16, 2.6, "#1c1917");
      circle(c, 4, -16, 2.6, "#1c1917");
    } else {
      const flap = m.dead ? 0 : Math.sin(e.time * 16) * 15;
      for (const s of [-1, 1]) {
        c.fillStyle = "#4c1d95";
        c.beginPath();
        c.moveTo(s * 8, -18);
        c.quadraticCurveTo(s * 24, -38 + flap, s * 40, -18 + flap);
        c.quadraticCurveTo(s * 28, -16 + flap * 0.5, s * 22, -8 + flap * 0.4);
        c.quadraticCurveTo(s * 14, -12, s * 8, -8);
        c.fill();
        poly(c, [[s * 4, -28], [s * 12, -39], [s * 13, -24]], "#6d28d9");
      }
      circle(c, 0, -17, 14, "#7c3aed");
      circle(c, -5, -19, 4, "#fde047");
      circle(c, 5, -19, 4, "#fde047");
      circle(c, -5, -18, 1.8, "#1c1917");
      circle(c, 5, -18, 1.8, "#1c1917");
      poly(c, [[-4, -10], [-1, -10], [-2.5, -5]], "#fff");
      poly(c, [[4, -10], [1, -10], [2.5, -5]], "#fff");
    }
    c.restore();
  }
};

const drawBoss = (c: Ctx, e: IslandEngine) => {
  const b = e.boss;
  if (b.dead) return;
  const breathe = Math.sin(e.time * 3) * 0.045;
  const jolt = b.dying > 0 || b.flash > 0.5 ? (Math.random() - 0.5) * 12 : 0;
  c.save();
  c.translate(b.x - b.attack * 34 + jolt, GROUND_Y);
  c.scale(1 + breathe, 1 - breathe + b.attack * 0.14);
  ellipse(c, 0, 2, 92, 9, "rgba(0,0,0,.25)");
  drawSlimeBody(c, 172, 136, e.world.slime);
  // Vương miện
  poly(
    c,
    [[-40, -128], [-46, -172], [-22, -148], [0, -180], [22, -148], [46, -172], [40, -128]],
    "#fbbf24",
  );
  box(c, -41, -136, 82, 13, 4, "#f59e0b");
  circle(c, 0, -152, 6, "#ef4444");
  circle(c, -27, -146, 4, "#38bdf8");
  circle(c, 27, -146, 4, "#38bdf8");
  // Mặt cau có
  for (const s of [-1, 1]) {
    ellipse(c, s * 28 - 6, -78, 15, 18, "#fff");
    circle(c, s * 28 - 11, -75, 7.5, "#1c1917");
    c.strokeStyle = "#1c1917";
    c.lineWidth = 7;
    c.lineCap = "round";
    c.beginPath();
    c.moveTo(s * 45 - 6, -108);
    c.lineTo(s * 12 - 6, -96);
    c.stroke();
  }
  c.fillStyle = "#450a0a";
  c.beginPath();
  c.ellipse(-6, -36, 27, 9 + b.attack * 13, 0, 0, TAU);
  c.fill();
  poly(c, [[-26, -42], [-16, -42], [-21, -31]], "#fff");
  poly(c, [[14, -42], [4, -42], [9, -31]], "#fff");
  if (b.flash > 0) {
    c.globalAlpha = b.flash * 0.8;
    drawSlimeBody(c, 172, 136, "#fff");
    c.globalAlpha = 1;
  }
  c.restore();

  if (e.mode !== "boss") return;
  const w = 180;
  const y = GROUND_Y - 218;
  box(c, b.x - w / 2 - 4, y - 4, w + 8, 22, 11, "rgba(15,23,42,.85)");
  if (b.hp > 0) box(c, b.x - w / 2, y, (w * b.hp) / b.max, 14, 7, "#ef4444");
  c.strokeStyle = "rgba(15,23,42,.85)";
  c.lineWidth = 3;
  for (let i = 1; i < b.max; i++) {
    c.beginPath();
    c.moveTo(b.x - w / 2 + (w * i) / b.max, y);
    c.lineTo(b.x - w / 2 + (w * i) / b.max, y + 14);
    c.stroke();
  }
};

const star = (c: Ctx, x: number, y: number, r: number, rotate: number, color: string) => {
  const points = Array.from({ length: 10 }, (_, i): [number, number] => {
    const a = rotate + (i / 10) * TAU;
    const d = i % 2 ? r * 0.46 : r;
    return [x + Math.cos(a) * d, y + Math.sin(a) * d];
  });
  poly(c, points, color);
};

const drawShot = (c: Ctx, e: IslandEngine) => {
  const s = e.shot;
  if (!s) return;
  const x = s.x0 + (s.x1 - s.x0) * s.t;
  const y = s.y0 + (s.y1 - s.y0) * s.t - Math.sin(s.t * Math.PI) * 70;
  const hero = s.from === "hero";
  c.globalAlpha = 0.35;
  circle(c, x, y, 32, hero ? "#fde047" : "#fb923c");
  c.globalAlpha = 1;
  if (hero) {
    star(c, x, y, 23, e.time * 9, "#f59e0b");
    star(c, x, y, 17, e.time * 9, "#fef08a");
  } else {
    circle(c, x, y, 19, "#ea580c");
    circle(c, x, y, 11, "#fde047");
  }
};

const drawPickups = (c: Ctx, e: IslandEngine, left: number, right: number) => {
  for (const p of e.pickups) {
    if (p.taken || p.x < left || p.x > right) continue;
    const y = p.y + Math.sin(e.time * 3 + p.x * 0.02) * 4;
    if (p.kind === "coin") {
      const turn = Math.abs(Math.cos(e.time * 3 + p.x * 0.01));
      ellipse(c, p.x, y, 3 + 11 * turn, 14, "#d97706");
      ellipse(c, p.x, y, 1.5 + 9 * turn, 11.5, "#fde047");
      ellipse(c, p.x, y, 4 * turn, 7, "#fbbf24");
    } else {
      const s = 1 + Math.sin(e.time * 5) * 0.09;
      c.save();
      c.translate(p.x, y);
      c.scale(s, s);
      c.globalAlpha = 0.3;
      circle(c, 0, 0, 25, "#fecdd3");
      c.globalAlpha = 1;
      c.fillStyle = "#f43f5e";
      c.beginPath();
      c.moveTo(0, 15);
      c.bezierCurveTo(-28, -4, -14, -22, 0, -8);
      c.bezierCurveTo(14, -22, 28, -4, 0, 15);
      c.fill();
      circle(c, -7, -7, 3, "rgba(255,255,255,.8)");
      c.restore();
    }
  }
};

/** Vẽ trọn 1 khung hình. `w`, `h` là kích thước thật của canvas (đã nhân tỉ lệ điểm ảnh). */
export const drawIsland = (c: Ctx, e: IslandEngine, w: number, h: number, dt: number, calm: boolean) => {
  const scale = Math.min(h / VIEW_H, w / MIN_VIEW_W);
  const vw = w / scale;
  const vh = h / scale;
  // Màn dọc cao hơn bản đồ: phần dư chia cho trời (nhiều) và lòng đất (ít)
  const offsetY = (vh - VIEW_H) * 0.72;

  // Vào trận trùm thì khoá máy quay để thấy cả hai
  const target =
    e.mode === "boss" || e.mode === "won"
      ? (e.hero.x + e.boss.x) / 2 - vw / 2
      : e.hero.x - vw * 0.4 + e.hero.dir * 40;
  const goal = Math.max(0, Math.min(target, e.width - vw));
  e.camera.x += (goal - e.camera.x) * Math.min(1, dt * 5);
  const camera = e.camera.x;

  c.setTransform(scale, 0, 0, scale, 0, 0);
  drawSky(c, e.world, vw, vh, camera, e.time);
  drawHills(c, e.world, vw, vh, camera, offsetY + GROUND_Y + 20);

  const jolt = calm ? 0 : e.shake * 9;
  c.save();
  c.translate(-camera + (Math.random() - 0.5) * jolt, offsetY + (Math.random() - 0.5) * jolt);
  const from = Math.floor(camera / TILE) - 1;
  const to = Math.ceil((camera + vw) / TILE) + 1;
  for (let col = from; col <= to; col++) {
    const row = ROWS - 2;
    if (e.tile(col, row) === "#" && !"^sB".includes(e.tile(col, row - 1))) {
      drawDecor(c, e.world, col, col * TILE, row * TILE, e.time);
    }
  }
  drawTiles(c, e, from, to, vh - offsetY);
  e.gates.forEach((g) => drawGate(c, g.x, g.open, e.time));
  drawPickups(c, e, camera - 40, camera + vw + 40);
  drawEnemies(c, e);
  drawBoss(c, e);
  drawHero(c, e);
  drawShot(c, e);
  for (const p of e.particles) {
    c.globalAlpha = Math.min(1, (p.life / p.max) * 1.6);
    circle(c, p.x, p.y, p.size * (0.4 + (0.6 * p.life) / p.max), p.color);
  }
  c.globalAlpha = 1;
  c.restore();
  drawAmbient(c, e.world, vw, vh, camera, e.time);
};
