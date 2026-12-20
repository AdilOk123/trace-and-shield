"use client";
import { memo } from "react";

/**
 * The city between nights, drawn isometric. Each district is a destination with a purpose;
 * buildings that do nothing are not clickable. Selection is staged (pick a district), not free movement.
 */

export type District = "hq" | "river" | "archive" | "terminal" | "safehouse";

const TW = 28; // half a tile, horizontally
const TH = 14; // half a tile, vertically
const OX = 600;
const OY = 96;
const N = 18;

const P = (gx: number, gy: number, z = 0): [number, number] => [OX + (gx - gy) * TW, OY + (gx + gy) * TH - z];
const pts = (...ps: Array<[number, number]>) => ps.map((p) => p.map((v) => v.toFixed(1)).join(",")).join(" ");

interface Box {
  x: number;
  y: number;
  w: number;
  d: number;
  h: number;
  lit?: number; // share of windows lit, 0–1
  warm?: boolean; // brass windows instead of archive white
}

// deterministic "random" for window lights
const hash = (n: number) => {
  const s = Math.sin(n * 127.1) * 43758.5453;
  return s - Math.floor(s);
};

function Building({ b, seed, tone = "plain" }: { b: Box; seed: number; tone?: "plain" | "district" | "dim" }) {
  const A = P(b.x, b.y, b.h);
  const B = P(b.x + b.w, b.y, b.h);
  const C = P(b.x + b.w, b.y + b.d, b.h);
  const D = P(b.x, b.y + b.d, b.h);
  const B0 = P(b.x + b.w, b.y);
  const C0 = P(b.x + b.w, b.y + b.d);
  const D0 = P(b.x, b.y + b.d);
  const windows: React.ReactNode[] = [];
  const lit = b.lit ?? 0.3;
  for (let z = 14; z < b.h - 8; z += 13) {
    for (let u = 0.2; u < b.w - 0.2; u += 0.5) {
      const k = seed * 1000 + z * 7 + u * 13;
      const on = hash(k) < lit;
      const [x1, y1] = P(b.x + u, b.y + b.d, z);
      const [x2, y2] = P(b.x + u + 0.24, b.y + b.d, z);
      windows.push(<line key={`l${z}-${u}`} x1={x1} y1={y1} x2={x2} y2={y2} className={on ? (b.warm ? "win warm" : "win on") + (hash(k + 1) < 0.08 ? " flick" : "") : "win"} />);
    }
    for (let u = 0.2; u < b.d - 0.2; u += 0.5) {
      const k = seed * 2000 + z * 5 + u * 17;
      const on = hash(k) < lit * 0.8;
      const [x1, y1] = P(b.x + b.w, b.y + u, z);
      const [x2, y2] = P(b.x + b.w, b.y + u + 0.24, z);
      windows.push(<line key={`r${z}-${u}`} x1={x1} y1={y1} x2={x2} y2={y2} className={on ? (b.warm ? "win warm" : "win on") : "win"} />);
    }
  }
  return (
    <g className={`bld ${tone}`}>
      <polygon className="face-l" points={pts(D, C, C0, D0)} />
      <polygon className="face-r" points={pts(B, C, C0, B0)} />
      <polygon className="face-t" points={pts(A, B, C, D)} />
      {windows}
    </g>
  );
}

const DISTRICTS: Array<{ id: District; name: string; label: [number, number, number]; boxes: Box[] }> = [
  {
    id: "hq",
    name: "Operations HQ",
    label: [3.6, 2.6, 190],
    boxes: [
      { x: 2, y: 2, w: 2, d: 2, h: 150, lit: 0.55 },
      { x: 4.4, y: 2.2, w: 1.4, d: 1.6, h: 70, lit: 0.35 },
      { x: 2.2, y: 4.4, w: 1.6, d: 1.2, h: 52, lit: 0.3 },
    ],
  },
  {
    id: "archive",
    name: "The Archive",
    label: [4.4, 8.2, 96],
    boxes: [
      { x: 3, y: 7.5, w: 3.4, d: 1.8, h: 58, lit: 0.22, warm: true },
      { x: 3.3, y: 7.8, w: 2.8, d: 1.2, h: 74, lit: 0 },
    ],
  },
  {
    id: "safehouse",
    name: "Your safehouse",
    label: [3.2, 13.4, 80],
    boxes: [
      { x: 2.4, y: 13, w: 1.6, d: 1.6, h: 46, lit: 0.6, warm: true },
      { x: 4.4, y: 13.4, w: 1, d: 1, h: 26, lit: 0.2, warm: true },
    ],
  },
  {
    id: "terminal",
    name: "Investigation terminal",
    label: [12.4, 3.2, 128],
    boxes: [
      { x: 11.5, y: 2.4, w: 2, d: 1.8, h: 96, lit: 0.5 },
      { x: 13.8, y: 2.8, w: 1.2, d: 1.2, h: 40, lit: 0.2 },
    ],
  },
];

