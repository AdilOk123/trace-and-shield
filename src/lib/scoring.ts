import type { TriggeredRule } from "./types";

export const MAX_RISK = 100;

export const RISK_DISCLAIMER =
  "Heuristic correlation-risk score for this game. It is not the probability that anyone is identified: amount and timing similarities are correlation signals, not proof.";

export function riskScore(rules: TriggeredRule[]): number {
  return Math.min(MAX_RISK, rules.reduce((sum, r) => sum + r.points, 0));
}
