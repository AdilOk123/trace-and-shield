import type {
  AuditResult,
  GameState,
  LevelConfig,
  StepDraft,
  TxStep,
  UnshieldStep,
  ValidationCode,
  ValidationError,
} from "./types";

export interface SimulationResult {
  state: GameState;
  validSteps: TxStep[]; // the prefix before the first invalid step
  error: ValidationError | null;
}

/** Replays steps like a ledger. Stops at the first invalid step. */
export function simulate(steps: TxStep[], level: LevelConfig): SimulationResult {
  const state: GameState = {
    tick: 0,
    ticksLeft: level.tickLimit,
    budget: level.startingBudget,
    shielded: Object.fromEntries(level.accounts.map((a) => [a, 0])),
    delivered: 0,
    paidToPayee: 0,
    feesPaid: 0,
    disclosedAccounts: [],
  };
  for (let i = 0; i < steps.length; i++) {
    const error = checkStep(steps[i], i, state, level);
    if (error) return { state, validSteps: steps.slice(0, i), error };
    applyStep(steps[i], state, level);
  }
  return { state, validSteps: steps, error: null };
}

function checkStep(s: TxStep, index: number, st: GameState, level: LevelConfig): ValidationError | null {
  const fail = (code: ValidationCode, message: string) => ({ index, code, message });

  if (!level.availableActions.includes(s.kind)) {
    return fail("ACTION_NOT_AVAILABLE", `"${s.kind}" is not available in ${level.name}.`);
  }
  if (s.id !== `tx-${index + 1}` || s.tick !== st.tick) {
    return fail("STEP_MISMATCH", `Step ${index + 1} must have id tx-${index + 1} and tick ${st.tick}. Build steps with appendStep().`);
  }
  if (s.kind === "wait") {
    if (!Number.isInteger(s.ticks) || s.ticks < 1) return fail("INVALID_WAIT", "Wait must be a whole number of ticks, at least 1.");
    if (st.tick + s.ticks > level.tickLimit) return fail("TICK_LIMIT", `Waiting ${s.ticks} would pass the tick limit (${st.ticksLeft} left).`);
    return null;
  }
  if (!level.accounts.includes(s.account)) {
    return fail("UNKNOWN_ACCOUNT", `Unknown shielded account "${s.account}".`);
  }
  if (s.kind === "disclose") return null;

  if (s.fee !== level.fees[s.kind]) {
    return fail("STEP_MISMATCH", `The ${s.kind} fee in ${level.name} is ${level.fees[s.kind]}, not ${s.fee}.`);
  }
  if (!Number.isInteger(s.amount) || s.amount <= 0) {
    return fail("INVALID_AMOUNT", "Amount must be a whole number greater than 0.");
  }
  if (st.tick + 1 > level.tickLimit) {
    return fail("TICK_LIMIT", "No ticks left for another transaction.");
  }
  if (s.kind === "shield") {
    if (s.address !== level.sourceAddress) return fail("STEP_MISMATCH", `Deposits must come from ${level.sourceAddress}.`);
    if (s.amount + s.fee > st.budget) {
      return fail("INSUFFICIENT_BUDGET", `Shielding ${s.amount} + fee ${s.fee} exceeds the remaining budget of ${st.budget}.`);
    }
    return null;
  }
  if (typeof s.address !== "string" || s.address.trim() === "") {
    return fail("INVALID_ADDRESS", "A withdrawal needs a destination address.");
  }
  if (s.amount + s.fee > st.shielded[s.account]) {
    return fail("INSUFFICIENT_SHIELDED", `Withdrawing ${s.amount} + fee ${s.fee} exceeds the ${st.shielded[s.account]} shielded in "${s.account}".`);
  }
  return null;
}