// The rest of the city: scenery, not clickable.
const FILLER: Box[] = [
  { x: 0.4, y: 6, w: 1.4, d: 1.4, h: 64 },
  { x: 6.2, y: 3, w: 1.2, d: 1.4, h: 88 },
  { x: 0.6, y: 10, w: 1.4, d: 2, h: 40 },
  { x: 6, y: 11, w: 1.2, d: 1.2, h: 34 },
  { x: 6.2, y: 15.4, w: 1.2, d: 1.4, h: 26 },
  { x: 0.6, y: 15.6, w: 1.2, d: 1.2, h: 30 },
  { x: 12.4, y: 6, w: 1.4, d: 1.4, h: 70 },
  { x: 15.4, y: 5.6, w: 1.6, d: 1.6, h: 120 },
  { x: 11.2, y: 12.6, w: 1.6, d: 1.6, h: 30 },
  { x: 14.4, y: 14, w: 1.6, d: 2, h: 84 },
  { x: 16, y: 1, w: 1.2, d: 1.6, h: 46 },
  { x: 16.2, y: 10.8, w: 1.2, d: 1.2, h: 38 },
  { x: 11.4, y: 16, w: 1.2, d: 1.2, h: 34 },
];
// The garage district is dark until it opens.
const GARAGE: Box[] = [
  { x: 12.4, y: 8.6, w: 3, d: 2, h: 34, lit: 0 },
  { x: 13, y: 9, w: 1.8, d: 1.2, h: 42, lit: 0 },
];

const RIVER = { x0: 8, x1: 10 };
const BRIDGES = [3.2, 11.2, 15];
const TOWER = { x: 8.55, y: 6.55, s: 0.9, h: 230 };

const Ground = memo(function Ground() {
  const lines: React.ReactNode[] = [];
  for (let i = 0; i <= N; i++) {
    for (const [a, b] of [
      [0, RIVER.x0],
      [RIVER.x1, N],
    ]) {
      if (i >= a && i <= b) lines.push(<line key={`v${i}-${a}`} className="grid" x1={P(i, 0)[0]} y1={P(i, 0)[1]} x2={P(i, N)[0]} y2={P(i, N)[1]} />);
      lines.push(<line key={`h${i}-${a}`} className="grid" x1={P(a, i)[0]} y1={P(a, i)[1]} x2={P(b, i)[0]} y2={P(b, i)[1]} />);
    }
  }
  return (
    <g>
      <polygon className="bank" points={pts(P(0, 0), P(RIVER.x0, 0), P(RIVER.x0, N), P(0, N))} />
      <polygon className="bank" points={pts(P(RIVER.x1, 0), P(N, 0), P(N, N), P(RIVER.x1, N))} />
      {lines}
      {/* streets: the avenue on each bank and the cross streets to the bridges */}
      <polyline className="street" points={pts(P(6.8, 0), P(6.8, N))} />
      <polyline className="street" points={pts(P(10.8, 0), P(10.8, N))} />
      {BRIDGES.map((y) => (
        <g key={y}>
          <polyline className="street" points={pts(P(0, y), P(RIVER.x0, y))} />
          <polyline className="street" points={pts(P(RIVER.x1, y), P(N, y))} />
        </g>
      ))}
    </g>
  );
});

const River = memo(function River() {
  return (
    <g className="river-g">
      <polygon className="river" points={pts(P(RIVER.x0, 0), P(RIVER.x1, 0), P(RIVER.x1, N), P(RIVER.x0, N))} />
      {[8.4, 8.9, 9.5].map((x, i) => (
        <polyline key={x} className={`ripple r${i}`} points={pts(P(x, 0), P(x, N))} />
      ))}
    </g>
  );
});

function Bridges() {
  return (
    <g className="bridges">
      {BRIDGES.map((y, i) => {
        const a = P(RIVER.x0 - 0.3, y - 0.35, 6);
        const b = P(RIVER.x1 + 0.3, y - 0.35, 6);
        const c = P(RIVER.x1 + 0.3, y + 0.35, 6);
        const d = P(RIVER.x0 - 0.3, y + 0.35, 6);
        const [cx, cy] = P(9, y - 0.35, 22);
        return (
          <g key={y}>
            <polygon className="deck" points={pts(a, b, c, d)} />
            <line className="rail" x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} />
            <line className="rail" x1={d[0]} y1={d[1]} x2={c[0]} y2={c[1]} />
            {/* a camera on every bridge: crossing is public */}
            <line className="cam-post" x1={cx} y1={cy} x2={cx} y2={cy + 16} />
            <circle className="cam" cx={cx} cy={cy} r={3} style={{ animationDelay: `${i * 0.7}s` }} />
          </g>
        );
      })}
    </g>
  );
}

