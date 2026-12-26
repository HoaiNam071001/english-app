import { RefObject, useEffect, useEffectEvent } from "react";

export type Ctx = CanvasRenderingContext2D;
export const TAU = Math.PI * 2;

/** Số giả ngẫu nhiên cố định theo vị trí, để cảnh vật không nhấp nháy giữa các khung hình. */
export const hash = (n: number) => {
  const s = Math.sin(n * 127.1) * 43758.5453;
  return s - Math.floor(s);
};

export const circle = (c: Ctx, x: number, y: number, r: number, color: string) => {
  c.fillStyle = color;
  c.beginPath();
  c.arc(x, y, r, 0, TAU);
  c.fill();
};

export const ellipse = (c: Ctx, x: number, y: number, rx: number, ry: number, color: string, rotate = 0) => {
  c.fillStyle = color;
  c.beginPath();
  c.ellipse(x, y, rx, ry, rotate, 0, TAU);
  c.fill();
};

export const box = (c: Ctx, x: number, y: number, w: number, h: number, r: number | number[], color: string) => {
  c.fillStyle = color;
  c.beginPath();
  c.roundRect(x, y, w, h, r);
  c.fill();
};

export const poly = (c: Ctx, points: [number, number][], color: string) => {
  c.fillStyle = color;
  c.beginPath();
  points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  c.closePath();
  c.fill();
};

export const label = (c: Ctx, text: string, x: number, y: number, size: number, color: string, weight = 700) => {
  c.fillStyle = color;
  c.font = `${weight} ${size}px system-ui, sans-serif`;
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.fillText(text, x, y);
};

/** Ngắt chữ thành các dòng không rộng quá `max` (font phải được đặt trước). */
export const wrapText = (c: Ctx, text: string, max: number, lines = 2) => {
  const out: string[] = [];
  for (const word of text.split(" ")) {
    const last = out[out.length - 1];
    if (last !== undefined && c.measureText(`${last} ${word}`).width <= max) out[out.length - 1] = `${last} ${word}`;
    else out.push(word);
  }
  return out.length <= lines ? out : [...out.slice(0, lines - 1), `${out[lines - 1]}…`];
};

export const slimeBody = (c: Ctx, w: number, h: number, color: string) => {
  c.fillStyle = color;
  c.beginPath();
  c.moveTo(-w / 2, 0);
  c.bezierCurveTo(-w * 0.58, -h * 0.75, -w * 0.3, -h, 0, -h);
  c.bezierCurveTo(w * 0.3, -h, w * 0.58, -h * 0.75, w / 2, 0);
  c.quadraticCurveTo(0, h * 0.12, -w / 2, 0);
  c.fill();
  ellipse(c, -w * 0.2, -h * 0.72, w * 0.11, h * 0.09, "rgba(255,255,255,.65)", -0.5);
};

export const verticalGradient = (c: Ctx, y0: number, y1: number, ...colors: string[]) => {
  const g = c.createLinearGradient(0, y0, 0, y1);
  colors.forEach((color, i) => g.addColorStop(i / (colors.length - 1), color));
  return g;
};

/** Chỉnh cỡ chữ cho vừa bề ngang rồi viết. */
export const fitLabel = (c: Ctx, text: string, x: number, y: number, max: number, size: number, color: string) => {
  c.font = `700 ${size}px system-ui, sans-serif`;
  const width = c.measureText(text).width;
  label(c, text, x, y, width > max ? Math.max(9, (size * max) / width) : size, color);
};

/**
 * Đặt thang đo sao cho sân chơi luôn rộng ít nhất `minW`, cao ít nhất `minH` đơn vị,
 * nhờ vậy cùng một cách bày cảnh dùng được cho cả màn hình ngang lẫn dọc.
 */
export const fitView = (c: Ctx, w: number, h: number, minW: number, minH: number) => {
  const scale = Math.min(w / minW, h / minH);
  c.setTransform(scale, 0, 0, scale, 0, 0);
  return { w: w / scale, h: h / scale };
};

/** Mảnh vụn bắn ra khi nổ, dùng chung cho các trò 2D. */
export class Debris {
  private list: {
    x: number;
    y: number;
    vx: number;
    vy: number;
    life: number;
    max: number;
    size: number;
    color: string;
  }[] = [];

  burst(x: number, y: number, colors: string[], count: number, power: number) {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * TAU;
      const speed = (0.25 + Math.random() * 0.75) * power;
      const life = 0.35 + Math.random() * 0.55;
      this.list.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - power * 0.3,
        life,
        max: life,
        size: 3 + Math.random() * 5,
        color: colors[i % colors.length],
      });
    }
  }

  update(dt: number, gravity = 700) {
    for (const p of this.list) {
      p.life -= dt;
      p.vy += gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
    this.list = this.list.filter((p) => p.life > 0);
  }

  draw(c: Ctx) {
    for (const p of this.list) {
      c.globalAlpha = Math.min(1, (p.life / p.max) * 1.6);
      circle(c, p.x, p.y, p.size * (0.4 + (0.6 * p.life) / p.max), p.color);
    }
    c.globalAlpha = 1;
  }
}

/** Hẹn giờ theo giờ chơi: đứng yên khi tạm dừng. */
export class Clock {
  time = 0;
  private timers: { at: number; run: () => void }[] = [];

  after(seconds: number, run: () => void) {
    this.timers.push({ at: this.time + seconds, run });
  }

  tick(dt: number) {
    this.time += dt;
    const due = this.timers.filter((t) => t.at <= this.time);
    if (!due.length) return;
    this.timers = this.timers.filter((t) => t.at > this.time);
    due.forEach((t) => t.run());
  }
}

/** Vòng vẽ canvas: tự khớp kích thước và gọi `frame` mỗi khung hình với kích thước thật (đã nhân tỉ lệ điểm ảnh). */
export const useCanvasLoop = (
  ref: RefObject<HTMLCanvasElement | null>,
  frame: (c: Ctx, w: number, h: number, dt: number) => void,
) => {
  const onFrame = useEffectEvent(frame);
  useEffect(() => {
    const el = ref.current!;
    const c = el.getContext("2d")!;
    const resize = () => {
      const ratio = Math.min(window.devicePixelRatio, 2);
      el.width = Math.round(el.clientWidth * ratio);
      el.height = Math.round(el.clientHeight * ratio);
    };
    const observer = new ResizeObserver(resize);
    observer.observe(el);
    resize();
    let last = performance.now();
    let raf = requestAnimationFrame(function loop(now) {
      raf = requestAnimationFrame(loop);
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      if (el.width && el.height) onFrame(c, el.width, el.height, dt);
    });
    return () => {
      cancelAnimationFrame(raf);
      observer.disconnect();
    };
  }, [ref]);
};

export const prefersCalm = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