function applyStep(s: TxStep, st: GameState, level: LevelConfig): void {
  switch (s.kind) {
    case "wait":
      st.tick += s.ticks;
      break;
    case "disclose":
      if (!st.disclosedAccounts.includes(s.account)) st.disclosedAccounts.push(s.account);
      break;
    case "shield":
      st.budget -= s.amount + s.fee;
      st.shielded[s.account] += s.amount;
      st.feesPaid += s.fee;
      st.tick += 1;
      break;
    case "unshield":
      st.shielded[s.account] -= s.amount + s.fee;
      st.feesPaid += s.fee;
      st.tick += 1;
      if (s.address === level.audit?.payeeAddress) st.paidToPayee += s.amount;
      else st.delivered += s.amount;
      break;
  }
  st.ticksLeft = level.tickLimit - st.tick;
}

export type AppendResult =
  | { ok: true; steps: TxStep[]; state: GameState }
  | { ok: false; error: ValidationError; state: GameState };

/** The only way the frontend should create steps: validates the draft against the current state. */
export function appendStep(steps: TxStep[], draft: StepDraft, level: LevelConfig): AppendResult {
  const current = simulate(steps, level);
  if (current.error) return { ok: false, error: current.error, state: current.state };

  const base = { id: `tx-${steps.length + 1}`, tick: current.state.tick };
  const account = "account" in draft && draft.account !== undefined ? draft.account : level.accounts[0];
  let step: TxStep;
  switch (draft.kind) {
    case "shield":
      step = { ...base, kind: "shield", from: "transparent", to: "shielded", amount: draft.amount, fee: level.fees.shield, address: level.sourceAddress, account };
      break;
    case "unshield":
      step = { ...base, kind: "unshield", from: "shielded", to: "transparent", amount: draft.amount, fee: level.fees.unshield, address: draft.address, account };
      break;
    case "wait":
      step = { ...base, kind: "wait", ticks: draft.ticks };
      break;
    case "disclose":
      step = { ...base, kind: "disclose", account: draft.account };
      break;
  }

  const next = simulate([...steps, step], level);
  return next.error
    ? { ok: false, error: next.error, state: current.state }
    : { ok: true, steps: next.validSteps, state: next.state };
}

/** Replays a list of drafts (tests, fixtures, restarts). Stops at the first invalid draft. */
export function buildSteps(drafts: StepDraft[], level: LevelConfig): { steps: TxStep[]; error: ValidationError | null } {
  let steps: TxStep[] = [];
  for (const draft of drafts) {
    const r = appendStep(steps, draft, level);
    if (!r.ok) return { steps, error: r.error };
    steps = r.steps;
  }
  return { steps, error: null };
}

/**
 * Viewing-key proof. A viewing key reveals EVERY transaction of its account to the auditor,
 * so disclosure is selective only if the audited payment was kept in its own account.
 * It is shared privately (never on-chain) and does not prove who controls the source address.
 */
export function evaluateAudit(steps: TxStep[], level: LevelConfig): AuditResult | null {
  if (!level.audit) return null;
  const { payeeAddress, requiredAmount } = level.audit;
  const disclosedAccounts = [...new Set(steps.flatMap((s) => (s.kind === "disclose" ? [s.account] : [])))];
  const disclosed = steps.filter(
    (s) => (s.kind === "shield" || s.kind === "unshield") && disclosedAccounts.includes(s.account),
  );
  const payouts = disclosed.filter((s): s is UnshieldStep => s.kind === "unshield");
  const provenAmount = payouts.filter((s) => s.address === payeeAddress).reduce((sum, s) => sum + s.amount, 0);
  const overDisclosedTxIds = payouts.filter((s) => s.address !== payeeAddress).map((s) => s.id);

  return {
    payeeAddress,
    requiredAmount,
    disclosedAccounts,
    disclosedTxIds: disclosed.map((s) => s.id),
    provenAmount,
    overDisclosedTxIds,
    passed: provenAmount >= requiredAmount && overDisclosedTxIds.length === 0,
  };
}
