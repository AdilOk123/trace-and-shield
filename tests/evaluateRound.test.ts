import { describe, expect, it } from "vitest";
import { evaluateRound } from "../src/lib/evaluateRound";
import { ROUTES } from "../src/lib/fixtures";
import { freshAddress, LEVELS } from "../src/lib/levels";
import type { StepDraft, TxStep } from "../src/lib/types";
import { appendStep, buildSteps } from "../src/lib/validation";
import { play, shield, unshield, wait } from "./helpers";

const [glass, , audit] = LEVELS;
const fresh1 = freshAddress(1);

describe("scoring", () => {
  it("stacks all three rules to exactly 100", () => {
    const r = evaluateRound(play(ROUTES[glass.id].naive, glass), glass);
    expect(r.triggeredRules.map((t) => t.ruleId)).toEqual(["ADDRESS_REUSE", "AMOUNT_MATCH", "TIMING_WINDOW"]);
    expect(r.riskScore).toBe(100);
    expect(r.outcome).toBe("failure");
    expect(r.failureReasons.map((f) => f.code)).toEqual(["RISK_TOO_HIGH"]);
  });

  it("scores 0 and reports no rules for a clean route", () => {
    const r = evaluateRound(play([shield(99), wait(4), unshield(91, fresh1)], glass), glass);
    expect(r.triggeredRules).toEqual([]);
    expect(r.riskScore).toBe(0);
    expect(r.outcome).toBe("victory");
  });

  it("treats maxRisk as inclusive: 60 passes at 60, fails at 59", () => {
    const steps = play(ROUTES[glass.id].solution, glass); // AMOUNT_MATCH + TIMING_WINDOW = 60
    expect(evaluateRound(steps, glass).riskScore).toBe(60);
    expect(evaluateRound(steps, glass).outcome).toBe("victory");
    const strict = evaluateRound(steps, { ...glass, maxRisk: 59 });
    expect(strict.outcome).toBe("failure");
    expect(strict.failureReasons[0].code).toBe("RISK_TOO_HIGH");
  });

  it("fails on payout shortfall even with zero risk", () => {
    const r = evaluateRound(play([shield(50), wait(4), unshield(40, fresh1)], glass), glass);
    expect(r.riskScore).toBe(0);
    expect(r.failureReasons.map((f) => f.code)).toEqual(["PAYOUT_NOT_MET"]);
  });

  it("reports only public data as observed", () => {
    const r = evaluateRound(play(ROUTES[glass.id].solution, glass), glass);
    expect(r.observed).toEqual([
      { txId: "tx-1", tick: 0, kind: "shield", amount: 99, address: glass.sourceAddress },
      { txId: "tx-2", tick: 1, kind: "unshield", amount: 98, address: fresh1 },
    ]);
  });
});

