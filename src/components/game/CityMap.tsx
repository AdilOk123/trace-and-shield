"use client";
import { memo, type ReactNode } from "react";
import { building, cylinder, hash, isoSort, lampPool, lampPost, MAT, P, poly, prism, shade, tree, TH, TW, type Bld, type Item, type Tod } from "./cityKit";
import { iconPath, type IconName } from "./icons";
import type { Weather } from "./layout";

/**
 * The city between nights. Districts are real places with their own architecture: the financial
 * towers, Operations HQ, the Archive, the old residential quarter, the docks and the industrial
 * east bank, all around the river and the Watcher's tower. Only destinations are clickable;
 * selection is staged (pick a district), not free movement.
 */

export type District = "hq" | "river" | "archive" | "terminal" | "safehouse";

const GROUND: Record<Tod, { asphalt: string; mark: string; walk: string; lot: string; grass: string; path: string; water: [string, string]; wall: string; haze: string; far: string; far2: string }> = {
  day: { asphalt: "#5d5e66", mark: "#efe6cf", walk: "#d8cbb3", lot: "#c9bba2", grass: "#86a663", path: "#e4d8bf", water: ["#55a9c0", "#2f7690"], wall: "#b9a888", haze: "#dfe6e6", far: "#b7c4cf", far2: "#cdd6dc" },
  dusk: { asphalt: "#3a3247", mark: "#e0a678", walk: "#8a6c78", lot: "#765b6a", grass: "#5b5848", path: "#9c7b82", water: ["#6c5a8c", "#e39a70"], wall: "#7a5d6a", haze: "#d98a78", far: "#6b4a7c", far2: "#93627e" },
  night: { asphalt: "#111027", mark: "#4c4766", walk: "#1f1b3b", lot: "#1a1733", grass: "#12212a", path: "#29254a", water: ["#16204e", "#2a3576"], wall: "#28234a", haze: "#2a1f52", far: "#15133a", far2: "#1e1a48" },
};
const SKY: Record<Tod, Array<[number, string]>> = {
  day: [
    [0, "#8fbde0"],
    [0.55, "#cfe2ea"],
    [1, "#f2e3c6"],
  ],
  dusk: [
    [0, "#24235a"],
    [0.45, "#7d4579"],
    [0.75, "#df7659"],
    [1, "#f7b36a"],
  ],
  night: [
    [0, "#06061a"],
    [0.6, "#121034"],
    [1, "#2a1d52"],
  ],
};

const RIVER = { x0: 9, x1: 12 };
const BRIDGES = { north: 4, centre: 12, south: 20 };
const ROWS = [0.4, 4.4, 8.4, 12.4, 16.4, 20.4];
const COLS_W = [0.4, 4.4];
const COLS_E: Array<[number, number]> = [
  [13.4, 4.2],
  [18.4, 3.2],
];

/* ── the city's buildings, by district ───────────── */

type Placed = { b: Bld; district?: District | "garage" };
const glassTower = (x: number, y: number, w: number, d: number, h: number, tiers: number[], roof: Bld["roof"], mat: string = MAT.glass): Bld => ({
  x,
  y,
  w,
  d,
  h,
  mat,
  win: "curtain",
  occ: 0.5,
  roof,
  tiers: tiers.map((t, i) => ({ inset: 0.16 + i * 0.02, h: t })),
});

