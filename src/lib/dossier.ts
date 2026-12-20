import type { EvalResult, LevelConfig, ShieldStep, TxStep, UnshieldStep } from "./types";

/**
 * The Watcher's file on you: habits he has seen across finished rounds.
 * Built only from public data (ticks, amounts, addresses), like everything he knows.
 */
export interface Dossier {
  rounds: number;
  caught: number;
  gaps: number[]; // last 5 rounds: shortest deposit → withdrawal gap you dared
  margins: number[]; // last 5 rounds: closest a withdrawal came to a deposit amount
  reused: number; // rounds where you withdrew to an address tied to you
}

export const EMPTY_DOSSIER: Dossier = { rounds: 0, caught: 0, gaps: [], margins: [], reused: 0 };

const last5 = (xs: number[], x: number | null) => (x === null ? xs : [...xs, x].slice(-5));

export function fileRound(d: Dossier, steps: TxStep[], result: EvalResult): Dossier {
  const deps = steps.filter((s): s is ShieldStep => s.kind === "shield");
  const wds = steps.filter((s): s is UnshieldStep => s.kind === "unshield");
  let gap: number | null = null;
  let margin: number | null = null;
  for (const w of wds) {
    for (const dep of deps.filter((x) => x.tick < w.tick)) {
      gap = gap === null ? w.tick - dep.tick : Math.min(gap, w.tick - dep.tick);
      const diff = Math.abs(w.amount - dep.amount);
      margin = margin === null ? diff : Math.min(margin, diff);
    }
  }
  return {
    rounds: d.rounds + 1,
    caught: d.caught + (result.failureReasons.some((f) => f.code === "RISK_TOO_HIGH") ? 1 : 0),
    gaps: last5(d.gaps, gap),
    margins: last5(d.margins, margin),
    reused: d.reused + (result.triggeredRules.some((r) => r.ruleId === "ADDRESS_REUSE") ? 1 : 0),
  };
}

/** Median of the last three entries; null until he has seen a habit at least twice. */
export function habit(xs: number[]): number | null {
  const recent = xs.slice(-3);
  if (recent.length < 2) return null;
  const sorted = [...recent].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)];
}

/**
 * What he says when your newest withdrawal repeats a habit from his file, or null.
 * It got past him tonight, but a habit is a fingerprint, and the next job is tuned against it.
 */
export function noticeHabit(d: Dossier, steps: TxStep[]): string | null {
  const w = steps[steps.length - 1];
  if (!w || w.kind !== "unshield") return null;
  const deps = steps.filter((s): s is ShieldStep => s.kind === "shield" && s.tick < w.tick);
  if (!deps.length) return null;
  const gap = Math.min(...deps.map((x) => w.tick - x.tick));
  const margin = Math.min(...deps.map((x) => Math.abs(w.amount - x.amount)));
  if (gap === habit(d.gaps)) return `${gap} ticks after the dive, like always. That goes in your file.`;
  // a margin of 40 is a split, not a habit worth remarking on
  if (margin <= 10 && margin === habit(d.margins)) return `${margin} lighter than it went in, again. I know your hand.`;
  return null;
}

export interface Adaptation {
  field: "timingWindow" | "amountTolerance" | "maxRisk";
  from: number;
  to: number;
  line: string; // what the Watcher tells you
}

/** The Watcher tunes a night job against your habits. Only level parameters change, never the rules. */
export function adapt(level: LevelConfig, d: Dossier): { level: LevelConfig; adaptations: Adaptation[] } {
  const out: LevelConfig = { ...level, fees: { ...level.fees } };
  const adaptations: Adaptation[] = [];

  const g = habit(d.gaps);
  if (g !== null && g > out.timingWindow && g <= out.timingWindow + 4) {
    adaptations.push({
      field: "timingWindow",
      from: out.timingWindow,
      to: g,
      line: `You always surface ${g} ticks after you dive. Tonight my lamp stays on for ${g}.`,
    });
    out.tickLimit += g - out.timingWindow;
    out.timingWindow = g;
  }

  const m = habit(d.margins);
  if (m !== null && m > out.amountTolerance && m <= out.amountTolerance + 6) {
    adaptations.push({
      field: "amountTolerance",
      from: out.amountTolerance,
      to: m,
      line: `Your bags always come out ${m} lighter than they went in. My scale reads ±${m} now.`,
    });
    out.amountTolerance = m;
  }

  if (d.reused >= 2 && out.maxRisk > 20) {
    const to = Math.max(20, out.maxRisk - 10);
    adaptations.push({ field: "maxRisk", from: out.maxRisk, to, line: "You keep walking home. I need less evidence to stop you now." });
    out.maxRisk = to;
  } else if (d.rounds >= 3 && d.caught / d.rounds > 0.6) {
    adaptations.push({ field: "maxRisk", from: out.maxRisk, to: out.maxRisk + 10, line: "You're easy. I'll give you some rope tonight." });
    out.maxRisk += 10;
  }

  return { level: out, adaptations };
}