/** His searchlight and the island the tower stands on: ground level, under every building. */
function TowerGround() {
  const t = TOWER;
  const base = P(t.x + t.s / 2, t.y + t.s / 2);
  return (
    <g>
      <g transform={`translate(${base[0]},${base[1]}) scale(1,0.5)`}>
        <g className="sweep">
          <path d="M0 0 L300 -54 A305 305 0 0 1 300 54 Z" className="beam" />
        </g>
      </g>
      <polygon className="island" points={pts(P(t.x - 0.4, t.y - 0.4), P(t.x + t.s + 0.4, t.y - 0.4), P(t.x + t.s + 0.4, t.y + t.s + 0.4), P(t.x - 0.4, t.y + t.s + 0.4))} />
    </g>
  );
}

function Tower({ open }: { open: boolean }) {
  const t = TOWER;
  const top = P(t.x + t.s / 2, t.y + t.s / 2, t.h + 30);
  return (
    <g className="tower">
      <Building b={{ x: t.x, y: t.y, w: t.s, d: t.s, h: t.h, lit: 0.06 }} seed={99} tone="dim" />
      <line className="spire" x1={top[0]} y1={top[1] + 30} x2={top[0]} y2={top[1] - 26} />
      <g className={`map-eye ${open ? "open" : ""}`} transform={`translate(${top[0]},${top[1]})`}>
        <ellipse rx={15} ry={8} className="eye-white" />
        <circle r={5} className="eye-iris" />
      </g>
    </g>
  );
}

interface Props {
  selected: District;
  onSelect: (d: District) => void;
  locked: District[];
  awake: boolean;
}

function CityMap({ selected, onSelect, locked, awake }: Props) {
  type Item = { key: string; depth: number; node: React.ReactNode };
  const items: Item[] = [];
  FILLER.forEach((b, i) => items.push({ key: `f${i}`, depth: b.x + b.w + b.y + b.d, node: <Building b={b} seed={i + 1} /> }));
  GARAGE.forEach((b, i) => items.push({ key: `g${i}`, depth: b.x + b.w + b.y + b.d, node: <Building b={b} seed={50 + i} tone="dim" /> }));
  DISTRICTS.forEach((dist, di) =>
    dist.boxes.forEach((b, i) =>
      items.push({
        key: `${dist.id}${i}`,
        depth: b.x + b.w + b.y + b.d,
        node: (
          <g
            className={`district ${selected === dist.id ? "sel" : ""} ${locked.includes(dist.id) ? "locked" : ""}`}
            onClick={() => onSelect(dist.id)}
          >
            <Building b={b} seed={20 + di * 5 + i} tone="district" />
          </g>
        ),
      }),
    ),
  );
  items.push({ key: "tower", depth: TOWER.x + TOWER.y + 2 * TOWER.s, node: <Tower open={awake} /> });
  items.sort((a, b) => a.depth - b.depth);

  const garageAt = P(14.4, 9.8, 64);
  return (
    <svg className="citymap" viewBox="70 24 1060 600" preserveAspectRatio="xMidYMid meet" aria-hidden>
      <defs>
        <radialGradient id="beam" cx="0" cy="0.5" r="1">
          <stop offset="0" stopColor="#E5FF55" stopOpacity="0.22" />
          <stop offset="1" stopColor="#E5FF55" stopOpacity="0" />
        </radialGradient>
      </defs>
      <Ground />
      <River />
      <g className={`district river-hit ${selected === "river" ? "sel" : ""}`} onClick={() => onSelect("river")}>
        <polygon points={pts(P(RIVER.x0, 0), P(RIVER.x1, 0), P(RIVER.x1, N), P(RIVER.x0, N))} />
      </g>
      <Bridges />
      <TowerGround />
      {items.map((it) => (
        <g key={it.key}>{it.node}</g>
      ))}
      {DISTRICTS.map((d) => {
        const [x, y] = P(...d.label);
        return (
          <g key={d.id} className={`map-label ${selected === d.id ? "sel" : ""}`} transform={`translate(${x},${y})`} onClick={() => onSelect(d.id)}>
            <line y1={7} y2={26} />
            <text y={-2}>{d.name}</text>
          </g>
        );
      })}
      <g className={`map-label ${selected === "river" ? "sel" : ""}`} transform={`translate(${P(9, 13.6, 40).join(",")})`} onClick={() => onSelect("river")}>
        <text y={-2}>The river · three nights</text>
      </g>
      <g className="map-label closed" transform={`translate(${garageAt[0]},${garageAt[1]})`}>
        <text y={-2}>Garage · closed tonight</text>
      </g>
    </svg>
  );
}

export default memo(CityMap);