const CITY: Placed[] = [
  // financial district, west: the tallest towers stand at the back
  { b: glassTower(0.7, 0.7, 1.5, 1.5, 150, [60, 40], ["crown"]) },
  { b: { x: 2.5, y: 0.7, w: 0.9, d: 1.2, h: 160, mat: MAT.stone, win: "ribbon", roof: ["antenna", "ac"] } },
  { b: { x: 0.7, y: 2.5, w: 1.3, d: 0.9, h: 70, mat: MAT.concrete, win: "ribbon", roof: ["ac", "ac"] } },
  { b: { x: 2.3, y: 2.3, w: 1.1, d: 1.1, h: 96, mat: MAT.sand, win: "punched", roof: ["tank"] } },
  { b: glassTower(0.7, 4.7, 1.3, 1.3, 120, [50], ["helipad"], MAT.glass2) },
  { b: { x: 2.3, y: 4.7, w: 1.1, d: 2.6, h: 84, mat: MAT.concrete, win: "ribbon", roof: ["ac", "ac"] } },
  { b: { x: 0.7, y: 6.3, w: 1.3, d: 1, h: 44, mat: MAT.brick, win: "punched", roof: ["tank"] } },
  // Operations HQ: brutalist, dishes on the roof, a glass lobby
  {
    b: { x: 4.8, y: 0.7, w: 2.3, d: 1.9, h: 112, mat: MAT.hq, win: "ribbon", floor: 15, occ: 0.95, tiers: [{ inset: 0.28, h: 26, win: "ribbon" }], roof: ["dish", "dish", "antenna"], sign: { text: "OPERATIONS", face: "l", z: 104 } },
    district: "hq",
  },
  { b: { x: 4.8, y: 2.75, w: 2.3, d: 0.55, h: 26, mat: MAT.concrete, win: "curtain", occ: 1 }, district: "hq" },
  // offices
  { b: { x: 4.7, y: 4.7, w: 1.2, d: 2.5, h: 100, mat: MAT.stone, win: "punched", roof: ["ac", "tank"] } },
  { b: { x: 6.2, y: 4.8, w: 1.2, d: 1.2, h: 62, mat: MAT.plaster, win: "punched", roof: ["ac"] } },
  // brick mid-rises
  { b: { x: 0.7, y: 8.7, w: 1.2, d: 2.6, h: 72, mat: MAT.brick, win: "punched", roof: ["tank", "ac"] } },
  { b: { x: 2.2, y: 8.7, w: 1.2, d: 1.2, h: 58, mat: MAT.brick2, win: "punched", roof: ["tank"] } },
  { b: { x: 2.2, y: 10.2, w: 1.2, d: 1.2, h: 44, mat: MAT.plaster, win: "punched" } },
  // the old quarter: walk-ups, then rowhouses
  { b: { x: 0.7, y: 12.7, w: 1, d: 1.2, h: 50, mat: MAT.brick, win: "punched", roof: ["tank"] } },
  { b: { x: 0.7, y: 14.1, w: 1, d: 1.2, h: 42, mat: MAT.brick2, win: "punched", roof: ["ac"] } },
  { b: { x: 2, y: 12.7, w: 1.4, d: 2.6, h: 58, mat: MAT.plaster, win: "punched", roof: ["tank", "ac"] } },
  ...[0, 1, 2, 3].flatMap((i) => [
    { b: { x: 0.7 + i * 0.72, y: 16.7, w: 0.62, d: 1.1, h: 24, gable: 10, mat: [MAT.brick, MAT.plaster, MAT.sand, MAT.brick2][i], win: "punched" as const, floor: 11 } },
    { b: { x: 0.7 + i * 0.72, y: 18.3, w: 0.62, d: 1.1, h: 22, gable: 9, mat: [MAT.sand, MAT.brick2, MAT.brick, MAT.plaster][i], win: "punched" as const, floor: 11 } },
  ]),
  // your safehouse: a narrow brick house with a roof garden, and its neighbours
  { b: { x: 4.8, y: 16.8, w: 1.3, d: 1.4, h: 46, mat: MAT.brick, win: "punched", occ: 1, roof: ["garden"], floor: 12 }, district: "safehouse" },
  { b: { x: 6.4, y: 16.8, w: 0.8, d: 1.4, h: 30, gable: 9, mat: MAT.plaster, win: "punched", floor: 11 } },
  { b: { x: 4.8, y: 18.6, w: 2.4, d: 0.8, h: 22, gable: 8, mat: MAT.sand, win: "punched", floor: 11 } },
  { b: { x: 0.7, y: 20.7, w: 1.2, d: 1, h: 26, gable: 9, mat: MAT.brick, win: "punched", floor: 11 } },
  { b: { x: 2.2, y: 20.7, w: 1.2, d: 1, h: 30, gable: 9, mat: MAT.plaster, win: "punched", floor: 11 } },
  { b: { x: 4.8, y: 20.7, w: 1.2, d: 1, h: 20, gable: 8, mat: MAT.sand, win: "punched", floor: 10 } },
  // east bank: the investigation terminal, its screens lit cyan
  {
    b: { x: 13.8, y: 0.8, w: 2, d: 1.8, h: 78, mat: MAT.dark, win: "ribbon", cool: "#7fe6ff", occ: 0.9, roof: ["dish", "dish", "antenna"], sign: { text: "TERMINAL", face: "l", z: 70 } },
    district: "terminal",
  },
  { b: { x: 16.1, y: 0.8, w: 1.2, d: 1.2, h: 34, mat: MAT.concrete, win: "high", cool: "#7fe6ff", occ: 1, roof: ["dish"] }, district: "terminal" },
  { b: { x: 16.1, y: 2.3, w: 1.2, d: 1, h: 24, mat: MAT.concrete, win: "high" } },
  // financial east: the city's tallest tower
  { b: glassTower(18.8, 0.8, 1.6, 1.6, 170, [70, 40], ["crown"]) },
  { b: { x: 20.6, y: 0.8, w: 0.8, d: 1.4, h: 140, mat: MAT.stone, win: "ribbon", roof: ["antenna"] } },
  { b: { x: 20.6, y: 2.4, w: 0.8, d: 1, h: 60, mat: MAT.concrete, win: "ribbon" } },
  { b: glassTower(18.8, 4.8, 1.2, 2.4, 150, [], ["helipad"], MAT.glass2) },
  { b: { x: 20.3, y: 4.8, w: 1.1, d: 1.1, h: 110, mat: MAT.sand, win: "punched", roof: ["tank", "ac"] } },
  { b: { x: 20.3, y: 6.2, w: 1.1, d: 1.1, h: 70, mat: MAT.concrete, win: "ribbon" } },
  { b: { x: 13.8, y: 4.8, w: 1.4, d: 1.4, h: 88, mat: MAT.stone, win: "punched", roof: ["ac", "tank"] } },
  { b: { x: 15.6, y: 4.8, w: 1.7, d: 2.5, h: 64, mat: MAT.brick, win: "punched", roof: ["tank", "ac"] } },
  { b: { x: 13.8, y: 6.5, w: 1.4, d: 0.8, h: 36, mat: MAT.plaster, win: "punched" } },
  // the garage, dark until it opens
  { b: { x: 13.8, y: 8.8, w: 3.4, d: 1.8, h: 30, mat: MAT.concrete, win: "high", occ: 0, sign: { text: "GARAGE", face: "l", z: 26 } }, district: "garage" },
  { b: { x: 18.8, y: 8.8, w: 2.6, d: 2.4, h: 32, mat: MAT.brick, win: "high", saw: true } },
  // industrial east bank and the docks
  { b: { x: 13.8, y: 12.8, w: 2.2, d: 2.6, h: 34, mat: MAT.concrete, win: "high", saw: true, sign: { text: "HARBOR WORKS", face: "l", z: 27 } } },
  { b: { x: 19.5, y: 12.8, w: 1.9, d: 1.4, h: 40, mat: MAT.brick2, win: "high", roof: ["ac"] } },
  { b: { x: 18.8, y: 14.4, w: 2.6, d: 1, h: 28, mat: MAT.concrete, win: "high", saw: true } },
  { b: { x: 13.8, y: 16.8, w: 1.8, d: 2.4, h: 30, mat: MAT.metal, win: "high", saw: true } },
  { b: { x: 13.8, y: 20.8, w: 2.4, d: 1.2, h: 18, mat: MAT.metal, win: "high" } },
  { b: { x: 18.8, y: 20.8, w: 2.4, d: 1.4, h: 22, mat: MAT.brick, win: "high" } },
];

// the city beyond the map: hazy towers behind, so it reads as a place that goes on
const RING: Bld[] = [];
for (let i = 0; i < 7; i++) RING.push({ x: -4.2, y: -3.6 + i * 3.6, w: 1.6 + hash(i) * 1.4, d: 1.8 + hash(i + 3) * 1.2, h: 60 + hash(i + 7) * 200, mat: MAT.concrete, win: "ribbon", occ: 0.35 });
for (let i = 0; i < 7; i++) {
  const x = -0.4 + i * 3.7;
  if (x > 7.5 && x < 12.5) continue;
  RING.push({ x, y: -4.2, w: 1.6 + hash(i + 20) * 1.2, d: 1.6 + hash(i + 23) * 1.4, h: 80 + hash(i + 27) * 210, mat: hash(i + 30) > 0.5 ? MAT.glass2 : MAT.stone, win: "ribbon", occ: 0.35 });
}

/* ── layers ──────────────────────────────────────── */

const Sky = memo(function Sky({ tod }: { tod: Tod }) {
  const g = GROUND[tod];
  // the distant skyline: two flat layers in haze
  const far = Array.from({ length: 38 }, (_, i) => ({ x: -100 + i * 38, w: 22 + hash(i) * 26, h: 30 + hash(i + 5) * 90 }));
  return (
    <g>
      <defs>
        <linearGradient id={`sky-${tod}`} x1="0" y1="-300" x2="0" y2="240" gradientUnits="userSpaceOnUse">
          {SKY[tod].map(([o, c]) => (
            <stop key={o} offset={o} stopColor={c} />
          ))}
        </linearGradient>
      </defs>
      <rect x={-300} y={-400} width={1800} height={1500} fill={`url(#sky-${tod})`} />
      {tod === "night" &&
        Array.from({ length: 70 }, (_, i) => <circle key={i} cx={hash(i) * 1200} cy={-70 + hash(i + 99) * 190} r={0.5 + hash(i + 7) * 1.1} fill="#e8e3ff" opacity={0.3 + hash(i + 3) * 0.5} className={i % 5 === 0 ? "twinkle" : undefined} />)}
      {tod === "night" && (
        <g>
          <circle cx={1060} cy={-12} r={17} fill="#f1e9d9" />
          <circle cx={1066} cy={-16} r={3.5} fill="#d8cfbd" />
          <circle cx={1054} cy={-6} r={2.4} fill="#d8cfbd" />
        </g>
      )}
      {tod === "day" && (
        <g>
          <circle cx={170} cy={-20} r={60} fill="#fff6dc" opacity={0.35} />
          <circle cx={170} cy={-20} r={24} fill="#fff8e6" />
        </g>
      )}
      {tod === "dusk" && (
        <g>
          <circle cx={150} cy={96} r={70} fill="#ffcf8a" opacity={0.25} />
          <circle cx={150} cy={96} r={30} fill="#ffd79a" />
        </g>
      )}
      {tod !== "night" && (
        <g className="clouds" fill={tod === "day" ? "#ffffff" : "#f6b08f"} opacity={tod === "day" ? 0.75 : 0.55}>
          {[
            [260, -30, 1],
            [620, -52, 1.3],
            [930, 10, 0.9],
            [420, 40, 0.7],
          ].map(([x, y, s], i) => (
            <g key={i}>
              <ellipse cx={x} cy={y} rx={46 * s} ry={9 * s} />
              <ellipse cx={x - 18 * s} cy={y - 7 * s} rx={22 * s} ry={10 * s} />
              <ellipse cx={x + 14 * s} cy={y - 9 * s} rx={26 * s} ry={12 * s} />
            </g>
          ))}
        </g>
      )}
      <g fill={g.far2}>
        {far.map((b, i) => (
          <rect key={i} x={b.x + 14} y={150 - b.h * 1.2} width={b.w} height={b.h * 1.2 + 60} />
        ))}
      </g>
      <g fill={g.far}>
        {far.map((b, i) => (
          <rect key={i} x={b.x} y={170 - b.h} width={b.w * 0.9} height={b.h + 60} />
        ))}
        {tod === "night" &&
          far.flatMap((b, i) =>
            [0, 1, 2].map((k) => (hash(i * 3 + k) < 0.5 ? <rect key={`${i}-${k}`} x={b.x + 4 + k * 6} y={174 - b.h + hash(i + k) * b.h * 0.8} width={2} height={3} fill="#ffb054" opacity={0.6} /> : null)),
          )}
      </g>
    </g>
  );
});

