import type { Solution } from "./solver";
import type { EvalResult, LevelConfig, RuleId, ShieldStep, TxStep, UnshieldStep } from "./types";
import { buildSteps } from "./validation";

export interface Check {
  fired: boolean;
  text: string;
}

/** The three senses, each judging one withdrawal: why it fired, or why it found nothing. */
export interface SenseChecks {
  eye: Check;
  scale: Check;
  lamp: Check;
}

const deposits = (steps: TxStep[]) => steps.filter((s): s is ShieldStep => s.kind === "shield");
const withdrawals = (steps: TxStep[]) => steps.filter((s): s is UnshieldStep => s.kind === "unshield");
const linkTo = (result: EvalResult, rule: RuleId, txId: string) =>
  result.triggeredRules.find((r) => r.ruleId === rule)?.links.find((l) => l.to === txId);

export function senseChecks(steps: TxStep[], result: EvalResult, level: LevelConfig, txId: string): SenseChecks | null {
  const w = withdrawals(steps).find((s) => s.id === txId);
  if (!w) return null;
  const earlier = deposits(steps).filter((d) => d.tick < w.tick);

  const eye = linkTo(result, "ADDRESS_REUSE", txId);
  const scale = linkTo(result, "AMOUNT_MATCH", txId);
  const lamp = linkTo(result, "TIMING_WINDOW", txId);

  const closest = earlier.reduce<ShieldStep | null>(
    (best, d) => (!best || Math.abs(w.amount - d.amount) < Math.abs(w.amount - best.amount) ? d : best),
    null,
  );
  const gap = earlier.length ? Math.min(...earlier.map((d) => w.tick - d.tick)) : null;

  return {
    eye: eye
      ? { fired: true, text: eye.detail }
      : { fired: false, text: `${w.address} was never tied to you.` },
    scale: scale
      ? { fired: true, text: scale.detail }
      : {
          fired: false,
          text: closest
            ? `${w.amount} is ${Math.abs(w.amount - closest.amount)} away from the ${closest.amount} deposit, outside ±${level.amountTolerance}.`
            : "No deposit to compare it with.",
        },
    lamp: lamp
      ? { fired: true, text: lamp.detail }
      : {
          fired: false,
          text: gap === null ? "No earlier deposit." : `${gap} ticks after the last dive. The lamp only watches ${level.timingWindow}.`,
        },
  };
}

/** What the ghost route did differently, one line per mistake, with the real numbers of both routes. */
export function explainFixes(level: LevelConfig, steps: TxStep[], result: EvalResult, ghost: Solution): string[] {
  const g = buildSteps(ghost.drafts, level).steps;
  const gWds = withdrawals(g).filter((w) => w.address !== level.audit?.payeeAddress);
  const gDeps = deposits(g);
  const gWait = g.filter((s) => s.kind === "wait").reduce((t, s) => t + (s.kind === "wait" ? s.ticks : 0), 0);
  const firstGhostExit = withdrawals(g)[0];
  const gGap = firstGhostExit ? firstGhostExit.tick - Math.max(...gDeps.filter((d) => d.tick < firstGhostExit.tick).map((d) => d.tick)) : 0;
  const fired = new Set(result.triggeredRules.map((r) => r.ruleId));
  const out: string[] = [];

  if (fired.has("ADDRESS_REUSE")) {
    const reused = [...new Set(result.triggeredRules.find((r) => r.ruleId === "ADDRESS_REUSE")!.links.map((l) => withdrawals(steps).find((w) => w.id === l.to)?.address))];
    out.push(
      `The Eye: you surfaced at ${reused.join(", ")}, already tied to you. The ghost used doors it had never seen: ${gWds.map((w) => w.address).join(", ")}.`,
    );
  }
  if (fired.has("AMOUNT_MATCH")) {
    const link = result.triggeredRules.find((r) => r.ruleId === "AMOUNT_MATCH")!.links[0];
    const w = withdrawals(steps).find((s) => s.id === link.to)!;
    const d = deposits(steps).find((s) => s.id === link.from)!;
    out.push(
      `The Scale: your ${w.amount} weighed like your ${d.amount} deposit (±${level.amountTolerance}). The ghost surfaced ${gWds.map((x) => x.amount).join(" + ")}, nothing within ±${level.amountTolerance} of ${gDeps.map((x) => x.amount).join(" or ")}.`,
    );
  }
  if (fired.has("TIMING_WINDOW")) {
    const link = result.triggeredRules.find((r) => r.ruleId === "TIMING_WINDOW")!.links[0];
    const gap = withdrawals(steps).find((s) => s.id === link.to)!.tick - deposits(steps).find((s) => s.id === link.from)!.tick;
    out.push(
      `The Lamp: you surfaced ${gap} tick${gap === 1 ? "" : "s"} after diving, inside its ${level.timingWindow}-tick watch. The ghost waited ${gWait} and surfaced ${gGap} ticks after, in the dark.`,
    );
  }
  for (const f of result.failureReasons) {
    if (f.code === "OVER_DISCLOSURE")
      out.push("The key: it opened a chest that also paid you, so the auditor saw your private money. The ghost kept the supplier payment in its own chest and handed over only that key.");
    if (f.code === "AUDIT_NOT_PROVEN")
      out.push("The key: the auditor never saw the supplier payment. The ghost paid from one chest and handed over exactly that chest's key.");
    if (f.code === "PAYOUT_NOT_MET")
      out.push(`The haul: you delivered ${result.state.delivered} of ${level.targetPayout}. The ghost delivered ${ghost.result.state.delivered}.`);
  }
  if (out.length === 0 && ghost.result.battle.kept > result.battle.kept)
    out.push(`Clean run. The ghost kept ${ghost.result.battle.kept} by paying fewer fees and splitting smarter.`);
  return out;
}

/** A withdrawal a sense did not link, but nearly did. Not evidence: he could not tie it. A sharper sense would have. */
export interface CloseCall {
  txId: string;
  sense: RuleId;
  text: string;
}

export function closeCalls(steps: TxStep[], result: EvalResult, level: LevelConfig, margin = 2): CloseCall[] {
  const out: CloseCall[] = [];
  const tol = level.amountTolerance;
  const win = level.timingWindow;
  for (const w of withdrawals(steps)) {
    if (w.address === level.audit?.payeeAddress) continue; // that payment is meant to be seen
    const earlier = deposits(steps).filter((d) => d.tick < w.tick);
    if (!earlier.length) continue;
    if (!linkTo(result, "AMOUNT_MATCH", w.id)) {
      const d = earlier.reduce((x, y) => (Math.abs(w.amount - y.amount) < Math.abs(w.amount - x.amount) ? y : x));
      const off = Math.abs(w.amount - d.amount);
      if (off > tol && off <= tol + margin)
        out.push({ txId: w.id, sense: "AMOUNT_MATCH", text: `${w.amount} at ${w.address} was ${off} from your ${d.amount} deposit. His Scale reaches ±${tol}; at ±${off} it would have matched them.` });
    }
    if (!linkTo(result, "TIMING_WINDOW", w.id)) {
      const gap = Math.min(...earlier.map((d) => w.tick - d.tick));
      if (gap > win && gap <= win + margin)
        out.push({ txId: w.id, sense: "TIMING_WINDOW", text: `${w.address} opened ${gap} ticks after a dive. His Lamp watched ${win}; ${gap - win} more ${gap - win === 1 ? "tick" : "ticks"} of lamp and it would have caught it.` });
    }
  }
  return out;
}
