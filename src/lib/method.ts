import { closeCalls, senseChecks } from "./casefile";
import { RULE_POINTS } from "./rules";
import { SENSE } from "./navigator";
import type { EvalResult, LevelConfig, RuleId, ShieldStep, TxStep, UnshieldStep } from "./types";

/**
 * The investigation method, worked through one finished night:
 * assets → adversary → observables → hypotheses → test → controls → verify → residual risk.
 * Every line is derived from the steps, the level and the engine's result. Facts, hypotheses and
 * unknowns are typed apart so the screen can never dress a guess up as proof.
 */

export type StageId = "assets" | "adversary" | "observables" | "hypotheses" | "test" | "controls" | "verify" | "residual";
export type Kind = "fact" | "hypothesis" | "unknown" | "control" | "risk";
export type Status = "supported" | "not-supported" | "held" | "broken";

export interface MethodItem {
  kind: Kind;
  text: string;
  txIds: string[]; // what to light up on the timeline
  status?: Status;
  for?: string[]; // evidence that supports a hypothesis
  against?: string[]; // evidence that does not
}

export interface Stage {
  id: StageId;
  title: string;
  question: string;
  items: MethodItem[];
}

const RULES: RuleId[] = ["ADDRESS_REUSE", "AMOUNT_MATCH", "TIMING_WINDOW"];
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

