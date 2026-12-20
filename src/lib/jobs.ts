import { adapt, EMPTY_DOSSIER, type Adaptation, type Dossier } from "./dossier";
import { solveLevel, type Solution } from "./solver";
import type { LevelConfig } from "./types";

/** Small seeded PRNG (mulberry32): the same seed always builds the same job. */
export function rng(seed: number) {
  // Scramble the seed first: consecutive seeds would otherwise give near-identical first draws.
  let a = Math.imul(seed ^ 0x9e3779b9, 0x85ebca6b) >>> 0;
  a = Math.imul(a ^ (a >>> 13), 0xc2b2ae35) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const CLIENTS = [
  ["Lantern Bakery", "lantern"],
  ["Night Florist", "florist"],
  ["Harbor Mechanic", "mechanic"],
  ["Rooftop Radio", "radio"],
  ["Noodle Bar 24", "noodles"],
  ["Gallery on Ninth", "gallery"],
  ["Bridge Tailor", "tailor"],
  ["Neon Arcade", "arcade"],
] as const;

export interface Job {
  seed: number;
  client: string;
  level: LevelConfig;
  adaptations: Adaptation[];
  ghost: Solution; // proof the job is winnable
}

function draft(seed: number): LevelConfig {
  const r = rng(seed);
  const pick = <T,>(xs: readonly T[]) => xs[Math.floor(r() * xs.length)];
  const int = (lo: number, hi: number) => lo + Math.floor(r() * (hi - lo + 1));
  const [client, slug] = pick(CLIENTS);
  const budget = int(6, 24) * 10;
  const fee = int(1, 3);
  const audit = r() < 0.3;
  const window = int(2, 5);
  const required = audit ? Math.round((budget * int(25, 35)) / 100) : 0;
  const target = audit ? Math.round((budget * int(25, 35)) / 100) : Math.round((budget * int(70, 85)) / 100);
  const payee = `t1-${slug}`;
  return {
    id: `job-${seed}`,
    name: client,
    briefing: audit
      ? `${client} needs ${required} paid to ${payee}, proven to their auditor with a viewing key. Keep at least ${target} for yourself, privately.`
      : `${client} needs ${target} moved from t1-job-${seed} to addresses nobody can tie back to it.`,
    lesson: "Every night job is tuned against your habits. Change them before he does.",
    sourceAddress: `t1-job-${seed}`,
    startingBudget: budget,
    targetPayout: target,
    maxRisk: pick([20, 25, 35, 45, 60] as const),
    fees: { shield: fee, unshield: fee },
    tickLimit: window + int(4, 7),
    timingWindow: window,
    amountTolerance: int(2, 6),
    accounts: audit ? ["personal", "business"] : ["main"],
    availableActions: audit ? ["shield", "unshield", "wait", "disclose"] : ["shield", "unshield", "wait"],
    audit: audit ? { payeeAddress: payee, requiredAmount: required } : null,
  };
}

/**
 * A night job: a generated level, tuned against the player's dossier, proven winnable by the solver.
 * If the Watcher's tuning makes it unwinnable, he gives up that tuning; if the base draft is
 * unwinnable, the next seed is tried.
 */
export function makeJob(seed: number, dossier: Dossier): Job {
  for (let n = 0, s = seed; n < 50; n++, s += 7919) {
    const base = draft(s);
    const tuned = adapt(base, dossier);
    const tries: Array<{ level: LevelConfig; adaptations: Adaptation[] }> = [
      tuned,
      ...tuned.adaptations.map((_, i) => {
        const keep = tuned.adaptations.filter((__, j) => j !== i);
        const level = { ...tuned.level };
        const dropped = tuned.adaptations[i];
        if (dropped.field === "timingWindow") level.tickLimit -= dropped.to - dropped.from;
        level[dropped.field] = dropped.from;
        return { level, adaptations: keep };
      }),
      { level: base, adaptations: [] },
    ];
    for (const t of tries) {
      const ghost = solveLevel(t.level);
      if (ghost) return { seed: s, client: t.level.name, level: t.level, adaptations: t.adaptations, ghost };
    }
  }
  throw new Error(`No winnable night job near seed ${seed}`);
}

const DAY_MS = 86_400_000;
const LAUNCH_DAY = Math.floor(Date.UTC(2026, 11, 20) / DAY_MS);

/** Days since launch, counting from 1. UTC, so every player is on the same day. */
export const dayNumber = (now: number) => Math.floor(now / DAY_MS) - LAUNCH_DAY + 1;

/**
 * The daily night: one job per day, identical for every player. It ignores the dossier
 * (nobody's habits tune it), so scores from different players are comparable.
 */
export function dailyJob(day: number): Job {
  const job = makeJob(500_000 + day * 13, EMPTY_DOSSIER);
  return { ...job, level: { ...job.level, id: `daily-${day}`, name: `Daily #${day} · ${job.client}` } };
}