describe("validation", () => {
  const invalid: Array<[string, StepDraft[], string]> = [
    ["zero amount", [shield(0)], "INVALID_AMOUNT"],
    ["negative amount", [shield(-5)], "INVALID_AMOUNT"],
    ["fractional amount", [shield(1.5)], "INVALID_AMOUNT"],
    ["amount + fee over budget", [shield(100)], "INSUFFICIENT_BUDGET"],
    ["withdraw more than shielded", [shield(50), unshield(50, fresh1)], "INSUFFICIENT_SHIELDED"],
    ["empty destination", [shield(50), unshield(10, " ")], "INVALID_ADDRESS"],
    ["unknown account", [shield(50, "savings")], "UNKNOWN_ACCOUNT"],
    ["action not in level", [{ kind: "disclose", account: "main" }], "ACTION_NOT_AVAILABLE"],
    ["zero wait", [wait(0)], "INVALID_WAIT"],
    ["wait past tick limit", [wait(11)], "TICK_LIMIT"],
    ["transfer past tick limit", [wait(10), shield(10)], "TICK_LIMIT"],
  ];

  it.each(invalid)("rejects %s", (_name, drafts, code) => {
    const { error } = buildSteps(drafts, glass);
    expect(error?.code).toBe(code);
    expect(error?.index).toBe(drafts.length - 1);
  });

  it("rejects hand-edited steps (fee, tick, id)", () => {
    const steps = play([shield(50)], glass);
    const tampered: TxStep[][] = [
      [{ ...steps[0], fee: 0 } as TxStep],
      [{ ...steps[0], tick: 3 } as TxStep],
      [{ ...steps[0], id: "tx-9" } as TxStep],
    ];
    for (const s of tampered) {
      expect(evaluateRound(s, glass).validationError?.code).toBe("STEP_MISMATCH");
    }
  });

  it("exhausts the budget exactly and then refuses to shield", () => {
    const steps = play([shield(99)], glass);
    const r = appendStep(steps, shield(1), glass);
    expect(r.ok).toBe(false);
    expect(r.state.budget).toBe(0);
    expect(!r.ok && r.error.code).toBe("INSUFFICIENT_BUDGET");
  });

  it("tracks fees, ticks and balances", () => {
    const r = evaluateRound(play([shield(60), shield(30), wait(2), unshield(40, fresh1)], glass), glass);
    expect(r.state).toMatchObject({ tick: 5, ticksLeft: 5, budget: 8, feesPaid: 3, delivered: 40, shielded: { main: 49 } });
  });

  it("evaluates only the valid prefix of invalid input", () => {
    const steps = play(ROUTES[glass.id].naive, glass);
    const bad = [...steps, { ...steps[1], id: "tx-3", tick: 2, amount: -1 } as TxStep];
    const r = evaluateRound(bad, glass);
    expect(r.outcome).toBe("failure");
    expect(r.failureReasons[0].code).toBe("INVALID_STEPS");
    expect(r.validationError).toMatchObject({ index: 2, code: "INVALID_AMOUNT" });
    expect(r.observed).toHaveLength(2);
  });
});

describe("selective audit", () => {
  it("passes when only the business account is disclosed", () => {
    const r = evaluateRound(play(ROUTES[audit.id].solution, audit), audit);
    expect(r.outcome).toBe("victory");
    expect(r.audit).toEqual({
      payeeAddress: "t1-supplier",
      requiredAmount: 40,
      disclosedAccounts: ["business"],
      disclosedTxIds: ["tx-1", "tx-3"],
      provenAmount: 40,
      overDisclosedTxIds: [],
      passed: true,
    });
  });

  it("fails with over-disclosure when one account holds everything", () => {
    const r = evaluateRound(play(ROUTES[audit.id].naive, audit), audit);
    expect(r.audit?.overDisclosedTxIds).toEqual(["tx-3"]);
    expect(r.failureReasons.map((f) => f.code)).toEqual(["OVER_DISCLOSURE"]);
  });

  it("fails when nothing is disclosed", () => {
    const drafts = ROUTES[audit.id].solution.filter((d) => d.kind !== "disclose");
    const r = evaluateRound(play(drafts, audit), audit);
    expect(r.audit?.passed).toBe(false);
    expect(r.failureReasons.map((f) => f.code)).toEqual(["AUDIT_NOT_PROVEN"]);
  });

  it("never changes the public risk score (disclosure is off-chain)", () => {
    const drafts = ROUTES[audit.id].solution;
    const withKey = evaluateRound(play(drafts, audit), audit);
    const withoutKey = evaluateRound(play(drafts.slice(0, -1), audit), audit);
    expect(withKey.riskScore).toBe(withoutKey.riskScore);
    expect(withKey.observed).toEqual(withoutKey.observed);
  });
});

describe("determinism", () => {
  it("returns identical results for identical input and does not mutate it", () => {
    const steps = play(ROUTES[audit.id].solution, audit);
    const snapshot = structuredClone(steps);
    expect(evaluateRound(steps, audit)).toEqual(evaluateRound(steps, audit));
    expect(steps).toEqual(snapshot);
  });
});
