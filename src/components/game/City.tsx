"use client";
import type { Tod } from "./cityKit";
import type { Weather } from "./layout";
import { memo, useEffect, useRef, type ReactNode } from "react";
import { watcherSenses } from "@/lib/senses";
import type { EvalResult, LevelConfig, RuleId, ShieldStep, TxStep, UnshieldStep } from "@/lib/types";
import {
  weatherOf,
  buoyX,
  CHEST_Y,
  chestX,
  doorAnchor,
  doorsBuilt,
  doorX,
  EYE,
  H,
  LAMP,
  PAYEE_DOOR,
  PILE,
  scatter,
  SURFACE,
  W,
  YOUR_DOOR,
} from "./layout";

export type Flight = { key: string; kind: "shield" | "unshield"; txId: string } | null;
export interface Camera {
  x: number;
  y: number;
  z: number;
}
export interface Warn {
  eye?: boolean;
  scaleTx?: string[];
  lamp?: boolean;
}

export const SENSE: Record<RuleId, string> = { ADDRESS_REUSE: "The Eye", AMOUNT_MATCH: "The Scale", TIMING_WINDOW: "The Lamp" };

interface Props {
  level: LevelConfig;
  steps: TxStep[];
  result: EvalResult;
  threads?: EvalResult; // what the Watcher has proven so far; lags behind coins still in flight
  built: number;
  destination?: string | null;
  account?: string;
  flight?: Flight;
  seizing?: string[];
  eye?: "open" | "alert" | "closed" | "search";
  warn?: Warn | null;
  camera?: Camera | null;
  labels?: boolean;
  quiet?: boolean; // title-screen backdrop: no HUD-ish labels
  spotlight?: "eye" | "scale" | "lamp" | "river" | "you" | "doors" | null;
  vision?: boolean; // the Watcher's view: only what the public chain shows
  tod?: Tod; // a case can happen by day or at sundown; nights are the default
  weather?: Weather; // overrides the level's own sky
  gaze?: boolean; // the iris follows --gx / --gy set by the parent (the hub's cursor)
  onDoor?: (address: string) => void;
  onChest?: (account: string) => void;
  onBuild?: () => void;
  children?: ReactNode;
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/* ───────────────────────── static scenery ───────────────────────── */

const STARS = scatter(7, 240);
const FAR = scatter(11, 400);
const NEAR = scatter(23, 400);

const Backdrop = memo(function Backdrop() {
  const buildings: Array<{ x: number; w: number; h: number; lit: Array<[number, number]> }> = [];
  for (let x = -10, i = 0; x < W; i++) {
    const w = 44 + FAR[(i * 4) % 400] * 70;
    const h = 70 + FAR[(i * 4 + 1) % 400] * 190;
    const lit: Array<[number, number]> = [];
    for (let k = 0; k < 6; k++) {
      if (FAR[(i * 7 + k) % 400] < 0.32) lit.push([x + 8 + ((k * 13) % Math.max(10, w - 18)), 470 - h + 14 + ((k * 23) % Math.max(10, h - 30))]);
    }
    buildings.push({ x, w, h, lit });
    x += w + 4;
  }
  return (
    <g>
      <rect width={W} height={H} fill="url(#sky)" />
      <g className="stars">
      {Array.from({ length: 80 }, (_, i) => (
        <circle
          key={i}
          cx={STARS[i * 3] * W}
          cy={STARS[i * 3 + 1] * 340}
          r={0.6 + STARS[i * 3 + 2] * 1.3}
          fill="#dfe6ff"
          opacity={0.25 + STARS[i * 3 + 2] * 0.5}
          className={i % 4 === 0 ? "twinkle" : undefined}
          style={i % 4 === 0 ? { animationDelay: `${(i % 7) * 0.6}s` } : undefined}
        />
      ))}
      </g>
      {[
        { x: 260, y: 70, d: 0 },
        { x: 1040, y: 46, d: 9 },
      ].map((s, i) => (
        <line key={i} x1={s.x} y1={s.y} x2={s.x + 90} y2={s.y + 36} className="shooting-star" style={{ animationDelay: `${s.d}s` }} />
      ))}
      <g style={{ fill: "var(--far, #0d1326)" }}>
        {buildings.map((b, i) => (
          <g key={i}>
            <rect x={b.x} y={470 - b.h} width={b.w} height={b.h} />
            {b.lit.map(([wx, wy], k) => (
              <rect key={k} x={wx} y={wy} width={4} height={6} style={{ fill: "var(--lit, #f4b728)" }} opacity={0.35} />
            ))}
          </g>
        ))}
      </g>
      <rect x={0} y={440} width={W} height={60} fill="url(#haze)" />
    </g>
  );
});

const LeftBank = memo(function LeftBank() {
  return (
    <g>
      <rect x={-10} y={SURFACE - 8} width={424} height={H} style={{ fill: "var(--bank, #121829)" }} />
      <rect x={-10} y={SURFACE - 8} width={424} height={3} style={{ fill: "var(--quay, #2a3354)" }} />
      {[580, 620, 660, 700, 740].map((y) => (
        <line key={y} x1={0} x2={412} y1={y} y2={y} style={{ stroke: "var(--seam, #171f35)" }} strokeWidth={2} />
      ))}
      {/* your block */}
      <path d="M64 540 V236 L200 200 L336 236 V540 Z" style={{ fill: "var(--home, #141b30)" }} />
      <path d="M64 236 L200 200 L336 236" fill="none" style={{ stroke: "var(--home-edge, #252e4d)" }} strokeWidth={3} />
      {Array.from({ length: 30 }, (_, i) => {
        const c = i % 5;
        const r = Math.floor(i / 5);
        const lit = NEAR[i] < 0.35;
        const x = 88 + c * 48;
        const y = 254 + r * 36;
        return (
          <g key={i}>
            <rect x={x} y={y} width={24} height={22} rx={2} style={{ fill: lit ? "var(--lit, #f4b728)" : "var(--win, #0b1020)" }} opacity={lit ? 0.42 : 1} />
            {/* a few neighbours keep their own hours */}
            {!lit && NEAR[i] < 0.55 && <rect x={x} y={y} width={24} height={22} rx={2} fill="#f4b728" className="win-cycle" style={{ animationDuration: `${14 + NEAR[i + 40] * 20}s`, animationDelay: `-${NEAR[i + 80] * 30}s` }} />}
          </g>
        );
      })}
      <rect x={232} y={290} width={24} height={22} rx={2} fill="#ffd479" className="home-window" />
      <rect x={160} y={466} width={72} height={10} rx={2} fill="#252e4d" />
    </g>
  );
});

const RightBank = memo(function RightBank() {
  const houses = [
    [1112, 108, 260],
    [1224, 96, 300],
    [1324, 110, 240],
    [1438, 88, 290],
    [1530, 80, 250],
  ];
  return (
    <g>
      {houses.map(([x, w, h], i) => (
        <g key={i}>
          <rect x={x} y={SURFACE - h} width={w} height={h} style={{ fill: i % 2 ? "var(--near-a, #131a30)" : "var(--near-b, #10162a)" }} />
          {Array.from({ length: 8 }, (_, k) => {
            const n = NEAR[(i * 9 + k) % 400];
            const lit = n < 0.3;
            const wx = x + 14 + (k % 3) * Math.max(24, (w - 28) / 3);
            const wy = SURFACE - h + 20 + Math.floor(k / 3) * 44;
            return (
              <g key={k}>
                <rect x={wx} y={wy} width={14} height={20} rx={2} style={{ fill: lit ? "var(--lit, #f4b728)" : "var(--win, #0b1020)" }} opacity={lit ? 0.4 : 1} />
                {!lit && n < 0.5 && <rect x={wx} y={wy} width={14} height={20} rx={2} fill="#f4b728" className="win-cycle" style={{ animationDuration: `${12 + n * 30}s`, animationDelay: `-${(n * 977) % 25}s` }} />}
              </g>
            );
          })}
        </g>
      ))}
      <rect x={1106} y={SURFACE - 8} width={510} height={H} style={{ fill: "var(--bank, #121829)" }} />
      <rect x={1106} y={SURFACE - 8} width={510} height={3} style={{ fill: "var(--quay, #2a3354)" }} />
      {[580, 620, 660, 700, 740].map((y) => (
        <line key={y} x1={1108} x2={W} y1={y} y2={y} style={{ stroke: "var(--seam, #171f35)" }} strokeWidth={2} />
      ))}
    </g>
  );
});

/* ───────────────────────── small drawings ───────────────────────── */

function Sack({ x, y, amount, tone = "gold", scale = 1 }: { x: number; y: number; amount?: number; tone?: "gold" | "red"; scale?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`}>
      <path d="M-11 -2 C-15 8 -12 16 0 16 C12 16 15 8 11 -2 C8 -8 -8 -8 -11 -2 Z" fill={tone === "gold" ? "#c48a12" : "#8f2c2f"} />
      <path d="M-11 -2 C-15 8 -12 16 0 16 C12 16 15 8 11 -2" fill="none" stroke={tone === "gold" ? "#f4b728" : "#e5484d"} strokeWidth={2} />
      <path d="M-6 -7 L0 -12 L6 -7" fill="none" stroke="#f9d77e" strokeWidth={2} />
      {amount !== undefined && (
        <text y={7} textAnchor="middle" className="sack-amt">
          {amount}
        </text>
      )}
    </g>
  );
}

function EyeGlyph({ x, y, hot }: { x: number; y: number; hot?: boolean }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      {/* the pulse lives on an inner group: a CSS transform would replace the translate */}
      <g className={hot ? "eye-glyph hot" : "eye-glyph"}>
        <path d="M-12 0 Q0 -9 12 0 Q0 9 -12 0 Z" fill="#2a0d12" stroke="#e5484d" strokeWidth={1.6} />
        <circle r={3.4} fill="#e5484d" />
      </g>
    </g>
  );
}

function Door({ x, label, selected, watched, onClick, color = "#1f2a44", hint }: { x: number; label: string; selected: boolean; watched: boolean; onClick?: () => void; color?: string; hint?: string }) {
  return (
    <g
      className={`door ${onClick ? "clickable" : ""}`}
      onClick={onClick}
      role={onClick ? "button" : undefined}
      aria-label={hint}
      aria-pressed={onClick ? selected : undefined}
      tabIndex={onClick ? 0 : undefined}
      onKeyDown={
        onClick
          ? (e) => {
              if (e.key !== "Enter" && e.key !== " ") return;
              e.preventDefault();
              e.stopPropagation(); // keep Enter from also ending the night
              onClick();
            }
          : undefined
      }
    >
      <rect x={x - 22} y={474} width={44} height={66} rx={4} fill={color} stroke={selected ? "#f4b728" : "#2c3a5e"} strokeWidth={selected ? 3 : 1.5} />
      <rect x={x - 16} y={482} width={32} height={22} rx={2} fill="#0d1220" opacity={0.6} />
      <circle cx={x + 12} cy={512} r={2.4} fill="#f4b728" />
      <text x={x} y={466} textAnchor="middle" className="door-label">
        {label}
      </text>
      {watched && <EyeGlyph x={x} y={440} hot={selected} />}
      {selected && (
        <g className="arrow-bounce">
          <path d={`M${x - 13} 404 L${x} 420 L${x + 13} 404`} fill="none" stroke="#f4b728" strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" />
          <text x={x} y={396} textAnchor="middle" className="next-label">next</text>
        </g>
      )}
    </g>
  );
}

/* ───────────────────────── moving parts ───────────────────────── */

/** Samples a quadratic arc into WAAPI keyframes. */
function arc(a: { x: number; y: number }, c: { x: number; y: number }, b: { x: number; y: number }, n = 14) {
  return Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n;
    const x = (1 - t) * (1 - t) * a.x + 2 * (1 - t) * t * c.x + t * t * b.x;
    const y = (1 - t) * (1 - t) * a.y + 2 * (1 - t) * t * c.y + t * t * b.y;
    return { x, y };
  });
}

function useFly(path: Array<{ x: number; y: number; o?: number }>, duration: number, delay = 0) {
  const ref = useRef<SVGGElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const frames = path.map((p) => ({ transform: `translate(${p.x}px, ${p.y}px)`, opacity: p.o ?? 1 }));
    const anim = el.animate(frames, { duration: reduce ? 1 : duration, delay: reduce ? 0 : delay, fill: "both", easing: "linear" });
    return () => anim.cancel();
    // The path is fixed for the life of this element (it is keyed by flight).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return ref;
}

function Splash({ x, delay }: { x: number; delay: number }) {
  return (
    <g transform={`translate(${x} ${SURFACE})`} className="splash" style={{ animationDelay: `${delay}ms` }}>
      <ellipse rx={16} ry={4} className="ring" style={{ animationDelay: `${delay}ms` }} />
      <ellipse rx={16} ry={4} className="ring r2" style={{ animationDelay: `${delay + 120}ms` }} />
      {[-14, -6, 4, 12].map((dx, i) => (
        <circle key={i} cx={dx} cy={-4} r={2.4} className="drop" style={{ animationDelay: `${delay}ms`, ["--dx" as string]: `${dx * 1.6}px` }} />
      ))}
    </g>
  );
}

function ShieldFlight({ from, to, chest }: { from: { x: number; y: number }; to: number; chest: number }) {
  const up = arc(from, { x: (from.x + to) / 2, y: 300 }, { x: to, y: SURFACE });
  const down = [
    { x: to, y: SURFACE + 20, o: 0.9 },
    { x: (to + chest) / 2, y: CHEST_Y - 50, o: 0.6 },
    { x: chest, y: CHEST_Y - 10, o: 0 },
  ];
  const ref = useFly([...up, ...down], 1500);
  return (
    <g>
      <g ref={ref}>
        <Sack x={0} y={0} />
      </g>
      <Splash x={to} delay={1000} />
    </g>
  );
}

function UnshieldFlight({ chest, door }: { chest: number; door: { x: number; y: number } }) {
  const rise = [
    { x: chest, y: CHEST_Y - 10, o: 0 },
    { x: chest, y: CHEST_Y - 70, o: 0.7 },
    { x: chest, y: SURFACE + 10, o: 1 },
  ];
  const out = arc({ x: chest, y: SURFACE - 4 }, { x: (chest + door.x) / 2, y: 280 }, { x: door.x + 30, y: door.y - 16 });
  const ref = useFly([...rise, ...out], 1500);
  return (
    <g>
      <g ref={ref}>
        <Sack x={0} y={0} />
      </g>
      <Splash x={chest} delay={420} />
    </g>
  );
}

function Seize({ from, delay }: { from: { x: number; y: number }; delay: number }) {
  const path = [...arc(from, { x: (from.x + EYE.x) / 2, y: from.y - 260 }, EYE, 12), { x: EYE.x, y: EYE.y, o: 0 }];
  const ref = useFly(path, 1100, delay);
  return (
    <g ref={ref}>
      <Sack x={0} y={0} tone="red" />
    </g>
  );
}

/* ───────────────────────── life in the river ───────────────────────── */

const FISH = [
  { y: 612, s: 0.9, d: 34, delay: -4, dir: 1 },
  { y: 668, s: 0.7, d: 46, delay: -21, dir: -1 },
  { y: 724, s: 1.1, d: 40, delay: -12, dir: 1 },
  { y: 646, s: 0.6, d: 52, delay: -33, dir: -1 },
];

const RiverLife = memo(function RiverLife() {
  return (
    <g clipPath="url(#river)" aria-hidden>
      {FISH.map((f, i) => (
        <g key={i} className={f.dir > 0 ? "swim-r" : "swim-l"} style={{ animationDuration: `${f.d}s`, animationDelay: `${f.delay}s` }}>
          <g transform={`translate(${f.dir > 0 ? 360 : 1160} ${f.y}) scale(${f.dir * f.s} ${f.s})`}>
            <g className="fish-wiggle" style={{ animationDelay: `${i * 0.3}s` }}>
              <path d="M-18 0 C-10 -9 10 -9 16 0 C10 9 -10 9 -18 0 Z M-18 0 L-28 -8 L-26 0 L-28 8 Z" fill="#0f3550" />
              <circle cx={9} cy={-2} r={1.4} fill="#6fb7e0" opacity={0.6} />
            </g>
          </g>
        </g>
      ))}
    </g>
  );
});

function Bubbles({ x, n }: { x: number; n: number }) {
  return (
    <g aria-hidden>
      {Array.from({ length: n }, (_, i) => (
        <circle
          key={i}
          cx={x - 30 + ((i * 23) % 60)}
          cy={CHEST_Y - 36}
          r={1.8 + (i % 3)}
          className="bubble"
          style={{ animationDelay: `${i * 1.3}s`, animationDuration: `${4.2 + (i % 3) * 1.1}s` }}
        />
      ))}
    </g>
  );
}

/* ───────────────────────── his view: the public chain ───────────────────────── */

const CIPHER = (() => {
  const r = scatter(97, 9 * 128);
  const hex = "0123456789abcdef";
  return Array.from({ length: 9 }, (_, row) =>
    Array.from({ length: 128 }, (_, i) => hex[Math.floor(r[row * 128 + i] * 16)])
      .join("")
      .replace(/(.{8})/g, "$1 "),
  );
})();

function VCard({ x, y, head, body, amount, linked }: { x: number; y: number; head: string; body: string; amount: string; linked: boolean }) {
  const w = 184;
  const cx = clamp(x, w / 2 + 6, W - w / 2 - 6);
  return (
    <g className={`vision-card ${linked ? "linked" : ""}`}>
      <rect x={cx - w / 2} y={y} width={w} height={62} rx={6} />
      <text x={cx - w / 2 + 10} y={y + 17} className="vc-head">
        {head}
      </text>
      <text x={cx - w / 2 + 10} y={y + 34} className="vc-body">
        {body}
      </text>
      <text x={cx - w / 2 + 10} y={y + 54} className="vc-amt">
        {amount}
      </text>
      {linked && (
        <text x={cx + w / 2 - 10} y={y + 54} textAnchor="end" className="vc-linked">
          linked
        </text>
      )}
    </g>
  );
}

/**
 * What a Zcash block explorer shows him. A transparent→shielded transaction reveals the
 * sending address, the amount entering the pool and when. A shielded→transparent one reveals
 * the amount leaving, the receiving address and when. Inside the pool: ciphertext.
 */
function Vision({ level, deps, wds, built, linked, keys }: { level: LevelConfig; deps: ShieldStep[]; wds: UnshieldStep[]; built: number; linked: Set<string>; keys: number }) {
  return (
    <g className="vision" aria-hidden>
      <rect x={-400} y={-400} width={W + 800} height={H + 800} fill="#0b0206" opacity={0.8} />
      <rect x={-400} y={-400} width={W + 800} height={H + 800} fill="url(#scanlines)" />
      <rect x={412} y={SURFACE} width={696} height={H - SURFACE} fill="#060308" />
      <g clipPath="url(#river)">
        {CIPHER.map((row, i) => (
          <g key={i} className="cipher-row" style={{ animationDuration: `${24 + (i % 4) * 8}s`, animationDirection: i % 2 ? "reverse" : "normal" }}>
            {[412, 1812].map((x) => (
              <text key={x} x={x} y={SURFACE + 24 + i * 24} textLength={1400} lengthAdjust="spacing" className="cipher">
                {row}
              </text>
            ))}
          </g>
        ))}
      </g>
      <line x1={412} x2={1108} y1={SURFACE} y2={SURFACE} className="vision-surface" />
      <text x={36} y={186} className="vision-title">
        THROUGH HIS EYE
      </text>
      <text x={36} y={210} className="vision-lede">
        The public chain: which address, how much, and when.
      </text>
      <text x={760} y={SURFACE + 66} className="vision-pool">
        SHIELDED POOL
      </text>
      <text x={760} y={SURFACE + 90} className="vision-sub">
        encrypted notes: whose coins, how many, and where they move is unreadable
      </text>
      {level.accounts.map((a) => (
        <text key={a} x={chestX(level, a)} y={CHEST_Y + 28} className="vision-q">
          ?
        </text>
      ))}
      {keys > 0 && (
        <text x={760} y={H - 10} className="vision-sub">
          {keys === 1 ? "A viewing key changed hands off-chain. It never touches his chain." : `${keys} viewing keys changed hands off-chain. They never touch his chain.`}
        </text>
      )}

      {deps.map((d, i) => {
        const x = buoyX(i);
        const y = SURFACE - 134 - (i % 2) * 70;
        return (
          <g key={d.id}>
            <path d={`M${YOUR_DOOR.x} 472 Q${(YOUR_DOOR.x + x) / 2} ${y - 30} ${x} ${SURFACE - 6}`} className="vision-edge" />
            <circle cx={x} cy={SURFACE - 4} r={5} className="vision-dot" />
            <VCard x={x} y={y} head={`${d.id} · tick ${d.tick}`} body={`${d.address} → pool`} amount={`${d.amount} in`} linked={linked.has(d.id)} />
          </g>
        );
      })}
      {wds.map((w, k) => {
        const a = doorAnchor(w.address, level, built);
        const from = clamp(a.x, 440, 1080);
        const y = 318 - (k % 3) * 72;
        return (
          <g key={w.id}>
            <path d={`M${from} ${SURFACE} Q${(from + a.x) / 2} ${SURFACE - 90} ${a.x} 476`} className="vision-edge" />
            <text x={from} y={SURFACE + 22} className="vision-from">
              ?
            </text>
            <line x1={clamp(a.x, 98, W - 98)} y1={y + 62} x2={a.x} y2={472} className="vision-tie" />
            <VCard x={a.x} y={y} head={`${w.id} · tick ${w.tick}`} body={`pool → ${w.address}`} amount={`${w.amount} out`} linked={linked.has(w.id)} />
          </g>
        );
      })}
    </g>
  );
}

/* ───────────────────────── the scene ───────────────────────── */

export default function City(p: Props) {
  const { level, steps, result, built } = p;
  const senses = watcherSenses(steps, level);
  const deps = steps.filter((s): s is ShieldStep => s.kind === "shield");
  const wds = steps.filter((s): s is UnshieldStep => s.kind === "unshield");
  const doors = doorsBuilt(built);
  const payee = level.audit?.payeeAddress;
  const seizing = new Set(p.seizing ?? []);
  const disclosed = new Set(result.state.disclosedAccounts);
  const warn = p.warn ?? {};
  const eyeState = p.eye ?? "open";
  const lampHot = senses.lamp.length > 0;
  const lampLeft = Math.max(0, ...senses.lamp.map((l) => l.ticksLeft));

  const anchorOf = (txId: string) => {
    const d = deps.findIndex((s) => s.id === txId);
    if (d >= 0) return { x: buoyX(d), y: SURFACE - 6 };
    const w = wds.find((s) => s.id === txId);
    return w ? doorAnchor(w.address, level, built) : null;
  };

  // The Eye looks at whatever happened last.
  const last = [...steps].reverse().find((s) => s.kind === "shield" || s.kind === "unshield");
  const look = last ? anchorOf(last.id) : null;
  const lookX = look ? clamp((look.x - EYE.x) / 50, -12, 12) : 0;
  const lookY = look ? clamp((look.y - EYE.y) / 60, -3, 7) : 2;

  // the more he can prove, the wider he stares
  const proven = p.threads ?? result;
  const suspicion = clamp(proven.riskScore / Math.max(1, level.maxRisk), 0, 1);
  const lid = eyeState === "closed" ? 1 : eyeState === "alert" ? 0.03 : eyeState === "search" ? 0.12 : p.quiet ? 0.3 : 0.44 - 0.38 * suspicion;
  const pupil = 7 + 4 * suspicion;
  const linked = new Set(proven.triggeredRules.flatMap((r) => r.links.flatMap((l) => [l.from, l.to])));

  const tick = result.state.tick;
  const pMoon = p.quiet ? 0.6 : clamp(tick / Math.max(1, level.tickLimit), 0, 1);
  // crosses the open sky right of the tower, clear of the HUD panels, the scale and the speech bubble
  const moonX = 960 + pMoon * 440;
  const moonY = 215 - Math.sin(pMoon * Math.PI) * 45;

  const cam = p.camera ?? { x: W / 2, y: H / 2, z: 1 };
  const camStyle = { transform: `translate(${W / 2 - cam.x * cam.z}px, ${H / 2 - cam.y * cam.z}px) scale(${cam.z})` };

  const budgetStacks = Math.ceil((12 * result.state.budget) / level.startingBudget);
  const inFlight = p.flight?.txId;
  const sacksAt = (address: string) =>
    wds.filter((w) => w.address === address && w.id !== inFlight && !seizing.has(w.id) && !result.battle.seizedTxIds.includes(w.id));

  const flight = p.flight;
  const flightStep = flight ? steps.find((s) => s.id === flight.txId) : undefined;
  const weather = p.weather ?? weatherOf(level.id);

  return (
    <div className={`city tod-${p.tod ?? "night"} ${p.spotlight ? `spot-${p.spotlight}` : ""} ${p.vision ? "in-vision" : ""}`}>
      <svg viewBox={`0 0 ${W} ${H}`} className="city-svg" role="group" aria-label="The city at night: your block, the river, the Watcher's tower and the street of doors">
        <defs>
          <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" style={{ stopColor: "var(--sky0, #05070f)" }} />
            <stop offset="0.62" style={{ stopColor: "var(--sky1, #0f1630)" }} />
            <stop offset="1" style={{ stopColor: "var(--sky2, #1a1f3d)" }} />
          </linearGradient>
          <linearGradient id="haze" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" style={{ stopColor: "var(--haze, #2a2f5a)" }} stopOpacity="0" />
            <stop offset="1" style={{ stopColor: "var(--haze, #2a2f5a)" }} stopOpacity="0.35" />
          </linearGradient>
          <linearGradient id="deep" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" style={{ stopColor: "var(--deep0, #0b2236)" }} />
            <stop offset="1" style={{ stopColor: "var(--deep1, #030810)" }} />
          </linearGradient>
          <linearGradient id="beam" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#fff3c4" stopOpacity="0.85" />
            <stop offset="1" stopColor="#fff3c4" stopOpacity="0.08" />
          </linearGradient>
          <linearGradient id="beamHot" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#ff8a8d" stopOpacity="0.9" />
            <stop offset="1" stopColor="#e5484d" stopOpacity="0.12" />
          </linearGradient>
          <radialGradient id="moonGlow">
            <stop offset="0" style={{ stopColor: "var(--moon, #fdf6dd)" }} stopOpacity="0.35" />
            <stop offset="1" stopColor="#fdf6dd" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="chestGlow">
            <stop offset="0" stopColor="#f4b728" stopOpacity="0.55" />
            <stop offset="1" stopColor="#f4b728" stopOpacity="0" />
          </radialGradient>
          <filter id="soft" x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="14" />
          </filter>
          <clipPath id="aboveWater">
            <rect x={0} y={0} width={W} height={SURFACE} />
          </clipPath>
          <clipPath id="river">
            <rect x={412} y={SURFACE - 4} width={696} height={H} />
          </clipPath>
          <clipPath id="eyeClip">
            <ellipse cx={EYE.x} cy={EYE.y} rx={47} ry={29} />
          </clipPath>
          <pattern id="scanlines" width={4} height={4} patternUnits="userSpaceOnUse">
            <rect width={4} height={1} fill="#ff2d3a" opacity={0.09} />
          </pattern>
        </defs>

        <g className="camera" style={camStyle}>
          <Backdrop />

          {/* the moon is the clock */}
          <g className="moon" style={{ transform: `translate(${moonX}px, ${moonY}px)` }}>
            <circle r={70} fill="url(#moonGlow)" />
            <circle r={24} style={{ fill: "var(--moon-disc, #f3ecd2)" }} />
            <circle cx={-7} cy={-5} r={5} fill="#ddd3b2" className="crater" />
            <circle cx={8} cy={7} r={3.5} fill="#ddd3b2" className="crater" />
          </g>

          {/* ── the Watcher's tower ── */}
          <g className={`tower eye-${eyeState}`}>
            <path d="M756 472 L780 168 L820 168 L844 472 Z" style={{ fill: "var(--tower, #0a0e1c)" }} stroke="#1d2440" strokeWidth={2} />
            {[236, 310, 392].map((y) => {
              const hw = 20 + ((y - 168) / 304) * 24; // the shaft widens toward its base
              return <rect key={y} x={800 - hw} y={y} width={hw * 2} height={6} fill="#161d36" />;
            })}
            <line x1={800} y1={78} x2={800} y2={38} stroke="#2a3354" strokeWidth={3} />
            <circle cx={800} cy={36} r={4.5} fill="#e5484d" className="blink" />
            <rect x={720} y={78} width={160} height={84} rx={20} fill="#0c1122" stroke="#2a3354" strokeWidth={2} />

            {/* The Eye: address reuse */}
            <g className={`sense sense-eye ${warn.eye ? "warn" : ""}`}>
              <g className="eyeball">
                <ellipse cx={EYE.x} cy={EYE.y} rx={46} ry={28} fill="#ebe5d2" />
                <g className="eye-scan">
                  <g
                    style={{
                      transform: p.gaze ? "translate(var(--gx, 0px), var(--gy, 2px))" : `translate(${lookX}px, ${lookY}px)`,
                      transition: `transform ${p.gaze ? 180 : 600}ms cubic-bezier(0.22,1,0.36,1)`,
                    }}
                  >
                    <circle cx={EYE.x} cy={EYE.y} r={18} fill={eyeState === "alert" || warn.eye ? "#e5484d" : "#d99a14"} className="iris" />
                    <circle cx={EYE.x} cy={EYE.y} r={pupil} fill="#05070d" className="pupil" />
                    <circle cx={EYE.x - 5} cy={EYE.y - 6} r={3} fill="#fff" opacity={0.8} />
                  </g>
                </g>
              </g>
              {/* the lid: heavy while he knows nothing, wide open as his case grows */}
              <g clipPath="url(#eyeClip)">
                <g className="lid" style={{ ["--lid" as string]: lid }}>
                  <path d={`M${EYE.x - 52} ${EYE.y - 31} H${EYE.x + 52} V${EYE.y + 18} Q${EYE.x} ${EYE.y + 38} ${EYE.x - 52} ${EYE.y + 18} Z`} fill="#1a2140" />
                  <path d={`M${EYE.x + 52} ${EYE.y + 18} Q${EYE.x} ${EYE.y + 38} ${EYE.x - 52} ${EYE.y + 18}`} fill="none" stroke="#5a6488" strokeWidth={3} vectorEffect="non-scaling-stroke" />
                </g>
              </g>
              <path d={`M${EYE.x - 50} ${EYE.y} Q${EYE.x} ${EYE.y - 40} ${EYE.x + 50} ${EYE.y}`} fill="none" stroke="#2a3354" strokeWidth={4} />
            </g>

            {/* The Scale: amount match */}
            <g className={`sense sense-scale ${warn.scaleTx?.length ? "warn" : ""}`}>
              <line x1={780} y1={206} x2={606} y2={206} stroke="#2a3354" strokeWidth={5} />
              <path d="M606 206 L592 232 L620 232 Z" fill="none" stroke="#7a8296" strokeWidth={2} />
              <path d="M584 232 Q592 242 600 232" fill="none" stroke="#7a8296" strokeWidth={2} />
              <path d="M612 232 Q620 242 628 232" fill="none" stroke="#7a8296" strokeWidth={2} />
              {senses.scale.slice(0, 4).map((m, i) => {
                const hot = warn.scaleTx?.includes(m.txId);
                const x = 748 - i * 46;
                return (
                  <g key={m.txId} className={`tag ${hot ? "hot" : ""}`} style={{ transformOrigin: `${x}px 206px`, animationDelay: `${i * 0.4}s` }}>
                    <line x1={x} y1={206} x2={x} y2={226} stroke="#7a8296" strokeWidth={1.5} />
                    <rect x={x - 20} y={226} width={40} height={34} rx={4} fill={hot ? "#3a1216" : "#141b30"} stroke={hot ? "#e5484d" : "#3a4466"} />
                    <text x={x} y={243} textAnchor="middle" className="tag-amt">
                      {m.amount}
                    </text>
                    <text x={x} y={255} textAnchor="middle" className="tag-tol">
                      ±{level.amountTolerance}
                    </text>
                  </g>
                );
              })}
            </g>

            {/* The Lamp: timing window */}
            <g className={`sense sense-lamp ${lampHot ? "on" : "off"} ${warn.lamp ? "warn" : ""}`}>
              <line x1={820} y1={250} x2={LAMP.x - 6} y2={250} stroke="#2a3354" strokeWidth={5} />
              <g clipPath="url(#aboveWater)">
                <g className="beam" style={{ transformOrigin: `${LAMP.x}px ${LAMP.y}px` }}>
                  <polygon
                    points={`${LAMP.x - 6},${LAMP.y + 6} ${LAMP.x - 190},${SURFACE + 60} ${LAMP.x + 10},${SURFACE + 60} ${LAMP.x + 8},${LAMP.y + 6}`}
                    fill={warn.lamp ? "url(#beamHot)" : "url(#beam)"}
                    style={{ opacity: lampHot ? 0.16 + Math.min(4, lampLeft) * 0.06 : 0 }}
                  />
                </g>
              </g>
              <rect x={LAMP.x - 14} y={LAMP.y - 16} width={30} height={26} rx={6} fill="#1a2140" stroke="#3a4466" />
              <circle cx={LAMP.x} cy={LAMP.y + 8} r={8} className="lens" />
              {lampHot && (
                <g>
                  <circle cx={LAMP.x + 30} cy={LAMP.y - 14} r={13} fill={warn.lamp ? "#e5484d" : "#f4b728"} />
                  <text x={LAMP.x + 30} y={LAMP.y - 9.5} textAnchor="middle" className="lamp-count">
                    {lampLeft}
                  </text>
                </g>
              )}
            </g>
          </g>

          <LeftBank />
          <RightBank />

          {/* ── your door and your coins ── */}
          <Door
            x={YOUR_DOOR.x}
            label="You"
            color="#3b2a18"
            selected={p.destination === level.sourceAddress}
            watched
            onClick={p.onDoor ? () => p.onDoor!(level.sourceAddress) : undefined}
            hint={`Your own door, ${level.sourceAddress}`}
          />
          {!p.quiet && (
            <text x={YOUR_DOOR.x} y={566} textAnchor="middle" className="addr-label">
              {level.sourceAddress}
            </text>
          )}
          {sacksAt(level.sourceAddress).map((w, k) => (
            <Sack key={w.id} x={YOUR_DOOR.x + 34} y={524 - k * 18} amount={w.amount} />
          ))}
          <g className="pile">
            {Array.from({ length: budgetStacks }, (_, i) => {
              const c = i % 6;
              const r = Math.floor(i / 6);
              const x = 262 + c * 20 + r * 10;
              const y = 534 - r * 14;
              return (
                <g key={i}>
                  {[0, 1, 2, 3].map((k) => (
                    <ellipse key={k} cx={x} cy={y - k * 5} rx={9} ry={3.6} fill={k === 3 ? "#f9d77e" : "#d99a14"} stroke="#8a5d07" strokeWidth={0.8} />
                  ))}
                </g>
              );
            })}
            {!p.quiet && !p.labels && (
              <text x={PILE.x + 18} y={PILE.y - 22} textAnchor="middle" className="pile-label">
                {result.state.budget} left to move
              </text>
            )}
          </g>

          {/* ── the street of doors ── */}
          {doors.map((a, i) => (
            <g key={a} className="door-rise" style={{ transformOrigin: `${doorX(i, built, level)}px 540px` }}>
              <Door
                x={doorX(i, built, level)}
                label={`${i + 1}`}
                selected={p.destination === a}
                watched={senses.eye.includes(a)}
                onClick={p.onDoor ? () => p.onDoor!(a) : undefined}
                hint={`New door ${i + 1}, ${a}`}
              />
              {sacksAt(a).map((w, k) => (
                <Sack key={w.id} x={doorX(i, built, level) + 30} y={524 - k * 18} amount={w.amount} />
              ))}
            </g>
          ))}
          {p.onBuild && built < 6 && (
            <g className="door-ghost clickable" onClick={p.onBuild} role="button" aria-label="Build a new door">
              <rect x={doorX(built, built + 1, level) - 22} y={474} width={44} height={66} rx={4} />
              <text x={doorX(built, built + 1, level)} y={514} textAnchor="middle">
                +
              </text>
            </g>
          )}
          {payee && (
            <g>
              <rect x={1464} y={430} width={132} height={110} fill="#161d33" />
              <path d="M1458 430 h144 l-10 26 h-124 Z" fill="#7d3b2e" />
              {[0, 1, 2, 3, 4, 5].map((i) => (
                <rect key={i} x={1466 + i * 22} y={430} width={11} height={26} fill="#a85a3f" opacity={0.7} />
              ))}
              <text x={1530} y={422} textAnchor="middle" className="shop-label">
                Supplier
              </text>
              <Door
                x={PAYEE_DOOR.x}
                label=""
                color="#2b3a2f"
                selected={p.destination === payee}
                watched={senses.eye.includes(payee)}
                onClick={p.onDoor ? () => p.onDoor!(payee) : undefined}
                hint={`The supplier, ${payee}`}
              />
              {sacksAt(payee).map((w, k) => (
                <Sack key={w.id} x={PAYEE_DOOR.x - 40} y={524 - k * 18} amount={w.amount} />
              ))}
            </g>
          )}

          {/* ── the river: the shielded pool ── */}
          <g>
            <rect x={412} y={SURFACE} width={696} height={H - SURFACE} fill="url(#deep)" />
            <g clipPath="url(#river)">
              <path className="wave" d={`M300 ${SURFACE} ${Array.from({ length: 30 }, (_, i) => `q 20 ${i % 2 ? 5 : -5} 40 0`).join(" ")} V${SURFACE + 30} H300 Z`} style={{ fill: "var(--wave, #123049)" }} opacity={0.85} />
              <path className="wave slow" d={`M260 ${SURFACE + 4} ${Array.from({ length: 30 }, (_, i) => `q 24 ${i % 2 ? 4 : -4} 48 0`).join(" ")}`} fill="none" stroke="#2c5a7d" strokeWidth={2} opacity={0.7} />
            </g>
            <RiverLife />
            {!p.quiet && (
              <text x={760} y={744} textAnchor="middle" className="depth-label">
                Shielded pool: the Watcher only sees the surface
              </text>
            )}
            {level.accounts.map((a) => {
              const x = chestX(level, a);
              const bal = result.state.shielded[a] ?? 0;
              const glow = clamp(bal / (level.startingBudget * 0.6), 0, 1);
              const selected = p.account === a && level.accounts.length > 1;
              return (
                <g key={a} className={`chest ${p.onChest ? "clickable" : ""}`} onClick={p.onChest ? () => p.onChest!(a) : undefined} role={p.onChest ? "button" : undefined} aria-label={`${a} chest, ${bal}`}>
                  <ellipse cx={x} cy={CHEST_Y + 8} rx={110} ry={44} fill="url(#chestGlow)" opacity={glow} />
                  {bal > 0 && <Bubbles x={x} n={Math.min(6, 2 + Math.floor(bal / 25))} />}
                  {Array.from({ length: Math.min(14, Math.ceil(bal / 8)) }, (_, i) => (
                    <ellipse key={i} cx={x - 70 + ((i * 37) % 140)} cy={CHEST_Y + 32 + ((i * 11) % 8)} rx={6} ry={2.4} fill="#d99a14" opacity={0.7} />
                  ))}
                  <rect x={x - 54} y={CHEST_Y - 18} width={108} height={50} rx={6} fill="#3b2a14" stroke={selected ? "#f4b728" : "#6b4c1c"} strokeWidth={selected ? 3 : 2} />
                  <path d={`M${x - 54} ${CHEST_Y - 18} Q${x} ${CHEST_Y - 46} ${x + 54} ${CHEST_Y - 18} Z`} fill="#4a3518" stroke={selected ? "#f4b728" : "#6b4c1c"} strokeWidth={selected ? 3 : 2} />
                  <rect x={x - 7} y={CHEST_Y - 10} width={14} height={16} rx={2} fill="#d99a14" />
                  <text x={x} y={CHEST_Y - 52} textAnchor="middle" className="chest-amt">
                    {bal}
                  </text>
                  {level.accounts.length > 1 && (
                    <text x={x} y={CHEST_Y - 78} textAnchor="middle" className="chest-name">
                      {a}
                      {disclosed.has(a) ? " · key given" : ""}
                    </text>
                  )}
                </g>
              );
            })}
            {deps.map((d, i) => (
              <g key={d.id} className="buoy" style={{ animationDelay: `${i * 0.5}s` }}>
                <path d={`M${buoyX(i) - 10} ${SURFACE} a10 10 0 0 1 20 0 Z`} fill="#e8e3d6" />
                <rect x={buoyX(i) - 10} y={SURFACE - 6} width={20} height={4} fill="#e5484d" />
                <line x1={buoyX(i)} y1={SURFACE - 10} x2={buoyX(i)} y2={SURFACE - 24} stroke="#e8e3d6" strokeWidth={1.5} />
                {!p.quiet && (
                  <text x={buoyX(i)} y={SURFACE - 30} textAnchor="middle" className="buoy-label">
                    in {d.amount}
                  </text>
                )}
              </g>
            ))}
            <g className="fog">
              <ellipse cx={600} cy={SURFACE - 14} rx={260} ry={22} fill="#9fb3dc" opacity={0.07} filter="url(#soft)" className="fog-a" />
              <ellipse cx={960} cy={SURFACE - 6} rx={300} ry={18} fill="#9fb3dc" opacity={0.06} filter="url(#soft)" className="fog-b" />
            </g>
          </g>

          {p.vision && <Vision level={level} deps={deps} wds={wds} built={built} linked={linked} keys={result.state.disclosedAccounts.length} />}

          {/* ── the Watcher's threads ── */}
          <g className="threads">
            {(p.threads ?? result).triggeredRules.flatMap((r) =>
              r.links.map((l) => {
                const a = anchorOf(l.from);
                const b = anchorOf(l.to);
                if (!a || !b) return null;
                const dx = Math.abs(b.x - a.x);
                const cy = Math.min(a.y, b.y) - 90 - dx * 0.18 - (r.ruleId === "AMOUNT_MATCH" ? 30 : r.ruleId === "TIMING_WINDOW" ? 60 : 0);
                const cx = (a.x + b.x) / 2;
                // labels sit at each arc top; arcs of different senses are 30 apart, plus 8 per sense so they never touch
                const k = r.ruleId === "AMOUNT_MATCH" ? 1 : r.ruleId === "TIMING_WINDOW" ? 2 : 0;
                const lx = cx;
                const ly = (a.y - 8) / 4 + cy / 2 + (b.y - 30) / 4 - k * 8;
                return (
                  <g key={`${r.ruleId}:${l.from}:${l.to}`} className={`thread t-${r.ruleId}`}>
                    <path d={`M${a.x} ${a.y - 8} Q${cx} ${cy} ${b.x} ${b.y - 30}`} pathLength={1} />
                    <circle cx={a.x} cy={a.y - 8} r={4} />
                    <circle cx={b.x} cy={b.y - 30} r={4} />
                    {p.labels && (
                      <text x={lx} y={ly - 10} textAnchor="middle" className="thread-label">
                        {SENSE[r.ruleId]}
                      </text>
                    )}
                  </g>
                );
              }),
            )}
          </g>

          {/* ── coins in motion ── */}
          {flight && flightStep?.kind === "shield" && (
            <ShieldFlight key={flight.key} from={{ x: PILE.x, y: PILE.y }} to={buoyX(deps.findIndex((d) => d.id === flight.txId))} chest={chestX(level, flightStep.account)} />
          )}
          {flight && flightStep?.kind === "unshield" && !seizing.has(flight.txId) && (
            <UnshieldFlight key={flight.key} chest={chestX(level, flightStep.account)} door={doorAnchor(flightStep.address, level, built)} />
          )}
          {[...seizing].map((id, i) => {
            const w = wds.find((s) => s.id === id);
            return w ? <Seize key={id} from={doorAnchor(w.address, level, built)} delay={600 + i * 350} /> : null;
          })}
        </g>
      </svg>
      {weather !== "clear" && (
        <div className={`weather weather-${weather}`} aria-hidden>
          {weather === "rain" && <i className="lightning" />}
        </div>
      )}
      {p.children && <div className="city-overlay">{p.children}</div>}
    </div>
  );
}
