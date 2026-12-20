import type { Dossier } from "./dossier";
import { makeJob, rng } from "./jobs";
import { solveLevel, type Solution } from "./solver";
import type { EvalResult, LevelConfig, TxStep, UnshieldStep } from "./types";
import { buildSteps } from "./validation";

/**
 * The case board. Every case is a real LevelConfig for the existing engine, plus optional
 * contract terms the engine does not score (how many doors). Each case is proven winnable,
 * terms included, by the ghost solver before it is offered. Nothing here changes the referee.
 */

export type Archetype = "quiet" | "payroll" | "lasttrain" | "audit" | "thin" | "glass" | "watcher" | "operation";

export interface Terms {
  doors?: number; // surface at no fewer than this many different fresh doors
}

export interface TermCheck {
  label: string;
  met: boolean;
  detail: string;
  name: string; // short, for the HUD
  value: string;
}

export interface Case {
  id: string; // shown on the board, e.g. PAY-004
  archetype: Archetype;
  seed: number;
  title: string;
  client: string;
  objective: string;
  level: LevelConfig;
  terms: Terms;
  difficulty: number; // 1–5
  fee: number; // the client's fee, paid only when the contract is fulfilled
  penalty: string;
  intel: string[]; // what we know about the Watcher tonight
  ghost: Solution;
  stage?: { n: number; of: number };
}

const freshDoors = (steps: TxStep[], level: LevelConfig) =>
  new Set(
    steps
      .filter((s): s is UnshieldStep => s.kind === "unshield")
      .map((s) => s.address)
      .filter((a) => a !== level.sourceAddress && a !== level.audit?.payeeAddress),
  ).size;

/** The contract terms the engine doesn't score, checked against the same steps. */
export function checkTerms(terms: Terms, steps: TxStep[], level: LevelConfig): TermCheck[] {
  const out: TermCheck[] = [];
  if (terms.doors) {
    const n = freshDoors(steps, level);
    out.push({ label: `Pay at ${terms.doors} different doors`, met: n >= terms.doors, detail: `${n} of ${terms.doors} doors used`, name: "Doors", value: `${n}/${terms.doors}` });
  }
  return out;
}

/** Fulfilled means the engine says victory and every term is met. */
export const fulfilled = (c: Pick<Case, "terms" | "level">, steps: TxStep[], result: EvalResult) =>
  result.outcome === "victory" && checkTerms(c.terms, steps, c.level).every((t) => t.met);

const PREFIX: Record<Archetype, string> = { quiet: "QT", payroll: "PAY", lasttrain: "LT", audit: "AUD", thin: "TM", glass: "GH", watcher: "WJ", operation: "OP" };

export const ARCHETYPES: Array<{ id: Archetype; title: string; pitch: string }> = [
  { id: "quiet", title: "Quiet transfer", pitch: "One client, one sum, three senses to slip past." },
  { id: "payroll", title: "Payroll night", pitch: "Several people to pay, each at their own door." },
  { id: "lasttrain", title: "Last train", pitch: "Barely enough night to outwait his Lamp." },
  { id: "audit", title: "Supplier audit", pitch: "Pay a supplier, prove it to an auditor, keep the rest yours." },
  { id: "thin", title: "Thin margins", pitch: "Heavy fees and a tight target: every move costs." },
  { id: "glass", title: "Glass house", pitch: "Prove one payment in public while protecting everything else." },
  { id: "watcher", title: "His job", pitch: "A job he has tuned against your habits." },
  { id: "operation", title: "Operation: Three Bridges", pitch: "Three stages. What you keep, and what he learns, carries over." },
];

const CLIENTS: Record<Exclude<Archetype, "watcher" | "operation">, string[]> = {
  quiet: ["Lantern Bakery", "Night Florist", "Harbor Mechanic"],
  payroll: ["Harbor Co-op", "Rooftop Radio", "Gallery on Ninth"],
  lasttrain: ["Courier Nine", "Midnight Clinic", "Ferry Line"],
  audit: ["Bridge Tailor", "Noodle Bar 24", "Print Shop East"],
  thin: ["Street Choir", "Night School", "Seed Library"],
  glass: ["City Paper", "Tenants' Union", "Open Clinic"],
};

