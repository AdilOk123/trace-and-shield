import { describe, expect, it } from "vitest";
import { closeCalls } from "../src/lib/casefile";
import { ARCHETYPES, boardCase, bookCase, checkTerms, makeCase, NEW_OPERATION, opLevelId, type CaseLedger } from "../src/lib/cases";
import { EMPTY_DOSSIER } from "../src/lib/dossier";
import { evaluateRound } from "../src/lib/evaluateRound";
import { freshAddress } from "../src/lib/levels";
import type { LevelConfig, StepDraft } from "../src/lib/types";
import { buildSteps } from "../src/lib/validation";

const play = (level: LevelConfig, drafts: StepDraft[]) => {
  const { steps, error } = buildSteps(drafts, level);
  expect(error).toBeNull();
  return { steps, result: evaluateRound(steps, level) };
};
const LEDGER: CaseLedger = { cases: {}, op: NEW_OPERATION, jobs: 0 };

describe("case board", () => {
  it("offers 8 archetypes, every one proven winnable with its terms met, and deterministic", () => {
    expect(ARCHETYPES).toHaveLength(8);
    for (const { id } of ARCHETYPES) {
      for (let seed = 1; seed <= 12; seed++) {
        const c = makeCase(id, seed, EMPTY_DOSSIER);
        const { steps, result } = play(c.level, c.ghost.drafts);
        expect(result.outcome, `${id} ${seed}`).toBe("victory");
        expect(checkTerms(c.terms, steps, c.level).every((t) => t.met), `${id} ${seed} terms`).toBe(true);
        expect(c.difficulty).toBeGreaterThanOrEqual(1);
        expect(c.difficulty).toBeLessThanOrEqual(5);
        expect(c.fee).toBe(20 + 20 * c.difficulty + (c.stage?.n === 3 ? 150 : 0));
      }
      expect(makeCase(id, 5, EMPTY_DOSSIER)).toEqual(makeCase(id, 5, EMPTY_DOSSIER));
    }
  });

  it("archetypes are real variations, not reskins", () => {
    const c = (id: Parameters<typeof makeCase>[0]) => makeCase(id, 3, EMPTY_DOSSIER);
    expect(c("payroll").terms.doors).toBe(3);
    expect(c("lasttrain").level.tickLimit - c("lasttrain").level.timingWindow).toBe(3);
    expect(c("audit").level.audit).not.toBeNull();
    expect(c("glass").level.audit).not.toBeNull();
    expect(c("glass").level.maxRisk).toBeLessThanOrEqual(25);
    expect(c("thin").level.fees.unshield).toBeGreaterThanOrEqual(3);
    expect(c("operation").stage).toEqual({ n: 1, of: 3 });
  });

  it("payroll: one door wins the night but voids the contract, and pays no fee", () => {
    const c = makeCase("payroll", 2, EMPTY_DOSSIER);
    const l = c.level;
    const { steps, result } = play(l, [
      { kind: "shield", amount: l.startingBudget - l.fees.shield },
      { kind: "wait", ticks: l.timingWindow + 1 },
      { kind: "unshield", amount: l.targetPayout, address: freshAddress(1) },
    ]);
    expect(result.outcome).toBe("victory");
    expect(checkTerms(c.terms, steps, l)).toEqual([{ label: "Pay at 3 different doors", met: false, detail: "1 of 3 doors used", name: "Doors", value: "1/3" }]);
    const booked = bookCase(LEDGER, c, steps, result);
    expect(booked).toMatchObject({ fulfilled: false, fee: 0 });
    expect(booked.ledger.cases).toEqual({});
  });

  it("a fulfilled case pays its fee and moves the board to the next seed", () => {
    const c = boardCase("quiet", LEDGER, EMPTY_DOSSIER);
    const { steps, result } = play(c.level, c.ghost.drafts);
    const booked = bookCase(LEDGER, c, steps, result);
    expect(booked).toMatchObject({ fulfilled: true, fee: c.fee });
    expect(booked.ledger.cases.quiet).toBe(1);
    expect(boardCase("quiet", booked.ledger, EMPTY_DOSSIER).id).not.toBe(c.id);
  });

  it("his job is the night job: winning it counts as a job", () => {
    const c = boardCase("watcher", LEDGER, EMPTY_DOSSIER);
    const { steps, result } = play(c.level, c.ghost.drafts);
    expect(bookCase(LEDGER, c, steps, result).ledger.jobs).toBe(1);
  });
});

