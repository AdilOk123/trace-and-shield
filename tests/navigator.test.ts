import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { evaluateRound } from "../src/lib/evaluateRound";
import { ROUTES } from "../src/lib/fixtures";
import { freshAddress, LEVELS } from "../src/lib/levels";
import { navigate, type Aim } from "../src/lib/navigator";
import { previewMove, watcherSenses } from "../src/lib/senses";
import type { LevelConfig, StepDraft, TxStep } from "../src/lib/types";
import { buildSteps, simulate } from "../src/lib/validation";
import { play } from "./helpers";

const [glass, , audit] = LEVELS;

/** Every number the navigator may say: the level, the record so far, the engine's own outputs, small counts. */
function allowed(steps: TxStep[], level: LevelConfig, aim: Aim): Set<number> {
  const st = simulate(steps, level).state;
  const s = watcherSenses(steps, level);
  const r = evaluateRound(steps, level);
  const p = previewMove(steps, { kind: "unshield", ...aim }, level);
  const n = new Set<number>([...Array(11).keys(), 25, 35, 40]); // small counts and the rule points
  const lv = [level.startingBudget, level.targetPayout, level.maxRisk, level.tickLimit, level.timingWindow, level.amountTolerance, level.fees.shield, level.fees.unshield, level.audit?.requiredAmount ?? 0];
  lv.forEach((x) => n.add(x));
  for (const t of steps) {
    n.add(t.tick);
    if (t.kind === "shield" || t.kind === "unshield") n.add(t.amount);
    if (t.kind === "wait") n.add(t.ticks);
  }
  [st.budget, st.tick, st.ticksLeft, st.delivered, st.paidToPayee, r.riskScore, p.risk, aim.amount, ...Object.values(st.shielded)].forEach((x) => n.add(x));
  [level.targetPayout - st.delivered, (level.audit?.requiredAmount ?? 0) - st.paidToPayee].forEach((x) => n.add(x));
  for (const m of s.scale) [m.amount, m.low, m.high].forEach((x) => n.add(x));
  for (const m of s.lamp) n.add(m.ticksLeft);
  if (r.audit) n.add(r.audit.provenAmount);
  return n;
}
const numbers = (text: string) => [...text.matchAll(/(?<![\w-])\d+(?![\w-])/g)].map((m) => Number(m[0]));

// Every prefix of both fixture routes on every level, each aimed three ways: at a fresh door, your own door, the payee.
const cases: { level: LevelConfig; steps: TxStep[]; aim: Aim }[] = [];
for (const level of LEVELS)
  for (const route of ["naive", "solution"] as const) {
    const drafts: StepDraft[] = ROUTES[level.id][route];
    for (let i = 0; i <= drafts.length; i++) {
      const steps = buildSteps(drafts.slice(0, i), level).steps;
      for (const account of level.accounts)
        for (const address of [freshAddress(9), level.sourceAddress, level.audit?.payeeAddress ?? freshAddress(8)])
          for (const amount of [1, 20, 44])
            cases.push({ level, steps, aim: { amount, address, account } });
    }
  }

describe("navigator", () => {
  it("always offers four hints, from a nudge to the move spelled out", () => {
    for (const c of cases) {
      const g = navigate(c.steps, c.level, c.aim);
      expect(g.hints.map((h) => h.level)).toEqual([1, 2, 3, 4]);
      for (const h of g.hints) expect(h.text.length).toBeGreaterThan(10);
    }
  });

  it("never invents a number: every figure comes from the case or the engine", () => {
    for (const c of cases) {
      const g = navigate(c.steps, c.level, c.aim);
      const ok = allowed(c.steps, c.level, c.aim);
      for (const text of [...g.hints.map((h) => h.text), ...g.seen, ...g.possible, ...g.unknown])
        for (const x of numbers(text)) expect(ok.has(x), `${x} in "${text}"`).toBe(true);
    }
  });

  it("keeps the Watcher's view public: no chests, no balances in what he has", () => {
    for (const c of cases) {
      const g = navigate(c.steps, c.level, c.aim);
      for (const line of g.seen) {
        expect(line).not.toMatch(/chest/i);
        for (const a of c.level.accounts) expect(line).not.toContain(a);
      }
    }
  });

  it("cannot leak the ghost: it never runs the solver", () => {
    expect(readFileSync("src/lib/navigator.ts", "utf8")).not.toMatch(/from "\.\/solver"|solveLevel/);
  });

  it("reads the situation from the engine", () => {
    const aim = (amount: number, address: string, account = "personal"): Aim => ({ amount, address, account });
    expect(navigate([], audit, aim(20, freshAddress(1))).situation).toBe("sink");

    const sunk = play([{ kind: "shield", amount: 50 }], glass);
    expect(navigate(sunk, glass, aim(20, glass.sourceAddress, glass.accounts[0])).situation).toBe("eye");
    expect(navigate(sunk, glass, aim(20, freshAddress(1), glass.accounts[0])).situation).toBe("lamp");
    const later = play([{ kind: "shield", amount: 50 }, { kind: "wait", ticks: 5 }], glass);
    expect(navigate(later, glass, aim(49, freshAddress(1), glass.accounts[0])).situation).toBe("scale");

    // Night 3: one dive, then aiming at the supplier a tick later. The Lamp is on for 3 more ticks.
    const dove = play([{ kind: "shield", amount: 99 }], audit);
    const lamp = navigate(dove, audit, aim(40, "t1-supplier"));
    expect(lamp.situation).toBe("lamp");
    expect(lamp.hints[3].text).toContain("Wait 3 ticks");
    expect(lamp.hints[3].point).toBe("wait");

    const sol = buildSteps(ROUTES[audit.id].solution.slice(0, 4), audit).steps;
    const key = navigate(sol, audit, aim(1, freshAddress(2), "business"));
    expect(key.situation).toBe("key");
    expect(key.hints[3].text).toContain("nothing they don't need");
    const wrong = navigate(sol, audit, aim(1, freshAddress(2), "personal"));
    expect(wrong.hints[3].text).toContain("which they don't need to see");

    const naive = buildSteps(ROUTES[audit.id].naive, audit).steps;
    expect(navigate(naive, audit, aim(1, freshAddress(2))).situation).toBe("exposed");
  });

  it("warns when your own share is about to go through the audited chest", () => {
    const paid = play([{ kind: "shield", amount: 45, account: "business" }, { kind: "shield", amount: 50, account: "personal" }, { kind: "wait", ticks: 3 }, { kind: "unshield", amount: 40, address: "t1-supplier", account: "business" }], audit);
    const g = navigate(paid, audit, { amount: 2, address: freshAddress(1), account: "business" });
    expect(g.situation).toBe("keep");
    expect(g.hints[3].text).toContain("paid the supplier");
    expect(g.hints[3].point).toBe("chests");
  });
});
