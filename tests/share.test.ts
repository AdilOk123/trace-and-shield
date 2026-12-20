import { describe, expect, it } from "vitest";
import { resultLine } from "../src/components/game/shareCard";
import { evaluateRound } from "../src/lib/evaluateRound";
import { ROUTES } from "../src/lib/fixtures";
import { freshAddress, LEVELS } from "../src/lib/levels";
import type { StepDraft } from "../src/lib/types";
import { buildSteps } from "../src/lib/validation";

const glass = LEVELS[0];
const ghostish: StepDraft[] = [
  { kind: "shield", amount: 99 },
  { kind: "wait", ticks: 3 },
  { kind: "unshield", amount: 55, address: freshAddress(1) },
  { kind: "unshield", amount: 42, address: freshAddress(2) },
];
const line = (route: StepDraft[]) => {
  const steps = buildSteps(route, glass).steps;
  return resultLine(glass.name, steps, evaluateRound(steps, glass)).split("\n");
};

describe("resultLine: a spoiler-free share", () => {
  it("marks the surface he tied to you", () => {
    const [title, stats, route] = line(ROUTES[glass.id].naive);
    expect(title).toBe("Trace & Shield · Glass Wallet");
    expect(stats).toBe("F · caught · his case 100/60");
    expect(route).toBe("🌊🔴");
  });

  it("shows waits tick by tick and never an amount", () => {
    const [, stats, route] = line(ghostish);
    expect(stats).toBe("S · kept 106 · his case 0/60");
    expect(route).toBe("🌊⏳⏳⏳🚪🚪");
  });
});