/** 1–5, from how tight the night is. A label for the board, not a probability of anything. */
function difficulty(l: LevelConfig, terms: Terms): number {
  const tight = [
    l.maxRisk <= 45, // he catches you on a smaller suspicion
    l.maxRisk <= 25,
    l.tickLimit - l.timingWindow <= 3, // little night left after his Lamp
    l.timingWindow >= 4,
    l.amountTolerance >= 4, // his Scale matches wider
    !!l.audit,
    (terms.doors ?? 0) >= 3,
    l.fees.unshield >= 3,
  ].filter(Boolean).length;
  return Math.min(5, 1 + Math.round(tight * 0.75));
}

const feeFor = (d: number) => 20 + d * 20;

function draft(arch: Exclude<Archetype, "watcher" | "operation">, seed: number): { level: LevelConfig; terms: Terms; client: string; objective: string } {
  const r = rng(seed * 31 + arch.length);
  const int = (lo: number, hi: number) => lo + Math.floor(r() * (hi - lo + 1));
  const client = CLIENTS[arch][Math.floor(r() * CLIENTS[arch].length)];
  const slug = client.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/-$/, "");
  const id = `case-${arch}-${seed}`;
  const source = `t1-${slug}`;
  const base: LevelConfig = {
    id,
    name: client,
    briefing: "",
    lesson: "",
    sourceAddress: source,
    startingBudget: 120,
    targetPayout: 90,
    maxRisk: 60,
    fees: { shield: 1, unshield: 1 },
    tickLimit: 10,
    timingWindow: 3,
    amountTolerance: 3,
    accounts: ["main"],
    availableActions: ["shield", "unshield", "wait"],
    audit: null,
  };
  const withAudit = (l: LevelConfig, payee: string, required: number): LevelConfig => ({
    ...l,
    accounts: ["personal", "business"],
    availableActions: ["shield", "unshield", "wait", "disclose"],
    audit: { payeeAddress: payee, requiredAmount: required },
  });

  switch (arch) {
    case "quiet": {
      const budget = int(8, 14) * 10;
      const level = { ...base, startingBudget: budget, targetPayout: Math.round(budget * 0.75), timingWindow: int(2, 3), amountTolerance: int(2, 4) };
      return { level, terms: {}, client, objective: `Move ${level.targetPayout} from ${source} to doors he can't tie back to it.` };
    }
    case "payroll": {
      const budget = int(16, 24) * 10;
      const window = int(2, 4);
      const level = { ...base, startingBudget: budget, targetPayout: Math.round(budget * 0.75), timingWindow: window, tickLimit: window + int(5, 7), amountTolerance: int(3, 5), maxRisk: [35, 45, 60][int(0, 2)] };
      return { level, terms: { doors: 3 }, client, objective: `Pay ${level.targetPayout} in wages across at least 3 different doors. Nobody's pay may point back to ${source}.` };
    }
    case "lasttrain": {
      const window = int(3, 5);
      const budget = int(10, 18) * 10;
      const level = { ...base, startingBudget: budget, targetPayout: Math.round(budget * 0.75), timingWindow: window, tickLimit: window + 3, maxRisk: [25, 35, 45][int(0, 2)] };
      return { level, terms: {}, client, objective: `Move ${level.targetPayout} before the night ends at tick ${level.tickLimit}. His Lamp stays on ${window} ticks.` };
    }
    case "audit": {
      const budget = int(12, 22) * 10;
      const required = Math.round((budget * int(28, 34)) / 100);
      const payee = `t1-supplier-${slug.split("-")[0]}`;
      const level = withAudit({ ...base, startingBudget: budget, targetPayout: Math.round((budget * int(26, 32)) / 100), maxRisk: [35, 45][int(0, 1)], tickLimit: 11 }, payee, required);
      return { level, terms: {}, client, objective: `Pay ${required} to ${payee}, prove it to the auditor with a viewing key, and keep ${level.targetPayout} for yourself, privately.` };
    }
    case "thin": {
      const budget = int(8, 14) * 10;
      const fee = int(3, 4);
      const level = { ...base, startingBudget: budget, fees: { shield: fee, unshield: fee }, targetPayout: Math.round(budget * 0.72), timingWindow: int(2, 3), maxRisk: [45, 60][int(0, 1)] };
      return { level, terms: {}, client, objective: `Move ${level.targetPayout} of ${budget}. Every sink and every surface costs ${fee}.` };
    }
    case "glass": {
      const budget = int(14, 22) * 10;
      const required = Math.round((budget * int(36, 42)) / 100);
      const payee = `t1-printer-${slug.split("-")[0]}`;
      const window = int(3, 4);
      const level = withAudit(
        { ...base, startingBudget: budget, targetPayout: Math.round((budget * int(22, 28)) / 100), maxRisk: [20, 25][int(0, 1)], timingWindow: window, tickLimit: window + 6, amountTolerance: int(3, 5) },
        payee,
        required,
      );
      return {
        level,
        terms: {},
        client,
        objective: `${client} must show the auditor its ${required} payment to ${payee}, and must never show where the rest went. Keep ${level.targetPayout} private.`,
      };
    }
  }
}