const Ring = memo(function Ring({ tod }: { tod: Tod }) {
  const g = GROUND[tod];
  return (
    <g>
      {RING.map((b, i) => (
        <g key={i}>{building(b, tod, 900 + i)}</g>
      ))}
      {/* distance: the ring sinks into the haze */}
      <rect x={-300} y={-300} width={1800} height={560} fill={g.haze} opacity={tod === "night" ? 0.45 : 0.4} />
    </g>
  );
});

function blockRects(): Array<{ x: number; y: number; w: number; d: number; kind: "block" | "park" }> {
  const out: Array<{ x: number; y: number; w: number; d: number; kind: "block" | "park" }> = [];
  const rows = [-4.6, ...ROWS, 24.4];
  for (const y of rows) {
    for (const x of [-4.6, ...COLS_W]) out.push({ x, y, w: 3.2, d: 3.2, kind: x === 4.4 && y === 12.4 ? "park" : "block" });
    for (const [x, w] of [...COLS_E, [22.4, 3.2] as [number, number]]) out.push({ x, y, w, d: 3.2, kind: "block" });
  }
  return out;
}
const BLOCKS = blockRects();

// the rest of the city: every outer block is built up, lower toward the viewer so nothing hides a district
const FILL_MATS = [MAT.brick, MAT.plaster, MAT.sand, MAT.brick2, MAT.concrete, MAT.stone];
const FILL: Bld[] = BLOCKS.flatMap((k, i) => {
  if (k.x > -1 && k.x < 22 && k.y > -1 && k.y < 24) return [];
  const back = k.x + k.y < 8;
  const lw = (k.w - 0.8) / 2;
  return [0, 1, 2, 3].flatMap((j): Bld[] => {
    const s = i * 11 + j;
    if (hash(s + 50) < 0.1) return []; // a yard
    const h = back ? 50 + hash(s) * 100 : 20 + hash(s) * 34;
    return [
      {
        x: k.x + 0.3 + (j % 2) * (lw + 0.2),
        y: k.y + 0.3 + Math.floor(j / 2) * (lw + 0.2),
        w: lw,
        d: lw,
        h,
        mat: FILL_MATS[Math.floor(hash(s + 7) * FILL_MATS.length)],
        win: h > 60 && hash(s + 3) < 0.5 ? "ribbon" : "punched",
        occ: 0.45,
        roof: h > 36 ? [hash(s + 5) < 0.5 ? "ac" : "tank"] : undefined,
        gable: h < 34 && hash(s + 9) < 0.6 ? 8 : undefined,
      },
    ];
  });
});

const LAMPS: Array<[number, number]> = [];
for (let y = -3; y < 26; y += 2.2) LAMPS.push([8.6, y], [12.3, y + 1.1]);
for (const y of ROWS) LAMPS.push([3.9, y + 1.6], [17.9, y + 1.6]);

const Ground = memo(function Ground({ tod, weather }: { tod: Tod; weather: Weather }) {
  const g = GROUND[tod];
  const line = (a: [number, number], b: [number, number]) => `M${a[0].toFixed(1)} ${a[1].toFixed(1)}L${b[0].toFixed(1)} ${b[1].toFixed(1)}`;
  const marks: string[] = [];
  for (const k of [0, 4, 8, 12, 16, 20, 24]) marks.push(line(P(-9, k), P(RIVER.x0 - 0.6, k)), line(P(RIVER.x1 + 0.6, k), P(30, k)));
  for (const k of [0, 4, 8, 13, 18, 22]) marks.push(line(P(k, -9), P(k, 30)));
  const W = (x: number, y: number) => P(x, y, -9);
  const glints = Array.from({ length: tod === "night" ? 110 : 60 }, (_, i) => {
    const [x, y] = W(RIVER.x0 + 0.2 + hash(i) * 2.6, -6 + hash(i + 40) * 34);
    return { x, y, l: 4 + hash(i + 80) * 12, c: hash(i + 120) };
  });
  return (
    <g>
      <defs>
        <linearGradient id={`water-${tod}`} x1={P(RIVER.x0, 0)[0]} y1="0" x2={P(RIVER.x1, 0)[0]} y2="0" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor={g.water[0]} />
          <stop offset="1" stopColor={g.water[1]} />
        </linearGradient>
        <radialGradient id="lampglow">
          <stop offset="0" stopColor="#ffb862" stopOpacity={weather === "rain" ? 0.5 : 0.38} />
          <stop offset="1" stopColor="#ffb862" stopOpacity="0" />
        </radialGradient>
      </defs>
      <path d={poly(P(-9, -9), P(RIVER.x0, -9), P(RIVER.x0, 30), P(-9, 30))} fill={g.asphalt} />
      <path d={poly(P(RIVER.x1, -9), P(30, -9), P(30, 30), P(RIVER.x1, 30))} fill={g.asphalt} />
      {/* the river sits below the streets; only the west quay wall faces us */}
      <path d={poly(W(RIVER.x0, -9), W(RIVER.x1, -9), W(RIVER.x1, 30), W(RIVER.x0, 30))} fill={`url(#water-${tod})`} />
      <path d={poly(P(RIVER.x0, -9, 2), P(RIVER.x0, 30, 2), W(RIVER.x0, 30), W(RIVER.x0, -9))} fill={shade(g.wall, "r", tod)} />
      <path d={line(P(RIVER.x0, -9, 2), P(RIVER.x0, 30, 2))} stroke={shade(g.wall, "t", tod)} strokeWidth={1.5} />
      {/* light on the water: glints by day, the city's lights by night */}
      <g>
        {glints.map((s, i) =>
          tod === "day" ? (
            <line key={i} x1={s.x} y1={s.y} x2={s.x + s.l} y2={s.y - s.l / 2} stroke="#ffffff" strokeOpacity={0.35} strokeWidth={1} className={i % 3 ? undefined : "shimmer"} />
          ) : (
            <line
              key={i}
              x1={s.x}
              y1={s.y}
              x2={s.x}
              y2={s.y + s.l}
              stroke={tod === "dusk" ? "#ffc98a" : s.c < 0.12 ? "#7fe6ff" : s.c < 0.18 ? "#ff625b" : "#ffb054"}
              strokeOpacity={tod === "dusk" ? 0.45 : 0.55}
              strokeWidth={1.6}
              className={i % 2 ? "shimmer" : undefined}
              style={{ animationDelay: `${(i % 7) * 0.4}s` }}
            />
          ),
        )}
      </g>
      {/* blocks: raised sidewalks, lots and the park */}
      {BLOCKS.map((b, i) => (
        <g key={i}>
          {prism(b, 0, 2, g.walk, "day", `k${i}`, g.walk)}
          <path d={poly(P(b.x + 0.18, b.y + 0.18, 2), P(b.x + b.w - 0.18, b.y + 0.18, 2), P(b.x + b.w - 0.18, b.y + b.d - 0.18, 2), P(b.x + 0.18, b.y + b.d - 0.18, 2))} fill={b.kind === "park" ? g.grass : g.lot} />
          {b.kind === "park" && <path d={line(P(b.x + 0.18, b.y + b.d / 2, 2), P(b.x + b.w - 0.18, b.y + b.d / 2, 2)) + line(P(b.x + b.w / 2, b.y + 0.18, 2), P(b.x + b.w / 2, b.y + b.d - 0.18, 2))} stroke={g.path} strokeWidth={5} />}
        </g>
      ))}
      {/* the quays */}
      {prism({ x: 8.4, y: -9, w: 0.6, d: 39 }, 0, 2, g.walk, "day", "qw", g.walk)}
      {prism({ x: 12, y: -9, w: 0.6, d: 39 }, 0, 2, g.walk, "day", "qe", g.walk)}
      <path d={marks.join("")} stroke={g.mark} strokeOpacity={tod === "night" ? 0.5 : 0.7} strokeWidth={1} strokeDasharray="5 8" fill="none" />
      {tod !== "day" && LAMPS.map(([x, y], i) => lampPool(x, y, i))}
    </g>
  );
});

