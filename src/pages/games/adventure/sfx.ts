import { STORAGE_KEY } from "@/constants";

/** Âm thanh trò chơi tạo thẳng bằng Web Audio nên không phải tải file nào. */
type Note = [freq: number, start: number, length: number, type?: OscillatorType, slideTo?: number];

const SOUNDS = {
  jump: [[320, 0, 0.16, "square", 620]],
  coin: [
    [988, 0, 0.07, "square"],
    [1319, 0.07, 0.16, "square"],
  ],
  stomp: [[260, 0, 0.14, "triangle", 90]],
  spring: [[240, 0, 0.26, "sine", 900]],
  hurt: [[220, 0, 0.3, "sawtooth", 70]],
  laser: [[1400, 0, 0.18, "sawtooth", 180]],
  swoosh: [[520, 0, 0.1, "sine", 760]],
  correct: [
    [659, 0, 0.1, "triangle"],
    [784, 0.09, 0.1, "triangle"],
    [1047, 0.18, 0.24, "triangle"],
  ],
  wrong: [
    [233, 0, 0.16, "sawtooth"],
    [175, 0.15, 0.28, "sawtooth"],
  ],
  win: [
    [523, 0, 0.13, "triangle"],
    [659, 0.13, 0.13, "triangle"],
    [784, 0.26, 0.13, "triangle"],
    [1047, 0.39, 0.5, "triangle"],
  ],
  lose: [
    [392, 0, 0.2, "triangle"],
    [330, 0.2, 0.2, "triangle"],
    [262, 0.4, 0.5, "triangle"],
  ],
} satisfies Record<string, Note[]>;

export type SoundName = keyof typeof SOUNDS;

const VOLUME = 0.06;
let ctx: AudioContext | null = null;
let muted = localStorage.getItem(STORAGE_KEY.GAME_MUTED) === "true";

export const isMuted = () => muted;

export const setMuted = (value: boolean) => {
  muted = value;
  localStorage.setItem(STORAGE_KEY.GAME_MUTED, String(value));
};

export const sfx = (name: SoundName) => {
  if (muted) return;
  try {
    ctx ??= new AudioContext();
    if (ctx.state === "suspended") void ctx.resume();
    for (const [freq, start, length, type = "sine", slideTo] of SOUNDS[name] as Note[]) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const t0 = ctx.currentTime + start;
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t0);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + length);
      gain.gain.setValueAtTime(VOLUME, t0);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + length);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + length);
    }
  } catch {
    // Trình duyệt chặn âm thanh thì chơi không tiếng, không ảnh hưởng lượt chơi
  }
};
