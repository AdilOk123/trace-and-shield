import { evaluateRound } from "./evaluateRound";
import { freshAddress } from "./levels";
import type { EvalResult, LevelConfig, Rank, StepDraft } from "./types";
import { buildSteps } from "./validation";

export interface Solution {
  drafts: StepDraft[];
  result: EvalResult;
}

const ORDER: Record<Rank, number> = { S: 3, A: 2, B: 1, F: 0 };

/** a beats b: better rank, then lower risk, then more coins kept, then fewer moves. */
function beats(a: Solution, b: Solution): boolean {
  const ra = a.result;
  const rb = b.result;
  if (ORDER[ra.battle.rank] !== ORDER[rb.battle.rank]) return ORDER[ra.battle.rank] > ORDER[rb.battle.rank];
  if (ra.riskScore !== rb.riskScore) return ra.riskScore < rb.riskScore;
  if (ra.battle.kept !== rb.battle.kept) return ra.battle.kept > rb.battle.kept;
  return a.drafts.length < b.drafts.length;
}

const clear = (amount: number, deposits: number[], tol: number) => deposits.every((d) => Math.abs(amount - d) > tol);

/**
 * Splits `total` into k parts, largest first, none within tolerance of a deposit.
 * Lowers the total until a split fits, or returns null below `min`.
 */
function split(total: number, k: number, min: number, deposits: number[], tol: number): number[] | null {
  const shares = [[1], [0.56, 0.44], [0.4, 0.33, 0.27]][k - 1];
  for (let t = total; t >= min; t--) {
    const parts = shares.map((s) => Math.floor(t * s));
    parts[0] += t - parts.reduce((a, b) => a + b, 0);
    if (parts.every((p) => p > 0 && clear(p, deposits, tol))) return parts;
  }
  return null;
}

function* routes(level: LevelConfig): Generator<StepDraft[]> {
  const { startingBudget: budget, amountTolerance: tol, tickLimit, audit } = level;
  const fs = level.fees.shield;
  const fu = level.fees.unshield;
  const waits = level.availableActions.includes("wait") ? Array.from({ length: tickLimit + 1 }, (_, i) => i) : [0];
  const priv = level.accounts[0];
  const pay = audit ? level.accounts.find((a) => a !== priv) : undefined;

  // Without a separate account for the audited payment, the solver can't keep the rest private; skip.
  if (audit && !pay) return;

  const margins = audit ? [...new Set([fu, tol + 1, tol + 2, tol + fu + 1].filter((m) => m >= fu))] : [0];
  for (const margin of margins) {
    const deposits: Array<{ amount: number; account: string }> = audit
      ? [
          { amount: audit.requiredAmount + margin, account: pay! },
          { amount: budget - 2 * fs - audit.requiredAmount - margin, account: priv },
        ]
      : [{ amount: budget - fs, account: priv }];
    if (deposits.some((d) => d.amount <= 0)) continue;
    const amounts = deposits.map((d) => d.amount);
    if (audit && !clear(audit.requiredAmount, amounts, tol)) continue;

    const privateFunds = deposits[deposits.length - 1].amount;
    for (let k = 1; k <= 3; k++) {
      const parts = split(privateFunds - k * fu, k, level.targetPayout, amounts, tol);
      if (!parts) continue;
      for (const wait of waits) {
        const drafts: StepDraft[] = deposits.map((d) => ({ kind: "shield", amount: d.amount, account: d.account }));
        if (wait > 0) drafts.push({ kind: "wait", ticks: wait });
        if (audit) drafts.push({ kind: "unshield", amount: audit.requiredAmount, address: audit.payeeAddress, account: pay });
        parts.forEach((amount, i) => drafts.push({ kind: "unshield", amount, address: freshAddress(i + 1), account: priv }));
        if (audit) drafts.push({ kind: "disclose", account: pay! });
        yield drafts;
      }
    }
  }
}

/**
 * The ghost route: the best winning route the engine can find for a level.
 * Deterministic. Used by the case-file replay ("here is how you slip past him")
 * and to prove generated night jobs are winnable. Returns null if no route wins.
 * `accept` narrows the search to routes that also meet extra terms (see cases.ts).
 */
export function solveLevel(level: LevelConfig, accept?: (s: Solution) => boolean): Solution | null {
  let best: Solution | null = null;
  for (const drafts of routes(level)) {
    const { steps, error } = buildSteps(drafts, level);
    if (error) continue;
    const result = evaluateRound(steps, level);
    if (result.outcome !== "victory") continue;
    const candidate = { drafts, result };
    if (accept && !accept(candidate)) continue; // e.g. a case contract the engine itself does not score
    if (!best || beats(candidate, best)) best = candidate;
  }
  return best;
}