/** Bridge decks: on the ground layer, so traffic crosses on top and boats pass under. */
const Decks = memo(function Decks({ tod }: { tod: Tod }) {
  return (
    <g>
      {Object.values(BRIDGES).map((y) => {
        const b = { x: RIVER.x0 - 0.6, y: y - 0.42, w: RIVER.x1 - RIVER.x0 + 1.2, d: 0.84 };
        const a = P(b.x, b.y + b.d, 6.5);
        const c = P(b.x + b.w, b.y + b.d, 6.5);
        return (
          <g key={y}>
            {prism(b, -3, 4, MAT.concrete, tod, `deck${y}`, tod === "day" ? "#6a6a70" : tod === "dusk" ? "#4a4052" : "#17162e")}
            <line x1={a[0]} y1={a[1]} x2={c[0]} y2={c[1]} stroke={shade(MAT.metal, "l", tod)} strokeWidth={1.2} />
          </g>
        );
      })}
    </g>
  );
});

/** Traffic, people and boats. SVG animation along the streets; no JS per frame. */
const Life = memo(function Life({ tod, below }: { tod: Tod; below: boolean }) {
  const path = (...ps: Array<[number, number, number?]>) => "M" + ps.map(([x, y, z]) => P(x, y, z ?? 0).map((v) => v.toFixed(1)).join(" ")).join("L");
  if (below) {
    // boats, under the bridges
    return (
      <g>
        {[
          { p: path([9.6, -8, -9], [9.6, 30, -9]), dur: 70, begin: -12 },
          { p: path([11.4, 30, -9], [11.4, -8, -9]), dur: 90, begin: -40 },
        ].map((b, i) => (
          <g key={i}>
            <path d="M-9 4L5 -3L9 -1L-5 6Z" fill={tod === "day" ? "#f1e9d9" : "#2a2646"} />
            <path d="M-3 1L2 -1.5L2 -6L-3 -3.5Z" fill={tod === "day" ? "#c9472f" : "#3a3460"} />
            {tod !== "day" && <circle cx={6} cy={-3} r={1.6} fill="#ffe2ad" />}
            <path d="M-9 4L-22 10M-5 6L-17 13" stroke={tod === "day" ? "#ffffff" : "#7c84c4"} strokeOpacity={0.5} strokeWidth={0.8} />
            <animateMotion dur={`${b.dur}s`} repeatCount="indefinite" begin={`${b.begin}s`} path={b.p} />
          </g>
        ))}
      </g>
    );
  }
  const roads: string[] = [];
  for (const x of [4, 8, 13, 18]) roads.push(path([x - 0.15, -9], [x - 0.15, 30]), path([x + 0.15, 30], [x + 0.15, -9]));
  for (const y of [4, 12, 20]) {
    roads.push(path([-9, y - 0.15], [8.2, y - 0.15], [8.6, y - 0.15, 4], [12.4, y - 0.15, 4], [12.8, y - 0.15], [30, y - 0.15]));
    roads.push(path([30, y + 0.15], [12.8, y + 0.15], [12.4, y + 0.15, 4], [8.6, y + 0.15, 4], [8.2, y + 0.15], [-9, y + 0.15]));
  }
  const cars = Array.from({ length: 22 }, (_, i) => ({ road: roads[i % roads.length], dur: 22 + hash(i) * 22, begin: -hash(i + 9) * 40, c: ["#c9472f", "#e8dcc4", "#2f5d7c", "#d6a64b", "#3d3a44"][i % 5] }));
  const walkers = Array.from({ length: tod === "night" ? 4 : 14 }, (_, i) => {
    const x = [8.7, 12.3, 3.55, 4.45, 17.55, 13.45][i % 6];
    return { p: i % 2 ? path([x, -6], [x, 27]) : path([x, 27], [x, -6]), dur: 90 + hash(i) * 60, begin: -hash(i + 4) * 120 };
  });
  return (
    <g>
      {walkers.map((w, i) => (
        <rect key={`w${i}`} x={-0.8} y={-4} width={1.6} height={4} fill={tod === "day" ? "#3a3340" : "#8a82b0"}>
          <animateMotion dur={`${w.dur}s`} repeatCount="indefinite" begin={`${w.begin}s`} path={w.p} />
        </rect>
      ))}
      {cars.map((c, i) => (
        <g key={i}>
          {tod === "day" ? (
            <>
              <rect x={-3} y={-3} width={6} height={3.4} rx={0.8} fill={c.c} />
              <rect x={-1.6} y={-4.6} width={3.2} height={1.8} rx={0.6} fill="#2b2a33" opacity={0.6} />
            </>
          ) : (
            <>
              <ellipse cx={0} cy={-1} rx={6} ry={2.6} fill="#ffe8b0" opacity={0.18} />
              <circle cx={-1.6} cy={-1.4} r={1.1} fill="#fff1c8" />
              <circle cx={1.6} cy={-1.4} r={1.1} fill="#fff1c8" />
            </>
          )}
          <animateMotion dur={`${c.dur}s`} repeatCount="indefinite" begin={`${c.begin}s`} path={c.road} />
        </g>
      ))}
    </g>
  );
});

/* ── things that stand: sorted back to front ──────── */

