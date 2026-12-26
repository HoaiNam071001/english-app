/**
 * Bản đồ màn chơi, ghép từ các đoạn vẽ bằng chữ.
 * # đất · B gạch · ? hộp quà · = bục nhảy xuyên từ dưới lên · ^ gai · s lò xo
 * o xu · h tim · e slime · f dơi · G cổng câu hỏi
 */
export const TILE = 48;
export const ROWS = 12;

const GROUND = 2;

/** Đoạn bản đồ, viết từ dưới mặt trời xuống đất; các hàng trống phía trên tự thêm. */
const CHUNKS = {
  start: [
    "..............",
    ".......ooo....",
    "..............",
    "##############",
    "##############",
  ],
  meadow: [
    ".......ooo........",
    "......=====.......",
    "..................",
    "..o.o......e...o..",
    "##################",
    "##################",
  ],
  pit: [
    ".......o........",
    "......o.o.......",
    "................",
    "..o..........o..",
    "######...#######",
    "######...#######",
  ],
  stairs: [
    "...........oo......",
    "..........BBB......",
    ".......BBB.........",
    "....BBB............",
    ".............e.....",
    "###################",
    "###################",
  ],
  spikes: [
    ".....oo......oo....",
    "...................",
    ".....^^......^^....",
    "###################",
    "###################",
  ],
  spring: [
    ".......ooooo.....",
    ".......=====.....",
    ".................",
    ".................",
    ".................",
    "...s........e....",
    "#################",
    "#################",
  ],
  islands: [
    "........oo.........",
    ".......===.........",
    "....==......==.....",
    "...................",
    "###............####",
    "###............####",
  ],
  gifts: [
    ".....B?B?B........",
    "..................",
    "..................",
    "...e..........e...",
    "##################",
    "##################",
  ],
  bats: [
    "...................",
    ".....f.......f.....",
    "...................",
    "...o....^^....o....",
    "###################",
    "###################",
  ],
  wall: [
    ".......oo.........",
    "..................",
    ".......BB.........",
    ".......BB....o....",
    "...o...BB..e......",
    "##################",
    "##################",
  ],
  doublePit: [
    "......o.......o......",
    "...........f.........",
    ".....................",
    ".....................",
    "#####...#####...#####",
    "#####...#####...#####",
  ],
  heart: [
    "......h.......",
    "....=====.....",
    "..............",
    "..o.......o...",
    "##############",
    "##############",
  ],
  gate: [
    "..........",
    ".....G....",
    "##########",
    "##########",
  ],
  arena: [
    "....................",
    "....................",
    "####################",
    "####################",
  ],
} satisfies Record<string, string[]>;

type ChunkName = keyof typeof CHUNKS;

export interface IslandWorld {
  id: string;
  sky: [string, string];
  hills: [string, string, string];
  /** Mặt đất, đất, viền tối. */
  soil: [string, string, string];
  ambient: "pollen" | "snow" | "firefly" | "ember";
  decor: "flower" | "cactus" | "pine" | "mushroom" | "crystal";
  /** Màu slime và vua slime. */
  slime: string;
  night: boolean;
  slimeSpeed: number;
  /** Các đoạn đường nằm giữa những cổng câu hỏi. */
  path: ChunkName[][];
  bossHp: number;
}

export const ISLAND_WORLDS: IslandWorld[] = [
  {
    id: "meadow",
    sky: ["#3fb6f5", "#d8f5ff"],
    hills: ["#a5e3b0", "#74cf83", "#45b264"],
    soil: ["#5fd35f", "#a8693c", "#7d4a28"],
    ambient: "pollen",
    decor: "flower",
    slime: "#f472b6",
    night: false,
    slimeSpeed: 50,
    path: [["meadow"], ["pit", "gifts"], ["stairs", "heart"]],
    bossHp: 2,
  },
  {
    id: "desert",
    sky: ["#ff7e5f", "#ffe3a8"],
    hills: ["#f9c784", "#eb9a62", "#cf7550"],
    soil: ["#ffdc7c", "#d9944a", "#ab6a30"],
    ambient: "pollen",
    decor: "cactus",
    slime: "#2dd4bf",
    night: false,
    slimeSpeed: 60,
    path: [["spikes"], ["spring"], ["islands", "heart"], ["gifts", "pit"]],
    bossHp: 2,
  },
  {
    id: "snow",
    sky: ["#5b95f5", "#e8f5ff"],
    hills: ["#d3e6ff", "#aed0f8", "#82b2e8"],
    soil: ["#ffffff", "#7f9fca", "#5b7aa8"],
    ambient: "snow",
    decor: "pine",
    slime: "#818cf8",
    night: false,
    slimeSpeed: 70,
    path: [["bats"], ["wall", "pit"], ["islands", "heart"], ["spring", "spikes"]],
    bossHp: 3,
  },
  {
    id: "forest",
    sky: ["#160f45", "#7443a8"],
    hills: ["#54348f", "#3d2577", "#2a195d"],
    soil: ["#36d6b0", "#51317a", "#371f58"],
    ambient: "firefly",
    decor: "mushroom",
    slime: "#a3e635",
    night: true,
    slimeSpeed: 80,
    path: [["doublePit"], ["wall", "bats"], ["stairs", "spikes"], ["islands", "heart"], ["gifts", "doublePit"]],
    bossHp: 3,
  },
  {
    id: "volcano",
    sky: ["#25060f", "#ff6b35"],
    hills: ["#8a2431", "#611827", "#3d101d"],
    soil: ["#ff8f3f", "#53202a", "#34121a"],
    ambient: "ember",
    decor: "crystal",
    slime: "#fb923c",
    night: true,
    slimeSpeed: 95,
    path: [
      ["spikes", "doublePit"],
      ["bats", "wall"],
      ["islands", "heart"],
      ["doublePit", "spring"],
      ["stairs", "bats", "heart"],
    ],
    bossHp: 5,
  },
];

export const questionCount = (w: IslandWorld) => w.path.length + w.bossHp;

/** Ghép bản đồ hoàn chỉnh: khởi đầu → (đường đi → cổng) × n → sân đấu trùm. */
export const buildMap = (world: IslandWorld) => {
  const names: ChunkName[] = ["start", ...world.path.flatMap((p) => [...p, "gate" as const]), "arena"];
  const rows = Array.from({ length: ROWS }, () => "");
  for (const name of names) {
    const chunk = CHUNKS[name];
    const width = chunk[0].length;
    const top = ROWS - chunk.length;
    for (let r = 0; r < ROWS; r++) rows[r] += r < top ? ".".repeat(width) : chunk[r - top];
  }
  return { rows, cols: rows[0].length, arenaCol: rows[0].length - CHUNKS.arena[0].length };
};

export const GROUND_Y = (ROWS - GROUND) * TILE;
