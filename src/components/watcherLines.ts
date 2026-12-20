import type { RuleId, TxKind } from "@/lib/types";

/** Flavor only. Every number the player sees comes from the engine's evidence, never from here. */
export const RULE_NAMES: Record<RuleId, string> = {
  ADDRESS_REUSE: "Address reuse",
  AMOUNT_MATCH: "Amount match",
  TIMING_WINDOW: "Timing window",
};

export const TAUNTS: Record<RuleId, string> = {
  ADDRESS_REUSE: "That address again. You just introduced yourself.",
  AMOUNT_MATCH: "Same amount out as in. Those are your coins, I'd bet on it.",
  TIMING_WINDOW: "In and out that fast? Nobody else was moving.",
};

export const IDLE: Record<TxKind | "rotate" | "start", string> = {
  start: "I can see every coin that enters the pool and every coin that leaves it. Go ahead.",
  shield: "Your coins went dark. I'll wait for them to surface.",
  unshield: "Coins surfaced. Nothing ties them to you. Yet.",
  wait: "The clock's running. I'm patient.",
  rotate: "A new address. Haven't seen that one before.",
  disclose: "You handed the auditor a viewing key. They can read that account now. I still can't.",
};

export const RANK_TITLES: Record<"S" | "A" | "B", string> = { S: "Ghost", A: "Shadow", B: "Survivor" };

export const FAIL_TITLES: Record<string, string> = {
  RISK_TOO_HIGH: "Caught",
  OVER_DISCLOSURE: "Leaked",
  AUDIT_NOT_PROVEN: "Audit failed",
  PAYOUT_NOT_MET: "Came up short",
  INVALID_STEPS: "Invalid route",
};