function bridgeWorks(tod: Tod): Item[] {
  const steel = tod === "day" ? "#b5543f" : tod === "dusk" ? "#8a4458" : "#3d2f52";
  const arch = tod === "day" ? "#e4ddd0" : tod === "dusk" ? "#c9a5a0" : "#4a4470";
  const truss = tod === "day" ? "#4b6b5e" : tod === "dusk" ? "#4a4a5e" : "#2a3048";
  const light = tod === "day" ? null : "#ffcf86";
  const items: Item[] = [];
  const x0 = RIVER.x0 - 0.6;
  const x1 = RIVER.x1 + 0.6;
  // north: a suspension bridge, red towers and cables
  {
    const y = BRIDGES.north;
    const towers = [9.7, 11.3];
    const nodes: ReactNode[] = [];
    for (const s of [y - 0.4, y + 0.4]) {
      const a = P(x0, s, 6);
      const t1 = P(towers[0], s, 78);
      const t2 = P(towers[1], s, 78);
      const b = P(x1, s, 6);
      const mid = P(10.5, s, 44);
      const q1 = P(9, s, 40);
      const q2 = P(12, s, 40);
      nodes.push(<path key={`c${s}`} d={`M${a[0]} ${a[1]}Q${q1[0]} ${q1[1]} ${t1[0]} ${t1[1]}Q${mid[0]} ${mid[1] + 30} ${t2[0]} ${t2[1]}Q${q2[0]} ${q2[1]} ${b[0]} ${b[1]}`} fill="none" stroke={steel} strokeWidth={1.6} />);
      for (let x = 9.9; x < 11.2; x += 0.2) {
        const top = P(x, s, 44 + Math.abs(x - 10.5) * 40);
        const bot = P(x, s, 6);
        nodes.push(<line key={`h${s}${x}`} x1={top[0]} y1={top[1]} x2={bot[0]} y2={bot[1]} stroke={steel} strokeWidth={0.6} opacity={0.8} />);
      }
      if (light) for (let k = 0; k <= 8; k++) nodes.push(<circle key={`l${s}${k}`} cx={a[0] + ((b[0] - a[0]) * k) / 8} cy={a[1] + ((b[1] - a[1]) * k) / 8 - 3} r={1.1} fill={light} />);
    }
    for (const tx of towers) {
      nodes.push(prism({ x: tx - 0.08, y: y - 0.5, w: 0.16, d: 0.16 }, 4, 80, steel, tod, `tl${tx}`));
      nodes.push(prism({ x: tx - 0.08, y: y + 0.34, w: 0.16, d: 0.16 }, 4, 80, steel, tod, `tr${tx}`));
      nodes.push(prism({ x: tx - 0.08, y: y - 0.5, w: 0.16, d: 1 }, 70, 76, steel, tod, `tb${tx}`));
    }
    items.push({ x0: 9.2, x1: 11.8, y0: y - 0.5, y1: y + 0.5, node: <g key="nb">{nodes}</g> });
  }
  // centre: a white arch bridge
  {
    const y = BRIDGES.centre;
    const nodes: ReactNode[] = [];
    for (const s of [y - 0.4, y + 0.4]) {
      const a = P(9.0, s, 4);
      const top = P(10.5, s, 88);
      const b = P(12.0, s, 4);
      nodes.push(<path key={`a${s}`} d={`M${a[0]} ${a[1]}Q${top[0]} ${top[1]} ${b[0]} ${b[1]}`} fill="none" stroke={arch} strokeWidth={2.6} />);
      for (let x = 9.4; x < 11.7; x += 0.3) {
        const t = (x - 9) / 3;
        const p1 = P(x, s, 4 + 4 * 42 * t * (1 - t));
        const p2 = P(x, s, 4);
        nodes.push(<line key={`v${s}${x}`} x1={p1[0]} y1={p1[1]} x2={p2[0]} y2={p2[1]} stroke={arch} strokeWidth={0.7} />);
      }
      if (light) nodes.push(<path key={`al${s}`} d={`M${a[0]} ${a[1] - 2}Q${top[0]} ${top[1] - 2} ${b[0]} ${b[1] - 2}`} fill="none" stroke={light} strokeOpacity={0.35} strokeWidth={1} />);
    }
    items.push({ x0: 9, x1: 12, y0: y - 0.5, y1: y + 0.5, node: <g key="cb">{nodes}</g> });
  }
  // south: an old green truss bridge
  {
    const y = BRIDGES.south;
    const nodes: ReactNode[] = [];
    for (const s of [y - 0.4, y + 0.4]) {
      const segs: string[] = [];
      for (let x = 8.8, k = 0; x <= 12.2; x += 0.34, k++) {
        const lo = P(x, s, 4);
        const hi = P(x, s, 26);
        const from = k % 2 ? hi : lo;
        const nx = P(x + 0.34, s, k % 2 ? 4 : 26);
        segs.push(`M${lo[0]} ${lo[1]}L${hi[0]} ${hi[1]}M${from[0]} ${from[1]}L${nx[0]} ${nx[1]}`);
      }
      const a = P(8.8, s, 26);
      const b = P(12.2, s, 26);
      nodes.push(<path key={`t${s}`} d={`${segs.join("")}M${a[0]} ${a[1]}L${b[0]} ${b[1]}`} stroke={truss} strokeWidth={1.3} fill="none" />);
    }
    items.push({ x0: 8.8, x1: 12.2, y0: y - 0.5, y1: y + 0.5, node: <g key="sb">{nodes}</g> });
  }
  // a camera on every bridge: crossing is public
  for (const y of Object.values(BRIDGES)) {
    const [cx, cy] = P(10.5, y + 0.46, 4);
    items.push({
      x0: 10.4,
      x1: 10.6,
      y0: y + 0.42,
      y1: y + 0.5,
      node: (
        <g key={`cam${y}`}>
          <line x1={cx} y1={cy} x2={cx} y2={cy - 20} stroke={tod === "day" ? "#3a3d48" : "#4a4e6a"} strokeWidth={1.3} />
          <path d={`M${cx - 1} ${cy - 22}L${cx + 6} ${cy - 19}L${cx + 6} ${cy - 16}L${cx - 1} ${cy - 18}Z`} fill={tod === "day" ? "#e8e3d8" : "#5a5e7a"} />
          <circle cx={cx + 6.5} cy={cy - 17.5} r={1.4} fill="#ff4d45" className="beacon" />
        </g>
      ),
    });
  }
  return items;
}

