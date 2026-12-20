import type { ReactNode } from "react";

/**
 * The city's drawing kit: one isometric projection, one light, one set of materials.
 * Every building is lit by the same rule, so day, dusk and night stay coherent.
 * All original vector drawing; no image assets.
 */

export type Tod = "day" | "dusk" | "night";
export type Pt = [number, number];

export const TW = 26; // half a tile, horizontally
export const TH = 13;
export const OX = 600;
export const OY = 236;

export const P = (x: number, y: number, z = 0): Pt => [OX + (x - y) * TW, OY + (x + y) * TH - z];
const f1 = (v: number) => Math.round(v * 10) / 10;
export const poly = (...ps: Pt[]) => `M${ps.map(([a, b]) => `${f1(a)} ${f1(b)}`).join("L")}Z`;
/** Integer-only hash in [0,1): Math.sin rounds differently on server and client, which broke hydration. */
export const hash = (n: number) => {
  let h = Math.imul(((n * 1000) | 0) ^ 0x9e3779b9, 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
};

/* ── colour and light ─────────────────────────────── */

const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const hex = (c: number[]) => "#" + c.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0")).join("");
export const mix = (a: string, b: string, t: number) => {
  const x = rgb(a);
  const y = rgb(b);
  return hex(x.map((v, i) => v + (y[i] - v) * t));
};
const mul = (a: string, k: number) => hex(rgb(a).map((v) => v * k));

export type Face = "t" | "l" | "r";
// [brightness, tint, tint amount]. The light comes from the front-left: l faces are lit, r faces fall in shade.
const LIGHT: Record<Tod, Record<Face, [number, string, number]>> = {
  day: { t: [1.07, "#fff3dc", 0.1], l: [1, "#ffe9c8", 0.06], r: [0.68, "#3f5278", 0.16] },
  dusk: { t: [0.8, "#ffb074", 0.26], l: [0.8, "#ff8a52", 0.3], r: [0.4, "#3b2a5e", 0.5] },
  night: { t: [0.36, "#2c2558", 0.55], l: [0.28, "#241e4c", 0.6], r: [0.2, "#151231", 0.62] },
};
const shadeCache = new Map<string, string>();
export function shade(base: string, f: Face, tod: Tod) {
  const k = base + f + tod;
  let c = shadeCache.get(k);
  if (!c) {
    const [m, tint, t] = LIGHT[tod][f];
    c = mix(mul(base, m), tint, t);
    shadeCache.set(k, c);
  }
  return c;
}

export const MAT = {
  brick: "#b4654b",
  brick2: "#8f4c3b",
  stone: "#dccbaa",
  sand: "#d0b085",
  plaster: "#e4d5bb",
  concrete: "#bcb4a7",
  dark: "#6c6a6b",
  hq: "#575b66",
  glass: "#6f9cbc",
  glass2: "#4d7d9e",
  metal: "#9aa0a8",
  roof: "#5f5853",
  tile: "#a45a43",
  rust: "#a0603e",
  teal: "#4b8f88",
  brass: "#c79a4a",
  cream: "#efe2c6",
  crane: "#d08a35",
} as const;

const LIT_NIGHT = ["#ffb054", "#ffcd85", "#ff9a48", "#ffe2ad"];
const LIT_DUSK = ["#ffc47a", "#ffb262"];
const OCC: Record<Tod, number> = { day: 0, dusk: 0.3, night: 0.6 };

function windowColor(tod: Tod, f: "l" | "r", on: boolean, k: number, cool?: string): string {
  if (tod === "day") return f === "l" ? (k % 5 === 0 ? "#8aa9be" : "#a9c5d6") : k % 5 === 0 ? "#566f86" : "#6c88a1";
  if (on) return cool ?? (tod === "dusk" ? LIT_DUSK[k % 2] : LIT_NIGHT[k % 4]);
  if (tod === "dusk") return f === "l" ? "#6f5f7e" : "#382f52";
  return f === "l" ? "#1b1735" : "#121028";
}

/* ── primitives ───────────────────────────────────── */

export interface Box {
  x: number;
  y: number;
  w: number;
  d: number;
}

/** A lit box from z0 to z1: right face, left face, top. */
export function prism(b: Box, z0: number, z1: number, mat: string, tod: Tod, key: string | number, topMat?: string): ReactNode {
  const { x, y, w, d } = b;
  return (
    <g key={key}>
      <path d={poly(P(x + w, y, z1), P(x + w, y + d, z1), P(x + w, y + d, z0), P(x + w, y, z0))} fill={shade(mat, "r", tod)} />
      <path d={poly(P(x, y + d, z1), P(x + w, y + d, z1), P(x + w, y + d, z0), P(x, y + d, z0))} fill={shade(mat, "l", tod)} />
      <path d={poly(P(x, y, z1), P(x + w, y, z1), P(x + w, y + d, z1), P(x, y + d, z1))} fill={shade(topMat ?? mat, "t", tod)} />
    </g>
  );
}

export type WinStyle = "punched" | "ribbon" | "curtain" | "high" | "none";

/** Windows on both visible faces, merged into one path per colour. */
function facade(b: Box, z0: number, z1: number, style: WinStyle, tod: Tod, seed: number, occ: number, floor: number, cool?: string): ReactNode {
  if (style === "none") return null;
  const groups = new Map<string, string[]>();
  const add = (c: string, d: string) => {
    const g = groups.get(c);
    if (g) g.push(d);
    else groups.set(c, [d]);
  };
  const lines: string[] = [];
  const faces: Array<["l" | "r", number]> = [
    ["l", b.w],
    ["r", b.d],
  ];
  for (const [f, width] of faces) {
    const Q = (u: number, z: number): Pt => (f === "l" ? P(b.x + u, b.y + b.d, z) : P(b.x + b.w, b.y + u, z));
    const rect = (u0: number, u1: number, za: number, zb: number) => poly(Q(u0, zb), Q(u1, zb), Q(u1, za), Q(u0, za));
    let k = Math.floor(seed * 7) + (f === "r" ? 1000 : 0);
    const on = () => hash(++k) < occ * OCC[tod];
    if (style === "high") {
      const z = z1 - floor * 0.9;
      for (let u = 0.15; u < width - 0.2; u += 0.4) add(windowColor(tod, f, on(), k, cool), rect(u, u + 0.24, z, z + floor * 0.4));
      continue;
    }
    for (let z = z0 + floor * 0.35; z < z1 - floor * 0.45; z += floor) {
      if (style === "punched") {
        for (let u = 0.14; u < width - 0.2; u += 0.42) add(windowColor(tod, f, on(), k, cool), rect(u, u + 0.2, z, z + floor * 0.48));
      } else if (style === "ribbon") {
        for (let u = 0.08; u < width - 0.12; u += 0.5) add(windowColor(tod, f, on(), k, cool), rect(u, Math.min(width - 0.08, u + 0.5), z, z + floor * 0.42));
      } else {
        // after dark a glass face is floors of lit rooms between dark spandrels, not one lit slab
        for (let u = 0; u < width - 0.01; u += 0.34)
          if (tod === "day") add(windowColor(tod, f, on(), k, cool), rect(u, Math.min(width, u + 0.34), z - floor * 0.35, z + floor * 0.65));
          else add(windowColor(tod, f, on(), k, cool), rect(u + 0.03, Math.min(width, u + 0.34) - 0.03, z, z + floor * 0.42));
      }
    }
    if (style === "curtain") {
      // mullions: the grid that makes a glass face read as glass
      for (let u = 0.34; u < width; u += 0.34) lines.push(poly(Q(u, z0), Q(u, z1)).replace("Z", ""));
    }
  }
  const mull = tod === "day" ? "rgba(40,60,80,0.35)" : "rgba(0,0,0,0.45)";
  return (
    <g>
      {[...groups].map(([c, ds]) => (
        <path key={c} d={ds.join("")} fill={c} />
      ))}
      {lines.length > 0 && <path d={lines.join("")} stroke={mull} strokeWidth={0.8} fill="none" />}
    </g>
  );
}

/** A vertical cylinder (silo, tank, smokestack), lit like the boxes. */
export function cylinder(cx: number, cy: number, r: number, z0: number, z1: number, mat: string, tod: Tod, key: string | number, cap = true): ReactNode {
  const [x0, y0] = P(cx, cy, z0);
  const [x1, y1] = P(cx, cy, z1);
  const rx = TW * r * 1.414;
  const ry = TH * r * 1.414;
  const L = `M${f1(x1 - rx)} ${f1(y1)}L${f1(x0 - rx)} ${f1(y0)}A${f1(rx)} ${f1(ry)} 0 0 0 ${f1(x0)} ${f1(y0 + ry)}L${f1(x1)} ${f1(y1 + ry)}A${f1(rx)} ${f1(ry)} 0 0 1 ${f1(x1 - rx)} ${f1(y1)}Z`;
  const R = `M${f1(x1)} ${f1(y1 + ry)}L${f1(x0)} ${f1(y0 + ry)}A${f1(rx)} ${f1(ry)} 0 0 0 ${f1(x0 + rx)} ${f1(y0)}L${f1(x1 + rx)} ${f1(y1)}A${f1(rx)} ${f1(ry)} 0 0 1 ${f1(x1)} ${f1(y1 + ry)}Z`;
  return (
    <g key={key}>
      <path d={L} fill={shade(mat, "l", tod)} />
      <path d={R} fill={shade(mat, "r", tod)} />
      {cap && <ellipse cx={x1} cy={y1} rx={rx} ry={ry} fill={shade(mat, "t", tod)} />}
    </g>
  );
}

/* ── buildings ────────────────────────────────────── */

export type RoofProp = "ac" | "tank" | "antenna" | "dish" | "helipad" | "garden" | "crown";

export interface Bld extends Box {
  h: number;
  mat: string;
  win?: WinStyle;
  floor?: number;
  occ?: number; // 0–1, how many windows are lit after dark
  roof?: RoofProp[];
  gable?: number; // pitched roof height
  saw?: boolean; // sawtooth roof
  tiers?: Array<{ inset: number; h: number; win?: WinStyle }>; // setbacks
  cool?: string; // lit window colour override (the terminal's screens)
  sign?: { text: string; face: "l" | "r"; z: number; color?: string };
}

function roofProps(b: Box, z: number, props: RoofProp[], tod: Tod, seed: number): ReactNode[] {
  const out: ReactNode[] = [];
  const cx = b.x + b.w / 2;
  const cy = b.y + b.d / 2;
  props.forEach((p, i) => {
    const jx = b.x + 0.15 + hash(seed + i) * Math.max(0, b.w - 0.6);
    const jy = b.y + 0.15 + hash(seed + i + 9) * Math.max(0, b.d - 0.55);
    if (p === "ac") {
      out.push(prism({ x: jx, y: jy, w: 0.32, d: 0.26 }, z, z + 5, MAT.metal, tod, `ac${i}`));
      out.push(prism({ x: jx + 0.05, y: jy + 0.36, w: 0.22, d: 0.2 }, z, z + 4, MAT.metal, tod, `ac2${i}`));
    }
    if (p === "tank") {
      const legs = P(jx + 0.2, jy + 0.2, z);
      out.push(<line key={`tl${i}`} x1={legs[0] - 4} y1={legs[1]} x2={legs[0] - 4} y2={legs[1] - 7} stroke={shade(MAT.roof, "r", tod)} strokeWidth={1} />);
      out.push(<line key={`tr${i}`} x1={legs[0] + 4} y1={legs[1]} x2={legs[0] + 4} y2={legs[1] - 7} stroke={shade(MAT.roof, "r", tod)} strokeWidth={1} />);
      out.push(cylinder(jx + 0.2, jy + 0.2, 0.2, z + 7, z + 19, "#8a6a4a", tod, `tk${i}`));
      const top = P(jx + 0.2, jy + 0.2, z + 19);
      out.push(<path key={`tc${i}`} d={`M${top[0] - 7.3} ${top[1]}L${top[0]} ${top[1] - 6}L${top[0] + 7.3} ${top[1]}Z`} fill={shade("#6e5238", "t", tod)} />);
    }
    if (p === "antenna") {
      const [ax, ay] = P(cx, cy, z);
      out.push(<line key={`an${i}`} x1={ax} y1={ay} x2={ax} y2={ay - 46} stroke={tod === "day" ? "#6a6f78" : "#3a3e55"} strokeWidth={1.4} />);
      out.push(<line key={`an2${i}`} x1={ax - 5} y1={ay - 30} x2={ax + 5} y2={ay - 30} stroke={tod === "day" ? "#6a6f78" : "#3a3e55"} strokeWidth={1} />);
      out.push(<circle key={`ar${i}`} cx={ax} cy={ay - 47} r={1.8} className={tod === "day" ? undefined : "beacon"} fill="#ff4d45" />);
    }
    if (p === "dish") {
      const [dx, dy] = P(jx + 0.2, jy + 0.2, z + 6);
      out.push(<line key={`dm${i}`} x1={dx} y1={dy + 6} x2={dx} y2={dy} stroke={shade(MAT.metal, "r", tod)} strokeWidth={1.5} />);
      out.push(<ellipse key={`dd${i}`} cx={dx} cy={dy - 2} rx={7} ry={4.5} transform={`rotate(-28 ${dx} ${dy - 2})`} fill={shade("#e8e4dc", "l", tod)} stroke={shade("#9a958c", "r", tod)} strokeWidth={0.8} />);
    }
    if (p === "helipad") {
      const [hx, hy] = P(cx, cy, z);
      const rx = TW * Math.min(b.w, b.d) * 0.55;
      out.push(<ellipse key={`hp${i}`} cx={hx} cy={hy} rx={rx} ry={rx / 2} fill="none" stroke={tod === "night" ? "#e5ff55" : "#f1e9d9"} strokeOpacity={tod === "night" ? 0.55 : 0.8} strokeWidth={1.4} />);
      out.push(<path key={`hh${i}`} d={`M${hx - 5} ${hy - 2.5}L${hx + 1} ${hy + 0.5}M${hx - 1} ${hy - 0.5}L${hx + 5} ${hy + 2.5}M${hx - 2} ${hy - 4}L${hx - 4} ${hy}M${hx + 4} ${hy}L${hx + 2} ${hy + 4}`} stroke={tod === "night" ? "#e5ff55" : "#f1e9d9"} strokeOpacity={0.8} strokeWidth={1.2} />);
    }
    if (p === "garden") {
      for (let t = 0; t < 4; t++) out.push(tree(b.x + 0.25 + hash(seed + t * 3) * (b.w - 0.5), b.y + 0.25 + hash(seed + t * 5) * (b.d - 0.5), 0.55, tod, seed + t, z, `g${i}${t}`));
    }
    if (p === "crown") {
      const [tx, ty] = P(cx, cy, z);
      const c = tod === "day" ? "#c79a4a" : tod === "dusk" ? "#ffcf86" : "#e5ff55";
      out.push(<path key={`cr${i}`} d={`M${tx - 9} ${ty - 2}L${tx} ${ty - 40}L${tx + 9} ${ty - 2}Z`} fill={shade(MAT.metal, "l", tod)} />);
      out.push(<path key={`cr2${i}`} d={`M${tx} ${ty - 40}L${tx + 9} ${ty - 2}L${tx} ${ty + 2}Z`} fill={shade(MAT.metal, "r", tod)} />);
      out.push(<line key={`cr3${i}`} x1={tx} y1={ty - 40} x2={tx} y2={ty - 70} stroke={c} strokeWidth={1.4} />);
      if (tod !== "day") out.push(<circle key={`cr4${i}`} cx={tx} cy={ty - 71} r={2} fill="#ff4d45" className="beacon" />);
    }
  });
  return out;
}

/** A sign painted on a face, sheared to the face's slope. */
function faceSign(b: Box, z: number, s: NonNullable<Bld["sign"]>, tod: Tod): ReactNode {
  const [x, y] = s.face === "l" ? P(b.x + 0.2, b.y + b.d, z) : P(b.x + b.w, b.y + b.d - 0.2, z);
  const m = s.face === "l" ? `matrix(1 0.5 0 1 ${x} ${y})` : `matrix(1 -0.5 0 1 ${x} ${y})`;
  const fill = s.color ?? (tod === "day" ? "#2a2522" : tod === "dusk" ? "#ffd9a0" : "#ffcf86");
  return (
    <text transform={m} className="face-sign" fill={fill} opacity={tod === "day" ? 0.85 : 1}>
      {s.text}
    </text>
  );
}

export function building(b: Bld, tod: Tod, seed: number): ReactNode {
  const out: ReactNode[] = [];
  const floor = b.floor ?? 13;
  const occ = b.occ ?? 0.6;
  const roofMat = b.gable ? MAT.tile : mix(b.mat, MAT.roof, 0.55);
  out.push(prism(b, 0, b.h, b.mat, tod, "body", roofMat));
  if (b.win === "curtain") {
    // glass faces reflect the sky by day and go dark at night
    const glass = tod === "day" ? MAT.glass : tod === "dusk" ? "#7a6890" : "#141a34";
    out.push(
      <g key="glass">
        <path d={poly(P(b.x + b.w, b.y, b.h), P(b.x + b.w, b.y + b.d, b.h), P(b.x + b.w, b.y + b.d, 0), P(b.x + b.w, b.y, 0))} fill={shade(glass, "r", tod === "day" ? "day" : "dusk")} />
        <path d={poly(P(b.x, b.y + b.d, b.h), P(b.x + b.w, b.y + b.d, b.h), P(b.x + b.w, b.y + b.d, 0), P(b.x, b.y + b.d, 0))} fill={shade(glass, "l", tod === "day" ? "day" : "dusk")} />
        {tod === "day" && (
          <path
            d={poly(P(b.x + b.w * 0.15, b.y + b.d, b.h * 0.95), P(b.x + b.w * 0.4, b.y + b.d, b.h * 0.95), P(b.x + b.w * 0.25, b.y + b.d, b.h * 0.25), P(b.x, b.y + b.d, b.h * 0.25))}
            fill="#ffffff"
            opacity={0.12}
          />
        )}
      </g>,
    );
  }
  out.push(<g key="win">{facade(b, 0, b.h, b.win ?? "punched", tod, seed, occ, floor, b.cool)}</g>);
  if (b.sign) out.push(<g key="sign">{faceSign(b, b.sign.z, b.sign, tod)}</g>);

  let top = b.h;
  let box: Box = b;
  if (b.gable) {
    const { x, y, w, d } = b;
    const rh = b.gable;
    out.push(
      <g key="gable">
        <path d={poly(P(x, y, top), P(x + w, y, top), P(x + w, y + d / 2, top + rh), P(x, y + d / 2, top + rh))} fill={shade(MAT.tile, "t", tod)} />
        <path d={poly(P(x + w, y, top), P(x + w, y + d, top), P(x + w, y + d / 2, top + rh))} fill={shade(b.mat, "r", tod)} />
        <path d={poly(P(x, y + d, top), P(x + w, y + d, top), P(x + w, y + d / 2, top + rh), P(x, y + d / 2, top + rh))} fill={shade(MAT.tile, "l", tod)} />
        <path d={poly(P(x, y + d / 2, top + rh), P(x + w, y + d / 2, top + rh)).replace("Z", "")} stroke={shade(MAT.tile, "r", tod)} strokeWidth={1} />
      </g>,
    );
    // a chimney
    out.push(prism({ x: x + w * 0.7, y: y + d * 0.2, w: 0.14, d: 0.14 }, top, top + rh + 5, MAT.brick2, tod, "chim"));
    return <g>{out}</g>;
  }
  if (b.saw) {
    const { x, y, w, d } = b;
    const n = Math.max(2, Math.round(d / 0.55));
    const step = d / n;
    for (let i = 0; i < n; i++) {
      const y0 = y + i * step;
      // glazed north face, then the slope down to the next tooth
      out.push(
        <g key={`saw${i}`}>
          <path d={poly(P(x, y0, top), P(x + w, y0, top), P(x + w, y0, top + 9), P(x, y0, top + 9))} fill={windowColor(tod, "r", tod !== "day", i, undefined)} />
          <path d={poly(P(x, y0, top + 9), P(x + w, y0, top + 9), P(x + w, y0 + step, top), P(x, y0 + step, top))} fill={shade(MAT.metal, "t", tod)} />
          <path d={poly(P(x + w, y0, top), P(x + w, y0, top + 9), P(x + w, y0 + step, top))} fill={shade(b.mat, "r", tod)} />
        </g>,
      );
    }
    return <g>{out}</g>;
  }
  // flat roof: a parapet line, then setbacks and kit
  const inset = 0.07;
  out.push(
    <path
      key="parapet"
      d={poly(P(b.x + inset, b.y + inset, top), P(b.x + b.w - inset, b.y + inset, top), P(b.x + b.w - inset, b.y + b.d - inset, top), P(b.x + inset, b.y + b.d - inset, top))}
      fill={shade(mix(roofMat, "#000000", 0.18), "t", tod)}
    />,
  );
  (b.tiers ?? []).forEach((t, i) => {
    box = { x: box.x + t.inset, y: box.y + t.inset, w: box.w - 2 * t.inset, d: box.d - 2 * t.inset };
    out.push(prism(box, top, top + t.h, b.mat, tod, `tier${i}`, roofMat));
    out.push(<g key={`tw${i}`}>{facade(box, top, top + t.h, t.win ?? b.win ?? "punched", tod, seed + i * 31, occ, floor, b.cool)}</g>);
    top += t.h;
  });
  out.push(...roofProps(box, top, b.roof ?? [], tod, Math.floor(seed * 13)));
  return <g>{out}</g>;
}

/* ── street furniture ─────────────────────────────── */

export function tree(x: number, y: number, s: number, tod: Tod, seed: number, z = 0, key: string | number = "t"): ReactNode {
  const [px, py] = P(x, y, z);
  const pal = { day: ["#4f7a3c", "#79a457", "#5c3f2a"], dusk: ["#3f4a35", "#8a7a45", "#3b2a22"], night: ["#13242a", "#1f3536", "#0e1018"] }[tod];
  const r = 7.5 * s * (0.85 + hash(seed) * 0.3);
  return (
    <g key={key}>
      {tod === "day" && z === 0 && <ellipse cx={px + 8 * s} cy={py - 2} rx={r * 1.1} ry={r * 0.5} fill="#1d1a2e" opacity={0.18} />}
      <line x1={px} y1={py} x2={px} y2={py - 9 * s} stroke={pal[2]} strokeWidth={1.8 * s} />
      <circle cx={px} cy={py - 9 * s - r * 0.7} r={r} fill={pal[0]} />
      <circle cx={px - r * 0.3} cy={py - 9 * s - r * 0.95} r={r * 0.62} fill={pal[1]} />
    </g>
  );
}

export function lampPost(x: number, y: number, tod: Tod, key: string | number): ReactNode {
  const [px, py] = P(x, y);
  const pole = tod === "day" ? "#4a4d57" : "#2c2f44";
  return (
    <g key={key}>
      <line x1={px} y1={py} x2={px} y2={py - 22} stroke={pole} strokeWidth={1.3} />
      <line x1={px} y1={py - 22} x2={px + 4} y2={py - 20} stroke={pole} strokeWidth={1.3} />
      <circle cx={px + 4} cy={py - 19.5} r={1.8} fill={tod === "day" ? "#d9d4c4" : "#ffd28a"} />
    </g>
  );
}

/** Where a street lamp lights the ground after dark. Drawn on the ground layer, under everything. */
export function lampPool(x: number, y: number, key: string | number): ReactNode {
  const [px, py] = P(x, y);
  return <ellipse key={key} cx={px + 4} cy={py + 1} rx={20} ry={10} fill="url(#lampglow)" />;
}

/** Back-to-front order for boxes that never overlap on the ground. */
export interface Item {
  x0: number;
  x1: number;
  y0: number;
  y1: number;
  node: ReactNode;
}
export function isoSort(items: Item[]): Item[] {
  const n = items.length;
  const sx = items.map((a) => [OX + (a.x0 - a.y1) * TW, OX + (a.x1 - a.y0) * TW]);
  const after: number[][] = items.map(() => []);
  const indeg = new Array(n).fill(0);
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      if (i === j || sx[i][1] <= sx[j][0] || sx[j][1] <= sx[i][0]) continue; // no overlap on screen
      const a = items[i];
      const b = items[j];
      // a is behind b when it ends before b starts on either ground axis
      if (a.x1 <= b.x0 + 1e-6 || a.y1 <= b.y0 + 1e-6) {
        after[i].push(j);
        indeg[j]++;
      }
    }
  }
  const depth = (a: Item) => a.x0 + a.x1 + a.y0 + a.y1;
  const ready = items.map((_, i) => i).filter((i) => indeg[i] === 0);
  const out: Item[] = [];
  const seen = new Array(n).fill(false);
  while (ready.length) {
    ready.sort((p, q) => depth(items[q]) - depth(items[p]));
    const i = ready.pop()!;
    seen[i] = true;
    out.push(items[i]);
    for (const j of after[i]) if (--indeg[j] === 0) ready.push(j);
  }
  // a cycle (should not happen): keep the rest in plain depth order
  items.forEach((it, i) => !seen[i] && out.push(it));
  return out;
}