export function method(steps: TxStep[], result: EvalResult, level: LevelConfig): Stage[] {
  const deps = steps.filter((s): s is ShieldStep => s.kind === "shield");
  const wds = steps.filter((s): s is UnshieldStep => s.kind === "unshield");
  const payee = level.audit?.payeeAddress;
  const audit = result.audit;
  const linked = (id: string) => result.triggeredRules.some((r) => r.links.some((l) => l.to === id));
  const tol = level.amountTolerance;
  const win = level.timingWindow;

  const assets: MethodItem[] = [
    { kind: "fact", text: `${level.startingBudget} coins at ${level.sourceAddress}, a door everyone knows is yours.`, txIds: [] },
    { kind: "fact", text: `${level.targetPayout} of them must reach you without a thread back to that door.`, txIds: [] },
  ];
  if (level.audit) assets.push({ kind: "fact", text: `A payment of ${level.audit.requiredAmount} to ${payee} that the auditor must be able to verify, and nothing beyond it.`, txIds: [] });

  const adversary: MethodItem[] = [
    { kind: "fact", text: `The Watcher reads only the public record. His case freezes what it links above ${level.maxRisk}.`, txIds: [] },
    { kind: "fact", text: `Eye (+${RULE_POINTS.ADDRESS_REUSE}): a withdrawal to a door already tied to you.`, txIds: [] },
    { kind: "fact", text: `Scale (+${RULE_POINTS.AMOUNT_MATCH}): a withdrawal within ±${tol} of an earlier deposit.`, txIds: [] },
    { kind: "fact", text: `Lamp (+${RULE_POINTS.TIMING_WINDOW}): a withdrawal 1 to ${win} ticks after a deposit.`, txIds: [] },
  ];
  if (level.audit) adversary.push({ kind: "fact", text: "The auditor is not hostile, but sees every move in any chest whose viewing key you hand over.", txIds: [] });

  const observables: MethodItem[] = [
    ...deps.map((d) => ({ kind: "fact" as const, text: `${d.id}: ${d.amount} sank at tick ${d.tick}.`, txIds: [d.id] })),
    ...wds.map((w) => ({ kind: "fact" as const, text: `${w.id}: ${w.amount} surfaced at ${w.address}, tick ${w.tick}.`, txIds: [w.id] })),
    { kind: "unknown", text: "Which chest each coin sat in, and which deposit paid for which withdrawal: the river hides both.", txIds: [] },
  ];
  if (steps.some((s) => s.kind === "disclose")) observables.push({ kind: "unknown", text: "Viewing keys: handed over in private, never on the record.", txIds: [] });

  // One hypothesis per withdrawal he could try to pin on you. The supplier's payment is meant to be seen.
  const suspects = wds.filter((w) => w.address !== payee);
  const hypotheses: MethodItem[] = suspects.map((w) => ({
    kind: "hypothesis",
    text: `${w.id} (${w.amount} at ${w.address}) is yours.`,
    txIds: [w.id],
    status: linked(w.id) ? "supported" : "not-supported",
  }));
  if (audit) hypotheses.push({ kind: "hypothesis", text: `The auditor learns only the ${audit.requiredAmount} payment.`, txIds: audit.disclosedTxIds, status: audit.overDisclosedTxIds.length ? "not-supported" : "supported" });

  const test: MethodItem[] = suspects.map((w) => {
    const c = senseChecks(steps, result, level, w.id)!;
    const checks = [
      ["Eye", c.eye],
      ["Scale", c.scale],
      ["Lamp", c.lamp],
    ] as const;
    return {
      kind: "hypothesis",
      text: `${w.id} is yours`,
      txIds: [w.id],
      status: linked(w.id) ? "supported" : "not-supported",
      for: checks.filter(([, k]) => k.fired).map(([n, k]) => `${n}: ${k.text}`),
      against: checks.filter(([, k]) => !k.fired).map(([n, k]) => `${n}: ${k.text}`),
    };
  });
  if (audit)
    test.push({
      kind: "hypothesis",
      text: `The auditor learns only the ${audit.requiredAmount} payment`,
      txIds: audit.disclosedTxIds,
      status: audit.overDisclosedTxIds.length ? "not-supported" : "supported",
      for: audit.provenAmount >= audit.requiredAmount ? [`The key shows ${audit.provenAmount} paid to ${payee}.`] : [],
      against: [
        ...(audit.disclosedAccounts.length ? [] : ["No viewing key was handed over: the auditor sees nothing."]),
        ...audit.overDisclosedTxIds.map((id) => `${id} was in the same chest, so the key showed it too.`),
      ],
    });

  // Controls: what you did that a sense could not get through, and whether it held.
  const controls: MethodItem[] = [];
  const accountsUsed = [...new Set(deps.map((d) => d.account))];
  if (accountsUsed.length > 1) controls.push({ kind: "control", text: `Split the coins across ${plural(accountsUsed.length, "chest")}: ${accountsUsed.join(" and ")}.`, txIds: deps.map((d) => d.id), status: audit && audit.overDisclosedTxIds.length ? "broken" : "held" });
  const known = new Set([level.sourceAddress]);
  for (const w of wds) {
    const earlier = deps.filter((d) => d.tick < w.tick);
    const eye = result.triggeredRules.find((r) => r.ruleId === "ADDRESS_REUSE")?.links.some((l) => l.to === w.id);
    const scale = result.triggeredRules.find((r) => r.ruleId === "AMOUNT_MATCH")?.links.some((l) => l.to === w.id);
    const lamp = result.triggeredRules.find((r) => r.ruleId === "TIMING_WINDOW")?.links.some((l) => l.to === w.id);
    if (w.address !== payee) {
      if (!known.has(w.address)) controls.push({ kind: "control", text: `${w.id} surfaced at a door he had never seen.`, txIds: [w.id], status: eye ? "broken" : "held" });
      if (earlier.length) {
        const gap = Math.min(...earlier.map((d) => w.tick - d.tick));
        if (gap > win) controls.push({ kind: "control", text: `${w.id} waited out the Lamp: ${gap} ticks after the last dive.`, txIds: [w.id], status: lamp ? "broken" : "held" });
        const near = earlier.reduce((x, y) => (Math.abs(w.amount - y.amount) < Math.abs(w.amount - x.amount) ? y : x));
        if (Math.abs(w.amount - near.amount) > tol) controls.push({ kind: "control", text: `${w.id} changed the weight: ${w.amount} against the nearest dive of ${near.amount}.`, txIds: [w.id, near.id], status: scale ? "broken" : "held" });
      }
    }
    known.add(w.address);
  }
  if (audit && audit.disclosedAccounts.length)
    controls.push({ kind: "control", text: `Handed over only the ${audit.disclosedAccounts.join(" and ")} key.`, txIds: audit.disclosedTxIds, status: audit.overDisclosedTxIds.length ? "broken" : "held" });
  for (const r of RULES) {
    const hit = result.triggeredRules.find((t) => t.ruleId === r)?.links.map((l) => l.to) ?? [];
    if (hit.length) controls.push({ kind: "risk", text: `Nothing stood between his ${SENSE[r]} and ${hit.join(", ")}.`, txIds: hit, status: "broken" });
  }

  const verify: MethodItem[] = [
    { kind: "fact", text: `His case: ${result.riskScore} of ${level.maxRisk}. ${result.riskScore > level.maxRisk ? "Past his limit." : "Under his limit."}`, txIds: result.triggeredRules.flatMap((r) => r.txIds), status: result.riskScore > level.maxRisk ? "broken" : "held" },
    { kind: "fact", text: `Kept ${result.battle.kept} of the ${level.targetPayout} you needed.`, txIds: [], status: result.state.delivered >= level.targetPayout ? "held" : "broken" },
  ];
  if (audit) verify.push({ kind: "fact", text: `Audit: ${audit.provenAmount} of ${audit.requiredAmount} proven${audit.overDisclosedTxIds.length ? `, ${plural(audit.overDisclosedTxIds.length, "private withdrawal")} exposed` : ", nothing else shown"}.`, txIds: audit.disclosedTxIds, status: audit.passed ? "held" : "broken" });

  // Residual risk: what still stands even on a good night.
  const residual: MethodItem[] = [];
  for (const r of result.triggeredRules)
    if (result.riskScore <= level.maxRisk) residual.push({ kind: "risk", text: `He still holds the ${SENSE[r.ruleId]} link (+${r.points}). Under his limit tonight; a stricter watcher would act on it.`, txIds: r.txIds });
  for (const c of closeCalls(steps, result, level)) residual.push({ kind: "risk", text: c.text, txIds: [c.txId] });
  if (audit) for (const id of audit.overDisclosedTxIds) residual.push({ kind: "risk", text: `The auditor knows about ${id}. That cannot be taken back.`, txIds: [id] });
  if (payee && wds.some((w) => w.address === payee)) residual.push({ kind: "fact", text: `The payment to ${payee} is public by design: it was meant to be seen.`, txIds: wds.filter((w) => w.address === payee).map((w) => w.id) });
  if (!residual.length) residual.push({ kind: "fact", text: "Nothing he holds points at you, and no sense came within reach.", txIds: [] });

  return [
    { id: "assets", title: "Assets", question: "What are you protecting?", items: assets },
    { id: "adversary", title: "Adversary", question: "Who is looking, and what can they do?", items: adversary },
    { id: "observables", title: "Observables", question: "What can they actually see?", items: observables },
    { id: "hypotheses", title: "Hypotheses", question: "What would they like to prove?", items: hypotheses },
    { id: "test", title: "Test", question: "What does the evidence say?", items: test },
    { id: "controls", title: "Controls", question: "What did you put in the way?", items: controls },
    { id: "verify", title: "Verify", question: "Did it hold?", items: verify },
    { id: "residual", title: "Residual risk", question: "What is still exposed?", items: residual },
  ];
}
