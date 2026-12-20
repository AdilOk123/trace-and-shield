import { describe, expect, it } from "vitest";
import { evaluateRound } from "../src/lib/evaluateRound";
import { ROUTES } from "../src/lib/fixtures";
import { LEVELS } from "../src/lib/levels";
import { method } from "../src/lib/method";
import { buildSteps } from "../src/lib/validation";

const audit = LEVELS[2];
const run = (route: "naive" | "solution", level = audit) => {
  const steps = buildSteps(ROUTES[level.id][route], level).steps;
  return { steps, stages: method(steps, evaluateRound(steps, level), level) };
};
const stage = (s: ReturnType<typeof run>["stages"], id: string) => s.find((x) => x.id === id)!;

describe("method: the night worked through, step by step", () => {
  it("has the eight stages in order, on every level and route", () => {
    for (const level of LEVELS)
      for (const route of ["naive", "solution"] as const)
        expect(run(route, level).stages.map((s) => s.id)).toEqual(["assets", "adversary", "observables", "hypotheses", "test", "controls", "verify", "residual"]);
  });

  it("keeps facts and hypotheses apart, and only points at real transactions", () => {
    for (const level of LEVELS)
      for (const route of ["naive", "solution"] as const) {
        const { steps, stages } = run(route, level);
        const ids = new Set(steps.map((s) => s.id));
        for (const s of stages)
          for (const item of s.items) {
            for (const id of item.txIds) expect(ids.has(id), `${id} in ${s.id}`).toBe(true);
            if (s.id === "hypotheses" || s.id === "test") expect(item.kind === "hypothesis" && item.status).toBeTruthy();
            if (s.id === "observables") expect(item.kind).not.toBe("hypothesis");
          }
      }
  });

  it("night 3, naive: the key gave away a private withdrawal", () => {
    const { stages } = run("naive");
    const h = stage(stages, "test").items.find((i) => i.text.startsWith("The auditor learns only"))!;
    expect(h.status).toBe("not-supported");
    expect(h.against!.join(" ")).toContain("tx-3");
    expect(stage(stages, "verify").items.some((i) => i.text.startsWith("Audit") && i.status === "broken")).toBe(true);
    expect(stage(stages, "residual").items.some((i) => i.text.includes("cannot be taken back"))).toBe(true);
    expect(stage(stages, "controls").items.some((i) => i.text.includes("Nothing stood between his Lamp"))).toBe(true);
  });

  it("night 3, solution: split chests and a clean key held; the Lamp link is the residual risk", () => {
    const { stages } = run("solution");
    const controls = stage(stages, "controls").items;
    expect(controls.find((i) => i.text.startsWith("Split the coins"))!.status).toBe("held");
    expect(controls.find((i) => i.text.startsWith("Handed over only the business key"))!.status).toBe("held");
    expect(stage(stages, "verify").items.every((i) => i.status === "held")).toBe(true);
    expect(stage(stages, "residual").items.some((i) => i.text.includes("Lamp link"))).toBe(true);
    const tx4 = stage(stages, "test").items.find((i) => i.txIds[0] === "tx-4")!;
    expect(tx4.status).toBe("supported");
    expect(tx4.for!.join(" ")).toMatch(/^Lamp:/);
    expect(tx4.against!.length).toBe(2);
  });
});
