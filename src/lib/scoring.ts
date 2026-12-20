import type { BattleResult, LevelConfig, TriggeredRule, TxStep, UnshieldStep } from "./types";

export const MAX_RISK = 100;
export const INTEREST_RATE = 0.1;

export const RISK_DISCLAIMER =
  "Heuristic correlation-risk score for this game. It is not the probability that anyone is identified: amount and timing similarities are correlation signals, not proof.";

export function riskScore(rules: TriggeredRule[]): number {
  return Math.min(MAX_RISK, rules.reduce((sum, r) => sum + r.points, 0));
}

/** Caught: the Watcher freezes every withdrawal it linked. Survived: untouched funds earn interest. */
export function battleResult(
  steps: TxStep[],
  rules: TriggeredRule[],
  level: LevelConfig,
  caught: boolean,
  victory: boolean,
): BattleResult {
  const implicated = new Set(rules.flatMap((r) => r.txIds));
  const own = steps.filter(
    (s): s is UnshieldStep => s.kind === "unshield" && s.address !== level.audit?.payeeAddress,
  );
  const hit = own.filter((s) => implicated.has(s.id));
  const sum = (xs: UnshieldStep[]) => xs.reduce((t, s) => t + s.amount, 0);

  const flagged = sum(hit);
  const clean = sum(own) - flagged;
  const seized = caught ? flagged : 0;
  const interest = victory ? Math.floor(clean * INTEREST_RATE) : 0;

  return {
    rank: !victory ? "F" : rules.length === 0 ? "S" : rules.length === 1 ? "A" : "B",
    seized,
    seizedTxIds: caught ? hit.map((s) => s.id) : [],
    flagged,
    clean,
    interest,
    kept: sum(own) - seized + interest,
  };
}
