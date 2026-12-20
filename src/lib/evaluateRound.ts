import { RULES } from "./rules";
import { battleResult, riskScore } from "./scoring";
import type { EvalResult, FailureReason, LevelConfig, ObservedTx, TriggeredRule, TxStep } from "./types";
import { evaluateAudit, simulate } from "./validation";

/**
 * Pure and deterministic. Cheap enough to call after every step for a live risk gauge;
 * `outcome` is only meaningful once the player ends the round.
 */
export function evaluateRound(steps: TxStep[], level: LevelConfig): EvalResult {
  const { state, validSteps, error } = simulate(steps, level);

  const triggeredRules = RULES.map((rule) => rule(validSteps, level)).filter(
    (r): r is TriggeredRule => r !== null,
  );
  const score = riskScore(triggeredRules);
  const audit = evaluateAudit(validSteps, level);

  const failureReasons: FailureReason[] = [];
  if (error) {
    failureReasons.push({ code: "INVALID_STEPS", message: `Step ${error.index + 1} is invalid: ${error.message}` });
  }
  if (score > level.maxRisk) {
    failureReasons.push({ code: "RISK_TOO_HIGH", message: `Risk ${score} is above the limit of ${level.maxRisk}.` });
  }
  if (state.delivered < level.targetPayout) {
    failureReasons.push({ code: "PAYOUT_NOT_MET", message: `Delivered ${state.delivered} of the required ${level.targetPayout}.` });
  }
  if (audit && audit.provenAmount < audit.requiredAmount) {
    failureReasons.push({
      code: "AUDIT_NOT_PROVEN",
      message: `The auditor can see ${audit.provenAmount} paid to ${audit.payeeAddress}; ${audit.requiredAmount} is required.`,
    });
  }
  if (audit && audit.overDisclosedTxIds.length > 0) {
    failureReasons.push({
      code: "OVER_DISCLOSURE",
      message: `The viewing key also revealed private withdrawals: ${audit.overDisclosedTxIds.join(", ")}.`,
    });
  }

  const victory = failureReasons.length === 0;
  const battle = battleResult(validSteps, triggeredRules, level, score > level.maxRisk, victory);

  const observed: ObservedTx[] = validSteps.flatMap((s) =>
    s.kind === "shield" || s.kind === "unshield"
      ? [{ txId: s.id, tick: s.tick, kind: s.kind, amount: s.amount, address: s.address }]
      : [],
  );

  return {
    levelId: level.id,
    outcome: victory ? "victory" : "failure",
    riskScore: score,
    maxRisk: level.maxRisk,
    triggeredRules,
    observed,
    audit,
    failureReasons,
    validationError: error,
    state,
    battle,
  };
}