function watcherTower(tod: Tod): Item {
  const cx = 10.5;
  const cy = 8;
  const stone = tod === "day" ? "#55505f" : tod === "dusk" ? "#4a3f5c" : "#2a2644";
  const nodes: ReactNode[] = [];
  nodes.push(prism({ x: cx - 0.75, y: cy - 0.75, w: 1.5, d: 1.5 }, -9, 3, MAT.stone, tod, "isl"));
  nodes.push(prism({ x: cx - 0.5, y: cy - 0.5, w: 1, d: 1 }, 3, 26, stone, tod, "plinth"));
  nodes.push(prism({ x: cx - 0.26, y: cy - 0.26, w: 0.52, d: 0.52 }, 26, 214, stone, tod, "shaft"));
  // his red seam up the shaft
  const s0 = P(cx, cy + 0.26, 40);
  const s1 = P(cx, cy + 0.26, 205);
  nodes.push(<line key="seam" x1={s0[0]} y1={s0[1]} x2={s1[0]} y2={s1[1]} stroke="#ff625b" strokeOpacity={tod === "day" ? 0.35 : 0.75} strokeWidth={1.4} />);
  nodes.push(cylinder(cx, cy, 0.58, 214, 222, MAT.metal, tod, "ring"));
  nodes.push(cylinder(cx, cy, 0.38, 222, 250, stone, tod, "house"));
  const [hx, hy] = P(cx + 0.2, cy + 0.2, 236);
  const lit = tod !== "day";
  const [rx, ry] = P(cx, cy, 218);
  if (lit) {
    // the gallery ring burns all night, and the eye throws red light on the rain
    nodes.push(<ellipse key="halo" cx={hx} cy={hy} rx={58} ry={46} fill="url(#eyeglow)" />);
    nodes.push(<ellipse key="gallery" cx={rx} cy={ry + 7} rx={21} ry={10.5} fill="none" stroke="#ffb054" strokeOpacity={0.8} strokeWidth={1.4} strokeDasharray="2 3" />);
  }
  nodes.push(
    <g key="eye">
      <path d={`M${hx - 15} ${hy}Q${hx} ${hy - 11} ${hx + 15} ${hy}Q${hx} ${hy + 11} ${hx - 15} ${hy}Z`} fill={lit ? "#2a0f14" : "#efe7d6"} stroke="#ff625b" strokeWidth={1.2} />
      <g className="tower-iris">
        <circle cx={hx} cy={hy} r={5.6} fill={lit ? "#ff625b" : "#c8473f"} />
        <circle cx={hx} cy={hy} r={1.8} fill="#0b0710" />
      </g>
    </g>,
  );
  const [tx, ty] = P(cx, cy, 250);
  nodes.push(<path key="cap" d={`M${tx - 14} ${ty}L${tx} ${ty - 22}L${tx + 14} ${ty}Z`} fill={shade(stone, "l", tod)} />);
  nodes.push(<path key="cap2" d={`M${tx} ${ty - 22}L${tx + 14} ${ty}L${tx} ${ty + 4}Z`} fill={shade(stone, "r", tod)} />);
  nodes.push(<line key="mast" x1={tx} y1={ty - 22} x2={tx} y2={ty - 60} stroke={tod === "day" ? "#55505f" : "#4a4466"} strokeWidth={1.6} />);
  nodes.push(<circle key="bk" cx={tx} cy={ty - 61} r={2.4} fill="#ff4d45" className="beacon" />);
  return { x0: cx - 0.75, x1: cx + 0.75, y0: cy - 0.75, y1: cy + 0.75, node: <g key="tower">{nodes}</g> };
}

function special(tod: Tod): Item[] {
  const out: Item[] = [];
  // the Archive: columns, a pediment and a dome
  {
    const b = { x: 4.9, y: 8.9, w: 2.2, d: 2.2 };
    const h = 50;
    const nodes: ReactNode[] = [prism(b, 0, 4, MAT.stone, tod, "base"), prism({ x: b.x + 0.1, y: b.y + 0.1, w: b.w - 0.2, d: b.d - 0.2 }, 4, h, MAT.stone, tod, "body")];
    const cols: string[] = [];
    const gaps: string[] = [];
    const fy = b.y + b.d - 0.1;
    for (let u = 0.2; u < b.w - 0.25; u += 0.3) {
      const x = b.x + 0.1 + u;
      cols.push(poly(P(x, fy, h - 6), P(x + 0.12, fy, h - 6), P(x + 0.12, fy, 6), P(x, fy, 6)));
      gaps.push(poly(P(x + 0.12, fy, h - 8), P(x + 0.3, fy, h - 8), P(x + 0.3, fy, 8), P(x + 0.12, fy, 8)));
    }
    nodes.push(<path key="gaps" d={gaps.join("")} fill={tod === "day" ? shade(MAT.stone, "r", tod) : tod === "dusk" ? "#7a5868" : "#3a2a3c"} />);
    if (tod !== "day") nodes.push(<path key="glow" d={gaps.filter((_, i) => i % 2).join("")} fill="#ffb054" opacity={tod === "night" ? 0.5 : 0.3} />);
    nodes.push(<path key="cols" d={cols.join("")} fill={shade(MAT.cream, "l", tod)} />);
    nodes.push(prism(b, h, h + 7, MAT.cream, tod, "cornice"));
    // the pediment over the front
    const pl = P(b.x, b.y + b.d, h + 7);
    const pr = P(b.x + b.w, b.y + b.d, h + 7);
    const pt = P(b.x + b.w / 2, b.y + b.d, h + 26);
    nodes.push(<path key="ped" d={`M${pl[0]} ${pl[1]}L${pt[0]} ${pt[1]}L${pr[0]} ${pr[1]}Z`} fill={shade(MAT.cream, "l", tod)} stroke={shade(MAT.stone, "r", tod)} strokeWidth={0.8} />);
    const [nx, ny] = P(b.x + 0.55, b.y + b.d, h + 2);
    nodes.push(
      <text key="name" transform={`matrix(1 0.5 0 1 ${nx} ${ny})`} className="face-sign" fill={tod === "day" ? "#5a4c3a" : "#d8c9a8"}>
        ARCHIVE
      </text>,
    );
    nodes.push(cylinder(b.x + b.w / 2, b.y + b.d / 2, 0.55, h + 7, h + 20, MAT.cream, tod, "drum"));
    const [dx, dy] = P(b.x + b.w / 2, b.y + b.d / 2, h + 20);
    const rx = TW * 0.55 * 1.414;
    nodes.push(<path key="dome" d={`M${dx - rx} ${dy}A${rx} ${rx * 0.95} 0 0 1 ${dx + rx} ${dy}A${rx} ${TH * 0.55 * 1.414} 0 0 1 ${dx - rx} ${dy}Z`} fill={tod === "day" ? "#7aa596" : tod === "dusk" ? "#8a7a8e" : "#2c3a4a"} />);
    nodes.push(<path key="domeL" d={`M${dx - rx * 0.55} ${dy - rx * 0.75}A${rx} ${rx * 0.95} 0 0 1 ${dx} ${dy - rx * 0.95}L${dx} ${dy}Z`} fill="#ffffff" opacity={tod === "day" ? 0.18 : 0.06} />);
    out.push({
      x0: b.x,
      x1: b.x + b.w,
      y0: b.y,
      y1: b.y + b.d,
      node: (
        <g key="archive" data-district="archive" className="dist">
          {nodes}
        </g>
      ),
    });
    out.push({ x0: 5.2, x1: 6.8, y0: 11.12, y1: 11.4, node: <g key="steps">{prism({ x: 5.2, y: 11.12, w: 1.6, d: 0.28 }, 0, 4, MAT.stone, tod, "st")}</g> });
  }
  // HQ forecourt flags
  [6.9, 7.2].forEach((x, i) => {
    const [fx, fy] = P(x, 3.45);
    out.push({
      x0: x - 0.05,
      x1: x + 0.05,
      y0: 3.4,
      y1: 3.5,
      node: (
        <g key={`flag${i}`}>
          <line x1={fx} y1={fy} x2={fx} y2={fy - 40} stroke={tod === "day" ? "#6a6a72" : "#3a3a55"} strokeWidth={1} />
          <path d={`M${fx} ${fy - 40}L${fx + 11} ${fy - 36}L${fx} ${fy - 32}Z`} fill={i ? "#d6a64b" : "#e5ff55"} opacity={tod === "night" ? 0.6 : 0.9} />
        </g>
      ),
    });
  });
  // the garage's roller doors, shut
  {
    const nodes: ReactNode[] = [];
    for (let i = 0; i < 4; i++) {
      const u = 13.8 + 0.25 + i * 0.8;
      nodes.push(<path key={i} d={poly(P(u, 10.6, 18), P(u + 0.6, 10.6, 18), P(u + 0.6, 10.6, 0), P(u, 10.6, 0))} fill={shade(MAT.metal, "l", tod)} stroke={shade(MAT.metal, "r", tod)} strokeWidth={0.6} strokeDasharray="1 2.5" />);
    }
    out.push({ x0: 13.8, x1: 17.2, y0: 10.6, y1: 10.62, node: <g key="doors">{nodes}</g> });
  }
  // silos, the smokestack, tanks, cranes and containers
  [13.25, 14.6].forEach((y, i) => {
    const [sx, sy] = P(16.6, y, 80);
    out.push({
      x0: 16.15,
      x1: 17.05,
      y0: y - 0.45,
      y1: y + 0.45,
      node: (
        <g key={`silo${i}`}>
          {cylinder(16.6, y, 0.45, 0, 80, MAT.metal, tod, "s")}
          <path d={`M${sx - 16.5} ${sy}L${sx} ${sy - 12}L${sx + 16.5} ${sy}Z`} fill={shade(MAT.metal, "t", tod)} />
        </g>
      ),
    });
  });
  {
    const [sx, sy] = P(19, 12.95, 150);
    out.push({
      x0: 18.78,
      x1: 19.22,
      y0: 12.73,
      y1: 13.17,
      node: (
        <g key="stack">
          {cylinder(19, 12.95, 0.22, 0, 150, MAT.brick2, tod, "sk")}
          {[118, 132].map((z) => {
            const [bx, by] = P(19, 12.95, z);
            return <rect key={z} x={bx - 8.1} y={by - 6} width={16.2} height={6} fill={tod === "day" ? "#efe6d4" : tod === "dusk" ? "#c99a8a" : "#3a3350"} />;
          })}
          <g className="smoke">
            {[0, 1, 2].map((k) => (
              <circle key={k} cx={sx} cy={sy - 6} r={6} fill={tod === "day" ? "#e8e6e3" : tod === "dusk" ? "#b58a9a" : "#3e3a5e"} style={{ animationDelay: `${k * 2.2}s` }} />
            ))}
          </g>
          {tod !== "day" && <circle cx={sx} cy={sy - 2} r={1.8} fill="#ff4d45" className="beacon" />}
        </g>
      ),
    });
  }
  (
    [
      [19.3, 17.3, 0.6, 34],
      [20.8, 17.3, 0.6, 34],
      [19.3, 18.9, 0.5, 28],
    ] as const
  ).forEach(([x, y, r, h], i) => out.push({ x0: x - r, x1: x + r, y0: y - r, y1: y + r, node: <g key={`tank${i}`}>{cylinder(x, y, r, 0, h, MAT.cream, tod, "t")}</g> }));
  const tones = [MAT.rust, MAT.teal, MAT.brass, "#5d6f8a", MAT.brick2];
  for (let i = 0; i < 12; i++) {
    const x = 15.9 + (i % 2) * 0.72;
    const y = 16.8 + Math.floor(i / 4) * 0.4;
    const z = (Math.floor(i / 2) % 2) * 7;
    out.push({ x0: x, x1: x + 0.66, y0: y, y1: y + 0.34, node: <g key={`box${i}`}>{prism({ x, y, w: 0.66, d: 0.34 }, z, z + 7, tones[i % 5], tod, "c")}</g> });
  }
  [14.2, 17.9].forEach((y, i) => {
    const col = tod === "day" ? MAT.crane : tod === "dusk" ? "#b8704a" : "#3a3456";
    const base = P(12.35, y, 2);
    const top = P(12.35, y, 96);
    const jib = P(10.4, y, 92);
    const tail = P(13.3, y, 92);
    const hookTop = P(10.9, y, 92);
    const hook = P(10.9, y, 40);
    out.push({
      x0: 12.2,
      x1: 12.5,
      y0: y - 0.1,
      y1: y + 0.1,
      node: (
        <g key={`crane${i}`} stroke={col} fill="none">
          <path d={`M${base[0] - 3} ${base[1]}L${top[0] - 3} ${top[1]}M${base[0] + 3} ${base[1]}L${top[0] + 3} ${top[1]}`} strokeWidth={1.4} />
          <path d={Array.from({ length: 9 }, (_, k) => `M${base[0] - 3} ${base[1] - k * 10.5}L${base[0] + 3} ${base[1] - (k + 1) * 10.5}`).join("")} strokeWidth={0.7} />
          <path d={`M${tail[0]} ${tail[1]}L${jib[0]} ${jib[1]}M${top[0]} ${top[1] - 12}L${jib[0]} ${jib[1]}M${top[0]} ${top[1] - 12}L${tail[0]} ${tail[1]}`} strokeWidth={1.2} />
          <line x1={hookTop[0]} y1={hookTop[1]} x2={hook[0]} y2={hook[1]} strokeWidth={0.6} />
          <rect x={tail[0] - 4} y={tail[1] - 2} width={8} height={7} fill={col} stroke="none" />
          {tod !== "day" && <circle cx={top[0]} cy={top[1] - 13} r={1.6} fill="#ff4d45" stroke="none" className="beacon" />}
        </g>
      ),
    });
  });
  return out;
}

