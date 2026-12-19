import { evaluateRound } from "./evaluateRound";
import { freshAddress, LEVELS } from "./levels";
import type { EvalResult, StepDraft } from "./types";
import { buildSteps } from "./validation";

const [glass, timing, audit] = LEVELS;

/** Canonical routes per level: what a naive player does, and one known winning route. Used by tests and the demo. */
export const ROUTES: Record<string, { naive: StepDraft[]; solution: StepDraft[] }> = {
  [glass.id]: {
    naive: [
      { kind: "shield", amount: 99 },
      { kind: "unshield", amount: 98, address: glass.sourceAddress },
    ],
    solution: [
      { kind: "shield", amount: 99 },
      { kind: "unshield", amount: 98, address: freshAddress(1) },
    ],
  },
  [timing.id]: {
    // Waits 3, so the withdrawal lands exactly on the inclusive window edge (gap 4 ≤ 4).
    naive: [
      { kind: "shield", amount: 98 },
      { kind: "wait", ticks: 3 },
      { kind: "unshield", amount: 50, address: freshAddress(1) },
      { kind: "unshield", amount: 44, address: freshAddress(2) },
    ],
    solution: [
      { kind: "shield", amount: 98 },
      { kind: "wait", ticks: 4 },
      { kind: "unshield", amount: 50, address: freshAddress(1) },
      { kind: "unshield", amount: 44, address: freshAddress(2) },
    ],
  },
  [audit.id]: {
    // One account for everything: the viewing key exposes the private withdrawal too.
    naive: [
      { kind: "shield", amount: 99 },
      { kind: "unshield", amount: 40, address: "t1-supplier" },
      { kind: "unshield", amount: 57, address: freshAddress(1) },
      { kind: "disclose", account: "personal" },
    ],
    solution: [
      { kind: "shield", amount: 45, account: "business" },
      { kind: "shield", amount: 53, account: "personal" },
      { kind: "unshield", amount: 40, address: "t1-supplier", account: "business" },
      { kind: "unshield", amount: 49, address: freshAddress(1), account: "personal" },
      { kind: "disclose", account: "business" },
    ],
  },
};

const run = (levelIndex: number, route: "naive" | "solution"): EvalResult => {
  const level = LEVELS[levelIndex];
  return evaluateRound(buildSteps(ROUTES[level.id][route], level).steps, level);
};

/** Real engine output — use as mock data for the UI and the /api/watcher route. */
export const MOCK_CAUGHT: EvalResult = run(0, "naive"); // all 3 rules, risk 100
export const MOCK_VICTORY: EvalResult = run(0, "solution"); // victory with 2 rules still visible
export const MOCK_AUDIT_VICTORY: EvalResult = run(2, "solution");
