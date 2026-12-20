import { evaluateRound } from "./evaluateRound";
import type { LevelConfig, RuleId, ShieldStep, StepDraft, TxStep, UnshieldStep } from "./types";
import { appendStep, simulate } from "./validation";

/** A deposit the Scale remembers: any withdrawal in [low, high] matches it. */
export interface ScaleMark {
  txId: string;
  amount: number;
  low: number;
  high: number;
}

/** A deposit the Lamp still watches: a withdrawal at tick ≤ until is inside its window. */
export interface LampMark {
  txId: string;
  tick: number;
  until: number;
  ticksLeft: number; // how many upcoming ticks are still watched
}

/**
 * What the Watcher is watching right now, from public data only. It mirrors the three rules
 * in rules.ts so the game can show them as senses before the player moves.
 */
export interface Senses {
  eye: string[]; // addresses already tied to you: the source, and every address that received a withdrawal
  scale: ScaleMark[];
  lamp: LampMark[]; // only deposits whose window is still open
  tick: number;
}

export function watcherSenses(steps: TxStep[], level: LevelConfig): Senses {
  const valid = simulate(steps, level);
  const tick = valid.state.tick;
  const deps = valid.validSteps.filter((s): s is ShieldStep => s.kind === "shield");
  const wds = valid.validSteps.filter((s): s is UnshieldStep => s.kind === "unshield");
  const tol = level.amountTolerance;
  return {
    eye: [...new Set([level.sourceAddress, ...wds.map((w) => w.address)])],
    scale: deps.map((d) => ({ txId: d.id, amount: d.amount, low: d.amount - tol, high: d.amount + tol })),
    lamp: deps
      .map((d) => ({ txId: d.id, tick: d.tick, until: d.tick + level.timingWindow, ticksLeft: d.tick + level.timingWindow - tick + 1 }))
      .filter((m) => m.ticksLeft > 0),
    tick,
  };
}

export interface Preview {
  ok: boolean;
  error?: string;
  fires: RuleId[]; // rules that would gain a new link
  risk: number; // risk after the move
}

/** Exactly what one more move would do, using the real engine (no duplicated rule logic). */
export function previewMove(steps: TxStep[], draft: StepDraft, level: LevelConfig): Preview {
  const before = evaluateRound(steps, level);
  const r = appendStep(steps, draft, level);
  if (!r.ok) return { ok: false, error: r.error.message, fires: [], risk: before.riskScore };
  const after = evaluateRound(r.steps, level);
  const count = (id: RuleId, res: typeof after) => res.triggeredRules.find((t) => t.ruleId === id)?.links.length ?? 0;
  const fires = after.triggeredRules.map((t) => t.ruleId).filter((id) => count(id, after) > count(id, before));
  return { ok: true, fires, risk: after.riskScore };
}
