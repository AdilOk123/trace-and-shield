import { describe, expect, it } from "vitest";
import { evaluateRound } from "../src/lib/evaluateRound";
import { ROUTES } from "../src/lib/fixtures";
import { LEVELS } from "../src/lib/levels";
import type { FailureCode, RuleId } from "../src/lib/types";
import { play } from "./helpers";

const expected: Record<string, { naiveFails: FailureCode[]; solutionRules: RuleId[] }> = {
  "glass-wallet": { naiveFails: ["RISK_TOO_HIGH"], solutionRules: ["AMOUNT_MATCH", "TIMING_WINDOW"] },
  "timing-trap": { naiveFails: ["RISK_TOO_HIGH"], solutionRules: [] },
  "selective-audit": { naiveFails: ["OVER_DISCLOSURE"], solutionRules: ["TIMING_WINDOW"] },
};

describe.each(LEVELS)("$name", (level) => {
  it("has a winning route", () => {
    const r = evaluateRound(play(ROUTES[level.id].solution, level), level);
    expect(r.failureReasons).toEqual([]);
    expect(r.outcome).toBe("victory");
    expect(r.triggeredRules.map((t) => t.ruleId)).toEqual(expected[level.id].solutionRules);
  });

  it("punishes the naive route", () => {
    const r = evaluateRound(play(ROUTES[level.id].naive, level), level);
    expect(r.outcome).toBe("failure");
    expect(r.failureReasons.map((f) => f.code)).toEqual(expected[level.id].naiveFails);
  });

  it("keeps fees inside the amount tolerance, so fees alone never break a match", () => {
    expect(level.amountTolerance).toBeGreaterThanOrEqual(level.fees.unshield);
  });
});

it("the Timing Trap naive route is caught by the inclusive window edge only", () => {
  const level = LEVELS[1];
  const r = evaluateRound(play(ROUTES[level.id].naive, level), level);
  expect(r.triggeredRules.map((t) => t.ruleId)).toEqual(["TIMING_WINDOW"]);
  expect(r.triggeredRules[0].evidence[0]).toContain("4 ticks");
});
