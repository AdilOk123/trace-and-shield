/**
 * Trace & Shield — SHARED CONTRACT (owner: Sanzhar).
 * Frozen once published: change only with agreement from all three owners.
 *
 * Units: every amount is an integer number of game units. Ticks are integer block
 * heights starting at 0. Nothing in the engine is random: same input, same output.
 */

/** Lane mapping: SOURCE and DESTINATION lanes are transparent, TRANSIT is shielded. */
export type PoolType = "transparent" | "shielded";

export type RuleId = "ADDRESS_REUSE" | "AMOUNT_MATCH" | "TIMING_WINDOW";

export type TxKind = "shield" | "unshield" | "wait" | "disclose";

/**
 * What the player asks for. The frontend never builds a TxStep by hand:
 * it passes a draft to appendStep(), which assigns id, tick, fee and addresses.
 * `account` defaults to the level's first account.
 */
export type StepDraft =
  | { kind: "shield"; amount: number; account?: string }
  | { kind: "unshield"; amount: number; address: string; account?: string }
  | { kind: "wait"; ticks: number }
  | { kind: "disclose"; account: string };

/** Source t-address → shielded account. Publicly visible: tick, amount, source address. */
export interface ShieldStep {
  id: string; // "tx-1", "tx-2", ... in order
  tick: number; // tick the step executes at; transfers take 1 tick
  kind: "shield";
  from: "transparent";
  to: "shielded";
  amount: number; // units entering the pool (fee is extra, paid from the budget)
  fee: number;
  address: string; // the level's source address
  account: string; // shielded account credited (hidden from the Watcher)
}

/** Shielded account → destination t-address. Publicly visible: tick, amount, destination address. */
export interface UnshieldStep {
  id: string;
  tick: number;
  kind: "unshield";
  from: "shielded";
  to: "transparent";
  amount: number; // units arriving at the destination (fee is extra, paid from the account)
  fee: number;
  address: string; // destination t-address
  account: string; // shielded account debited (hidden from the Watcher)
}

/** Let time pass. No fee, nothing on-chain. */
export interface WaitStep {
  id: string;
  tick: number;
  kind: "wait";
  ticks: number;
}

/** Give the auditor the viewing key of one account. Off-chain: no fee, no tick, invisible to the Watcher. */
export interface DiscloseStep {
  id: string;
  tick: number;
  kind: "disclose";
  account: string;
}

export type TxStep = ShieldStep | UnshieldStep | WaitStep | DiscloseStep;

/** Selective Audit: the auditor must see a payment to `payeeAddress` of at least `requiredAmount`. */
export interface AuditRequirement {
  payeeAddress: string;
  requiredAmount: number;
}

export interface LevelConfig {
  id: string;
  name: string;
  briefing: string; // shown before play
  lesson: string; // shown on the result screen
  sourceAddress: string; // the player's publicly known t-address; also the default withdrawal address
  startingBudget: number;
  targetPayout: number; // units that must reach your own destination addresses (payee payments excluded)
  maxRisk: number; // round fails if riskScore > maxRisk
  fees: { shield: number; unshield: number };
  tickLimit: number; // the clock may not pass this tick
  timingWindow: number; // TIMING_WINDOW fires when 0 < withdrawal tick − deposit tick ≤ this
  amountTolerance: number; // AMOUNT_MATCH fires when |withdrawal − earlier deposit| ≤ this
  accounts: string[]; // shielded accounts; the first one is the default
  availableActions: TxKind[];
  audit: AuditRequirement | null;
}

/** Live HUD numbers. */
export interface GameState {
  tick: number; // tick the next step would execute at
  ticksLeft: number;
  budget: number; // transparent source funds still available to shield
  shielded: Record<string, number>; // balance per shielded account
  delivered: number; // units received at your own destination addresses
  paidToPayee: number; // units sent to the audit payee (Selective Audit only)
  feesPaid: number;
  disclosedAccounts: string[];
}

export type ValidationCode =
  | "ACTION_NOT_AVAILABLE"
  | "STEP_MISMATCH" // id, tick, fee or source address differs from what the engine assigns
  | "INVALID_AMOUNT"
  | "INVALID_WAIT"
  | "INVALID_ADDRESS"
  | "UNKNOWN_ACCOUNT"
  | "INSUFFICIENT_BUDGET"
  | "INSUFFICIENT_SHIELDED"
  | "TICK_LIMIT";

export interface ValidationError {
  index: number; // position of the offending step
  code: ValidationCode;
  message: string;
}

/** A line Audit Mode can draw between two transactions. */
export interface CorrelationLink {
  from: string; // tx id
  to: string; // tx id
  detail: string;
}

/** An inferred correlation, built only from publicly observed data. A signal, not proof. */
export interface TriggeredRule {
  ruleId: RuleId;
  points: number; // risk contribution
  txIds: string[]; // implicated transactions, in step order
  links: CorrelationLink[];
  evidence: string[]; // one human-readable finding per line
  reason: string; // the exact condition that fired, with the level's parameter
}

/** Public chain data: what the Watcher can actually see. */
export interface ObservedTx {
  txId: string;
  tick: number;
  kind: "shield" | "unshield";
  amount: number;
  address: string;
}

/** Selectively disclosed data: seen by the auditor only, never published on-chain. */
export interface AuditResult {
  payeeAddress: string;
  requiredAmount: number;
  disclosedAccounts: string[];
  disclosedTxIds: string[];
  provenAmount: number; // payee payments visible to the auditor
  overDisclosedTxIds: string[]; // private withdrawals the auditor did not need to see
  passed: boolean;
}

export type FailureCode =
  | "INVALID_STEPS"
  | "RISK_TOO_HIGH"
  | "PAYOUT_NOT_MET"
  | "AUDIT_NOT_PROVEN"
  | "OVER_DISCLOSURE";

export interface FailureReason {
  code: FailureCode;
  message: string;
}

/** S: no rule fired · A: one rule · B: two or more · F: the round failed */
export type Rank = "S" | "A" | "B" | "F";

/** What the duel with the Watcher cost or earned. Only your own withdrawals count, never payee payments. */
export interface BattleResult {
  rank: Rank;
  seized: number; // withdrawals the Watcher froze; only when caught (riskScore > maxRisk)
  seizedTxIds: string[];
  flagged: number; // withdrawals a rule implicated that you still kept
  clean: number; // withdrawals no rule touched
  interest: number; // privacy interest on clean funds, victory only
  kept: number; // delivered − seized + interest
}

export interface EvalResult {
  levelId: string;
  outcome: "victory" | "failure";
  riskScore: number; // 0–100 heuristic correlation-risk score. NOT a probability of identification.
  maxRisk: number;
  triggeredRules: TriggeredRule[]; // inferred correlations
  observed: ObservedTx[]; // observable transparent data
  audit: AuditResult | null; // selectively disclosed data (Selective Audit only)
  failureReasons: FailureReason[]; // empty on victory
  validationError: ValidationError | null; // first invalid step; later steps are ignored
  state: GameState; // final budget, delivered, fees, ticks
  battle: BattleResult;
}