const City = memo(function City({ tod }: { tod: Tod }) {
  const items: Item[] = [];
  CITY.forEach(({ b, district }, i) => {
    const node = building(b, tod, i + 1);
    const box = { x0: b.x, x1: b.x + b.w, y0: b.y, y1: b.y + b.d };
    if (!district) items.push({ ...box, node: <g key={`b${i}`}>{node}</g> });
    else
      items.push({
        ...box,
        node: (
          <g key={`b${i}`} data-district={district === "garage" ? undefined : district} className={district === "garage" ? "closed" : "dist"}>
            {node}
          </g>
        ),
      });
  });
  FILL.forEach((b, i) => items.push({ x0: b.x, x1: b.x + b.w, y0: b.y, y1: b.y + b.d, node: <g key={`f${i}`}>{building(b, tod, 500 + i)}</g> }));
  // street trees and the park
  const trees: Array<[number, number, number]> = [];
  for (let y = -2.4; y < 25; y += 1.3) trees.push([8.7, y + (hash(y) - 0.5) * 0.3, 0.9]);
  for (let i = 0; i < 16; i++) {
    const x = 4.7 + hash(i * 3) * 2.6;
    const y = 12.7 + hash(i * 5 + 1) * 2.6;
    if (Math.abs(x - 6) < 0.25 || Math.abs(y - 14) < 0.25) continue; // keep the paths clear
    trees.push([x, y, 1 + hash(i) * 0.3]);
  }
  (
    [
      [4.7, 11.35],
      [7.3, 11.35],
      [6.8, 6.9],
      [6.3, 7.25],
      [7.35, 7.1],
      [3.3, 21.9],
      [6.6, 21.8],
      [1.2, 3.4],
      [21.2, 11.3],
    ] as const
  ).forEach(([x, y]) => trees.push([x, y, 1]));
  trees.forEach(([x, y, s], i) => items.push({ x0: x - 0.1, x1: x + 0.1, y0: y - 0.1, y1: y + 0.1, node: tree(x, y, s, tod, i, 2, `tr${i}`) }));
  LAMPS.forEach(([x, y], i) => items.push({ x0: x - 0.05, x1: x + 0.05, y0: y - 0.05, y1: y + 0.05, node: lampPost(x, y, tod, `lp${i}`) }));
  items.push({ x0: 5.7, x1: 6.3, y0: 13.7, y1: 14.3, node: <g key="fountain">{cylinder(6, 14, 0.3, 2, 5, MAT.stone, tod, "f")}</g> });
  items.push(...bridgeWorks(tod), watcherTower(tod), ...special(tod));
  return <g>{isoSort(items).map((it) => it.node)}</g>;
});