describe("operation: Three Bridges", () => {
  const stage1 = makeCase("operation", 1, EMPTY_DOSSIER, NEW_OPERATION);
  const l = stage1.level;
  const D = l.startingBudget - l.fees.shield;

  it("a thread he pulls in one stage sharpens the next, and what you kept funds it", () => {
    // surfacing right after the dive: the Lamp ties it (25 points), but under the 60 he needs
    const { steps, result } = play(l, [
      { kind: "shield", amount: D },
      { kind: "unshield", amount: l.targetPayout, address: freshAddress(1) },
    ]);
    expect(result.outcome).toBe("victory");
    const { ledger } = bookCase(LEDGER, stage1, steps, result);
    expect(ledger.op).toMatchObject({ stage: 2, heat: 1, budget: result.battle.kept });
    const stage2 = boardCase("operation", ledger, EMPTY_DOSSIER);
    expect(stage2.stage).toEqual({ n: 2, of: 3 });
    expect(stage2.level.startingBudget).toBe(result.battle.kept);
    expect(stage2.level.maxRisk).toBeLessThan(l.maxRisk);
    expect(stage2.level.timingWindow).toBeGreaterThan(l.timingWindow);
  });

  it("caught burns the operation; a plain failure leaves the stage to retry; a stale replay changes nothing", () => {
    const caught = play(l, [
      { kind: "shield", amount: D },
      { kind: "unshield", amount: 40, address: l.sourceAddress },
    ]);
    expect(caught.result.riskScore).toBeGreaterThan(l.maxRisk);
    const burned = bookCase(LEDGER, stage1, caught.steps, caught.result).ledger.op;
    expect(burned).toMatchObject({ stage: 1, burned: 1, heat: 0 });
    expect(opLevelId(burned)).not.toBe(l.id);
    expect(bookCase({ ...LEDGER, op: burned }, stage1, caught.steps, caught.result).ledger.op).toEqual(burned);

    const short = play(l, [{ kind: "shield", amount: D }]);
    expect(bookCase(LEDGER, stage1, short.steps, short.result).ledger.op).toEqual(NEW_OPERATION);
  });

  it("three won stages complete the operation", () => {
    let ledger = LEDGER;
    for (let i = 0; i < 3; i++) {
      const c = boardCase("operation", ledger, EMPTY_DOSSIER);
      const { steps, result } = play(c.level, c.ghost.drafts);
      ledger = bookCase(ledger, c, steps, result).ledger;
    }
    expect(ledger.op).toEqual({ ...NEW_OPERATION, done: 1 });
  });
});

describe("close calls", () => {
  it("names a withdrawal the Scale nearly matched, and nothing he actually linked", () => {
    const c = makeCase("quiet", 4, EMPTY_DOSSIER);
    const l = c.level;
    const D = l.startingBudget - l.fees.shield;
    const near = play(l, [
      { kind: "shield", amount: D },
      { kind: "wait", ticks: l.timingWindow + 1 },
      { kind: "unshield", amount: D - l.amountTolerance - 1 - l.fees.unshield, address: freshAddress(1) },
    ]);
    // the deposit was D; the withdrawal is tol+1+fee below it, outside the Scale
    const calls = closeCalls(near.steps, near.result, l, l.fees.unshield + 1);
    expect(calls.map((x) => x.sense)).toContain("AMOUNT_MATCH");
    expect(near.result.triggeredRules.map((r) => r.ruleId)).not.toContain("AMOUNT_MATCH");

    const far = play(l, c.ghost.drafts);
    expect(closeCalls(far.steps, far.result, l, 0)).toEqual([]);
  });
});