function finish(arch: Archetype, seed: number, d: ReturnType<typeof draft>, ghost: Solution, extra: Partial<Case> = {}): Case {
  const diff = difficulty(d.level, d.terms);
  const title = ARCHETYPES.find((a) => a.id === arch)!.title;
  return {
    id: `${PREFIX[arch]}-${String(seed).padStart(3, "0")}`,
    archetype: arch,
    seed,
    title,
    client: d.client,
    objective: d.objective,
    level: { ...d.level, name: `${title} · ${d.client}`, briefing: d.objective, lesson: "" },
    terms: d.terms,
    difficulty: diff,
    fee: feeFor(diff),
    penalty: d.level.audit ? "Caught: he freezes every linked coin. Showing the wrong chest voids the contract." : "Caught: he freezes every linked coin and the client pays nothing.",
    intel: [],
    ghost,
    ...extra,
  };
}

/** The ghost route for a level that also meets the contract terms, or null. */
const winnable = (level: LevelConfig, terms: Terms) =>
  solveLevel(level, (s) => checkTerms(terms, buildSteps(s.drafts, level).steps, level).every((t) => t.met));

export interface OperationState {
  stage: number; // 1..3
  budget: number;
  heat: number; // threads he pulled in earlier stages; each one sharpens the next stage
  burned: number; // operations that ended with you caught
  done: number; // operations completed
}

export const NEW_OPERATION: OperationState = { stage: 1, budget: 160, heat: 0, burned: 0, done: 0 };
const STAGES = 3;

function operationStage(seed: number, op: OperationState): Case {
  for (let heat = op.heat; heat >= 0; heat--) {
    const window = 3 + Math.min(heat, 2);
    const level: LevelConfig = {
      id: opLevelId(op),
      name: "",
      briefing: "",
      lesson: "",
      sourceAddress: `t1-bridge-${op.stage}`,
      startingBudget: op.budget,
      targetPayout: Math.floor(op.budget * 0.7),
      maxRisk: Math.max(20, 60 - heat * 15),
      fees: { shield: 1, unshield: 1 },
      tickLimit: window + 6,
      timingWindow: window,
      amountTolerance: 3 + Math.min(heat, 3),
      accounts: ["main"],
      availableActions: ["shield", "unshield", "wait"],
      audit: null,
    };
    const ghost = winnable(level, {});
    if (!ghost) continue;
    const d = { level, terms: {}, client: "Harbor Relief Fund", objective: `Stage ${op.stage} of ${STAGES}: move ${level.targetPayout} of ${op.budget} across the bridge. What you keep funds the next stage.` };
    const intel = [
      heat === 0 ? "He has nothing on this operation yet." : `He pulled ${heat} ${heat === 1 ? "thread" : "threads"} in earlier stages: Lamp ${window} ticks, Scale ±${level.amountTolerance}, caught above ${level.maxRisk}.`,
      ...(heat < op.heat ? ["The bridge is too hot to cross at full heat; he eased off to keep it passable."] : []),
    ];
    return finish("operation", seed, d, ghost, {
      stage: { n: op.stage, of: STAGES },
      intel,
      penalty: "Caught: the operation is burned. Linked coins are frozen and you start again from stage 1.",
      fee: feeFor(difficulty(level, {})) + (op.stage === STAGES ? 150 : 0),
    });
  }
  throw new Error("Operation stage has no winnable route even at zero heat");
}