/** His searchlight, after dark: a cone from the tower to the streets, sweeping. */
const Searchlight = memo(function Searchlight({ tod }: { tod: Tod }) {
  if (tod === "day") return null;
  const lens = P(10.7, 8.2, 218);
  const spots = [P(5.5, 2.5), P(16, 2.5), P(18.5, 15), P(3.5, 15), P(5.5, 2.5)];
  const cone = (s: number[]) => `M${lens[0]} ${lens[1]}L${s[0] - 22} ${s[1]}L${s[0] + 22} ${s[1]}Z`;
  const dur = "26s";
  const keyTimes = "0;0.25;0.5;0.75;1";
  return (
    <g className="searchlight" opacity={tod === "dusk" ? 0.5 : 1}>
      <path fill="url(#beam)" d={cone(spots[0])}>
        <animate attributeName="d" dur={dur} repeatCount="indefinite" keyTimes={keyTimes} values={spots.map(cone).join(";")} />
      </path>
      <ellipse cx={spots[0][0]} cy={spots[0][1]} rx={26} ry={13} fill="#fff3c4" opacity={0.3}>
        <animate attributeName="cx" dur={dur} repeatCount="indefinite" keyTimes={keyTimes} values={spots.map((s) => s[0]).join(";")} />
        <animate attributeName="cy" dur={dur} repeatCount="indefinite" keyTimes={keyTimes} values={spots.map((s) => s[1]).join(";")} />
      </ellipse>
    </g>
  );
});

/* ── selection: plots and markers ────────────────── */

type Place = District | "garage";
export const PLACES: Record<Place, { name: string; icon: IconName; at: [number, number, number]; plot: { x: number; y: number; w: number; d: number } }> = {
  river: { name: "The river", icon: "river", at: [10.5, 12, 104], plot: { x: 9, y: -2, w: 3, d: 26 } },
  hq: { name: "Operations HQ", icon: "hq", at: [5.95, 1.65, 196], plot: { x: 4.4, y: 0.4, w: 3.2, d: 3.2 } },
  archive: { name: "The Archive", icon: "archive", at: [6, 10, 106], plot: { x: 4.4, y: 8.4, w: 3.2, d: 3.2 } },
  terminal: { name: "Terminal", icon: "terminal", at: [14.8, 1.7, 150], plot: { x: 13.4, y: 0.4, w: 4.2, d: 3.2 } },
  safehouse: { name: "Your safehouse", icon: "safehouse", at: [5.45, 17.5, 92], plot: { x: 4.4, y: 16.4, w: 3.2, d: 3.2 } },
  garage: { name: "Garage · opens later", icon: "lock", at: [15.5, 9.7, 70], plot: { x: 13.4, y: 8.4, w: 4.2, d: 3.2 } },
};

function Plot({ d, tod }: { d: District; tod: Tod }) {
  const p = PLACES[d].plot;
  return <path className="plot" d={poly(P(p.x, p.y, 2), P(p.x + p.w, p.y, 2), P(p.x + p.w, p.y + p.d, 2), P(p.x, p.y + p.d, 2))} stroke={tod === "day" ? "#14121f" : "#e5ff55"} />;
}

function Marker({ id, selected, locked, live }: { id: Place; selected: boolean; locked: boolean; live: boolean }) {
  const m = PLACES[id];
  const [x, y] = P(...m.at);
  const w = id === "garage"
    ? 212
    : id === "hq"
      ? 142
      : id === "archive"
        ? 116
        : id === "terminal"
          ? 116
          : id === "river"
            ? 108
            : id === "safehouse"
              ? 116
              : 36 + m.name.length * 6.7;
  const top = y - 32;
  return (
    <g className={`marker ${selected ? "sel" : ""} ${locked ? "locked" : ""} ${id === "garage" ? "closed" : ""}`} data-district={id === "garage" ? undefined : id}>
      <line x1={x} y1={top + 22} x2={x} y2={y} className="marker-pole" />
      <circle cx={x} cy={y} r={2.2} className="marker-foot" />
      <g transform={`translate(${(x - w / 2).toFixed(1)} ${top.toFixed(1)})`}>
        <rect width={w} height={22} rx={2} className="marker-plate" />
        <path d={iconPath(locked ? "lock" : m.icon)} transform="translate(8 3)" className="marker-icon" />
        <text x={29} y={15} textLength={Math.max(48, w - 37)} lengthAdjust="spacingAndGlyphs" className="marker-text">
          {m.name}
        </text>
        {live && <circle cx={w - 1} cy={1} r={3.5} className="marker-live" />}
      </g>
    </g>
  );
}

/* ── the map ─────────────────────────────────────── */

interface Props {
  selected: District;
  onSelect: (d: District) => void;
  locked: District[];
  live: District[]; // places with something new
  tod: Tod;
  weather: Weather;
  motion: boolean;
}

const VIEW = { x: 0, y: -70, w: 1200, h: 900 };
const ZOOM = 1.12;

function CityMap({ selected, onSelect, locked, live, tod, weather, motion }: Props) {
  const [fx, fy] = P(...PLACES[selected].at);
  // the camera leans toward the district you picked
  const origin = `${(((fx - VIEW.x) / VIEW.w) * 100).toFixed(1)}% ${(((fy + 60 - VIEW.y) / VIEW.h) * 100).toFixed(1)}%`;
  return (
    <svg
      className={`citymap tod-${tod}`}
      viewBox={`${VIEW.x} ${VIEW.y} ${VIEW.w} ${VIEW.h}`}
      preserveAspectRatio="xMidYMid slice"
      style={{ transform: `scale(${ZOOM})`, transformOrigin: origin }}
      onClick={(e) => {
        const d = (e.target as Element).closest("[data-district]")?.getAttribute("data-district") as District | null;
        if (d) onSelect(d);
      }}
      aria-hidden
    >
      <defs>
        <radialGradient id="eyeglow">
          <stop offset="0" stopColor="#ff625b" stopOpacity="0.55" />
          <stop offset="1" stopColor="#ff625b" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="beam" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff3c4" stopOpacity="0.02" />
          <stop offset="1" stopColor="#fff3c4" stopOpacity="0.2" />
        </linearGradient>
        <linearGradient id={`frontfade-${tod}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={GROUND[tod].asphalt} stopOpacity="0" />
          <stop offset="1" stopColor={GROUND[tod].asphalt} stopOpacity="0.9" />
        </linearGradient>
      </defs>
      <Sky tod={tod} />
      <Ring tod={tod} />
      <Ground tod={tod} weather={weather} />
      {motion && <Life tod={tod} below />}
      <Decks tod={tod} />
      {motion && <Life tod={tod} below={false} />}
      <Plot d={selected} tod={tod} />
      <City tod={tod} />
      {motion && <Searchlight tod={tod} />}
      {weather === "fog" && (
        <g className="fogbank" fill={tod === "day" ? "#eef0ee" : tod === "dusk" ? "#c99aa8" : "#6a6a9a"}>
          <ellipse cx={560} cy={420} rx={420} ry={60} opacity={0.22} />
          <ellipse cx={760} cy={560} rx={380} ry={50} opacity={0.18} />
          <ellipse cx={380} cy={600} rx={300} ry={44} opacity={0.16} />
        </g>
      )}
      <rect x={-300} y={700} width={1800} height={200} fill={`url(#frontfade-${tod})`} />
      {(Object.keys(PLACES) as Place[]).map((id) => (
        <Marker key={id} id={id} selected={id === selected} locked={id !== "garage" && locked.includes(id)} live={id !== "garage" && live.includes(id)} />
      ))}
    </svg>
  );
}

export default memo(CityMap);
