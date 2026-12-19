import type {
  CorrelationLink,
  LevelConfig,
  RuleId,
  ShieldStep,
  TriggeredRule,
  TxStep,
  UnshieldStep,
} from "./types";

export const RULE_POINTS: Record<RuleId, number> = {
  ADDRESS_REUSE: 40,
  AMOUNT_MATCH: 35,
  TIMING_WINDOW: 25,
};

// Rules read only public data (amount, tick, transparent address) — never `account`.
const deposits = (steps: TxStep[]) => steps.filter((s): s is ShieldStep => s.kind === "shield");
const withdrawals = (steps: TxStep[]) => steps.filter((s): s is UnshieldStep => s.kind === "unshield");

function result(
  ruleId: RuleId,
  steps: TxStep[],
  links: CorrelationLink[],
  reason: string,
): TriggeredRule | null {
  if (links.length === 0) return null;
  const ids = new Set(links.flatMap((l) => [l.from, l.to]));
  return {
    ruleId,
    points: RULE_POINTS[ruleId],
    txIds: steps.filter((s) => ids.has(s.id)).map((s) => s.id),
    links,
    evidence: links.map((l) => l.detail),
    reason,
  };
}

/** A withdrawal pays an address that funded a deposit, or one address receives several withdrawals. */
export function addressReuse(steps: TxStep[]): TriggeredRule | null {
  const deps = deposits(steps);
  const wds = withdrawals(steps);
  const links: CorrelationLink[] = [];

  for (const w of wds) {
    for (const d of deps.filter((d) => d.address === w.address)) {
      links.push({
        from: d.id,
        to: w.id,
        detail: `${w.id} withdrew to ${w.address}, the same address that funded deposit ${d.id}.`,
      });
    }
  }
  wds.forEach((w, i) => {
    const earlier = wds.slice(0, i).find((e) => e.address === w.address);
    if (earlier) {
      links.push({
        from: earlier.id,
        to: w.id,
        detail: `${earlier.id} and ${w.id} both paid ${w.address}, so the Watcher clusters them as one owner.`,
      });
    }
  });

  return result(
    "ADDRESS_REUSE",
    steps,
    links,
    "A withdrawal address was already linked to you: it funded a deposit or received another withdrawal.",
  );
}

/** A withdrawal amount is within ±amountTolerance of an earlier deposit. */
export function amountMatch(steps: TxStep[], level: LevelConfig): TriggeredRule | null {
  const tol = level.amountTolerance;
  const links: CorrelationLink[] = [];

  for (const w of withdrawals(steps)) {
    for (const d of deposits(steps)) {
      const diff = Math.abs(w.amount - d.amount);
      if (d.tick < w.tick && diff <= tol) {
        links.push({
          from: d.id,
          to: w.id,
          detail:
            diff === 0
              ? `${w.id} withdrew ${w.amount}, exactly the amount shielded in ${d.id}.`
              : `${w.id} withdrew ${w.amount}, within ${diff} of the ${d.amount} shielded in ${d.id} (tolerance ±${tol}).`,
        });
      }
    }
  }

  return result(
    "AMOUNT_MATCH",
    steps,
    links,
    `A withdrawal amount was within ±${tol} units of an earlier deposit.`,
  );
}

/** A withdrawal happens 1..timingWindow ticks after a deposit (inclusive). */
export function timingWindow(steps: TxStep[], level: LevelConfig): TriggeredRule | null {
  const win = level.timingWindow;
  const links: CorrelationLink[] = [];

  for (const w of withdrawals(steps)) {
    for (const d of deposits(steps)) {
      const gap = w.tick - d.tick;
      if (gap > 0 && gap <= win) {
        links.push({
          from: d.id,
          to: w.id,
          detail: `${w.id} left the pool ${gap} tick${gap === 1 ? "" : "s"} after deposit ${d.id} (window ≤ ${win}).`,
        });
      }
    }
  }

  return result(
    "TIMING_WINDOW",
    steps,
    links,
    `A withdrawal followed a deposit within ${win} ticks.`,
  );
}

export const RULES: Array<(steps: TxStep[], level: LevelConfig) => TriggeredRule | null> = [
  addressReuse,
  amountMatch,
  timingWindow,
];