/**
 * One case of an archetype. Deterministic for (archetype, seed, dossier, operation).
 * Tries following seeds until the solver proves a route that wins and meets the terms.
 */
export function makeCase(arch: Archetype, seed: number, dossier: Dossier, op: OperationState = NEW_OPERATION): Case {
  if (arch === "watcher") {
    const job = makeJob(seed, dossier);
    const d = { level: job.level, terms: {}, client: job.client, objective: job.level.briefing };
    return finish("watcher", job.seed, d, job.ghost, {
      intel: job.adaptations.length ? job.adaptations.map((a) => a.line) : ["He hasn't found a habit of yours to use. Yet."],
    });
  }
  if (arch === "operation") return operationStage(seed, op);
  for (let n = 0, s = seed; n < 40; n++, s += 101) {
    const d = draft(arch, s);
    const ghost = winnable(d.level, d.terms);
    if (ghost) return finish(arch, s, d, ghost);
  }
  throw new Error(`No winnable ${arch} case near seed ${seed}`);
}

/** The id of the level the operation is on now; a replay of an older stage must not move it. */
export const opLevelId = (op: OperationState) => `case-operation-${op.done + op.burned}-${op.stage}`;

/** After a stage: won moves on (or completes the operation), caught burns it, anything else leaves it to retry. */
export function advanceOperation(op: OperationState, result: EvalResult): OperationState {
  if (result.outcome === "victory") {
    if (op.stage >= STAGES) return { ...NEW_OPERATION, burned: op.burned, done: op.done + 1 };
    return { ...op, stage: op.stage + 1, budget: Math.max(60, result.battle.kept), heat: op.heat + result.triggeredRules.length };
  }
  if (result.riskScore > result.maxRisk) return { ...NEW_OPERATION, burned: op.burned + 1, done: op.done };
  return op;
}

/** What a case adds to the save. */
export interface CaseLedger {
  cases: Partial<Record<Archetype, number>>; // contracts fulfilled, per archetype; also the next seed
  op: OperationState;
  jobs: number; // night jobs won (the watcher archetype is the night job)
}

/** Books a finished case: the contract fee (only when fulfilled) and the board's progress. Kept coins are paid by the caller, as for any night. */
export function bookCase(l: CaseLedger, c: Case, steps: TxStep[], result: EvalResult): { ledger: CaseLedger; fee: number; fulfilled: boolean } {
  const ok = fulfilled(c, steps, result);
  return {
    fulfilled: ok,
    fee: ok ? c.fee : 0,
    ledger: {
      cases: ok ? { ...l.cases, [c.archetype]: (l.cases[c.archetype] ?? 0) + 1 } : l.cases,
      jobs: c.archetype === "watcher" && result.outcome === "victory" ? l.jobs + 1 : l.jobs,
      op: c.archetype === "operation" && c.level.id === opLevelId(l.op) ? advanceOperation(l.op, result) : l.op,
    },
  };
}

/** The next case of an archetype the board offers, given the save. */
export function boardCase(arch: Archetype, l: CaseLedger, dossier: Dossier): Case {
  if (arch === "watcher") return makeCase(arch, l.jobs + 1, dossier);
  if (arch === "operation") return makeCase(arch, l.op.done + l.op.burned + 1, dossier, l.op);
  return makeCase(arch, (l.cases[arch] ?? 0) + 1, dossier);
}
