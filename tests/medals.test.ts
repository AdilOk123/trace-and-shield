import { describe, expect, it } from "vitest";
import { earnedIds } from "../src/components/game/medals";
import type { Save } from "../src/components/game/store";
import { EMPTY_DOSSIER } from "../src/lib/dossier";

const blank: Save = { best: {}, paid: {}, earned: 0, spent: 0, owned: [], dossier: EMPTY_DOSSIER, jobs: 0, muted: false };

describe("medals: read straight from the save", () => {
  it("a new player has none", () => {
    expect(earnedIds(blank)).toEqual([]);
  });

  it("getting caught on the first night still earns one", () => {
    const s = { ...blank, best: { "glass-wallet": { rank: "F" as const, kept: 0 } }, dossier: { ...EMPTY_DOSSIER, rounds: 1, caught: 1 } };
    expect(earnedIds(s)).toEqual(["lesson"]);
  });

  it("a perfect campaign plus five jobs and a daily", () => {
    const S = { rank: "S" as const, kept: 100 };
    const s = { ...blank, best: { "glass-wallet": S, "timing-trap": S, "selective-audit": S, "daily-3": { rank: "B" as const, kept: 40 } }, jobs: 5 };
    expect(earnedIds(s)).toEqual(["slipped", "ghost", "trilogy", "phantom", "selective", "daily", "shift"]);
  });

  it("an A on one night clears it but is not a phantom", () => {
    const s = { ...blank, best: { "glass-wallet": { rank: "S" as const, kept: 106 }, "timing-trap": { rank: "A" as const, kept: 90 }, "selective-audit": { rank: "S" as const, kept: 57 } } };
    expect(earnedIds(s)).toContain("trilogy");
    expect(earnedIds(s)).not.toContain("phantom");
  });
});
